// src/lib/logging/app-logger.ts
import clientPromise from "../db/mongodb";
import { maskEmails, redactLogMetadata } from "./redact";
import { splitLogOptions } from "./logger";

export enum LogLevel {
  DEBUG = "debug",
  INFO = "info", 
  WARNING = "warning",
  ERROR = "error"
}

export enum LogContext {
  AUTH = "auth",
  GALLERY = "gallery",
  CONTACT = "contact", 
  SYSTEM = "system",
  ADMIN = "admin"
}

export interface BaseLogEntry {
  context: LogContext;
  level: LogLevel;
  message: string;
  timestamp: Date;
  userId?: string;
  requestId?: string;
  metadata?: Record<string, any>;
}

export class Logger {
  private static config = {
    logToConsole: process.env.NODE_ENV !== "production",
    logToDatabase: true,
    minLevel: process.env.NODE_ENV === "production" ? LogLevel.INFO : LogLevel.DEBUG
  };

  private static generateRequestId(): string {
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  }

  // Takes no `request`: until 2026-12-09 it stored the visitor's IP address and user agent
  // on every row that passed one (see lib/logging/redact.ts).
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
    if (!this.shouldLog(level)) {
      return null;
    }

    if (!requestId) {
      requestId = this.generateRequestId();
    }

    try {
      metadata = JSON.parse(JSON.stringify(metadata));
    } catch (e) {
      console.error("Failed to sanitize log metadata:", e instanceof Error ? e.name : "UnknownError");
      metadata = { sanitizationError: "Failed to serialize metadata" };
    }

    // No personal data in any row, whatever the call site passed.
    metadata = redactLogMetadata(metadata);

    const logEntry: BaseLogEntry = {
      context,
      level,
      message: maskEmails(message),
      timestamp: new Date(),
      userId,
      requestId,
      metadata
    };

    if (this.config.logToConsole) {
      this.logToConsole(logEntry);
    }

    if (this.config.logToDatabase) {
      return await this.logToDatabase(logEntry);
    }

    return requestId;
  }

  private static shouldLog(level: LogLevel): boolean {
    const levels = [LogLevel.DEBUG, LogLevel.INFO, LogLevel.WARNING, LogLevel.ERROR];
    const configLevelIndex = levels.indexOf(this.config.minLevel);
    const logLevelIndex = levels.indexOf(level);
    return logLevelIndex >= configLevelIndex;
  }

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

  private static async logToDatabase(logEntry: BaseLogEntry): Promise<string> {
    try {
      const client = await clientPromise;
      const db = client.db('bam_portfolio');
      const result = await db.collection("system_logs").insertOne(logEntry);
      return result.insertedId.toString();
    } catch (error) {
      console.error("Failed to log to database:", error instanceof Error ? error.name : "UnknownError");
      console.error("Original log entry:", logEntry);
      return "logging-failed";
    }
  }

  // Convenience methods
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

// Gallery-specific logging helpers. Identifiers only: no client email, and no `request`.
export class GalleryLogger {
  static async logGalleryAccess(galleryId: string) {
    return Logger.info(LogContext.GALLERY, `Gallery accessed: ${galleryId}`, {
      metadata: { galleryId }
    });
  }

  static async logGalleryAuthentication(galleryId: string, success: boolean) {
    return Logger.info(LogContext.AUTH, `Gallery authentication: ${success ? 'success' : 'failed'}`, {
      metadata: { galleryId, success }
    });
  }

  static async logPhotoDownload(galleryId: string, photoId: string) {
    return Logger.info(LogContext.GALLERY, `Photo downloaded: ${photoId}`, {
      metadata: { galleryId, photoId }
    });
  }

  static async logGalleryError(galleryId: string, error: string) {
    return Logger.error(LogContext.GALLERY, `Gallery error: ${error}`, {
      metadata: { galleryId, error }
    });
  }
}
