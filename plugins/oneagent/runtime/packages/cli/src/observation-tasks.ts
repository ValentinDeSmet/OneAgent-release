import type { ObservationRecord } from "../../shared/src/index.ts";
import type { TaskRecord, WorkMemoryDatabase } from "../../storage/src/index.ts";

/** Set once the tasks accepted before tasks were created from the Inbox have been caught up. */
export const OBSERVATION_TASKS_UI_KEY = "observationTasks";

const TITLE_MAX = 180;
const titleKey = (title: string) => title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** The first version of an observation: its corrections keep the task it gave. */
function firstVersion(db: WorkMemoryDatabase, observation: ObservationRecord): ObservationRecord {
  let current = observation;
  const seen = new Set([current.id]);
  for (;;) {
    const previousId = current.metadata?.revisesObservationId;
    if (typeof previousId !== "string" || seen.has(previousId)) return current;
    const previous = db.getObservation(previousId);
    if (!previous) return current;
    seen.add(previous.id);
    current = previous;
  }
}

/**
 * An accepted task observation becomes a task on the Tasks page, about the
 * entity it informs (a topic, a product…) and with its document as source.
 * One task per observation: a correction accepted later changes its text, and a
 * task with the same title is not made twice.
 */
export function taskFromObservation(db: WorkMemoryDatabase, observationId: string): { taskId: string; created: boolean } | undefined {
  const observation = db.getObservation(observationId);
  if (!observation || observation.validationStatus !== "accepted" || observation.kind !== "task") return undefined;
  const fullTitle = String(observation.title || "").trim();
  if (!fullTitle) return undefined;
  const title = fullTitle.length > TITLE_MAX ? fullTitle.slice(0, TITLE_MAX - 1).trimEnd() + "…" : fullTitle;
  const statement = String(observation.body || "").trim();
  const body = [fullTitle.length > TITLE_MAX ? fullTitle : "", statement && statement !== fullTitle ? statement : ""].filter(Boolean).join("\n\n") || undefined;
  const taskId = `task-${firstVersion(db, observation).id}`;
  const existing = db.getTask(taskId);
  if (existing) {
    if (!existing.archivedAt && (existing.title !== title || (body !== undefined && existing.body !== body))) {
      db.updateTask({ taskId, title, ...(body !== undefined ? { body } : {}) });
    }
    return { taskId, created: false };
  }
  const same = db.listTasks().find((task: TaskRecord) => titleKey(task.title) === titleKey(title));
  if (same) return { taskId: same.id, created: false };
  const subject = observation.subjectKind && observation.subjectId ? { kind: observation.subjectKind, id: observation.subjectId } : undefined;
  db.runInTransaction(() => {
    db.createTask({
      id: taskId,
      title,
      body,
      status: "open",
      priority: "medium",
      assignee: "me",
      productId: subject?.kind === "product" ? subject.id : subject ? undefined : observation.productId,
      sourceId: observation.sourceId,
      origin: "inbox",
      tracking: { inPriorities: false, priorityRemoved: false }
    });
    if (subject && subject.kind !== "product") {
      db.upsertTaskLink({ taskId, relationType: "about", targetKind: subject.kind, targetId: subject.id, metadata: { observationId: observation.id } });
    }
  });
  return { taskId, created: true };
}

/** Tasks accepted in the Inbox before they became tasks: caught up once per memory. */
export function catchUpObservationTasks(db: WorkMemoryDatabase): number {
  if (db.getUiState(OBSERVATION_TASKS_UI_KEY)) return 0;
  let created = 0;
  const accepted = db.listObservations({ validationStatuses: ["accepted"] }).filter((observation) => observation.kind === "task").reverse();
  for (const observation of accepted) {
    if (taskFromObservation(db, observation.id)?.created) created += 1;
  }
  db.setUiState(OBSERVATION_TASKS_UI_KEY, { caughtUpAt: new Date().toISOString(), created });
  return created;
}
