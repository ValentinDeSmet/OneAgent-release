import { createHash } from "node:crypto";
import type { EntityRef } from "./taxonomy.ts";

export function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

/** Two observations that say the same thing about the same subject share a fingerprint. */
export function observationFingerprint(kind: string, body: string, subject?: EntityRef): string {
  const normalized = body.replace(/\s+/g, " ").trim()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(no|not|never|without|isn't|aren't|doesn't|pas|jamais|aucun|aucune|sans|n'est|ne)\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return sha256(`${kind}|${subject ? `${subject.kind}:${subject.id}` : "global"}|${normalized}`);
}
