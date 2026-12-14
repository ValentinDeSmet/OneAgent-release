import type { PmMetadata, PmProblemState, PmSeverity, PmWorkItemKind } from "./taxonomy.ts";

/**
 * One kind of work item. What used to be its type is now what it holds: a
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

/** What the rule cannot know from the old type: the question to settle. */
export const CONVERSION_DOUBTS = {
  promised_to_whom: "It was a commitment, and nobody is linked to it: was it promised to someone?",
  promised_or_asked: "It was a commitment with no deadline: was it promised, or only asked for?",
  asked_by_whom: "It was a request, and nobody is linked to it: who asked?",
  waiting_on_whom: "It was a dependency, and nobody is linked to it: who is it expected from?",
  no_text: "Nothing is written about it yet."
} as const;
export type ConversionDoubt = keyof typeof CONVERSION_DOUBTS;

/** Today's item, as the conversion needs it: read from the memory, or from a proposal in the Inbox. */
export interface OldWorkItem {
  kind: PmWorkItemKind;
  /** The type was a default, chosen by no one (a row moved from Priorities): it proves nothing. */
  typeIsDefault?: boolean;
  description?: string;
  pm: Partial<PmMetadata>;
  /** Who asked, reported or owes it. */
  who: string[];
  /** A solution attached to a problem. */
  partOf?: string;
  studies?: Array<{ concluded: boolean }>;
  /** A request that waits for its problem is where the problem is. */
  problemState?: PmProblemState;
}

export interface ConvertedWorkItem {
  problem?: string;
  solution?: string;
  facts: WorkFacts;
  /** A deadline that belongs to no fact stays the item's own. */
  due?: string;
  steps: WorkStep[];
  /** Where it is today: the reading never sends it back before this step. */
  from: WorkStep | "closed" | "new";
  doubts: ConversionDoubt[];
}

const STEP_OF_STATE: Record<PmProblemState, ConvertedWorkItem["from"]> = {
  to_qualify: "new", qualifying: "problem", discovery: "study", defined: "solution", planned: "plan",
  solution_design: "spec", delivery: "delivery", measuring: "follow_up", closed: "closed"
};
/** Types whose own text says what is done, and whose "why" says the problem. */
const TEXT_IS_SOLUTION: ReadonlySet<PmWorkItemKind> = new Set(["feature", "commitment", "dependency"]);

/** One old item in the new format. Nothing is dropped: what has no certain answer is a doubt, never a guess. */
export function convertWorkItem(item: OldWorkItem): ConvertedWorkItem {
  const { pm, who } = item, text = item.description?.trim() || undefined, why = pm.why?.trim() || undefined;
  const join = (...parts: Array<string | undefined>) => parts.filter(Boolean).join("\n\n") || undefined;
  const asSolution = TEXT_IS_SOLUTION.has(item.kind);
  const problem = join(asSolution ? why : text, asSolution ? undefined : why, pm.impact?.trim());
  const solution = asSolution ? text : undefined;
  const facts: WorkFacts = {}, doubts: ConversionDoubt[] = [];
  const due = pm.due ? { due: pm.due } : {};
  if (item.typeIsDefault) {
    // Who asked is written on the row; that it was promised is not.
    if (who.length) facts.askedBy = { who, answered: false };
  } else if (item.kind === "commitment") {
    if (who.length) facts.promisedTo = { who, ...due };
    if (!who.length) doubts.push("promised_to_whom"); else if (!pm.due) doubts.push("promised_or_asked");
  } else if (item.kind === "dependency") {
    facts.waitingOn = { who, ...due };
    if (!who.length) doubts.push("waiting_on_whom");
  } else {
    if (who.length) facts.askedBy = { who, answered: Boolean(pm.answer && pm.answer !== "waiting") || pm.state === "closed" };
    else if (item.kind === "feature_request") doubts.push("asked_by_whom");
    if (item.kind === "bug") facts.bug = pm.severity ? { severity: pm.severity } : {};
  }
  if (!problem && !solution) doubts.push("no_text");

  const state = item.problemState ?? pm.state ?? "to_qualify", from = STEP_OF_STATE[state];
  const usual = item.kind === "dependency" ? WAITED_STEPS : item.partOf ? SUB_ITEM_STEPS : USUAL_STEPS;
  const at = from === "new" || from === "closed" ? -1 : WORK_STEPS.indexOf(from);
  const kept = new Set<WorkStep>();
  // The step it is at, what is left of the usual ones after it, and what it holds already.
  for (const step of usual) if (WORK_STEPS.indexOf(step) >= at && from !== "closed") kept.add(step);
  if (at >= 0) kept.add(WORK_STEPS[at]);
  if (problem && !item.partOf) kept.add("problem");
  if (solution) kept.add("solution");
  if (item.studies?.length) kept.add("study");
  if (pm.quarter && pm.quarter !== "later") kept.add("plan");
  const ownDue = pm.due && !facts.promisedTo && !facts.waitingOn ? { due: pm.due } : {};
  return { ...(problem ? { problem } : {}), ...(solution ? { solution } : {}), facts, ...ownDue, steps: WORK_STEPS.filter((step) => kept.has(step)), from, doubts };
}
