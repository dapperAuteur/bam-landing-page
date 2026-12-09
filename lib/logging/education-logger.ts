/* eslint-disable @typescript-eslint/no-explicit-any */
import clientPromise from "./../db/mongodb";
import { EducationFormData, CorvidEducationFormData } from "./../../types/education";
import { checkSubmissionRateLimit, type FormRateLimitResult } from "@/lib/inbox/formRateLimit";

export enum EducationEventType {
  FORM_SUBMISSION = "education_form_submission",
  FORM_VALIDATION_ERROR = "education_form_validation_error",
  FORM_SUCCESS = "education_form_success",
  FORM_FAILURE = "education_form_failure",
  SPAM_DETECTED = "education_spam_detected",
  RATE_LIMIT_EXCEEDED = "education_rate_limit_exceeded"
}

/**
 * What an `education_logs` row keeps about the form. Since 2026-12-09: the form type and
 * counts only. Rows written before then also hold the visitor's name, email, school, district,
 * city, state and country; the optional fields describe those rows.
 */
export interface SanitizedEducationFormData {
  name?: string;
  email?: string;
  schoolName?: string;
  schoolDistrict?: string;
  city?: string;
  state?: string;
  country?: string;
  formType?: string;
  gradesTeachingCount?: number;
  customCreationRequest?: boolean;
}

/**
 * One row in `education_logs`. Since 2026-12-09 a row holds the event, its outcome and
 * non-personal details only; `email`, `ipAddress` and `userAgent` exist on older rows only.
 */
export interface EducationLog {
  _id?: string;
  event: EducationEventType;
  email?: string;
  formType?: string;
  ipAddress?: string;
  userAgent?: string;
  status: "success" | "failure" | "spam";
  reason?: string;
  formData?: SanitizedEducationFormData;
  metadata?: Record<string, any>;
  timestamp: Date;
}

/** Where the education forms' accepted submissions live; the limiter and spam check count them. */
const EDUCATION_SUBMISSIONS = { collection: "education_submissions", emailField: "email" };

async function logToMongoDB(logEntry: EducationLog): Promise<string> {
  try {
    const client = await clientPromise;
    const db = client.db('bam_portfolio');
    const educationLogsCollection = db.collection<EducationLog>("education_logs");
    const result = await educationLogsCollection.insertOne(logEntry);
    return result.insertedId.toString();
  } catch (error) {
    console.error("Failed to log education event:", error instanceof Error ? error.name : "UnknownError");
    return "logging-failed";
  }
}

/**
 * Log an education form event to `education_logs` (and the console).
 *
 * Identifiers only: the event, status, reason, form type, grade count and metadata such as
 * the submission id. No name, email, phone, school, location, IP address or user agent.
 * Until 2026-12-09 every row held the visitor's name, email, school and location plus the IP
 * address and user agent, because the rate limiter counted this collection.
 */
export async function logEducationEvent({
  event,
  formType = undefined,
  status,
  reason = undefined,
  formData = undefined,
  metadata = {},
}: {
  event: EducationEventType;
  formType?: string;
  status: "success" | "failure" | "spam";
  reason?: string;
  formData?: Partial<EducationFormData>;
  metadata?: Record<string, any>;
}): Promise<string> {
  try {
    const message = `Education event: ${event}, status: ${status}${reason ? `, reason: ${reason}` : ''}`;
    console.log(`[EDUCATION] ${message}`, { formType, metadata });

    const logEntry: EducationLog = {
      event,
      formType,
      status,
      reason,
      formData: formData ? {
        formType: formData.formType,
        gradesTeachingCount: 'gradesTeaching' in formData ? (formData as CorvidEducationFormData).gradesTeaching?.length : undefined,
        customCreationRequest: formData.customCreationRequest
      } : undefined,
      metadata,
      timestamp: new Date(),
    };

    return await logToMongoDB(logEntry);
  } catch (error) {
    console.error("Failed to log education event:", error instanceof Error ? error.name : "UnknownError");
    return "logging-failed";
  }
}

/**
 * Check for spam patterns in education form submissions. The volume and duplicate checks
 * count the accepted submissions in `education_submissions`, not the log.
 */
export async function checkForEducationSpam(
  formData: EducationFormData,
  ipAddress: string
): Promise<{ isSpam: boolean; reason?: string; confidence: number }> {
  try {
    const client = await clientPromise;
    const db = client.db('bam_portfolio');
    const submissions = db.collection(EDUCATION_SUBMISSIONS.collection);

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

    // Check for duplicate school information
    const duplicateSchool = await submissions.countDocuments({
      schoolName: formData.schoolName,
      email: formData.email,
      submittedAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }, // 7 days
    });

    if (duplicateSchool >= 2) {
      spamScore += 0.3;
      reasons.push("Duplicate school submission detected");
    }

    // Check for suspicious patterns in text
    const suspiciousPatterns = [
      /crypto|bitcoin|investment|loan|money/gi,
      /seo|backlink|rank|google/gi,
      /urgent|immediate|act now|limited time/gi,
      /http|www\.|\.com|\.net/gi
    ];

    const textToCheck = `${formData.name} ${formData.schoolName} ${formData.schoolDistrict}`.toLowerCase();
    const patternMatches = suspiciousPatterns.filter(pattern => pattern.test(textToCheck));
    
    if (patternMatches.length >= 2) {
      spamScore += 0.3;
      reasons.push("Multiple suspicious patterns detected");
    }

    // Check email domain reputation
    const emailDomain = formData.email.split('@')[1]?.toLowerCase();
    const suspiciousDomains = ['tempmail', 'guerrillamail', '10minutemail', 'throwaway'];
    
    if (suspiciousDomains.some(domain => emailDomain?.includes(domain))) {
      spamScore += 0.4;
      reasons.push("Temporary email domain detected");
    }

    // Check for unrealistic grade combinations
    if ("gradesTeaching" in formData && formData.gradesTeaching.length > 4) {
      spamScore += 0.2;
      reasons.push("Unusual grade combination");
    }

    return {
      isSpam: spamScore >= 0.6,
      reason: reasons.length > 0 ? reasons.join('; ') : undefined,
      confidence: Math.min(spamScore, 1.0)
    };
  } catch (error) {
    console.error("Failed to check for education spam:", error instanceof Error ? error.name : "UnknownError");
    return { isSpam: false, confidence: 0 };
  }
}

/**
 * Rate limit education form submissions: 3 per hour and 10 per day per IP address, 5 per day
 * per email, counted in `education_submissions` by the shared limiter. Fails open.
 */
export async function checkEducationRateLimit(
  ipAddress: string,
  email?: string
): Promise<FormRateLimitResult> {
  return checkSubmissionRateLimit(EDUCATION_SUBMISSIONS, ipAddress, email);
}

/**
 * Get recent education submissions for monitoring
 */
export async function getRecentEducationSubmissions(limit: number = 50): Promise<EducationLog[]> {
  try {
    const client = await clientPromise;
    const db = client.db('bam_portfolio');
    const educationLogsCollection = db.collection<EducationLog>("education_logs");
    
    const logs = await educationLogsCollection
      .find({})
      .sort({ timestamp: -1 })
      .limit(limit)
      .toArray();
    
    return logs;
  } catch (error) {
    console.error("Failed to get recent education submissions:", error);
    return [];
  }
}

/**
 * Get education submission statistics
 */
export async function getEducationStats(days: number = 30): Promise<{
  totalSubmissions: number;
  successfulSubmissions: number;
  spamSubmissions: number;
  failedSubmissions: number;
  topFormTypes: Array<{ formType: string; count: number }>;
  submissionsByDay: Array<{ date: string; count: number }>;
}> {
  try {
    const client = await clientPromise;
    const db = client.db('bam_portfolio');
    const educationLogsCollection = db.collection<EducationLog>("education_logs");
    
    const lookbackTime = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    
    const [totalSubmissions, successfulSubmissions, spamSubmissions, failedSubmissions] = await Promise.all([
      educationLogsCollection.countDocuments({ timestamp: { $gte: lookbackTime } }),
      educationLogsCollection.countDocuments({ timestamp: { $gte: lookbackTime }, status: "success" }),
      educationLogsCollection.countDocuments({ timestamp: { $gte: lookbackTime }, status: "spam" }),
      educationLogsCollection.countDocuments({ timestamp: { $gte: lookbackTime }, status: "failure" })
    ]);

    const formTypeAggregation = await educationLogsCollection.aggregate([
      { $match: { timestamp: { $gte: lookbackTime }, status: "success" } },
      { $group: { _id: "$formType", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]).toArray();

    const topFormTypes = formTypeAggregation.map(item => ({
      formType: item._id || "Unknown",
      count: item.count
    }));

    const submissionsByDayAggregation = await educationLogsCollection.aggregate([
      { $match: { timestamp: { $gte: lookbackTime } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$timestamp" } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]).toArray();

    const submissionsByDay = submissionsByDayAggregation.map(item => ({
      date: item._id,
      count: item.count
    }));

    return {
      totalSubmissions,
      successfulSubmissions,
      spamSubmissions,
      failedSubmissions,
      topFormTypes,
      submissionsByDay
    };
  } catch (error) {
    console.error("Failed to get education stats:", error);
    return {
      totalSubmissions: 0,
      successfulSubmissions: 0,
      spamSubmissions: 0,
      failedSubmissions: 0,
      topFormTypes: [],
      submissionsByDay: []
    };
  }
}