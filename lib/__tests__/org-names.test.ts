import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Organization names in site copy are spelled the way the organization spells itself:
 * freeCodeCamp (lowercase f, per freecodecamp.org, checked 2026-12-08), never "FreeCodeCamp".
 * And the /experience description names only employers in BAM's verified record: it said
 * "Mux, Postman", which the record does not hold.
 */

const ROOT = join(__dirname, "..", "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("organization names in site copy", () => {
  it("spell freeCodeCamp the way freeCodeCamp does", () => {
    const misspelled = ["app", "components", "lib"]
      .flatMap((dir) => sourceFiles(join(ROOT, dir)))
      .filter((file) => /Free\s?Code\s?Camp/.test(readFileSync(file, "utf8")))
      .map((file) => file.slice(ROOT.length + 1));
    expect(misspelled).toEqual([]);
  });

  it("name no employer on /experience that the verified record does not hold", () => {
    const page = readFileSync(join(ROOT, "app", "experience", "page.tsx"), "utf8");
    const descriptions = page.match(/description: '[^']*'/g) ?? [];
    expect(descriptions.length).toBeGreaterThan(0);
    for (const description of descriptions) {
      expect(description).not.toMatch(/\bMux\b|\bPostman\b/);
    }
  });
});
