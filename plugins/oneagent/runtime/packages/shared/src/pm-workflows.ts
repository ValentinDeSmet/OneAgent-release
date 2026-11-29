import { PM_PROBLEM_STATES, type PmMetadata, type PmProblemState } from "./taxonomy.ts";

/**
 * Product workflows: the path a problem follows once it is qualified. A
 * workflow is an ordered list of steps; each step maps to a problem state, says
 * who acts, what the agent should do and which criteria let it move on. The
 * user picks the workflow while qualifying a problem (full with discovery,
 * direct delivery, fast track, or one of their own) and the problem state
 * follows its current step. Closing (solved, refused…) is not a step: it can
 * happen at any step and is recorded as a closure.
 */

export const PM_STEP_ACTORS = ["you", "agent", "oneagent", "wait", "external"] as const;
export type PmStepActor = (typeof PM_STEP_ACTORS)[number];

/** States a step can carry: everything between "to qualify" and "closed". */
export const PM_STEP_STATES = PM_PROBLEM_STATES.filter((state) => state !== "to_qualify" && state !== "closed") as Exclude<PmProblemState, "to_qualify" | "closed">[];
export type PmStepState = (typeof PM_STEP_STATES)[number];

/** Criteria OneAgent can check by itself. Other criteria are text the user ticks off by judgment. */
export const PM_CHECKS = [
  "statement",
  "evidence",
  "discovery_linked",
  "discovery_concluded",
  "outcome_indicator",
  "outcome_target",
  "outcome_guardrails",
  "outcome_measure_at",
  "value_effort",
  "horizon",
  "solution_linked"
] as const;
export type PmCheck = (typeof PM_CHECKS)[number];

export const PM_CHECK_LABELS: Record<PmCheck, string> = {
  statement: "Problem statement and context written",
  evidence: "At least two pieces of evidence",
  discovery_linked: "A discovery addresses the problem",
  discovery_concluded: "The discovery is concluded",
  outcome_indicator: "Outcome indicator",
  outcome_target: "Baseline and target",
  outcome_guardrails: "Guardrails",
  outcome_measure_at: "Measurement dates",
  value_effort: "Value and effort assessed",
  horizon: "Placed on the roadmap (now, next or later)",
  solution_linked: "A chosen solution addresses the problem"
};

export interface PmCriterion {
  label: string;
  check?: PmCheck;
}

export interface PmWorkflowStep {
  id: string;
  label: string;
  state: PmStepState;
  actor: PmStepActor;
  description?: string;
  agentInstructions?: string;
  criteria: PmCriterion[];
}

export interface PmWorkflow {
  id: string;
  label: string;
  description?: string;
  whenToUse?: string;
  steps: PmWorkflowStep[];
  /** Set on read: a built-in template, and whether the user changed it. */
  builtIn?: boolean;
  modified?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

const check = (id: PmCheck): PmCriterion => ({ label: PM_CHECK_LABELS[id], check: id });

const QUALIFY: PmWorkflowStep = {
  id: "qualify",
  label: "Qualify",
  state: "qualifying",
  actor: "agent",
  description: "Gather the signals (requests, insights, data) and check that the problem sits in your perimeter.",
  agentInstructions: "Search the memory for related insights, requests and captures and propose linking them as evidence, each with its source and date. Say what is missing. Do not create solutions at this step.",
  criteria: [check("statement"), check("evidence")]
};
const DISCOVERY: PmWorkflowStep = {
  id: "discovery",
  label: "Problem discovery",
  state: "discovery",
  actor: "you",
  description: "Confirm the problem is real and well framed: who has it, how often, what it costs. The discovery can conclude that nothing should be done, or that the problem is a different one.",
  agentInstructions: "Help write hypotheses about the problem, not about solutions. Prepare interview guides and curate interview captures into insights linked to the discovery. When it concludes, propose the next move from its outcome: validated → Define; pivoted → reframe the problem and go back to Qualify; invalidated → close as refused; inconclusive → keep collecting; cancelled → close on hold.",
  criteria: [check("discovery_linked"), check("discovery_concluded")]
};
const DEFINE: PmWorkflowStep = {
  id: "define",
  label: "Define problem and outcome",
  state: "defined",
  actor: "you",
  description: "Write the validated problem statement and the expected outcome: indicator, baseline, target, measurement dates and guardrails.",
  agentInstructions: "Propose a statement (who, what, how often, what it costs) and an outcome grounded in the evidence. Suggest an existing KPI when one fits. The user decides.",
  criteria: [check("statement"), check("outcome_indicator"), check("outcome_target"), check("outcome_guardrails"), check("outcome_measure_at")]
};
const PRIORITIZE: PmWorkflowStep = {
  id: "prioritize",
  label: "Prioritize",
  state: "defined",
  actor: "you",
  description: "Decide now, next or later. Value and effort place the problem on the matrix.",
  agentInstructions: "Remind the user of the evidence, requesters and outcome so they can decide. Never set value, effort or horizon without their decision.",
  criteria: [check("value_effort"), check("horizon")]
};
const SOLUTION_DESIGN: PmWorkflowStep = {
  id: "solution_design",
  label: "Solution design",
  state: "solution_design",
  actor: "you",
  description: "How might we solve this problem? Compare two or three options against the outcome and guardrails, then choose one. Test a risky option on a prototype.",
  agentInstructions: "Propose options grounded in the evidence and the discovery insights, with their trade-offs against the outcome and guardrails. Never choose for the user. The chosen option becomes a feature, project or initiative that addresses the problem.",
  criteria: [{ label: "Options compared and one chosen" }, check("solution_linked")]
};
const DELIVERY: PmWorkflowStep = {
  id: "delivery",
  label: "Delivery",
  state: "delivery",
  actor: "external",
  description: "The chosen solution is specified and built in the BMAD repository: the PRD holds the detailed functional specification.",
  agentInstructions: "Prepare the BMAD brief: statement, outcome, guardrails, evidence and the chosen option. Do not write specifications in OneAgent; keep only the link and read the delivery status.",
  criteria: [{ label: "Linked stories are done" }]
};
const MEASURE: PmWorkflowStep = {
  id: "measure",
  label: "Measure the outcome",
  state: "measuring",
  actor: "wait",
  description: "Measure the indicator and the guardrails at the planned dates and compare them with the target.",
  agentInstructions: "On the measurement dates, remind the user and help record the KPI and guardrail values. Propose closing as solved, iterating, or raising a degraded guardrail.",
  criteria: [{ label: "Indicator and guardrails measured" }]
};

export const BUILT_IN_PM_WORKFLOWS: readonly PmWorkflow[] = [
  {
    id: "full",
    label: "Full, with discovery",
    description: "Discovery validates the problem first; the solution is designed only afterwards.",
    whenToUse: "The problem is uncertain: you are not sure it is real, how big it is, or who has it.",
    steps: [QUALIFY, DISCOVERY, DEFINE, PRIORITIZE, SOLUTION_DESIGN, DELIVERY, MEASURE]
  },
  {
    id: "direct_delivery",
    label: "Direct delivery",
    description: "No discovery: the problem is already proven, only the solution remains to design.",
    whenToUse: "The problem is clear and backed by evidence; the open question is how to solve it.",
    steps: [QUALIFY, DEFINE, PRIORITIZE, SOLUTION_DESIGN, DELIVERY, MEASURE]
  },
  {
    id: "fast_track",
    label: "Fast track",
    description: "Straight to delivery, then inform the requesters.",
    whenToUse: "A bug or an obvious fix: no open question and no KPI at stake.",
    steps: [
      { ...QUALIFY, description: "Confirm it is a bug or an obvious fix.", agentInstructions: "Check that nothing is uncertain and no KPI is at stake; otherwise suggest another workflow. Then prepare a direct BMAD story.", criteria: [check("statement")] },
      { ...DELIVERY, description: "A story is created directly in the BMAD repository.", criteria: [{ label: "Fix delivered" }] }
    ]
  }
];

const ID = /^[a-z][a-z0-9_-]{0,63}$/;
const TEXT_LIMIT = 2000;

function text(value: unknown, field: string, required = false, max = TEXT_LIMIT): string | undefined {
  if (value === undefined || value === null || value === "") {
    if (required) throw new Error(`Workflow ${field} is required.`);
    return undefined;
  }
  if (typeof value !== "string") throw new Error(`Workflow ${field} must be text.`);
  const trimmed = value.trim();
  if (!trimmed && required) throw new Error(`Workflow ${field} is required.`);
  if (trimmed.length > max) throw new Error(`Workflow ${field} is too long (${max} characters max).`);
  return trimmed || undefined;
}

function choice<T extends string>(value: unknown, field: string, allowed: readonly T[]): T {
  if (typeof value !== "string" || !(allowed as readonly string[]).includes(value)) {
    throw new Error(`Unknown workflow ${field}: ${String(value)}. Allowed: ${allowed.join(", ")}.`);
  }
  return value as T;
}

export function pmWorkflowId(value: string): string {
  const id = String(value || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 64).replace(/_+$/g, "");
  return /^[a-z]/.test(id) ? id : `workflow_${id || "custom"}`.slice(0, 64);
}

/** Validate a workflow definition. Unknown keys are refused so a typo never silently drops data. */
export function normalizePmWorkflow(raw: unknown): PmWorkflow {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("A workflow must be a JSON object.");
  const input = raw as Record<string, unknown>;
  for (const key of Object.keys(input)) {
    if (!["id", "label", "description", "whenToUse", "steps", "builtIn", "modified", "createdAt", "updatedAt"].includes(key)) throw new Error(`Unknown workflow field: ${key}.`);
  }
  const label = text(input.label, "label", true, 120)!;
  const id = input.id === undefined || input.id === "" ? pmWorkflowId(label) : String(input.id);
  if (!ID.test(id)) throw new Error("Workflow id must be lowercase letters, digits, - or _.");
  if (!Array.isArray(input.steps) || !input.steps.length) throw new Error("A workflow needs at least one step.");
  if (input.steps.length > 30) throw new Error("A workflow has at most 30 steps.");
  const seen = new Set<string>();
  const steps = input.steps.map((entry, index): PmWorkflowStep => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw new Error(`Step ${index + 1} must be an object.`);
    const step = entry as Record<string, unknown>;
    for (const key of Object.keys(step)) {
      if (!["id", "label", "state", "actor", "description", "agentInstructions", "criteria"].includes(key)) throw new Error(`Unknown field on step ${index + 1}: ${key}.`);
    }
    const stepLabel = text(step.label, `step ${index + 1} label`, true, 120)!;
    let stepId = step.id === undefined || step.id === "" ? pmWorkflowId(stepLabel) : String(step.id);
    if (!ID.test(stepId)) throw new Error(`Step ${index + 1} id must be lowercase letters, digits, - or _.`);
    if (step.id === undefined || step.id === "") for (let n = 2; seen.has(stepId); n += 1) stepId = `${pmWorkflowId(stepLabel)}_${n}`;
    if (seen.has(stepId)) throw new Error(`Two steps share the id ${stepId}.`);
    seen.add(stepId);
    const criteria = step.criteria === undefined ? [] : step.criteria;
    if (!Array.isArray(criteria) || criteria.length > 20) throw new Error(`Step ${stepLabel}: criteria must be a list of at most 20 items.`);
    const description = text(step.description, `step ${stepLabel} description`);
    const agentInstructions = text(step.agentInstructions, `step ${stepLabel} agent instructions`);
    return {
      id: stepId,
      label: stepLabel,
      state: choice(step.state, `step ${stepLabel} state`, PM_STEP_STATES),
      actor: choice(step.actor ?? "you", `step ${stepLabel} actor`, PM_STEP_ACTORS),
      ...(description ? { description } : {}),
      ...(agentInstructions ? { agentInstructions } : {}),
      criteria: criteria.map((item, position): PmCriterion => {
        const value = typeof item === "string" ? { label: item } : item;
        if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`Step ${stepLabel}: criterion ${position + 1} must be text or an object.`);
        const criterion = value as Record<string, unknown>;
        const checkId = criterion.check === undefined || criterion.check === null || criterion.check === "" ? undefined : choice(criterion.check, "check", PM_CHECKS);
        const criterionLabel = text(criterion.label, `criterion ${position + 1} of ${stepLabel}`, !checkId, 300) ?? PM_CHECK_LABELS[checkId!];
        return checkId ? { label: criterionLabel, check: checkId } : { label: criterionLabel };
      })
    };
  });
  const description = text(input.description, "description");
  const whenToUse = text(input.whenToUse, "when to use");
  return { id, label, ...(description ? { description } : {}), ...(whenToUse ? { whenToUse } : {}), steps };
}

/** What OneAgent knows about a problem to evaluate the automatic criteria. */
export interface PmProblemSnapshot {
  description?: string;
  pm: Partial<PmMetadata>;
  evidenceCount: number;
  solutionCount: number;
  discoveries: Array<{ phase?: string; outcome?: string }>;
}

export function evaluatePmCheck(id: PmCheck, problem: PmProblemSnapshot): boolean {
  const outcome = problem.pm.outcome ?? {};
  switch (id) {
    case "statement": return Boolean(problem.description?.trim());
    case "evidence": return problem.evidenceCount >= 2;
    case "discovery_linked": return problem.discoveries.length > 0;
    case "discovery_concluded": return problem.discoveries.some((discovery) => discovery.phase === "concluded");
    case "outcome_indicator": return Boolean(outcome.label);
    case "outcome_target": return Boolean(outcome.baseline && outcome.target);
    case "outcome_guardrails": return Boolean(outcome.guardrails?.length);
    case "outcome_measure_at": return Boolean(outcome.measureAt);
    case "value_effort": return Boolean(problem.pm.value && problem.pm.effort);
    case "horizon": return Boolean(problem.pm.horizon);
    case "solution_linked": return problem.solutionCount > 0;
  }
}

/** Where a problem stands in its workflow, with every criterion of the current step. */
export function pmWorkflowPosition(workflow: PmWorkflow | undefined, stepId: string | undefined, problem: PmProblemSnapshot) {
  if (!workflow) return undefined;
  const index = Math.max(0, workflow.steps.findIndex((step) => step.id === stepId));
  const step = workflow.steps[index];
  const criteria = step.criteria.map((criterion) => ({
    label: criterion.label,
    ...(criterion.check ? { check: criterion.check, met: evaluatePmCheck(criterion.check, problem) } : { met: null as boolean | null })
  }));
  return {
    workflow: { id: workflow.id, label: workflow.label },
    step,
    index,
    total: workflow.steps.length,
    previous: workflow.steps[index - 1] ? { id: workflow.steps[index - 1].id, label: workflow.steps[index - 1].label } : null,
    next: workflow.steps[index + 1] ? { id: workflow.steps[index + 1].id, label: workflow.steps[index + 1].label, state: workflow.steps[index + 1].state } : null,
    criteria,
    automaticCriteriaMet: criteria.every((criterion) => criterion.met !== false)
  };
}
