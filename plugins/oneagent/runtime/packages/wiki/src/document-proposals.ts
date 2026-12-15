import fs from "node:fs";
import path from "node:path";
import { sha256, type EntityRef, type InboxItem, type WorkMemoryConfig } from "../../shared/src/index.ts";
import type { WorkMemoryDatabase } from "../../storage/src/index.ts";
import { parseWikiMetadata, resolveWikiHome, validateWikiPlacement, withWikiMetadata } from "./layout.ts";
import { globalWikiRoot } from "./wiki-store.ts";
import { withEntityPageFields } from "./entity-page.ts";

export const DOCUMENT_REVIEW_KINDS = ["markdown_document_review", "wiki_write_review"];
type Input = Record<string, unknown>;
function fields(raw: unknown, allowed: string[]): Input {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("JSON object expected.");
  for (const key of Object.keys(raw)) if (!allowed.includes(key)) throw new Error(`Unknown field: ${key}`);
  return raw as Input;
}
function text(value: unknown, name: string, max: number, optional = false): string {
  if (optional && value === undefined) return "";
  if (typeof value !== "string" || value.includes("\0") || value.length > max || !value.trim()) throw new Error(`Invalid field: ${name}`);
  return value;
}
export function documentEntity(value: unknown): EntityRef {
  const ref = text(value, "entity", 512).trim(), separator = ref.indexOf(":");
  if (separator <= 0 || separator === ref.length - 1) throw new Error("An existing kind:id entity is required.");
  return { kind: ref.slice(0, separator), id: ref.slice(separator + 1) };
}
export function isDocumentReview(item: InboxItem): boolean {
  return item.type === "wiki_proposal" && DOCUMENT_REVIEW_KINDS.includes(String(item.payload.proposalKind));
}
/** Bind the reviewed draft, excluding the publication journal maintained by the host. */
export function documentRevision(item: InboxItem): string {
  const { publication: _journal, ...payload } = item.payload;
  return sha256(JSON.stringify([item.id, item.type, item.status, item.title, item.body, payload]));
}
export function withDocumentRevision(item: InboxItem) {
  return isDocumentReview(item) ? { ...item, revision: documentRevision(item) } : item;
}

function safeTarget(config: WorkMemoryConfig, relativePath: string): string {
  const root = globalWikiRoot(config), parts = relativePath.split("/");
  let current = root;
  // A canonical lexical path alone must not follow a symlink into a product repository.
  for (const part of ["", ...parts]) {
    current = part ? path.join(current, part) : current;
    if (fs.lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error("The target document cannot go through a symbolic link.");
  }
  return current;
}
export function documentTarget(config: WorkMemoryConfig, db: WorkMemoryDatabase, item: InboxItem) {
  if (!isDocumentReview(item)) throw new Error("This proposal contains no editable Markdown document.");
  const subject = documentEntity(item.payload.wikiSubject), home = documentEntity(item.payload.wikiHome);
  const page = text(item.payload.wikiPage, "page", 200);
  const relativePath = validateWikiPlacement(config, db, subject, home, page);
  if (item.payload.targetPath !== relativePath) throw new Error("The document's attachment changed. Prepare a new proposal after reading the entity.");
  const absolutePath = safeTarget(config, relativePath);
  const content = text(item.payload.content, "content", 100000);
  const before = fs.existsSync(absolutePath) ? fs.readFileSync(absolutePath, "utf8") : undefined;
  const currentHash = before === undefined ? null : sha256(before);
  return { subject, home, page, relativePath, absolutePath, content, before, currentHash };
}

/**
 * The page without its oneagent_entity block. At each publication of an index.md, OneAgent rewrites
 * that block from the entity's card, so a change there (a focus level ticked, a new label) loses nothing.
 */
function withoutEntityFields(markdown: string): string {
  const lines = markdown.replace(/^\uFEFF/, "").split(/\r?\n/);
  const end = lines[0]?.trim() === "---" ? lines.findIndex((line, index) => index > 0 && line.trim() === "---") : -1;
  if (end < 0) return markdown;
  const kept: string[] = [];
  for (let index = 1; index < end; index += 1) {
    if (lines[index] !== "oneagent_entity:") { kept.push(lines[index]); continue; }
    while (index + 1 < end && (lines[index + 1].trim() === "" || /^\s/.test(lines[index + 1]))) index += 1;
  }
  return ["---", ...kept, "---", ...lines.slice(end + 1)].join("\n");
}
const baseTextHash = (page: string, before: string | undefined) => before === undefined ? null : sha256(page === "index.md" ? withoutEntityFields(before) : before);

/** Whether the page changed since the proposal, apart from what OneAgent rewrites itself when publishing. */
function pageChanged(item: InboxItem, target: { page: string; before?: string; currentHash: string | null }): boolean {
  if (item.payload.baseContentHash === target.currentHash) return false;
  if (target.page !== "index.md" || target.before === undefined || item.payload.baseContentHash === null) return true;
  if (typeof item.payload.baseTextHash === "string") return item.payload.baseTextHash !== baseTextHash(target.page, target.before);
  // Older proposals kept only the whole page: the focus level, ticked after the proposal, is the usual difference.
  const lines = target.before.split("\n"), focus = lines.findIndex((line) => /^  focusLevel: /.test(line));
  if (focus < 0) return true;
  const variants = [lines.filter((_, index) => index !== focus), ...["primary", "supporting", "informational"].map((level) => lines.map((line, index) => index === focus ? `  focusLevel: ${JSON.stringify(level)}` : line))];
  return !variants.some((variant) => sha256(variant.join("\n")) === item.payload.baseContentHash);
}

export function proposeDocument(config: WorkMemoryConfig, db: WorkMemoryDatabase, raw: unknown) {
  const input = fields(raw, ["entity", "home", "page", "title", "content", "summary"]);
  const subject = documentEntity(input.entity);
  const home = input.home === undefined ? resolveWikiHome(config, db, subject).home : documentEntity(input.home);
  if (!home) throw new Error("The entity must have a wiki location before proposing its document.");
  const page = input.page === undefined ? "index.md" : text(input.page, "page", 200).trim();
  const targetPath = validateWikiPlacement(config, db, subject, home, page);
  const target = safeTarget(config, targetPath);
  const before = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : undefined;
  const id = db.insertInboxItem({ type: "wiki_proposal", title: text(input.title, "title", 300).trim(),
    body: text(input.summary, "summary", 2000, true).trim(), status: "pending", payload: {
      proposalKind: "markdown_document_review", entityRef: `${subject.kind}:${subject.id}`,
      wikiSubject: `${subject.kind}:${subject.id}`, wikiHome: `${home.kind}:${home.id}`, wikiPage: page,
      targetPath, content: text(input.content, "content", 100000), baseContentHash: before === undefined ? null : sha256(before),
      baseTextHash: baseTextHash(page, before)
    } });
  return readDocumentProposal(config, db, id);
}

export function readDocumentProposal(config: WorkMemoryConfig, db: WorkMemoryDatabase, id: string) {
  const item = db.getInboxItem(id);
  if (!item) throw new Error("Document proposal not found.");
  const target = documentTarget(config, db, item);
  const changed = item.status === "pending" && item.payload.proposalKind === "markdown_document_review" && pageChanged(item, target);
  return { item: withDocumentRevision(item), preview: {
    action: target.before === undefined ? "create" : "replace", targetPath: target.absolutePath, relativePath: target.relativePath,
    content: target.content, beforeContent: target.before?.slice(0, 20000) ?? "", beforeTruncated: (target.before?.length ?? 0) > 20000,
    canAccept: item.status === "pending" && !changed,
    conflicts: changed ? ["The text of the target document changed since the proposal. Read its new version, prepare a new proposal that keeps those changes, then reject this one."] : []
  } };
}

export function reviseDocument(config: WorkMemoryConfig, db: WorkMemoryDatabase, raw: unknown) {
  const input = fields(raw, ["itemId", "revision", "content"]);
  const id = text(input.itemId, "itemId", 256), expected = text(input.revision, "revision", 64);
  const content = text(input.content, "content", 100000);
  return db.runInImmediateTransaction(() => {
    const item = db.getInboxItem(id);
    if (!item || !isDocumentReview(item) || item.status !== "pending") throw new Error("This document proposal is no longer waiting for validation.");
    if (documentRevision(item) !== expected) throw new Error("The proposal changed. Read it again before applying your changes again; your draft is kept.");
    if ((item.payload.publication as { state?: string } | undefined)?.state === "publishing") throw new Error("The publication is in progress. Finish its recovery before editing the document.");
    documentTarget(config, db, item);
    db.updateInboxPayload(id, { ...item.payload, content });
    return readDocumentProposal(config, db, id);
  });
}

/** Check both the exact reviewed draft and the file it will replace, before any write. */
export function assertDocumentAcceptance(config: WorkMemoryConfig, db: WorkMemoryDatabase, item: InboxItem, expected?: string) {
  if (!isDocumentReview(item)) return;
  if (item.payload.proposalKind === "markdown_document_review" && !expected) throw new Error("Read the proposal before accepting it and give its revision.");
  if (expected && documentRevision(item) !== expected) throw new Error("The proposal changed since you read it. Read it again before accepting it.");
  const target = documentTarget(config, db, item);
  if (item.payload.proposalKind !== "markdown_document_review" || !pageChanged(item, target)) return;
  // Recover a human-approved publication interrupted after its file write.
  const publication = item.payload.publication as { state?: string } | undefined;
  let published = withWikiMetadata(target.content, { subject: target.subject, home: target.home, related: parseWikiMetadata(target.content)?.related ?? [] });
  const entity = db.getEntity(target.subject.kind, target.subject.id);
  if (target.page === "index.md" && entity) published = withEntityPageFields(published, entity);
  if (!published.endsWith("\n")) published += "\n";
  if (publication?.state === "publishing" && target.before === published) return;
  throw new Error("The target document changed since the proposal. Prepare a new proposal; no file was replaced.");
}
