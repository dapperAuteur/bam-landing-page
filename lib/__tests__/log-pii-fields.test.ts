import { describe, expect, it } from "vitest";
import {
  LOG_PII_FIELDS,
  SYSTEM_LOG_ERROR_FILTER,
  TTL_COLLECTIONS,
  anyFieldFilter,
  unsetDoc,
  ttlIndex,
  ttlDays,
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
