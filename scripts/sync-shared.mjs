#!/usr/bin/env node
/**
 * Copies shared/schemas.ts into both apps so each deployment stays
 * self-contained (Vercel only uploads `frontend/`, Render only `backend/`).
 *
 * Usage: node scripts/sync-shared.mjs [--check]
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(root, "shared/schemas.ts");
const targets = [
  resolve(root, "backend/shared/schemas.ts"),
  resolve(root, "frontend/lib/shared/schemas.ts"),
];

const banner =
  "// AUTO-GENERATED from shared/schemas.ts — run `npm run sync:shared` at the repo root.\n" +
  "// Do not edit this copy directly.\n";

const content = banner + readFileSync(source, "utf8");
const checkOnly = process.argv.includes("--check");
let drifted = false;

for (const target of targets) {
  const current = existsSync(target) ? readFileSync(target, "utf8") : "";
  if (current === content) {
    console.log(`up to date: ${target}`);
    continue;
  }
  if (checkOnly) {
    console.error(`OUT OF DATE: ${target}`);
    drifted = true;
    continue;
  }
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content, "utf8");
  console.log(`wrote: ${target}`);
}

if (checkOnly && drifted) process.exit(1);
