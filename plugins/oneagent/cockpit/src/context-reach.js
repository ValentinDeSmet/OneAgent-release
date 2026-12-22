/**
 * What a starting point brings with it: what is inside it, what it belongs to, and what is linked to it,
 * one to three links away. The page draws a choice with this while it is being made; once applied,
 * packages/graph/src/context-reach.ts bounds the agent. Same rules, same answer: context-reach.test.cjs
 * compares the two on one memory. Works on every entity and link of the memory (`context-scope links`),
 * not only on what the graph draws.
 * Stringified into the cockpit webview: keep it self-contained (no imports, no closures).
 */
function createContextReach() {
  const STEPS = ["self", "inside", "level1", "level2", "level3"];
  const ORG = new Set(["domain", "subdomain", "team"]);
  const FORMER_TOPICS = new Set(["problem", "feature_request", "bug", "commitment", "dependency"]);
  const RANK = { group: 0, domain: 1, subdomain: 2, team: 3, person: 3.5, oneagent: 3.5, mission: 4, product: 4, project: 4, initiative: 4, practice: 4.5, repository: 5, okr: 5, kpi: 5.5, topic: 6, feature: 7, discovery: 8, insight: 9 };
  // They come in alone: following their links would bring almost the whole memory.
  const ENDS = new Set(["person", "product", "domain", "subdomain", "team", "mission", "oneagent"]);
  const HOLDS = new Set(["contains", "has_repository", "has_task", "has_source", "has_okr", "has_pending", "mentions"]);
  const kindOf = (ref) => { const kind = ref.slice(0, ref.indexOf(":")); return FORMER_TOPICS.has(kind) ? "topic" : kind; };
  const rank = (kind) => (kind in RANK ? RANK[kind] : 10);

  /** [holder, held] when the link says that one is inside the other. */
  function holder([source, type, target]) {
    const from = kindOf(source), to = kindOf(target);
    const owns = (owner, owned) => (ORG.has(owner) && (owned === "product" || owned === "project")) || (owner === "product" && owned === "repository");
    let pair;
    if (HOLDS.has(type)) pair = [source, target];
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

  /** refs: every entity (kind:id); links: [source, type, target, 1 when the organisation sets it]; allowed: the only types to follow. */
  function index(refs, links, allowed) {
    const known = new Set(refs), parents = new Map(), children = new Map(), near = new Map();
    const push = (map, key, value) => { if (!map.has(key)) map.set(key, new Set()); map.get(key).add(value); };
    for (const link of links) {
      const [source, type, target, organization] = link;
      if (allowed && !organization && !allowed.includes(type)) continue;
      if (source === target || !known.has(source) || !known.has(target)) continue;
      push(near, source, target); push(near, target, source);
      const pair = holder(link);
      if (pair) { push(parents, pair[1], pair[0]); push(children, pair[0], pair[1]); }
    }
    // A sub-topic keeps its product as a link, but its place is in its topic.
    for (const ref of known) {
      const ups = ["topic", "feature"].includes(kindOf(ref)) ? [...(parents.get(ref) || [])] : [];
      if (ups.some((up) => kindOf(up) === "topic")) for (const up of ups) if (kindOf(up) === "product") { parents.get(ref).delete(up); children.get(up)?.delete(ref); }
    }
    return { known, parents, children, near };
  }

  function walk(map, start) {
    const seen = new Set(), stack = [...(map.get(start) || [])];
    while (stack.length) { const ref = stack.pop(); if (ref === start || seen.has(ref)) continue; seen.add(ref); stack.push(...(map.get(ref) || [])); }
    return seen;
  }

  /** { refs, byName }: byName are known by their name only when the agent is limited; their content stays out. */
  function from(index, root, reach, above) {
    if (!index.known.has(root)) return { refs: new Set(), byName: new Set() };
    const holders = walk(index.parents, root), inside = walk(index.children, root), level = Math.max(0, STEPS.indexOf(reach));
    const alone = (ref) => ref !== root && ENDS.has(kindOf(ref)) && (kindOf(ref) === "person" || !inside.has(ref));
    const refs = new Set([root]);
    if (level >= 1) for (const ref of inside) refs.add(ref);
    let edge = [...refs];
    for (let step = 2; step <= level && edge.length; step += 1) {
      const next = [];
      for (const ref of edge) {
        if (alone(ref)) continue;
        for (const other of index.near.get(ref) || []) { if (refs.has(other) || holders.has(other)) continue; refs.add(other); next.push(other); }
      }
      edge = next;
    }
    const byName = new Set([...refs].filter(alone));
    if (above) for (const ref of holders) refs.add(ref);
    return { refs, byName };
  }

  return { STEPS, index, from, inside: (index, ref) => walk(index.children, ref) };
}

module.exports = { createContextReach };
