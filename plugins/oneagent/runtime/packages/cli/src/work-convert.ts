import {
  convertWorkItem, mergePmMetadata, USUAL_STEPS, SUB_ITEM_STEPS, WAITED_STEPS,
  isFormerWorkKind, isPmWorkItemKind, type EntityRecord, type EntityRef, type GraphChange, type PmMetadata, type PmWorkItemKind, type WorkStep
} from "../../shared/src/index.ts";
import type { WorkMemoryDatabase } from "../../storage/src/index.ts";
import { WORK_ITEM_PROPOSAL_TYPE, migratePriorities, pmOf, pmWorkSnapshot, priorityProposalId, workItems } from "./pm-workflows.ts";
import { convertSheetPlans } from "./shared-sheets.ts";
import { workConversionReport } from "./work-conversion.ts";
import { ONE_PATH, asOneWorkItem, isOldFormat, leftToConvert, proposalBody, proposalTitle, proposeWorkItem, relatives, settleWorkItems, titleKey, type WorkItemProposalInput } from "./work-items.ts";

/**
 * The conversion to one kind of work item. A main item is stored as `problem`
 * (its description is the problem, its `why` the solution) and a part of it as
 * `feature` (its description is the solution): the two kinds that hold studies,
 * decisions and evidence already, so most references do not change. The four
 * other kinds (request, bug, commitment, dependency) disappear: what they said
 * is a fact of the item.
 *
 * All or nothing: run it inside no other work, after a verified backup. A
 * missing information never stops it; a count that does not match does.
 */
const MAIN: EntityRef["kind"] = "problem", PART: EntityRef["kind"] = "feature";
const refOf = (entity: Pick<EntityRecord, "kind" | "id">) => `${entity.kind}:${entity.id}`;
const parse = (ref: string): EntityRef => { const [kind, ...id] = ref.split(":"); return { kind: kind as EntityRef["kind"], id: id.join(":") }; };
const join = (...texts: Array<string | undefined>) => [...new Set(texts.map((text) => text?.trim()).filter(Boolean))].join("\n\n") || undefined;

export interface ConvertTools {
  db: WorkMemoryDatabase;
  /** Moves everything that names an entity onto another one, pages included (see mergeEntityIntoTarget). */
  merge: (from: EntityRef, into: EntityRef, page: "replace" | "beside") => void;
  day: string;
}
export interface ConvertOptions {
  /** Pairs to keep apart, by the reference of either item, although the rule joins them. */
  apart?: string[];
}
export interface ConvertResult {
  items: number; converted: Array<{ from: string; to: string; label: string; step: string }>;
  joined: Array<{ from: string; into: string; label: string }>;
  /** What waited to become an item: rewritten where it was, still waiting for the user's answer. */
  waiting: { inbox: number; newItems: number; priorities: number; graph: number; sheetRows: number; refused: string[] };
  counts: { before: Record<string, number>; after: Record<string, number> };
}

const counts = (db: WorkMemoryDatabase) => {
  const one = (sql: string) => Number((db.db.prepare(sql).get() as { n: number }).n);
  return { items: workItems(db).length, entities: db.listEntities().length, tasks: one("SELECT count(*) n FROM tasks"), captures: one("SELECT count(*) n FROM captures"), inbox: one("SELECT count(*) n FROM memory_inbox") };
};

const ASKS = new Set(["requested_by", "reported_by", "owned_by"]);
const objectOf = (value: unknown): Record<string, any> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, any> : {};

/** A graph proposal that creates or changes an item with an old type: the same item, in the new format. */
function convertGraphChanges(db: WorkMemoryDatabase, changes: GraphChange[]): GraphChange[] | undefined {
  const renamed = new Map<string, EntityRef>(), facts = new Set<string>();
  const key = (ref: EntityRef) => `${ref.kind}:${ref.id}`, about = (ref: EntityRef, test: (type: string) => boolean) => changes.filter((change) => change.op === "upsert_relation" && key(change.source) === key(ref) && test(change.relationType)) as Array<Extract<GraphChange, { op: "upsert_relation" }>>;
  let touched = false;
  const next = changes.map((change): GraphChange => {
    if (change.op === "upsert_relation" || !isPmWorkItemKind(change.entity.kind)) return change;
    const creates = change.op === "create_entity", draft = creates ? change.entity : change.patch, kind = change.entity.kind as PmWorkItemKind;
    const metadata = objectOf(draft.metadata), old = objectOf(metadata.pm) as Partial<PmMetadata>;
    if (old.workflow === ONE_PATH || (!creates && !isFormerWorkKind(kind) && !Object.keys(old).length)) return change;
    touched = true;
    const who = about(change.entity, (type) => ASKS.has(type)).map((relation) => key(relation.target));
    const parent = about(change.entity, (type) => type === "addresses" || type === "implements").find((relation) => relation.target.kind === "problem");
    const part = kind === "feature" && Boolean(parent);
    const read = convertWorkItem({ kind, description: draft.description ?? undefined, pm: old, who, ...(part ? { partOf: key(parent!.target) } : {}) });
    const { promisedTo, waitingOn, bug } = read.facts;
    if (promisedTo) facts.add(key(change.entity));
    const { workflow: _workflow, step: _step, trail: _trail, ticks: _ticks, route: _route, sortHint: _hint, impact: _impact, why: _why, state, due, ...kept } = old;
    const pm = {
      ...kept, ...(creates ? { workflow: ONE_PATH } : {}), ...(state === "closed" ? { state } : {}), ...(due && !waitingOn ? { due } : {}),
      ...(!part && read.solution ? { why: read.solution } : {}),
      ...(creates && (promisedTo || waitingOn || bug) ? { facts: { ...(promisedTo ? { promisedTo: { who: promisedTo.who } } : {}), ...(waitingOn ? { waitingOn } : {}), ...(bug ? { bug: true } : {}) } } : {}),
      ...(creates && !["new", "closed", "problem"].includes(read.from) ? { floor: read.from } : {})
    };
    const { description: _description, metadata: _metadata, ...rest } = draft, description = part ? read.solution : read.problem;
    const into = { ...rest, ...(description ? { description } : {}), metadata: { ...metadata, pm } };
    if (!creates) return { ...change, patch: into } as GraphChange;
    const kindNow = part ? PART : MAIN;
    let id = change.entity.id;
    const taken = (ref: EntityRef) => Boolean(db.getEntity(ref.kind, ref.id)) || changes.some((other) => other !== change && other.op === "create_entity" && key(other.entity) === key(ref));
    if (kindNow !== kind) for (let n = 2; taken({ kind: kindNow, id }); n += 1) id = `${change.entity.id}-${n}`;
    renamed.set(key(change.entity), { kind: kindNow, id });
    return { ...change, entity: { ...into, kind: kindNow, id } } as GraphChange;
  });
  if (!touched) return undefined;
  return next.map((change) => change.op !== "upsert_relation" ? change : {
    ...change, source: renamed.get(key(change.source)) ?? change.source, target: renamed.get(key(change.target)) ?? change.target,
    // Who it was promised to did not ask for it; who reported it did.
    relationType: facts.has(key(change.source)) && change.relationType === "requested_by" ? "related_to" : change.relationType === "reported_by" && renamed.has(key(change.source)) ? "requested_by" : change.relationType
  });
}

/**
 * What waits to become an item, before the items themselves change: pending
 * proposals, Priorities rows not answered yet (proposed or not), rows of shared
 * sheets. Nothing is accepted or refused: the user still answers each of them.
 */
function convertWaiting(db: WorkMemoryDatabase, day: string): ConvertResult["waiting"] {
  const result: ConvertResult["waiting"] = { inbox: 0, newItems: 0, priorities: 0, graph: 0, sheetRows: 0, refused: [] };
  const rows = new Map(migratePriorities(db, { dryRun: true }).proposals.map((row) => [priorityProposalId(row.taskId), row]));
  for (const item of db.listInboxFiltered({ status: "pending", limit: 100000 })) {
    if (item.type === WORK_ITEM_PROPOSAL_TYPE) {
      const raw = objectOf(item.payload?.proposal), fresh = rows.get(item.id)?.proposal;
      const target = String(raw.existing ?? ""), known = target ? db.getEntity(parse(target).kind, parse(target).id) : undefined;
      // A row only linked to an item is another subject: its own item, with everything the row says.
      const onlyLinked = raw.sourceTaskId && known && fresh && !/^The agent matched/.test(String(raw.reason ?? "")) && titleKey(known.label) !== titleKey(String(raw.rowTitle ?? ""));
      const next = (onlyLinked ? fresh : asOneWorkItem(db, raw)) as unknown as WorkItemProposalInput;
      db.updateInboxPayload(item.id, { ...item.payload, schemaVersion: 2, proposal: next as unknown as Record<string, unknown> });
      db.updateInboxText(item.id, proposalTitle(next), proposalBody(db, next));
      result.inbox += 1;
      if (!next.existing) result.newItems += 1;
    } else if (item.type === "graph_change_proposal") {
      const changes = Array.isArray(item.payload?.changes) ? convertGraphChanges(db, item.payload.changes as GraphChange[]) : undefined;
      if (changes) { db.updateInboxPayload(item.id, { ...item.payload, changes }); result.graph += 1; }
    }
  }
  for (const [id, row] of rows) {
    const status = db.getInboxItem(id)?.status;
    if (status === "rejected") result.refused.push(row.title);
    else if (!status) { proposeWorkItem(db, row.proposal); result.priorities += 1; }
  }
  result.sheetRows = convertSheetPlans(db, day);
  return result;
}

export function convertWork(tools: ConvertTools, options: ConvertOptions = {}): ConvertResult {
  const { db, merge, day } = tools, apart = new Set(options.apart ?? []);
  return db.runInImmediateTransaction(() => {
    const before = counts(db), report = workConversionReport(db), waiting = { ...convertWaiting(db, day), sheetRows: report.waiting.filter((line) => line.place === "sheet").length }, planned = new Map(report.items.map((item) => [item.ref, item]));
    const partOf = new Map(report.parts.flatMap((part) => part.refs.map((ref) => [ref, part.of] as [string, string])));
    const all = workItems(db).filter((item) => isOldFormat(item) || pmOf(item).workflow !== ONE_PATH);
    const result: ConvertResult = { items: all.length, converted: [], joined: [], waiting, counts: { before, after: {} } };

    // A problem with its only solution, and what someone asked about a problem: one item, every text kept.
    const joins = new Map<string, string>();
    for (const pair of report.merges) {
      const [into, from] = pair.refs;
      if (pair.joined && !apart.has(into) && !apart.has(from)) joins.set(from, into);
    }

    // Who a solution is a part of: the one item it answers.
    const parentOf = (item: EntityRecord): string | undefined => {
      if (partOf.has(refOf(item))) return partOf.get(refOf(item));
      if (item.kind !== PART) return undefined;
      const answered = new Set(db.listEntityRelations({ kind: item.kind, id: item.id }).filter((link) => link.sourceKind === PART && link.sourceId === item.id && ["addresses", "implements"].includes(link.relationType) && planned.has(`${link.targetKind}:${link.targetId}`)).map((link) => `${link.targetKind}:${link.targetId}`));
      return answered.size ? [...answered][0] : undefined;
    };
    const parents = new Map(all.map((item) => [refOf(item), parentOf(item)]));
    const moved = new Map<string, string>(), now = (ref: string): string => moved.has(ref) ? now(moved.get(ref)!) : ref;

    for (const item of all) {
      const from = refOf(item), old = pmOf(item), snapshot = pmWorkSnapshot(db, item);
      if (joins.has(from)) continue;
      const parent = parents.get(from), sub = Boolean(parent), kind = sub ? PART : MAIN;
      const read = planned.get(from) ?? convertWorkItem({ kind: item.kind as PmWorkItemKind, description: item.description, pm: old, who: snapshot.requesterRefs });
      const { askedBy: _asked, promisedTo, waitingOn, bug } = read.facts;
      const usual: readonly WorkStep[] = item.kind === "dependency" ? WAITED_STEPS : sub ? SUB_ITEM_STEPS : USUAL_STEPS;
      const change: Record<string, unknown> = {
        workflow: ONE_PATH, step: null, trail: null, ticks: null, route: null, sortHint: null, impact: null,
        why: sub ? old.why : read.solution ?? null,
        facts: promisedTo || waitingOn || bug ? {
          ...(promisedTo ? { promisedTo: { who: promisedTo.who } } : {}),
          ...(waitingOn ? { waitingOn } : {}), ...(bug ? { bug: true } : {})
        } : null,
        // Their date is when it is expected from them, not a deadline of the user.
        ...(waitingOn ? { due: null } : {}),
        ...(read.steps.length && JSON.stringify(read.steps) !== JSON.stringify(usual) ? { steps: read.steps } : {}),
        ...(read.from !== "new" && read.from !== "closed" && read.from !== "problem" ? { floor: read.from } : {}),
        converted: { at: day, kind: item.kind, id: item.id, ...(old.step ? { step: old.step } : {}), ...(old.state ? { state: old.state } : {}) }
      };
      let id = item.id;
      if (kind !== item.kind) for (let n = 2; db.getEntity(kind, id); n += 1) id = `${item.id}-${n}`;
      const metadata = mergePmMetadata(item.metadata, change) ?? null, into: EntityRef = { kind, id };
      const description = sub ? join(read.solution, item.kind === PART ? undefined : read.problem) : read.problem;
      db.upsertEntity({ ...(kind === item.kind ? {} : {
        aliases: item.aliases, status: item.status, parentId: item.parentId, ownerIds: item.ownerIds, contributorIds: item.contributorIds, tags: item.tags, focusLevel: item.focusLevel, createdAt: item.createdAt
      }), id, kind, label: item.label, description: description ?? null, metadata } as Parameters<WorkMemoryDatabase["upsertEntity"]>[0]);
      if (kind !== item.kind) {
        merge({ kind: item.kind, id: item.id } as EntityRef, into, "replace"); moved.set(from, `${kind}:${id}`);
        // A merge fills an empty text with the old one: a problem nobody wrote stays empty.
        if (!description) db.upsertEntity({ id, kind, description: null } as Parameters<WorkMemoryDatabase["upsertEntity"]>[0]);
      }
      // The people it was promised to did not ask for it: the fact names them, the link only relates them.
      if (promisedTo) for (const link of db.listEntityRelations(into)) {
        if (link.relationType !== "requested_by" || link.sourceKind !== kind || link.sourceId !== id) continue;
        db.upsertEntityRelation({ sourceKind: kind, sourceId: id, targetKind: link.targetKind, targetId: link.targetId, relationType: "related_to" });
        db.deleteEntityRelation(link.id);
      }
      result.converted.push({ from, to: `${kind}:${id}`, label: item.label, step: "" });
    }

    // The parts point to their item, whatever the link was called.
    for (const [part, parent] of parents) {
      if (!parent || joins.has(part)) continue;
      const source = parse(now(part)), target = parse(now(joins.get(parent) ?? parent));
      for (const link of db.listEntityRelations(source)) {
        const other = link.sourceKind === source.kind && link.sourceId === source.id ? `${link.targetKind}:${link.targetId}` : `${link.sourceKind}:${link.sourceId}`;
        if (other === `${target.kind}:${target.id}` && ["informs", "implements", "part_of", "addresses"].includes(link.relationType)) db.deleteEntityRelation(link.id);
      }
      db.upsertEntityRelation({ sourceKind: source.kind, sourceId: source.id, targetKind: target.kind, targetId: target.id, relationType: "addresses" });
    }

    for (const [from, target] of joins) {
      const item = db.getEntity(parse(from).kind, parse(from).id)!, into = parse(now(target)), main = db.getEntity(into.kind, into.id)!;
      const old = pmOf(item), kept = pmOf(main), solution = item.kind === PART;
      const who = pmWorkSnapshot(db, item).requesterRefs, asked = { label: item.label, ...(item.description ? { words: item.description } : {}), ...(who.length ? { who } : {}), at: item.createdAt.slice(0, 10) };
      const floors = (["plan", "spec", "delivery", "follow_up"] as string[]).filter((step) => [kept.floor, planned.get(from)?.from].includes(step as never));
      const fill = Object.fromEntries((["quarter", "level", "rank", "due", "value", "effort", "source", "outcome", "severity", "answer"] as const).filter((key) => old[key] !== undefined && (kept[key] === undefined || (solution && ["quarter", "level", "rank"].includes(key)))).map((key) => [key, old[key]]));
      const metadata = mergePmMetadata(main.metadata, {
        ...fill, ...(old.start && old.end && !kept.start ? { start: old.start, end: old.end } : {}),
        // Its solution becomes the item's; a request becomes what they asked. Nothing written is lost.
        ...(solution ? { why: join(item.label === main.label ? undefined : item.label, item.description, old.why, kept.why) ?? null } : { asked: [...(kept.asked ?? []), asked], ...(old.why ? { why: join(kept.why, old.why) } : {}) }),
        ...(floors.length ? { floor: floors[floors.length - 1] } : {})
      }) ?? null;
      db.upsertEntity({ id: main.id, kind: main.kind, metadata });
      merge({ kind: item.kind, id: item.id } as EntityRef, into, "beside");
      moved.set(from, `${into.kind}:${into.id}`);
      result.joined.push({ from, into: `${into.kind}:${into.id}`, label: item.label });
    }

    settleWorkItems(db, day, undefined, { keepDates: true });
    for (const line of result.converted) line.step = pmOf(db.getEntity(parse(line.to).kind, parse(line.to).id)!).step ?? "";

    const after = counts(db);
    result.counts.after = after;
    const lost = result.joined.length, wrong = (Object.keys(before) as Array<keyof typeof before>).filter((key) => after[key] !== before[key] - (key === "items" || key === "entities" ? lost : 0) + (key === "inbox" ? waiting.priorities : 0));
    if (wrong.length) throw new Error(`The conversion was stopped and nothing was changed: ${wrong.map((key) => `${key} ${before[key]} before, ${after[key]} after`).join("; ")}.`);
    const left = leftToConvert(db);
    if (left.length) throw new Error(`The conversion was stopped and nothing was changed: still in the old format: ${left.join(", ")}.`);
    return result;
  });
}

/**
 * Make an item a part of another one, or an item of its own. Its texts are
 * kept: what a part says is its solution, so an item that becomes one keeps its
 * problem under it, and a part that leaves starts with its solution written.
 */
export function moveWorkItem(tools: ConvertTools, ref: string, partOf: string | null): { item: string; partOf: string | null } {
  const { db, merge, day } = tools, from = parse(ref), item = db.getEntity(from.kind, from.id), parent = partOf ? db.getEntity(parse(partOf).kind, parse(partOf).id) : undefined;
  if (!item || ![MAIN, PART].includes(from.kind)) throw new Error(`Work item does not exist: ${ref}`);
  if (partOf && (!parent || parent.kind !== MAIN)) throw new Error(`Give the item it becomes a part of: ${partOf} is not one.`);
  if (isOldFormat(item) || (parent && isOldFormat(parent))) throw new Error("Convert the work items first.");
  if (parent && refOf(parent) === ref) throw new Error("An item is not a part of itself.");
  const near = relatives(db, item);
  if (parent && near.parts.length) throw new Error(`${item.label} has sub-items of its own: an item and its sub-items are the only two levels. Move or merge them first.`);
  return db.runInImmediateTransaction(() => {
    for (const link of db.listEntityRelations(from)) {
      const other = link.sourceKind === from.kind && link.sourceId === from.id ? `${link.targetKind}:${link.targetId}` : `${link.sourceKind}:${link.sourceId}`;
      if (near.of.some((of) => refOf(of) === other)) db.deleteEntityRelation(link.id);
    }
    const kind = parent ? PART : MAIN, pm = pmOf(item);
    let id = item.id;
    if (kind !== item.kind) {
      for (let n = 2; db.getEntity(kind, id); n += 1) id = `${item.id}-${n}`;
      const description = parent ? join(pm.why, item.description) : undefined;
      db.upsertEntity({
        id, kind, label: item.label, description: description ?? null, aliases: item.aliases, status: item.status, parentId: item.parentId, ownerIds: item.ownerIds, contributorIds: item.contributorIds, tags: item.tags, focusLevel: item.focusLevel, createdAt: item.createdAt,
        metadata: mergePmMetadata(item.metadata, { why: parent ? null : item.description ?? null, choice: null, choiceAt: null, steps: null, todo: null, pin: null }) ?? null
      } as Parameters<WorkMemoryDatabase["upsertEntity"]>[0]);
      merge(from, { kind, id }, "replace");
      if (!description) db.upsertEntity({ id, kind, description: null } as Parameters<WorkMemoryDatabase["upsertEntity"]>[0]);
    }
    if (parent) db.upsertEntityRelation({ sourceKind: kind, sourceId: id, targetKind: parent.kind, targetId: parent.id, relationType: "addresses" });
    settleWorkItems(db, day);
    return { item: `${kind}:${id}`, partOf: parent ? refOf(parent) : null };
  });
}
