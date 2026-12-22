import type { ResolvedContextScope } from "../../shared/src/index.ts";
import type { WorkMemoryDatabase } from "../../storage/src/index.ts";

/**
 * When the user limits what the agent sees, a list built for a whole page (every topic, what to collect,
 * the shared sheets) keeps only what is inside, and says nothing of the rest: an entity outside goes with
 * the object that carries its reference, a document or a task outside with its own.
 */
export function insideOnly<T>(db: WorkMemoryDatabase, scope: ResolvedContextScope | undefined, value: T): T {
  if (scope?.scope.mode !== "strict") return value;
  const inside = new Set(scope.entities.map((ref) => `${ref.kind}:${ref.id}`));
  const captures = new Set(scope.captureIds), tasks = new Set(scope.taskIds);
  const outside = new Set(db.listEntities().map((entity) => `${entity.kind}:${entity.id}`).filter((ref) => !inside.has(ref)));
  const documents = new Set(db.listCaptures({}).map((capture) => capture.id).filter((id) => !captures.has(id)));
  const actions = new Set(db.listTasks().map((task) => task.id).filter((id) => !tasks.has(id)));
  const hidden = (id: unknown): boolean => typeof id === "string" && (outside.has(id) || documents.has(id) || actions.has(id));
  const keep = (entry: unknown): unknown => {
    if (hidden(entry)) return undefined;
    if (Array.isArray(entry)) return entry.map(keep).filter((item) => item !== undefined);
    if (!entry || typeof entry !== "object") return entry;
    const record = entry as Record<string, unknown>;
    if (["ref", "id", "captureId", "taskId", "linkedTo"].some((key) => hidden(record[key]))) return undefined;
    return Object.fromEntries(Object.entries(record).flatMap(([key, item]) => {
      if (hidden(key)) return [];
      const kept = keep(item);
      return kept === undefined && item !== undefined ? [] : [[key, kept]];
    }));
  };
  return keep(value) as T;
}
