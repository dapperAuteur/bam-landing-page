/* eslint-disable @typescript-eslint/no-explicit-any */
import { Logger, LogContext, LogLevel } from "./logger";
import { AnalyticsLogger } from "./logger";
import clientPromise from "./../db/mongodb";
import { AuthEventType, AuthLog } from "./../../models/AuthLog";
import { redactLogMetadata } from "./redact";

/**
 * Log an authentication event to the database.
 *
 * Identifiers only: the event, the user id when the account exists, the status and the
 * reason. No email address (a failed attempt's address may be anyone's), and no `request`,
 * so no IP address or user agent; until 2026-12-09 every row stored all three.
 */
export async function logAuthEvent({
  event,
  userId = undefined,
  status,
  reason = undefined,
  metadata = {},
}: {
  event: AuthEventType;
  userId?: string;
  status: "success" | "failure";
  reason?: string;
  metadata?: Record<string, any>;
}): Promise<string> {
  try {
    const message = `Auth event: ${event}, status: ${status}${reason ? `, reason: ${reason}` : ''}`;
    const level = status === "success" ? LogLevel.INFO : LogLevel.WARNING;

    await Logger.log({
      context: LogContext.AUTH,
      level,
      message,
      userId,
      metadata: { ...metadata, reason }
    });

    // Also track as analytics event if successful
    if (status === "success") {
      let eventType = "";
      switch (event) {
        case AuthEventType.LOGIN:
          eventType = AnalyticsLogger.EventType.USER_LOGIN;
          break;
        case AuthEventType.REGISTER:
          eventType = AnalyticsLogger.EventType.USER_SIGNUP;
          break;
      }

      if (eventType) {
        await AnalyticsLogger.trackEvent({ userId, eventType });
      }
    }

    const client = await clientPromise;
    const db = client.db('bam_portfolio');

    const logEntry: AuthLog = {
      event,
      userId,
      status,
      reason,
      metadata: redactLogMetadata(metadata),
      timestamp: new Date(),
    };

    const authLogsCollection = db.collection<AuthLog>("auth_logs");
    const result = await authLogsCollection.insertOne(logEntry);

    return result.insertedId.toString();
  } catch (error) {
    // Fail gracefully - logging should not break the application
    console.error("Failed to log auth event:", error instanceof Error ? error.name : "UnknownError");
    return "logging-failed";
  }
}

/**
 * Get authentication logs for a specific user
 */
export async function getUserAuthLogs(userId: string, limit: number = 20): Promise<AuthLog[]> {
  try {
    const client = await clientPromise;
    const db = client.db('bam_portfolio');
    const authLogsCollection = db.collection<AuthLog>("auth_logs");
    
    const logs = await authLogsCollection
      .find({ userId })
      .sort({ timestamp: -1 })
      .limit(limit)
      .toArray();
    
    return logs;
  } catch (error) {
    console.error("Failed to get user auth logs:", error);
    return [];
  }
}

/**
 * Get recent failed login attempts
 */
export async function getRecentFailedLogins(limit: number = 20): Promise<AuthLog[]> {
  try {
    const client = await clientPromise;
    const db = client.db('bam_portfolio');
    const authLogsCollection = db.collection<AuthLog>("auth_logs");
    
    const logs = await authLogsCollection
      .find({ event: AuthEventType.LOGIN_FAILURE })
      .sort({ timestamp: -1 })
      .limit(limit)
      .toArray();
    
    return logs;
  } catch (error) {
    console.error("Failed to get recent failed logins:", error);
    return [];
  }
}

/**
 * Get suspicious activity logs
 */
export async function getSuspiciousActivityLogs(limit: number = 20): Promise<AuthLog[]> {
  try {
    const client = await clientPromise;
    const db = client.db('bam_portfolio');
    const authLogsCollection = db.collection<AuthLog>("auth_logs");
    
    const logs = await authLogsCollection
      .find({ event: AuthEventType.SUSPICIOUS_ACTIVITY })
      .sort({ timestamp: -1 })
      .limit(limit)
      .toArray();
    
    return logs;
  } catch (error) {
    console.error("Failed to get suspicious activity logs:", error);
    return [];
  }
}
