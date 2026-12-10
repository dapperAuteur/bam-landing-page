import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/db/mongodb';
import {
  logGuestSpeakerEvent,
  checkGuestSpeakerRateLimit,
} from '../../../lib/logging/guest-speaker-logger';
import { notifyInbox } from '@/lib/inbox/notifyInbox';
import { verifyRecaptcha } from '@/lib/recaptcha/verify';
import { getClientIp, isValidEmail } from '@/lib/utils/client';
import { cleanText, normalizeEmail } from '@/lib/forms/inboxFields';

const FORM_TYPE = 'guest-speaker';

interface GuestSpeakerSubmission {
  name: string;
  email: string;
  profession: string;
  expertise: string;
  availability: string;
  message: string;
  submittedAt: Date;
  /** Kept on the submission row only, where the rate limiter counts it. Never logged. */
  ipAddress: string;
}

const LIMITS = {
  name: 120,
  email: 200,
  profession: 200,
  expertise: 500,
  availability: 500,
  message: 4000,
} as const;

type GuestSpeakerFields = Omit<GuestSpeakerSubmission, 'submittedAt' | 'ipAddress'>;

/**
 * The values the server validates, rate limits, stores and sends to the Inbox: cleaned once
 * with the shared helper, the email lowercased. A field that is not a string becomes "".
 */
function cleanFields(body: Record<string, unknown>): GuestSpeakerFields {
  return {
    name: cleanText(body.name),
    email: normalizeEmail(body.email),
    profession: cleanText(body.profession),
    expertise: cleanText(body.expertise),
    availability: cleanText(body.availability),
    message: cleanText(body.message),
  };
}

function validate(fields: GuestSpeakerFields): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!fields.name) errors.name = 'Name is required.';
  if (!fields.email) errors.email = 'Email is required.';
  // The WitUS Inbox's own email check (lib/forms/inboxFields.ts), so nothing passes here and
  // then gets the Inbox mirror refused.
  else if (fields.email.length > LIMITS.email || !isValidEmail(fields.email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!fields.profession) errors.profession = 'Profession is required.';
  if (!fields.expertise) errors.expertise = 'Expertise is required.';
  for (const key of ['name', 'profession', 'expertise', 'availability', 'message'] as const) {
    if (!errors[key] && fields[key].length > LIMITS[key]) errors[key] = 'This field is too long.';
  }
  return errors;
}

/**
 * POST /api/guest-speaker (the AMA sports-broadcasting page). MongoDB
 * (`guest_speaker_submissions`) is the system of record; the WitUS Inbox gets a non-blocking
 * mirror.
 *
 * No log line on this path, in `guest_speaker_logs` or the console, carries the visitor's
 * name, email, message, IP address or user agent. Until 2026-12-09 every log row held the
 * name, email, IP address and user agent, because the rate limiter counted the log.
 */
export async function POST(request: NextRequest) {
  const ipAddress = getClientIp(request);

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
    body = parsed as Record<string, unknown>;
  } catch {
    await logGuestSpeakerEvent({
      event: 'guest_speaker_failure',
      status: 'failure',
      reason: 'Invalid request body',
    });
    return NextResponse.json(
      { success: false, message: 'Invalid request format. Please reload the page and try again.' },
      { status: 400 }
    );
  }

  try {
    // 1. reCAPTCHA v3: reject failed or low-score tokens before doing any work.
    const recaptcha = await verifyRecaptcha(
      typeof body.recaptchaToken === 'string' ? body.recaptchaToken : undefined,
      'guest_speaker_submit'
    );
    if (!recaptcha.ok) {
      await logGuestSpeakerEvent({
        event: 'guest_speaker_spam',
        status: 'spam',
        reason: `reCAPTCHA rejected: ${recaptcha.reason}`,
        metadata: { score: recaptcha.score },
      });
      return NextResponse.json(
        {
          success: false,
          message: 'Security verification failed. Please reload the page and try again.',
        },
        { status: 403 }
      );
    }

    // 2. Clean every field once, and validate those values.
    const fields = cleanFields(body);
    const errors = validate(fields);
    if (Object.keys(errors).length > 0) {
      await logGuestSpeakerEvent({
        event: 'guest_speaker_failure',
        status: 'failure',
        reason: 'Form validation failed',
        // The names of the fields that failed, not their values.
        metadata: { invalidFields: Object.keys(errors) },
      });
      const message = errors.email && Object.keys(errors).length === 1
        ? errors.email
        : 'Please fill in all required fields.';
      return NextResponse.json({ success: false, message, errors }, { status: 400 });
    }

    // 3. Rate limit by IP address and the cleaned email, counted in guest_speaker_submissions.
    const rateLimit = await checkGuestSpeakerRateLimit(ipAddress, fields.email);
    if (rateLimit.isLimited) {
      await logGuestSpeakerEvent({
        event: 'guest_speaker_failure',
        status: 'failure',
        reason: rateLimit.reason,
        metadata: { nextAllowedTime: rateLimit.nextAllowedTime },
      });
      return NextResponse.json(
        { success: false, message: 'Too many submissions. Please try again later.' },
        { status: 429 }
      );
    }

    // 4. Persist to MongoDB (the system of record for this form).
    const client = await clientPromise;
    const collection = client
      .db('bam_portfolio')
      .collection<GuestSpeakerSubmission>('guest_speaker_submissions');
    const result = await collection.insertOne({ ...fields, submittedAt: new Date(), ipAddress });

    // 5. Mirror the submission into the WitUS Inbox. Non-blocking: a failed dispatch is logged
    // (form type and HTTP status) but does not affect the visitor's success response.
    await notifyInbox({
      form_type: FORM_TYPE,
      submitter_email: fields.email,
      submitter_name: fields.name,
      priority: 'normal',
      payload: { ...fields },
    });

    await logGuestSpeakerEvent({
      event: 'guest_speaker_success',
      status: 'success',
      metadata: {
        submissionId: result.insertedId?.toString(),
        recaptchaScore: recaptcha.score,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Thank you for your interest. We will be in touch soon.',
    });
  } catch (error) {
    // The error name only: a driver error message can echo the document.
    const errorName = error instanceof Error ? error.name : 'UnknownError';
    console.error('Guest speaker submission error:', errorName);
    await logGuestSpeakerEvent({
      event: 'guest_speaker_failure',
      status: 'failure',
      reason: 'Server error',
      metadata: { error: errorName },
    });

    return NextResponse.json(
      { success: false, message: 'Something went wrong. Please try again later.' },
      { status: 500 }
    );
  }
}
