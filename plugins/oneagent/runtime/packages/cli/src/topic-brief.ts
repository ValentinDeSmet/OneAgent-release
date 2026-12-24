import type { listWork } from "./pm-workflows.ts";

type Row = Partial<ReturnType<typeof listWork>["items"][number]> & Record<string, unknown>;
type Named = { ref: string; label?: string };

const names = (list: Named[] | undefined) => (list ?? []).map((entry) => entry.label ?? entry.ref);

/** The first words of a text, as plain text: enough to tell what a topic is about, never its tables or drawings. */
export function gistOf(text: string | undefined, length = 160): string | undefined {
  const plain = (text ?? "").replace(/```[\s\S]*?(?:```|$)/g, " ").replace(/<[^>]*>/g, " ").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/^[#>\-*\s|]+/gm, " ").replace(/[*_`|]/g, "").replace(/\s+/g, " ").trim();
  if (!plain) return undefined;
  if (plain.length <= length) return plain;
  return `${plain.slice(0, length).replace(/\s+\S*$/, "")}…`;
}

/** One topic in a few lines, for the agent: what it is, where it is, when it is planned and why it comes back. The rest is in get_topic. */
export function briefTopic(item: Row, chosenProducts = false): Record<string, unknown> {
  const facts = item.facts, step = item.step, closed = item.state === "closed";
  const kept: Record<string, unknown> = {
    ref: item.ref, label: item.label, about: gistOf(item.description) ?? gistOf(item.why),
    ...(closed ? { closed: item.closure ?? true } : { step: step ? `${step.label}${step.actor === "external" ? " (waits on others)" : step.actor === "agent" ? " (you can do it)" : ""}` : undefined }),
    askedBy: facts?.askedBy ? names(facts.askedBy.who) : undefined, answered: facts?.askedBy && facts.askedBy.answered ? true : undefined,
    promisedTo: names(facts?.promisedTo?.who),
    waitingOn: facts?.waitingOn ? { who: names(facts.waitingOn.who), what: facts.waitingOn.what, due: facts.waitingOn.due } : undefined,
    bug: facts?.bug, severity: item.severity,
    quarter: item.quarter, commitment: item.commitment, level: item.level, order: item.rank, start: item.start, end: item.end, due: item.due,
    // Not planned, although its own texts name a quarter.
    saidQuarter: item.saidQuarter, value: item.value, effort: item.effort, goal: item.goal,
    overdue: item.overdue || undefined, plannedAfterDue: item.plannedAfterDue || undefined,
    products: names(item.products), alsoConcerns: names(item.otherProducts),
    // On a product that is not one of the user's, once they said which ones are.
    notMyProduct: chosenProducts && item.products?.length && !item.products.some((product) => product.mine) ? true : undefined,
    partOf: (item.partOf as Named[] | undefined)?.map((of) => of.ref), parts: item.parts,
    tasks: (item.tasks ?? []).map((task) => task.title), waitsOnUser: item.reasons
  };
  return Object.fromEntries(Object.entries(kept).filter(([, value]) => value !== undefined && value !== null && !(Array.isArray(value) && !value.length)));
}
