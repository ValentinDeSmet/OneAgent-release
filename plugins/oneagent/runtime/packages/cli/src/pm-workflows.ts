import {
  STUDY_TEMPLATES,
  STUDY_TEMPLATE_PARTS,
  applyPathSettings,
  normalizePathSettings,
  normalizeStudyTemplateSettings,
  type PathSettings,
  type StudyTemplateSettings,
  PM_HORIZONS,
  TOPIC_KIND,
  type TopicPath,
  formerRefs,
  isRetiredWorkKind,
  isTopicKind,
  mergePmMetadata,
  pmDueDay,
  pmDueKind,
  pmQuarterFromHorizon,
  pmQuarterOf,
  saidQuarter,
  pmIndicatorsOf,
  type EntityRecord,
  type PmMetadata
} from "../../shared/src/index.ts";
import type { TaskRecord, WorkMemoryDatabase } from "../../storage/src/index.ts";
import { ONE_PATH, readItem, relatives, stepLabel, updateItem } from "./topics.ts";
export { acceptTopicProposal, createTopic, filledFromTexts, normalizeTopicProposal, pointTopicProposal, proposeTopic, takeOnPreview, withTopicProposal, type TakeOnChange, type TopicProposalInput } from "./topics.ts";

/**
 * The path of a topic and the user's words on its steps, the study templates,
 * and what the Product space reads: every topic with its step, its plan and its
 * priority level (and its order inside it).
 */
export const TOPIC_PROPOSAL_TYPE = "topic_proposal";
const EVIDENCE_KINDS = new Set(["insight", "decision", "question", "risk", "concept"]);
const SOLUTION_KINDS = new Set(["feature", "project", "initiative"]);
const REQUESTER_RELATIONS = new Set(["requested_by", "reported_by"]);

export const topicItems = (db: WorkMemoryDatabase): EntityRecord[] => db.listEntities(TOPIC_KIND);

/** The topic a sub-topic is part of: a topic holds its sub-topics, one level deep. */
export function parentTopic(db: WorkMemoryDatabase, item: Pick<EntityRecord, "kind" | "id">): EntityRecord | undefined {
  if (item.kind !== TOPIC_KIND) return undefined;
  const link = db.listEntityRelations({ kind: item.kind, id: item.id })
    .find((relation) => relation.relationType === "part_of" && relation.sourceKind === TOPIC_KIND && relation.sourceId === item.id && relation.targetKind === TOPIC_KIND && relation.targetId !== item.id);
  return link ? db.getEntity(TOPIC_KIND, link.targetId) : undefined;
}
export const isSubTopic = (db: WorkMemoryDatabase, item: Pick<EntityRecord, "kind" | "id">): boolean => Boolean(parentTopic(db, item));

export const pmOf = (entity: EntityRecord): Partial<PmMetadata> =>
  entity.metadata?.pm && typeof entity.metadata.pm === "object" && !Array.isArray(entity.metadata.pm) ? entity.metadata.pm as Partial<PmMetadata> : {};
const refOf = (entity: Pick<EntityRecord, "kind" | "id">) => `${entity.kind}:${entity.id}`;

export const PM_WORKFLOW_SETTINGS_UI_KEY = "pmWorkflowSettings";
export const STUDY_TEMPLATE_SETTINGS_UI_KEY = "studyTemplateSettings";

/** The user's words on the steps of a topic. Stored under the id of its path. */
function pathSettings(db: WorkMemoryDatabase): PathSettings | undefined {
  const raw = db.getUiState<{ version?: number; items?: Record<string, PathSettings> }>(PM_WORKFLOW_SETTINGS_UI_KEY);
  return raw?.version === 1 && raw.items && typeof raw.items === "object" ? raw.items[ONE_PATH] : undefined;
}
/** The path of every topic, with the user's words on its steps. */
export const topicPath = (db: WorkMemoryDatabase): TopicPath => applyPathSettings(pathSettings(db));
const pathStep = (path: TopicPath, id: string | undefined) => path.nodes.find((node) => node.id === id);

/** Change (or with null remove) the user's words on the steps of a topic. */
export function savePathSettings(db: WorkMemoryDatabase, raw: unknown) {
  return db.runInImmediateTransaction(() => {
    const settings = raw === null ? {} : normalizePathSettings(raw), empty = !Object.keys(settings).length;
    db.setUiState(PM_WORKFLOW_SETTINGS_UI_KEY, { version: 1, items: empty ? {} : { [ONE_PATH]: settings } });
    return { path: topicPath(db), settings: empty ? null : settings };
  });
}

function studyTemplateSettings(db: WorkMemoryDatabase): Record<string, StudyTemplateSettings> {
  const raw = db.getUiState<{ version?: number; items?: Record<string, StudyTemplateSettings> }>(STUDY_TEMPLATE_SETTINGS_UI_KEY);
  return raw?.version === 1 && raw.items && typeof raw.items === "object" ? raw.items : {};
}
/** Each study template with its parts in the user's order: off for the parts turned off, own for theirs; the decision last. */
export function listStudyTemplates(db: WorkMemoryDatabase) {
  const all = studyTemplateSettings(db);
  return STUDY_TEMPLATES.map((id) => {
    const settings = all[id] ?? {}, off = new Set(settings.off ?? []);
    const base = STUDY_TEMPLATE_PARTS[id].filter((part) => part.id !== "decision").map((part) => ({ id: part.id, label: part.label, kind: part.kind, hint: part.hint }));
    const own = (settings.extra ?? []).map((part) => ({ id: part.id, label: part.label, kind: "text" as const, hint: part.hint ?? "", own: true }));
    const parts = [...base, ...own];
    const order = settings.order ?? [];
    parts.sort((a, b) => (order.includes(a.id) ? order.indexOf(a.id) : 1000 + parts.indexOf(a)) - (order.includes(b.id) ? order.indexOf(b.id) : 1000 + parts.indexOf(b)));
    const decision = STUDY_TEMPLATE_PARTS[id].find((part) => part.id === "decision")!;
    type Part = { id: string; label: string; kind: string; hint: string; own?: boolean; off?: boolean; locked?: boolean };
    const list: Part[] = [...parts.map((part) => ({ ...part, ...(off.has(part.id) ? { off: true } : {}) })), { id: decision.id, label: decision.label, kind: decision.kind, hint: decision.hint, locked: true }];
    return { id, settings, parts: list };
  });
}
/** Change (or with null remove) the user's choice of parts for a study template. */
export function saveStudyTemplateSettings(db: WorkMemoryDatabase, id: string, raw: unknown) {
  return db.runInImmediateTransaction(() => {
    if (!(STUDY_TEMPLATES as readonly string[]).includes(id)) throw new Error(`Unknown study template: ${id}. Allowed: ${STUDY_TEMPLATES.join(", ")}.`);
    const items = { ...studyTemplateSettings(db) };
    const settings = raw === null ? {} : normalizeStudyTemplateSettings(id, raw);
    if (Object.keys(settings).length) items[id] = settings; else delete items[id];
    db.setUiState(STUDY_TEMPLATE_SETTINGS_UI_KEY, { version: 1, items });
    return listStudyTemplates(db).find((template) => template.id === id);
  });
}

interface Neighbour { ref: string; kind: string; id: string; relation: string; outgoing: boolean; entity?: EntityRecord }

function neighbours(db: WorkMemoryDatabase, item: EntityRecord): Neighbour[] {
  return db.listEntityRelations({ kind: item.kind, id: item.id }).map((relation) => {
    const outgoing = relation.sourceKind === item.kind && relation.sourceId === item.id;
    const kind = outgoing ? relation.targetKind : relation.sourceKind, id = outgoing ? relation.targetId : relation.sourceId;
    return { ref: `${kind}:${id}`, kind, id, relation: relation.relationType, outgoing };
  });
}

const HOLDING_RELATIONS = new Set(["scoped_to", "part_of"]);
const HOLDS_RELATIONS = new Set(["contains", "owns"]);
const HOLDER_KINDS = new Set(["topic", "feature", "project", "discovery", "initiative"]);

/**
 * The products a topic belongs to: the one it is scoped to or part of, directly or through the
 * topic, feature or project that holds it (the same rule as the graph). Other linked products,
 * such as a product it impacts, only "also concern" it.
 */
export function pmItemProducts(db: WorkMemoryDatabase, item: EntityRecord): { main: string[]; others: string[] } {
  const holders = (links: Neighbour[]) => links.filter((link) => (link.outgoing && HOLDING_RELATIONS.has(link.relation)) || (!link.outgoing && HOLDS_RELATIONS.has(link.relation)));
  const own = neighbours(db, item);
  const main = new Set(holders(own).filter((link) => link.kind === "product").map((link) => link.ref));
  if (!main.size) {
    for (const holder of holders(own).filter((link) => HOLDER_KINDS.has(link.kind))) {
      const entity = db.getEntity(holder.kind, holder.id);
      if (!entity) continue;
      for (const link of holders(neighbours(db, entity))) if (link.kind === "product") main.add(link.ref);
    }
  }
  const others = new Set(own.filter((link) => link.kind === "product" && !main.has(link.ref)).map((link) => link.ref));
  return { main: [...main], others: [...others] };
}

export interface WorkSnapshot {
  pm: Partial<PmMetadata>;
  evidenceCount: number;
  discoveries: Array<{ ref: string; phase?: string; outcome?: string; hypotheses?: number }>;
  /** Its sub-topics: what the decision says about each, and where they stand. */
  solutions: Array<{ choice?: string; state?: string; closure?: string }>;
  /** The people and teams who asked for it. */
  requesterRefs: string[];
  productRefs: string[];
  otherProductRefs: string[];
}

/** Evidence, sub-topics, studies and requesters of a topic, read from the memory. */
export function pmWorkSnapshot(db: WorkMemoryDatabase, item: EntityRecord): WorkSnapshot {
  const evidence = new Set<string>(), requesters = new Set<string>();
  const discoveries = new Map<string, WorkSnapshot["discoveries"][number]>();
  const solutions = new Map<string, WorkSnapshot["solutions"][number]>();
  for (const link of neighbours(db, item)) {
    if (REQUESTER_RELATIONS.has(link.relation) && (link.kind === "person" || link.kind === "team")) requesters.add(link.ref);
    else if (link.kind === "discovery" && !discoveries.has(link.ref)) {
      const discovery = db.getEntity("discovery", link.id)?.metadata?.discovery as { phase?: string; outcome?: string; hypotheses?: unknown[] } | undefined;
      discoveries.set(link.ref, { ref: link.ref, phase: discovery?.phase ?? "framing", ...(discovery?.outcome ? { outcome: discovery.outcome } : {}), hypotheses: Array.isArray(discovery?.hypotheses) ? discovery.hypotheses.length : 0 });
    } else if (EVIDENCE_KINDS.has(link.kind)) evidence.add(link.ref);
    else if (link.kind === TOPIC_KIND && link.relation === "part_of" && !link.outgoing && !solutions.has(link.ref)) {
      // Its sub-topics are its solutions; the topic it is part of, or one it is only linked to, is not.
      const solution = db.getEntity(TOPIC_KIND, link.id), spm = solution ? pmOf(solution) : {};
      solutions.set(link.ref, { ...(spm.choice ? { choice: spm.choice } : {}), state: spm.state ?? "to_qualify", ...(spm.closure ? { closure: spm.closure } : {}) });
    }
  }
  for (const capture of db.listCapturesForEntity(item.kind, item.id)) evidence.add(`capture:${capture.id}`);
  const owned = pmItemProducts(db, item);
  return {
    pm: pmOf(item), evidenceCount: evidence.size, discoveries: [...discoveries.values()], solutions: [...solutions.values()],
    requesterRefs: [...requesters], productRefs: owned.main, otherProductRefs: owned.others
  };
}

/** The agent's view of a topic: its step, what to do there, its texts and its facts. */
export function pmTopicStatus(db: WorkMemoryDatabase, item: EntityRecord) {
  if (!isTopicKind(item.kind)) throw new Error(`Only a topic has steps: ${refOf(item)} is not one.`);
  const snapshot = pmWorkSnapshot(db, item), pm = snapshot.pm, path = topicPath(db), read = readItem(db, item), view = pathView(db, item, today(), path, snapshot, read);
  const node = pathStep(path, view.step.id), part = isSubTopic(db, item);
  return {
    item: refOf(item), label: item.label, part, state: view.step.state, ...(pm.closure ? { closure: pm.closure } : {}),
    step: { id: view.step.id, label: view.step.label, description: node?.description ?? "", ...(node?.agentInstructions ? { agentInstructions: node.agentInstructions } : {}) },
    problem: part ? null : item.description ?? null, solution: (part ? item.description : pm.why) ?? null, ...(pm.asked ? { asked: pm.asked } : {}),
    ...view.fields,
    // Where each of its steps is: done, in progress (several can be), to do; and the user's own word on them, which wins.
    progress: { done: read.done, inProgress: read.doing, toDo: read.steps.filter((step) => !read.done.includes(step) && !read.doing.includes(step) && step !== read.step && (!read.trail.includes(step) || read.todo.includes(step))) },
    ...(pm.progress ? { userSaid: pm.progress } : {}),
    discoveries: snapshot.discoveries,
    evidenceCount: snapshot.evidenceCount
  };
}

/** An older now/next/later horizon becomes a quarter when a topic is written, and planned dates follow the quarter. */
export function plannedChange(entity: EntityRecord, change: Record<string, unknown>, day: string): Record<string, unknown> {
  const next = { ...change }, pm = pmOf(entity);
  if (pm.horizon) {
    // Any write drops the older horizon, keeping its meaning as a quarter.
    if (!pm.quarter && !("quarter" in next)) next.quarter = pmQuarterFromHorizon(pm.horizon, day);
    next.horizon = null;
  }
  // Planned dates: the quarter follows the end. Leaving the dated quarters (later, not
  // planned) drops the dates; a move to another quarter carries them into it, same length.
  if ("start" in next || "end" in next) {
    const end = "end" in next ? next.end : pm.end;
    if (end && !("quarter" in next)) next.quarter = pmQuarterOf(String(end));
  } else if ("quarter" in next && pm.start && pm.end) {
    const quarter = next.quarter ? String(next.quarter) : "";
    if (!/^\d{4}-Q[1-4]$/.test(quarter)) { next.start = null; next.end = null; }
    else if (pmQuarterOf(pm.end) !== quarter) Object.assign(next, datesInQuarter(pm.start, pm.end, quarter));
  }
  return next;
}

const addDays = (day: string, n: number) => { const date = new Date(`${day}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + n); return date.toISOString().slice(0, 10); };
const quarterStart = (quarter: string) => `${quarter.slice(0, 4)}-${String((Number(quarter.slice(6)) - 1) * 3 + 1).padStart(2, "0")}-01`;
const quarterEnd = (quarter: string) => new Date(Date.UTC(Number(quarter.slice(0, 4)), Number(quarter.slice(6)) * 3, 0)).toISOString().slice(0, 10);

/** Planned dates moved into a quarter, keeping their length: they end in that quarter. */
export function datesInQuarter(start: string, end: string, quarter: string): { start: string; end: string } {
  const length = Math.max(0, Math.round((Date.parse(end) - Date.parse(start)) / 86400000));
  const last = quarterEnd(quarter), later = addDays(quarterStart(quarter), length);
  const newEnd = last < end ? last : later < last ? later : last;
  return { start: addDays(newEnd, -length), end: newEnd };
}

/** Validate and apply a product-field change: on a topic, or the why and the horizon of another subject. */
export function updateTopicFields(db: WorkMemoryDatabase, entity: EntityRecord, change: Record<string, unknown>, day = today()): EntityRecord {
  const beyond = Object.keys(change).filter((key) => !["why", "horizon"].includes(key) && change[key] !== null && change[key] !== undefined && change[key] !== "");
  if (isTopicKind(entity.kind)) return updateItem(db, entity, change, day);
  if (beyond.length) throw new Error(`Only a topic carries ${beyond.join(", ")}; give other subjects a why or a horizon.`);
  return db.upsertEntity({ id: entity.id, kind: entity.kind, metadata: mergePmMetadata(entity.metadata, change) ?? null });
}

export interface SolutionChoiceInput { ref: string; choice: string; quarter?: string | null; level?: string | null }

/**
 * Record the decision on a topic: for each of its sub-topics (its possible solutions), go
 * (with its quarter and priority), study it first, later, or drop. Each sub-topic moves to
 * the step that follows from it; the topic keeps the day and the reason, then waits for its
 * chosen sub-topics.
 */
export function decideTopic(db: WorkMemoryDatabase, topicRef: string, raw: unknown, day = today()) {
  const [kind, ...rest] = String(topicRef || "").split(":");
  if (kind !== TOPIC_KIND || !rest.length) throw new Error("Give the topic to decide on: topic:<id>.");
  const problem = db.getEntity(TOPIC_KIND, rest.join(":"));
  if (!problem) throw new Error(`Topic does not exist: ${topicRef}`);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Give the decision as { choices: [{ ref, choice, quarter?, level? }], reason? }.");
  const input = raw as { choices?: unknown; reason?: unknown };
  if (!Array.isArray(input.choices) || !input.choices.length) throw new Error("A decision needs at least one sub-topic and its choice (go, study, later or drop).");
  const reason = typeof input.reason === "string" ? input.reason.trim().slice(0, 2000) : "";
  const linked = new Set(neighbours(db, problem).filter((link) => link.kind === TOPIC_KIND && link.relation === "part_of" && !link.outgoing).map((link) => link.ref));
  const choices = (input.choices as SolutionChoiceInput[]).map((entry, index) => {
    if (!entry || typeof entry !== "object") throw new Error(`Choice ${index + 1} must be { ref, choice }.`);
    const ref = String(entry.ref || "");
    if (!linked.has(ref)) throw new Error(`${ref || "Choice " + (index + 1)} is not a sub-topic of this topic: make it one first.`);
    if (!["go", "study", "later", "drop"].includes(String(entry.choice))) throw new Error(`Unknown choice for ${ref}: ${String(entry.choice)}. Use go, study, later or drop.`);
    return { ref, choice: entry.choice as "go" | "study" | "later" | "drop", quarter: entry.quarter ?? undefined, level: entry.level ?? undefined };
  });
  if (new Set(choices.map((choice) => choice.ref)).size !== choices.length) throw new Error("Each sub-topic is decided once.");
  return db.runInImmediateTransaction(() => {
    const results = choices.map((entry) => {
      const part = db.getEntity(TOPIC_KIND, entry.ref.slice(`${TOPIC_KIND}:`.length))!, pm = pmOf(part);
      const updated = updateTopicFields(db, part, {
        choice: entry.choice, choiceAt: day,
        // Go plans it up to its delivery; study first with a quarter plans its discovery only.
        ...(entry.choice === "go" && entry.quarter !== undefined ? { quarter: entry.quarter, commitment: null } : {}),
        ...(entry.choice === "study" && entry.quarter ? { quarter: entry.quarter, commitment: entry.quarter === "later" ? null : "discovery" } : {}),
        ...(["go", "study"].includes(entry.choice) && entry.level !== undefined ? { level: entry.level } : {}),
        ...(entry.choice === "later" ? { quarter: "later" } : {}),
        // To find out first: the part takes a Study step, before its solution.
        ...(entry.choice === "study" ? { steps: ["study", ...readItem(db, part).steps.filter((step) => step !== "study")] } : {}),
        ...(entry.choice === "drop" ? { step: "closed", closure: "refused" } : pm.state === "closed" ? { step: "solution" } : {})
      }, day), after = pmOf(updated);
      return { ref: entry.ref, label: updated.label, choice: entry.choice, step: after.step ?? null, state: after.state ?? null, ...(after.quarter ? { quarter: after.quarter } : {}), ...(after.commitment ? { commitment: after.commitment } : {}), ...(after.level ? { level: after.level } : {}) };
    });
    const updated = updateTopicFields(db, db.getEntity(TOPIC_KIND, problem.id)!, { decision: { at: day, ...(reason ? { reason } : {}) } }, day);
    return { topic: topicRef, decision: pmOf(updated).decision, step: pmOf(updated).step ?? null, solutions: results, requesters: pmWorkSnapshot(db, updated).requesterRefs };
  });
}

const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);

export interface WorkListOptions {
  waitingOnMe?: boolean;
  includeClosed?: boolean;
  today?: string;
  /** More about an item from elsewhere (its shared sheet rows): fields to add and reasons it waits on the user. */
  extras?: (item: EntityRecord) => { fields?: Record<string, unknown>; reasons?: string[] } | undefined;
}

/**
 * The read model of the Product space: every topic with its step, who acts
 * next, its roadmap position and deadline, plus the user's open tasks. Items
 * waiting on the user are flagged with the reasons, and `order` is the order the
 * agent follows to answer "what should I work on next?".
 */
export function listWork(db: WorkMemoryDatabase, options: WorkListOptions = {}) {
  const day = options.today ?? today();
  const path = topicPath(db);
  const entities = new Map(db.listEntities().map((entity) => [refOf(entity), entity]));
  const tasks = db.listTasks().filter((task) => task.assignee === "me" && task.status !== "done" && task.status !== "archived" && !task.archivedAt);
  const links = db.listTaskLinks(tasks.map((task) => task.id));
  const taskTargets = new Map<string, string[]>();
  for (const link of links) {
    const ref = `${link.targetKind}:${link.targetId}`;
    if (!taskTargets.has(link.taskId)) taskTargets.set(link.taskId, []);
    taskTargets.get(link.taskId)!.push(ref);
  }
  const tasksOf = new Map<string, TaskRecord[]>();
  for (const task of tasks) for (const ref of taskTargets.get(task.id) ?? []) {
    if (!tasksOf.has(ref)) tasksOf.set(ref, []);
    tasksOf.get(ref)!.push(task);
  }
  const taskView = (task: TaskRecord) => ({ id: task.id, title: task.title, status: task.status, ...(task.deadline ? { deadline: task.deadline.slice(0, 10) } : {}), ...(task.tracking?.nextAction ? { nextAction: task.tracking.nextAction } : {}) });
  const label = (ref: string) => entities.get(ref)?.label ?? ref;
  // The documents an item was read from: the proposals accepted from them, and what the memory ties to it.
  const readFrom = new Map<string, Set<string>>();
  for (const entry of db.listInbox()) {
    const captureId = (entry.payload?.proposal as { captureId?: string } | undefined)?.captureId, ref = (entry.payload?.accepted as { item?: string } | undefined)?.item;
    if (entry.type !== TOPIC_PROPOSAL_TYPE || entry.status !== "accepted" || !captureId || !ref) continue;
    if (!readFrom.has(ref)) readFrom.set(ref, new Set());
    readFrom.get(ref)!.add(captureId);
  }
  const documentsOf = (item: EntityRecord) => {
    const ids = new Set([...(readFrom.get(refOf(item)) ?? []), ...formerRefs(item.metadata).flatMap((ref) => [...(readFrom.get(ref) ?? [])])]);
    const captures = [...ids].flatMap((id) => db.getCapture(id) ?? []);
    for (const capture of db.listCapturesForEntity(item.kind, item.id)) if (!ids.has(capture.id)) { ids.add(capture.id); captures.push(capture); }
    return captures.filter((capture) => capture.status !== "archived").map((capture) => ({
      id: capture.id, title: capture.title, kind: capture.origin?.kind ?? capture.contentType,
      ...(capture.origin?.url ? { url: capture.origin.url } : {}), date: (capture.origin?.date ?? capture.createdAt).slice(0, 10)
    })).sort((a, b) => b.date.localeCompare(a.date));
  };
  const items = topicItems(db)
    .filter((item) => item.status !== "archived" && pmOf(item).tracked !== false && (options.includeClosed || pmOf(item).state !== "closed"))
    .map((item) => {
      const snapshot = pmWorkSnapshot(db, item), pm = snapshot.pm;
      const dueDay = pmDueDay(pm.due);
      const quarter = pm.quarter ?? pmQuarterFromHorizon(pm.horizon, day);
      // Planned after its deadline: its end date is past it, or (without dates) its quarter is.
      const plannedAfterDue = Boolean(dueDay && (pm.end ? pm.end > dueDay : quarter && quarter !== "later" && quarter > pmQuarterOf(dueDay)));
      const daysLeft = dueDay ? days(day, dueDay) : undefined;
      const closed = pm.state === "closed";
      const overdue = !closed && daysLeft !== undefined && daysLeft < 0;
      const dueSoon = !closed && daysLeft !== undefined && daysLeft >= 0 && daysLeft <= 7;
      const view = pathView(db, item, day, path, snapshot);
      const reasons: string[] = closed ? [] : [...view.reasons];
      if (!closed) {
        if (plannedAfterDue) reasons.push("Planned after its deadline");
        if (overdue) reasons.push(`Deadline passed ${-daysLeft!} day(s) ago`);
        else if (dueSoon) reasons.push(daysLeft === 0 ? "Due today" : `Due in ${daysLeft} day(s)`);
      }
      const ownTasks = (tasksOf.get(refOf(item)) ?? []).map(taskView);
      const extra = options.extras?.(item);
      if (!closed) reasons.push(...(extra?.reasons ?? []));
      return {
        ref: refOf(item),
        kind: item.kind,
        ...view.fields,
        label: item.label,
        ...(item.description ? { description: item.description } : {}),
        state: pm.state ?? "to_qualify",
        ...(pm.closure ? { closure: pm.closure } : {}),
        ...(pm.why ? { why: pm.why } : {}),
        ...(quarter ? { quarter } : {}),
        // Its quarter commits to its discovery only, not its delivery.
        ...(quarter && pm.commitment ? { commitment: pm.commitment } : {}),
        // Not planned, although its own texts name a quarter.
        ...(!quarter && !closed ? { saidQuarter: saidQuarter([item.label, item.description, pm.why], pmQuarterOf(day)) } : {}),
        ...(pm.level ? { level: pm.level } : {}),
        ...(pm.rank !== undefined ? { rank: pm.rank } : {}),
        ...(pm.start && pm.end ? { start: pm.start, end: pm.end } : {}),
        ...(pm.due ? { due: pm.due, dueKind: pmDueKind(pm.due), dueDay } : {}),
        ...(pm.stateSince ? { stateSince: pm.stateSince } : {}),
        ...(pm.severity ? { severity: pm.severity } : {}),
        ...(pm.answer ? { answer: pm.answer } : {}),
        ...(pm.value ? { value: pm.value } : {}),
        ...(pm.effort ? { effort: pm.effort } : {}),
        ...(goalOf(pm) ? { goal: goalOf(pm) } : {}),
        ...(measureAtOf(pm) ? { measureAt: measureAtOf(pm) } : {}),
        ...(pm.choice ? { choice: pm.choice } : {}),
        ...(pm.decision ? { decision: pm.decision } : {}),
        ...(snapshot.solutions.length ? { solutionsProgress: solutionsProgress(snapshot.solutions) } : {}),
        ...(pm.source ? { source: pm.source } : {}),
        ...(extra?.fields ?? {}),
        overdue,
        dueSoon,
        plannedAfterDue,
        step: view.step,
        // The product it belongs to (yours when its focus level is primary), and the others it concerns.
        products: snapshot.productRefs.map((ref) => ({ ref, label: label(ref), mine: entities.get(ref)?.focusLevel === "primary" })),
        otherProducts: snapshot.otherProductRefs.map((ref) => ({ ref, label: label(ref), mine: entities.get(ref)?.focusLevel === "primary" })),
        requesters: snapshot.requesterRefs.map((ref) => ({ ref, label: label(ref) })),
        evidenceCount: snapshot.evidenceCount,
        // The page also shows items the memory graph leaves out (not tied to a product).
        pm,
        documents: documentsOf(item),
        links: neighbours(db, item).map((link) => ({ ...link, label: label(link.ref), createdAt: entities.get(link.ref)?.createdAt })),
        createdAt: item.createdAt,
        tasks: ownTasks,
        waitingOnMe: !closed && (reasons.length > 0 || ownTasks.length > 0),
        reasons,
        updatedAt: item.updatedAt
      };
    });
  // Planning: the current quarter (and anything planned earlier) first, then the next
  // ones in order, "later", then unplanned; inside a quarter, the level then the order.
  // Deadlines and blocking bugs only bring an item forward.
  const current = pmQuarterOf(day);
  const quarterRank = (quarter?: string) => !quarter ? 1e6 : quarter === "later" ? 1e5 : quarter <= current ? 0 : Number(quarter.slice(0, 4)) * 4 + Number(quarter.slice(6)) - (Number(current.slice(0, 4)) * 4 + Number(current.slice(6)));
  const levelRank = (level?: string) => level ? Number(level.slice(1)) : 5;
  const urgency = (item: (typeof items)[number]) => item.overdue ? 0 : item.dueSoon ? 1 : item.severity === "blocking" ? 2 : 3;
  const sorted = [...items].sort((a, b) => urgency(a) - urgency(b)
    || quarterRank(a.quarter) - quarterRank(b.quarter)
    || levelRank(a.level) - levelRank(b.level)
    || (a.rank ?? 1e6) - (b.rank ?? 1e6)
    || (a.dueDay ?? "9999").localeCompare(b.dueDay ?? "9999")
    || String(b.updatedAt).localeCompare(String(a.updatedAt)));
  const attached = new Set(links.map((link) => link.taskId).filter((id) => [...(taskTargets.get(id) ?? [])].some((ref) => isTopicKind(ref.split(":")[0]))));
  const looseTasks = tasks.filter((task) => !attached.has(task.id)).map(taskView);
  // Written by a version from before topics: this one does not read them, the page says so instead of hiding them.
  const older = [...entities.values()].filter((entity) => isRetiredWorkKind(entity.kind) && entity.status !== "archived").length;
  const shown = options.waitingOnMe ? sorted.filter((item) => item.waitingOnMe) : sorted;
  return {
    today: day,
    currentQuarter: current,
    // The effort points the user plans per quarter (low 1, medium 2, high 3, very high 5).
    capacity: roadmapCapacity(db),
    items: shown,
    ...(older ? { olderFormat: older } : {}),
    order: shown.filter((item) => item.state !== "closed").map((item) => item.ref),
    tasks: looseTasks,
    counts: {
      open: items.filter((item) => item.state !== "closed").length,
      waitingOnMe: items.filter((item) => item.waitingOnMe).length,
      overdue: items.filter((item) => item.overdue).length,
      unprioritized: items.filter((item) => item.state !== "closed" && !item.quarter).length,
      plannedAfterDue: items.filter((item) => item.plannedAfterDue).length
    }
  };
}

/** What the pages show of a topic: its steps, what is known about it, and why it comes back to the user. */
function pathView(db: WorkMemoryDatabase, item: EntityRecord, day: string, path: TopicPath, snapshot: WorkSnapshot, read = readItem(db, item, snapshot)) {
  const pm = pmOf(item), near = relatives(db, item), facts = pm.facts ?? {};
  const person = (ref: string) => { const [kind, ...id] = ref.split(":"); return { ref, label: db.getEntity(kind, id.join(":"))?.label ?? ref }; };
  const askedBy = snapshot.requesterRefs.map(person), answered = Boolean(pm.answer && pm.answer !== "waiting");
  const waiting = facts.waitingOn, names = (list: Array<{ label: string }>, other: string) => list.map((entry) => entry.label).join(", ") || other;
  const expected = waiting?.due ? pmDueDay(waiting.due) : undefined;
  const node = pathStep(path, read.step), label = node?.label ?? stepLabel(read.step);
  const reasons = [
    ...(["problem", "study", "solution", "plan"].includes(read.step) ? [`${label}: your step`] : read.step === "open" ? ["Open: close it when nothing is left to do"] : []),
    ...(read.step === "follow_up" && askedBy.length && !answered ? [`Answer ${names(askedBy, "")}`] : []),
    ...(waiting && expected && expected <= day && !read.done.includes("delivery") ? [`${names(waiting.who.map(person), "What you wait for")}: expected ${expected === day ? "today" : `on ${expected}`}`] : [])
  ];
  return {
    reasons,
    step: { id: read.step, type: "step", label, actor: node?.actor ?? "you", state: read.state, index: Math.max(0, read.steps.indexOf(read.step as never)) + 1, total: read.steps.length },
    fields: {
      steps: read.steps, done: read.done, trail: read.trail, todo: read.todo, doing: read.doing, readStep: read.read, pinned: read.pinned,
      facts: {
        ...(askedBy.length ? { askedBy: { who: askedBy, answered } } : {}),
        ...(facts.promisedTo ? { promisedTo: { who: facts.promisedTo.who.map(person) } } : {}),
        ...(waiting ? { waitingOn: { ...waiting, who: waiting.who.map(person), ...(expected ? { dueDay: expected } : {}) } } : {}),
        ...(facts.bug ? { bug: true } : {})
      },
      ...(near.of.length ? { partOf: near.of.map((of) => ({ ref: refOf(of), label: of.label })) } : {}),
      ...(near.parts.length ? { parts: near.parts.map(refOf) } : {})
    }
  };
}

/** The outcome's goal in a few words: its first indicator, else the start of its summary. */
function goalOf(pm: Partial<PmMetadata>): string | undefined {
  const first = pmIndicatorsOf(pm.outcome)[0];
  return first?.label ?? (pm.outcome?.summary ? pm.outcome.summary.split(/(?<=[.;!?])\s/)[0].slice(0, 200) : undefined);
}
const measureAtOf = (pm: Partial<PmMetadata>) => pmIndicatorsOf(pm.outcome).find((indicator) => indicator.measureAt)?.measureAt;

/** How far the chosen sub-topics are: chosen (go or study first), delivered, dropped on the way. */
function solutionsProgress(solutions: Array<{ choice?: string; state?: string; closure?: string }>) {
  const chosen = solutions.filter((solution) => solution.choice === "go" || solution.choice === "study");
  return {
    total: solutions.length,
    chosen: chosen.length,
    delivered: chosen.filter((solution) => solution.state === "closed" && solution.closure === "solved").length,
    stopped: chosen.filter((solution) => solution.state === "closed" && solution.closure !== "solved").length,
    undecided: solutions.filter((solution) => !solution.choice).length
  };
}

export const PM_CAPACITY_UI_KEY = "pmCapacity";

/** The capacity the user set per quarter, in effort points. */
export function roadmapCapacity(db: WorkMemoryDatabase): Record<string, number> {
  const stored = db.getUiState<{ version?: number; quarters?: Record<string, unknown> }>(PM_CAPACITY_UI_KEY);
  const quarters = stored?.quarters && typeof stored.quarters === "object" && !Array.isArray(stored.quarters) ? stored.quarters : {};
  return Object.fromEntries(Object.entries(quarters).filter(([quarter, points]) => /^\d{4}-Q[1-4]$/.test(quarter) && typeof points === "number" && points > 0 && points <= 1000)) as Record<string, number>;
}

/** Set (or remove, with none) the capacity of a quarter in effort points. */
export function setRoadmapCapacity(db: WorkMemoryDatabase, quarter: string, points: unknown) {
  if (!/^\d{4}-Q[1-4]$/.test(String(quarter || ""))) throw new Error("Give a quarter (YYYY-Qn).");
  const none = points === undefined || points === null || points === "" || points === "none";
  const value = none ? undefined : Number(points);
  if (value !== undefined && (!Number.isInteger(value) || value < 1 || value > 1000)) throw new Error("Give the capacity as a whole number of effort points, from 1 to 1000, or none.");
  return db.runInImmediateTransaction(() => {
    const next = { ...roadmapCapacity(db) };
    if (value === undefined) delete next[quarter]; else next[quarter] = value;
    // Keep the most recent 40 quarters.
    const kept = Object.fromEntries(Object.entries(next).sort(([a], [b]) => b.localeCompare(a)).slice(0, 40));
    db.setUiState(PM_CAPACITY_UI_KEY, { version: 1, quarters: kept });
    return { quarter, points: value ?? null, capacity: kept };
  });
}

/**
 * Order items inside a planned quarter (or "later"). The listed items move to
 * that quarter in this order; the others of the quarter keep their order after
 * them. The priority level is not changed: the page orders inside a level.
 * An older horizon (now, next, later) is read as a quarter.
 */
export function reorderRoadmap(db: WorkMemoryDatabase, quarterOrHorizon: string, refs: string[], day = today()) {
  const quarter = (PM_HORIZONS as readonly string[]).includes(quarterOrHorizon) ? pmQuarterFromHorizon(quarterOrHorizon, day)! : quarterOrHorizon;
  if (!(/^\d{4}-Q[1-4]$/.test(quarter) || quarter === "later")) throw new Error("Give a quarter (YYYY-Qn) or later.");
  if (!refs.length || refs.length > 200 || new Set(refs).size !== refs.length) throw new Error("Give the items of the quarter in order, each once.");
  return db.runInImmediateTransaction(() => {
    const chosen = refs.map((ref) => {
      const [kind, ...rest] = ref.split(":");
      const entity = db.getEntity(kind, rest.join(":"));
      if (!entity) throw new Error(`Entity does not exist: ${ref}`);
      return entity;
    });
    const plannedIn = (entity: EntityRecord) => (pmOf(entity).quarter ?? pmQuarterFromHorizon(pmOf(entity).horizon, day)) === quarter;
    const others = [...topicItems(db), ...[...SOLUTION_KINDS].flatMap((kind) => db.listEntities(kind))]
      .filter((entity) => plannedIn(entity) && !refs.includes(refOf(entity)))
      .sort((a, b) => (pmOf(a).rank ?? 1e6) - (pmOf(b).rank ?? 1e6) || a.label.localeCompare(b.label));
    const ordered = [...chosen, ...others];
    ordered.forEach((entity, rank) => {
      const pm = pmOf(entity);
      if (pm.quarter === quarter && pm.rank === rank && !pm.horizon) return;
      // Planned dates follow the item into its new quarter (or are dropped for later).
      const dates = pm.start && pm.end && pm.quarter !== quarter ? (quarter === "later" ? { start: null, end: null } : pmQuarterOf(pm.end) !== quarter ? datesInQuarter(pm.start, pm.end, quarter) : {}) : {};
      db.upsertEntity({ id: entity.id, kind: entity.kind, metadata: mergePmMetadata(entity.metadata, { quarter, rank, horizon: null, ...dates }) ?? null });
    });
    return { quarter, order: ordered.map(refOf) };
  });
}

/** Attaches one of the user's tasks to a topic, keeping the task's other links. */
export function attachTaskToTopic(db: WorkMemoryDatabase, taskId: string, ref: string) {
  const [kind, ...rest] = String(ref || "").split(":"), id = rest.join(":");
  if (!isTopicKind(kind) || !id) throw new Error("Give a topic as topic:<id>.");
  if (!db.getEntity(kind, id)) throw new Error(`Entity does not exist: ${ref}`);
  const task = db.getTask(String(taskId || ""));
  if (!task) throw new Error(`Task not found: ${taskId}`);
  db.upsertTaskLink({ taskId: task.id, relationType: "about", targetKind: kind, targetId: id, metadata: { topic: true } });
  return { task: task.id, item: `${kind}:${id}` };
}
