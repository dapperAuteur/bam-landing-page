import { describe, expect, it } from "vitest";
import { COURSES } from "@/app/learn/page";

/**
 * /learn is the single source of truth for course status. On 2026-12-08 it still showed
 * "Coming soon" with ship dates of June 10, 2026 and late July 2026, both past. The rule
 * since then: a course is Live when its material is public and linked, otherwise
 * "In progress" with no date. These tests keep a ship date from coming back.
 */

const MONTHS =
  /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d|\b20\d\d\b|\bships?\b|coming soon/i;

describe("/learn course cards", () => {
  it("never show a ship date or 'Coming soon'", () => {
    for (const course of COURSES) {
      expect(Object.keys(course)).not.toContain("shipDate");
      expect(course.status).toMatch(/^(🟢 Live|🟡 In progress)$/);
      expect(course.note ?? "").not.toMatch(MONTHS);
    }
  });

  it("link the material of every live course", () => {
    for (const course of COURSES.filter((c) => c.status === "🟢 Live")) {
      const link = course.courseUrl ?? course.deployedUrl;
      expect(link, course.slug).toMatch(/^https:\/\//);
    }
  });

  it("point the Quickstart and Foundation at their public course folders", () => {
    const bySlug = Object.fromEntries(COURSES.map((c) => [c.slug, c]));
    expect(bySlug["quickstart-durable-hitl"].courseUrl).toBe(
      "https://github.com/dapperAuteur/witus-triage-agent/tree/main/docs/course/module-0-durable-hitl"
    );
    expect(bySlug["foundation-reflection-loops"].courseUrl).toBe(
      "https://github.com/dapperAuteur/wanderlearn-field-reporter/tree/main/docs/course"
    );
  });

  it("keep notes free of en and em dashes and exclamation points", () => {
    for (const course of COURSES) {
      expect(`${course.pitch} ${course.note ?? ""}`).not.toMatch(/[–—!]/);
    }
  });
});
