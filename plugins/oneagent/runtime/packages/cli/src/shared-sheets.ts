import {
  WORK_STEPS, WORK_STEP_LABELS, type PmProblemState, type WorkStep,
  createId,
  isPmItemKind,
  mergePmMetadata,
  nowIso,
  pmSourceUrl,
  type EntityRecord
} from "../../shared/src/index.ts";
import type { WorkMemoryDatabase } from "../../storage/src/index.ts";
import { createTopic, getPmWorkflow, listPmWorkflows, pmOf, updateTopicFields, topicItems } from "./pm-workflows.ts";
import { ONE_PATH, stepOfState, type ProposedFacts } from "./topics.ts";

/**
 * Shared sheets: the spreadsheets the user follows with another team or on a
 * project (a sync sheet, a project follow-up sheet). OneAgent never reads or
 * writes the sheet itself: the agent reads it with the user's Google tools and
 * hands the values over, and writes the cells OneAgent prepared once the user
 * agreed. OneAgent keeps, per sheet, what each column means, which rows are the
 * user's, the last values read and the link between each row and its topic
 * (or task). Sheets are made for people: rows have no stable id, are renamed,
 * moved and archived, so a row is recognised by its content; a doubt becomes a
 * "same row?" question for the user, on the row. The last read is kept whole
 * (the mirror): the cockpit shows the sheet as it is, each row with its topic,
 * and the user decides row by row; what changed on a followed row is taken into
 * its topic at once. Stored in ui_state, so it follows the memory database and
 * its backups.
 */
export const SHARED_SHEETS_UI_KEY = "sharedSheets";
export const SHEET_ROLES = ["title", "owner", "expected", "due", "status", "comment", "priority", "info", "ignore"] as const;
export type SheetRole = (typeof SHEET_ROLES)[number];
/** Columns OneAgent may write, only on the user's rows. */
export const SHEET_WRITABLE_ROLES = ["status", "comment", "due"] as const;
/** What a sheet follows: a team, a project, a product... The items it creates belong to it. */
export const SHEET_LINK_KINDS = ["team", "project", "product", "initiative", "person", "domain", "subdomain"] as const;
/** What a new row becomes. */
export const SHEET_NEW_ROW_CHOICES = ["item", "task", "link", "skip"] as const;
/** A row read, or decided, with the types there were before: each is an item with its facts. */
const OLD_ROW_CHOICES = new Set(["commitment", "feature_request", "problem", "feature", "dependency"]);
type NewRowChoice = (typeof SHEET_NEW_ROW_CHOICES)[number];

const MAX_ROWS = 2000, MAX_COLUMNS = 60, MAX_CELL = 2000, EVENTS_KEPT = 20, HISTORY_KEPT = 40;
const MATCH = 0.75, ASK = 0.45;
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const REF = /^[a-z][a-z0-9_-]*:[A-Za-z0-9][A-Za-z0-9._-]*$/;
const TEXT_ROLES = new Set<SheetRole>(["title", "expected", "comment", "info"]);
const WEIGHTS: Partial<Record<SheetRole, number>> = { title: 0.45, expected: 0.15, comment: 0.08, info: 0.04, owner: 0.1, due: 0.05, status: 0.03, priority: 0.02 };
const SINGLE_ROLES: SheetRole[] = ["title", "owner", "expected", "due", "status", "comment", "priority"];

export interface SheetColumn { index: number; header: string; role: SheetRole; writable?: true }
export interface SheetEvent { at: string; kind: "read" | "sent" | "linked"; text: string }
export interface SheetRowLink {
  key: string;
  /** The topic this row is (kind:id), or the task it became. */
  ref?: string;
  taskId?: string;
  /** Decided "not about me": kept so the row is not proposed again. */
  ignored?: true;
  /** The row is the user's: OneAgent may write its writable columns. */
  mine?: true;
  /** Sheet row number (1-based) and cells when last read. */
  row: number;
  cells: string[];
  /** Earlier titles of a renamed row. */
  titles?: string[];
  /** Gone from the tab and kept open by the user. */
  missingSince?: string;
  /** A comment the user wants written in the sheet at the next send. */
  note?: { text: string; mode: "append" | "replace"; at: string };
  /** What to write in the row, drafted by the agent from the topic and checked by the user. */
  draft?: SheetDraft;
  events?: SheetEvent[];
  linkedAt: string;
}
/** An update of one of the user's rows: the status, a comment added below what is there, their date. */
export interface SheetDraft { at: string; by: "agent" | "user"; status?: string; comment?: string; due?: string }
export interface SheetCandidate { ref: string; label: string; kind?: string; score: number; byAgent?: boolean; why?: string }
/**
 * The last read of a sheet, whole: every row as it is, what changed on the
 * followed rows (and what it did to their topics), the topics the other rows
 * may be, and the rows that may be a followed row renamed (row → its key).
 */
export interface SheetMirror {
  readAt: string;
  header: string[];
  warnings: string[];
  rows: Array<{ row: number; cells: string[] }>;
  changed: Record<string, { fields: SheetChangeField[]; taken: string[] }>;
  suggest: Record<string, { candidates: SheetCandidate[]; link?: string }>;
  doubts: Record<string, string>;
}
export interface SheetChangeField { column: number; header: string; role: SheetRole; from: string; to: string; yours: boolean }
export interface SheetChange {
  id: string;
  type: "new" | "changed" | "same_row" | "gone";
  row?: number;
  key?: string;
  ref?: string;
  taskId?: string;
  label?: string;
  kind?: string;
  title?: string;
  cells?: string[];
  owner?: string;
  mine?: boolean;
  suggested?: NewRowChoice;
  suggestedLink?: string;
  /** What the row says is known about the item: who asked, who it was promised to, who it waits on. */
  facts?: ProposedFacts;
  candidates?: SheetCandidate[];
  /** A new row already done in the sheet (not proposed) or on hold there (set aside, proposed again later). */
  state?: "done" | "on_hold";
  /** The row's status as the sheet writes it. */
  status?: string;
  due?: string;
  /** The date as the sheet writes it, and what the row expects. */
  dueText?: string;
  expected?: string;
  fields?: SheetChangeField[];
  score?: number;
  clues?: Array<{ header: string; role: SheetRole; same: boolean }>;
  effects?: string[];
  lastRow?: number;
}
/** A read left waiting for decisions by an earlier version: it becomes the mirror (mirrorFromPlan). */
export interface SheetReadPlan {
  id: string;
  readAt: string;
  createdAt: string;
  header: string[];
  warnings: string[];
  rows: Array<{ row: number; cells: string[] }>;
  changes: SheetChange[];
  /** Rows matched with certainty (unchanged, moved or changed): key → row. */
  matches: Array<{ key: string; row: number }>;
  /** Rows set aside earlier that left the tab: forgotten when the updates are applied. */
  dropped?: string[];
  unchanged: number;
  notAboutYou: number;
}
export interface SheetSendCell {
  id: string;
  key: string;
  ref: string;
  label: string;
  row: number;
  column: number;
  letter: string;
  a1: string;
  header: string;
  role: SheetRole;
  from: string;
  to: string;
  reason: string;
  conflict?: { before: string; now: string };
}
export interface SheetSendPlan { id: string; readAt: string; createdAt: string; cells: SheetSendCell[]; skipped: string[]; requestedAt?: string }
export interface SharedSheet {
  id: string;
  label: string;
  url: string;
  spreadsheetId: string;
  gid?: string;
  tab?: string;
  headerRow: number;
  linkedTo?: string;
  product?: string;
  meeting?: string;
  columns: SheetColumn[];
  mine: string[];
  awaited: string[];
  statusWords: Record<string, string>;
  doneWords: string[];
  lateWords: string[];
  rows: SheetRowLink[];
  lastReadAt?: string;
  mirror?: SheetMirror;
  /** When the user last looked at the sheet in the cockpit: what was read after it is new to them. */
  seenAt?: string;
  sendPlan?: SheetSendPlan;
  request?: { kind: SheetRequestKind; at: string };
  history: Array<{ at: string; kind: string; text: string }>;
  createdAt: string;
  updatedAt: string;
}
type SheetRequestKind = "read" | "send" | "connect" | "meeting" | "draft";
const REQUEST_KINDS: SheetRequestKind[] = ["read", "send", "connect", "meeting", "draft"];
interface SheetsState { sheets: SharedSheet[] }

// ---------------------------------------------------------------- helpers

const str = (value: unknown, max = MAX_CELL) => String(value ?? "").replace(/\r\n?/g, "\n").trim().slice(0, max);
const oneLine = (value: unknown, max = 300) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
/** Compare text the way people read it: no case, no accents, no punctuation. */
export const normText = (value: unknown) => String(value ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const sameValue = (a: unknown, b: unknown) => oneLine(a, MAX_CELL) === oneLine(b, MAX_CELL);
const tokenCache = new Map<string, Set<string>>();
const tokens = (value: unknown) => {
  const text = String(value ?? "");
  let found = tokenCache.get(text);
  if (!found) {
    found = new Set(normText(text).split(" ").filter((token) => token.length > 1 || /\d/.test(token)));
    if (tokenCache.size > 20000) tokenCache.clear();
    tokenCache.set(text, found);
  }
  return found;
};
function dice(a: unknown, b: unknown): number {
  const left = tokens(a), right = tokens(b);
  if (!left.size && !right.size) return 1;
  if (!left.size || !right.size) return 0;
  let shared = 0;
  for (const token of left) if (right.has(token)) shared += 1;
  return (2 * shared) / (left.size + right.size);
}
const containsPhrase = (text: unknown, phrase: unknown) => { const t = normText(text), p = normText(phrase); return Boolean(p) && ` ${t} `.includes(` ${p} `); };
const list = (value: unknown, field: string, max = 30): string[] => {
  if (value === undefined || value === null || value === "") return [];
  const items = Array.isArray(value) ? value : String(value).split(",");
  if (items.length > max) throw new Error(`${field}: ${max} values at most.`);
  return [...new Set(items.map((item) => oneLine(item, 120)).filter(Boolean))];
};
const refOf = (entity: Pick<EntityRecord, "kind" | "id">) => `${entity.kind}:${entity.id}`;
const entityOf = (db: WorkMemoryDatabase, ref: string | undefined) => {
  if (!ref || !REF.test(ref)) return undefined;
  const [kind, ...rest] = ref.split(":");
  return db.getEntity(kind, rest.join(":"));
};
export function columnLetter(index: number): string {
  let n = index + 1, letters = "";
  while (n > 0) { const r = (n - 1) % 26; letters = String.fromCharCode(65 + r) + letters; n = Math.floor((n - 1) / 26); }
  return letters;
}
function a1(sheet: SharedSheet, column: number, row: number): string {
  const cell = `${columnLetter(column)}${row}`;
  if (!sheet.tab) return cell;
  return /^[A-Za-z0-9_]+$/.test(sheet.tab) ? `${sheet.tab}!${cell}` : `'${sheet.tab.replace(/'/g, "''")}'!${cell}`;
}
/** A link that opens the sheet on a row. */
export function sheetRowUrl(sheet: Pick<SharedSheet, "spreadsheetId" | "gid">, row?: number): string {
  const base = `https://docs.google.com/spreadsheets/d/${sheet.spreadsheetId}/edit`;
  const hash = [sheet.gid !== undefined ? `gid=${sheet.gid}` : "", row ? `range=A${row}` : ""].filter(Boolean).join("&");
  return hash ? `${base}#${hash}` : base;
}
/** The spreadsheet id and tab id of a Google Sheets link. */
export function parseSheetUrl(value: unknown): { spreadsheetId: string; gid?: string } {
  const text = str(value, 2048);
  let url: URL;
  try { url = new URL(text); } catch { throw new Error("Give the link of the Google Sheet (https://docs.google.com/spreadsheets/d/…)."); }
  const match = url.pathname.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]{10,})/);
  if (url.protocol !== "https:" || url.hostname !== "docs.google.com" || !match || url.username || url.password) throw new Error("Give the link of the Google Sheet (https://docs.google.com/spreadsheets/d/…).");
  const gid = (url.hash.match(/gid=(\d+)/) || url.search.match(/gid=(\d+)/) || [])[1];
  return { spreadsheetId: match[1], ...(gid !== undefined ? { gid } : {}) };
}

const MONTHS: Record<string, number> = {
  janvier: 1, janv: 1, january: 1, jan: 1, fevrier: 2, fevr: 2, fev: 2, february: 2, feb: 2, mars: 3, march: 3, mar: 3, avril: 4, avr: 4, april: 4, apr: 4,
  mai: 5, may: 5, juin: 6, june: 6, jun: 6, juillet: 7, juil: 7, july: 7, jul: 7, aout: 8, august: 8, aug: 8, septembre: 9, sept: 9, september: 9, sep: 9,
  octobre: 10, oct: 10, october: 10, novembre: 11, nov: 11, november: 11, decembre: 12, dec: 12, december: 12
};
const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
const validDay = (y: number, m: number, d: number) => m >= 1 && m <= 12 && d >= 1 && d <= lastDay(y, m) && y >= 2000 && y <= 2100;
/**
 * A date as people write it in a sheet, as a deadline OneAgent understands:
 * a day (YYYY-MM-DD) or a quarter (YYYY-Qn). 15/01/2027, 2027-01-15, T1 2027,
 * Q1 2027, "fin janvier" (the end of the next January). Undefined when unclear.
 */
export function parseSheetDate(value: unknown, today = new Date().toISOString().slice(0, 10)): string | undefined {
  const text = normText(value);
  if (!text) return undefined;
  let m = String(value).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m && validDay(+m[1], +m[2], +m[3])) return `${m[1]}-${m[2]}-${m[3]}`;
  m = String(value).trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  if (m) {
    const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    if (validDay(year, +m[2], +m[1])) return `${year}-${pad(+m[2])}-${pad(+m[1])}`;
    return undefined;
  }
  // A spreadsheet serial day (days since 1899-12-30), when values come unformatted.
  if (/^\d{5}$/.test(text) && +text > 36000 && +text < 73000) return new Date(Date.UTC(1899, 11, 30) + Number(text) * 86400000).toISOString().slice(0, 10);
  m = text.match(/^(?:t|q|trimestre |quarter )?([1-4]) ?(\d{4})$/) || text.match(/^(?:t|q)([1-4]) (\d{4})$/);
  if (m && /^(t|q|trimestre|quarter)/.test(text)) return `${m[2]}-Q${m[1]}`;
  m = text.match(/^(\d{4}) (?:t|q)([1-4])$/);
  if (m) return `${m[1]}-Q${m[2]}`;
  const words = text.split(" ");
  const monthAt = words.findIndex((word) => MONTHS[word] !== undefined);
  if (monthAt >= 0) {
    const month = MONTHS[words[monthAt]];
    const yearWord = words.slice(monthAt + 1).find((word) => /^\d{4}$/.test(word));
    const now = new Date(`${today}T00:00:00Z`);
    const year = yearWord ? Number(yearWord) : (month < now.getUTCMonth() + 1 ? now.getUTCFullYear() + 1 : now.getUTCFullYear());
    const before = words.slice(0, monthAt).join(" ");
    const dayWord = words.slice(0, monthAt).find((word) => /^\d{1,2}$/.test(word));
    if (dayWord && validDay(year, month, Number(dayWord))) return `${year}-${pad(month)}-${pad(Number(dayWord))}`;
    const day = /\b(mi|mid|milieu)\b/.test(before) ? 15 : /\b(debut|early|beginning|start)\b/.test(before) ? 1 : lastDay(year, month);
    if (year >= 2000 && year <= 2100) return `${year}-${pad(month)}-${pad(day)}`;
  }
  return undefined;
}
/** A day written the way the sheet writes its dates (15/01/2027, or 2027-01-15). */
function formatSheetDate(day: string, like: string): string {
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(like.trim()) || !like.trim()) return `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;
  return day;
}

// ---------------------------------------------------------------- store

function normalizeColumns(value: unknown): SheetColumn[] {
  if (!Array.isArray(value) || !value.length) throw new Error("Give the columns of the sheet: at least the one with the title of each row.");
  if (value.length > MAX_COLUMNS) throw new Error(`${MAX_COLUMNS} columns at most.`);
  const columns = value.map((raw) => {
    const input = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
    const index = typeof input.index === "number" ? input.index : typeof input.letter === "string" ? letterIndex(input.letter) : NaN;
    if (!Number.isInteger(index) || index < 0 || index >= 200) throw new Error("Each column needs its index (0 for A) or its letter.");
    const role = String(input.role ?? "info") as SheetRole;
    if (!(SHEET_ROLES as readonly string[]).includes(role)) throw new Error(`Unknown column meaning: ${role}. Use ${SHEET_ROLES.join(", ")}.`);
    const writable = input.writable === true || input.writable === "true";
    if (writable && !(SHEET_WRITABLE_ROLES as readonly string[]).includes(role)) throw new Error(`OneAgent only writes the status, the comment or the date of the user's rows, not a ${role} column.`);
    return { index, header: oneLine(input.header, 200), role, ...(writable ? { writable: true as const } : {}) };
  });
  if (new Set(columns.map((column) => column.index)).size !== columns.length) throw new Error("Each column appears once.");
  for (const role of SINGLE_ROLES) if (columns.filter((column) => column.role === role).length > 1) throw new Error(`Only one column can be the ${role}.`);
  if (!columns.some((column) => column.role === "title")) throw new Error("One column must be the title of each row (role title).");
  return columns.sort((a, b) => a.index - b.index);
}
function letterIndex(letter: string): number {
  const text = letter.trim().toUpperCase();
  if (!/^[A-Z]{1,2}$/.test(text)) return NaN;
  return [...text].reduce((total, char) => total * 26 + char.charCodeAt(0) - 64, 0) - 1;
}
function normalizeWords(value: unknown): Record<string, string> {
  if (value === undefined || value === null) return {};
  if (typeof value !== "object" || Array.isArray(value)) throw new Error("statusWords maps a step (step:<id>), a phase (state:<phase>) or a closure (closed:<closure>) to the word written in the sheet.");
  const words: Record<string, string> = {};
  for (const [key, word] of Object.entries(value as Record<string, unknown>)) {
    if (!/^(step|state|closed):[a-z0-9_-]{1,64}$/.test(key)) throw new Error(`Invalid status key: ${key}. Use step:<id>, state:<phase> or closed:<closure>.`);
    const text = oneLine(word, 120);
    if (text) words[key] = text;
  }
  return words;
}
function normalizeLink(raw: unknown): SheetRowLink | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const input = raw as Record<string, unknown>;
  const row = Number(input.row);
  if (typeof input.key !== "string" || !Number.isInteger(row) || row < 1) return undefined;
  const note = input.note && typeof input.note === "object" ? input.note as Record<string, unknown> : undefined;
  return {
    key: input.key,
    ...(typeof input.ref === "string" && REF.test(input.ref) ? { ref: input.ref } : {}),
    ...(typeof input.taskId === "string" ? { taskId: input.taskId } : {}),
    ...(input.ignored === true ? { ignored: true as const } : {}),
    ...(input.mine === true ? { mine: true as const } : {}),
    row,
    cells: (Array.isArray(input.cells) ? input.cells : []).slice(0, 200).map((cell) => str(cell)),
    ...(Array.isArray(input.titles) && input.titles.length ? { titles: input.titles.map((title) => oneLine(title)).slice(-5) } : {}),
    ...(typeof input.missingSince === "string" ? { missingSince: input.missingSince } : {}),
    ...(note && typeof note.text === "string" && note.text.trim() ? { note: { text: str(note.text), mode: note.mode === "replace" ? "replace" as const : "append" as const, at: String(note.at ?? nowIso()) } } : {}),
    ...(Array.isArray(input.events) && input.events.length ? { events: (input.events as SheetEvent[]).filter((event) => event && typeof event.text === "string").slice(-EVENTS_KEPT) } : {}),
    ...(input.draft && typeof input.draft === "object" ? (() => { const draft = draftOf(input.draft as Record<string, unknown>); return draft ? { draft } : {}; })() : {}),
    linkedAt: typeof input.linkedAt === "string" ? input.linkedAt : nowIso()
  };
}
function draftOf(input: Record<string, unknown>): SheetDraft | undefined {
  const draft: SheetDraft = { at: typeof input.at === "string" ? input.at : nowIso(), by: input.by === "user" ? "user" : "agent" };
  for (const key of ["status", "comment", "due"] as const) { const text = key === "comment" ? str(input[key]) : oneLine(input[key], 300); if (text) draft[key] = text; }
  return draft.status || draft.comment || draft.due ? draft : undefined;
}
function mirrorOf(raw: unknown): SheetMirror | undefined {
  const input = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  if (typeof input.readAt !== "string" || !Array.isArray(input.rows)) return undefined;
  const record = <T>(value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? value : {}) as Record<string, T>;
  return {
    readAt: input.readAt,
    header: (Array.isArray(input.header) ? input.header : []).map((cell) => str(cell, 300)),
    warnings: (Array.isArray(input.warnings) ? input.warnings : []).map((warning) => oneLine(warning, 500)),
    rows: (input.rows as Array<Record<string, unknown>>).filter((row) => row && Number.isInteger(row.row) && Array.isArray(row.cells)).map((row) => ({ row: row.row as number, cells: (row.cells as unknown[]).map((cell) => str(cell)) })),
    changed: record(input.changed), suggest: record(input.suggest), doubts: record(input.doubts)
  };
}
/**
 * A read left waiting for decisions by an earlier version becomes the mirror:
 * its rows show as they are, where the followed rows stand; what changed on
 * them is taken at the next read, and a followed row gone from the tab is kept
 * open, marked gone.
 */
function mirrorFromPlan(plan: SheetReadPlan, links: SheetRowLink[]): SheetMirror | undefined {
  if (!plan || !Array.isArray(plan.rows) || typeof plan.readAt !== "string") return undefined;
  const mirror: SheetMirror = { readAt: plan.readAt, header: plan.header ?? [], warnings: plan.warnings ?? [], rows: plan.rows, changed: {}, suggest: {}, doubts: {} };
  const byKey = new Map(links.map((link) => [link.key, link]));
  for (const match of plan.matches ?? []) { const link = byKey.get(match.key); if (link) link.row = match.row; }
  for (const change of plan.changes ?? []) {
    const link = change.key ? byKey.get(change.key) : undefined;
    if (change.type === "changed" && link && change.row) link.row = change.row;
    else if (change.type === "same_row" && link && change.row) mirror.doubts[String(change.row)] = link.key;
    else if (change.type === "gone" && link && !link.ignored && !link.missingSince) link.missingSince = plan.readAt;
    else if (change.type === "new" && change.row && !change.key && change.candidates?.length) mirror.suggest[String(change.row)] = { candidates: change.candidates, ...(change.suggestedLink ? { link: change.suggestedLink } : {}) };
  }
  return mirror;
}
function normalizeSheet(raw: unknown): SharedSheet | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const input = raw as Record<string, unknown>;
  if (typeof input.id !== "string" || typeof input.spreadsheetId !== "string" || !Array.isArray(input.columns)) return undefined;
  try {
    const rows = (Array.isArray(input.rows) ? input.rows : []).map(normalizeLink).filter((link): link is SheetRowLink => Boolean(link));
    const mirror = input.mirror && typeof input.mirror === "object" ? mirrorOf(input.mirror) : input.pending && typeof input.pending === "object" ? mirrorFromPlan(input.pending as SheetReadPlan, rows) : undefined;
    return {
      id: input.id,
      label: oneLine(input.label, 200) || "Shared sheet",
      url: String(input.url ?? sheetRowUrl({ spreadsheetId: input.spreadsheetId as string })),
      spreadsheetId: input.spreadsheetId,
      ...(typeof input.gid === "string" ? { gid: input.gid } : {}),
      ...(typeof input.tab === "string" && input.tab ? { tab: input.tab } : {}),
      headerRow: Number.isInteger(input.headerRow) && (input.headerRow as number) > 0 ? input.headerRow as number : 1,
      ...(typeof input.linkedTo === "string" && REF.test(input.linkedTo) ? { linkedTo: input.linkedTo } : {}),
      ...(typeof input.product === "string" && REF.test(input.product) ? { product: input.product } : {}),
      ...(typeof input.meeting === "string" && input.meeting ? { meeting: oneLine(input.meeting) } : {}),
      columns: normalizeColumns(input.columns),
      mine: list(input.mine, "mine"),
      awaited: list(input.awaited, "awaited"),
      statusWords: normalizeWords(input.statusWords),
      doneWords: list(input.doneWords, "doneWords"),
      lateWords: list(input.lateWords, "lateWords"),
      rows,
      ...(typeof input.lastReadAt === "string" ? { lastReadAt: input.lastReadAt } : {}),
      ...(mirror ? { mirror } : {}),
      ...(typeof input.seenAt === "string" ? { seenAt: input.seenAt } : {}),
      ...(input.sendPlan && typeof input.sendPlan === "object" ? { sendPlan: input.sendPlan as SheetSendPlan } : {}),
      ...(input.request && typeof input.request === "object" ? { request: input.request as SharedSheet["request"] } : {}),
      history: (Array.isArray(input.history) ? input.history : []).slice(-HISTORY_KEPT) as SharedSheet["history"],
      createdAt: typeof input.createdAt === "string" ? input.createdAt : nowIso(),
      updatedAt: typeof input.updatedAt === "string" ? input.updatedAt : nowIso()
    };
  } catch {
    return undefined;
  }
}
export function readSharedSheets(db: WorkMemoryDatabase): SheetsState {
  const raw = db.getUiState<{ sheets?: unknown[] }>(SHARED_SHEETS_UI_KEY);
  return { sheets: (Array.isArray(raw?.sheets) ? raw!.sheets : []).map(normalizeSheet).filter((sheet): sheet is SharedSheet => Boolean(sheet)) };
}
function writeSheets<T>(db: WorkMemoryDatabase, update: (state: SheetsState) => T): T {
  return db.runInImmediateTransaction(() => {
    const state = readSharedSheets(db);
    const result = update(state);
    db.setUiState(SHARED_SHEETS_UI_KEY, state);
    retire(db);
    return result;
  });
}

/** The Inbox entry older versions filed for a read of a sheet (Inbox item type). */
export const SHEET_REVIEW_TYPE = "sheet_review" as const;
const retire = (db: WorkMemoryDatabase) => { for (const item of db.listInboxFiltered({ status: "pending", types: [SHEET_REVIEW_TYPE], limit: 500 })) db.updateInboxStatus(item.id, "superseded"); };
/**
 * Reading a sheet files nothing in the Inbox: its rows show in Product → Shared
 * sheets, each with its topic. The entries older versions filed leave the Inbox.
 */
export function retireSheetReviews(db: WorkMemoryDatabase) {
  if (!db.listInboxFiltered({ status: "pending", types: [SHEET_REVIEW_TYPE], limit: 1 }).length) return;
  db.runInImmediateTransaction(() => retire(db));
}
function findSheet(state: SheetsState, id: unknown): SharedSheet {
  const sheet = state.sheets.find((candidate) => candidate.id === String(id ?? ""));
  if (!sheet) throw new Error(`No shared sheet ${String(id ?? "")}. Use list_shared_sheets to see them.`);
  return sheet;
}
const pushHistory = (sheet: SharedSheet, kind: string, text: string) => { sheet.history = [...sheet.history, { at: nowIso(), kind, text }].slice(-HISTORY_KEPT); sheet.updatedAt = nowIso(); };
const pushEvent = (link: SheetRowLink, kind: SheetEvent["kind"], text: string, at = nowIso()) => { link.events = [...(link.events ?? []), { at, kind, text: oneLine(text, 500) }].slice(-EVENTS_KEPT); };

/**
 * Connect a sheet, or change how it is read. Only the given fields change on an
 * existing sheet; its rows and their links stay.
 */
export function saveSharedSheet(db: WorkMemoryDatabase, raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("A shared sheet definition must be a JSON object.");
  const input = raw as Record<string, unknown>;
  const allowed = ["id", "label", "url", "tab", "headerRow", "linkedTo", "product", "meeting", "columns", "mine", "awaited", "statusWords", "doneWords", "lateWords"];
  for (const key of Object.keys(input)) if (!allowed.includes(key)) throw new Error(`Unknown shared sheet field: ${key}.`);
  const checkLinked = (value: unknown, field: string, kinds: readonly string[]) => {
    if (value === null || value === "") return null;
    const ref = String(value);
    const entity = entityOf(db, ref);
    if (!entity) throw new Error(`${field} does not exist: ${ref}`);
    if (!kinds.includes(entity.kind)) throw new Error(`${field} must be a ${kinds.join(", ")}.`);
    return ref;
  };
  return writeSheets(db, (state) => {
    const existing = input.id !== undefined ? state.sheets.find((sheet) => sheet.id === input.id) : undefined;
    if (input.id !== undefined && !existing && !ID.test(String(input.id))) throw new Error("A sheet id is lowercase letters, digits and dashes.");
    const base: Partial<SharedSheet> = existing ? { ...existing } : {};
    if (input.url !== undefined || !existing) {
      const parsed = parseSheetUrl(input.url);
      Object.assign(base, { spreadsheetId: parsed.spreadsheetId, url: str(input.url, 2048) });
      if (parsed.gid !== undefined) base.gid = parsed.gid; else delete base.gid;
    }
    if (input.label !== undefined) base.label = oneLine(input.label, 200);
    if (input.tab !== undefined) { const tab = oneLine(input.tab, 120); if (tab) base.tab = tab; else delete base.tab; }
    if (input.headerRow !== undefined) {
      const headerRow = Number(input.headerRow);
      if (!Number.isInteger(headerRow) || headerRow < 1 || headerRow > 100) throw new Error("headerRow is the sheet row of the column titles (1 to 100).");
      base.headerRow = headerRow;
    }
    if (input.linkedTo !== undefined) { const ref = checkLinked(input.linkedTo, "linkedTo", SHEET_LINK_KINDS); if (ref) base.linkedTo = ref; else delete base.linkedTo; }
    if (input.product !== undefined) { const ref = checkLinked(input.product, "product", ["product"]); if (ref) base.product = ref; else delete base.product; }
    if (input.meeting !== undefined) { const meeting = oneLine(input.meeting); if (meeting) base.meeting = meeting; else delete base.meeting; }
    if (input.columns !== undefined) base.columns = normalizeColumns(input.columns);
    for (const field of ["mine", "awaited", "doneWords", "lateWords"] as const) if (input[field] !== undefined) base[field] = list(input[field], field);
    if (input.statusWords !== undefined) base.statusWords = normalizeWords(input.statusWords);
    if (!base.columns) throw new Error("Give the columns of the sheet: at least the one with the title of each row.");
    if (!base.label) base.label = base.tab || "Shared sheet";
    const id = existing?.id ?? (input.id !== undefined ? String(input.id) : uniqueSheetId(state, base.label!));
    const sheet: SharedSheet = {
      id, label: base.label!, url: base.url!, spreadsheetId: base.spreadsheetId!, ...(base.gid !== undefined ? { gid: base.gid } : {}), ...(base.tab ? { tab: base.tab } : {}),
      headerRow: base.headerRow ?? 1, ...(base.linkedTo ? { linkedTo: base.linkedTo } : {}), ...(base.product ? { product: base.product } : {}), ...(base.meeting ? { meeting: base.meeting } : {}),
      columns: base.columns, mine: base.mine ?? [], awaited: base.awaited ?? [], statusWords: base.statusWords ?? {}, doneWords: base.doneWords ?? [], lateWords: base.lateWords ?? [],
      rows: base.rows ?? [], ...(base.lastReadAt ? { lastReadAt: base.lastReadAt } : {}), ...(base.mirror ? { mirror: base.mirror } : {}), ...(base.seenAt ? { seenAt: base.seenAt } : {}), ...(base.sendPlan ? { sendPlan: base.sendPlan } : {}),
      ...(base.request ? { request: base.request } : {}), history: base.history ?? [], createdAt: base.createdAt ?? nowIso(), updatedAt: nowIso()
    };
    if (!existing) pushHistory(sheet, "connected", `Connected${sheet.linkedTo ? ` to ${sheet.linkedTo}` : ""}`);
    // A change of columns makes the last read stale: read the sheet again.
    if (existing && input.columns !== undefined) { delete sheet.mirror; delete sheet.sendPlan; }
    state.sheets = existing ? state.sheets.map((candidate) => candidate.id === id ? sheet : candidate) : [...state.sheets, sheet];
    return { sheet: sheetSummary(db, sheet), created: !existing };
  });
}
function uniqueSheetId(state: SheetsState, label: string): string {
  const base = normText(label).replace(/ /g, "-").slice(0, 50).replace(/-+$/g, "") || "sheet";
  let id = base;
  for (let n = 2; state.sheets.some((sheet) => sheet.id === id); n += 1) id = `${base}-${n}`;
  return id;
}
export function deleteSharedSheet(db: WorkMemoryDatabase, id: unknown) {
  return writeSheets(db, (state) => {
    const sheet = findSheet(state, id);
    state.sheets = state.sheets.filter((candidate) => candidate !== sheet);
    return { deleted: sheet.id, label: sheet.label };
  });
}
/** Drop the cells prepared for a send. */
export function discardSheetPlan(db: WorkMemoryDatabase, id: unknown, kind: unknown) {
  return writeSheets(db, (state) => {
    const sheet = findSheet(state, id);
    if (kind !== "send") throw new Error("Only the cells prepared for a send (send) are discarded: a read is the sheet as it is.");
    delete sheet.sendPlan;
    sheet.updatedAt = nowIso();
    return { sheet: sheet.id, discarded: kind };
  });
}

/** The cockpit asked the agent to read or write a sheet: shown as under way until the agent answers. */
export function setSheetRequest(db: WorkMemoryDatabase, id: unknown, kind: unknown) {
  return writeSheets(db, (state) => {
    const sheet = findSheet(state, id);
    if (kind === null || kind === "" || kind === undefined) delete sheet.request;
    else {
      if (!(REQUEST_KINDS as string[]).includes(String(kind))) throw new Error("Unknown request.");
      sheet.request = { kind: kind as SheetRequestKind, at: nowIso() };
      if (kind === "send" && sheet.sendPlan) sheet.sendPlan.requestedAt = sheet.request.at;
    }
    return { sheet: sheet.id, request: sheet.request ?? null };
  });
}

// ---------------------------------------------------------------- reading a sheet

const roleColumn = (sheet: SharedSheet, role: SheetRole) => sheet.columns.find((column) => column.role === role);
const cellOf = (sheet: SharedSheet, cells: string[], role: SheetRole) => { const column = roleColumn(sheet, role); return column ? cells[column.index] ?? "" : ""; };
const isMine = (sheet: SharedSheet, cells: string[]) => !roleColumn(sheet, "owner") || sheet.mine.some((value) => containsPhrase(cellOf(sheet, cells, "owner"), value));
const isAwaited = (sheet: SharedSheet, cells: string[]) => sheet.awaited.some((value) => containsPhrase(cellOf(sheet, cells, "owner"), value));
const matchesWord = (words: string[], value: string) => Boolean(value.trim()) && words.some((word) => normText(word) === normText(value));
// A status that says the row is finished, or waits: the sheet's own words, then the usual ones.
const CLOSED_STATUS = /^(done|closed|finished|delivered|released|cancel+ed|abandoned|dropped|termine|livre|cloture|ferme|annule|abandonne|fait)\b/;
const ON_HOLD_STATUS = /^(stand ?by|on hold|hold|paused|pause|en pause|en attente|waiting|parked|later|frozen|gele)\b/;
const isClosedStatus = (sheet: SharedSheet, status: string) => matchesWord(sheet.doneWords, status) || CLOSED_STATUS.test(normText(status));
const isOnHoldStatus = (status: string) => ON_HOLD_STATUS.test(normText(status));

function parseValues(value: unknown): string[][] {
  let rows = value;
  if (typeof rows === "string") {
    try { rows = JSON.parse(rows); } catch { throw new Error("values must be the rows of the tab as a JSON array of arrays (as the Sheets API returns them)."); }
  }
  if (!Array.isArray(rows)) throw new Error("values must be a list of rows, each a list of cells.");
  if (rows.length > MAX_ROWS) throw new Error(`${MAX_ROWS} rows at most: read only the tab you follow.`);
  return rows.map((row) => (Array.isArray(row) ? row : [row]).slice(0, 200).map((cell) => cell === null || cell === undefined ? "" : str(cell)));
}
/**
 * Column positions as of this read: a column found under the same header
 * elsewhere (a column was inserted or moved) follows its header.
 */
function realign(sheet: SharedSheet, header: string[]): { columns: SheetColumn[]; warnings: string[] } {
  const warnings: string[] = [];
  const columns = sheet.columns.map((column) => {
    if (!column.header || normText(header[column.index]) === normText(column.header)) return column;
    const moved = header.findIndex((cell) => normText(cell) === normText(column.header));
    if (moved >= 0) { warnings.push(`The column “${column.header}” moved to ${columnLetter(moved)}.`); return { ...column, index: moved }; }
    warnings.push(`The column “${column.header}” was not found under ${columnLetter(column.index)} (it reads “${header[column.index] ?? ""}”): check the sheet's columns.`);
    return column;
  });
  return { columns, warnings };
}
/** Cells re-ordered so that each column keeps the index saved for it. */
function cellsFor(sheet: SharedSheet, columns: SheetColumn[], cells: string[]): string[] {
  const out: string[] = [];
  for (let at = 0; at < columns.length; at += 1) out[sheet.columns[at].index] = cells[columns[at].index] ?? "";
  return Array.from({ length: Math.max(0, ...sheet.columns.map((column) => column.index + 1)) }, (_, at) => out[at] ?? "");
}

function similarity(sheet: SharedSheet, link: SheetRowLink, row: { row: number; cells: string[] }): number {
  let total = 0, got = 0;
  const counts = new Map<SheetRole, number>();
  for (const column of sheet.columns) counts.set(column.role, (counts.get(column.role) ?? 0) + 1);
  for (const column of sheet.columns) {
    const weight = WEIGHTS[column.role];
    if (!weight) continue;
    const before = link.cells[column.index] ?? "", now = row.cells[column.index] ?? "";
    if (!before.trim() && !now.trim()) continue;
    const share = weight / (counts.get(column.role) ?? 1);
    total += share;
    got += share * (TEXT_ROLES.has(column.role) ? dice(before, now) : normText(before) === normText(now) ? 1 : 0);
  }
  const place = 1 - Math.min(1, Math.abs(link.row - row.row) / 10);
  const titleBefore = normText(cellOf(sheet, link.cells, "title")), titleNow = normText(cellOf(sheet, row.cells, "title"));
  const ownerBefore = cellOf(sheet, link.cells, "owner"), ownerNow = cellOf(sheet, row.cells, "owner");
  if (titleBefore && titleBefore === titleNow && (!ownerBefore || !ownerNow || normText(ownerBefore) === normText(ownerNow))) return 0.95 + 0.05 * place;
  return total ? 0.9 * (got / total) + 0.1 * place : 0;
}
/** Sure enough to follow a row without asking: a close match whose title did not really change. */
const sureMatch = (sheet: SharedSheet, link: SheetRowLink, row: { cells: string[] }, score: number) => score >= MATCH && dice(cellOf(sheet, link.cells, "title"), cellOf(sheet, row.cells, "title")) >= 0.8;

/** Pair the rows already known with the rows read now, best matches first, one to one. */
function matchRows(sheet: SharedSheet, links: SheetRowLink[], rows: Array<{ row: number; cells: string[] }>) {
  const usedLinks = new Set<number>(), usedRows = new Set<number>();
  const matched: Array<{ link: SheetRowLink; row: { row: number; cells: string[] }; score: number }> = [];
  // Most rows keep their title and owner: pair those first, nearest place first, without comparing every pair.
  const key = (cells: string[]) => `${normText(cellOf(sheet, cells, "title"))}\u0000${normText(cellOf(sheet, cells, "owner"))}`;
  const byKey = new Map<string, number[]>();
  rows.forEach((row, ri) => { const k = key(row.cells); if (!k.startsWith("\u0000")) { if (!byKey.has(k)) byKey.set(k, []); byKey.get(k)!.push(ri); } });
  links.forEach((link, li) => {
    const candidates = (byKey.get(key(link.cells)) ?? []).filter((ri) => !usedRows.has(ri));
    if (!candidates.length) return;
    const ri = candidates.sort((a, b) => Math.abs(rows[a].row - link.row) - Math.abs(rows[b].row - link.row))[0];
    usedLinks.add(li); usedRows.add(ri);
    matched.push({ link, row: rows[ri], score: similarity(sheet, link, rows[ri]) });
  });
  const pairs: Array<{ link: number; row: number; score: number }> = [];
  links.forEach((link, li) => { if (!usedLinks.has(li)) rows.forEach((row, ri) => { if (usedRows.has(ri)) return; const score = similarity(sheet, link, row); if (score >= ASK) pairs.push({ link: li, row: ri, score }); }); });
  pairs.sort((a, b) => b.score - a.score);
  for (const pair of pairs) {
    if (usedLinks.has(pair.link) || usedRows.has(pair.row)) continue;
    // A row set aside needs a sure match: a doubtful one is simply proposed again.
    if (links[pair.link].ignored && pair.score < MATCH) continue;
    usedLinks.add(pair.link); usedRows.add(pair.row);
    matched.push({ link: links[pair.link], row: rows[pair.row], score: pair.score });
  }
  return { matched, lostLinks: links.filter((_, at) => !usedLinks.has(at)), freeRows: rows.filter((_, at) => !usedRows.has(at)) };
}

function fieldsChanged(sheet: SharedSheet, before: string[], now: string[], mine: boolean): SheetChangeField[] {
  return sheet.columns.filter((column) => column.role !== "ignore" && !sameValue(before[column.index], now[column.index]))
    .map((column) => ({ column: column.index, header: column.header || columnLetter(column.index), role: column.role, from: before[column.index] ?? "", to: now[column.index] ?? "", yours: Boolean(column.writable && mine) }));
}
function itemLabel(db: WorkMemoryDatabase, link: SheetRowLink): { label?: string; kind?: string } {
  if (link.ref) { const entity = entityOf(db, link.ref); return entity ? { label: entity.label, kind: entity.kind } : {}; }
  if (link.taskId) { const task = db.getTask(link.taskId); return task ? { label: task.title, kind: "task" } : {}; }
  return {};
}
// A link written in a row: the same page in a topic's links says it is that topic.
const urlKey = (url: string) => url.replace(/^https?:\/\//i, "").replace(/[#?].*$/, "").replace(/\/+$/, "").toLowerCase();
const urlsIn = (text: unknown) => (String(text ?? "").match(/https?:\/\/[^\s)>\]"]+/g) ?? []).map(urlKey);
function candidatesFor(db: WorkMemoryDatabase, sheet: SharedSheet, title: string, rowNumber: number, linked: Set<string>, cells: string[] = []): SheetCandidate[] {
  const out: SheetCandidate[] = [];
  // The other short cells of the row can name the topic too (a ticket or a project column), and its links can point to the same page.
  const titleColumn = roleColumn(sheet, "title")?.index;
  const named = cells.flatMap((cell, index) => index !== titleColumn && cell && cell.length <= 120 ? [{ cell: cell.replace(/https?:\/\/\S+/g, " "), header: sheet.columns.find((column) => column.index === index)?.header || columnLetter(index) }] : []);
  const rowUrls = new Set(cells.flatMap(urlsIn).filter((url) => !url.includes(sheet.spreadsheetId.toLowerCase())));
  for (const item of topicItems(db)) {
    const ref = refOf(item), pm = pmOf(item);
    if (linked.has(ref) || pm.state === "closed" || item.status === "archived") continue;
    let score = dice(item.label, title), why = "Its title is close";
    for (const { cell, header } of named) { const near = dice(item.label, cell) * 0.9; if (near > score) { score = near; why = `Named in its ${header} column`; } }
    if (rowUrls.size && score < 0.9 && [...(pm.links ?? []).map((link) => link.url), pm.spec ?? ""].flatMap(urlsIn).some((url) => rowUrls.has(url))) { score = 0.9; why = "The same link as the topic"; }
    if (pm.source && pm.source.includes(sheet.spreadsheetId)) {
      score += 0.2;
      if (new RegExp(`range=[A-Z]+${rowNumber}(?:\\D|$)`).test(pm.source)) { score += 0.3; why = "Its source is this row"; }
    }
    if (score >= 0.6) out.push({ ref, label: item.label, kind: item.kind, score: Math.round(Math.min(1, score) * 100) / 100, why });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 3);
}
/** The topics a row not followed may be: the agent's match first, then what OneAgent finds; the first sure one is proposed. */
function suggestionFor(db: WorkMemoryDatabase, sheet: SharedSheet, row: { row: number; cells: string[] }, linked: Set<string>, byAgent?: EntityRecord): SheetMirror["suggest"][string] | undefined {
  const found = candidatesFor(db, sheet, cellOf(sheet, row.cells, "title"), row.row, linked, row.cells);
  const candidates: SheetCandidate[] = byAgent ? [{ ref: refOf(byAgent), label: byAgent.label, kind: byAgent.kind, score: 1, byAgent: true, why: "Recognised by the agent" }, ...found.filter((candidate) => candidate.ref !== refOf(byAgent))] : found;
  if (!candidates.length) return undefined;
  const strong = candidates.find((candidate) => candidate.score >= 0.8);
  return { candidates, ...(strong ? { link: strong.ref } : {}) };
}

/**
 * Read a sheet: compare the rows the agent read with what OneAgent knew. What
 * changed on a followed row is taken into its topic at once (their date, and on
 * the user's rows the step or the closure their status word stands for; never
 * the quarter or the priority), marked as read from the sheet. The read is kept
 * whole: the other rows wait on the sheet's page, each with the topics it may
 * be, and a doubt on a renamed row is asked there. Nothing goes to the Inbox.
 */
export function readSharedSheet(db: WorkMemoryDatabase, raw: unknown, today = new Date().toISOString().slice(0, 10)) {
  const input = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const values = parseValues(input.values);
  const firstRow = input.firstRow === undefined ? 1 : Number(input.firstRow);
  if (!Number.isInteger(firstRow) || firstRow < 1) throw new Error("firstRow is the sheet row of the first values given (1 when the tab is read from the top).");
  const readAt = typeof input.readAt === "string" && !Number.isNaN(Date.parse(input.readAt)) ? new Date(input.readAt).toISOString() : nowIso();
  // The agent's matches: a sheet row (its number) that is the same subject as an item the user has.
  const agentLinks = new Map<number, EntityRecord>();
  const linksInput = typeof input.links === "string" ? (() => { try { return JSON.parse(input.links as string); } catch { throw new Error("links must be JSON {row: kind:id}."); } })() : input.links;
  if (linksInput !== undefined && linksInput !== null) {
    if (typeof linksInput !== "object" || Array.isArray(linksInput)) throw new Error("links must be an object {row: kind:id}.");
    for (const [rowNumber, ref] of Object.entries(linksInput as Record<string, unknown>)) {
      const entity = entityOf(db, String(ref));
      if (!Number.isInteger(Number(rowNumber)) || !entity || !isPmItemKind(entity.kind)) throw new Error(`links: row ${rowNumber} → ${String(ref)} is not an existing topic.`);
      agentLinks.set(Number(rowNumber), entity);
    }
  }
  return writeSheets(db, (state) => {
    const sheet = findSheet(state, input.sheet);
    const headerAt = sheet.headerRow - firstRow;
    if (headerAt < 0 || headerAt >= values.length) throw new Error(`Read the tab from row ${sheet.headerRow} at least: it holds the column titles.`);
    const header = values[headerAt];
    const { columns, warnings } = realign(sheet, header);
    const rows = values.slice(headerAt + 1)
      .map((cells, at) => ({ row: sheet.headerRow + 1 + at, cells: cellsFor(sheet, columns, cells) }))
      .filter((row) => row.cells.some((cell) => cell.trim()) && (row.cells[sheet.columns.find((column) => column.role === "title")!.index] ?? "").trim());
    const { matched, lostLinks, freeRows } = matchRows(sheet, sheet.rows, rows);
    const mirror: SheetMirror = { readAt, header, warnings, rows, changed: {}, suggest: {}, doubts: {} };
    const taken: Array<{ row: number; topic: string; changes: string; taken: string[] }> = [];
    const free = [...freeRows];
    for (const { link, row, score } of matched) {
      if (link.ignored) {
        // A row set aside that became the user's is no longer set aside.
        if (isMine(sheet, row.cells) && !isMine(sheet, link.cells)) { sheet.rows = sheet.rows.filter((candidate) => candidate !== link); free.push(row); }
        else { link.row = row.row; link.cells = row.cells; }
        continue;
      }
      // Not sure it is the same row: the user says so on the row.
      if (!sureMatch(sheet, link, row, score)) { mirror.doubts[String(row.row)] = link.key; continue; }
      const fields = fieldsChanged(sheet, link.cells, row.cells, Boolean(link.mine));
      const done = followRow(db, sheet, link, row, fields, readAt, today);
      if (!fields.length) continue;
      mirror.changed[String(row.row)] = { fields, taken: done };
      taken.push({ row: row.row, topic: itemLabel(db, link).label ?? cellOf(sheet, row.cells, "title"), changes: fields.map(changeText).join(" · "), taken: done });
    }
    const linkedRefs = new Set(sheet.rows.flatMap((link) => link.ref ? [link.ref] : []));
    for (const row of free) {
      const suggestion = suggestionFor(db, sheet, row, linkedRefs, agentLinks.get(row.row));
      if (suggestion) mirror.suggest[String(row.row)] = suggestion;
    }
    // A row set aside that left the tab is forgotten; a followed one is kept open, marked gone.
    const gone: string[] = [];
    for (const link of lostLinks) {
      if (link.ignored) { sheet.rows = sheet.rows.filter((candidate) => candidate !== link); continue; }
      if (link.missingSince) continue;
      link.missingSince = readAt;
      pushEvent(link, "read", "Gone from the tab", readAt);
      gone.push(itemLabel(db, link).label ?? cellOf(sheet, link.cells, "title"));
    }
    sheet.mirror = mirror;
    sheet.lastReadAt = readAt;
    if (sheet.request?.kind === "read" || sheet.request?.kind === "connect") delete sheet.request;
    pushHistory(sheet, "read", `Read ${rows.length} rows${taken.length ? `: ${taken.length} followed row${taken.length === 1 ? "" : "s"} changed, taken into ${taken.length === 1 ? "its topic" : "their topics"}` : ""}${gone.length ? `, ${gone.length} gone from the tab` : ""}`);
    const view = mirrorView(db, sheet, today)!;
    // Rows on hold or done in the sheet are not counted: they show as they are.
    const yours = view.rows.filter((row) => !row.followed && !row.setAside && !row.doubt && !row.suggest?.link && !row.state && (row.mine || row.awaited));
    return {
      sheet: sheet.id, label: sheet.label, readAt, rows: rows.length, warnings,
      takenIntoTopics: taken,
      looksLike: view.rows.filter((row) => !row.followed && !row.setAside && row.suggest?.link).map((row) => { const topic = row.suggest!.candidates.find((candidate) => candidate.ref === row.suggest!.link); return { row: row.row, title: row.title, topic: topic?.label, why: topic?.why }; }),
      maybeRenamed: view.rows.filter((row) => row.doubt).map((row) => ({ row: row.row, title: row.title, topic: row.doubt!.item?.label ?? row.doubt!.task?.title, was: row.doubt!.was })),
      notFollowedYours: { count: yours.length, titles: yours.slice(0, 8).map((row) => row.title) },
      goneFromTheTab: gone,
      whereToSee: `In OneAgent, Product → Shared sheets → “${sheet.label}” shows the sheet as it is, each row with its topic. What changed on a followed row is already in its topic, marked as read from the sheet. The user follows, links or sets aside the other rows there, one by one (or asks you: oneagent_decide_sheet_row). Nothing waits in the Inbox.`
    };
  });
}
// How a status reads: finished, late, waiting, under way, or still to do.
const IN_PROGRESS_STATUS = /(in progress|en cours|ongoing|started|wip|doing|dev|testing|test|recette|review|build)/;
/** What a row says, column by column, for the review: its status and how it reads, owners, dates, what is expected, comments, other columns. */
function rowSummary(sheet: SharedSheet, cells: string[]) {
  const fields: Array<{ role: SheetRole; header: string; value: string }> = [];
  for (const column of sheet.columns) {
    if (column.role === "title" || column.role === "ignore") continue;
    const value = (cells[column.index] ?? "").trim();
    if (value) fields.push({ role: column.role, header: column.header || columnLetter(column.index), value: value.slice(0, 800) });
  }
  const status = cellOf(sheet, cells, "status").trim();
  const tone = !status ? undefined : isClosedStatus(sheet, status) ? "done" : matchesWord(sheet.lateWords, status) ? "late" : isOnHoldStatus(status) ? "on_hold" : IN_PROGRESS_STATUS.test(normText(status)) ? "in_progress" : "to_do";
  return { fields, ...(tone ? { tone } : {}) };
}
// ---------------------------------------------------------------- rows decided one by one

interface Decision { include?: boolean; as?: string; facts?: ProposedFacts; steps?: string[]; label?: string; link?: string; same?: boolean; gone?: "close" | "keep" | "unlink" }

function resolveOwner(db: WorkMemoryDatabase, owner: string): string | undefined {
  const wanted = normText(owner);
  if (!wanted) return undefined;
  for (const kind of ["team", "person", "product"]) {
    const found = db.listEntities(kind).find((entity) => normText(entity.label) === wanted || normText(entity.id) === wanted || (entity.aliases ?? []).some((alias) => normText(alias) === wanted));
    if (found && found.kind !== "product") return refOf(found);
  }
  return undefined;
}
/** What a row says about who: the user's row with a date is promised to the sheet's team, without one that team asks for it; another's row is awaited from them. */
function rowFacts(db: WorkMemoryDatabase, sheet: SharedSheet, cells: string[], today: string): ProposedFacts {
  const partner = sheet.linkedTo && /^(team|person):/.test(sheet.linkedTo) ? [sheet.linkedTo] : [], due = parseSheetDate(cellOf(sheet, cells, "due"), today);
  if (!isMine(sheet, cells)) { const owner = resolveOwner(db, cellOf(sheet, cells, "owner")); return { waitingOn: { who: owner ? [owner] : partner, ...(due ? { due } : {}) } }; }
  return partner.length ? due ? { promisedTo: partner } : { askedBy: partner } : {};
}

/** The words a sheet uses for the steps of the old workflows, under the steps they are now. */
function currentStatusWords(db: WorkMemoryDatabase, words: Record<string, string>): Record<string, string> {
  const nodes = listPmWorkflows(db).filter((workflow) => workflow.id !== ONE_PATH).flatMap((workflow) => workflow.nodes), next: Record<string, string> = {}, moved: Record<string, string> = {};
  for (const [key, word] of Object.entries(words)) {
    const id = key.startsWith("step:") ? key.slice("step:".length) : "", known = !id || (WORK_STEPS as readonly string[]).includes(id);
    const step = known ? undefined : stepOfState(nodes.find((node) => node.id === id)?.state as PmProblemState | undefined);
    if (known) next[key] = word; else if (step) moved[`step:${step}`] ??= word;
  }
  return { ...moved, ...next };
}

/** The status words of the old workflows' steps, under the steps they are now. Returns the rows converted: none since the last read is the sheet itself. */
export function convertSheetPlans(db: WorkMemoryDatabase, _today: string): number {
  const words = (sheet: SharedSheet) => JSON.stringify(currentStatusWords(db, sheet.statusWords)) !== JSON.stringify(sheet.statusWords);
  if (!readSharedSheets(db).sheets.some(words)) return 0;
  writeSheets(db, (state) => { for (const sheet of state.sheets) sheet.statusWords = currentStatusWords(db, sheet.statusWords); });
  return 0;
}

function createFromRow(db: WorkMemoryDatabase, sheet: SharedSheet, change: SheetChange, decision: Decision, today: string): { ref?: string; taskId?: string; text: string } {
  const choice = decision.as ?? change.suggested ?? "skip";
  const cells = change.cells ?? [];
  const title = (decision.label ?? change.title ?? "").trim().slice(0, 300) || "Row of a shared sheet";
  const expected = cellOf(sheet, cells, "expected").trim();
  const due = parseSheetDate(cellOf(sheet, cells, "due"), today);
  const source = sheetRowUrl(sheet, change.row);
  const linked = entityOf(db, sheet.linkedTo);
  if (choice === "task") {
    const task = db.createTask({ title, ...(expected ? { body: expected } : {}), ...(due && /^\d{4}-\d{2}-\d{2}$/.test(due) ? { deadline: due } : {}), origin: "shared_sheet", tracking: { sourceUrl: source } });
    const target = linked ?? entityOf(db, sheet.product);
    if (target) db.upsertTaskLink({ taskId: task.id, relationType: "about", targetKind: target.kind, targetId: target.id });
    return { taskId: task.id, text: `Task created: ${title}` };
  }
  const facts = decision.facts ?? (OLD_ROW_CHOICES.has(choice) && choice !== "commitment" && choice !== "dependency" ? {} : change.facts ?? rowFacts(db, sheet, cells, today));
  const product = sheet.product ?? (linked?.kind === "product" ? refOf(linked) : undefined), tone = rowSummary(sheet, cells).tone;
  const waiting = facts.waitingOn ? { ...(due ? { due } : {}), ...facts.waitingOn } : undefined;
  const created = createTopic(db, {
    label: title, source,
    // What a row expects is what is to be done; what goes wrong is rarely written in a sheet.
    ...(expected ? { solution: expected } : {}),
    facts: { ...facts, ...(waiting ? { waitingOn: waiting } : {}) },
    // Their date is when it is expected from them, not a deadline of the user.
    ...(due && !waiting ? { due } : {}),
    ...(decision.steps ? { steps: decision.steps } : {}),
    // The sheet says the work is under way: what comes before is behind it.
    ...(waiting || tone === "in_progress" || tone === "late" ? { at: "delivery" } : {}),
    ...(product ? { product } : {}),
    ...(linked && !["team", "person", "product"].includes(linked.kind) ? { relations: [{ type: ["project", "initiative"].includes(linked.kind) ? "contributes_to" : "related_to", target: refOf(linked) }] } : {})
  });
  return { ref: created.item, text: `Created from the sheet: ${title}` };
}

const stepName = (step: string) => WORK_STEP_LABELS[step as WorkStep] ?? step;
/** The key of the sheet's status words that reads as this value (step:<id>, state:<phase>, closed:<closure>). */
const statusKeyOf = (sheet: SharedSheet, value: string) => Object.entries(sheet.statusWords).find(([, word]) => normText(word) === normText(value))?.[0];

/** A change of a cell in words; a text only completed below says what was added, not all it said before. */
function changeText(field: { header: string; from?: string; to?: string }): string {
  const from = String(field.from ?? "").trim(), to = String(field.to ?? "").trim();
  if (from && to !== from && to.startsWith(from)) return `${field.header}: added “${to.slice(from.length).replace(/^[\s;,.·-]+/, "").replace(/\s+/g, " ")}”`;
  return `${field.header}: ${from || "—"} → ${to || "—"}`;
}

/**
 * A followed row read again: it follows its row, and what changed goes into its
 * topic, marked as read from the sheet. Their date becomes the topic's deadline
 * (or when it is expected from them); on the user's rows, a status word that
 * stands for a step holds the topic there, one that stands for a closure (or
 * says done) closes it. Never the quarter or the priority. Returns what was taken.
 */
function followRow(db: WorkMemoryDatabase, sheet: SharedSheet, link: SheetRowLink, row: { row: number; cells: string[] }, fields: SheetChangeField[], at: string, today: string): string[] {
  const titleBefore = cellOf(sheet, link.cells, "title"), titleNow = cellOf(sheet, row.cells, "title");
  if (titleBefore && !sameValue(titleBefore, titleNow)) link.titles = [...(link.titles ?? []), titleBefore].slice(-5);
  link.row = row.row; link.cells = row.cells; delete link.missingSince;
  const taken: string[] = [];
  const topic = () => { const entity = link.ref ? entityOf(db, link.ref) : undefined; return entity && isPmItemKind(entity.kind) ? entity : undefined; };
  const take = (change: Record<string, unknown>, text: string) => {
    const entity = topic();
    if (!entity) return;
    try { updateTopicFields(db, entity, change, today); taken.push(text); } catch { /* the row is followed; its topic stays as it was */ }
  };
  const dueField = fields.find((field) => field.role === "due");
  const due = dueField ? parseSheetDate(dueField.to, today) : undefined;
  if (due && topic()) {
    const pm = pmOf(topic()!), waiting = pm.facts?.waitingOn;
    // A row someone else delivers: the date is theirs.
    if (waiting && !link.mine) { if (waiting.due !== due) take({ facts: { waitingOn: { ...waiting, due } } }, `expected ${due}`); }
    else if (pm.due !== due) take({ due }, `deadline ${due}`);
  } else if (due && link.taskId && /^\d{4}-\d{2}-\d{2}$/.test(due)) { db.updateTask({ taskId: link.taskId, deadline: due }); taken.push(`deadline ${due}`); }
  const statusField = fields.find((field) => field.role === "status");
  if (statusField?.to.trim() && link.mine && topic()) {
    const key = statusKeyOf(sheet, statusField.to), pm = pmOf(topic()!);
    if (key?.startsWith("step:")) {
      const step = key.slice("step:".length);
      if ((WORK_STEPS as readonly string[]).includes(step) && pm.step !== step && pm.state !== "closed") take({ step }, `step ${stepName(step)}`);
    } else if ((key?.startsWith("closed:") || (!key && matchesWord(sheet.doneWords, statusField.to))) && pm.state !== "closed") take({ state: "closed", closure: key ? key.slice("closed:".length) : "solved" }, "closed");
  }
  if (fields.length) pushEvent(link, "read", `${fields.map(changeText).join(" · ")}${taken.length ? ` (taken: ${taken.join(", ")})` : ""}`, at);
  return taken;
}
/** A row of the last read gets its link (followed, or set aside): the row's earlier one gives way. */
function putLink(sheet: SharedSheet, rowNumber: number, cells: string[], extra: Partial<SheetRowLink>): SheetRowLink {
  const doubted = new Set(Object.values(sheet.mirror?.doubts ?? {}));
  const before = sheet.rows.find((candidate) => candidate.row === rowNumber && !candidate.missingSince && !doubted.has(candidate.key));
  const link: SheetRowLink = { key: before?.key ?? createId("row"), row: rowNumber, cells, ...(isMine(sheet, cells) ? { mine: true as const } : {}), linkedAt: nowIso(), ...extra };
  sheet.rows = [...sheet.rows.filter((candidate) => candidate !== before), link];
  return link;
}
export const SHEET_ROW_DECISIONS = ["link", "item", "task", "skip", "not_it", "same", "not_same", "close", "keep", "unlink"] as const;
/**
 * The user's word on one row of the last read, from the sheet's page or the
 * chat: link (it is a topic they have: link), item (follow it as a new topic,
 * from what the row says; label for another title), task (a small action), skip
 * (not for them: set aside until it becomes theirs), not_it (the topic proposed
 * is not it), same / not_same (a followed row renamed, or another row), and for a
 * followed row: unlink (stop following), close (close its topic, or its task),
 * keep (gone from the tab: kept open).
 */
export function decideSheetRow(db: WorkMemoryDatabase, raw: unknown, today = new Date().toISOString().slice(0, 10)) {
  const input = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const as = String(input.as ?? "") as (typeof SHEET_ROW_DECISIONS)[number];
  if (!(SHEET_ROW_DECISIONS as readonly string[]).includes(as)) throw new Error(`as is ${SHEET_ROW_DECISIONS.join(", ")}.`);
  return writeSheets(db, (state) => {
    const sheet = findSheet(state, input.sheet), mirror = sheet.mirror;
    const rowNumber = Number(input.row), at = String(rowNumber), done: string[] = [];
    const finish = (extra: Record<string, unknown> = {}) => { sheet.updatedAt = nowIso(); return { sheet: sheet.id, row: Number.isInteger(rowNumber) ? rowNumber : null, done, ...extra }; };
    if (as === "close" || as === "keep" || as === "unlink") {
      const link = sheet.rows.find((candidate) => !candidate.ignored && (input.key !== undefined ? candidate.key === String(input.key) : input.item !== undefined ? candidate.ref === String(input.item) : candidate.row === rowNumber && !candidate.missingSince));
      if (!link) throw new Error("No followed row there: read the sheet again.");
      const label = itemLabel(db, link).label ?? cellOf(sheet, link.cells, "title");
      if (as === "keep") { done.push(`${label}: kept open`); return finish(); }
      if (as === "close" && link.ref) {
        const entity = entityOf(db, link.ref);
        if (entity && isPmItemKind(entity.kind) && pmOf(entity).state !== "closed") updateTopicFields(db, entity, { state: "closed", closure: "solved" }, today);
        done.push(`${label}: closed`);
      } else if (as === "close" && link.taskId) { db.updateTask({ taskId: link.taskId, status: "done" }); done.push(`${label}: task done`); }
      else done.push(`${label}: no longer follows the sheet`);
      sheet.rows = sheet.rows.filter((candidate) => candidate !== link);
      return finish();
    }
    const read = mirror?.rows.find((row) => row.row === rowNumber);
    if (!mirror || !read) throw new Error(`Row ${String(input.row ?? "")} is not in the last read of ${sheet.label}: read the sheet again.`);
    const title = cellOf(sheet, read.cells, "title");
    if (as === "same" || as === "not_same") {
      const link = sheet.rows.find((candidate) => candidate.key === mirror.doubts[at]);
      if (!link) throw new Error(`Row ${rowNumber} is not asked as a renamed row.`);
      delete mirror.doubts[at];
      if (as === "same") {
        const fields = fieldsChanged(sheet, link.cells, read.cells, Boolean(link.mine));
        const taken = followRow(db, sheet, link, read, fields, mirror.readAt, today);
        if (fields.length) mirror.changed[at] = { fields, taken };
        done.push(`${itemLabel(db, link).label ?? title}: same row, now “${title}”`);
      } else {
        link.missingSince = mirror.readAt;
        const suggestion = suggestionFor(db, sheet, read, new Set(sheet.rows.flatMap((candidate) => candidate.ref ? [candidate.ref] : [])));
        if (suggestion) mirror.suggest[at] = suggestion; else delete mirror.suggest[at];
        done.push(`Row ${rowNumber} is another row; ${itemLabel(db, link).label ?? "its topic"} is kept open, gone from the tab`);
      }
      return finish();
    }
    if (as === "not_it") { delete mirror.suggest[at]; done.push(`Row ${rowNumber}: not that topic`); return finish(); }
    if (as === "skip") { putLink(sheet, rowNumber, read.cells, { ignored: true }); done.push(`Row ${rowNumber} set aside: not for you`); return finish(); }
    if (as === "link") {
      const ref = String(input.link ?? mirror.suggest[at]?.link ?? "");
      const entity = entityOf(db, ref);
      if (!entity || !isPmItemKind(entity.kind)) throw new Error(`Row ${rowNumber}: choose the topic it is (link: kind:id).`);
      // A topic follows one row of a sheet: linked here, it leaves the other one.
      sheet.rows = sheet.rows.filter((candidate) => candidate.ref !== ref || candidate.row === rowNumber);
      const link = putLink(sheet, rowNumber, read.cells, { ref });
      pushEvent(link, "linked", `Linked to row ${rowNumber}`);
      if (!pmOf(entity).source) db.upsertEntity({ id: entity.id, kind: entity.kind, metadata: mergePmMetadata(entity.metadata, { source: sheetRowUrl(sheet, rowNumber) }) ?? null });
      delete mirror.suggest[at];
      done.push(`Row ${rowNumber} linked to ${entity.label}`);
      return finish({ item: ref });
    }
    const followed = sheet.rows.find((candidate) => candidate.row === rowNumber && !candidate.ignored && !candidate.missingSince && (candidate.ref || candidate.taskId) && !Object.values(mirror.doubts).includes(candidate.key));
    if (followed) throw new Error(`Row ${rowNumber} is already followed: ${itemLabel(db, followed).label ?? "its topic"}.`);
    let facts: ProposedFacts | undefined;
    if (input.facts !== undefined && input.facts !== null) {
      facts = (typeof input.facts === "string" ? JSON.parse(input.facts) : input.facts) as ProposedFacts;
      if (!facts || typeof facts !== "object" || Array.isArray(facts)) throw new Error("facts must be an object {askedBy, promisedTo, waitingOn, bug}.");
    }
    const change: SheetChange = { id: `r${rowNumber}`, type: "new", row: rowNumber, cells: read.cells, title, owner: cellOf(sheet, read.cells, "owner"), facts: rowFacts(db, sheet, read.cells, today) };
    const result = createFromRow(db, sheet, change, { as, ...(typeof input.label === "string" && input.label.trim() ? { label: input.label } : {}), ...(facts ? { facts } : {}), ...(Array.isArray(input.steps) ? { steps: input.steps.map(String) } : {}) }, today);
    const link = putLink(sheet, rowNumber, read.cells, { ...(result.ref ? { ref: result.ref } : {}), ...(result.taskId ? { taskId: result.taskId } : {}) });
    pushEvent(link, "linked", `Created from row ${rowNumber}`);
    delete mirror.suggest[at];
    done.push(result.text);
    return finish(result.ref ? { item: result.ref } : { task: result.taskId });
  });
}

/**
 * What to write in one of the user's rows, drafted by the agent from what moved
 * on the topic, or written again by the user: the status, a comment added below
 * what is there, their date. Nothing is written in the sheet: the agent writes it
 * once the user asks (plan_sheet_send, then record_sheet_send).
 */
export function draftSheetRow(db: WorkMemoryDatabase, raw: unknown) {
  const input = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  return writeSheets(db, (state) => {
    const sheet = findSheet(state, input.sheet);
    const link = sheet.rows.find((candidate) => !candidate.ignored && !candidate.missingSince && (input.item !== undefined ? candidate.ref === String(input.item) : candidate.row === Number(input.row)));
    if (!link) throw new Error(`No followed row ${input.item !== undefined ? `for ${String(input.item)}` : String(input.row ?? "")} in ${sheet.label}.`);
    if (!link.mine) throw new Error("This row is not yours: OneAgent never writes it.");
    if (input.clear === true || input.clear === "true") delete link.draft;
    else {
      const draft: SheetDraft = { at: nowIso(), by: input.by === "user" ? "user" : "agent" };
      for (const [key, role] of [["status", "status"], ["comment", "comment"], ["due", "due"]] as const) {
        if (input[key] === undefined || input[key] === null) continue;
        const column = sheet.columns.find((candidate) => candidate.role === role);
        const text = key === "comment" ? str(input[key]) : oneLine(input[key], 300);
        if (!text) continue;
        if (!column?.writable) throw new Error(`OneAgent does not write ${column ? `the ${column.header || role} column` : `a ${role} column`} of ${sheet.label}: allow it in the sheet's settings first.`);
        draft[key] = text;
      }
      if (draft.status || draft.comment || draft.due) link.draft = draft; else delete link.draft;
    }
    if (sheet.request?.kind === "draft") delete sheet.request;
    sheet.updatedAt = nowIso();
    return { sheet: sheet.id, row: link.row, item: link.ref ?? null, draft: link.draft ?? null, whereToCheck: link.draft ? `In OneAgent, on the topic and on row ${link.row} of ${sheet.label} in Product → Shared sheets: the user corrects the draft there, then asks you to write it.` : "No draft." };
  });
}

/** The user looked at the sheet in the cockpit: what the last read brought is no longer new to them. */
export function markSheetSeen(db: WorkMemoryDatabase, id: unknown) {
  return writeSheets(db, (state) => {
    const sheet = findSheet(state, id);
    sheet.seenAt = nowIso();
    return { sheet: sheet.id, seenAt: sheet.seenAt };
  });
}

// ---------------------------------------------------------------- writing back

/** The word the sheet uses for where an item stands, or nothing when the sheet has no word for it. */
function statusWord(sheet: SharedSheet, entity: EntityRecord): string | undefined {
  const pm = pmOf(entity);
  // What is left to do is the delivery: that does not say it has begun.
  if (pm.step === "delivery" && !pm.started && !pm.floor && pm.pin?.step !== "delivery") return sheet.statusWords["step:plan"] ?? sheet.statusWords["state:planned"];
  const keys = [pm.step ? `step:${pm.step}` : "", pm.state === "closed" ? `closed:${pm.closure ?? "solved"}` : "", `state:${pm.state ?? "to_qualify"}`].filter(Boolean);
  for (const key of keys) if (sheet.statusWords[key]) return sheet.statusWords[key];
  return undefined;
}
/** What OneAgent would write on a row of the user's, given what the row says now. */
function wantedCells(db: WorkMemoryDatabase, sheet: SharedSheet, link: SheetRowLink, entity: EntityRecord, current: string[]) {
  const out: Array<{ column: SheetColumn; to: string; reason: string }> = [];
  const pm = pmOf(entity);
  for (const column of sheet.columns.filter((candidate) => candidate.writable)) {
    const now = current[column.index] ?? "";
    let to: string | undefined, reason = "";
    const draft = link.draft;
    if (column.role === "status" && draft?.status) { to = draft.status; reason = "Your update of the row"; }
    else if (column.role === "status") {
      to = statusWord(sheet, entity);
      reason = pm.state === "closed" ? `Closed${pm.closure ? ` (${pm.closure})` : ""}` : pm.step ? `Step: ${getPmWorkflow(db, pm.workflow ?? "")?.nodes.find((node) => node.id === pm.step)?.label ?? pm.step}` : "";
    } else if (column.role === "comment" && (draft?.comment || link.note)) {
      const text = draft?.comment ?? link.note!.text, replace = !draft?.comment && link.note!.mode === "replace";
      to = replace || !now.trim() ? text : now.includes(text) ? now : `${now.trimEnd()}\n${text}`;
      reason = draft?.comment ? "Your update of the row" : "Your comment for the sheet";
    } else if (column.role === "due" && draft?.due) {
      const day = parseSheetDate(draft.due);
      to = day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? formatSheetDate(day, now) : draft.due;
      reason = "Your update of the row";
    } else if (column.role === "due" && pm.start && pm.end) {
      to = formatSheetDate(pm.end, now);
      reason = "Your planned end date";
    }
    if (to !== undefined && !sameValue(to, now)) out.push({ column, to, reason });
  }
  return out;
}
/**
 * Prepare what to write in a sheet from the rows the agent just read: on the
 * user's rows only, in the columns OneAgent may write, what differs from where
 * the items stand. A cell someone changed since the last read is a conflict
 * the user settles. Nothing is written by OneAgent: the agent writes the cells
 * the user agreed to, then records them.
 */
export function planSheetSend(db: WorkMemoryDatabase, raw: unknown) {
  const input = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const values = parseValues(input.values);
  const firstRow = input.firstRow === undefined ? 1 : Number(input.firstRow);
  if (!Number.isInteger(firstRow) || firstRow < 1) throw new Error("firstRow is the sheet row of the first values given.");
  const only = list(input.items, "items", 200);
  return writeSheets(db, (state) => {
    const sheet = findSheet(state, input.sheet);
    if (!sheet.columns.some((column) => column.writable)) throw new Error("No column of this sheet is written by OneAgent: choose which ones (the status, the comment) in its settings.");
    const headerAt = sheet.headerRow - firstRow;
    if (headerAt < 0 || headerAt >= values.length) throw new Error(`Read the tab from row ${sheet.headerRow} at least: it holds the column titles.`);
    const { columns, warnings } = realign(sheet, values[headerAt]);
    if (warnings.some((warning) => warning.includes("not found"))) throw new Error(`The sheet's columns changed: ${warnings.join(" ")} Get the updates first.`);
    const rows = values.slice(headerAt + 1).map((cells, at) => ({ row: sheet.headerRow + 1 + at, cells: cellsFor(sheet, columns, cells) })).filter((row) => row.cells.some((cell) => cell.trim()));
    const candidates = sheet.rows.filter((link) => link.ref && !link.ignored && link.mine && !link.missingSince && (!only.length || only.includes(link.ref)));
    const { matched, lostLinks } = matchRows(sheet, candidates, rows);
    const cells: SheetSendCell[] = [], skipped: string[] = [];
    for (const link of lostLinks) skipped.push(`${itemLabel(db, link).label ?? link.ref}: its row was not found in the tab. Get the updates first.`);
    for (const { link, row, score } of matched) {
      const entity = entityOf(db, link.ref);
      if (!entity) continue;
      if (!sureMatch(sheet, link, row, score)) { skipped.push(`${entity.label}: not sure which row it is now (row ${row.row}?). Get the updates first.`); continue; }
      for (const wanted of wantedCells(db, sheet, link, entity, row.cells)) {
        const index = wanted.column.index, physical = columns[sheet.columns.indexOf(wanted.column)].index;
        const before = link.cells[index] ?? "", now = row.cells[index] ?? "";
        // A comment added below what is there does not overwrite what someone wrote meanwhile.
        const appended = wanted.column.role === "comment" && (Boolean(link.draft?.comment) || link.note?.mode !== "replace");
        const changedMeanwhile = !sameValue(before, now) && !appended;
        cells.push({
          id: `s${cells.length + 1}`, key: link.key, ref: link.ref!, label: entity.label, row: row.row, column: index, letter: columnLetter(physical), a1: a1(sheet, physical, row.row),
          header: wanted.column.header || columnLetter(physical), role: wanted.column.role, from: now, to: wanted.to, reason: wanted.reason,
          ...(changedMeanwhile ? { conflict: { before, now } } : {})
        });
      }
    }
    const plan: SheetSendPlan = { id: createId("sheetsend"), readAt: nowIso(), createdAt: nowIso(), cells, skipped };
    sheet.sendPlan = plan;
    if (sheet.request?.kind === "send") delete sheet.request;
    sheet.updatedAt = nowIso();
    return { sheet: sheet.id, label: sheet.label, tab: sheet.tab ?? null, plan: plan.id, cells, skipped, warnings };
  });
}

/** The agent wrote cells of a send plan: remember them as the sheet's values. */
export function recordSheetSend(db: WorkMemoryDatabase, raw: unknown) {
  const input = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  let written: unknown = input.written;
  if (typeof written === "string") {
    const text = written;
    try { written = JSON.parse(text); } catch { written = text.split(",").map((id) => ({ id: id.trim() })); }
  }
  if (!Array.isArray(written)) throw new Error("written lists the cells written: [{id, value?}] or comma-separated ids.");
  return writeSheets(db, (state) => {
    const sheet = findSheet(state, input.sheet);
    const plan = sheet.sendPlan;
    if (!plan || plan.id !== String(input.plan ?? "")) throw new Error("This is not the latest send plan of the sheet: prepare it again.");
    const done: string[] = [];
    for (const entry of written as Array<string | { id?: string; value?: string }>) {
      const id = typeof entry === "string" ? entry : String(entry?.id ?? "");
      const cell = plan.cells.find((candidate) => candidate.id === id);
      if (!cell) throw new Error(`Unknown cell: ${id}.`);
      const value = typeof entry === "object" && typeof entry.value === "string" ? str(entry.value) : cell.to;
      const link = sheet.rows.find((candidate) => candidate.key === cell.key);
      if (!link) continue;
      link.row = cell.row;
      while (link.cells.length <= cell.column) link.cells.push("");
      link.cells[cell.column] = value;
      if (cell.role === "comment") delete link.note;
      if (link.draft && (cell.role === "status" || cell.role === "comment" || cell.role === "due")) {
        delete link.draft[cell.role];
        if (!link.draft.status && !link.draft.comment && !link.draft.due) delete link.draft;
      }
      pushEvent(link, "sent", `${cell.header}: ${value}`);
      done.push(`${cell.label} · ${cell.header}: ${value}`);
    }
    delete sheet.sendPlan;
    if (sheet.request?.kind === "send") delete sheet.request;
    pushHistory(sheet, "sent", `Wrote ${done.length} cell${done.length === 1 ? "" : "s"}`);
    return { sheet: sheet.id, written: done };
  });
}

/**
 * One row and its item: link an item to a row of the last read, write a comment
 * to send at the next send, or stop following the row.
 */
export function updateSheetRow(db: WorkMemoryDatabase, raw: unknown) {
  const input = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const item = String(input.item ?? "");
  const entity = entityOf(db, item);
  if (!entity) throw new Error(`Unknown item: ${item}.`);
  return writeSheets(db, (state) => {
    const sheets = input.sheet !== undefined ? [findSheet(state, input.sheet)] : state.sheets.filter((sheet) => sheet.rows.some((link) => link.ref === item));
    if (!sheets.length) throw new Error(`${entity.label} is not linked to a shared sheet: give the sheet and the row to link it.`);
    if (sheets.length > 1 && (input.note !== undefined || input.unlink !== undefined)) throw new Error(`${entity.label} is in several sheets: say which one.`);
    const sheet = sheets[0];
    const done: string[] = [];
    if (input.row !== undefined) {
      const rowNumber = Number(input.row);
      const read = sheet.mirror?.rows.find((row) => row.row === rowNumber);
      const known = sheet.rows.find((link) => link.row === rowNumber && !link.missingSince);
      if (!read && !known) throw new Error(`Row ${rowNumber} is not in the last read of ${sheet.label}: read the sheet first.`);
      if (known?.ref && known.ref !== item) throw new Error(`Row ${rowNumber} is already linked to ${itemLabel(db, known).label ?? known.ref}.`);
      sheet.rows = sheet.rows.filter((link) => link.ref !== item || link === known);
      const cells = read?.cells ?? known!.cells;
      const link: SheetRowLink = known ?? { key: createId("row"), row: rowNumber, cells, linkedAt: nowIso() };
      link.ref = item; delete link.ignored; delete link.taskId; link.cells = cells;
      if (isMine(sheet, cells)) link.mine = true; else delete link.mine;
      if (!known) sheet.rows.push(link);
      if (sheet.mirror) delete sheet.mirror.suggest[String(rowNumber)];
      pushEvent(link, "linked", `Linked to row ${rowNumber}`);
      if (isPmItemKind(entity.kind) && !pmOf(entity).source) db.upsertEntity({ id: entity.id, kind: entity.kind, metadata: mergePmMetadata(entity.metadata, { source: sheetRowUrl(sheet, rowNumber) }) ?? null });
      done.push(`Linked to row ${rowNumber} of ${sheet.label}`);
    }
    const link = sheet.rows.find((candidate) => candidate.ref === item);
    if (input.unlink === true || input.unlink === "true") {
      sheet.rows = sheet.rows.filter((candidate) => candidate.ref !== item);
      done.push(`No longer linked to ${sheet.label}`);
    } else if (input.note !== undefined) {
      if (!link) throw new Error(`${entity.label} has no row in ${sheet.label}.`);
      if (!link.mine) throw new Error("This row is not yours: OneAgent never writes it.");
      if (!sheet.columns.some((column) => column.role === "comment" && column.writable)) throw new Error(`OneAgent does not write the comment column of ${sheet.label}: allow it in the sheet's settings first.`);
      const text = str(input.note);
      if (text) { link.note = { text, mode: input.noteMode === "replace" ? "replace" : "append", at: nowIso() }; done.push("Comment kept for the next send"); }
      else { delete link.note; done.push("Comment removed"); }
    }
    sheet.updatedAt = nowIso();
    return { sheet: sheet.id, item, done };
  });
}

// ---------------------------------------------------------------- read models

function linkView(db: WorkMemoryDatabase, sheet: SharedSheet, link: SheetRowLink, today: string) {
  const entity = link.ref ? entityOf(db, link.ref) : undefined;
  const toSend = entity && link.mine && !link.missingSince ? wantedCells(db, sheet, link, entity, link.cells).map((wanted) => ({ header: wanted.column.header || columnLetter(wanted.column.index), role: wanted.column.role, from: link.cells[wanted.column.index] ?? "", to: wanted.to, reason: wanted.reason })) : [];
  const status = cellOf(sheet, link.cells, "status"), dueText = cellOf(sheet, link.cells, "due"), due = parseSheetDate(dueText, today);
  const pm = entity ? pmOf(entity) : {};
  return {
    sheet: sheet.id,
    sheetLabel: sheet.label,
    ...(sheet.tab ? { tab: sheet.tab } : {}),
    headerRow: sheet.headerRow,
    row: link.row,
    url: sheetRowUrl(sheet, link.row),
    mine: Boolean(link.mine),
    title: cellOf(sheet, link.cells, "title"),
    cells: sheet.columns.filter((column) => column.role !== "ignore").map((column) => ({ header: column.header || columnLetter(column.index), role: column.role, value: link.cells[column.index] ?? "", yours: Boolean(column.writable && link.mine) })),
    ...(status ? { theirStatus: status } : {}),
    ...(dueText ? { theirDate: dueText } : {}),
    done: matchesWord(sheet.doneWords, status),
    late: matchesWord(sheet.lateWords, status) || Boolean(due && /^\d{4}-\d{2}-\d{2}$/.test(due) && due < today && pm.state !== "closed" && !matchesWord(sheet.doneWords, status)),
    toSend,
    ...(link.note ? { note: link.note } : {}),
    ...(link.missingSince ? { missingSince: link.missingSince } : {}),
    ...(link.titles?.length ? { titles: link.titles } : {}),
    events: (link.events ?? []).slice(-8),
    readAt: sheet.lastReadAt ?? null,
    commentWritable: sheet.columns.some((column) => column.role === "comment" && column.writable),
    ...(link.draft ? { draft: link.draft } : {}),
    writes: sheet.columns.filter((column) => column.writable && link.mine).map((column) => ({ role: column.role, header: column.header || columnLetter(column.index), value: link.cells[column.index] ?? "" })),
    statusChoices: [...new Set(Object.values(sheet.statusWords))]
  };
}
/** The topic or the task a row became, as the sheet's page shows it. */
function itemView(db: WorkMemoryDatabase, link: SheetRowLink) {
  const entity = link.ref ? entityOf(db, link.ref) : undefined, task = link.taskId ? db.getTask(link.taskId) : undefined;
  const pm = entity ? pmOf(entity) : {};
  const workflow = pm.workflow ? getPmWorkflow(db, pm.workflow) : undefined;
  return {
    ...(entity ? { item: { ref: refOf(entity), kind: entity.kind, label: entity.label, state: pm.state ?? "to_qualify", ...(pm.closure ? { closure: pm.closure } : {}), step: workflow?.nodes.find((node) => node.id === pm.step)?.label ?? null } } : {}),
    ...(task ? { task: { id: task.id, title: task.title, status: task.status, ...(task.deadline ? { deadline: task.deadline.slice(0, 10) } : {}) } } : {})
  };
}
/**
 * The sheet as it was last read, row by row in its order: each row's cells,
 * whose it is, how its status reads, and what it is in OneAgent (the topic it
 * follows, set aside, the topics it may be, a followed row maybe renamed), what
 * changed at the last read and what that did; then the followed rows gone from
 * the tab, and the counts the page filters on.
 */
function mirrorView(db: WorkMemoryDatabase, sheet: SharedSheet, today: string) {
  const mirror = sheet.mirror;
  if (!mirror) return undefined;
  const doubted = new Set(Object.values(mirror.doubts));
  const byRow = new Map(sheet.rows.filter((link) => !link.missingSince && !doubted.has(link.key)).map((link) => [link.row, link]));
  const label = (ref: string) => entityOf(db, ref)?.label;
  const rows = mirror.rows.map((read) => {
    const at = String(read.row), link = byRow.get(read.row);
    const status = cellOf(sheet, read.cells, "status"), tone = rowSummary(sheet, read.cells).tone;
    const mine = isMine(sheet, read.cells), awaited = !mine && isAwaited(sheet, read.cells);
    const state = isClosedStatus(sheet, status) ? "done" as const : isOnHoldStatus(status) ? "on_hold" as const : undefined;
    const followed = link && !link.ignored && (link.ref || link.taskId) ? link : undefined;
    const suggest = followed ? undefined : mirror.suggest[at];
    const doubt = mirror.doubts[at] ? sheet.rows.find((candidate) => candidate.key === mirror.doubts[at]) : undefined;
    const candidates = (suggest?.candidates ?? []).flatMap((candidate) => { const now = label(candidate.ref); return now ? [{ ...candidate, label: now }] : []; });
    return {
      row: read.row, cells: read.cells, title: cellOf(sheet, read.cells, "title"), owner: cellOf(sheet, read.cells, "owner"), mine, awaited,
      ...(tone ? { tone } : {}), ...(state ? { state } : {}),
      ...(link?.ignored ? { setAside: true } : {}),
      ...(followed ? { followed: { key: followed.key, mine: Boolean(followed.mine), ...itemView(db, followed), ...(followed.ref ? (() => { const view = linkView(db, sheet, followed, today); return { toSend: view.toSend, late: view.late, done: view.done, ...(view.draft ? { draft: view.draft } : {}), ...(view.note ? { note: view.note } : {}), writes: view.writes, statusChoices: view.statusChoices }; })() : {}) } } : {}),
      ...(mirror.changed[at] ? { changed: mirror.changed[at] } : {}),
      ...(candidates.length ? { suggest: { ...(suggest?.link && candidates.some((candidate) => candidate.ref === suggest.link) ? { link: suggest.link } : {}), candidates } } : {}),
      ...(doubt ? { doubt: { key: doubt.key, ...itemView(db, doubt), was: cellOf(sheet, doubt.cells, "title"), lastRow: doubt.row } } : {})
    };
  });
  const gone = sheet.rows.filter((link) => link.missingSince && !link.ignored && (link.ref || link.taskId)).map((link) => ({ key: link.key, row: link.row, title: cellOf(sheet, link.cells, "title"), missingSince: link.missingSince!, ...itemView(db, link) }));
  const looked = !sheet.seenAt || sheet.seenAt < mirror.readAt;
  const notFollowed = rows.filter((row) => !row.followed && !row.setAside && !row.doubt && !row.state && (row.mine || row.awaited || row.suggest?.link)).length;
  const counts = {
    all: rows.length,
    yours: rows.filter((row) => row.mine).length,
    awaited: rows.filter((row) => row.awaited).length,
    followed: rows.filter((row) => row.followed).length,
    changed: Object.keys(mirror.changed).length,
    notFollowed,
    looksLike: rows.filter((row) => !row.followed && !row.setAside && row.suggest?.link).length,
    maybeRenamed: rows.filter((row) => row.doubt).length,
    done: rows.filter((row) => row.state === "done").length,
    gone: gone.length,
    toWrite: rows.filter((row) => row.followed?.mine && ((row.followed.toSend ?? []).length || row.followed.draft)).length
  };
  const news = looked ? counts.changed + notFollowed + counts.maybeRenamed + gone.filter((link) => link.missingSince === mirror.readAt).length : 0;
  return { readAt: mirror.readAt, warnings: mirror.warnings, columns: sheet.columns.filter((column) => column.role !== "ignore").map((column) => ({ index: column.index, header: column.header || columnLetter(column.index), role: column.role, ...(column.writable ? { writable: true } : {}) })), rows, gone, counts, news };
}

/** Sheet rows per topic (kind:id), for the work list and the item page. */
export function sheetLinksByItem(db: WorkMemoryDatabase, today = new Date().toISOString().slice(0, 10)) {
  const out = new Map<string, ReturnType<typeof linkView>[]>();
  for (const sheet of readSharedSheets(db).sheets) for (const link of sheet.rows) {
    if (!link.ref || link.ignored) continue;
    if (!out.has(link.ref)) out.set(link.ref, []);
    out.get(link.ref)!.push(linkView(db, sheet, link, today));
  }
  return out;
}
/** Reasons a sheet adds to "waiting on me": what they delivered, what is late, what waits to be sent. */
export function sheetReasons(links: ReturnType<typeof linkView>[]): string[] {
  const reasons: string[] = [];
  for (const link of links) {
    if (!link.mine && link.done) reasons.push(`Marked “${link.theirStatus}” in ${link.sheetLabel}: check what you received`);
    else if (!link.mine && link.late) reasons.push(`Late on their side (${link.sheetLabel})`);
  }
  return reasons;
}

function sheetSummary(db: WorkMemoryDatabase, sheet: SharedSheet, today = new Date().toISOString().slice(0, 10)) {
  const linked = sheet.rows.filter((link) => (link.ref || link.taskId) && !link.ignored);
  const views = linked.filter((link) => link.ref).map((link) => linkView(db, sheet, link, today));
  const linkedTo = entityOf(db, sheet.linkedTo), product = entityOf(db, sheet.product);
  const mirror = mirrorView(db, sheet, today);
  return {
    id: sheet.id,
    label: sheet.label,
    url: sheet.url,
    openUrl: sheetRowUrl(sheet),
    ...(sheet.tab ? { tab: sheet.tab } : {}),
    headerRow: sheet.headerRow,
    linkedTo: linkedTo ? { ref: refOf(linkedTo), kind: linkedTo.kind, label: linkedTo.label } : null,
    product: product ? { ref: refOf(product), label: product.label } : null,
    ...(sheet.meeting ? { meeting: sheet.meeting } : {}),
    lastReadAt: sheet.lastReadAt ?? null,
    counts: {
      yours: linked.filter((link) => link.mine).length,
      awaited: linked.filter((link) => !link.mine && Boolean(link.ref)).length,
      linked: linked.length,
      notAboutYou: sheet.rows.filter((link) => link.ignored).length,
      gone: linked.filter((link) => link.missingSince).length,
      toSend: views.filter((view) => view.toSend.length).length,
      late: views.filter((view) => view.late).length,
      // What the last read brought that the user has not looked at yet.
      news: mirror?.news ?? 0
    },
    mirror: mirror ? { readAt: mirror.readAt, rows: mirror.counts.all, counts: mirror.counts } : null,
    sendPlan: sheet.sendPlan ? { plan: sheet.sendPlan.id, cells: sheet.sendPlan.cells.length, conflicts: sheet.sendPlan.cells.filter((cell) => cell.conflict).length, requestedAt: sheet.sendPlan.requestedAt ?? null } : null,
    request: sheet.request ?? null,
    updatedAt: sheet.updatedAt
  };
}

/** For the Product page: how many sheets are followed, and what their last reads brought that the user has not looked at. */
export function sheetCounts(db: WorkMemoryDatabase, today = new Date().toISOString().slice(0, 10)) {
  try {
    const sheets = readSharedSheets(db).sheets;
    return { sheetCount: sheets.length, sheetNews: sheets.reduce((sum, sheet) => sum + (mirrorView(db, sheet, today)?.news ?? 0), 0) };
  } catch { return { sheetCount: 0, sheetNews: 0 }; }
}
export function listSharedSheets(db: WorkMemoryDatabase, today = new Date().toISOString().slice(0, 10)) {
  return { sheets: readSharedSheets(db).sheets.map((sheet) => sheetSummary(db, sheet, today)) };
}

/** Everything about one sheet: its settings, the sheet as last read (each row with its topic), its followed rows and the send plan waiting. */
export function sharedSheetDetail(db: WorkMemoryDatabase, id: unknown, today = new Date().toISOString().slice(0, 10)) {
  const sheet = findSheet(readSharedSheets(db), id);
  const rows = sheet.rows.filter((link) => !link.ignored && (link.ref || link.taskId)).sort((a, b) => a.row - b.row).map((link) => ({
    key: link.key,
    ...linkView(db, sheet, link, today),
    owner: cellOf(sheet, link.cells, "owner"),
    ...itemView(db, link)
  }));
  return {
    ...sheetSummary(db, sheet, today),
    settings: {
      columns: sheet.columns, mine: sheet.mine, awaited: sheet.awaited, statusWords: sheet.statusWords, doneWords: sheet.doneWords, lateWords: sheet.lateWords
    },
    rows,
    mirror: mirrorView(db, sheet, today) ?? null,
    sendPlanDetail: sheet.sendPlan ?? null,
    history: [...sheet.history].reverse()
  };
}
