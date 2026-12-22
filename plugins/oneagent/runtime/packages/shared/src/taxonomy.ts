// Controlled vocabularies for the generic OneAgent entity taxonomy.
// See docs spec "OneAgent Entity Taxonomy Evolution".

export const ENTITY_KINDS = [
  "oneagent",
  "domain",
  "subdomain",
  "team",
  "product",
  "repository",
  "project",
  // A time-bounded research effort that reduces uncertainty and concludes with
  // an evidence-backed outcome. Unlike a project, its primary output is learning,
  // not delivery. Captures such as interviews are attached to the discovery.
  "discovery",
  "initiative",
  // What the user works on: a discovery, a project, a feature someone asked for,
  // a bug, a promise or something waited for. It holds its problem (its
  // description) and its solution (metadata.pm.why), its facts, steps and plan;
  // studies, evidence and requests sit inside it. A sub-topic is a topic part_of
  // another one: one way to solve it, or a piece of it (its description is its
  // solution).
  "topic",
  // A capability of a product (described in BMAD, for example). Worked on, it is a topic.
  "feature",
  // A user/stakeholder ask. Distinct from "feature" (built or planned capability):
  // requests can be rejected, or converge into one feature via feature implements
  // feature_request. Typically status candidate + requested_by the person.
  "feature_request",
  // Kinds written before topics: read by the conversion, never created.
  "problem",
  "bug",
  "commitment",
  "dependency",
  "practice",
  "mission",
  // An OKR is one aggregate graph entity. Its key results remain structured
  // children in the entity metadata; they are deliberately not graph nodes.
  "okr",
  // A measurable outcome. Time-series values live in kpi_measurements rather
  // than being duplicated as graph nodes.
  "kpi",
  // A learning or user verbatim worth keeping (reported_by the person, informs
  // the product/feature it is about). Not a durable domain concept.
  "insight",
  "person"
] as const;

// Widened so workspace-defined custom kinds (see WorkspaceTaxonomy) type-check
// everywhere an EntityKind flows; built-in literals keep autocompletion.
export type EntityKind = (typeof ENTITY_KINDS)[number] | (string & {});

// Core kinds carry pipeline semantics (product scoping, related people, workspace
// config, wiki roots) and can never be merged away or deleted. The remaining
// built-ins are "vocabulary": mergeable into another kind via an alias.
export const CORE_ENTITY_KINDS = ["oneagent", "domain", "subdomain", "team", "product", "repository", "discovery", "person"] as const;

export const DISCOVERY_PHASES = ["framing", "planning", "collecting", "synthesizing", "concluded"] as const;
export type DiscoveryPhase = (typeof DISCOVERY_PHASES)[number];

export const DISCOVERY_OUTCOMES = ["validated", "invalidated", "inconclusive", "pivoted", "cancelled"] as const;
export type DiscoveryOutcome = (typeof DISCOVERY_OUTCOMES)[number];

export interface DiscoveryMetadata {
  schemaVersion: 1;
  phase: DiscoveryPhase;
  outcome?: DiscoveryOutcome;
  startedAt?: string;
  targetEndAt?: string;
  concludedAt?: string;
  conclusionCriteria?: string[];
  /** Hypotheses about the problem (never about solutions), written at the start. */
  hypotheses?: DiscoveryHypothesis[];
  /** The study template it was started with: simple, discovery, experiment, functional_design or feasibility. */
  template?: string;
  /** The text of each part of the study, by part id (STUDY_TEMPLATE_PARTS). */
  parts?: Record<string, string>;
  /** When the study was handed to BMAD, and the BMAD document it continues in. */
  handoff?: { at: string; to?: string };
}

/** The templates a study (a discovery entity) starts from. */
export const STUDY_TEMPLATES = ["discovery", "simple", "experiment", "functional_design", "feasibility"] as const;
/**
 * The parts of each study template, in reading order. "text" parts are written in the study;
 * the others show what the memory already holds: the problem's evidence, its expected outcome,
 * the study's hypotheses, the problem's solutions. Every template ends with its decision.
 */
export const STUDY_TEMPLATE_PARTS: Record<(typeof STUDY_TEMPLATES)[number], Array<{ id: string; label: string; kind: "text" | "evidence" | "outcome" | "hypotheses" | "solutions"; hint: string }>> = {
  discovery: [
    { id: "problem", label: "The problem", kind: "text", hint: "Who has it, what happens, how often." },
    { id: "impact", label: "Impact", kind: "text", hint: "What it costs, for whom, with figures." },
    { id: "evidence", label: "Evidence", kind: "evidence", hint: "The facts it rests on." },
    { id: "outcome", label: "Expected outcome", kind: "outcome", hint: "What will change, and how you will know." },
    { id: "hypotheses", label: "Hypotheses", kind: "hypotheses", hint: "What you believe, and what checked it." },
    { id: "options", label: "Options", kind: "solutions", hint: "What could solve it." },
    { id: "decision", label: "Decision", kind: "text", hint: "Whether, when and what." }
  ],
  simple: [
    { id: "context", label: "Context", kind: "text", hint: "Why this comes up now." },
    { id: "known", label: "What we know", kind: "text", hint: "The facts, with their source." },
    { id: "proposal", label: "Proposal", kind: "text", hint: "What you propose." },
    { id: "decision", label: "Decision", kind: "text", hint: "What was decided, and why." }
  ],
  experiment: [
    { id: "hypothesis", label: "Hypothesis", kind: "text", hint: "The risky belief to test." },
    { id: "test", label: "Test", kind: "text", hint: "Method, scope, duration." },
    { id: "success", label: "Success criterion", kind: "text", hint: "What result would prove it." },
    { id: "result", label: "Result", kind: "text", hint: "What happened." },
    { id: "decision", label: "Decision", kind: "text", hint: "What it means for the solution." }
  ],
  functional_design: [
    { id: "tracks", label: "Tracks explored", kind: "text", hint: "The ways it could work, and what each one gives." },
    { id: "direction", label: "Chosen direction", kind: "text", hint: "The track kept, and why." },
    { id: "journeys", label: "User journeys", kind: "text", hint: "Draft: what the user sees and does." },
    { id: "rules", label: "Rules", kind: "text", hint: "Draft: the business rules." },
    { id: "out_of_scope", label: "Out of scope", kind: "text", hint: "What it does not do." },
    { id: "questions", label: "Open questions", kind: "text", hint: "What is left to settle." },
    { id: "decision", label: "Decision", kind: "text", hint: "Build it, adapt it, or drop it." }
  ],
  feasibility: [
    { id: "check", label: "What to check", kind: "text", hint: "The questions to answer." },
    { id: "systems", label: "Systems and teams touched", kind: "text", hint: "Who and what it depends on." },
    { id: "options", label: "Options and effort", kind: "text", hint: "The ways to do it, and what each costs." },
    { id: "risks", label: "Risks", kind: "text", hint: "What could go wrong." },
    { id: "decision", label: "Decision", kind: "text", hint: "Feasible or not, at what cost." }
  ]
};
export const DISCOVERY_HYPOTHESIS_STATUSES = ["open", "supported", "refuted"] as const;
export type DiscoveryHypothesisStatus = (typeof DISCOVERY_HYPOTHESIS_STATUSES)[number];
export interface DiscoveryHypothesis {
  id: string;
  statement: string;
  status: DiscoveryHypothesisStatus;
}

export interface DiscoveryEntityMetadata extends Record<string, unknown> {
  discovery: DiscoveryMetadata;
}

/**
 * Product-management fields shared by every entity kind (metadata.pm). The
 * "why" is the one-line reason any request, solution or project exists; the
 * problem-only fields carry the workflow state and the expected outcome.
 */
export const PM_HORIZONS = ["now", "next", "later"] as const;
export type PmHorizon = (typeof PM_HORIZONS)[number];
// Order of a full workflow: discovery validates the problem before it is
// defined; solution design ("how might we solve this?") always follows it.
// "planned": a solution chosen with its quarter, not yet specified.
export const PM_PROBLEM_STATES = ["to_qualify", "qualifying", "discovery", "defined", "planned", "solution_design", "delivery", "measuring", "closed"] as const;
export type PmProblemState = (typeof PM_PROBLEM_STATES)[number];
export const PM_CLOSURES = ["solved", "refused", "merged", "on_hold", "transferred"] as const;
export type PmClosure = (typeof PM_CLOSURES)[number];
export const PM_REQUEST_ANSWERS = ["waiting", "attached", "as_asked", "alternative", "refused", "transferred"] as const;
export type PmRequestAnswer = (typeof PM_REQUEST_ANSWERS)[number];
export const PM_LEVELS = ["low", "medium", "high", "very_high"] as const;
export type PmLevel = (typeof PM_LEVELS)[number];
/**
 * What the user works on in the Product space is a topic. The other kinds were
 * written before topics: a problem was the main item, a feature worked on was
 * one of its solutions, and the four others were types that became facts. They
 * are read by the conversion, never created.
 */
export const TOPIC_KIND = "topic" as const;
export const PM_ITEM_KINDS = [TOPIC_KIND, "problem", "feature_request", "bug", "commitment", "dependency", "feature"] as const;
export type PmItemKind = (typeof PM_ITEM_KINDS)[number];
/** What used to be a type and is now a fact of a topic: read for the conversion, never created. */
export const PM_FORMER_KINDS = ["feature_request", "bug", "commitment", "dependency"] as const;
export const isFormerWorkKind = (kind: unknown): boolean => (PM_FORMER_KINDS as readonly unknown[]).includes(kind);
/** Written before topics, never created again: the four former types, and the problem that was the main item. */
export const isRetiredWorkKind = (kind: unknown): boolean => kind === "problem" || isFormerWorkKind(kind);
export const FORMER_KIND_MESSAGE = "What the user works on is a topic: create it as a topic (propose_topic, or topic create) with its problem and solution, and say who asked, who it is promised to, who it waits on or that it is a bug as facts.";
/** What the decision on a problem says about one of its solutions: do it, study it first, later, or drop it. */
export const PM_SOLUTION_CHOICES = ["go", "study", "later", "drop"] as const;
export type PmSolutionChoice = (typeof PM_SOLUTION_CHOICES)[number];
export const PM_SEVERITIES = ["blocking", "major", "minor"] as const;
export type PmSeverity = (typeof PM_SEVERITIES)[number];
/** Where a request goes once its need is understood. */
export const PM_ROUTES = ["problem", "small_change", "refused", "transferred"] as const;
/** What a request can be sorted as: a route of its own workflow, or another kind it becomes. */
export const PM_SORTS = ["problem", "solution", "bug", "commitment", "refused", "transferred"] as const;
export type PmSort = (typeof PM_SORTS)[number];
/** The agent's suggestion for sorting a request: nothing changes before the user uses it. */
export interface PmSortHint {
  as: PmSort;
  why?: string;
  /** An existing problem (or solution) the request belongs to, as kind:id. */
  target?: string;
}
/** Priority level inside a planned quarter: P1 critical … P4 low. */
export const PM_PRIORITY_LEVELS = ["p1", "p2", "p3", "p4"] as const;
export type PmPriorityLevel = (typeof PM_PRIORITY_LEVELS)[number];
/** The quarter a day falls in: 2027-02-15 → 2027-Q1. */
export function pmQuarterOf(day: string): string {
  return `${day.slice(0, 4)}-Q${Math.floor((Number(day.slice(5, 7)) - 1) / 3) + 1}`;
}
/** The quarter n quarters after a given one: 2026-Q4 + 1 → 2027-Q1. */
export function pmShiftQuarter(quarter: string, n: number): string {
  const index = Number(quarter.slice(0, 4)) * 4 + Number(quarter.slice(6)) - 1 + n;
  return `${Math.floor(index / 4)}-Q${(index % 4) + 1}`;
}
/** Older roadmap horizons read as quarters: now → the current one, next → the following one. */
export function pmQuarterFromHorizon(horizon: string | undefined, today: string): string | undefined {
  if (horizon === "now") return pmQuarterOf(today);
  if (horizon === "next") return pmShiftQuarter(pmQuarterOf(today), 1);
  if (horizon === "later") return "later";
  return undefined;
}
export type PmRoute = (typeof PM_ROUTES)[number];
export const isPmItemKind = (kind: unknown): kind is PmItemKind => typeof kind === "string" && (PM_ITEM_KINDS as readonly string[]).includes(kind);
/** A deadline is a day (exact) or a quarter (approximate): 2027-03-31 or 2027-Q1. */
export function pmDueKind(value: string | undefined): "exact" | "quarter" | undefined {
  if (!value) return undefined;
  if (/^\d{4}-Q[1-4]$/.test(value)) return "quarter";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value) return "exact";
  return undefined;
}
/** The last day a deadline allows: the day itself, or the last day of its quarter. */
export function pmDueDay(value: string | undefined): string | undefined {
  const kind = pmDueKind(value);
  if (kind === "exact") return value;
  if (kind === "quarter") return `${value!.slice(0, 4)}-${({ Q1: "03-31", Q2: "06-30", Q3: "09-30", Q4: "12-31" } as Record<string, string>)[value!.slice(5)]}`;
  return undefined;
}

/** One way to tell the outcome is reached: today's value, the target, when it is measured, and what was measured. */
export interface PmIndicator {
  label: string;
  baseline?: string;
  target?: string;
  measureAt?: string;
  kpi?: string;
  measured?: string;
}

/**
 * The expected outcome: what will change, in free text, as many indicators as
 * needed, and what must not get worse. Older outcomes carry a single indicator
 * in label/baseline/target/measureAt/kpi: they are read as the first indicator.
 */
export interface PmOutcome {
  summary?: string;
  indicators?: PmIndicator[];
  label?: string;
  kpi?: string;
  baseline?: string;
  target?: string;
  measureAt?: string;
  guardrails?: string[];
}

/** The indicators of an outcome, older single-indicator outcomes included. */
export function pmIndicatorsOf(outcome: PmOutcome | undefined): PmIndicator[] {
  if (!outcome) return [];
  if (outcome.indicators?.length) return outcome.indicators;
  return outcome.label ? [{ label: outcome.label, ...(outcome.baseline ? { baseline: outcome.baseline } : {}), ...(outcome.target ? { target: outcome.target } : {}), ...(outcome.measureAt ? { measureAt: outcome.measureAt } : {}), ...(outcome.kpi ? { kpi: outcome.kpi } : {}) }] : [];
}

/** The decision recorded on a problem: when, and why (reused in the answers to the requesters). */
export interface PmDecision {
  at: string;
  reason?: string;
}

export interface PmMetadata {
  schemaVersion: 1;
  why?: string;
  horizon?: PmHorizon;
  answer?: PmRequestAnswer;
  state?: PmProblemState;
  closure?: PmClosure;
  value?: PmLevel;
  effort?: PmLevel;
  outcome?: PmOutcome;
  /** Workflow template id (see pm-workflows.ts) and the current step in it. */
  workflow?: string;
  step?: string;
  /** Deadline: a constraint, never a priority (YYYY-MM-DD or YYYY-Qn). */
  due?: string;
  /** Bug only: how bad it is. An input to the roadmap decision. */
  severity?: PmSeverity;
  /** Request only: where it goes once its need is understood. */
  route?: PmRoute;
  /** Where the item comes from: the link to its origin, such as the row of a shared sheet (https). */
  source?: string;
  /** Order inside its roadmap horizon (0 first). The roadmap is the only priority. */
  rank?: number;
  /** false: "not my work" — the item leaves the Product space and stays in the memory. */
  tracked?: false;
  /** The quarter the work is planned for (YYYY-Qn), or "later". Replaces the now/next/later horizon. */
  quarter?: string;
  /** What its quarter commits to: "discovery" when only its study is planned there. Absent: the whole topic, up to its delivery. */
  commitment?: PmCommitment;
  /** Priority level inside the quarter: p1 critical … p4 low. */
  level?: PmPriorityLevel;
  /** Planned dates of the work (YYYY-MM-DD), set together; the quarter follows the end. Distinct from the deadline. */
  start?: string;
  end?: string;
  /** Criteria the user judged met, per workflow step (step id → criterion labels). */
  ticks?: Record<string, string[]>;
  /** The workflow nodes the item went through, oldest first (for "back" and the path drawn on the canvas). */
  trail?: string[];
  /** The day it entered its current phase (YYYY-MM-DD): boards show how long it stays there. */
  stateSince?: string;
  /** Solution only: what the problem's decision says about it, and the day. */
  choice?: PmSolutionChoice;
  choiceAt?: string;
  /** Problem only: the decision on its solutions. */
  decision?: PmDecision;
  /** Problem only: what it costs, for whom, with figures. Its studies and solutions read it here. */
  impact?: string;
  /** Request only: the agent's suggestion for sorting it. */
  sortHint?: PmSortHint;
  /** Good to know: several can be true at once, none is needed. Who asked is a link (requested_by), with `answer`. */
  facts?: PmFacts;
  /** The steps this item needs, when they are not the usual ones. */
  steps?: string[];
  /** The step it had reached before its conversion: the reading never sends it back before it. */
  floor?: string;
  /** The step the user set by hand, and the one that was read then: it holds until the reading changes. */
  pin?: { step: string; seen: string };
  /** Steps the user added behind where it is: to do, until their content is there. */
  todo?: string[];
  /** The user's word on a step, which wins over what it holds: to do, in progress (the work goes on), or done. */
  progress?: Record<string, "todo" | "doing" | "done">;
  /** Its tickets, documents and pages elsewhere (Jira, a spec, a design), each with its https link and a name. */
  links?: PmLink[];
  /** The day the work started and the day it was delivered. */
  started?: string;
  delivered?: string;
  /** Where its spec is: a BMAD document or any link. */
  spec?: string;
  /** Why it was closed, in a sentence. */
  closeNote?: string;
  /** What happened on it and no date says elsewhere: something received, a promise made. */
  history?: PmEvent[];
  /** What people asked, in their words, once their request joined this item. */
  asked?: PmAsked[];
  /** The items on the same subject merged into this one, with the text that was not kept. */
  merged?: PmMerged[];
  /** What it was before there was one kind of topic. */
  converted?: PmConverted;
}

export interface PmFacts {
  promisedTo?: { who: string[] };
  waitingOn?: { who: string[]; what?: string; due?: string };
  bug?: true;
}
export interface PmEvent { at: string; title: string; kind?: string }
export interface PmAsked { label: string; words?: string; who?: string[]; at?: string }
/** A ticket, a document or a page elsewhere, about the item. */
export interface PmLink { url: string; label?: string }
export interface PmMerged { at: string; label: string; problem?: string; solution?: string }
export interface PmConverted { at: string; kind: string; id: string; step?: string; state?: string; /** The day the agent read it again and found nothing to sort, or the user accepted what it proposed. */ readAt?: string }

export interface CustomEntityKindConfig {
  id: string;
  label: string;
  /** Node color (hex). The cockpit derives a readable variant per theme. */
  color?: string;
  /** "When to use" — injected into the curation prompt so the agent classifies into it. */
  description: string;
  createdAt?: string;
  updatedAt?: string;
}

export type RelationCategory = "structural" | "work" | "people" | "practice_mission";

export interface CustomRelationTypeConfig {
  type: string;
  category: RelationCategory;
  /** How to read the relation, e.g. "A informed_by B reads: A is informed by B". */
  reading?: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RelationTypeAlias {
  into: string;
  /** The aliased type is the semantic inverse of the target: swap source and target on remap. */
  swapDirection?: boolean;
}

/** Workspace-editable taxonomy stored in .work-memory/taxonomy.json. */
export interface WorkspaceTaxonomy {
  customEntityKinds: CustomEntityKindConfig[];
  /** Merged-away kinds: any read or write of the key kind resolves to the value kind. */
  entityKindAliases: Record<string, string>;
  customRelationTypes: CustomRelationTypeConfig[];
  relationTypeAliases: Record<string, RelationTypeAlias>;
}

export function emptyWorkspaceTaxonomy(): WorkspaceTaxonomy {
  return { customEntityKinds: [], entityKindAliases: {}, customRelationTypes: [], relationTypeAliases: {} };
}

export const ENTITY_STATUSES = ["active", "inactive", "candidate", "archived"] as const;
export type EntityStatus = (typeof ENTITY_STATUSES)[number];

export const ENTITY_FOCUS_LEVELS = ["primary", "supporting", "informational"] as const;
export type EntityFocusLevel = (typeof ENTITY_FOCUS_LEVELS)[number];

export const CONTENT_TYPES = [
  "document",
  "note",
  "meeting",
  "user_interview",
  "one_to_one",
  "monthly_update",
  "mission_review",
  "feedback",
  "development_plan",
  "idea",
  "feature_idea",
  "feature_request",
  "insight",
  "research",
  "strategy",
  "okr",
  "guide",
  "best_practice",
  "decision",
  "risk",
  "question",
  "flow",
  "raw_input"
] as const;

export type ContentType = (typeof CONTENT_TYPES)[number];

export const CAPTURE_STATUSES = ["captured", "reviewed", "archived", "superseded"] as const;
export type CaptureStatus = (typeof CAPTURE_STATUSES)[number];

export const CAPTURE_SOURCE_KINDS = ["paste", "file", "clipboard", "copilot", "manual", "import"] as const;
export type CaptureSourceKind = (typeof CAPTURE_SOURCE_KINDS)[number];

export const CAPTURE_SOURCE_ORIGINS = [
  "cockpit",
  "cli",
  "copilot_tool",
  "vscode_command",
  "external_import"
] as const;
export type CaptureSourceOrigin = (typeof CAPTURE_SOURCE_ORIGINS)[number];

export const INGESTION_STATUSES = [
  "not_ingested",
  "queued",
  "indexing",
  "indexed",
  "failed",
  "stale"
] as const;
export type IngestionStatus = (typeof INGESTION_STATUSES)[number];

// Curation turns a raw capture into classified, related knowledge. A wiki synthesis is optional.
export const CURATION_STATUSES = ["pending", "curating", "curated", "failed"] as const;
export type CurationStatus = (typeof CURATION_STATUSES)[number];

// Relation types grouped per the spec; flattened into a single controlled set.
export const STRUCTURAL_RELATIONS = [
  "contains",
  "part_of",
  "owns",
  "owned_by",
  "scoped_to",
  "depends_on",
  "related_to"
] as const;

export const WORK_RELATIONS = [
  "drives",
  "supports",
  "contributes_to",
  "blocks",
  "impacts",
  "informs",
  "implements",
  "validates",
  "supersedes",
  // A solution (feature), discovery or project that answers a problem.
  "addresses"
] as const;

export const PERSON_RELATIONS = [
  "subject",
  "owner",
  "reviewer",
  "manager",
  "stakeholder_of",
  "requested_by",
  "reported_by",
  "contact_for",
  "expert_on",
  "decision_maker_for",
  "contributor_to"
] as const;

export const PRACTICE_MISSION_RELATIONS = [
  "has_okr",
  "applies_practice",
  "development_area",
  "measured_by",
  "informs_mission",
  "tracks_progress_for",
  "discussed_in"
] as const;

export const RELATION_TYPES = [
  ...STRUCTURAL_RELATIONS,
  ...WORK_RELATIONS,
  ...PERSON_RELATIONS,
  ...PRACTICE_MISSION_RELATIONS
] as const;

export type RelationType = (typeof RELATION_TYPES)[number];

export const DEFAULT_ENTITY_KIND: EntityKind = "oneagent";
export const DEFAULT_ENTITY_ID = "oneagent";
export const DEFAULT_ENTITY_LABEL = "OneAgent";
export const DEFAULT_RELATION_TYPE: RelationType = "related_to";

// The taxonomy is per-workspace: loadConfig() calls configureTaxonomy() once the
// workspace's taxonomy.json is read, extending the controlled vocabularies for
// the lifetime of the process. Deterministic: one workspace per process.
let activeTaxonomy: WorkspaceTaxonomy = emptyWorkspaceTaxonomy();
const CUSTOM_ENTITY_KIND_SET = new Set<string>();
const CUSTOM_RELATION_TYPE_SET = new Set<string>();

export function configureTaxonomy(taxonomy: WorkspaceTaxonomy | undefined): void {
  activeTaxonomy = taxonomy ?? emptyWorkspaceTaxonomy();
  CUSTOM_ENTITY_KIND_SET.clear();
  for (const kind of activeTaxonomy.customEntityKinds) {
    CUSTOM_ENTITY_KIND_SET.add(kind.id);
  }
  for (const alias of Object.keys(activeTaxonomy.entityKindAliases)) {
    CUSTOM_ENTITY_KIND_SET.add(alias);
  }
  CUSTOM_RELATION_TYPE_SET.clear();
  for (const relation of activeTaxonomy.customRelationTypes) {
    CUSTOM_RELATION_TYPE_SET.add(relation.type);
  }
  for (const alias of Object.keys(activeTaxonomy.relationTypeAliases)) {
    CUSTOM_RELATION_TYPE_SET.add(alias);
  }
}

export function activeWorkspaceTaxonomy(): WorkspaceTaxonomy {
  return activeTaxonomy;
}

export function isCoreEntityKind(kind: string): boolean {
  return (CORE_ENTITY_KINDS as readonly string[]).includes(kind);
}

export function isBuiltinEntityKind(kind: string): boolean {
  return (ENTITY_KINDS as readonly string[]).includes(kind);
}

/** Follow entity-kind aliases (bounded, cycle-safe) to the effective kind. */
export function resolveEntityKind(kind: string): string {
  let current = kind;
  for (let hop = 0; hop < 5; hop += 1) {
    const next = activeTaxonomy.entityKindAliases[current];
    if (!next || next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** Follow relation-type aliases; swapDirection composes across hops (XOR). */
export function resolveRelationType(type: string): { type: string; swapDirection: boolean } {
  let current = type;
  let swap = false;
  for (let hop = 0; hop < 5; hop += 1) {
    const alias = activeTaxonomy.relationTypeAliases[current];
    if (!alias || alias.into === current) {
      return { type: current, swapDirection: swap };
    }
    swap = alias.swapDirection ? !swap : swap;
    current = alias.into;
  }
  return { type: current, swapDirection: swap };
}

const ENTITY_KIND_SET = new Set<string>(ENTITY_KINDS);
const ENTITY_STATUS_SET = new Set<string>(ENTITY_STATUSES);
const ENTITY_FOCUS_LEVEL_SET = new Set<string>(ENTITY_FOCUS_LEVELS);
const DISCOVERY_PHASE_SET = new Set<string>(DISCOVERY_PHASES);
const DISCOVERY_OUTCOME_SET = new Set<string>(DISCOVERY_OUTCOMES);
const CONTENT_TYPE_SET = new Set<string>(CONTENT_TYPES);
const CAPTURE_STATUS_SET = new Set<string>(CAPTURE_STATUSES);
const CAPTURE_SOURCE_KIND_SET = new Set<string>(CAPTURE_SOURCE_KINDS);
const CAPTURE_SOURCE_ORIGIN_SET = new Set<string>(CAPTURE_SOURCE_ORIGINS);
const INGESTION_STATUS_SET = new Set<string>(INGESTION_STATUSES);
const CURATION_STATUS_SET = new Set<string>(CURATION_STATUSES);
const RELATION_TYPE_SET = new Set<string>(RELATION_TYPES);

export function isEntityKind(value: unknown): value is EntityKind {
  return typeof value === "string" && (ENTITY_KIND_SET.has(value) || CUSTOM_ENTITY_KIND_SET.has(value));
}

export function isContentType(value: unknown): value is ContentType {
  return typeof value === "string" && CONTENT_TYPE_SET.has(value);
}

export function isRelationType(value: unknown): value is RelationType {
  return typeof value === "string" && (RELATION_TYPE_SET.has(value) || CUSTOM_RELATION_TYPE_SET.has(value));
}

export function isCaptureStatus(value: unknown): value is CaptureStatus {
  return typeof value === "string" && CAPTURE_STATUS_SET.has(value);
}

export function isCaptureSourceKind(value: unknown): value is CaptureSourceKind {
  return typeof value === "string" && CAPTURE_SOURCE_KIND_SET.has(value);
}

export function isCaptureSourceOrigin(value: unknown): value is CaptureSourceOrigin {
  return typeof value === "string" && CAPTURE_SOURCE_ORIGIN_SET.has(value);
}

export function isIngestionStatus(value: unknown): value is IngestionStatus {
  return typeof value === "string" && INGESTION_STATUS_SET.has(value);
}

export function isCurationStatus(value: unknown): value is CurationStatus {
  return typeof value === "string" && CURATION_STATUS_SET.has(value);
}

export function assertCurationStatus(value: unknown): CurationStatus {
  if (!isCurationStatus(value)) {
    throw new Error(`Unknown curation status: ${String(value)}. Allowed: ${CURATION_STATUSES.join(", ")}.`);
  }
  return value;
}

export function isEntityStatus(value: unknown): value is EntityStatus {
  return typeof value === "string" && ENTITY_STATUS_SET.has(value);
}

export function isEntityFocusLevel(value: unknown): value is EntityFocusLevel {
  return typeof value === "string" && ENTITY_FOCUS_LEVEL_SET.has(value);
}

export function isDiscoveryPhase(value: unknown): value is DiscoveryPhase {
  return typeof value === "string" && DISCOVERY_PHASE_SET.has(value);
}

export function isDiscoveryOutcome(value: unknown): value is DiscoveryOutcome {
  return typeof value === "string" && DISCOVERY_OUTCOME_SET.has(value);
}

/**
 * Validate and normalize the structured part of discovery entity metadata.
 * Unknown top-level metadata is preserved so generic entity capabilities remain
 * composable, while the discovery lifecycle itself stays a controlled contract.
 */
export function normalizeDiscoveryEntityMetadata(
  metadata: Record<string, unknown> | undefined
): DiscoveryEntityMetadata {
  const root = metadata ?? {};
  const raw = root.discovery;
  if (raw !== undefined && (!raw || typeof raw !== "object" || Array.isArray(raw))) {
    throw new Error("Discovery metadata must contain a discovery object.");
  }
  const input = (raw ?? {}) as Record<string, unknown>;
  const phase = input.phase ?? "framing";
  if (!isDiscoveryPhase(phase)) {
    throw new Error(`Unknown discovery phase: ${String(phase)}. Allowed: ${DISCOVERY_PHASES.join(", ")}.`);
  }
  const outcome = input.outcome;
  if (outcome !== undefined && outcome !== null && !isDiscoveryOutcome(outcome)) {
    throw new Error(`Unknown discovery outcome: ${String(outcome)}. Allowed: ${DISCOVERY_OUTCOMES.join(", ")}.`);
  }
  // A discovery concludes with its outcome; other study templates conclude with their Decision part.
  const studyTemplate = input.template === undefined || input.template === null || input.template === "" ? "discovery" : input.template;
  if (phase === "concluded" && !outcome && studyTemplate === "discovery") {
    throw new Error("A concluded discovery requires an outcome.");
  }
  if (phase !== "concluded" && outcome) {
    throw new Error("A discovery outcome can only be set when phase is concluded.");
  }
  const conclusionCriteria = input.conclusionCriteria;
  if (conclusionCriteria !== undefined && (
    !Array.isArray(conclusionCriteria)
    || conclusionCriteria.some((criterion) => typeof criterion !== "string" || !criterion.trim())
  )) {
    throw new Error("Discovery conclusionCriteria must be an array of non-empty strings.");
  }
  let hypotheses: DiscoveryHypothesis[] | undefined;
  if (input.hypotheses !== undefined && input.hypotheses !== null) {
    if (!Array.isArray(input.hypotheses) || input.hypotheses.length > 30) throw new Error("Discovery hypotheses must be a list of at most 30 items.");
    const used = new Set<string>();
    hypotheses = input.hypotheses.map((entry, index) => {
      const value = typeof entry === "string" ? { statement: entry } : entry;
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`Discovery hypothesis ${index + 1} must be text or an object.`);
      const item = value as Record<string, unknown>;
      const statement = typeof item.statement === "string" ? item.statement.trim() : "";
      if (!statement || statement.length > 500) throw new Error(`Discovery hypothesis ${index + 1} needs a statement of at most 500 characters.`);
      const status = item.status ?? "open";
      if (!(DISCOVERY_HYPOTHESIS_STATUSES as readonly unknown[]).includes(status)) throw new Error(`Unknown hypothesis status: ${String(status)}. Allowed: ${DISCOVERY_HYPOTHESIS_STATUSES.join(", ")}.`);
      let id = typeof item.id === "string" && /^h[0-9]{1,3}$/.test(item.id) && !used.has(item.id) ? item.id : "";
      for (let n = index + 1; !id || used.has(id); n += 1) id = `h${n}`;
      used.add(id);
      return { id, statement, status: status as DiscoveryHypothesisStatus };
    });
  }
  for (const key of ["startedAt", "targetEndAt", "concludedAt"] as const) {
    const value = input[key];
    if (value !== undefined && (typeof value !== "string" || !Number.isFinite(Date.parse(value)))) {
      throw new Error(`Discovery ${key} must be an ISO date or date-time string.`);
    }
  }
  const template = input.template === undefined || input.template === null || input.template === "" ? undefined : input.template;
  if (template !== undefined && !(STUDY_TEMPLATES as readonly unknown[]).includes(template)) throw new Error(`Unknown study template: ${String(template)}. Allowed: ${STUDY_TEMPLATES.join(", ")}.`);
  // The text of each part of the study, by part id (see STUDY_TEMPLATE_PARTS).
  let parts: Record<string, string> | undefined;
  if (input.parts !== undefined && input.parts !== null) {
    if (typeof input.parts !== "object" || Array.isArray(input.parts)) throw new Error("Study parts must map a part id to its text.");
    const entries = Object.entries(input.parts as Record<string, unknown>).filter(([, text]) => text !== null && text !== undefined && text !== "");
    if (entries.length > 30) throw new Error("A study has at most 30 parts.");
    parts = Object.fromEntries(entries.map(([id, text]) => {
      if (!/^[a-z][a-z0-9_]{0,40}$/.test(id)) throw new Error(`Invalid study part id: ${id}.`);
      if (typeof text !== "string") throw new Error(`Study part ${id} must be text.`);
      const trimmed = text.trim();
      if (trimmed.length > PM_LONG_TEXT) throw new Error(`Study part ${id} is too long (${PM_LONG_TEXT} characters max).`);
      return [id, trimmed];
    }).filter(([, text]) => text));
  }
  // When the study was handed to BMAD: the spec continues there, from this study.
  let handoff: { at: string; to?: string } | undefined;
  if (input.handoff !== undefined && input.handoff !== null) {
    const raw = input.handoff as Record<string, unknown>;
    if (typeof raw !== "object" || Array.isArray(raw) || typeof raw.at !== "string" || !Number.isFinite(Date.parse(raw.at))) throw new Error("A study handoff needs its date (handoff.at).");
    if (raw.to !== undefined && (typeof raw.to !== "string" || raw.to.length > 500)) throw new Error("handoff.to is the BMAD document, as text.");
    handoff = { at: raw.at, ...(typeof raw.to === "string" && raw.to.trim() ? { to: raw.to.trim() } : {}) };
  }
  return {
    ...root,
    discovery: {
      schemaVersion: 1,
      phase,
      ...(outcome ? { outcome } : {}),
      ...(typeof input.startedAt === "string" ? { startedAt: input.startedAt } : {}),
      ...(typeof input.targetEndAt === "string" ? { targetEndAt: input.targetEndAt } : {}),
      ...(typeof input.concludedAt === "string" ? { concludedAt: input.concludedAt } : {}),
      ...(Array.isArray(conclusionCriteria) ? { conclusionCriteria: conclusionCriteria.map((criterion) => criterion.trim()) } : {}),
      ...(hypotheses?.length ? { hypotheses } : {}),
      ...(template ? { template: template as string } : {}),
      ...(parts && Object.keys(parts).length ? { parts } : {}),
      ...(handoff ? { handoff } : {})
    }
  };
}

const PM_TEXT_LIMIT = 2000;

function pmText(value: unknown, field: string, limit = PM_TEXT_LIMIT): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") throw new Error(`Product field ${field} must be text.`);
  const trimmed = value.trim();
  if (trimmed.length > limit) throw new Error(`Product field ${field} is too long (${limit} characters max).`);
  return trimmed || undefined;
}

const PM_WORKFLOW_ID = /^[a-z][a-z0-9_-]{0,63}$/;

function pmId(value: unknown, field: string): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string" || !PM_WORKFLOW_ID.test(value)) throw new Error(`Product field ${field} must be a lowercase id (letters, digits, - or _).`);
  return value;
}

function pmChoice<T extends string>(value: unknown, field: string, allowed: readonly T[]): T | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string" || !(allowed as readonly string[]).includes(value)) {
    throw new Error(`Unknown product ${field}: ${String(value)}. Allowed: ${allowed.join(", ")}.`);
  }
  return value as T;
}

/** What a quarter commits to: only the discovery (its study), or, absent, the whole topic up to its delivery. */
export const PM_COMMITMENTS = ["discovery", "delivery"] as const;
export type PmCommitment = "discovery";

/** "delivery" is what a quarter commits to when nothing is said: it is not stored. */
function pmCommitment(value: unknown): PmCommitment | undefined {
  const choice = pmChoice(value, "commitment", PM_COMMITMENTS);
  return choice === "discovery" ? choice : undefined;
}

function pmQuarter(value: unknown): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string" || !(/^\d{4}-Q[1-4]$/.test(value) || value === "later")) throw new Error("Product field quarter must be a quarter (YYYY-Qn) or later.");
  return value;
}

function pmDay(value: unknown, field: string): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`)) || new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value) throw new Error(`Product field ${field} must be a day (YYYY-MM-DD).`);
  return value;
}

function pmTrail(value: unknown): string[] | undefined {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value) || value.some((id) => typeof id !== "string" || !PM_WORKFLOW_ID.test(id))) throw new Error("Product field trail must be a list of workflow node ids.");
  const trail = (value as string[]).slice(-30);
  return trail.length ? trail : undefined;
}

function pmTicks(value: unknown): Record<string, string[]> | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "object" || Array.isArray(value)) throw new Error("Product field ticks must map a step id to criterion labels.");
  const entries = Object.entries(value as Record<string, unknown>).map(([step, labels]): [string, string[]] => {
    if (!PM_WORKFLOW_ID.test(step)) throw new Error(`Invalid step id in ticks: ${step}.`);
    if (!Array.isArray(labels) || labels.length > 20 || labels.some((label) => typeof label !== "string" || !label.trim() || label.length > 300)) throw new Error(`Ticks of ${step} must be at most 20 criterion labels.`);
    return [step, [...new Set((labels as string[]).map((label) => label.trim()))]];
  }).filter(([, labels]) => labels.length);
  if (entries.length > 30) throw new Error("Too many steps in ticks.");
  return entries.length ? Object.fromEntries(entries) : undefined;
}

/**
 * Validate metadata.pm. Empty values drop the field; a closure is only kept on a
 * closed problem. Returns undefined when nothing is left.
 */
/** A link to where an item comes from: an https URL without credentials (for example the row of a shared sheet). */
export function pmSourceUrl(value: unknown): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const text = typeof value === "string" ? value.trim() : "";
  let url: URL | undefined;
  try { url = new URL(text); } catch { url = undefined; }
  if (!url || url.protocol !== "https:" || url.username || url.password || text.length > 2048) throw new Error("Product field source must be an https link (2048 characters at most, no credentials).");
  return url.href;
}

function pmSortHint(value: unknown): PmSortHint | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "object" || Array.isArray(value)) throw new Error("Product field sortHint must be an object: as, why, target.");
  const raw = value as Record<string, unknown>;
  const as = pmChoice(raw.as, "sortHint.as", PM_SORTS);
  if (!as) throw new Error("A sort suggestion needs what the request is (sortHint.as).");
  const why = pmText(raw.why, "sortHint.why", 300);
  const target = pmText(raw.target, "sortHint.target", 300);
  if (target && !/^[a-z][a-z0-9_]*:[A-Za-z0-9][A-Za-z0-9._-]*$/.test(target)) throw new Error("sortHint.target must be kind:id.");
  return { as, ...(why ? { why } : {}), ...(target ? { target } : {}) };
}

function pmDecision(value: unknown): PmDecision | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "object" || Array.isArray(value)) throw new Error("Product field decision must be an object with its day.");
  const raw = value as Record<string, unknown>;
  const at = pmDay(raw.at, "decision.at");
  if (!at) throw new Error("A decision needs its day (decision.at).");
  const reason = pmText(raw.reason, "decision.reason");
  return { at, ...(reason ? { reason } : {}) };
}

const PM_REF = /^[a-z][a-z0-9_]*:[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** People or teams, as kind:id. Nobody is fine: a missing information is never an error. */
function pmWho(value: unknown, field: string): string[] {
  if (value === undefined || value === null || value === "") return [];
  if (!Array.isArray(value) || value.some((ref) => typeof ref !== "string" || !PM_REF.test(ref))) throw new Error(`Product field ${field} must be a list of kind:id.`);
  return [...new Set(value as string[])];
}

function pmObject(value: unknown, field: string): Record<string, unknown> | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "object" || Array.isArray(value)) throw new Error(`Product field ${field} must be an object.`);
  return value as Record<string, unknown>;
}

function pmFacts(value: unknown): PmFacts | undefined {
  const raw = pmObject(value, "facts");
  if (!raw) return undefined;
  for (const key of Object.keys(raw)) if (!["promisedTo", "waitingOn", "bug"].includes(key)) throw new Error(`Unknown fact: ${key}. Allowed: promisedTo, waitingOn, bug (who asked is a requested_by link).`);
  const promised = pmObject(raw.promisedTo, "facts.promisedTo"), waiting = pmObject(raw.waitingOn, "facts.waitingOn");
  const due = pmText(waiting?.due, "facts.waitingOn.due"), what = pmText(waiting?.what, "facts.waitingOn.what");
  if (due && !pmDueKind(due)) throw new Error("Product field facts.waitingOn.due must be a day (YYYY-MM-DD) or a quarter (YYYY-Qn).");
  const facts: PmFacts = {
    ...(promised ? { promisedTo: { who: pmWho(promised.who, "facts.promisedTo.who") } } : {}),
    ...(waiting ? { waitingOn: { who: pmWho(waiting.who, "facts.waitingOn.who"), ...(what ? { what } : {}), ...(due ? { due } : {}) } } : {}),
    ...(raw.bug === true || raw.bug === "true" ? { bug: true as const } : {})
  };
  return Object.keys(facts).length ? facts : undefined;
}

function pmAsked(value: unknown): PmAsked[] | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (!Array.isArray(value)) throw new Error("Product field asked must be a list.");
  const list = value.map((entry, index): PmAsked => {
    const raw = pmObject(entry, `asked[${index}]`) ?? {}, label = pmText(raw.label, `asked[${index}].label`);
    if (!label) throw new Error(`What was asked (${index + 1}) needs a label.`);
    const words = pmText(raw.words, `asked[${index}].words`, 20000), who = pmWho(raw.who, `asked[${index}].who`), at = pmDay(raw.at, `asked[${index}].at`);
    return { label, ...(words ? { words } : {}), ...(who.length ? { who } : {}), ...(at ? { at } : {}) };
  });
  return list.length ? list : undefined;
}

function pmMerged(value: unknown): PmMerged[] | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (!Array.isArray(value)) throw new Error("Product field merged must be a list.");
  const list = value.map((entry, index): PmMerged => {
    const raw = pmObject(entry, `merged[${index}]`) ?? {}, at = pmDay(raw.at, `merged[${index}].at`), label = pmText(raw.label, `merged[${index}].label`);
    if (!at || !label) throw new Error(`Merged item ${index + 1} needs its day and title.`);
    const problem = pmText(raw.problem, `merged[${index}].problem`, PM_LONG_TEXT), solution = pmText(raw.solution, `merged[${index}].solution`, PM_LONG_TEXT);
    return { at, label, ...(problem ? { problem } : {}), ...(solution ? { solution } : {}) };
  });
  return list.length ? list : undefined;
}

function pmHistory(value: unknown): PmEvent[] | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (!Array.isArray(value)) throw new Error("Product field history must be a list.");
  const list = value.map((entry, index): PmEvent => {
    const raw = pmObject(entry, `history[${index}]`) ?? {}, at = pmDay(raw.at, `history[${index}].at`), title = pmText(raw.title, `history[${index}].title`), kind = pmId(raw.kind, `history[${index}].kind`);
    if (!at || !title) throw new Error(`Event ${index + 1} needs its day and title.`);
    return { at, title, ...(kind ? { kind } : {}) };
  });
  return list.length ? list : undefined;
}

function pmProgress(value: unknown): PmMetadata["progress"] {
  const raw = pmObject(value, "progress");
  if (!raw) return undefined;
  const said: NonNullable<PmMetadata["progress"]> = {};
  for (const [step, word] of Object.entries(raw)) {
    const id = pmId(step, "progress step");
    if (!id || word === null || word === undefined || word === "") continue;
    if (!["todo", "doing", "done"].includes(word as string)) throw new Error(`Product field progress.${id} must be todo, doing or done.`);
    said[id] = word as "todo" | "doing" | "done";
  }
  return Object.keys(said).length ? said : undefined;
}

function pmLinks(value: unknown): PmLink[] | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (!Array.isArray(value)) throw new Error("Product field links must be a list of {url, label}.");
  const seen = new Set<string>(), list: PmLink[] = [];
  value.forEach((entry, index) => {
    const raw = typeof entry === "string" ? { url: entry } : pmObject(entry, `links[${index}]`) ?? {};
    const url = pmText(raw.url, `links[${index}].url`, 2000), label = pmText(raw.label, `links[${index}].label`, 300);
    if (!url || !/^https?:\/\/[^\s]+$/i.test(url)) throw new Error(`Link ${index + 1} needs an http(s) address.`);
    if (seen.has(url)) return;
    seen.add(url);
    list.push({ url, ...(label ? { label } : {}) });
  });
  return list.length ? list : undefined;
}

function pmPin(value: unknown): PmMetadata["pin"] {
  const raw = pmObject(value, "pin"), step = pmId(raw?.step, "pin.step"), seen = pmId(raw?.seen, "pin.seen");
  return step && seen ? { step, seen } : undefined;
}

function pmConverted(value: unknown): PmConverted | undefined {
  const raw = pmObject(value, "converted");
  if (!raw) return undefined;
  const at = pmDay(raw.at, "converted.at"), kind = pmId(raw.kind, "converted.kind"), id = pmText(raw.id, "converted.id");
  if (!at || !kind || !id) throw new Error("Product field converted needs its day, kind and id.");
  const step = pmId(raw.step, "converted.step"), state = pmChoice(raw.state, "converted.state", PM_PROBLEM_STATES), readAt = pmDay(raw.readAt, "converted.readAt");
  return { at, kind, id, ...(step ? { step } : {}), ...(state ? { state } : {}), ...(readAt ? { readAt } : {}) };
}

/** A problem or a solution can hold tables and code: only a text that is clearly a whole file is refused. */
export const PM_LONG_TEXT = 200_000;

export function normalizePmMetadata(value: unknown): PmMetadata | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "object" || Array.isArray(value)) throw new Error("Product metadata (pm) must be an object.");
  const input = value as Record<string, unknown>;
  const state = pmChoice(input.state, "state", PM_PROBLEM_STATES);
  const closure = pmChoice(input.closure, "closure", PM_CLOSURES);
  if (closure && state !== "closed") throw new Error("A closure is only set on a closed item (state closed).");
  const due = pmText(input.due, "due");
  if (due && !pmDueKind(due)) throw new Error("Product field due must be a day (YYYY-MM-DD) or a quarter (YYYY-Qn).");
  const start = pmDay(input.start, "start"), end = pmDay(input.end, "end");
  if (Boolean(start) !== Boolean(end)) throw new Error("Product fields start and end go together: give both planned dates.");
  if (start && end && start > end) throw new Error("Product field start must be on or before end.");
  if (start && end && Date.parse(end) - Date.parse(start) > 3 * 366 * 86400000) throw new Error("Planned dates cannot span more than three years.");
  let rank: number | undefined;
  if (input.rank !== undefined && input.rank !== null && input.rank !== "") {
    rank = Number(input.rank);
    if (!Number.isSafeInteger(rank) || rank < 0 || rank > 100000) throw new Error("Product field rank must be a whole number from 0.");
  }
  let outcome: PmOutcome | undefined;
  if (input.outcome !== undefined && input.outcome !== null) {
    if (typeof input.outcome !== "object" || Array.isArray(input.outcome)) throw new Error("Product outcome must be an object.");
    const raw = input.outcome as Record<string, unknown>;
    const kpi = pmText(raw.kpi, "outcome.kpi");
    if (kpi && !/^kpi:[A-Za-z0-9][A-Za-z0-9._-]*$/.test(kpi)) throw new Error("Product outcome.kpi must be a kpi:id reference.");
    const guardrails = raw.guardrails === undefined || raw.guardrails === null ? undefined : raw.guardrails;
    if (guardrails !== undefined && (!Array.isArray(guardrails) || guardrails.some((item) => typeof item !== "string"))) {
      throw new Error("Product outcome.guardrails must be a list of text.");
    }
    const cleanGuardrails = (guardrails as string[] | undefined)?.map((item) => item.trim()).filter(Boolean);
    let indicators: PmIndicator[] | undefined;
    if (raw.indicators !== undefined && raw.indicators !== null) {
      if (!Array.isArray(raw.indicators) || raw.indicators.length > 20) throw new Error("Product outcome.indicators must be a list of at most 20 indicators.");
      indicators = raw.indicators.map((entry, index) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw new Error(`Indicator ${index + 1} must be an object with a label.`);
        const item = entry as Record<string, unknown>;
        const label = pmText(item.label, `outcome.indicators[${index}].label`);
        if (!label) throw new Error(`Indicator ${index + 1} needs a label.`);
        const indicatorKpi = pmText(item.kpi, `outcome.indicators[${index}].kpi`);
        if (indicatorKpi && !/^kpi:[A-Za-z0-9][A-Za-z0-9._-]*$/.test(indicatorKpi)) throw new Error("An indicator's kpi must be a kpi:id reference.");
        const field = (name: string) => pmText(item[name], `outcome.indicators[${index}].${name}`);
        return { label, ...(field("baseline") ? { baseline: field("baseline") } : {}), ...(field("target") ? { target: field("target") } : {}), ...(field("measureAt") ? { measureAt: field("measureAt") } : {}), ...(indicatorKpi ? { kpi: indicatorKpi } : {}), ...(field("measured") ? { measured: field("measured") } : {}) } as PmIndicator;
      });
    }
    const next: PmOutcome = {
      ...(pmText(raw.summary, "outcome.summary", 8000) ? { summary: pmText(raw.summary, "outcome.summary", 8000) } : {}),
      ...(indicators?.length ? { indicators } : {}),
      ...(pmText(raw.label, "outcome.label") ? { label: pmText(raw.label, "outcome.label") } : {}),
      ...(kpi ? { kpi } : {}),
      ...(pmText(raw.baseline, "outcome.baseline") ? { baseline: pmText(raw.baseline, "outcome.baseline") } : {}),
      ...(pmText(raw.target, "outcome.target") ? { target: pmText(raw.target, "outcome.target") } : {}),
      ...(pmText(raw.measureAt, "outcome.measureAt") ? { measureAt: pmText(raw.measureAt, "outcome.measureAt") } : {}),
      ...(cleanGuardrails?.length ? { guardrails: cleanGuardrails } : {})
    };
    outcome = Object.keys(next).length ? next : undefined;
  }
  const fields = {
    // The solution of a topic is written here: as long as its problem can be.
    why: pmText(input.why, "why", PM_LONG_TEXT),
    horizon: pmChoice(input.horizon, "horizon", PM_HORIZONS),
    answer: pmChoice(input.answer, "answer", PM_REQUEST_ANSWERS),
    state,
    closure,
    value: pmChoice(input.value, "value", PM_LEVELS),
    effort: pmChoice(input.effort, "effort", PM_LEVELS),
    outcome,
    workflow: pmId(input.workflow, "workflow"),
    step: pmId(input.step, "step"),
    due,
    severity: pmChoice(input.severity, "severity", PM_SEVERITIES),
    route: pmChoice(input.route, "route", PM_ROUTES),
    source: pmSourceUrl(input.source),
    rank,
    tracked: input.tracked === false || input.tracked === "false" ? false as const : undefined,
    quarter: pmQuarter(input.quarter),
    commitment: pmCommitment(input.commitment),
    level: pmChoice(input.level, "level", PM_PRIORITY_LEVELS),
    start,
    end,
    ticks: pmTicks(input.ticks),
    trail: pmTrail(input.trail),
    stateSince: pmDay(input.stateSince, "stateSince"),
    choice: pmChoice(input.choice, "choice", PM_SOLUTION_CHOICES),
    choiceAt: pmDay(input.choiceAt, "choiceAt"),
    decision: pmDecision(input.decision),
    impact: pmText(input.impact, "impact", 4000),
    sortHint: pmSortHint(input.sortHint),
    facts: pmFacts(input.facts),
    steps: pmTrail(input.steps),
    floor: pmId(input.floor, "floor"),
    todo: pmTrail(input.todo),
    progress: pmProgress(input.progress),
    links: pmLinks(input.links),
    pin: pmPin(input.pin),
    started: pmDay(input.started, "started"),
    delivered: pmDay(input.delivered, "delivered"),
    spec: pmText(input.spec, "spec"),
    closeNote: pmText(input.closeNote, "closeNote"),
    history: pmHistory(input.history),
    asked: pmAsked(input.asked),
    merged: pmMerged(input.merged),
    converted: pmConverted(input.converted)
  };
  if (input.tracked !== undefined && input.tracked !== null && input.tracked !== "" && ![true, false, "true", "false"].includes(input.tracked as never)) throw new Error("Product field tracked must be true or false.");
  if (fields.step && !fields.workflow) throw new Error("A workflow step needs its workflow.");
  const kept = Object.fromEntries(Object.entries(fields).filter(([, field]) => field !== undefined));
  return Object.keys(kept).length ? { schemaVersion: 1, ...kept } as PmMetadata : undefined;
}

/**
 * Merge a partial change into metadata.pm: null or "" removes a field, an
 * outcome object is merged field by field. Other metadata is preserved.
 */
export function mergePmMetadata(
  metadata: Record<string, unknown> | undefined,
  change: Record<string, unknown>
): Record<string, unknown> | undefined {
  const root = { ...(metadata ?? {}) };
  const previous = root.pm && typeof root.pm === "object" && !Array.isArray(root.pm) ? { ...(root.pm as Record<string, unknown>) } : {};
  for (const [key, value] of Object.entries(change)) {
    if (key === "schemaVersion") continue;
    if (key === "outcome" && value && typeof value === "object" && !Array.isArray(value)) {
      const before = previous.outcome && typeof previous.outcome === "object" && !Array.isArray(previous.outcome) ? previous.outcome as Record<string, unknown> : {};
      previous.outcome = { ...before, ...(value as Record<string, unknown>) };
    } else if (value === null || value === "") {
      delete previous[key];
    } else {
      previous[key] = value;
    }
  }
  if (previous.state !== "closed") delete previous.closure;
  // What a quarter commits to goes with it: checked all the same.
  if (!previous.quarter) { pmCommitment(previous.commitment); delete previous.commitment; }
  const pm = normalizePmMetadata(previous);
  if (pm) root.pm = pm;
  else delete root.pm;
  return Object.keys(root).length ? root : undefined;
}

export function assertEntityKind(value: unknown): EntityKind {
  if (!isEntityKind(value)) {
    const custom = [...CUSTOM_ENTITY_KIND_SET];
    const allowed = [...ENTITY_KINDS, ...custom].join(", ");
    throw new Error(`Unknown entity kind: ${String(value)}. Allowed: ${allowed}.`);
  }
  return value;
}

export function assertContentType(value: unknown): ContentType {
  if (!isContentType(value)) {
    throw new Error(`Unknown content type: ${String(value)}. Allowed: ${CONTENT_TYPES.join(", ")}.`);
  }
  return value;
}

export function assertCaptureStatus(value: unknown): CaptureStatus {
  if (!isCaptureStatus(value)) {
    throw new Error(`Unknown capture status: ${String(value)}. Allowed: ${CAPTURE_STATUSES.join(", ")}.`);
  }
  return value;
}

// Relations may be custom when explicitly prefixed with "custom:" per the spec.
export function isCustomRelation(value: string): boolean {
  return value.startsWith("custom:");
}

export function assertRelationType(value: unknown): string {
  if (typeof value === "string" && (isRelationType(value) || isCustomRelation(value))) {
    return value;
  }
  throw new Error(
    `Unknown relation type: ${String(value)}. Use a known relation or prefix a custom one with "custom:".`
  );
}

/** Normalize a free-form id into lowercase kebab-case (letters, numbers, dashes). */
export function normalizeEntityId(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export interface EntityRef {
  kind: EntityKind;
  id: string;
}

export interface RelatedEntityRef extends EntityRef {
  relation: string;
}

/** Parse a "kind:id" entity reference, validating the kind and resolving merged-away kinds. */
export function parseEntityRef(value: string): EntityRef {
  const [kind, ...idParts] = value.split(":");
  const id = idParts.join(":");
  if (!kind || !id) {
    throw new Error(`Invalid entity reference "${value}". Expected "kind:id".`);
  }
  return { kind: resolveEntityKind(assertEntityKind(kind)), id };
}

/** Parse a "kind:id:relation" related-entity reference, validating kind + relation. */
export function parseRelatedEntityRef(value: string): RelatedEntityRef {
  const parts = value.split(":");
  if (parts.length < 3) {
    throw new Error(`Invalid related entity reference "${value}". Expected "kind:id:relation".`);
  }
  const relation = parts[parts.length - 1];
  const kind = parts[0];
  const id = parts.slice(1, parts.length - 1).join(":");
  if (!kind || !id || !relation) {
    throw new Error(`Invalid related entity reference "${value}". Expected "kind:id:relation".`);
  }
  return {
    kind: resolveEntityKind(assertEntityKind(kind)),
    id,
    relation: resolveRelationType(assertRelationType(relation)).type
  };
}
