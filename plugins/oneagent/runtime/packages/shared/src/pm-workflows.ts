import { PM_CLOSURES, PM_PROBLEM_STATES, PM_ROUTES, PM_SOLUTION_CHOICES, pmIndicatorsOf, PM_WORK_ITEM_KINDS, STUDY_TEMPLATES, STUDY_TEMPLATE_PARTS, type PmClosure, type PmMetadata, type PmProblemState, type PmWorkItemKind } from "./taxonomy.ts";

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
  "requester_answered",
  "decision_recorded",
  "solutions_delivered",
  "problem_decided"
] as const;
export type PmCheck = (typeof PM_CHECKS)[number];

export const PM_CHECK_LABELS: Record<PmCheck, string> = {
  statement: "Statement and context written",
  evidence: "At least two pieces of evidence",
  discovery_linked: "A study is linked",
  hypotheses_written: "Hypotheses about the problem written",
  discovery_concluded: "A study is concluded",
  outcome_indicator: "Expected outcome written",
  outcome_target: "Today and target of an indicator",
  outcome_guardrails: "What must not get worse",
  outcome_measure_at: "When to measure",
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
  requester_answered: "The requester got an answer",
  decision_recorded: "Decision recorded for its solutions",
  solutions_delivered: "Its chosen solutions are delivered",
  problem_decided: "The problem it is attached to has decided"
};

/** What a decision answer or a wait can depend on: a check, a discovery conclusion or a request route. */
export const PM_DISCOVERY_CONDITIONS = ["discovery_validated", "discovery_pivoted", "discovery_invalidated", "discovery_inconclusive", "discovery_cancelled"] as const;
export const PM_ROUTE_CONDITIONS = PM_ROUTES.map((route) => `route_${route}`) as `route_${(typeof PM_ROUTES)[number]}`[];
/** A solution follows what the problem's decision says about it. */
export const PM_CHOICE_CONDITIONS = PM_SOLUTION_CHOICES.map((choice) => `choice_${choice}`) as `choice_${(typeof PM_SOLUTION_CHOICES)[number]}`[];
export const PM_CONDITIONS = [...PM_CHECKS, ...PM_DISCOVERY_CONDITIONS, ...PM_ROUTE_CONDITIONS, ...PM_CHOICE_CONDITIONS] as string[];
export type PmCondition = PmCheck | (typeof PM_DISCOVERY_CONDITIONS)[number] | (typeof PM_ROUTE_CONDITIONS)[number] | (typeof PM_CHOICE_CONDITIONS)[number];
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
  route_transferred: "Transferred",
  choice_go: "The problem's decision: go",
  choice_study: "The problem's decision: study it first",
  choice_later: "The problem's decision: later",
  choice_drop: "The problem's decision: drop"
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
  /** A step the user may turn off in their settings: items then go straight to the next node. */
  optional?: boolean;
  /** A decision that only exists with this optional step: turned off with it, it follows skipTo. */
  onlyWith?: string;
  skipTo?: string;
  /** A study step: the study template suggested when a study starts here. */
  template?: string;
}

/**
 * The user's settings on top of a workflow (built-in or their own): the optional steps they
 * turned off, and per step its name, description, agent instructions, who acts, the criteria
 * they turned off and the suggested study template. A built-in workflow keeps improving under
 * them; only a graph edited on the canvas becomes the user's own copy.
 */
export interface PmWorkflowStepSettings {
  label?: string;
  description?: string;
  agentInstructions?: string;
  actor?: PmStepActor;
  criteriaOff?: string[];
  template?: string;
}
export interface PmWorkflowSettings {
  skip?: string[];
  steps?: Record<string, PmWorkflowStepSettings>;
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
  /** Set on read: the user's settings, the steps they turned off and where items on them go. */
  settings?: PmWorkflowSettings;
  skipped?: Array<PmWorkflowNode & { goesTo?: string }>;
  redirects?: Record<string, string>;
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
  dependency: "dependency",
  feature: "solution"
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

const BASE_PM_WORKFLOWS: readonly PmWorkflow[] = [
  {
    // The one path of every work item. Its step is read from what the item holds (work-item.ts), never moved here.
    id: "path",
    label: "Work item",
    description: "Every work item walks the same path, with the steps it needs. Its step is read from what is filled in.",
    whenToUse: "Every work item.",
    appliesTo: ["problem", "feature"],
    nodes: [
      start(0, 100, "A work item"),
      step("problem", 260, 100, "Problem", "you", "qualifying", [], "What goes wrong, and for whom. One sentence is enough for a small item.", "Search the memory for related items, documents and people, and propose what it is, with your reason. Ask about a fact only when it changes what to do next."),
      step("study", 500, 100, "Study", "you", "discovery", [], "Find out what you do not know yet, with the template that fits.", "Help fill the study from the evidence, never invent figures. Propose the expected outcome and the possible solutions."),
      step("solution", 740, 100, "Solution", "you", "defined", [], "What you will do about it, or what is decided for each part.", "Prepare the decision: value, effort, what it waits on, and what is already planned in each quarter. Never record the decision yourself."),
      step("plan", 980, 100, "Plan", "you", "planned", [], "The quarter it is planned for.", "Fill in the quarter, the dates and the priority its texts, its documents or the user give. When nothing says it, show what is already planned and propose; never replace what the user set."),
      step("spec", 1220, 100, "Spec", "external", "solution_design", [], "Its detailed spec, written in BMAD and linked here.", "Prepare the handoff to BMAD; keep only the links to the BMAD documents."),
      step("delivery", 1460, 100, "Delivery", "external", "delivery", [], "Follow it until it is live.", "Read the linked BMAD documents and Jira keys and report their status. Say when what it waits on is late."),
      step("follow_up", 1700, 100, "Follow-up", "you", "measuring", [], "Did it work? Who still needs an answer?", "Draft the answers to the people who asked; the user sends them. Remind the user of the measurement dates."),
      step("open", 1940, 100, "Open", "you", "measuring", [], "Nothing left to do: it stays open until you close it."),
      end("closed", 2180, 100, "Closed", "solved")
    ],
    edges: edges([["start", "next", "problem"], ["problem", "next", "study"], ["study", "next", "solution"], ["solution", "next", "plan"], ["plan", "next", "spec"], ["spec", "next", "delivery"], ["delivery", "next", "follow_up"], ["follow_up", "next", "open"], ["open", "next", "closed"]])
  },
  {
    id: "full",
    label: "Problem · with studies",
    description: "Study the problem, decide which solutions to do and when, wait for them, then measure the outcome. The problem is never built itself: its solutions are.",
    whenToUse: "Most problems: you are not sure it is real, how big it is, or what would solve it, or several solutions could answer it.",
    appliesTo: ["problem"],
    nodes: [
      start(0, 160, "A problem is raised"),
      step("qualify", 260, 140, "Qualify", "agent", "qualifying", [check("statement"), check("evidence")],
        "Gather the evidence (requests, insights, data, documents) and check that the problem sits in your perimeter.",
        "Search the memory for related insights, requests, documents and existing studies and propose linking them as evidence, each with its source and date. Say what is missing and whether a study is needed. Do not propose solutions yet."),
      decision("worth", 530, 120, "Study it?", "qualifying", [["uncertain", "Yes: start a study"], ["proven", "Already known: decide"], ["not_worth", "Not worth it"]],
        "Study when the problem, its size or its solutions are uncertain and being wrong is expensive.",
        "Propose the answer with its reason: uncertainty, evidence, cost of being wrong, and the study template that fits (Discovery for a problem). The user decides."),
      step("discovery", 820, 20, "Study", "you", "discovery", [check("discovery_linked"), check("discovery_concluded")],
        "Study it with the template that fits (Discovery in most cases): the problem, its impact, the evidence, the expected outcome, hypotheses, and the solutions that could answer it.",
        "Help fill the study from the evidence, never invent figures. Propose the expected outcome (what will change, indicators with today, target and when, what must not get worse) and the possible solutions, each as a solution that addresses the problem. The user validates in the chat before anything is saved."),
      step("decide", 1100, 140, "Decide", "you", "defined", [check("decision_recorded")],
        "For each solution: go (with its quarter and priority), study it first, later, or drop. Or decide not now, or that there is no real problem.",
        "Prepare the decision: for each solution its value, effort, dependencies and what the study says, and what is already planned in each quarter. Never record the decision yourself: the user decides. Then draft the answers to the requesters."),
      step("being_solved", 1380, 140, "Being solved", "wait", "delivery", [check("solutions_delivered")],
        "The problem waits for its chosen solutions: they are studied if needed, planned, specified in BMAD and delivered. Nothing to do on the problem itself.",
        "Report where each chosen solution stands. When they are all delivered, propose to measure the outcome. If a solution is dropped on the way, propose to change the decision."),
      step("measure", 1660, 140, "Measure", "you", "measuring", [judged("Indicators measured")],
        "At the planned dates, measure the indicators and what must not get worse, and compare them with the target.",
        "On the measurement dates, remind the user and help record the measured values in the expected outcome."),
      decision("reached", 1940, 120, "Outcome reached?", "measuring", [["yes", "Yes"], ["iterate", "Not yet: decide again"]],
        "Compare the measures with the target and what must not get worse.",
        "Propose the answer from the measures; the user decides."),
      end("solved", 2220, 130, "Solved · inform the requesters", "solved"),
      end("refused", 1100, 400, "Not a real problem · tell the requesters why", "refused"),
      end("on_hold", 1100, -150, "On hold", "on_hold")
    ],
    edges: edges([["start", "next", "qualify"], ["qualify", "next", "worth"], ["worth", "uncertain", "discovery"], ["worth", "proven", "decide"], ["worth", "not_worth", "refused"],
      ["discovery", "next", "decide"], ["decide", "next", "being_solved"], ["being_solved", "next", "measure"], ["measure", "next", "reached"], ["reached", "yes", "solved"], ["reached", "iterate", "decide"]])
  },
  {
    id: "direct_delivery",
    label: "Problem · direct",
    description: "No study: the problem and its solution are already known or imposed. Decide, then wait for the solutions and measure.",
    whenToUse: "The problem is clear and backed by evidence, or imposed (a regulation). Write why no study is needed.",
    appliesTo: ["problem"],
    nodes: [
      start(0, 120, "A problem is raised"),
      step("qualify", 260, 100, "Qualify", "agent", "qualifying", [check("statement"), check("evidence"), judged("Why no study is needed is written")],
        "Gather the evidence and write why no study is needed.",
        "Search the memory for evidence and propose it. Check that nothing is uncertain; otherwise suggest the workflow with studies."),
      step("decide", 530, 100, "Decide", "you", "defined", [check("decision_recorded")],
        "For each solution: go (with its quarter and priority), later, or drop.", "Prepare the decision; never record it yourself."),
      step("being_solved", 800, 100, "Being solved", "wait", "delivery", [check("solutions_delivered")], "Waits for its chosen solutions.", "Report where each chosen solution stands."),
      step("measure", 1070, 100, "Measure", "you", "measuring", [judged("Indicators measured")], "Measure the indicators and what must not get worse.", "Help record the measured values."),
      end("solved", 1340, 110, "Solved · inform the requesters", "solved")
    ],
    edges: edges([["start", "next", "qualify"], ["qualify", "next", "decide"], ["decide", "next", "being_solved"], ["being_solved", "next", "measure"], ["measure", "next", "solved"]])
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
    description: "Someone asks for something: kept for its words and the person who asked, routed, and always answered.",
    whenToUse: "Someone (a user, another team, a stakeholder) asks for something.",
    appliesTo: ["feature_request"],
    nodes: [
      start(0, 160, "Someone asks"),
      decision("route", 260, 110, "Sort it", "qualifying", [["problem", "To a problem: existing or new", "route_problem"], ["small_change", "A solution", "route_small_change"], ["refused", "Refuse", "route_refused"], ["transferred", "Transfer", "route_transferred"]],
        "What is it? A problem (existing or new: it stays one of its requests), a solution that implements it, a bug or a commitment (it becomes that item), or refuse or transfer it. The ask keeps its words and the person who asked.",
        "Quote the verbatim and its source, link who asked, and propose the route with its reason: the existing problem it belongs to, a new problem when it is a real need in the user's perimeter, a small change (a solution that implements the request, planned, its why the request) when it is cheap and certain, or refuse or transfer. The user decides."),
      step("wait_problem", 560, 30, "To answer", "wait", "delivery", [check("routed_to_problem"), check("problem_decided")],
        "Shown on its problem with the person who asked; it waits for the problem's decision.",
        "When the problem has decided, propose moving to the answer with a draft that says what will be done, when and why."),
      step("wait_solution", 560, 250, "To answer", "wait", "delivery", [check("solution_linked"), judged("Its solution is delivered")],
        "A small change: the solution that implements it is planned and delivered; the person who asked is told then.",
        "Create the solution that implements it (a solution at Planned whose why is the request) when the user agrees, and follow its delivery."),
      step("answer", 860, 130, "Answer", "you", "measuring", [check("requester_answered")],
        "When the problem decides (“we do X in Q1”), then when it is delivered: the person who asked always gets an answer.",
        "Draft the answer in the requester's language with what was decided, when and why; the user sends it."),
      end("answered", 1140, 140, "Answered", "solved")
    ],
    edges: edges([["start", "next", "route"], ["route", "problem", "wait_problem"], ["route", "small_change", "wait_solution"], ["route", "refused", "answer"], ["route", "transferred", "answer"],
      ["wait_problem", "next", "answer"], ["wait_solution", "next", "answer"], ["answer", "next", "answered"]])
  },
  {
    id: "solution",
    label: "Solution",
    description: "What is done to solve a problem: chosen by the problem's decision, studied if needed, planned, specified in BMAD and delivered.",
    whenToUse: "A way to solve a problem: from a study, the agent, you, or a small change someone asked for.",
    appliesTo: ["feature"],
    nodes: [
      start(0, 160, "A solution is proposed"),
      step("candidate", 260, 140, "Candidate", "agent", "qualifying", [check("value_effort"), judged("Its part of the outcome is written")],
        "What it is, its part of the problem's expected outcome, its value and effort. It waits for the problem's decision.",
        "Write what the solution is and its part of the problem's outcome, and propose its value and effort with their source. Never choose it yourself: the problem's decision does."),
      decision("chosen", 540, 120, "The problem's decision", "defined", [["go", "Go", "choice_go"], ["study", "Study it first", "choice_study"], ["later", "Later", "choice_later"], ["drop", "Drop", "choice_drop"]],
        "Follows what the problem's decision says about this solution.", "When the problem decides, say what it means for this solution."),
      step("study", 830, 20, "Study", "you", "discovery", [check("discovery_concluded")],
        "Study it with the template that fits: functional design (exploratory), feasibility, experiment, or a simple one.",
        "Help fill the study from the evidence: tracks explored, chosen direction, draft journeys and rules, systems and teams touched, effort, risks. Never write the detailed spec here: it goes to BMAD."),
      decision("go", 1110, 0, "Go?", "defined", [["build", "Build it"], ["adapt", "Adapt: study again"], ["drop", "Drop it"]],
        "Build it, study it again, or drop it.", "Propose the answer from the study; the user decides, with the quarter and the priority."),
      step("planned", 1380, 160, "Planned", "you", "planned", [check("horizon"), check("level_set")],
        "Its quarter and priority are set; it waits for its turn.", "Show what is already planned in that quarter. Never set the quarter or the level without the user's decision."),
      step("specify", 1650, 160, "Specify", "external", "solution_design", [judged("BMAD brief or PRD linked")],
        "Send it to BMAD: the brief or PRD starts from its studies. BMAD holds the detailed spec.",
        "Prepare the handoff to BMAD from the problem, its outcome and the studies of this solution; keep only the links to the BMAD documents."),
      step("delivery", 1920, 160, "Delivery", "external", "delivery", [judged("Linked stories are done")],
        "Built from the BMAD stories; OneAgent follows the Jira keys.", "Read the linked BMAD documents and Jira keys and report their status."),
      end("delivered", 2190, 170, "Delivered", "solved"),
      end("later", 830, 300, "Later", "on_hold"),
      end("dropped", 1110, 300, "Dropped", "refused")
    ],
    edges: edges([["start", "next", "candidate"], ["candidate", "next", "chosen"], ["chosen", "go", "planned"], ["chosen", "study", "study"], ["chosen", "later", "later"], ["chosen", "drop", "dropped"],
      ["study", "next", "go"], ["go", "build", "planned"], ["go", "adapt", "study"], ["go", "drop", "dropped"], ["planned", "next", "specify"], ["specify", "next", "delivery"], ["delivery", "next", "delivered"]])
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
    description: "Your part in another team's project: agree what and when, study it if needed, plan it, deliver it, tell them.",
    whenToUse: "Another team counts on you: you are on the critical path of their project or initiative.",
    appliesTo: ["commitment"],
    nodes: [
      start(0, 130, "Another team counts on you"),
      step("agree", 260, 110, "Agree what and when", "you", "qualifying", [check("requester_linked"), check("due_set"), judged("What they expect is written")],
        "What is expected from you, by when, for which of their projects. Link it to one of your problems only if it touches it.",
        "Gather what the other team said, their deadline and the project it serves; link the project and the people. Propose a link to one of the user's problems only when it really touches it."),
      decision("study_it", 540, 90, "Study it?", "qualifying", [["study", "Yes: check it first"], ["plan", "No: plan it"], ["decline", "Decline"]],
        "Study it when you are not sure you can (feasibility: systems, teams, effort, risks); otherwise plan it, or decline.",
        "Propose the answer with its reason: what is uncertain, what it would push back. The user decides."),
      step("study", 820, -10, "Study", "you", "discovery", [check("discovery_linked"), check("discovery_concluded")],
        "A study, usually a feasibility: can you, with whom, at what cost.",
        "Help fill the study from the evidence: what to check, systems and teams touched, options and effort, risks."),
      step("planned", 1100, 110, "Planned", "you", "planned", [check("horizon"), check("level_set")],
        "Its quarter and priority are set, before their deadline.", "Show what is already planned in that quarter. Never set the quarter or the level without the user's decision."),
      step("deliver", 1380, 110, "Deliver", "external", "delivery", [judged("Your part delivered")], "A BMAD story or epic delivers your part.", "Keep the links and the status; never write specifications in OneAgent."),
      step("tell", 1660, 110, "Tell them", "you", "measuring", [judged("They confirmed it works for them")], "Tell the other team it is delivered, and check it works for them.",
        "Draft a short message to the other team with what was delivered; the user sends it."),
      end("done", 1940, 120, "Done", "solved"),
      end("declined", 820, 280, "Declined · tell them why", "refused")
    ],
    edges: edges([["start", "next", "agree"], ["agree", "next", "study_it"], ["study_it", "study", "study"], ["study_it", "plan", "planned"], ["study_it", "decline", "declined"],
      ["study", "next", "planned"], ["planned", "next", "deliver"], ["deliver", "next", "tell"], ["tell", "next", "done"]])
  },
  {
    id: "dependency",
    label: "Dependency",
    description: "What another team or person owes you: agree on what and when, then follow it until you received it.",
    whenToUse: "You wait on another team or person: your work depends on what they deliver.",
    appliesTo: ["dependency"],
    nodes: [
      start(0, 120, "You need something from another team"),
      step("agree", 260, 100, "Agree what and when", "you", "qualifying", [{ label: "Who owes it is linked", check: "requester_linked" }, check("due_set"), judged("What you need is written")],
        "Write what you need, who delivers it and the date they gave.",
        "Gather what was agreed, the date and the people; link who owes it (owned_by) and what of yours depends on it (depends_on)."),
      step("waiting", 540, 100, "Wait", "wait", "delivery", [judged("They delivered, and it works for you")],
        "They act. Follow their date and status; raise it when it slips or blocks your own work, and check what you receive.",
        "Report their status and date from the shared sheet or the last meetings. When it is late or blocks one of your deadlines, say so and propose to raise it at the next meeting or to draft a message the user sends."),
      end("received", 820, 110, "Received", "solved")
    ],
    edges: edges([["start", "next", "agree"], ["agree", "next", "waiting"], ["waiting", "next", "received"]])
  }
];

/** The steps of the built-in workflows the user may turn off, and the decisions that go with them. */
const BUILT_IN_OPTIONS: Record<string, Record<string, Partial<PmWorkflowNode>>> = {
  full: { discovery: { optional: true, template: "discovery" }, worth: { onlyWith: "discovery", skipTo: "proven" }, measure: { optional: true }, reached: { onlyWith: "measure", skipTo: "yes" } },
  direct_delivery: { measure: { optional: true } },
  solution: { study: { optional: true, template: "functional_design" }, go: { onlyWith: "study", skipTo: "build" }, specify: { optional: true } },
  bug: { verify: { optional: true }, fixed: { onlyWith: "verify", skipTo: "yes" }, inform: { optional: true } },
  commitment: { study: { optional: true, template: "feasibility" }, study_it: { onlyWith: "study", skipTo: "plan" }, tell: { optional: true } }
};
export const BUILT_IN_PM_WORKFLOWS: readonly PmWorkflow[] = BASE_PM_WORKFLOWS.map((workflow) => BUILT_IN_OPTIONS[workflow.id]
  ? { ...workflow, nodes: workflow.nodes.map((node) => ({ ...node, ...(BUILT_IN_OPTIONS[workflow.id][node.id] ?? {}) })) }
  : workflow);

/**
 * A workflow with the user's settings applied: the optional steps they turned off are taken out
 * (what led to one goes to the node after it; a decision answer that led to one disappears), so
 * are the decisions that only exist with them (they follow skipTo); steps take their own name,
 * text, actor, criteria and template. Items on a node taken out are read at the node it leads to.
 */
export function applyPmWorkflowSettings(workflow: PmWorkflow, settings: PmWorkflowSettings | undefined): PmWorkflow {
  if (!settings || (!settings.skip?.length && !Object.keys(settings.steps ?? {}).length)) return workflow;
  const byId = new Map(workflow.nodes.map((node) => [node.id, node]));
  const skip = new Set((settings.skip ?? []).filter((id) => byId.get(id)?.optional));
  const removed = new Set(skip);
  for (const node of workflow.nodes) if (node.type === "decision" && node.onlyWith && skip.has(node.onlyWith)) removed.add(node.id);
  const nextOf = (id: string): string | undefined => {
    const node = byId.get(id)!;
    const output = node.type === "decision" ? node.skipTo ?? node.outputs?.[0]?.id : "next";
    return workflow.edges.find((edge) => edge.from === id && edge.output === output)?.to;
  };
  const resolve = (id: string): string => {
    let current = id;
    for (let guard = 0; removed.has(current) && guard < 60; guard += 1) { const next = nextOf(current); if (!next) break; current = next; }
    return current;
  };
  const redirects: Record<string, string> = {};
  for (const id of removed) { const to = resolve(id); if (!removed.has(to)) redirects[id] = to; }
  const steps = settings.steps ?? {};
  const nodes = workflow.nodes.filter((node) => !removed.has(node.id)).map((node) => {
    const own = steps[node.id];
    if (!own) return node;
    const off = new Set(own.criteriaOff ?? []);
    return {
      ...node,
      ...(own.label ? { label: own.label } : {}),
      ...(own.description ? { description: own.description } : {}),
      ...(own.agentInstructions ? { agentInstructions: own.agentInstructions } : {}),
      ...(own.actor && node.type === "step" ? { actor: own.actor } : {}),
      ...(own.template ? { template: own.template } : {}),
      ...(node.criteria && off.size ? { criteria: node.criteria.filter((criterion) => !off.has(criterion.label)) } : {})
    };
  });
  // A decision answer that led to a step turned off disappears with it.
  const dropped = new Set(workflow.edges.filter((edge) => byId.get(edge.from)?.type === "decision" && !removed.has(edge.from) && skip.has(edge.to)).map((edge) => `${edge.from}:${edge.output}`));
  const edges = workflow.edges.filter((edge) => !removed.has(edge.from) && !dropped.has(`${edge.from}:${edge.output}`)).map((edge) => ({ ...edge, to: resolve(edge.to) }));
  const kept = nodes.map((node) => node.type === "decision" && node.outputs ? { ...node, outputs: node.outputs.filter((output) => !dropped.has(`${node.id}:${output.id}`)) } : node);
  const skipped = workflow.nodes.filter((node) => skip.has(node.id)).map((node) => ({ ...node, ...(redirects[node.id] ? { goesTo: redirects[node.id] } : {}) }));
  return { ...workflow, nodes: kept, edges, settings, skipped, redirects };
}

/** Check a change of the user's settings on a workflow (its graph before any setting). */
export function normalizePmWorkflowSettings(workflow: PmWorkflow, raw: unknown): PmWorkflowSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Workflow settings must be a JSON object.");
  const input = raw as Record<string, unknown>;
  for (const key of Object.keys(input)) if (!["skip", "steps"].includes(key)) throw new Error(`Unknown workflow setting: ${key}.`);
  const byId = new Map(workflow.nodes.map((node) => [node.id, node]));
  const skip = input.skip === undefined || input.skip === null ? [] : input.skip;
  if (!Array.isArray(skip)) throw new Error("skip lists the optional steps turned off.");
  for (const id of skip) if (!byId.get(String(id))?.optional) throw new Error(`${String(id)} is not an optional step of ${workflow.label}: only ${workflow.nodes.filter((node) => node.optional).map((node) => node.id).join(", ") || "no step"} can be turned off.`);
  const steps: Record<string, PmWorkflowStepSettings> = {};
  const rawSteps = input.steps === undefined || input.steps === null ? {} : input.steps;
  if (typeof rawSteps !== "object" || Array.isArray(rawSteps)) throw new Error("steps maps a node id to its settings.");
  for (const [id, value] of Object.entries(rawSteps as Record<string, unknown>)) {
    const node = byId.get(id);
    if (!node || node.type === "start" || node.type === "end") throw new Error(`${workflow.label} has no step or decision ${id}.`);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`Settings of ${id} must be an object.`);
    const own = value as Record<string, unknown>;
    for (const key of Object.keys(own)) if (!["label", "description", "agentInstructions", "actor", "criteriaOff", "template"].includes(key)) throw new Error(`Unknown setting of ${id}: ${key}.`);
    const out: PmWorkflowStepSettings = {};
    const label = text(own.label, `${id} name`, false, 120), description = text(own.description, `${id} description`), agentInstructions = text(own.agentInstructions, `${id} agent instructions`);
    if (label && label !== node.label) out.label = label;
    if (description && description !== node.description) out.description = description;
    if (agentInstructions && agentInstructions !== node.agentInstructions) out.agentInstructions = agentInstructions;
    if (own.actor !== undefined && own.actor !== null && own.actor !== "") {
      if (node.type !== "step") throw new Error(`Only a step has someone who acts (${id}).`);
      const actor = choice(own.actor, `${id} actor`, PM_STEP_ACTORS);
      if (actor !== node.actor) out.actor = actor;
    }
    if (own.criteriaOff !== undefined && own.criteriaOff !== null) {
      if (!Array.isArray(own.criteriaOff)) throw new Error(`criteriaOff of ${id} lists criteria labels.`);
      const labels = new Set((node.criteria ?? []).map((criterion) => criterion.label));
      for (const labelOff of own.criteriaOff) if (!labels.has(String(labelOff))) throw new Error(`${node.label} has no criterion “${String(labelOff)}”.`);
      if (own.criteriaOff.length) out.criteriaOff = [...new Set(own.criteriaOff.map(String))];
    }
    if (own.template !== undefined && own.template !== null && own.template !== "") {
      if (!node.template) throw new Error(`${node.label} is not a study step.`);
      const template = choice(own.template, `${id} template`, STUDY_TEMPLATES);
      if (template !== node.template) out.template = template;
    }
    if (Object.keys(out).length) steps[id] = out;
  }
  return { ...(skip.length ? { skip: [...new Set(skip.map(String))] } : {}), ...(Object.keys(steps).length ? { steps } : {}) };
}

/**
 * The user's choice of parts for a study template: the parts they turned off, their order, and
 * parts of their own (written text). The decision always ends a study. It applies to every
 * study made from the template; text already written in a part turned off is kept.
 */
export interface StudyTemplateSettings { off?: string[]; order?: string[]; extra?: Array<{ id: string; label: string; hint?: string }> }
export function normalizeStudyTemplateSettings(template: string, raw: unknown): StudyTemplateSettings {
  const base = STUDY_TEMPLATE_PARTS[template as keyof typeof STUDY_TEMPLATE_PARTS];
  if (!base) throw new Error(`Unknown study template: ${template}. Allowed: ${STUDY_TEMPLATES.join(", ")}.`);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Study template settings must be a JSON object.");
  const input = raw as Record<string, unknown>;
  for (const key of Object.keys(input)) if (!["off", "order", "extra"].includes(key)) throw new Error(`Unknown study template setting: ${key}.`);
  const extra = (input.extra === undefined || input.extra === null ? [] : input.extra) as unknown[];
  if (!Array.isArray(extra) || extra.length > 10) throw new Error("extra lists at most 10 parts of your own.");
  const own = extra.map((value, index) => {
    const part = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
    const label = text(part.label, `part ${index + 1} name`, true, 80)!;
    const id = part.id === undefined || part.id === "" ? `own_${pmWorkflowId(label).replace(/-/g, "_")}` : String(part.id);
    if (!/^[a-z][a-z0-9_]{0,40}$/.test(id) || base.some((candidate) => candidate.id === id)) throw new Error(`Invalid part id: ${id}.`);
    const hint = text(part.hint, `part ${label} hint`, false, 200);
    return { id, label, ...(hint ? { hint } : {}) };
  });
  const ids = new Set([...base.map((part) => part.id), ...own.map((part) => part.id)]);
  if (own.length !== new Set(own.map((part) => part.id)).size) throw new Error("Two parts of your own share an id.");
  const list = (value: unknown, field: string) => {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value)) throw new Error(`${field} lists part ids.`);
    for (const id of value) if (!ids.has(String(id))) throw new Error(`The ${template} template has no part ${String(id)}.`);
    return [...new Set(value.map(String))];
  };
  const off = list(input.off, "off");
  if (off.includes("decision")) throw new Error("Every study ends with its decision: it cannot be turned off.");
  const order = list(input.order, "order").filter((id) => id !== "decision");
  return { ...(off.length ? { off } : {}), ...(order.length ? { order } : {}), ...(own.length ? { extra: own } : {}) };
}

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

const NODE_FIELDS = ["id", "type", "label", "x", "y", "state", "actor", "description", "agentInstructions", "criteria", "outputs", "until", "closure", "onlyIf", "optional", "onlyWith", "skipTo", "template", "goesTo"];

/** Validate a workflow definition. Unknown keys are refused so a typo never silently drops data. */
export function normalizePmWorkflow(raw: unknown): PmWorkflow {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("A workflow must be a JSON object.");
  const input = raw as Record<string, unknown>;
  for (const key of Object.keys(input)) {
    if (!["id", "label", "description", "whenToUse", "appliesTo", "retired", "steps", "nodes", "edges", "builtIn", "modified", "usedBy", "createdAt", "updatedAt", "settings", "skipped", "redirects", "outdated"].includes(key)) throw new Error(`Unknown workflow field: ${key}.`);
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
    if (type === "step" && (node.optional === true || node.optional === "true")) base.optional = true;
    if (type === "step" && node.template !== undefined && node.template !== null && node.template !== "") base.template = choice(node.template, `node ${nodeLabel} template`, STUDY_TEMPLATES);
    if (type === "decision" && typeof node.onlyWith === "string" && node.onlyWith) { base.onlyWith = node.onlyWith; if (typeof node.skipTo === "string" && node.skipTo) base.skipTo = node.skipTo; }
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
  if (!Array.isArray(rawKinds) || !rawKinds.length) throw new Error("A workflow applies to at least one kind: problem (a work item) or feature (a sub-item).");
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
  /** Problems the item is attached to (a request routed to a problem), with their state and whether they decided. */
  problems?: Array<{ state?: string; decided?: boolean }>;
  /** A problem's solutions: what its decision chose, and where they stand. */
  solutions?: Array<{ choice?: string; state?: string; closure?: string }>;
}
export type PmWorkSnapshot = PmProblemSnapshot;

const ANSWERED = new Set(["as_asked", "alternative", "refused", "transferred"]);

export function evaluatePmCheck(id: PmCheck, item: PmProblemSnapshot): boolean {
  const outcome = item.pm.outcome ?? {};
  const indicators = pmIndicatorsOf(outcome);
  const problems = item.problems ?? [];
  switch (id) {
    case "statement": return Boolean(item.description?.trim());
    case "evidence": return item.evidenceCount >= 2;
    case "discovery_linked": return item.discoveries.length > 0;
    case "hypotheses_written": return item.discoveries.some((discovery) => (discovery.hypotheses ?? 0) > 0);
    case "discovery_concluded": return item.discoveries.some((discovery) => discovery.phase === "concluded");
    case "outcome_indicator": return Boolean(outcome.summary || indicators.length);
    case "outcome_target": return indicators.some((indicator) => indicator.baseline && indicator.target);
    case "outcome_guardrails": return Boolean(outcome.guardrails?.length);
    case "outcome_measure_at": return indicators.some((indicator) => indicator.measureAt);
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
    case "decision_recorded": return Boolean(item.pm.decision?.at);
    case "solutions_delivered": {
      const chosen = (item.solutions ?? []).filter((solution) => solution.choice === "go" || solution.choice === "study");
      return chosen.length > 0 && chosen.every((solution) => solution.state === "closed");
    }
    case "problem_decided": return problems.length > 0 && problems.some((problem) => problem.decided || problem.state === "closed");
  }
}


/** Whether a condition (a check, a discovery conclusion or a request route) holds for the item. */
export function evaluatePmCondition(id: string, item: PmProblemSnapshot): boolean {
  if (id.startsWith("discovery_") && (PM_DISCOVERY_CONDITIONS as readonly string[]).includes(id)) return item.discoveries.some((discovery) => discovery.phase === "concluded" && discovery.outcome === id.slice("discovery_".length));
  if (id.startsWith("route_")) return item.pm.route === id.slice("route_".length);
  if (id.startsWith("choice_")) return item.pm.choice === id.slice("choice_".length);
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

/**
 * Steps of older built-in workflows that no longer exist, and the step that
 * replaced them: problems on the previous "full" workflow keep their place.
 */
export const PM_STEP_ALIASES: Record<string, Record<string, string>> = {
  full: { outcome: "decide", define: "decide", prioritize: "decide", solution_design: "being_solved", delivery: "being_solved" },
  direct_delivery: { define: "decide", prioritize: "decide", solution_design: "being_solved", delivery: "being_solved" },
  request: { understand: "route", small_change: "wait_solution" },
  commitment: { understand: "agree", assess: "study_it", negotiate: "agree", commit: "planned", handover: "tell" },
  dependency: { check: "waiting", works: "waiting" }
};

/** The node a stored step id points to, following the aliases of older built-in steps. */
export function pmResolveStep(workflow: PmWorkflow, stepId: string | undefined): PmWorkflowNode | undefined {
  if (!stepId) return undefined;
  const direct = workflow.nodes.find((candidate) => candidate.id === stepId && candidate.type !== "start");
  if (direct) return direct;
  const alias = PM_STEP_ALIASES[workflow.id]?.[stepId];
  const viaAlias = alias ? workflow.nodes.find((candidate) => candidate.id === alias && candidate.type !== "start") : undefined;
  if (viaAlias) return viaAlias;
  // A step the user turned off: the item reads at the node it now leads to.
  const redirect = workflow.redirects?.[alias ?? stepId];
  return redirect ? workflow.nodes.find((candidate) => candidate.id === redirect && candidate.type !== "start") : undefined;
}

/** Where an item stands in its workflow: the node, its criteria, and where it can go from there. */
export function pmWorkflowPosition(workflow: PmWorkflow | undefined, stepId: string | undefined, item: PmProblemSnapshot) {
  if (!workflow) return undefined;
  const node = pmResolveStep(workflow, stepId) ?? pmFirstNode(workflow);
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
