import fs from "node:fs";
import path from "node:path";
import { atomicWriteFile, formerRefs, isPathInside, nowIso, referenceMover, settleMoves, type EntityRef, type MovedReference, type WorkMemoryConfig } from "../../shared/src/index.ts";
import type { WorkMemoryDatabase } from "../../storage/src/index.ts";
import { indexSourceFile } from "../../source-intake/src/index.ts";
import { entityPagePath } from "./entity-page.ts";
import { parseWikiMetadata, resolveWikiHome, withWikiMetadata } from "./layout.ts";
import { entityWikiDir, globalWikiRoot, safeSegment } from "./wiki-store.ts";

const LOG = "log.md";
const isMarkdown = (file: string): boolean => /\.(md|markdown)$/i.test(file);

/** Where an item's pages are, read before it moves: its place depends on the links it loses. */
export interface EntityPagesPlace { ref: EntityRef; page: string; directory: string }

export function entityPagesPlace(config: WorkMemoryConfig, db: WorkMemoryDatabase, ref: EntityRef): EntityPagesPlace {
  return { ref, page: entityPagePath(config, db, ref), directory: entityWikiDir(config, ref.kind, ref.id, db) };
}

/**
 * Move the pages of an item that changed type or joined another one. The search
 * index follows each file: a page listed where it no longer is would stop every
 * backup. Call it in the transaction of the move: files go back if it fails.
 *
 * "replace": the page stays the item's own page (it only changed type).
 * "beside": the target keeps its page, the other one is kept next to it.
 */
export function moveEntityPages(
  config: WorkMemoryConfig,
  db: WorkMemoryDatabase,
  from: EntityPagesPlace,
  into: EntityRef,
  mode: "replace" | "beside"
): number {
  const files = new Set(listFiles(from.directory));
  if (fs.existsSync(from.page)) files.add(from.page);
  if (!files.size) { removeEmptyPlace(config, from); return 0; }
  const target = entityPagePath(config, db, into), directory = path.dirname(target);
  const resolved = resolveWikiHome(config, db, into);
  let moved = 0;
  for (const file of files) {
    if (file === target) continue;
    const content = fs.readFileSync(file);
    const root = isPathInside(file, from.directory) ? from.directory : path.dirname(from.page);
    if (file === from.page && mode === "replace") {
      // Written through the entity: its fields are the current ones, not those of the old type.
      remove(db, file, content);
      db.upsertEntity({ id: into.id, kind: into.kind }, content.toString("utf8"));
      follow(db, file, target);
      moved += 1;
      continue;
    }
    let destination = path.join(directory, path.relative(root, file));
    if (fs.existsSync(destination)) {
      const parsed = path.parse(destination);
      for (let n = 1; fs.existsSync(destination); n += 1) destination = path.join(parsed.dir, `${parsed.name}-merged-from-${from.ref.id}${n > 1 ? `-${n}` : ""}${parsed.ext}`);
    }
    let next: string | Buffer = content;
    if (isMarkdown(file)) {
      const text = content.toString("utf8"), metadata = parseWikiMetadata(text);
      // The page belongs to the target, even when the target has no home yet.
      const home = resolved.status === "resolved" && resolved.home ? resolved.home : metadata?.home;
      next = home ? withWikiMetadata(withoutEntityFields(text), { subject: into, home, related: metadata?.related ?? [] }) : text;
    }
    remove(db, file, content);
    write(db, destination, next);
    if (isIndexed(db, file)) {
      indexSourceFile({ config, db }, { filePath: destination, entityRefs: [into], sourceType: "wiki_page", createInbox: false });
      follow(db, file, destination);
    }
    moved += 1;
  }
  removeEmptyPlace(config, from);
  return moved;
}

/** An item that moved leaves no empty folder: its own, and the folder of a kind the memory no longer has (problems, bugs…). */
function removeEmptyPlace(config: WorkMemoryConfig, from: EntityPagesPlace): void {
  const root = globalWikiRoot(config);
  // An empty folder left where it was before it had a home is its own too.
  const unplaced = path.join(root, "unplaced", safeSegment(from.ref.kind), safeSegment(from.ref.id));
  for (const folder of [from.directory, path.dirname(from.page), unplaced]) removeEmpty(folder);
  for (const folder of new Set([path.dirname(from.directory), path.dirname(path.dirname(from.page)), path.dirname(unplaced)])) {
    if (path.resolve(folder) !== path.resolve(root) && isPathInside(folder, root)) removeEmpty(folder);
  }
}

/** Rewrite the old references in every page, and index again the pages that were. */
export function repointWikiPages(config: WorkMemoryConfig, db: WorkMemoryDatabase, moves: MovedReference[]): number {
  const mover = referenceMover(moves), root = globalWikiRoot(config);
  let changed = 0;
  for (const file of listFiles(root)) {
    // The log says what happened, with the names of that day.
    if (!isMarkdown(file) || path.relative(root, file) === LOG) continue;
    const content = fs.readFileSync(file, "utf8");
    if (!mover.touches(content)) continue;
    const next = content.split("\n").map((line) => line.includes("\"formerRefs\"") ? line : mover.text(line)).join("\n");
    if (next === content) continue;
    const subject = parseWikiMetadata(next)?.subject, indexed = isIndexed(db, file);
    write(db, file, next);
    if (indexed && subject) indexSourceFile({ config, db }, { filePath: file, entityRefs: [subject], sourceType: "wiki_page", createInbox: false });
    changed += 1;
  }
  return changed;
}

/**
 * Memories where an item changed type or was merged before references followed:
 * the log names each of those moves, so what was left behind can follow now.
 * Runs once per memory.
 */
export function repairMovedReferences(config: WorkMemoryConfig, db: WorkMemoryDatabase): number {
  const done = "017_moved_references";
  if (db.db.prepare("SELECT id FROM schema_migrations WHERE id = ?").get(done)) return 0;
  const log = path.join(globalWikiRoot(config), LOG);
  const logged: MovedReference[] = [];
  if (fs.existsSync(log)) for (const match of fs.readFileSync(log, "utf8").matchAll(/^## \[[^\]]+\] curate \| merged ([a-z][a-z0-9_-]*):(\S+) into ([a-z][a-z0-9_-]*):(\S+) \(/gm)) {
    logged.push({ from: { kind: match[1], id: match[2] }, into: { kind: match[3], id: match[4] } } as MovedReference);
  }
  return db.runInImmediateTransaction(() => {
    // A name used again since, or a target that went away, is left alone.
    const moves = settleMoves(logged).filter((move) => !db.getEntity(move.from.kind, move.from.id) && db.getEntity(move.into.kind, move.into.id));
    if (moves.length) {
      db.repointReferences(moves);
      repointWikiPages(config, db, moves);
      for (const { from, into } of moves) {
        const entity = db.getEntity(into.kind, into.id)!, former = formerRefs(entity.metadata), old = `${from.kind}:${from.id}`;
        if (!former.includes(old)) db.upsertEntity({ id: entity.id, kind: entity.kind, metadata: { ...(entity.metadata ?? {}), formerRefs: [...former, old] } });
      }
    }
    db.db.prepare("INSERT OR IGNORE INTO schema_migrations (id, applied_at) VALUES (?, ?)").run(done, nowIso());
    return moves.length;
  });
}

/**
 * Pages still listed as current although their file is gone stop every backup.
 * Two cases have an answer: the item has its page elsewhere, or the item itself
 * is gone and the page was removed after it. Anything else (a lost capture, a
 * page whose item is still there) stays listed, and the backup says so.
 */
export function releaseMissingPages(config: WorkMemoryConfig, db: WorkMemoryDatabase): number {
  const listed = db.db.prepare("SELECT id, raw_path AS file FROM sources WHERE status = 'indexed' AND source_type = 'wiki_page' AND raw_path IS NOT NULL").all() as unknown as Array<{ id: string; file: string }>;
  const missing = listed.filter((page) => isPathInside(page.file, globalWikiRoot(config)) && !fs.existsSync(page.file));
  if (!missing.length) return 0;
  return db.runInImmediateTransaction(() => {
    let released = 0;
    for (const page of missing) {
      const subjects = db.db.prepare("SELECT entity_kind AS kind, entity_id AS id FROM source_entities WHERE source_id = ?").all(page.id) as unknown as EntityRef[];
      const current = subjects.filter((subject) => db.getEntity(subject.kind, subject.id));
      const places = current.map((subject) => entityPagePath(config, db, subject)).filter((place) => place !== page.file && fs.existsSync(place));
      if (current.length && !places.length) continue;
      follow(db, page.file, places[0]);
      released += 1;
    }
    return released;
  });
}

/** The index entry of a file that moved gives way to the one of its new place. */
function follow(db: WorkMemoryDatabase, before: string, after?: string): void {
  const next = after === undefined ? undefined : db.db.prepare("SELECT id FROM sources WHERE raw_path = ? AND status = 'indexed' ORDER BY updated_at DESC LIMIT 1").get(after) as { id: string } | undefined;
  db.db.prepare("UPDATE sources SET status = 'superseded', superseded_by = ?, updated_at = ? WHERE raw_path = ? AND status = 'indexed'").run(next?.id ?? null, nowIso(), before);
}

function isIndexed(db: WorkMemoryDatabase, file: string): boolean {
  return Boolean(db.db.prepare("SELECT id FROM sources WHERE raw_path = ? AND status = 'indexed' LIMIT 1").get(file));
}

/** A page kept beside another one no longer carries an item's fields. */
function withoutEntityFields(markdown: string): string {
  const lines = markdown.split(/\r?\n/), start = lines.indexOf("oneagent_entity:");
  if (lines[0]?.trim() !== "---" || start < 0) return markdown;
  let end = start + 1;
  while (end < lines.length && /^\s+\S/.test(lines[end])) end += 1;
  return [...lines.slice(0, start), ...lines.slice(end)].join("\n");
}

function write(db: WorkMemoryDatabase, file: string, content: string | Buffer): void {
  const before = fs.existsSync(file) ? fs.readFileSync(file) : undefined;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  db.onRollback(() => { if (before) fs.writeFileSync(file, before); else fs.rmSync(file, { force: true }); });
  if (typeof content === "string") atomicWriteFile(file, content); else fs.writeFileSync(file, content);
}

function remove(db: WorkMemoryDatabase, file: string, content: Buffer): void {
  db.onRollback(() => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, content); });
  fs.rmSync(file);
}

function listFiles(directory: string): string[] {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => path.join(entry.parentPath ?? entry.path, entry.name)).sort();
}

function removeEmpty(directory: string): void {
  if (fs.existsSync(directory) && !listFiles(directory).length) fs.rmSync(directory, { recursive: true, force: true });
}
