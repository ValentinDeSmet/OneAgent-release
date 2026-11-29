import {
  BUILT_IN_PM_WORKFLOWS,
  normalizePmWorkflow,
  pmWorkflowId,
  pmWorkflowPosition,
  type EntityRecord,
  type PmMetadata,
  type PmProblemSnapshot,
  type PmWorkflow
} from "../../shared/src/index.ts";
import type { WorkMemoryDatabase } from "../../storage/src/index.ts";

/**
 * Workflow templates are stored in ui_state next to the saved priority views,
 * so they live in the memory database and follow its backups. Built-ins are
 * code; editing one stores an override that "reset" removes.
 */
export const PM_WORKFLOWS_UI_KEY = "pmWorkflows";
const EVIDENCE_KINDS = new Set(["insight", "feature_request", "decision", "question", "risk", "concept"]);
const SOLUTION_KINDS = new Set(["feature", "project", "initiative"]);

interface Store { version: 1; items: PmWorkflow[] }

function store(db: WorkMemoryDatabase): Store {
  const value = db.getUiState<Store>(PM_WORKFLOWS_UI_KEY) ?? { version: 1, items: [] };
  if (value.version !== 1 || !Array.isArray(value.items) || value.items.length > 100) throw new Error("Stored workflows are invalid; they were not replaced.");
  return value;
}

const builtIn = (id: string) => BUILT_IN_PM_WORKFLOWS.find((workflow) => workflow.id === id);

function problems(db: WorkMemoryDatabase): EntityRecord[] {
  return db.listEntities("problem");
}

const pmOf = (entity: EntityRecord): Partial<PmMetadata> =>
  entity.metadata?.pm && typeof entity.metadata.pm === "object" && !Array.isArray(entity.metadata.pm) ? entity.metadata.pm as Partial<PmMetadata> : {};

export function listPmWorkflows(db: WorkMemoryDatabase): Array<PmWorkflow & { usedBy: number }> {
  const stored = store(db).items;
  const usage = new Map<string, number>();
  for (const problem of problems(db)) {
    const id = pmOf(problem).workflow;
    if (id && pmOf(problem).state !== "closed") usage.set(id, (usage.get(id) ?? 0) + 1);
  }
  const effective = [
    ...BUILT_IN_PM_WORKFLOWS.map((workflow) => {
      const override = stored.find((item) => item.id === workflow.id);
      return override ? { ...override, builtIn: true, modified: true } : { ...workflow, builtIn: true, modified: false };
    }),
    ...stored.filter((item) => !builtIn(item.id)).map((item) => ({ ...item, builtIn: false, modified: false }))
  ];
  return effective.map((workflow) => ({ ...workflow, usedBy: usage.get(workflow.id) ?? 0 }));
}

export function getPmWorkflow(db: WorkMemoryDatabase, id: string): PmWorkflow | undefined {
  return listPmWorkflows(db).find((workflow) => workflow.id === id);
}

/** Problems still open at a step a new definition would remove. */
function stranded(db: WorkMemoryDatabase, workflow: PmWorkflow): string[] {
  const steps = new Set(workflow.steps.map((step) => step.id));
  return problems(db).filter((problem) => {
    const pm = pmOf(problem);
    return pm.workflow === workflow.id && pm.state !== "closed" && pm.step && !steps.has(pm.step);
  }).map((problem) => `problem:${problem.id}`);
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
    if (blocked.length) throw new Error(`${blocked.length} open problem(s) sit at a step this change removes (${blocked.slice(0, 5).join(", ")}). Move them to another step first.`);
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
      const used = problems(db).filter((problem) => pmOf(problem).workflow === id && pmOf(problem).state !== "closed");
      if (used.length) throw new Error(`${used.length} open problem(s) follow this workflow. Move them to another workflow first.`);
    } else {
      const blocked = stranded(db, original!);
      if (blocked.length) throw new Error(`${blocked.length} open problem(s) sit at a step the original workflow does not have (${blocked.slice(0, 5).join(", ")}). Move them first.`);
    }
    db.setUiState(PM_WORKFLOWS_UI_KEY, { version: 1, items: current.items.filter((item) => item.id !== id) });
    return mode === "delete" ? { deleted: id } : { reset: id };
  });
}

/** Evidence, solutions and discoveries of a problem, read from the memory. */
export function pmProblemSnapshot(db: WorkMemoryDatabase, problem: EntityRecord): PmProblemSnapshot & { discoveryRefs: string[] } {
  const relations = db.listEntityRelations({ kind: "problem", id: problem.id });
  const other = (relation: (typeof relations)[number]) => relation.sourceKind === "problem" && relation.sourceId === problem.id
    ? { kind: relation.targetKind, id: relation.targetId }
    : { kind: relation.sourceKind, id: relation.sourceId };
  const evidence = new Set<string>(), solutions = new Set<string>(), discoveries = new Map<string, { phase?: string; outcome?: string }>();
  for (const relation of relations) {
    const ref = other(relation), key = `${ref.kind}:${ref.id}`;
    if (EVIDENCE_KINDS.has(ref.kind)) evidence.add(key);
    else if (SOLUTION_KINDS.has(ref.kind)) solutions.add(key);
    else if (ref.kind === "discovery" && !discoveries.has(key)) {
      const discovery = db.getEntity("discovery", ref.id)?.metadata?.discovery as { phase?: string; outcome?: string } | undefined;
      discoveries.set(key, { phase: discovery?.phase ?? "framing", ...(discovery?.outcome ? { outcome: discovery.outcome } : {}) });
    }
  }
  for (const capture of db.listCapturesForEntity("problem", problem.id)) evidence.add(`capture:${capture.id}`);
  return {
    description: problem.description,
    pm: pmOf(problem),
    evidenceCount: evidence.size,
    solutionCount: solutions.size,
    discoveries: [...discoveries.values()],
    discoveryRefs: [...discoveries.keys()]
  };
}

/** The agent's view of a problem in its workflow: current step, instructions, criteria and next step. */
export function pmProblemWorkflowStatus(db: WorkMemoryDatabase, problem: EntityRecord) {
  const snapshot = pmProblemSnapshot(db, problem);
  const pm = snapshot.pm;
  const workflow = pm.workflow ? getPmWorkflow(db, pm.workflow) : undefined;
  const position = pmWorkflowPosition(workflow, pm.step, snapshot);
  return {
    problem: `problem:${problem.id}`,
    label: problem.label,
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
      criteria: position.criteria,
      automaticCriteriaMet: position.automaticCriteriaMet
    } : null,
    discoveries: snapshot.discoveryRefs.map((ref, index) => ({ ref, ...snapshot.discoveries[index] })),
    evidenceCount: snapshot.evidenceCount,
    solutionCount: snapshot.solutionCount,
    ...(position ? {} : { choices: listPmWorkflows(db).map((item) => ({ id: item.id, label: item.label, whenToUse: item.whenToUse ?? "" })) })
  };
}

/**
 * Apply workflow rules to a product-field change on a problem: choosing a
 * workflow starts at its first step, the state follows the step, and a manual
 * state change is refused while a workflow drives it (closing stays allowed).
 */
export function applyPmWorkflowChange(db: WorkMemoryDatabase, previous: Partial<PmMetadata>, change: Record<string, unknown>): Record<string, unknown> {
  const next = { ...change };
  const touchesWorkflow = "workflow" in change || "step" in change;
  if (change.workflow === null || change.workflow === "") {
    next.step = null;
    return next;
  }
  const workflowId = typeof change.workflow === "string" ? change.workflow : previous.workflow;
  if (!touchesWorkflow) {
    if (workflowId && typeof change.state === "string" && change.state !== "closed") {
      throw new Error(`This problem follows the ${workflowId} workflow: move its step instead of setting the state.`);
    }
    return next;
  }
  if (!workflowId) throw new Error("Choose a workflow before setting a step.");
  const workflow = getPmWorkflow(db, workflowId);
  if (!workflow) throw new Error(`Unknown workflow: ${workflowId}. Use workflow list to see the choices.`);
  const sameWorkflow = workflowId === previous.workflow;
  const stepId = typeof change.step === "string" ? change.step : sameWorkflow && previous.step ? previous.step : workflow.steps[0].id;
  const step = workflow.steps.find((candidate) => candidate.id === stepId);
  if (!step) throw new Error(`Workflow ${workflow.id} has no step ${stepId}. Steps: ${workflow.steps.map((candidate) => candidate.id).join(", ")}.`);
  next.workflow = workflow.id;
  next.step = step.id;
  if (change.state === "closed") return next;
  next.state = step.state;
  next.closure = null;
  return next;
}
