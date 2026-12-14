import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CodeBlock } from "@/components/blog/CodeBlock";
import { renderMdx } from "../mdx/render";

/**
 * The blog's code blocks: `<CodeBlock>` (Prism through react-syntax-highlighter, plus a copy
 * button) and the MDX registry's fenced-code path that hands ```lang blocks to it. Written for the
 * react-syntax-highlighter 15 to 16 upgrade (2026-12-13), which moved it to refractor 5, an
 * ESM-only package, so a broken import path shows up here instead of on a live post.
 */

// vscDarkPlus colors a Prism "keyword" token #569CD6, inline (useInlineStyles is on, so the span's
// class is just "token"): proof that Prism tokenized the code and the style import resolved.
const HIGHLIGHTED_CONST = '<span class="token" style="color:#569CD6">const</span>';

describe("CodeBlock", () => {
  it("highlights TypeScript with the vscDarkPlus style and keeps the copy button", () => {
    const html = renderToStaticMarkup(
      createElement(CodeBlock, { code: "\nconst total: number = 1\n", language: "typescript" })
    );
    expect(html).toContain('class="language-typescript"');
    expect(html).toContain(HIGHLIGHTED_CONST);
    expect(html).toContain('aria-label="Copy code"');
    // The code is trimmed before highlighting, so no blank first line.
    expect(html).not.toMatch(/<code[^>]*>\n/);
  });

  it("highlights a ```sh fence as shell (new in 16: under 15 the sh alias rendered as plain text)", () => {
    const html = renderToStaticMarkup(createElement(CodeBlock, { code: "npm ci && git push", language: "sh" }));
    expect(html).toContain('<span class="token" style="color:#dcdcaa">npm</span>');
  });

  it("still renders plain text for a language Prism does not know", () => {
    const html = renderToStaticMarkup(createElement(CodeBlock, { code: "just words", language: "not-a-language" }));
    expect(html).toContain("just words");
    expect(html).not.toContain('class="token"');
  });
});

describe("MDX fenced code", () => {
  it("renders a ```ts block in a post through CodeBlock", async () => {
    const html = renderToStaticMarkup(await renderMdx("Before.\n\n```ts\nconst answer = 42\n```\n"));
    expect(html).toContain(HIGHLIGHTED_CONST);
    expect(html).toContain('aria-label="Copy code"');
  });

  // Holds before and after fix/blog-authorship-at-end-and-plain-fences (task 152), which sends a
  // bare fence to CodeBlock as language "text" instead of a plain <pre>: either way, no tokens.
  it("renders a fence with no language as plain, untokenized text", async () => {
    const html = renderToStaticMarkup(await renderMdx("```\nno language here\n```\n"));
    expect(html).toContain("no language here");
    expect(html).not.toContain('class="token"');
  });
});
