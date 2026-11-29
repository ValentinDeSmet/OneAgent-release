// Host side of the Product page: problems, workflows, roadmap, requests and
// discoveries. Every write goes through the memory CLI so the same validation
// applies to the cockpit, the Copilot agent and the command line.

const OPERATIONS = ["set-fields", "create-problem", "link", "unlink", "workflows", "save-workflow", "delete-workflow", "reset-workflow"];
/** Operations that change entities or relations: the cockpit state is refreshed after them. */
const GRAPH_OPERATIONS = new Set(["set-fields", "create-problem", "link", "unlink"]);
const LINK_TYPES = new Set(["informs", "addresses", "measured_by", "requested_by", "scoped_to", "related_to", "implements"]);
const REF = /^[a-z][a-z0-9_-]*:[A-Za-z0-9][A-Za-z0-9._-]*$/;
const WORKFLOW_ID = /^[a-z][a-z0-9_-]{0,63}$/;

function slug(value) {
  return String(value || "")
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    .slice(0, 60).replace(/-+$/g, "") || "problem";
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

async function uniqueProblemId(cli, label) {
  const base = slug(label);
  let id = base;
  for (let index = 2; await entityExists(cli, "problem", id); index += 1) id = `${base}-${index}`;
  return id;
}

async function link(cli, source, target, type) {
  if (!LINK_TYPES.has(type)) throw new Error(`Link type not supported here: ${type}.`);
  if (source === target) throw new Error("A subject cannot be linked to itself.");
  await cli.run(["relation", "upsert", "--source", source, "--target", target, "--type", type]);
}

/**
 * Run one Product page operation and return what the page needs to confirm it.
 * - set-fields { ref, change }: merge metadata.pm (null removes a field; workflow/step move a problem)
 * - create-problem { label, description?, horizon?, workflow?, links?: [{ source, target, type }] }
 *   "@new" in a link stands for the created problem
 * - link / unlink { source, target, type }
 * - workflows {}: the workflow templates
 * - save-workflow { definition } / delete-workflow { id } / reset-workflow { id }
 */
async function runProductOperation(cli, operation, input = {}) {
  if (!OPERATIONS.includes(operation)) throw new Error("Unknown action on the Product page.");
  if (operation === "workflows") return { workflows: await cli.json(["workflow", "list", "--json"]) };
  if (operation === "save-workflow") {
    const definition = input.definition && typeof input.definition === "object" && !Array.isArray(input.definition) ? input.definition : undefined;
    if (!definition) throw new Error("Missing workflow definition.");
    return JSON.parse(await cli.run(["workflow", "save", "--stdin", "--json"], { input: JSON.stringify(definition), logOutput: false }));
  }
  if (operation === "delete-workflow" || operation === "reset-workflow") {
    return JSON.parse(await cli.run(["workflow", operation === "delete-workflow" ? "delete" : "reset", workflowId(input.id), "--json"], { logOutput: false }));
  }
  if (operation === "set-fields") {
    const target = ref(input.ref);
    const change = input.change && typeof input.change === "object" && !Array.isArray(input.change) ? input.change : undefined;
    if (!change || !Object.keys(change).length) throw new Error("No field to change.");
    return cli.json(["entity", "pm", target, "--set", JSON.stringify(change), "--json"]);
  }
  if (operation === "create-problem") {
    const label = String(input.label || "").trim();
    if (!label) throw new Error("Give the problem a statement.");
    const id = await uniqueProblemId(cli, label);
    const problem = `problem:${id}`;
    const args = ["entity", "upsert", id, "--kind", "problem", "--label", label, "--status", "active", "--fail-if-exists"];
    const description = String(input.description || "").trim();
    if (description) args.push("--description", description);
    await cli.run(args);
    const fields = input.workflow ? { workflow: workflowId(input.workflow) } : { state: "to_qualify" };
    if (input.horizon) fields.horizon = String(input.horizon);
    await cli.run(["entity", "pm", problem, "--set", JSON.stringify(fields), "--json"]);
    for (const entry of Array.isArray(input.links) ? input.links : []) {
      const source = entry.source === "@new" ? problem : ref(entry.source, "source");
      const target = entry.target === "@new" ? problem : ref(entry.target, "target");
      await link(cli, source, target, String(entry.type || ""));
    }
    return { problem };
  }
  const source = ref(input.source, "source"), target = ref(input.target, "target"), type = String(input.type || "");
  if (operation === "link") {
    await link(cli, source, target, type);
    return { linked: { source, target, type } };
  }
  if (!LINK_TYPES.has(type)) throw new Error(`Link type not supported here: ${type}.`);
  const relations = await cli.json(["relation", "list", "--entity", source, "--json"]);
  const match = (Array.isArray(relations) ? relations : []).find((relation) =>
    `${relation.sourceKind}:${relation.sourceId}` === source && `${relation.targetKind}:${relation.targetId}` === target && relation.relationType === type);
  if (!match) throw new Error("This link no longer exists.");
  await cli.run(["relation", "delete", match.id]);
  return { unlinked: { source, target, type } };
}

const productOperationChangesGraph = (operation) => GRAPH_OPERATIONS.has(operation);

module.exports = { runProductOperation, productOperationChangesGraph, PRODUCT_OPERATIONS: OPERATIONS, productProblemSlug: slug };
