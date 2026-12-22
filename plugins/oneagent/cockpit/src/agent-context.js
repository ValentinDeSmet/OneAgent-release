/**
 * What the agent sees: the button that says it on every page, the mode of the Memory page where it is
 * chosen on the graph, and Settings → What the agent sees. Looking (views, filters, search) never
 * changes it; only Apply does.
 *
 * A choice is one or several starting points, each with its own distance (context-reach.js), then what
 * is left out of what they bring. `applied()` is what the engine enforces, `draft` what is being chosen.
 * Stringified into the cockpit webview: keep it self-contained (no imports, no closures).
 */
function createAgentContext(api) {
  const { document, esc, post } = api, reach = api.reach, $ = (selector, root = document) => root.querySelector(selector);
  const ACTIVE = ["pinned", "included", "exploratory"];
  const LANDMARKS = new Set(["product", "team", "domain", "subdomain", "project", "mission", "initiative"]);
  const STEPS = [["self", "Just it", "just it"], ["inside", "What is inside it", "with what is inside"], ["level1", "Level 1: linked to it", "up to level 1"], ["level2", "Level 2: linked to level 1", "up to level 2"], ["level3", "Level 3: linked to level 2", "up to level 3"]];
  const NAMED_UP_TO = 40, ROWS = 80;
  let choosing = false, draft, before, index, counts, previewTimer, version = 0, memo = {}, popover = false, advanced = false, policies;
  let ui = fresh();

  function fresh() { return { q: "", type: "", typeQ: "", open: undefined, naming: undefined, busy: false, error: "" }; }
  const refOf = (entity) => entity.kind + ":" + entity.id;
  const kindOf = (ref) => api.kind(ref.slice(0, ref.indexOf(":")));
  const entityOf = (ref) => { const at = ref.indexOf(":"); return { kind: ref.slice(0, at), id: ref.slice(at + 1) }; };
  const lower = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
  const list = (names, max = 3) => names.length > max ? names.slice(0, max).join(", ") + " and " + (names.length - max) + " more" : names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names.at(-1) : names[0] || "";

  /** What the engine enforces now, or undefined when the agent sees everything. */
  function applied() {
    const scope = api.state().contextScope?.scope;
    return scope && scope.mode !== "disabled" && (scope.selectedEntities || []).length ? scope : undefined;
  }

  function draftFrom(scope) {
    if (!scope) return { picks: [], out: new Set(), off: new Set(), mode: "strict", rest: {} };
    const selections = Array.isArray(scope.nodeSelections) && scope.nodeSelections.length ? scope.nodeSelections : (scope.selectedEntities || []).map((entity) => ({ entity, role: "included" }));
    // A choice made before distances existed: one for all, in number of links.
    const former = ["self", "level1", "level2", "level3"][Math.max(0, Math.min(3, Number(scope.depth) || 0))];
    const picks = selections.filter((item) => item?.entity?.kind && ACTIVE.includes(item.role)).map((item) => ({ ref: refOf(item.entity), reach: item.reach || former, above: item.above === true }));
    const out = new Set([...(scope.excludedEntities || []), ...selections.filter((item) => item?.role === "excluded").map((item) => item.entity)].map(refOf));
    const kept = Array.isArray(scope.includedTypes) && scope.includedTypes.length ? new Set(scope.includedTypes) : undefined;
    const off = new Set([...(scope.excludedTypes || []), ...(kept ? api.kinds().filter((kind) => !kept.has(kind)) : [])]);
    const rest = {};
    for (const key of ["allowedRelationTypes", "timeRange", "validationStatuses", "entityStatuses", "sourceStatuses", "observationValidationStatuses", "observationEvidenceStatuses", "observationMeasurement", "sourceAccess", "tokenBudget", "refreshPolicy"]) if (scope[key] !== undefined) rest[key] = scope[key];
    return { picks, out, off, mode: scope.mode === "strict" ? "strict" : "guided", rest };
  }

  function scopeFrom(value) {
    return { ...value.rest, mode: value.mode, selectedEntities: value.picks.map((pick) => entityOf(pick.ref)), excludedTypes: value.off.size ? [...value.off].sort() : undefined,
      nodeSelections: [...value.picks.map((pick) => ({ entity: entityOf(pick.ref), role: "included", reach: pick.reach, above: pick.above || undefined })), ...[...value.out].sort().map((ref) => ({ entity: entityOf(ref), role: "excluded" }))] };
  }

  const same = (left, right) => JSON.stringify(scopeFrom(left)) === JSON.stringify(scopeFrom(right));
  const changed = () => !same(draft, draftFrom(applied())) && (draft.picks.length > 0 || Boolean(applied()));

  /** brought: what the distances bring; seen: what stays once types and entities are left out. */
  function result() {
    if (memo.version === version && memo.index === index) return memo.value;
    const brought = new Set(), own = new Set(), picks = new Set(draft.picks.map((pick) => pick.ref));
    for (const pick of draft.picks) {
      const found = index ? reach.from(index, pick.ref, pick.reach, pick.above) : { refs: new Set([pick.ref]), byName: new Set() };
      for (const ref of found.refs.size ? found.refs : [pick.ref]) { brought.add(ref); if (!found.byName.has(ref)) own.add(ref); }
    }
    const seen = new Set([...brought].filter((ref) => picks.has(ref) || (!draft.out.has(ref) && !draft.off.has(kindOf(ref)))));
    memo = { version, index, value: { brought, seen, picks, byName: new Set([...seen].filter((ref) => !own.has(ref) && !picks.has(ref))) } };
    return memo.value;
  }

  function touch() {
    version += 1; ui.error = "";
    window.clearTimeout(previewTimer);
    counts = undefined;
    if (draft.picks.length) previewTimer = window.setTimeout(() => post({ type: "previewContextScope", scope: scopeFrom(draft) }), 250);
    api.render();
  }

  /** refs: entities to start from, asked for elsewhere (the right-click menu, the table). */
  function open(refs = []) {
    if (!choosing) { draft = draftFrom(applied()); before = undefined; ui = fresh(); choosing = true; index = undefined; }
    popover = false;
    for (const ref of refs) add(ref);
    ui.open = refs.at(-1) || (draft.picks.length === 1 ? draft.picks[0].ref : undefined);
    renderPills();
    post({ type: "loadContextLinks" });
    api.enter();
    touch();
  }
  function close() { choosing = false; draft = undefined; window.clearTimeout(previewTimer); api.leave(); renderPills(); api.render(); }

  /** The first starting point brings what is around it; the next ones come in alone, their distance is one click away. */
  function add(ref) {
    if (draft.picks.some((pick) => pick.ref === ref)) return;
    draft.out.delete(ref);
    draft.picks.push(draft.picks.length ? { ref, reach: "self", above: false } : { ref, reach: "level1", above: true });
    ui.open = ref;
  }
  function leaveOut(refs, out) {
    const { picks, brought } = result();
    for (const ref of refs) {
      if (picks.has(ref)) continue;
      if (out) { draft.out.add(ref); continue; }
      draft.out.delete(ref);
      // Its whole type was off: it comes back alone, the others of that type stay out.
      if (draft.off.has(kindOf(ref))) { draft.off.delete(kindOf(ref)); for (const other of brought) if (kindOf(other) === kindOf(ref) && !refs.includes(other)) draft.out.add(other); }
    }
  }
  function toggleTypes(kinds, on) {
    for (const ref of [...draft.out]) if (kinds.includes(kindOf(ref))) draft.out.delete(ref);
    for (const kind of kinds) on ? draft.off.delete(kind) : draft.off.add(kind);
  }

  /** A click on the graph. held: the entities folded inside the node, which it stands for. */
  function click(ref, held) {
    const { seen, picks, brought } = result(), all = [ref, ...held].filter(Boolean), inGroup = all.filter((item) => picks.has(item));
    before = { draft: { ...draft, picks: draft.picks.map((pick) => ({ ...pick })), out: new Set(draft.out), off: new Set(draft.off) }, open: ui.open };
    ui.type = "";
    if (inGroup.includes(ref)) { draft.picks = draft.picks.filter((pick) => pick.ref !== ref); if (ui.open === ref) ui.open = undefined; }
    // A starting point is folded in there: show it rather than undo it from outside.
    else if (inGroup.length) ui.open = inGroup[0];
    else if (all.some((item) => seen.has(item))) leaveOut(all.filter((item) => brought.has(item)), true);
    else if (all.some((item) => brought.has(item))) leaveOut(all.filter((item) => brought.has(item)), false);
    else if (ref) { add(ref); if (held.length && draft.picks.length > 1) draft.picks.at(-1).reach = "inside"; }
    touch();
  }
  /** The first half of a double-click was not a choice. */
  function undoClick() { if (!before) return; draft = before.draft; ui.open = before.open; before = undefined; touch(); }

  function sentence(scope, short) {
    if (!scope) return "Everything";
    const refs = (scope.selectedEntities || []).map(refOf), kinds = new Set(refs.map(kindOf));
    const who = refs.length === 1 ? api.label(refs[0]) : kinds.size === 1 ? refs.length + " " + api.typeName([...kinds][0]).toLowerCase() : plural(refs.length, "entity", "entities");
    return short ? who : (scope.mode === "strict" ? "Only " : "First ") + who;
  }

  /* ---------- The button, on every page ---------- */

  function pillHtml(quiet) {
    const scope = applied();
    if (!scope && quiet) return "";
    const kind = !scope ? "all" : scope.mode === "strict" ? "only" : "first";
    return '<button type="button" class="ax-pill ax-' + kind + '" data-ax="pill" aria-expanded="' + popover + '" title="' + esc(now().text) + '">' + (kind === "only" ? api.icons.hidden : api.icons.seen) +
      '<span>' + (!scope ? "Agent sees everything" : (scope.mode === "strict" ? "Agent sees only " : "Agent looks first at ") + "<b>" + esc(sentence(scope, true)) + "</b>") + "</span></button>";
  }
  function now() {
    const scope = applied();
    if (!scope) return { active: false, chip: "Everything", text: "The agent sees all of your memory." };
    const names = list((scope.selectedEntities || []).map((entity) => api.label(refOf(entity)))), alone = (scope.nodeSelections || []).filter((item) => ACTIVE.includes(item.role)).every((item) => item.reach === "self" && !item.above) && !(scope.depth > 0);
    const who = names + (alone ? "" : " and what is around");
    return scope.mode === "strict"
      ? { active: true, chip: "Limited", text: "The agent only sees " + who + ". It cannot read or change anything else; what you ask it to add in the chat is always saved." }
      : { active: true, chip: "Focused", text: "The agent looks first at " + who + ". It may use the rest of your memory, and tells you when it does." };
  }
  function renderPills() {
    const memory = $("#agentSeesMemory"), page = $("#agentSeesPage");
    // On the Memory page it always says what applies; elsewhere only when the agent does not see everything.
    if (memory) memory.innerHTML = pillHtml(false);
    if (page) page.innerHTML = pillHtml(true);
    const box = $("#agentSeesPopover");
    if (!box) return;
    const scope = applied();
    box.hidden = !popover || !scope || choosing;
    if (box.hidden) { popover = popover && Boolean(scope) && !choosing; box.innerHTML = ""; return; }
    box.innerHTML = "<strong>" + esc(now().text) + "</strong><p>Every page still shows you your whole memory.</p>" +
      '<div class="ax-row"><button type="button" class="vp-button vp-button--small" data-ax="everything">Let it see everything</button><button type="button" class="vp-button vp-button--small vp-button--secondary" data-ax="open">Change…</button></div>';
  }

  /* ---------- The mode: its bar, its column ---------- */

  function barHtml() {
    const scope = applied(), { seen } = result(), total = index ? index.known.size : 0, dirty = changed();
    const after = draft.picks.length ? "<b>" + (index ? seen.size + " of " + total : esc(sentence(scopeFrom(draft)))) + "</b>, around " + esc(list(draft.picks.map((pick) => api.label(pick.ref)), 2)) : "<b>everything</b>";
    return '<div class="ax-bar-text"><h1 class="vp-title-s">Choose what the agent sees</h1><p role="status">Now: ' + esc(scope ? sentence(scope).replace(/^./, (c) => c.toLowerCase()) : "everything") + (dirty ? ' <span aria-hidden="true">→</span><span class="sr-only"> after Apply: </span> ' + after : "") + "</p>" +
      (ui.error ? '<p class="ax-error" role="alert">' + esc(ui.error) + "</p>" : "") + "</div>" +
      '<div class="ax-row"><details class="memory-menu ax-view"><summary class="memory-button memory-display" title="Display" aria-label="Display"><span aria-hidden="true">⋯</span><span class="memory-display-word">Display</span></summary><div class="memory-menu-body">' + api.viewMenu() + "</div></details>" +
      '<button type="button" class="vp-button vp-button--small vp-button--tertiary" data-ax="cancel">Cancel</button><button type="button" class="vp-button vp-button--small" data-ax="apply"' + (dirty && !ui.busy ? "" : " disabled") + ">" + (ui.busy ? "Applying…" : "Apply") + "</button></div>";
  }

  const dot = (kind) => '<i class="dot" style="background:' + esc(api.color(kind)) + '"></i>';
  const mark = (text, query) => { const at = lower(text).indexOf(query); return at < 0 || !query ? esc(text) : esc(text.slice(0, at)) + "<mark>" + esc(text.slice(at, at + query.length)) + "</mark>" + esc(text.slice(at + query.length)); };
  const byName = (left, right) => api.label(left).localeCompare(api.label(right));
  const cross = (action, ref, title) => '<button type="button" class="gc-x" data-ax="' + action + '" data-ref="' + esc(ref) + '" title="' + esc(title) + '" aria-label="' + esc(title) + '">×</button>';

  function pickHtml(pick) {
    const open = ui.open === pick.ref && !ui.q && !ui.type, step = STEPS.findIndex(([id]) => id === pick.reach);
    const head = '<div class="ax-pick-head">' + dot(kindOf(pick.ref)) + '<button type="button" class="ax-name" data-ax="pick" data-ref="' + esc(pick.ref) + '" aria-expanded="' + open + '"><b>' + esc(api.label(pick.ref)) + "</b>" +
      (open ? "" : "<small>" + STEPS[step][2] + (pick.above ? ", and what it belongs to" : "") + "</small>") + "</button>" + cross("unpick", pick.ref, "Remove " + api.label(pick.ref)) + "</div>";
    if (!open) return '<div class="ax-pick">' + head + "</div>";
    const size = (id) => index ? reach.from(index, pick.ref, id, false).refs.size : "";
    const above = index ? reach.from(index, pick.ref, "self", true).refs.size - 1 : 0;
    return '<div class="ax-pick on">' + head + '<div class="ax-far" role="radiogroup" aria-label="How far around ' + esc(api.label(pick.ref)) + '">' +
      STEPS.map(([id, title], at) => '<button type="button" role="radio" data-ax="reach" data-ref="' + esc(pick.ref) + '" data-value="' + id + '" aria-checked="' + (at === step) + '" tabindex="' + (at === step ? 0 : -1) + '" class="ax-step' + (at <= step ? " in" : "") + '"><i aria-hidden="true"></i><span>' + title + "</span><small>" + size(id) + "</small></button>").join("") + "</div>" +
      (above ? '<div class="ax-above"><label class="ax-check"><input type="checkbox" data-ax-above="' + esc(pick.ref) + '"' + (pick.above ? " checked" : "") + "><span>What it belongs to</span></label><small>" + above + "</small></div>" : "") + "</div>";
  }

  /** The graph's own Filters, on what the distances bring: same chips, same words. */
  function chipHtml(kind, refs, query = "") {
    const { seen } = result(), on = refs.filter((ref) => seen.has(ref)).length, name = api.typeName(kind);
    return '<span class="type-chip ' + (on ? "on" : "off") + (on && on < refs.length ? " partial" : "") + '"><button type="button" class="type-chip-main" data-ax="type" data-kind="' + esc(kind) + '" aria-pressed="' + Boolean(on) + '" title="' + (on ? "Leave out " : "Bring back ") + esc(name.toLowerCase()) + '">' + dot(kind) + "<span>" + mark(name, query) + "</span><small>" + (on && on < refs.length ? on + "/" : "") + refs.length + "</small></button>" +
      '<button type="button" class="type-chip-more" data-ax="values" data-kind="' + esc(kind) + '" aria-label="Choose ' + esc(name.toLowerCase()) + '" title="Choose one by one">›</button></span>';
  }
  function rowHtml(ref, query, far) {
    const { seen } = result();
    return '<label class="filter-value-row filter-value-hit">' + (far ? "" : '<input type="checkbox" data-ax-one="' + esc(ref) + '"' + (seen.has(ref) ? " checked" : "") + ">") +
      '<span class="filter-value-kind">' + dot(kindOf(ref)) + esc(api.typeName(kindOf(ref), true)) + '</span><span class="ax-t">' + mark(api.label(ref), query) + "</span>" + (far ? '<button type="button" class="filter-link" data-ax="add" data-ref="' + esc(ref) + '">+ Add</button>' : "") + "</label>";
  }
  const more = (n) => n > 0 ? '<p class="filter-empty">… ' + n + " more: refine the search</p>" : "";

  function broughtByKind() {
    const { brought, picks } = result(), kinds = new Map();
    for (const ref of brought) { if (picks.has(ref)) continue; const kind = kindOf(ref); if (!kinds.has(kind)) kinds.set(kind, []); kinds.get(kind).push(ref); }
    return kinds;
  }
  function searchHtml() {
    const query = lower(ui.q.trim()), { brought, picks } = result(), kinds = broughtByKind();
    const rank = (left, right) => lower(api.label(left)).indexOf(query) - lower(api.label(right)).indexOf(query) || byName(left, right);
    const hits = (index ? [...index.known] : []).filter((ref) => !picks.has(ref) && lower(api.label(ref)).includes(query));
    const near = hits.filter((ref) => brought.has(ref)).sort(rank), far = hits.filter((ref) => !brought.has(ref)).sort(rank);
    const types = [...kinds.keys()].filter((kind) => lower(api.typeName(kind)).includes(query));
    const group = (title, rows) => rows ? '<div class="filter-group"><p class="filter-group-head"><span>' + title + "</span></p>" + rows + "</div>" : "";
    return (types.length ? '<div class="type-chips">' + types.map((kind) => chipHtml(kind, kinds.get(kind), query)).join("") + "</div>" : "") +
      group("Comes with it · " + near.length, near.slice(0, ROWS).map((ref) => rowHtml(ref, query)).join("") + more(near.length - ROWS)) +
      group((picks.size ? "Too far for now · " : "Start from · ") + far.length, far.slice(0, ROWS / 2).map((ref) => rowHtml(ref, query, true)).join("") + more(far.length - ROWS / 2)) ||
      '<p class="filter-empty">' + (index ? "Nothing with this name in your memory." : "Reading your memory…") + "</p>";
  }
  function valuesHtml() {
    const kind = ui.type, refs = (broughtByKind().get(kind) || []).sort(byName), { seen } = result(), query = lower(ui.typeQ.trim());
    const shown = refs.filter((ref) => !query || lower(api.label(ref)).includes(query)), name = api.typeName(kind);
    return '<div class="filter-values-page"><button type="button" class="filter-back" data-ax="back">‹ What comes with it</button><p class="filter-values-title">' + dot(kind) + esc(name) + " <small>" + refs.filter((ref) => seen.has(ref)).length + " / " + refs.length + " seen</small></p>" +
      '<input class="control" type="search" data-ax-input="typeQ" placeholder="Search in ' + esc(name.toLowerCase()) + '…" value="' + esc(ui.typeQ) + '" aria-label="Search in ' + esc(name.toLowerCase()) + '" autocomplete="off">' +
      '<div class="filter-bulk"><button type="button" class="filter-link" data-ax="all" data-kind="' + esc(kind) + '">Select all</button><button type="button" class="filter-link" data-ax="none" data-kind="' + esc(kind) + '">Clear all</button>' + (query ? '<button type="button" class="filter-link" data-ax="onlySearch" data-kind="' + esc(kind) + '">Only the search</button>' : "") + "</div>" +
      '<div class="filter-values-list">' + (shown.slice(0, 400).map((ref) => '<label class="filter-value-row"><input type="checkbox" data-ax-one="' + esc(ref) + '"' + (seen.has(ref) ? " checked" : "") + "><span>" + esc(api.label(ref)) + "</span></label>").join("") || '<p class="filter-empty">No name matches.</p>') + more(shown.length - 400) + "</div></div>";
  }
  function quickPicksHtml() {
    const mine = api.myProducts(), saved = api.selections();
    if (!mine.length && !saved.length) return "";
    return '<div class="ax-sec"><h3>Quick picks</h3><div class="type-chips">' + (mine.length ? '<button type="button" class="filter-preset" data-ax="mine">My products</button>' : "") +
      saved.map((item) => '<span class="type-chip"><button type="button" class="type-chip-main" data-ax="saved" data-id="' + esc(item.id) + '"><span>' + esc(item.name) + "</span></button>" + (item.own ? '<button type="button" class="type-chip-more" data-ax="forget" data-id="' + esc(item.id) + '" aria-label="Delete ' + esc(item.name) + '" title="Delete it">×</button>' : "") + "</span>").join("") + "</div></div>";
  }
  function columnHtml() {
    const { seen, picks, byName: named } = result(), kinds = broughtByKind(), some = draft.picks.length > 0;
    const field = '<input class="control" type="search" data-ax-input="q" placeholder="' + (some ? "Find an entity or a type…" : "A product, a topic, a person…") + '" value="' + esc(ui.q) + '" aria-label="Find an entity" autocomplete="off">';
    const start = some ? '<div class="ax-sec ax-start"><h3>Starting from</h3>' + draft.picks.map(pickHtml).join("") + "</div>" : "";
    if (!some) return '<div class="ax-sec"><h3>Where to start?</h3><p class="gc-why">Click it in the graph, or write its name. Then say how far around it the agent may look.</p>' + field + "</div>" + (ui.q.trim() ? '<div class="ax-sec">' + searchHtml() + "</div>" : quickPicksHtml());
    if (ui.type) return start + '<div class="ax-sec">' + valuesHtml() + "</div>";
    if (ui.q.trim()) return '<div class="ax-sec">' + field + "</div>" + start + '<div class="ax-sec">' + searchHtml() + "</div>";
    const groups = api.groups([...kinds.keys()]).map(([title, members]) => '<div class="filter-group"><p class="filter-group-head"><span>' + esc(title) + '</span><span class="filter-group-links"><button type="button" class="filter-link" data-ax="groupAll" data-kind="' + esc(members.join(",")) + '">all</button> · <button type="button" class="filter-link" data-ax="groupNone" data-kind="' + esc(members.join(",")) + '">none</button></span></p><div class="type-chips">' + members.map((kind) => chipHtml(kind, kinds.get(kind))).join("") + "</div></div>").join("");
    const extra = counts ? [[counts.captures, "document", "documents"], [counts.tasks, "task", "tasks"]].filter(([n]) => Number(n) > 0).map(([n, one, many]) => plural(Number(n), one, many)) : [];
    const total = index ? index.known.size : 0, note = draft.mode === "strict" && named.size ? "People, teams and other products found through a link come in by name only: start from one to give what it holds." : "";
    const brings = kinds.size ? '<div class="ax-sec ax-brings"><h3>What comes with ' + (some && draft.picks.length > 1 ? "them" : "it") + " <span>" + (seen.size - picks.size) + "</span></h3>" + groups + (extra.length ? '<p class="gc-why">With ' + extra.join(" and ") + ".</p>" : "") + (note ? '<p class="gc-why">' + note + "</p>" : "") + "</div>" : index ? "" : '<p class="filter-empty">Reading your memory…</p>';
    const rest = '<div class="ax-sec"><h3>The rest <span>' + Math.max(0, total - seen.size) + '</span></h3>' + [["strict", "Hidden from the agent"], ["guided", "Used only if needed, and it tells you"]].map(([id, title]) => '<label class="ax-check"><input type="radio" name="axRest" data-ax-rest="' + id + '"' + (draft.mode === id ? " checked" : "") + "><span>" + title + "</span></label>").join("") + "</div>";
    const keep = ui.naming === undefined ? '<button type="button" class="filter-open-values" data-ax="keep">+ Keep it as a quick pick</button>'
      : '<div class="ax-row ax-keep"><input class="control" data-ax-input="naming" value="' + esc(ui.naming) + '" placeholder="Its name, e.g. Q1 roadmap" aria-label="Name of the quick pick" maxlength="120"><button type="button" class="vp-button vp-button--small vp-button--secondary" data-ax="save"' + (ui.naming.trim() ? "" : " disabled") + ">Keep</button></div>";
    return '<div class="ax-sec">' + field + "</div>" + start + brings + rest + '<div class="ax-sec">' + keep + "</div>";
  }

  /** What the canvas draws for each node: pale, ticked, named, and how much of a group is seen. */
  function look(nodes, heldBy) {
    const { seen, picks } = result(), some = picks.size > 0, few = nodes.length <= NAMED_UP_TO, query = lower(ui.q.trim()), map = new Map();
    for (const node of nodes) {
      const ref = api.nodeRef(node), held = heldBy(node.id), inside = held.filter((item) => seen.has(item)).length, on = !some || seen.has(ref) || inside > 0;
      const hit = Boolean(query) && [ref, ...held].some((item) => item && lower(api.label(item)).includes(query));
      map.set(node.id, { dimmed: !on, picked: picks.has(ref) || held.some((item) => picks.has(item)), named: few || hit || picks.has(ref) || (on && !query && LANDMARKS.has(node.type)),
        sub: some && held.length && inside && inside < held.length ? inside + " of " + held.length + " seen" : undefined });
    }
    return map;
  }

  function menu(ref, held) {
    const { seen, picks, brought } = result(), items = [];
    if (ref) items.push(picks.has(ref) ? ["unpick", "Remove this starting point"] : ["start", "Start from here"]);
    const inside = [ref, ...held].filter((item) => item && brought.has(item) && !picks.has(item));
    if (inside.length) items.push(inside.some((item) => seen.has(item)) ? ["out", "Leave out" + (held.length ? " · " + inside.length : "")] : ["back", "Put back" + (held.length ? " · " + inside.length : "")]);
    return { items, run(action) {
      if (action === "start") add(ref); else if (action === "unpick") draft.picks = draft.picks.filter((pick) => pick.ref !== ref); else leaveOut(inside, action === "out");
      touch();
    } };
  }

  /* ---------- What it says and what it hears ---------- */

  function apply() {
    if (!changed() || ui.busy) return;
    ui.busy = true; ui.error = "";
    // The Apply click is the confirmation: the host does not ask again.
    post(draft.picks.length ? { type: "setContextScope", scope: scopeFrom(draft), confirmed: true } : { type: "clearContextScope", confirmed: true });
    render();
  }
  function act(action, data) {
    const kinds = String(data.kind || "").split(",").filter(Boolean), ofKind = () => broughtByKind().get(kinds[0]) || [];
    if (action === "pill") { if (applied() && !choosing) { popover = !popover; renderPills(); } else open(); return; }
    if (action === "open") { open(); return; }
    if (action === "everything") { popover = false; post({ type: "clearContextScope", confirmed: true }); renderPills(); return; }
    if (action === "policies") { post({ type: "setContextScope", scope: { ...applied(), ...policies }, confirmed: true }); return; }
    if (action === "policiesCancel") { policies = undefined; api.renderSettings(); return; }
    if (!choosing) return;
    if (action === "cancel") { close(); return; }
    if (action === "apply") { apply(); return; }
    if (action === "pick") { ui.open = ui.open === data.ref && !ui.q && !ui.type ? undefined : data.ref; ui.q = ""; ui.type = ""; render(); return; }
    if (action === "values") { ui.type = kinds[0]; ui.typeQ = ""; ui.focus = "typeQ"; render(); return; }
    if (action === "back") { ui.type = ""; render(); return; }
    if (action === "keep") { ui.naming = ""; ui.focus = "naming"; render(); return; }
    if (action === "save") { if (ui.naming.trim()) post({ type: "saveAgentSelection", name: ui.naming.trim(), scope: scopeFrom(draft) }); ui.naming = undefined; render(); return; }
    if (action === "forget") { post({ type: "deleteGraphView", id: data.id }); return; }
    if (action === "add") { add(data.ref); ui.q = ""; }
    else if (action === "unpick") { draft.picks = draft.picks.filter((pick) => pick.ref !== data.ref); if (draft.picks.length === 1) ui.open = draft.picks[0].ref; }
    else if (action === "reach") { const pick = draft.picks.find((item) => item.ref === data.ref); if (pick) pick.reach = data.value; }
    else if (action === "type") toggleTypes(kinds, !ofKind().some((ref) => result().seen.has(ref)));
    else if (action === "all" || action === "groupAll") toggleTypes(kinds, true);
    else if (action === "none" || action === "groupNone") toggleTypes(kinds, false);
    else if (action === "onlySearch") { const query = lower(ui.typeQ.trim()), refs = ofKind(); toggleTypes(kinds, true); leaveOut(refs.filter((ref) => !lower(api.label(ref)).includes(query)), true); }
    else if (action === "mine") { for (const ref of api.myProducts()) { add(ref); Object.assign(draft.picks.at(-1), { reach: "level1", above: true }); } ui.open = draft.picks.length === 1 ? draft.picks[0].ref : undefined; }
    else if (action === "saved") { const item = api.selections().find((entry) => entry.id === data.id); if (item) { draft = draftFrom(item.context); ui.open = draft.picks.length === 1 ? draft.picks[0].ref : undefined; } }
    else return;
    touch();
  }

  /** Only the bar and the column: the graph has not changed. */
  function render() { if (choosing) api.renderChrome(); }
  function afterRender(side) {
    const name = ui.focus; ui.focus = undefined;
    const field = name && $('[data-ax-input="' + name + '"]', side);
    if (field) { field.focus(); const at = ui.caret ?? field.value.length; field.setSelectionRange?.(at, at); }
    ui.caret = undefined;
    if (ui.radio) { $('[data-ax="reach"][aria-checked="true"]', side)?.focus(); ui.radio = false; }
  }

  function bind() {
    document.addEventListener("click", (event) => {
      const button = event.target.closest?.("[data-ax]");
      if (button && !button.disabled) { event.preventDefault(); act(button.dataset.ax, button.dataset); return; }
      if (popover && !event.target.closest?.("#agentSeesPopover")) { popover = false; renderPills(); }
    });
    document.addEventListener("input", (event) => {
      const name = event.target.dataset?.axInput;
      if (!name || !choosing) return;
      ui[name] = event.target.value; ui.focus = name; ui.caret = event.target.selectionStart;
      // The graph names what is found; the rest only changes the column.
      if (name === "q") api.render(); else render();
    });
    document.addEventListener("change", (event) => {
      const data = event.target.dataset || {};
      if (data.axPolicy) { policies = { ...(policies || {}), ...api.policy(data.axPolicy, event.target, { ...applied(), ...policies }) }; api.renderSettings(); return; }
      if (!choosing) return;
      if (data.axOne) { leaveOut([data.axOne], !event.target.checked); touch(); }
      else if (data.axAbove) { const pick = draft.picks.find((item) => item.ref === data.axAbove); if (pick) pick.above = event.target.checked; touch(); }
      else if (data.axRest) { draft.mode = data.axRest; touch(); }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && popover) { popover = false; renderPills(); return; }
      if (!choosing) return;
      const radio = event.target.closest?.('[data-ax="reach"]'), step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      if (radio && step) { const at = STEPS.findIndex(([id]) => id === radio.dataset.value) + step; if (STEPS[at]) { event.preventDefault(); ui.radio = true; act("reach", { ref: radio.dataset.ref, value: STEPS[at][0] }); } return; }
      if (event.key === "Enter" && event.target.dataset?.axInput === "naming") { event.preventDefault(); act("save", {}); return; }
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      if (ui.q || ui.type || ui.naming !== undefined) { ui.q = ""; ui.type = ""; ui.naming = undefined; api.render(); } else if (!changed()) close();
    });
  }

  function receive(message) {
    if (message.type === "contextLinks" && choosing) { index = reach.index(message.payload?.refs || [], message.payload?.links || [], draft.rest.allowedRelationTypes); api.render(); return true; }
    if (message.type === "contextScope") {
      const applying = choosing && ui.busy;
      policies = undefined; popover = false;
      if (applying) close(); else renderPills();
      api.renderSettings();
      return true;
    }
    if (message.type === "contextScopePreview") { if (choosing && message.payload) { counts = message.payload.counts || message.payload.resolved?.counts; render(); } return true; }
    if (message.type === "contextBoundaryCancelled") { ui.busy = false; render(); return true; }
    if (message.type === "operation" && message.payload?.status === "error" && choosing && ui.busy) { ui.busy = false; ui.error = String(message.payload.message || "It could not be applied."); render(); }
    return false;
  }

  /** The memory changed while choosing: read the links again, the choice stays. */
  function refresh() { renderPills(); if (choosing) post({ type: "loadContextLinks" }); }

  function settingsHtml() {
    const state = now(), scope = applied();
    return '<div class="ac-wrap"><p class="ac-now' + (state.active ? " on" : "") + '" role="status">' + esc(state.text) + "</p>" +
      '<div class="ac-actions"><button type="button" class="vp-button vp-button--small" data-ax="open">' + (scope ? "Change it on the graph…" : "Choose on the graph…") + "</button>" + (scope ? '<button type="button" class="vp-button vp-button--small vp-button--secondary" data-ax="everything">Let it see everything</button>' : "") + "</div>" +
      (scope ? '<details class="ac-advanced" data-ac-advanced' + (advanced ? " open" : "") + "><summary>Advanced</summary>" + api.policiesHtml({ ...scope, ...policies }) + "</details>" +
        (policies ? '<div class="ac-actions"><button type="button" class="vp-button vp-button--small" data-ax="policies">Apply</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-ax="policiesCancel">Cancel changes</button><span class="ac-quiet">Not applied yet.</span></div>' : "") : "") +
      '<p class="ac-quiet ac-foot">It applies to every chat with the agent, from its next message. The views and filters of the Memory page never change it. <button type="button" class="ac-link" data-help-guide="context">How it works</button></p></div>';
  }
  function renderSettings(body) {
    body.innerHTML = settingsHtml();
    $("[data-ac-advanced]", body)?.addEventListener("toggle", (event) => { advanced = event.target.open; });
  }

  return { choosing: () => choosing, open, close, click, undoClick, look, menu, bar: barHtml, column: columnHtml, afterRender, renderPills, renderSettings, receive, refresh, bind, now, applied, draftFrom, scopeFrom };
}

module.exports = { createAgentContext };
