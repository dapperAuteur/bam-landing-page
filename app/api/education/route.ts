// app/api/education/route.ts - one route for every education form type

import { NextRequest, NextResponse } from 'next/server'
import clientPromise from '@/lib/db/mongodb'
import {
  EducationFormData,
  EducationFormResponse,
  EducationSubmission,
  CorvidEducationFormData,
  LearnWitUSV1FormData,
  LearnWitUSV2FormData
} from '../../../types/education'
import {
  logEducationEvent,
  checkForEducationSpam,
  checkEducationRateLimit,
  EducationEventType
} from '../../../lib/logging/education-logger'
import { Logger, LogContext } from './../../../lib/logging/logger'
import { getClientIp, isValidEmail } from '@/lib/utils/client'
import { cleanText, normalizeEmail } from '@/lib/forms/inboxFields'
import { notifyInbox } from '@/lib/inbox/notifyInbox'
import { verifyRecaptcha } from '@/lib/recaptcha/verify'

const EMAIL_MAX = 200
const LIST_MAX = 50

/** A cleaned string, or undefined when nothing is left (so an empty field is not stored). */
function optionalText(value: unknown): string | undefined {
  return cleanText(value) || undefined
}

/** The string items of a list, cleaned; anything else is dropped. */
function cleanList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is string => typeof item === 'string')
    .map(cleanText)
    .filter(Boolean)
    .slice(0, LIST_MAX)
}

/**
 * The values the server validates, rate limits, stores and sends to the Inbox: cleaned once
 * with the shared helper (trimmed, `<` and `>` removed), the email lowercased. A field that is
 * not a string becomes "" or undefined, which validation then rejects where it is required.
 * Returns null for an unknown form type.
 */
function cleanFormData(formType: string, body: Record<string, unknown>): EducationFormData | null {
  const name = cleanText(body.name)
  const email = normalizeEmail(body.email)

  switch (formType) {
    case 'corvids-education':
      return {
        name,
        email,
        country: cleanText(body.country),
        state: cleanText(body.state),
        city: cleanText(body.city),
        schoolName: cleanText(body.schoolName),
        schoolDistrict: cleanText(body.schoolDistrict),
        gradesTeaching: cleanList(body.gradesTeaching),
        customCreationRequest: Boolean(body.customCreationRequest),
        formType: 'corvids-education'
      } as CorvidEducationFormData

    case 'learn-witus-v1':
      return {
        name,
        email,
        phone: optionalText(body.phone),
        country: optionalText(body.country),
        state: optionalText(body.state),
        city: optionalText(body.city),
        schoolName: optionalText(body.schoolName),
        schoolDistrict: optionalText(body.schoolDistrict),
        roleInEducation: cleanList(body.roleInEducation),
        gradesWorking: cleanList(body.gradesWorking),
        subjectInterests: cleanList(body.subjectInterests),
        topicInterests: cleanList(body.topicInterests),
        customContentInterest: Boolean(body.customContentInterest),
        howDidYouHear: optionalText(body.howDidYouHear),
        additionalQuestions: optionalText(body.additionalQuestions),
        formType: 'learn-witus-v1'
      } as LearnWitUSV1FormData

    case 'learn-witus-v2':
      return {
        name,
        email,
        phone: optionalText(body.phone),
        organization: cleanText(body.organization),
        position: optionalText(body.position),
        location: optionalText(body.location),
        roleInEducation: cleanList(body.roleInEducation),
        gradesWorking: cleanList(body.gradesWorking),
        subjectInterests: cleanList(body.subjectInterests),
        topicInterests: cleanList(body.topicInterests),
        primaryInterest: cleanText(body.primaryInterest),
        timeline: optionalText(body.timeline),
        customContentInterest: Boolean(body.customContentInterest),
        mediaInquiry: Boolean(body.mediaInquiry),
        additionalQuestions: optionalText(body.additionalQuestions),
        formType: 'learn-witus-v2'
      } as LearnWitUSV2FormData

    default:
      return null
  }
}

/** Validate the cleaned values, so a name typed as "<<" cannot pass and reach the Inbox empty. */
function validateFormData(data: EducationFormData): Record<string, string> {
  const errors: Record<string, string> = {}

  if (data.name.length < 2) errors.name = 'Name must be at least 2 characters long'
  else if (data.name.length > 100) errors.name = 'Name cannot exceed 100 characters'

  if (!data.email) errors.email = 'Email is required'
  else if (data.email.length > EMAIL_MAX) errors.email = 'Email is too long'
  // The WitUS Inbox's own email check (lib/forms/inboxFields.ts).
  else if (!isValidEmail(data.email)) errors.email = 'Please enter a valid email address'

  switch (data.formType) {
    case 'corvids-education': {
      const corvid = data as CorvidEducationFormData
      if (corvid.schoolName.length < 2) errors.schoolName = 'School name is required'
      if (corvid.schoolDistrict.length < 2) errors.schoolDistrict = 'School district is required'
      if (corvid.city.length < 2) errors.city = 'City is required'
      if (corvid.state.length < 2) errors.state = 'State is required'
      if (corvid.country.length < 2) errors.country = 'Country is required'
      if (corvid.gradesTeaching.length === 0) errors.gradesTeaching = 'Please select at least one grade level'
      break
    }
    case 'learn-witus-v1': {
      const v1 = data as LearnWitUSV1FormData
      if (!v1.schoolName || v1.schoolName.length < 2) errors.schoolName = 'School name is required'
      if (v1.roleInEducation.length === 0) errors.roleInEducation = 'Please select at least one role'
      break
    }
    case 'learn-witus-v2': {
      const v2 = data as LearnWitUSV2FormData
      if (v2.organization.length < 2) errors.organization = 'Organization is required'
      if (!v2.primaryInterest) errors.primaryInterest = 'Please select your primary interest'
      break
    }
  }

  return errors
}

const SUCCESS_MESSAGES: Record<string, string> = {
  'corvids-education': 'Thank you for your interest. Redirecting to the download page...',
  'learn-witus-v1': "Thank you. We'll be in touch with access information soon.",
  'learn-witus-v2': "Thank you. We'll connect with you soon with more information.",
}

/**
 * POST /api/education (and /api/better-vice-club-education, which re-exports this handler).
 * MongoDB (`education_submissions`) is the system of record; the WitUS Inbox gets a
 * non-blocking mirror.
 *
 * No log line on this path, in `education_logs`, `system_logs` or the console, carries the
 * visitor's name, email, phone, school, location, IP address or user agent. The IP address and
 * user agent are kept on the submission row only, where the rate limiter counts them.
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
    await logEducationEvent({
      event: EducationEventType.FORM_FAILURE,
      status: 'failure',
      reason: 'Invalid request body'
    })
    return NextResponse.json({
      success: false,
      message: 'Invalid request format. Please try again.'
    } as EducationFormResponse, { status: 400 })
  }

  try {
    // reCAPTCHA when the page sends a token. Only the Corvids page does (action "submit");
    // the Better Vice Club and Elementary MBA pages send none, so a token stays optional here.
    if (typeof body.token === 'string' && body.token) {
      const recaptcha = await verifyRecaptcha(body.token, 'submit')
      if (!recaptcha.ok) {
        await logEducationEvent({
          event: EducationEventType.SPAM_DETECTED,
          status: 'spam',
          reason: `reCAPTCHA rejected: ${recaptcha.reason}`,
          metadata: { recaptchaScore: recaptcha.score, durationMs: Date.now() - startTime }
        })
        return NextResponse.json({
          success: false,
          message: 'Security verification failed. Please try again.'
        } as EducationFormResponse, { status: 403 })
      }
    }

    const formData = cleanFormData(cleanText(body.formType) || 'corvids-education', body)
    if (!formData) {
      return NextResponse.json({
        success: false,
        message: 'Invalid form type specified.'
      } as EducationFormResponse, { status: 400 })
    }

    // Counts the same cleaned address the submission row stores.
    const rateLimitCheck = await checkEducationRateLimit(ipAddress, formData.email)
    if (rateLimitCheck.isLimited) {
      await logEducationEvent({
        event: EducationEventType.RATE_LIMIT_EXCEEDED,
        formType: formData.formType,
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
      } as EducationFormResponse, { status: 429 })
    }

    const errors = validateFormData(formData)
    if (Object.keys(errors).length > 0) {
      await logEducationEvent({
        event: EducationEventType.FORM_VALIDATION_ERROR,
        formType: formData.formType,
        status: 'failure',
        reason: 'Form validation failed',
        // The names of the fields that failed, not their values.
        metadata: { invalidFields: Object.keys(errors), durationMs: Date.now() - startTime }
      })
      return NextResponse.json({
        success: false,
        message: 'Please check the form for errors and try again.',
        errors
      } as EducationFormResponse, { status: 400 })
    }

    const spamCheck = await checkForEducationSpam(formData, ipAddress)
    if (spamCheck.isSpam) {
      await logEducationEvent({
        event: EducationEventType.SPAM_DETECTED,
        formType: formData.formType,
        status: 'spam',
        reason: spamCheck.reason,
        formData,
        metadata: { spamConfidence: spamCheck.confidence, durationMs: Date.now() - startTime }
      })
      // Answer as a success so the sender learns nothing about the spam check.
      return NextResponse.json({
        success: true,
        message: 'Thank you for your interest. Please check your email for more information.'
      } as EducationFormResponse)
    }

    const client = await clientPromise
    const collection = client.db('bam_portfolio').collection<EducationSubmission>('education_submissions')

    // What passed validation is exactly what gets stored and sent.
    const submission: EducationSubmission = {
      ...formData,
      submittedAt: new Date(),
      status: 'new',
      ipAddress,
      userAgent: request.headers.get('user-agent') || 'unknown'
    }

    const result = await collection.insertOne(submission)
    if (!result.insertedId) throw new Error('Failed to save submission to database')
    const submissionId = result.insertedId.toString()

    await logEducationEvent({
      event: EducationEventType.FORM_SUCCESS,
      formType: formData.formType,
      status: 'success',
      formData,
      metadata: { submissionId, durationMs: Date.now() - startTime }
    })

    await Logger.info(LogContext.SYSTEM, `New education submission: ${submissionId}`, {
      metadata: { formType: formData.formType, submissionId }
    })

    // Mirror the submission into the WitUS Inbox. Non-blocking: MongoDB is the system of
    // record, so a failed dispatch is logged (form type and HTTP status) but does not affect
    // the visitor's success response. `formType` is the variant slug, so each education
    // variant stays distinct in the Inbox.
    await notifyInbox({
      form_type: formData.formType,
      submitter_email: formData.email,
      submitter_name: formData.name,
      priority: 'normal',
      payload: { ...formData },
    })

    return NextResponse.json({
      success: true,
      message: SUCCESS_MESSAGES[formData.formType] ?? "Thank you for your interest. We'll be in touch soon.",
      id: submissionId
    } as EducationFormResponse)
  } catch (error) {
    // The error name only: a driver error message can echo the document.
    const errorName = error instanceof Error ? error.name : 'UnknownError'
    await Logger.error(LogContext.SYSTEM, 'Education form error', {
      metadata: { error: errorName, durationMs: Date.now() - startTime }
    })
    await logEducationEvent({
      event: EducationEventType.FORM_FAILURE,
      status: 'failure',
      reason: 'Server error',
      metadata: { error: errorName, durationMs: Date.now() - startTime }
    })

    return NextResponse.json({
      success: false,
      message: 'Sorry, there was a server error. Please try again later.'
    } as EducationFormResponse, { status: 500 })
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
