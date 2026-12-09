// app/api/contact/route.ts
import { NextRequest, NextResponse } from 'next/server'
import clientPromise from '@/lib/db/mongodb'
import { ContactFormResponse, ContactSubmission } from '../../../types/contact'
import {
  logContactEvent,
  checkForSpam,
  checkRateLimit,
  ContactEventType
} from '../../../lib/logging/contact-logger'
import { Logger, LogContext } from './../../../lib/logging/logger'
import { getClientIp, isValidEmail } from '@/lib/utils/client'
import { cleanText, normalizeEmail } from '@/lib/forms/inboxFields'
import { isContactServiceType } from '@/lib/forms/contactServiceTypes'
import { notifyInbox } from '@/lib/inbox/notifyInbox'
import { verifyRecaptcha } from '@/lib/recaptcha/verify'

const FORM_TYPE = 'contact'

const LIMITS = {
  name: { min: 2, max: 100 },
  email: { max: 200 },
  projectDetails: { min: 10, max: 2000 },
} as const

/**
 * The values the server validates, rate limits, stores and sends to the Inbox: cleaned once
 * with the shared helper (trimmed, `<` and `>` removed) and, for the email, lowercased. A
 * field that is not a string becomes "", which validation then rejects.
 */
type ContactFields = {
  name: string
  email: string
  serviceType: string
  projectDetails: string
}

function cleanFields(body: Record<string, unknown>): ContactFields {
  return {
    name: cleanText(body.name),
    email: normalizeEmail(body.email),
    serviceType: cleanText(body.serviceType),
    projectDetails: cleanText(body.projectDetails),
  }
}

/** Validate the cleaned values, so a name typed as "<<" cannot pass and reach the Inbox empty. */
function validate(fields: ContactFields): Record<string, string> {
  const errors: Record<string, string> = {}

  if (fields.name.length < LIMITS.name.min) errors.name = 'Name must be at least 2 characters long'
  else if (fields.name.length > LIMITS.name.max) errors.name = 'Name cannot exceed 100 characters'

  if (!fields.email) errors.email = 'Email is required'
  else if (fields.email.length > LIMITS.email.max) errors.email = 'Email is too long'
  // The WitUS Inbox's own email check (lib/forms/inboxFields.ts), so nothing passes here and
  // then gets the Inbox mirror refused.
  else if (!isValidEmail(fields.email)) errors.email = 'Please enter a valid email address'

  if (!isContactServiceType(fields.serviceType)) errors.serviceType = 'Please select a valid service type'

  if (fields.projectDetails.length < LIMITS.projectDetails.min) {
    errors.projectDetails = 'Project details must be at least 10 characters long'
  } else if (fields.projectDetails.length > LIMITS.projectDetails.max) {
    errors.projectDetails = 'Project details cannot exceed 2000 characters'
  }

  return errors
}

const SUCCESS_MESSAGE = "Thank you for your inquiry. I'll get back to you within 24 hours."

/**
 * POST /api/contact. MongoDB (`contact_submissions`) is the system of record; the WitUS Inbox
 * gets a non-blocking mirror.
 *
 * No log line on this path, in `contact_logs`, `system_logs` or the console, carries the
 * visitor's email, name, message, IP address or user agent. The IP address and user agent
 * are kept on the submission row only, where the rate limiter counts them.
 */
export async function POST(request: NextRequest) {
  const startTime = Date.now()
  const ipAddress = getClientIp(request)

  let body: Record<string, unknown>
  try {
    const parsed: unknown = await request.json()
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object')
    body = parsed as Record<string, unknown>
  } catch {
    await logContactEvent({
      event: ContactEventType.FORM_FAILURE,
      status: 'failure',
      reason: 'Invalid request body',
    })
    return NextResponse.json({
      success: false,
      message: 'Invalid request format. Please try again.'
    } as ContactFormResponse, { status: 400 })
  }

  try {
    const recaptcha = await verifyRecaptcha(
      typeof body.recaptchaToken === 'string' ? body.recaptchaToken : undefined,
      'contact_submit'
    )
    if (!recaptcha.ok) {
      await logContactEvent({
        event: ContactEventType.FORM_FAILURE,
        status: 'failure',
        reason: `reCAPTCHA rejected: ${recaptcha.reason}`,
        metadata: { score: recaptcha.score }
      })
      return NextResponse.json({
        success: false,
        message: 'Could not verify the request. Please reload the page and try again.'
      } as ContactFormResponse, { status: 400 })
    }

    const fields = cleanFields(body)

    // Counts the same cleaned address the submission row stores.
    const rateLimitCheck = await checkRateLimit(ipAddress, fields.email)
    if (rateLimitCheck.isLimited) {
      await logContactEvent({
        event: ContactEventType.RATE_LIMIT_EXCEEDED,
        status: 'failure',
        reason: rateLimitCheck.reason,
        metadata: {
          nextAllowedTime: rateLimitCheck.nextAllowedTime,
          durationMs: Date.now() - startTime
        }
      })
      return NextResponse.json({
        success: false,
        message: 'Too many submissions. Please try again later.'
      } as ContactFormResponse, { status: 429 })
    }

    const errors = validate(fields)
    if (Object.keys(errors).length > 0) {
      await logContactEvent({
        event: ContactEventType.FORM_VALIDATION_ERROR,
        serviceType: fields.serviceType || undefined,
        status: 'failure',
        reason: 'Form validation failed',
        // The names of the fields that failed, not their values.
        metadata: {
          invalidFields: Object.keys(errors),
          durationMs: Date.now() - startTime
        }
      })
      return NextResponse.json({
        success: false,
        message: 'Please check the form for errors and try again.',
        errors
      } as ContactFormResponse, { status: 400 })
    }

    const spamCheck = await checkForSpam(fields, ipAddress)
    if (spamCheck.isSpam) {
      await logContactEvent({
        event: ContactEventType.SPAM_DETECTED,
        serviceType: fields.serviceType,
        status: 'spam',
        reason: spamCheck.reason,
        projectDetailsLength: fields.projectDetails.length,
        metadata: {
          spamConfidence: spamCheck.confidence,
          durationMs: Date.now() - startTime
        }
      })
      // Answer as a success so the sender learns nothing about the spam check.
      return NextResponse.json({ success: true, message: SUCCESS_MESSAGE } as ContactFormResponse)
    }

    const client = await clientPromise
    const collection = client.db('bam_portfolio').collection<ContactSubmission>('contact_submissions')

    // What passed validation is exactly what gets stored and sent.
    const submission: ContactSubmission = {
      ...fields,
      submittedAt: new Date(),
      status: 'closed',
      ipAddress,
      userAgent: request.headers.get('user-agent') || 'unknown'
    }

    const result = await collection.insertOne(submission)
    if (!result.insertedId) throw new Error('Failed to save submission to database')
    const submissionId = result.insertedId.toString()

    await logContactEvent({
      event: ContactEventType.FORM_SUCCESS,
      serviceType: fields.serviceType,
      status: 'success',
      projectDetailsLength: fields.projectDetails.length,
      metadata: { submissionId, durationMs: Date.now() - startTime }
    })

    await Logger.info(LogContext.SYSTEM, `New contact submission: ${submissionId}`, {
      metadata: { formType: FORM_TYPE, submissionId, serviceType: fields.serviceType }
    })

    // Mirror the submission into the WitUS Inbox. Non-blocking: MongoDB is the system of
    // record here, so a failed dispatch is logged (form type and HTTP status) but does not
    // affect the visitor's success response.
    await notifyInbox({
      form_type: FORM_TYPE,
      submitter_email: fields.email,
      submitter_name: fields.name,
      priority: 'normal',
      payload: {
        name: fields.name,
        email: fields.email,
        service_type: fields.serviceType,
        project_details: fields.projectDetails,
      },
    })

    return NextResponse.json({ success: true, message: SUCCESS_MESSAGE } as ContactFormResponse)
  } catch (error) {
    // The error name only: a driver error message can echo the document, which holds the
    // visitor's email and message.
    const errorName = error instanceof Error ? error.name : 'UnknownError'
    await Logger.error(LogContext.SYSTEM, 'Contact form error', {
      metadata: { formType: FORM_TYPE, error: errorName, durationMs: Date.now() - startTime }
    })
    await logContactEvent({
      event: ContactEventType.FORM_FAILURE,
      status: 'failure',
      reason: 'Server error',
      metadata: { error: errorName, durationMs: Date.now() - startTime }
    })

    return NextResponse.json({
      success: false,
      message: 'Sorry, there was a server error. Please try again later or email me directly at contact@brandanthonymcdonald.com'
    } as ContactFormResponse, { status: 500 })
  }
}

// Handle other HTTP methods
export async function GET() {
  return NextResponse.json({ message: 'Method not allowed' }, { status: 405 })
}

export async function PUT() {
  return NextResponse.json({ message: 'Method not allowed' }, { status: 405 })
}

export async function DELETE() {
  return NextResponse.json({ message: 'Method not allowed' }, { status: 405 })
}
