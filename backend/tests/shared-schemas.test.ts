import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The frontend and backend are deployed separately, so shared/schemas.ts is
 * copied into both apps. This test fails fast if a copy drifts.
 */
const read = (relativePath: string) =>
  readFileSync(path.resolve(__dirname, relativePath), "utf8");

const stripBanner = (content: string) =>
  content
    .split("\n")
    .filter((line) => !line.startsWith("// AUTO-GENERATED from shared/schemas.ts"))
    .filter((line) => !line.startsWith("// Do not edit this copy directly."))
    .join("\n")
    .trim();

describe("shared zod schemas", () => {
  it("backend copy matches the canonical file", () => {
    const canonical = read("../../shared/schemas.ts");
    const backendCopy = stripBanner(read("../shared/schemas.ts"));
    expect(backendCopy).toBe(canonical.trim());
  });

  it("frontend copy matches the canonical file", () => {
    const canonical = read("../../shared/schemas.ts");
    const frontendCopy = stripBanner(
      read("../../frontend/lib/shared/schemas.ts"),
    );
    expect(frontendCopy).toBe(canonical.trim());
  });
});
