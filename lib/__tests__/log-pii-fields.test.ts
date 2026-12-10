import { describe, expect, it } from "vitest";
import {
  LOG_PII_FIELDS,
  SYSTEM_LOG_ERROR_FILTER,
  TTL_COLLECTIONS,
  anyFieldFilter,
  unsetDoc,
  ttlIndex,
  ttlDays,
  parseTtlArgs,
} from "../../scripts/lib/log-pii-fields.mjs";

/**
 * The cleanup scripts (scripts/log-pii-audit.mjs, scripts/log-pii-redact.mjs) remove the
 * personal data old log rows hold. These checks pin what they remove and, as much, what they
 * must never remove: the fields the admin dashboards count.
 */

const KEPT = ["event", "status", "reason", "timestamp", "context", "level", "message", "formType", "serviceType", "metadata", "formData", "properties"];

describe("LOG_PII_FIELDS", () => {
  it("covers every log collection the old code wrote personal data to", () => {
    expect(Object.keys(LOG_PII_FIELDS).sort()).toEqual(
      [
        "analytics_events",
        "auth_logs",
        "contact_logs",
        "education_logs",
        "guest_speaker_logs",
        "system_logs",
        "workout_feedback_logs",
      ].sort()
    );
  });

  it("removes the IP address and user agent wherever the old loggers put them", () => {
    for (const name of ["auth_logs", "contact_logs", "education_logs", "guest_speaker_logs", "workout_feedback_logs"]) {
      expect(LOG_PII_FIELDS[name]).toEqual(expect.arrayContaining(["ipAddress", "userAgent"]));
    }
    expect(LOG_PII_FIELDS.system_logs).toEqual(
      expect.arrayContaining(["ipAddress", "userAgent", "metadata.ipAddress", "metadata.userAgent"])
    );
    expect(LOG_PII_FIELDS.analytics_events).toEqual(
      expect.arrayContaining(["properties.ipAddress", "properties.userAgent"])
    );
  });

  it("removes the email wherever the old loggers put it", () => {
    for (const name of ["auth_logs", "contact_logs", "education_logs", "guest_speaker_logs", "workout_feedback_logs"]) {
      expect(LOG_PII_FIELDS[name]).toContain("email");
    }
    expect(LOG_PII_FIELDS.contact_logs).toContain("formData.email");
    expect(LOG_PII_FIELDS.education_logs).toContain("formData.email");
    expect(LOG_PII_FIELDS.system_logs).toEqual(expect.arrayContaining(["metadata.email", "metadata.userEmail"]));
    // authLogger's sign-in events copied the email into the analytics event's properties.
    expect(LOG_PII_FIELDS.analytics_events).toContain("properties.email");
    // Portal events stored the client's email, and a proposal response the client's note,
    // until 2026-12-09.
    expect(LOG_PII_FIELDS.analytics_events).toEqual(
      expect.arrayContaining(["properties.clientEmail", "properties.note"])
    );
  });

  it("removes the guest-speaker body and the analytics properties the failure lines copied", () => {
    // 4e88cee to cc86e0c: a submission missing a required field logged the whole request body.
    expect(LOG_PII_FIELDS.guest_speaker_logs).toContain("metadata.body");
    // AnalyticsLogger logged { error, properties } to system_logs when its own write failed.
    expect(LOG_PII_FIELDS.system_logs).toEqual(
      expect.arrayContaining([
        "metadata.properties.email",
        "metadata.properties.clientEmail",
        "metadata.properties.ipAddress",
        "metadata.properties.userAgent",
      ])
    );
  });

  it("never lists one path inside another, which $unset would refuse", () => {
    for (const fields of Object.values(LOG_PII_FIELDS)) {
      for (const a of fields) {
        for (const b of fields) if (a !== b) expect(b.startsWith(`${a}.`)).toBe(false);
      }
    }
  });

  it("never removes a field the dashboards count", () => {
    for (const fields of Object.values(LOG_PII_FIELDS)) {
      for (const kept of KEPT) expect(fields).not.toContain(kept);
    }
  });
});

describe("helpers", () => {
  it("builds a filter that matches a row holding any one field", () => {
    expect(anyFieldFilter(["email", "ipAddress"])).toEqual({
      $or: [{ email: { $exists: true } }, { ipAddress: { $exists: true } }],
    });
  });

  it("builds an $unset document", () => {
    expect(unsetDoc(["email", "formData.name"])).toEqual({ email: "", "formData.name": "" });
  });

  it("only touches metadata.error on rows that can quote personal data", () => {
    expect(SYSTEM_LOG_ERROR_FILTER["metadata.error"]).toEqual({ $exists: true });
    expect(JSON.stringify(SYSTEM_LOG_ERROR_FILTER.$or)).toContain("Inbox dispatch failed");
  });

  it("expires log rows on their timestamp, and never the analytics events", () => {
    expect(ttlIndex(90)).toEqual({
      key: { timestamp: 1 },
      options: { name: "timestamp_ttl", expireAfterSeconds: 90 * 86400 },
    });
    expect(ttlDays({ expireAfterSeconds: 90 * 86400 })).toBe(90);
    expect(ttlDays({ name: "_id_" })).toBeNull();
    expect(TTL_COLLECTIONS).not.toContain("analytics_events");
  });
});

describe("parseTtlArgs", () => {
  it("adds no TTL unless --ttl is given", () => {
    expect(parseTtlArgs([])).toEqual({ ttl: false });
    expect(parseTtlArgs(["--apply"])).toEqual({ ttl: false });
  });

  it("uses 90 days with --ttl alone, and a whole number of days with --ttl-days", () => {
    expect(parseTtlArgs(["--ttl"])).toEqual({ ttl: true, days: 90 });
    expect(parseTtlArgs(["--ttl", "--ttl-days=30", "--apply"])).toEqual({ ttl: true, days: 30 });
  });

  it("refuses --ttl-days without --ttl, so --apply --ttl-days=N cannot delete rows by itself", () => {
    expect(parseTtlArgs(["--apply", "--ttl-days=30"]).error).toMatch(/needs --ttl/);
  });

  it("refuses a TTL that is not a whole number of days in range, instead of a default or a near-zero TTL", () => {
    for (const bad of ["0", "0.5", "1e-9", "-5", "abc", "", "3", "99999"]) {
      expect(parseTtlArgs(["--ttl", `--ttl-days=${bad}`]).error).toBeDefined();
    }
    expect(parseTtlArgs(["--ttl", "--ttl-days=30", "--ttl-days=60"]).error).toBeDefined();
  });
});
