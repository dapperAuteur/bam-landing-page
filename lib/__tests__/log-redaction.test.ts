import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * Every server log row this site writes to MongoDB (system_logs, auth_logs) holds identifiers
 * only. Until 2026-12-09 the loggers copied the visitor's IP address and user agent from any
 * `request` a call site passed, and many call sites passed emails and names in metadata.
 * These tests insert through the real loggers with the database mocked and read back what
 * would have been stored.
 */

const { inserted } = vi.hoisted(() => ({
  inserted: [] as { collection: string; doc: Record<string, unknown> }[],
}));

vi.mock("@/lib/db/mongodb", () => ({
  default: Promise.resolve({
    db: () => ({
      collection: (name: string) => ({
        insertOne: async (doc: Record<string, unknown>) => {
          inserted.push({ collection: name, doc });
          return { insertedId: { toString: () => "row-1" } };
        },
      }),
    }),
  }),
}));

import { Logger, LogContext, AnalyticsLogger } from "../logging/logger";
import {
  PortalEventType,
  trackPortalView,
  trackProposalResponse,
  trackProposalShared,
  trackSectionView,
} from "../analytics/portal-analytics";
import { Logger as AppLogger, LogContext as AppLogContext } from "../logging/app-logger";
import { logAuthEvent } from "../logging/authLogger";
import { AuthEventType } from "../../models/AuthLog";
import { maskEmails, redactLogMetadata } from "../logging/redact";

const VISITOR = {
  ip: "203.0.113.7",
  agent: "vitest-agent/1.0",
  email: "sam@example.com",
  name: "Sam Visitor",
};

function visitorRequest(): NextRequest {
  return new NextRequest("http://localhost/api/contact", {
    method: "POST",
    headers: { "x-forwarded-for": VISITOR.ip, "user-agent": VISITOR.agent },
  });
}

function storedText(): string {
  return JSON.stringify(inserted);
}

function expectNoVisitorData() {
  const text = storedText();
  for (const personal of Object.values(VISITOR)) expect(text).not.toContain(personal);
}

beforeEach(() => {
  inserted.length = 0;
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "debug").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("Logger (lib/logging/logger.ts)", () => {
  it("stores no IP address or user agent when a call site still passes `request`", async () => {
    await Logger.info(LogContext.SYSTEM, "Contact form submission started", {
      request: visitorRequest(),
      metadata: { formType: "contact" },
    });
    expect(inserted).toHaveLength(1);
    expect(inserted[0].collection).toBe("system_logs");
    expect(inserted[0].doc.metadata).toEqual({ formType: "contact" });
    expectNoVisitorData();
  });

  it("drops personal-data keys at any depth and keeps the identifiers", async () => {
    await Logger.error(LogContext.SYSTEM, "Form error", {
      metadata: {
        formType: "contact",
        email: VISITOR.email,
        submitter_name: VISITOR.name,
        nested: { userEmail: VISITOR.email, ipAddress: VISITOR.ip, httpStatus: 400 },
      },
      extraTopLevel: { phone: "317-555-0100", count: 2 },
    });
    expect(inserted[0].doc.metadata).toEqual({
      formType: "contact",
      nested: { httpStatus: 400 },
      extraTopLevel: { count: 2 },
    });
    expect(storedText()).not.toContain("317-555-0100");
    expectNoVisitorData();
  });

  it("masks an email address inside the message and inside string values", async () => {
    await Logger.warning(LogContext.SYSTEM, `Rate limited ${VISITOR.email}`, {
      metadata: { reason: `duplicate from ${VISITOR.email}` },
    });
    expect(inserted[0].doc.message).toBe("Rate limited [email]");
    expect(inserted[0].doc.metadata).toEqual({ reason: "duplicate from [email]" });
  });
});

describe("Logger (lib/logging/app-logger.ts)", () => {
  it("stores no IP address, user agent or email either", async () => {
    await AppLogger.info(AppLogContext.AUTH, "User successfully authenticated", {
      request: visitorRequest(),
      userId: "user-1",
      metadata: { userEmail: VISITOR.email, userRole: "admin" },
    });
    const row = inserted[0].doc;
    expect(row.userId).toBe("user-1");
    expect(row).not.toHaveProperty("ipAddress");
    expect(row).not.toHaveProperty("userAgent");
    expect(row.metadata).toEqual({ userRole: "admin" });
    expectNoVisitorData();
  });
});

describe("logAuthEvent", () => {
  it("writes the event, user id, status and reason, and no email, IP address or user agent", async () => {
    await logAuthEvent({
      event: AuthEventType.LOGIN_FAILURE,
      userId: "user-1",
      status: "failure",
      reason: "invalid_password",
      metadata: { requestId: "abc", email: VISITOR.email },
    });
    const authRow = inserted.find((row) => row.collection === "auth_logs")?.doc;
    expect(authRow).toMatchObject({
      event: AuthEventType.LOGIN_FAILURE,
      userId: "user-1",
      status: "failure",
      reason: "invalid_password",
      metadata: { requestId: "abc" },
    });
    expect(authRow).not.toHaveProperty("email");
    expect(authRow).not.toHaveProperty("ipAddress");
    expect(authRow).not.toHaveProperty("userAgent");
    expectNoVisitorData();
  });
});

describe("portal analytics (analytics_events)", () => {
  it("stores the project id and what happened, never the client's email or note", async () => {
    await trackPortalView("proj-1");
    await trackSectionView("proj-1", "pricing");
    await trackProposalShared("proj-1", "https://brandanthonymcdonald.com/portal/proj-1");
    await trackProposalResponse("proj-1", "approved");
    const events = inserted.filter((row) => row.collection === "analytics_events");
    expect(events.map((row) => row.doc.eventType)).toEqual([
      PortalEventType.PROPOSAL_VIEWED,
      PortalEventType.PROPOSAL_SECTION_VIEWED,
      PortalEventType.PROPOSAL_SHARED,
      PortalEventType.PROPOSAL_APPROVED,
    ]);
    for (const row of events) {
      const properties = row.doc.properties as Record<string, unknown>;
      expect(properties.projectId).toBe("proj-1");
      expect(properties).not.toHaveProperty("clientEmail");
      expect(properties).not.toHaveProperty("note");
    }
    expect((events[1].doc.properties as Record<string, unknown>).sectionId).toBe("pricing");
  });

  it("drops personal keys and masks emails in any event's stored properties", async () => {
    await AnalyticsLogger.trackEvent({
      eventType: "proposal_comment",
      properties: { projectId: "proj-1", clientEmail: VISITOR.email, label: `from ${VISITOR.email}` },
    });
    const event = inserted.find((row) => row.collection === "analytics_events")?.doc;
    expect(event?.properties).toMatchObject({ projectId: "proj-1", label: "from [email]" });
    expect(event?.properties).not.toHaveProperty("clientEmail");
    expectNoVisitorData();
  });
});

describe("redactLogMetadata and maskEmails", () => {
  it("keeps dates, numbers and booleans", () => {
    const when = new Date("2026-12-09T12:00:00Z");
    expect(redactLogMetadata({ when, count: 3, ok: true, none: null })).toEqual({
      when,
      count: 3,
      ok: true,
      none: null,
    });
  });

  it("masks an address the Inbox would refuse, too", () => {
    expect(maskEmails("from sam@example.c today")).toBe("from [email] today");
  });

  it("does not mask a scoped package path in a stack trace", () => {
    const frame = "at run (/var/task/node_modules/@sentry/nextjs/build/index.js:10:5)";
    expect(maskEmails(frame)).toBe(frame);
  });

  it("returns an empty object for missing metadata", () => {
    expect(redactLogMetadata(undefined)).toEqual({});
    expect(redactLogMetadata(null)).toEqual({});
  });
});
