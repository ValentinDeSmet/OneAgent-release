import {
  PM_DEFAULT_WORKFLOWS, PM_FORMER_KINDS, PM_LONG_TEXT, PM_PROBLEM_STATES, PM_SEVERITIES, USUAL_STEPS, SUB_ITEM_STEPS, WAITED_STEPS, WORK_STEPS, WORK_STEP_LABELS,
  STEP_WORDS, TOPIC_KIND, convertOldItem, isFormerWorkKind, isPmItemKind, mergePmMetadata, normalizeEntityId, normalizePmMetadata, pmIndicatorsOf, pmQuarterFromHorizon, pmQuarterOf, pmSourceUrl, keepVisuals, placeVisual, readTopic, saidDates, saidQuarter, visualLimits, visualsOf, workHas,
  type EntityRecord, type InboxItem, type PmMetadata, type PmOutcome, type PmProblemState, type PmItemKind, type StepWord, type WorkContent, type WorkStep
} from "../../shared/src/index.ts";
import type { TaskRecord, WorkMemoryDatabase } from "../../storage/src/index.ts";
import { reviewObservation } from "../../source-intake/src/observations.ts";
import { TOPIC_PROPOSAL_TYPE, getPmWorkflow, isSubTopic, parentTopic, plannedChange, pmOf, pmWorkSnapshot, topicItems } from "./pm-workflows.ts";

/**
 * What the user works on is a topic (its description is the problem, its `why`
 * the solution). A sub-topic is a topic part_of another one (its description is
 * its solution). What used to be a type is a fact: asked by (a requested_by
 * link), promised to, waiting on, bug. Only the title is needed: what is not
 * known stays empty, and is never asked for.
 */
export const ONE_PATH = "path";
const refOf = (entity: Pick<EntityRecord, "kind" | "id">) => `${entity.kind}:${entity.id}`;
const entityOf = (db: WorkMemoryDatabase, ref: string) => { const [kind, ...id] = ref.split(":"); return id.length ? db.getEntity(kind, id.join(":")) : undefined; };
const joined = (...texts: Array<string | undefined>) => [...new Set(texts.map((text) => text?.trim()).filter(Boolean))].join("\n\n") || undefined;
export const localDay = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; };
/** A title as compared with another: no accents, case or punctuation. */
export const titleKey = (title: string) => title.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Written with the types, before one kind of item (0.1.189): the conversion reads it whole. An item no one ever filled in has nothing to convert. */
export function isFormerFormat(item: EntityRecord): boolean {
  const pm = pmOf(item);
  return isFormerWorkKind(item.kind) || (pm.workflow ? pm.workflow !== ONE_PATH : Boolean(pm.why || pm.impact));
}
/** Written before topics: the conversion takes it. */
export const isOldFormat = (item: EntityRecord): boolean => item.kind !== TOPIC_KIND || isFormerFormat(item);
export const leftToConvert = (db: WorkMemoryDatabase): string[] => topicItems(db).filter(isOldFormat).map(refOf);
const convertFirst = (item: EntityRecord) => new Error(`${item.label} is still in the old format: it becomes a topic by itself the next time OneAgent starts, and Product says why it did not yet.`);

/* ── Reading the step ─────────────────────────────────────────────────── */

/** What an item holds, read from the memory. */
export function workContent(db: WorkMemoryDatabase, item: EntityRecord): WorkContent {
  const snapshot = pmWorkSnapshot(db, item), sub = isSubTopic(db, item);
  return {
    pm: pmOf(item), sub,
    problem: !sub && Boolean(item.description?.trim()),
    solution: Boolean((sub ? item.description : pmOf(item).why)?.trim()),
    parts: sub ? [] : snapshot.solutions ?? [],
    studies: snapshot.discoveries.map((study) => ({ concluded: study.phase === "concluded" }))
  };
}
export const readItem = (db: WorkMemoryDatabase, item: EntityRecord) => readTopic(workContent(db, item));

/** The sub-topics of a topic, and the topic a sub-topic is part of. */
export function relatives(db: WorkMemoryDatabase, item: EntityRecord): { parts: EntityRecord[]; of: EntityRecord[] } {
  if (item.kind !== TOPIC_KIND) return { parts: [], of: [] };
  const links = db.listEntityRelations({ kind: item.kind, id: item.id }).filter((link) => link.relationType === "part_of" && link.sourceKind === TOPIC_KIND && link.targetKind === TOPIC_KIND && link.sourceId !== link.targetId);
  const ids = (list: string[]) => [...new Set(list)].flatMap((id) => db.getEntity(TOPIC_KIND, id) ?? []);
  return { parts: ids(links.filter((link) => link.targetId === item.id).map((link) => link.sourceId)), of: ids(links.filter((link) => link.sourceId === item.id).map((link) => link.targetId)) };
}

/**
 * Writes the step read from what each item holds; the parts first, since their
 * item reads them. Writes only what changed. Without a list, every item.
 * keepDates: the same step read another way is not a move, its start date stays.
 */
export function settleTopics(db: WorkMemoryDatabase, day = localDay(), only?: EntityRecord[], options: { keepDates?: boolean } = {}): string[] {
  const changed: string[] = [];
  const mine = (only ?? topicItems(db)).filter((item) => !isOldFormat(item) && pmOf(item).tracked !== false);
  const sub = new Set(mine.filter((item) => isSubTopic(db, item)).map(refOf));
  for (const listed of [...mine.filter((item) => sub.has(refOf(item))), ...mine.filter((item) => !sub.has(refOf(item)))]) {
    const item = db.getEntity(listed.kind, listed.id)!, pm = pmOf(item), read = readItem(db, item);
    const trail = read.trail, stale = Boolean(pm.pin && !read.pinned), todo = read.todo.filter((step) => !pm.progress?.[step]);
    if (pm.workflow === ONE_PATH && pm.step === read.step && pm.state === read.state && JSON.stringify(pm.trail ?? []) === JSON.stringify(trail) && JSON.stringify(pm.todo ?? []) === JSON.stringify(todo) && !stale) continue;
    db.upsertEntity({
      id: item.id, kind: item.kind,
      metadata: mergePmMetadata(item.metadata, {
        workflow: ONE_PATH, step: read.step, state: read.state, trail: trail.length ? trail : null, todo: todo.length ? todo : null,
        ...(stale ? { pin: null } : {}), ...(pm.state !== read.state && !options.keepDates ? { stateSince: day } : {})
      }) ?? null
    });
    changed.push(refOf(item));
  }
  return changed;
}
const settleAround = (db: WorkMemoryDatabase, item: EntityRecord, day: string) => { const near = relatives(db, item); settleTopics(db, day, [item, ...near.parts, ...near.of]); return db.getEntity(item.kind, item.id)!; };

/* ── People ───────────────────────────────────────────────────────────── */

/** A person or a team by its kind:id, name or alias. */
export function findPerson(db: WorkMemoryDatabase, name: string): EntityRecord | undefined {
  const direct = /^(person|team):/.test(name) ? entityOf(db, name) : undefined;
  if (direct) return direct;
  const wanted = titleKey(name);
  return wanted ? ["person", "team"].flatMap((kind) => db.listEntities(kind)).find((entity) => titleKey(entity.label) === wanted || titleKey(entity.id) === wanted || (entity.aliases ?? []).some((alias) => titleKey(alias) === wanted)) : undefined;
}

/**
 * People named in a proposal, as entities: found, else created with that name.
 * The card that proposed this person from the same document is accepted with it.
 */
function resolvePeople(db: WorkMemoryDatabase, names: string[] = [], captureId?: string): string[] {
  const refs = names.map((name) => {
    let person = findPerson(db, name);
    if (!person) {
      const id = normalizeEntityId(name).slice(0, 60).replace(/-+$/g, "") || "person";
      person = db.getEntity("person", id) ?? db.upsertEntity({ id, kind: "person", label: name, status: "active" });
    }
    if (captureId) for (const observation of db.listObservations({ captureId, validationStatuses: ["captured", "proposed"] })) {
      const proposed = (observation.metadata as Record<string, any> | undefined)?.newEntity;
      if (!proposed || !["person", "team"].includes(String(proposed.kind)) || titleKey(String(proposed.label)) !== titleKey(person.label)) continue;
      try { reviewObservation(db, observation.id, "accepted", "Accepted with the topic it asked for."); } catch { /* left for the user */ }
    }
    return refOf(person);
  });
  return [...new Set(refs)];
}

function link(db: WorkMemoryDatabase, sourceRef: string, targetRef: string, type: string) {
  const [sourceKind, ...source] = sourceRef.split(":"), [targetKind, ...target] = targetRef.split(":");
  if (sourceRef !== targetRef) db.upsertEntityRelation({ sourceKind, sourceId: source.join(":"), targetKind, targetId: target.join(":"), relationType: type });
}

/* ── Changing an item ─────────────────────────────────────────────────── */

const ITEM_FIELDS = new Set(["label", "problem", "solution", "why", "horizon", "quarter", "commitment", "level", "rank", "start", "end", "due", "value", "effort", "impact", "outcome", "source", "tracked", "severity", "answer", "decision", "choice", "choiceAt", "closure", "state", "step", "workflow", "facts", "askedBy", "steps", "started", "delivered", "spec", "asked", "history", "closeNote", "stateSince", "progress", "addLinks", "links"]);

/** Its two texts, one after the other: a visual can move from one to the other. */
const bothTexts = (entity: EntityRecord) => [entity.description, pmOf(entity).why].filter(Boolean).join("\n\n");

export interface VisualInput { title?: unknown; html?: unknown; in?: unknown; after?: unknown }

/**
 * Draws a visual in one of the texts of a topic (its solution, or its problem) or in a part of a study, without
 * writing the rest of the text again. The same title replaces it where it is; without html it is taken out.
 */
export function drawVisual(db: WorkMemoryDatabase, ref: string, input: VisualInput) {
  const entity = entityOf(db, ref), html = String(input.html ?? ""), place = String(input.in ?? "").trim();
  if (!entity) throw new Error(`Entity does not exist: ${ref}`);
  const visual = { title: String(input.title ?? ""), html, ...(given(input.after) ? { after: String(input.after) } : {}) };
  const done = (text: string, where: string, action: string) => {
    if (text.length > PM_LONG_TEXT) throw new Error(`The text would have ${text.length} characters with this visual, ${PM_LONG_TEXT} at most: draw it with less code.`);
    const limits = html ? visualLimits(html) : [];
    return { entity: ref, in: where, visual: visualsOf(text).find((entry) => titleKey(entry.title) === titleKey(visual.title))?.title ?? visual.title, action, visuals: visualsOf(text).map((entry) => entry.title), ...(limits.length ? { notShown: limits } : {}) };
  };
  if (entity.kind === "discovery") {
    const study = (entity.metadata?.discovery ?? {}) as { parts?: Record<string, string> };
    if (!/^[a-z][a-z0-9_]{0,40}$/.test(place)) throw new Error("Say in which part of the study to draw it (in), for example decision or journeys.");
    const { text, action } = placeVisual(study.parts?.[place], visual), result = done(text, place, action), parts: Record<string, string> = { ...study.parts, [place]: text };
    if (!text) delete parts[place];
    db.upsertEntity({ id: entity.id, kind: entity.kind, metadata: { ...(entity.metadata ?? {}), discovery: { ...study, parts } } });
    return result;
  }
  if (entity.kind !== TOPIC_KIND) throw new Error("A visual is drawn in a topic, a sub-topic or a study.");
  const sub = isSubTopic(db, entity), where = place || "solution";
  if (where !== "solution" && where !== "problem") throw new Error("Say where to draw it (in): solution or problem.");
  if (sub && where === "problem") throw new Error("A sub-topic has its problem on the topic it belongs to: draw it in its solution.");
  const { text, action } = placeVisual(where === "problem" || sub ? entity.description : pmOf(entity).why, visual), result = done(text, where, action);
  updateItem(db, entity, { [where]: text });
  return result;
}

/**
 * A change on an item. Its step follows what it holds: setting a step holds it
 * there until something new is filled in, `closed` closes it. Facts are added
 * one by one (null takes one away), and who asked is a list of people. Its texts
 * are its problem and its solution; a part only has a solution.
 */
export function updateItem(db: WorkMemoryDatabase, entity: EntityRecord, raw: Record<string, unknown>, day = localDay()): EntityRecord {
  if (isOldFormat(entity)) throw convertFirst(entity);
  for (const key of Object.keys(raw)) if (!ITEM_FIELDS.has(key) && raw[key] !== null && raw[key] !== "" && raw[key] !== undefined) throw new Error(`A topic does not carry ${key}.`);
  if (raw.workflow && raw.workflow !== ONE_PATH) throw new Error("Every topic follows the same path: choose the steps it needs (steps) instead of a workflow.");
  return db.runInImmediateTransaction(() => {
    const { label, problem, solution, ...rest } = raw, sub = isSubTopic(db, entity), text = (value: unknown) => String(value ?? "").trim();
    if (sub && given(problem)) throw new Error("A sub-topic has its problem on the topic it belongs to: give its solution.");
    if (label !== undefined && (!text(label) || text(label).length > 300)) throw new Error("A topic needs a title of at most 300 characters.");
    // A text written again names its visuals without repeating them: each one takes back its drawing.
    const said = bothTexts(entity), rewritten = (value: unknown) => value === undefined ? undefined : keepVisuals(text(value), said);
    const description = rewritten(sub ? solution : problem);
    if (label !== undefined || description !== undefined) entity = db.upsertEntity({ id: entity.id, kind: entity.kind, ...(label !== undefined ? { label: text(label) } : {}), ...(description !== undefined ? { description: text(description) || null } : {}) } as Parameters<WorkMemoryDatabase["upsertEntity"]>[0]);
    if (!sub && solution !== undefined) rest.why = rewritten(solution) || null;
    raw = rest;
    const pm = pmOf(entity), closed = pm.state === "closed";
    const { workflow: _path, step, state, askedBy, facts, progress: word, addLinks, ...fields } = raw, change = plannedChange(entity, fields, day);
    // Links added to what it has: one already there takes the new name.
    if (addLinks !== undefined && addLinks !== null) {
      const added = normalizePmMetadata({ links: addLinks })?.links ?? [], kept = (pm.links ?? []).map((entry) => ({ ...entry, ...(added.find((other) => other.url === entry.url) ?? {}) }));
      change.links = [...kept, ...added.filter((entry) => !kept.some((other) => other.url === entry.url))];
    }
    if (facts === null) change.facts = null;
    else if (facts !== undefined) {
      const given = facts as Record<string, any>, next: Record<string, any> = { ...(pm.facts ?? {}), ...given };
      for (const key of Object.keys(next)) if (next[key] === null || next[key] === false || next[key] === "") delete next[key];
      for (const key of ["promisedTo", "waitingOn"] as const) if (given[key]) {
        const had: Record<string, any> = pm.facts?.[key] ?? {}, fact: Record<string, any> = { ...had, ...given[key], who: given[key].who ? resolvePeople(db, given[key].who.map(String)) : had.who ?? [] };
        next[key] = Object.fromEntries(Object.entries(fact).filter(([, value]) => value !== null && value !== ""));
      }
      change.facts = Object.keys(next).length ? next : null;
    }
    const current = readItem(db, entity);
    if (word !== undefined) Object.assign(change, progressChange(db, entity, change, word, day));
    if (Array.isArray(raw.steps)) {
      // A step added behind where it is: it is to do, until its content is there.
      const added = (raw.steps as string[]).filter((id) => !(current.steps as string[]).includes(id));
      change.todo = [...new Set([...((change.todo as string[] | null | undefined) ?? pm.todo ?? []), ...added])].filter((id) => (raw.steps as string[]).includes(id));
    }
    // Delivered, with no step after it: nothing is left to do.
    const finished = given(change.delivered) && !given(pm.delivered) && step === undefined && state === undefined && (Array.isArray(raw.steps) ? WORK_STEPS.filter((id) => (raw.steps as string[]).includes(id)) : current.steps).at(-1) === "delivery";
    const closing = finished || step === "closed" || state === "closed" || (raw.closure && state === undefined && step === undefined);
    const reopening = closed && !closing && ((step !== undefined && step !== null) || (state !== undefined && state !== null));
    if (closing) { change.state = "closed"; change.closure = raw.closure ?? pm.closure ?? "solved"; change.pin = null; }
    else if (reopening) { change.state = "qualifying"; change.closure = null; change.closeNote = null; change.delivered = raw.delivered ?? null; }
    else if (state && !closed && state !== pm.state) throw new Error("The step follows what the item holds: set step to hold it somewhere else, or closed to close it.");
    let metadata = mergePmMetadata(entity.metadata, { ...change, workflow: ONE_PATH });
    if (!closing && step !== undefined) {
      if (step !== null && step !== "open" && !(WORK_STEPS as readonly unknown[]).includes(step)) throw new Error(`Unknown step: ${String(step)}. Use ${WORK_STEPS.join(", ")} or closed.`);
      const read = readTopic(workContent(db, { ...entity, metadata })).read;
      metadata = mergePmMetadata(metadata, {
        pin: step && step !== "open" && step !== read ? { step, seen: read } : null,
        // A step it did not have: holding it there adds it.
        ...(step && step !== "open" && !(current.steps as string[]).includes(String(step)) ? { steps: WORK_STEPS.filter((id) => id === step || (current.steps as string[]).includes(id)) } : {})
      });
    }
    const updated = db.upsertEntity({ id: entity.id, kind: entity.kind, metadata: metadata ?? null });
    if (askedBy !== undefined) {
      const who = resolvePeople(db, Array.isArray(askedBy) ? askedBy.map(String) : []);
      for (const relation of db.listEntityRelations({ kind: entity.kind, id: entity.id })) {
        if (relation.relationType === "requested_by" && relation.sourceKind === entity.kind && relation.sourceId === entity.id && !who.includes(`${relation.targetKind}:${relation.targetId}`)) db.deleteEntityRelation(relation.id);
      }
      for (const person of who) link(db, refOf(entity), person, "requested_by");
    }
    return settleAround(db, updated, day);
  });
}

/**
 * The user's word on steps: { step: "todo" | "doing" | "done" }, null back to what it holds.
 * Several steps can be in progress, and one further on can be done first. The word stays until
 * the user goes back to what the step holds, so nothing read later undoes it; the delivery also
 * says it with its day. A word on a step replaces it being sent back, and the step it was held at goes.
 */
function progressChange(db: WorkMemoryDatabase, entity: EntityRecord, change: Record<string, unknown>, word: unknown, day: string): Record<string, unknown> {
  const pm = pmOf(entity);
  if (word === null) return { progress: null, pin: null };
  if (!word || typeof word !== "object" || Array.isArray(word)) throw new Error("progress takes steps: {\"solution\": \"doing\"} when the work goes on there, \"done\" when it is done, \"todo\" when it is still to do, null to go back to what it holds.");
  const said: Record<string, StepWord> = { ...(pm.progress ?? {}) }, out: Record<string, unknown> = { pin: null };
  const content = workContent(db, { ...entity, metadata: mergePmMetadata(entity.metadata, change) } as EntityRecord);
  const parts = (content.parts ?? []).filter((part) => part.choice !== "drop" && part.choice !== "later").length;
  let todo = [...(pm.todo ?? [])];
  for (const [step, value] of Object.entries(word as Record<string, unknown>)) {
    if (!(WORK_STEPS as readonly string[]).includes(step)) throw new Error(`Unknown step: ${step}. Use ${WORK_STEPS.join(", ")}.`);
    const id = step as WorkStep;
    todo = todo.filter((other) => other !== id);
    if (value === null || value === undefined || value === "") { delete said[id]; continue; }
    if (!(STEP_WORDS as readonly unknown[]).includes(value)) throw new Error(`progress.${id} must be todo, doing or done.`);
    const told = value as StepWord;
    if (id === "delivery" && !parts) {
      // Delivered is a day: done gives today, and not done takes the day away.
      if (told === "done" && !pm.delivered && !given(change.delivered)) out.delivered = day;
      if (told !== "done" && (pm.delivered || given(change.delivered))) out.delivered = null;
    }
    said[id] = told;
  }
  return { ...out, progress: Object.keys(said).length ? said : null, todo: todo.length ? todo : null };
}

/* ── Proposals ────────────────────────────────────────────────────────── */

/** People are given by name or kind:id: someone met in a document may not exist yet. */
export interface ProposedFacts { askedBy?: string[]; promisedTo?: string[]; waitingOn?: { who: string[]; what?: string; due?: string }; bug?: true }

export interface TopicProposalInput {
  label: string;
  /** What goes wrong, and for whom. */
  problem?: string;
  /** What will be done about it. */
  solution?: string;
  /** Several possible solutions or parts: each becomes a part of the item. One alone is its solution. */
  solutions?: Array<{ label: string; description?: string }>;
  /** The item it is a part of. */
  partOf?: string;
  facts?: ProposedFacts;
  /** Their words, as said or written. */
  verbatim?: string;
  severity?: string;
  /** The steps it needs when they are not the usual ones, and why in a few words. */
  steps?: WorkStep[];
  stepsWhy?: string;
  /** Where the work already is, when the source says so. */
  at?: WorkStep;
  delivered?: string;
  quarter?: string; level?: string; rank?: number; due?: string;
  /** "discovery": the quarter commits to its study only, not its delivery. */
  commitment?: "discovery";
  /** Planned days, given together: the quarter follows the end. */
  start?: string; end?: string;
  /** What it brings and what it takes. */
  value?: string; effort?: string;
  /** What it costs today, for whom, with figures. */
  impact?: string;
  /** What will change, how it will show, and what must not get worse. */
  outcome?: PmOutcome;
  /** The https link to its specification. */
  spec?: string;
  /** Its tickets, documents and pages elsewhere (Jira, a design, a doc), each with its link and a name. */
  links?: Array<{ url: string; label?: string }>;
  /** Steps whose work goes on, as the source says (a solution still discussed, a delivery under way): several can be. */
  inProgress?: WorkStep[];
  product?: string;
  /** Where it comes from: an https link such as the row of a shared sheet. */
  source?: string;
  /** Who asked, as free text, when it is not clearly a person or a team. */
  requesterText?: string;
  evidence?: string[];
  relations?: Array<{ type: string; target: string }>;
  reason?: string;
  captureId?: string;
  /** Set for a row moved from the old Priorities: its task, and its title as written. */
  sourceTaskId?: string;
  rowTitle?: string;
  taskIds?: string[];
  /** An existing item it updates instead of creating one. */
  existing?: string;
  /** The agent read the whole existing item again: its texts, sorted into problem and solution, replace the item's. */
  reread?: boolean;
  /** Texts a re-reading leaves empty, because their words are in the other one. */
  emptied?: string[];
}
const FIELDS = ["label", "problem", "solution", "solutions", "partOf", "facts", "verbatim", "severity", "steps", "stepsWhy", "at", "delivered", "quarter", "commitment", "level", "rank", "due", "start", "end", "value", "effort", "impact", "outcome", "spec", "links", "inProgress", "product", "source", "requesterText", "evidence", "relations", "reason", "captureId", "sourceTaskId", "rowTitle", "taskIds", "existing", "reread", "emptied"];
/** Fields of a proposal written with the old types. */
const OLD_FIELDS = ["kind", "description", "why", "workflow", "step", "horizon", "requester", "requesters"];
const RELATION_TYPES = new Set(["informs", "addresses", "implements", "requested_by", "reported_by", "owned_by", "scoped_to", "related_to", "contributes_to", "impacts", "depends_on", "blocks", "supports"]);
const ASKS = new Set(["requested_by", "reported_by", "owned_by"]);
const given = (value: unknown) => value !== undefined && value !== null && value !== "" && !(Array.isArray(value) && !value.length);

/** The kind the old types converge on: a problem for an item, unless the proposal says otherwise. */
export const stepOfState = (state: PmProblemState | undefined): WorkStep | undefined => {
  const from = convertOldItem({ kind: "problem", pm: state ? { state } : {}, who: [] }).from;
  return from === "new" || from === "closed" || from === "problem" ? undefined : from;
};

/**
 * A proposal written with the old types, as the one kind of topic holds it.
 * It checks nothing and drops nothing: a proposal already in the new form comes
 * back as it is.
 */
export function asOneTopic(db: WorkMemoryDatabase, raw: Record<string, unknown>): Record<string, unknown> {
  if (!OLD_FIELDS.some((key) => given(raw[key]))) return raw;
  const text = (key: string) => typeof raw[key] === "string" && (raw[key] as string).trim() ? (raw[key] as string).trim() : undefined;
  const existing = text("existing"), known = existing ? entityOf(db, existing) : undefined;
  const kind = (isPmItemKind(String(raw.kind ?? "")) ? String(raw.kind) : known && isPmItemKind(known.kind) ? known.kind : "problem") as PmItemKind;
  const relations = (Array.isArray(raw.relations) ? raw.relations : []) as Array<{ type: string; target: string }>;
  const asks = relations.filter((relation) => ASKS.has(String(relation?.type)) && /^(person|team):/.test(String(relation?.target)));
  const who = [...new Set([...(text("requester") ? [text("requester")!] : []), ...(Array.isArray(raw.requesters) ? raw.requesters.map(String) : []), ...asks.map((relation) => relation.target)])];
  const parent = relations.find((relation) => /^(problem|topic):/.test(String(relation?.target)) && ((kind === "feature" && ["addresses", "implements", "informs", "part_of"].includes(relation.type)) || (kind === TOPIC_KIND && relation.type === "part_of") || (kind === "feature_request" && relation.type === "informs" && !who.length && !text("requesterText"))));
  const step = text("step"), workflow = text("workflow") ?? (known && pmOf(known).workflow) ?? PM_DEFAULT_WORKFLOWS[kind];
  const state = step ? getPmWorkflow(db, workflow)?.nodes.find((node) => node.id === step)?.state : undefined;
  const read = convertOldItem({
    kind, ...(raw.sourceTaskId ? { typeIsDefault: true } : {}), description: text("description"),
    pm: { ...(text("why") ? { why: text("why") } : {}), ...(text("due") ? { due: text("due") } : {}), ...(text("severity") ? { severity: text("severity") as PmMetadata["severity"] } : {}) },
    who, ...(parent ? { partOf: parent.target } : {})
  });
  const { askedBy, promisedTo, waitingOn, bug } = read.facts, own = (raw.facts ?? {}) as ProposedFacts;
  const facts: ProposedFacts = {
    ...(askedBy ? { askedBy: askedBy.who } : {}), ...(promisedTo ? { promisedTo: promisedTo.who } : {}),
    ...(waitingOn ? { waitingOn } : {}), ...(bug ? { bug: true } : {}), ...own
  };
  const usual: readonly WorkStep[] = kind === "dependency" ? WAITED_STEPS : parent ? SUB_ITEM_STEPS : USUAL_STEPS;
  const at = raw.at ?? ((WORK_STEPS as readonly string[]).includes(step ?? "") ? step : undefined) ?? stepOfState(state && (PM_PROBLEM_STATES as readonly string[]).includes(state) ? state as PmProblemState : undefined);
  const rest = Object.fromEntries(Object.entries(raw).filter(([key]) => !OLD_FIELDS.includes(key) && key !== "relations" && key !== "facts" && key !== "due"));
  const next: Record<string, unknown> = {
    ...rest,
    ...(parent ? { solution: joined(read.solution, read.problem) } : { problem: joined(read.problem, text("problem")), solution: joined(read.solution, text("solution")) }),
    ...(parent ? { partOf: parent.target } : {}),
    ...(Object.keys(facts).length ? { facts } : {}),
    // Their date is when it is expected from them, not a deadline of the user.
    ...(text("due") && !waitingOn ? { due: text("due") } : {}),
    ...(text("horizon") && !raw.quarter ? { quarter: pmQuarterFromHorizon(text("horizon") as PmMetadata["horizon"], localDay()) } : {}),
    ...(at ? { at } : {}),
    ...(kind === "dependency" && !raw.steps ? { steps: [...usual] } : {}),
    relations: relations.filter((relation) => relation !== parent && !asks.includes(relation))
  };
  for (const key of Object.keys(next)) if (!given(next[key])) delete next[key];
  return next;
}

function checkRef(db: WorkMemoryDatabase, value: unknown, field: string, kinds?: string[]): string {
  const text = String(value ?? "").trim(), [kind, ...rest] = text.split(":");
  if (!kind || !rest.length) throw new Error(`Invalid ${field}: ${text || "empty"}. Expected kind:id.`);
  // A reference written before its item moved still leads to it.
  const now = db.getEntity(kind, rest.join(":")) ? text : (() => { const current = db.currentEntityRef({ kind, id: rest.join(":") } as Parameters<typeof db.currentEntityRef>[0]); return current && db.getEntity(current.kind, current.id) ? refOf(current) : ""; })();
  if (!now) throw new Error(`${field} does not exist: ${text}`);
  if (kinds && !kinds.includes(now.split(":")[0])) throw new Error(`${field} must be one of: ${kinds.join(", ")}.`);
  return now;
}

/** Check a proposal, whichever form it was written in. Only its title is needed. */
export function normalizeTopicProposal(db: WorkMemoryDatabase, raw: unknown): TopicProposalInput {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("A topic proposal must be a JSON object.");
  const written = raw as Record<string, unknown>;
  if (given(written.kind) && !isPmItemKind(String(written.kind))) throw new Error("There is one kind of topic: leave kind out, and give its problem, solution and facts.");
  const input = asOneTopic(db, written);
  for (const key of Object.keys(input)) if (!FIELDS.includes(key) && given(input[key])) throw new Error(`Unknown topic field: ${key}.`);
  const text = (key: string, max = PM_LONG_TEXT) => {
    const value = input[key];
    if (!given(value)) return undefined;
    if (typeof value !== "string" || value.length > max) throw new Error(`Invalid ${key}.`);
    return value.trim() || undefined;
  };
  const list = (value: unknown, field: string) => {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value)) throw new Error(`${field} must be a list.`);
    return value;
  };
  const names = (value: unknown, field: string) => [...new Set(list(value, field).map((name) => String(name).trim()).filter(Boolean))].map((name) => {
    if (name.length > 160) throw new Error(`${field}: give a name of at most 160 characters, or a kind:id.`);
    if (/^(person|team):/.test(name)) return checkRef(db, name, field, ["person", "team"]);
    return name;
  });
  const existingRef = given(input.existing) ? checkRef(db, input.existing, "existing") : undefined, existing = existingRef ? entityOf(db, existingRef)! : undefined;
  if (existing && !isPmItemKind(existing.kind)) throw new Error("existing must be a topic.");
  if (input.reread === true && !existing) throw new Error("reread is about an item the user has: give it as existing.");
  const emptied = input.reread === true ? ["problem", "solution"].filter((key) => !given(input[key]) && (input[key] === "" || list(input.emptied, "emptied").includes(key))) : [];
  // Words move from one text to the other: they are never only erased.
  if (emptied.length && !["problem", "solution"].some((key) => given(input[key]))) throw new Error("A re-reading that empties a text gives the other one, with its words.");
  const label = String(input.label ?? existing?.label ?? "").trim();
  if (!label || label.length > 300) throw new Error("A topic needs a title of at most 300 characters.");

  const said = input.facts === undefined || input.facts === null ? {} : input.facts as Record<string, any>;
  if (typeof said !== "object" || Array.isArray(said)) throw new Error("facts must be an object: askedBy, promisedTo, waitingOn, bug.");
  for (const key of Object.keys(said)) if (!["askedBy", "promisedTo", "waitingOn", "bug"].includes(key)) throw new Error(`Unknown fact: ${key}. Use askedBy, promisedTo, waitingOn or bug.`);
  const waiting = said.waitingOn === undefined || said.waitingOn === null ? undefined : Array.isArray(said.waitingOn) ? { who: said.waitingOn } : said.waitingOn as Record<string, unknown>;
  const asked = names(said.askedBy, "facts.askedBy");
  const facts: ProposedFacts = {
    ...(asked.length ? { askedBy: asked } : {}),
    ...(said.promisedTo !== undefined && said.promisedTo !== null ? { promisedTo: names(said.promisedTo, "facts.promisedTo") } : {}),
    ...(waiting ? { waitingOn: { who: names(waiting.who, "facts.waitingOn.who"), ...(given(waiting.what) ? { what: String(waiting.what) } : {}), ...(given(waiting.due) ? { due: String(waiting.due) } : {}) } } : {}),
    ...(said.bug === true ? { bug: true as const } : {})
  };
  const severity = text("severity", 20);
  if (severity && !(PM_SEVERITIES as readonly string[]).includes(severity)) throw new Error(`severity must be one of: ${PM_SEVERITIES.join(", ")}.`);
  const steps = list(input.steps, "steps").map(String);
  const inProgress = list(input.inProgress, "inProgress").map(String);
  for (const step of [...steps, ...inProgress, ...(given(input.at) ? [String(input.at)] : [])]) if (!(WORK_STEPS as readonly string[]).includes(step)) throw new Error(`Unknown step: ${step}. Use ${WORK_STEPS.join(", ")}.`);
  const solutions = list(input.solutions, "solutions").map((solution) => {
    const value: Record<string, unknown> = solution && typeof solution === "object" && !Array.isArray(solution) ? solution as Record<string, unknown> : { label: solution };
    const name = String(value.label ?? "").trim(), description = typeof value.description === "string" ? value.description.trim() : "";
    if (!name || name.length > 300) throw new Error("Each solution needs a label of at most 300 characters.");
    return { label: name, ...(description ? { description } : {}) };
  });
  const relations = list(input.relations, "relations").map((entry) => {
    const type = String((entry as Record<string, unknown>)?.type ?? "");
    if (!RELATION_TYPES.has(type)) throw new Error(`Relation type not supported in a topic proposal: ${type}.`);
    return { type, target: checkRef(db, (entry as Record<string, unknown>).target, "relation target") };
  });
  const taskIds = list(input.taskIds, "taskIds").map((id) => { if (!db.getTask(String(id))) throw new Error(`Task not found: ${String(id)}`); return String(id); });
  if (given(input.sourceTaskId) && !db.getTask(String(input.sourceTaskId))) throw new Error(`Task not found: ${String(input.sourceTaskId)}`);
  const end = text("end", 10), outcome = given(input.outcome) ? input.outcome : undefined;
  if (outcome !== undefined && (typeof outcome !== "object" || Array.isArray(outcome))) throw new Error("outcome must be an object: summary, indicators [{label, baseline?, target?, measureAt?}], guardrails.");
  const spec = text("spec", 2048);
  if (spec && !/^https:\/\//.test(spec)) throw new Error("spec must be an https link.");
  const plan = {
    quarter: text("quarter", 10) ?? (end ? pmQuarterOf(end) : undefined), level: text("level", 4),
    // Only with a quarter: "delivery", what a quarter commits to when nothing is said, is not kept.
    commitment: text("commitment", 20) === "discovery" && (text("quarter", 10) || end) ? "discovery" as const : undefined, due: text("due", 10), start: text("start", 10), end, rank: given(input.rank) ? Number(input.rank) : undefined, delivered: text("delivered", 10),
    value: text("value", 20), effort: text("effort", 20), impact: text("impact", 4000), outcome: outcome as PmOutcome | undefined, spec,
    links: given(input.links) ? normalizePmMetadata({ links: input.links })?.links : undefined
  };
  // Field values go through the same checks as an edit.
  mergePmMetadata(undefined, { ...Object.fromEntries(Object.entries(plan).filter(([, value]) => value !== undefined)), ...(facts.waitingOn?.due ? { facts: { waitingOn: { due: facts.waitingOn.due } } } : {}) });
  const partOf = given(input.partOf) ? checkRef(db, input.partOf, "partOf", [TOPIC_KIND]) : undefined;
  if (partOf && isSubTopic(db, entityOf(db, partOf)!)) throw new Error("partOf is a sub-topic: a topic and its sub-topics are the only two levels. Give the topic it belongs to.");
  const proposal: Record<string, unknown> = {
    label, problem: text("problem"), solution: text("solution"), solutions, partOf, ...(Object.keys(facts).length ? { facts } : {}),
    verbatim: text("verbatim"), severity, steps: WORK_STEPS.filter((step) => steps.includes(step)), inProgress: WORK_STEPS.filter((step) => inProgress.includes(step)), stepsWhy: text("stepsWhy", 300), at: text("at", 20), ...plan,
    product: given(input.product) ? checkRef(db, input.product, "product") : undefined, source: pmSourceUrl(input.source), requesterText: text("requesterText", 300),
    evidence: list(input.evidence, "evidence").map((ref) => checkRef(db, ref, "evidence")), relations, reason: text("reason", 2000), captureId: text("captureId", 200),
    sourceTaskId: given(input.sourceTaskId) ? String(input.sourceTaskId) : undefined, rowTitle: text("rowTitle", 300), taskIds, existing: existingRef, ...(input.reread === true ? { reread: true, emptied } : {})
  };
  for (const key of Object.keys(proposal)) if (!given(proposal[key])) delete proposal[key];
  return proposal as unknown as TopicProposalInput;
}

export const FACT_LABELS = { askedBy: "Asked by", promisedTo: "Promised to", waitingOn: "Waiting on", bug: "Bug" } as const;
const nameOf = (db: WorkMemoryDatabase, who: string) => entityOf(db, who)?.label ?? who;
const namesOf = (db: WorkMemoryDatabase, who: string[] = []) => who.map((entry) => nameOf(db, entry)).join(", ");

export const proposalTitle = (proposal: Pick<TopicProposalInput, "label" | "existing" | "partOf" | "reread">) => proposal.existing ? `Update: ${proposal.label}` : proposal.partOf ? `New sub-topic: ${proposal.label}` : `New topic: ${proposal.label}`;
export function proposalBody(db: WorkMemoryDatabase, proposal: TopicProposalInput): string {
  const facts = proposal.facts ?? {};
  return [
    proposal.reason ?? "",
    proposal.verbatim ? `As said: “${proposal.verbatim}”` : "",
    facts.askedBy?.length || proposal.requesterText ? `Asked by: ${proposal.requesterText ?? namesOf(db, facts.askedBy)}` : "",
    facts.promisedTo?.length ? `Promised to: ${namesOf(db, facts.promisedTo)}` : "",
    facts.waitingOn?.who.length ? `Waiting on: ${namesOf(db, facts.waitingOn.who)}` : "",
    proposal.impact ? `Impact: ${proposal.impact}` : "",
    [facts.bug ? "Bug" : "", proposal.quarter ? `planned ${proposal.quarter}${proposal.commitment === "discovery" ? " (discovery only)" : ""}` : "", proposal.level?.toUpperCase() ?? "", proposal.due ? `due ${proposal.due}` : ""].filter(Boolean).join(" · ")
  ].filter(Boolean).join("\n");
}

const isReread = (item: InboxItem, ref: string) => item.type === TOPIC_PROPOSAL_TYPE && (item.payload?.proposal as TopicProposalInput | undefined)?.reread === true && (item.payload!.proposal as TopicProposalInput).existing === ref;
/** One re-reading of an item waits at a time; once answered, a later one is another proposal. */
function rereadId(db: WorkMemoryDatabase, ref: string): string {
  const filed = db.listInbox().filter((item) => isReread(item, ref)), base = `inbox_work_reread_${normalizeEntityId(ref).slice(0, 80)}`;
  return filed.find((item) => item.status === "pending")?.id ?? (filed.length ? `${base}_${filed.length + 1}` : base);
}
function markRead(db: WorkMemoryDatabase, item: EntityRecord, day: string): void {
  const converted = pmOf(item).converted;
  if (converted) db.upsertEntity({ id: item.id, kind: item.kind, metadata: mergePmMetadata(item.metadata, { converted: { ...converted, readAt: day } }) ?? null });
}
/** The open items converted from the old types that the agent has not read again: their texts and people are as they were filed. */
export function leftToRead(db: WorkMemoryDatabase): string[] {
  const open = topicItems(db).filter((item) => pmOf(item).converted && !pmOf(item).converted!.readAt && pmOf(item).state !== "closed" && pmOf(item).tracked !== false).map(refOf);
  if (!open.length) return [];
  const proposed = new Set(db.listInbox().filter((item) => item.type === TOPIC_PROPOSAL_TYPE).map((item) => item.payload?.proposal as TopicProposalInput | undefined).filter((proposal) => proposal?.reread).map((proposal) => proposal!.existing));
  return open.filter((ref) => !proposed.has(ref));
}

/** An existing item read again: what it would sort waits in the Inbox; when there is nothing to sort, it is only marked as read. */
export function proposeReread(db: WorkMemoryDatabase, raw: Record<string, unknown>) {
  const proposal = normalizeTopicProposal(db, { ...raw, reread: true }), item = entityOf(db, proposal.existing!)!;
  if (isOldFormat(item)) throw convertFirst(item);
  for (const key of ["problem", "solution"] as const) if (proposal[key]) proposal[key] = keepVisuals(proposal[key]!, bothTexts(item));
  if (takeOnPlan(db, item, proposal).preview.some((change) => change.action !== "keep")) return { ...proposeTopic(db, proposal), left: leftToRead(db).length };
  markRead(db, item, localDay());
  return { unchanged: true as const, label: item.label, left: leftToRead(db).length };
}

/** Put a topic proposal in the Inbox. The same proposal is never filed twice. */
export function proposeTopic(db: WorkMemoryDatabase, raw: unknown) {
  const { replaces, ...written } = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : { replaces: undefined };
  if (given(replaces)) return reviseTopicProposal(db, String(replaces), written);
  const proposal = normalizeTopicProposal(db, raw && typeof raw === "object" && !Array.isArray(raw) ? written : raw);
  const inboxId = (key: string) => `inbox_work_${normalizeEntityId(key).slice(0, 80)}`;
  const id = proposal.reread ? rereadId(db, proposal.existing!) : inboxId(proposal.sourceTaskId ? `task:${proposal.sourceTaskId}` : `item:${normalizeEntityId(proposal.label)}:${proposal.captureId ?? ""}`);
  // Filed before there was one kind of topic, its id starts with its type.
  const existing = db.getInboxItem(id) ?? (proposal.sourceTaskId ? undefined : ["problem", "feature", ...PM_FORMER_KINDS].map((kind) => db.getInboxItem(inboxId(`${kind}:${normalizeEntityId(proposal.label)}:${proposal.captureId ?? ""}`))).find(Boolean));
  if (existing) {
    // A pending proposal filed again takes the newer shape.
    if (existing.status === "pending" && JSON.stringify(existing.payload?.proposal ?? {}) !== JSON.stringify(proposal)) {
      db.updateInboxPayload(existing.id, { ...existing.payload, proposal: proposal as unknown as Record<string, unknown> });
      db.updateInboxText(existing.id, proposalTitle(proposal), proposalBody(db, proposal));
      return { item: db.getInboxItem(existing.id)!, created: false, updated: true };
    }
    return { item: existing, created: false };
  }
  const productId = proposal.product?.startsWith("product:") ? proposal.product.slice("product:".length) : undefined;
  db.insertInboxItem({
    id, type: TOPIC_PROPOSAL_TYPE as InboxItem["type"], title: proposalTitle(proposal), body: proposalBody(db, proposal), status: "pending",
    ...(productId ? { productId } : {}), payload: { proposalKind: "topic", schemaVersion: 2, proposal: proposal as unknown as Record<string, unknown> }
  });
  return { item: db.getInboxItem(id)!, created: true };
}

/**
 * The agent's correction of a topic proposal waiting in the Inbox, at the user's request
 * (Correct → Ask the agent): the new definition takes its place, and the Inbox shows it
 * corrected by the agent, with what it was.
 */
function reviseTopicProposal(db: WorkMemoryDatabase, inboxId: string, raw: Record<string, unknown>) {
  const item = db.getInboxItem(inboxId);
  if (!item || item.type !== TOPIC_PROPOSAL_TYPE) throw new Error(`replaces: no topic proposal ${inboxId} in the Inbox.`);
  if (item.status !== "pending") throw new Error(`replaces: the proposal ${inboxId} is already ${item.status}; tell the user, or propose the topic again without replaces.`);
  if (raw.reread === true) throw new Error("replaces corrects a proposal: give the corrected topic, without reread.");
  const proposal = normalizeTopicProposal(db, raw), before = asOneTopic(db, (item.payload?.proposal ?? {}) as Record<string, unknown>) as unknown as TopicProposalInput;
  const was = proposalTitle({ ...before, label: before.label ?? item.title });
  db.updateInboxPayload(item.id, { ...item.payload, proposalKind: "topic", schemaVersion: 2, proposal: proposal as unknown as Record<string, unknown>, corrected: { at: new Date().toISOString(), by: "agent", was } });
  db.updateInboxText(item.id, proposalTitle(proposal), proposalBody(db, proposal));
  return { item: db.getInboxItem(item.id)!, created: false, updated: true, corrected: true as const };
}

/** The id a title gives: in the words of the title, numbered when another entity of the kind has it. */
export function uniqueEntityId(db: WorkMemoryDatabase, kind: string, label: string): string {
  const base = normalizeEntityId(label).slice(0, 60).replace(/-+$/g, "") || "topic";
  let id = base;
  for (let n = 2; db.getEntity(kind, id); n += 1) id = `${base}-${n}`;
  return id;
}

function attachTasks(db: WorkMemoryDatabase, proposal: TopicProposalInput, item: EntityRecord) {
  for (const taskId of new Set([...(proposal.taskIds ?? []), ...(proposal.sourceTaskId ? [proposal.sourceTaskId] : [])])) {
    db.upsertTaskLink({ taskId, relationType: "about", targetKind: item.kind, targetId: item.id, metadata: { topic: true } });
  }
  if (!proposal.sourceTaskId) return;
  // The former Priorities row leaves Priorities and stays a task attached to the item.
  const task = db.getTask(proposal.sourceTaskId)!;
  db.updateTask({ taskId: task.id, tracking: { ...task.tracking, inPriorities: false, priorityRemoved: false, migratedTo: refOf(item) } as TaskRecord["tracking"] });
}
const solutionText = (solution: { label: string; description?: string }, title?: string) => joined(titleKey(solution.label) === titleKey(title ?? "") ? undefined : solution.label, solution.description) ?? solution.label;
/** The parts a proposal brings, each linked to its item. */
const createParts = (db: WorkMemoryDatabase, proposal: TopicProposalInput, parent: string, parts: Array<{ label: string; description?: string }>, day: string): string[] => parts.map((part) => createTopic(db, {
  label: part.label, solution: part.description, partOf: parent, product: proposal.product, source: proposal.source, evidence: proposal.evidence
}, day).item);

/** Create a topic from a proposal, or update the one it is about: its content, its links and its tasks. */
export function createTopic(db: WorkMemoryDatabase, raw: unknown, day = localDay()): { item: string; entity: EntityRecord; existing?: true; solutions?: string[] } {
  const proposal = normalizeTopicProposal(db, raw);
  if (proposal.existing) return takeOnTopic(db, proposal, day);
  return db.runInImmediateTransaction(() => {
    const { facts = {}, captureId } = proposal, sub = Boolean(proposal.partOf), kind = TOPIC_KIND;
    // A free text that names someone known is that person; otherwise it stays written, and nobody is made up.
    const named = proposal.requesterText ? findPerson(db, proposal.requesterText) : undefined;
    const asked = resolvePeople(db, [...(facts.askedBy ?? []), ...(named ? [refOf(named)] : [])], captureId);
    const promised = facts.promisedTo ? { who: resolvePeople(db, facts.promisedTo, captureId) } : undefined;
    const waiting = facts.waitingOn ? { ...facts.waitingOn, who: resolvePeople(db, facts.waitingOn.who, captureId) } : undefined;
    const alone = !proposal.solution && proposal.solutions?.length === 1 ? solutionText(proposal.solutions[0], proposal.label) : undefined;
    const solution = proposal.solution ?? alone, problem = joined(proposal.problem, proposal.requesterText && !named ? `Asked by: ${proposal.requesterText}` : undefined);
    const description = sub ? joined(solution, problem) : problem;
    const entity = db.upsertEntity({
      id: uniqueEntityId(db, kind, proposal.label), kind, label: proposal.label, status: "active", ...(description ? { description } : {}),
      metadata: mergePmMetadata(undefined, {
        workflow: ONE_PATH, ...(sub || !solution ? {} : { why: solution }),
        ...(promised || waiting || facts.bug ? { facts: { ...(promised ? { promisedTo: promised } : {}), ...(waiting ? { waitingOn: waiting } : {}), ...(facts.bug ? { bug: true } : {}) } } : {}),
        ...(proposal.verbatim ? { asked: [{ label: proposal.rowTitle ?? proposal.label, words: proposal.verbatim, who: asked, at: day }] } : {}),
        ...(proposal.steps ? { steps: proposal.steps } : {}), ...(proposal.at ? { floor: proposal.at } : {}),
        ...(proposal.inProgress?.length ? { progress: Object.fromEntries(proposal.inProgress.map((step) => [step, "doing"])) } : {}),
        ...Object.fromEntries(PROPOSED_FIELDS.filter((key) => proposal[key] !== undefined).map((key) => [key, proposal[key]]))
      }) ?? null
    }), ref = refOf(entity);
    for (const person of asked) link(db, ref, person, "requested_by");
    if (proposal.partOf) link(db, ref, proposal.partOf, "part_of");
    if (proposal.product) link(db, ref, proposal.product, "scoped_to");
    for (const evidence of proposal.evidence ?? []) link(db, evidence, ref, "informs");
    for (const relation of proposal.relations ?? []) link(db, ref, relation.target, relation.type);
    const parts = sub || alone ? [] : createParts(db, proposal, ref, proposal.solutions ?? [], day);
    attachTasks(db, proposal, entity);
    return { item: ref, entity: settleAround(db, entity, day), ...(parts.length ? { solutions: parts } : {}) };
  });
}

/** The fields of a proposal written on the item as they are. */
const PROPOSED_FIELDS = ["quarter", "commitment", "level", "rank", "due", "start", "end", "value", "effort", "impact", "outcome", "spec", "links", "severity", "source", "delivered"] as const;
const shownLevel = (value: string) => value.replace(/_/g, " ").replace(/^./, (first) => first.toUpperCase());
const outcomeText = (outcome: PmOutcome) => [outcome.summary, ...pmIndicatorsOf(outcome).map((indicator) => [indicator.label, [indicator.baseline, indicator.target].filter(Boolean).join(" → ")].filter(Boolean).join(": ")), ...(outcome.guardrails ?? []).map((guardrail) => `Must not get worse: ${guardrail}`)].filter(Boolean).join("\n");

/**
 * What a proposal leaves empty although its own texts say it. The quarter is
 * filled in when they name only one; the dates are given back to the agent,
 * which knows what each is.
 */
export function filledFromTexts(db: WorkMemoryDatabase, raw: Record<string, unknown>, day = localDay()): { input: Record<string, unknown>; filled?: { quarter: string; words: string }; dates?: string[] } {
  const item = typeof raw.existing === "string" ? entityOf(db, raw.existing) : undefined, pm = item ? pmOf(item) : undefined, has = (key: string) => given(raw[key]) || Boolean(pm?.[key as keyof PmMetadata]);
  const solutions = Array.isArray(raw.solutions) ? raw.solutions as Array<Record<string, unknown>> : [];
  const texts = [raw.label, raw.problem, raw.solution, ...solutions.map((solution) => solution?.description), raw.verbatim, raw.reason].map((text) => typeof text === "string" ? text : undefined);
  const said = has("quarter") || has("end") || has("delivered") || raw.horizon || raw.closure ? undefined : saidQuarter(texts, pmQuarterOf(day));
  const dates = has("due") || has("end") ? [] : saidDates(texts);
  return { input: said ? { ...raw, quarter: said.quarter } : raw, ...(said ? { filled: said } : {}), ...(dates.length ? { dates } : {}) };
}

/** One line of what a proposal changes on an existing item, as the Inbox shows it. */
export interface TakeOnChange { field: string; label: string; from?: string; to: string; action: "fill" | "replace" | "keep" | "add" }

/**
 * What accepting a proposal does to the existing item. Empty fields are filled.
 * A field already set keeps its value, except for a row moved from the old
 * Priorities page: the user's real follow-up, so its level, quarter and
 * deadline replace the item's. People and facts are added.
 */
function takeOnPlan(db: WorkMemoryDatabase, entity: EntityRecord, proposal: TopicProposalInput) {
  const pm = pmOf(entity), snapshot = pmWorkSnapshot(db, entity), ref = refOf(entity), sub = isSubTopic(db, entity), facts = proposal.facts ?? {};
  const wins = Boolean(proposal.sourceTaskId), change: Record<string, unknown> = {}, preview: TakeOnChange[] = [], links: Array<[string, string, string]> = [];
  let description: string | null | undefined, parts = proposal.solutions ?? [];
  const field = (key: string, label: string, from: unknown, to: unknown, show: (value: string) => string = (value) => value, replaces = wins) => {
    if (!given(to)) return false;
    const before = given(from) ? String(from) : undefined;
    if (before === String(to)) return false;
    const action = before === undefined ? "fill" : replaces ? "replace" : "keep";
    preview.push({ field: key, label, ...(before !== undefined ? { from: show(before) } : {}), to: show(String(to)), action });
    return action !== "keep";
  };
  if (pm.tracked === false) { change.tracked = null; preview.push({ field: "tracked", label: "In your work", from: "set aside", to: "taken on again", action: "replace" }); }
  // Texts never replace what is written, except when the agent read the whole item again to sort them.
  const rewrites = proposal.reread === true;
  const problem = proposal.problem, solution = proposal.solution ?? (!sub && parts.length === 1 && !pm.why && !snapshot.solutionCount ? solutionText(parts[0], entity.label) : undefined);
  if (solution && !proposal.solution) parts = [];
  if (!sub && field("problem", "Problem", entity.description, problem, undefined, rewrites)) description = problem;
  if (field("solution", "Solution", sub ? entity.description : pm.why, solution, undefined, rewrites)) { if (sub) description = solution; else change.why = solution; }
  if (!sub) for (const [key, before, other] of [["problem", entity.description, "solution"], ["solution", pm.why, "problem"]] as const) {
    if (!proposal.emptied?.includes(key) || !given(before)) continue;
    if (key === "problem") description = null; else change.why = null;
    preview.push({ field: key, label: key === "problem" ? "Problem" : "Solution", from: String(before), to: `moved to the ${other}`, action: "replace" });
  }
  // A document can say where the work is now: it never sends it back.
  const reading = isOldFormat(entity) ? undefined : readItem(db, entity);
  if (proposal.delivered && !pm.delivered) { change.delivered = proposal.delivered; preview.push({ field: "delivered", label: "Delivered", to: proposal.delivered, action: "fill" }); }
  else if (proposal.at && reading && reading.step !== "closed" && reading.step !== "open" && WORK_STEPS.indexOf(proposal.at) > WORK_STEPS.indexOf(reading.step)) {
    change.floor = proposal.at;
    preview.push({ field: "step", label: "Step", from: WORK_STEP_LABELS[reading.step], to: WORK_STEP_LABELS[proposal.at], action: "replace" });
  }
  // The quarter and what it commits to go together: “2027-Q1 (discovery only)”.
  const planned = (quarter: string | undefined, commitment: string | undefined) => quarter ? `${quarter}${commitment === "discovery" ? " (discovery only)" : ""}` : undefined;
  if (field("quarter", "Planned", planned(pm.quarter ?? pm.horizon, pm.commitment), planned(proposal.quarter, proposal.commitment))) Object.assign(change, { quarter: proposal.quarter, commitment: proposal.commitment ?? null, ...(proposal.rank !== undefined ? { rank: proposal.rank } : {}) });
  if (field("level", "Priority", pm.level, proposal.level, (value) => value.toUpperCase())) change.level = proposal.level;
  if (field("due", "Deadline", pm.due, proposal.due)) change.due = proposal.due;
  if (proposal.start && proposal.end && (change.quarter ?? pm.quarter) === pmQuarterOf(proposal.end) && field("dates", "Planned dates", pm.start && `${pm.start} → ${pm.end}`, `${proposal.start} → ${proposal.end}`)) Object.assign(change, { start: proposal.start, end: proposal.end });
  if (field("value", "Value", pm.value, proposal.value, shownLevel)) change.value = proposal.value;
  if (field("effort", "Effort", pm.effort, proposal.effort, shownLevel)) change.effort = proposal.effort;
  if (!sub && field("impact", "Impact", pm.impact, proposal.impact)) change.impact = proposal.impact;
  if (!sub && proposal.outcome && !pm.outcome) { change.outcome = proposal.outcome; preview.push({ field: "outcome", label: "Expected outcome", to: outcomeText(proposal.outcome), action: "fill" }); }
  if (field("spec", "Spec", pm.spec, proposal.spec)) change.spec = proposal.spec;
  if (field("severity", "Severity", pm.severity, proposal.severity)) change.severity = proposal.severity;
  if (field("source", "Source", pm.source, proposal.source)) change.source = proposal.source;
  const newLinks = (proposal.links ?? []).filter((entry) => !(pm.links ?? []).some((known) => known.url === entry.url) && entry.url !== pm.spec && entry.url !== pm.source);
  if (newLinks.length) { change.links = [...(pm.links ?? []), ...newLinks]; preview.push({ field: "documents", label: "Documents and tickets", to: newLinks.map((entry) => entry.label ?? entry.url).join(", "), action: "add" }); }
  // The work goes on there: the user's own word on a step stays.
  const goesOn = (proposal.inProgress ?? []).filter((step) => pm.progress?.[step] === undefined && !reading?.doing.includes(step));
  if (goesOn.length) { change.progress = { ...(pm.progress ?? {}), ...Object.fromEntries(goesOn.map((step) => [step, "doing"])) }; preview.push({ field: "inProgress", label: "In progress", to: goesOn.map((step) => WORK_STEP_LABELS[step]).join(", "), action: "add" }); }
  const named = proposal.requesterText ? findPerson(db, proposal.requesterText) : undefined;
  const more = (list: string[] | undefined, known: string[]) => [...new Set(list ?? [])].filter((who) => !known.includes(who) && !known.includes(refOf(findPerson(db, who) ?? { kind: "", id: "" } as EntityRecord)));
  const askers = more([...(facts.askedBy ?? []), ...(named ? [refOf(named)] : [])], snapshot.requesterRefs);
  if (askers.length) preview.push({ field: "askedBy", label: FACT_LABELS.askedBy, to: namesOf(db, askers), action: "add" });
  const promised = more(facts.promisedTo, pm.facts?.promisedTo?.who ?? []), waiting = more(facts.waitingOn?.who, pm.facts?.waitingOn?.who ?? []);
  if (facts.promisedTo && (promised.length || !pm.facts?.promisedTo)) preview.push({ field: "promisedTo", label: FACT_LABELS.promisedTo, to: namesOf(db, promised) || "someone", action: "add" });
  if (facts.waitingOn && (waiting.length || !pm.facts?.waitingOn)) preview.push({ field: "waitingOn", label: FACT_LABELS.waitingOn, to: [namesOf(db, waiting) || "someone", facts.waitingOn.due].filter(Boolean).join(", "), action: "add" });
  if (facts.bug && !pm.facts?.bug) preview.push({ field: "bug", label: FACT_LABELS.bug, to: "Yes", action: "add" });
  if (proposal.verbatim && !(pm.asked ?? []).some((entry) => entry.words === proposal.verbatim)) preview.push({ field: "verbatim", label: "Their words", to: proposal.verbatim, action: "add" });
  if (proposal.product && !snapshot.productRefs.length) { preview.push({ field: "product", label: "Product", to: nameOf(db, proposal.product), action: "fill" }); links.push([ref, proposal.product, "scoped_to"]); }
  if (!sub && parts.length) preview.push({ field: "solutions", label: parts.length === 1 ? "Solution" : "Solutions", to: parts.map((solution) => solution.label).join(", "), action: "add" });
  for (const evidence of proposal.evidence ?? []) links.push([evidence, ref, "informs"]);
  for (const relation of proposal.relations ?? []) links.push([ref, relation.target, relation.type]);
  const added = [...(proposal.evidence ?? []).map((target) => nameOf(db, target)), ...(proposal.relations ?? []).map((relation) => `${relation.type.replace(/_/g, " ")} ${nameOf(db, relation.target)}`)];
  if (added.length) preview.push({ field: "links", label: "Links", to: added.join(", "), action: "add" });
  const tasks = [...new Set([...(proposal.taskIds ?? []), ...(proposal.sourceTaskId ? [proposal.sourceTaskId] : [])])];
  if (tasks.length) preview.push({ field: "tasks", label: tasks.length === 1 ? "Task" : "Tasks", to: tasks.map((taskId) => db.getTask(taskId)?.title ?? taskId).join(", "), action: "add" });
  return { change, description, preview, links, askers, promised, waiting, parts: sub ? [] : parts };
}

/** What accepting this proposal would change on the item it updates (for the Inbox), or nothing for a new item. */
export function takeOnPreview(db: WorkMemoryDatabase, raw: Record<string, unknown> | undefined) {
  if (!given(raw?.existing)) return undefined;
  const proposal = normalizeTopicProposal(db, raw), entity = entityOf(db, proposal.existing!)!, pm = pmOf(entity);
  const step = isOldFormat(entity) ? undefined : readItem(db, entity).step;
  const products = pmWorkSnapshot(db, entity).productRefs.map((ref) => nameOf(db, ref));
  return {
    item: { ref: refOf(entity), kind: entity.kind, label: entity.label, ...(step ? { step: stepLabel(step) } : {}), ...(pm.state ? { state: pm.state } : {}), ...(products.length ? { products } : {}) },
    replaces: Boolean(proposal.sourceTaskId), ...(proposal.reread ? { reread: true as const } : {}),
    changes: takeOnPlan(db, entity, proposal).preview
  };
}
export const stepLabel = (step: string) => step === "open" ? "Open" : step === "closed" ? "Closed" : WORK_STEP_LABELS[step as WorkStep] ?? step;

function takeOnTopic(db: WorkMemoryDatabase, proposal: TopicProposalInput, day: string) {
  return db.runInImmediateTransaction(() => {
    const entity = entityOf(db, proposal.existing!)!;
    if (isOldFormat(entity)) throw convertFirst(entity);
    const plan = takeOnPlan(db, entity, proposal), pm = pmOf(entity), ref = refOf(entity), facts = proposal.facts ?? {};
    const asked = resolvePeople(db, plan.askers, proposal.captureId), promised = resolvePeople(db, plan.promised, proposal.captureId), waiting = resolvePeople(db, plan.waiting, proposal.captureId);
    const nextFacts = {
      ...(pm.facts ?? {}),
      ...(facts.promisedTo ? { promisedTo: { who: [...(pm.facts?.promisedTo?.who ?? []), ...promised] } } : {}),
      ...(facts.waitingOn ? { waitingOn: { ...facts.waitingOn, ...(pm.facts?.waitingOn ?? {}), who: [...(pm.facts?.waitingOn?.who ?? []), ...waiting] } } : {}),
      ...(facts.bug ? { bug: true as const } : {})
    };
    const words = proposal.verbatim && !(pm.asked ?? []).some((entry) => entry.words === proposal.verbatim)
      ? [...(pm.asked ?? []), { label: proposal.rowTitle ?? proposal.label, words: proposal.verbatim, who: resolvePeople(db, facts.askedBy ?? [], proposal.captureId), at: day }] : undefined;
    db.upsertEntity({
      id: entity.id, kind: entity.kind, ...(plan.description !== undefined ? { description: plan.description } : {}),
      metadata: mergePmMetadata(entity.metadata, { ...plan.change, ...(proposal.reread && pm.converted ? { converted: { ...pm.converted, readAt: day } } : {}), ...(Object.keys(nextFacts).length ? { facts: nextFacts } : {}), ...(words ? { asked: words } : {}) }) ?? null
    });
    for (const person of asked) link(db, ref, person, "requested_by");
    for (const [source, target, type] of plan.links) link(db, source, target, type);
    const parts = createParts(db, proposal, ref, plan.parts, day);
    attachTasks(db, proposal, entity);
    return { item: ref, entity: settleAround(db, db.getEntity(entity.kind, entity.id)!, day), existing: true as const, ...(parts.length ? { solutions: parts } : {}) };
  });
}

/** A proposal as the Inbox shows it: one written with the old types reads as the one kind of topic. */
export function withTopicProposal(db: WorkMemoryDatabase, item: InboxItem): InboxItem {
  const proposal = asOneTopic(db, (item.payload?.proposal ?? {}) as Record<string, unknown>);
  return { ...item, title: proposalTitle(proposal as unknown as TopicProposalInput), payload: { ...item.payload, proposal } };
}

/**
 * The same proposal, about an item the user already has (its changes show before
 * they accept), or as a new item again. Nothing else in it changes.
 */
export function pointTopicProposal(db: WorkMemoryDatabase, item: InboxItem, existing?: string) {
  if (item.type !== TOPIC_PROPOSAL_TYPE || item.status !== "pending") throw new Error("Only a topic proposal waiting in the Inbox can be added to an item.");
  const raw = asOneTopic(db, (item.payload?.proposal ?? {}) as Record<string, unknown>), { existing: before, ...rest } = raw;
  const written = rest.rowTitle ?? /row “(.+?)” \(/.exec(String(rest.reason ?? ""))?.[1] ?? rest.label;
  if (before && !existing) delete rest.reason;
  const proposal = normalizeTopicProposal(db, { ...rest, ...(existing ? { existing, rowTitle: written, label: undefined } : { label: written }) });
  db.updateInboxPayload(item.id, { ...item.payload, schemaVersion: 2, proposal: proposal as unknown as Record<string, unknown> });
  db.updateInboxText(item.id, proposalTitle(proposal), proposalBody(db, proposal));
  return { itemId: item.id, ...(proposal.existing ? { existing: proposal.existing } : {}), label: proposal.label };
}

/**
 * Accept a topic proposal from the Inbox, with the reviewer's changes:
 * its title, facts, steps, the item it belongs to (existing), or a new item
 * after all (asNew, then titled as the row was written).
 */
export function acceptTopicProposal(db: WorkMemoryDatabase, item: InboxItem, raw: Record<string, unknown> = {}) {
  const { asNew, solutionsOff, ...overrides } = raw, asked = asOneTopic(db, (item.payload?.proposal ?? {}) as Record<string, unknown>);
  const apart = asNew === true && Boolean(asked.existing), merged: Record<string, unknown> = { ...asked, ...overrides };
  if (apart) {
    delete merged.existing;
    merged.label = overrides.label ?? asked.rowTitle ?? /row “(.+?)” \(/.exec(String(asked.reason ?? ""))?.[1] ?? asked.label;
  } else if (merged.existing) delete merged.label;
  // Solutions unticked in the Inbox are not created.
  const off = new Set((Array.isArray(solutionsOff) ? solutionsOff : []).map(Number));
  if (off.size && Array.isArray(merged.solutions)) merged.solutions = merged.solutions.filter((_, index) => !off.has(index));
  const created = createTopic(db, merged), changed = { ...(apart ? { asNew } : {}), ...overrides };
  db.updateInboxPayload(item.id, { ...item.payload, accepted: { item: created.item, at: new Date().toISOString(), ...(created.solutions ? { solutions: created.solutions } : {}), ...(Object.keys(changed).length ? { overrides: changed } : {}) } });
  db.updateInboxStatus(item.id, "accepted");
  return { itemId: item.id, status: "accepted", created: created.item, ...(created.solutions ? { solutions: created.solutions } : {}) };
}
