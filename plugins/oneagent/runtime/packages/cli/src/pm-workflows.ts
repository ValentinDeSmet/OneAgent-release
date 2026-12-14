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
  PM_WORK_ITEM_KINDS,
  isPmWorkItemKind,
  mergePmMetadata,
  normalizeEntityId,
  normalizePmWorkflow,
  pmDueDay,
  pmDueKind,
  pmQuarterFromHorizon,
  pmQuarterOf,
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
  type PmWorkItemKind
} from "../../shared/src/index.ts";
import type { TaskRecord, WorkMemoryDatabase } from "../../storage/src/index.ts";
import { isPriorityTask, listPriorities, priorityType } from "../../tasks/src/priorities.ts";
import { reviewObservation } from "../../source-intake/src/observations.ts";

/**
 * Product workflows and work items. Workflow templates are stored in ui_state,
 * so they live in the memory database and follow its backups; built-ins are
 * code and editing one stores an override that "reset" removes. A work item is
 * a problem, a request, a bug, a commitment or a dependency: it follows one workflow, sits at
 * one step and, once planned, has a quarter and a priority level (and an order
 * its order inside it).
 */
export const PM_WORKFLOWS_UI_KEY = "pmWorkflows";
export const WORK_ITEM_PROPOSAL_TYPE = "work_item_proposal";
const EVIDENCE_KINDS = new Set(["insight", "feature_request", "bug", "decision", "question", "risk", "concept"]);
const SOLUTION_KINDS = new Set(["feature", "project", "initiative"]);
const REQUESTER_RELATIONS = new Set(["requested_by", "reported_by"]);
const KIND_LABELS: Record<PmWorkItemKind, string> = { problem: "Problem", feature_request: "Request", bug: "Bug", commitment: "Commitment", dependency: "Dependency", feature: "Solution" };

interface Store { version: 1; items: PmWorkflow[] }

function store(db: WorkMemoryDatabase): Store {
  const value = db.getUiState<Store>(PM_WORKFLOWS_UI_KEY) ?? { version: 1, items: [] };
  if (value.version !== 1 || !Array.isArray(value.items) || value.items.length > 100) throw new Error("Stored workflows are invalid; they were not replaced.");
  // Workflows stored as a list of steps, or before work item kinds existed, are read as graphs for problems.
  return { version: 1, items: value.items.flatMap((item) => {
    try { return [{ ...normalizePmWorkflow({ ...item, builtIn: undefined, modified: undefined, usedBy: undefined }), ...(item.createdAt ? { createdAt: item.createdAt } : {}), ...(item.updatedAt ? { updatedAt: item.updatedAt } : {}) }]; }
    catch { return []; }
  }) };
}

const builtIn = (id: string) => BUILT_IN_PM_WORKFLOWS.find((workflow) => workflow.id === id);

export function workItems(db: WorkMemoryDatabase): EntityRecord[] {
  return PM_WORK_ITEM_KINDS.flatMap((kind) => kind === "feature" ? db.listEntities(kind).filter((feature) => isSolutionWork(db, feature)) : db.listEntities(kind));
}

/**
 * A feature is a work item (a solution) once it is worked on: it follows a workflow, a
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
  for (const item of workItems(db)) {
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
  return workItems(db).filter((item) => {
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
      const used = workItems(db).filter((item) => pmOf(item).workflow === id && isOpen(item));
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
const HOLDER_KINDS = new Set(["feature", "project", "problem", "discovery", "initiative"]);

/**
 * The products a work item belongs to: the one it is scoped to or part of, directly or through the
 * feature, project or problem that holds it (the same rule as the graph). Other linked products,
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

/** Evidence, solutions, discoveries, requesters and attached problems of a work item, read from the memory. */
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
    } else if (EVIDENCE_KINDS.has(link.kind) && item.kind === "problem") evidence.add(link.ref);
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
export const pmProblemSnapshot = pmWorkSnapshot;

/** The agent's view of a work item in its workflow: current step, instructions, criteria and next step. */
export function pmWorkItemStatus(db: WorkMemoryDatabase, item: EntityRecord) {
  const snapshot = pmWorkSnapshot(db, item);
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
    ...(position ? {} : { choices: listPmWorkflows(db).filter((choice) => pmWorkflowFits(choice, item.kind, pm.workflow)).map((choice) => ({ id: choice.id, label: choice.label, whenToUse: choice.whenToUse ?? "", default: PM_DEFAULT_WORKFLOWS[item.kind as PmWorkItemKind] === choice.id })) })
  };
}
export const pmProblemWorkflowStatus = pmWorkItemStatus;

/**
 * Apply workflow rules to a product-field change on a work item: choosing a
 * workflow starts at its first step, the state follows the step, and a manual
 * state change is refused while a workflow drives it (closing stays allowed).
 */
export function applyPmWorkflowChange(db: WorkMemoryDatabase, previous: Partial<PmMetadata>, change: Record<string, unknown>, kind: string = "problem"): Record<string, unknown> {
  const next = applyPmWorkflowRules(db, previous, change, kind);
  // Entering another phase records the day: boards show how long an item stays in a phase.
  if (typeof next.state === "string" && next.state !== (previous.state ?? "to_qualify")) next.stateSince = new Date().toISOString().slice(0, 10);
  return next;
}

function applyPmWorkflowRules(db: WorkMemoryDatabase, previous: Partial<PmMetadata>, change: Record<string, unknown>, kind: string): Record<string, unknown> {
  const next = { ...change };
  const touchesWorkflow = "workflow" in change || "step" in change;
  if (change.workflow === null || change.workflow === "") {
    next.step = null;
    return next;
  }
  const workflowId = typeof change.workflow === "string" ? change.workflow : previous.workflow;
  if (!touchesWorkflow) {
    if (workflowId && typeof change.state === "string" && change.state !== "closed") {
      throw new Error(`This item follows the ${workflowId} workflow: move its step instead of setting the state.`);
    }
    return next;
  }
  if (!workflowId) throw new Error("Choose a workflow before setting a step.");
  const workflow = getPmWorkflow(db, workflowId);
  if (!workflow) throw new Error(`Unknown workflow: ${workflowId}. Use workflow list to see the choices.`);
  if (!pmWorkflowFits(workflow, kind, previous.workflow)) {
    throw new Error(workflow.retired
      ? `The ${workflow.label} workflow is retired: choose another one (a bug or a small change request has its own).`
      : `The ${workflow.label} workflow does not apply to a ${kind}. It applies to: ${workflow.appliesTo.join(", ")}.`);
  }
  const sameWorkflow = workflowId === previous.workflow;
  const stepId = typeof change.step === "string" ? change.step : sameWorkflow && previous.step ? previous.step : pmFirstNode(workflow).id;
  // A step of an older built-in workflow is read as the step that replaced it.
  const step = pmResolveStep(workflow, stepId);
  if (!step) throw new Error(`Workflow ${workflow.id} has no node ${stepId}. Nodes: ${workflow.nodes.filter((candidate) => candidate.type !== "start").map((candidate) => candidate.id).join(", ")}.`);
  next.workflow = workflow.id;
  next.step = step.id;
  // Choosing a workflow takes the item on, even if it was set aside as "not my work".
  if (!sameWorkflow) next.tracked = null;
  // The path taken: going back to the last node removes it, moving on adds the node left.
  const trail = sameWorkflow ? [...(previous.trail ?? [])] : [];
  const previousStep = sameWorkflow && previous.step ? pmResolveStep(workflow, previous.step)?.id ?? previous.step : undefined;
  if (previousStep && previousStep !== step.id) {
    if (trail[trail.length - 1] === step.id) trail.pop();
    else trail.push(previousStep);
  }
  next.trail = trail.length ? trail.slice(-30) : null;
  // Reaching an end closes the item with that end's closure.
  if (step.type === "end") { next.state = "closed"; next.closure = step.closure ?? "solved"; return next; }
  if (change.state === "closed") return next;
  next.state = step.state;
  next.closure = null;
  return next;
}

/** Which product fields each kind carries, so a typo or a misplaced field fails loudly. */
export function assertPmFieldsForKind(kind: string, change: Record<string, unknown>): void {
  const given = Object.keys(change).filter((key) => change[key] !== null && change[key] !== undefined && change[key] !== "");
  // Every work item carries its expected outcome: what it will change, and how it is measured.
  const workOnly = ["state", "closure", "workflow", "step", "due", "rank", "value", "effort", "tracked", "quarter", "level", "start", "end", "ticks", "tick", "untick", "outcome", "stateSince", "source"];
  const allowed: Record<string, string[]> = {
    problem: [...workOnly, "decision", "impact"],
    feature_request: [...workOnly, "answer", "route", "sortHint"],
    bug: [...workOnly, "severity"],
    commitment: workOnly,
    dependency: workOnly,
    feature: [...workOnly, "choice", "choiceAt"]
  };
  const misplaced = given.filter((key) => !["why", "horizon"].includes(key) && !(allowed[kind] ?? []).includes(key));
  if (!misplaced.length) return;
  if (!isPmWorkItemKind(kind)) throw new Error(`Only a work item (problem, solution, request, bug, commitment or dependency) carries ${misplaced.join(", ")}; give other subjects a why or a horizon.`);
  throw new Error(`A ${KIND_LABELS[kind]?.toLowerCase() ?? kind} does not carry ${misplaced.join(", ")}.`);
}

/**
 * Older now/next/later horizons become quarters when an item is written, and
 * tick/untick add or remove a judged criterion of the current step.
 */
function plannedChange(entity: EntityRecord, change: Record<string, unknown>, day: string): Record<string, unknown> {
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
  if (next.tick !== undefined || next.untick !== undefined) {
    const stepId = String(next.step ?? pm.step ?? "");
    if (!stepId) throw new Error("Choose a workflow before ticking a criterion of its current step.");
    const ticks: Record<string, string[]> = { ...(pm.ticks ?? {}) };
    const labels = new Set(ticks[stepId] ?? []);
    if (typeof next.tick === "string" && next.tick.trim()) labels.add(next.tick.trim());
    if (typeof next.untick === "string") labels.delete(next.untick.trim());
    ticks[stepId] = [...labels];
    next.ticks = ticks;
    delete next.tick; delete next.untick;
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

/** Validate and apply a product-field change to an existing entity, with the workflow rules. */
export function updateWorkItemFields(db: WorkMemoryDatabase, entity: EntityRecord, change: Record<string, unknown>, day = today()): EntityRecord {
  assertPmFieldsForKind(entity.kind, change);
  change = isPmWorkItemKind(entity.kind) ? plannedChange(entity, change, day) : change;
  const ruled = isPmWorkItemKind(entity.kind) ? applyPmWorkflowChange(db, pmOf(entity), change, entity.kind) : change;
  const metadata = mergePmMetadata(entity.metadata, ruled);
  return db.upsertEntity({ id: entity.id, kind: entity.kind, metadata: metadata ?? null });
}

export interface SolutionChoiceInput { ref: string; choice: string; quarter?: string | null; level?: string | null }

/**
 * Record the decision on a problem: for each of its solutions, go (with its quarter and
 * priority), study it first, later, or drop. Each solution moves to the step that follows
 * from it; the problem keeps the day and the reason, then waits for its chosen solutions.
 */
export function decideProblem(db: WorkMemoryDatabase, problemRef: string, raw: unknown, day = today()) {
  const [kind, ...rest] = String(problemRef || "").split(":");
  if (kind !== "problem" || !rest.length) throw new Error("Give the problem to decide on: problem:<id>.");
  const problem = db.getEntity("problem", rest.join(":"));
  if (!problem) throw new Error(`Problem does not exist: ${problemRef}`);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Give the decision as { choices: [{ ref, choice, quarter?, level? }], reason? }.");
  const input = raw as { choices?: unknown; reason?: unknown };
  if (!Array.isArray(input.choices) || !input.choices.length) throw new Error("A decision needs at least one solution and its choice (go, study, later or drop).");
  const reason = typeof input.reason === "string" ? input.reason.trim().slice(0, 2000) : "";
  const linked = new Set(neighbours(db, problem).filter((link) => link.kind === "feature").map((link) => link.ref));
  const choices = (input.choices as SolutionChoiceInput[]).map((entry, index) => {
    if (!entry || typeof entry !== "object") throw new Error(`Choice ${index + 1} must be { ref, choice }.`);
    const ref = String(entry.ref || "");
    if (!linked.has(ref)) throw new Error(`${ref || "Choice " + (index + 1)} is not a solution of this problem: link it first.`);
    if (!["go", "study", "later", "drop"].includes(String(entry.choice))) throw new Error(`Unknown choice for ${ref}: ${String(entry.choice)}. Use go, study, later or drop.`);
    return { ref, choice: entry.choice as "go" | "study" | "later" | "drop", quarter: entry.quarter ?? undefined, level: entry.level ?? undefined };
  });
  if (new Set(choices.map((choice) => choice.ref)).size !== choices.length) throw new Error("Each solution is decided once.");
  {
    const results = choices.map((entry) => {
      const solution = db.getEntity("feature", entry.ref.slice("feature:".length))!;
      const pm = pmOf(solution);
      const workflow = getPmWorkflow(db, pm.workflow && pm.workflow !== "" ? pm.workflow : PM_DEFAULT_WORKFLOWS.feature);
      const target = { go: "planned", study: "study", later: "later", drop: "dropped" }[entry.choice];
      const change: Record<string, unknown> = { choice: entry.choice, choiceAt: day };
      if (workflow) {
        change.workflow = workflow.id;
        // Only move a solution its workflow can take there: a custom workflow keeps its step.
        if (workflow.nodes.some((node) => node.id === target)) change.step = target;
      }
      if (entry.choice === "go") {
        if (entry.quarter !== undefined) change.quarter = entry.quarter;
        if (entry.level !== undefined) change.level = entry.level;
      } else if (entry.choice === "study" && entry.level !== undefined) change.level = entry.level;
      const updated = updateWorkItemFields(db, solution, change, day);
      const after = pmOf(updated);
      return { ref: entry.ref, label: updated.label, choice: entry.choice, step: after.step ?? null, state: after.state ?? null, ...(after.quarter ? { quarter: after.quarter } : {}), ...(after.level ? { level: after.level } : {}) };
    });
    const ppm = pmOf(problem);
    const change: Record<string, unknown> = { decision: { at: day, ...(reason ? { reason } : {}) } };
    const workflow = ppm.workflow ? getPmWorkflow(db, ppm.workflow) : undefined;
    const current = workflow ? pmResolveStep(workflow, ppm.step) : undefined;
    // Deciding moves the problem on to wait for its solutions, from any step before it.
    if (workflow && workflow.nodes.some((node) => node.id === "being_solved") && ppm.state !== "closed" && current?.id !== "being_solved") change.step = "being_solved";
    const updated = updateWorkItemFields(db, problem, change, day);
    const requesters = pmWorkSnapshot(db, updated).requesterRefs;
    return { problem: problemRef, decision: pmOf(updated).decision, step: pmOf(updated).step ?? null, solutions: results, requesters };
  }
}

/**
 * The product fields an item keeps when its type changes: the roadmap position,
 * deadline, value, effort and why always; the fields of the new type only when
 * it carries them. It starts at the first step of the new type's default workflow.
 */
export function retypedPm(db: WorkMemoryDatabase, pm: Partial<PmMetadata>, kind: PmWorkItemKind): Record<string, unknown> | undefined {
  const keep: Record<string, unknown> = {};
  for (const key of ["why", "horizon", "quarter", "level", "rank", "start", "end", "due", "value", "effort", "source"] as const) if (pm[key] !== undefined) keep[key] = pm[key];
  if (kind === "bug" && pm.severity) keep.severity = pm.severity;
  if (kind === "feature_request") { if (pm.answer) keep.answer = pm.answer; if (pm.route) keep.route = pm.route; }
  if (pm.outcome) keep.outcome = pm.outcome;
  const workflow = getPmWorkflow(db, PM_DEFAULT_WORKFLOWS[kind]);
  if (workflow) { const first = pmFirstNode(workflow); Object.assign(keep, { workflow: workflow.id, step: first.id, state: first.state ?? "qualifying" }); }
  return mergePmMetadata(undefined, keep)?.pm as Record<string, unknown> | undefined;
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
 * The read model of the Product space: every work item with its step, who acts
 * next, its roadmap position and deadline, plus the user's open tasks. Items
 * waiting on the user are flagged with the reasons, and `order` is the order the
 * agent follows to answer "what should I work on next?".
 */
export function listWork(db: WorkMemoryDatabase, options: WorkListOptions = {}) {
  const day = options.today ?? today();
  if (options.kind && !isPmWorkItemKind(options.kind)) throw new Error(`Unknown work item kind: ${options.kind}. Use problem, feature_request, bug, commitment or dependency.`);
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
  const items = workItems(db)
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
      const reasons: string[] = [];
      // Without a workflow the item was never taken on: it waits in "To triage", not on the user.
      const triage = !closed && !pm.workflow;
      if (!closed && !triage) {
        if (!workflow) reasons.push("Its workflow no longer exists: choose another one");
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
        typeLabel: KIND_LABELS[item.kind as PmWorkItemKind],
        label: item.label,
        ...(item.description ? { description: item.description.slice(0, 4000) } : {}),
        state: pm.state ?? "to_qualify",
        ...(pm.closure ? { closure: pm.closure } : {}),
        ...(pm.why ? { why: pm.why } : {}),
        ...(quarter ? { quarter } : {}),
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
        ...(item.kind === "problem" && snapshot.solutions?.length ? { solutionsProgress: solutionsProgress(snapshot.solutions) } : {}),
        ...(pm.source ? { source: pm.source } : {}),
        ...(extra?.fields ?? {}),
        overdue,
        dueSoon,
        plannedAfterDue,
        workflow: workflow ? { id: workflow.id, label: workflow.label } : null,
        step: position ? { id: position.step.id, type: position.node.type, label: position.step.label, actor: position.step.actor, state: position.step.state, index: position.index + 1, total: position.total } : null,
        next: position?.next ?? null,
        criteria: position ? { met: position.criteria.filter((criterion) => criterion.met === true).length, missing: position.criteria.filter((criterion) => criterion.met === false).length, judged: position.criteria.filter((criterion) => criterion.met === null).length } : null,
        // The product it belongs to (yours when its focus level is primary), and the others it concerns.
        products: snapshot.productRefs.map((ref) => ({ ref, label: label(ref), mine: entities.get(ref)?.focusLevel === "primary" })),
        otherProducts: snapshot.otherProductRefs.map((ref) => ({ ref, label: label(ref), mine: entities.get(ref)?.focusLevel === "primary" })),
        requesters: snapshot.requesterRefs.map((ref) => ({ ref, label: label(ref) })),
        problems: snapshot.problemRefs.map((ref, index) => ({ ref, label: label(ref), state: snapshot.problems![index].state })),
        evidenceCount: snapshot.evidenceCount,
        // The page also shows items the memory graph leaves out (not tied to a product).
        pm,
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
  const attached = new Set(links.map((link) => link.taskId).filter((id) => [...(taskTargets.get(id) ?? [])].some((ref) => isPmWorkItemKind(ref.split(":")[0]))));
  const looseTasks = tasks.filter((task) => !attached.has(task.id) && task.tracking?.inPriorities !== true).map(taskView);
  const shown = options.waitingOnMe ? sorted.filter((item) => item.waitingOnMe) : sorted;
  return {
    today: day,
    currentQuarter: current,
    // The effort points the user plans per quarter (low 1, medium 2, high 3, very high 5).
    capacity: roadmapCapacity(db),
    items: shown,
    order: shown.filter((item) => item.state !== "closed" && !item.triage).map((item) => item.ref),
    tasks: looseTasks,
    counts: {
      open: items.filter((item) => item.state !== "closed").length,
      waitingOnMe: items.filter((item) => item.waitingOnMe).length,
      overdue: items.filter((item) => item.overdue).length,
      toTriage: items.filter((item) => item.triage).length,
      withoutWorkflow: items.filter((item) => item.triage).length,
      unprioritized: items.filter((item) => item.state !== "closed" && !item.triage && !item.quarter && !(item.kind === "feature_request" && item.route !== "small_change")).length,
      plannedAfterDue: items.filter((item) => item.plannedAfterDue).length,
      // Subjects still in the old Priorities list, as the move takes them: those waiting for the
      // user's check in the Inbox, and those whose proposal was refused, are counted apart.
      ...priorityCounts(db, tasks, links)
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
    const others = [...workItems(db), ...[...SOLUTION_KINDS].flatMap((kind) => db.listEntities(kind))]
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

export interface WorkItemProposalInput {
  kind: string;
  label: string;
  description?: string;
  verbatim?: string;
  why?: string;
  workflow?: string;
  step?: string;
  horizon?: string;
  quarter?: string;
  level?: string;
  rank?: number;
  due?: string;
  severity?: string;
  requester?: string;
  requesterText?: string;
  product?: string;
  /** Where it comes from: an https link such as the row of a shared sheet. */
  source?: string;
  /** Entities that inform the item: insights, requests, captures' entities. */
  evidence?: string[];
  /** Other links from the item: {type, target}. */
  relations?: Array<{ type: string; target: string }>;
  reason?: string;
  captureId?: string;
  /** Set by the Priorities migration: the task the item replaces. */
  sourceTaskId?: string;
  /** Set by the Priorities migration: the row's title as written (an update keeps the item's). */
  rowTitle?: string;
  /** Tasks to attach to the new item once created. */
  taskIds?: string[];
  /** An existing work item to take on instead of creating one (kind:id). */
  existing?: string;
  /** Who asked, by name or kind:id: people met in the same document may not exist yet; they are found or created when accepted. */
  requesters?: string[];
  /** A problem's possible solutions, from the same document: created with it, at Candidate, addressing it. */
  solutions?: Array<{ label: string; description?: string }>;
}

const PROPOSAL_FIELDS = ["kind", "label", "description", "verbatim", "why", "workflow", "step", "horizon", "quarter", "level", "rank", "due", "severity", "requester", "requesterText", "product", "source", "evidence", "relations", "reason", "captureId", "sourceTaskId", "rowTitle", "taskIds", "existing", "requesters", "solutions"];
const RELATION_TYPES = new Set(["informs", "addresses", "implements", "requested_by", "reported_by", "owned_by", "scoped_to", "related_to", "contributes_to", "impacts", "depends_on", "blocks", "supports"]);

function checkRef(db: WorkMemoryDatabase, value: unknown, field: string, kinds?: string[]): string {
  const text = String(value ?? "").trim();
  const [kind, ...rest] = text.split(":");
  if (!kind || !rest.length) throw new Error(`Invalid ${field}: ${text || "empty"}. Expected kind:id.`);
  if (kinds && !kinds.includes(kind)) throw new Error(`${field} must be one of: ${kinds.join(", ")}.`);
  if (!db.getEntity(kind, rest.join(":"))) throw new Error(`${field} does not exist: ${text}`);
  return text;
}

/** Validate a proposal; overrides from the person reviewing it win over the agent's proposal. */
export function normalizeWorkItemProposal(db: WorkMemoryDatabase, raw: unknown): WorkItemProposalInput {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("A work item proposal must be a JSON object.");
  const input = raw as Record<string, unknown>;
  for (const key of Object.keys(input)) if (!PROPOSAL_FIELDS.includes(key)) throw new Error(`Unknown work item field: ${key}.`);
  let existingEntity: EntityRecord | undefined;
  if (input.existing !== undefined && input.existing !== null && input.existing !== "") {
    const ref = checkRef(db, input.existing, "existing", [...PM_WORK_ITEM_KINDS]);
    const [existingKind, ...rest] = ref.split(":");
    existingEntity = db.getEntity(existingKind, rest.join(":"));
    if (input.kind !== undefined && input.kind !== existingKind) throw new Error(`The existing item is a ${existingKind}: change its type first.`);
  }
  const kind = String(existingEntity?.kind ?? input.kind ?? "");
  if (!isPmWorkItemKind(kind)) throw new Error("kind must be problem, feature_request, bug, commitment or dependency.");
  const label = String(input.label ?? existingEntity?.label ?? "").trim();
  if (!label || label.length > 300) throw new Error("A work item needs a title of at most 300 characters.");
  const text = (value: unknown, field: string, max = 4000) => {
    if (value === undefined || value === null || value === "") return undefined;
    if (typeof value !== "string" || value.length > max) throw new Error(`Invalid ${field}.`);
    return value.trim() || undefined;
  };
  const workflowId = text(input.workflow, "workflow", 64) ?? (existingEntity ? pmOf(existingEntity).workflow : undefined) ?? PM_DEFAULT_WORKFLOWS[kind];
  const workflow = getPmWorkflow(db, workflowId);
  if (!workflow || !pmWorkflowFits(workflow, kind, existingEntity ? pmOf(existingEntity).workflow : undefined)) throw new Error(`The workflow ${workflowId} cannot be used for a ${KIND_LABELS[kind].toLowerCase()}.`);
  const step = text(input.step, "step", 64);
  if (step && !workflow.nodes.some((candidate) => candidate.id === step && candidate.type !== "start" && candidate.type !== "end")) throw new Error(`Workflow ${workflow.id} has no step ${step}.`);
  // Field values go through the same validation as an edit.
  mergePmMetadata(undefined, { workflow: workflow.id, ...(step ? { step } : {}), ...Object.fromEntries(["why", "horizon", "quarter", "level", "rank", "due", "severity"].filter((key) => input[key] !== undefined && input[key] !== null && input[key] !== "").map((key) => [key, input[key]])) });
  if (input.severity && kind !== "bug") throw new Error("Only a bug carries a severity.");
  const list = (value: unknown, field: string) => {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value) || value.length > 40) throw new Error(`${field} must be a list of at most 40 items.`);
    return value;
  };
  const relations = list(input.relations, "relations").map((entry) => {
    const relation = entry as Record<string, unknown>;
    const type = String(relation?.type ?? "");
    if (!RELATION_TYPES.has(type)) throw new Error(`Relation type not supported in a work item proposal: ${type}.`);
    return { type, target: checkRef(db, relation.target, "relation target") };
  });
  const taskIds = list(input.taskIds, "taskIds").map((id) => {
    const task = db.getTask(String(id));
    if (!task) throw new Error(`Task not found: ${String(id)}`);
    return task.id;
  });
  if (input.sourceTaskId !== undefined && !db.getTask(String(input.sourceTaskId))) throw new Error(`Task not found: ${String(input.sourceTaskId)}`);
  const requesters = [...new Set(list(input.requesters, "requesters").map((name) => String(name).trim()).filter(Boolean))];
  if (requesters.length > 12 || requesters.some((name) => name.length > 160)) throw new Error("requesters: at most 12 names of at most 160 characters.");
  if (input.solutions !== undefined && kind !== "problem") throw new Error("Only a problem brings solutions.");
  const solutions = list(input.solutions, "solutions").map((solution) => {
    const value: Record<string, unknown> = solution && typeof solution === "object" && !Array.isArray(solution) ? solution as Record<string, unknown> : { label: solution };
    const solutionLabel = String(value.label ?? "").trim();
    if (!solutionLabel || solutionLabel.length > 300) throw new Error("Each solution needs a label of at most 300 characters.");
    const solutionText = text(value.description, "solution description");
    return { label: solutionLabel, ...(solutionText ? { description: solutionText } : {}) };
  });
  if (solutions.length > 8) throw new Error("At most 8 solutions.");
  return {
    kind, label,
    ...(text(input.description, "description") ? { description: text(input.description, "description") } : {}),
    ...(text(input.verbatim, "verbatim") ? { verbatim: text(input.verbatim, "verbatim") } : {}),
    ...(text(input.why, "why", 2000) ? { why: text(input.why, "why", 2000) } : {}),
    workflow: workflow.id,
    ...(step ? { step } : {}),
    ...(text(input.horizon, "horizon", 10) && !input.quarter ? { quarter: pmQuarterFromHorizon(text(input.horizon, "horizon", 10), today()) } : {}),
    ...(text(input.quarter, "quarter", 10) ? { quarter: text(input.quarter, "quarter", 10) } : {}),
    ...(text(input.level, "level", 4) ? { level: text(input.level, "level", 4) } : {}),
    ...(input.rank !== undefined && input.rank !== null && input.rank !== "" ? { rank: Number(input.rank) } : {}),
    ...(text(input.due, "due", 10) ? { due: text(input.due, "due", 10) } : {}),
    ...(text(input.severity, "severity", 20) ? { severity: text(input.severity, "severity", 20) } : {}),
    ...(input.requester ? { requester: checkRef(db, input.requester, "requester", ["person", "team"]) } : {}),
    ...(text(input.requesterText, "requesterText", 300) ? { requesterText: text(input.requesterText, "requesterText", 300) } : {}),
    ...(input.product ? { product: checkRef(db, input.product, "product") } : {}),
    ...(pmSourceUrl(input.source) ? { source: pmSourceUrl(input.source) } : {}),
    evidence: list(input.evidence, "evidence").map((ref) => checkRef(db, ref, "evidence")),
    relations,
    ...(text(input.reason, "reason", 2000) ? { reason: text(input.reason, "reason", 2000) } : {}),
    ...(text(input.captureId, "captureId", 200) ? { captureId: text(input.captureId, "captureId", 200) } : {}),
    ...(input.sourceTaskId !== undefined ? { sourceTaskId: String(input.sourceTaskId) } : {}),
    ...(text(input.rowTitle, "rowTitle", 300) ? { rowTitle: text(input.rowTitle, "rowTitle", 300) } : {}),
    taskIds,
    ...(existingEntity ? { existing: refOf(existingEntity) } : {}),
    ...(requesters.length ? { requesters } : {}),
    ...(solutions.length ? { solutions } : {})
  };
}

const proposalTitle = (proposal: WorkItemProposalInput) => proposal.existing
  ? `Update the ${KIND_LABELS[proposal.kind as PmWorkItemKind].toLowerCase()}: ${proposal.label}`
  : `New ${KIND_LABELS[proposal.kind as PmWorkItemKind].toLowerCase()}: ${proposal.label}`;
function proposalBody(proposal: WorkItemProposalInput): string {
  return [
    proposal.reason ?? "",
    proposal.verbatim ? `As said: “${proposal.verbatim}”` : "",
    proposal.requester || proposal.requesterText ? `Asked by: ${proposal.requesterText ?? proposal.requester}` : "",
    `Workflow: ${proposal.workflow}${proposal.quarter ? ` · planned ${proposal.quarter}` : ""}${proposal.level ? ` · ${proposal.level.toUpperCase()}` : ""}${proposal.due ? ` · due ${proposal.due}` : ""}`
  ].filter(Boolean).join("\n");
}

/** Put a work item proposal in the Inbox. The same proposal is never filed twice. */
export function proposeWorkItem(db: WorkMemoryDatabase, raw: unknown) {
  const proposal = normalizeWorkItemProposal(db, raw);
  const key = proposal.sourceTaskId ? `task:${proposal.sourceTaskId}` : `${proposal.kind}:${normalizeEntityId(proposal.label)}:${proposal.captureId ?? ""}`;
  const id = `inbox_work_${normalizeEntityId(key).slice(0, 80)}`;
  const existing = db.getInboxItem(id);
  if (existing) {
    // A pending proposal filed again (for example by a newer migration) takes the newer shape.
    if (existing.status === "pending" && JSON.stringify(existing.payload?.proposal ?? {}) !== JSON.stringify(proposal)) {
      db.updateInboxPayload(id, { ...existing.payload, proposal: proposal as unknown as Record<string, unknown> });
      db.updateInboxText(id, proposalTitle(proposal), proposalBody(proposal));
      return { item: db.getInboxItem(id)!, created: false, updated: true };
    }
    return { item: existing, created: false };
  }
  const productId = proposal.product?.startsWith("product:") ? proposal.product.slice("product:".length) : undefined;
  db.insertInboxItem({
    id,
    type: WORK_ITEM_PROPOSAL_TYPE as InboxItem["type"],
    title: proposalTitle(proposal),
    body: proposalBody(proposal),
    status: "pending",
    ...(productId ? { productId } : {}),
    payload: { proposalKind: "work_item", schemaVersion: 1, proposal: proposal as unknown as Record<string, unknown> }
  });
  return { item: db.getInboxItem(id)!, created: true };
}

function uniqueEntityId(db: WorkMemoryDatabase, kind: string, label: string): string {
  const base = normalizeEntityId(label).slice(0, 60).replace(/-+$/g, "") || kind.replace(/_/g, "-");
  let id = base;
  for (let n = 2; db.getEntity(kind, id); n += 1) id = `${base}-${n}`;
  return id;
}

/**
 * Who asked, as entities: a kind:id that exists, else a person or a team found by
 * its name (or an alias), else a person created with that name. A person the
 * agent proposed from the same document is then accepted with it.
 */
function resolveRequesters(db: WorkMemoryDatabase, names: string[], captureId?: string): string[] {
  const fold = (value: unknown) => String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const refs: string[] = [];
  for (const name of names) {
    const [kind, ...rest] = name.split(":");
    if (rest.length && ["person", "team"].includes(kind) && db.getEntity(kind, rest.join(":"))) { refs.push(name); continue; }
    const wanted = fold(name);
    const found = ["person", "team"].flatMap((candidateKind) => db.listEntities(candidateKind)).find((entity) => fold(entity.label) === wanted || fold(entity.id) === wanted || (entity.aliases ?? []).some((alias) => fold(alias) === wanted));
    let person = found;
    if (!person) {
      const id = normalizeEntityId(name).slice(0, 60).replace(/-+$/g, "");
      person = db.getEntity("person", id) ?? db.upsertEntity({ id: id || "person", kind: "person", label: name, status: "active" });
    }
    refs.push(refOf(person));
    // The card that proposed this person from the same document is accepted with the item.
    if (captureId) {
      for (const observation of db.listObservations({ captureId, validationStatuses: ["captured", "proposed"] })) {
        const proposed = (observation.metadata as Record<string, any> | undefined)?.newEntity;
        if (proposed && ["person", "team"].includes(String(proposed.kind)) && fold(proposed.label) === fold(person.label)) {
          try { reviewObservation(db, observation.id, "accepted", "Accepted with the work item it asked for."); } catch { /* left for the user */ }
        }
      }
    }
  }
  return [...new Set(refs)];
}
const requesterRelation = (kind: string) => kind === "bug" ? "reported_by" : kind === "dependency" ? "owned_by" : "requested_by";
/** A problem's solutions from the same proposal: each at Candidate, addressing the problem. */
function createSolutions(db: WorkMemoryDatabase, proposal: WorkItemProposalInput, problemRef: string): string[] {
  return (proposal.solutions ?? []).map((solution) => createWorkItem(db, {
    kind: "feature", label: solution.label,
    ...(solution.description ? { description: solution.description } : {}),
    ...(proposal.product ? { product: proposal.product } : {}),
    ...(proposal.source ? { source: proposal.source } : {}),
    evidence: proposal.evidence ?? [],
    relations: [{ type: "addresses", target: problemRef }]
  }).item);
}

/**
 * Create a work item: the entity, its product fields at the first step of its
 * workflow (or the given step), its links and attached tasks. Used by an
 * accepted proposal and by a direct creation the user asked for.
 */
export function createWorkItem(db: WorkMemoryDatabase, raw: unknown, options: { askLabel?: string } = {}) {
  const proposal = normalizeWorkItemProposal(db, raw);
  if (proposal.existing) return takeOnWorkItem(db, proposal);
  // A problem born from someone's words keeps them as its first request: the person, the words
  // as said, and an answer owed when the problem decides (it is shown in the problem's Requests).
  const ask = proposal.kind === "problem" && proposal.verbatim && (proposal.requester || proposal.requesterText || proposal.requesters?.length) ? proposal.verbatim : undefined;
  return db.runInImmediateTransaction(() => {
    const who = [...new Set([...(proposal.requester ? [proposal.requester] : []), ...resolveRequesters(db, proposal.requesters ?? [], proposal.captureId)])];
    const id = uniqueEntityId(db, proposal.kind, proposal.label);
    const description = [proposal.description, proposal.verbatim && !ask && !proposal.description?.includes(proposal.verbatim) ? `As said: “${proposal.verbatim}”` : "", proposal.requesterText && !proposal.requester && !proposal.requesters?.length && !ask ? `Asked by: ${proposal.requesterText}` : ""].filter(Boolean).join("\n\n");
    const fields = applyPmWorkflowChange(db, {}, { workflow: proposal.workflow, ...(proposal.step ? { step: proposal.step } : {}) }, proposal.kind);
    for (const key of ["why", "quarter", "level", "rank", "due", "severity", "source"] as const) if (proposal[key] !== undefined) fields[key] = proposal[key];
    const entity = db.upsertEntity({
      id, kind: proposal.kind, label: proposal.label, status: "active",
      ...(description ? { description: description.slice(0, 4000) } : {}),
      metadata: mergePmMetadata(undefined, fields) ?? null
    });
    const ref = refOf(entity);
    const link = (sourceRef: string, targetRef: string, type: string) => {
      const [sourceKind, ...source] = sourceRef.split(":"), [targetKind, ...target] = targetRef.split(":");
      if (sourceRef === targetRef) return;
      db.upsertEntityRelation({ sourceKind, sourceId: source.join(":"), targetKind, targetId: target.join(":"), relationType: type });
    };
    for (const requester of who) link(ref, requester, requesterRelation(proposal.kind));
    if (proposal.product) link(ref, proposal.product, "scoped_to");
    for (const evidence of proposal.evidence ?? []) link(evidence, ref, "informs");
    for (const relation of proposal.relations ?? []) link(ref, relation.target, relation.type);
    let request: string | undefined;
    if (ask) {
      const label = (options.askLabel?.trim() || proposal.label).slice(0, 300);
      const requestFields = { ...applyPmWorkflowChange(db, {}, { workflow: "request", step: "wait_problem" }, "feature_request"), route: "problem" };
      const asked = db.upsertEntity({
        id: uniqueEntityId(db, "feature_request", label), kind: "feature_request", label, status: "active",
        description: [`As said: “${ask}”`, proposal.requesterText && !proposal.requester ? `Asked by: ${proposal.requesterText}` : ""].filter(Boolean).join("\n\n").slice(0, 4000),
        metadata: mergePmMetadata(undefined, requestFields) ?? null
      });
      request = refOf(asked);
      link(request, ref, "informs");
      for (const requester of who) link(request, requester, "requested_by");
      if (proposal.product) link(request, proposal.product, "scoped_to");
    }
    const solutions = createSolutions(db, proposal, ref);
    for (const taskId of [...new Set([...(proposal.taskIds ?? []), ...(proposal.sourceTaskId ? [proposal.sourceTaskId] : [])])]) {
      db.upsertTaskLink({ taskId, relationType: "about", targetKind: entity.kind, targetId: entity.id, metadata: { workItem: true } });
    }
    if (proposal.sourceTaskId) {
      // The former Priorities row leaves Priorities and stays a task attached to the item.
      const task = db.getTask(proposal.sourceTaskId)!;
      db.updateTask({ taskId: task.id, tracking: { ...task.tracking, inPriorities: false, priorityRemoved: false, migratedTo: ref } as TaskRecord["tracking"] });
    }
    return { item: ref, entity, ...(request ? { request } : {}), ...(solutions.length ? { solutions } : {}) };
  });
}

/** Attaches one of the user's tasks to a work item, keeping the task's other links. */
export function attachTaskToWorkItem(db: WorkMemoryDatabase, taskId: string, ref: string) {
  const [kind, ...rest] = String(ref || "").split(":"), id = rest.join(":");
  if (!isPmWorkItemKind(kind) || !id) throw new Error("Give a work item: problem, feature_request, bug, commitment or dependency, as kind:id.");
  if (!db.getEntity(kind, id)) throw new Error(`Entity does not exist: ${ref}`);
  const task = db.getTask(String(taskId || ""));
  if (!task) throw new Error(`Task not found: ${taskId}`);
  db.upsertTaskLink({ taskId: task.id, relationType: "about", targetKind: kind, targetId: id, metadata: { workItem: true } });
  return { task: task.id, item: `${kind}:${id}` };
}

function linkRefs(db: WorkMemoryDatabase, sourceRef: string, targetRef: string, type: string) {
  const [sourceKind, ...source] = sourceRef.split(":"), [targetKind, ...target] = targetRef.split(":");
  if (sourceRef === targetRef) return;
  db.upsertEntityRelation({ sourceKind, sourceId: source.join(":"), targetKind, targetId: target.join(":"), relationType: type });
}

/** One line of what taking on an existing item changes, as the Inbox shows it. */
export interface TakeOnChange { field: string; label: string; from?: string; to: string; action: "fill" | "replace" | "keep" | "add" }

/**
 * What accepting a proposal does to the existing item it takes on. Empty fields
 * are filled. A field already set keeps its value, except for a row moved from
 * the old Priorities page: the user's real follow-up, so its level, quarter,
 * deadline and requester replace the item's (the item's step never moves).
 */
function takeOnPlan(db: WorkMemoryDatabase, entity: EntityRecord, proposal: WorkItemProposalInput) {
  const pm = pmOf(entity), snapshot = pmWorkSnapshot(db, entity), ref = refOf(entity), kind = entity.kind;
  const wins = Boolean(proposal.sourceTaskId);
  const change: Record<string, unknown> = {}, preview: TakeOnChange[] = [], links: Array<[string, string, string]> = [];
  const name = (target: string) => { const [k, ...rest] = target.split(":"); return db.getEntity(k, rest.join(":"))?.label ?? target; };
  const field = (key: string, label: string, from: unknown, to: unknown, show: (value: string) => string = (value) => value) => {
    if (to === undefined || to === null || to === "") return false;
    const before = from === undefined || from === null || from === "" ? undefined : String(from);
    if (before === String(to)) return false;
    const action = before === undefined ? "fill" : wins ? "replace" : "keep";
    preview.push({ field: key, label, ...(before !== undefined ? { from: show(before) } : {}), to: show(String(to)), action });
    return action !== "keep";
  };
  if (!pm.workflow) {
    const workflow = getPmWorkflow(db, proposal.workflow ?? PM_DEFAULT_WORKFLOWS[kind as PmWorkItemKind]);
    const step = workflow?.nodes.find((node) => node.id === proposal.step)?.label;
    Object.assign(change, { workflow: proposal.workflow, ...(proposal.step ? { step: proposal.step } : {}) });
    preview.push({ field: "workflow", label: "Workflow", to: `${workflow?.label ?? proposal.workflow}${step ? ` · ${step}` : ""}`, action: "fill" });
  }
  if (pm.tracked === false) { change.tracked = null; preview.push({ field: "tracked", label: "In your work", from: "set aside", to: "taken on again", action: "replace" }); }
  // A document can move an item on (a study decided, a delivery done): accepting moves it.
  if (pm.workflow && proposal.step && proposal.step !== pm.step && !proposal.sourceTaskId) {
    const workflow = getPmWorkflow(db, pm.workflow);
    const from = workflow ? pmResolveStep(workflow, pm.step)?.label : pm.step, to = workflow?.nodes.find((node) => node.id === proposal.step)?.label;
    if (to) { change.step = proposal.step; preview.push({ field: "step", label: "Step", ...(from ? { from } : {}), to, action: "replace" }); }
  }
  if (field("quarter", "Planned", pm.quarter ?? pm.horizon, proposal.quarter)) Object.assign(change, { quarter: proposal.quarter, ...(proposal.rank !== undefined ? { rank: proposal.rank } : {}) });
  if (field("level", "Priority", pm.level, proposal.level, (value) => value.toUpperCase())) change.level = proposal.level;
  if (field("due", "Deadline", pm.due, proposal.due)) change.due = proposal.due;
  if (field("severity", "Severity", pm.severity, proposal.severity)) change.severity = proposal.severity;
  if (field("why", "Why", pm.why, proposal.why)) change.why = proposal.why;
  if (field("source", "Source", pm.source, proposal.source)) change.source = proposal.source;
  const requesterType = kind === "bug" ? "reported_by" : kind === "dependency" ? "owned_by" : "requested_by";
  if (proposal.requester && !snapshot.requesterRefs.includes(proposal.requester)) {
    const before = snapshot.requesterRefs.map(name).join(", ");
    const action = !before ? "fill" : wins ? "add" : "keep";
    preview.push({ field: "requester", label: kind === "dependency" ? "Owner" : kind === "bug" ? "Reported by" : "Asked by", ...(before ? { from: before } : {}), to: name(proposal.requester), action });
    if (action !== "keep") links.push([ref, proposal.requester, requesterType]);
  }
  if (proposal.product && !snapshot.productRefs.length) { preview.push({ field: "product", label: "Product", to: name(proposal.product), action: "fill" }); links.push([ref, proposal.product, "scoped_to"]); }
  const newAskers = (proposal.requesters ?? []).filter((asker) => !snapshot.requesterRefs.includes(asker));
  if (newAskers.length) preview.push({ field: "requesters", label: kind === "dependency" ? "Owner" : kind === "bug" ? "Reported by" : "Asked by", to: newAskers.map((asker) => asker.includes(":") ? name(asker) : asker).join(", "), action: "add" });
  if (proposal.solutions?.length) preview.push({ field: "solutions", label: proposal.solutions.length === 1 ? "Solution" : "Solutions", to: proposal.solutions.map((solution) => solution.label).join(", "), action: "add" });
  for (const evidence of proposal.evidence ?? []) links.push([evidence, ref, "informs"]);
  for (const relation of proposal.relations ?? []) links.push([ref, relation.target, relation.type]);
  const added = [...(proposal.evidence ?? []).map((target) => name(target)), ...(proposal.relations ?? []).map((relation) => `${relation.type.replace(/_/g, " ")} ${name(relation.target)}`)];
  if (added.length) preview.push({ field: "links", label: "Links", to: added.join(", "), action: "add" });
  const tasks = [...new Set([...(proposal.taskIds ?? []), ...(proposal.sourceTaskId ? [proposal.sourceTaskId] : [])])];
  if (tasks.length) preview.push({ field: "tasks", label: tasks.length === 1 ? "Task" : "Tasks", to: tasks.map((taskId) => db.getTask(taskId)?.title ?? taskId).join(", "), action: "add" });
  return { change, preview, links, tasks };
}

/** What accepting this proposal would change on the item it takes on (for the Inbox), or nothing for a new item. */
export function takeOnPreview(db: WorkMemoryDatabase, raw: Record<string, unknown> | undefined) {
  const target = typeof raw?.existing === "string" ? raw.existing : "";
  const [kind, ...rest] = target.split(":");
  const entity = target ? db.getEntity(kind, rest.join(":")) : undefined;
  if (!entity) return undefined;
  const pm = pmOf(entity), workflow = pm.workflow ? getPmWorkflow(db, pm.workflow) : undefined;
  const step = workflow ? pmResolveStep(workflow, pm.step)?.label : undefined;
  const products = pmWorkSnapshot(db, entity).productRefs.map((ref) => { const [k, ...rest] = ref.split(":"); return db.getEntity(k, rest.join(":"))?.label ?? ref; });
  return {
    item: { ref: refOf(entity), kind: entity.kind, label: entity.label, ...(step ? { step } : {}), ...(pm.state ? { state: pm.state } : {}), ...(products.length ? { products } : {}) },
    replaces: Boolean(raw?.sourceTaskId),
    changes: takeOnPlan(db, entity, raw as unknown as WorkItemProposalInput).preview
  };
}

/**
 * Take on an existing work item (a request, problem, bug or commitment already
 * in the memory) instead of creating one: see takeOnPlan for what changes. The
 * former Priorities task is attached.
 */
function takeOnWorkItem(db: WorkMemoryDatabase, proposal: WorkItemProposalInput) {
  return db.runInImmediateTransaction(() => {
    const [kind, ...rest] = proposal.existing!.split(":");
    const entity = db.getEntity(kind, rest.join(":"))!;
    const plan = takeOnPlan(db, entity, proposal);
    const updated = Object.keys(plan.change).length ? updateWorkItemFields(db, entity, plan.change) : entity;
    const ref = refOf(updated);
    for (const [source, target, type] of plan.links) linkRefs(db, source === refOf(entity) ? ref : source, target === refOf(entity) ? ref : target, type);
    for (const asker of resolveRequesters(db, proposal.requesters ?? [], proposal.captureId)) linkRefs(db, ref, asker, requesterRelation(updated.kind));
    const solutions = updated.kind === "problem" ? createSolutions(db, proposal, ref) : [];
    for (const taskId of plan.tasks) {
      db.upsertTaskLink({ taskId, relationType: "about", targetKind: updated.kind, targetId: updated.id, metadata: { workItem: true } });
    }
    if (proposal.sourceTaskId) {
      const task = db.getTask(proposal.sourceTaskId)!;
      db.updateTask({ taskId: task.id, tracking: { ...task.tracking, inPriorities: false, priorityRemoved: false, migratedTo: ref } as TaskRecord["tracking"] });
    }
    return { item: ref, entity: updated, existing: true, ...(solutions.length ? { solutions } : {}) };
  });
}

/**
 * Accept a work item proposal from the Inbox, with the reviewer's changes
 * (type, title…). A new type for an existing item converts it first, through
 * the retype hook the CLI provides (it also moves the item's page).
 */
export function acceptWorkItemProposal(db: WorkMemoryDatabase, item: InboxItem, overrides: Record<string, unknown> = {}, hooks: { retype?: (ref: string, kind: string) => string } = {}) {
  const asked = (item.payload?.proposal ?? {}) as Record<string, unknown>;
  // Not the same after all: the update becomes a new item, titled as the row was written.
  const asNew = overrides.asNew === true && Boolean(asked.existing);
  const proposal: Record<string, unknown> = asNew
    ? (({ existing: _existing, ...rest }) => ({ ...rest, label: String(rest.rowTitle ?? (/row “(.+?)” \(/.exec(String(rest.reason ?? ""))?.[1]) ?? rest.label) }))(asked)
    : asked;
  // Solutions unticked in the Inbox are not created.
  const solutionsOff = Array.isArray(overrides.solutionsOff) ? new Set((overrides.solutionsOff as unknown[]).map(Number)) : undefined;
  overrides = Object.fromEntries(Object.entries(overrides).filter(([key]) => key !== "asNew" && key !== "solutionsOff"));
  const merged: Record<string, unknown> = { ...proposal, ...overrides };
  if (solutionsOff && Array.isArray(merged.solutions)) merged.solutions = (merged.solutions as unknown[]).filter((_, index) => !solutionsOff.has(index));
  if (Array.isArray(merged.solutions) && !merged.solutions.length) delete merged.solutions;
  if (proposal.existing && overrides.kind && overrides.kind !== proposal.kind) {
    if (!hooks.retype) throw new Error("Changing the type of an existing item is not available here.");
    merged.existing = hooks.retype(String(proposal.existing), String(overrides.kind));
    delete merged.workflow; delete merged.step; delete merged.label;
    if (overrides.kind !== "bug") delete merged.severity;
  }
  if (proposal.existing) delete merged.label;
  // A kind change without a workflow takes the new kind's default workflow and its first step.
  if (!proposal.existing && overrides.kind && overrides.kind !== proposal.kind && !overrides.workflow) { delete merged.workflow; delete merged.step; }
  if (overrides.kind && overrides.kind !== "bug") delete merged.severity;
  if (overrides.workflow && overrides.workflow !== proposal.workflow && !overrides.step) delete merged.step;
  // Retyped from a request, the ask keeps the title it was proposed with; the problem takes the new one.
  const created = createWorkItem(db, merged, { askLabel: String(proposal.label ?? "") });
  const request = "request" in created ? created.request : undefined;
  const solutions = "solutions" in created && Array.isArray(created.solutions) ? created.solutions : undefined;
  db.updateInboxPayload(item.id, { ...item.payload, accepted: { item: created.item, at: new Date().toISOString(), ...(request ? { request } : {}), ...(solutions ? { solutions } : {}), ...(Object.keys(overrides).length ? { overrides } : {}) } });
  db.updateInboxStatus(item.id, "accepted");
  return { itemId: item.id, status: "accepted", created: created.item, ...(request ? { request } : {}), ...(solutions ? { solutions } : {}) };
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
/** The Inbox id of the proposal that moves a Priorities row (see proposeWorkItem). */
export const priorityProposalId = (taskId: string) => `inbox_work_${normalizeEntityId(`task:${taskId}`).slice(0, 80)}`;

/**
 * Work items moved from Priorities before they had a source field kept the
 * origin as a "Source: https://…" paragraph of their description. Move it into
 * the structured field (once: an item that has a source is left alone).
 */
export function recoverWorkItemSources(db: WorkMemoryDatabase): { recovered: string[] } {
  const recovered: string[] = [];
  for (const item of workItems(db)) {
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
 * Propose every open Priorities subject as a work item in the Inbox. Nothing
 * changes until the user validates each proposal; the original task then leaves
 * Priorities and stays attached to the new item. The proposed type only reads
 * the row's structured fields, never its wording: the user confirms it.
 */
export function migratePriorities(db: WorkMemoryDatabase, options: { dryRun?: boolean; matches?: Record<string, string> } = {}) {
  // The agent's matches: a Priorities row (task id) that is the same subject as an existing work item.
  const matched = new Map<string, EntityRecord>();
  for (const [taskId, target] of Object.entries(options.matches ?? {})) {
    const [kind, ...rest] = String(target).split(":");
    const entity = isPmWorkItemKind(kind) ? db.getEntity(kind, rest.join(":")) : undefined;
    if (!entity) throw new Error(`Match for ${taskId}: ${String(target)} is not an existing work item (problem, feature, feature_request, bug, commitment or dependency).`);
    matched.set(String(taskId), entity);
  }
  const rows: Array<Record<string, any>> = [];
  for (let offset = 0; ; offset += 100) {
    const page = listPriorities(db, { scope: "portfolio", view: "active", limit: 100, offset, sortBy: "manual" }) as { items: Array<Record<string, any>>; nextOffset: number | null };
    rows.push(...page.items);
    if (page.nextOffset === null) break;
  }
  const people = db.listEntities("person");
  const proposals: Array<{ taskId: string; title: string; proposal: WorkItemProposalInput; inboxId?: string; created?: boolean; updated?: boolean; error?: string }> = [];
  const ranks: Record<string, number> = {};
  for (const row of rows) {
    if (row.itemType !== "subject" || row.status === "done") continue;
    const related: string[] = Array.isArray(row.relatedEntityRefs) ? row.relatedEntityRefs : [];
    const target = typeof row.entity === "string" && row.entity ? row.entity : "";
    const [targetKind, ...targetRest] = target.split(":");
    const targetEntity = target ? db.getEntity(targetKind, targetRest.join(":")) : undefined;
    // A row about an existing request, problem, bug or commitment takes that item on: no duplicate.
    // So does a row the agent matched with an existing item (same subject, another title or language).
    const byAgent = matched.get(String(row.id));
    const existing = byAgent ?? (targetEntity && isPmWorkItemKind(targetEntity.kind) ? targetEntity : undefined);
    const kind: PmWorkItemKind = existing ? existing.kind as PmWorkItemKind
      : ["project", "initiative"].includes(targetKind) ? "commitment"
      : row.workType === "discovery" ? "problem" : related.length ? "commitment" : row.requester ? "feature_request" : "commitment";
    const level = PRIORITY_TO_LEVEL[row.priority] ?? "p3";
    const requester = row.requester ? people.find((person) => person.label.trim().toLowerCase() === String(row.requester).trim().toLowerCase()) : undefined;
    const workflow = (existing ? pmOf(existing).workflow : undefined) ?? PM_DEFAULT_WORKFLOWS[kind];
    const steps = (getPmWorkflow(db, workflow)?.nodes ?? []).filter((node) => node.type === "step");
    const stepFor: Record<string, string | undefined> = {
      discovery: steps.find((step) => step.state === "discovery")?.id,
      technical_study: steps.find((step) => step.state === "defined")?.id,
      implementation: steps.find((step) => step.state === "delivery" && !step.onlyIf)?.id,
      validation: steps.find((step) => step.state === "measuring")?.id
    };
    const due = row.deadlineKind === "exact" && row.deadline ? String(row.deadline).slice(0, 10)
      : row.deadlineKind === "approximate" && row.deadlineQuarter && row.deadlineYear ? `${row.deadlineYear}-${row.deadlineQuarter}` : undefined;
    const description = [row.body, row.url ? `Link: ${row.url}` : "", row.nextAction ? `Next action: ${row.nextAction}` : ""].filter(Boolean).join("\n\n");
    let source: string | undefined;
    try { source = pmSourceUrl(row.sourceUrl); } catch { source = undefined; }
    const relations = [
      ...(targetEntity && !(existing && refOf(existing) === target) && targetKind !== "product" ? [{ type: kind === "commitment" && ["project", "initiative"].includes(targetKind) ? "contributes_to" : "related_to", target }] : []),
      ...related.filter((ref) => ref !== target && db.getEntity(ref.split(":")[0], ref.split(":").slice(1).join(":"))).map((ref) => ({ type: "related_to", target: ref }))
    ];
    const proposal: WorkItemProposalInput = {
      kind,
      label: existing ? existing.label : String(row.title).slice(0, 300),
      ...(existing ? { existing: refOf(existing) } : {}),
      ...(description && !existing ? { description: description.slice(0, 4000) } : {}),
      ...(source && !(existing && pmOf(existing).source) ? { source } : {}),
      workflow,
      ...(stepFor[row.workType] && !(existing && pmOf(existing).workflow) ? { step: stepFor[row.workType] } : {}),
      level,
      ...(due ? { quarter: pmQuarterOf(pmDueDay(due)!) } : {}),
      ...(due ? { rank: (ranks[pmQuarterOf(pmDueDay(due)!)] = (ranks[pmQuarterOf(pmDueDay(due)!)] ?? -1) + 1) } : {}),
      ...(due ? { due } : {}),
      ...(requester ? { requester: refOf(requester) } : row.requester ? { requesterText: String(row.requester) } : {}),
      ...(target.startsWith("product:") ? { product: target } : row.productId && db.getEntity("product", row.productId) ? { product: `product:${row.productId}` } : {}),
      relations,
      reason: existing
        ? `${byAgent ? `The agent matched the Priorities row “${String(row.title)}” (${row.priority}) with this existing ${KIND_LABELS[kind].toLowerCase()}` : `The Priorities row “${String(row.title)}” (${row.priority}) is about this existing ${KIND_LABELS[kind].toLowerCase()}`}: validating updates it with the row's level, deadline and requester (planned in its deadline's quarter), which replace its own, and attaches the row as a task. Its step does not move.`
        : `Moved from Priorities (${row.priority}${row.workType && row.workType !== "unspecified" ? `, work type ${row.workType}` : ""}), planned in its deadline's quarter when it has one. Check the type before validating.`,
      sourceTaskId: String(row.id),
      rowTitle: String(row.title).slice(0, 300)
    };
    if (options.dryRun) { proposals.push({ taskId: String(row.id), title: String(row.title), proposal }); continue; }
    try {
      const result = proposeWorkItem(db, proposal);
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
