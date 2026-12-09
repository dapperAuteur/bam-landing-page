import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * BAM's verified record (v3.6, 2026-12-09) lists the Dgraph role as Developer Relations.
 * "Developer Advocate" appears there only as a title he is seeking, so site copy may name it as
 * a target (the /hire form's placeholder does) but never as a role he held or holds. /experience
 * said "Developer Advocate & Brand Ambassador" in its title and Twitter description, and the
 * /experience header, the footer and the site's JSON-LD description called him one.
 */

const ROOT = join(__dirname, "..", "..");

function read(...path: string[]): string {
  return readFileSync(join(ROOT, ...path), "utf8");
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

// Copy that names Developer Advocate as a role BAM is looking for, which the record allows.
const SEEKING = new Set(["app/hire/page.tsx"]);

describe("role titles match the verified record", () => {
  it("titles /experience Developer Relations, not Developer Advocate", () => {
    const page = read("app", "experience", "page.tsx");
    expect(page).toContain("Experience | Brand Anthony McDonald - Developer Relations & Brand Ambassador");
    expect(page).not.toMatch(/Developer Advocate/i);
  });

  it("never states Developer Advocate as a role BAM held, outside copy about roles he seeks", () => {
    const claims = ["app", "components", "lib"]
      .flatMap((dir) => sourceFiles(join(ROOT, dir)))
      .map((file) => ({ file: file.slice(ROOT.length + 1), text: readFileSync(file, "utf8") }))
      .filter(({ file }) => !SEEKING.has(file))
      // Rendered or published copy only: lines that are comments are not on the site.
      .flatMap(({ file, text }) =>
        text
          .split("\n")
          .filter((line) => /developer advocate/i.test(line) && !/^\s*(\/\/|\*|\/\*)/.test(line))
          .map((line) => `${file}: ${line.trim()}`)
      );
    expect(claims).toEqual([]);
  });
});
