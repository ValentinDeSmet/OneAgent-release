import { PM_CLOSURES, PM_PROBLEM_STATES, PM_ROUTES, PM_WORK_ITEM_KINDS, type PmClosure, type PmMetadata, type PmProblemState, type PmWorkItemKind } from "./taxonomy.ts";

/**
 * Product workflows: the path a work item follows (a problem, a request, a bug
 * or a commitment), drawn as a graph. Nodes are a start, steps (someone acts:
 * you, the agent, OneAgent, BMAD), decisions (several labelled answers, each
 * decided by the user or by the data), waits and ends (the item closes). Edges
 * go from a node's output to the next node; loops are allowed. An item sits on
 * one node at a time; its state follows that node's phase, and an end closes
 * it with that end's closure. The user picks the workflow when the item is
 * created or qualified. Older workflows were an ordered list of steps: they are
 * read as a straight graph.
 */

export const PM_STEP_ACTORS = ["you", "agent", "oneagent", "wait", "external"] as const;
export type PmStepActor = (typeof PM_STEP_ACTORS)[number];
export const PM_NODE_TYPES = ["start", "step", "decision", "wait", "end"] as const;
export type PmNodeType = (typeof PM_NODE_TYPES)[number];

/** Phases a node can carry: everything between "to qualify" and "closed". */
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

/** What a decision answer or a wait can depend on: a check, a discovery conclusion or a request route. */
export const PM_DISCOVERY_CONDITIONS = ["discovery_validated", "discovery_pivoted", "discovery_invalidated", "discovery_inconclusive", "discovery_cancelled"] as const;
export const PM_ROUTE_CONDITIONS = PM_ROUTES.map((route) => `route_${route}`) as `route_${(typeof PM_ROUTES)[number]}`[];
export const PM_CONDITIONS = [...PM_CHECKS, ...PM_DISCOVERY_CONDITIONS, ...PM_ROUTE_CONDITIONS] as string[];
export type PmCondition = PmCheck | (typeof PM_DISCOVERY_CONDITIONS)[number] | (typeof PM_ROUTE_CONDITIONS)[number];
export const PM_CONDITION_LABELS: Record<string, string> = {
  ...PM_CHECK_LABELS,
  discovery_validated: "The discovery validated the problem",
  discovery_pivoted: "The discovery found a different problem",
  discovery_invalidated: "The discovery found no real problem",
  discovery_inconclusive: "The discovery is inconclusive",
  discovery_cancelled: "The discovery was cancelled",
  route_problem: "Routed to a problem",
  route_small_change: "Routed as a small change",
  route_refused: "Refused",
  route_transferred: "Transferred"
};

export interface PmCriterion {
  label: string;
  check?: PmCheck;
}

export interface PmDecisionOutput {
  id: string;
  label: string;
  /** Taken by itself when this condition is met; without it, the user decides. */
  when?: PmCondition;
}

export interface PmWorkflowNode {
  id: string;
  type: PmNodeType;
  label: string;
  /** Position on the canvas. */
  x: number;
  y: number;
  /** Phase of an item at this node (steps, decisions, waits). */
  state?: PmStepState;
  /** Who acts at a step. */
  actor?: PmStepActor;
  description?: string;
  agentInstructions?: string;
  /** Criteria of a step. */
  criteria?: PmCriterion[];
  /** Answers of a decision. */
  outputs?: PmDecisionOutput[];
  /** A wait moves on when this condition is met. */
  until?: PmCondition;
  /** The closure an end gives the item. */
  closure?: PmClosure;
  /** Older workflows: the step is skipped when this check is not met. */
  onlyIf?: PmCheck;
}

export interface PmWorkflowEdge {
  from: string;
  /** The answer of a decision; "next" for any other node. */
  output: string;
  to: string;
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
  nodes: PmWorkflowNode[];
  edges: PmWorkflowEdge[];
  /** Set on read: a built-in template, and whether the user changed it. */
  builtIn?: boolean;
  modified?: boolean;
  createdAt?: string;
  updatedAt?: string;
}
/** Compatibility name: a step of a workflow is one of its nodes. */
export type PmWorkflowStep = PmWorkflowNode;

/** The workflow a new item of each kind starts with. */
export const PM_DEFAULT_WORKFLOWS: Record<PmWorkItemKind, string> = {
  problem: "full",
  feature_request: "request",
  bug: "bug",
  commitment: "commitment",
  dependency: "dependency"
};

const check = (id: PmCheck): PmCriterion => ({ label: PM_CHECK_LABELS[id], check: id });
const judged = (label: string): PmCriterion => ({ label });
const start = (x: number, y: number, label: string): PmWorkflowNode => ({ id: "start", type: "start", label, x, y });
const step = (id: string, x: number, y: number, label: string, actor: PmStepActor, state: PmStepState, criteria: PmCriterion[], description: string, agentInstructions?: string): PmWorkflowNode =>
  ({ id, type: "step", label, x, y, actor, state, criteria, description, ...(agentInstructions ? { agentInstructions } : {}) });
const decision = (id: string, x: number, y: number, label: string, state: PmStepState, outputs: Array<[string, string, PmCondition?]>, description: string, agentInstructions?: string): PmWorkflowNode =>
  ({ id, type: "decision", label, x, y, state, outputs: outputs.map(([outputId, outputLabel, when]) => ({ id: outputId, label: outputLabel, ...(when ? { when } : {}) })), description, ...(agentInstructions ? { agentInstructions } : {}) });
const end = (id: string, x: number, y: number, label: string, closure: PmClosure): PmWorkflowNode => ({ id, type: "end", label, x, y, closure });
const edges = (list: Array<[string, string, string]>): PmWorkflowEdge[] => list.map(([from, output, to]) => ({ from, output, to }));

export const BUILT_IN_PM_WORKFLOWS: readonly PmWorkflow[] = [
  {
    id: "full",
    label: "Problem · full, with discovery",
    description: "Discovery validates the problem first; the solution is designed only afterwards, in BMAD.",
    whenToUse: "The problem is uncertain: you are not sure it is real, how big it is, or who has it, and being wrong would be expensive.",
    appliesTo: ["problem"],
    nodes: [
      start(0, 160, "A problem is created"),
      step("qualify", 260, 140, "Qualify", "agent", "qualifying", [check("statement"), check("evidence")],
        "Gather the evidence (requests, insights, data) and check that the problem sits in your perimeter.",
        "Search the memory for related insights, requests and captures and propose linking them as evidence, each with its source and date. Say what is missing and whether a discovery is needed. Do not propose solutions."),
      decision("worth", 530, 120, "Worth investigating?", "qualifying", [["uncertain", "Uncertain: run a discovery"], ["proven", "Already proven"], ["not_worth", "Not worth it"]],
        "Run a discovery only when uncertainty is high and being wrong is expensive.",
        "Propose the answer with its reason: uncertainty, evidence, cost of being wrong. The user decides."),
      step("discovery", 820, 20, "Problem discovery", "you", "discovery", [check("discovery_linked"), check("hypotheses_written"), check("discovery_concluded")],
        "Confirm the problem is real and well framed: who has it, how often, what it costs, how people cope today, why now, which result would prove it solved.",
        "Help write hypotheses about the problem, never about solutions, choose the methods (interviews, data, support tickets, field observation) and a decision date two to six weeks ahead. Curate interview captures into insights linked to the discovery."),
      decision("outcome", 1090, 0, "Discovery outcome", "discovery", [["validated", "Validated", "discovery_validated"], ["pivoted", "A different problem", "discovery_pivoted"], ["invalidated", "No real problem", "discovery_invalidated"], ["inconclusive", "Inconclusive", "discovery_inconclusive"], ["cancelled", "Cancelled", "discovery_cancelled"]],
        "Follows the conclusion of the discovery.",
        "When the discovery concludes, say which answer it gives and why."),
      step("define", 1380, 170, "Define problem and goal", "you", "defined", [check("statement"), check("outcome_indicator"), check("outcome_target"), check("outcome_guardrails"), check("outcome_measure_at")],
        "Write the validated problem statement and its goal: indicator, baseline, target, measurement dates and guardrails.",
        "Propose a statement (who, what, how often, what it costs) and a goal grounded in the evidence. Suggest an existing KPI when one fits."),
      step("prioritize", 1650, 170, "Plan and prioritize", "you", "defined", [check("value_effort"), check("horizon"), check("level_set")],
        "Assess value and effort, then plan the quarter it is worked on and set its priority level (P1 to P4).",
        "Show what is already planned in that quarter with its levels and effort. Never set the quarter or the level without the user's decision."),
      step("solution_design", 1920, 170, "Solution design", "external", "solution_design", [judged("Options compared and one chosen"), check("solution_linked")],
        "How might we solve this problem? The solution is designed in BMAD from the problem, its goal and its evidence.",
        "Prepare what BMAD needs: statement, goal, guardrails, evidence and the ideas attached as options. Never design the solution in OneAgent."),
      step("delivery", 2190, 170, "Delivery", "external", "delivery", [judged("Linked stories are done")],
        "The chosen solution is specified and built in the BMAD repository.",
        "Read the linked BMAD documents and Jira keys and report their status. Never write specifications in OneAgent."),
      step("measure", 2460, 170, "Measure the goal", "you", "measuring", [judged("Indicator and guardrails measured")],
        "At the planned dates, measure the indicator and the guardrails and compare them with the target.",
        "On the measurement dates, remind the user and help record the values."),
      decision("reached", 2730, 150, "Goal reached?", "measuring", [["yes", "Yes"], ["iterate", "Not yet: iterate"]],
        "Compare the measures with the target and the guardrails.",
        "Propose the answer from the measures; the user decides."),
      end("solved", 3010, 140, "Solved · inform the requesters", "solved"),
      end("refused", 1380, 400, "Refused · tell the requesters why", "refused"),
      end("on_hold", 1380, -170, "On hold", "on_hold")
    ],
    edges: edges([["start", "next", "qualify"], ["qualify", "next", "worth"], ["worth", "uncertain", "discovery"], ["worth", "proven", "define"], ["worth", "not_worth", "refused"],
      ["discovery", "next", "outcome"], ["outcome", "validated", "define"], ["outcome", "pivoted", "qualify"], ["outcome", "invalidated", "refused"], ["outcome", "inconclusive", "discovery"], ["outcome", "cancelled", "on_hold"],
      ["define", "next", "prioritize"], ["prioritize", "next", "solution_design"], ["solution_design", "next", "delivery"], ["delivery", "next", "measure"], ["measure", "next", "reached"], ["reached", "yes", "solved"], ["reached", "iterate", "solution_design"]])
  },
  {
    id: "direct_delivery",
    label: "Problem · direct",
    description: "No discovery: the problem is already proven or imposed, only the solution remains to design.",
    whenToUse: "The problem is clear and backed by evidence, or imposed (a regulation). Write why no discovery is needed.",
    appliesTo: ["problem"],
    nodes: [
      start(0, 120, "A problem is created"),
      step("qualify", 260, 100, "Qualify", "agent", "qualifying", [check("statement"), check("evidence"), judged("Why no discovery is needed is written")],
        "Gather the evidence and write why no discovery is needed.",
        "Search the memory for evidence and propose it. Check that nothing is uncertain; otherwise suggest the full workflow."),
      step("define", 530, 100, "Define problem and goal", "you", "defined", [check("statement"), check("outcome_indicator"), check("outcome_target")],
        "Write the problem statement and its goal.", "Propose a statement and a goal grounded in the evidence."),
      step("prioritize", 800, 100, "Plan and prioritize", "you", "defined", [check("value_effort"), check("horizon"), check("level_set")],
        "Plan the quarter and set the priority level.", "Show what is already planned in that quarter. Never set the quarter or the level without the user's decision."),
      step("solution_design", 1070, 100, "Solution design", "external", "solution_design", [check("solution_linked")],
        "The solution is designed in BMAD.", "Prepare what BMAD needs. Never design the solution in OneAgent."),
      step("delivery", 1340, 100, "Delivery", "external", "delivery", [judged("Linked stories are done")], "Built in the BMAD repository.", "Report the status of the linked stories."),
      step("measure", 1610, 100, "Measure the goal", "you", "measuring", [judged("Indicator and guardrails measured")], "Measure the indicator and the guardrails.", "Help record the values."),
      end("solved", 1880, 110, "Solved · inform the requesters", "solved")
    ],
    edges: edges([["start", "next", "qualify"], ["qualify", "next", "define"], ["define", "next", "prioritize"], ["prioritize", "next", "solution_design"], ["solution_design", "next", "delivery"], ["delivery", "next", "measure"], ["measure", "next", "solved"]])
  },
  {
    id: "fast_track",
    label: "Fast track (retired)",
    description: "Straight to delivery. Retired: bugs and small changes now have their own workflows.",
    whenToUse: "Kept for the problems already on it.",
    appliesTo: ["problem"],
    retired: true,
    nodes: [
      start(0, 60, "A problem is created"),
      step("qualify", 260, 40, "Qualify", "agent", "qualifying", [check("statement")], "Confirm it is a bug or an obvious fix.", "Check that nothing is uncertain; otherwise suggest another workflow."),
      step("delivery", 530, 40, "Delivery", "external", "delivery", [judged("Fix delivered")], "A story is created directly in the BMAD repository."),
      end("solved", 800, 50, "Solved", "solved")
    ],
    edges: edges([["start", "next", "qualify"], ["qualify", "next", "delivery"], ["delivery", "next", "solved"]])
  },
  {
    id: "request",
    label: "Request",
    description: "Understand the need behind the ask, route it, and always answer the person who asked.",
    whenToUse: "Someone (a user, another team, a stakeholder) asks for something.",
    appliesTo: ["feature_request"],
    nodes: [
      start(0, 160, "Someone asks"),
      step("understand", 260, 140, "Understand the need", "agent", "qualifying", [check("requester_linked"), judged("The need behind the ask is written (why)")],
        "Keep the ask as it was said, who asked and by when, then restate the need behind it.",
        "Quote the verbatim and its source, link the requester, and restate the need behind the ask in one sentence (the why). Look for existing problems or requests that already cover it."),
      decision("route", 540, 90, "Route", "defined", [["problem", "Attach to a problem", "route_problem"], ["small_change", "Small change", "route_small_change"], ["refused", "Refuse", "route_refused"], ["transferred", "Transfer", "route_transferred"]],
        "Attach it to an existing problem, start a new problem from it, handle it as a small change, or refuse or transfer it.",
        "Propose the route with its reason: the existing problem it belongs to, a new problem when several signals point to the same need, a small change when it is cheap and certain, or refuse or transfer. The user decides."),
      step("wait_problem", 840, -30, "Wait for the problem", "wait", "delivery", [check("routed_to_problem"), check("problem_closed")],
        "The request is evidence for the problem it is attached to; it is answered when that problem closes, or earlier if you decide.",
        "When the problem closes, propose moving to the answer with a draft that explains what was done."),
      step("small_change", 840, 130, "Deliver the small change", "external", "delivery", [judged("Change delivered")],
        "One BMAD story or Jira ticket delivers it.", "Prepare the story input (need, verbatim, acceptance) for BMAD; keep only the link and the status."),
      step("answer", 1120, 140, "Answer the requester", "you", "measuring", [check("requester_answered")],
        "As asked, differently, refused or transferred: the person who asked always gets an answer.",
        "Draft the answer in the requester's language with what was decided and why; the user sends it."),
      end("answered", 1400, 150, "Closed · answered", "solved")
    ],
    edges: edges([["start", "next", "understand"], ["understand", "next", "route"], ["route", "problem", "wait_problem"], ["route", "small_change", "small_change"], ["route", "refused", "answer"], ["route", "transferred", "answer"],
      ["wait_problem", "next", "answer"], ["small_change", "next", "answer"], ["answer", "next", "answered"]])
  },
  {
    id: "bug",
    label: "Bug",
    description: "Triage, fix, verify in the real environment, inform the reporters.",
    whenToUse: "Something does not work as expected.",
    appliesTo: ["bug"],
    nodes: [
      start(0, 120, "A bug is reported"),
      step("triage", 260, 100, "Triage", "you", "qualifying", [check("severity_set"), judged("Impact and reproduction written")],
        "Severity, impact, reproducible or not, workaround.",
        "Gather the reports, propose a severity with its reason and write how to reproduce. Say when it looks recurring or structural."),
      decision("recurring", 540, 80, "Recurring or structural?", "qualifying", [["no", "No: fix it"], ["yes", "Yes: start a problem"]],
        "A recurring or structural bug is a problem to solve, not only a fix.", "Propose the answer with the reports that support it."),
      step("fix", 830, 0, "Fix", "external", "delivery", [judged("Fix delivered")], "A BMAD story or a Jira ticket fixes it.", "Prepare the story or ticket input; keep only the link and the status."),
      step("verify", 1100, 0, "Verify", "you", "measuring", [judged("Fixed in the real environment")], "Check the fix in the real environment."),
      decision("fixed", 1370, -20, "Fixed?", "measuring", [["yes", "Yes"], ["no", "No: fix again"]], "Is it fixed in the real environment?"),
      step("inform", 1650, -30, "Inform the reporters", "you", "measuring", [judged("Reporters informed")], "Tell everyone who reported it.", "Draft a short message for each reporter; the user sends it."),
      end("solved", 1920, -20, "Solved", "solved"),
      step("to_problem", 830, 230, "Start a problem from it", "oneagent", "qualifying", [], "OneAgent starts a problem with this bug as its first evidence.", "Propose the problem statement and the evidence it would group."),
      end("merged", 1100, 240, "Merged into the problem", "merged")
    ],
    edges: edges([["start", "next", "triage"], ["triage", "next", "recurring"], ["recurring", "no", "fix"], ["recurring", "yes", "to_problem"], ["fix", "next", "verify"], ["verify", "next", "fixed"], ["fixed", "yes", "inform"], ["fixed", "no", "fix"], ["inform", "next", "solved"], ["to_problem", "next", "merged"]])
  },
  {
    id: "commitment",
    label: "Commitment",
    description: "Your part in another team's project: understand, assess, commit or negotiate, deliver, hand over.",
    whenToUse: "Another team counts on you: you are on the critical path of their project or initiative.",
    appliesTo: ["commitment"],
    nodes: [
      start(0, 130, "Another team counts on you"),
      step("understand", 260, 110, "Understand the ask", "you", "qualifying", [check("requester_linked"), check("due_set"), judged("Expected deliverable and dependency written")],
        "What is expected from you, their deadline, the dependency on your product.",
        "Gather what the other team said, their deadline and the project it serves; link the project and the people."),
      step("assess", 530, 110, "Assess", "agent", "qualifying", [judged("Impact and capacity assessed")],
        "Impact on your product, your capacity, the risks.",
        "Show what is already planned in that quarter and what this would push back, and the risks for your product. If it raises a real question for your product, propose starting a problem."),
      decision("agree", 800, 80, "Can you commit?", "defined", [["yes", "Yes"], ["renegotiate", "Renegotiate"], ["decline", "Decline"]],
        "Commit as asked, renegotiate scope or date, or decline.", "Propose the answer from the assessment; the user decides."),
      step("negotiate", 800, 320, "Negotiate scope or date", "you", "defined", [judged("New scope or date proposed")], "Agree with the other team on what you can do, and when."),
      step("commit", 1090, 0, "Commit and plan", "you", "defined", [judged("Scope and date agreed"), check("horizon"), check("level_set")],
        "Plan the quarter and set the priority level.", "Never set the quarter or the level without the user's decision."),
      step("deliver", 1360, 0, "Deliver my part", "external", "delivery", [judged("My part delivered")], "A BMAD story or epic delivers your part.", "Keep the links and the status; never write specifications in OneAgent."),
      step("handover", 1630, 0, "Confirm the handover", "you", "measuring", [judged("The other team confirmed")], "The other team confirms."),
      end("done", 1900, 10, "Done", "solved"),
      end("declined", 1090, 220, "Declined · tell them why", "refused")
    ],
    edges: edges([["start", "next", "understand"], ["understand", "next", "assess"], ["assess", "next", "agree"], ["agree", "yes", "commit"], ["agree", "renegotiate", "negotiate"], ["agree", "decline", "declined"],
      ["negotiate", "next", "assess"], ["commit", "next", "deliver"], ["deliver", "next", "handover"], ["handover", "next", "done"]])
  },
  {
    id: "dependency",
    label: "Dependency",
    description: "What another team or person owes you: agree on what and when, follow it while you wait, check what you received.",
    whenToUse: "You wait on another team or person: your work depends on what they deliver.",
    appliesTo: ["dependency"],
    nodes: [
      start(0, 120, "You need something from another team"),
      step("agree", 260, 100, "Agree what and when", "you", "qualifying", [{ label: "Who owes it is linked", check: "requester_linked" }, check("due_set"), judged("What you need is written")],
        "Write what you need, who delivers it and the date they gave.",
        "Gather what was agreed, the date and the people; link who owes it (owned_by) and what of yours depends on it (depends_on)."),
      step("waiting", 530, 100, "Waiting on them", "wait", "delivery", [judged("They delivered")],
        "They act. Follow their date and status; raise it when it slips or blocks your own work.",
        "Report their status and date from the shared sheet or the last meetings. When it is late or blocks one of your deadlines, say so and propose to raise it at the next meeting or to draft a message the user sends."),
      step("check", 800, 100, "Check what you received", "you", "measuring", [judged("What you received works for you")],
        "Check that what they delivered works for you."),
      decision("works", 1070, 80, "Does it work for you?", "measuring", [["yes", "Yes"], ["no", "No: back to them"]], "Close it, or send it back to them."),
      end("received", 1350, 90, "Received", "solved")
    ],
    edges: edges([["start", "next", "agree"], ["agree", "next", "waiting"], ["waiting", "next", "check"], ["check", "next", "works"], ["works", "yes", "received"], ["works", "no", "waiting"]])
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
  const id = String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 64).replace(/_+$/g, "");
  return /^[a-z]/.test(id) ? id : `workflow_${id || "custom"}`.slice(0, 64);
}

function criteriaOf(raw: unknown, where: string): PmCriterion[] {
  const criteria = raw === undefined || raw === null ? [] : raw;
  if (!Array.isArray(criteria) || criteria.length > 20) throw new Error(`${where}: criteria must be a list of at most 20 items.`);
  return criteria.map((item, position): PmCriterion => {
    const value = typeof item === "string" ? { label: item } : item;
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${where}: criterion ${position + 1} must be text or an object.`);
    const criterion = value as Record<string, unknown>;
    const checkId = criterion.check === undefined || criterion.check === null || criterion.check === "" ? undefined : choice(criterion.check, "check", PM_CHECKS);
    const label = text(criterion.label, `criterion ${position + 1} of ${where}`, !checkId, 300) ?? PM_CHECK_LABELS[checkId!];
    return checkId ? { label, check: checkId } : { label };
  });
}

/** Older workflows were a list of steps: read them as a straight graph, start first. */
function stepsToGraph(steps: unknown[]): { nodes: unknown[]; edges: PmWorkflowEdge[] } {
  const seen = new Set<string>();
  const nodes = steps.map((entry, index) => {
    const raw = (entry && typeof entry === "object" && !Array.isArray(entry) ? entry : {}) as Record<string, unknown>;
    const label = typeof raw.label === "string" ? raw.label : `Step ${index + 1}`;
    let id = typeof raw.id === "string" && raw.id ? raw.id : pmWorkflowId(label);
    for (let n = 2; seen.has(id); n += 1) id = `${pmWorkflowId(label)}_${n}`;
    seen.add(id);
    return { ...raw, id, type: "step", x: 260 * (index + 1), y: 40 };
  });
  const ids = nodes.map((node) => node.id as string);
  return {
    nodes: [{ id: "start", type: "start", label: "Start", x: 0, y: 60 }, ...nodes],
    edges: ["start", ...ids].slice(0, -1).map((from, index) => ({ from, output: "next", to: ids[index] }))
  };
}

const NODE_FIELDS = ["id", "type", "label", "x", "y", "state", "actor", "description", "agentInstructions", "criteria", "outputs", "until", "closure", "onlyIf"];

/** Validate a workflow definition. Unknown keys are refused so a typo never silently drops data. */
export function normalizePmWorkflow(raw: unknown): PmWorkflow {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("A workflow must be a JSON object.");
  const input = raw as Record<string, unknown>;
  for (const key of Object.keys(input)) {
    if (!["id", "label", "description", "whenToUse", "appliesTo", "retired", "steps", "nodes", "edges", "builtIn", "modified", "usedBy", "createdAt", "updatedAt"].includes(key)) throw new Error(`Unknown workflow field: ${key}.`);
  }
  const label = text(input.label, "label", true, 120)!;
  const id = input.id === undefined || input.id === "" ? pmWorkflowId(label) : String(input.id);
  if (!ID.test(id)) throw new Error("Workflow id must be lowercase letters, digits, - or _.");
  let rawNodes = input.nodes, rawEdges = input.edges;
  if (rawNodes === undefined && Array.isArray(input.steps)) ({ nodes: rawNodes, edges: rawEdges } = stepsToGraph(input.steps));
  if (!Array.isArray(rawNodes) || !rawNodes.length) throw new Error("A workflow needs nodes: a start and at least one step.");
  if (rawNodes.length > 60) throw new Error("A workflow has at most 60 nodes.");
  const seen = new Set<string>();
  const nodes = rawNodes.map((entry, index): PmWorkflowNode => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw new Error(`Node ${index + 1} must be an object.`);
    const node = entry as Record<string, unknown>;
    for (const key of Object.keys(node)) if (!NODE_FIELDS.includes(key)) throw new Error(`Unknown field on node ${index + 1}: ${key}.`);
    const type = choice(node.type ?? "step", `node ${index + 1} type`, PM_NODE_TYPES);
    const nodeLabel = text(node.label, `node ${index + 1} label`, true, 120)!;
    let nodeId = node.id === undefined || node.id === "" ? (type === "start" ? "start" : pmWorkflowId(nodeLabel)) : String(node.id);
    if (!ID.test(nodeId)) throw new Error(`Node ${index + 1} id must be lowercase letters, digits, - or _.`);
    if (node.id === undefined || node.id === "") for (let n = 2; seen.has(nodeId); n += 1) nodeId = `${pmWorkflowId(nodeLabel)}_${n}`;
    if (seen.has(nodeId)) throw new Error(`Two nodes share the id ${nodeId}.`);
    seen.add(nodeId);
    const coordinate = (value: unknown, axis: string) => {
      const number = value === undefined || value === null || value === "" ? 0 : Number(value);
      if (!Number.isFinite(number) || Math.abs(number) > 100000) throw new Error(`Node ${nodeLabel}: invalid ${axis} position.`);
      return Math.round(number);
    };
    const description = text(node.description, `node ${nodeLabel} description`);
    const agentInstructions = text(node.agentInstructions, `node ${nodeLabel} agent instructions`);
    const base: PmWorkflowNode = { id: nodeId, type, label: nodeLabel, x: coordinate(node.x, "x"), y: coordinate(node.y, "y"), ...(description ? { description } : {}), ...(agentInstructions ? { agentInstructions } : {}) };
    if (type === "step" || type === "decision" || type === "wait") base.state = choice(node.state ?? (type === "decision" ? "defined" : type === "wait" ? "delivery" : "qualifying"), `node ${nodeLabel} phase`, PM_STEP_STATES);
    if (type === "step") {
      base.actor = choice(node.actor ?? "you", `node ${nodeLabel} actor`, PM_STEP_ACTORS);
      base.criteria = criteriaOf(node.criteria, `Node ${nodeLabel}`);
      if (node.onlyIf !== undefined && node.onlyIf !== null && node.onlyIf !== "") base.onlyIf = choice(node.onlyIf, `node ${nodeLabel} condition`, PM_CHECKS);
    }
    if (type === "decision") {
      if (!Array.isArray(node.outputs) || node.outputs.length < 2 || node.outputs.length > 8) throw new Error(`Decision ${nodeLabel} needs 2 to 8 answers.`);
      const outputIds = new Set<string>();
      base.outputs = node.outputs.map((value, position) => {
        const output = (value && typeof value === "object" && !Array.isArray(value) ? value : { label: value }) as Record<string, unknown>;
        const outputLabel = text(output.label, `answer ${position + 1} of ${nodeLabel}`, true, 80)!;
        let outputId = output.id === undefined || output.id === "" ? pmWorkflowId(outputLabel) : String(output.id);
        if (!ID.test(outputId) || outputId === "next") throw new Error(`Decision ${nodeLabel}: invalid answer id ${outputId}.`);
        for (let n = 2; outputIds.has(outputId); n += 1) outputId = `${pmWorkflowId(outputLabel)}_${n}`;
        outputIds.add(outputId);
        const when = output.when === undefined || output.when === null || output.when === "" ? undefined : choice(output.when, `condition of ${outputLabel}`, PM_CONDITIONS) as PmCondition;
        return { id: outputId, label: outputLabel, ...(when ? { when } : {}) };
      });
    }
    if (type === "wait" && node.until !== undefined && node.until !== null && node.until !== "") base.until = choice(node.until, `node ${nodeLabel} condition`, PM_CONDITIONS) as PmCondition;
    if (type === "end") base.closure = choice(node.closure ?? "solved", `node ${nodeLabel} closure`, PM_CLOSURES);
    return base;
  });
  const starts = nodes.filter((node) => node.type === "start");
  if (starts.length !== 1) throw new Error("A workflow has exactly one start.");
  if (!nodes.some((node) => node.type === "step" || node.type === "decision")) throw new Error("A workflow needs at least one step.");
  const byId = new Map(nodes.map((node) => [node.id, node]));
  if (!Array.isArray(rawEdges ?? [])) throw new Error("Workflow edges must be a list.");
  if ((rawEdges as unknown[] ?? []).length > 120) throw new Error("A workflow has at most 120 links.");
  const used = new Set<string>();
  const edgeList = ((rawEdges as unknown[]) ?? []).map((value, index): PmWorkflowEdge => {
    const edge = (value && typeof value === "object" && !Array.isArray(value) ? value : {}) as Record<string, unknown>;
    const from = byId.get(String(edge.from ?? "")), to = byId.get(String(edge.to ?? ""));
    if (!from || !to) throw new Error(`Link ${index + 1} must join two existing nodes.`);
    if (from.type === "end") throw new Error(`The end ${from.label} has no next node.`);
    if (to.type === "start") throw new Error("Nothing can lead back to the start.");
    const output = String(edge.output ?? "next");
    if (from.type === "decision" ? !from.outputs!.some((candidate) => candidate.id === output) : output !== "next") throw new Error(`Link ${index + 1}: ${from.label} has no answer ${output}.`);
    if (used.has(`${from.id}:${output}`)) throw new Error(`${from.label}${output === "next" ? "" : ` (${output})`} already leads somewhere.`);
    used.add(`${from.id}:${output}`);
    return { from: from.id, output, to: to.id };
  });
  const description = text(input.description, "description");
  const whenToUse = text(input.whenToUse, "when to use");
  // Workflows stored before work item kinds existed applied to problems only.
  const rawKinds = input.appliesTo === undefined || input.appliesTo === null ? ["problem"] : input.appliesTo;
  if (!Array.isArray(rawKinds) || !rawKinds.length) throw new Error("A workflow applies to at least one kind: problem, feature_request, bug, commitment or dependency.");
  const appliesTo = [...new Set(rawKinds.map((kind) => choice(kind, "kind", PM_WORK_ITEM_KINDS)))];
  if (input.retired !== undefined && typeof input.retired !== "boolean") throw new Error("Workflow retired must be true or false.");
  return { id, label, ...(description ? { description } : {}), ...(whenToUse ? { whenToUse } : {}), appliesTo, ...(input.retired ? { retired: true } : {}), nodes, edges: edgeList };
}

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


/** Whether a condition (a check, a discovery conclusion or a request route) holds for the item. */
export function evaluatePmCondition(id: string, item: PmProblemSnapshot): boolean {
  if (id.startsWith("discovery_") && (PM_DISCOVERY_CONDITIONS as readonly string[]).includes(id)) return item.discoveries.some((discovery) => discovery.phase === "concluded" && discovery.outcome === id.slice("discovery_".length));
  if (id.startsWith("route_")) return item.pm.route === id.slice("route_".length);
  return (PM_CHECKS as readonly string[]).includes(id) ? evaluatePmCheck(id as PmCheck, item) : false;
}

/** True when a node applies to the item: older steps with a condition are skipped when it is not met. */
export function pmStepApplies(node: PmWorkflowNode, item: PmProblemSnapshot): boolean {
  return !node.onlyIf || evaluatePmCheck(node.onlyIf, item);
}

/** Whether a workflow can be chosen for an item of this kind (a retired one only by the items already on it). */
export function pmWorkflowFits(workflow: PmWorkflow, kind: string, currentWorkflow?: string): boolean {
  return (workflow.appliesTo as string[]).includes(kind) && (!workflow.retired || workflow.id === currentWorkflow);
}

/** The node an item starts on: the one after the start, skipping older conditional steps. */
export function pmFirstNode(workflow: PmWorkflow): PmWorkflowNode {
  const first = workflow.edges.find((edge) => edge.from === "start" || workflow.nodes.find((node) => node.id === edge.from)?.type === "start");
  return workflow.nodes.find((node) => node.id === first?.to) ?? workflow.nodes.find((node) => node.type !== "start")!;
}

/** Follow a link, skipping older steps whose condition is not met. */
function landing(workflow: PmWorkflow, nodeId: string, item: PmProblemSnapshot, guard = 0): PmWorkflowNode | undefined {
  const node = workflow.nodes.find((candidate) => candidate.id === nodeId);
  if (!node || guard > 20) return node;
  if (node.type === "step" && !pmStepApplies(node, item)) {
    const next = workflow.edges.find((edge) => edge.from === node.id && edge.output === "next");
    return next ? landing(workflow, next.to, item, guard + 1) : node;
  }
  return node;
}

export interface PmMove {
  /** "next" for a step or a wait, the answer id for a decision. */
  output: string;
  label: string;
  to: { id: string; label: string; type: PmNodeType; state?: string; closure?: string };
  /** The condition that takes this answer by itself, if any, and whether it is met. */
  when?: string;
  met?: boolean;
  /** True when the user chooses this answer (a decision without condition). */
  yourCall?: boolean;
}

/** Where an item stands in its workflow: the node, its criteria, and where it can go from there. */
export function pmWorkflowPosition(workflow: PmWorkflow | undefined, stepId: string | undefined, item: PmProblemSnapshot) {
  if (!workflow) return undefined;
  const node = workflow.nodes.find((candidate) => candidate.id === stepId && candidate.type !== "start") ?? pmFirstNode(workflow);
  // A criterion the user judges is met once they ticked it for this node.
  const ticked = new Set(item.pm.ticks?.[node.id] ?? []);
  const criteria = (node.criteria ?? []).map((criterion) => ({
    label: criterion.label,
    ...(criterion.check ? { check: criterion.check, met: evaluatePmCheck(criterion.check, item) } : { met: ticked.has(criterion.label) ? true : null as boolean | null, judged: true })
  }));
  const outputs = node.type === "decision" ? node.outputs ?? [] : node.type === "end" ? [] : [{ id: "next", label: "Next" } as PmDecisionOutput];
  const moves: PmMove[] = [];
  for (const output of outputs) {
    const edge = workflow.edges.find((candidate) => candidate.from === node.id && candidate.output === output.id);
    const target = edge ? landing(workflow, edge.to, item) : undefined;
    if (!target) continue;
    const when = node.type === "wait" ? node.until : output.when;
    moves.push({
      output: output.id,
      label: node.type === "decision" ? output.label : target.label,
      to: { id: target.id, label: target.label, type: target.type, ...(target.state ? { state: target.state } : {}), ...(target.closure ? { closure: target.closure } : {}) },
      ...(when ? { when, met: evaluatePmCondition(when, item) } : {}),
      ...(node.type === "decision" && !output.when ? { yourCall: true } : {})
    });
  }
  const trail = (item.pm.trail ?? []).filter((id) => workflow.nodes.some((candidate) => candidate.id === id));
  const previousId = trail[trail.length - 1];
  const previous = previousId ? workflow.nodes.find((candidate) => candidate.id === previousId) : undefined;
  const order = workflow.nodes.filter((candidate) => candidate.type !== "start");
  return {
    workflow: { id: workflow.id, label: workflow.label },
    step: node,
    node,
    index: Math.max(0, order.indexOf(node)),
    total: order.length,
    previous: previous ? { id: previous.id, label: previous.label } : null,
    // The default way forward: the met condition, else the only move.
    next: (moves.find((move) => move.met) ?? (moves.length === 1 ? moves[0] : undefined))?.to ?? null,
    moves,
    trail,
    skipped: workflow.nodes.filter((candidate) => candidate.type === "step" && !pmStepApplies(candidate, item)).map((candidate) => candidate.id),
    criteria,
    automaticCriteriaMet: criteria.every((criterion) => criterion.met !== false),
    remaining: criteria.filter((criterion) => criterion.met !== true).length
  };
}
