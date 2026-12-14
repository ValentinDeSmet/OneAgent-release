import { PM_DEFAULT_WORKFLOWS, mergePmMetadata, normalizeEntityId, pmFirstNode, type PmWorkItemKind } from "../../shared/src/index.ts";
import type { WorkMemoryDatabase } from "../../storage/src/index.ts";
import { getPmWorkflow } from "./pm-workflows.ts";

export interface OldItem { kind: PmWorkItemKind; label: string; description?: string; requester?: string; product?: string; pm?: Record<string, unknown>; links?: Array<[type: string, target: string]>; step?: string }

/** An item as the versions before the single kind of work item stored it: a type, its workflow and its step. For tests only. */
export function seedOldItem(db: WorkMemoryDatabase, item: OldItem): string {
  const workflow = getPmWorkflow(db, PM_DEFAULT_WORKFLOWS[item.kind])!, step = workflow.nodes.find((node) => node.id === item.step) ?? pmFirstNode(workflow);
  const id = normalizeEntityId(item.label), link = (type: string, target: string) => {
    const [targetKind, ...rest] = target.split(":");
    db.upsertEntityRelation({ sourceKind: item.kind, sourceId: id, targetKind, targetId: rest.join(":"), relationType: type });
  };
  db.upsertEntity({ id, kind: item.kind, label: item.label, status: "active", ...(item.description ? { description: item.description } : {}),
    metadata: mergePmMetadata(undefined, { workflow: workflow.id, step: step.id, state: step.state ?? "qualifying", ...item.pm }) ?? null });
  if (item.requester) link(item.kind === "bug" ? "reported_by" : item.kind === "dependency" ? "owned_by" : "requested_by", item.requester);
  if (item.product) link("scoped_to", item.product);
  for (const [type, target] of item.links ?? []) link(type, target);
  return `${item.kind}:${id}`;
}
