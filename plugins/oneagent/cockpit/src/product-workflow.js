// Host side of the Product page: the topics and their steps, the roadmap,
// the studies and the move of the Priorities rows. Every write goes through the memory CLI so the same
// validation applies to the cockpit, the Copilot agent and the command line.

const OPERATIONS = ["work", "move", "merge", "apart", "set-fields", "create-item", "reorder", "set-discovery", "create-discovery", "decide", "link", "unlink", "workflows", "migrate-priorities", "attach-task", "capacity", "sheets", "sheet", "sheet-save", "sheet-delete", "sheet-decide", "sheet-draft", "sheet-seen", "sheet-row", "sheet-request", "sheet-discard", "workflow-settings", "study-template"];
/** Operations that change entities or relations: the cockpit state is refreshed after them. */
const GRAPH_OPERATIONS = new Set(["move", "merge", "set-fields", "create-item", "reorder", "set-discovery", "create-discovery", "decide", "link", "unlink", "migrate-priorities", "attach-task", "sheet-decide", "sheet-row"]);
/** Operations that only read. */
const READ_OPERATIONS = new Set(["work", "workflows", "sheets", "sheet"]);
const SHEET_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const sheetId = (value) => { const text = String(value || ""); if (!SHEET_ID.test(text)) throw new Error("Invalid shared sheet."); return text; };
const LINK_TYPES = new Set(["informs", "addresses", "measured_by", "requested_by", "reported_by", "owned_by", "depends_on", "scoped_to", "related_to", "implements", "contributes_to", "supports"]);
const REF = /^[a-z][a-z0-9_-]*:[A-Za-z0-9][A-Za-z0-9._-]*$/;
/** Study templates: a study is a discovery entity that carries the template it was started with. */
const STUDY_TEMPLATES = new Set(["simple", "discovery", "experiment", "functional_design", "feasibility"]);

function slug(value, fallback = "problem") {
  return String(value || "")
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    .slice(0, 60).replace(/-+$/g, "") || fallback;
}

function ref(value, name = "ref") {
  const text = String(value || "").trim();
  if (!REF.test(text)) throw new Error(`Invalid reference for ${name}: ${text || "empty"}.`);
  return text;
}

async function entityExists(cli, kind, id) {
  const list = await cli.json(["entity", "list", "--kind", kind, "--json"]);
  return (Array.isArray(list) ? list : []).some((entity) => entity?.id === id);
}

async function uniqueId(cli, kind, label) {
  const base = slug(label, kind.replace(/_/g, "-"));
  let id = base;
  for (let index = 2; await entityExists(cli, kind, id); index += 1) id = `${base}-${index}`;
  return id;
}

async function link(cli, source, target, type) {
  if (!LINK_TYPES.has(type)) throw new Error(`Link type not supported here: ${type}.`);
  if (source === target) throw new Error("A subject cannot be linked to itself.");
  await cli.run(["relation", "upsert", "--source", source, "--target", target, "--type", type]);
}

/** A topic from the page, checked before it reaches the CLI. Only its title is needed. */
function itemDefinition(input) {
  const label = String(input.label || "").trim();
  if (!label) throw new Error("Give the item a title.");
  const definition = { label };
  for (const key of ["problem", "solution", "due"]) {
    const value = String(input[key] || "").trim();
    if (value) definition[key] = value;
  }
  for (const key of ["partOf", "product"]) if (input[key]) definition[key] = ref(input[key], key);
  return definition;
}

/**
 * Run one Product page operation and return what the page needs to confirm it.
 * - work {}: the topics read model (every item, closed included)
 * - move { ref, partOf? }: an item becomes a part of another one or, without partOf, an item of its own; returns its ref as item
 * - merge { ref, into, title? }: two items on the same subject become one, with the fuller information of both
 * - apart { refs: [a, b] }: two different subjects: the pair is not shown again
 * - set-fields { ref, change }: change an item: label, problem, solution, facts, steps, step… (null empties a field)
 * - create-item { label, problem?, solution?, partOf?, product?, due? }
 * - reorder { quarter, order: [ref] }: plan items in a quarter (or later) in this order
 * - set-discovery { ref, change }: phase, outcome, dates, hypotheses of a discovery
 * - create-discovery { label, problem, template? }: a study of an item or of a sub-topic
 * - decide { ref, choices: [{ ref, choice, quarter?, level? }], reason? }: the decision on an item's sub-topics
 * - link / unlink { source, target, type }
 * - workflows {}: the steps of a topic, and the study templates
 * - workflow-settings { id, settings } / study-template { id, settings }: the user's settings on them (null resets)
 * - migrate-priorities { dryRun? }: propose every open Priorities subject in the Inbox
 * - attach-task { taskId, ref }: attach one of the user's tasks to a topic
 * - capacity { quarter, points }: the user's capacity for a quarter in effort points (null removes it)
 * - sheets {} / sheet { id }: the shared sheets, or one as last read, each row with its topic, and the cells waiting
 * - sheet-save { definition } / sheet-delete { id }: change a sheet's settings, or stop following it
 * - sheet-decide { sheet, row, as, link?, label?, key? }: the user's word on one row of the last read
 * - sheet-draft { sheet, item, status?, comment?, due?, clear? }: the update of one of the user's rows, as they wrote it
 * - sheet-seen { id }: the user looked at the sheet: what the last read brought is no longer new
 * - sheet-row { item, sheet?, note?, noteMode?, unlink?, row? }: a topic's row: a comment to send, a link
 * - sheet-request { sheet, kind }: mark (or clear, kind null) what the agent was asked to do with a sheet
 * - sheet-discard { sheet, kind: send }: drop the cells prepared for a send
 */
async function runProductOperation(cli, operation, input = {}) {
  if (!OPERATIONS.includes(operation)) throw new Error("Unknown action on the Product page.");
  if (operation === "work") return cli.json(["topic", "list", "--all", "--json"]);
  if (operation === "move") return cli.json(["topic", "move", ref(input.ref), ...(input.partOf ? ["--part-of", ref(input.partOf, "partOf")] : ["--alone"]), "--json"]);
  if (operation === "merge") return cli.json(["topic", "merge", ref(input.ref), "--into", ref(input.into, "into"), ...(String(input.title || "").trim() ? ["--title", String(input.title).trim().slice(0, 300)] : []), "--json"]);
  if (operation === "apart") return cli.json(["topic", "apart", ref(input.refs?.[0]), ref(input.refs?.[1]), "--json"]);
  if (operation === "sheets") return cli.json(["sheets", "list", "--json"]);
  if (operation === "sheet") return cli.json(["sheets", "show", sheetId(input.id), "--json"]);
  if (operation === "sheet-delete") return cli.json(["sheets", "delete", sheetId(input.id), "--json"]);
  if (operation === "sheet-seen") return cli.json(["sheets", "seen", sheetId(input.id), "--json"]);
  if (["sheet-save", "sheet-decide", "sheet-draft", "sheet-row", "sheet-request", "sheet-discard"].includes(operation)) {
    const body = operation === "sheet-save" ? (input.definition && typeof input.definition === "object" && !Array.isArray(input.definition) ? input.definition : undefined) : operation === "sheet-draft" ? { ...input, by: "user" } : input;
    if (!body) throw new Error("Missing sheet settings.");
    if (operation !== "sheet-save" && operation !== "sheet-row") sheetId(body.sheet);
    if (operation === "sheet-row") ref(body.item, "item");
    const command = { "sheet-save": "save", "sheet-decide": "decide", "sheet-draft": "draft", "sheet-row": "row", "sheet-request": "request", "sheet-discard": "discard" }[operation];
    return JSON.parse(await cli.run(["sheets", command, "--stdin", "--json"], { input: JSON.stringify(body), logOutput: false }));
  }
  if (operation === "workflows") return { workflows: (await cli.json(["workflow", "list", "--json"])).filter((workflow) => workflow.id === "path"), studyTemplates: await cli.json(["workflow", "templates", "--json"]).catch(() => []) };
  if (operation === "workflow-settings" || operation === "study-template") {
    // The user's settings on top of a workflow, or their choice of parts for a study template; null resets them.
    const id = String(input.id || "");
    if (operation === "workflow-settings" && id !== "path") throw new Error("Unknown workflow.");
    if (operation === "study-template" && !STUDY_TEMPLATES.has(id)) throw new Error("Unknown study template.");
    const settings = input.settings === null ? null : input.settings && typeof input.settings === "object" && !Array.isArray(input.settings) ? input.settings : undefined;
    if (settings === undefined) throw new Error("Missing settings.");
    const command = operation === "workflow-settings" ? "settings" : "template";
    return JSON.parse(await cli.run(["workflow", command, id, ...(settings === null ? ["--reset"] : ["--set", JSON.stringify(settings)]), "--json"], { logOutput: false }));
  }
  if (operation === "migrate-priorities") {
    return JSON.parse(await cli.run(["topic", "migrate-priorities", "--json", ...(input.dryRun ? ["--dry-run"] : [])], { logOutput: false }));
  }
  if (operation === "attach-task") {
    const taskId = String(input.taskId || "");
    if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$/.test(taskId)) throw new Error("Invalid task.");
    return cli.json(["topic", "attach-task", "--task", taskId, "--to", ref(input.ref), "--json"]);
  }
  if (operation === "capacity") {
    const quarter = String(input.quarter || "");
    if (!/^\d{4}-Q[1-4]$/.test(quarter)) throw new Error("Give a quarter (YYYY-Qn).");
    const points = input.points === null || input.points === undefined || input.points === "" ? "none" : Number(input.points);
    if (points !== "none" && (!Number.isInteger(points) || points < 1 || points > 1000)) throw new Error("Give the capacity as a whole number of effort points, from 1 to 1000.");
    return cli.json(["topic", "capacity", "--quarter", quarter, "--points", String(points), "--json"]);
  }
  if (operation === "set-fields" || operation === "set-discovery") {
    const target = ref(input.ref);
    const change = input.change && typeof input.change === "object" && !Array.isArray(input.change) ? input.change : undefined;
    if (!change || !Object.keys(change).length) throw new Error("No field to change.");
    return cli.json(["entity", operation === "set-fields" ? "pm" : "discovery", target, "--set", JSON.stringify(change), "--json"]);
  }
  if (operation === "reorder") {
    const quarter = String(input.quarter || input.horizon || "");
    if (!/^(\d{4}-Q[1-4]|later|now|next)$/.test(quarter)) throw new Error("Give a quarter (YYYY-Qn) or later.");
    const order = (Array.isArray(input.order) ? input.order : []).map((value) => ref(value, "order"));
    if (!order.length) throw new Error("Nothing to reorder.");
    return cli.json(["topic", "reorder", "--quarter", quarter, "--order", order.join(","), "--json"]);
  }
  if (operation === "create-item") {
    const created = JSON.parse(await cli.run(["topic", "create", "--stdin", "--json"], { input: JSON.stringify(itemDefinition(input)), logOutput: false }));
    return { item: created.item };
  }
  if (operation === "create-discovery") {
    const label = String(input.label || "").trim();
    if (!label) throw new Error("Give the study a name.");
    const problem = ref(input.problem, "problem");
    const template = input.template === undefined || input.template === "" ? "discovery" : String(input.template);
    if (!STUDY_TEMPLATES.has(template)) throw new Error("Unknown study template.");
    const id = await uniqueId(cli, "discovery", label);
    await cli.run(["entity", "upsert", id, "--kind", "discovery", "--label", label, "--status", "active", "--fail-if-exists",
      "--metadata", JSON.stringify({ discovery: { schemaVersion: 1, phase: "framing", template, startedAt: new Date().toISOString().slice(0, 10) } })]);
    await link(cli, `discovery:${id}`, problem, "addresses");
    return { discovery: `discovery:${id}` };
  }
  if (operation === "decide") {
    const problem = ref(input.ref, "problem");
    const choices = (Array.isArray(input.choices) ? input.choices : []).map((entry) => ({
      ref: ref(entry?.ref, "solution"),
      choice: String(entry?.choice || ""),
      ...(entry?.quarter ? { quarter: String(entry.quarter) } : {}),
      ...(entry?.level ? { level: String(entry.level) } : {})
    }));
    if (!choices.length) throw new Error("Choose go, study first, later or drop for at least one sub-topic.");
    const reason = String(input.reason || "").trim().slice(0, 2000);
    return JSON.parse(await cli.run(["topic", "decide", problem, "--stdin", "--json"], { input: JSON.stringify({ choices, ...(reason ? { reason } : {}) }), logOutput: false }));
  }
  const source = ref(input.source, "source"), target = ref(input.target, "target"), type = String(input.type || "");
  if (operation === "link") {
    await link(cli, source, target, type);
    return { linked: { source, target, type } };
  }
  // Any existing link can be removed from the card, including those made elsewhere.
  if (!/^(?:custom:)?[a-z][a-z0-9_]*$/.test(type)) throw new Error(`Invalid link type: ${type}.`);
  const relations = await cli.json(["relation", "list", "--entity", source, "--json"]);
  const match = (Array.isArray(relations) ? relations : []).find((relation) =>
    `${relation.sourceKind}:${relation.sourceId}` === source && `${relation.targetKind}:${relation.targetId}` === target && relation.relationType === type);
  if (!match) throw new Error("This link no longer exists.");
  await cli.run(["relation", "delete", match.id]);
  return { unlinked: { source, target, type } };
}

const productOperationChangesGraph = (operation) => GRAPH_OPERATIONS.has(operation);

const productOperationReadsOnly = (operation) => READ_OPERATIONS.has(operation);

/** What the reader changed on a proposed topic before accepting it. */
// What the Inbox may correct on a proposed topic before it is accepted: its title, texts, people and
// steps, its product and planning, and for an update the changes left out (given as null or empty).
const PROPOSAL_CORRECTIONS = ["label", "facts", "steps", "solutionsOff", "requesterText", "problem", "solution", "impact", "product", "quarter", "commitment", "level", "due", "start", "end",
  "delivered", "at", "value", "effort", "outcome", "spec", "severity", "source", "links", "inProgress", "verbatim", "evidence", "relations"];
function workProposalSet(set) {
  const kept = set && typeof set === "object" && !Array.isArray(set) ? Object.fromEntries(Object.entries(set).filter(([key]) => PROPOSAL_CORRECTIONS.includes(key))) : {};
  return Object.keys(kept).length ? ["--set", JSON.stringify(kept)] : [];
}

module.exports = { runProductOperation, productOperationChangesGraph, productOperationReadsOnly, workProposalSet, PRODUCT_OPERATIONS: OPERATIONS };
