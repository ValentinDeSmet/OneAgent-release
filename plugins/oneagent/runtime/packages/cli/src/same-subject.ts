import { isFrench, mergePmMetadata, pmQuarterOf, WORK_STEPS, type EntityRecord, type EntityRef, type PmMetadata, type WorkStep } from "../../shared/src/index.ts";
import type { WorkMemoryDatabase } from "../../storage/src/index.ts";
import { isSubTopic, parentTopic, pmOf, topicItems } from "./pm-workflows.ts";
import { isOldFormat, readItem, relatives, settleTopics, titleKey, type TopicProposalInput } from "./topics.ts";

/**
 * Two items about the same subject, written at two moments (a problem first,
 * then the Priorities row that became an item of its own). Found by what they
 * share, never joined without the user's answer, and merged without losing
 * anything: each field keeps the fuller of the two.
 */
export interface SubjectPair { refs: [string, string]; labels: [string, string]; why: string; /** The one that says more: kept by default. */ keep: string }
export interface MergedItems {
  item: string; label: string;
  /** What the item kept did not have, taken from the other one. */
  completed: string[];
  /** Filled on both with different values: the kept item's stays. */
  different: Array<{ field: string; kept: string; other: string }>;
  /** The shorter of two texts, kept on the item under what it was merged with. */
  shorter: Array<{ field: "problem" | "solution"; text: string }>;
}
interface Subject { ref?: string; label: string; title: string; words: Set<string>; named: Set<string>; tickets: Set<string>; source?: string; rows: Map<string, string>; linked: Set<string>; parents: Set<string> }
export interface SubjectIndex { items: Subject[]; products: Set<string>; apart: Set<string>; byRef: Map<string, EntityRecord> }

const APART_UI_KEY = "topics-apart";
const refOf = (entity: Pick<EntityRecord, "kind" | "id">) => `${entity.kind}:${entity.id}`;
const parse = (ref: string): EntityRef => { const [kind, ...id] = ref.split(":"); return { kind: kind as EntityRef["kind"], id: id.join(":") }; };
const pairKey = (a: string, b: string) => [a, b].sort().join(" ");
const ticketsOf = (...texts: Array<string | undefined>) => new Set(texts.flatMap((text) => text?.match(/\b[A-Z][A-Z0-9]{1,9}-\d{2,6}\b/g) ?? []).filter((key) => !/^(UTF|ISO|RFC|SHA|COVID|[PQ]\d)-/.test(key)));
const wordsOf = (label: string, left: Set<string>) => new Set(titleKey(label.replace(/\b[A-Z][A-Z0-9]{1,9}-\d{2,6}\b/g, " ")).split(" ").filter((word) => word.length > 3 && !left.has(word)));
const sourceOf = (source?: string) => source && !(/docs\.google\.com\/spreadsheets/.test(source) && !/range=/.test(source)) ? source.replace(/\/+$/, "") : undefined;
const apartPairs = (db: WorkMemoryDatabase): string[][] => {
  const stored = db.getUiState<{ pairs?: unknown }>(APART_UI_KEY)?.pairs;
  return Array.isArray(stored) ? stored.filter((pair): pair is string[] => Array.isArray(pair) && pair.length === 2) : [];
};

export function subjectIndex(db: WorkMemoryDatabase): SubjectIndex {
  const products = new Set(db.listEntities("product").flatMap((product) => titleKey(`${product.label} ${product.id}`).split(" ")));
  // The rows already moved: the item one became, and the item it was about before.
  const rows = new Map<string, Map<string, string>>(), moved = db.listTasks().filter((task) => task.tracking?.migratedTo), titles = new Map(moved.map((task) => [task.id, task.title]));
  for (const link of moved.length ? db.listTaskLinks(moved.map((task) => task.id)) : []) {
    const ref = `${link.targetKind}:${link.targetId}`;
    rows.set(ref, (rows.get(ref) ?? new Map()).set(link.taskId, titles.get(link.taskId) ?? ""));
  }
  const open = topicItems(db).filter((item) => !isOldFormat(item) && pmOf(item).state !== "closed" && pmOf(item).tracked !== false && item.status !== "archived");
  const items = open.map((item): Subject => {
    const pm = pmOf(item), ref = refOf(item);
    return {
      ref, label: item.label, title: titleKey(item.label), words: wordsOf(item.label, products), named: ticketsOf(item.label, ...(item.aliases ?? [])),
      tickets: ticketsOf(item.label, ...(item.aliases ?? []), item.description, pm.why, pm.source, pm.spec), source: sourceOf(pm.source), rows: rows.get(ref) ?? new Map(), linked: new Set(),
      parents: new Set(relatives(db, item).of.map(refOf))
    };
  });
  return { items, products, apart: new Set(apartPairs(db).map(([a, b]) => pairKey(a, b))), byRef: new Map(open.map((item) => [refOf(item), item])) };
}

function sameWhy(index: SubjectIndex, a: Subject, b: Subject): string | undefined {
  const of = (ref?: string) => ref ? [ref] : [];
  if (of(a.ref).some((ref) => b.parents.has(ref)) || of(b.ref).some((ref) => a.parents.has(ref))) return undefined;
  for (const [id, title] of a.rows) if (b.rows.has(id)) return `both come from the Priorities row “${title}”`;
  if (b.ref && a.linked.has(b.ref)) return "its Priorities row was about it";
  if (a.title && a.title === b.title) return "same title";
  const holders = (ticket: string) => index.items.filter((item) => item.tickets.has(ticket)).length;
  for (const ticket of a.tickets) if (b.tickets.has(ticket) && (a.named.has(ticket) || b.named.has(ticket)) && ((a.named.has(ticket) && b.named.has(ticket)) || holders(ticket) <= 3)) return `both are about ${ticket}`;
  if (a.source && a.source === b.source && index.items.filter((item) => item.source === a.source).length <= 2) return "same origin";
  const common = [...a.words].filter((word) => b.words.has(word)).length, least = Math.min(a.words.size, b.words.size);
  if (common >= 2 && (common === least || (common >= 3 && common / least >= 0.7))) return "close titles";
  return undefined;
}

/** How much an item says: the fuller one is kept by default. */
function weight(db: WorkMemoryDatabase, item: EntityRecord): number {
  const pm = pmOf(item), filled = (["quarter", "level", "due", "value", "effort", "outcome", "source", "start", "decision", "facts", "asked"] as const).filter((key) => pm[key] !== undefined).length;
  return filled * 2 + (item.description ? 3 : 0) + (pm.why ? 3 : 0) + relatives(db, item).parts.length * 3 + db.listEntityRelations({ kind: item.kind, id: item.id }).length;
}

/** The open items that may be the same subject, two by two, without the pairs the user keeps apart. */
export function sameSubjects(db: WorkMemoryDatabase): SubjectPair[] {
  const index = subjectIndex(db), pairs: SubjectPair[] = [];
  index.items.forEach((a, at) => {
    for (const b of index.items.slice(at + 1)) {
      if (index.apart.has(pairKey(a.ref!, b.ref!))) continue;
      const why = sameWhy(index, a, b);
      if (!why) continue;
      const left = index.byRef.get(a.ref!)!, right = index.byRef.get(b.ref!)!;
      // A part never takes an item in: the item is kept.
      const leftSub = isSubTopic(db, left), rightSub = isSubTopic(db, right);
      const keep = leftSub !== rightSub ? (rightSub ? left : right) : weight(db, right) > weight(db, left) ? right : left;
      pairs.push({ refs: [a.ref!, b.ref!], labels: [a.label, b.label], why, keep: refOf(keep) });
    }
  });
  return pairs;
}

/** The item a new proposal may be about, when the user has it already. */
export function likelyItem(index: SubjectIndex, proposal: TopicProposalInput): { ref: string; label: string; why: string } | undefined {
  if (proposal.existing) return undefined;
  const title = proposal.rowTitle ?? proposal.label, named = ticketsOf(proposal.label, proposal.rowTitle);
  const subject: Subject = {
    label: title, title: titleKey(title), words: wordsOf(title, index.products), named, tickets: new Set([...named, ...ticketsOf(proposal.problem, proposal.solution, proposal.source)]),
    source: sourceOf(proposal.source), rows: new Map(), parents: new Set(proposal.partOf ? [proposal.partOf] : []),
    linked: new Set(proposal.sourceTaskId ? (proposal.relations ?? []).map((relation) => relation.target) : [])
  };
  for (const item of index.items) {
    const why = sameWhy(index, subject, item);
    if (why) return { ref: item.ref!, label: item.label, why };
  }
  return undefined;
}

/** Two different subjects, on the user's word: the pair is not shown again. */
export function keepApart(db: WorkMemoryDatabase, a: string, b: string): { apart: [string, string] } {
  for (const ref of [a, b]) if (!db.getEntity(parse(ref).kind, parse(ref).id)) throw new Error(`Topic does not exist: ${ref}`);
  const pairs = apartPairs(db).filter((pair) => pairKey(pair[0], pair[1]) !== pairKey(a, b) && pair.every((ref) => db.getEntity(parse(ref).kind, parse(ref).id)));
  db.setUiState(APART_UI_KEY, { version: 1, pairs: [...pairs, [a, b]] });
  return { apart: [a, b] };
}

const FIELD_LABELS = { quarter: "Planned", level: "Priority", due: "Deadline", value: "Value", effort: "Effort", severity: "Severity", source: "Source", start: "Dates", outcome: "Outcome", spec: "Spec", decision: "Decision", answer: "Answer", started: "Started", delivered: "Delivered" } as const;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Merge `from` into `into`, two items on the same subject. Each field keeps what
 * is filled, and the fuller one when both are; people, facts, words, links,
 * tasks and sub-topics of both stay. The English title wins over a French one.
 */
export function mergeTopics(
  tools: { db: WorkMemoryDatabase; merge: (from: EntityRef, into: EntityRef, page: "replace" | "beside") => void; day: string },
  fromRef: string, intoRef: string, options: { title?: string } = {}
): MergedItems {
  const { db, merge, day } = tools, from = db.getEntity(parse(fromRef).kind, parse(fromRef).id), into = db.getEntity(parse(intoRef).kind, parse(intoRef).id);
  if (!from || !into) throw new Error(`Topic does not exist: ${from ? intoRef : fromRef}`);
  if (refOf(from) === refOf(into)) throw new Error("Give two different items.");
  if (isOldFormat(from) || isOldFormat(into)) throw new Error("Convert the topics first.");
  const sub = isSubTopic(db, into), near = relatives(db, from), parent = parentTopic(db, into);
  if (sub && near.parts.length) throw new Error(`“${from.label}” has sub-topics and “${into.label}” is one: keep “${from.label}” and merge the other into it.`);
  return db.runInImmediateTransaction(() => {
    const old = pmOf(from), kept = pmOf(into), completed: string[] = [], different: MergedItems["different"] = [], shorter: MergedItems["shorter"] = [];
    const change: Record<string, unknown> = {};
    const text = (field: "problem" | "solution", mine?: string, other?: string): string | undefined => {
      const a = mine?.trim() || undefined, b = other?.trim() || undefined;
      if (!b || a === b) return a;
      if (!a) { completed.push(field === "problem" ? "Problem" : "Solution"); return b; }
      const [long, short] = b.length > a.length ? [b, a] : [a, b];
      if (long === b) completed.push(field === "problem" ? "Problem" : "Solution");
      if (!long.includes(short)) shorter.push({ field, text: short });
      return long;
    };
    const said = (item: EntityRecord, pm: Partial<PmMetadata>) => isSubTopic(db, item) ? { solution: item.description } : { problem: item.description, solution: pm.why };
    const mine = said(into, kept) as { problem?: string; solution?: string }, theirs = said(from, old) as { problem?: string; solution?: string };
    const solution = text("solution", mine.solution, theirs.solution ?? (sub ? theirs.problem : undefined)), problem = sub ? undefined : text("problem", mine.problem, theirs.problem);
    if (!sub) change.why = solution ?? null;

    for (const key of ["quarter", "level", "due", "value", "effort", "severity", "source", "spec", "decision", "answer", "started", "delivered"] as const) {
      const a = kept[key], b = old[key];
      if (b === undefined || same(a, b)) continue;
      // A day says more than its quarter.
      const precise = key === "due" && a !== undefined && /^\d{4}-Q\d$/.test(String(a)) && /^\d{4}-\d{2}-\d{2}$/.test(String(b)) && pmQuarterOf(String(b)) === a;
      if (a === undefined || precise) {
        change[key] = b; completed.push(FIELD_LABELS[key]);
        if (key === "quarter" && old.rank !== undefined) change.rank = old.rank;
      } else if (key !== "decision" && key !== "answer" && key !== "spec" && key !== "source") different.push({ field: FIELD_LABELS[key], kept: key === "level" ? String(a).toUpperCase() : String(a), other: key === "level" ? String(b).toUpperCase() : String(b) });
    }
    if (old.start && old.end) {
      if (!kept.start) { change.start = old.start; change.end = old.end; completed.push(FIELD_LABELS.start); }
      else if (kept.start !== old.start || kept.end !== old.end) different.push({ field: FIELD_LABELS.start, kept: `${kept.start} to ${kept.end}`, other: `${old.start} to ${old.end}` });
    }
    // Its links elsewhere add up: the other one's spec or source, when it had another, is one of them.
    const spec = change.spec ?? kept.spec, source = change.source ?? kept.source, links = [...(kept.links ?? [])];
    for (const entry of [...(old.links ?? []), ...(old.spec && old.spec !== spec ? [{ url: old.spec, label: "Spec" }] : []), ...(old.source && old.source !== source ? [{ url: old.source }] : [])]) {
      if (entry.url !== spec && entry.url !== source && !links.some((known) => known.url === entry.url)) links.push(entry);
    }
    if (links.length > (kept.links ?? []).length) { change.links = links; completed.push("Documents and tickets"); }
    // What the user said of a step stays: on the item kept first.
    if (old.progress) change.progress = { ...old.progress, ...(kept.progress ?? {}) };
    if (old.outcome) { change.outcome = { ...old.outcome, ...(kept.outcome ?? {}) }; if (!same(change.outcome, kept.outcome)) completed.push(FIELD_LABELS.outcome); }
    if (sub && !kept.choice && old.choice) { change.choice = old.choice; change.choiceAt = old.choiceAt; }
    const who = (key: "promisedTo" | "waitingOn") => [...new Set([...(kept.facts?.[key]?.who ?? []), ...(old.facts?.[key]?.who ?? [])])];
    if (old.facts) change.facts = {
      ...(old.facts.promisedTo || kept.facts?.promisedTo ? { promisedTo: { who: who("promisedTo") } } : {}),
      ...(old.facts.waitingOn || kept.facts?.waitingOn ? { waitingOn: { ...old.facts.waitingOn, ...kept.facts?.waitingOn, who: who("waitingOn") } } : {}),
      ...(old.facts.bug || kept.facts?.bug ? { bug: true } : {})
    };
    const all = <T>(a: T[] = [], b: T[] = []) => [...a, ...b.filter((entry) => !a.some((known) => same(known, entry)))];
    if (old.asked?.length) change.asked = all(kept.asked, old.asked);
    if (old.history?.length) change.history = all(kept.history, old.history).sort((a, b) => a.at.localeCompare(b.at));
    if (kept.tracked === false && old.tracked !== false) change.tracked = null;
    if (kept.state === "closed" && old.state !== "closed") Object.assign(change, { state: null, closure: null, closeNote: null });
    // The work does not go back: the furthest of the two steps holds.
    const steps = [readItem(db, into).step, readItem(db, from).step, kept.floor, old.floor].filter((step): step is WorkStep => (WORK_STEPS as readonly string[]).includes(String(step)));
    const furthest = steps.sort((a, b) => WORK_STEPS.indexOf(b) - WORK_STEPS.indexOf(a))[0];
    if (furthest && furthest !== "problem") change.floor = furthest;
    const label = options.title?.trim() || (isFrench(into.label) && !isFrench(from.label) ? from.label : into.label);
    const other = (field: "problem" | "solution") => shorter.find((entry) => entry.field === field)?.text;
    change.merged = [...(kept.merged ?? []), ...(old.merged ?? []), { at: day, label: label === from.label ? into.label : from.label, ...(other("problem") ? { problem: other("problem") } : {}), ...(other("solution") ? { solution: other("solution") } : {}) }];

    const description = sub ? solution : problem;
    db.upsertEntity({
      id: into.id, kind: into.kind, label, description: description ?? null, metadata: mergePmMetadata(into.metadata, change) ?? null,
      ...(label !== into.label ? { aliases: [...new Set([...(into.aliases ?? []), into.label])] } : {})
    } as Parameters<WorkMemoryDatabase["upsertEntity"]>[0]);
    merge({ kind: from.kind, id: from.id } as EntityRef, { kind: into.kind, id: into.id } as EntityRef, "beside");
    // The topic kept stays where it was: a topic of its own, or a sub-topic of the same topic.
    for (const link of db.listEntityRelations({ kind: into.kind, id: into.id })) {
      if (link.relationType === "part_of" && link.sourceKind === into.kind && link.sourceId === into.id && link.targetKind === into.kind && link.targetId !== parent?.id) db.deleteEntityRelation(link.id);
    }
    // The merge of two entities fills an empty text with the other one's: a part's solution is not a problem.
    if (!description) db.upsertEntity({ id: into.id, kind: into.kind, description: null } as Parameters<WorkMemoryDatabase["upsertEntity"]>[0]);
    settleTopics(db, day);
    return { item: refOf(into), label, completed: [...new Set(completed)], different, shorter };
  });
}
