import type { Property } from "./schema.ts";

/**
 * A topic's fields, the same to propose, to create and to change one: what each one is for, and how a source
 * says it, is written here and nowhere else.
 */
const text = (maxLength: number, description: string): Property => ({ type: "string", maxLength, description });
const day = (description: string): Property => ({ type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: `${description} YYYY-MM-DD.` });
export const link = (description: string): Property => ({ type: "string", maxLength: 2048, pattern: "^https://\\S+$", description });
const people = (description: string): Property => ({ type: "array", items: { type: "string", maxLength: 160 }, description });
const ref = (kind: string, description: string): Property => ({ type: "string", maxLength: 256, pattern: `^${kind}:[A-Za-z0-9][A-Za-z0-9._-]*$`, description });
const STEPS = ["problem", "study", "solution", "plan", "spec", "delivery", "follow_up"] as const;
const LEVELS = ["low", "medium", "high", "very_high"] as const;
const FORM = "In English, in Markdown: one or two plain sentences, then a list only if needed, one short line per item. Never one long paragraph, never a copy of the tickets.";

const fields: Record<string, Property> = {
  label: text(300, "Its title, in English."),
  problem: text(200000, `What goes wrong or is needed, and for whom. Left out when the source only says what to do, and on a sub-topic. ${FORM}`),
  solution: text(200000, `What will be done about it. ${FORM}`),
  impact: text(4000, "What it costs today, for whom, with the source's figures."),
  askedBy: people("People or teams who asked for it, by name as said or by kind:id: found, else created."),
  promisedTo: people("People or teams who count on the user for it, when something was promised."),
  waitingOn: { type: "object", description: "Who owes the user something for it, what, and when it is expected.", properties: { who: people("People or teams, by name or kind:id."), what: text(300, "What they owe, in English."), due: day("When it is expected.") } },
  bug: { type: "boolean", description: "Something does not work as expected." },
  severity: { type: "string", enum: ["blocking", "major", "minor"], description: "Of a bug." },
  quarter: { type: "string", pattern: "^(\\d{4}-Q[1-4]|later)$", description: "When the work is planned: YYYY-Qn (“targeted for Q1 2027” is 2027-Q1), or later." },
  commitment: { type: "string", enum: ["discovery", "delivery"], description: "discovery when that quarter is only for its study (“discovery in Q1, delivery in Q2”: quarter 2027-Q1, commitment discovery). delivery is the default." },
  start: day("First planned day, with end."),
  end: day("Last planned day, with start: the quarter follows it."),
  due: { type: "string", pattern: "^\\d{4}-(\\d{2}-\\d{2}|Q[1-4])$", description: "The date it must be ready by or starts to apply: YYYY-MM-DD, or YYYY-Qn (“the law applies from February 2027” is 2027-02-01)." },
  level: { type: "string", enum: ["p1", "p2", "p3", "p4"], description: "Priority in its quarter: p1 critical (a legal obligation, a blocked launch), p2 high, p3 medium, p4 low (“nice to have”)." },
  value: { type: "string", enum: LEVELS, description: "What it brings." },
  effort: { type: "string", enum: LEVELS, description: "How big it is (“2 sprints”, “a small change”)." },
  outcome: { type: "object", description: "What will change once it is done and how it will show. Never invent a figure.", properties: {
    summary: text(8000, "What will change."), guardrails: { type: "array", items: { type: "string", maxLength: 1000 }, description: "What must not get worse." },
    indicators: { type: "array", description: "Replaces the previous ones.", items: { type: "object", required: ["label"], properties: { label: text(500, "What is measured."), baseline: text(200, "Today."), target: text(200, "Aimed at."), measureAt: text(200, "When to measure."), kpi: ref("kpi", "The KPI it feeds, when the memory has it: kpi:id.") } } } } },
  links: { type: "array", description: "Every ticket, document, design or page the source names with its link.", items: { type: "object", required: ["url"], properties: { url: link("https link."), label: text(300, "Its name; a ticket's key.") } } },
  spec: link("The https link to its specification."),
  source: link("The https link it comes from. Never invented."),
  steps: { type: "array", items: { type: "string", enum: STEPS }, description: "The steps it needs, only when they are not the usual ones (problem, solution, delivery, follow_up; a sub-topic: solution, delivery)." },
  delivered: day("The day it was delivered.")
};

export const proposalFields: Record<string, Property> = {
  ...fields,
  verbatim: text(200000, "Their words, exactly as said, in their language."),
  solutions: { type: "array", description: "Only for several possible ways or parts, each followed on its own: they become sub-topics. One alone is the solution.", items: { type: "object", required: ["label"], properties: { label: text(300, "In English."), description: text(200000, "Its solution, in English.") } } },
  partOf: ref("topic", "The topic (topic:id) this one is a sub-topic of."),
  inProgress: { type: "array", items: { type: "string", enum: STEPS }, description: "Steps where the work goes on although their content is written." },
  at: { type: "string", enum: STEPS, description: "Where the work already is, only when the source says it." },
  stepsWhy: text(300, "Why it needs other steps than the usual ones."),
  product: ref("product", "The product it belongs to: product:id."),
  relations: { type: "array", description: "The project it contributes_to, the goal it supports, what it depends_on…", items: { type: "object", required: ["type", "target"], properties: { type: { type: "string", enum: ["contributes_to", "supports", "depends_on", "blocks", "impacts", "addresses", "implements", "related_to", "scoped_to", "requested_by", "reported_by", "owned_by", "informs"] }, target: ref("[a-z][a-z0-9_-]*", "kind:id of an existing entity.") } } },
  evidence: { type: "array", items: ref("[a-z][a-z0-9_-]*", "kind:id."), description: "Existing entities that show it: insights, studies." },
  captureId: text(200, "The document it comes from: always given when there is one.")
};
export const inboxFields: Record<string, Property> = {
  label: text(300, "Its title, in English. Needed for a new topic; with existing, only to change it."),
  existing: ref("topic", "The topic (topic:id) this completes, when the subject already exists."),
  reason: text(2000, "Why you propose it, in one sentence."),
  replaces: text(256, "The Inbox id of your proposal this corrects: give it whole.")
};

export const changeFields: Record<string, Property> = {
  entity: ref("topic", "The topic or sub-topic: topic:id."),
  ...fields,
  askedBy: people("Who asked for it, by name or kind:id. Replaces the previous list, as do promisedTo and waitingOn.who."),
  bug: { type: "boolean", description: "Something does not work as expected; false when it is not a bug after all." },
  links: { ...fields.links, description: "Tickets, documents, designs and pages to add; a link already there takes the new name." },
  progress: { type: "object", description: "Where steps are, as the user or the source says: {solution: \"doing\", plan: \"done\"}. doing even when its content is written; auto goes back to what the topic holds. Never against the user's own word (userSaid in get_topic).", properties: Object.fromEntries(STEPS.map((step) => [step, { type: "string", enum: ["todo", "doing", "done", "auto"] } as Property])) },
  answer: { type: "string", enum: ["waiting", "as_asked", "alternative", "refused", "transferred"], description: "What the people who asked were told." },
  closure: { type: "string", enum: ["solved", "refused", "merged", "on_hold", "transferred"], description: "Closes it, at any step, on the user's word." },
  closeNote: text(300, "Why it is closed, in a few words."),
  step: { type: "string", enum: STEPS, description: "Reopens a closed topic at this step." },
  tracked: { type: "boolean", description: "false: not the user's work; it leaves Product and stays in the memory." },
  clear: { type: "array", items: { type: "string", enum: ["problem", "solution", "impact", "askedBy", "promisedTo", "waitingOn", "bug", "severity", "quarter", "commitment", "dates", "due", "level", "value", "effort", "outcome", "indicators", "guardrails", "links", "spec", "source", "steps", "progress", "step", "delivered", "answer", "closure", "closeNote"] }, description: "Fields to empty (dates: start and end)." }
};

const FACTS = ["askedBy", "promisedTo", "waitingOn", "bug"];

/** A proposal as the memory keeps it: what is good to know about a topic is together there. */
export function asProposal(args: Record<string, unknown>): Record<string, unknown> {
  const facts = Object.fromEntries(FACTS.filter((key) => args[key] !== undefined).map((key) => [key, args[key]]));
  return { ...Object.fromEntries(Object.entries(args).filter(([key]) => !FACTS.includes(key))), ...(Object.keys(facts).length ? { facts } : {}) };
}

/** The change of a topic, as the memory takes it. */
export function asChange({ entity: _entity, clear, askedBy, promisedTo, waitingOn, bug, links, progress, tracked, outcome, ...rest }: Record<string, any>): Record<string, unknown> {
  const change: Record<string, unknown> = { ...rest }, facts: Record<string, unknown> = {}, result: Record<string, unknown> = { ...(outcome ?? {}) };
  if (askedBy) change.askedBy = askedBy;
  if (promisedTo) facts.promisedTo = { who: promisedTo };
  if (waitingOn) facts.waitingOn = waitingOn;
  if (bug !== undefined) facts.bug = bug ? true : null;
  if (links) change.addLinks = links;
  if (progress) change.progress = Object.fromEntries(Object.entries(progress).map(([step, word]) => [step, word === "auto" ? null : word]));
  if (tracked !== undefined) change.tracked = tracked ? null : false;
  // The list replaces the single indicator of older topics.
  if (outcome?.indicators) for (const key of ["label", "kpi", "baseline", "target", "measureAt"]) result[key] = null;
  for (const field of (clear ?? []) as string[]) {
    if (field === "dates") Object.assign(change, { start: null, end: null });
    else if (field === "askedBy") change.askedBy = [];
    else if (field === "indicators" || field === "guardrails") result[field] = null;
    else if (["promisedTo", "waitingOn", "bug"].includes(field)) facts[field] = null;
    else change[field] = null;
  }
  if (Object.keys(result).length && change.outcome !== null) change.outcome = result;
  if (Object.keys(facts).length) change.facts = facts;
  if (!Object.keys(change).length) throw new Error("Give at least one field to change.");
  return change;
}
