import { STUDY_TEMPLATES, STUDY_TEMPLATE_PARTS, type PmProblemState } from "./taxonomy.ts";
import type { WorkStep } from "./topic.ts";

/**
 * The path of a topic: its steps, who acts at each, what it is for and what the
 * agent does there. The step a topic is at is read from what it holds (topic.ts),
 * never moved here. The user's settings reword a step.
 */
export const PM_STEP_ACTORS = ["you", "agent", "oneagent", "wait", "external"] as const;
export type PmStepActor = (typeof PM_STEP_ACTORS)[number];

export interface PathStep {
  id: WorkStep | "open" | "closed";
  type: "step" | "end";
  label: string;
  actor?: PmStepActor;
  /** The state a topic has at this step. */
  state?: PmProblemState;
  description?: string;
  agentInstructions?: string;
}
/** What the user changed on a step: its name, its description, what the agent does there, who acts. */
export interface PathStepSettings { label?: string; description?: string; agentInstructions?: string; actor?: PmStepActor }
export interface PathSettings { steps?: Record<string, PathStepSettings> }
export interface TopicPath { id: "path"; label: string; description: string; nodes: PathStep[]; settings?: PathSettings }

const step = (id: PathStep["id"], label: string, actor: PmStepActor, state: PmProblemState, description: string, agentInstructions?: string): PathStep =>
  ({ id, type: "step", label, actor, state, description, ...(agentInstructions ? { agentInstructions } : {}) });

export const TOPIC_PATH: TopicPath = {
  id: "path",
  label: "Topic",
  description: "Every topic walks the same path, with the steps it needs. Its step is read from what is filled in.",
  nodes: [
    step("problem", "Problem", "you", "qualifying", "What goes wrong, and for whom. One sentence is enough for a small item.", "Search the memory for related items, documents and people, and propose what it is, with your reason. Ask about a fact only when it changes what to do next."),
    step("study", "Study", "you", "discovery", "Find out what you do not know yet, with the template that fits.", "Help fill the study from the evidence, never invent figures. Propose the expected outcome and the possible solutions."),
    step("solution", "Solution", "you", "defined", "What you will do about it, or what is decided for each part.", "Prepare the decision: value, effort, what it waits on, and what is already planned in each quarter. Never record the decision yourself."),
    step("plan", "Plan", "you", "planned", "The quarter it is planned for.", "Fill in the quarter, the dates and the priority its texts, its documents or the user give. When nothing says it, show what is already planned and propose; never replace what the user set."),
    step("spec", "Spec", "external", "solution_design", "Its detailed spec, written in BMAD and linked here.", "Prepare the handoff to BMAD; keep only the links to the BMAD documents."),
    step("delivery", "Delivery", "external", "delivery", "Follow it until it is live.", "Read the linked BMAD documents and Jira keys and report their status. Say when what it waits on is late."),
    step("follow_up", "Follow-up", "you", "measuring", "Did it work? Who still needs an answer?", "Draft the answers to the people who asked; the user sends them. Remind the user of the measurement dates."),
    step("open", "Open", "you", "measuring", "Nothing left to do: it stays open until you close it."),
    { id: "closed", type: "end", label: "Closed" }
  ]
};

/** The path with the user's words on its steps. */
export function applyPathSettings(settings: PathSettings | undefined): TopicPath {
  const steps = settings?.steps ?? {};
  if (!Object.keys(steps).length) return TOPIC_PATH;
  return { ...TOPIC_PATH, nodes: TOPIC_PATH.nodes.map((node) => node.type === "step" ? { ...node, ...steps[node.id] } : node), settings };
}

/** Check a change of the user's settings on the path: a value equal to the original is not kept. */
export function normalizePathSettings(raw: unknown): PathSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("The settings of the steps must be a JSON object.");
  const input = raw as Record<string, unknown>;
  for (const key of Object.keys(input)) if (key !== "steps") throw new Error(`Unknown setting: ${key}. Give steps.`);
  const rawSteps = input.steps ?? {};
  if (typeof rawSteps !== "object" || Array.isArray(rawSteps)) throw new Error("steps maps a step to its settings.");
  const steps: Record<string, PathStepSettings> = {};
  for (const [id, value] of Object.entries(rawSteps as Record<string, unknown>)) {
    const node = TOPIC_PATH.nodes.find((candidate) => candidate.id === id && candidate.type === "step");
    if (!node) throw new Error(`A topic has no step ${id}.`);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`Settings of ${id} must be an object.`);
    const own = value as Record<string, unknown>;
    for (const key of Object.keys(own)) if (!["label", "description", "agentInstructions", "actor"].includes(key)) throw new Error(`Unknown setting of ${id}: ${key}.`);
    const out: PathStepSettings = {};
    const label = text(own.label, `${id} name`, false, 120), description = text(own.description, `${id} description`), agentInstructions = text(own.agentInstructions, `${id} agent instructions`);
    if (label && label !== node.label) out.label = label;
    if (description && description !== node.description) out.description = description;
    if (agentInstructions && agentInstructions !== node.agentInstructions) out.agentInstructions = agentInstructions;
    if (own.actor !== undefined && own.actor !== null && own.actor !== "") {
      const actor = choice(own.actor, `${id} actor`, PM_STEP_ACTORS);
      if (actor !== node.actor) out.actor = actor;
    }
    if (Object.keys(out).length) steps[id] = out;
  }
  return Object.keys(steps).length ? { steps } : {};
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
    const id = part.id === undefined || part.id === "" ? `own_${partId(label)}` : String(part.id);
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

const TEXT_LIMIT = 2000;

function text(value: unknown, field: string, required = false, max = TEXT_LIMIT): string | undefined {
  if (value === undefined || value === null || value === "") {
    if (required) throw new Error(`The ${field} is required.`);
    return undefined;
  }
  if (typeof value !== "string") throw new Error(`The ${field} must be text.`);
  const trimmed = value.trim();
  if (!trimmed && required) throw new Error(`The ${field} is required.`);
  if (trimmed.length > max) throw new Error(`The ${field} is too long (${max} characters max).`);
  return trimmed || undefined;
}

function choice<T extends string>(value: unknown, field: string, allowed: readonly T[]): T {
  if (typeof value !== "string" || !(allowed as readonly string[]).includes(value)) {
    throw new Error(`Unknown ${field}: ${String(value)}. Allowed: ${allowed.join(", ")}.`);
  }
  return value as T;
}

const partId = (value: string): string => {
  const id = value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 36).replace(/_+$/g, "");
  return id || "part";
};
