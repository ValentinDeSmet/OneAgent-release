import {
  BUILT_IN_PM_WORKFLOWS, CONVERSION_DOUBTS, convertWorkItem, isPmWorkItemKind, WORK_STEP_LABELS,
  type ConversionDoubt, type ConvertedWorkItem, type EntityRecord, type GraphChange, type PmMetadata, type PmWorkItemKind, type WorkFact
} from "../../shared/src/index.ts";
import type { WorkMemoryDatabase } from "../../storage/src/index.ts";
import { migratePriorities, pmOf, pmWorkSnapshot, priorityProposalId, WORK_ITEM_PROPOSAL_TYPE, workItems } from "./pm-workflows.ts";
import { readSharedSheets, SHEET_REVIEW_TYPE } from "./shared-sheets.ts";

/**
 * What every work item, and everything that waits to become one, would be with
 * one kind of work item: the proposals in the Inbox, the Priorities rows nobody
 * validated yet (proposed or not), the rows read from a shared sheet, and the
 * items inside other proposals. Reads only: nothing is written, so it can be run
 * on a real memory to see the size of the conversion and what stays to settle.
 */
export interface ConversionLine extends ConvertedWorkItem { ref: string; label: string; kind: PmWorkItemKind }
export interface MergeSuggestion { reason: "problem_and_its_solution" | "request_attached" | "dependency_of_one_item" | "same_title"; refs: string[]; labels: string[] }
/** Where it waits: proposed in the Inbox, still only in Priorities, a row of a shared sheet, or inside a graph proposal. */
export type WaitingPlace = "inbox" | "priorities" | "sheet" | "graph";
export interface WaitingLine {
  id: string; place: WaitingPlace; title: string; kind: PmWorkItemKind;
  /** It was a Priorities row, proposed in the Inbox or not yet. */
  fromPriorities?: true;
  /** That row was finished or taken out of Priorities since it was proposed. */
  rowGone?: true;
  /** The existing item it updates, or the one (an item, or something else that waits) with the same title. */
  updates?: string; sameAs?: string;
  /** It would update that item only because the Priorities row was linked to it, under another title: perhaps its own subject. */
  onlyLinked?: true;
  facts: WorkFact[]; due?: string; doubts: ConversionDoubt[];
}

const refOf = (entity: Pick<EntityRecord, "kind" | "id">) => `${entity.kind}:${entity.id}`;
const ASKER_RELATIONS = new Set(["requested_by", "reported_by", "owned_by"]);
const titleKey = (title: string) => title.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const count = <T extends string>(values: T[]): Partial<Record<T, number>> => values.reduce<Partial<Record<T, number>>>((all, value) => ({ ...all, [value]: (all[value] ?? 0) + 1 }), {});

/** Something to ask the user. A title without a text is worth knowing, but there is nothing to answer. */
const asks = (line: { doubts: ConversionDoubt[] }) => line.doubts.some((doubt) => doubt !== "no_text");

export function workConversionReport(db: WorkMemoryDatabase) {
  const entities = workItems(db), byRef = new Map(entities.map((entity) => [refOf(entity), entity]));
  const isOpen = (entity?: EntityRecord) => Boolean(entity && entity.status !== "archived" && pmOf(entity).state !== "closed" && pmOf(entity).tracked !== false);
  const links = (entity: EntityRecord) => db.listEntityRelations({ kind: entity.kind, id: entity.id }).map((relation) => {
    const outgoing = relation.sourceKind === entity.kind && relation.sourceId === entity.id;
    return { type: relation.relationType, outgoing, ref: outgoing ? `${relation.targetKind}:${relation.targetId}` : `${relation.sourceKind}:${relation.sourceId}` };
  });

  const items: ConversionLine[] = entities.map((entity) => {
    const snapshot = pmWorkSnapshot(db, entity), kind = entity.kind as PmWorkItemKind;
    const problem = snapshot.problemRefs[0], attached = problem ? byRef.get(problem) : undefined;
    const waits = kind === "feature_request" && snapshot.pm.step === "wait_problem" && attached;
    return {
      ref: refOf(entity), label: entity.label, kind,
      ...convertWorkItem({
        kind, description: entity.description, pm: snapshot.pm, who: snapshot.requesterRefs,
        ...(kind === "feature" && problem ? { partOf: problem } : {}),
        studies: snapshot.discoveries.map((study) => ({ concluded: study.phase === "concluded" })),
        ...(waits ? { problemState: pmOf(attached).state ?? "to_qualify" } : {})
      })
    };
  });

  const merges: MergeSuggestion[] = [];
  const suggest = (reason: MergeSuggestion["reason"], ...refs: string[]) => {
    const key = [...refs].sort().join(" ");
    if (!merges.some((merge) => [...merge.refs].sort().join(" ") === key)) merges.push({ reason, refs, labels: refs.map((ref) => byRef.get(ref)!.label) });
  };
  const open = entities.filter(isOpen);
  for (const entity of open) {
    const ref = refOf(entity), near = links(entity).filter((link) => isOpen(byRef.get(link.ref)));
    const others = (kind: string) => [...new Set(near.filter((link) => link.ref.startsWith(`${kind}:`)).map((link) => link.ref))];
    if (entity.kind === "problem") {
      const solutions = others("feature");
      // Only when the solution solves this problem alone: shared, it stays its own item.
      if (solutions.length === 1 && new Set(links(byRef.get(solutions[0])!).map((link) => link.ref).filter((other) => other.startsWith("problem:"))).size === 1) suggest("problem_and_its_solution", ref, solutions[0]);
    }
    if (entity.kind === "feature_request") {
      const target = others("problem")[0] ?? others("feature")[0] ?? others("commitment")[0];
      if (target) suggest("request_attached", target, ref);
    }
    if (entity.kind === "dependency") {
      const needing = [...new Set(near.filter((link) => !link.outgoing && link.type === "depends_on").map((link) => link.ref))];
      if (needing.length === 1) suggest("dependency_of_one_item", needing[0], ref);
    }
  }
  const byTitle = Map.groupBy(open.filter((entity) => titleKey(entity.label)), (entity) => titleKey(entity.label));
  for (const same of byTitle.values()) for (const other of same.slice(1)) suggest("same_title", refOf(same[0]), refOf(other));

  const pending = db.listInboxFiltered({ status: "pending", limit: 100000 });
  const waiting: WaitingLine[] = [], seen = new Map<string, string>(), notItems: string[] = [];
  const wait = (line: Pick<WaitingLine, "id" | "place" | "title" | "kind" | "fromPriorities" | "updates">, from: { text?: string; why?: string; due?: string; severity?: string; who: string[] }) => {
    const pm = { ...(from.why ? { why: from.why } : {}), ...(from.due ? { due: from.due } : {}), ...(from.severity ? { severity: from.severity } : {}) } as Partial<PmMetadata>;
    const { facts, due, doubts } = convertWorkItem({ kind: line.kind, ...(line.fromPriorities ? { typeIsDefault: true } : {}), description: from.text, pm, who: [...new Set(from.who)] });
    const key = titleKey(line.title), item = key ? byTitle.get(key)?.[0] : undefined;
    const sameAs = line.updates ? undefined : item ? refOf(item) : seen.get(key);
    if (key && !line.updates && !seen.has(key)) seen.set(key, line.id);
    // An update changes an item that is converted on its own: it brings no question of its own.
    waiting.push({ ...line, ...(sameAs ? { sameAs } : {}), facts: Object.keys(facts) as WorkFact[], ...(due ? { due } : {}), doubts: line.updates ? [] : doubts });
  };
  const waitProposal = (id: string, place: WaitingPlace, title: string, proposal: Record<string, unknown>) => {
    const text = (key: string) => typeof proposal[key] === "string" && proposal[key] ? proposal[key] as string : undefined;
    const who = [text("requester") ?? text("requesterText"), ...(Array.isArray(proposal.requesters) ? proposal.requesters.map(String) : [])].filter((value): value is string => Boolean(value));
    wait({ id, place, title: text("rowTitle") ?? text("label") ?? title, kind: proposal.kind as PmWorkItemKind, ...(proposal.sourceTaskId ? { fromPriorities: true as const } : {}), ...(text("existing") ? { updates: text("existing")! } : {}) },
      { text: text("description") ?? text("verbatim"), why: text("why"), due: text("due"), severity: text("severity"), who });
  };

  for (const item of pending) {
    const before = waiting.length;
    if (item.type === WORK_ITEM_PROPOSAL_TYPE) {
      const proposal = (item.payload?.proposal ?? {}) as Record<string, unknown>;
      if (isPmWorkItemKind(String(proposal.kind ?? ""))) waitProposal(item.id, "inbox", item.title, proposal);
    } else if (item.type === "graph_change_proposal") {
      const changes = (Array.isArray(item.payload?.changes) ? item.payload.changes : []) as GraphChange[];
      for (const change of changes) {
        if (change.op === "upsert_relation") continue;
        const { kind, id } = change.entity;
        if (!isPmWorkItemKind(kind)) continue;
        const ref = `${kind}:${id}`, known = byRef.get(ref), draft = change.op === "create_entity" ? change.entity : change.patch;
        const pm = ((draft.metadata as { pm?: Partial<PmMetadata> } | undefined)?.pm ?? {});
        const who = changes.flatMap((link) => link.op === "upsert_relation" && `${link.source.kind}:${link.source.id}` === ref && ASKER_RELATIONS.has(link.relationType) ? [`${link.target.kind}:${link.target.id}`] : []);
        wait({ id: `${item.id}#${ref}`, place: "graph", title: draft.label ?? known?.label ?? id, kind, ...(known ? { updates: ref } : {}) }, { text: draft.description, why: pm.why, due: pm.due, severity: pm.severity, who });
      }
    }
    // The rows of a sheet are read below, from the sheet itself.
    if (waiting.length === before && item.type !== SHEET_REVIEW_TYPE) notItems.push(item.type);
  }

  // Priorities: every open row that is still there, proposed in the Inbox (read above), refused, or never proposed.
  const moves = migratePriorities(db, { dryRun: true }), refused: Array<{ taskId: string; title: string }> = [];
  for (const row of moves.proposals) {
    const status = db.getInboxItem(priorityProposalId(row.taskId))?.status;
    if (status === "pending") continue;
    if (status === "rejected") refused.push({ taskId: row.taskId, title: row.title });
    else waitProposal(row.taskId, "priorities", row.title, row.proposal as unknown as Record<string, unknown>);
  }

  // A row linked to an item is not always that item: the move takes the link for the same subject.
  const linkedTo = new Map(moves.proposals.flatMap((row) => row.proposal.existing ? [[priorityProposalId(row.taskId), row.proposal.existing], [row.taskId, row.proposal.existing]] as Array<[string, string]> : []));
  for (const line of waiting) if (line.fromPriorities && line.updates && linkedTo.get(line.id) === line.updates) {
    const [kind, ...id] = line.updates.split(":");
    if (titleKey(db.getEntity(kind, id.join(":"))?.label ?? "") !== titleKey(line.title)) line.onlyLinked = true;
  }
  const openRows = new Set(moves.proposals.map((row) => priorityProposalId(row.taskId)));
  for (const line of waiting) if (line.place === "inbox" && line.fromPriorities && !openRows.has(line.id)) line.rowGone = true;

  // Shared sheets: the new rows of the last read the user has not answered yet.
  let sheetChanges = 0;
  for (const sheet of readSharedSheets(db).sheets) for (const change of sheet.pending?.changes ?? []) {
    if (change.type !== "new") { sheetChanges += 1; continue; }
    const suggested = change.suggested ?? "skip", id = `${sheet.id}:${change.id}`, title = change.title || "Row of a shared sheet";
    if (suggested === "skip" || suggested === "task") continue;
    const updates = suggested === "link" ? change.suggestedLink : undefined;
    if (suggested === "link" && !updates) continue;
    const kind = updates ? updates.split(":")[0] : suggested;
    if (!isPmWorkItemKind(kind)) continue;
    const partner = sheet.linkedTo && /^(team|person):/.test(sheet.linkedTo) ? sheet.linkedTo : undefined;
    const who = kind === "dependency" ? change.owner || partner : partner;
    wait({ id, place: "sheet", title, kind, ...(updates ? { updates } : {}) }, { text: change.expected, due: change.due, who: who ? [who] : [] });
  }

  const ids = Map.groupBy(entities, (entity) => entity.id), builtIn = new Set(BUILT_IN_PM_WORKFLOWS.map((workflow) => workflow.id));
  const openLines = items.filter((item) => isOpen(byRef.get(item.ref)));
  const summary = {
    items: items.length, open: openLines.length,
    byType: count(items.map((item) => item.kind)),
    openByStep: count(openLines.map((item) => item.from === "new" || item.from === "closed" ? "Not started" : WORK_STEP_LABELS[item.from])),
    certain: openLines.filter((item) => !asks(item)).length,
    toCheck: openLines.filter(asks).length,
    doubts: count(openLines.flatMap((item) => item.doubts)),
    merges: count(merges.map((merge) => merge.reason)),
    sharedIds: [...ids.values()].filter((same) => same.length > 1).length,
    ownWorkflows: count(entities.map((entity) => pmOf(entity).workflow ?? "").filter((id) => id && !builtIn.has(id))),
    waiting: {
      total: waiting.length,
      byPlace: count(waiting.map((line) => line.place)),
      updates: waiting.filter((line) => line.updates).length,
      certain: waiting.filter((line) => !asks(line) && !line.sameAs && !line.onlyLinked).length,
      toCheck: waiting.filter((line) => asks(line) || line.sameAs || line.onlyLinked).length,
      doubts: count(waiting.flatMap((line) => line.doubts)),
      sameSubject: waiting.filter((line) => line.sameAs).length,
      onlyLinked: waiting.filter((line) => line.onlyLinked).length
    },
    // Every open Priorities subject is in one of the first three; small tasks stay tasks.
    priorities: {
      open: moves.proposals.length,
      inInbox: moves.proposals.length - refused.length - waiting.filter((line) => line.place === "priorities").length,
      neverProposed: waiting.filter((line) => line.place === "priorities").length,
      refused: refused.length,
      proposedButGone: waiting.filter((line) => line.rowGone).length,
      keptAsTasks: moves.keptAsTasks
    },
    // What else waits in the Inbox, untouched: it is not about a work item to create.
    untouched: { inbox: count(notItems), sheetChanges }
  };
  return { readOnly: true as const, summary, questions: CONVERSION_DOUBTS, items, merges, waiting, refused };
}
