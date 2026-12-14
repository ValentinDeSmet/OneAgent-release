import type { EntityRef } from "./taxonomy.ts";

/** A reference that changed: an item took another type, or joined another item. */
export interface MovedReference { from: EntityRef; into: EntityRef }

const named = (ref: EntityRef): string => `${ref.kind}:${ref.id}`;
/** A reference written in a text: "problem:late-orders"; the second one reads it inside "entity:problem:late-orders". */
const REFERENCE = /(?<![A-Za-z0-9_-])([a-z][a-z0-9_-]*):([A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9_-])?)/g;
const PREFIXED_REFERENCE = /(?<=:)([a-z][a-z0-9_-]*):([A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9_-])?)/g;
/** The fields that name an item next to its type, in a stored record. */
const BESIDE_KIND = ["ref", "existing", "item", "entity"];

/** Follow moves made one after the other, so each old reference names where it is now. */
export function settleMoves(moves: MovedReference[]): MovedReference[] {
  const now = new Map<string, EntityRef>();
  for (const { from, into } of moves) {
    for (const [key, target] of now) if (named(target) === named(from)) now.set(key, into);
    now.set(named(from), into);
    // It came back to a reference it had before: that one is current again.
    now.delete(named(into));
  }
  return [...now].map(([key, into]) => ({ from: { kind: key.slice(0, key.indexOf(":")), id: key.slice(key.indexOf(":") + 1) } as EntityRef, into }));
}

/**
 * Rewrites old references wherever a stored value names them: a text, a list,
 * a key, or a type and an id kept side by side ({kind, id}, {sourceKind,
 * sourceId}…). Returns the same value when nothing in it changes.
 */
export function referenceMover(moves: MovedReference[]): { touches(text: string): boolean; text(value: string): string; value<T>(value: T): T } {
  const targets = new Map(settleMoves(moves).map((move) => [named(move.from), move.into]));
  const ids = [...new Set([...targets.keys()].map((key) => key.slice(key.indexOf(":") + 1)))];
  const touches = (text: string): boolean => ids.some((id) => text.includes(id));
  const current = (found: string, kind: string, id: string): string => {
    const target = targets.get(`${kind}:${id}`);
    return target ? named(target) : found;
  };
  const text = (value: string): string => touches(value) ? value.replace(REFERENCE, current).replace(PREFIXED_REFERENCE, current) : value;
  const visit = (value: unknown): unknown => {
    if (typeof value === "string") return text(value);
    if (Array.isArray(value)) {
      const next = value.map(visit);
      return next.some((entry, index) => entry !== value[index]) ? next : value;
    }
    if (!value || typeof value !== "object") return value;
    const record = value as Record<string, unknown>;
    const next: Record<string, unknown> = {};
    let changed = false;
    for (const [key, entry] of Object.entries(record)) {
      // The references an item had before, and what it was before its conversion, stay written as they were.
      const kept = key === "formerRefs" || key === "converted" ? entry : visit(entry), name = text(key);
      if (kept !== entry || name !== key) changed = true;
      next[name] = kept;
    }
    for (const key of Object.keys(record)) {
      if (!/kind$/i.test(key)) continue;
      const prefix = key.slice(0, -4), idKey = key.endsWith("Kind") ? `${prefix}Id` : key === "kind" ? "id" : `${prefix}id`;
      const target = targets.get(`${record[key]}:${record[idKey]}`);
      if (target) { next[key] = target.kind; next[idKey] = target.id; changed = true; }
    }
    if (typeof record.kind === "string") {
      const beside = BESIDE_KIND.map((key) => typeof record[key] === "string" ? targets.get(record[key] as string) : undefined).find(Boolean);
      if (beside && String(record.kind) !== beside.kind && BESIDE_KIND.some((key) => String(record[key]).startsWith(`${record.kind}:`))) {
        next.kind = beside.kind; changed = true;
        // A step belongs to the old type's path.
        if ("existing" in record) { delete next.workflow; delete next.step; }
      }
    }
    return changed ? next : value;
  };
  return { touches, text, value: <T>(value: T) => visit(value) as T };
}

/** The references an item had before it changed type or took another item in. */
export function formerRefs(metadata: Record<string, unknown> | null | undefined): string[] {
  return Array.isArray(metadata?.formerRefs) ? (metadata.formerRefs as unknown[]).filter((ref): ref is string => typeof ref === "string") : [];
}
