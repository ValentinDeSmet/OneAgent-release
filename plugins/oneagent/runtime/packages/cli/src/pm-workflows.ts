import {
  BUILT_IN_PM_WORKFLOWS,
  STUDY_TEMPLATES,
  STUDY_TEMPLATE_PARTS,
  applyPmWorkflowSettings,
  normalizePmWorkflowSettings,
  normalizeStudyTemplateSettings,
  type PmWorkflowSettings,
  type StudyTemplateSettings,
  PM_DEFAULT_WORKFLOWS,
  PM_HORIZONS,
  PM_ITEM_KINDS,
  TOPIC_KIND,
  formerRefs,
  isPmItemKind,
  mergePmMetadata,
  normalizeEntityId,
  normalizePmWorkflow,
  pmDueDay,
  pmDueKind,
  pmQuarterFromHorizon,
  pmQuarterOf,
  saidQuarter,
  pmSourceUrl,
  pmFirstNode,
  pmIndicatorsOf,
  pmResolveStep,
  pmWorkflowFits,
  pmWorkflowId,
  pmWorkflowPosition,
  type EntityRecord,
  type InboxItem,
  type PmMetadata,
  type PmProblemSnapshot,
  type PmWorkflow,
  type PmItemKind
} from "../../shared/src/index.ts";
import type { TaskRecord, WorkMemoryDatabase } from "../../storage/src/index.ts";
import { isPriorityTask, listPriorities, priorityType } from "../../tasks/src/priorities.ts";
import { ONE_PATH, isOldFormat, leftToConvert, leftToRead, proposeTopic, readItem, relatives, settleTopics, stepLabel, titleKey, updateItem, type TopicProposalInput } from "./topics.ts";
export { acceptTopicProposal, createTopic, filledFromTexts, normalizeTopicProposal, pointTopicProposal, proposeReread, proposeTopic, takeOnPreview, withTopicProposal, type TakeOnChange, type TopicProposalInput } from "./topics.ts";

/**
 * Product workflows and topics. Workflow templates are stored in ui_state,
 * so they live in the memory database and follow its backups; built-ins are
 * code and editing one stores an override that "reset" removes. A topic is
 * a problem, a request, a bug, a commitment or a dependency: it follows one workflow, sits at
 * one step and, once planned, has a quarter and a priority level (and an order
 * its order inside it).
 */
export const PM_WORKFLOWS_UI_KEY = "pmWorkflows";
export const TOPIC_PROPOSAL_TYPE = "topic_proposal";
/** Why the conversion to topics did not run, the last time a command opened the memory. */
export const TOPIC_CONVERSION_UI_KEY = "topicConversion";
const EVIDENCE_KINDS = new Set(["insight", "feature_request", "bug", "decision", "question", "risk", "concept"]);
const SOLUTION_KINDS = new Set(["feature", "project", "initiative"]);
const REQUESTER_RELATIONS = new Set(["requested_by", "reported_by"]);
const KIND_LABELS: Record<PmItemKind, string> = { topic: "Topic", problem: "Problem", feature_request: "Request", bug: "Bug", commitment: "Commitment", dependency: "Dependency", feature: "Solution" };

interface Store { version: 1; items: PmWorkflow[] }

function store(db: WorkMemoryDatabase): Store {
  const value = db.getUiState<Store>(PM_WORKFLOWS_UI_KEY) ?? { version: 1, items: [] };
  if (value.version !== 1 || !Array.isArray(value.items) || value.items.length > 100) throw new Error("Stored workflows are invalid; they were not replaced.");
  // Workflows stored as a list of steps, or before topic kinds existed, are read as graphs for problems.
  return { version: 1, items: value.items.flatMap((item) => {
    try { return [{ ...normalizePmWorkflow({ ...item, builtIn: undefined, modified: undefined, usedBy: undefined }), ...(item.createdAt ? { createdAt: item.createdAt } : {}), ...(item.updatedAt ? { updatedAt: item.updatedAt } : {}) }]; }
    catch { return []; }
  }) };
}

const builtIn = (id: string) => BUILT_IN_PM_WORKFLOWS.find((workflow) => workflow.id === id);

export function topicItems(db: WorkMemoryDatabase): EntityRecord[] {
  return PM_ITEM_KINDS.flatMap((kind) => kind === "feature" ? db.listEntities(kind).filter((feature) => isSolutionWork(db, feature)) : db.listEntities(kind));
}

/** The topic a sub-topic is part of: a topic holds its sub-topics, one level deep. */
export function parentTopic(db: WorkMemoryDatabase, item: Pick<EntityRecord, "kind" | "id">): EntityRecord | undefined {
  if (item.kind !== TOPIC_KIND) return undefined;
  const link = db.listEntityRelations({ kind: item.kind, id: item.id })
    .find((relation) => relation.relationType === "part_of" && relation.sourceKind === TOPIC_KIND && relation.sourceId === item.id && relation.targetKind === TOPIC_KIND && relation.targetId !== item.id);
  return link ? db.getEntity(TOPIC_KIND, link.targetId) : undefined;
}
export const isSubTopic = (db: WorkMemoryDatabase, item: Pick<EntityRecord, "kind" | "id">): boolean => Boolean(parentTopic(db, item));

/**
 * A feature is a topic (a solution) once it is worked on: it follows a workflow, a
 * problem's decision chose it, it is planned, or it addresses a problem or a commitment. Other features
 * stay plain memory (a capability described in BMAD, for example).
 */
export function isSolutionWork(db: WorkMemoryDatabase, feature: EntityRecord): boolean {
  const pm = pmOf(feature);
  if (pm.workflow || pm.choice || pm.quarter || pm.horizon || pm.level) return true;
  return db.listEntityRelations({ kind: feature.kind, id: feature.id }).some((relation) => relation.relationType === "addresses" && relation.sourceKind === "feature" && relation.sourceId === feature.id && ["problem", "commitment"].includes(relation.targetKind));
}

export const pmOf = (entity: EntityRecord): Partial<PmMetadata> =>
  entity.metadata?.pm && typeof entity.metadata.pm === "object" && !Array.isArray(entity.metadata.pm) ? entity.metadata.pm as Partial<PmMetadata> : {};
const refOf = (entity: Pick<EntityRecord, "kind" | "id">) => `${entity.kind}:${entity.id}`;
const isOpen = (entity: EntityRecord) => pmOf(entity).state !== "closed" && entity.status !== "archived";

export const PM_WORKFLOW_SETTINGS_UI_KEY = "pmWorkflowSettings";
export const STUDY_TEMPLATE_SETTINGS_UI_KEY = "studyTemplateSettings";

/** The user's settings per workflow id (optional steps turned off, step texts, criteria, template). */
function workflowSettings(db: WorkMemoryDatabase): Record<string, PmWorkflowSettings> {
  const raw = db.getUiState<{ version?: number; items?: Record<string, PmWorkflowSettings> }>(PM_WORKFLOW_SETTINGS_UI_KEY);
  return raw?.version === 1 && raw.items && typeof raw.items === "object" ? raw.items : {};
}
/** A workflow before the user's settings: their own (or edited) graph, else the built-in. */
function baseWorkflow(db: WorkMemoryDatabase, id: string): PmWorkflow | undefined {
  return store(db).items.find((item) => item.id === id) ?? builtIn(id);
}
/** Change (or with null remove) the user's settings on a workflow. Items on a step turned off read at the node after it. */
export function savePmWorkflowSettings(db: WorkMemoryDatabase, id: string, raw: unknown) {
  return db.runInImmediateTransaction(() => {
    const base = baseWorkflow(db, id);
    if (!base) throw new Error(`Unknown workflow: ${id}.`);
    const items = { ...workflowSettings(db) };
    const settings = raw === null ? {} : normalizePmWorkflowSettings(base, raw);
    if (Object.keys(settings).length) items[id] = settings; else delete items[id];
    db.setUiState(PM_WORKFLOW_SETTINGS_UI_KEY, { version: 1, items });
    return { workflow: listPmWorkflows(db).find((workflow) => workflow.id === id), settings: items[id] ?? null };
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

export function listPmWorkflows(db: WorkMemoryDatabase): Array<PmWorkflow & { usedBy: number }> {
  const stored = store(db).items;
  const settings = workflowSettings(db);
  const usage = new Map<string, number>();
  for (const item of topicItems(db)) {
    const id = pmOf(item).workflow;
    if (id && isOpen(item)) usage.set(id, (usage.get(id) ?? 0) + 1);
  }
  const effective = [
    ...BUILT_IN_PM_WORKFLOWS.map((workflow) => {
      const override = stored.find((item) => item.id === workflow.id);
      return override ? { ...override, builtIn: true, modified: true } : { ...workflow, builtIn: true, modified: false };
    }),
    ...stored.filter((item) => !builtIn(item.id)).map((item) => ({ ...item, builtIn: false, modified: false }))
  ];
  return effective.map((workflow) => ({ ...applyPmWorkflowSettings(workflow, settings[workflow.id]), usedBy: usage.get(workflow.id) ?? 0 }));
}

export function getPmWorkflow(db: WorkMemoryDatabase, id: string): PmWorkflow | undefined {
  return listPmWorkflows(db).find((workflow) => workflow.id === id);
}

/** Open items a new definition would strand: at a removed step, or of a kind it no longer applies to. */
function stranded(db: WorkMemoryDatabase, workflow: PmWorkflow): string[] {
  const steps = new Set(workflow.nodes.filter((node) => node.type !== "start").map((node) => node.id));
  return topicItems(db).filter((item) => {
    const pm = pmOf(item);
    return pm.workflow === workflow.id && isOpen(item) && ((pm.step && !steps.has(pm.step) && !pmResolveStep(workflow, pm.step)) || !(workflow.appliesTo as string[]).includes(item.kind));
  }).map(refOf);
}

/**
 * Create or update a workflow. Without an id, a new custom workflow is created
 * with a unique id; with the id of a built-in, an override is stored.
 */
export function savePmWorkflow(db: WorkMemoryDatabase, raw: unknown) {
  return db.runInImmediateTransaction(() => {
    const input = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
    const current = store(db);
    const existingIds = new Set([...BUILT_IN_PM_WORKFLOWS.map((workflow) => workflow.id), ...current.items.map((item) => item.id)]);
    const creating = input.id === undefined || input.id === "";
    let workflow = normalizePmWorkflow(input);
    if (creating) {
      let id = pmWorkflowId(workflow.label);
      for (let n = 2; existingIds.has(id); n += 1) id = `${pmWorkflowId(workflow.label)}_${n}`.slice(0, 64);
      workflow = { ...workflow, id };
    } else if (!existingIds.has(workflow.id)) {
      throw new Error(`Workflow ${workflow.id} does not exist. Leave the id empty to create one.`);
    }
    const blocked = stranded(db, workflow);
    if (blocked.length) throw new Error(`${blocked.length} open item(s) would no longer fit this workflow (${blocked.slice(0, 5).join(", ")}): a step they are at is removed, or their kind is no longer covered. Move them first.`);
    const now = new Date().toISOString();
    const previous = current.items.find((item) => item.id === workflow.id);
    const saved: PmWorkflow = { ...workflow, createdAt: previous?.createdAt ?? now, updatedAt: now };
    const next: Store = { version: 1, items: [...current.items.filter((item) => item.id !== workflow.id), saved] };
    if (next.items.length > 100) throw new Error("At most 100 workflows can be stored.");
    if (Buffer.byteLength(JSON.stringify(next)) > 524288) throw new Error("Stored workflows are too large.");
    db.setUiState(PM_WORKFLOWS_UI_KEY, next);
    return { saved: getPmWorkflow(db, saved.id) };
  });
}

/** Delete a custom workflow, or reset a built-in to its original definition. */
export function removePmWorkflow(db: WorkMemoryDatabase, id: string, mode: "delete" | "reset") {
  return db.runInImmediateTransaction(() => {
    const current = store(db);
    const original = builtIn(id);
    if (mode === "delete" && original) throw new Error("A built-in workflow cannot be deleted; reset it instead.");
    if (mode === "reset" && !original) throw new Error("Only a built-in workflow can be reset.");
    if (!current.items.some((item) => item.id === id)) {
      if (mode === "reset") return { reset: id, unchanged: true };
      throw new Error(`Workflow ${id} does not exist.`);
    }
    if (mode === "delete") {
      const used = topicItems(db).filter((item) => pmOf(item).workflow === id && isOpen(item));
      if (used.length) throw new Error(`${used.length} open item(s) follow this workflow. Move them to another workflow first.`);
    } else {
      const blocked = stranded(db, original!);
      if (blocked.length) throw new Error(`${blocked.length} open item(s) sit at a step the original workflow does not have (${blocked.slice(0, 5).join(", ")}). Move them first.`);
    }
    db.setUiState(PM_WORKFLOWS_UI_KEY, { version: 1, items: current.items.filter((item) => item.id !== id) });
    return mode === "delete" ? { deleted: id } : { reset: id };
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
const HOLDER_KINDS = new Set(["topic", "feature", "project", "problem", "discovery", "initiative"]);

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

/** Evidence, solutions, discoveries, requesters and attached problems of a topic, read from the memory. */
export function pmWorkSnapshot(db: WorkMemoryDatabase, item: EntityRecord): PmProblemSnapshot & { discoveryRefs: string[]; problemRefs: string[]; requesterRefs: string[]; productRefs: string[]; otherProductRefs: string[] } {
  const evidence = new Set<string>(), solutions = new Set<string>(), requesters = new Set<string>();
  const discoveries = new Map<string, { phase?: string; outcome?: string; hypotheses?: number }>();
  const problems = new Map<string, { state?: string; decided?: boolean }>();
  const solutionStates = new Map<string, { choice?: string; state?: string; closure?: string }>();
  for (const link of neighbours(db, item)) {
    // Who asked, reported or, for a dependency, owes it (owned_by): the person or team on the other side.
    const who = REQUESTER_RELATIONS.has(link.relation) || (item.kind === "dependency" && link.relation === "owned_by" && link.outgoing);
    if (who && (link.kind === "person" || link.kind === "team")) requesters.add(link.ref);
    else if (link.kind === "discovery" && !discoveries.has(link.ref)) {
      const discovery = db.getEntity("discovery", link.id)?.metadata?.discovery as { phase?: string; outcome?: string; hypotheses?: unknown[] } | undefined;
      discoveries.set(link.ref, { phase: discovery?.phase ?? "framing", ...(discovery?.outcome ? { outcome: discovery.outcome } : {}), hypotheses: Array.isArray(discovery?.hypotheses) ? discovery.hypotheses.length : 0 });
    } else if (link.kind === "problem" && item.kind !== "problem" && !problems.has(link.ref)) {
      const problem = db.getEntity("problem", link.id);
      problems.set(link.ref, { state: problem ? pmOf(problem).state ?? "to_qualify" : undefined, ...(problem && pmOf(problem).decision?.at ? { decided: true } : {}) });
    } else if (EVIDENCE_KINDS.has(link.kind) && (item.kind === TOPIC_KIND || item.kind === "problem")) evidence.add(link.ref);
    else if (item.kind === TOPIC_KIND && link.kind === TOPIC_KIND) {
      // Its sub-topics are its solutions; the topic it is part of, or one it is only linked to, is not.
      if (link.relation !== "part_of" || link.outgoing || solutionStates.has(link.ref)) continue;
      const solution = db.getEntity(TOPIC_KIND, link.id), spm = solution ? pmOf(solution) : {};
      solutions.add(link.ref);
      solutionStates.set(link.ref, { ...(spm.choice ? { choice: spm.choice } : {}), state: spm.state ?? "to_qualify", ...(spm.closure ? { closure: spm.closure } : {}) });
    }
    else if (SOLUTION_KINDS.has(link.kind)) {
      solutions.add(link.ref);
      if (item.kind === "problem" && link.kind === "feature" && !solutionStates.has(link.ref)) {
        const solution = db.getEntity("feature", link.id), spm = solution ? pmOf(solution) : {};
        solutionStates.set(link.ref, { ...(spm.choice ? { choice: spm.choice } : {}), state: spm.state ?? "to_qualify", ...(spm.closure ? { closure: spm.closure } : {}) });
      }
    }
    else if (link.kind === "insight") evidence.add(link.ref);
  }
  for (const capture of db.listCapturesForEntity(item.kind, item.id)) evidence.add(`capture:${capture.id}`);
  // A problem is asked for by the people behind its requests.
  if (item.kind === "problem") {
    for (const link of neighbours(db, item)) {
      if (link.kind !== "feature_request") continue;
      const request = db.getEntity("feature_request", link.id);
      if (!request) continue;
      for (const who of neighbours(db, request)) if (REQUESTER_RELATIONS.has(who.relation) && who.outgoing && (who.kind === "person" || who.kind === "team")) requesters.add(who.ref);
    }
  }
  return {
    kind: item.kind,
    description: item.description,
    pm: pmOf(item),
    evidenceCount: evidence.size,
    solutionCount: solutions.size,
    discoveries: [...discoveries.values()],
    discoveryRefs: [...discoveries.keys()],
    requesterCount: requesters.size,
    requesterRefs: [...requesters],
    problems: [...problems.values()],
    problemRefs: [...problems.keys()],
    solutions: [...solutionStates.values()],
    ...(() => { const owned = pmItemProducts(db, item); return { productRefs: owned.main, otherProductRefs: owned.others }; })()
  };
}

/** The agent's view of a topic in its workflow: current step, instructions, criteria and next step. */
export function pmTopicStatus(db: WorkMemoryDatabase, item: EntityRecord) {
  const snapshot = pmWorkSnapshot(db, item);
  if (item.kind === TOPIC_KIND && !isOldFormat(item)) {
    const view = pathView(db, item, today()), node = getPmWorkflow(db, ONE_PATH)!.nodes.find((candidate) => candidate.id === view.step.id), pm = snapshot.pm, part = isSubTopic(db, item);
    return {
      item: refOf(item), label: item.label, part, state: view.step.state, ...(pm.closure ? { closure: pm.closure } : {}),
      step: { id: view.step.id, label: view.step.label, description: node?.description ?? "", ...(node?.agentInstructions ? { agentInstructions: node.agentInstructions } : {}) },
      problem: part ? null : item.description ?? null, solution: (part ? item.description : pm.why) ?? null, ...(pm.asked ? { asked: pm.asked } : {}),
      ...view.fields,
      // Where each of its steps is: done, in progress (several can be), to do; and the user's own word on them, which wins.
      ...(() => { const read = readItem(db, item); return { progress: { done: read.done, inProgress: read.doing, toDo: read.steps.filter((step) => !read.done.includes(step) && !read.doing.includes(step) && step !== read.step && (!read.trail.includes(step) || read.todo.includes(step))) }, ...(pm.progress ? { userSaid: pm.progress } : {}) }; })(),
      discoveries: snapshot.discoveryRefs.map((ref, index) => ({ ref, ...snapshot.discoveries[index] })),
      evidenceCount: snapshot.evidenceCount
    };
  }
  const pm = snapshot.pm;
  const workflow = pm.workflow ? getPmWorkflow(db, pm.workflow) : undefined;
  const position = pmWorkflowPosition(workflow, pm.step, snapshot);
  return {
    item: refOf(item),
    ...(item.kind === "problem" ? { problem: refOf(item) } : {}),
    kind: item.kind,
    label: item.label,
    state: pm.state ?? "to_qualify",
    ...(pm.closure ? { closure: pm.closure } : {}),
    workflow: position ? position.workflow : null,
    ...(pm.workflow && !workflow ? { missingWorkflow: pm.workflow } : {}),
    position: position ? {
      step: position.step,
      index: position.index + 1,
      total: position.total,
      previous: position.previous,
      next: position.next,
      // Where it can go from here: one move after a step or a wait, one per answer at a decision.
      moves: position.moves,
      trail: position.trail,
      skipped: position.skipped,
      criteria: position.criteria,
      automaticCriteriaMet: position.automaticCriteriaMet
    } : null,
    discoveries: snapshot.discoveryRefs.map((ref, index) => ({ ref, ...snapshot.discoveries[index] })),
    problems: snapshot.problemRefs.map((ref, index) => ({ ref, ...snapshot.problems![index] })),
    requesters: snapshot.requesterRefs,
    evidenceCount: snapshot.evidenceCount,
    solutionCount: snapshot.solutionCount,
    ...(position ? {} : { choices: listPmWorkflows(db).filter((choice) => pmWorkflowFits(choice, item.kind, pm.workflow)).map((choice) => ({ id: choice.id, label: choice.label, whenToUse: choice.whenToUse ?? "", default: PM_DEFAULT_WORKFLOWS[item.kind as PmItemKind] === choice.id })) })
  };
}

/** Older now/next/later horizons become quarters when an item is written, and planned dates follow the quarter. */
export function plannedChange(entity: EntityRecord, change: Record<string, unknown>, day: string): Record<string, unknown> {
  const next = { ...change }, pm = pmOf(entity);
  if ("horizon" in next) {
    if (next.horizon) { if (!next.quarter) next.quarter = pmQuarterFromHorizon(String(next.horizon), day); }
    else if (!("quarter" in next)) next.quarter = null;
    next.horizon = null;
  } else if (pm.horizon) {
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
  // A feature that is not worked on is a capability: its why does not make it a topic.
  if (isPmItemKind(entity.kind) && (entity.kind !== "feature" || beyond.length || isSolutionWork(db, entity))) return updateItem(db, entity, change, day);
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
  if (isOldFormat(problem)) throw new Error(`${problem.label} is still in the old format: it becomes a topic by itself the next time OneAgent starts, and Product says why it did not yet.`);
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
  kind?: string;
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
  if (options.kind && !isPmItemKind(options.kind)) throw new Error(`Unknown kind: ${options.kind}. What the user works on is a topic.`);
  const workflows = new Map(listPmWorkflows(db).map((workflow) => [workflow.id, workflow]));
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
    .filter((item) => !options.kind || item.kind === options.kind)
    .map((item) => {
      const snapshot = pmWorkSnapshot(db, item), pm = snapshot.pm;
      const workflow = pm.workflow ? workflows.get(pm.workflow) : undefined;
      const position = pmWorkflowPosition(workflow, pm.step, snapshot);
      const dueDay = pmDueDay(pm.due);
      const quarter = pm.quarter ?? pmQuarterFromHorizon(pm.horizon, day);
      // Planned after its deadline: its end date is past it, or (without dates) its quarter is.
      const plannedAfterDue = Boolean(dueDay && (pm.end ? pm.end > dueDay : quarter && quarter !== "later" && quarter > pmQuarterOf(dueDay)));
      const daysLeft = dueDay ? days(day, dueDay) : undefined;
      const closed = pm.state === "closed";
      const overdue = !closed && daysLeft !== undefined && daysLeft < 0;
      const dueSoon = !closed && daysLeft !== undefined && daysLeft >= 0 && daysLeft <= 7;
      const actor = position?.step.actor;
      const path = isOldFormat(item) || item.kind !== TOPIC_KIND ? undefined : pathView(db, item, day);
      const reasons: string[] = path && !closed ? [...path.reasons] : [];
      // Without a workflow the item was never taken on: it waits in "To triage", not on the user.
      const triage = !closed && !pm.workflow && !path;
      if (!closed && !triage) {
        if (path) { /* read from what it holds, above */ }
        else if (!workflow) reasons.push("Its workflow no longer exists: choose another one");
        else if (position!.node.type === "decision") {
          const ready = position!.moves.find((move) => move.met);
          if (ready) reasons.push(`${position!.node.label}: ${ready.label}, move on`);
          else if (position!.moves.some((move) => move.yourCall || move.when?.startsWith("route_"))) reasons.push(`${position!.node.label}: your decision`);
        } else if (position!.node.type === "wait") {
          if (position!.moves.some((move) => move.met)) reasons.push(`${position!.node.label}: ready to move on`);
        } else if (actor === "you") reasons.push(`${position!.step.label}: your step`);
        else if (actor === "agent") reasons.push(`${position!.step.label}: the agent proposes, you decide`);
        else if (actor === "wait" && position!.criteria.length && position!.automaticCriteriaMet) {
          // A wait whose condition is met comes back to the user.
          reasons.push(position!.step.id === "wait_problem" ? "The problem it waited for has decided: answer the requester"
            : position!.step.id === "being_solved" ? "Its solutions are delivered: follow up the outcome" : `${position!.step.label}: ready to move on`);
        }
        if (plannedAfterDue) reasons.push("Planned after its deadline");
        if (overdue) reasons.push(`Deadline passed ${-daysLeft!} day(s) ago`);
        else if (dueSoon) reasons.push(daysLeft === 0 ? "Due today" : `Due in ${daysLeft} day(s)`);
      }
      const ownTasks = (tasksOf.get(refOf(item)) ?? []).map(taskView);
      const extra = options.extras?.(item);
      if (!closed && !triage) reasons.push(...(extra?.reasons ?? []));
      return {
        ref: refOf(item),
        kind: item.kind,
        typeLabel: path ? ("partOf" in path.fields ? "Sub-topic" : "Topic") : KIND_LABELS[item.kind as PmItemKind],
        ...(path ? path.fields : { oldFormat: true }),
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
        ...(pm.route ? { route: pm.route } : {}),
        ...(pm.answer ? { answer: pm.answer } : {}),
        ...(pm.value ? { value: pm.value } : {}),
        ...(pm.effort ? { effort: pm.effort } : {}),
        ...(goalOf(pm) ? { goal: goalOf(pm) } : {}),
        ...(measureAtOf(pm) ? { measureAt: measureAtOf(pm) } : {}),
        ...(pm.choice ? { choice: pm.choice } : {}),
        ...(pm.decision ? { decision: pm.decision } : {}),
        ...(item.kind === TOPIC_KIND && snapshot.solutions?.length ? { solutionsProgress: solutionsProgress(snapshot.solutions) } : {}),
        ...(pm.source ? { source: pm.source } : {}),
        ...(extra?.fields ?? {}),
        overdue,
        dueSoon,
        plannedAfterDue,
        workflow: workflow ? { id: workflow.id, label: workflow.label } : null,
        step: path ? path.step : position ? { id: position.step.id, type: position.node.type, label: position.step.label, actor: position.step.actor, state: position.step.state, index: position.index + 1, total: position.total } : null,
        next: path ? null : position?.next ?? null,
        criteria: !path && position ? { met: position.criteria.filter((criterion) => criterion.met === true).length, missing: position.criteria.filter((criterion) => criterion.met === false).length, judged: position.criteria.filter((criterion) => criterion.met === null).length } : null,
        // The product it belongs to (yours when its focus level is primary), and the others it concerns.
        products: snapshot.productRefs.map((ref) => ({ ref, label: label(ref), mine: entities.get(ref)?.focusLevel === "primary" })),
        otherProducts: snapshot.otherProductRefs.map((ref) => ({ ref, label: label(ref), mine: entities.get(ref)?.focusLevel === "primary" })),
        requesters: snapshot.requesterRefs.map((ref) => ({ ref, label: label(ref) })),
        problems: snapshot.problemRefs.map((ref, index) => ({ ref, label: label(ref), state: snapshot.problems![index].state })),
        evidenceCount: snapshot.evidenceCount,
        // The page also shows items the memory graph leaves out (not tied to a product).
        pm,
        documents: documentsOf(item),
        links: neighbours(db, item).map((link) => ({ ...link, label: label(link.ref), createdAt: entities.get(link.ref)?.createdAt })),
        createdAt: item.createdAt,
        tasks: ownTasks,
        triage,
        waitingOnMe: !closed && !triage && (reasons.length > 0 || ownTasks.length > 0),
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
  const attached = new Set(links.map((link) => link.taskId).filter((id) => [...(taskTargets.get(id) ?? [])].some((ref) => isPmItemKind(ref.split(":")[0]))));
  const looseTasks = tasks.filter((task) => !attached.has(task.id) && task.tracking?.inPriorities !== true).map(taskView);
  const toRead = leftToRead(db), oldFormat = leftToConvert(db).length;
  const shown = options.waitingOnMe ? sorted.filter((item) => item.waitingOnMe) : sorted;
  return {
    today: day,
    currentQuarter: current,
    // The effort points the user plans per quarter (low 1, medium 2, high 3, very high 5).
    capacity: roadmapCapacity(db),
    items: shown,
    // Written before topics: converted by themselves when the memory opens. Some are left only when that failed, and why.
    toConvert: oldFormat,
    ...(oldFormat ? { conversionFailed: db.getUiState<{ failedAt?: string; reason?: string }>(TOPIC_CONVERSION_UI_KEY) ?? {} } : {}),
    // Converted, and not read again by the agent yet: it can sort their texts and people when the user asks.
    toRead,
    order: shown.filter((item) => item.state !== "closed" && !item.triage).map((item) => item.ref),
    tasks: looseTasks,
    counts: {
      open: items.filter((item) => item.state !== "closed").length,
      waitingOnMe: items.filter((item) => item.waitingOnMe).length,
      overdue: items.filter((item) => item.overdue).length,
      toTriage: items.filter((item) => item.triage).length,
      withoutWorkflow: items.filter((item) => item.triage).length,
      unprioritized: items.filter((item) => item.state !== "closed" && !item.triage && !item.quarter).length,
      plannedAfterDue: items.filter((item) => item.plannedAfterDue).length,
      // Subjects still in the old Priorities list, as the move takes them: those waiting for the
      // user's check in the Inbox, and those whose proposal was refused, are counted apart.
      ...priorityCounts(db, tasks, links)
    }
  };
}

/** What the pages show of an item on the one path: its steps, what is known about it, and why it comes back to the user. */
function pathView(db: WorkMemoryDatabase, item: EntityRecord, day: string) {
  const pm = pmOf(item), read = readItem(db, item), near = relatives(db, item), facts = pm.facts ?? {};
  const person = (ref: string) => { const [kind, ...id] = ref.split(":"); return { ref, label: db.getEntity(kind, id.join(":"))?.label ?? ref }; };
  const askedBy = pmWorkSnapshot(db, item).requesterRefs.map(person), answered = Boolean(pm.answer && pm.answer !== "waiting");
  const waiting = facts.waitingOn, names = (list: Array<{ label: string }>, other: string) => list.map((entry) => entry.label).join(", ") || other;
  const expected = waiting?.due ? pmDueDay(waiting.due) : undefined;
  const reasons = [
    ...(["problem", "study", "solution", "plan"].includes(read.step) ? [`${stepLabel(read.step)}: your step`] : read.step === "open" ? ["Open: close it when nothing is left to do"] : []),
    ...(read.step === "follow_up" && askedBy.length && !answered ? [`Answer ${names(askedBy, "")}`] : []),
    ...(waiting && expected && expected <= day && !read.done.includes("delivery") ? [`${names(waiting.who.map(person), "What you wait for")}: expected ${expected === day ? "today" : `on ${expected}`}`] : [])
  ];
  const node = getPmWorkflow(db, ONE_PATH)!.nodes.find((candidate) => candidate.id === read.step);
  return {
    reasons,
    step: { id: read.step, type: "step", label: stepLabel(read.step), actor: node?.actor ?? "you", state: read.state, index: Math.max(0, read.steps.indexOf(read.step as never)) + 1, total: read.steps.length },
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

/** How far a problem's chosen solutions are: chosen (go or study first), delivered, dropped on the way. */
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
  if (!isPmItemKind(kind) || !id) throw new Error("Give a topic as topic:<id>.");
  if (!db.getEntity(kind, id)) throw new Error(`Entity does not exist: ${ref}`);
  const task = db.getTask(String(taskId || ""));
  if (!task) throw new Error(`Task not found: ${taskId}`);
  db.upsertTaskLink({ taskId: task.id, relationType: "about", targetKind: kind, targetId: id, metadata: { topic: true } });
  return { task: task.id, item: `${kind}:${id}` };
}

/** The open Priorities subjects the move takes, and where their proposal stands in the Inbox. */
function priorityCounts(db: WorkMemoryDatabase, tasks: TaskRecord[], links: ReturnType<WorkMemoryDatabase["listTaskLinks"]>) {
  const linksOf = new Map<string, typeof links>();
  for (const link of links) { if (!linksOf.has(link.taskId)) linksOf.set(link.taskId, []); linksOf.get(link.taskId)!.push(link); }
  const subjects = tasks.filter((task) => !task.tracking?.migratedTo && isPriorityTask(task, linksOf.get(task.id) ?? []) && priorityType(task, linksOf.get(task.id) ?? []) === "subject");
  const proposal = (task: TaskRecord) => db.getInboxItem(priorityProposalId(task.id))?.status;
  return {
    priorities: subjects.length,
    prioritiesInInbox: subjects.filter((task) => proposal(task) === "pending").length,
    prioritiesRefused: subjects.filter((task) => proposal(task) === "rejected").length
  };
}
/** The Inbox id of the proposal that moves a Priorities row (see proposeTopic). */
export const priorityProposalId = (taskId: string) => `inbox_work_${normalizeEntityId(`task:${taskId}`).slice(0, 80)}`;

/**
 * Topics moved from Priorities before they had a source field kept the
 * origin as a "Source: https://…" paragraph of their description. Move it into
 * the structured field (once: an item that has a source is left alone).
 */
export function recoverTopicSources(db: WorkMemoryDatabase): { recovered: string[] } {
  const recovered: string[] = [];
  for (const item of topicItems(db)) {
    if (pmOf(item).source || !item.description) continue;
    const paragraphs = item.description.split(/\n{2,}/);
    const index = paragraphs.findIndex((paragraph) => /^Source: https:\/\/\S+$/.test(paragraph.trim()));
    if (index < 0) continue;
    let source: string | undefined;
    try { source = pmSourceUrl(paragraphs[index].trim().slice("Source: ".length)); } catch { continue; }
    const description = paragraphs.filter((_, at) => at !== index).join("\n\n").trim();
    db.upsertEntity({ id: item.id, kind: item.kind, description, metadata: mergePmMetadata(item.metadata, { source }) ?? null });
    recovered.push(refOf(item));
  }
  return { recovered };
}

const PRIORITY_TO_LEVEL: Record<string, string> = { critical: "p1", high: "p2", medium: "p3", low: "p4" };

/**
 * Propose every open Priorities subject as a topic in the Inbox. Nothing
 * changes until the user validates each proposal; the original task then leaves
 * Priorities and stays attached to the new item. The proposed type only reads
 * the row's structured fields, never its wording: the user confirms it.
 */
export function migratePriorities(db: WorkMemoryDatabase, options: { dryRun?: boolean; matches?: Record<string, string> } = {}) {
  // The agent's matches: a Priorities row (task id) that is the same subject as an existing topic.
  const matched = new Map<string, EntityRecord>();
  for (const [taskId, target] of Object.entries(options.matches ?? {})) {
    const [kind, ...rest] = String(target).split(":");
    const entity = isPmItemKind(kind) ? db.getEntity(kind, rest.join(":")) : undefined;
    if (!entity) throw new Error(`Match for ${taskId}: ${String(target)} is not an existing topic (topic:…).`);
    matched.set(String(taskId), entity);
  }
  const rows: Array<Record<string, any>> = [];
  for (let offset = 0; ; offset += 100) {
    const page = listPriorities(db, { scope: "portfolio", view: "active", limit: 100, offset, sortBy: "manual" }) as { items: Array<Record<string, any>>; nextOffset: number | null };
    rows.push(...page.items);
    if (page.nextOffset === null) break;
  }
  const people = db.listEntities("person");
  const proposals: Array<{ taskId: string; title: string; proposal: TopicProposalInput; inboxId?: string; created?: boolean; updated?: boolean; error?: string }> = [];
  const ranks: Record<string, number> = {};
  for (const row of rows) {
    if (row.itemType !== "subject" || row.status === "done") continue;
    const related: string[] = Array.isArray(row.relatedEntityRefs) ? row.relatedEntityRefs : [];
    const target = typeof row.entity === "string" && row.entity ? row.entity : "";
    const [targetKind, ...targetRest] = target.split(":");
    const targetEntity = target ? db.getEntity(targetKind, targetRest.join(":")) : undefined;
    // A row the agent matched with an item, or about an item with the same title, updates it. A row
    // only linked to an item is another subject: it becomes its own item, linked to it.
    const byAgent = matched.get(String(row.id));
    const existing = byAgent ?? (targetEntity && isPmItemKind(targetEntity.kind) && titleKey(targetEntity.label) === titleKey(String(row.title)) ? targetEntity : undefined);
    const level = PRIORITY_TO_LEVEL[row.priority] ?? "p3";
    const requester = row.requester ? people.find((person) => person.label.trim().toLowerCase() === String(row.requester).trim().toLowerCase()) : undefined;
    const at = ({ discovery: "study", technical_study: "solution", implementation: "delivery", validation: "follow_up" } as const)[String(row.workType)];
    const due = row.deadlineKind === "exact" && row.deadline ? String(row.deadline).slice(0, 10)
      : row.deadlineKind === "approximate" && row.deadlineQuarter && row.deadlineYear ? `${row.deadlineYear}-${row.deadlineQuarter}` : undefined;
    const text = [row.body, row.url ? `Link: ${row.url}` : "", row.nextAction ? `Next action: ${row.nextAction}` : ""].filter(Boolean).join("\n\n");
    let source: string | undefined;
    try { source = pmSourceUrl(row.sourceUrl); } catch { source = undefined; }
    const relations = [
      ...(targetEntity && !(existing && refOf(existing) === target) && targetKind !== "product" ? [{ type: ["project", "initiative"].includes(targetKind) ? "contributes_to" : "related_to", target }] : []),
      ...related.filter((ref) => ref !== target && db.getEntity(ref.split(":")[0], ref.split(":").slice(1).join(":"))).map((ref) => ({ type: "related_to", target: ref }))
    ];
    const quarter = due ? pmQuarterOf(pmDueDay(due)!) : undefined;
    const proposal: TopicProposalInput = {
      label: existing ? existing.label : String(row.title).slice(0, 300),
      ...(existing ? { existing: refOf(existing) } : {}),
      ...(text && !existing ? { problem: text } : {}),
      ...(source && !(existing && pmOf(existing).source) ? { source } : {}),
      ...(at && !existing ? { at } : {}),
      level,
      ...(quarter ? { quarter, rank: (ranks[quarter] = (ranks[quarter] ?? -1) + 1), due } : {}),
      ...(requester ? { facts: { askedBy: [refOf(requester)] } } : row.requester ? { requesterText: String(row.requester) } : {}),
      ...(target.startsWith("product:") ? { product: target } : row.productId && db.getEntity("product", row.productId) ? { product: `product:${row.productId}` } : {}),
      relations,
      reason: existing
        ? `${byAgent ? `The agent matched the Priorities row “${String(row.title)}” (${row.priority}) with this item` : `The Priorities row “${String(row.title)}” (${row.priority}) has the same title as this item`}: its priority, quarter and deadline replace the item's.`
        : `Moved from Priorities (${row.priority}${row.workType && row.workType !== "unspecified" ? `, work type ${row.workType}` : ""}), planned in its deadline's quarter when it has one.`,
      sourceTaskId: String(row.id),
      rowTitle: String(row.title).slice(0, 300)
    };
    if (options.dryRun) { proposals.push({ taskId: String(row.id), title: String(row.title), proposal }); continue; }
    try {
      const result = proposeTopic(db, proposal);
      proposals.push({ taskId: String(row.id), title: String(row.title), proposal, inboxId: result.item.id, created: result.created, ...(result.updated ? { updated: true } : {}) });
    } catch (error) {
      proposals.push({ taskId: String(row.id), title: String(row.title), proposal, error: error instanceof Error ? error.message : String(error) });
    }
  }
  const tasks = rows.filter((row) => row.itemType === "task" && row.status !== "done").length;
  return {
    dryRun: Boolean(options.dryRun),
    proposed: proposals.filter((entry) => entry.created).length,
    existing: proposals.filter((entry) => entry.proposal.existing).length,
    alreadyProposed: proposals.filter((entry) => entry.inboxId && !entry.created).length,
    failed: proposals.filter((entry) => entry.error).length,
    keptAsTasks: tasks,
    proposals
  };
}
