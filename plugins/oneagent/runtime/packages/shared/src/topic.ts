import type { PmMetadata, PmProblemState } from "./taxonomy.ts";

/**
 * What a topic holds: a problem, a solution, and facts that can all be true at
 * once. Every topic walks the same path, of which it keeps the steps it needs.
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

/** The user's word on a step: to do, in progress, or done. */
export type StepWord = "todo" | "doing" | "done";
export const STEP_WORDS: readonly StepWord[] = ["todo", "doing", "done"];

/** What a topic holds, as the reading needs it. */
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
