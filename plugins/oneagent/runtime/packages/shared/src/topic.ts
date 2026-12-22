import type { PmMetadata, PmProblemState, PmSeverity, PmItemKind } from "./taxonomy.ts";

/**
 * One kind of topic. What used to be its type is now what it holds: a
 * problem, a solution, and facts that can all be true at once. Every item walks
 * the same path, of which it keeps the steps it needs.
 */
export const WORK_STEPS = ["problem", "study", "solution", "plan", "spec", "delivery", "follow_up"] as const;
export type WorkStep = (typeof WORK_STEPS)[number];
export const WORK_STEP_LABELS: Record<WorkStep, string> = { problem: "Problem", study: "Study", solution: "Solution", plan: "Plan", spec: "Spec", delivery: "Delivery", follow_up: "Follow-up" };
/** What most items need. Study, Plan and Spec come when they are used. */
export const USUAL_STEPS: readonly WorkStep[] = ["problem", "solution", "delivery", "follow_up"];
/** A part of a larger item has its problem and its follow-up on that item. */
export const SUB_ITEM_STEPS: readonly WorkStep[] = ["solution", "delivery"];
/** The work is someone else's: there is only its delivery to wait for. */
export const WAITED_STEPS: readonly WorkStep[] = ["delivery"];

export interface WorkFacts {
  askedBy?: { who: string[]; answered: boolean };
  promisedTo?: { who: string[]; due?: string };
  waitingOn?: { who: string[]; due?: string };
  bug?: { severity?: PmSeverity };
}
export type WorkFact = keyof WorkFacts;

/** Today's item, as the conversion needs it: read from the memory, or from a proposal in the Inbox. */
export interface OldItem {
  kind: PmItemKind;
  /** The type was a default, chosen by no one (a row moved from Priorities, or a sheet row with no date): it proves nothing. */
  typeIsDefault?: boolean;
  description?: string;
  pm: Partial<PmMetadata>;
  /** Who asked, reported or owes it. */
  who: string[];
  /** The problem it is a part of: a solution, or a request nobody asked (one of the ways to solve it). */
  partOf?: string;
  studies?: Array<{ concluded: boolean }>;
  /** A request that waits for its problem is where the problem is. */
  problemState?: PmProblemState;
}

export interface ConvertedItem {
  problem?: string;
  solution?: string;
  facts: WorkFacts;
  /** A deadline that belongs to no fact stays the item's own. */
  due?: string;
  steps: WorkStep[];
  /** Where it is today: the reading never sends it back before this step. */
  from: WorkStep | "closed" | "new";
}

const STEP_OF_STATE: Record<PmProblemState, ConvertedItem["from"]> = {
  to_qualify: "new", qualifying: "problem", discovery: "study", defined: "solution", planned: "plan",
  solution_design: "spec", delivery: "delivery", measuring: "follow_up", closed: "closed"
};
/** Types whose own text says what is done, and whose "why" says the problem. */
const TEXT_IS_SOLUTION: ReadonlySet<PmItemKind> = new Set(["feature", "commitment", "dependency"]);

/**
 * One old item in the new format. Nothing it holds is dropped, and nothing it lacks is asked: only the title
 * is needed, and what the old item does not say (who asked, promised to whom, by when) stays empty.
 */
export function convertOldItem(item: OldItem): ConvertedItem {
  const { pm, who } = item, text = item.description?.trim() || undefined, why = pm.why?.trim() || undefined;
  const join = (...parts: Array<string | undefined>) => parts.filter(Boolean).join("\n\n") || undefined;
  const asSolution = !item.typeIsDefault && TEXT_IS_SOLUTION.has(item.kind) || (item.kind === "feature_request" && Boolean(item.partOf));
  const problem = join(asSolution ? why : text, asSolution ? undefined : why, pm.impact?.trim());
  const solution = asSolution ? text : undefined;
  const facts: WorkFacts = {};
  const due = pm.due ? { due: pm.due } : {};
  if (item.typeIsDefault) {
    // Who asked is written on the row; that it was promised is not.
    if (who.length) facts.askedBy = { who, answered: false };
  } else if (item.kind === "commitment") {
    if (who.length) facts.promisedTo = { who, ...due };
  } else if (item.kind === "dependency") {
    facts.waitingOn = { who, ...due };
  } else {
    if (who.length) facts.askedBy = { who, answered: Boolean(pm.answer && pm.answer !== "waiting") || pm.state === "closed" };
    if (item.kind === "bug") facts.bug = pm.severity ? { severity: pm.severity } : {};
  }

  const state = item.problemState ?? pm.state ?? "to_qualify", from = STEP_OF_STATE[state];
  const usual = item.kind === "dependency" ? WAITED_STEPS : item.partOf ? SUB_ITEM_STEPS : USUAL_STEPS;
  const at = from === "new" || from === "closed" ? -1 : WORK_STEPS.indexOf(from);
  const kept = new Set<WorkStep>();
  // The step it is at, what is left of the usual ones after it, and what it holds already.
  for (const step of usual) if (WORK_STEPS.indexOf(step) >= at && from !== "closed") kept.add(step);
  // Nothing to write first for what others owe, nor on a part: its problem is on its item.
  if (at >= 0 && (from !== "problem" || usual.includes("problem"))) kept.add(WORK_STEPS[at]);
  if (problem && !item.partOf) kept.add("problem");
  if (solution) kept.add("solution");
  if (item.studies?.length) kept.add("study");
  if (pm.quarter && pm.quarter !== "later") kept.add("plan");
  const ownDue = pm.due && !facts.promisedTo && !facts.waitingOn ? { due: pm.due } : {};
  return { ...(problem ? { problem } : {}), ...(solution ? { solution } : {}), facts, ...ownDue, steps: WORK_STEPS.filter((step) => kept.has(step)), from };
}

/** What an item holds, as the reading needs it. */
/** The user's word on a step: to do, in progress, or done. */
export type StepWord = "todo" | "doing" | "done";
export const STEP_WORDS: readonly StepWord[] = ["todo", "doing", "done"];

export interface WorkContent {
  pm: Partial<PmMetadata>;
  /** A part of a larger item: its problem and its follow-up are on that item. */
  sub?: boolean;
  problem?: boolean;
  solution?: boolean;
  /** Its parts, with what was decided for each. */
  parts?: Array<{ choice?: string; state?: string }>;
  studies?: Array<{ concluded: boolean }>;
}
export interface WorkReading {
  /** The steps it needs: the ones chosen, and any other already done. */
  steps: WorkStep[];
  step: WorkStep | "open" | "closed";
  state: PmProblemState;
  done: WorkStep[];
  /** The steps behind it, filled in or not. */
  trail: WorkStep[];
  /** Steps added behind where it is, with nothing in them yet. */
  todo: WorkStep[];
  /** The user set the step by hand, and nothing changed since. */
  pinned: boolean;
  /** The steps in progress, in their order: the ones the user said, and a study under way. Several can be. */
  doing: WorkStep[];
  read: WorkStep | "open" | "closed";
}

export const STATE_OF_STEP: Record<WorkStep | "open" | "closed", PmProblemState> = {
  problem: "qualifying", study: "discovery", solution: "defined", plan: "planned", spec: "solution_design",
  delivery: "delivery", follow_up: "measuring", open: "measuring", closed: "closed"
};
const isStep = (value: unknown): value is WorkStep => (WORK_STEPS as readonly unknown[]).includes(value);

/** What each step holds, whatever the user said about it. */
export function workHas(item: WorkContent): Record<WorkStep, boolean> {
  const { pm, sub = false, parts = [], studies = [] } = item;
  const kept = parts.filter((part) => part.choice !== "drop" && part.choice !== "later");
  return {
    problem: sub || Boolean(item.problem),
    study: studies.length > 0 && studies.every((study) => study.concluded),
    solution: sub ? pm.choice === "go" : parts.length ? Boolean(pm.decision?.at) : Boolean(item.solution),
    // A quarter for its discovery only plans the study, not the topic.
    plan: Boolean(pm.quarter && pm.quarter !== "later" && pm.commitment !== "discovery"),
    spec: Boolean(pm.spec),
    delivery: kept.length ? kept.every((part) => part.state === "closed") : Boolean(pm.delivered),
    follow_up: false
  };
}

/**
 * Where an item is, read from what it holds: nobody moves it from step to step.
 * The first step with nothing in it, after the furthest one that is done. A
 * missing information never holds it back: what is behind stays behind, empty.
 * The user's word on a step wins over what it holds: done with nothing in it,
 * in progress although its content is there (the work goes on), or to do. Several
 * steps can be in progress, and one further on can be done first: the item is at
 * the first one in progress, or else read from what it holds.
 */
export function readTopic(item: WorkContent): WorkReading {
  const { pm, sub = false, studies = [] } = item, at = (step: WorkStep) => WORK_STEPS.indexOf(step), said: Partial<Record<string, StepWord>> = pm.progress ?? {};
  const has = workHas(item), mine = (step: WorkStep) => !(sub && step === "problem");
  const is = Object.fromEntries(WORK_STEPS.map((step) => [step, said[step] ? said[step] === "done" : has[step]])) as Record<WorkStep, boolean>;
  const running = said.study === undefined && studies.some((study) => !study.concluded);
  const doing = WORK_STEPS.filter((step) => mine(step) && (said[step] === "doing" || (step === "study" && running)));
  const own = new Set<WorkStep>(pm.steps?.filter(isStep).length ? pm.steps.filter(isStep) : pm.facts?.waitingOn && !item.problem && !sub ? WAITED_STEPS : sub ? SUB_ITEM_STEPS : USUAL_STEPS);
  const floor = isStep(pm.floor) ? at(pm.floor) : -1;
  if (isStep(pm.floor)) own.add(pm.floor);
  const done = WORK_STEPS.filter((step) => is[step] && mine(step));
  for (const step of [...done, ...doing, ...WORK_STEPS.filter((step) => said[step] === "todo" && mine(step))]) own.add(step);
  const steps = WORK_STEPS.filter((step) => own.has(step));
  const todo = steps.filter((step) => (pm.todo?.includes(step) || said[step] === "todo") && !is[step] && !doing.includes(step));
  if (pm.state === "closed") return { steps, step: "closed", state: "closed", done, trail: steps, todo, pinned: false, doing, read: "closed" };
  // A quarter alone does not prove that what comes before it is done.
  const last = Math.max(floor - 1, pm.started ? at("spec") : -1, ...done.filter((step) => step !== "plan").map(at));
  // Where the work is: the first step in progress, or one sent back, or the first empty one after the furthest done.
  const first = doing.at(0) ?? [todo.at(0), steps.find((step) => at(step) > last && !is[step])].filter((step): step is WorkStep => Boolean(step)).sort((a, b) => at(a) - at(b)).at(0);
  const read: WorkStep | "open" = first ?? "open";
  const pinned = Boolean(pm.pin && pm.pin.seen === read && pm.pin.step !== read && isStep(pm.pin.step) && own.has(pm.pin.step));
  const step = pinned ? pm.pin!.step as WorkStep : read;
  const trail = steps.filter((other) => other !== step && !todo.includes(other) && !doing.includes(other) && (step === "open" || at(other) < at(step) || at(other) <= last || is[other]));
  return { steps, step, state: STATE_OF_STEP[step], done, trail, todo, pinned, doing, read };
}
