/* eslint-disable @typescript-eslint/no-explicit-any */
import clientPromise from "./../db/mongodb";
import { maskEmails, redactLogMetadata } from "./redact";

// Log severity levels
export enum LogLevel {
  DEBUG = "debug",
  INFO = "info",
  WARNING = "warning",
  ERROR = "error"
}

// Context types to organize logs
export enum LogContext {
  AUTH = "auth",
  USER = "user",
  SYSTEM = "system"
}

// Base log entry interface
export interface BaseLogEntry {
  context: LogContext;
  level: LogLevel;
  message: string;
  timestamp: Date;
  userId?: string;
  requestId?: string; // Correlation ID
  metadata?: Record<string, any>;
}

/**
 * The convenience methods' options: `userId` and `requestId` go on the row, everything else
 * is metadata. A `request` passed by older call sites is dropped, never stored.
 */
export function splitLogOptions(options: Record<string, any>): {
  userId?: string;
  requestId?: string;
  metadata: Record<string, any>;
} {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { userId, requestId, request, metadata, ...rest } = options;
  return { userId, requestId, metadata: { ...(metadata || {}), ...rest } };
}

// Centralized Logger
export class Logger {
  // Store configuration options
  private static config = {
    logToConsole: process.env.NODE_ENV !== "production",
    logToDatabase: true,
    minLevel: process.env.NODE_ENV === "production" ? LogLevel.INFO : LogLevel.DEBUG
  };

  // Generate a unique request ID
  private static generateRequestId(): string {
    return Math.random().toString(36).substring(2, 15);
  }

  // Core logging method. It takes no `request`: until 2026-12-09 it copied the visitor's
  // IP address and user agent from one into every row (see lib/logging/redact.ts).
  static async log({
    context,
    level,
    message,
    userId = undefined,
    requestId = undefined,
    metadata = {}
  }: {
    context: LogContext;
    level: LogLevel;
    message: string;
    userId?: string;
    requestId?: string;
    metadata?: Record<string, any>;
  }): Promise<string | null> {
    // Skip logs below minimum level
    if (!this.shouldLog(level)) {
      return null;
    }

    // Generate requestId if not provided
    if (!requestId) {
      requestId = this.generateRequestId();
    }

    // Sanitize metadata to prevent serialization errors. This ensures that complex
    // objects (like class instances) are converted to plain objects.
    try {
      metadata = JSON.parse(JSON.stringify(metadata));
    } catch (e) {
      /* Proceed with the original metadata; redaction below still applies. */
      console.error("Failed to sanitize log metadata:", e instanceof Error ? e.name : "UnknownError");
    }

    // No personal data in any row, whatever the call site passed.
    metadata = redactLogMetadata(metadata);

    // Create log entry
    const logEntry: BaseLogEntry = {
      context,
      level,
      message: maskEmails(message),
      timestamp: new Date(),
      userId,
      requestId,
      metadata
    };

    // Log to console if enabled
    if (this.config.logToConsole) {
      this.logToConsole(logEntry);
    }

    // Log to database if enabled
    if (this.config.logToDatabase) {
      return await this.logToDatabase(logEntry);
    }

    return requestId;
  }

  // Determine if this log level should be recorded
  private static shouldLog(level: LogLevel): boolean {
    const levels = [LogLevel.DEBUG, LogLevel.INFO, LogLevel.WARNING, LogLevel.ERROR];
    const configLevelIndex = levels.indexOf(this.config.minLevel);
    const logLevelIndex = levels.indexOf(level);
    
    return logLevelIndex >= configLevelIndex;
  }

  // Format and print log to console
  private static logToConsole(logEntry: BaseLogEntry): void {
    const timestamp = logEntry.timestamp.toISOString();
    const prefix = `[${timestamp}] [${logEntry.level.toUpperCase()}] [${logEntry.context}]`;
    
    switch (logEntry.level) {
      case LogLevel.ERROR:
        console.error(`${prefix} ${logEntry.message}`, logEntry.metadata);
        break;
      case LogLevel.WARNING:
        console.warn(`${prefix} ${logEntry.message}`, logEntry.metadata);
        break;
      case LogLevel.INFO:
        console.info(`${prefix} ${logEntry.message}`, logEntry.metadata);
        break;
      case LogLevel.DEBUG:
        console.debug(`${prefix} ${logEntry.message}`, logEntry.metadata);
        break;
    }
  }

  // Save log to database
  private static async logToDatabase(logEntry: BaseLogEntry): Promise<string> {
    try {
      const client = await clientPromise;
      const db = client.db('bam_portfolio');
      
      const result = await db.collection("system_logs").insertOne(logEntry);
      return result.insertedId.toString();
    } catch (error) {
      // If database logging fails, output to console as fallback. The entry is already
      // redacted; the driver error is reduced to its name, since its message can echo it.
      console.error("Failed to log to database:", error instanceof Error ? error.name : "UnknownError");
      console.error("Original log entry:", logEntry);
      return "logging-failed";
    }
  }

  // Convenience methods for different log levels
  static async debug(context: LogContext, message: string, options: Record<string, any> = {}): Promise<string | null> {
    return this.log({ context, level: LogLevel.DEBUG, message, ...splitLogOptions(options) });
  }

  static async info(context: LogContext, message: string, options: Record<string, any> = {}): Promise<string | null> {
    return this.log({ context, level: LogLevel.INFO, message, ...splitLogOptions(options) });
  }

  static async warning(context: LogContext, message: string, options: Record<string, any> = {}): Promise<string | null> {
    return this.log({ context, level: LogLevel.WARNING, message, ...splitLogOptions(options) });
  }

  static async error(context: LogContext, message: string, options: Record<string, any> = {}): Promise<string | null> {
    return this.log({ context, level: LogLevel.ERROR, message, ...splitLogOptions(options) });
  }
}

// Analytics-focused logger
export class AnalyticsLogger {
  // Event types for analytics
  static EventType = {
    USER_FORM_SUBMISSION: "user_form_submission",
    USER_LOGIN: "user_login",
    USER_SIGNUP: "user_signup"
  };

  // Record an analytics event. It takes no `request`: until 2026-12-09 it stored the
  // visitor's IP address and user agent with every event that passed one.
  static async trackEvent({
    userId,
    eventType,
    properties = {}
  }: {
    userId?: string;
    eventType: string;
    properties?: Record<string, any>;
  }): Promise<string | null> {
    // Add timestamp if not provided
    if (!properties.timestamp) {
      properties.timestamp = new Date();
    }

    // Sanitize properties to prevent serialization errors
    try {
      properties = JSON.parse(JSON.stringify(properties));
    } catch (e) {
      /* Ignore sanitization errors */
      console.error("Failed to sanitize metadata:", e instanceof Error ? e.name : "UnknownError");
    }

    // The same guard as every log row: no personal-data keys, no email addresses, in the
    // stored event either (analytics_events), not only in its system_logs line.
    properties = redactLogMetadata(properties);

    // First log through the main logger for operational visibility: the event type and the
    // non-personal properties only (the logger drops emails, names and notes).
    const logContext = this.getContextFromEventType(eventType);
    const requestId = await Logger.info(
      logContext,
      `Analytics event: ${eventType}`,
      { userId, metadata: properties }
    );

    try {
      // Then store in analytics-specific collection
      const client = await clientPromise;
      const db = client.db('bam_portfolio');
      
      const analyticsEvent = {
        userId,
        eventType,
        properties,
        timestamp: new Date(),
        requestId
      };
      
      const result = await db.collection("analytics_events").insertOne(analyticsEvent);
      return result.insertedId.toString();
    } catch (error) {
      // Log the failure but don't throw - analytics should never break the app
      await Logger.error(
        LogContext.SYSTEM,
        `Failed to store analytics event: ${eventType}`,
        { metadata: { error: error instanceof Error ? error.name : "UnknownError" } }
      );
      return null;
    }
  }

  // Map event types to log contexts
  private static getContextFromEventType(eventType: string): LogContext {
    if (eventType.startsWith("user_")) return LogContext.USER;
    return LogContext.SYSTEM;
  }

  // Specific tracking methods for common events. The user id identifies the account; the
  // email address is not stored with the event (no caller passes one since 2026-12-09).
  static async trackUserFormSubmission(userId: string): Promise<string | null> {
    return this.trackEvent({
      userId,
      eventType: this.EventType.USER_FORM_SUBMISSION,
    });
  }

  static async trackUserLogin(userId: string): Promise<string | null> {
    return this.trackEvent({
      userId,
      eventType: this.EventType.USER_LOGIN,
    });
  }

  static async trackUserSignUp(userId: string): Promise<string | null> {
    return this.trackEvent({
      userId,
      eventType: this.EventType.USER_SIGNUP,
    });
  }

}