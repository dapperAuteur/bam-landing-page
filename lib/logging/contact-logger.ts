/* eslint-disable @typescript-eslint/no-explicit-any */
import clientPromise from "./../db/mongodb";
import { ContactFormData } from "./../../types/contact";
import { checkSubmissionRateLimit, type FormRateLimitResult } from "@/lib/inbox/formRateLimit";

export enum ContactEventType {
  FORM_SUBMISSION = "contact_form_submission",
  FORM_VALIDATION_ERROR = "contact_form_validation_error",
  FORM_SUCCESS = "contact_form_success",
  FORM_FAILURE = "contact_form_failure",
  SPAM_DETECTED = "contact_spam_detected",
  RATE_LIMIT_EXCEEDED = "contact_rate_limit_exceeded"
}

export interface SanitizedContactFormData {
  /** Rows written before 2026-12-09 only. */
  name?: string;
  /** Rows written before 2026-12-09 only. */
  email?: string;
  serviceType?: string;
  projectDetailsLength?: number;
}

/**
 * One row in `contact_logs`. Since 2026-12-09 a row holds the event, its outcome and
 * non-personal details only. Rows written before then also hold the visitor's email, name,
 * IP address and user agent; the optional fields below describe those rows.
 */
export interface ContactLog {
  _id?: string;
  event: ContactEventType;
  email?: string;
  serviceType?: string;
  ipAddress?: string;
  userAgent?: string;
  status: "success" | "failure" | "spam";
  reason?: string;
  formData?: SanitizedContactFormData;
  metadata?: Record<string, any>;
  timestamp: Date;
}

/** Where the contact form's accepted submissions live; the limiter and spam check count them. */
const CONTACT_SUBMISSIONS = { collection: "contact_submissions", emailField: "email" };

async function logToMongoDB(logEntry: ContactLog): Promise<string> {
  try {
    const client = await clientPromise;
    const db = client.db('bam_portfolio');
    const contactLogsCollection = db.collection<ContactLog>("contact_logs");
    const result = await contactLogsCollection.insertOne(logEntry);
    return result.insertedId.toString();
  } catch (error) {
    console.error("Failed to log contact event:", error instanceof Error ? error.name : "UnknownError");
    return "logging-failed";
  }
}

/**
 * Log a contact form event to `contact_logs` (and the console).
 *
 * Identifiers only: the event, its status and reason, the service type, the length of the
 * project details, and metadata such as the submission id. No email, name, message, IP
 * address or user agent (shared rule: log form_type, submission_id, http_status, never
 * personal data). Until 2026-12-09 every row held the visitor's email, name, IP address and
 * user agent, because the rate limiter counted this collection.
 */
export async function logContactEvent({
  event,
  serviceType = undefined,
  status,
  reason = undefined,
  projectDetailsLength = undefined,
  metadata = {},
}: {
  event: ContactEventType;
  serviceType?: string;
  status: "success" | "failure" | "spam";
  reason?: string;
  projectDetailsLength?: number;
  metadata?: Record<string, any>;
}): Promise<string> {
  try {
    const message = `Contact event: ${event}, status: ${status}${reason ? `, reason: ${reason}` : ''}`;
    console.log(`[CONTACT] ${message}`, { serviceType, metadata });

    const logEntry: ContactLog = {
      event,
      serviceType,
      status,
      reason,
      formData:
        serviceType !== undefined || projectDetailsLength !== undefined
          ? { serviceType, projectDetailsLength }
          : undefined,
      metadata,
      timestamp: new Date(),
    };

    return await logToMongoDB(logEntry);
  } catch (error) {
    console.error("Failed to log contact event:", error instanceof Error ? error.name : "UnknownError");
    return "logging-failed";
  }
}

/**
 * Check for spam patterns in contact form submissions. The volume and duplicate checks count
 * the accepted submissions in `contact_submissions` (which keep the IP address and email the
 * limiter needs), not the log.
 */
export async function checkForSpam(
  formData: Pick<ContactFormData, "name" | "email" | "projectDetails">,
  ipAddress: string
): Promise<{ isSpam: boolean; reason?: string; confidence: number }> {
  try {
    const client = await clientPromise;
    const db = client.db('bam_portfolio');
    const submissions = db.collection(CONTACT_SUBMISSIONS.collection);

    // Look back 24 hours
    const lookbackTime = new Date(Date.now() - 24 * 60 * 60 * 1000);

    let spamScore = 0;
    const reasons: string[] = [];

    // Check submission frequency from same IP
    const submissionsFromIp = await submissions.countDocuments({
      ipAddress,
      submittedAt: { $gte: lookbackTime },
    });

    if (submissionsFromIp >= 5) {
      spamScore += 0.4;
      reasons.push(`${submissionsFromIp} submissions from same IP in 24h`);
    }

    // Check for the same message from the same address
    const duplicateContent = await submissions.countDocuments({
      email: formData.email,
      projectDetails: formData.projectDetails,
      submittedAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }, // 7 days
    });

    if (duplicateContent >= 2) {
      spamScore += 0.3;
      reasons.push("Duplicate content detected");
    }

    // Check for suspicious patterns in text
    const suspiciousPatterns = [
      /crypto|bitcoin|investment|loan|money/gi,
      /seo|backlink|rank|google/gi,
      /urgent|immediate|act now|limited time/gi,
      /http|www\.|\.com|\.net/gi
    ];

    const textToCheck = `${formData.name} ${formData.projectDetails}`.toLowerCase();
    const patternMatches = suspiciousPatterns.filter(pattern => pattern.test(textToCheck));

    if (patternMatches.length >= 2) {
      spamScore += 0.3;
      reasons.push("Multiple suspicious patterns detected");
    }

    // Check email domain reputation (basic check)
    const emailDomain = formData.email.split('@')[1]?.toLowerCase();
    const suspiciousDomains = ['tempmail', 'guerrillamail', '10minutemail', 'throwaway'];

    if (suspiciousDomains.some(domain => emailDomain?.includes(domain))) {
      spamScore += 0.4;
      reasons.push("Temporary email domain detected");
    }

    // Very short project details
    if (formData.projectDetails.length < 20) {
      spamScore += 0.2;
      reasons.push("Very brief project description");
    }

    return {
      isSpam: spamScore >= 0.6,
      reason: reasons.length > 0 ? reasons.join('; ') : undefined,
      confidence: Math.min(spamScore, 1.0)
    };
  } catch (error) {
    console.error("Failed to check for spam:", error instanceof Error ? error.name : "UnknownError");
    return { isSpam: false, confidence: 0 };
  }
}

/**
 * Rate limit contact form submissions: 3 per hour and 10 per day per IP address, 5 per day per
 * email, counted in `contact_submissions` by the shared limiter. Fails open.
 */
export async function checkRateLimit(ipAddress: string, email?: string): Promise<FormRateLimitResult> {
  return checkSubmissionRateLimit(CONTACT_SUBMISSIONS, ipAddress, email);
}

/**
 * Get recent contact submissions for monitoring
 */
export async function getRecentContactSubmissions(limit: number = 50): Promise<ContactLog[]> {
  try {
    const client = await clientPromise;
    const db = client.db('bam_portfolio');
    const contactLogsCollection = db.collection<ContactLog>("contact_logs");
    
    const logs = await contactLogsCollection
      .find({})
      .sort({ timestamp: -1 })
      .limit(limit)
      .toArray();
    
    return logs;
  } catch (error) {
    console.error("Failed to get recent contact submissions:", error);
    return [];
  }
}

interface ServiceTypeAggregationResult {
  _id: string | null;
  count: number;
}

interface SubmissionsByDayAggregationResult {
  _id: string;
  count: number;
}

/**
 * Get contact submission statistics
 */
export async function getContactStats(days: number = 30): Promise<{
  totalSubmissions: number;
  successfulSubmissions: number;
  spamSubmissions: number;
  failedSubmissions: number;
  topServiceTypes: Array<{ serviceType: string; count: number }>;
  submissionsByDay: Array<{ date: string; count: number }>;
}> {
  try {
    const client = await clientPromise;
    const db = client.db('bam_portfolio');
    const contactLogsCollection = db.collection<ContactLog>("contact_logs");
    
    const lookbackTime = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    
    // Get basic counts
    const [totalSubmissions, successfulSubmissions, spamSubmissions, failedSubmissions] = await Promise.all([
      contactLogsCollection.countDocuments({ timestamp: { $gte: lookbackTime } }),
      contactLogsCollection.countDocuments({ timestamp: { $gte: lookbackTime }, status: "success" }),
      contactLogsCollection.countDocuments({ timestamp: { $gte: lookbackTime }, status: "spam" }),
      contactLogsCollection.countDocuments({ timestamp: { $gte: lookbackTime }, status: "failure" })
    ]);

    // Get top service types
    const serviceTypeAggregation = await contactLogsCollection.aggregate<ServiceTypeAggregationResult>([
      { $match: { timestamp: { $gte: lookbackTime }, status: "success" } },
      { $group: { _id: "$serviceType", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]).toArray();

    const topServiceTypes = serviceTypeAggregation.map((item) => ({
      serviceType: item._id || "Unknown",
      count: item.count
    }));

    // Get submissions by day
    const submissionsByDayAggregation = await contactLogsCollection.aggregate<SubmissionsByDayAggregationResult>([
      { $match: { timestamp: { $gte: lookbackTime } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$timestamp" } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]).toArray();

    const submissionsByDay = submissionsByDayAggregation.map((item) => ({
      date: item._id,
      count: item.count
    }));

    return {
      totalSubmissions,
      successfulSubmissions,
      spamSubmissions,
      failedSubmissions,
      topServiceTypes,
      submissionsByDay
    };
  } catch (error) {
    console.error("Failed to get contact stats:", error);
    return {
      totalSubmissions: 0,
      successfulSubmissions: 0,
      spamSubmissions: 0,
      failedSubmissions: 0,
      topServiceTypes: [],
      submissionsByDay: []
    };
  }
}