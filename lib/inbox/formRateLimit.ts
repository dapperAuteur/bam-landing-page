import "server-only";
import clientPromise from "@/lib/db/mongodb";

/**
 * Rate limiting for the public forms (hire / partner / intake / speaking, and since
 * 2026-12-09 contact / education / guest-speaker).
 *
 * These routes already verify reCAPTCHA, but a valid token is not a spend
 * limit: each accepted submission writes to Mongo, POSTs to the WitUS Inbox,
 * and fans out email. reCAPTCHA scores what a request looks like; this bounds
 * how often one source can make us do that work.
 *
 * Counts against the row each form already writes for an accepted submission
 * (`form_submissions` for the Inbox-backed forms, the form's own submissions
 * collection for the others), so there is no second collection to keep in sync.
 * Until 2026-12-09 contact, education and guest-speaker counted their log
 * collections instead, which is why those logs held every visitor's IP address
 * and email.
 */

export const HOUR_LIMIT_PER_IP = 3;
export const DAY_LIMIT_PER_IP = 10;
export const DAY_LIMIT_PER_EMAIL = 5;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export interface FormRateLimitResult {
  isLimited: boolean;
  reason?: string;
  nextAllowedTime?: Date;
}

/** Where a form's accepted submissions live, and the field that holds the cleaned email. */
export interface SubmissionSource {
  collection: string;
  emailField: string;
}

/** hire, partner, intake and speaking: the audit rows their handlers write. */
export const FORM_SUBMISSIONS: SubmissionSource = {
  collection: "form_submissions",
  emailField: "payload.email",
};

export async function checkFormRateLimit(
  ipAddress: string,
  email?: string,
  now: Date = new Date()
): Promise<FormRateLimitResult> {
  return checkSubmissionRateLimit(FORM_SUBMISSIONS, ipAddress, email, now);
}

/**
 * The same limits against any collection of accepted submissions that stores `ipAddress`,
 * `submittedAt` and the cleaned email at `source.emailField`.
 */
export async function checkSubmissionRateLimit(
  source: SubmissionSource,
  ipAddress: string,
  email?: string,
  now: Date = new Date()
): Promise<FormRateLimitResult> {
  try {
    const client = await clientPromise;
    const db = client.db("bam_portfolio");
    const submissions = db.collection(source.collection);

    const oneHourAgo = new Date(now.getTime() - HOUR_MS);
    const oneDayAgo = new Date(now.getTime() - DAY_MS);

    const hourly = await submissions.countDocuments({
      ipAddress,
      submittedAt: { $gte: oneHourAgo },
    });
    if (hourly >= HOUR_LIMIT_PER_IP) {
      return {
        isLimited: true,
        reason: `Exceeded hourly limit of ${HOUR_LIMIT_PER_IP} submissions`,
        nextAllowedTime: new Date(now.getTime() + HOUR_MS),
      };
    }

    const daily = await submissions.countDocuments({
      ipAddress,
      submittedAt: { $gte: oneDayAgo },
    });
    if (daily >= DAY_LIMIT_PER_IP) {
      return {
        isLimited: true,
        reason: `Exceeded daily limit of ${DAY_LIMIT_PER_IP} submissions`,
        nextAllowedTime: new Date(now.getTime() + DAY_MS),
      };
    }

    if (email) {
      const dailyByEmail = await submissions.countDocuments({
        [source.emailField]: email,
        submittedAt: { $gte: oneDayAgo },
      });
      if (dailyByEmail >= DAY_LIMIT_PER_EMAIL) {
        return {
          isLimited: true,
          reason: `Exceeded daily limit of ${DAY_LIMIT_PER_EMAIL} submissions for this email`,
          nextAllowedTime: new Date(now.getTime() + DAY_MS),
        };
      }
    }

    return { isLimited: false };
  } catch {
    // Fail open. A Mongo blip must not take down the only way a prospective
    // client can reach BAM; reCAPTCHA still stands in front of these routes.
    return { isLimited: false };
  }
}
