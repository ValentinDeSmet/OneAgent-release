import type { ContextReach, EntityRef, WorkMemoryConfig } from "../../shared/src/index.ts";
import type { WorkMemoryDatabase } from "../../storage/src/index.ts";

/**
 * What a starting point brings with it: what is inside it, what it belongs to, and what is linked to
 * it, one or more links away. "Inside" follows the graph's containment
 * (apps/vscode-extension/src/graph-containment.js), except what the graph only places by a link (a person
 * without a team, next to the product they work with): that comes with the links, from level 1.
 *
 * The page draws a choice before it is applied with apps/vscode-extension/src/context-reach.js; the
 * agent is bounded here. The two must answer the same thing: context-reach.test.cjs, next to it,
 * compares them.
 */
/** organization: set in the configuration, it cannot be filtered out by type. */
export interface ReachLink { source: string; target: string; type: string; organization?: boolean }

const ORGANIZATION = new Set(["domain", "subdomain", "team"]);
const LEGACY_TOPICS = new Set(["problem", "feature_request", "bug", "commitment", "dependency"]);
const RANK: Record<string, number> = {
  group: 0, domain: 1, subdomain: 2, team: 3, person: 3.5, oneagent: 3.5,
  mission: 4, product: 4, project: 4, initiative: 4, practice: 4.5, repository: 5, okr: 5, kpi: 5.5,
  topic: 6, feature: 7, discovery: 8, insight: 9
};
/** They come in alone: following their links would bring almost the whole memory. */
const ENDS = new Set(["person", "product", "domain", "subdomain", "team", "mission", "oneagent"]);
const HOLDS_TARGET = new Set(["contains", "has_repository", "has_task", "has_source", "has_okr", "has_pending", "mentions"]);

export const reachLevel = (reach: ContextReach): number => reach === "self" ? 0 : reach === "inside" ? 1 : Number(reach.slice(-1)) + 1;

const kindOf = (key: string): string => {
  const kind = key.slice(0, key.indexOf(":"));
  return LEGACY_TOPICS.has(kind) ? "topic" : kind;
};
const rank = (kind: string): number => RANK[kind] ?? 10;

function holder(link: ReachLink): [string, string] | undefined {
  const { source, target, type } = link, from = kindOf(source), to = kindOf(target);
  const owns = (owner: string, owned: string): boolean =>
    (ORGANIZATION.has(owner) && (owned === "product" || owned === "project")) || (owner === "product" && owned === "repository");
  let pair: [string, string] | undefined;
  if (HOLDS_TARGET.has(type)) pair = [source, target];
  else if (type === "part_of" || type === "scoped_to") pair = [target, source];
  else if (type === "owns" && owns(from, to)) pair = [source, target];
  else if (type === "owned_by" && owns(to, from)) pair = [target, source];
  else if (type === "addresses" && (from === "discovery" || from === "feature")) pair = [target, source];
  else if (type === "informs" && from === "insight") pair = [target, source];
  else if (type === "measured_by" && from === "okr" && to === "kpi") pair = [source, target];
  if (!pair) return undefined;
  const subTopic = type === "part_of" && kindOf(pair[0]) === "topic" && kindOf(pair[1]) === "topic";
  return subTopic || rank(kindOf(pair[0])) < rank(kindOf(pair[1])) ? pair : undefined;
}

export interface ReachIndex { parents: Map<string, string[]>; children: Map<string, string[]>; near: Map<string, string[]> }

export function buildReachIndex(keys: Iterable<string>, links: ReachLink[]): ReachIndex {
  const known = new Set(keys);
  const parents = new Map<string, string[]>(), children = new Map<string, string[]>(), near = new Map<string, string[]>();
  const push = (map: Map<string, string[]>, key: string, value: string): void => {
    const list = map.get(key);
    if (!list) map.set(key, [value]);
    else if (!list.includes(value)) list.push(value);
  };
  const drop = (parent: string, child: string): void => {
    parents.set(child, (parents.get(child) ?? []).filter((key) => key !== parent));
    children.set(parent, (children.get(parent) ?? []).filter((key) => key !== child));
  };
  for (const link of links) {
    if (link.source === link.target || !known.has(link.source) || !known.has(link.target)) continue;
    push(near, link.source, link.target);
    push(near, link.target, link.source);
    const pair = holder(link);
    if (!pair) continue;
    push(parents, pair[1], pair[0]);
    push(children, pair[0], pair[1]);
  }
  // A sub-topic keeps its product as a link, but its place is in its topic.
  for (const key of known) {
    if (kindOf(key) !== "topic" && kindOf(key) !== "feature") continue;
    const ups = parents.get(key) ?? [];
    if (ups.some((up) => kindOf(up) === "topic")) for (const up of ups) if (kindOf(up) === "product") drop(up, key);
  }
  return { parents, children, near };
}

/** Every key on the way from `start`, itself left out. Loops (two topics inside each other) end there. */
function walk(map: Map<string, string[]>, start: string): Set<string> {
  const seen = new Set<string>(), stack = [...(map.get(start) ?? [])];
  while (stack.length > 0) {
    const key = stack.pop() as string;
    if (key === start || seen.has(key)) continue;
    seen.add(key);
    stack.push(...(map.get(key) ?? []));
  }
  return seen;
}

export interface ReachResult {
  keys: Set<string>;
  /** Reached through a link and not held by the starting point: known by name, their content stays out. */
  byName: Set<string>;
}

export function reachFrom(index: ReachIndex, root: string, reach: ContextReach, above: boolean): ReachResult {
  const holders = walk(index.parents, root), inside = walk(index.children, root), level = reachLevel(reach);
  const keys = new Set([root]), byName = new Set<string>();
  if (level >= 1) for (const key of inside) keys.add(key);
  let frontier = [...keys];
  for (let step = 2; step <= level && frontier.length > 0; step += 1) {
    const next: string[] = [];
    for (const from of frontier) {
      const kind = kindOf(from);
      if (from !== root && ENDS.has(kind) && (kind === "person" || !inside.has(from))) continue;
      for (const key of index.near.get(from) ?? []) {
        if (keys.has(key) || holders.has(key)) continue;
        keys.add(key);
        next.push(key);
      }
    }
    frontier = next;
  }
  for (const key of keys) {
    const kind = kindOf(key);
    if (key !== root && ENDS.has(kind) && (kind === "person" || !inside.has(key))) byName.add(key);
  }
  if (above) for (const key of holders) keys.add(key);
  return { keys, byName };
}

/** The links the graph draws from the configuration, which are not relations in the database. */
export function organizationLinks(config: Pick<WorkMemoryConfig, "entities" | "entityLinks" | "products">): ReachLink[] {
  const links: ReachLink[] = [], keyById = new Map<string, string>();
  for (const entity of config.entities ?? []) keyById.set(entity.id, `${entity.kind}:${entity.id}`);
  for (const product of config.products ?? []) keyById.set(product.id, `product:${product.id}`);
  const add = (source: string | undefined, target: string | undefined, type: string): void => {
    if (source && target) links.push({ source, target, type, organization: true });
  };
  for (const entity of config.entities ?? []) if (entity.parentId) add(keyById.get(entity.parentId), keyById.get(entity.id), "contains");
  for (const product of config.products ?? []) {
    if (product.parentEntityId) add(keyById.get(product.parentEntityId), keyById.get(product.id), "owns");
    for (const id of product.dependencies ?? []) add(keyById.get(product.id), keyById.get(id), "depends_on");
    for (const repository of product.repositories ?? []) add(keyById.get(product.id), `repository:${repository.id}`, "has_repository");
  }
  for (const link of config.entityLinks ?? []) add(keyById.get(link.sourceId), keyById.get(link.targetId), link.type);
  return links;
}

/** Every entity and every link between two entities, organisation included. */
export function memoryLinks(db: WorkMemoryDatabase): { keys: string[]; links: ReachLink[] } {
  const links: ReachLink[] = db.configuration ? organizationLinks(db.configuration) : [];
  for (const relation of db.listEntityRelations({})) {
    links.push({ source: `${relation.sourceKind}:${relation.sourceId}`, target: `${relation.targetKind}:${relation.targetId}`, type: relation.relationType });
  }
  return { keys: db.listEntities().map((entity) => `${entity.kind}:${entity.id}`), links };
}

/** allowed: the only types of links to follow (Settings → Agent context → Advanced). */
export function memoryReachIndex(db: WorkMemoryDatabase, allowed?: Set<string>): ReachIndex {
  const { keys, links } = memoryLinks(db);
  return buildReachIndex(keys, allowed ? links.filter((link) => link.organization || allowed.has(link.type)) : links);
}

export function refFromKey(key: string): EntityRef {
  const at = key.indexOf(":");
  return { kind: key.slice(0, at) as EntityRef["kind"], id: key.slice(at + 1) };
}
