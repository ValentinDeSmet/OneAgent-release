/**
 * Graph containment: entities live inside the ones that hold them (a person in a team, a product in
 * its organisation, a topic in its product, its sub-topics and studies in it, an insight in what it
 * informs, a capture in its entity). The graph shows one level at a time: what sits directly inside
 * the current entity, or the top level. Deeper entities fold into the visible entity that holds them,
 * which shows their number; an entity held by two or more visible entities comes out between them;
 * links of folded entities are carried by the visible ones, grouped in one line with their number.
 * A filtered-out type is see-through: what it holds takes its place.
 * What nothing holds but is linked to something goes with it: "To sort" keeps only what has no such link.
 * Stringified into the cockpit webview: keep it self-contained (no imports, no closures).
 */
function createGraphContainment() {
  const ORG = new Set(["domain", "subdomain", "team"]);
  // What studies and insights sit in: topics (a sub-topic is a topic part_of another one) and features.
  const SUBJECTS = ["topic", "feature"];
  // Kinds that stay at the top level when nothing holds them; the others wait in "To sort".
  const TOP_KINDS = new Set(["domain", "subdomain", "team", "product", "project", "initiative", "mission", "okr", "kpi", "practice", "oneagent", "repository", "group"]);
  // Links that say who is involved or what is needed: they never tell where a topic, a study or an insight belongs.
  const NOT_A_PLACE = new Set(["depends_on", "blocks", "subject", "owner", "reviewer", "manager", "stakeholder_of", "requested_by", "reported_by", "contact_for", "expert_on", "decision_maker_for", "contributor_to"]);
  const TO_SORT = "containment:to-sort";
  const ROOM = "containment:room";
  // Which kinds may hold which, for "Also inside…" (and the relation it writes).
  const PARENT_KINDS = {
    subdomain: ["domain"], team: ["domain", "subdomain"], product: ["domain", "subdomain", "team"], person: ["team"],
    feature: ["topic", "product"], repository: ["product"], project: ["domain", "subdomain", "team", "product"], initiative: ["domain", "subdomain", "product"],
    topic: ["topic", "product", "project"], discovery: SUBJECTS, insight: SUBJECTS.concat(["discovery", "product"]), okr: ["mission"], kpi: ["okr"]
  };

  // From the coarsest to the most detailed. An entity can only be held by a coarser one. Products
  // and projects share a level: a project is cross-product, so neither holds the other (a product
  // contributes to a project, which stays a link). A link that breaks the order stays a plain link.
  // Unknown kinds rank last.
  const RANK = {
    domain: 1, subdomain: 2, team: 3, person: 3.5, oneagent: 3.5, group: 0,
    mission: 4, product: 4, repository: 5, project: 4, initiative: 4, practice: 4.5, okr: 5, kpi: 5.5,
    topic: 6, feature: 7, discovery: 8, insight: 9
  };
  const rank = (type) => (type in RANK ? RANK[type] : 10);

  function owning(ownerType, ownedType) {
    return (ORG.has(ownerType) && (ownedType === "product" || ownedType === "project")) || (ownerType === "product" && ownedType === "repository");
  }

  /** [parent, child] when the link says that one holds the other, otherwise undefined. A topic holds its sub-topics, of the same kind. */
  function holder(edge, typeOf) {
    const pair = holderPair(edge, typeOf);
    if (!pair) return undefined;
    const sub = edge.predicate === "part_of" && typeOf(pair[0]) === "topic" && typeOf(pair[1]) === "topic";
    return sub || rank(typeOf(pair[0])) < rank(typeOf(pair[1])) ? pair : undefined;
  }

  function holderPair(edge, typeOf) {
    const s = edge.source, t = edge.target, st = typeOf(s), tt = typeOf(t);
    switch (edge.predicate) {
      case "contains": case "has_repository": case "has_task": case "has_source": case "has_okr": case "has_pending": case "mentions": return [s, t];
      case "part_of": case "scoped_to": return [t, s];
      // Ownership holds in both directions: an organisation holds its products and projects,
      // a product holds its repositories (its code, and its BMAD specification repository).
      case "owns": return owning(st, tt) ? [s, t] : undefined;
      case "owned_by": return owning(tt, st) ? [t, s] : undefined;
      case "addresses": return st === "discovery" || st === "feature" ? [t, s] : undefined;
      case "informs": return st === "insight" ? [t, s] : undefined;
      case "captures": return !edge.meta || edge.meta.origin !== "capture_related_entity" ? [s, t] : undefined;
      case "measured_by": return st === "okr" && tt === "kpi" ? [s, t] : undefined;
      default: return undefined;
    }
  }

  /** Who holds whom in a graph ({nodes, edges}); loops are broken, depth is the longest way down. */
  function index(graph, typeOfNode) {
    const nodes = new Map((graph.nodes || []).map((node) => [node.id, node]));
    const typeOf = (id) => (id === TO_SORT ? "group" : typeOfNode(nodes.get(id)) || "");
    const parents = new Map(), kids = new Map(), edgeOf = new Map();
    const add = (parent, child, edge) => {
      if (!parent || !child || parent === child || !nodes.has(parent) || !nodes.has(child)) return;
      const list = parents.get(child) || [];
      if (list.includes(parent)) return;
      list.push(parent); parents.set(child, list);
      if (!kids.has(parent)) kids.set(parent, []);
      kids.get(parent).push(child);
      if (edge) edgeOf.set(parent + ">" + child, edge);
    };
    const remove = (parent, child) => {
      parents.set(child, (parents.get(child) || []).filter((id) => id !== parent));
      kids.set(parent, (kids.get(parent) || []).filter((id) => id !== child));
      edgeOf.delete(parent + ">" + child);
    };
    for (const edge of graph.edges || []) { const pair = holder(edge, typeOf); if (pair) add(pair[0], pair[1], edge); }
    for (const node of graph.nodes || []) {
      if (!ORG.has(typeOf(node.id)) || !Array.isArray(node.meta && node.meta.members)) continue;
      for (const member of node.meta.members) add(node.id, "entity:person:" + String(member).replace(/^person:/, ""));
    }
    // A sub-topic keeps its product as a link, but its place is in its topic.
    for (const node of graph.nodes || []) {
      const ups = SUBJECTS.includes(typeOf(node.id)) ? parents.get(node.id) || [] : [];
      if (ups.some((id) => typeOf(id) === "topic")) for (const id of [...ups]) if (typeOf(id) === "product") remove(id, node.id);
    }
    const mark = new Map();
    const visit = (id) => {
      mark.set(id, 1);
      for (const parent of [...(parents.get(id) || [])]) {
        if (mark.get(parent) === 1) remove(parent, id);
        else if (!mark.get(parent)) visit(parent);
      }
      mark.set(id, 2);
    };
    for (const id of nodes.keys()) if (!mark.get(id)) visit(id);
    const orphans = [], tops = [];
    // The user's own person ("me") never waits in To sort: without a team, it stays at the top level, with its links.
    const atTop = (id) => TOP_KINDS.has(typeOf(id)) || Boolean(nodes.get(id) && nodes.get(id).meta && nodes.get(id).meta.self);
    for (const id of nodes.keys()) if (!(parents.get(id) || []).length) (atTop(id) ? tops : orphans).push(id);
    // A person without a team, a task about a topic, an insight only related to a product: nothing holds them, yet
    // they are not lost. They go with what they are linked to, and keep these links as plain links.
    const loose = new Set(), around = new Map(), waiting = new Set(orphans);
    for (const edge of orphans.length ? graph.edges || [] : []) for (const [id, other] of [[edge.source, edge.target], [edge.target, edge.source]]) {
      if (!waiting.has(id) || id === other || !nodes.has(other)) continue;
      const type = typeOf(id), up = typeOf(other), person = type === "person";
      if (type === "source" || type === "capture" || up === "oneagent" || up === "group" || rank(up) >= (person ? 10 : rank(type))) continue;
      if (up === "person" ? type !== "task" : !person && type !== "task" && NOT_A_PLACE.has(edge.predicate)) continue;
      if (!around.has(id)) around.set(id, []);
      around.get(id).push(other);
    }
    const under = (id, top, seen) => id === top || (!seen.has(id) && Boolean(seen.add(id)) && (parents.get(id) || []).some((parent) => under(parent, top, seen)));
    for (const [id, others] of around) {
      // A task about a topic asked by someone is in the topic, not in the person.
      const places = others.some((other) => typeOf(other) !== "person") ? others.filter((other) => typeOf(other) !== "person") : others;
      for (const other of places) if (!under(other, id, new Set())) { add(other, id); loose.add(id); }
    }
    orphans.splice(0, orphans.length, ...orphans.filter((id) => !loose.has(id)));
    const orphanSet = new Set(orphans);
    const parentsOf = (id) => ((parents.get(id) || []).length ? parents.get(id) : orphanSet.has(id) ? [TO_SORT] : []);
    const kidsOf = (id) => (id === TO_SORT ? orphans : kids.get(id) || []);
    const depth = new Map();
    const depthOf = (id) => {
      if (depth.has(id)) return depth.get(id);
      depth.set(id, 0);
      const ups = parentsOf(id).filter((parent) => parent !== TO_SORT);
      const value = ups.length ? 1 + Math.max(...ups.map(depthOf)) : orphanSet.has(id) ? 1 : 0;
      depth.set(id, value);
      return value;
    };
    for (const id of nodes.keys()) depthOf(id);
    return { nodes, typeOf, parentsOf, kidsOf, edgeOf, depthOf, orphans, tops, loose, holder: (edge) => holder(edge, typeOf) };
  }

  /** Everything held by id, at any depth. */
  function descendants(ix, id) {
    const out = new Set(), stack = [...ix.kidsOf(id)];
    while (stack.length) { const next = stack.pop(); if (out.has(next)) continue; out.add(next); stack.push(...ix.kidsOf(next)); }
    return out;
  }

  /** The usual way down to id: its first holder, then that one's, up to the top (id included). */
  function chainTo(ix, id) {
    const chain = [], seen = new Set();
    let current = id;
    while (current && !seen.has(current)) { seen.add(current); chain.unshift(current); current = ix.parentsOf(current)[0]; }
    return chain;
  }

  /** Keeps the part of a path that still exists and goes down through real holders. */
  function validPath(ix, path) {
    const out = [];
    for (const id of Array.isArray(path) ? path : []) {
      if (id !== TO_SORT && !ix.nodes.has(id)) break;
      const holderId = out[out.length - 1];
      if (out.length && !ix.kidsOf(holderId).includes(id) && !descendants(ix, holderId).has(id)) break;
      out.push(id);
    }
    return out;
  }

  /**
   * One level of the graph. options: path (ids from the top), isHidden(node) for filtered-out types,
   * share (entities held by two visible ones come out), group (one line per pair, with its number),
   * pinned (entities shown next to their holder), describe([[type, n]]) for the line under a node.
   */
  function view(graph, ix, options) {
    const opts = options || {};
    const path = validPath(ix, opts.path);
    const C = path[path.length - 1];
    const isHidden = (id) => id !== TO_SORT && Boolean(opts.isHidden && opts.isHidden(ix.nodes.get(id)));
    const share = opts.share !== false, group = opts.group !== false, pinned = opts.pinned || new Set();
    const inSub = C ? descendants(ix, C) : new Set([...ix.nodes.keys(), ...(ix.orphans.length ? [TO_SORT] : [])]);
    const expand = (ids, out, seen) => {
      for (const id of ids) {
        if (seen.has(id)) continue;
        seen.add(id);
        if (isHidden(id)) expand(ix.kidsOf(id), out, seen); else out.add(id);
      }
      return out;
    };
    const baseIds = expand(C ? ix.kidsOf(C) : ix.tops.concat(ix.orphans.length ? [TO_SORT] : []), new Set(), new Set());
    const visible = new Set(baseIds), rep = new Map(), shared = [];
    for (const id of baseIds) rep.set(id, id);
    const order = [...inSub].filter((id) => !visible.has(id) && id !== TO_SORT).sort((a, b) => ix.depthOf(a) - ix.depthOf(b));
    for (const id of order) {
      const ups = ix.parentsOf(id);
      const reps = new Set(ups.filter((parent) => rep.has(parent)).map((parent) => rep.get(parent)));
      // "To sort" is a waiting area, not a holder: it never pulls an entity out of its real holder.
      if (reps.size > 1) reps.delete(TO_SORT);
      const comesOut = !isHidden(id) && ((share && reps.size >= 2) || (pinned.has(id) && ups.some((parent) => visible.has(parent))));
      if (comesOut) { visible.add(id); rep.set(id, id); shared.push(id); }
      else if (reps.size) rep.set(id, [...reps][0]);
    }
    // What each visible entity holds, counted with the filters (hidden types are not counted).
    const inside = new Map();
    for (const [id, holderId] of rep) {
      if (holderId === id || isHidden(id)) continue;
      if (!inside.has(holderId)) inside.set(holderId, []);
      inside.get(holderId).push(id);
    }
    // "To sort" only shows while it holds something the filters let through.
    if (visible.has(TO_SORT) && !(inside.get(TO_SORT) || []).length) { visible.delete(TO_SORT); baseIds.delete(TO_SORT); }
    // Links that are not "holds" are carried by the visible entities, or reach outside this level.
    const end = (id) => (id === C ? ROOM : rep.has(id) ? rep.get(id) : inSub.has(id) ? null : "outside");
    const lines = new Map(), outsideLinks = new Map();
    let carried = 0;
    for (const edge of graph.edges || []) {
      if (ix.holder(edge) || !ix.nodes.has(edge.source) || !ix.nodes.has(edge.target)) continue;
      if (isHidden(edge.source) || isHidden(edge.target)) continue;
      const a = end(edge.source), b = end(edge.target);
      if (!a || !b || a === ROOM || b === ROOM || (a === "outside" && b === "outside")) continue;
      const from = a === "outside" ? edge.source : a, to = b === "outside" ? edge.target : b;
      // What waits in To sort draws no line: it would tie the waiting area to everything.
      if (from === to || from === TO_SORT || to === TO_SORT) { carried += 1; continue; }
      if (a === "outside") outsideLinks.set(from, (outsideLinks.get(from) || 0) + 1);
      if (b === "outside") outsideLinks.set(to, (outsideLinks.get(to) || 0) + 1);
      const key = from < to ? from + "|" + to : to + "|" + from;
      if (!lines.has(key)) lines.set(key, { from, to, edges: [] });
      lines.get(key).edges.push(edge);
    }
    const outside = [...outsideLinks.keys()].sort((x, y) => outsideLinks.get(y) - outsideLinks.get(x)).slice(0, Number(opts.maxOutside) || 12);
    const outsideSet = new Set(outside);
    const describe = typeof opts.describe === "function" ? opts.describe : () => "";
    const kindsOf = (ids) => {
      const counts = new Map();
      for (const id of ids) counts.set(ix.typeOf(id), (counts.get(ix.typeOf(id)) || 0) + 1);
      return [...counts.entries()];
    };
    const nodes = [];
    for (const id of visible) {
      const held = inside.get(id) || [];
      const elsewhere = C ? ix.parentsOf(id).filter((parent) => parent !== C && parent !== TO_SORT && !shared.includes(id)) : [];
      const node = id === TO_SORT
        ? { id: TO_SORT, label: "To sort", type: "group", status: "active", provider: "containment", meta: { virtualGroup: true, groupKind: "containment", description: "Entities that are not linked to anything they could go with. The agent proposes where each one belongs." } }
        : ix.nodes.get(id);
      nodes.push({ ...node, containment: { count: held.length, kinds: kindsOf(held), sub: held.length ? describe(kindsOf(held)) : "", shared: shared.includes(id), holds: ix.kidsOf(id).length > 0, elsewhere } });
    }
    for (const id of outside) nodes.push({ ...ix.nodes.get(id), containment: { outside: true, count: 0, kinds: [], sub: "", links: outsideLinks.get(id) } });
    const edges = [];
    for (const id of shared) {
      // Its own links already tie it to them.
      if (ix.loose.has(id)) continue;
      const vias = new Map();
      for (const parent of ix.parentsOf(id)) {
        const holderId = rep.get(parent);
        if (!holderId || holderId === id) continue;
        if (!vias.has(holderId)) vias.set(holderId, []);
        vias.get(holderId).push(parent);
      }
      for (const [holderId, via] of vias) edges.push({ id: "containment-in:" + holderId + ">" + id, source: holderId, target: id, label: "inside", predicate: "contains", status: "active", confidence: 1, provider: "containment", meta: { containment: true, via } });
    }
    let lineCount = 0, linkCount = 0;
    for (const [key, line] of lines) {
      if ((!visible.has(line.from) && !outsideSet.has(line.from)) || (!visible.has(line.to) && !outsideSet.has(line.to))) continue;
      lineCount += 1; linkCount += line.edges.length;
      if (group && line.edges.length > 1) {
        const relationTypes = {};
        for (const edge of line.edges) relationTypes[edge.predicate] = (relationTypes[edge.predicate] || 0) + 1;
        edges.push({ id: "containment-lines:" + key, source: line.from, target: line.to, label: line.edges.length + " links", predicate: "grouped_links", status: "active", confidence: 1, provider: "compressed", meta: { groupedRelationCount: line.edges.length, relationTypes, links: line.edges.map((edge) => ({ id: edge.id, source: edge.source, target: edge.target, predicate: edge.predicate, label: edge.label, meta: edge.meta })) } });
        continue;
      }
      for (const edge of line.edges) {
        const direct = (edge.source === line.from && edge.target === line.to) || (edge.source === line.to && edge.target === line.from);
        if (direct) { edges.push(edge); continue; }
        const forward = rep.get(edge.source) === line.from || edge.source === line.from;
        edges.push({ ...edge, id: "containment-carried:" + edge.id, source: forward ? line.from : line.to, target: forward ? line.to : line.from, meta: { ...(edge.meta || {}), carriedFrom: { source: edge.source, target: edge.target } } });
      }
    }
    let total = 0;
    for (const id of inSub) if (id !== TO_SORT && !isHidden(id)) total += 1;
    return { nodes, edges, path, container: C, base: [...baseIds], shared, rep, inside, outside, carried, lineCount, linkCount, total };
  }

  /** The relation that puts child inside parent when the user adds a holder. */
  function relationFor(childType, parentType) {
    if (childType === "topic" && parentType === "topic") return "part_of";
    if (childType === "discovery" || (childType === "feature" && parentType === "topic")) return "addresses";
    if (childType === "insight") return "informs";
    if (SUBJECTS.includes(childType)) return "scoped_to";
    return "part_of";
  }

  return { TO_SORT, PARENT_KINDS, holder, index, descendants, chainTo, validPath, view, relationFor };
}

if (typeof module !== "undefined") module.exports = { createGraphContainment };
