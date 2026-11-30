// Host side of the Product page: work items (problems, requests, bugs,
// commitments), their workflows, the roadmap, discoveries and the move of the
// Priorities rows. Every write goes through the memory CLI so the same
// validation applies to the cockpit, the Copilot agent and the command line.

const OPERATIONS = ["work", "retype", "describe", "set-fields", "create-item", "create-problem", "reorder", "set-discovery", "create-discovery", "link", "unlink", "workflows", "save-workflow", "delete-workflow", "reset-workflow", "migrate-priorities", "attach-task", "capacity"];
/** Operations that change entities or relations: the cockpit state is refreshed after them. */
const GRAPH_OPERATIONS = new Set(["retype", "describe", "set-fields", "create-item", "create-problem", "reorder", "set-discovery", "create-discovery", "link", "unlink", "migrate-priorities", "attach-task"]);
const LINK_TYPES = new Set(["informs", "addresses", "measured_by", "requested_by", "reported_by", "scoped_to", "related_to", "implements", "contributes_to", "supports"]);
const REF = /^[a-z][a-z0-9_-]*:[A-Za-z0-9][A-Za-z0-9._-]*$/;
const WORKFLOW_ID = /^[a-z][a-z0-9_-]{0,63}$/;
const KINDS = new Set(["problem", "feature_request", "bug", "commitment"]);
const HORIZONS = new Set(["now", "next", "later"]);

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

function workflowId(value) {
  const text = String(value || "").trim();
  if (!WORKFLOW_ID.test(text)) throw new Error(`Invalid workflow id: ${text || "empty"}.`);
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

/** A work item definition from the page, checked before it reaches the CLI. */
function itemDefinition(input) {
  const kind = String(input.kind || "");
  if (!KINDS.has(kind)) throw new Error("Choose the type: problem, request, bug or commitment.");
  const label = String(input.label || "").trim();
  if (!label) throw new Error("Give the item a title.");
  const definition = { kind, label };
  for (const key of ["description", "verbatim", "why", "due", "severity", "requesterText"]) {
    const value = String(input[key] || "").trim();
    if (value) definition[key] = value;
  }
  if (input.workflow) definition.workflow = workflowId(input.workflow);
  if (input.horizon) {
    if (!HORIZONS.has(input.horizon)) throw new Error("Horizon must be now, next or later.");
    definition.horizon = input.horizon;
  }
  if (input.requester) definition.requester = ref(input.requester, "requester");
  if (input.product) definition.product = ref(input.product, "product");
  if (Array.isArray(input.evidence) && input.evidence.length) definition.evidence = input.evidence.map((value) => ref(value, "evidence"));
  if (Array.isArray(input.relations) && input.relations.length) {
    definition.relations = input.relations.map((entry) => {
      if (!LINK_TYPES.has(String(entry?.type || ""))) throw new Error(`Link type not supported here: ${entry?.type}.`);
      return { type: entry.type, target: ref(entry.target, "target") };
    });
  }
  return definition;
}

/**
 * Run one Product page operation and return what the page needs to confirm it.
 * - work {}: the work items read model (every item, closed included)
 * - retype { ref, kind }: change the type of a work item; returns its new ref as item
 * - set-fields { ref, change }: merge metadata.pm (null removes a field; workflow/step move an item)
 * - create-item { kind, label, description?, workflow?, requester?, product?, due?, severity?, horizon?, evidence?, relations? }
 * - create-problem: create-item with kind problem (kept for older pages)
 * - reorder { quarter, order: [ref] }: plan items in a quarter (or later) in this order
 * - describe { ref, description }: the context, or what is expected, of an item
 * - set-discovery { ref, change }: phase, outcome, dates, hypotheses of a discovery
 * - create-discovery { label, problem }: a discovery that addresses the problem
 * - link / unlink { source, target, type }
 * - workflows {} / save-workflow { definition } / delete-workflow { id } / reset-workflow { id }
 * - migrate-priorities { dryRun? }: propose every open Priorities subject in the Inbox
 * - attach-task { taskId, ref }: attach one of the user's tasks to a work item
 * - capacity { quarter, points }: the user's capacity for a quarter in effort points (null removes it)
 */
async function runProductOperation(cli, operation, input = {}) {
  if (!OPERATIONS.includes(operation)) throw new Error("Unknown action on the Product page.");
  if (operation === "work") return cli.json(["work", "list", "--all", "--json"]);
  if (operation === "workflows") return { workflows: await cli.json(["workflow", "list", "--json"]) };
  if (operation === "save-workflow") {
    const definition = input.definition && typeof input.definition === "object" && !Array.isArray(input.definition) ? input.definition : undefined;
    if (!definition) throw new Error("Missing workflow definition.");
    return JSON.parse(await cli.run(["workflow", "save", "--stdin", "--json"], { input: JSON.stringify(definition), logOutput: false }));
  }
  if (operation === "delete-workflow" || operation === "reset-workflow") {
    return JSON.parse(await cli.run(["workflow", operation === "delete-workflow" ? "delete" : "reset", workflowId(input.id), "--json"], { logOutput: false }));
  }
  if (operation === "migrate-priorities") {
    return JSON.parse(await cli.run(["work", "migrate-priorities", "--json", ...(input.dryRun ? ["--dry-run"] : [])], { logOutput: false }));
  }
  if (operation === "attach-task") {
    const taskId = String(input.taskId || "");
    if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$/.test(taskId)) throw new Error("Invalid task.");
    return cli.json(["work", "attach-task", "--task", taskId, "--to", ref(input.ref), "--json"]);
  }
  if (operation === "capacity") {
    const quarter = String(input.quarter || "");
    if (!/^\d{4}-Q[1-4]$/.test(quarter)) throw new Error("Give a quarter (YYYY-Qn).");
    const points = input.points === null || input.points === undefined || input.points === "" ? "none" : Number(input.points);
    if (points !== "none" && (!Number.isInteger(points) || points < 1 || points > 1000)) throw new Error("Give the capacity as a whole number of effort points, from 1 to 1000.");
    return cli.json(["work", "capacity", "--quarter", quarter, "--points", String(points), "--json"]);
  }
  if (operation === "retype") {
    if (!KINDS.has(String(input.kind || ""))) throw new Error("Choose the type: problem, request, bug or commitment.");
    const result = JSON.parse(await cli.run(["entity", "retype", ref(input.ref), "--kind", input.kind, "--json"], { logOutput: false }));
    return { item: result.item };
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
    return cli.json(["work", "reorder", "--quarter", quarter, "--order", order.join(","), "--json"]);
  }
  if (operation === "describe") {
    const [kind, ...rest] = ref(input.ref).split(":");
    const description = String(input.description ?? "").trim();
    if (description.length > 4000) throw new Error("The text is too long (4000 characters max).");
    await cli.run(["entity", "upsert", rest.join(":"), "--kind", kind, "--description", description]);
    return { described: `${kind}:${rest.join(":")}` };
  }
  if (operation === "create-item" || operation === "create-problem") {
    const definition = itemDefinition(operation === "create-problem" ? { ...input, kind: "problem" } : input);
    // Older callers link through "@new"; turn those into the definition's own links.
    for (const entry of Array.isArray(input.links) ? input.links : []) {
      if (entry.target === "@new") (definition.evidence ||= []).push(ref(entry.source, "source"));
      else if (entry.source === "@new") (definition.relations ||= []).push({ type: String(entry.type || ""), target: ref(entry.target, "target") });
    }
    const created = JSON.parse(await cli.run(["work", "create", "--stdin", "--json"], { input: JSON.stringify(definition), logOutput: false }));
    return { item: created.item, ...(definition.kind === "problem" ? { problem: created.item } : {}) };
  }
  if (operation === "create-discovery") {
    const label = String(input.label || "").trim();
    if (!label) throw new Error("Give the discovery a name.");
    const problem = ref(input.problem, "problem");
    const id = await uniqueId(cli, "discovery", label);
    await cli.run(["entity", "upsert", id, "--kind", "discovery", "--label", label, "--status", "active", "--fail-if-exists",
      "--metadata", JSON.stringify({ discovery: { schemaVersion: 1, phase: "framing", startedAt: new Date().toISOString().slice(0, 10) } })]);
    await link(cli, `discovery:${id}`, problem, "addresses");
    return { discovery: `discovery:${id}` };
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

module.exports = { runProductOperation, productOperationChangesGraph, PRODUCT_OPERATIONS: OPERATIONS, productProblemSlug: slug };
