/**
 * What waits in the Inbox in French, and its texts put in English. A text is
 * only translated: nothing is accepted, refused or moved, and what someone said
 * (the excerpt of a document, words between quotation marks) stays as said.
 */
import { isFrench, proposalTexts } from "../../shared/src/index.ts";
import type { CaptureRecord, InboxItem } from "../../shared/src/index.ts";
import { editObservation } from "../../source-intake/src/observations.ts";
import type { WorkMemoryDatabase } from "../../storage/src/database.ts";
import { proposalBody, proposalTitle, type WorkItemProposalInput } from "./work-items.ts";

export interface FrenchText {
  /** observation:<id>, document:<capture id> or proposal:<Inbox id>. */
  ref: string;
  /** What it is, in a word: decision, document, work item… */
  what: string;
  /** Its texts in French, to give back in English under the same names. */
  texts: Record<string, string>;
  /** The passage it was read from, for the context: it stays in its language. */
  excerpt?: string;
}
export interface EnglishScope { captureIds?: string[]; inboxItemIds?: string[] }
export interface EnglishTools {
  /** Renames a document: its file, its index and the document itself. */
  rename(captureId: string, title: string): Promise<unknown>;
}

const objectOf = (value: unknown): Record<string, any> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, any> : {};
function withText(proposal: Record<string, any>, name: string, value: string): Record<string, any> {
  const [first, ...rest] = name.split("."), next: any = Array.isArray(proposal) ? [...proposal] : { ...proposal };
  next[first!] = rest.length ? withText(next[first!], rest.join("."), value) : value;
  return next;
}
const french = (texts: Record<string, string>) => Object.fromEntries(Object.entries(texts).filter(([, value]) => isFrench(value)));
/** A page or a whole document has its own review: only the proposals whose texts are theirs to change. */
const isPlain = (item: InboxItem) => !["markdown_document_review", "wiki_write_review", "sheet_review", "curation_review"].includes(String(item.payload?.proposalKind ?? "")) && typeof item.payload?.targetPath !== "string";

function textsOf(db: WorkMemoryDatabase, ref: string): Omit<FrenchText, "ref"> | undefined {
  const at = ref.indexOf(":"), place = ref.slice(0, at), id = ref.slice(at + 1);
  if (place === "observation") {
    const found = db.getObservation(id);
    return found && ["captured", "proposed"].includes(found.validationStatus) ? { what: found.kind.replace(/_/g, " "), texts: { title: found.title, body: found.body }, excerpt: found.excerpt } : undefined;
  }
  if (place === "document") {
    const capture = db.getCapture(id);
    return capture && isDocument(capture) ? { what: "document", texts: { title: capture.title } } : undefined;
  }
  const item = place === "proposal" ? db.getInboxItem(id) : undefined;
  if (!item || item.status !== "pending") return undefined;
  if (item.payload?.proposalKind === "work_item") return { what: "work item", texts: proposalTexts(objectOf(item.payload.proposal)) };
  return isPlain(item) ? { what: item.type.replace(/_/g, " "), texts: { title: item.title, ...(item.body ? { body: item.body } : {}) } } : undefined;
}
const isDocument = (capture: CaptureRecord) => !["note", "question"].includes(capture.contentType) && capture.status !== "archived" && capture.status !== "superseded";

/** Everything the Inbox shows that is still in French: what waits for a decision first, then the titles of the documents. */
export function frenchTexts(db: WorkMemoryDatabase, scope: EnglishScope = {}): FrenchText[] {
  const inside = (ids: string[] | undefined, id: string | undefined) => !ids || Boolean(id && ids.includes(id));
  const refs = [
    ...db.listInboxFiltered({ status: "pending", limit: 100000 }).filter((item) => inside(scope.inboxItemIds, item.id)).map((item) => `proposal:${item.id}`),
    ...db.listObservations({ validationStatuses: ["captured", "proposed"] }).filter((observation) => inside(scope.captureIds, observation.captureId)).map((observation) => `observation:${observation.id}`),
    ...db.listCaptures({}).filter((capture) => isDocument(capture) && inside(scope.captureIds, capture.id)).map((capture) => `document:${capture.id}`)
  ];
  return refs.flatMap((ref) => {
    const found = textsOf(db, ref), texts = found ? french(found.texts) : {};
    return Object.keys(texts).length ? [{ ref, ...found!, texts }] : [];
  });
}

/** Puts texts in English. Each one is answered for: a text still in French, or no longer waiting, is left as it is and says why. */
export async function putInEnglish(db: WorkMemoryDatabase, given: unknown, tools: EnglishTools, scope: EnglishScope = {}): Promise<{ changed: string[]; left: Array<{ ref: string; why: string }>; remaining: number }> {
  if (!Array.isArray(given) || !given.length) throw new Error('Give the texts as a list: [{"ref": "observation:…", "texts": {"title": "…", "body": "…"}}].');
  const allowed = new Set(frenchTexts(db, scope).map((entry) => entry.ref)), changed: string[] = [], left: Array<{ ref: string; why: string }> = [];
  for (const raw of given) {
    const entry = objectOf(raw), ref = String(entry.ref ?? ""), texts = objectOf(entry.texts);
    try {
      const found = allowed.has(ref) ? textsOf(db, ref) : undefined;
      if (!found) throw new Error("Nothing in French waits under this ref (already translated, decided, or not in the Inbox).");
      const names = Object.keys(texts);
      if (!names.length) throw new Error("Give its texts in English.");
      for (const name of names) {
        const value = String(texts[name] ?? "").trim();
        if (!(name in found.texts)) throw new Error(`It has no text named ${name}: use ${Object.keys(found.texts).join(", ")}.`);
        if (!value) throw new Error(`${name} is empty: translate it, never remove it.`);
        if (isFrench(value)) throw new Error(`${name} is still in French.`);
        if (/(^|\.)(title|label)$/.test(name) && value.length > 300) throw new Error(`${name} is longer than 300 characters.`);
        texts[name] = value;
      }
      const id = ref.slice(ref.indexOf(":") + 1);
      if (ref.startsWith("observation:")) editObservation(db, id, { ...(texts.title ? { title: texts.title } : {}), ...(texts.body ? { body: texts.body } : {}), reason: "Put in English." });
      else if (ref.startsWith("document:")) await tools.rename(id, texts.title);
      else {
        const item = db.getInboxItem(id)!;
        if (item.payload?.proposalKind === "work_item") {
          const next = names.reduce((proposal, name) => withText(proposal, name, texts[name]), objectOf(item.payload.proposal)) as unknown as WorkItemProposalInput;
          db.runInImmediateTransaction(() => {
            db.updateInboxPayload(id, { ...item.payload, translated: true, proposal: next as unknown as Record<string, unknown> });
            db.updateInboxText(id, proposalTitle(next), proposalBody(db, next));
          });
        } else db.updateInboxText(id, texts.title ?? item.title, texts.body ?? item.body ?? "");
      }
      changed.push(ref);
    } catch (error) {
      left.push({ ref, why: error instanceof Error ? error.message : String(error) });
    }
  }
  return { changed, left, remaining: frenchTexts(db, scope).length };
}
