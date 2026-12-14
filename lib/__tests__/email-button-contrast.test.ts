import { describe, expect, it } from "vitest";

/**
 * BAM's screenshot (2026-12-14): the "View Your Gallery" button in the gallery invite arrived as
 * a blue box with dark blue text. The button's white text lived only in a <style> rule, and mail
 * apps (Gmail first) drop that rule or paint links in their own blue. Every button now carries
 * its colors inline on the <a>, with the label in a white <span>, inside a table cell that has
 * the blue as `bgcolor`.
 *
 * These tests render each template that has a button and read the HTML string; no mail client
 * is involved, so they prove the markup, not how a given app paints it.
 */

import {
  BUTTON_BACKGROUND,
  BUTTON_TEXT,
  getGalleryShareTemplate,
  getProposalSharedTemplate,
  getProposalUpdatedTemplate,
} from "@/lib/email/templates";

const TEMPLATES_WITH_BUTTONS: { name: string; html: string; href: string; label: string }[] = [
  {
    name: "gallery invite",
    html: getGalleryShareTemplate({
      clientName: "Sam Client",
      eventName: "Sample Event",
      galleryUrl: "https://example.test/client-gallery/g-1",
      accessCode: "test-code-1",
    }),
    href: "https://example.test/client-gallery/g-1",
    label: "View Your Gallery",
  },
  {
    name: "proposal shared",
    html: getProposalSharedTemplate({
      clientName: "Sam Client",
      projectName: "Spring Shoot",
      portalUrl: "https://example.test/client-portal/p-1",
    }),
    href: "https://example.test/client-portal/p-1",
    label: "View Proposal",
  },
  {
    name: "proposal updated",
    html: getProposalUpdatedTemplate({
      clientName: "Sam Client",
      projectName: "Spring Shoot",
      portalUrl: "https://example.test/client-portal/p-1",
      changes: ["New timeline"],
    }),
    href: "https://example.test/client-portal/p-1",
    label: "View Updated Proposal",
  },
];

/** Every <a ...>inner</a> in the HTML, with its attributes and inner HTML. */
function anchors(html: string): { attrs: string; inner: string }[] {
  const found: { attrs: string; inner: string }[] = [];
  const pattern = /<a\s([^>]*)>([\s\S]*?)<\/a>/g;
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(html)) !== null) found.push({ attrs: m[1], inner: m[2] });
  return found;
}

/** The value of one attribute, or "" when it is missing. */
function attr(attrs: string, name: string): string {
  return attrs.match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? "";
}

/** The declarations of an inline style, lowercased, with spaces removed. */
function declarations(style: string): string[] {
  return style
    .split(";")
    .map((d) => d.replace(/\s+/g, "").toLowerCase())
    .filter(Boolean);
}

/** WCAG 2 relative luminance of a #rrggbb color. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("email buttons carry their colors inline", () => {
  for (const t of TEMPLATES_WITH_BUTTONS) {
    describe(t.name, () => {
      const buttons = anchors(t.html).filter((a) => attr(a.attrs, "href") === t.href);

      it("has exactly one button, linked to the right page", () => {
        expect(buttons).toHaveLength(1);
      });

      it("puts white text and the blue background inline on the <a>", () => {
        const style = declarations(attr(buttons[0].attrs, "style"));
        expect(style).toContain(`color:${BUTTON_TEXT}!important`);
        expect(style).toContain(`background-color:${BUTTON_BACKGROUND}`);
        expect(style).toContain("text-decoration:none");
        expect(style).toContain("display:inline-block");
      });

      it("wraps the label in a white <span>", () => {
        const span = buttons[0].inner.match(/^<span\s+style="([^"]*)">([^<]*)<\/span>$/);
        expect(span).not.toBeNull();
        expect(declarations(span![1])).toContain(`color:${BUTTON_TEXT}`);
        expect(span![2]).toBe(t.label);
      });

      it("sits in a table cell painted with the same blue", () => {
        const cell = t.html.match(/<td\s([^>]*)>\s*<a\s[^>]*href="([^"]*)"/);
        expect(cell).not.toBeNull();
        expect(cell![2]).toBe(t.href);
        expect(attr(cell![1], "bgcolor")).toBe(BUTTON_BACKGROUND);
        expect(declarations(attr(cell![1], "style"))).toContain(`background-color:${BUTTON_BACKGROUND}`);
      });
    });
  }

  it("keeps the .btn rule in the <style> block as a fallback, with white text", () => {
    const rule = TEMPLATES_WITH_BUTTONS[0].html.match(/\.btn\s*\{([^}]*)\}/);
    expect(rule).not.toBeNull();
    expect(declarations(rule![1])).toContain(`color:${BUTTON_TEXT}!important`);
  });
});

describe("button contrast", () => {
  it("white on the button blue is at least 4.5:1 (WCAG AA, normal text)", () => {
    const ratio = contrastRatio(BUTTON_TEXT, BUTTON_BACKGROUND);
    // About 5.17:1: luminance 1.0 for white, about 0.153 for #2563eb.
    expect(ratio).toBeGreaterThanOrEqual(4.5);
    expect(ratio).toBeCloseTo(5.17, 2);
  });
});
