import {
  CAPTURE_ORIGIN_KINDS,
  isContentType,
  nowIso,
  type CaptureOrigin,
  type CaptureRecord,
  type ContentType,
  type EntityRecord
} from "../../shared/src/index.ts";
import type { WorkMemoryDatabase } from "../../storage/src/index.ts";
import { listWork } from "./pm-workflows.ts";

/**
 * Collect: the agent fetches documents (meeting notes, mail threads, chat
 * conversations, documents) from the user's tools, for one subject (a work item,
 * a product) or for "my work", keeps what is relevant and imports it as
 * captures. This module keeps, per subject, what to look for, when each source
 * was last searched and the history of collections, in ui_state (the memory
 * database, so it follows its backups). A collected capture carries its origin
 * (tool, external id, version, link, date), so a document is never imported
 * twice.
 */
export const COLLECTIONS_UI_KEY = "collections";
export const COLLECT_SOURCES = ["meetings", "mail", "chat", "drive"] as const;
export type CollectSource = (typeof COLLECT_SOURCES)[number];
export const MY_WORK = "my_work";
const RUNS_KEPT = 20;
const DEFAULT_WINDOW_DAYS = 30;
const TEXT_MAX = 2000;

export interface CollectRun {
  at: string;
  searchedAt: string;
  sources: CollectSource[];
  lookFor?: string;
  found: number;
  opened: number;
  kept: number;
  captureIds: string[];
  search?: string;
  declined?: boolean;
}

export interface CollectSubjectState {
  lookFor?: string;
  lastAt: Partial<Record<CollectSource, string>>;
  pending?: { at: string; sources: CollectSource[] };
  runs: CollectRun[];
}

export interface CollectionsState {
  subjects: Record<string, CollectSubjectState>;
}

const isSource = (value: unknown): value is CollectSource => (COLLECT_SOURCES as readonly string[]).includes(String(value));
const iso = (value: unknown): string | undefined => typeof value === "string" && !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString() : undefined;
const count = (value: unknown): number => Math.max(0, Math.min(1000000, Math.floor(Number(value) || 0)));
const oneLine = (value: unknown, max: number): string => String(value ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const text = (value: unknown, max = TEXT_MAX): string => String(value ?? "").replace(/\r\n?/g, "\n").trim().slice(0, max);
const refOf = (entity: Pick<EntityRecord, "kind" | "id">) => `${entity.kind}:${entity.id}`;

function normalizeSources(value: unknown): CollectSource[] {
  const list = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : [];
  return [...new Set(list.map((entry) => String(entry).trim()).filter(isSource))];
}

function normalizeSubjectState(raw: unknown): CollectSubjectState {
  const input = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const lastAt: CollectSubjectState["lastAt"] = {};
  const rawLast = input.lastAt && typeof input.lastAt === "object" ? input.lastAt as Record<string, unknown> : {};
  for (const source of COLLECT_SOURCES) {
    const at = iso(rawLast[source]);
    if (at) lastAt[source] = at;
  }
  const runs = (Array.isArray(input.runs) ? input.runs : []).flatMap((entry): CollectRun[] => {
    if (!entry || typeof entry !== "object") return [];
    const run = entry as Record<string, unknown>;
    const at = iso(run.at), searchedAt = iso(run.searchedAt) ?? at;
    if (!at || !searchedAt) return [];
    return [{
      at,
      searchedAt,
      sources: normalizeSources(run.sources),
      ...(run.lookFor ? { lookFor: text(run.lookFor) } : {}),
      found: count(run.found),
      opened: count(run.opened),
      kept: count(run.kept),
      captureIds: (Array.isArray(run.captureIds) ? run.captureIds : []).map((id) => oneLine(id, 120)).filter(Boolean).slice(0, 200),
      ...(run.search ? { search: text(run.search, 1000) } : {}),
      ...(run.declined === true ? { declined: true } : {})
    }];
  }).slice(-RUNS_KEPT);
  const pendingInput = input.pending && typeof input.pending === "object" ? input.pending as Record<string, unknown> : undefined;
  const pendingAt = iso(pendingInput?.at);
  return {
    ...(typeof input.lookFor === "string" && input.lookFor.trim() ? { lookFor: text(input.lookFor) } : {}),
    lastAt,
    ...(pendingAt ? { pending: { at: pendingAt, sources: normalizeSources(pendingInput?.sources) } } : {}),
    runs
  };
}

export function readCollections(db: WorkMemoryDatabase): CollectionsState {
  const raw = db.getUiState<unknown>(COLLECTIONS_UI_KEY);
  const subjects: CollectionsState["subjects"] = {};
  const input = raw && typeof raw === "object" ? (raw as { subjects?: unknown }).subjects : undefined;
  if (input && typeof input === "object") {
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      if (key === MY_WORK || /^[a-z][a-z0-9_]*:[^\s]+$/.test(key)) subjects[key] = normalizeSubjectState(value);
    }
  }
  return { subjects };
}

function writeSubject(db: WorkMemoryDatabase, key: string, update: (current: CollectSubjectState) => CollectSubjectState): CollectSubjectState {
  return db.runInImmediateTransaction(() => {
    const state = readCollections(db);
    const next = normalizeSubjectState(update(state.subjects[key] ?? { lastAt: {}, runs: [] }));
    state.subjects[key] = next;
    db.setUiState(COLLECTIONS_UI_KEY, state);
    return next;
  });
}

/** "my_work", or the kind:id of an existing entity. */
export function collectSubject(db: WorkMemoryDatabase, raw: unknown): { key: string; entity?: EntityRecord } {
  const value = String(raw ?? "").trim();
  if (!value || value === MY_WORK) return { key: MY_WORK };
  const index = value.indexOf(":");
  const entity = index > 0 ? db.getEntity(value.slice(0, index), value.slice(index + 1)) : undefined;
  if (!entity) throw new Error(`Unknown subject: ${value}. Use my_work or the kind:id of an existing entity.`);
  return { key: refOf(entity), entity };
}

/** The cockpit sends a collection to the agent: remember what to look for, and that it is under way. */
export function saveCollectRequest(db: WorkMemoryDatabase, input: { subject?: unknown; lookFor?: unknown; sources?: unknown }) {
  const { key } = collectSubject(db, input.subject);
  const sources = normalizeSources(input.sources);
  const state = writeSubject(db, key, (current) => ({
    ...current,
    ...(input.lookFor !== undefined ? { lookFor: text(input.lookFor) || undefined } : {}),
    pending: { at: nowIso(), sources }
  }));
  return { subject: key, state };
}

/**
 * The agent finished a collection: each searched source is up to date at the time
 * of the search. Also when the user kept nothing (the documents were looked at);
 * never after a failure, so the next collection searches the same period again.
 */
export function recordCollection(db: WorkMemoryDatabase, raw: Record<string, unknown>) {
  const { key } = collectSubject(db, raw.subject);
  const sources = normalizeSources(raw.sources);
  if (!sources.length) throw new Error(`Name the sources searched: ${COLLECT_SOURCES.join(", ")}.`);
  const now = Date.now();
  const searchedAt = iso(raw.searchedAt) ?? new Date(now).toISOString();
  if (Date.parse(searchedAt) > now + 5 * 60 * 1000) throw new Error("searchedAt cannot be in the future.");
  const captureIds = (Array.isArray(raw.captureIds) ? raw.captureIds : []).map((id) => oneLine(id, 120)).filter(Boolean);
  for (const id of captureIds) if (!db.getCapture(id)) throw new Error(`Unknown capture: ${id}.`);
  const run: CollectRun = {
    at: new Date(now).toISOString(),
    searchedAt,
    sources,
    ...(raw.lookFor ? { lookFor: text(raw.lookFor) } : {}),
    found: count(raw.found),
    opened: count(raw.opened),
    kept: count(raw.kept ?? captureIds.length),
    captureIds,
    ...(raw.search ? { search: text(raw.search, 1000) } : {}),
    ...(raw.declined === true || raw.declined === "true" ? { declined: true } : {})
  };
  const state = writeSubject(db, key, (current) => {
    const lastAt = { ...current.lastAt };
    for (const source of sources) {
      if (!lastAt[source] || Date.parse(lastAt[source]!) < Date.parse(searchedAt)) lastAt[source] = searchedAt;
    }
    return { ...current, lastAt, pending: undefined, runs: [...current.runs, run] };
  });
  return { subject: key, run, state };
}

/** A collection sent from the cockpit that never came back is dropped. */
export function clearCollectPending(db: WorkMemoryDatabase, subject: unknown) {
  const { key } = collectSubject(db, subject);
  return { subject: key, state: writeSubject(db, key, (current) => ({ ...current, pending: undefined })) };
}

const day = (value: string | undefined) => value ? value.slice(0, 10) : undefined;

function collectedDocuments(db: WorkMemoryDatabase): CaptureRecord[] {
  return db.listCaptures({}).filter((capture) => capture.origin && capture.status !== "archived");
}

/**
 * What the agent needs to collect for a subject: what to look for, from when per
 * source, words and people to search with, and the documents already imported
 * (to skip them, or import only what a thread got since).
 */
export function collectStatus(db: WorkMemoryDatabase, raw: unknown) {
  const { key, entity } = collectSubject(db, raw);
  const state = readCollections(db).subjects[key] ?? { lastAt: {}, runs: [] };
  const windowStart = new Date(Date.now() - DEFAULT_WINDOW_DAYS * 864e5).toISOString();
  const neverCollected = !state.runs.length;
  const firstSince = entity && neverCollected && Date.parse(entity.createdAt) > Date.parse(windowStart) ? entity.createdAt : windowStart;
  const sources = Object.fromEntries(COLLECT_SOURCES.map((source) => [source, {
    ...(state.lastAt[source] ? { lastAt: state.lastAt[source] } : {}),
    since: state.lastAt[source] ?? firstSince
  }]));
  const work = listWork(db).items;
  const label = (ref: string) => {
    const index = ref.indexOf(":");
    return db.getEntity(ref.slice(0, index), ref.slice(index + 1))?.label ?? ref;
  };
  let context: Record<string, unknown>;
  if (entity) {
    const row = work.find((item) => item.ref === key);
    const relations = db.listEntityRelations({ kind: entity.kind, id: entity.id }).slice(0, 40);
    const linked = [...new Set(relations.map((relation) => relation.sourceKind === entity.kind && relation.sourceId === entity.id
      ? `${relation.targetKind}:${relation.targetId}` : `${relation.sourceKind}:${relation.sourceId}`))];
    context = {
      kind: entity.kind,
      ...(entity.description ? { description: entity.description.slice(0, 800) } : {}),
      ...(entity.aliases?.length ? { aliases: entity.aliases } : {}),
      ...(row ? { products: row.products.map((product) => product.label), requesters: row.requesters.map((person) => person.label) } : {}),
      linked: linked.slice(0, 30).map((ref) => ({ ref, label: label(ref) }))
    };
  } else {
    const products = db.listEntities("product").filter((product) => product.status !== "archived" && (product.focusLevel === "primary" || product.focusLevel === "supporting"));
    context = {
      products: products.map((product) => ({ ref: refOf(product), label: product.label, focus: product.focusLevel })),
      items: work.slice(0, 120).map((item) => ({ ref: item.ref, label: item.label, kind: item.kind, products: item.products.map((product) => product.label) })),
      people: [...new Set(work.flatMap((item) => item.requesters.map((person) => person.label)))].slice(0, 80)
    };
  }
  const collected = collectedDocuments(db)
    .sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)))
    .slice(0, 400)
    .map((capture) => ({
      captureId: capture.id,
      title: capture.title,
      tool: capture.origin!.tool,
      kind: capture.origin!.kind,
      externalId: capture.origin!.externalId,
      ...(capture.origin!.version ? { version: capture.origin!.version } : {}),
      ...(capture.origin!.date ? { date: capture.origin!.date } : {}),
      ...(capture.origin!.collectedFor ? { collectedFor: capture.origin!.collectedFor } : {})
    }));
  return {
    subject: key,
    label: entity?.label ?? "My work",
    ...(state.lookFor ? { lookFor: state.lookFor } : {}),
    sources,
    ...(state.pending ? { pending: state.pending } : {}),
    runs: state.runs.slice(-5),
    context,
    collected
  };
}

export interface CollectImport {
  title: string;
  body: string;
  origin: CaptureOrigin;
  contentType: ContentType;
  primary?: EntityRecord;
  related: EntityRecord[];
}

function entityAt(db: WorkMemoryDatabase, value: unknown, what: string): EntityRecord {
  const ref = String(value ?? "").trim();
  const index = ref.indexOf(":");
  const entity = index > 0 ? db.getEntity(ref.slice(0, index), ref.slice(index + 1)) : undefined;
  if (!entity) throw new Error(`${what} must be the kind:id of an existing entity: ${ref || "(empty)"}.`);
  return entity;
}

/** Check one document the agent wants to import, before anything is written. */
export function normalizeCollectImport(db: WorkMemoryDatabase, raw: Record<string, unknown>): CollectImport {
  const title = oneLine(raw.title, 300);
  if (!title) throw new Error("A collected document needs a title.");
  const body = String(raw.body ?? "").replace(/\r\n?/g, "\n").trim();
  if (!body) throw new Error("A collected document needs its text (body).");
  if (body.length > 200000) throw new Error("The document is too long (200 000 characters at most): import the relevant part.");
  const kind = String(raw.kind ?? "");
  if (!(CAPTURE_ORIGIN_KINDS as readonly string[]).includes(kind)) throw new Error(`kind must be one of ${CAPTURE_ORIGIN_KINDS.join(", ")}.`);
  const externalId = oneLine(raw.externalId, 500);
  if (!externalId) throw new Error("externalId is required: the id of the document, thread or conversation in its tool.");
  const tool = oneLine(raw.tool || "google", 40).toLowerCase();
  const url = oneLine(raw.url, 2000);
  if (url && !/^https:\/\//i.test(url)) throw new Error("url must be an https link to the original.");
  const dateValue = oneLine(raw.date, 40);
  const date = dateValue ? (/^\d{4}-\d{2}-\d{2}$/.test(dateValue) ? dateValue : day(iso(dateValue))) : undefined;
  if (dateValue && !date) throw new Error("date must be YYYY-MM-DD (the day of the meeting or of the last message).");
  const participants = [...new Set((Array.isArray(raw.participants) ? raw.participants : typeof raw.participants === "string" ? raw.participants.split(",") : [])
    .map((name) => oneLine(name, 120)).filter(Boolean))].slice(0, 40);
  const { key } = collectSubject(db, raw.subject);
  const primary = raw.primaryEntity ? entityAt(db, raw.primaryEntity, "primaryEntity") : key !== MY_WORK ? entityAt(db, key, "subject") : undefined;
  const related = (Array.isArray(raw.relatedEntities) ? raw.relatedEntities : []).slice(0, 20).map((ref) => entityAt(db, ref, "relatedEntities"))
    .filter((entity) => !primary || refOf(entity) !== refOf(primary));
  const contentType = raw.contentType === undefined ? (kind === "meeting" ? "meeting" : "document") : String(raw.contentType);
  if (!isContentType(contentType)) throw new Error(`Unknown contentType: ${contentType}.`);
  const version = oneLine(raw.version, 200), originalTitle = oneLine(raw.originalTitle, 300);
  return {
    title,
    body,
    contentType,
    primary,
    related: [...new Map(related.map((entity) => [refOf(entity), entity])).values()],
    origin: {
      tool,
      kind: kind as CaptureOrigin["kind"],
      externalId,
      ...(originalTitle && originalTitle !== title ? { title: originalTitle } : {}),
      ...(version ? { version } : {}),
      ...(url ? { url } : {}),
      ...(date ? { date } : {}),
      ...(participants.length ? { participants } : {}),
      collectedFor: key,
      collectedAt: nowIso()
    }
  };
}

/** Earlier imports of the same document (same tool and external id), newest first. */
export function previousImports(db: WorkMemoryDatabase, origin: Pick<CaptureOrigin, "tool" | "externalId">): CaptureRecord[] {
  return collectedDocuments(db)
    .filter((capture) => capture.origin!.tool === origin.tool && capture.origin!.externalId === origin.externalId)
    .sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)));
}
