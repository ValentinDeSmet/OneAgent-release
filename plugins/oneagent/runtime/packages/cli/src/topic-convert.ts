import {
  convertOldItem, mergePmMetadata, USUAL_STEPS, SUB_ITEM_STEPS, WAITED_STEPS, TOPIC_KIND,
  isFormerWorkKind, isPmItemKind, type EntityRecord, type EntityRef, type GraphChange, type PmMetadata, type PmItemKind, type WorkStep
} from "../../shared/src/index.ts";
import type { WorkMemoryDatabase } from "../../storage/src/index.ts";
import { TOPIC_PROPOSAL_TYPE, isSubTopic, migratePriorities, pmOf, pmWorkSnapshot, priorityProposalId, topicItems } from "./pm-workflows.ts";
import { convertSheetPlans } from "./shared-sheets.ts";
import { workConversionReport } from "./topic-conversion.ts";
import { ONE_PATH, asOneTopic, isFormerFormat, isOldFormat, leftToConvert, proposalBody, proposalTitle, proposeTopic, relatives, settleTopics, titleKey, uniqueEntityId, type TopicProposalInput } from "./topics.ts";

/**
 * The conversion to topics. Every item becomes a topic (its description is the
 * problem, its `why` the solution), and a part of an item a sub-topic: a topic
 * part_of it, whose description is its solution. Its id is read again from its
 * title, and everything that names it follows (graph, captures, Inbox, tasks,
 * sheets, views, pages); its old reference is kept in formerRefs and still
 * leads to it.
 *
 * Items written before one kind of item (0.1.189: problems, solutions,
 * requests, bugs, commitments, dependencies, each with its own workflow) are
 * read whole: what they said becomes a fact of the topic, and a problem with
 * its only solution, or what someone asked about an item, joins that item.
 * Items written since keep everything they hold: only their kind, their id and
 * the link of a part to its item change.
 *
 * All or nothing: run it inside no other work, after a verified backup. A
 * missing information never stops it; a count that does not match does.
 */
const TOPIC: EntityRef["kind"] = TOPIC_KIND, OLD_MAIN = "problem", OLD_PART = "feature";
/** The links that said a part answered its item, before part_of. */
const PART_LINKS = ["informs", "implements", "part_of", "addresses"];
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
  return { items: topicItems(db).length, entities: db.listEntities().length, tasks: one("SELECT count(*) n FROM tasks"), captures: one("SELECT count(*) n FROM captures"), inbox: one("SELECT count(*) n FROM memory_inbox") };
};

const ASKS = new Set(["requested_by", "reported_by", "owned_by"]);
const objectOf = (value: unknown): Record<string, any> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, any> : {};

/** A graph proposal that creates or changes an item with an old type: the same item, in the new format. */
function convertGraphChanges(db: WorkMemoryDatabase, changes: GraphChange[]): GraphChange[] | undefined {
  const renamed = new Map<string, EntityRef>(), facts = new Set<string>(), parts = new Set<string>();
  const key = (ref: EntityRef) => `${ref.kind}:${ref.id}`, about = (ref: EntityRef, test: (type: string) => boolean) => changes.filter((change) => change.op === "upsert_relation" && key(change.source) === key(ref) && test(change.relationType)) as Array<Extract<GraphChange, { op: "upsert_relation" }>>;
  let touched = false;
  const next = changes.map((change): GraphChange => {
    if (change.op === "upsert_relation" || !isPmItemKind(change.entity.kind) || change.entity.kind === TOPIC) return change;
    const creates = change.op === "create_entity", draft = creates ? change.entity : change.patch, kind = change.entity.kind as PmItemKind;
    const metadata = objectOf(draft.metadata), old = objectOf(metadata.pm) as Partial<PmMetadata>;
    const parent = about(change.entity, (type) => type === "addresses" || type === "implements" || type === "part_of").find((relation) => relation.target.kind === OLD_MAIN || relation.target.kind === TOPIC);
    const part = kind === OLD_PART && Boolean(parent);
    // A capability nobody works on stays a feature; an existing item changed here follows its item.
    if (kind === OLD_PART && !part && !old.workflow) return change;
    if (!creates && (old.workflow === ONE_PATH || (!isFormerWorkKind(kind) && !Object.keys(old).length))) return change;
    touched = true;
    if (old.workflow === ONE_PATH) {
      // Written since there is one kind of item: only its kind changes, and its id follows its title.
      let id = uniqueEntityId(db, TOPIC, draft.label ?? change.entity.id);
      for (let n = 2; changes.some((other) => other !== change && other.op === "create_entity" && key(other.entity) === `${TOPIC}:${id}`); n += 1) id = `${uniqueEntityId(db, TOPIC, draft.label ?? change.entity.id)}-${n}`;
      renamed.set(key(change.entity), { kind: TOPIC, id });
      if (part) parts.add(key(change.entity));
      return { ...change, entity: { ...change.entity, kind: TOPIC, id } } as GraphChange;
    }
    const who = about(change.entity, (type) => ASKS.has(type)).map((relation) => key(relation.target));
    const read = convertOldItem({ kind, description: draft.description ?? undefined, pm: old, who, ...(part ? { partOf: key(parent!.target) } : {}) });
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
    const base = uniqueEntityId(db, TOPIC, draft.label ?? change.entity.id);
    let id = base;
    for (let n = 2; changes.some((other) => other !== change && other.op === "create_entity" && key(other.entity) === `${TOPIC}:${id}`); n += 1) id = `${base}-${n}`;
    renamed.set(key(change.entity), { kind: TOPIC, id });
    if (part) parts.add(key(change.entity));
    return { ...change, entity: { ...into, kind: TOPIC, id } } as GraphChange;
  });
  if (!touched) return undefined;
  return next.map((change) => change.op !== "upsert_relation" ? change : {
    ...change, source: renamed.get(key(change.source)) ?? change.source, target: renamed.get(key(change.target)) ?? change.target,
    // Who it was promised to did not ask for it; who reported it did. A part is part of its item.
    relationType: facts.has(key(change.source)) && change.relationType === "requested_by" ? "related_to"
      : change.relationType === "reported_by" && renamed.has(key(change.source)) ? "requested_by"
      : parts.has(key(change.source)) && ["addresses", "implements"].includes(change.relationType) && (change.target.kind === OLD_MAIN || change.target.kind === TOPIC) ? "part_of" : change.relationType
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
    if (item.type === TOPIC_PROPOSAL_TYPE) {
      const raw = objectOf(item.payload?.proposal), fresh = rows.get(item.id)?.proposal;
      const target = String(raw.existing ?? ""), known = target ? db.getEntity(parse(target).kind, parse(target).id) : undefined;
      // A row only linked to an item is another subject: its own item, with everything the row says.
      const onlyLinked = raw.sourceTaskId && known && fresh && !/^The agent matched/.test(String(raw.reason ?? "")) && titleKey(known.label) !== titleKey(String(raw.rowTitle ?? ""));
      const next = (onlyLinked ? fresh : asOneTopic(db, raw)) as unknown as TopicProposalInput;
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
    else if (!status) { proposeTopic(db, row.proposal); result.priorities += 1; }
  }
  result.sheetRows = convertSheetPlans(db, day);
  return result;
}

export function convertWork(tools: ConvertTools, options: ConvertOptions = {}): ConvertResult {
  const { db, merge, day } = tools, apart = new Set(options.apart ?? []);
  return db.runInImmediateTransaction(() => {
    const before = counts(db), report = workConversionReport(db), waiting = { ...convertWaiting(db, day), sheetRows: report.waiting.filter((line) => line.place === "sheet").length }, planned = new Map(report.items.map((item) => [item.ref, item]));
    const partOf = new Map(report.parts.flatMap((part) => part.refs.map((ref) => [ref, part.of] as [string, string])));
    const all = topicItems(db).filter(isOldFormat), known = new Set(all.map(refOf));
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
      if (item.kind !== OLD_PART) return undefined;
      const answered = new Set(db.listEntityRelations({ kind: item.kind, id: item.id }).filter((link) => link.sourceKind === OLD_PART && link.sourceId === item.id && ["addresses", "implements", "part_of"].includes(link.relationType) && (planned.has(`${link.targetKind}:${link.targetId}`) || (known.has(`${link.targetKind}:${link.targetId}`) && link.targetKind !== OLD_PART))).map((link) => `${link.targetKind}:${link.targetId}`));
      return answered.size ? [...answered][0] : undefined;
    };
    const parents = new Map(all.map((item) => [refOf(item), parentOf(item)]));
    const moved = new Map<string, string>(), now = (ref: string): string => moved.has(ref) ? now(moved.get(ref)!) : ref;
    const copied = (item: EntityRecord) => ({ aliases: item.aliases, status: item.status, parentId: item.parentId, ownerIds: item.ownerIds, contributorIds: item.contributorIds, tags: item.tags, focusLevel: item.focusLevel, createdAt: item.createdAt });

    for (const item of all) {
      const from = refOf(item), old = pmOf(item);
      if (joins.has(from)) continue;
      const parent = parents.get(from), sub = Boolean(parent), id = uniqueEntityId(db, TOPIC, item.label), into: EntityRef = { kind: TOPIC, id };
      let description: string | undefined, metadata: Record<string, unknown> | null, promised: string[] | undefined;
      if (isFormerFormat(item)) {
        const snapshot = pmWorkSnapshot(db, item);
        const read = planned.get(from) ?? convertOldItem({ kind: item.kind as PmItemKind, description: item.description, pm: old, who: snapshot.requesterRefs });
        const { askedBy: _asked, promisedTo, waitingOn, bug } = read.facts;
        const usual: readonly WorkStep[] = item.kind === "dependency" ? WAITED_STEPS : sub ? SUB_ITEM_STEPS : USUAL_STEPS;
        metadata = mergePmMetadata(item.metadata, {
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
        }) ?? null;
        description = sub ? join(read.solution, item.kind === OLD_PART ? undefined : read.problem) : read.problem;
        promised = promisedTo?.who;
      } else if (item.kind === OLD_PART && !sub) {
        // A solution on its own is a topic whose solution it is.
        metadata = mergePmMetadata(item.metadata, { why: join(item.description, old.why) ?? null }) ?? null;
      } else {
        description = item.description ?? undefined;
        metadata = item.metadata ?? null;
      }
      db.upsertEntity({ ...copied(item), id, kind: TOPIC, label: item.label, description: description ?? null, metadata } as Parameters<WorkMemoryDatabase["upsertEntity"]>[0]);
      merge({ kind: item.kind, id: item.id } as EntityRef, into, "replace"); moved.set(from, `${TOPIC}:${id}`);
      // A merge fills an empty text with the old one: a problem nobody wrote stays empty.
      if (!description) db.upsertEntity({ id, kind: TOPIC, description: null } as Parameters<WorkMemoryDatabase["upsertEntity"]>[0]);
      // The people it was promised to did not ask for it: the fact names them, the link only relates them.
      if (promised) for (const link of db.listEntityRelations(into)) {
        if (link.relationType !== "requested_by" || link.sourceKind !== TOPIC || link.sourceId !== id) continue;
        db.upsertEntityRelation({ sourceKind: TOPIC, sourceId: id, targetKind: link.targetKind, targetId: link.targetId, relationType: "related_to" });
        db.deleteEntityRelation(link.id);
      }
      result.converted.push({ from, to: `${TOPIC}:${id}`, label: item.label, step: "" });
    }

    // The parts are part of their item, whatever the link was called.
    for (const [part, parent] of parents) {
      if (!parent || joins.has(part)) continue;
      const source = parse(now(part)), target = parse(now(joins.get(parent) ?? parent));
      if (source.kind !== TOPIC || target.kind !== TOPIC || source.id === target.id) continue;
      for (const link of db.listEntityRelations(source)) {
        const other = link.sourceKind === source.kind && link.sourceId === source.id ? `${link.targetKind}:${link.targetId}` : `${link.sourceKind}:${link.sourceId}`;
        if (other === `${target.kind}:${target.id}` && PART_LINKS.includes(link.relationType)) db.deleteEntityRelation(link.id);
      }
      db.upsertEntityRelation({ sourceKind: TOPIC, sourceId: source.id, targetKind: TOPIC, targetId: target.id, relationType: "part_of" });
    }

    for (const [from, target] of joins) {
      const item = db.getEntity(parse(from).kind, parse(from).id)!, into = parse(now(target)), main = db.getEntity(into.kind, into.id)!;
      const old = pmOf(item), kept = pmOf(main), solution = item.kind === OLD_PART;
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

    settleTopics(db, day, undefined, { keepDates: true });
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
 * Make a topic a sub-topic of another one, or a topic of its own. Its texts are
 * kept: what a sub-topic says is its solution, so a topic that becomes one keeps
 * its problem under it, and a sub-topic that leaves starts with its solution
 * written. Its reference does not change.
 */
export function moveTopic(tools: ConvertTools, ref: string, partOf: string | null): { item: string; partOf: string | null } {
  const { db, day } = tools, from = parse(ref), item = db.getEntity(from.kind, from.id), parent = partOf ? db.getEntity(parse(partOf).kind, parse(partOf).id) : undefined;
  if (!item || from.kind !== TOPIC) throw new Error(`Topic does not exist: ${ref}`);
  if (partOf && (!parent || parent.kind !== TOPIC || isSubTopic(db, parent))) throw new Error(`Give the topic it becomes a sub-topic of: ${partOf} is not one.`);
  if (isOldFormat(item) || (parent && isOldFormat(parent))) throw new Error("It is still in the old format: it becomes a topic by itself the next time OneAgent starts, and Product says why it did not yet.");
  if (parent && refOf(parent) === ref) throw new Error("A topic is not a sub-topic of itself.");
  const near = relatives(db, item);
  if (parent && near.parts.length) throw new Error(`${item.label} has sub-topics of its own: a topic and its sub-topics are the only two levels. Move or merge them first.`);
  return db.runInImmediateTransaction(() => {
    for (const link of db.listEntityRelations(from)) {
      const other = link.sourceKind === from.kind && link.sourceId === from.id ? `${link.targetKind}:${link.targetId}` : `${link.sourceKind}:${link.sourceId}`;
      if (near.of.some((of) => refOf(of) === other)) db.deleteEntityRelation(link.id);
    }
    if (Boolean(parent) !== Boolean(near.of.length)) {
      const pm = pmOf(item), description = parent ? join(pm.why, item.description) : undefined;
      db.upsertEntity({
        id: item.id, kind: TOPIC, description: description ?? null,
        metadata: mergePmMetadata(item.metadata, { why: parent ? null : item.description ?? null, choice: null, choiceAt: null, steps: null, todo: null, pin: null }) ?? null
      } as Parameters<WorkMemoryDatabase["upsertEntity"]>[0]);
    }
    if (parent) db.upsertEntityRelation({ sourceKind: TOPIC, sourceId: item.id, targetKind: TOPIC, targetId: parent.id, relationType: "part_of" });
    settleTopics(db, day);
    return { item: ref, partOf: parent ? refOf(parent) : null };
  });
}
