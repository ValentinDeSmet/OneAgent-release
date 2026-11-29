import { PM_PROBLEM_STATES, PM_WORK_ITEM_KINDS, type PmMetadata, type PmProblemState, type PmWorkItemKind } from "./taxonomy.ts";

/**
 * Product workflows: the path a work item follows (a problem, a request, a bug
 * or a commitment). A workflow is an ordered list of steps; each step carries
 * a phase (the problem state it maps to), says who acts, what the agent should
 * do and which criteria let it move on. A step can apply only when a check is
 * met (a request's "Deliver the small change" step only when it was routed as
 * a small change). The user picks the workflow when the item is created or
 * qualified; the item's state follows its current step. Closing (solved,
 * refused…) is not a step: it can happen at any step and is recorded as a
 * closure.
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
  "hypotheses_written",
  "discovery_concluded",
  "outcome_indicator",
  "outcome_target",
  "outcome_guardrails",
  "outcome_measure_at",
  "value_effort",
  "horizon",
  "level_set",
  "solution_linked",
  "due_set",
  "severity_set",
  "requester_linked",
  "route_chosen",
  "routed_to_problem",
  "small_change",
  "problem_closed",
  "requester_answered"
] as const;
export type PmCheck = (typeof PM_CHECKS)[number];

export const PM_CHECK_LABELS: Record<PmCheck, string> = {
  statement: "Statement and context written",
  evidence: "At least two pieces of evidence",
  discovery_linked: "A discovery addresses the problem",
  hypotheses_written: "Hypotheses about the problem written",
  discovery_concluded: "The discovery is concluded",
  outcome_indicator: "Goal indicator",
  outcome_target: "Baseline and target",
  outcome_guardrails: "Guardrails",
  outcome_measure_at: "Measurement dates",
  value_effort: "Value and effort assessed",
  horizon: "Planned for a quarter",
  level_set: "Priority level set (P1 to P4)",
  solution_linked: "A chosen solution addresses the problem",
  due_set: "Deadline known",
  severity_set: "Severity set",
  requester_linked: "Who asked is linked",
  route_chosen: "Route chosen",
  routed_to_problem: "Attached to a problem",
  small_change: "Handled as a small change",
  problem_closed: "The problem it waits for is closed",
  requester_answered: "The requester got an answer"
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
  /** The step applies only when this check is met; otherwise it is skipped. */
  onlyIf?: PmCheck;
}

export interface PmWorkflow {
  id: string;
  label: string;
  description?: string;
  whenToUse?: string;
  /** Work item kinds that can follow this workflow. */
  appliesTo: PmWorkItemKind[];
  /** Kept for the items already on it, no longer offered for new ones. */
  retired?: boolean;
  steps: PmWorkflowStep[];
  /** Set on read: a built-in template, and whether the user changed it. */
  builtIn?: boolean;
  modified?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/** The workflow a new item of each kind starts with. */
export const PM_DEFAULT_WORKFLOWS: Record<PmWorkItemKind, string> = {
  problem: "full",
  feature_request: "request",
  bug: "bug",
  commitment: "commitment"
};

const check = (id: PmCheck): PmCriterion => ({ label: PM_CHECK_LABELS[id], check: id });

const QUALIFY: PmWorkflowStep = {
  id: "qualify",
  label: "Qualify",
  state: "qualifying",
  actor: "agent",
  description: "Gather the evidence (requests, insights, data), check that the problem sits in your perimeter and decide whether it is worth investigating now.",
  agentInstructions: "Search the memory for related insights, requests and captures and propose linking them as evidence, each with its source and date. Say what is missing and whether a discovery is needed: run one only when uncertainty is high and being wrong is expensive. Do not propose solutions at this step.",
  criteria: [check("statement"), check("evidence")]
};
const DISCOVERY: PmWorkflowStep = {
  id: "discovery",
  label: "Problem discovery",
  state: "discovery",
  actor: "you",
  description: "Confirm the problem is real and well framed: who has it, how often, what it costs, how people cope today, why now, which result would prove it solved. It can conclude that nothing should be done, or that the problem is a different one.",
  agentInstructions: "Help write hypotheses about the problem, never about solutions, choose the methods (interviews, data, support tickets, field observation) and set a decision date two to six weeks ahead. Prepare interview guides and curate interview captures into insights linked to the discovery. When it concludes, propose the next move from its outcome: validated → Define; pivoted → reframe the problem and go back to Qualify; invalidated → close as refused; inconclusive → keep collecting or decide anyway; cancelled → close on hold.",
  criteria: [check("discovery_linked"), check("hypotheses_written"), check("discovery_concluded")]
};
const DEFINE: PmWorkflowStep = {
  id: "define",
  label: "Define problem and goal",
  state: "defined",
  actor: "you",
  description: "Write the validated problem statement and its goal: indicator, baseline, target, measurement dates and guardrails.",
  agentInstructions: "Propose a statement (who, what, how often, what it costs) and a goal grounded in the evidence. Suggest an existing KPI when one fits. The user decides.",
  criteria: [check("statement"), check("outcome_indicator"), check("outcome_target"), check("outcome_guardrails"), check("outcome_measure_at")]
};
const PRIORITIZE: PmWorkflowStep = {
  id: "prioritize",
  label: "Prioritize",
  state: "defined",
  actor: "you",
  description: "Assess value and effort, then plan the quarter it is worked on and set its priority level (P1 critical to P4 low).",
  agentInstructions: "Remind the user of the evidence, requesters, goal and deadline so they can decide, and show what is already planned in that quarter with its levels and effort. Never set the quarter or the level without their decision.",
  criteria: [check("value_effort"), check("horizon"), check("level_set")]
};
const SOLUTION_DESIGN: PmWorkflowStep = {
  id: "solution_design",
  label: "Solution design",
  state: "solution_design",
  actor: "external",
  description: "How might we solve this problem? The solution is designed in the BMAD repository from the problem, its goal and its evidence: options compared, the riskiest one tested on a prototype, one chosen.",
  agentInstructions: "Prepare what BMAD needs: statement, goal, guardrails, evidence and the ideas already attached as options. Do not design the solution in OneAgent; keep only the link to the chosen solution.",
  criteria: [{ label: "Options compared and one chosen" }, check("solution_linked")]
};
const DELIVERY: PmWorkflowStep = {
  id: "delivery",
  label: "Delivery",
  state: "delivery",
  actor: "external",
  description: "The chosen solution is specified and built in the BMAD repository: the PRD holds the detailed functional specification.",
  agentInstructions: "Read the linked BMAD documents and Jira keys and report their status. Never write specifications in OneAgent.",
  criteria: [{ label: "Linked stories are done" }]
};
const MEASURE: PmWorkflowStep = {
  id: "measure",
  label: "Measure the goal",
  state: "measuring",
  actor: "you",
  description: "At the planned dates, measure the indicator and the guardrails and compare them with the target. Then close the problem and answer every linked request.",
  agentInstructions: "On the measurement dates, remind the user and help record the KPI and guardrail values. Propose closing as solved, iterating, or raising a degraded guardrail, and prepare the answers to the linked requests.",
  criteria: [{ label: "Indicator and guardrails measured" }]
};

export const BUILT_IN_PM_WORKFLOWS: readonly PmWorkflow[] = [
  {
    id: "full",
    label: "Problem · full, with discovery",
    description: "Discovery validates the problem first; the solution is designed only afterwards, in BMAD.",
    whenToUse: "The problem is uncertain: you are not sure it is real, how big it is, or who has it, and being wrong would be expensive.",
    appliesTo: ["problem"],
    steps: [QUALIFY, DISCOVERY, DEFINE, PRIORITIZE, SOLUTION_DESIGN, DELIVERY, MEASURE]
  },
  {
    id: "direct_delivery",
    label: "Problem · direct",
    description: "No discovery: the problem is already proven or imposed, only the solution remains to design.",
    whenToUse: "The problem is clear and backed by evidence, or imposed (a regulation). Write why no discovery is needed.",
    appliesTo: ["problem"],
    steps: [{ ...QUALIFY, criteria: [check("statement"), check("evidence"), { label: "Why no discovery is needed is written" }] }, DEFINE, PRIORITIZE, SOLUTION_DESIGN, DELIVERY, MEASURE]
  },
  {
    id: "fast_track",
    label: "Fast track (retired)",
    description: "Straight to delivery. Retired: bugs and small changes now have their own workflows.",
    whenToUse: "Kept for the problems already on it.",
    appliesTo: ["problem"],
    retired: true,
    steps: [
      { ...QUALIFY, description: "Confirm it is a bug or an obvious fix.", agentInstructions: "Check that nothing is uncertain and no KPI is at stake; otherwise suggest another workflow. Then prepare a direct BMAD story.", criteria: [check("statement")] },
      { ...DELIVERY, description: "A story is created directly in the BMAD repository.", criteria: [{ label: "Fix delivered" }] }
    ]
  },
  {
    id: "request",
    label: "Request",
    description: "Understand the need behind the ask, route it, and always answer the person who asked.",
    whenToUse: "Someone (a user, another team, a stakeholder) asks for something.",
    appliesTo: ["feature_request"],
    steps: [
      {
        id: "understand", label: "Understand the need", state: "qualifying", actor: "agent",
        description: "Keep the ask as it was said, who asked and by when, then restate the need behind it.",
        agentInstructions: "Quote the verbatim and its source, link the requester, and restate the need behind the ask in one sentence (the why). Look for existing problems or requests that already cover it.",
        criteria: [check("requester_linked"), { label: "The need behind the ask is written (why)" }]
      },
      {
        id: "route", label: "Route", state: "defined", actor: "you",
        description: "Attach it to an existing problem, start a new problem from it, handle it as a small change, or refuse or transfer it.",
        agentInstructions: "Propose the route with its reason: the existing problem it belongs to, a new problem when several signals point to the same need, a small change when it is cheap and certain, or refuse or transfer. The user decides.",
        criteria: [check("route_chosen")]
      },
      {
        id: "small_change", label: "Deliver the small change", state: "delivery", actor: "external", onlyIf: "small_change",
        description: "One BMAD story or Jira ticket delivers it.",
        agentInstructions: "Prepare the story input (need, verbatim, acceptance) for BMAD; keep only the link and the status.",
        criteria: [{ label: "Change delivered" }]
      },
      {
        id: "wait_problem", label: "Wait for the problem", state: "delivery", actor: "wait", onlyIf: "routed_to_problem",
        description: "The request is evidence for the problem it is attached to; it is answered when that problem closes, or earlier if you decide.",
        agentInstructions: "When the problem closes, propose moving to the answer with a draft that explains what was done.",
        criteria: [check("routed_to_problem"), check("problem_closed")]
      },
      {
        id: "answer", label: "Answer the requester", state: "measuring", actor: "you",
        description: "As asked, differently, refused or transferred: the person who asked always gets an answer. The request then closes.",
        agentInstructions: "Draft the answer in the requester's language with what was decided and why; the user sends it. Then propose recording the answer and closing the request.",
        criteria: [check("requester_answered")]
      }
    ]
  },
  {
    id: "bug",
    label: "Bug",
    description: "Triage, fix, verify in the real environment, inform the reporters.",
    whenToUse: "Something does not work as expected.",
    appliesTo: ["bug"],
    steps: [
      {
        id: "triage", label: "Triage", state: "qualifying", actor: "you",
        description: "Severity, impact, reproducible or not, workaround.",
        agentInstructions: "Gather the reports, propose a severity with its reason and write how to reproduce. A recurring or structural bug can start a problem: say so when you see it.",
        criteria: [check("severity_set"), { label: "Impact and reproduction written" }]
      },
      {
        id: "fix", label: "Fix", state: "delivery", actor: "external",
        description: "A BMAD story or a Jira ticket fixes it.",
        agentInstructions: "Prepare the story or ticket input; keep only the link and the status.",
        criteria: [{ label: "Fix delivered" }]
      },
      {
        id: "verify", label: "Verify", state: "measuring", actor: "you",
        description: "Check the fix in the real environment.",
        criteria: [{ label: "Fixed in the real environment" }]
      },
      {
        id: "inform", label: "Inform the reporters", state: "measuring", actor: "you",
        description: "Tell everyone who reported it, then close the bug.",
        agentInstructions: "Draft a short message for each reporter; the user sends it.",
        criteria: [{ label: "Reporters informed" }]
      }
    ]
  },
  {
    id: "commitment",
    label: "Commitment",
    description: "Your part in another team's project: understand, assess, commit, deliver, hand over.",
    whenToUse: "Another team counts on you: you are on the critical path of their project or initiative.",
    appliesTo: ["commitment"],
    steps: [
      {
        id: "understand", label: "Understand the ask", state: "qualifying", actor: "you",
        description: "What is expected from you, their deadline, the dependency on your product.",
        agentInstructions: "Gather what the other team said, their deadline and the project it serves; link the project and the people.",
        criteria: [check("requester_linked"), check("due_set"), { label: "Expected deliverable and dependency written" }]
      },
      {
        id: "assess", label: "Assess", state: "qualifying", actor: "agent",
        description: "Impact on your product, your capacity, the risks.",
        agentInstructions: "Show what is already in Now and what this would push back, and the risks for your product. If it raises a real question for your product, propose starting a problem.",
        criteria: [{ label: "Impact and capacity assessed" }]
      },
      {
        id: "commit", label: "Commit or negotiate", state: "defined", actor: "you",
        description: "Scope and date agreed with the other team, or renegotiated. Plan the quarter and set its priority level.",
        criteria: [{ label: "Scope and date agreed" }, check("horizon"), check("level_set")]
      },
      {
        id: "deliver", label: "Deliver my part", state: "delivery", actor: "external",
        description: "A BMAD story or epic delivers your part.",
        agentInstructions: "Keep the links and the status; never write specifications in OneAgent.",
        criteria: [{ label: "My part delivered" }]
      },
      {
        id: "handover", label: "Confirm the handover", state: "measuring", actor: "you",
        description: "The other team confirms; close the commitment.",
        criteria: [{ label: "The other team confirmed" }]
      }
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
    if (!["id", "label", "description", "whenToUse", "appliesTo", "retired", "steps", "builtIn", "modified", "usedBy", "createdAt", "updatedAt"].includes(key)) throw new Error(`Unknown workflow field: ${key}.`);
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
      if (!["id", "label", "state", "actor", "description", "agentInstructions", "criteria", "onlyIf"].includes(key)) throw new Error(`Unknown field on step ${index + 1}: ${key}.`);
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
    const onlyIf = step.onlyIf === undefined || step.onlyIf === null || step.onlyIf === "" ? undefined : choice(step.onlyIf, `step ${stepLabel} condition`, PM_CHECKS);
    return {
      id: stepId,
      label: stepLabel,
      state: choice(step.state, `step ${stepLabel} state`, PM_STEP_STATES),
      actor: choice(step.actor ?? "you", `step ${stepLabel} actor`, PM_STEP_ACTORS),
      ...(description ? { description } : {}),
      ...(agentInstructions ? { agentInstructions } : {}),
      ...(onlyIf ? { onlyIf } : {}),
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
  // Workflows stored before work item kinds existed applied to problems only.
  const rawKinds = input.appliesTo === undefined || input.appliesTo === null ? ["problem"] : input.appliesTo;
  if (!Array.isArray(rawKinds) || !rawKinds.length) throw new Error("A workflow applies to at least one kind: problem, feature_request, bug or commitment.");
  const appliesTo = [...new Set(rawKinds.map((kind) => choice(kind, "kind", PM_WORK_ITEM_KINDS)))];
  if (input.retired !== undefined && typeof input.retired !== "boolean") throw new Error("Workflow retired must be true or false.");
  return { id, label, ...(description ? { description } : {}), ...(whenToUse ? { whenToUse } : {}), appliesTo, ...(input.retired ? { retired: true } : {}), steps };
}

/** What OneAgent knows about a work item to evaluate the automatic criteria. */
export interface PmProblemSnapshot {
  kind?: string;
  description?: string;
  pm: Partial<PmMetadata>;
  evidenceCount: number;
  solutionCount: number;
  discoveries: Array<{ phase?: string; outcome?: string; hypotheses?: number }>;
  /** People or teams who asked for or reported the item. */
  requesterCount?: number;
  /** Problems the item is attached to (a request routed to a problem), with their state. */
  problems?: Array<{ state?: string }>;
}
export type PmWorkSnapshot = PmProblemSnapshot;

const ANSWERED = new Set(["as_asked", "alternative", "refused", "transferred"]);

export function evaluatePmCheck(id: PmCheck, item: PmProblemSnapshot): boolean {
  const outcome = item.pm.outcome ?? {};
  const problems = item.problems ?? [];
  switch (id) {
    case "statement": return Boolean(item.description?.trim());
    case "evidence": return item.evidenceCount >= 2;
    case "discovery_linked": return item.discoveries.length > 0;
    case "hypotheses_written": return item.discoveries.some((discovery) => (discovery.hypotheses ?? 0) > 0);
    case "discovery_concluded": return item.discoveries.some((discovery) => discovery.phase === "concluded");
    case "outcome_indicator": return Boolean(outcome.label);
    case "outcome_target": return Boolean(outcome.baseline && outcome.target);
    case "outcome_guardrails": return Boolean(outcome.guardrails?.length);
    case "outcome_measure_at": return Boolean(outcome.measureAt);
    case "value_effort": return Boolean(item.pm.value && item.pm.effort);
    case "horizon": return Boolean(item.pm.quarter || item.pm.horizon);
    case "level_set": return Boolean(item.pm.level);
    case "solution_linked": return item.solutionCount > 0;
    case "due_set": return Boolean(item.pm.due);
    case "severity_set": return Boolean(item.pm.severity);
    case "requester_linked": return (item.requesterCount ?? 0) > 0;
    case "route_chosen": return Boolean(item.pm.route) || problems.length > 0 || ANSWERED.has(item.pm.answer ?? "");
    case "routed_to_problem": return item.pm.route === "problem" || (!item.pm.route && problems.length > 0);
    case "small_change": return item.pm.route === "small_change";
    case "problem_closed": return problems.length > 0 && problems.every((problem) => problem.state === "closed");
    case "requester_answered": return ANSWERED.has(item.pm.answer ?? "");
  }
}

/** True when a step applies to the item: steps with a condition are skipped when it is not met. */
export function pmStepApplies(step: PmWorkflowStep, item: PmProblemSnapshot): boolean {
  return !step.onlyIf || evaluatePmCheck(step.onlyIf, item);
}

/** Whether a workflow can be chosen for an item of this kind (a retired one only by the items already on it). */
export function pmWorkflowFits(workflow: PmWorkflow, kind: string, currentWorkflow?: string): boolean {
  return (workflow.appliesTo as string[]).includes(kind) && (!workflow.retired || workflow.id === currentWorkflow);
}

/** Where an item stands in its workflow, with every criterion of the current step. */
export function pmWorkflowPosition(workflow: PmWorkflow | undefined, stepId: string | undefined, item: PmProblemSnapshot) {
  if (!workflow) return undefined;
  const index = Math.max(0, workflow.steps.findIndex((step) => step.id === stepId));
  const step = workflow.steps[index];
  // A criterion the user judges is met once they ticked it for this step.
  const ticked = new Set(item.pm.ticks?.[step.id] ?? []);
  const criteria = step.criteria.map((criterion) => ({
    label: criterion.label,
    ...(criterion.check ? { check: criterion.check, met: evaluatePmCheck(criterion.check, item) } : { met: ticked.has(criterion.label) ? true : null as boolean | null, judged: true })
  }));
  // Steps whose condition is not met are skipped when moving on or back.
  let nextIndex = index + 1;
  while (nextIndex < workflow.steps.length && !pmStepApplies(workflow.steps[nextIndex], item)) nextIndex += 1;
  let previousIndex = index - 1;
  while (previousIndex >= 0 && !pmStepApplies(workflow.steps[previousIndex], item)) previousIndex -= 1;
  const next = workflow.steps[nextIndex], previous = workflow.steps[previousIndex];
  return {
    workflow: { id: workflow.id, label: workflow.label },
    step,
    index,
    total: workflow.steps.length,
    previous: previous ? { id: previous.id, label: previous.label } : null,
    next: next ? { id: next.id, label: next.label, state: next.state } : null,
    skipped: workflow.steps.filter((candidate) => !pmStepApplies(candidate, item)).map((candidate) => candidate.id),
    criteria,
    automaticCriteriaMet: criteria.every((criterion) => criterion.met !== false),
    remaining: criteria.filter((criterion) => criterion.met !== true).length
  };
}
