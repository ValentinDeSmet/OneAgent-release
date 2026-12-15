/**
 * Product page: the user's work hub. There is one kind of work item, with its
 * problem, its solution, what is good to know about it (asked by, promised to,
 * waiting on, bug) and the step it is at, read from what it holds; the roadmap
 * (quarter and order) is the only priority. Views: Waiting on me,
 * List, Board, Matrix, Roadmap, Goals and Shared sheets, plus the item card and
 * the steps and study templates of Settings.
 * It reads the work items through productRequest messages (the same read model
 * the agent uses) and the memory graph already in the cockpit state for the
 * links, and writes through productRequest too. Stringified into the cockpit
 * webview: keep it self-contained (no imports, no closures).
 */
function createProductPage({ document, postMessage, getState, refOf, openNode, openTask, openWorkflows, openProduct, openView, extraHtml, afterRender, scopeLabel, icons, createBoard, rootSelector = '#product', mode = 'product' }) {
  // mode "workflows": the same page reduced to the workflow templates, for Settings.
  // mode "today": the Today page, built on the same work list; a work item opens in Product.
  const root = document.querySelector(rootSelector), win = document.defaultView;
  const settingsMode = mode === 'workflows', todayMode = mode === 'today';
  // Good to know: what is true about an item. Several at once, or none; it never moves the step.
  const FACTS = [['askedBy', 'Asked by', '#7a5af8'], ['promisedTo', 'Promised to', '#1971c2'], ['waitingOn', 'Waiting on', '#f08c00'], ['bug', 'Bug', '#e03131']];
  const firstFact = (p) => factsOf(p)[0] || 'none';
  const FACT_TESTS = [['nosol', 'No solution yet'], ['askedBy', 'To answer'], ['promisedTo', 'Promised'], ['waitingOn', 'Waiting on someone'], ['bug', 'Bugs']];
  const factShape = (id) => `<i class="pm-wi-shape pm-wi-shape-${id}" aria-hidden="true"></i>`;
  const factsOf = (p) => FACTS.map(([id]) => id).filter((id) => p.facts?.[id]);
  const toAnswer = (p) => Boolean(p.facts.askedBy) && !ANSWERED.has(p.pm.answer);
  const factTest = (p, id) => id === 'nosol' ? p.kind === 'problem' && !p.pm.why && !p.solutions.length : id === 'askedBy' ? toAnswer(p) && p.state !== 'closed' : Boolean(p.facts[id]);
  const whoText = (who) => (who || []).map((person) => person.label).join(', ') || 'someone';
  /** One fact in a few words. */
  function factText(p, id, short) {
    const fact = p.facts?.[id] || {};
    if (id === 'bug') return p.pm.severity ? `Bug · ${label(SEVERITIES, p.pm.severity).toLowerCase()}` : 'Bug';
    if (id === 'askedBy') return `Asked by ${whoText(fact.who)}${short ? '' : toAnswer(p) ? ' · to answer' : ' · answered'}`;
    if (id === 'promisedTo') return `Promised to ${whoText(fact.who)}${short || !p.pm.due ? '' : ` · ${dueText(p.pm.due)}`}`;
    return `Waiting on ${whoText(fact.who)}${short || !fact.due ? '' : ` · ${dueText(fact.due)}`}`;
  }
  /** The square before a title: a colour for each fact, empty when none. */
  const factSquare = (p) => {
    const on = factsOf(p).map((id) => variantOf(FACTS, id)), part = 100 / (on.length || 1);
    return `<span class="pm-sq${on.length ? '' : ' pm-sq-none'}"${on.length ? ` style="background:linear-gradient(90deg, ${on.map((colour, index) => `${colour} ${index * part}% ${(index + 1) * part}%`).join(', ')})"` : ''} title="${esc(factsOf(p).map((id) => factText(p, id)).join(', ') || 'Work item')}"></span>`;
  };
  // How the memory keeps them: the item, and a part of it with its own page and step.
  const WORK_KINDS = new Set(['problem', 'feature']);
  const STATES = [['qualifying', 'Problem', 'warning'], ['discovery', 'Study', 'info'], ['defined', 'Solution', 'secondary'], ['planned', 'Plan', 'secondary'], ['solution_design', 'Spec', 'secondary'], ['delivery', 'Delivery', 'secondary'], ['measuring', 'Follow-up', 'positive'], ['closed', 'Closed', 'quiet']];
  // What most items need. A part has its problem and its follow-up on its main item (work-item.ts).
  const USUAL_STEPS = ['problem', 'solution', 'delivery', 'follow_up'], WAITED_STEPS = ['delivery'];
  // Board columns: the phase every step maps to, named for any type of item.
  const PHASES = [['qualifying', 'Problem'], ['discovery', 'Study'], ['defined', 'Solution'], ['planned', 'Plan'], ['solution_design', 'Spec'], ['delivery', 'Delivery'], ['measuring', 'Follow-up'], ['closed', 'Closed']];
  const CHOICES = [['go', 'Go'], ['study', 'Study first'], ['later', 'Later'], ['drop', 'Drop']];
  // The outcome's indicators, older single-indicator outcomes included (pmIndicatorsOf in taxonomy.ts).
  const indicatorsOf = (outcome) => !outcome ? [] : Array.isArray(outcome.indicators) && outcome.indicators.length ? outcome.indicators
    : outcome.label ? [{ label: outcome.label, baseline: outcome.baseline, target: outcome.target, measureAt: outcome.measureAt, kpi: outcome.kpi }] : [];
  const CLOSURES = [['solved', 'Solved'], ['refused', 'Refused'], ['merged', 'Merged'], ['on_hold', 'On hold'], ['transferred', 'Transferred']];
  const LEVELS = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['very_high', 'Very high']];
  const SEVERITIES = [['blocking', 'Blocking', 'negative'], ['major', 'Major', 'warning'], ['minor', 'Minor', 'neutral']];
  const ANSWERS = [['waiting', 'Awaiting answer', 'warning'], ['attached', 'Attached', 'info'], ['as_asked', 'Answered · as asked', 'positive'], ['alternative', 'Answered · differently', 'positive'], ['refused', 'Refused', 'negative'], ['transferred', 'Transferred', 'neutral']];
  const DISCOVERY_PHASES = [['framing', 'Framing'], ['planning', 'Planning'], ['collecting', 'Collecting'], ['synthesizing', 'Synthesizing'], ['concluded', 'Concluded']];
  const OUTCOMES = [['validated', 'Validated'], ['pivoted', 'Pivoted: a different problem'], ['invalidated', 'Invalidated: nothing to do'], ['inconclusive', 'Inconclusive'], ['cancelled', 'Cancelled']];
  const HYPOTHESIS_STATUSES = [['open', 'Open'], ['supported', 'Supported'], ['refuted', 'Refuted']];
  const ACTORS = [['you', 'You'], ['agent', 'Agent proposes, you decide'], ['oneagent', 'OneAgent'], ['wait', 'Waiting'], ['external', 'BMAD / delivery']];
  const ANSWERED = new Set(['as_asked', 'alternative', 'refused', 'transferred']);
  const EVIDENCE_KINDS = new Set(['insight', 'capture', 'decision', 'question', 'risk', 'concept']);
  const SOLUTION_KINDS = new Set(['feature', 'project', 'initiative']);
  const KIND_LABELS = { insight: 'Insight', capture: 'Capture', decision: 'Decision', question: 'Question', risk: 'Risk', concept: 'Concept', feature: 'Sub-item', project: 'Project', initiative: 'Initiative', discovery: 'Study', kpi: 'KPI', okr: 'OKR', problem: 'Work item', person: 'Person', team: 'Team', product: 'Product' };
  const VIEWS = [['mine', 'Waiting on me'], ['list', 'All work items'], ['board', 'Board'], ['matrix', 'Matrix'], ['roadmap', 'Roadmap'], ['goals', 'Goals'], ['sheets', 'Shared sheets']];
  const ui = { textOpen: new Set(), wmOpen: { others: false, tasks: false }, wmFilter: '', wmHidePriorities: false, wmTasksAll: false, mxPending: new Map(), mxExpanded: new Set(), mxColour: 'priority', mxGoal: '', mxQuarter: '', mxPinned: undefined, mxUndo: undefined, mxFlash: undefined, mxFocus: undefined, listSort: undefined, listFilters: {}, listGroup: 'none', openFilter: undefined, canvases: {}, views: {}, cvSelected: undefined, folds: new Set(), view: 'mine', filters: { facts: [], product: [], level: [] }, filterOpen: false, keepX: {}, rmView: 'quarters', rmGroup: 'level', rmSort: 'rank', rmColour: 'priority', rmZoom: 'months', rmPending: new Map(), rmUndo: undefined, rmCapEdit: undefined, rmFlash: undefined, rmFocus: undefined, current: undefined, search: '', showClosed: false, creating: false, createKind: 'feature_request', picker: undefined, dirty: false, busy: false, error: '', notice: '', workflows: undefined, workflowsError: '', work: undefined, workError: '', workKey: '', editing: undefined, draft: undefined, showOthers: false, showTasks: false, sheets: undefined, sheetId: undefined, sheetDetail: undefined, sheetDecisions: {}, sendChoices: {} };
  const pending = new Map();
  let mounted = false, queued = false, loadingWork = false, mxDrag = null, rmDrag = null, texts;

  const label = (list, value) => (list.find(([id]) => id === value) || [])[1] || '';
  const variantOf = (list, value, fallback = 'neutral') => (list.find(([id]) => id === value) || [])[2] || fallback;
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (name) => icons[name] || '';
  const sticker = (text, variant = 'neutral') => `<span class="vp-sticker vp-sticker--small vp-sticker--${variant}">${esc(text)}</span>`;
  // A button is type="button" unless its attributes give a type: an HTML attribute given twice keeps the
  // first one, so a submit button must not start with type="button" (it would never submit its form).
  const btn = (text, variant, attrs = '') => `<button${/\btype="/.test(attrs) ? '' : ' type="button"'} class="vp-button vp-button--small${variant ? ' vp-button--' + variant : ''}" ${attrs}>${esc(text)}</button>`;
  // A single choice (or an on/off toggle): a segmented control, the chosen option filled in the brand colour.
  const seg = (name, options, current, attr) => `<span class="pm-seg" role="group" aria-label="${esc(name)}">${options.map(([id, text]) => `<button type="button" class="pm-seg-b" ${attr}="${esc(id)}" aria-pressed="${id === current}">${esc(text)}</button>`).join('')}</span>`;
  const chip = (text, pressed, attrs = '') => `<button type="button" class="vp-chip vp-chip--small" aria-pressed="${pressed ? 'true' : 'false'}" ${attrs}>${esc(text)}</button>`;
  const select = (attrs, options, value, empty) => `<select ${attrs}>${empty !== undefined ? `<option value="">${esc(empty)}</option>` : ''}${options.map(([id, text]) => `<option value="${esc(id)}"${id === value ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select>`;
  const input = (attrs, value = '') => `<div class="vp-input-container"><input class="vp-input vp-input--small" ${attrs} value="${esc(value)}"></div>`;
  const agent = (text, actions = '') => `<div class="pm-agent"><span class="pm-agent-who">${icon('sparkles')} Agent</span><div>${text}</div>${actions ? `<div class="pm-row">${actions}</div>` : ''}</div>`;
  const day = (iso) => { const d = iso ? new Date(iso) : undefined; return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
  const dueText = (due) => /^\d{4}-Q[1-4]$/.test(due || '') ? `${due.slice(5)} ${due.slice(0, 4)}` : day(due);
  const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
  const kindOf = (node) => node?.meta?.kind || node?.type;
  // The work list is read after each change; the graph of the memory can be a moment behind.
  const pmOf = (node) => {
    const ref = refOf(node || {}), pm = rowOf(ref)?.pm || node?.meta?.pm;
    let own = pm && typeof pm === 'object' ? pm : {};
    for (const entry of written.values()) if (entry.ref === ref && entry.path[1] === 'pm') own = putAt({ ...own }, entry.path.slice(2), entry.value);
    return own;
  };
    const workflowList = () => Array.isArray(ui.workflows) ? ui.workflows : [];
  const workflowOf = (id) => workflowList().find((workflow) => workflow.id === id);
  const workRows = () => Array.isArray(ui.work?.items) ? ui.work.items : [];
  let rowMemo = {};
  const rowOf = (ref) => { if (!rowMemo.rows || rowMemo.work !== ui.work) rowMemo = { work: ui.work, rows: new Map(workRows().map((row) => [row.ref, row])) }; return rowMemo.rows.get(ref); };
  // Planning: a quarter (or later) and a priority level inside it.
  const LEVEL_LIST = [['p1', 'P1 · critical', 'negative'], ['p2', 'P2 · high', 'warning'], ['p3', 'P3 · medium', 'info'], ['p4', 'P4 · low', 'quiet']];
  const EFFORT_POINTS = { low: 1, medium: 2, high: 3, very_high: 5 };
  const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const quarterOf = (iso) => `${iso.slice(0, 4)}-Q${Math.floor((Number(iso.slice(5, 7)) - 1) / 3) + 1}`;
  const shiftQuarter = (q, n) => { const i = Number(q.slice(0, 4)) * 4 + Number(q.slice(6)) - 1 + n; return `${Math.floor(i / 4)}-Q${(i % 4) + 1}`; };
  const currentQuarter = () => ui.work?.currentQuarter || quarterOf(todayIso());
  // An older now/next/later horizon reads as a quarter until the item is written again.
  const plannedQuarter = (pm) => pm.quarter || (pm.horizon === 'now' ? currentQuarter() : pm.horizon === 'next' ? shiftQuarter(currentQuarter(), 1) : pm.horizon === 'later' ? 'later' : undefined);
  const quarterName = (q) => !q ? 'Not planned' : q === 'later' ? 'Later' : `${q.slice(5)} ${q.slice(0, 4)}`;
  const quarterChoices = () => [0, 1, 2, 3].map((n) => shiftQuarter(currentQuarter(), n));
  const levelSticker = (level) => level ? sticker(label(LEVEL_LIST, level).split(' · ')[0], variantOf(LEVEL_LIST, level)) : '';
  const quarterSticker = (pm) => { const q = plannedQuarter(pm); return q ? sticker(q === currentQuarter() ? `${quarterName(q)} · now` : quarterName(q), 'info') : ''; };

  // What was just written shows at once, until the memory has been read again after it was saved.
  const written = new Map(), failed = new Map();
  const putAt = (target, [key, ...rest], value) => { target[key] = rest.length ? putAt({ ...(target[key] || {}) }, rest, value) : value; return target; };
  const ownOf = (row, meta = {}) => ({ pm: row.pm || meta.pm, description: 'description' in row || row.pm ? row.description : meta.description, createdAt: row.createdAt || meta.createdAt, updatedAt: row.updatedAt || meta.updatedAt });
  function model() {
    const graph = getState()?.graph || {};
    // A work item reads as its row says: title, texts and fields.
    const nodes = (Array.isArray(graph.nodes) ? graph.nodes : []).map((node) => { const row = WORK_KINDS.has(kindOf(node)) ? rowOf(refOf(node)) : undefined; return row ? { ...node, label: row.label || node.label, meta: { ...node.meta, ...ownOf(row, node.meta) } } : written.size ? { ...node } : node; }), edges = Array.isArray(graph.edges) ? graph.edges : [];
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const byRef = new Map(nodes.map((node) => [refOf(node), node]));
    const links = new Map();
    for (const edge of edges) {
      const source = byId.get(edge.source), target = byId.get(edge.target);
      if (!source || !target) continue;
      if (!links.has(source.id)) links.set(source.id, []);
      if (!links.has(target.id)) links.set(target.id, []);
      links.get(source.id).push({ node: target, predicate: edge.predicate || edge.label, out: true });
      links.get(target.id).push({ node: source, predicate: edge.predicate || edge.label, out: false });
    }
    // The memory graph only holds what is tied to a product: add the work items
    // (and their links) it leaves out, from the work list.
    const nodeFor = (ref, label, extra = {}) => {
      if (byRef.has(ref)) return byRef.get(ref);
      const [kind, ...rest] = ref.split(':'), id = rest.join(':');
      const node = { id: kind === 'product' ? `product:${id}` : `entity:${kind}:${id}`, label: label || ref, type: kind, status: 'active', meta: { kind, entityId: id, ...extra } };
      nodes.push(node); byId.set(node.id, node); byRef.set(ref, node);
      return node;
    };
    const linked = (a, b, predicate) => (links.get(a.id) || []).some((link) => link.node.id === b.id && link.predicate === predicate);
    // A node first met as the other end of a link only knows its label: its own row completes it.
    const fromLink = new Set();
    for (const row of workRows()) {
      const own = ownOf(row);
      const node = nodeFor(row.ref, row.label, own);
      if (fromLink.has(row.ref)) { Object.assign(node.meta, own); node.label = row.label || node.label; fromLink.delete(row.ref); }
      for (const link of row.links || []) {
        const known = byRef.has(link.ref);
        const other = nodeFor(link.ref, link.label, link.createdAt ? { createdAt: link.createdAt } : {});
        if (link.discovery) other.meta.discovery = link.discovery;
        if (!known) fromLink.add(link.ref);
        const [source, target] = link.outgoing ? [node, other] : [other, node];
        if (linked(source, target, link.relation)) continue;
        if (!links.has(source.id)) links.set(source.id, []);
        if (!links.has(target.id)) links.set(target.id, []);
        links.get(source.id).push({ node: target, predicate: link.relation, out: true });
        links.get(target.id).push({ node: source, predicate: link.relation, out: false });
      }
    }
    for (const entry of written.values()) if (byRef.has(entry.ref)) putAt(byRef.get(entry.ref), entry.path, entry.value);
    const around = (node) => links.get(node.id) || [];
    const ofKind = (kind) => nodes.filter((node) => kindOf(node) === kind);
    return { nodes, byId, byRef, around, ofKind };
  }

  /** A signature of the graph: the work list is read again when it changes. */
  function graphKey() {
    const graph = getState()?.graph || {};
    const nodes = Array.isArray(graph.nodes) ? graph.nodes : [];
    let latest = '';
    for (const node of nodes) if (String(node.meta?.updatedAt || '') > latest) latest = String(node.meta.updatedAt);
    return `${nodes.length}:${(graph.edges || []).length}:${latest}`;
  }

  const unique = (list) => [...new Map(list.map((item) => [item.id, item])).values()];
  /**
   * A work item of the Product space. A feature is one once it is worked on as a solution: it follows a
   * workflow, a decision chose it, it is planned, or it addresses a problem (isSolutionWork in the CLI).
   */
  function isWorkNode(m, node) {
    const kind = kindOf(node);
    if (!WORK_KINDS.has(kind)) return false;
    if (kind !== 'feature') return true;
    const pm = pmOf(node);
    return Boolean(pm.workflow || pm.choice || pm.quarter || pm.horizon || pm.level) || m.around(node).some((link) => link.out && link.predicate === 'addresses' && kindOf(link.node) === 'problem');
  }
  function requestersOf(m, node) {
    return m.around(node).filter((link) => ['person', 'team'].includes(kindOf(link.node)) && ['requested_by', 'reported_by'].includes(link.predicate)).map((link) => link.node);
  }

  /** The steps of a work item, as Settings names them. */
  const allSteps = () => (workflowOf('path')?.nodes || []).filter((node) => node.type === 'step' && node.id !== 'open');
  const inOrder = (ids) => allSteps().map((node) => node.id).filter((id) => ids.includes(id));
  const stepNames = (ids) => inOrder(ids).map((id) => label(allSteps().map((node) => [node.id, node.label]), id));
  /** Everything the page shows about a work item, read from the graph and the work list. */
  function itemInfo(m, node) {
    const around = m.around(node), pm = pmOf(node), kind = kindOf(node), ref = refOf(node), row = rowOf(ref);
    const evidence = unique(around.filter((link) => kind === 'problem' ? EVIDENCE_KINDS.has(kindOf(link.node)) : ['insight', 'capture'].includes(kindOf(link.node))).map((link) => link.node));
    const requesters = unique(requestersOf(m, node));
    const solutions = kind === 'problem' ? unique(around.filter((link) => SOLUTION_KINDS.has(kindOf(link.node))).map((link) => link.node)) : [];
    const discoveries = unique(around.filter((link) => kindOf(link.node) === 'discovery').map((link) => link.node));
    const products = unique(around.filter((link) => kindOf(link.node) === 'product').map((link) => link.node));
    const problems = kind === 'problem' ? [] : unique(around.filter((link) => kindOf(link.node) === 'problem').map((link) => link.node));
    const projects = unique(around.filter((link) => ['project', 'initiative'].includes(kindOf(link.node))).map((link) => link.node));
    const dates = evidence.map((item) => item.meta?.createdAt).filter(Boolean).sort();
    if (!dates.length && node.meta?.createdAt) dates.push(node.meta.createdAt);
    const state = row?.state || pm.state || 'qualifying', step = state === 'closed' ? undefined : (workflowOf('path')?.nodes || []).find((candidate) => candidate.id === (row?.step?.id || pm.step)) || row?.step;
    return {
      node, kind, ref, pm, links: around, state, evidence, requesters, solutions, parts: solutions.filter((solution) => kindOf(solution) === 'feature'), discoveries, products, problems, projects, last: dates[dates.length - 1], step, row,
      facts: row?.facts || {}, steps: row?.steps || [], done: row?.done || [], trail: row?.trail || [], asked: pm.asked || []
    };
  }

  function stateSticker(p) {
    if (p.state === 'closed') return sticker(p.pm.closure ? `Closed · ${label(CLOSURES, p.pm.closure).toLowerCase()}` : 'Closed', 'quiet');
    return p.step ? sticker(p.step.label, variantOf(STATES, p.state)) : sticker('Not started', 'neutral');
  }
  const dueSticker = (row) => !row?.due ? '' : sticker(`${row.overdue ? 'Overdue' : 'Due'} ${dueText(row.due)}`, row.overdue ? 'negative' : row.dueSoon ? 'warning' : 'quiet');
  const severitySticker = (severity) => severity ? sticker(label(SEVERITIES, severity), variantOf(SEVERITIES, severity)) : '';
  const stepCaption = (p) => p.step ? `${p.step.label}${p.step.actor ? ` · ${label(ACTORS, p.step.actor)}` : ''}` : 'Not started';
  const head = (title, sub, tools = '') => `<header class="pm-head"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}${tools}</header>`;
  const viewTabs = () => `<div class="vp-tabs pm-tabs"><div class="vp-tabs__list" role="tablist">${VIEWS.map(([id, text]) => `<button type="button" class="vp-tabs__trigger" role="tab" data-pm-tab="${id}" ${ui.view === id && !ui.current ? 'data-selected aria-selected="true"' : 'aria-selected="false"'}>${text}</button>`).join('')}</div></div>`;

  /** Every work item taken into the Product space, as item infos, before the filters. */
  function allItems(m, { closed = ui.showClosed } = {}) {
    return m.nodes.filter((node) => isWorkNode(m, node) && node.status !== 'archived' && pmOf(node).tracked !== false)
      .map((node) => itemInfo(m, node))
      .filter((p) => closed || p.state !== 'closed');
  }
  /** The items the filters and the search keep. */
  const items = (m, options) => allItems(m, options).filter((p) => passes(p) && searched(p));

  // Filters shared by every view: what is good to know, product and priority, in one menu.
  const FILTER_GROUPS = [['facts', 'Good to know'], ['product', 'Product'], ['level', 'Priority']];
  const filterCount = () => FILTER_GROUPS.reduce((sum, [group]) => sum + ui.filters[group].length, 0);
  function passes(p, pm = p.pm) {
    const chosen = ui.filters;
    return (!chosen.facts.length || chosen.facts.some((id) => factTest(p, id)))
      && (!chosen.product.length || chosen.product.includes(productKey(p)) || ownProducts(p).some((product) => chosen.product.includes(refOf(product))))
      && (!chosen.level.length || chosen.level.includes(pm.level || ''));
  }
  function searched(p) {
    const query = ui.search.trim().toLowerCase();
    return !query || [p.node.label, p.node.meta?.description, p.pm.why, (p.requesters || []).map((r) => r.label).join(' ')].join(' ').toLowerCase().includes(query);
  }
  // Your products (Settings → My products, focus level primary). Filters, groups and lanes by
  // product show only them: a work item of someone else's product goes under Other products.
  // While you have chosen none, every product counts as yours.
  const OTHER_PRODUCTS = '~other';
  let mineMemo = {};
  function myProductRefs() {
    const state = getState() || {};
    if (mineMemo.refs && mineMemo.entities === state.entities && mineMemo.graph === state.graph && mineMemo.work === ui.work) return mineMemo.refs;
    const refs = new Set();
    for (const entity of state.entities || []) if (entity.kind === 'product' && entity.focusLevel === 'primary') refs.add(`product:${entity.id}`);
    for (const node of state.graph?.nodes || []) if (kindOf(node) === 'product' && node.meta?.focusLevel === 'primary') refs.add(refOf(node));
    for (const row of workRows()) for (const product of [...(row.products || []), ...(row.otherProducts || [])]) if (product?.mine && product.ref) refs.add(product.ref);
    mineMemo = { entities: state.entities, graph: state.graph, work: ui.work, refs };
    return refs;
  }
  /** A work item's products that count: yours, or all of them while you have chosen none. */
  function ownProducts(p) {
    const mine = myProductRefs(), products = p.products || [];
    return mine.size ? products.filter((product) => mine.has(refOf(product))) : products;
  }
  /** Its products to show, yours first. */
  const productsShown = (p) => { const own = ownProducts(p); return [...own, ...(p.products || []).filter((product) => !own.includes(product))]; };
  /** Its product lane: your first product, Other products, or No product (''). */
  const productKey = (p) => { const own = ownProducts(p); return own.length ? refOf(own[0]) : (p.products || []).length ? OTHER_PRODUCTS : ''; };
  const productKeyName = (key) => key === OTHER_PRODUCTS ? 'Other products' : !key ? 'No product' : (productChoices().find(([ref]) => ref === key) || [])[1] || key;
  /** The products to filter and group by: yours, by name (every product while you have chosen none). */
  function productChoices() {
    const mine = myProductRefs(), seen = new Map();
    for (const row of workRows()) for (const product of [...(row.products || []), ...(row.otherProducts || [])]) if (product?.ref && !seen.has(product.ref) && (!mine.size || mine.has(product.ref))) seen.set(product.ref, [product.ref, product.label || product.ref, true]);
    return [...seen.values()].sort((a, b) => String(a[1]).localeCompare(String(b[1])));
  }
  /** Whether some work item belongs only to other people's products. */
  const hasOtherProducts = () => myProductRefs().size > 0 && workRows().some((row) => { const all = [...(row.products || []), ...(row.otherProducts || [])]; return all.length && !all.some((product) => myProductRefs().has(product.ref)); });
  function filterText(group, value) {
    if (group === 'facts') return label(FACT_TESTS, value);
    if (group === 'product') return productKeyName(value);
    return value ? value.toUpperCase() : 'no level';
  }
  function filterMenu() {
    const chosen = ui.filters, count = filterCount();
    const box = (group, value, text, mark = '') => `<label><input type="checkbox" data-vp-native data-pm-f="${group}" value="${esc(value)}"${chosen[group].includes(value) ? ' checked' : ''}>${mark}<span>${esc(text)}</span></label>`;
    return `<div class="pm-fmenu" data-pm-fmenu><button type="button" class="pm-fbtn${count ? ' pm-fbtn-on' : ''}" data-pm-fopen aria-haspopup="true" aria-expanded="${ui.filterOpen}" aria-label="${count ? `Filter, ${plural(count, 'filter', 'filters')} on` : 'Filter'}">${icon('filter')}<span>Filter${count ? ` · ${count}` : ''}</span><span aria-hidden="true">▾</span></button>
      <div class="pm-fpop" data-pm-fpop${ui.filterOpen ? '' : ' hidden'}><div class="pm-fgroups">
        <div><span class="pm-caps">Good to know</span>${FACT_TESTS.map(([id, text]) => box('facts', id, text, id === 'nosol' ? '<i class="pm-wi-shape pm-wi-shape-none"></i>' : factShape(id))).join('')}</div>
        <div><span class="pm-caps">Product</span>${productChoices().map(([ref, name]) => box('product', ref, name)).join('')}${hasOtherProducts() ? box('product', OTHER_PRODUCTS, 'Other products') : ''}${box('product', '', 'No product')}</div>
        <div><span class="pm-caps">Priority</span>${LEVEL_LIST.map(([id, text]) => box('level', id, text, priorityIcon(id))).join('')}${box('level', '', 'No level yet', priorityIcon(''))}</div></div>
        <div class="pm-ffoot"><button type="button" class="pm-flink" data-pm-fclear>Clear all</button></div></div></div>`;
  }
  function activeFilters() {
    if (!filterCount()) return '';
    return `<div class="pm-factive">${FILTER_GROUPS.flatMap(([group, name]) => ui.filters[group].map((value) => `<button type="button" class="pm-fchip" data-pm-fremove="${group}|${esc(value)}" aria-label="Remove the filter ${esc(name)}: ${esc(filterText(group, value))}">${esc(`${name}: ${filterText(group, value)}`)} ×</button>`)).join('')}<button type="button" class="pm-flink" data-pm-fclear>Clear all</button></div>`;
  }
  const orderIndex = () => new Map((ui.work?.order || []).map((ref, index) => [ref, index]));
  const byOrder = (list) => { const order = orderIndex(); return [...list].sort((a, b) => (order.get(a.ref) ?? 1e6) - (order.get(b.ref) ?? 1e6) || String(b.last || '').localeCompare(String(a.last || ''))); };

  /** The toolbar of a view: its own controls first, then the Filter menu, the search and the actions; the active filters below. */
  function filters(extra = '', { lead = '', tail = '' } = {}) {
    return `<div class="pm-toolbar">${lead}${filterMenu()}${extra}<input class="pm-search" type="search" data-vp-native data-pm-search placeholder="Search work items…" aria-label="Search work items" value="${esc(ui.search)}">${tail}<span class="pm-toolbar-end">${btn('New work item', '', 'data-pm-action="new-item"')}</span></div>${activeFilters()}`;
  }

  /** The card of a work item in a list or a board column. */
  function itemCard(p, extra = '') {
    const row = p.row;
    return `<article class="pm-card pm-click" data-pm-open="${esc(p.ref)}"><div class="pm-row">${stateSticker(p)}${levelSticker(p.pm.level)}${quarterSticker(p.pm)}${severitySticker(p.pm.severity)}${dueSticker(row)}</div>
      <h3>${esc(p.node.label)}</h3>
      ${row?.reasons?.length ? `<span class="pm-caption pm-reason">${esc(row.reasons.join(' · '))}</span>` : `<span class="pm-caption">${esc(stepCaption(p))}</span>`}
      ${p.requesters.length || p.products.length ? `<span class="pm-caption">${esc([p.requesters.map((person) => person.label).join(', '), p.products.map((product) => product.label).join(', ')].filter(Boolean).join(' · '))}</span>` : ''}
      ${row?.tasks?.length ? `<span class="pm-caption">${esc(plural(row.tasks.length, 'task', 'tasks'))}: ${esc(row.tasks.map((task) => task.title).join(', '))}</span>` : ''}${extra}</article>`;
  }

  function emptyNote(total) {
    // The move of Priorities has its own note when rows are left: no second button.
    const migrate = ui.work?.counts?.priorities ? '' : btn('Move my Priorities here', 'tertiary', 'data-pm-action="migrate"');
    return total ? '' : agent('Nothing here yet. Give the agent a meeting note or a document: it proposes work items in the Inbox, and you validate them there. You can also create a work item here, or move your Priorities into this space.', `${btn('New work item', 'secondary', 'data-pm-action="new-item"')}${migrate}`);
  }

  // Waiting on me: counters you can click, then what waits on you in the order to take it,
  // each row with why now and the action; the memory's work items are triaged in place.
  const WHY_ORDER = ['late', 'soon', 'decide', 'ready', 'step', 'after'];
  const WHY_TESTS = [['late', /^Deadline passed|: expected on /], ['soon', /^Due (today|in)|: expected today$/], ['decide', /^Solution: your step$/], ['ready', /^Answer |^Open: /], ['step', /: your step$/], ['after', /^Planned after/]];
  const whyKind = (reason) => (WHY_TESTS.find(([, test]) => test.test(reason)) || ['step'])[0];
  const reasonText = (reason) => String(reason).replace(/(\d+) day\(s\)/, (all, n) => plural(Number(n), 'day', 'days'));
  function whyOf(p) {
    const reasons = [...(p.row?.reasons || [])].sort((a, b) => WHY_ORDER.indexOf(whyKind(a)) - WHY_ORDER.indexOf(whyKind(b)));
    const main = reasons[0] || (p.row?.tasks?.length ? `Your task: ${p.row.tasks[0].title}` : 'Your step');
    return { kind: reasons.length ? whyKind(reasons[0]) : 'step', main: reasonText(main), detail: reasons.slice(1).map(reasonText).join(' · ') };
  }
  function waitingOn(p) {
    if (p.facts.waitingOn) return whoText(p.facts.waitingOn.who);
    if (p.parts.length && p.step?.id === 'delivery') return 'its sub-items';
    return p.step?.id === 'spec' ? 'its spec' : p.step?.id === 'delivery' ? 'its delivery' : p.step?.label || 'nothing';
  }
  const groupOf = (p) => p.row?.overdue || p.row?.dueSoon ? 'deadline' : p.facts.bug && p.pm.severity === 'blocking' ? 'blocking' : 'roadmap';
  const unplanned = (p) => !plannedQuarter(p.pm);

  function wmRow(p, rank, mine) {
    const q = plannedQuarter(p.pm), row = p.row || {}, why = mine ? whyOf(p) : undefined;
    const open = `data-pm-open="${esc(p.ref)}"`;
    const action = btn('Open', 'secondary', open);
    const sub = [...factsOf(p).map((id) => factText(p, id)), p.kind === 'feature' ? 'Sub-item' : '', p.products.map((product) => product.label).join(', ')].filter(Boolean).join(' · ');
    const dueCell = row.due ? `<span class="pm-due${row.overdue ? ' pm-due-late' : row.dueSoon ? ' pm-due-soon' : ''}">${row.overdue ? 'Overdue · ' : ''}${esc(dueText(row.due))}</span>` : '<span class="pm-due pm-quiet">—</span>';
    const quarterCell = `<span class="pm-quarter${q === currentQuarter() ? ' pm-quarter-now' : !q ? ' pm-quarter-none' : ''}">${esc(shortQuarter(q))}${q === currentQuarter() ? ' · now' : ''}</span>`;
    const whyCell = mine ? `<span class="pm-wm-why pm-wm-${why.kind}"><i></i><span>${esc(why.main)}${why.detail ? `<small>${esc(why.detail)}</small>` : ''}</span></span>` : `<span class="pm-caption">Waiting on <b>${esc(waitingOn(p))}</b></span>`;
    const stepPill = `<span class="pm-steppill${yourMove(p) ? ' pm-steppill-you' : ''}">${esc(p.step?.label || 'Not started')}</span>`;
    return `<div class="pm-wm-row pm-click" ${open}>
      <span class="pm-wm-rank">${rank}</span>
      <div class="pm-topic">${factSquare(p)}<div><b>${esc(p.node.label)}</b><span class="pm-caption">${esc(sub)}</span></div></div>
      <div class="pm-wm-whycell">${whyCell}</div>
      <span class="pm-wm-cell">${stepPill}</span><span class="pm-wm-cell">${priorityIcon(p.pm.level)}</span><span class="pm-wm-cell">${quarterCell}</span><span class="pm-wm-cell">${dueCell}</span>
      <span class="pm-wm-act">${action}</span>
      <div class="pm-wm-meta">${stepPill}${priorityIcon(p.pm.level)}${quarterCell}${row.due ? dueCell : ''}</div></div>`;
  }

  function wmBlock(id, title, count, hint, body) {
    const open = ui.wmOpen[id] !== false;
    return `<section class="pm-wm-block${open ? '' : ' pm-wm-closed'}" data-wm-block="${id}"><button type="button" class="pm-wm-head" data-pm-wm-fold="${id}" aria-expanded="${open}"><span class="pm-wm-chev" aria-hidden="true">▾</span><b>${esc(title)}</b><span class="pm-wm-count">${count}</span><span class="pm-wm-hint">${esc(hint)}</span></button>${open ? `<div class="pm-wm-rows">${body}</div>` : ''}</section>`;
  }

  function mineScreen(m) {
    const all = items(m, { closed: false }).filter((p) => p.row);
    const waiting = byOrder(all.filter((p) => p.row.waitingOnMe)), others = byOrder(all.filter((p) => !p.row.waitingOnMe));
    const tasks = Array.isArray(ui.work?.tasks) ? ui.work.tasks : [];
    const counts = ui.work?.counts || {};
    const loading = ui.work === undefined ? `<p class="pm-quiet">${ui.workError ? esc(ui.workError) : 'Loading your work…'}</p>${ui.workError ? btn('Retry', 'secondary', 'data-pm-action="reload-work"') : ''}` : '';
    const TILES = [
      ['mine', 'Your move', waiting.length, 'decisions and steps', 'brand', () => true],
      ['answer', 'To answer', all.filter(toAnswer).length, 'someone asked', 'brand', toAnswer],
      ['waitingOn', 'Waiting on someone', all.filter((p) => p.facts.waitingOn).length, 'they owe it to you', 'grey', (p) => p.facts.waitingOn],
      ['overdue', 'Overdue', all.filter((p) => p.row.overdue).length, 'past their deadline', 'red', (p) => p.row.overdue],
      ['soon', 'Due this week', all.filter((p) => p.row.dueSoon).length, 'within 7 days', 'orange', (p) => p.row.dueSoon],
      ['unplanned', 'Not planned', all.filter(unplanned).length, 'no quarter yet', 'yellow', unplanned],
      ['after', 'After deadline', all.filter((p) => p.row.plannedAfterDue).length, 'planned too late', 'red', (p) => p.row.plannedAfterDue]
    ];
    if (!TILES.some(([id]) => id === ui.wmFilter)) ui.wmFilter = '';
    const tiles = ui.work ? `<div class="pm-wm-tiles">${TILES.map(([id, title, n, small, accent]) => `<button type="button" class="pm-wm-tile pm-wm-${accent}${ui.wmFilter === id ? ' pm-wm-on' : ''}${n ? '' : ' pm-wm-zero'}" data-pm-wm-tile="${id}" aria-pressed="${ui.wmFilter === id}"><b>${n}</b><span>${esc(title)}</span><small>${esc(small)}</small></button>`).join('')}</div>` : '';
    // The move of Priorities: what is left to move, and what already waits for the user's check in the Inbox.
    const inInbox = counts.prioritiesInInbox || 0, refused = counts.prioritiesRefused || 0, toMove = Math.max(0, (counts.priorities || 0) - inInbox - refused);
    const notice = (toMove || inInbox) && !ui.wmHidePriorities ? `<div class="pm-wm-notice"><span>${toMove ? `<b>${esc(plural(toMove, 'row is', 'rows are'))} still in the old Priorities page.</b> Move them here: each is proposed in the Inbox as a work item, with its order, deadline and who asked.` : ''}${inInbox ? `${toMove ? ' ' : ''}<b>${esc(plural(inInbox, 'Priorities row waits', 'Priorities rows wait'))} for your check in the Inbox</b>: accepted, a row becomes a work item and leaves Priorities.` : ''}</span><span class="pm-row">${toMove ? btn('Move them here', 'secondary', 'data-pm-action="migrate"') : ''}${inInbox && openView ? btn('Open the Inbox', 'secondary', 'data-pm-open-inbox') : ''}${btn('Later', 'tertiary', 'data-pm-wm-later')}</span></div>` : '';
    // Converted items keep their texts as they were written: the agent can sort them, when the user wants it.
    const toRead = (ui.work?.toRead || []).length;
    const reread = toRead && !rereadHidden() ? `<div class="pm-wm-notice"><span><b>The agent can read ${esc(plural(toRead, 'converted item', 'converted items'))} again</b> and sort the texts into problem and solution, with the people they name. Each change waits in the Inbox, with what it replaces.</span><span class="pm-row">${btn('Ask the agent', 'secondary', 'data-pm-reread')}${btn('Leave them as they are', 'tertiary', 'data-pm-reread-hide')}</span></div>${promptBox('reread')}` : '';
    // Your move, or the work items a counter selects.
    const filterTile = TILES.find(([id]) => id === ui.wmFilter && id !== 'mine');
    let main;
    if (filterTile) {
      const list = byOrder(all.filter(filterTile[5]));
      main = wmBlock('mine', filterTile[1], list.length, 'Click the counter again to see your move', list.map((p, index) => wmRow(p, index + 1, p.row.waitingOnMe)).join('') || '<p class="pm-quiet pm-wm-empty">None.</p>');
    } else {
      let rank = 0;
      const groups = [['deadline', 'Deadlines'], ['blocking', 'Blocking bugs'], ['roadmap', 'Roadmap order']].map(([id, name]) => {
        const list = waiting.filter((p) => groupOf(p) === id);
        return list.length ? `<p class="pm-wm-sub">${esc(name)} · ${list.length}</p>${list.map((p) => wmRow(p, ++rank, true)).join('')}` : '';
      }).join('');
      main = ui.work ? wmBlock('mine', 'Your move', waiting.length, 'In the order to take them: deadlines first, then blocking bugs, then the roadmap', groups || '<p class="pm-quiet pm-wm-empty">Nothing waits on you right now.</p>') : '';
    }
    const topicOptions = all.slice().sort((a, b) => a.node.label.localeCompare(b.node.label)).map((p) => `<option value="${esc(p.ref)}">${esc(p.node.label)}</option>`).join('');
    const today = todayIso();
    const taskRow = (task) => `<div class="pm-wm-task"><span class="pm-wm-ring" aria-hidden="true"></span><button type="button" class="vp-link vp-link--small pm-left" data-pm-task="${esc(task.id)}">${esc(task.title)}</button>${task.deadline ? `<span class="pm-due${task.deadline < today ? ' pm-due-late' : ''}">${task.deadline < today ? 'Overdue · ' : ''}${esc(day(task.deadline))}</span>` : '<span></span>'}${topicOptions ? `<select data-pm-wm-attach="${esc(task.id)}" aria-label="Attach ${esc(task.title)} to a work item"><option value="">Attach to a work item…</option>${topicOptions}</select>` : '<span></span>'}</div>`;
    const shownTasks = ui.wmTasksAll ? tasks : tasks.slice(0, 5);
    return head('Waiting on me', 'What waits on your decision or your action, in the order to take it: deadlines first, then blocking bugs, then the roadmap.', `<div class="pm-row pm-wm-askrow">${btn('✦ What should I work on next?', 'secondary', 'data-pm-wm-next')}</div>${filters()}`) +
      `<div class="pm-body">${ui.creating ? createForm(m) : ''}${loading}${emptyNote(m.nodes.filter((node) => isWorkNode(m, node)).length)}${tiles}${notice}${samePairs()}${reread}${main}
      ${others.length ? wmBlock('others', 'Nothing to do now', others.length, 'In delivery, or waiting on someone', others.map((p) => wmRow(p, '·', false)).join('')) : ''}
      ${tasks.length ? wmBlock('tasks', 'Your other tasks', tasks.length, 'Tasks not attached to a work item', shownTasks.map(taskRow).join('') + (tasks.length > shownTasks.length ? `<div class="pm-wm-more"><button type="button" class="vp-link vp-link--small" data-pm-wm-all="tasks">Show the ${tasks.length - shownTasks.length} others</button></div>` : '')) : ''}</div>`;
  }

  // All work items: one row per work item, sortable and filterable by column, optionally grouped.
  const LEVEL_POINTS = { low: 1, medium: 2, high: 3, very_high: 4 };
  const TARGET = (none) => none
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2.6 2.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none"/></svg>';
  const priorityIcon = (level) => `<span class="pm-prio pm-prio-${level || 'none'}" title="${esc(level ? label(LEVEL_LIST, level) : 'No level yet')}" role="img" aria-label="${esc(level ? label(LEVEL_LIST, level) : 'No level yet')}">${TARGET(!level)}</span>`;
  const segments = (level, kind) => `<span class="pm-bars pm-bars-${kind}${level ? '' : ' pm-bars-unset'}" title="${esc(kind === 'impact' ? 'Impact' : 'Effort')}: ${esc(level ? label(LEVELS, level).toLowerCase() : 'to assess')}">${[1, 2, 3, 4].map((n) => `<i class="${n <= (LEVEL_POINTS[level] || 0) ? 'on' : ''}"></i>`).join('')}</span>`;
  const demandOf = (p) => p.requesters.length + p.evidence.length;
  const demandCell = (p) => { const n = demandOf(p); return `<span class="pm-demand${n ? '' : ' pm-demand-zero'}" title="${esc(`${plural(p.requesters.length, 'requester', 'requesters')} and ${plural(p.evidence.length, 'piece of evidence', 'pieces of evidence')}`)}"><b>${n}</b><u style="width:${Math.min(56, 6 + n * 4)}px"></u></span>`; };
  const initials = (name) => String(name || '?').split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || '?';
  const PEOPLE_COLOURS = ['purple', 'turquoise', 'orange', 'green', 'cobalt', 'red', 'pink', 'grey'];
  const personColour = (name) => PEOPLE_COLOURS[[...String(name)].reduce((sum, char) => sum + char.charCodeAt(0), 0) % PEOPLE_COLOURS.length];
  const peopleCell = (p) => p.requesters.length ? `<span class="pm-people">${p.requesters.slice(0, 4).map((person) => `<span class="pm-person pm-c-${personColour(person.label)}" title="${esc(person.label)}">${esc(initials(person.label))}</span>`).join('')}${p.requesters.length > 4 ? `<span class="pm-person pm-c-grey">+${p.requesters.length - 4}</span>` : ''}</span>` : '<span class="pm-caption">—</span>';
  const quarterRank = (q) => !q ? 1e6 : q === 'later' ? 1e5 : Number(q.slice(0, 4)) * 4 + Number(q.slice(6));
  const shortQuarter = (q) => !q ? 'Not planned' : q === 'later' ? 'Later' : `${q.slice(5)} ${q.slice(2, 4)}`;
  const yourMove = (p) => Boolean(p.row?.waitingOnMe);
  function dueBucket(p) {
    if (!p.row?.due) return 'none';
    if (p.row.overdue) return 'overdue';
    const days = p.row.dueDay ? Math.round((Date.parse(p.row.dueDay) - Date.now()) / 86400000) : undefined;
    return days !== undefined && days <= 30 ? 'month' : 'later';
  }
  const DUE_BUCKETS = [['overdue', 'Overdue'], ['month', 'Within 30 days'], ['later', 'Later'], ['none', 'No deadline']];
  const productOf = (p) => productsShown(p).map((product) => product.label).join(', ') || 'No product';
  /** The list group by product: your products, else Other products, else No product. */
  const productGroupOf = (p) => { const own = ownProducts(p); return own.length ? own.map((product) => product.label).join(', ') : productKeyName(productKey(p)); };
  /** Each column: how it sorts, and the values its filter offers (from the work items shown). */
  const LIST_COLUMNS = [
    { key: 'topic', label: 'Work item', first: ['A to Z', 'Z to A'], sort: (p) => p.node.label.toLowerCase(), values: (p) => FACT_TESTS.map(([id]) => id).filter((id) => factTest(p, id)), text: (value) => label(FACT_TESTS, value) },
    { key: 'step', label: 'Step', first: ['A to Z', 'Z to A'], sort: (p) => p.step?.label || '~', values: (p) => [p.step?.label || 'Not started'] },
    { key: 'quarter', label: 'Quarter', first: ['earliest first', 'latest first'], sort: (p) => quarterRank(plannedQuarter(p.pm)), values: (p) => [plannedQuarter(p.pm) || ''], text: (value) => shortQuarter(value), order: quarterRank },
    { key: 'priority', label: 'Priority', first: ['P1 first', 'P4 first'], center: true, sort: (p) => p.pm.level ? Number(p.pm.level.slice(1)) : 5, values: (p) => [p.pm.level || ''], text: (value) => value ? label(LEVEL_LIST, value) : 'No level yet', order: (value) => value ? Number(value.slice(1)) : 5 },
    { key: 'impact', label: 'Impact', hint: 'your call', first: ['highest first', 'lowest first'], center: true, sort: (p) => -(LEVEL_POINTS[p.pm.value] || 0), values: (p) => [p.pm.value || ''], text: (value) => value ? label(LEVELS, value) : 'To assess', order: (value) => -(LEVEL_POINTS[value] || 0) },
    { key: 'demand', label: 'Demand', hint: 'asked + evidence', first: ['most asked first', 'least asked first'], sort: (p) => -demandOf(p), values: (p) => [demandOf(p) >= 10 ? 'high' : demandOf(p) >= 3 ? 'some' : demandOf(p) ? 'low' : 'none'], text: (value) => ({ high: '10 or more', some: '3 to 9', low: '1 or 2', none: 'None' })[value], order: (value) => ['high', 'some', 'low', 'none'].indexOf(value) },
    { key: 'effort', label: 'Effort', hint: 'estimate', first: ['smallest first', 'largest first'], center: true, sort: (p) => LEVEL_POINTS[p.pm.effort] || 9, values: (p) => [p.pm.effort || ''], text: (value) => value ? label(LEVELS, value) : 'To assess', order: (value) => LEVEL_POINTS[value] || 9 },
    { key: 'due', label: 'Deadline', first: ['nearest first', 'furthest first'], sort: (p) => p.row?.dueDay || '9999', values: (p) => [dueBucket(p)], text: (value) => label(DUE_BUCKETS, value), order: (value) => DUE_BUCKETS.findIndex(([id]) => id === value) },
    { key: 'asked', label: 'Asked by', first: ['A to Z', 'Z to A'], sort: (p) => p.requesters[0]?.label?.toLowerCase() || '~', values: (p) => p.requesters.length ? p.requesters.map((person) => person.label) : ['Nobody'] }
  ];
  const columnOfKey = (key) => LIST_COLUMNS.find((column) => column.key === key);

  function listed(m) {
    let list = byOrder(items(m));
    for (const [key, chosen] of Object.entries(ui.listFilters)) {
      if (!chosen?.length) continue;
      const column = columnOfKey(key);
      list = list.filter((p) => column.values(p).some((value) => chosen.includes(value)));
    }
    if (ui.listSort) {
      const column = columnOfKey(ui.listSort.key), dir = ui.listSort.dir === 'desc' ? -1 : 1;
      list = [...list].sort((a, b) => { const x = column.sort(a), y = column.sort(b); return (x < y ? -1 : x > y ? 1 : 0) * dir; });
    }
    return list;
  }

  function columnHeader(column, pool) {
    const sorted = ui.listSort?.key === column.key ? ui.listSort.dir : '';
    const chosen = ui.listFilters[column.key] || [];
    const values = [...new Set(pool.flatMap((p) => column.values(p)))].sort((a, b) => column.order ? column.order(a) - column.order(b) : String(a).localeCompare(String(b)));
    const filter = `<details class="pm-colfilter${chosen.length ? ' pm-colfilter-on' : ''}" data-pm-colfilter="${column.key}"${ui.openFilter === column.key ? ' open' : ''}><summary aria-label="Filter ${esc(column.label)}" title="Filter">${chosen.length ? `▾ ${chosen.length}` : '▾'}</summary>
      <div class="pm-colfilter-list">${values.map((value) => `<label><input type="checkbox" data-pm-filter="${column.key}" value="${esc(value)}"${chosen.includes(value) ? ' checked' : ''}><span>${esc(column.text ? column.text(value) : value)}</span></label>`).join('') || '<span class="pm-caption">No value</span>'}
      ${chosen.length ? `<button type="button" class="vp-link vp-link--small" data-pm-filter-clear="${column.key}">Clear</button>` : ''}</div></details>`;
    return `<th class="${column.center ? 'pm-c' : ''}" aria-sort="${sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'}"><div class="pm-th"><button type="button" class="pm-sort${sorted ? ' pm-sort-on' : ''}" data-pm-sort="${column.key}" title="${esc(sorted === 'asc' ? `Sorted ${column.first[0]}; click for ${column.first[1]}` : sorted === 'desc' ? `Sorted ${column.first[1]}; click to stop sorting` : `Sort ${column.first[0]}`)}">${esc(column.label)}${column.hint ? `<small>${esc(column.hint)}</small>` : ''}<span aria-hidden="true">${sorted === 'asc' ? '▲' : sorted === 'desc' ? '▼' : '↕'}</span></button>${filter}</div></th>`;
  }

  function topicRow(p) {
    const q = plannedQuarter(p.pm);
    return `<tr class="pm-click" data-pm-open="${esc(p.ref)}">
      <td><div class="pm-topic">${factSquare(p)}<div><button type="button" class="vp-link vp-link--small pm-left pm-title" data-pm-open="${esc(p.ref)}">${esc(p.node.label)}</button><span class="pm-caption">${esc([...factsOf(p).map((id) => factText(p, id, true)), p.kind === 'feature' ? 'Sub-item' : '', ui.listGroup === 'product' ? '' : p.products.map((product) => product.label).join(', ')].filter(Boolean).join(' · '))}</span></div></div></td>
      <td><span class="pm-steppill${yourMove(p) ? ' pm-steppill-you' : ''}">${esc(p.state === 'closed' ? `Closed · ${label(CLOSURES, p.pm.closure) || 'done'}` : p.step?.label || 'Not started')}</span></td>
      <td><span class="pm-quarter${q === currentQuarter() ? ' pm-quarter-now' : !q ? ' pm-quarter-none' : ''}">${esc(shortQuarter(q))}${q === currentQuarter() ? ' · now' : ''}</span></td>
      <td class="pm-c">${priorityIcon(p.pm.level)}</td><td class="pm-c">${segments(p.pm.value, 'impact')}</td><td>${demandCell(p)}</td><td class="pm-c">${segments(p.pm.effort, 'effort')}</td>
      <td>${p.row?.due ? `<span class="pm-due${p.row.overdue ? ' pm-due-late' : p.row.dueSoon ? ' pm-due-soon' : ''}">${p.row.overdue ? 'Overdue · ' : ''}${esc(dueText(p.row.due))}</span>` : '<span class="pm-caption">—</span>'}</td>
      <td>${peopleCell(p)}</td></tr>`;
  }

  function topicCard(p) {
    const q = plannedQuarter(p.pm);
    return `<article class="pm-card pm-click pm-topic-card" data-pm-open="${esc(p.ref)}"><div class="pm-topic-top">${factSquare(p)}<div><h3>${esc(p.node.label)}</h3><span class="pm-caption">${esc(factsOf(p).map((id) => factText(p, id, true)).join(' · '))}${factsOf(p).length ? ' · ' : ''}<span class="${yourMove(p) ? 'pm-you' : ''}">${esc(p.step?.label || 'Not started')}</span></span></div>${priorityIcon(p.pm.level)}</div>
      <div class="pm-signals"><span>${esc(shortQuarter(q))}</span><span>Impact ${segments(p.pm.value, 'impact')}</span><span>Demand <b>${demandOf(p)}</b></span><span>Effort ${segments(p.pm.effort, 'effort')}</span>${p.row?.due ? `<span class="pm-due${p.row.overdue ? ' pm-due-late' : ''}">${esc(dueText(p.row.due))}</span>` : ''}</div></article>`;
  }

  function listScreen(m) {
    const pool = byOrder(items(m));
    const list = listed(m);
    const total = m.nodes.filter((node) => isWorkNode(m, node)).length;
    // By problem: a problem leads its group, followed by its solutions; the rest is not tied to a problem.
    const problemOf = (p) => p.kind === 'problem' ? (p.parts.length ? p.node : undefined) : p.problems[0];
    const groupKey = { product: productGroupOf, facts: (p) => factsOf(p).length ? label(FACTS, factsOf(p)[0]) : 'Nothing noted', quarter: (p) => shortQuarter(plannedQuarter(p.pm)), problem: (p) => problemOf(p)?.label || 'On their own' }[ui.listGroup];
    let groups = groupKey ? [...list.reduce((map, p) => map.set(groupKey(p), [...(map.get(groupKey(p)) || []), p]), new Map())] : [['', list]];
    if (ui.listGroup === 'problem') {
      groups = groups.map(([name, group]) => [name, [...group.filter((p) => p.kind === 'problem'), ...group.filter((p) => p.kind !== 'problem')]])
        .sort((a, b) => (a[0] === 'On their own') - (b[0] === 'On their own'));
    }
    const groupNote = (name, group) => {
      const lead = ui.listGroup === 'problem' ? group.find((p) => p.kind === 'problem' && p.node.label === name) : undefined;
      if (!lead) return '';
      const s = solvingOf(lead);
      return ` · ${lead.step?.label || 'not started'}${s.chosen ? ` · ${s.done} of ${s.chosen} sub-items delivered` : ''}`;
    };
    const active = Object.entries(ui.listFilters).filter(([, chosen]) => chosen?.length);
    const chips = active.map(([key, chosen]) => { const column = columnOfKey(key); return `<button type="button" class="pm-fchip" data-pm-filter-clear="${key}">${esc(`${column.label}: ${chosen.map((value) => column.text ? column.text(value) : value).join(', ')}`)} ×</button>`; }).join('');
    const tools = `<div class="pm-row"><span class="pm-inline-field">Group by ${seg('Group by', [['none', 'None'], ['problem', 'Main item'], ['product', 'Product'], ['facts', 'Good to know'], ['quarter', 'Quarter']], ui.listGroup, 'data-pm-group')}</span>${ui.listSort ? btn('Roadmap order', 'tertiary', 'data-pm-sort-reset') : ''}</div>
      ${active.length ? `<div class="pm-factive">${chips}<button type="button" class="pm-flink" data-pm-filter-clear="*">Clear all filters</button></div>` : ''}`;
    const legend = `<div class="pm-legend"><span class="pm-label">Priority</span>${LEVEL_LIST.map(([id, text]) => `<span>${priorityIcon(id)}${esc(text)}</span>`).join('')}<span>${priorityIcon('')}No level yet</span><span class="pm-label">Impact</span><span>${segments('high', 'impact')} your call</span><span class="pm-label">Demand</span><span>who asked + evidence</span><span class="pm-label">Effort</span><span>${segments('medium', 'effort')} estimate</span></div>`;
    let content;
    if (!pool.length) content = total ? `<p class="pm-quiet">No work item matches.</p>` : '';
    else {
      const rows = groups.map(([name, group]) => (name ? `<tr class="pm-group-row"><td colspan="${LIST_COLUMNS.length}"><b>${esc(name)}</b> <span class="pm-caption">${esc(groupNote(name, group))} · ${group.length} · effort ${group.reduce((sum, p) => sum + (LEVEL_POINTS[p.pm.effort] || 0), 0)} pts · ${group.filter((p) => p.pm.level === 'p1').length} P1</span></td></tr>` : '') + group.map(topicRow).join('')).join('');
      content = `<div class="pm-wide-wrap"><table class="pm-table pm-topics pm-wide"><thead><tr>${LIST_COLUMNS.map((column) => columnHeader(column, pool)).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${LIST_COLUMNS.length}"><span class="pm-quiet">No work item matches these filters.</span></td></tr>`}</tbody></table></div>
        <div class="pm-narrow"><div class="pm-row"><label class="pm-inline-field">Sort by ${select('data-pm-sort-select aria-label="Sort by"', [['', 'Roadmap order'], ...LIST_COLUMNS.map((column) => [column.key, column.label])], ui.listSort?.key)}</label></div>${groups.map(([name, group]) => (name ? `<p class="pm-group">${esc(name)} · ${group.length}</p>` : '') + group.map(topicCard).join('')).join('') || '<p class="pm-quiet">No work item matches these filters.</p>'}</div>`;
    }
    return head('All work items', 'Every work item, in roadmap order: quarter, then priority. Click a column to sort it, ▾ to filter it.', filters(seg('Show closed work items', [['closed', 'Closed']], ui.showClosed ? 'closed' : '', 'data-pm-toggle'))) + `<div class="pm-body">${ui.creating ? createForm(m) : ''}${samePairs()}${emptyNote(total)}${pool.length ? tools + legend : ''}${content}</div>`;
  }

  // The board: the shared board frame (board-view.js) with work item cards. Phases, priorities,
  // quarters or products as columns; rows by product, type or priority.
  const PHASE_COLORS = { to_qualify: 'var(--vp-semantic-color-content-quiet)', qualifying: 'var(--vp-semantic-color-extended-blue, #1c7ed6)', discovery: 'var(--vp-semantic-color-extended-purple, #7048e8)', defined: 'var(--vp-semantic-color-extended-pink, #d6336c)', planned: 'var(--vp-semantic-color-extended-blue, #4dabf7)', solution_design: 'var(--vp-semantic-color-extended-orange, #f08c00)', delivery: 'var(--vp-semantic-color-extended-turquoise, #0ca678)', measuring: 'var(--vp-semantic-color-status-positive, #2f9e44)', closed: 'var(--vp-semantic-color-border-quiet)' };
  const LEVEL_COLORS = { p1: 'var(--vp-semantic-color-status-negative, #e03131)', p2: 'var(--vp-semantic-color-status-warning, #f08c00)', p3: 'var(--vp-semantic-color-extended-blue, #1c7ed6)', p4: 'var(--vp-semantic-color-content-quiet)', '': 'var(--vp-semantic-color-border-quiet)' };
  const levelValues = () => [...LEVEL_LIST.map(([id, text]) => ({ id, label: text, color: LEVEL_COLORS[id] })), { id: '', label: 'No level yet', color: LEVEL_COLORS[''] }];
  const productValues = (list) => {
    const keys = new Set(list.map(productKey)), names = new Map(productChoices().map(([ref, name]) => [ref, name]));
    for (const p of list) for (const product of ownProducts(p)) if (!names.has(refOf(product))) names.set(refOf(product), product.label);
    const known = [...names].filter(([ref]) => keys.has(ref)).sort((a, b) => String(a[1]).localeCompare(String(b[1]))).map(([ref, name]) => ({ id: ref, label: name, color: 'var(--vp-semantic-color-extended-teal, #0b7285)', icon: kindShape('product') }));
    return [...known,
      ...(keys.has(OTHER_PRODUCTS) ? [{ id: OTHER_PRODUCTS, label: 'Other products', color: 'var(--vp-semantic-color-content-quiet)', icon: kindShape('product') }] : []),
      ...(keys.has('') ? [{ id: '', label: 'No product', color: 'var(--vp-semantic-color-border-quiet)' }] : [])];
  };
  // Days in the current phase, from the day it entered it (pm.stateSince).
  function daysInPhase(p) {
    if (!p.pm.stateSince || ['to_qualify', 'closed'].includes(p.state) || !board) return 0;
    return -(board.daysFromToday(p.pm.stateSince) ?? 0);
  }
  const makeBoard = createBoard || (typeof require === 'function' ? require('./board-view.js').createBoardView : undefined);
  const board = makeBoard && mode === 'product' ? makeBoard({
    id: 'product',
    esc,
    root: () => root,
    initial: () => getState()?.productBoard,
    save: (value) => postMessage({ type: 'saveBoardSettings', key: 'productBoard', value }),
    rerender: () => render(),
    views: [
      { id: 'board', label: 'Board', hint: 'By phase', cols: 'phase', rows: 'none', quick: [] },
      { id: 'moves', label: 'My moves', hint: 'What waits on you', cols: 'phase', rows: 'none', quick: ['you'] },
      { id: 'product', label: 'By product', hint: 'One row per product, by phase', cols: 'phase', rows: 'product', quick: [] },
      { id: 'level', label: 'By priority', hint: 'P1 to P4; drag a card to change it', cols: 'level', rows: 'none', quick: [] }
    ],
    columns: {
      phase: { label: 'Phase', hint: 'The step it is at', values: () => PHASES.filter(([id]) => ui.showClosed || id !== 'closed').map(([id, text]) => ({ id, label: text, color: PHASE_COLORS[id] })), of: (p) => p.state },
      level: { label: 'Priority', hint: 'Drag a card to change it', values: levelValues, of: (p) => p.pm.level || '', drop: (ref, level) => { const p = allItems(model(), { closed: true }).find((item) => item.ref === ref); if (p && (p.pm.level || '') !== level) setFields(ref, { level: level || null }); } },
      quarter: { label: 'Quarter', hint: 'Plan it in the Roadmap', values: (list) => {
        const planned = [...new Set([...quarterChoices(), ...list.map((p) => plannedQuarter(p.pm)).filter((q) => q && q !== 'later')])].sort();
        return [...planned.map((q) => ({ id: q, label: q === currentQuarter() ? `${quarterName(q)} · now` : quarterName(q), color: q < currentQuarter() ? 'var(--vp-semantic-color-content-quiet)' : 'var(--vp-semantic-color-extended-blue, #1c7ed6)' })), { id: 'later', label: 'Later', color: 'var(--vp-semantic-color-extended-purple, #7048e8)' }, { id: '', label: 'Not planned', color: 'var(--vp-semantic-color-border-quiet)' }];
      }, of: (p) => plannedQuarter(p.pm) || '' },
      product: { label: 'Product', hint: 'The product it belongs to', values: productValues, of: productKey }
    },
    rows: {
      product: { label: 'Product', values: productValues, of: productKey },
      facts: { label: 'Good to know', values: () => [...FACTS.map(([id, text]) => ({ id, label: text, icon: factShape(id) })), { id: 'none', label: 'Nothing special' }], of: firstFact },
      level: { label: 'Priority', values: levelValues, of: (p) => p.pm.level || '' }
    },
    quick: [
      { id: 'you', label: 'Your move', title: 'Waiting on you', test: (p) => yourMove(p) },
      { id: 'stuck', label: 'Stuck 14+ days', title: 'In the same phase for 14 days or more', test: (p) => daysInPhase(p) >= 14 },
      { id: 'p1', label: 'P1', test: (p) => p.pm.level === 'p1' },
      { id: 'late', label: 'Overdue', test: (p) => Boolean(p.row?.overdue) }
    ],
    fields: [{ id: 'facts', label: 'Good to know' }, { id: 'step', label: 'Step' }, { id: 'priority', label: 'Priority' }, { id: 'product', label: 'Product' }, { id: 'quarter', label: 'Quarter' }, { id: 'due', label: 'Deadline' }, { id: 'tasks', label: 'Tasks' }, { id: 'age', label: 'Time in phase' }, { id: 'requesters', label: 'Asked by' }, { id: 'outcome', label: 'Outcome' }],
    sorts: [
      ['order', 'Roadmap order', () => 0],
      ['due', 'Deadline', (a, b) => String(a.row?.due || a.pm.due || '9999').localeCompare(String(b.row?.due || b.pm.due || '9999'))],
      ['age', 'Longest in phase', (a, b) => daysInPhase(b) - daysInPhase(a)]
    ],
    card: (p, has, draggable) => boardCard(p, has, draggable),
    open: (ref) => { if (todayMode && openProduct) { openProduct(ref); return; } openItem(ref); render(); root.querySelector('.pm-page')?.scrollTo?.(0, 0); },
    laneMeta: (list) => `${plural(list.length, 'work item', 'work items')} · ${list.filter((p) => yourMove(p)).length} your move`,
    scrollAttrs: 'data-pm-keep-x="board"',
    emptyText: 'No work item matches these filters.'
  }) : undefined;
  if (board) board.bind(root);

  /** A work item on the board: what is good to know and its priority, the step it is at, then where it belongs and when. */
  function boardCard(p, has, draggable) {
    const row = p.row || {};
    const step = row.step || (p.step ? { label: p.step.label } : null);
    const tasks = row.tasks || [];
    const doneTasks = tasks.filter((task) => task.status === 'done').length;
    const age = daysInPhase(p);
    const products = productsShown(p);
    const quarter = plannedQuarter(p.pm);
    const you = yourMove(p);
    const stepHtml = p.state === 'closed'
      ? `<div class="bv-nowf">${esc(p.pm.closure ? `Closed · ${label(CLOSURES, p.pm.closure).toLowerCase()}` : 'Closed')}</div>`
      : step
        ? `<div class="bv-step" style="--c:${PHASE_COLORS[p.state] || 'var(--vp-semantic-color-container-brand)'}"><span>${you ? '<span class="bv-you">Your move · </span>' : ''}<b>${esc(step.label)}</b></span>${step.total ? board.stepSegments(step.index, step.total) : ''}</div>`
        : '';
    const foot = [
      has('product') && products.length ? `<span class="bv-ent">${kindShape('product')}<span>${esc(products[0].label)}</span></span>${products.length > 1 ? `<span class="bv-quiet" title="${esc(products.slice(1).map((product) => product.label).join(', '))}">+${products.length - 1}</span>` : ''}` : '',
      has('quarter') && quarter ? `<span class="bv-chip" title="${esc(quarterName(quarter))}">${esc(shortQuarter(quarter))}</span>` : '',
      has('due') ? board.dueChip(row.due || p.pm.due, 'Due', row.due ? { late: row.overdue, soon: row.dueSoon } : {}) : '',
      has('tasks') && tasks.length ? `<span class="bv-chip" title="${esc(plural(tasks.length, 'task', 'tasks'))}">☑ ${doneTasks}/${tasks.length}</span>` : '',
      has('age') && age >= 14 ? `<span class="bv-chip stuck" title="In this phase for ${age} days">⏱ ${age} d</span>` : '',
      has('requesters') && p.requesters.length ? `<span class="bv-push">${board.avatars(p.requesters.map((person) => person.label))}</span>` : ''
    ].join('');
    return `<article class="bv-card bv-item${you ? ' you' : ''}" data-bv-card="${esc(p.ref)}"${draggable ? ' data-bv-drag' : ''} tabindex="0" role="button" aria-label="${esc(p.node.label)}">
      <div class="bv-top">${has('facts') ? factsOf(p).map((id) => `<span class="bv-kind">${factShape(id)}${esc(factText(p, id, true))}</span>`).join('') : ''}${has('priority') && p.pm.level ? `<span class="bv-lvl ${esc(p.pm.level)}">${esc(p.pm.level.toUpperCase())}</span>` : ''}</div>
      <div class="bv-t">${esc(p.node.label)}</div>
      ${has('step') ? stepHtml : ''}
      ${has('outcome') && p.state === 'measuring' && hasOutcome(p.pm.outcome) ? `<div class="bv-outcome"><span class="bv-quiet">Outcome:</span> ${esc(outcomeHead(p.pm.outcome).label)}${outcomeHead(p.pm.outcome).target ? ` · target ${esc(outcomeHead(p.pm.outcome).target)}` : ''}</div>` : ''}
      ${foot ? `<div class="bv-foot">${foot}</div>` : ''}
    </article>`;
  }

  function boardScreen(m) {
    const list = byOrder(items(m));
    const closed = seg('Show closed work items', [['closed', 'Closed']], ui.showClosed ? 'closed' : '', 'data-pm-toggle');
    if (!board) {
      const columns = PHASES.filter(([id]) => ui.showClosed || id !== 'closed').map(([id, text]) => {
        const inColumn = list.filter((p) => p.state === id);
        return `<section class="pm-col"><header><span>${text}</span><span>${inColumn.length}</span></header>${inColumn.map((p) => itemCard(p)).join('') || '<span class="pm-caption">—</span>'}</section>`;
      }).join('');
      return head('Board', 'Every item by the phase of its current step', filters(closed)) + `<div class="pm-body">${ui.creating ? createForm(m) : ''}<div class="pm-board">${columns}</div></div>`;
    }
    return head('Board', 'Every work item by the phase of its current step. Drag a card in By priority to change its level.', filters(board.controlsHtml(list) + closed))
      + `<div class="pm-body">${ui.creating ? createForm(m) : ''}${emptyNote(m.nodes.filter((node) => isWorkNode(m, node)).length)}${board.boardHtml(board.apply(list))}</div>`;
  }

  // Matrix: impact against effort, in the manner of the Productboard matrix. A bubble's colour is
  // the priority level (or what is good to know), its size the demand. Dragging a bubble sets impact and effort.
  const MX_LEVELS = LEVELS.map(([id]) => id);
  const MX_FLAG = '<svg class="pm-mx-flag" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3v18" stroke="currentColor" stroke-width="2" opacity=".45"/><path d="M6 4h12l-3 4 3 4H6z" fill="currentColor"/></svg>';
  const mxPm = (p) => ({ ...p.pm, ...(ui.mxPending.get(p.ref) || {}) });
  const mxPlaced = (pm) => Boolean(pm.value && pm.effort);
  const mxSize = (p) => Math.round(Math.min(60, 16 + Math.sqrt(demandOf(p)) * 9));
  const mxColour = (p, pm) => ui.mxColour === 'facts' ? `pm-mx-${firstFact(p)}` : `pm-mx-${pm.level || 'none'}`;
  const mxUnset = (p, pm) => ui.mxColour === 'facts' ? firstFact(p) === 'none' : !pm.level;
  const mxLevel = (id) => (label(LEVELS, id) || '?').toLowerCase();
  const mxJitter = (ref) => [...ref].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 17 - 8;
  const levelRank = (pm) => pm.level ? Number(pm.level.slice(1)) : 5;

  /** The goals a work item serves: OKRs and KPIs it is linked to, its own goal, and those of the problem it is attached to. */
  function goalsOf(m, p, depth = 0) {
    const keys = new Set();
    for (const link of p.links) if (['okr', 'kpi'].includes(kindOf(link.node))) keys.add(refOf(link.node));
    for (const indicator of indicatorsOf(p.pm.outcome)) if (indicator.kpi) keys.add(indicator.kpi);
    if (p.kind === 'problem' && hasOutcome(p.pm.outcome)) keys.add(`goal:${p.ref}`);
    if (!depth) for (const problem of p.problems) for (const key of goalsOf(m, itemInfo(m, problem), 1)) keys.add(key);
    return keys;
  }
  function goalName(m, key) {
    if (key.startsWith('goal:')) { const o = pmOf(m.byRef.get(key.slice(5))).outcome; return `Outcome · ${hasOutcome(o) ? outcomeHead(o).label : key.slice(5)}`; }
    const node = m.byRef.get(key);
    return `${KIND_LABELS[kindOf(node)] || (key.startsWith('kpi:') ? 'KPI' : 'OKR')} · ${node?.label || key}`;
  }

  function mxBubble(p, dim) {
    const pm = mxPm(p);
    return `<button type="button" class="pm-mx-b ${mxColour(p, pm)}${dim ? ' pm-mx-dim' : ''}${ui.mxPinned === p.ref ? ' pm-mx-on' : ''}" data-mx-ref="${esc(p.ref)}" style="--d:${mxSize(p)}px;--dy:${mxJitter(p.ref)}px" aria-label="${esc(`${p.node.label} · impact ${mxLevel(pm.value)}, effort ${mxLevel(pm.effort)}`)}"><span class="pm-mx-dot${mxUnset(p, pm) ? ' pm-mx-unset' : ''}"></span><span class="pm-mx-lbl">${esc(p.node.label)}</span></button>`;
  }

  function mxChip(p, dim) {
    const pm = mxPm(p);
    return `<button type="button" class="pm-mx-chip ${mxColour(p, pm)}${dim ? ' pm-mx-dim' : ''}" data-mx-ref="${esc(p.ref)}"><span class="pm-mx-dot${mxUnset(p, pm) ? ' pm-mx-unset' : ''}"></span><span>${esc(p.node.label)}<small>${esc(`impact ${pm.value ? mxLevel(pm.value) : '?'} · effort ${pm.effort ? mxLevel(pm.effort) : '?'}`)}</small></span></button>`;
  }

  function matrixScreen(m) {
    const pool = m.nodes.filter((node) => isWorkNode(m, node) && node.status !== 'archived' && pmOf(node).tracked !== false)
      .map((node) => itemInfo(m, node)).filter((p) => p.state !== 'closed');
    // A move is shown at once; it is forgotten when the memory says the same.
    for (const [ref, change] of ui.mxPending) {
      const p = pool.find((item) => item.ref === ref);
      if (!p || ((p.pm.value || null) === (change.value || null) && (p.pm.effort || null) === (change.effort || null))) ui.mxPending.delete(ref);
    }
    const goals = new Map(pool.map((p) => [p.ref, goalsOf(m, p)]));
    const goalKeys = [...new Set(pool.flatMap((p) => [...goals.get(p.ref)]))].sort((a, b) => goalName(m, a).localeCompare(goalName(m, b)));
    if (ui.mxGoal && !goalKeys.includes(ui.mxGoal)) ui.mxGoal = '';
    const quarters = [...new Set(pool.map((p) => plannedQuarter(p.pm)).filter(Boolean))].sort((a, b) => quarterRank(a) - quarterRank(b));
    // The filters dim what they leave out: the matrix keeps every work item in place.
    const matches = (p) => passes(p, mxPm(p)) && searched(p)
      && (!ui.mxGoal || goals.get(p.ref).has(ui.mxGoal))
      && (!ui.mxQuarter || (ui.mxQuarter === 'none' ? !plannedQuarter(p.pm) : plannedQuarter(p.pm) === ui.mxQuarter));
    const ordered = (list) => [...list].sort((a, b) => Number(matches(b)) - Number(matches(a)) || levelRank(mxPm(a)) - levelRank(mxPm(b)) || demandOf(b) - demandOf(a));
    const placed = pool.filter((p) => mxPlaced(mxPm(p))), waiting = ordered(pool.filter((p) => !mxPlaced(mxPm(p))));
    const perCell = root.clientWidth && root.clientWidth < 760 ? 4 : 3;
    let cells = '';
    for (const impact of [...MX_LEVELS].reverse()) {
      for (const effort of MX_LEVELS) {
        const key = `${impact}|${effort}`;
        const here = ordered(placed.filter((p) => mxPm(p).value === impact && mxPm(p).effort === effort));
        const shown = ui.mxExpanded.has(key) ? here : here.slice(0, perCell);
        cells += `<div class="pm-mx-cell" data-mx-cell="${key}">${shown.map((p) => mxBubble(p, !matches(p))).join('')}${here.length > shown.length ? `<button type="button" class="pm-mx-more" data-pm-mx-more="${key}">+${here.length - shown.length} more</button>` : ''}<span class="pm-mx-where">Impact ${esc(mxLevel(impact))} · effort ${esc(mxLevel(effort))}</span></div>`;
      }
    }
    const option = (value, text, current) => `<option value="${esc(value)}"${value === current ? ' selected' : ''}>${esc(text)}</option>`;
    const tools = `<div class="pm-row pm-mx-tools">
        <label class="pm-mx-goal"><span class="pm-prio pm-mx-goal-icon" aria-hidden="true">${TARGET(false)}</span><select data-pm-mx-goal aria-label="Goal">${option('', 'All goals', ui.mxGoal)}${goalKeys.map((key) => option(key, goalName(m, key), ui.mxGoal)).join('')}</select></label>
        <label class="pm-inline-field">Quarter <select data-pm-mx-quarter>${option('', 'All', ui.mxQuarter)}${quarters.map((q) => option(q, q === currentQuarter() ? `${shortQuarter(q)} · now` : shortQuarter(q), ui.mxQuarter)).join('')}${option('none', 'Not planned', ui.mxQuarter)}</select></label>
        <span class="pm-inline-field">Colour ${seg('Colour', [['priority', 'Priority'], ['facts', 'Good to know']], ui.mxColour === 'facts' ? 'facts' : 'priority', 'data-pm-mx-colour')}</span></div>`;
    const swatch = (cls, size = 12, dashed) => `<i class="pm-mx-swatch ${cls}" style="--d:${size}px"${dashed ? ' data-dashed' : ''}></i>`;
    const legend = `<div class="pm-legend pm-mx-legend"><span class="pm-label">Colour</span>${ui.mxColour === 'facts'
      ? `${FACTS.map(([id, text]) => `<span>${swatch(`pm-mx-${id}`)}${esc(text)}</span>`).join('')}<span>${swatch('pm-mx-none', 12, true)}Nothing special</span>`
      : `${LEVEL_LIST.map(([id, text]) => `<span>${swatch(`pm-mx-${id}`)}${esc(text)}</span>`).join('')}<span>${swatch('pm-mx-none', 12, true)}No level yet</span>`}
      <span class="pm-label">Size</span><span>${swatch('pm-mx-none', 10)}${swatch('pm-mx-none', 16)}${swatch('pm-mx-none', 22)}demand: who asked + evidence</span></div>`;
    const short = (id) => perCell === 4 ? (label(LEVELS, id) || '').replace('Very high', 'V. high') : label(LEVELS, id);
    const tray = `<aside class="pm-mx-tray" aria-label="To assess"><div class="pm-mx-intro"><h2>To assess <span>${waiting.length}</span></h2><p>${waiting.length ? 'No impact or no effort yet. Drag a work item onto the matrix to set both, or ask the agent to propose them.' : 'Every open work item has an impact and an effort.'}</p>${waiting.length ? btn('✦ Ask the agent', 'tertiary', 'data-pm-mx-assess') : ''}</div>${waiting.map((p) => mxChip(p, !matches(p))).join('')}</aside>`;
    const toast = ui.mxUndo ? `<div class="pm-mx-toast" role="status"><span>${esc(ui.mxUndo.text)}</span><button type="button" class="pm-mx-undo" data-pm-mx-undo>Undo</button></div>` : '';
    return head('Matrix', 'Impact against effort, an input to the roadmap decision. Colour is the priority, size is the demand. Drag a work item to change its impact or effort.', filters()) +
      `<div class="pm-body">${ui.creating ? createForm(m) : ''}${tools}${legend}
      <div class="pm-mx-layout"><div class="pm-mx" data-mx>
        <div class="pm-mx-axisname"><span>↑ Impact</span><span>Effort →</span></div>
        <div class="pm-mx-chart">
          <div class="pm-mx-yaxis">${[...MX_LEVELS].reverse().map((id) => `<span data-mx-y="${id}"><b>${esc(short(id))}</b></span>`).join('')}</div>
          <div class="pm-mx-plot"><span class="pm-mx-zone pm-mx-zone-tl">Quick wins</span><span class="pm-mx-zone pm-mx-zone-tr">Big bets</span><span class="pm-mx-zone pm-mx-zone-bl">Fill-ins</span><span class="pm-mx-zone pm-mx-zone-br">Time sinks</span>${cells}</div>
          <span></span>
          <div class="pm-mx-xaxis">${MX_LEVELS.map((id) => `<span data-mx-x="${id}">${esc(short(id))}</span>`).join('')}</div>
        </div>
        <div class="pm-mx-pop" data-mx-pop hidden></div>
      </div>${tray}</div>
      <span class="pm-caption">Select a bubble, then ← → change the effort and ↑ ↓ the impact. Impact and effort stay your call: the agent proposes them when it prepares a step.</span>${toast}</div>`;
  }

  function mxCardHtml(m, ref) {
    const node = m.byRef.get(ref);
    if (!node) return '';
    const p = itemInfo(m, node), pm = mxPm(p), q = plannedQuarter(pm), mine = yourMove(p);
    return `<header><span class="pm-mx-kind">${factSquare(p)}${esc([factsOf(p).map((id) => factText(p, id, true)).join(', '), p.products.length ? productOf(p) : ''].filter(Boolean).join(' · ') || 'Work item')}</span><b>${esc(p.node.label)}</b></header>
      <div class="pm-mx-rows">
        <div>${priorityIcon(pm.level)}<span>${esc(pm.level ? label(LEVEL_LIST, pm.level) : 'No level yet')}</span><small>priority</small></div>
        <div>${MX_FLAG}<span>${esc(q === currentQuarter() ? `${shortQuarter(q)} · now` : shortQuarter(q))}</span><small>quarter</small></div>
        <div><span class="pm-steppill${mine ? ' pm-steppill-you' : ''}">${esc(p.step?.label || 'Open')}</span><small>${mine ? 'waits on you' : 'step'}</small></div>
        <div><span>Impact</span>${segments(pm.value, 'impact')}<span>Effort</span>${segments(pm.effort, 'effort')}</div>
        <div><b>${demandOf(p)}</b><span>asking</span><small>who asked + evidence</small></div>
      </div>
      <footer>${btn('Open work item', '', `data-pm-open="${esc(ref)}"`)}${btn('✦ Ask the agent', 'secondary', `data-pm-ask="${esc(ref)}"`)}</footer>`;
  }

  /** Shows the card of a work item next to its bubble (or its chip), and lights its place on the axes. */
  function mxShowCard(ref, anchor) {
    const box = root.querySelector('[data-mx]'), pop = root.querySelector('[data-mx-pop]');
    if (!box || !pop || !anchor) return;
    pop.innerHTML = mxCardHtml(model(), ref);
    pop.hidden = false;
    const frame = box.getBoundingClientRect(), dot = (anchor.querySelector('.pm-mx-dot') || anchor).getBoundingClientRect();
    const width = pop.offsetWidth || 280, height = pop.offsetHeight || 260;
    const left = Math.max(4, Math.min(dot.left + dot.width / 2 - frame.left - width / 2, frame.width - width - 4));
    const below = dot.bottom - frame.top + 10, above = dot.top - frame.top - height - 10;
    pop.style.left = `${left}px`;
    pop.style.top = `${below + height > frame.height && above > 0 ? above : below}px`;
    const p = model().byRef.get(ref), pm = p ? { ...pmOf(p), ...(ui.mxPending.get(ref) || {}) } : {};
    root.querySelectorAll('[data-mx-y]').forEach((tick) => tick.classList.toggle('pm-mx-hot', tick.dataset.mxY === pm.value));
    root.querySelectorAll('[data-mx-x]').forEach((tick) => tick.classList.toggle('pm-mx-hot', tick.dataset.mxX === pm.effort));
  }
  function mxHideCard() {
    const pop = root.querySelector('[data-mx-pop]');
    if (pop) pop.hidden = true;
    root.querySelectorAll('.pm-mx-hot').forEach((tick) => tick.classList.remove('pm-mx-hot'));
    root.querySelectorAll('.pm-mx-b.pm-mx-on').forEach((bubble) => bubble.classList.remove('pm-mx-on'));
  }
  /** After a render: the pinned card, the bubble just moved, the focus. */
  function mxAfterRender() {
    if (ui.view !== 'matrix' || ui.current) return;
    const find = (ref) => ref && [...root.querySelectorAll('[data-mx-ref]')].find((el) => el.dataset.mxRef === ref);
    if (ui.mxPinned) { const anchor = find(ui.mxPinned); if (anchor) mxShowCard(ui.mxPinned, anchor); else ui.mxPinned = undefined; }
    if (ui.mxFlash) { const moved = find(ui.mxFlash); ui.mxFlash = undefined; if (moved) { moved.classList.add('pm-mx-on'); win.setTimeout(() => { if (ui.mxPinned !== moved.dataset.mxRef) moved.classList.remove('pm-mx-on'); }, 1600); } }
    if (ui.mxFocus) { const focused = find(ui.mxFocus); if (!ui.busy) ui.mxFocus = undefined; focused?.focus?.({ preventScroll: true }); }
  }

  /** Sets impact and effort: shown at once, saved, and undoable from the toast. */
  function mxMove(ref, value, effort) {
    const m = model(), node = m.byRef.get(ref);
    if (!node) return;
    const p = itemInfo(m, node), pm = mxPm(p);
    if (pm.value === value && pm.effort === effort) { render(true); return; }
    const change = (name, from, to) => from ? `${name} ${mxLevel(from)} → ${mxLevel(to)}` : `${name} set to ${mxLevel(to)}`;
    const parts = [pm.value !== value ? change('impact', pm.value, value) : '', pm.effort !== effort ? change('effort', pm.effort, effort) : ''].filter(Boolean);
    const title = p.node.label.length > 40 ? `${p.node.label.slice(0, 39)}…` : p.node.label;
    mxSave(ref, { value, effort }, { before: { value: pm.value || null, effort: pm.effort || null }, text: `${title}: ${parts.join(', ')}` });
  }
  let mxToastTimer;
  function mxSave(ref, change, undo) {
    ui.mxPending.set(ref, change);
    ui.mxUndo = undo ? { ref, ...undo } : undefined;
    ui.mxPinned = undefined; ui.mxFlash = ref; ui.mxFocus = ref;
    win.clearTimeout(mxToastTimer);
    if (undo) mxToastTimer = win.setTimeout(() => { ui.mxUndo = undefined; root.querySelector('.pm-mx-toast')?.remove(); }, 8000);
    render(true);
    whenFree(() => void setFields(ref, change).then(() => { if (ui.error) { ui.mxPending.delete(ref); ui.mxUndo = undefined; render(true); } }));
  }

  // Roadmap: two views of one plan with the same grouping, sort, colour and filters. Quarters is a
  // board (a column per quarter, a lane per group) against a capacity; Timeline draws the planned
  // dates as bars to move and stretch. The quarter always follows the end date.
  const RM_SORTS = [['rank', 'Your order'], ['due', 'Deadline'], ['start', 'Start date'], ['effort', 'Effort, smallest first'], ['demand', 'Demand, highest first']];
  const RM_WEEKS = { low: 2, medium: 4, high: 8, very_high: 12 };
  const rmPm = (entry) => ({ ...entry.pm, ...(ui.rmPending.get(entry.ref)?.change || {}) });
  const addDays = (iso, n) => { const date = new Date(`${iso}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + n); return date.toISOString().slice(0, 10); };
  const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
  const isQuarter = (q) => /^\d{4}-Q[1-4]$/.test(q || '');
  const quarterStart = (q) => `${q.slice(0, 4)}-${String((Number(q.slice(6)) - 1) * 3 + 1).padStart(2, '0')}-01`;
  const quarterEnd = (q) => new Date(Date.UTC(Number(q.slice(0, 4)), Number(q.slice(6)) * 3, 0)).toISOString().slice(0, 10);
  const shortDay = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const shortTitle = (text) => text.length > 40 ? `${text.slice(0, 39)}…` : text;
  /** Planned dates moved into a quarter, keeping their length: they end in it (same rule as the CLI). */
  function datesInQuarter(start, end, q) {
    const length = Math.max(0, daysBetween(start, end)), last = quarterEnd(q), later = addDays(quarterStart(q), length);
    const to = last < end ? last : later < last ? later : last;
    return { start: addDays(to, -length), end: to };
  }

  /** Roadmap entries: open work items, and projects placed on the roadmap. Before the filters. */
  function roadmapEntries(m) {
    const open = allItems(m, { closed: false }).filter((p) => p.pm.workflow), listed = new Set(open.map((p) => p.ref));
    const legacy = m.nodes.filter((node) => SOLUTION_KINDS.has(kindOf(node)) && !listed.has(refOf(node)) && pmOf(node).state !== 'closed' && plannedQuarter(pmOf(node)) && node.status !== 'archived').map((node) => ({ node, kind: kindOf(node), ref: refOf(node), pm: pmOf(node), legacy: true }));
    return [...open, ...legacy];
  }
  /** The board column of an entry: a past quarter shows in the current one, a far one in Later. */
  function rmColumn(pm) {
    const q = plannedQuarter(pm), current = currentQuarter();
    if (!q) return '';
    if (q === 'later' || q > shiftQuarter(current, 3)) return 'later';
    return q < current ? current : q;
  }
  const rmRank = (pm) => Number.isInteger(pm.rank) ? pm.rank : 1e6;
  const rmDemand = (entry) => (entry.requesters?.length || 0) + (entry.evidence?.length || 0);
  const rmAfterDue = (entry, pm) => { const due = entry.row?.dueDay, q = plannedQuarter(pm); return Boolean(due && (pm.end ? pm.end > due : isQuarter(q) && q > quarterOf(due))); };
  const rmColour = (entry, pm) => ui.rmColour === 'facts' ? `pm-mx-${firstFact(entry)}` : `pm-mx-${pm.level || 'none'}`;
  const RM_GROUPS = {
    level: { name: 'priority level', lanes: () => [...LEVEL_LIST.map(([id, text]) => [id, text]), ['', 'No level yet']], key: (entry, pm) => pm.level || '', head: (key) => priorityIcon(key), keepEmpty: true },
    product: { name: 'product', lanes: () => [...productChoices().map(([ref, name]) => [ref, name]), [OTHER_PRODUCTS, 'Other products'], ['', 'No product']], key: (entry) => productKey(entry), head: () => '' },
    facts: { name: 'what is good to know', lanes: () => [...FACTS.map(([id, text]) => [id, text]), ['none', 'Nothing special']], key: firstFact, head: (key) => key === 'none' ? '' : factShape(key) }
  };
  const rmGroup = () => RM_GROUPS[ui.rmGroup] || RM_GROUPS.level;
  const rmLaneOf = (entry) => rmGroup().key(entry, rmPm(entry));
  function rmLanes(list) {
    const group = rmGroup(), keys = new Set(list.map(rmLaneOf));
    let lanes = group.lanes();
    if (ui.rmGroup === 'product') {
      // Your products of the work items shown, by name, then Other products, then the work items without one.
      const names = new Map(lanes.filter(([key]) => key && key !== OTHER_PRODUCTS));
      for (const entry of list) for (const product of ownProducts(entry)) if (!names.has(refOf(product))) names.set(refOf(product), product.label);
      lanes = [...[...names].sort((a, b) => String(a[1]).localeCompare(String(b[1]))), [OTHER_PRODUCTS, 'Other products'], ['', 'No product']];
    }
    return lanes.filter(([key]) => group.keepEmpty || keys.has(key));
  }
  /** Inside a cell or a group: your order is the level, then the order you gave; the other sorts come first. */
  function rmSorted(list) {
    const first = {
      due: (entry) => entry.row?.dueDay || '9999',
      start: (entry, pm) => pm.start || (isQuarter(plannedQuarter(pm)) ? quarterStart(plannedQuarter(pm)) : '9999'),
      effort: (entry, pm) => LEVEL_POINTS[pm.effort] || 9,
      demand: (entry) => -rmDemand(entry)
    }[ui.rmSort];
    return list.map((entry) => { const pm = rmPm(entry); return [entry, [...(first ? [first(entry, pm)] : []), levelRank(pm), rmRank(pm)]]; })
      .sort(([a, x], [b, y]) => { for (let i = 0; i < x.length; i += 1) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return a.node.label.localeCompare(b.node.label); })
      .map(([entry]) => entry);
  }
  const rmManual = () => ui.rmGroup === 'level' && ui.rmSort === 'rank';
  /** A planned quarter in the order the agent follows: the level, then your order. */
  const rmQuarterList = (entries, q, skip) => entries.filter((entry) => !entry.legacy && entry.ref !== skip && plannedQuarter(rmPm(entry)) === q)
    .sort((a, b) => levelRank(rmPm(a)) - levelRank(rmPm(b)) || rmRank(rmPm(a)) - rmRank(rmPm(b)) || a.node.label.localeCompare(b.node.label));
  /** Where an item goes in a quarter: before the one it was dropped on, else after the work items of its level. */
  function rmOrderWith(entries, entry, q, level, before) {
    const list = rmQuarterList(entries, q, entry.ref);
    let at = before ? list.findIndex((other) => other.ref === before) : -1;
    if (at < 0) { at = list.findIndex((other) => levelRank(rmPm(other)) > levelRank({ level })); if (at < 0) at = list.length; }
    list.splice(at, 0, entry);
    return list.map((other) => other.ref);
  }

  function rmCard(entry) {
    const pm = rmPm(entry), q = plannedQuarter(pm), column = rmColumn(pm), row = entry.row;
    const from = q && column !== q ? `<span class="pm-rm-from">${esc(q < currentQuarter() ? `From ${shortQuarter(q)}` : shortQuarter(q))}</span>` : '';
    const due = row?.due ? `<span class="pm-rm-due${rmAfterDue(entry, pm) ? ' pm-rm-late' : ''}" title="${esc(rmAfterDue(entry, pm) ? 'Deadline · planned after it' : 'Deadline')}">⚑ ${esc(row.dueKind === 'exact' && row.dueDay ? shortDay(row.dueDay) : dueText(row.due))}</span>` : '';
    const dates = pm.start && pm.end ? `<span class="pm-rm-dates">${esc(shortDay(pm.start))} → ${esc(shortDay(pm.end))}</span>` : '';
    const people = (entry.requesters || []).length ? `<span class="pm-people">${entry.requesters.slice(0, 2).map((person) => `<span class="pm-person pm-c-${personColour(person.label)}" title="${esc(person.label)}">${esc(initials(person.label))}</span>`).join('')}</span>` : '';
    const flash = ui.rmFlash === entry.ref ? ' pm-rm-flash' : '';
    if (entry.legacy) return `<button type="button" class="pm-rm-card pm-rm-legacy ${rmColour(entry, pm)}" data-pm-node="${esc(entry.node.id)}"><span class="pm-rm-title">${esc(entry.node.label)}</span><span class="pm-rm-foot"><span>${esc(KIND_LABELS[entry.kind] || entry.kind)}, planned before work items</span>${from}</span></button>`;
    const name = `${entry.node.label} · ${shortQuarter(q)} · ${pm.level ? label(LEVEL_LIST, pm.level) : 'no level'}`;
    return `<div class="pm-rm-card ${rmColour(entry, pm)}${flash}" data-rm-ref="${esc(entry.ref)}" data-pm-open="${esc(entry.ref)}" tabindex="0" role="button" aria-label="${esc(name)}. Drag it, or use the arrow keys, to plan it.">
      <span class="pm-rm-title">${esc(entry.node.label)}</span>
      <span class="pm-rm-foot">${factSquare(entry)}${segments(pm.effort, 'effort')}<span title="Demand: who asked + evidence">◔ ${rmDemand(entry)}</span>${due}${dates}${from}${people}</span></div>`;
  }

  function rmQuarters(m, entries, shown) {
    const current = currentQuarter(), group = rmGroup(), columns = ['', ...quarterChoices(), 'later'];
    const open = allItems(m, { closed: false });
    let html = `<div class="pm-rm-wrap" data-pm-keep-x="rm-board"><div class="pm-rm-board" style="--cols:${columns.length}"><div class="pm-rm-corner"></div>`;
    for (const q of columns) {
      const all = entries.filter((entry) => rmColumn(rmPm(entry)) === q), inView = shown.filter((entry) => rmColumn(rmPm(entry)) === q);
      const name = q === current ? `${shortQuarter(q)} · now` : shortQuarter(q);
      let load = `<span class="pm-rm-load"><span>${q ? 'No dates yet' : 'Drag into a quarter to plan it'}</span></span>`;
      if (isQuarter(q)) {
        const points = all.reduce((sum, entry) => sum + (EFFORT_POINTS[rmPm(entry).effort] || 0), 0), unsized = all.filter((entry) => !entry.legacy && !rmPm(entry).effort).length, cap = ui.work?.capacity?.[q];
        const control = ui.rmCapEdit === q
          ? `<form class="pm-rm-capform" data-pm-form="capacity" data-pm-quarter="${esc(q)}"><input type="number" name="points" min="1" max="1000" step="1" value="${esc(cap || '')}" aria-label="${esc(`Capacity of ${name}, in effort points`)}" placeholder="pts"><button type="submit" class="pm-rm-capok">Set</button></form>`
          : `<button type="button" class="pm-rm-cap" data-pm-rm-cap="${esc(q)}" title="Your capacity for the quarter, in effort points: low 1, medium 2, high 3, very high 5">${cap ? `${cap} pts` : 'set a capacity'}</button>`;
        load = `<span class="pm-rm-load${cap && points > cap ? ' pm-rm-over' : ''}"><span>Effort <b>${points}</b>${cap || ui.rmCapEdit === q ? ' of ' : ' pts · '}${control}</span>${cap ? `<span class="pm-rm-track"><i style="width:${Math.min(100, Math.round(points / cap * 100))}%"></i></span>` : ''}${unsized ? `<small>${esc(plural(unsized, 'work item', 'work items'))} not sized</small>` : ''}</span>`;
      }
      // Deadlines falling in this quarter for open work items planned elsewhere, or not planned.
      const elsewhere = isQuarter(q) ? open.filter((p) => p.row?.dueDay && quarterOf(p.row.dueDay) === q && rmColumn(rmPm(p)) !== q) : [];
      const warn = elsewhere.length ? `<span class="pm-rm-warn" title="${esc(elsewhere.map((p) => `${p.node.label} (${shortQuarter(plannedQuarter(rmPm(p)))})`).join('\n'))}">⚑ ${esc(plural(elsewhere.length, 'deadline', 'deadlines'))} planned elsewhere</span>` : '';
      html += `<div class="pm-rm-colhead${q === current ? ' pm-rm-now' : ''}${!q ? ' pm-rm-backlog' : ''}" data-rm-col="${esc(q)}"><span class="pm-rm-name">${esc(name)}<small>${inView.length}${inView.length !== all.length ? ` of ${all.length}` : ''}</small></span>${load}${warn}</div>`;
    }
    for (const [key, name] of rmLanes(shown)) {
      const inLane = shown.filter((entry) => rmLaneOf(entry) === key);
      html += `<div class="pm-rm-lanehead"><span>${group.head(key)}<span>${esc(name).replace(' · ', '<br>')}</span></span><small>${esc(plural(inLane.length, 'work item', 'work items'))}</small></div>`;
      for (const q of columns) {
        const cell = rmSorted(inLane.filter((entry) => rmColumn(rmPm(entry)) === q));
        html += `<div class="pm-rm-cell${q === current ? ' pm-rm-now' : ''}${!q ? ' pm-rm-backlog' : ''}" data-rm-cell="${esc(q)}|${esc(key)}">${cell.map(rmCard).join('')}</div>`;
      }
    }
    const lanes = ui.rmGroup === 'level' ? 'Drag a card to another quarter, or to another priority lane to change its level' : `Drag a card to another quarter: its lane is its ${group.name}, so it stays in it`;
    const order = rmManual() ? 'the order in a cell is your order, the one the agent follows' : ui.rmSort === 'rank' ? 'cells show your order; group by Priority to change it by hand' : `cells are sorted by ${label(RM_SORTS, ui.rmSort).toLowerCase()}: choose “Your order” and group by Priority to order by hand`;
    return `${html}</div></div><p class="pm-rm-note">${esc(lanes)}; ${esc(order)}. A card dropped in Not planned leaves the roadmap. ⚑ is the deadline, in red when the work item is planned after it. Click a capacity to change it; the effort counts every work item of the quarter, filtered or not. With the keyboard: ← → change the quarter${rmManual() ? ', ↑ ↓ the order' : ''}, Enter opens.</p>`;
  }

  /** A bar: the planned dates, or the whole quarter (dashed) when it has none yet. */
  function rmBarOf(pm) {
    const q = plannedQuarter(pm);
    if (pm.start && pm.end) return { s: pm.start, e: pm.end, dated: true };
    return isQuarter(q) ? { s: quarterStart(q), e: quarterEnd(q), dated: false } : undefined;
  }
  function rmTimeline(m, entries, shown) {
    const current = currentQuarter(), group = rmGroup(), ppd = ui.rmZoom === 'quarters' ? 2.6 : 6, today = todayIso();
    const planned = shown.filter((entry) => !entry.legacy && rmBarOf(rmPm(entry)));
    // From the current quarter (or the earliest bar, up to a year back) to three quarters ahead (or the latest bar): twelve quarters at most.
    let first = current, last = shiftQuarter(current, 3);
    for (const entry of planned) { const bar = rmBarOf(rmPm(entry)); if (quarterOf(bar.s) < first) first = quarterOf(bar.s); if (quarterOf(bar.e) > last) last = quarterOf(bar.e); }
    if (first < shiftQuarter(current, -4)) first = shiftQuarter(current, -4);
    if (last > shiftQuarter(first, 11)) last = shiftQuarter(first, 11);
    const from = quarterStart(first), to = quarterEnd(last), x = (iso) => daysBetween(from, iso) * ppd, width = (daysBetween(from, to) + 1) * ppd;
    let head = '', lines = '';
    for (let q = first; q <= last; q = shiftQuarter(q, 1)) {
      const left = x(quarterStart(q)), size = (daysBetween(quarterStart(q), quarterEnd(q)) + 1) * ppd;
      head += `<span class="pm-rm-q${q === current ? ' pm-rm-qnow' : ''}" style="left:${left}px;width:${size}px"><span class="pm-rm-stick">${esc(shortQuarter(q))}${q === current ? ' · now' : ''}</span></span>`;
      lines += `<span class="pm-rm-gl pm-rm-glq" style="left:${left}px"></span>${q === current ? `<span class="pm-rm-shade" style="left:${left}px;width:${size}px"></span>` : ''}`;
      for (let month = 0; month < 3; month += 1) {
        const day = new Date(Date.UTC(Number(q.slice(0, 4)), (Number(q.slice(6)) - 1) * 3 + month, 1)), iso = day.toISOString().slice(0, 10);
        head += `<span class="pm-rm-mo" style="left:${x(iso)}px">${esc(day.toLocaleDateString('en-GB', { month: ui.rmZoom === 'quarters' ? 'narrow' : 'short', timeZone: 'UTC' }))}</span>`;
        if (month) lines += `<span class="pm-rm-gl" style="left:${x(iso)}px"></span>`;
      }
    }
    let names = '<div class="pm-rm-tlhead"><span class="pm-caps">Work item</span></div>', rows = '';
    for (const [key, name] of rmLanes(planned)) {
      const list = rmSorted(planned.filter((entry) => rmLaneOf(entry) === key));
      if (!list.length) continue;
      names += `<div class="pm-rm-grp">${group.head(key)}<span>${esc(name)} · ${list.length}</span></div>`;
      rows += '<div class="pm-rm-grp"></div>';
      for (const entry of list) {
        const pm = rmPm(entry), bar = rmBarOf(pm), due = entry.row?.dueDay, after = rmAfterDue(entry, pm);
        const long = (daysBetween(bar.s, bar.e) + 1) * ppd, late = after && pm.end ? Math.min(daysBetween(due, pm.end) * ppd, long) : 0;
        const text = bar.dated ? entry.node.label : `${entry.node.label} · ${shortQuarter(plannedQuarter(pm))}, no dates yet`;
        names += `<div class="pm-rm-row" data-rm-row="${esc(entry.ref)}">${factSquare(entry)}<button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(entry.ref)}" title="${esc(entry.node.label)}">${esc(entry.node.label)}</button>${ui.rmGroup === 'level' ? '' : priorityIcon(pm.level)}</div>`;
        rows += `<div class="pm-rm-lane" data-rm-row="${esc(entry.ref)}"><div class="pm-rm-bar ${rmColour(entry, pm)}${bar.dated ? '' : ' pm-rm-qonly'}${late ? ' pm-rm-barlate' : ''}${ui.rmFlash === entry.ref ? ' pm-rm-flash' : ''}" data-rm-bar="${esc(entry.ref)}" data-pm-open="${esc(entry.ref)}" data-s="${bar.s}" data-e="${bar.e}" tabindex="0" role="button" aria-label="${esc(`${entry.node.label}: ${bar.dated ? `${shortDay(bar.s)} to ${shortDay(bar.e)}` : `${shortQuarter(plannedQuarter(pm))}, no dates yet`}. Drag it or stretch its edges; with the keyboard, ← → move it and Shift + ← → change its end.`)}" style="left:${x(bar.s)}px;width:${Math.max(16, long)}px;--late:${late}px"><span class="pm-rm-h pm-rm-hs" data-rm-h="l"></span><span class="pm-rm-bartext">${esc(text)}</span><span class="pm-rm-h pm-rm-he" data-rm-h="r"></span></div>${due && due >= from && due <= to ? `<span class="pm-rm-deadline" style="left:${x(due)}px" title="${esc(`Deadline ${dueText(entry.row.due)}${after ? ' · planned after it' : ''}`)}"></span>` : ''}</div>`;
      }
    }
    if (!rows) rows = '<p class="pm-quiet pm-rm-empty">Nothing planned in a quarter yet: drag a work item from below onto the timeline.</p>';
    const tray = rmSorted(shown.filter((entry) => !entry.legacy && !rmBarOf(rmPm(entry))));
    return `<div class="pm-rm-tl"><div class="pm-rm-names">${names}</div>
      <div class="pm-rm-scroll" data-rm-scroll data-pm-keep-x="rm-tl-${ui.rmZoom}"><div class="pm-rm-canvas" data-rm-canvas data-from="${from}" data-ppd="${ppd}" style="width:${width}px"><div class="pm-rm-tlhead">${head}</div>${lines}${today >= from && today <= to ? `<span class="pm-rm-today" style="left:${x(today)}px"><b>Today</b></span>` : ''}${rows}</div></div></div>
      <div class="pm-rm-tray"><p><b>Not planned or later · ${tray.length}</b> Drag one onto the timeline: it gets dates (their length from its effort) and the quarter they end in.</p>${tray.map((entry) => `<button type="button" class="pm-rm-chip" data-rm-chip="${esc(entry.ref)}" data-pm-open="${esc(entry.ref)}"><span class="pm-sq pm-sq-${esc(entry.kind)}"></span><span>${esc(entry.node.label)}</span></button>`).join('')}</div>
      <p class="pm-rm-note">Drag a bar to move it, stretch an edge to change its start or its end (by day in Months, by week in Quarters). The quarter follows the end date. A dashed bar is planned in a quarter without dates yet: drag or stretch it to give it dates. ◆ is the deadline; the part of a bar after it turns red.</p>`;
  }

  function roadmapScreen(m) {
    const entries = roadmapEntries(m), now = Date.now();
    // A move is shown at once; it is forgotten when the memory says the same (or after 20 seconds).
    for (const [ref, pending] of ui.rmPending) {
      const entry = entries.find((candidate) => candidate.ref === ref);
      const settled = entry && Object.entries(pending.change).every(([key, value]) => (key === 'quarter' ? plannedQuarter(entry.pm) ?? null : entry.pm[key] ?? null) === (value ?? null));
      if (!entry || settled || now - pending.at > 20000) ui.rmPending.delete(ref);
    }
    const shown = entries.filter((entry) => passes(entry, rmPm(entry)) && searched(entry));
    const views = `<div class="pm-rm-views" role="tablist" aria-label="Roadmap view">${[['quarters', '▦ Quarters'], ['timeline', '▤ Timeline']].map(([id, text]) => `<button type="button" class="pm-rm-view" role="tab" data-pm-rm-view="${id}" aria-selected="${ui.rmView === id}">${text}</button>`).join('')}</div>`;
    const lead = `<span class="pm-inline-field">Group by ${seg('Group by', [['level', 'Priority'], ['product', 'Product'], ['facts', 'Good to know']], ui.rmGroup, 'data-pm-rm-group')}</span>
      <label class="pm-inline-field">Sort ${select('class="pm-sel" data-vp-native data-pm-rm-sort aria-label="Sort"', RM_SORTS, ui.rmSort)}</label>
      <span class="pm-inline-field">Colour ${seg('Colour', [['priority', 'Priority'], ['facts', 'Good to know']], ui.rmColour === 'facts' ? 'facts' : 'priority', 'data-pm-rm-colour')}</span>`;
    const zoom = ui.rmView === 'timeline' ? `<span class="pm-inline-field">Zoom ${seg('Zoom', [['months', 'Months'], ['quarters', 'Quarters']], ui.rmZoom === 'quarters' ? 'quarters' : 'months', 'data-pm-rm-zoom')}</span>` : '';
    const swatch = (cls, dashed) => `<i class="pm-rm-sw ${cls}"${dashed ? ' data-dashed' : ''}></i>`;
    const colours = ui.rmColour === 'facts'
      ? `${FACTS.map(([id, text]) => `<span>${swatch(`pm-mx-${id}`)}${esc(text)}</span>`).join('')}<span>${swatch('pm-mx-none')}Nothing special</span>`
      : `${LEVEL_LIST.map(([id, text]) => `<span>${swatch(`pm-mx-${id}`)}${esc(text)}</span>`).join('')}<span>${swatch('pm-mx-none', true)}No level yet</span>`;
    const legend = `<div class="pm-rm-legend"><span class="pm-caps">Colour</span>${colours}${ui.rmView === 'timeline'
      ? `<span class="pm-caps">Bar</span><span>${swatch('pm-mx-none pm-rm-swq', true)}quarter, no dates</span><span><i class="pm-rm-dl" aria-hidden="true"></i>deadline</span>`
      : `<span class="pm-caps">Card</span><span>${segments('medium', 'effort')} effort</span><span>◔ demand</span><span>⚑ deadline</span>`}</div>`;
    const toast = ui.rmUndo ? `<div class="pm-mx-toast" role="status"><span>${esc(ui.rmUndo.text)}</span><button type="button" class="pm-mx-undo" data-pm-rm-undo>Undo</button></div>` : '';
    const sub = ui.rmView === 'timeline'
      ? 'When each work item starts and ends. Drag a bar to move it, stretch its edges to refine the dates; the quarter follows the end date.'
      : 'What you plan each quarter, against your capacity. Drag a card to another quarter or level. Grouping, sort and filters are the same in both views.';
    // As in the mockup: the view switch on the right of the title, then one toolbar for both views.
    return `<header class="pm-head"><div class="pm-rm-top"><div><h1>Roadmap</h1><p>${esc(sub)}</p></div>${views}</div>${filters('', { lead, tail: zoom })}</header>` +
      `<div class="pm-body">${ui.creating ? createForm(m) : ''}${legend}${ui.rmView === 'timeline' ? rmTimeline(m, entries, shown) : rmQuarters(m, entries, shown)}${toast}</div>`;
  }

  /** Shows a move at once, saves it (fields, then the order of the quarter) and offers to undo it. */
  let rmToastTimer;
  function rmCommit(ref, fields, reorder, undo) {
    const at = Date.now();
    ui.rmPending.set(ref, { change: { ...(ui.rmPending.get(ref)?.change || {}), ...fields, ...(reorder ? { rank: reorder.order.indexOf(ref) } : {}) }, at });
    if (reorder) reorder.order.forEach((other, rank) => { if (other !== ref) ui.rmPending.set(other, { change: { ...(ui.rmPending.get(other)?.change || {}), rank }, at }); });
    ui.rmUndo = undo; ui.rmFlash = ref; ui.rmFocus = ref; ui.mxPinned = undefined;
    win.clearTimeout(rmToastTimer);
    if (undo) rmToastTimer = win.setTimeout(() => { ui.rmUndo = undefined; root.querySelector('.pm-mx-toast')?.remove(); }, 8000);
    render(true);
    const step = reorder ? () => api('reorder', reorder) : undefined;
    whenFree(() => {
      const saved = Object.keys(fields).length ? setFields(ref, fields, step) : run('reorder', reorder);
      void saved.then(() => { if (ui.error) { ui.rmPending.clear(); ui.rmUndo = undefined; render(true); } });
    });
  }

  /** Plans a card in a board cell: its quarter, its level when grouped by priority, and its place. */
  function rmPlace(ref, column, lane, beforeRef) {
    const entries = roadmapEntries(model()), entry = entries.find((candidate) => candidate.ref === ref);
    if (!entry || entry.legacy) return;
    const pm = rmPm(entry), q = plannedQuarter(pm) || '', manual = rmManual(), change = {}, texts = [];
    let quarter = q;
    if (column !== rmColumn(pm)) quarter = column;
    // Ordered by hand in the current quarter while still planned in a past one: it joins the current one.
    else if (manual && isQuarter(column) && q !== column) quarter = column;
    if (quarter !== q) {
      change.quarter = quarter || null;
      texts.push(`${shortQuarter(q)} → ${shortQuarter(quarter)}`);
      if (pm.start && pm.end) Object.assign(change, isQuarter(quarter) ? (quarterOf(pm.end) === quarter ? {} : datesInQuarter(pm.start, pm.end, quarter)) : { start: null, end: null });
      if (!quarter) change.rank = null;
    }
    if (ui.rmGroup === 'level' && (pm.level || '') !== lane) {
      change.level = lane || null;
      texts.push(`${pm.level ? pm.level.toUpperCase() : 'no level'} → ${lane ? lane.toUpperCase() : 'no level'}`);
    }
    const target = quarter;
    const level = change.level !== undefined ? change.level || '' : pm.level || '';
    let reorder, previous;
    // A far quarter shown in Later keeps its quarter: it is only ordered once planned in later.
    if (target && (target !== 'later' || q === 'later') && (change.quarter !== undefined || change.level !== undefined || manual)) {
      const order = rmOrderWith(entries, entry, target, level, manual ? beforeRef : undefined);
      previous = rmQuarterList(entries, target).map((other) => other.ref);
      if (change.quarter !== undefined || change.level !== undefined || order.join() !== previous.join()) reorder = { quarter: target, order };
    }
    if (!Object.keys(change).length && !reorder) { render(true); return; }
    const before = Object.fromEntries(Object.keys(change).map((key) => [key, key === 'quarter' ? q || null : pm[key] ?? null]));
    // Undo: back to the old quarter at its old rank, or the old order of the same quarter.
    const sameQuarter = change.quarter === undefined && reorder;
    if (!sameQuarter && Number.isInteger(pm.rank)) before.rank = pm.rank;
    const fields = { ...change };
    if (reorder) delete fields.rank;
    rmCommit(ref, fields, reorder, { ref, before, order: sameQuarter ? { quarter: target, order: previous } : undefined, text: `${shortTitle(entry.node.label)}: ${texts.join(', ') || 'new order'}` });
  }

  /** Sets the planned dates of a work item: the quarter follows the end, and a new quarter puts it after its level. */
  function rmSetDates(ref, start, end, weeks) {
    const entries = roadmapEntries(model()), entry = entries.find((candidate) => candidate.ref === ref);
    if (!entry || entry.legacy) return;
    const pm = rmPm(entry), q = plannedQuarter(pm) || '', quarter = quarterOf(end);
    if (pm.start === start && pm.end === end) { render(true); return; }
    const before = { start: pm.start || null, end: pm.end || null, quarter: q || null };
    let reorder;
    if (quarter !== q) {
      reorder = { quarter, order: rmOrderWith(entries, entry, quarter, pm.level || '') };
      if (Number.isInteger(pm.rank)) before.rank = pm.rank;
    }
    const text = `${shortTitle(entry.node.label)}: ${shortDay(start)} → ${shortDay(end)}${weeks ? ` (${weeks} weeks from its effort)` : ''}${quarter !== q ? `, planned in ${shortQuarter(quarter)}` : ''}`;
    rmCommit(ref, { start, end, quarter }, reorder, { ref, before, text });
  }

  function rmUndo() {
    const undo = ui.rmUndo;
    if (!undo) return;
    ui.rmUndo = undefined;
    const fields = { ...undo.before };
    if (undo.order) delete fields.rank;
    if (!Object.keys(fields).length && !undo.order) { render(true); return; }
    rmCommit(undo.ref, fields, undo.order, undefined);
  }

  /** After a render: the timeline opens on the current quarter, the moved card or bar flashes and keeps the focus. */
  function rmAfterRender() {
    if (ui.view !== 'roadmap' || ui.current) return;
    const scroller = root.querySelector('[data-rm-scroll]');
    if (scroller && ui.keepX[scroller.dataset.pmKeepX] === undefined) {
      const canvas = scroller.querySelector('[data-rm-canvas]');
      scroller.scrollLeft = Math.max(0, daysBetween(canvas.dataset.from, quarterStart(currentQuarter())) * Number(canvas.dataset.ppd));
      ui.keepX[scroller.dataset.pmKeepX] = scroller.scrollLeft;
    }
    if (ui.rmFlash) { ui.rmFlash = undefined; win.setTimeout(() => root.querySelectorAll('.pm-rm-flash').forEach((el) => el.classList.remove('pm-rm-flash')), 1600); }
    if (ui.rmFocus) {
      const ref = ui.rmFocus, focused = [...root.querySelectorAll('[data-rm-ref], [data-rm-bar]')].find((el) => (el.dataset.rmRef || el.dataset.rmBar) === ref);
      if (!ui.busy) ui.rmFocus = undefined;
      focused?.focus?.({ preventScroll: true });
    }
  }

  function goalsScreen(m) {
    const main = m.ofKind('problem').map((node) => itemInfo(m, node)).filter((p) => p.pm.tracked !== false && (ui.showClosed || p.state !== 'closed'));
    const expected = main.filter((p) => hasOutcome(p.pm.outcome)), measuring = expected.filter((p) => p.state === 'measuring');
    const goals = [...m.ofKind('okr'), ...m.ofKind('kpi')].map((node) => ({ node, problems: unique(m.around(node).filter((link) => kindOf(link.node) === 'problem').map((link) => link.node)) }))
      .filter((entry) => entry.problems.length || expected.some((p) => indicatorsOf(p.pm.outcome).some((indicator) => indicator.kpi === refOf(entry.node))));
    const says = (o) => o.summary || outcomeHead(o).label;
    const figures = (o) => indicatorsOf(o).map((indicator) => `<div>${o.summary || indicatorsOf(o).length > 1 ? `${esc(indicator.label)}: ` : ''}${esc([indicator.baseline, indicator.target].filter(Boolean).join(' → ') || '—')}</div>`).join('');
    const dates = (o) => [...new Set(indicatorsOf(o).map((indicator) => indicator.measureAt).filter(Boolean))].join(', ');
    const goalRow = (p) => { const o = p.pm.outcome; return `<tr class="pm-click" data-pm-open="${esc(p.ref)}"><td><button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(p.ref)}">${esc(p.node.label)}</button></td><td>${esc(says(o))}</td><td>${figures(o) || '—'}</td><td>${esc(dates(o) || '—')}</td><td>${stateSticker(p)}</td></tr>`; };
    const goalCard = (p) => { const o = p.pm.outcome; return `<article class="pm-card pm-click" data-pm-open="${esc(p.ref)}"><div class="pm-row">${stateSticker(p)}</div><h3>${esc(p.node.label)}</h3><span class="pm-caption">${esc(says(o))}</span>${figures(o) ? `<span class="pm-caption">${figures(o)}</span>` : ''}${dates(o) ? `<span class="pm-caption">Measured ${esc(dates(o))}</span>` : ''}</article>`; };
    return head('Goals', 'The outcomes you expect from your work items, and the OKRs and KPIs they support', `<div class="pm-row">${seg('Show closed work items', [['closed', 'Closed']], ui.showClosed ? 'closed' : '', 'data-pm-toggle')}</div>`) +
      `<div class="pm-body">${measuring.length ? agent(`${plural(measuring.length, 'work item is', 'work items are')} at Follow-up with an outcome to measure: record the figures, then close.`) : ''}
      ${expected.length ? `<table class="pm-table pm-wide"><thead><tr><th>Work item</th><th>Expected outcome</th><th>Today → target</th><th>Measured</th><th>Step</th></tr></thead><tbody>${expected.map(goalRow).join('')}</tbody></table><div class="pm-narrow">${expected.map(goalCard).join('')}</div>` : '<p class="pm-quiet">No expected outcome written yet. You can add one on the page of any work item: what will change, and how you will know.</p>'}
      <p class="pm-group">OKRs and KPIs linked to work items</p>
      ${goals.length ? goals.map((entry) => `<div class="pm-line"><button type="button" class="vp-link vp-link--small pm-left" data-pm-node="${esc(entry.node.id)}">${esc(`${KIND_LABELS[kindOf(entry.node)]} · ${entry.node.label}`)}</button><span class="pm-caption">${esc(entry.problems.map((problem) => problem.label).join(', ') || 'Measured by an expected outcome')}</span></div>`).join('') : '<p class="pm-quiet">None yet. Link a work item to an OKR or a KPI from its page.</p>'}
      <span class="pm-caption">The OKRs of your mission stay in My mission; they appear here only when a work item is linked to them.</span></div>`;
  }

  function createForm(m) {
    const products = m.ofKind('product').map((node) => [refOf(node), node.label]);
    return `<form class="pm-card pm-form" data-pm-form="create"><span class="pm-label">New work item</span>
      <label class="pm-field"><span>Title</span>${input('name="label" required maxlength="300" placeholder="e.g. Labels print twice on the second printer"')}</label>
      <label class="pm-field"><span>What goes wrong, and for whom (optional)</span><textarea class="vp-textarea" name="problem" rows="3" maxlength="4000"></textarea></label>
      <div class="pm-fields">${products.length ? `<label class="pm-field"><span>Product</span>${select('name="product"', products, undefined, 'None')}</label>` : ''}
        <label class="pm-field"><span>Deadline (day or quarter)</span>${input('name="due" maxlength="10" placeholder="2027-03-31 or 2027-Q1"')}</label></div>
      <div class="pm-row">${btn('Create', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="cancel-create"')}<span class="pm-caption pm-push">Who asked, what you promised or wait on: add it on its page, when you know it.</span></div></form>`;
  }

  const plain = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  /**
   * A list to choose from, with a field that narrows it (words in any order, without accents)
   * and one button per type when it holds several. `add` offers a name nobody has yet.
   */
  function finder(key, rows, { placeholder = 'Search…', add } = {}) {
    const find = ui.find?.key === key ? ui.find : {}, kinds = [...new Set(rows.map((row) => row.kind))];
    const chips = kinds.length > 1 ? `<div class="pm-find-k" role="group" aria-label="Type">${[['', 'All'], ...kinds.map((kind) => [kind, KIND_LABELS[kind] || kind])].map(([kind, text]) => chip(text, (find.kind || '') === kind, `data-pm-find-kind="${esc(kind)}"`)).join('')}</div>` : '';
    return `<div class="pm-find" data-pm-find-box="${esc(key)}">
      <div class="vp-input-container"><input class="vp-input vp-input--small" type="search" autocomplete="off" spellcheck="false" data-pm-find aria-label="${esc(placeholder)}" placeholder="${esc(placeholder)}" value="${esc(find.text || '')}"></div>${chips}
      <div class="pm-find-l">${rows.map((row) => `<button type="button" class="pm-wi-opt" role="menuitemradio" aria-checked="${row.checked ? 'true' : 'false'}" data-pm-find-row="${esc(plain(`${row.text} ${KIND_LABELS[row.kind] || ''}`))}" data-pm-find-of="${esc(row.kind)}" ${row.attrs}>${row.lead || ''}<span>${esc(row.text)}</span>${kinds.length > 1 ? `<span class="pm-caption pm-find-t">${esc(KIND_LABELS[row.kind] || row.kind)}</span>` : ''}</button>`).join('')}</div>
      <p class="pm-wi-note" data-pm-find-none hidden></p>${add ? `<button type="button" class="pm-wi-opt" data-pm-find-add="${esc(add)}" hidden></button>` : ''}</div>`;
  }
  /** Keep the rows that match what is typed: nothing is drawn again, so the field keeps its place. */
  function narrowFinder(box) {
    const find = ui.find?.key === box.dataset.pmFindBox ? ui.find : {}, words = plain(find.text).split(/\s+/).filter(Boolean), typed = String(find.text || '').trim().replace(/\s+/g, ' ');
    const rows = [...box.querySelectorAll('[data-pm-find-row]')];
    let shown = 0;
    for (const row of rows) { const on = (!find.kind || row.dataset.pmFindOf === find.kind) && words.every((word) => row.dataset.pmFindRow.includes(word)); row.hidden = !on; if (on) shown += 1; }
    box.querySelectorAll('[data-pm-find-kind]').forEach((button) => button.setAttribute('aria-pressed', String((find.kind || '') === button.dataset.pmFindKind)));
    const none = box.querySelector('[data-pm-find-none]'), add = box.querySelector('[data-pm-find-add]');
    none.hidden = shown > 0;
    none.textContent = rows.length ? `Nothing matches “${typed}”.` : 'Nothing here yet.';
    if (add) { add.hidden = typed.length < 2 || rows.some((row) => plain(row.querySelector('span:not(.pm-wi-avatar)')?.textContent) === plain(typed)); add.textContent = `+ Add “${typed}” to your people`; }
  }

  // What each "link" menu offers, and what its field says.
  const PICKERS = {
    evidence: [['insight', 'decision', 'question', 'risk'], 'insight, decision, question or risk', 'Link it'], answers: [['problem'], 'work item', 'Make it a part of'], 'part-of': [['problem'], 'work item', 'Make it a sub-item of'],
    discovery: [['discovery'], 'study', 'Link it'], product: [['product'], 'product', 'Its product'], context: [['product', 'project', 'initiative', 'problem', 'okr', 'kpi'], 'product, project, goal or work item', 'Link it to']
  };
  function picker(kind, p) {
    // Captures attach through their own entities (curation), not graph relations.
    const m = model(), [kinds, names, title] = PICKERS[kind], linked = new Set(m.around(p.node).map((link) => link.node.id));
    const options = m.nodes.filter((node) => kinds.includes(kindOf(node)) && !linked.has(node.id) && node.id !== p.node.id && pmOf(node).state !== 'closed')
      .sort((a, b) => String(b.meta?.createdAt || '').localeCompare(String(a.meta?.createdAt || '')))
      .map((node) => ({ text: node.label, kind: kindOf(node), attrs: `data-pm-link="${kind}" data-pm-link-node="${esc(node.id)}"`, lead: kindShape(kindOf(node)) }));
    const cancel = '<button type="button" class="vp-link vp-link--small" data-pm-action="close-picker">Cancel</button>';
    if (!options.length) return `<div class="pm-row"><p class="pm-caption">Nothing to link: no free ${esc(names)}.</p>${cancel}</div>`;
    return `<div class="pm-find-card" data-pm-pick="${kind}"><div class="pm-row"><span class="pm-label">${esc(title)}</span><span class="pm-push">${cancel}</span></div>${finder(kind, options, { placeholder: `Search a ${names}…`.replace('a insight', 'an insight') })}</div>`;
  }
  /** One click on a row of a "link" menu links it. */
  function linkTo(picked, id) {
    const node = model().byId.get(id), source = node && refOf(node);
    if (!source) return;
    const pickedKind = kindOf(node);
    if (picked === 'part-of') { void run('move', { ref: ui.current, partOf: source }, (result) => { openItem(result.item); ui.notice = `It is now a sub-item of “${node.label}”.`; }); return; }
    const link = picked === 'evidence' ? { source, target: ui.current, type: 'informs' }
      : picked === 'requester' ? { source: ui.current, target: source, type: 'requested_by' }
      : picked === 'context' || picked === 'product' ? { source: ui.current, target: source, type: pickedKind === 'product' ? 'scoped_to' : ['okr', 'kpi'].includes(pickedKind) ? 'supports' : ['project', 'initiative'].includes(pickedKind) ? 'contributes_to' : 'related_to' }
      : picked === 'answers' ? { source: ui.current, target: source, type: 'addresses' }
      : { source, target: ui.current, type: 'addresses' };
    void run('link', link, () => { ui.picker = undefined; ui.pop = undefined; ui.find = undefined; });
  }

  /** The discovery a problem in discovery follows: one still running, else a concluded one with an outcome. */
  function discoveryOf(p) {
    const list = p.discoveries.map((node) => ({ node, meta: node.meta?.discovery || { phase: 'framing' } }));
    return list.find((d) => d.meta.phase !== 'concluded') || list.find((d) => d.meta.outcome) || list[0];
  }

  const setAttr = (change, ref) => `data-pm-set="${esc(JSON.stringify(change))}"${ref ? ` data-pm-ref="${esc(ref)}"` : ''}`;

  const fold = (id, title, count, body) => `<details class="pm-fold" data-pm-fold="${id}"${ui.folds.has(id) ? ' open' : ''}><summary>${esc(title)}${count !== undefined && count !== '' ? ` <span class="pm-caption">${esc(String(count))}</span>` : ''}</summary><div class="pm-fold-body">${body}</div></details>`;

  // The blocks of a work item page fold to their title and a one-line summary. The page remembers
  // which blocks are folded, for every item, until they are unfolded.
  const FOLDS_KEY = 'oneagent.product.folded';
  if (!ui.secFolded) { try { ui.secFolded = new Set(JSON.parse(win?.localStorage?.getItem(FOLDS_KEY) || '[]')); } catch { ui.secFolded = new Set(); } }
  function toggleSection(id) {
    if (ui.secFolded.has(id)) ui.secFolded.delete(id); else ui.secFolded.add(id);
    try { win?.localStorage?.setItem(FOLDS_KEY, JSON.stringify([...ui.secFolded])); } catch { /* remembered for this session only */ }
  }
  /** A block that folds: a chevron before its title; folded, only the title and its summary stay. */
  function foldable(id, html, summary = '') {
    if (!html) return html;
    const folded = ui.secFolded.has(id);
    const toggle = `<button type="button" class="pm-sec-fold" data-pm-sec-fold="${id}" aria-expanded="${!folded}" aria-label="${folded ? 'Unfold' : 'Fold'}" title="${folded ? 'Unfold' : 'Fold'}">${folded ? '▸' : '▾'}</button>`;
    return html.replace(/^(\s*)<section class="([^"]*)"/, (all, space, classes) => `${space}<section class="${classes}${folded ? ' pm-sec-folded' : ''}" data-pm-sec="${id}"`)
      .replace('<div class="pm-wi-sec-h">', () => `<div class="pm-wi-sec-h">${toggle}`)
      .replace('</h2>', () => `</h2>${folded && summary ? `<span class="pm-caption pm-sec-sum">${esc(summary)}</span>` : ''}`);
  }

  const kindShape = (kind) => `<i class="pm-wi-shape pm-wi-shape-${esc(kind)}" aria-hidden="true"></i>`;
  const askBtn = (text, place, purpose, variant = 'secondary') => `<button type="button" class="vp-button vp-button--small vp-button--${variant}" data-pm-action="ask-agent" data-pm-place="${place}"${purpose ? ` data-pm-purpose="${purpose}"` : ''}>${icon('sparkles')} ${esc(text)}</button>`;
  const askLink = (text, place, purpose) => `<button type="button" class="vp-link vp-link--small pm-wi-ask" data-pm-action="ask-agent" data-pm-place="${place}" data-pm-purpose="${purpose}">${icon('sparkles')} ${esc(text)}</button>`;

  const REREAD_KEY = 'oneagent.product.rereadHidden';
  const rereadHidden = () => { if (ui.rereadHidden === undefined) { try { ui.rereadHidden = win?.localStorage?.getItem(REREAD_KEY) === '1'; } catch { ui.rereadHidden = false; } } return ui.rereadHidden; };
  /** Every agent button shows its message first: the user edits it, then sends it to the chat. */
  function askAgent(input, place, notice) {
    ui.sent = undefined;
    void run('ask-agent', { ...input, preview: true }, (payload) => { ui.prompt = { input, place, notice, text: String(payload?.prompt || '') }; });
  }
  function promptBox(place) {
    if (ui.prompt?.place !== place) return ui.sent?.place === place ? `<div class="pm-ask-status pm-ask-ok" role="status">${icon('sparkles')} ${esc(ui.sent.text)}</div>` : '';
    const sending = ui.prompt.status === 'sending';
    return `<form class="pm-ask" data-pm-form="prompt"><div class="pm-ask-head"><b>${icon('sparkles')} Message to the agent</b><span class="pm-caption">Edit it, then send it to the chat.</span></div>
      <textarea class="vp-textarea" name="text" rows="6" maxlength="8000" aria-label="Message to the agent">${esc(ui.prompt.text)}</textarea>
      <div class="pm-row">${btn(sending ? 'Sending…' : 'Send to the chat', '', `type="submit"${sending ? ' disabled' : ''}`)}${btn('Copy', 'secondary', 'data-pm-action="copy-prompt"')}${btn('Cancel', 'tertiary', 'data-pm-action="cancel-prompt"')}<span class="pm-caption pm-push">The agent proposes, you decide.</span></div>
      ${ui.prompt.status === 'failed' ? `<div class="pm-ask-status pm-ask-ko" role="alert">${esc(ui.prompt.error || 'The chat did not take the message.')}</div>` : ''}</form>`;
  }

  const subItems = (p) => p.parts || [];
  const runningStudy = (p) => p.discoveries.find((node) => (node.meta?.discovery?.phase || 'framing') !== 'concluded');
  /** Where a step is: done, in progress, to do, or behind it with nothing in it. Several can be in progress. */
  function stepState(p, id) {
    if (p.done.includes(id)) return 'done';
    if ((p.row?.doing || []).includes(id) || p.step?.id === id) return 'doing';
    return p.trail.includes(id) && !p.pm.progress?.[id] ? 'skipped' : 'todo';
  }
  const STEP_STATES = { done: 'done', doing: 'in progress', todo: 'to do', skipped: 'behind it, empty' };
  /** Its own steps on a line, each with where it is: a click says done or not done, a right-click opens its menu. "Change the steps" shows them all. */
  function timeline(p) {
    const closed = p.state === 'closed', edit = !closed && ui.wEdit === p.ref;
    const dot = (node) => {
      const filled = p.done.includes(node.id), on = p.steps.includes(node.id), state = closed ? 'done' : stepState(p, node.id), now = !closed && p.step?.id === node.id;
      const cls = `pm-w-t${state === 'done' ? ' pm-w-t-done' : state === 'doing' ? ' pm-w-t-doing' : state === 'skipped' ? ' pm-w-t-skip' : ''}${edit ? on ? ' pm-w-t-on' : ' pm-w-t-off' : ''}`;
      const name = `<span>${esc(node.label)}</span>`;
      if (edit && filled) return `<button type="button" class="${cls}" disabled title="It is filled in: it stays"><i></i>${name}</button>`;
      if (edit) return `<button type="button" class="${cls}" role="checkbox" aria-checked="${on}" data-pm-w-toggle="${node.id}" title="${esc(node.description || '')}"><i></i>${name}</button>`;
      const open = ui.pop === `step:${node.id}`, tip = `${node.label}: ${STEP_STATES[state]}.${closed ? '' : ` Click: ${state === 'done' ? 'not done' : 'done'}. Right-click: to do, in progress or done.`}`;
      return `<button type="button" class="${cls}"${now ? ' aria-current="step"' : ''}${closed ? ' disabled' : ` data-pm-w-click="${node.id}" aria-haspopup="menu" aria-expanded="${open}"`} title="${esc(tip)}"><i></i>${name}<small>${esc(stepSays(p, node.id, state))}</small></button>`;
    };
    const end = edit ? '' : `<button type="button" class="pm-w-t${closed ? ' pm-w-t-done' : ''}"${closed ? ' disabled' : ' data-pm-picker="close" title="Close it"'}><i></i><span>Closed</span><small>&nbsp;</small></button>`;
    return `<div class="pm-w-tl" role="group" aria-label="${edit ? 'Steps it needs' : 'Where it is'}">${allSteps().filter((node) => edit || p.steps.includes(node.id)).map(dot).join('')}${end}</div>`;
  }
  /** Under each name, in two words: what is done, or what is left. */
  function stepSays(p, id, state) {
    const said = p.pm.progress?.[id];
    if (state === 'skipped') return 'skipped';
    const q = plannedQuarter(p.pm), subs = subItems(p), delivered = subs.filter((node) => pmOf(node).state === 'closed').length, decides = subs.length || p.kind === 'feature';
    if (id === 'delivery' && subs.length && state !== 'done') return `${delivered} of ${subs.length}`;
    if (said === 'doing') return 'in progress';
    if (said === 'todo') return 'to do';
    if (state === 'done') return { problem: 'defined', study: 'concluded', solution: decides ? 'decided' : 'written', plan: q ? quarterName(q) : 'done', spec: p.pm.spec ? 'linked' : 'done', delivery: 'delivered', follow_up: 'done' }[id] || 'done';
    if (state === 'todo') return 'to do';
    return { problem: 'to define', study: runningStudy(p) ? 'under way' : 'to do', solution: decides ? 'to decide' : 'to write', plan: q === 'later' ? 'later' : 'to plan', spec: 'to link', delivery: p.facts.waitingOn && p.steps.length === 1 ? 'to receive' : p.pm.started ? 'under way' : 'to deliver', follow_up: toAnswer(p) ? 'to answer' : 'to do' }[id] || '';
  }
  function whereItIs(m, p) {
    const closed = p.state === 'closed', edit = !closed && ui.wEdit === p.ref;
    const line = closed ? `<span><b>Closed · ${esc(label(CLOSURES, p.pm.closure) || 'done')}</b>${p.pm.closeNote ? ` · ${esc(p.pm.closeNote)}` : ''}</span><button type="button" class="vp-link vp-link--small pm-w-change" data-pm-w-reopen>Reopen</button>`
      : edit ? '<span class="pm-caption">Click a step to add it or leave it out. What is done stays.</span><button type="button" class="vp-link vp-link--small pm-w-change" data-pm-w-edit>Finished</button>' : '';
    const menu = !closed && !edit && String(ui.pop || '').startsWith('step:') ? stepMenu(p, ui.pop.slice(5)) : '';
    return `<section class="pm-w-where" aria-label="Where it is">${timeline(p)}${menu}${line ? `<div class="pm-row pm-w-tl-foot">${line}</div>` : ''}
      ${!closed && subItems(p).length && p.step?.id === 'delivery' ? solvingBar(p) : ''}
      ${ui.picker === 'spec' && !closed && !p.pm.spec ? specForm(p) : ''}
      ${ui.picker === 'close' && !closed ? closeCard() : ''}${promptBox('now')}</section>`;
  }
  /** What a step holds, in a few words, whatever the user said about it. */
  function stepHolds(p, id) {
    const subs = subItems(p), q = plannedQuarter(p.pm), delivered = subs.filter((node) => pmOf(node).state === 'closed').length;
    if (id === 'problem') return p.kind === 'feature' ? 'Its problem is on its main item.' : String(p.node.meta?.description || '').trim() ? 'A problem is written.' : 'No problem written yet.';
    if (id === 'study') return runningStudy(p) ? 'A study is under way.' : p.discoveries.length ? 'Its study is concluded.' : 'No study.';
    if (id === 'solution') {
      if (p.kind === 'feature') return p.pm.choice === 'go' ? 'Decided with its main item: go.' : 'Not decided in its main item yet.';
      if (subs.length) return p.pm.decision?.at ? `Decided for its sub-items on ${day(p.pm.decision.at)}.` : 'Its sub-items are not decided yet.';
      return String(p.pm.why || '').trim() ? 'A solution is written.' : 'No solution written yet.';
    }
    if (id === 'plan') return q && q !== 'later' ? `Planned for ${quarterName(q)}.` : 'No quarter yet.';
    if (id === 'spec') return p.pm.spec ? 'Its spec is linked.' : 'No spec linked yet.';
    if (id === 'delivery') return subs.length ? `${delivered} of ${subs.length} sub-items delivered.` : p.pm.delivered ? `Delivered on ${day(p.pm.delivered)}.` : 'Not delivered yet.';
    return 'Nothing in it says it is done: you say it.';
  }
  const stateMark = (state) => `<i class="pm-w-s pm-w-s-${state}" aria-hidden="true"></i>`;
  /** A step right-clicked in the timeline: what it holds, where it is, and what can be done there. */
  function stepMenu(p, id) {
    const node = allSteps().find((candidate) => candidate.id === id);
    if (!node || !p.steps.includes(id)) return '';
    const state = stepState(p, id), said = p.pm.progress?.[id], set = (word) => `data-pm-w-set="${id}" data-pm-w-v="${word}"`;
    const item = (text, attrs, caption = '') => `<button type="button" class="pm-wi-opt${caption ? ' pm-w-two' : ''}" role="menuitem" ${attrs}><span>${esc(text)}</span>${caption ? `<small class="pm-caption">${esc(caption)}</small>` : ''}</button>`;
    const received = id === 'delivery' && p.facts.waitingOn && p.steps.length === 1, study = id === 'study' && runningStudy(p);
    const extra = [
      id === 'spec' && !p.pm.spec ? item('Link the spec…', 'data-pm-picker="spec"') : '',
      study ? item(`Open “${study.label}”`, `data-pm-study-open="${esc(refOf(study))}" data-pm-w-go="Studies"`) : '',
      id === 'follow_up' && toAnswer(p) ? item('Answered', setAttr({ answer: 'as_asked' })) + item('Draft the answer', 'data-pm-action="ask-agent" data-pm-place="now" data-pm-purpose="answers"') : ''].join('');
    const back = said || (p.row?.pinned && p.step?.id === id) ? item('Back to automatic', `data-pm-w-set="${id}" data-pm-w-v=""`, 'Read from what it holds') : '';
    const out = state !== 'done' && !said && !(p.row?.doing || []).includes(id) && p.step?.id !== id && p.steps.length > 1 ? item('Leave this step out', `data-pm-w-toggle="${id}"`) : '';
    return `<div class="pm-wi-menu pm-w-menu" role="menu" data-pm-popover data-pm-w-menu="${id}" aria-label="${esc(node.label)} step"><div class="pm-w-menu-h"><b>${esc(node.label)}</b><span class="pm-caption">${esc(stepHolds(p, id))}</span></div>
      ${opt('To do', state === 'todo' || state === 'skipped', set('todo'), stateMark('todo'))}${opt('In progress', state === 'doing', set('doing'), stateMark('doing'))}${opt(received ? 'Received' : 'Done', state === 'done', set('done'), stateMark('done'))}
      ${extra ? `<hr>${extra}` : ''}<hr>${back}${out}${item('Change the steps…', 'data-pm-w-edit')}</div>`;
  }
  /** The menu of a step opens under it. */
  function placeStepMenu() {
    const menu = root.querySelector('[data-pm-w-menu]'), dot = menu && root.querySelector(`[data-pm-w-click="${menu.dataset.pmWMenu}"]`), where = menu?.closest('.pm-w-where');
    if (!dot || !where) return;
    const box = where.getBoundingClientRect(), at = dot.getBoundingClientRect(), width = menu.offsetWidth || 240;
    menu.style.top = `${Math.round(at.bottom - box.top + 4)}px`;
    menu.style.left = `${Math.round(Math.max(0, Math.min(at.left - box.left + at.width / 2 - width / 2, box.width - width)))}px`;
  }
  const specForm = (p) => `<form class="pm-row pm-grow" data-pm-form="spec">${input('name="spec" type="url" class="vp-input vp-input--small pm-grow" maxlength="2000" placeholder="https://… the spec, the brief or the ticket" aria-label="Link to the spec"', p.pm.spec || '')}${btn('Save', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</form>`;
  function closeCard() {
    const how = ui.wHow || 'solved';
    return `<div class="pm-card pm-form pm-w-close"><div class="pm-row">${CLOSURES.map(([id, text]) => `<button type="button" class="vp-chip vp-chip--small" aria-pressed="${how === id}" data-pm-w-how="${id}">${esc(text)}</button>`).join('')}</div>
      <label class="pm-field"><span>${how === 'solved' ? 'What was done, in one line (optional)' : 'Why, in one line (optional)'}</span>${input('data-pm-w-note maxlength="300"', ui.wNote || '')}</label>
      <div class="pm-row">${btn('Close it', '', 'data-pm-w-close')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</div></div>`;
  }

  /** What it is about: as it was said, who asked, where it comes from, why. */
  function aboutSection(p, m) {
    const text = String(p.node.meta?.description || '');
    const first = [...p.evidence].sort((a, b) => String(a.meta?.createdAt || '').localeCompare(String(b.meta?.createdAt || '')))[0];
    const openAttr = (node) => WORK_KINDS.has(kindOf(node)) ? `data-pm-open="${esc(refOf(node))}"` : `data-pm-node="${esc(node.id)}"`;
    const concerns = (p.row?.otherProducts || []).map((product) => product.label), words = theirWords(p), wordsKey = `${p.ref}:words`, wordsOpen = ui.textOpen.has(wordsKey);
    const facts = [
      first && kindOf(first) !== 'capture' ? `<span class="pm-wi-fact"><span class="pm-caption">From</span><button type="button" class="vp-link vp-link--small pm-left" ${openAttr(first)}>${esc(first.label)}</button>${first.meta?.createdAt ? `<span class="pm-caption">${esc(day(first.meta.createdAt))}</span>` : ''}</span>` : '',
      words.length ? `<button type="button" class="pm-wi-fact pm-wi-fact-b" data-pm-said="${esc(wordsKey)}" aria-expanded="${wordsOpen}"><span class="pm-caption">Their words</span>${esc([...new Set(words.flatMap((entry) => (entry.who || []).map((ref) => m?.byRef.get(ref)?.label || '')))].filter(Boolean).join(', ') || plural(words.length, 'request', 'requests'))}<span class="pm-wi-caret" aria-hidden="true">${wordsOpen ? '▴' : '▾'}</span></button>` : '',
      concerns.length ? `<span class="pm-wi-fact"><span class="pm-caption">Also concerns</span>${esc(concerns.join(', '))}</span>` : ''].filter(Boolean).join('');
    const sub = p.kind === 'feature', title = sub ? 'Solution' : 'Problem';
    return `<section class="pm-wi-about" aria-label="${esc(title)}"><span class="pm-caps pm-w-part">${esc(title)}</span>
      ${sub ? textZone(p, 'solution', { cls: 'pm-said', lines: 5, empty: 'No solution yet. Write what you will do.' }) : textZone(p, 'problem', { cls: 'pm-said', lines: 5 })}
      ${facts ? `<div class="pm-wi-facts">${facts}</div>` : ''}${wordsOpen && words.length ? wordsList(m, words) : ''}
      ${sub ? '' : `<div class="pm-wi-text"><span class="pm-caps pm-w-part">Solution</span>
      ${textZone(p, 'solution', { lines: 10, actions: p.pm.why ? '' : askLink('let the agent propose it', 'about', 'why') })}</div>`}
      ${!sub && (p.pm.impact || ui.show === 'impact') ? `<div class="pm-wi-text"><span class="pm-caps pm-w-part">Impact</span>
      ${textZone(p, 'impact', { lines: 5 })}</div>` : ''}${promptBox('about')}</section>`;
  }

  /** The texts of an item: what each one is called, where the memory keeps it, how long it can be, and what it says when it is empty. */
  const TEXTS = {
    title: { name: 'Title', path: () => ['label'], change: (text) => ({ label: text }), max: 300 },
    problem: { name: 'Problem', path: () => ['meta', 'description'], change: (text) => ({ problem: text || null }), max: 20000, empty: 'Nothing written yet. Write what goes wrong, and for whom.' },
    solution: { name: 'Solution', path: (ref) => ref.startsWith('feature:') ? ['meta', 'description'] : ['meta', 'pm', 'why'], change: (text) => ({ solution: text || null }), max: 20000, empty: 'No solution yet. Write what you will do about it.' },
    part: { name: 'Its part of the outcome', path: () => ['meta', 'pm', 'why'], change: (text) => ({ why: text || null }), max: 20000, empty: 'Not written yet. Write what it changes in the expected outcome.' },
    impact: { name: 'Impact', path: () => ['meta', 'pm', 'impact'], change: (text) => ({ impact: text || null }), max: 4000, empty: 'Not written yet. Write what it costs, for whom, with figures.' }
  };
  const readAt = (node, path) => path.reduce((value, key) => value?.[key], node);
  /** A button that leads to a text of the page and starts writing it. "show" opens the block it is in, when nothing is written there yet. */
  const toWrite = (ref, name, show = '') => `data-pm-write="${esc(`${ref}|${name}`)}"${show ? ` data-pm-show="${show}"` : ''}`;
  /** One zone of the page that is read and written in place. Its id names what it writes: "ref|name", and where when it shows twice. */
  function zone(id, options) {
    const lost = failed.get(id);
    return texts.html(id, { ...options, failed: lost, drop: () => failed.delete(id), save: (text) => {
      failed.delete(id);
      if (options.max && text.length > options.max) { failed.set(id, { text, message: `${options.max} characters at most, this one has ${text.length}.` }); return; }
      options.save(text);
    } });
  }
  function textZone(p, name, options = {}) {
    const text = TEXTS[name], path = text.path(p.ref), { at = '', ...rest } = options, id = `${p.ref}|${name}${at}`;
    return zone(id, { value: readAt(p.node, path), name: text.name, empty: text.empty, max: text.max, ...rest, save: (value) => saveWritten({ id, text: value, ref: p.ref, path, value: value || undefined, operation: 'set-fields', change: text.change(value) }) });
  }
  // Texts are saved one after the other, without stopping the page.
  let textSaves = Promise.resolve(), savingTexts = 0;
  /** Saves what was written in a zone. If it cannot be saved, the zone keeps the text and says why. */
  function saveWritten({ id, text, ref, path, value, operation, change }) {
    const key = `${ref}|${path.join('.')}`, entry = { ref, path, value };
    written.set(key, entry);
    savingTexts += 1;
    // Written again before its turn came: only the last one is sent.
    let sent = false;
    const job = textSaves.then(() => { if (written.get(key) !== entry) return undefined; sent = true; return api(operation, { ref, change }); });
    textSaves = job.then(() => undefined, () => undefined);
    void job.then(() => { entry.saved = true; savingTexts -= 1; if (sent) void loadWork(); }, (error) => {
      savingTexts -= 1;
      if (written.get(key) === entry) written.delete(key);
      failed.set(id, { text, message: error.message || String(error) });
      // The text is kept in its zone, when the page still shows it.
      if (!texts.has(id)) ui.error = `What you wrote was not saved (${error.message || error}). It is kept on its work item.`;
      render();
    });
  }

  /**
   * The expected outcome of a problem: what will change, in free text, as many indicators as needed
   * (today, target, when, measured), and what must not get worse. A solution shows its problem's
   * outcome and its own part; other items show an outcome only when they already have one.
   */
  function outcomeSection(m, p) {
    if (p.kind === 'feature') return '';
    const o = p.pm.outcome || {}, some = Boolean(o.summary || indicatorsOf(o).length);
    const body = `<div class="pm-oc">${outcomeZones(p.ref, o, { zone, draft: ui.newIndicator?.ref === p.ref ? ui.newIndicator : undefined, measuring: p.state === 'measuring', kpiName: (ref) => m.byRef.get(ref)?.label || ref,
      save: (next, id, text) => saveWritten({ id, text, ref: p.ref, path: ['meta', 'pm', 'outcome'], value: next, operation: 'set-fields', change: { outcome: outcomeChange(next) } }),
      current: () => model().byRef.get(p.ref)?.meta?.pm?.outcome, keep: (draft) => { ui.newIndicator = draft ? { ref: p.ref, ...draft } : undefined; } })}</div>
      <div class="pm-row"><button type="button" class="vp-link vp-link--small" data-pm-indicator-add>+ Add an indicator</button>${askLink(some ? 'let the agent revise it' : 'let the agent propose it', 'outcome', 'outcome')}${outcomeKpi(m, o)}</div>`;
    return `<section class="pm-wi-outcome" aria-label="Expected outcome"><div class="pm-wi-sec-h"><h2>Expected outcome</h2></div>${body}${promptBox('outcome')}</section>`;
  }
  /** The KPI the first indicator feeds, when the memory has KPIs. */
  function outcomeKpi(m, o) {
    const kpis = m.ofKind('kpi').map((kpi) => [refOf(kpi), kpi.label]), first = indicatorsOf(o)[0];
    return kpis.length && first ? `<label class="pm-oc-kpi pm-push"><span class="pm-caption">KPI the first indicator feeds</span>${select('data-pm-oc-kpi', kpis, first.kpi, 'None')}</label>` : '';
  }
  /** An outcome as the memory takes it: whole, the older single indicator emptied. */
  const outcomeChange = (o) => ({ summary: o.summary || null, indicators: o.indicators?.length ? o.indicators : null, guardrails: o.guardrails?.length ? o.guardrails : null, label: null, kpi: null, baseline: null, target: null, measureAt: null });
  /**
   * An expected outcome written in place: its text, each cell of its indicators, and what must not get
   * worse. A new indicator is kept aside until it has a name.
   */
  function outcomeZones(ref, o, { zone, draft, measuring = false, kpiName = (kpi) => kpi, save, current, keep }) {
    const list = indicatorsOf(o), rows = draft ? [...list, draft] : list, measured = measuring || list.some((indicator) => indicator.measured);
    const now = () => { const value = current() || {}; return { summary: value.summary, indicators: indicatorsOf(value).map((indicator) => ({ ...indicator })), guardrails: value.guardrails }; };
    const columns = [['label', 'Indicator', 'What you will measure'], ['baseline', 'Today', '—'], ['target', 'Target', '—'], ['measureAt', 'When', '—'], ...(measured ? [['measured', 'Measured', '—']] : [])];
    const cell = (indicator, index, [field, name, empty]) => {
      const id = `${ref}|outcome|${index}|${field}`;
      return zone(id, { line: true, bare: true, tag: field === 'label' ? 'b' : 'span', value: indicator[field], name: `${name}${indicator.label ? ` of ${indicator.label}` : ''}`, empty, max: 2000, required: field === 'label' && index < list.length, save: (text) => {
        const next = now(), row = next.indicators[index] || { ...(draft || {}) };
        delete row.ref;
        if (text) row[field] = text; else delete row[field];
        if (!row.label) { draft = row; keep(row); return; }
        next.indicators[index] = row;
        if (index >= list.length) keep(undefined);
        save(next, id, text);
      } });
    };
    const table = rows.length ? `<div class="pm-dec-wrap"><table class="pm-dec-t pm-oc-t"><thead><tr>${columns.map(([, name]) => `<th>${name}</th>`).join('')}<th aria-label="Remove"></th></tr></thead><tbody>${rows.map((indicator, index) => `<tr>${columns.map((column) => `<td>${cell(indicator, index, column)}${column[0] === 'label' && indicator.kpi ? `<span class="pm-caption">KPI ${esc(kpiName(indicator.kpi))}</span>` : ''}</td>`).join('')}<td class="pm-oc-x"><button type="button" class="vp-icon-button vp-icon-button--small vp-icon-button--tertiary" data-pm-indicator-remove="${index}" aria-label="Remove ${esc(indicator.label || 'this indicator')}">✕</button></td></tr>`).join('')}</tbody></table></div>` : '';
    const id = `${ref}|outcome|summary`, worse = `${ref}|outcome|guardrails`;
    return `${zone(id, { value: o.summary, name: 'What will change once it is solved', empty: 'What will change once it is solved, and how will you know?', max: 8000, save: (text) => save({ ...now(), summary: text || undefined }, id, text) })}${table}
      <div class="pm-oc-worse"><b class="pm-caption">Must not get worse:</b>${zone(worse, { line: true, bare: true, tag: 'span', value: (o.guardrails || []).join(' · '), name: 'What must not get worse', empty: 'nothing set', max: 4000, save: (text) => { const guardrails = text.split(/\s*[·;]\s*/).filter(Boolean); save({ ...now(), guardrails: guardrails.length ? guardrails : undefined }, worse, text); } })}</div>`;
  }
  function outcomeView(m, o, measuring) {
    const list = indicatorsOf(o), measured = measuring || list.some((indicator) => indicator.measured);
    const table = list.length ? `<div class="pm-dec-wrap"><table class="pm-dec-t pm-oc-t"><thead><tr><th>Indicator</th><th>Today</th><th>Target</th><th>When</th>${measured ? '<th>Measured</th>' : ''}</tr></thead><tbody>${list.map((indicator) => `<tr><td><b>${esc(indicator.label)}</b>${indicator.kpi ? `<span class="pm-caption"> · KPI ${esc(m.byRef.get(indicator.kpi)?.label || indicator.kpi)}</span>` : ''}</td><td>${esc(indicator.baseline || '—')}</td><td>${esc(indicator.target || '—')}</td><td>${esc(indicator.measureAt || '—')}</td>${measured ? `<td>${esc(indicator.measured || '—')}</td>` : ''}</tr>`).join('')}</tbody></table></div>` : '';
    return `${o.summary ? `<div class="pm-oc-s pm-md">${textHtml(o.summary)}</div>` : ''}${table}${o.guardrails?.length ? `<span class="pm-caption"><b>Must not get worse:</b> ${esc(o.guardrails.join(' · '))}</span>` : ''}`;
  }
  const answersSummary = (p) => p.problems.length ? [...p.problems.map((node) => node.label), p.pm.why ? '' : 'its part not written yet'].filter(Boolean).join(' · ') : 'nothing yet';

  /**
   * What a sub-item is a part of: a summary of its main item, read from there (edited there), and the
   * one thing written here, its part of the expected outcome. Alone, it is linked to one, or made an
   * item of its own.
   */
  function answersSection(m, p) {
    if (p.kind !== 'feature') return '';
    // Its part of the outcome, once one is expected from the main item.
    const expects = Boolean(p.pm.why) || p.problems.some((node) => { const o = pmOf(node).outcome; return Boolean(o && (o.summary || indicatorsOf(o).length)); });
    const part = !expects ? '' : `<div class="pm-wi-why"><b>Its part of the outcome</b>${textZone(p, 'part', { lines: 8, actions: p.pm.why ? '' : askLink('let the agent propose it', 'answers', 'part') })}</div>`;
    const linking = ui.picker === 'answers' ? picker('answers', p) : '';
    if (!p.problems.length) {
      return `<section class="pm-wi-sec" aria-label="Part of"><div class="pm-wi-sec-h"><h2>Part of</h2></div>
        <div class="pm-ans-empty"><p><b>Nothing yet.</b> A sub-item is a part of a work item: its problem and its follow-up are on that item.</p>
          <div class="pm-row">${ui.picker === 'answers' ? '' : btn('Link its work item', '', 'data-pm-picker="answers"')}${btn('Make it a work item of its own', 'secondary', 'data-pm-w-alone')}${askLink('let the agent find it', 'answers', 'parent')}</div>
          ${linking}${p.pm.why ? part : ''}</div>${promptBox('answers')}</section>`;
    }
    const card = (node) => {
      const ref = refOf(node), info = itemInfo(m, node), pm = info.pm, others = subItems(info).filter((other) => other.id !== p.node.id);
      const text = (value, part) => foldedText(`${ref}:${part}`, value, { lines: 4, cls: 'pm-ans-v' });
      const rows = [...(node.meta?.description ? [['Problem', text(node.meta.description, 'problem')]] : []), ...(pm.impact ? [['Impact', text(pm.impact, 'impact')]] : []), ...(hasOutcome(pm.outcome) ? [['Expected outcome', `<div>${outcomeView(m, pm.outcome, false)}</div>`]] : [])];
      return `<article class="pm-ans"><div class="pm-ans-h">${factSquare(info)}<span class="pm-ans-k">Work item · ${esc(info.state === 'closed' ? 'Closed' : info.step?.label || 'Open')}</span>${info.discoveries.length ? `<span class="pm-caption">· ${esc(plural(info.discoveries.length, 'study', 'studies'))}</span>` : ''}<span class="pm-push">${btn('Open it →', 'tertiary', `data-pm-open="${esc(ref)}"`)}</span></div>
        <div class="pm-ans-t">${esc(node.label)}</div>
        ${rows.length ? `<div class="pm-ans-rows">${rows.map(([name, value]) => `<div class="pm-ans-r"><span class="pm-caption">${esc(name)}</span><div>${value}</div></div>`).join('')}</div>` : ''}
        ${others.length ? `<div class="pm-ans-also"><span class="pm-caption">Its other sub-items:</span>${others.map((other) => `<button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(refOf(other))}">${esc(other.label)}</button>`).join(', ')}</div>` : ''}</article>`;
    };
    return `<section class="pm-wi-sec" aria-label="Part of"><div class="pm-wi-sec-h"><h2>Part of</h2><span class="pm-caption">read from the main item: you edit it there</span><span class="pm-push">${ui.picker === 'answers' ? '' : '<button type="button" class="vp-link vp-link--small" data-pm-picker="answers">+ Link another</button>'}</span></div>
      ${linking}${p.problems.map(card).join('')}${p.projects.length ? `<div class="pm-ans-also"><span class="pm-caption">Part of the project</span>${p.projects.map((project) => `<span class="pm-ans-chip">${kindShape(kindOf(project))}${esc(project.label)}</span>`).join('')}</div>` : ''}${part ? `<div class="pm-ans-mine">${part}</div>` : ''}${promptBox('answers')}</section>`;
  }

  /** How it got here: its evidence by date, and when it was added. */
  // Collect: the agent fetches documents about this item from the user's tools (meetings,
  // mail, chat, drive), only what is new since the last collection, and shows its list in the
  // chat before importing anything. What to look for and the date of each source are kept.
  const COLLECT_SOURCES = [['meetings', 'Meetings', 'calendar', 'Meetings (Gemini notes)'], ['mail', 'Mail', 'mail', 'Mail'], ['chat', 'Chat', 'message', 'Chat'], ['drive', 'Drive', 'file', 'Drive']];
  const ORIGIN_KINDS = { meeting: ['Meeting', 'calendar'], mail: ['Mail thread', 'mail'], chat: ['Chat', 'message'], document: ['Document', 'file'] };
  const COLLECT_STALE_MS = 6 * 3600e3, COLLECT_WINDOW_DAYS = 30;
  const collectOf = (ref) => (getState().collections?.subjects || {})[ref] || { lastAt: {}, runs: [] };
  const latest = (dates) => dates.filter(Boolean).sort().pop();
  const isoDay = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const colDay = (iso) => { const d = iso ? new Date(iso) : undefined; return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''; };
  const agoText = (iso) => { const days = Math.floor((Date.now() - Date.parse(iso)) / 864e5); return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`; };
  const windowStart = () => new Date(Date.now() - COLLECT_WINDOW_DAYS * 864e5);

  function collectDefaults(p) {
    const state = collectOf(p.ref), searched = Object.keys(state.lastAt || {}).filter((source) => state.lastAt[source]);
    const never = !searched.length && !(state.runs || []).length;
    const added = p.node.meta?.createdAt && Date.parse(p.node.meta.createdAt) > Date.now() - 60 * 864e5;
    return {
      ref: p.ref,
      since: never ? (added ? 'added' : '30') : 'last',
      date: isoDay(windowStart()),
      sources: Object.fromEntries(COLLECT_SOURCES.map(([id]) => [id, never || !searched.length ? id !== 'drive' : searched.includes(id)])),
      lookFor: state.lookFor || '',
      message: false
    };
  }
  /** From when each chosen source is searched, as YYYY-MM-DD. */
  function collectStarts(p, collect) {
    const state = collectOf(p.ref);
    return COLLECT_SOURCES.filter(([id]) => collect.sources[id]).map(([id, , , long]) => {
      const last = state.lastAt?.[id];
      const start = collect.since === 'last' ? (last ? last.slice(0, 10) : isoDay(windowStart()))
        : collect.since === 'added' ? String(p.node.meta?.createdAt || '').slice(0, 10)
        : collect.since === '30' ? isoDay(windowStart()) : collect.date;
      return { id, long, start, never: collect.since === 'last' && !last };
    });
  }
  function collectMessage(p, collect) {
    const starts = collectStarts(p, collect);
    const byStart = new Map();
    for (const entry of starts) { const key = entry.start + (entry.never ? ' (never searched before)' : ''); if (!byStart.has(key)) byStart.set(key, []); byStart.get(key).push(entry.long); }
    const when = [...byStart.entries()].map(([start, names]) => `${names.join(', ')} after ${start}`).join('; ');
    return `Collect evidence for the OneAgent work item “${p.node.label}” (${p.ref}).\n` +
      `Search ${when}.\n` +
      (collect.lookFor.trim() ? `Look for: ${collect.lookFor.trim()}\n` : '') +
      `Follow the OneAgent Collect rules: start with oneagent_collect_status for ${p.ref}, search only after these dates and with the people, spaces and words given, read titles first and open only what looks related, keep every document that brings something new about this item and nothing else, and show me what you would import (with why) and what you left out (by reason) before importing anything. Then import, analyse and record the collection.`;
  }
  function collectChip(attrs, pressed, inner) {
    return `<button type="button" class="vp-chip vp-chip--small pm-col-chip" aria-pressed="${pressed ? 'true' : 'false'}" ${attrs}>${inner}</button>`;
  }
  function collectPanel(p) {
    const collect = ui.collect, state = collectOf(p.ref);
    const never = !Object.values(state.lastAt || {}).some(Boolean) && !(state.runs || []).length;
    const last = latest(Object.values(state.lastAt || {}));
    const sinceOptions = [
      ...(never ? (p.node.meta?.createdAt ? [['added', `Since it was added · ${colDay(p.node.meta.createdAt)}`]] : []) : [['last', `Last collection · ${colDay(last)}`]]),
      ['30', `${COLLECT_WINDOW_DAYS} days`], ['date', 'Pick a date']
    ];
    const sinceNote = collect.since === 'last' ? `Only what arrived after the last collection is searched: older mail and chats are not read again.`
      : collect.since === 'added' ? 'First collection: from the day the item was added.'
      : collect.since === '30' ? `The last ${COLLECT_WINDOW_DAYS} days, even what was already looked at; documents already imported are still skipped.` : 'From the date you pick.';
    const sources = COLLECT_SOURCES.map(([id, text, glyph]) => {
      const lastAt = state.lastAt?.[id];
      const since = collect.since !== 'last' || !collect.sources[id] ? '' : lastAt ? ` · since ${colDay(lastAt)}` : ` · new: ${COLLECT_WINDOW_DAYS} days`;
      return collectChip(`data-pm-collect-src="${id}"`, collect.sources[id], `<span class="pm-col-src pm-col-${id}">${icon(glyph)}</span>${esc(text)}${since ? `<span class="pm-col-since">${esc(since)}</span>` : ''}`);
    }).join('');
    const fresh = COLLECT_SOURCES.filter(([id]) => collect.sources[id] && !state.lastAt?.[id]).map(([, text]) => text);
    const chosen = COLLECT_SOURCES.filter(([id]) => collect.sources[id]);
    const starts = chosen.length ? collectStarts(p, collect).map((entry) => Date.parse(entry.start)).filter((time) => !Number.isNaN(time)) : [];
    const span = starts.length ? Math.max(1, Math.ceil((Date.now() - Math.min(...starts)) / 864e5)) : 0;
    const text = collect.text ?? collectMessage(p, collect);
    return `<div class="pm-col" data-pm-collect-panel>
      <div class="pm-col-h"><div><b>${icon('sparkles')} Collect evidence for this item</b><p class="pm-caption">The agent searches your tools for this item, keeps only what brings something new, and shows you its list in the chat. Nothing is imported before your OK.</p></div>
        <button type="button" class="vp-icon-button vp-icon-button--small vp-icon-button--tertiary pm-col-x" data-pm-collect aria-label="Close">×</button></div>
      <div class="pm-col-f"><span class="pm-col-lab">Since</span><div class="pm-col-opts"><div class="pm-col-chips">${sinceOptions.map(([id, label]) => collectChip(`data-pm-collect-since="${id}"`, collect.since === id, esc(label))).join('')}
        ${collect.since === 'date' ? `<input type="date" class="vp-input pm-col-date" data-vp-native data-pm-collect-date value="${esc(collect.date)}" max="${esc(isoDay(new Date()))}" aria-label="Search from">` : ''}</div>
        <span class="pm-caption">${esc(sinceNote)}</span></div></div>
      <div class="pm-col-f"><span class="pm-col-lab">Search in</span><div class="pm-col-opts"><div class="pm-col-chips">${sources}</div>
        <span class="pm-caption">${esc(collect.since === 'last' && fresh.length && !never ? `${fresh.join(' and ')} ${fresh.length > 1 ? 'were' : 'was'} never searched for this item: ${fresh.length > 1 ? 'they start' : 'it starts'} with the last ${COLLECT_WINDOW_DAYS} days, the others from their own date.` : 'Each source keeps its own date.')}</span></div></div>
      <div class="pm-col-f"><span class="pm-col-lab">Look for</span><div class="pm-col-opts">
        <textarea class="vp-textarea pm-col-look" data-vp-native data-pm-collect-look rows="2" maxlength="2000" aria-label="What to look for" placeholder="Optional. For example: mails with Julien and Tom; the chat space of the E2E tests (paste its link); skip Jira notifications.">${esc(collect.lookFor)}</textarea>
        <span class="pm-caption">People, a chat space or a mail thread link, words: the agent searches with them first, so it reads less.</span>
        <span class="pm-caption">${state.lookFor ? '✓ Kept from the last collection. Change it here; the new one is kept.' : 'Kept with the item for the next collections.'}</span></div></div>
      ${collect.message ? `<div class="pm-col-msg"><span class="pm-caption">The message sent to the agent. You can change it before sending.</span><textarea class="vp-textarea pm-col-text" data-vp-native data-pm-collect-text rows="7" maxlength="8000" aria-label="Message to the agent">${esc(text)}</textarea></div>` : ''}
      <div class="pm-col-foot">${btn('Send to the agent', '', `data-pm-collect-send${chosen.length ? '' : ' disabled'}`)}${btn(collect.message ? 'Hide the message' : 'See the message', 'tertiary', 'data-pm-collect-msg')}
        <span class="pm-caption pm-push pm-col-budget">${chosen.length ? `${span} day${span > 1 ? 's' : ''} · ${chosen.length} source${chosen.length > 1 ? 's' : ''}` : 'Choose at least one source'}</span></div>
    </div>`;
  }
  function collectLine(p) {
    const state = collectOf(p.ref), last = latest(Object.values(state.lastAt || {}));
    const pending = state.pending && Date.now() - Date.parse(state.pending.at) < COLLECT_STALE_MS ? state.pending : undefined;
    if (pending) return '';
    return `<span class="pm-caption pm-col-last">${last ? `Last collected <b>${esc(colDay(last))}</b> · ${esc(agoText(last))}` : 'Never collected'}</span>
      ${ui.collect?.ref === p.ref ? '' : `<button type="button" class="vp-button vp-button--small vp-button--secondary" data-pm-collect>${icon('sparkles')} Collect evidence</button>`}`;
  }
  function collectRunning(p) {
    const pending = collectOf(p.ref).pending;
    if (!pending) return '';
    const names = COLLECT_SOURCES.filter(([id]) => (pending.sources || []).includes(id)).map(([, text]) => text).join(', ');
    const time = new Date(pending.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    if (Date.now() - Date.parse(pending.at) >= COLLECT_STALE_MS) {
      return `<div class="pm-col-run pm-col-stale"><div><b>No answer from the agent</b><span class="pm-caption">Sent ${esc(colDay(pending.at))} at ${esc(time)}. Nothing was recorded, so the next collection searches the same period.</span></div>
        <div class="pm-row">${btn('Collect again', 'secondary', 'data-pm-collect')}${btn('Dismiss', 'tertiary', 'data-pm-collect-cancel')}</div></div>`;
    }
    return `<div class="pm-col-run"><span class="pm-col-pulse" aria-hidden="true"></span><div><b>Collecting · follow it in the chat</b><span class="pm-caption">Sent at ${esc(time)}${names ? ` · ${esc(names)}` : ''}. The date moves only when the agent has finished.</span></div>
      ${btn('Cancel', 'tertiary', 'data-pm-collect-cancel')}</div>`;
  }

  /** How it got here: its evidence and its collections, newest first, then when it was added. */
  function historySection(p) {
    const when = (item) => item.meta?.origin?.date || item.meta?.createdAt || '';
    const rows = p.evidence.map((item) => {
      const origin = item.meta?.origin, kind = origin && ORIGIN_KINDS[origin.kind];
      const mark = kind ? `<span class="pm-tl-line pm-tl-line-src"><span class="pm-tl-src pm-col-${esc(origin.kind)}" title="${esc(kind[0])}">${icon(kind[1])}</span></span>` : '<span class="pm-tl-line"></span>';
      const meta = kind ? [kind[0], (origin.participants || []).slice(0, 4).join(', '), origin.collectedAt ? `collected ${colDay(origin.collectedAt)}` : ''].filter(Boolean).join(' · ') : '';
      const label = kind ? '' : `<span class="pm-label">${esc(KIND_LABELS[kindOf(item)] || kindOf(item))}</span>`;
      const link = origin?.url ? `<button type="button" class="vp-link vp-link--small pm-left pm-tl-ext" data-pm-external="${esc(origin.url)}" title="Open the original">${icon('external-link')}</button>` : '';
      return { at: when(item), html: `<div class="pm-tl${kind ? ' pm-tl-doc' : ''}"><span class="pm-d">${esc(day(when(item)))}</span>${mark}<div class="pm-tl-c">${label}<span class="pm-tl-t"><button type="button" class="vp-link vp-link--small pm-left" ${WORK_KINDS.has(kindOf(item)) ? `data-pm-open="${esc(refOf(item))}"` : `data-pm-node="${esc(item.id)}"`}>${esc(item.label)}</button>${link}</span>${meta ? `<span class="pm-caption">${esc(meta)}</span>` : ''}</div></div>` };
    });
    for (const run of collectOf(p.ref).runs || []) {
      const text = run.declined || !run.kept ? `Collected: ${run.found} found, nothing kept` : `Collected: ${run.found} found, ${run.kept} kept`;
      rows.push({ at: run.at, html: `<div class="pm-tl pm-tl-run"><span class="pm-d">${esc(day(run.at))}</span><span class="pm-tl-line pm-tl-line-run"></span><div class="pm-tl-c"><span class="pm-caption">${esc(text)}</span></div></div>` });
    }
    rows.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    if (p.node.meta?.createdAt && !p.evidence.length) rows.push({ html: `<div class="pm-tl"><span class="pm-d">${esc(day(p.node.meta.createdAt))}</span><span class="pm-tl-line"></span><div class="pm-tl-c"><span class="pm-label">Added</span><span>Added to the memory</span></div></div>` });
    return `<section class="pm-wi-sec" aria-label="Evidence"><div class="pm-wi-sec-h"><h2>Evidence</h2><div class="pm-row pm-col-line">${collectLine(p)}${ui.picker === 'evidence' ? '' : '<button type="button" class="vp-link vp-link--small" data-pm-picker="evidence">+ Link evidence</button>'}</div></div>
      ${collectRunning(p)}
      ${ui.collect?.ref === p.ref ? collectPanel(p) : ''}
      ${ui.picker === 'evidence' ? picker('evidence', p) : ''}
      ${rows.length ? `<div class="pm-tl-list">${rows.map((row) => row.html).join('')}</div>` : '<p class="pm-quiet">Meeting notes and documents the agent links to this item appear here, by date.</p>'}</section>`;
  }

  // A property: its name, then a quiet value you click to change it in a small menu.
  const opt = (text, checked, attrs, lead = '') => `<button type="button" class="pm-wi-opt" role="menuitemradio" aria-checked="${checked ? 'true' : 'false'}" ${attrs}>${lead}<span>${esc(text)}</span></button>`;
  function prop(name, key, valueHtml, empty, menu) {
    const open = ui.pop === key;
    return `<div class="pm-wi-prop"><span class="pm-caption">${esc(name)}</span><div class="pm-wi-pv"><button type="button" class="pm-wi-val${empty ? ' pm-wi-empty' : ''}" data-pm-pop="${key}" aria-haspopup="menu" aria-expanded="${open}">${valueHtml}<span class="pm-wi-caret" aria-hidden="true">▾</span></button>${open ? `<div class="pm-wi-menu" role="menu" data-pm-popover>${menu}</div>` : ''}</div></div>`;
  }
  const propText = (text) => `<span class="pm-wi-t">${esc(text)}</span>`;
  function typeMenu(p) {
    const on = factsOf(p);
    return FACTS.map(([id, text]) => opt(text, on.includes(id), `data-pm-w-fact="${id}"`, factShape(id))).join('') + '<p class="pm-wi-note">Several can be true at once. It never moves the step.</p>';
  }
  const avatarOf = (person) => `<span class="pm-wi-avatar pm-c-${personColour(person.label)}">${esc(initials(person.label))}</span>`;
  /** The people and teams to choose from, the chosen ones ticked. */
  function whoMenu(m, id, fact) {
    const on = new Set((fact?.who || []).map((person) => person.ref)), people = [...m.ofKind('person'), ...m.ofKind('team')].sort((a, b) => on.has(refOf(b)) - on.has(refOf(a)) || a.label.localeCompare(b.label));
    return finder(id, people.map((node) => ({ text: node.label, kind: kindOf(node), checked: on.has(refOf(node)), attrs: `data-pm-w-who="${id}" data-pm-w-ref="${esc(refOf(node))}"`, lead: avatarOf(node) })), { placeholder: 'Search a person or a team…', add: id });
  }
  const whoValue = (fact) => !fact ? propText('Nobody') : fact.who?.length ? fact.who.map(avatarOf).join('') + propText(whoText(fact.who)) : propText('Choose who');
  const factProp = (id, value, empty, menu) => prop(label(FACTS, id), 'fact-' + id, value, empty, menu).replace('<span class="pm-caption">', () => `<span class="pm-caption pm-w-k${empty ? ' pm-w-off' : ''}">${factShape(id)}`);

  // Who asked, each one with ×, then add someone, and whether they got their answer.
  function askedMenu(m, p) {
    const direct = p.links.filter((link) => ['person', 'team'].includes(kindOf(link.node)) && ['requested_by', 'reported_by'].includes(link.predicate));
    const row = (link) => `<div class="pm-wi-menu-item">${avatarOf(link.node)}<span class="pm-wi-t">${esc(link.node.label)}</span><button type="button" class="pm-x" data-pm-unlink="${esc(JSON.stringify({ source: link.out ? p.ref : refOf(link.node), target: link.out ? refOf(link.node) : p.ref, type: link.predicate }))}" aria-label="Remove the link to ${esc(link.node.label)}">×</button></div>`;
    const known = new Set(direct.map((link) => link.node.id)), people = [...m.ofKind('person'), ...m.ofKind('team')].filter((node) => !known.has(node.id)).sort((a, b) => a.label.localeCompare(b.label));
    return direct.map(row).join('') + (direct.length ? '<hr>' : '') +
      finder('askedBy', people.map((node) => ({ text: node.label, kind: kindOf(node), attrs: `data-pm-link="requester" data-pm-link-node="${esc(node.id)}"`, lead: avatarOf(node) })), { placeholder: direct.length ? 'Add someone else…' : 'Search who asked…', add: 'askedBy' }) +
      (direct.length ? '<hr>' + opt('To answer', !ANSWERED.has(p.pm.answer), setAttr({ answer: 'waiting' })) + opt('Answered', ANSWERED.has(p.pm.answer), setAttr({ answer: 'as_asked' })) : '');
  }

  function propsAside(m, p) {
    const { askedBy, promisedTo, waitingOn: waits, bug } = p.facts, q = plannedQuarter(p.pm), due = p.pm.due || '';
    const exact = /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : '';
    const products = (p.row?.products || p.products).map((product) => product.label);
    const linked = p.links.filter((link) => ['project', 'initiative', 'problem', 'feature', 'discovery', 'okr', 'kpi'].includes(kindOf(link.node)) && !(link.predicate === 'informs' && EVIDENCE_KINDS.has(kindOf(link.node))));
    const linkLine = (link) => { const source = link.out ? p.ref : refOf(link.node), target = link.out ? refOf(link.node) : p.ref, open = WORK_KINDS.has(kindOf(link.node)) ? `data-pm-open="${esc(refOf(link.node))}"` : `data-pm-node="${esc(link.node.id)}"`;
      return `<div class="pm-wi-link">${kindShape(kindOf(link.node))}<button type="button" class="vp-link vp-link--small pm-left" ${open}>${esc(link.node.label)}</button><span class="pm-caption">${esc(String(kindOf(link.node) === 'feature' ? 'sub-item' : kindOf(link.node) === 'problem' && link.predicate === 'addresses' ? 'part of' : kindOf(link.node) === 'discovery' ? 'study' : link.predicate || '').replace(/_/g, ' '))}</span><button type="button" class="pm-x" data-pm-unlink="${esc(JSON.stringify({ source, target, type: link.predicate }))}" aria-label="Remove the link to ${esc(link.node.label)}">×</button></div>`; };
    const levelMenu = LEVEL_LIST.map(([id, text]) => opt(text, p.pm.level === id, setAttr({ level: id }), `<i class="pm-wi-dot pm-wi-dot-${id}"></i>`)).join('') + '<hr>' + opt('No level', !p.pm.level, setAttr({ level: null }));
    const quarterMenu = [...quarterChoices(), 'later'].map((id) => opt(id === currentQuarter() ? `${quarterName(id)} · now` : quarterName(id), q === id, setAttr({ quarter: id }))).join('') + '<hr>' + opt('Not planned', !q, setAttr({ quarter: null }));
    const dueMenu = `<p class="pm-wi-note">A day, or the quarter they expect it in</p><div class="pm-wi-menu-row"><div class="vp-input-container"><input class="vp-input vp-input--small" type="date" data-pm-due-date value="${esc(exact)}" aria-label="Deadline day"></div></div>` +
      quarterChoices().map((id) => opt(quarterName(id), due === id, setAttr({ due: id }))).join('') + '<hr>' + opt('No deadline', !due, setAttr({ due: null }));
    const levels = (field) => LEVELS.map(([id, text]) => opt(text, p.pm[field] === id, setAttr({ [field]: id }))).join('') + '<hr>' + opt('To assess', !p.pm[field], setAttr({ [field]: null }));
    return `<aside class="pm-wi-aside" aria-label="Properties"><div class="pm-wi-props">
      <div class="pm-wi-group">Status</div>
      <div class="pm-wi-prop"><span class="pm-caption">State</span><span class="pm-wi-static">${stateSticker(p)}</span></div>
      <div class="pm-wi-prop"><span class="pm-caption">Product</span><div class="pm-wi-pv"><button type="button" class="pm-wi-val${products.length ? '' : ' pm-wi-empty'}" data-pm-picker="product">${products.length ? kindShape('product') : ''}${propText(products.join(', ') || 'None')}<span class="pm-wi-caret" aria-hidden="true">+</span></button></div></div>
      ${ui.picker === 'product' ? `<div class="pm-wi-span">${picker('product', p)}</div>` : ''}
      <div class="pm-wi-group">Good to know</div>
      ${factProp('askedBy', whoValue(askedBy), !askedBy, askedMenu(m, p))}
      ${factProp('promisedTo', whoValue(promisedTo), !promisedTo, whoMenu(m, 'promisedTo', promisedTo) + (promisedTo ? '<hr>' + opt('Not promised', false, 'data-pm-w-fact="promisedTo"') : ''))}
      ${factProp('waitingOn', whoValue(waits), !waits, whoMenu(m, 'waitingOn', waits) + (waits ? '<hr>' + opt('Received', false, 'data-pm-w-received') + opt('Not waiting', false, 'data-pm-w-fact="waitingOn"') : ''))}
      ${factProp('bug', propText(bug ? label(SEVERITIES, p.pm.severity) || 'Yes' : 'No'), !bug, SEVERITIES.map(([id, text]) => opt(text, Boolean(bug) && p.pm.severity === id, `data-pm-w-bug="${id}"`)).join('') + '<hr>' + opt(bug ? 'Not a bug' : 'A bug, severity unknown', false, 'data-pm-w-fact="bug"'))}
      <div class="pm-wi-group">Planning</div>
      ${prop('Quarter', 'quarter', propText(q ? (q === currentQuarter() ? `${quarterName(q)} · now` : quarterName(q)) : 'Not planned'), !q, quarterMenu)}
      ${prop('Priority', 'level', p.pm.level ? `<i class="pm-wi-dot pm-wi-dot-${esc(p.pm.level)}"></i>${propText(label(LEVEL_LIST, p.pm.level))}` : propText('No level'), !p.pm.level, levelMenu)}
      ${prop(promisedTo ? 'Their deadline' : 'Deadline', 'due', propText(due ? dueText(due) : 'No deadline'), !due, dueMenu)}
      ${prop('Value', 'value', propText(label(LEVELS, p.pm.value) || 'To assess'), !p.pm.value, levels('value'))}
      ${prop('Effort', 'effort', propText(label(LEVELS, p.pm.effort) || 'To assess'), !p.pm.effort, levels('effort'))}
      ${(p.row?.sheets || []).length ? `<div class="pm-wi-group">Tracked in</div>
      ${(p.row?.sheets || []).map((link) => `<div class="pm-wi-prop"><span class="pm-caption">Sheet</span><div class="pm-wi-pv"><button type="button" class="pm-wi-val" data-pm-sheet-goto="${esc(link.sheet)}" title="Open it in Shared sheets">${icon('file')}${propText(`${link.sheetLabel} · row ${link.row}`)}</button></div></div>`).join('')}
` : ''}
      <div class="pm-wi-group">Links</div>
      <div class="pm-wi-span">${linked.map(linkLine).join('') || '<p class="pm-caption">No project, goal or work item linked yet.</p>'}
        ${ui.picker === 'context' ? picker('context', p) : `<button type="button" class="vp-link vp-link--small pm-left" data-pm-picker="context">+ Link a product, project or goal</button>`}
        </div>
    </div></aside>`;
  }

  /** A source link in a few words: “Google Sheet · row 14”, or its site. */
  function sourceName(url) {
    try {
      const parsed = new win.URL(url), row = (parsed.hash.match(/range=[A-Z]+(\d+)/) || [])[1];
      if (parsed.hostname === 'docs.google.com' && parsed.pathname.includes('/spreadsheets/')) return `Google Sheet${row ? ` · row ${row}` : ''}`;
      if (parsed.hostname === 'docs.google.com') return 'Google Doc';
      return parsed.hostname.replace(/^www\./, '');
    } catch { return 'Link'; }
  }

  // ---- Documents and tickets: what the item is about elsewhere, found again at a glance ----------
  // Each kind: its name, its icon, its colour.
  const LINK_KINDS = {
    ticket: ['Ticket', 'task'], spec: ['Spec', 'text'], code: ['Code', 'function-rows'], design: ['Design', 'bezier-curve'], meeting: ['Meeting notes', 'calendar'],
    mail: ['Mail thread', 'mail'], chat: ['Chat', 'message'], document: ['Document', 'file'], sheet: ['Sheet', 'grid'], note: ['Note', 'file'], link: ['Link', 'link']
  };
  const LINK_ORDER = ['ticket', 'spec', 'code', 'design', 'meeting', 'document', 'sheet', 'mail', 'chat', 'note', 'link'];
  const lastWords = (path) => { const last = decodeURIComponent(String(path).split('/').filter(Boolean).pop() || '').replace(/[+_-]+/g, ' ').trim(); return last && !/^\d+$/.test(last) && !/^(edit|view|preview|browse)$/i.test(last) && last.length < 70 ? last : ''; };
  /** A link in a few words: what it is, where, and its name. */
  function whatLink(url) {
    try {
      const u = new win.URL(url), host = u.hostname.replace(/^www\./, ''), path = u.pathname;
      const key = (path.match(/\/browse\/([A-Z][A-Z0-9]+-\d+)/) || u.search.match(/selectedIssue=([A-Z][A-Z0-9]+-\d+)/) || [])[1];
      if (key) return { kind: 'ticket', site: 'Jira', name: key, key };
      if (/atlassian\.net$/.test(host) && path.includes('/wiki/')) return { kind: 'document', site: 'Confluence', name: lastWords(path) || 'Confluence page' };
      if (host === 'github.com') {
        const found = path.match(/^\/([^/]+)\/([^/]+)\/(pull|issues)\/(\d+)/);
        return found ? { kind: found[3] === 'pull' ? 'code' : 'ticket', site: 'GitHub', name: `${found[2]} #${found[4]}` } : { kind: 'code', site: 'GitHub', name: lastWords(path) || 'GitHub' };
      }
      if (host === 'docs.google.com' || host === 'drive.google.com') {
        const row = (u.hash.match(/range=[A-Z]+(\d+)/) || [])[1];
        if (path.includes('/spreadsheets/')) return { kind: 'sheet', site: 'Google Sheets', name: `Google Sheet${row ? ` · row ${row}` : ''}` };
        return { kind: 'document', site: path.includes('/presentation/') ? 'Google Slides' : 'Google Docs', name: path.includes('/presentation/') ? 'Google Slides' : 'Google Doc' };
      }
      if (/(^|\.)(figma\.com|miro\.com)$/.test(host)) return { kind: 'design', site: /figma/.test(host) ? 'Figma' : 'Miro', name: lastWords(path) || (/figma/.test(host) ? 'Figma' : 'Miro board') };
      if (/sharepoint\.com$|notion\.(so|site)$/.test(host)) return { kind: 'document', site: host.split('.')[0], name: lastWords(path) || host };
      return { kind: 'link', site: host, name: lastWords(path) || host };
    } catch { return { kind: 'link', site: '', name: url }; }
  }
  const URL_RE = /\[([^\]\n]{1,200})\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s<>()"']+)/g;
  /** Where the user's Jira lives, read from the links the memory already holds: ticket keys then open there. */
  function jiraBases() {
    if (ui.jiraFor === ui.work) return ui.jira;
    const bases = new Map();
    for (const row of ui.work?.items || []) {
      const pm = row.pm || {}, text = [row.description, row.why, pm.spec, pm.source, ...(pm.links || []).map((entry) => entry.url)].filter(Boolean).join(' ');
      for (const found of text.matchAll(/(https?:\/\/[^\s/]+\/browse\/)([A-Z][A-Z0-9]+)-\d+/g)) if (!bases.has(found[2])) bases.set(found[2], found[1]);
    }
    ui.jiraFor = ui.work; ui.jira = bases;
    return bases;
  }
  /** Everything the item points to outside: its spec, its source, its links, the documents it was read from, and what its texts name. */
  function linksOf(p) {
    const list = [], byUrl = new Map(), keys = new Map(), bases = new Map(jiraBases());
    const add = (entry) => {
      const url = entry.url ? String(entry.url).replace(/[.,;:!?]+$/, '') : '', seen = url && byUrl.get(url);
      if (seen) { seen.label = seen.label || entry.label; seen.role = seen.role || entry.role; seen.remove = seen.remove || entry.remove; return; }
      const what = url ? whatLink(url) : { kind: entry.kind || 'ticket', site: '', name: entry.label, key: entry.key };
      if (what.key && keys.has(what.key)) { const known = keys.get(what.key); if (!known.url && url) Object.assign(known, { url, what }); return; }
      const item = { ...entry, url, what, kind: entry.kind && LINK_KINDS[entry.kind] ? entry.kind : what.kind };
      if (url) byUrl.set(url, item);
      if (what.key) keys.set(what.key, item);
      list.push(item);
    };
    if (p.pm.spec) add({ url: p.pm.spec, role: 'Spec', kind: 'spec', remove: 'spec' });
    for (const entry of p.pm.links || []) add({ url: entry.url, label: entry.label, remove: 'link' });
    if (p.pm.source && !(p.row?.sheets || []).some((link) => link.url === p.pm.source)) add({ url: p.pm.source, role: 'Source', remove: 'source' });
    for (const doc of p.row?.documents || []) add({ url: doc.url, label: doc.title, kind: LINK_KINDS[doc.kind] ? doc.kind : 'document', date: doc.date, role: 'Read from', capture: doc.id });
    const texts = [p.node.label, p.node.meta?.description, p.pm.why, p.pm.impact].filter(Boolean).join('\n');
    for (const found of texts.matchAll(URL_RE)) add({ url: found[2] || found[3], label: found[1] });
    // Ticket keys named in the texts: of a known Jira project (its own links say where too), or in the title.
    for (const entry of list) if (entry.what.key && entry.url) { const project = entry.what.key.split('-')[0]; if (!bases.has(project)) bases.set(project, entry.url.slice(0, entry.url.indexOf(entry.what.key))); }
    for (const found of texts.matchAll(/\b([A-Z][A-Z0-9]{1,9})-(\d+)\b/g)) {
      const key = found[0], base = bases.get(found[1]);
      if (base) add({ url: `${base}${key}` });
      else if (p.node.label.includes(key)) add({ label: key, kind: 'ticket', key });
    }
    const rank = (item) => LINK_ORDER.indexOf(item.kind);
    return list.map((item, index) => ({ item, index })).sort((a, b) => rank(a.item) - rank(b.item) || a.index - b.index).map(({ item }) => item);
  }
  /** Small chips right under the steps: each opens its original; the user's own links come off. */
  function linksSection(p) {
    const list = linksOf(p), adding = ui.picker === 'add-link', closed = p.state === 'closed';
    if (!list.length && !adding) return '';
    const all = ui.linksAll === p.ref, few = 8, shown = all || list.length <= few + 1 ? list : list.slice(0, few);
    const chip = (entry) => {
      const kind = LINK_KINDS[entry.kind] ? entry.kind : 'link', name = entry.label || entry.what.name || entry.url;
      // A document it was read from says when; a link says where.
      const about = [entry.role === 'Spec' ? 'Spec' : LINK_KINDS[kind][0], entry.what.site && entry.what.site !== name ? entry.what.site : '', entry.date ? day(entry.date) : ''].filter(Boolean).join(' · ');
      const open = entry.url ? `data-pm-external="${esc(entry.url)}" title="${esc(`${name} · ${about}\n${entry.url}`)}"` : `disabled title="${esc(`${name} · ${about}. No link known: add it with + Link`)}"`;
      return `<span class="pm-ln pm-col-${kind}"><button type="button" class="pm-ln-b" ${open}>${icon(LINK_KINDS[kind][1])}<span class="pm-ln-n">${esc(name)}</span></button>${entry.remove && !closed ? `<button type="button" class="pm-ln-rm" data-pm-link-rm="${esc(entry.remove)}" data-pm-link-url="${esc(entry.url)}" aria-label="Remove ${esc(name)}" title="Remove this link">×</button>` : ''}</span>`;
    };
    const form = adding ? `<form class="pm-row pm-ln-form" data-pm-form="link"><div class="vp-input-container pm-grow"><input class="vp-input vp-input--small" name="url" type="url" required maxlength="2000" placeholder="https://… a ticket, a document, a design" aria-label="Link"></div><div class="vp-input-container"><input class="vp-input vp-input--small" name="label" maxlength="300" placeholder="Name (optional)" aria-label="Name"></div>${btn('Add', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</form>` : '';
    const more = shown.length < list.length || all && list.length > few + 1 ? `<button type="button" class="pm-ln-b pm-ln-more" data-pm-links-all="${esc(p.ref)}">${all ? 'Fewer' : `+${list.length - shown.length} more`}</button>` : '';
    return `<section class="pm-ln-sec" aria-label="Documents and tickets"><div class="pm-ln-row">${shown.map(chip).join('')}${more}${adding || closed ? '' : `<button type="button" class="pm-ln-b pm-ln-add" data-pm-picker="add-link" title="Link a ticket, a document or a design">${icon('add')}<span class="pm-ln-n">Link</span></button>`}</div>${form}</section>`;
  }

  // ---- Work item page: requests, studies, solutions, decision, outcome, journey -------------
  const TEMPLATES = [['discovery', 'Discovery'], ['simple', 'Simple'], ['experiment', 'Experiment'], ['functional_design', 'Functional design'], ['feasibility', 'Feasibility']];
  const templateOf = (node) => node.meta?.discovery?.template || 'discovery';
  /** A solution in a few words: delivered, dropped, later, a candidate, or its phase. */
  function solutionPhase(node) {
    const spm = pmOf(node), state = spm.state || 'qualifying';
    if (state === 'closed') return spm.closure === 'solved' ? [`Delivered${spm.stateSince ? ` ${day(spm.stateSince)}` : ''}`, 'positive'] : spm.closure === 'on_hold' ? ['Later', 'neutral'] : ['Dropped', 'quiet'];
    return [label(PHASES, state) || state, state === 'discovery' ? 'info' : 'secondary'];
  }
  /** How far a problem's chosen solutions are. */
  function solvingOf(p) {
    const chosen = p.solutions.filter((node) => ['go', 'study'].includes(pmOf(node).choice));
    const done = chosen.filter((node) => pmOf(node).state === 'closed' && pmOf(node).closure === 'solved').length;
    const stopped = chosen.filter((node) => pmOf(node).state === 'closed' && pmOf(node).closure !== 'solved').length;
    const studying = chosen.filter((node) => pmOf(node).state === 'discovery').length;
    return { chosen: chosen.length, done, stopped, studying, rest: chosen.length - done - stopped - studying };
  }
  function solvingBar(p) {
    const s = solvingOf(p);
    if (!s.chosen) return '';
    const width = (n) => `${Math.round((n / s.chosen) * 100)}%`;
    return `<div class="pm-row"><div class="pm-solve-bar" role="img" aria-label="${esc(`${s.done} of ${s.chosen} delivered`)}"><i class="pm-solve-done" style="width:${width(s.done)}"></i><i class="pm-solve-run" style="width:${width(s.rest)}"></i><i class="pm-solve-study" style="width:${width(s.studying)}"></i></div>
      <span class="pm-caption">${esc([`${s.done} of ${s.chosen} delivered`, s.rest ? `${s.rest} planned or in delivery` : '', s.studying ? `${s.studying} being studied` : '', s.stopped ? `${s.stopped} stopped` : ''].filter(Boolean).join(' · '))}</span></div>`;
  }

  /** Two items that may be the same subject: merge them, or say they are two. Nothing is joined on its own. */
  function samePairs() {
    const pairs = (ui.work?.sameSubjects || []).filter((pair) => pair.refs.every(rowOf));
    const last = ui.merged ? `<div class="pm-wm-notice pm-same-done" role="status"><span><b>Merged into ${esc(ui.merged.label)}.</b> ${ui.merged.completed.length ? `Completed with: ${esc(ui.merged.completed.join(', ').toLowerCase())}.` : 'It already had everything.'}${ui.merged.different.length ? ` Different on the two: ${ui.merged.different.map((entry) => `${esc(entry.field.toLowerCase())} stays ${esc(entry.kept)} (the other said ${esc(entry.other)})`).join('; ')}.` : ''}${ui.merged.shorter.length ? ' The text that was not kept is at the bottom of its page.' : ''}</span><span class="pm-row">${btn('Open it', 'secondary', `data-pm-open="${esc(ui.merged.item)}"`)}${btn('OK', 'tertiary', 'data-pm-same-ok')}</span></div>` : '';
    if (!pairs.length) return last;
    const card = (pair) => {
      const key = pair.refs.join(' '), title = ui.sameTitle?.[key] || pair.refs.indexOf(pair.keep), what = (row) => [row.typeLabel, row.step?.label, row.quarter, row.level?.toUpperCase(), row.due ? `due ${dueText(row.due)}` : '', row.requesters?.length ? `asked by ${row.requesters.slice(0, 2).map((person) => person.label).join(', ')}` : ''].filter(Boolean).join(' · ');
      return `<div class="pm-same" data-same="${esc(key)}"><p class="pm-caption">${esc(pair.why.charAt(0).toUpperCase() + pair.why.slice(1))}</p>${pair.refs.map((ref, index) => `<div class="pm-same-i"><input type="radio" data-vp-native name="same-${esc(key)}" data-pm-same-title="${index}" aria-label="Keep the title ${esc(pair.labels[index])}"${index === Number(title) ? ' checked' : ''}><span><button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(ref)}">${esc(pair.labels[index])}</button><small class="pm-caption">${esc(what(rowOf(ref)))}</small></span></div>`).join('')}
        <div class="pm-row">${btn('Merge, with this title', '', `data-pm-same-merge="${esc(key)}"`)}${btn('Two different subjects', 'tertiary', `data-pm-same-apart="${esc(key)}"`)}</div></div>`;
    };
    return `${last}<details class="pm-wm-notice pm-same-box"${ui.sameOpen ? ' open' : ''}><summary data-pm-same-open><b>${esc(plural(pairs.length, 'pair of work items', 'pairs of work items'))} may be the same subject.</b> Merging keeps what is filled on either one, and the fuller text when both are.</summary><div class="pm-same-l">${pairs.map(card).join('')}</div></details>`;
  }

  /** The items merged into this one, with the text that was not kept. */
  function mergedSection(p) {
    const list = (p.pm.merged || []);
    if (!list.length) return '';
    return `<details class="pm-fold"><summary>Merged with <span class="pm-caption">${esc(list.map((entry) => entry.label).join(', '))}</span></summary><div class="pm-fold-body">${list.map((entry) => `<div><b>${esc(entry.label)}</b> <span class="pm-caption">${esc(day(entry.at))}</span>${entry.problem ? `<span class="pm-label">Problem, the other text</span><div class="pm-md">${textHtml(entry.problem)}</div>` : ''}${entry.solution ? `<span class="pm-label">Solution, the other text</span><div class="pm-md">${textHtml(entry.solution)}</div>` : ''}${entry.problem || entry.solution ? '' : '<p class="pm-caption">Everything it said is on this item.</p>'}</div>`).join('')}</div></details>`;
  }

  /** What people asked, in their words, and whether they got an answer. */
  /** Plain words, to tell whether two texts say the same thing. */
  const plainWords = (text) => String(text || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  /** What people asked, in their words, when the problem does not already say it. */
  function theirWords(p) {
    const said = plainWords(`${p.node.label} ${p.node.meta?.description || ''} ${p.pm.why || ''}`);
    return p.asked.filter((entry) => { const words = plainWords(entry.words); return words && !said.includes(words); });
  }
  function wordsList(m, list) {
    const rows = list.map((entry) => {
      const people = (entry.who || []).map((ref) => m.byRef.get(ref)).filter(Boolean), when = day(entry.at);
      const avatar = people[0] ? `<span class="pm-wi-avatar pm-rq-av pm-c-${personColour(people[0].label)}">${esc(initials(people[0].label))}</span>` : '<span class="pm-wi-avatar pm-rq-av pm-rq-none">?</span>';
      return `<div class="pm-rq">${avatar}<div class="pm-rq-b"><div><b>${esc(people.map((person) => person.label).join(', ') || 'Someone')}</b>${when ? ` <span class="pm-caption">· ${esc(when)}</span>` : ''} · ${esc(entry.label)}</div><q class="pm-rq-q">${esc(String(entry.words || '').trim())}</q></div></div>`;
    }).join('');
    return `<div class="pm-rqs" aria-label="Their words">${rows}</div>`;
  }

  /** Studies: one object, its template chosen when it starts (discovery, functional design, feasibility…). */
  function studiesSection(m, p) {
    const fromProblem = p.kind === 'feature' ? unique(p.problems.flatMap((problem) => m.around(problem).filter((link) => kindOf(link.node) === 'discovery').map((link) => link.node))).filter((d) => !p.discoveries.some((own) => own.id === d.id)) : [];
    // A sub-item's own study is written in its page: it shows open, unless another one is.
    const own = p.kind === 'feature' ? p.discoveries.find((d) => !m.around(d).some((link) => WORK_KINDS.has(kindOf(link.node)) && link.node.id !== p.node.id)) : undefined;
    const shown = ui.studyOpen ?? (own ? refOf(own) : undefined);
    const row = (d, inherited) => {
      const meta = d.meta?.discovery || { phase: 'framing' }, ref = refOf(d), open = shown === ref, concluded = meta.phase === 'concluded';
      const when = [meta.startedAt ? day(meta.startedAt) : '', concluded && meta.concludedAt ? `→ ${day(meta.concludedAt)}` : meta.targetEndAt ? `decision ${day(meta.targetEndAt)}` : ''].filter(Boolean).join(' ');
      return `<div class="pm-st"><div class="pm-st-h"><span class="pm-st-t">${esc(label(TEMPLATES, templateOf(d)) || 'Study')}</span><button type="button" class="vp-link vp-link--small pm-left pm-st-n" data-pm-node="${esc(d.id)}">${esc(d.label)}</button>${sticker(concluded ? (meta.outcome ? `Concluded · ${label(OUTCOMES, meta.outcome)}` : 'Concluded') : label(DISCOVERY_PHASES, meta.phase) || 'Framing', concluded ? 'positive' : 'info')}${inherited ? '<span class="pm-caption">from its main item</span>' : ''}${when ? `<span class="pm-caption">${esc(when)}</span>` : ''}${inherited ? '' : `<button type="button" class="vp-link vp-link--small pm-push" data-pm-study-open="${esc(ref)}" aria-expanded="${open}">${open ? 'Close' : 'Open'}</button>`}</div>${open ? studyCard(m, p, d) : ''}</div>`;
    };
    const start = ui.picker === 'new-discovery' ? `<form class="pm-card pm-form" data-pm-form="discovery"><div class="pm-fields"><label class="pm-field"><span>Template</span>${select('name="template"', TEMPLATES, p.kind === 'problem' ? 'discovery' : 'functional_design')}</label><label class="pm-field pm-grow"><span>Name</span>${input('name="label" required maxlength="300"', p.node.label.slice(0, 300))}</label></div><div class="pm-row">${btn('Start the study', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</div></form>` : '';
    const empty = !p.discoveries.length && !fromProblem.length ? `<p class="pm-quiet">${p.kind === 'problem' ? 'A study confirms the problem, its impact and the expected outcome, and proposes the solutions.' : 'Study it when needed: an exploratory functional design, a feasibility study, an experiment.'}</p>` : '';
    return `<section class="pm-wi-sec" aria-label="Studies"><div class="pm-wi-sec-h"><h2>Studies</h2><span class="pm-push pm-row">${ui.picker === 'new-discovery' ? '' : btn('+ Start a study', 'secondary', 'data-pm-picker="new-discovery"')}${ui.picker === 'discovery' ? '' : `<button type="button" class="vp-link vp-link--small" data-pm-picker="discovery">Link an existing one</button>`}</span></div>
      ${start}${ui.picker === 'discovery' ? picker('discovery', p) : ''}${empty}${[...p.discoveries.map((d) => row(d, false)), ...fromProblem.map((d) => row(d, true))].join('')}</section>`;
  }

  const studySummary = (p) => p.discoveries.length ? p.discoveries.map((d) => `${label(TEMPLATES, templateOf(d)) || 'Study'}: ${d.label}`).join(' · ') : 'none yet';

  // Each study template's parts, in reading order (STUDY_TEMPLATE_PARTS in taxonomy.ts).
  const STUDY_PARTS = {
    discovery: [['problem', 'The problem', 'problem', 'Who has it, what happens, how often: read from each problem it studies.'], ['impact', 'Impact', 'impact', 'What it costs, for whom, with figures: read from each problem.'], ['evidence', 'Evidence', 'evidence', 'The facts it rests on.'], ['outcome', 'Expected outcome', 'outcome', 'What will change, and how you will know.'], ['hypotheses', 'Hypotheses', 'hypotheses', 'What you believe, and what checked it.'], ['options', 'Options', 'solutions', 'What could solve it.'], ['decision', 'Decision', 'text', 'Whether, when and what.']],
    simple: [['context', 'Context', 'text', 'Why this comes up now.'], ['known', 'What we know', 'text', 'The facts, with their source.'], ['proposal', 'Proposal', 'text', 'What you propose.'], ['decision', 'Decision', 'text', 'What was decided, and why.']],
    experiment: [['hypothesis', 'Hypothesis', 'text', 'The risky belief to test.'], ['test', 'Test', 'text', 'Method, scope, duration.'], ['success', 'Success criterion', 'text', 'What result would prove it.'], ['result', 'Result', 'text', 'What happened.'], ['decision', 'Decision', 'text', 'What it means for the solution.']],
    functional_design: [['tracks', 'Tracks explored', 'text', 'The ways it could work, and what each one gives.'], ['direction', 'Chosen direction', 'text', 'The track kept, and why.'], ['journeys', 'User journeys', 'text', 'Draft: what the user sees and does.'], ['rules', 'Rules', 'text', 'Draft: the business rules.'], ['out_of_scope', 'Out of scope', 'text', 'What it does not do.'], ['questions', 'Open questions', 'text', 'What is left to settle.'], ['decision', 'Decision', 'text', 'Build it, adapt it, or drop it.']],
    feasibility: [['check', 'What to check', 'text', 'The questions to answer.'], ['systems', 'Systems and teams touched', 'text', 'Who and what it depends on.'], ['options', 'Options and effort', 'text', 'The ways to do it, and what each costs.'], ['risks', 'Risks', 'text', 'What could go wrong.'], ['decision', 'Decision', 'text', 'Feasible or not, at what cost.']]
  };
  /** A study's parts: its template's, in the user's order, without the parts they turned off, with their own. */
  const partsOf = (d) => {
    const id = STUDY_PARTS[templateOf(d)] ? templateOf(d) : 'discovery', base = STUDY_PARTS[id], chosen = (ui.studyTemplates || []).find((template) => template.id === id);
    if (!chosen) return base;
    const byId = new Map(base.map((part) => [part[0], part]));
    return (chosen.parts || []).filter((part) => !part.off).map((part) => byId.get(part.id) || [part.id, part.label, 'text', part.hint || '']);
  };
  /** The problem a study speaks about: the item itself, or the problem a solution solves. */
  function studySubject(m, p) {
    if (p.kind === 'problem') return p;
    const problem = p.problems[0];
    return problem ? itemInfo(m, problem) : undefined;
  }
  /** The problems a study speaks about: each problem it is linked to (a discovery can cover several), else the page's problem. */
  function studyProblems(m, p, d) {
    const nodes = unique(m.around(d).filter((link) => kindOf(link.node) === 'problem').map((link) => link.node));
    if (!nodes.length) { const subject = studySubject(m, p); return subject?.kind === 'problem' ? [subject] : []; }
    return nodes.map((node) => node.id === p.node.id ? p : itemInfo(m, node));
  }
  const studyEvidence = (m, p, d) => { const list = d ? studyProblems(m, p, d) : [studySubject(m, p) || p]; return unique(list.flatMap((subject) => subject.evidence)); };
  const problemField = (subject, kind) => kind === 'problem' ? subject.node.meta?.description : subject.pm.impact;
  const hasOutcome = (o) => Boolean(o?.summary || indicatorsOf(o).length);
  /** An outcome in one line: its first indicator with its figures, else what it says. */
  const outcomeHead = (o) => indicatorsOf(o)[0] || { label: o.summary };
  function partFilled(m, p, d, [id, , kind]) {
    const meta = d.meta?.discovery || {}, list = studyProblems(m, p, d);
    if (kind === 'text') return Boolean(meta.parts?.[id]);
    if (kind === 'problem' || kind === 'impact') return Boolean(meta.parts?.[id]) || list.some((subject) => problemField(subject, kind));
    if (kind === 'hypotheses') return Boolean((meta.hypotheses || []).length);
    if (kind === 'evidence') return studyEvidence(m, p, d).length > 0;
    if (kind === 'outcome') return list.some((subject) => hasOutcome(subject.pm.outcome));
    return list.some((subject) => subject.solutions.length);
  }
  /** What a link is called in a text: its ticket, or where it leads. */
  const linkName = (url) => (String(url).match(/\/browse\/([A-Z][A-Z0-9]+-\d+)/) || [])[1] || sourceName(url);
  /** One line of a text: its links, bold and code. */
  function inlineHtml(line, linkAttr) {
    // Without an attribute to open it, a link is drawn to be written: its name is text like the rest.
    const link = (url, name, named) => linkAttr ? `<button type="button" class="vp-link vp-link--small pm-md-a" ${linkAttr}="${esc(url)}" title="${esc(url)}">${esc(name)} ↗</button>` : `<a class="vp-link vp-link--small pm-md-a" href="${esc(url)}"${named ? ' data-named' : ''}>${esc(name)}</a>`;
    let html = '', at = 0;
    for (const found of line.matchAll(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>()"']*[^\s<>()"'.,;:!?\]])|\*\*([^*\n]+)\*\*|`([^`\n]+)`/g)) {
      html += esc(line.slice(at, found.index)) + (found[2] ? link(found[2], found[1], true) : found[3] ? link(found[3], linkName(found[3])) : found[4] ? `<b>${esc(found[4])}</b>` : `<code>${esc(found[5])}</code>`);
      at = found.index + found[0].length;
    }
    return html + esc(line.slice(at));
  }
  /** A list written on one long line (“… 1. A - x - y 2. B …”) gets its lines back, to be read. The text itself does not change. */
  function unrolled(line) {
    const numbers = [];
    for (const mark of line.matchAll(/(^|\s)(\d{1,2})[.)]\s+(?=\S)/g)) if (Number(mark[2]) === numbers.length + 1) numbers.push(mark.index + mark[1].length);
    const dash = /\s+[-•]\s+(?=[\p{Lu}\d("“[`*])/gu, dashes = line.length < 240 ? 0 : (line.match(dash) || []).length;
    if (numbers.length < 2 && dashes < 3) return line;
    if (numbers.length < 2) return line.replace(dash, '\n- ');
    const items = [...numbers, line.length].map((end, index) => line.slice(index ? numbers[index - 1] : 0, end).trim()).filter(Boolean);
    // What follows the first sentence of the last number is no longer about it.
    if (!dashes) items.push(items.pop().replace(/^(\d+[.)]\s+.*?[.!?])\s+(?=\p{Lu})/u, '$1\n\n'));
    return (dashes ? items.join('\n').replace(dash, '\n- ') : items.join('\n')).replace(/(https?:\/\/[^\s)]+)\s+(?=\p{Lu}[^.:\n]{2,60}:\s)/gu, '$1\n\n');
  }
  /** A text as it was written: paragraphs, titles, and lists, one inside another when they are. */
  function textHtml(text, linkAttr = 'data-pm-external') {
    const inline = (line) => inlineHtml(line, linkAttr), out = [];
    let paragraph = [], lists = [], blank = false;
    const listHtml = (list) => `<${list.ordered ? `ol${list.start > 1 ? ` start="${list.start}"` : ''}` : 'ul'}>${list.items.map((item) => `<li>${item.lines.map(inline).join('<br>')}${item.lists.map(listHtml).join('')}</li>`).join('')}</${list.ordered ? 'ol' : 'ul'}>`;
    const close = () => { if (paragraph.length) out.push(`<p>${paragraph.map(inline).join('<br>')}</p>`); if (lists.length) out.push(listHtml(lists[0])); paragraph = []; lists = []; };
    const inside = (indent, ordered, start) => {
      const parent = lists.at(-1)?.items.at(-1), last = parent?.lists.at(-1), list = last && last.ordered === ordered ? last : { indent, ordered, start, items: [] };
      if (parent && list !== last) parent.lists.push(list);
      lists.push(list);
    };
    for (const line of String(text || '').replace(/\r/g, '').split('\n').flatMap((value) => unrolled(value).split('\n'))) {
      if (!line.trim()) { blank = true; if (paragraph.length) close(); continue; }
      const item = /^(\s*)(?:[-*•]|(\d{1,3})[.)])\s+(.*)$/.exec(line), title = /^#{1,6}\s+(.*)$/.exec(line.trim());
      if (item) {
        if (paragraph.length) close();
        const indent = item[1].replace(/\t/g, '  ').length, ordered = item[2] !== undefined, start = Number(item[2] || 1);
        while (lists.length > 1 && indent < lists.at(-1).indent) lists.pop();
        // Back to the numbers after the dashes written under one of them.
        if (ordered && lists.length > 1 && !lists.at(-1).ordered && indent <= lists.at(-2).indent) lists.pop();
        const top = lists.at(-1);
        if (top && top.ordered !== ordered && (indent < top.indent || (indent === top.indent && (ordered || blank)))) close();
        if (!lists.length) inside(indent, ordered, start);
        else if (indent > lists.at(-1).indent + 1) inside(indent, ordered, start);
        // Dashes at the same place as a number are what is under it.
        else if (lists.at(-1).ordered !== ordered) inside(indent + 0.5, ordered, start);
        lists.at(-1).items.push({ lines: [item[3]], lists: [] });
      } else if (title) { close(); out.push(`<p class="pm-md-h">${inline(title[1])}</p>`); }
      else if (lists.length && !blank) lists.at(-1).items.at(-1).lines.push(line.trim());
      else { if (lists.length) close(); paragraph.push(line.trim()); }
      blank = false;
    }
    close();
    return out.join('');
  }
  /** The lines a text takes on the page, about. */
  const linesOf = (text) => String(text || '').trim().split('\n').flatMap((line) => unrolled(line).split('\n')).reduce((count, line) => count + Math.max(1, Math.ceil(line.length / 110)), 0);
  /** A text read here and written elsewhere, folded when it is long: it opens with “Show all”. */
  function foldedText(key, text, { lines = 8, cls = '' } = {}) {
    const value = String(text || '').trim(), long = linesOf(value) > lines, open = ui.textOpen.has(key);
    return `<div class="pm-md ${cls}${long && !open ? ' pm-md-fold' : ''}"${long && !open ? ` style="--pm-lines:${lines}"` : ''}>${textHtml(value)}</div>
      ${long ? `<div class="pm-row"><button type="button" class="vp-link vp-link--small" data-pm-said="${esc(key)}" aria-expanded="${open}">${open ? 'Show less' : 'Show all'}</button></div>` : ''}`;
  }

  /** What a written zone (or a pasted page) says, the way a text is kept: what textHtml draws, the other way round. */
  function writtenText(element) {
    const END = '\u0001', BLOCK = /^(?:P|DIV|H[1-6]|UL|OL|LI|BLOCKQUOTE|PRE|TABLE|THEAD|TBODY|TFOOT|TR|SECTION|ARTICLE|MAIN|HEADER|FOOTER|HR)$/;
    const isBlock = (node) => node.nodeType === 1 && (BLOCK.test(node.tagName) || Boolean(node.querySelector('p,div,ul,ol,li,h1,h2,h3,h4,h5,h6,table')));
    const marked = (text, mark) => /[*`\]]/.test(text) ? text : text.split('\n').map((line) => line.replace(/^(\s*)(\S(?:.*\S)?)(\s*)$/, `$1${mark}$2${mark}$3`)).join('\n');
    const inline = (node) => {
      if (node.nodeType === 3) return node.data.replace(/[\u0001​]/g, '');
      if (node.nodeType !== 1 || /^(?:STYLE|SCRIPT|META|TITLE|LINK|TEMPLATE)$/.test(node.tagName)) return '';
      if (node.tagName === 'BR') return '\n';
      const text = [...node.childNodes].map(inline).join('');
      if (node.tagName === 'A') {
        const url = String(node.getAttribute('href') || '').replace(/\)/g, '%29').replace(/\s/g, '%20'), name = text.replace(/\s+/g, ' ').replace(/[[\]]/g, '').replace(/ ?↗$/, '').trim();
        if (!/^https?:\/\//.test(url)) return text;
        if (!name) return '';
        return (/^\s/.test(text) ? ' ' : '') + (!node.hasAttribute('data-named') && (name === linkName(url) || name === url) ? url + END : `[${name}](${url})`) + (/\s$/.test(text) ? ' ' : '');
      }
      // A copied page says what is bold in its styles as often as in its tags.
      const weight = node.style?.fontWeight, bold = weight ? weight === 'bold' || Number(weight) >= 600 : /^(?:B|STRONG)$/.test(node.tagName);
      return bold ? marked(text, '**') : node.tagName === 'CODE' ? marked(text, '`') : text;
    };
    const linesIn = (text) => text.split('\n').map((line) => line.trim());
    /** A list as its lines, what is under an item pushed to the right. */
    const listLines = (list, pad) => {
      const out = [], ordered = list.tagName === 'OL';
      let number = Number(list.getAttribute('start')) || 1;
      for (const item of list.children) {
        if (/^[UO]L$/.test(item.tagName)) { out.push(...listLines(item, `${pad}  ${ordered ? ' ' : ''}`)); continue; }
        const under = [];
        let own = '';
        const read = (node) => { for (const child of node.childNodes) if (child.nodeType === 1 && /^[UO]L$/.test(child.tagName)) under.push(child); else if (isBlock(child)) { own += '\n'; read(child); own += '\n'; } else own += inline(child); };
        read(item);
        const lines = linesIn(own).filter(Boolean);
        if (!lines.length && !under.length) continue;
        const mark = ordered ? `${number}. ` : '- ', inside = pad + ' '.repeat(mark.length);
        number += 1;
        out.push(pad + mark + (lines[0] || ''), ...lines.slice(1).map((line) => inside + line), ...under.flatMap((child) => listLines(child, inside)));
      }
      return out;
    };
    const blocks = [];
    const add = (kind, text) => { if (text.trim()) blocks.push({ kind, text: text.trim() }); };
    const read = (node) => {
      let run = '';
      const flush = () => { linesIn(run).join('\n').split(/\n{2,}/).forEach((text) => add('text', text)); run = ''; };
      for (const child of node.childNodes) {
        if (!isBlock(child)) { run += inline(child); continue; }
        flush();
        if (/^[UO]L$/.test(child.tagName)) add('list', listLines(child, '').join('\n'));
        else if (child.tagName === 'TR') add('row', [...child.children].map((cell) => cell.textContent.replace(/\s+/g, ' ').trim()).join(' | '));
        else if (/^H[1-6]$/.test(child.tagName) || child.classList.contains('pm-md-h')) add('title', `## ${linesIn([...child.childNodes].map(inline).join('')).filter(Boolean).join(' ').replace(/^#+\s+/, '')}`);
        else read(child);
      }
      flush();
    };
    read(element);
    const item = /^(?:[-*•]|\d{1,3}[.)])\s/;
    return blocks.map((block, index) => {
      const before = blocks[index - 1];
      if (!before) return block.text;
      const close = before.kind === 'title' || (before.kind === 'text' && block.kind === 'list') || (before.kind === 'row' && block.kind === 'row') || (before.kind === 'text' && block.kind === 'text' && item.test(before.text) && item.test(block.text));
      return (close ? '\n' : '\n\n') + block.text;
    }).join('')
      // What is typed right after a bare address is not a part of it.
      .replace(/(https?:\/\/[^\s\u0001]+)\u0001(?=[.,;:!?]*[^\s<>()"'.,;:!?\]])/g, (all, url) => `[${linkName(url)}](${url})`).replace(/\u0001/g, '');
  }

  /**
   * Texts read and written in the same place: click one and write in it, whole, in the same letters.
   * It is saved when you leave it (or with Enter for a title, ⌘ Enter for a longer text); Esc gives it
   * back as it was. The page that shows them says how each one is saved, and draws itself again in idle():
   * never while a text is being written, nor between a press and its click.
   */
  function textZones(host, { idle = () => undefined, wait = () => false, open = new Set(), linkAttr = 'data-pm-external' } = {}) {
    const zones = new Map();
    let current, leaving, pressing = false;
    const boxOf = (id) => [...host.querySelectorAll('[data-wr]')].find((box) => box.dataset.wr === id);
    const read = (zone, el) => zone.line ? el.textContent.replace(/\s+/g, ' ').trim() : writtenText(el);
    function zoneHtml(id, zone, writing) {
      const value = zone.failed ? zone.failed.text : String(zone.value ?? '').trim(), tag = zone.tag || 'div';
      const long = !zone.line && zone.lines && linesOf(value) > zone.lines, whole = open.has(id), fold = long && !whole && !writing;
      const drawn = zone.line ? esc(value) : textHtml(value, writing ? '' : linkAttr);
      const inside = writing ? drawn || (zone.line ? '' : '<p><br></p>') : drawn || `<span class="pm-wr-none">${esc(zone.empty || 'Nothing written yet')}</span>`;
      const attrs = writing ? `tabindex="0" contenteditable="${zone.line ? 'plaintext-only' : 'true'}" role="textbox" aria-label="${esc(zone.name)}"${zone.line ? '' : ' aria-multiline="true"'} data-wr-none="${esc(zone.empty || '')}"` : 'tabindex="0" aria-description="Press Enter to write in it"';
      const more = long ? `<button type="button" class="vp-link vp-link--small${writing ? ' pm-wr-hidden' : ''}" data-wr-more aria-expanded="${whole}">${whole ? 'Show less' : 'Show all'}</button>${zone.actions ? '<span class="pm-caption" aria-hidden="true">·</span>' : ''}` : '';
      return `<${tag} class="pm-wr-t${zone.line ? '' : ' pm-md'}${writing && !drawn ? ' pm-wr-blank' : ''}${fold ? ' pm-md-fold' : ''}"${fold ? ` style="--pm-lines:${zone.lines}"` : ''} data-wr-text ${attrs}>${inside}</${tag}>`
        + (writing && !zone.bare ? `<div class="pm-wr-bar" data-wr-bar><button type="button" class="vp-link vp-link--small" data-wr-save>Save</button><button type="button" class="vp-link vp-link--small" data-wr-cancel>Cancel</button><span class="pm-caption">saved when you leave the text</span></div>` : '')
        + (zone.failed && !writing ? `<div class="pm-wr-failed" role="alert"><span>Not saved: ${esc(zone.failed.message)}</span><button type="button" class="vp-link vp-link--small" data-wr-retry>Try again</button><button type="button" class="vp-link vp-link--small" data-wr-drop>Discard</button></div>` : '')
        + (more || zone.actions ? `<div class="pm-row">${more}${zone.actions || ''}</div>` : '');
    }
    const draw = (id) => { const box = boxOf(id), zone = zones.get(id); if (box && zone) box.innerHTML = zoneHtml(id, zone); return box; };
    const focusOn = (id) => boxOf(id)?.querySelector('[data-wr-text]')?.focus({ preventScroll: true });
    const command = (name, value) => { try { return document.execCommand?.(name, false, value); } catch { return false; } };
    /** Where the user clicked, or at the end. */
    function caret(el, point) {
      const selection = win.getSelection?.();
      if (!selection) return;
      let range = point ? document.caretRangeFromPoint?.(point.x, point.y) : undefined;
      if (!range || !el.contains(range.startContainer)) {
        let last = el;
        while (last.lastElementChild && /^(?:P|UL|OL|LI)$/.test(last.lastElementChild.tagName)) last = last.lastElementChild;
        range = document.createRange(); range.selectNodeContents(last); range.collapse(false);
      }
      selection.removeAllRanges(); selection.addRange(range);
    }
    function start(id, point) {
      if (current?.id === id) return true;
      if (current) finish(true);
      const zone = zones.get(id), box = boxOf(id);
      if (!zone || !box) return false;
      if (wait(() => start(id, point))) return true;
      if (leaving) { const { id: last } = leaving; leaving = undefined; if (last !== id) draw(last); }
      if (!zone.line && zone.lines && linesOf(zone.value) > zone.lines) open.add(id);
      box.innerHTML = zoneHtml(id, zone, true);
      const el = box.querySelector('[data-wr-text]');
      current = { id, zone, el, first: read(zone, el) };
      el.focus({ preventScroll: true });
      if (!zone.line) command('defaultParagraphSeparator', 'p');
      caret(el, point);
      return true;
    }
    /** The text is left: saved when it changed. What is on the page stays where it is until the click that left it is over. */
    function finish(keep, refocus = false) {
      const { id, zone, el, first } = current, text = read(zone, el);
      current = undefined;
      el.removeAttribute('contenteditable');
      el.closest('[data-wr]')?.classList.add('pm-wr-left');
      if (keep && text !== first && (text || !zone.required)) { zone.value = text; zone.failed = undefined; zone.save(text); }
      leaving = { id, refocus };
      if (!pressing) win.setTimeout(settle, 0);
    }
    function settle() {
      if (!leaving) return;
      const { id, refocus } = leaving;
      leaving = undefined;
      draw(id)?.classList.remove('pm-wr-left');
      if (refocus) focusOn(id);
      idle();
    }
    /** A click does something else on the page: what was left is drawn first. */
    function release() {
      if (!leaving) return;
      const { id } = leaving;
      leaving = undefined;
      draw(id)?.classList.remove('pm-wr-left');
      win.setTimeout(() => idle(), 0);
    }
    const inWriting = (event) => current && current.el.contains(event.target);
    const pressed = (on) => () => { pressing = on; if (!on && leaving) win.setTimeout(settle, 0); };
    document.addEventListener('pointerdown', pressed(true), true);
    document.addEventListener('pointerup', pressed(false), true);
    document.addEventListener('pointercancel', pressed(false), true);
    // Save and Cancel are pressed without leaving the text.
    host.addEventListener('mousedown', (event) => { if (event.target.closest?.('[data-wr-bar]')) event.preventDefault(); });
    host.addEventListener('click', (event) => {
      const box = event.target.closest?.('[data-wr]'), id = box?.dataset.wr, zone = zones.get(id);
      if (!zone) return;
      const data = event.target.closest('button')?.dataset;
      if (data) {
        if (data.wrSave !== undefined && current) finish(true, true);
        else if (data.wrCancel !== undefined && current) finish(false, true);
        else if (data.wrMore !== undefined) { if (!open.delete(id)) open.add(id); draw(id); boxOf(id)?.querySelector('[data-wr-more]')?.focus({ preventScroll: true }); }
        else if (data.wrRetry !== undefined) { const { text } = zone.failed; zone.value = text; zone.failed = undefined; zone.save(text); draw(id); }
        else if (data.wrDrop !== undefined) { zone.drop?.(); idle(); }
        return;
      }
      if (current?.id === id) { if (event.target.closest('a')) { event.preventDefault(); event.stopPropagation(); } return; }
      if (!event.target.closest('[data-wr-text]')) return;
      // Selecting words to copy them is not writing.
      const selection = win.getSelection?.();
      if (selection && !selection.isCollapsed && String(selection).trim()) return;
      start(id, { x: event.clientX, y: event.clientY });
    });
    host.addEventListener('focusout', (event) => {
      // Another window in front is not leaving the text.
      if (!current || event.target !== current.el || document.activeElement === current.el) return;
      finish(true);
    });
    host.addEventListener('keydown', (event) => {
      if (event.isComposing) return;
      const stop = () => { event.preventDefault(); event.stopImmediatePropagation(); };
      if (!inWriting(event)) {
        if (event.key === 'Enter' && event.target.matches?.('[data-wr-text]')) { stop(); start(event.target.closest('[data-wr]').dataset.wr); }
        return;
      }
      const { zone, el, id } = current;
      if (event.key === 'Escape') { stop(); finish(false, true); }
      else if (event.key === 'Enter' && (zone.line || event.metaKey || event.ctrlKey)) { stop(); finish(true, true); }
      else if (event.key === 'Tab') {
        stop();
        const at = win.getSelection?.()?.anchorNode, item = (at?.nodeType === 1 ? at : at?.parentElement)?.closest('li');
        if (!zone.line && item && el.contains(item)) { command(event.shiftKey ? 'outdent' : 'indent'); return; }
        // From a cell of a table to the next one.
        const cells = zone.line ? [...(el.closest('table')?.querySelectorAll('[data-wr]') || [])].map((box) => box.dataset.wr) : [], next = cells[cells.indexOf(id) + (event.shiftKey ? -1 : 1)];
        if (!next || !start(next)) finish(true, true);
      }
    }, true);
    host.addEventListener('input', (event) => { if (inWriting(event)) current.el.classList.toggle('pm-wr-blank', !current.el.textContent.trim() && !current.el.querySelector('li')); });
    host.addEventListener('beforeinput', (event) => {
      if (!inWriting(event)) return;
      // Only what is kept: bold, lists, code and links.
      if (/^format/.test(event.inputType || '') && event.inputType !== 'formatBold') { event.preventDefault(); return; }
      if (event.inputType !== 'insertText' || event.data !== ' ' || current.zone.line) return;
      // “- ” or “1. ” at the start of a line starts a list.
      const selection = win.getSelection(), node = selection.anchorNode;
      if (!selection.isCollapsed || node?.nodeType !== 3 || node.parentElement.closest('li')) return;
      const block = node.parentElement.closest('p,div'), range = document.createRange();
      range.setStart(current.el.contains(block) ? block : current.el, 0); range.setEnd(node, selection.anchorOffset);
      const mark = /^(?:([-*•])|1[.)])$/.exec(range.toString());
      if (!mark) return;
      event.preventDefault();
      selection.removeAllRanges(); selection.addRange(range);
      command('delete');
      command(mark[1] ? 'insertUnorderedList' : 'insertOrderedList');
    });
    host.addEventListener('drop', (event) => { if (inWriting(event)) event.preventDefault(); });
    host.addEventListener('paste', (event) => {
      if (!inWriting(event)) return;
      event.preventDefault();
      const plain = event.clipboardData?.getData('text/plain') || '', rich = event.clipboardData?.getData('text/html') || '';
      if (current.zone.line) { command('insertText', plain.replace(/\s+/g, ' ').trim()); return; }
      // An address pasted on selected words makes them a link.
      const selected = String(win.getSelection() || '').trim();
      if (selected && !selected.includes('\n') && /^https?:\/\/\S+$/.test(plain.trim())) { command('insertHTML', `<a class="vp-link vp-link--small pm-md-a" data-named href="${esc(plain.trim())}">${esc(selected)}</a>`); return; }
      const text = /<(?:li|a|b|strong|h[1-6]|table)\b/i.test(rich) ? writtenText(new win.DOMParser().parseFromString(rich, 'text/html').body) : plain;
      const html = textHtml(text, ''), one = /^<p>((?:(?!<\/?p>|<br>)[\s\S])*)<\/p>$/.exec(html);
      if (one && one[1] === esc(text.trim())) command('insertText', plain); else command('insertHTML', one ? one[1] : html);
    });
    return {
      /** One text of the page: { value, name, empty, line, required, lines, tag, cls, actions, failed, save(text), drop() }. */
      html(id, zone) { zones.set(id, zone); return `<div class="pm-wr${zone.line ? ' pm-wr-line' : ''}${zone.cls ? ` ${zone.cls}` : ''}" data-wr="${esc(id)}">${zoneHtml(id, zone)}</div>`; },
      start, release, focusOn,
      has: (id) => zones.has(id),
      /** Nothing is drawn again while this is true. */
      held: () => Boolean(current || leaving),
      /** The page is drawn again whatever is being written: save it first. */
      commit() { if (current) finish(true); leaving = undefined; },
      clear: () => zones.clear()
    };
  }
  function partBody(m, p, d, [id, name, kind], frozen) {
    const meta = d.meta?.discovery || {}, ref = refOf(d), subject = studySubject(m, p);
    if (kind === 'text') {
      const text = meta.parts?.[id], key = `${ref}|part|${id}`;
      if (frozen) return text ? `<div class="pm-md">${textHtml(text)}</div>` : '<p class="pm-quiet">Not written yet.</p>';
      return zone(key, { value: text, name, empty: 'Not written yet.', max: 20000, actions: text ? '' : `<button type="button" class="vp-link vp-link--small pm-wi-ask" data-pm-study-ask="${esc(`${ref}|${id}`)}">${icon('sparkles')} let the agent draft it</button>`,
        save: (value) => saveWritten({ id: key, text: value, ref, path: ['meta', 'discovery', 'parts', id], value: value || undefined, operation: 'set-discovery', change: { parts: { [id]: value || null } } }) });
    }
    if (kind === 'problem' || kind === 'impact') {
      const list = studyProblems(m, p, d), legacy = meta.parts?.[id];
      const rows = list.map((subject) => {
        const value = problemField(subject, kind), here = subject.ref === p.ref;
        const body = frozen ? value ? `<div class="pm-md">${textHtml(value)}</div>` : '<p class="pm-quiet">Not written yet.</p>'
          : textZone(subject, kind, { at: `@${ref}`, empty: 'Not written yet.', actions: here && kind === 'impact' && !value ? askLink('let the agent propose it', `study:${ref}`, 'impact') : '' });
        return `<div class="pm-st-pb">${list.length > 1 || !here ? `<button type="button" class="vp-link vp-link--small pm-left pm-st-pbt" data-pm-open="${esc(subject.ref)}">${kindShape('problem')}${esc(subject.node.label)}</button>` : ''}${body}</div>`;
      }).join('');
      const movable = legacy && list.length === 1 && !problemField(list[0], kind) && legacy.length <= 4000;
      const old = legacy ? `<div class="pm-st-legacy"><span class="pm-caption">Written in the study before it was read from the problem:</span><div class="pm-md">${textHtml(legacy)}</div>${frozen || !movable ? '' : `<div class="pm-row"><button type="button" class="vp-link vp-link--small" data-pm-move-part="${esc(JSON.stringify({ study: ref, part: id, problem: list[0].ref }))}">Move it to the problem</button></div>`}</div>` : '';
      return (rows || '<p class="pm-quiet">Link it to the problem it studies.</p>') + old;
    }
    if (kind === 'evidence') {
      const list = studyEvidence(m, p, d);
      return `${list.length ? `<ul class="pm-st-list">${list.map((item) => `<li><button type="button" class="vp-link vp-link--small pm-left" ${WORK_KINDS.has(kindOf(item)) ? `data-pm-open="${esc(refOf(item))}"` : `data-pm-node="${esc(item.id)}"`}>${esc(item.label)}</button> <span class="pm-caption">${esc([KIND_LABELS[kindOf(item)] || kindOf(item), day(item.meta?.origin?.date || item.meta?.createdAt)].filter(Boolean).join(' · '))}</span></li>`).join('')}</ul>` : '<p class="pm-quiet">No evidence linked yet.</p>'}${frozen || p.kind !== 'problem' ? '' : '<div class="pm-row"><button type="button" class="vp-link vp-link--small" data-pm-picker="evidence">+ Link evidence</button></div>'}`;
    }
    if (kind === 'outcome') {
      const list = studyProblems(m, p, d);
      if (list.length > 1) return list.map((item) => `<div class="pm-st-pb"><button type="button" class="vp-link vp-link--small pm-left pm-st-pbt" data-pm-open="${esc(item.ref)}">${kindShape('problem')}${esc(item.node.label)}</button>${hasOutcome(item.pm.outcome) ? outcomeView(m, item.pm.outcome, false) : '<p class="pm-quiet">Not written yet.</p>'}</div>`).join('');
      const one = list[0], o = one?.pm.outcome;
      return hasOutcome(o) ? outcomeView(m, o, false) : `<p class="pm-quiet">${one ? 'Not written yet: it is the problem’s expected outcome.' : 'Link it to the problem it studies.'}</p>${one === p && !frozen ? `<div class="pm-row"><button type="button" class="vp-link vp-link--small" ${toWrite(p.ref, 'outcome|summary', 'outcome')}>Write the expected outcome</button></div>` : ''}`;
    }
    if (kind === 'hypotheses') {
      const hypotheses = Array.isArray(meta.hypotheses) ? meta.hypotheses : [];
      return `${hypotheses.length ? hypotheses.map((h, index) => `<div class="pm-row">${frozen ? `<span class="pm-grow">${esc(h.statement)}</span>` : hypothesisZone(ref, h, index, hypotheses)}${frozen ? sticker(label(HYPOTHESIS_STATUSES, h.status) || h.status, h.status === 'supported' ? 'positive' : h.status === 'refuted' ? 'negative' : 'neutral') : `${select(`data-pm-hypothesis="${esc(ref)}:${index}" aria-label="Status"`, HYPOTHESIS_STATUSES, h.status)}${btn('Remove', 'tertiary', `data-pm-hypothesis-remove="${esc(ref)}:${index}"`)}`}</div>`).join('') : '<p class="pm-quiet">None yet. What you believe about the problem (who, how often, what it costs), never about a solution.</p>'}
        ${frozen ? '' : `<form class="pm-row" data-pm-form="hypothesis" data-pm-ref="${esc(ref)}"><div class="vp-input-container pm-grow"><input class="vp-input vp-input--small" name="statement" maxlength="500" placeholder="e.g. Store pickers lose 10 minutes per order at peak"></div>${btn('Add', 'secondary', 'type="submit"')}</form>`}`;
    }
    const sols = unique(studyProblems(m, p, d).flatMap((item) => item.solutions));
    return `${sols.length ? `<ul class="pm-st-list">${sols.map((node) => { const [text, tone] = solutionPhase(node); return `<li>${kindShape(kindOf(node))} <button type="button" class="vp-link vp-link--small pm-left" ${WORK_KINDS.has(kindOf(node)) ? `data-pm-open="${esc(refOf(node))}"` : `data-pm-node="${esc(node.id)}"`}>${esc(node.label)}</button> ${sticker(text, tone)}</li>`; }).join('')}</ul>` : '<p class="pm-quiet">No solution yet: add the ways to solve it as solutions.</p>'}${frozen || p.kind !== 'problem' ? '' : '<div class="pm-row"><button type="button" class="vp-link vp-link--small" data-pm-picker="add-solution">+ Add a solution</button></div>'}`;
  }
  function hypothesisZone(ref, h, index, list) {
    const id = `${ref}|hypothesis|${index}`;
    return zone(id, { line: true, bare: true, required: true, cls: 'pm-grow', value: h.statement, name: 'Hypothesis', max: 500, save: (text) => { const next = list.map((item, at) => at === index ? { ...item, statement: text } : item); saveWritten({ id, text, ref, path: ['meta', 'discovery', 'hypotheses'], value: next, operation: 'set-discovery', change: { hypotheses: next } }); } });
  }
  /** A study opened in place: its controls, its parts with what is written, and its tools. */
  function studyCard(m, p, d) {
    const meta = d.meta?.discovery || { phase: 'framing' }, ref = refOf(d), parts = partsOf(d), handed = meta.handoff;
    const filled = parts.filter((part) => partFilled(m, p, d, part)).length;
    const controls = `<div class="pm-fields"><label class="pm-field"><span>Phase</span>${select(`data-pm-discovery="${esc(ref)}" data-pm-dfield="phase"`, DISCOVERY_PHASES, meta.phase)}</label>${meta.phase === 'concluded' && templateOf(d) === 'discovery' ? `<label class="pm-field"><span>Conclusion</span>${select(`data-pm-discovery="${esc(ref)}" data-pm-dfield="outcome"`, OUTCOMES, meta.outcome, 'Choose…')}</label>` : ''}<label class="pm-field"><span>Decision date</span>${input(`type="date" data-pm-discovery="${esc(ref)}" data-pm-dfield="targetEndAt"`, String(meta.targetEndAt || '').slice(0, 10))}</label></div>`;
    const tools = `<div class="pm-row">${btn('Present', 'secondary', `data-pm-present="${esc(ref)}"`)}${btn('Copy for a doc', 'tertiary', `data-pm-copy-study="${esc(ref)}"`)}${!handed && (p.kind === 'feature' || templateOf(d) === 'functional_design') ? btn('Send to BMAD', 'tertiary', `data-pm-bmad="${esc(ref)}"`) : ''}<span class="pm-caption pm-push">${esc(`${filled} of ${parts.length} parts`)}</span></div>`;
    const map = `<div class="pm-st-map">${parts.map((part) => { const ok = partFilled(m, p, d, part); return `<span class="pm-st-pt${ok ? ' pm-st-ok' : ''}"><i aria-hidden="true">${ok ? '✓' : ''}</i>${esc(part[1])}</span>`; }).join('')}</div>`;
    const sections = parts.map((part) => `<div class="pm-st-part"><div class="pm-st-lab"><b>${esc(part[1])}</b><span class="pm-caption">${esc(part[3])}</span></div><div class="pm-st-body">${partBody(m, p, d, part, Boolean(handed))}</div></div>`).join('');
    const handedNote = handed ? `<div class="pm-st-handoff" role="note">Continued in BMAD since ${esc(day(handed.at))}${handed.to ? ` · ${esc(handed.to)}` : ''}: the spec lives there now, this study stays as it was sent.</div>` : '';
    return `<div class="pm-st-card">${handedNote}${controls}${tools}${copyBox(ref)}${promptBox(`study:${ref}`)}${map}${sections}</div>`;
  }
  /** The study as Markdown, to paste in a Google Doc: titles, lists and the indicators' table. */
  function studyMarkdown(m, p, d) {
    const meta = d.meta?.discovery || {}, subject = studySubject(m, p);
    const lines = [`# ${d.label}`, '', `*${[label(TEMPLATES, templateOf(d)) || 'Study', p.node.label, meta.phase === 'concluded' ? 'concluded' : label(DISCOVERY_PHASES, meta.phase) || '', meta.startedAt ? `started ${day(meta.startedAt)}` : '', meta.concludedAt ? `concluded ${day(meta.concludedAt)}` : ''].filter(Boolean).join(' · ')}*`, ''];
    partsOf(d).forEach(([id, name, kind], index) => {
      lines.push(`## ${index + 1}. ${name}`, '');
      if (kind === 'text') lines.push(meta.parts?.[id] || '_Not written yet._');
      else if (kind === 'problem' || kind === 'impact') {
        const list = studyProblems(m, p, d);
        for (const item of list) lines.push(...(list.length > 1 ? [`**${item.node.label}**`, ''] : []), problemField(item, kind) || '_Not written yet._', '');
        if (meta.parts?.[id]) lines.push(meta.parts[id]);
        if (!list.length && !meta.parts?.[id]) lines.push('_Not written yet._');
      }
      else if (kind === 'evidence') { const list = studyEvidence(m, p, d); lines.push(...(list.length ? list.map((item) => `- ${item.label} (${[KIND_LABELS[kindOf(item)] || kindOf(item), day(item.meta?.origin?.date || item.meta?.createdAt)].filter(Boolean).join(', ')})`) : ['_None yet._'])); }
      else if (kind === 'outcome') {
        const o = studyProblems(m, p, d)[0]?.pm.outcome ?? subject?.pm.outcome, list = indicatorsOf(o);
        if (o?.summary) lines.push(o.summary, '');
        if (list.length) lines.push('| Indicator | Today | Target | When |', '| --- | --- | --- | --- |', ...list.map((i) => `| ${i.label} | ${i.baseline || '—'} | ${i.target || '—'} | ${i.measureAt || '—'} |`), '');
        if (o?.guardrails?.length) lines.push(`Must not get worse: ${o.guardrails.join(' · ')}`);
        if (!o?.summary && !list.length) lines.push('_Not written yet._');
      } else if (kind === 'hypotheses') { const list = meta.hypotheses || []; lines.push(...(list.length ? list.map((h) => `- ${h.statement} — ${label(HYPOTHESIS_STATUSES, h.status) || h.status}`) : ['_None yet._'])); }
      else { const sols = unique(studyProblems(m, p, d).flatMap((item) => item.solutions)); lines.push(...(sols.length ? sols.map((node) => `- ${node.label} — ${solutionPhase(node)[0]}`) : ['_None yet._'])); }
      lines.push('');
    });
    if (meta.handoff) lines.push(`_Continued in BMAD since ${day(meta.handoff.at)}${meta.handoff.to ? `: ${meta.handoff.to}` : ''}._`);
    return lines.join('\n').trim() + '\n';
  }
  /** After Copy for a doc: done, or the text to copy by hand when the clipboard is not available. */
  function copyBox(ref) {
    if (ui.copied?.ref !== ref) return '';
    return ui.copied.text ? `<div class="pm-ask"><div class="pm-ask-head"><b>Copy it by hand</b><span class="pm-caption">The clipboard is not available here: the text is selected, copy it, then paste it in a Google Doc.</span></div><textarea class="vp-textarea" rows="8" readonly data-pm-copy-text>${esc(ui.copied.text)}</textarea><div class="pm-row">${btn('Close', 'tertiary', 'data-pm-copy-close')}</div></div>`
      : `<div class="pm-ask-status pm-ask-ok" role="status">Copied: paste it in a Google Doc, titles, lists and table included.</div>`;
  }
  function copyStudy(ref) {
    const m = model(), p = currentItem(), d = m.byRef.get(ref);
    if (!p || !d) return;
    const text = studyMarkdown(m, p, d);
    const fallback = () => { ui.copied = { ref, text }; render(true); const area = root.querySelector('[data-pm-copy-text]'); area?.focus(); area?.select(); };
    try {
      // Formatted text for a Google Doc (titles, lists, the table), with the Markdown as plain text.
      const box = root.ownerDocument.createElement('div');
      box.innerHTML = presentScreen(m, p, d);
      box.querySelectorAll('.pm-doc-tools, .pm-ask, .pm-ask-status, button').forEach((element) => element.remove());
      const clipboard = win.navigator.clipboard, Item = win.ClipboardItem;
      const done = clipboard?.write && Item
        ? clipboard.write([new Item({ 'text/html': new win.Blob([box.innerHTML], { type: 'text/html' }), 'text/plain': new win.Blob([text], { type: 'text/plain' }) })])
        : clipboard?.writeText?.(text);
      if (!done) { fallback(); return; }
      done.then(() => { ui.copied = { ref }; render(true); }, fallback);
    } catch { fallback(); }
  }
  /** Present: the study as a one-page document, nothing to click, to show in a meeting. */
  function presentScreen(m, p, d) {
    const meta = d.meta?.discovery || {}, subject = studySubject(m, p);
    const sections = partsOf(d).map((part, index) => {
      const [id, name, kind] = part;
      let body;
      if (kind === 'text') body = meta.parts?.[id] ? textHtml(meta.parts[id]) : '<p class="pm-quiet">Not written yet.</p>';
      else if (kind === 'evidence') { const list = studyEvidence(m, p); body = list.length ? `<ul>${list.map((item) => `<li>${esc(item.label)} <span class="pm-caption">· ${esc([KIND_LABELS[kindOf(item)] || kindOf(item), day(item.meta?.origin?.date || item.meta?.createdAt)].filter(Boolean).join(', '))}</span></li>`).join('')}</ul>` : '<p class="pm-quiet">None yet.</p>'; }
      else if (kind === 'outcome') { const o = subject?.pm.outcome; body = o && (o.summary || indicatorsOf(o).length) ? outcomeView(m, o, false) : '<p class="pm-quiet">Not written yet.</p>'; }
      else if (kind === 'hypotheses') { const list = meta.hypotheses || []; body = list.length ? `<ul>${list.map((h) => `<li>${esc(h.statement)} — <b>${esc((label(HYPOTHESIS_STATUSES, h.status) || h.status).toLowerCase())}</b></li>`).join('')}</ul>` : '<p class="pm-quiet">None yet.</p>'; }
      else { const sols = subject?.solutions || []; body = sols.length ? `<ul>${sols.map((node) => `<li>${esc(node.label)} <span class="pm-caption">· ${esc(solutionPhase(node)[0].toLowerCase())}</span></li>`).join('')}</ul>` : '<p class="pm-quiet">None yet.</p>'; }
      return `<section class="pm-doc-s"><h2><span>${index + 1}</span>${esc(name)}</h2>${body}</section>`;
    }).join('');
    const when = [meta.phase === 'concluded' ? `Concluded${meta.concludedAt ? ` ${day(meta.concludedAt)}` : ''}` : `${label(DISCOVERY_PHASES, meta.phase) || 'Framing'}${meta.targetEndAt ? ` · decision planned ${day(meta.targetEndAt)}` : ''}`, meta.startedAt ? `started ${day(meta.startedAt)}` : ''].filter(Boolean).join(' · ');
    return `<div class="pm-doc"><div class="pm-row pm-doc-tools"><button type="button" class="vp-link vp-link--small pm-left" data-pm-present-close>${icon('arrow-left')} Back to ${esc(p.node.label)}</button><span class="pm-push"></span>${btn('Copy for a doc', 'secondary', `data-pm-copy-study="${esc(refOf(d))}"`)}</div>${copyBox(refOf(d))}
      <div class="pm-doc-kick">${esc([label(TEMPLATES, templateOf(d)) || 'Study', ...(p.row?.products || p.products).map((product) => product.label)].join(' · '))}</div><h1 class="pm-doc-h">${esc(d.label)}</h1><p class="pm-caption">${esc(when)} · about ${esc(p.node.label)}</p>
      ${meta.handoff ? `<div class="pm-st-handoff">Continued in BMAD since ${esc(day(meta.handoff.at))}${meta.handoff.to ? ` · ${esc(meta.handoff.to)}` : ''}</div>` : ''}${sections}</div>`;
  }

  /** A problem's solutions: where each one is, its quarter and priority. */
  function solutionsSection(m, p) {
    if (p.kind !== 'problem' || (!p.solutions.length && ui.picker !== 'add-solution')) return '';
    const deciding = subItems(p).length > 0 && p.step?.id === 'solution' && p.state !== 'closed';
    const caption = !p.solutions.length ? '' : deciding ? `${p.solutions.length} · to decide` : p.pm.decision?.at ? `decided ${day(p.pm.decision.at)}` : `${p.solutions.length} proposed`;
    const rows = deciding ? '' : p.solutions.map((node) => {
      const spm = pmOf(node), [text, tone] = solutionPhase(node), q = plannedQuarter(spm), off = spm.state === 'closed' && spm.closure !== 'solved';
      return `<div class="pm-sol${off ? ' pm-sol-off' : ''}"><span class="pm-sol-t">${kindShape(kindOf(node))}<button type="button" class="vp-link vp-link--small pm-left" ${WORK_KINDS.has(kindOf(node)) ? `data-pm-open="${esc(refOf(node))}"` : `data-pm-node="${esc(node.id)}"`}>${esc(node.label)}</button></span><span>${sticker(text, tone)}</span><span class="pm-caption">${esc(q ? quarterName(q) : '—')}</span><span class="pm-caption">${spm.level ? `<i class="pm-wi-dot pm-wi-dot-${esc(spm.level)}"></i>${esc(spm.level.toUpperCase())}` : ''}</span></div>`;
    }).join('');
    const empty = !p.solutions.length ? '<p class="pm-quiet">The parts of the solution: each one has its own page and its own step.</p>' : '';
    return `<section class="pm-wi-sec" aria-label="Sub-items"><div class="pm-wi-sec-h"><h2>Sub-items</h2>${caption ? `<span class="pm-caption">${esc(caption)}</span>` : ''}<span class="pm-push">${deciding || ui.picker === 'add-solution' ? '' : '<button type="button" class="vp-link vp-link--small" data-pm-picker="add-solution">+ Add a sub-item</button>'}</span></div>
      ${!deciding && ui.picker === 'add-solution' ? addSolutionForm() : ''}${empty}${rows ? `<div class="pm-sols">${rows}</div>` : ''}${deciding ? decisionForm(p) + promptBox('decide') : ''}</section>`;
  }
  const addSolutionForm = () => `<form class="pm-card pm-form" data-pm-form="add-solution"><label class="pm-field"><span>Sub-item</span>${input('name="label" required maxlength="300" placeholder="e.g. Delivery date of each parcel in the summary"')}</label><label class="pm-field"><span>What it is, in a line</span>${input('name="description" maxlength="2000"')}</label><div class="pm-row">${btn('Add the sub-item', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</div></form>`;

  /** The Decide step of a problem: for each solution, go (with its quarter and priority), study first, later, or drop. */
  function decisionForm(p) {
    const sols = p.solutions.filter((node) => kindOf(node) === 'feature' && !(pmOf(node).state === 'closed' && pmOf(node).closure === 'solved'));
    const add = ui.picker === 'add-solution' ? addSolutionForm() : '<div class="pm-row"><button type="button" class="vp-link vp-link--small" data-pm-picker="add-solution">+ Add a sub-item to decide</button></div>';
    if (!sols.length) return `<p class="pm-caption">No sub-item to decide on yet.</p>${add}`;
    const quarters = [...quarterChoices(), 'later'].map((id) => [id, id === currentQuarter() ? `${quarterName(id)} · now` : quarterName(id)]);
    const rows = sols.map((node) => {
      const spm = pmOf(node), ref = refOf(node);
      return `<tr data-pm-dec="${esc(ref)}"><td>${kindShape('feature')} <button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(ref)}">${esc(node.label)}</button></td><td>${esc(label(LEVELS, spm.value) || '—')}</td><td>${esc(label(LEVELS, spm.effort) || '—')}</td>
        <td>${select('name="choice" aria-label="Decision"', CHOICES, spm.choice, 'Choose…')}</td><td>${select('name="quarter" aria-label="Quarter"', quarters, spm.quarter, '—')}</td><td>${select('name="level" aria-label="Priority"', LEVEL_LIST.map(([id]) => [id, id.toUpperCase()]), spm.level, '—')}</td></tr>`;
    }).join('');
    return `<form class="pm-dec" data-pm-form="decide"><div class="pm-dec-wrap"><table class="pm-dec-t"><thead><tr><th>Sub-item</th><th>Value</th><th>Effort</th><th>Decision</th><th>Quarter</th><th>Priority</th></tr></thead><tbody>${rows}</tbody></table></div>
      <label class="pm-field"><span>Why this decision <span class="pm-caption">· optional · reused in the answers to the people who asked</span></span><textarea class="vp-textarea" name="reason" rows="2" maxlength="2000">${esc(p.pm.decision?.reason || '')}</textarea></label>
      <div class="pm-row">${btn('Record the decision', '', 'type="submit"')}${askLink('prepare it with the agent', 'decide', 'decide')}<span class="pm-caption pm-push">Quarter and priority apply to the sub-items you go with.</span></div></form>${add}`;
  }

  /** The journey: how the need moved, from the first signal to today, then what comes next. */
  function journeySection(m, p) {
    const events = [];
    const add = (at, kind, title, detail = '', chips = []) => { const when = String(at || '').slice(0, 10); if (/^\d{4}-\d{2}-\d{2}$/.test(when)) events.push({ at: when, kind, title, detail, chips }); };
    const byDay = new Map();
    for (const item of p.evidence) {
      const at = String(item.meta?.origin?.date || item.meta?.createdAt || '').slice(0, 10);
      if (!byDay.has(at)) byDay.set(at, []);
      byDay.get(at).push(item);
    }
    for (const [at, items] of byDay) add(at, 'signal', items.length === 1 ? `${KIND_LABELS[kindOf(items[0])] || 'Evidence'} added` : `${items.length} pieces of evidence added`, '', items);
    for (const entry of p.asked) { const people = (entry.who || []).map((ref) => m.byRef.get(ref)?.label).filter(Boolean).join(', '); add(entry.at, 'request', `${people || 'Someone'} asks: ${entry.label}`); }
    add(p.node.meta?.createdAt, 'added', 'Added to your work items');
    for (const d of p.discoveries) {
      const meta = d.meta?.discovery || {}, name = label(TEMPLATES, templateOf(d)) || 'Study';
      add(meta.startedAt || d.meta?.createdAt, 'study', `${name} started: ${d.label}`);
      if (meta.phase === 'concluded') add(meta.concludedAt, 'study', `${name} concluded: ${d.label}`, meta.outcome ? label(OUTCOMES, meta.outcome) : '');
    }
    if (p.pm.decision?.at) {
      const count = (choice) => p.solutions.filter((node) => pmOf(node).choice === choice && pmOf(node).choiceAt === p.pm.decision.at).length;
      const parts = [['go', 'go'], ['study', 'study first'], ['later', 'later'], ['drop', 'drop']].map(([id, text]) => count(id) ? `${count(id)} ${text}` : '').filter(Boolean);
      add(p.pm.decision.at, 'decision', parts.length ? `Decision: ${parts.join(' · ')}` : 'Decision recorded', p.pm.decision.reason || '');
    }
    for (const event of p.pm.history || []) add(event.at, event.kind, event.title);
    if (p.pm.choiceAt) add(p.pm.choiceAt, 'decision', `Decided with its main item: ${(label(CHOICES, p.pm.choice) || '').toLowerCase()}`);
    if (p.kind === 'problem') for (const node of p.solutions) { const spm = pmOf(node); if (spm.state === 'closed' && spm.closure === 'solved') add(spm.stateSince, 'delivered', `Delivered: ${node.label}`); }
    if (p.state === 'closed' && p.pm.stateSince) add(p.pm.stateSince, 'closed', `Closed · ${(label(CLOSURES, p.pm.closure) || 'done').toLowerCase()}`);
    for (const link of p.row?.sheets || []) for (const event of link.events || []) add(event.at, 'sheet', `${event.kind === 'sent' ? 'Written in' : event.kind === 'linked' ? 'Linked to' : 'Read from'} ${link.sheetLabel}`, event.text);
    for (const run of collectOf(p.ref).runs || []) add(run.at, 'collect', run.declined || !run.kept ? `Collected: ${run.found} found, nothing kept` : `Collected: ${run.found} found, ${run.kept} kept`);
    events.sort((a, b) => a.at.localeCompare(b.at));
    // Today, with every step in progress, then the steps still to do.
    const mine = p.state === 'closed' ? [] : allSteps().filter((node) => p.steps.includes(node.id)), doing = mine.filter((node) => stepState(p, node.id) === 'doing');
    const next = mine.filter((node) => stepState(p, node.id) === 'todo');
    const DOTS = { signal: 'pm-jv-signal', request: 'pm-jv-request', promised: 'pm-jv-promised', waiting: 'pm-jv-waiting', added: 'pm-jv-added', study: 'pm-jv-study', decision: 'pm-jv-decision', delivered: 'pm-jv-delivered', closed: 'pm-jv-closed', sheet: 'pm-jv-sheet', collect: 'pm-jv-collect' };
    const KICKERS = { signal: 'Evidence', request: 'Asked', promised: 'Promised', waiting: 'Waiting on', added: 'Added', study: 'Study', decision: 'Decision', delivered: 'Delivered', closed: 'Closed', sheet: 'Shared sheet', collect: 'Collected' };
    const row = (event) => `<div class="pm-jv"><span class="pm-jv-d">${esc(day(event.at))}</span><span class="pm-jv-rail"><i class="${DOTS[event.kind] || ''}"></i></span><div class="pm-jv-c"><span class="pm-jv-k">${esc(KICKERS[event.kind] || '')}</span><b>${esc(event.title)}</b>${event.detail ? `<span class="pm-caption">${esc(event.detail)}</span>` : ''}${event.chips.length ? `<div class="pm-row pm-jv-chips">${event.chips.map((item) => `<button type="button" class="pm-jv-chip" ${WORK_KINDS.has(kindOf(item)) ? `data-pm-open="${esc(refOf(item))}"` : `data-pm-node="${esc(item.id)}"`}>${esc(item.label)}</button>`).join('')}</div>` : ''}</div></div>`;
    const waitsOn = p.row?.waitingOnMe ? 'waits on you' : p.facts.waitingOn ? `waits on ${whoText(p.facts.waitingOn.who)}` : p.pm.started ? 'under way' : '';
    const today = p.state === 'closed' ? '' : `<div class="pm-jv pm-jv-now"><span class="pm-jv-d">Today</span><span class="pm-jv-rail"><i></i></span><div class="pm-jv-c"><div class="pm-jv-nowline"><b>${esc(doing.map((node) => node.label).join(', ') || p.step?.label || 'Open')}</b>${waitsOn ? ` <span class="pm-caption">· ${esc(waitsOn)}</span>` : ''}</div></div></div>`;
    const future = next.map((node) => `<div class="pm-jv pm-jv-next"><span class="pm-jv-d">next</span><span class="pm-jv-rail"><i></i></span><div class="pm-jv-c"><span class="pm-jv-k">To do</span><b>${esc(node.label)}</b></div></div>`).join('');
    if (!events.length && !today) return '';
    return `<section class="pm-wi-sec" aria-label="Journey"><div class="pm-wi-sec-h"><h2>Journey</h2><span class="pm-caption">how the need moved, from the first signal to today</span></div><div class="pm-journey">${events.map(row).join('')}${today}${future}</div></section>`;
  }

  function detailScreen(m) {
    const node = m.byRef.get(ui.current);
    if (!node || !WORK_KINDS.has(kindOf(node))) { ui.current = undefined; return screen(m); }
    const p = itemInfo(m, node), tasks = p.row?.tasks || [];
    const presented = ui.present ? m.byRef.get(ui.present) : undefined;
    if (presented) return presentScreen(m, p, presented);
    const mainStudy = discoveryOf(p)?.node;
    const first = [...p.evidence].sort((a, b) => String(a.meta?.createdAt || '').localeCompare(String(b.meta?.createdAt || '')))[0];
    const where = p.state === 'closed' ? `Closed${p.pm.closure ? ` · ${label(CLOSURES, p.pm.closure).toLowerCase()}` : ''}` : p.step?.label;
    const sub = [where, p.node.meta?.createdAt ? `added ${day(p.node.meta.createdAt)}` : '', first ? `from ${first.label}` : '', p.pm.tracked === false ? 'set aside: not my work' : ''].filter(Boolean).join(' · ');
    const products = (p.row?.products || p.products).map((product) => product.label);
    const menu = `<details class="pm-menu"><summary class="vp-icon-button vp-icon-button--small vp-icon-button--tertiary" aria-label="More actions">⋯</summary><div class="pm-menu-list">
      <button type="button" data-pm-node="${esc(node.id)}">Open the memory card</button>
      ${p.pm.tracked === false ? `<button type="button" data-pm-retake="${esc(p.ref)}">Back to my work</button>` : `<button type="button" data-pm-dismiss="${esc(p.ref)}">Not my work</button>`}
      ${p.kind === 'feature' ? '<button type="button" data-pm-w-alone>Make it a work item of its own</button>' : subItems(p).length ? '' : '<button type="button" data-pm-picker="part-of">Make it a sub-item of…</button>'}
      ${p.state === 'closed' ? '' : '<button type="button" data-pm-picker="close">Close…</button>'}</div></details>`;
    const taskList = tasks.length ? tasks.map((task) => `<div class="pm-line"><button type="button" class="vp-link vp-link--small pm-left" data-pm-task="${esc(task.id)}">${esc(task.title)}</button><span class="pm-caption">${esc([task.status, task.deadline ? `due ${day(task.deadline)}` : '', task.nextAction || ''].filter(Boolean).join(' · '))}</span></div>`).join('') : '<p class="pm-quiet">Personal actions attached to this item (prepare a meeting, chase someone) appear here.</p>';
    return `<header class="pm-wi-head"><button type="button" class="vp-link vp-link--small pm-left" data-pm-action="back">${icon('arrow-left')} ${esc(label(VIEWS, ui.view) || 'Back')}</button>
        <div class="pm-wi-eyebrow">${factsOf(p).map((id) => `<span class="pm-wi-type pm-w-pill">${factShape(id)}${esc(factText(p, id))}</span>`).join('')}<div class="pm-wi-pv"><button type="button" class="pm-wi-type pm-w-add" data-pm-pop="type-head" aria-haspopup="menu" aria-expanded="${ui.pop === 'type-head'}">Good to know<span class="pm-wi-caret" aria-hidden="true">▾</span></button>${ui.pop === 'type-head' ? `<div class="pm-wi-menu" role="menu" data-pm-popover>${typeMenu(p)}</div>` : ''}</div>
          ${products.length ? `<span>${esc(products.join(', '))}</span>` : ''}${p.row?.plannedAfterDue ? sticker('Planned after its deadline', 'negative') : ''}</div>
        <div class="pm-wi-title">${textZone(p, 'title', { line: true, required: true, tag: 'h1' })}<div class="pm-row pm-wi-head-actions">${mainStudy ? btn('Present', 'secondary', `data-pm-present="${esc(refOf(mainStudy))}"`) : ''}${askBtn('Ask the agent', 'head', 'summary')}${menu}</div></div>
        <p class="pm-caption pm-wi-sub">${esc(sub)}</p>${ui.picker === 'part-of' ? picker('part-of', p) : ''}${promptBox('head')}</header>
      <div class="pm-wi-layout"><div class="pm-wi-main">
        ${whereItIs(m, p)}
        ${linksSection(p)}
        ${aboutSection(p, m)}
        ${sheetSection(p)}${promptBox('sheet-item')}
        ${foldable('answers', answersSection(m, p), answersSummary(p))}
        ${foldable('depends', dependsSection(m, p))}
        ${p.discoveries.length || ['new-discovery', 'discovery'].includes(ui.picker) ? foldable('studies', studiesSection(m, p), studySummary(p)) : ''}
        ${foldable('solutions', solutionsSection(m, p), plural(p.solutions.length, 'sub-item', 'sub-items'))}
        ${p.kind === 'problem' && !p.pm.outcome && ui.show !== 'outcome' ? '' : foldable('outcome', outcomeSection(m, p), p.pm.outcome?.summary ? p.pm.outcome.summary.slice(0, 140) : 'not written yet')}
        ${foldable('journey', journeySection(m, p), `${p.step?.label ? `today: ${p.step.label}` : ''}${first ? ` · first signal ${day(first.meta?.createdAt)}` : ''}`)}
        ${!p.evidence.length && ui.picker !== 'evidence' && ui.collect?.ref !== p.ref ? '' : foldable('evidence', historySection(p), plural(p.evidence.length, 'piece', 'pieces'))}
        ${addLine(p)}
        <div class="pm-folds">
          ${fold('tasks', 'Tasks', tasks.length || 'none', taskList)}
          ${mergedSection(p)}
        </div></div>
        ${propsAside(m, p)}</div>`;
  }

  /** What this item does not use yet, one click away: nothing is asked for. */
  function addLine(p) {
    const add = [['new-discovery', 'Study', !p.discoveries.length], ['outcome', 'Expected outcome', !p.pm.outcome && p.kind === 'problem'], ['impact', 'Impact', !p.pm.impact && p.kind === 'problem'], ['add-solution', 'Sub-items', !p.solutions.length && p.kind === 'problem'], ['evidence', 'Evidence', !p.evidence.length], ['add-link', 'Document or ticket', !linksOf(p).length]].filter(([id, , free]) => free && ui.picker !== id && ui.show !== id);
    return add.length && p.state !== 'closed' ? `<div class="pm-row pm-w-addline"><span class="pm-caption">Only if you need it</span>${add.map(([id, text]) => `<button type="button" class="vp-chip vp-chip--small" ${id === 'impact' ? toWrite(p.ref, 'impact', 'impact') : id === 'outcome' ? toWrite(p.ref, 'outcome|summary', 'outcome') : `data-pm-picker="${id}"`}>+ ${esc(text)}</button>`).join('')}</div>` : '';
  }

  const wfSettingsOf = (workflow) => JSON.parse(JSON.stringify(workflow?.settings || {}));
  const saveWfSettings = (id, settings, notice) => run('workflow-settings', { id, settings }, async () => { if (notice) ui.notice = notice; await loadWorkflows(); });
  /** One step: its name, who acts, what it is for, and what the agent does there. */
  function stepPanel(node) {
    return `<form class="pm-wfc-panel" data-pm-form="wf-step" data-pm-node="${esc(node.id)}">
      <div class="pm-row"><b>${esc(node.label)}</b><button type="button" class="vp-icon-button vp-icon-button--small vp-icon-button--tertiary pm-push" data-pm-wfc-close aria-label="Close">✕</button></div>
      <label class="pm-field"><span>Name</span>${input('name="label" maxlength="120" required', node.label)}</label>
      <label class="pm-field"><span>Who acts</span>${select('name="actor"', ACTORS, node.actor)}</label>
      <label class="pm-field"><span>What it is for</span><textarea class="vp-textarea" name="description" rows="3" maxlength="2000">${esc(node.description || '')}</textarea></label>
      <label class="pm-field"><span>What the agent does here</span><textarea class="vp-textarea" name="agentInstructions" rows="4" maxlength="2000">${esc(node.agentInstructions || '')}</textarea></label>
      <div class="pm-row">${btn('Save', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-wfc-close')}</div>
    </form>`;
  }
  /** Settings: the steps a work item can have. Their order is fixed; which ones an item needs is chosen on its page. */
  function stepsScreen() {
    const workflow = workflowOf('path'), steps = allSteps(), usual = new Set(USUAL_STEPS), changed = Boolean(Object.keys(workflow?.settings?.steps || {}).length), open = steps.find((node) => node.id === ui.wfcSel);
    const card = (node) => `<div class="pm-wfc${ui.wfcSel === node.id ? ' pm-wfc-sel' : ''}" role="button" tabindex="0" data-pm-wfc="${esc(node.id)}"><div class="pm-wfc-t">${esc(node.label)}</div><div class="pm-wfc-d">${esc(node.description || '')}</div>
      <div class="pm-wfc-meta"><span>${esc(label(ACTORS, node.actor) || '')}</span>${sticker(usual.has(node.id) ? 'By default' : 'When you need it', usual.has(node.id) ? 'info' : 'quiet')}</div></div>`;
    return `<section class="pm-wfs-main"><div class="pm-wfs-head"><div><h2>The steps of a work item</h2>
        <p class="pm-caption">A work item starts with ${esc(stepNames(USUAL_STEPS).join(', '))}. Its page adds the others or leaves some out, and the step it is at is read from what is filled in: you never move it.</p></div>
        <div class="pm-row">${changed ? btn('Reset my settings', 'tertiary', 'data-pm-wfc-reset') : ''}</div></div>
      <div class="pm-wfc-wrap${open ? ' pm-wfc-open' : ''}"><div class="pm-wfc-flow">${steps.map(card).join('<span class="pm-wfc-arrow" aria-hidden="true">→</span>')}</div>${open ? stepPanel(open) : ''}</div></section>`;
  }

  // Study templates: the parts of each, chosen by the user, for every study made from it.
  const templateOfId = (id) => (ui.studyTemplates || []).find((template) => template.id === id);
  const STT_WHY = { discovery: 'Is it real, how big, what result would prove it solved, what could solve it?', simple: 'The answer is nearly known: write it down to decide and present.', experiment: 'Test one risky belief before building.', functional_design: 'Explore how it could work, before it goes to BMAD.', feasibility: 'Can we, with whom, at what cost?' };
  const SOURCE_LABELS = { text: 'Written', problem: 'From the work item', impact: 'From the work item', evidence: 'From the memory', outcome: 'From the work item', hypotheses: 'From the study', solutions: 'Its sub-items' };
  /** Where a part's content comes from, as the study page shows it. */
  const partSource = (templateId, part) => SOURCE_LABELS[(STUDY_PARTS[templateId] || []).find((entry) => entry[0] === part.id)?.[2] || part.kind] || 'Written';
  function saveTemplate(id, change, notice) {
    const template = templateOfId(id), current = JSON.parse(JSON.stringify(template?.settings || {}));
    const next = change(current);
    const empty = !next.off?.length && !next.order?.length && !next.extra?.length;
    void run('study-template', { id, settings: empty ? null : next }, async () => { if (notice) ui.notice = notice; await loadWorkflows(); });
  }
  function studyTemplatesScreen() {
    const templates = ui.studyTemplates || [];
    if (!templates.length) return '<p class="pm-quiet">Loading the study templates…</p>';
    if (!templateOfId(ui.sttId)) ui.sttId = templates[0].id;
    const template = templateOfId(ui.sttId), parts = template.parts || [];
    const movable = parts.filter((part) => !part.locked);
    const card = (t) => { const off = (t.parts || []).filter((part) => part.off).length; return `<button type="button" class="pm-stt-card" data-vp="1" data-pm-stt="${esc(t.id)}" aria-current="${t.id === template.id}"><b>${esc(label(TEMPLATES, t.id) || t.id)}</b><span class="pm-caption">${esc(STT_WHY[t.id] || '')}</span><span class="pm-stt-mini">${esc((t.parts || []).filter((part) => !part.off).map((part) => part.label).join(' · '))}</span>${off ? sticker(`${off} part${off > 1 ? 's' : ''} off`, 'warning') : ''}</button>`; };
    const row = (part, at) => part.locked
      ? `<div class="pm-stt-part"><span></span><span class="pm-stt-lock" title="Every study ends with its decision">🔒</span><span class="pm-stt-l"><b>${esc(part.label)}</b><small class="pm-caption">${esc(part.hint || '')} Always last.</small></span><span class="pm-stt-src">Written</span></div>`
      : `<div class="pm-stt-part${part.off ? ' pm-stt-off' : ''}"><span class="pm-stt-move"><button type="button" data-pm-stt-move="${esc(part.id)}:-1"${at === 0 ? ' disabled' : ''} aria-label="Move ${esc(part.label)} up">▲</button><button type="button" data-pm-stt-move="${esc(part.id)}:1"${at === movable.length - 1 ? ' disabled' : ''} aria-label="Move ${esc(part.label)} down">▼</button></span>
          <input type="checkbox" data-vp-native data-pm-stt-part="${esc(part.id)}"${part.off ? '' : ' checked'} aria-label="Use ${esc(part.label)}">
          <span class="pm-stt-l"><b>${esc(part.label)}</b><small class="pm-caption">${esc(part.hint || '')}</small></span>
          <span class="pm-row">${part.own ? `<span class="pm-stt-src">Yours</span><button type="button" class="vp-link vp-link--small" data-pm-stt-remove="${esc(part.id)}">Remove</button>` : `<span class="pm-stt-src">${esc(partSource(template.id, part))}</span>`}</span></div>`;
    const used = parts.filter((part) => !part.off);
    const settingsSet = Boolean(template.settings && (template.settings.off?.length || template.settings.order?.length || template.settings.extra?.length));
    return `<div class="pm-stt-cards">${templates.map(card).join('')}</div>
      <div class="pm-stt-editor"><section class="pm-stt-main">
        <div class="pm-wfs-head"><div><h2>${esc(label(TEMPLATES, template.id) || template.id)} ${sticker('Built-in', 'info')}</h2><p class="pm-caption">${esc(STT_WHY[template.id] || '')}</p></div>
          <div class="pm-row">${settingsSet ? btn('Reset my settings', 'tertiary', `data-pm-stt-reset="${esc(template.id)}"`) : ''}</div></div>
        <div class="pm-stt-parts">${movable.map(row).join('')}${parts.filter((part) => part.locked).map(row).join('')}</div>
        ${ui.sttAdding ? `<form class="pm-form pm-stt-add" data-pm-form="stt-add"><div class="pm-fields"><label class="pm-field"><span>Name of the part</span>${input('name="label" maxlength="80" required placeholder="e.g. Field visits"')}</label><label class="pm-field"><span>What it holds</span>${input('name="hint" maxlength="200" placeholder="e.g. What we saw in stores"')}</label></div><div class="pm-row">${btn('Add the part', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-stt-adding')}</div></form>` : `<button type="button" class="vp-link vp-link--small pm-left" data-pm-stt-adding>+ Add a part</button>`}
        <p class="pm-caption">Your choice applies to every study made from this template. A part you turn off is hidden from the studies; what was already written in it is kept, and shows again if you turn it back on.</p>
      </section>
      <aside class="pm-stt-side"><b>A ${esc((label(TEMPLATES, template.id) || template.id).toLowerCase())} study reads</b>${used.map((part, at) => `<div class="pm-stt-p"><b>${at + 1}. ${esc(part.label)}</b><span>${esc(part.hint || '')}</span></div>`).join('')}</aside></div>`;
  }

  function workflowsScreen() {
    if (ui.workflows === undefined) return `<div class="pm-body"><p class="pm-quiet">${ui.workflowsError ? esc(ui.workflowsError) : 'Loading the steps…'}</p>${ui.workflowsError ? btn('Retry', 'secondary', 'data-pm-action="reload-workflows"') : ''}</div>`;
    return ui.section === 'studies' ? studyTemplatesScreen() : stepsScreen();
  }

  // Today: the PM's day. On the left what you have to do (what waits on you, the quarter's commitments,
  // your tasks); on the right who waits for an answer, what is new, and the outcomes to follow.
  const agentAskPurpose = (p, text, purpose, link) => `<button type="button" class="${link ? 'vp-link vp-link--small pm-wi-ask' : 'vp-button vp-button--small vp-button--secondary'}" data-pm-ask="${esc(p.ref)}" data-pm-purpose="${purpose}">${icon('sparkles')} ${esc(text)}</button>`;

  /** The one move a work item asks for now, as a button that opens it. */
  function nextMove(p, primary) {
    const open = `data-pm-open="${esc(p.ref)}"`, text = p.state === 'closed' || !p.row?.waitingOnMe ? 'Open'
      : { problem: 'Write the problem', study: runningStudy(p) ? 'Conclude the study' : 'Start a study', solution: subItems(p).length || p.kind === 'feature' ? 'Decide' : 'Write the solution', plan: 'Choose a quarter', spec: 'Link the spec', follow_up: toAnswer(p) ? 'Answer' : 'Follow up' }[p.step?.id] || 'Open';
    return btn(text, primary && text !== 'Open' ? '' : 'secondary', open);
  }

  const tdWhy = (text, tone = '') => `<span class="pm-td-why${tone ? ` pm-td-${tone}` : ''}">${esc(text)}</span>`;
  const tdTitle = (p) => `<div class="pm-td-title">${factSquare(p)}<button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(p.ref)}">${esc(p.node.label)}</button></div>`;
  const tdWhere = (p) => [(p.row?.products || p.products).map((product) => product.label).join(', '), p.step?.label || ''].filter(Boolean).join(' · ');
  const daysAgo = (iso) => { const t = Date.parse(iso || ''); return Number.isNaN(t) ? undefined : Math.max(0, Math.floor((Date.now() - t) / 86400000)); };
  const phaseOf = (p) => ['closed', 'measuring'].includes(p.state) ? 'done' : p.state === 'delivery' ? 'delivery' : p.trail?.length ? 'shaping' : 'new';

  // Today's layout: blocks in four areas (top and bottom span the page, two columns between).
  // "Edit the page" lets you drag each block, move it with its arrows, hide it or bring it back.
  const TD_BLOCKS = [['waiting', 'Waiting on you', 'main'], ['quarter', 'Planned this quarter', 'main'], ['tasks', 'Your tasks this week', 'main'],
    ['answers', 'Waiting for your answer', 'side'], ['new', 'New since your last working day', 'side'], ['outcomes', 'Outcomes to follow', 'side'], ['more', 'My mission · Also to review', 'bottom']];
  const TD_ZONES = [['top', 'Top, full width'], ['main', 'Left column'], ['side', 'Right column'], ['bottom', 'Bottom, full width']];
  const tdBlock = (id) => TD_BLOCKS.find(([candidate]) => candidate === id);
  function tdLayout() {
    const saved = ui.tdLayout || getState()?.todayLayout || {};
    const hidden = new Set((Array.isArray(saved.hidden) ? saved.hidden : []).filter(tdBlock));
    const zones = Object.fromEntries(TD_ZONES.map(([zone]) => [zone, []])), placed = new Set();
    for (const [zone] of TD_ZONES) for (const id of (Array.isArray(saved.zones?.[zone]) ? saved.zones[zone] : [])) if (tdBlock(id) && !placed.has(id) && !hidden.has(id)) { zones[zone].push(id); placed.add(id); }
    // A block the saved layout does not know yet (a new type) appears in its default area.
    for (const [id, , zone] of TD_BLOCKS) if (!placed.has(id) && !hidden.has(id)) zones[zone].push(id);
    return { zones, hidden: [...hidden] };
  }
  function tdSave(layout) { ui.tdLayout = layout; postMessage({ type: 'saveTodayLayout', layout }); render(true); }
  function tdMove(id, zone, index) {
    const layout = tdLayout();
    for (const list of Object.values(layout.zones)) { const at = list.indexOf(id); if (at >= 0) list.splice(at, 1); }
    layout.hidden = layout.hidden.filter((hiddenId) => hiddenId !== id);
    const target = layout.zones[zone];
    target.splice(Math.max(0, Math.min(index ?? target.length, target.length)), 0, id);
    tdSave(layout);
  }
  function tdShift(id, step) {
    const layout = tdLayout(), zone = Object.keys(layout.zones).find((key) => layout.zones[key].includes(id));
    if (!zone) return;
    const at = layout.zones[zone].indexOf(id);
    if (at + step >= 0 && at + step < layout.zones[zone].length) { tdMove(id, zone, at + step); return; }
    // Past the first or last place: the block goes to the area above or below.
    const order = TD_ZONES.map(([key]) => key), next = order[order.indexOf(zone) + (step < 0 ? -1 : 1)];
    if (next) tdMove(id, next, step < 0 ? undefined : 0);
  }
  function tdHide(id) { const layout = tdLayout(); for (const list of Object.values(layout.zones)) { const at = list.indexOf(id); if (at >= 0) list.splice(at, 1); } layout.hidden = [...new Set([...layout.hidden, id])]; tdSave(layout); }

  // Edit mode: drag a block to another place or area; a line shows where it lands.
  function tdDropTarget(event) {
    const zone = event.target.closest?.('[data-td-zone]');
    if (!zone || !root.contains(zone)) return undefined;
    const others = [...zone.querySelectorAll(':scope > [data-td-block]')].filter((element) => element.dataset.tdBlock !== ui.tdDrag);
    const before = others.find((element) => { const box = element.getBoundingClientRect(); return event.clientY < box.top + box.height / 2; });
    return { zone, before, index: before ? others.indexOf(before) : others.length };
  }
  const tdClearMarks = () => root.querySelectorAll('.pm-td-drop-before, .pm-td-drop-end').forEach((element) => element.classList.remove('pm-td-drop-before', 'pm-td-drop-end'));
  function onDragStart(event) {
    const block = event.target.closest?.('[data-td-block]');
    if (!todayMode || !ui.tdEdit || !block || event.target.closest('select, button')) return;
    ui.tdDrag = block.dataset.tdBlock;
    if (event.dataTransfer) { event.dataTransfer.setData('text/plain', ui.tdDrag); event.dataTransfer.effectAllowed = 'move'; }
    block.classList.add('pm-td-dragging');
  }
  function onDragOver(event) {
    if (!ui.tdDrag) return;
    const target = tdDropTarget(event);
    if (!target) return;
    event.preventDefault();
    tdClearMarks();
    if (target.before) target.before.classList.add('pm-td-drop-before'); else target.zone.classList.add('pm-td-drop-end');
  }
  function onDrop(event) {
    if (!ui.tdDrag) return;
    const target = tdDropTarget(event), id = ui.tdDrag;
    ui.tdDrag = undefined; tdClearMarks();
    if (!target) { render(); return; }
    event.preventDefault();
    tdMove(id, target.zone.dataset.tdZone, target.index);
  }
  function onDragEnd() { if (ui.tdDrag) { ui.tdDrag = undefined; tdClearMarks(); render(); } }

  function todayLayoutHtml(blocks) {
    const layout = tdLayout(), edit = Boolean(ui.tdEdit);
    const block = (id, zone, index, count) => {
      const html = blocks[id] || '';
      if (!edit) return html;
      const [, title] = tdBlock(id);
      const zoneSelect = `<select class="pm-td-zone-pick" data-vp-native data-pm-td-zone="${id}" aria-label="Where ${esc(title)} shows">${TD_ZONES.map(([key, name]) => `<option value="${key}"${key === zone ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select>`;
      return `<div class="pm-td-block" draggable="true" data-td-block="${id}"><div class="pm-td-handle"><span class="pm-td-grip" aria-hidden="true">⠿</span><b>${esc(title)}</b>
        <span class="pm-td-tools"><button type="button" class="pm-td-tool" data-pm-td-move="${id}|-1" aria-label="Move ${esc(title)} up"${zone === 'top' && index === 0 ? ' disabled' : ''}>↑</button><button type="button" class="pm-td-tool" data-pm-td-move="${id}|1" aria-label="Move ${esc(title)} down"${zone === 'bottom' && index === count - 1 ? ' disabled' : ''}>↓</button>${zoneSelect}<button type="button" class="pm-td-tool" data-pm-td-hide="${id}">Hide</button></span></div>
        <div class="pm-td-preview" aria-hidden="true" inert>${html || '<p class="pm-quiet">Nothing to show right now: the block appears when there is.</p>'}</div></div>`;
    };
    const zone = (key) => { const ids = layout.zones[key].filter((id) => edit || blocks[id]);
      const body = ids.map((id, index) => block(id, key, index, ids.length)).join('');
      return edit ? `<div class="pm-td-zone pm-td-zone-${key}" data-td-zone="${key}"><span class="pm-td-zone-name">${esc(TD_ZONES.find(([candidate]) => candidate === key)[1])}</span>${body}</div>` : body ? `<div class="pm-td-zone pm-td-zone-${key}">${body}</div>` : ''; };
    const main = zone('main'), side = zone('side');
    const tray = edit ? `<div class="pm-td-tray"><span class="pm-caption">${layout.hidden.length ? 'Hidden:' : 'Every block shows. Hide one to keep it off your page.'}</span>${layout.hidden.map((id) => `<button type="button" class="vp-button vp-button--small vp-button--secondary" data-pm-td-show="${id}">+ ${esc(tdBlock(id)[1])}</button>`).join('')}</div>` : '';
    return `${tray}<div class="pm-td-layout${edit ? ' pm-td-edit' : ''}">${zone('top')}${main || side ? `<div class="pm-td-grid${main && side ? '' : ' pm-td-one'}">${main ? `<div class="pm-td-col">${main}</div>` : ''}${side ? `<div class="pm-td-col">${side}</div>` : ''}</div>` : ''}${zone('bottom')}</div>`;
  }

  function todayScreen(m) {
    const old = ui.work?.toConvert || 0, all = old ? [] : allItems(m, { closed: true }).filter((p) => p.pm.tracked !== false);
    const open = all.filter((p) => p.state !== 'closed');
    const waiting = byOrder(open.filter((p) => p.row?.waitingOnMe));
    const q = currentQuarter();
    const LEVEL_RANK = { p1: 1, p2: 2, p3: 3, p4: 4 };
    const quarter = all.filter((p) => plannedQuarter(p.pm) === q && (p.state !== 'closed' || ['solved', undefined].includes(p.pm.closure)))
      .sort((a, b) => (LEVEL_RANK[a.pm.level] || 9) - (LEVEL_RANK[b.pm.level] || 9) || rmRank(a.pm) - rmRank(b.pm) || a.node.label.localeCompare(b.node.label));
    const phases = { done: 0, delivery: 0, shaping: 0, new: 0 };
    for (const p of quarter) phases[phaseOf(p)] += 1;
    const committed = quarter.filter((p) => phaseOf(p) !== 'done');
    const stale = (p) => { const n = daysAgo(p.node.meta?.updatedAt); return n !== undefined && n >= 14 ? n : undefined; };
    const atRisk = committed.filter((p) => p.row?.plannedAfterDue || p.row?.overdue || (['p1', 'p2'].includes(p.pm.level) && stale(p))).length;
    const answers = open.filter((p) => toAnswer(p) && ['measuring'].includes(p.state))
      .sort((a, b) => String(a.node.meta?.createdAt || '').localeCompare(String(b.node.meta?.createdAt || '')));
    const state = getState() || {}, today = todayIso(), week = addDays(today, 7);
    const tasks = (Array.isArray(state.tasks) ? state.tasks : []).filter((task) => !['done', 'cancelled', 'archived'].includes(String(task.status || '')) && ((task.deadline && String(task.deadline).slice(0, 10) <= week) || task.status === 'blocked'))
      .sort((a, b) => String(a.deadline || '9').localeCompare(String(b.deadline || '9'))).slice(0, 6);
    const loading = ui.work === undefined ? `<p class="pm-quiet">${ui.workError ? esc(ui.workError) : 'Loading your work…'}</p>` : '';
    const date = new Date();
    const dayName = date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    const brief = old ? `<b>${esc(plural(old, 'work item', 'work items'))}</b> to convert first` : [waiting.length ? `<b>${esc(plural(waiting.length, 'decision', 'decisions'))}</b> ${waiting.length === 1 ? 'waits' : 'wait'} on you` : 'nothing waits on you',
      `<b>${esc(plural(committed.length, 'work item', 'work items'))}</b> planned this quarter${atRisk ? ` (${atRisk} at risk)` : ''}`,
      answers.length ? `<b>${esc(plural(answers.length, 'person', 'people'))}</b> ${answers.length === 1 ? 'waits' : 'wait'} for an answer` : ''].filter(Boolean).join(', ');

    const waitingRows = waiting.slice(0, 5).map((p, index) => {
      const why = whyOf(p), tone = ['late', 'after'].includes(why.kind) || (p.facts.bug && p.pm.severity === 'blocking') ? 'neg' : why.kind === 'soon' ? 'warn' : '';
      return `<div class="pm-td-row"><span class="pm-td-rank">${index + 1}</span><div class="pm-td-main">${tdTitle(p)}<div class="pm-td-meta">${tdWhy(why.main, tone)}<span>${esc(tdWhere(p))}</span>${p.requesters.length ? `<span>asked by ${esc(p.requesters.slice(0, 2).map((person) => person.label).join(', '))}</span>` : ''}</div></div><div class="pm-td-act">${nextMove(p, index === 0)}</div></div>`;
    }).join('');
    const quarterRows = (ui.tdDelivered ? quarter : committed).map((p) => {
      const n = stale(p), chips = [
        p.row?.overdue ? tdWhy(`Overdue · ${dueText(p.row.due)}`, 'neg') : p.row?.plannedAfterDue ? tdWhy(`Planned after its deadline (${dueText(p.row.due)})`, 'neg') : '',
        n && ['p1', 'p2'].includes(p.pm.level) && phaseOf(p) !== 'done' ? tdWhy(`No change for ${n} days`, 'warn') : '',
        phaseOf(p) === 'done' ? tdWhy(p.state === 'closed' ? 'Delivered' : 'Delivered · measuring', 'ok') : p.row?.waitingOnMe ? tdWhy('your move') : ''].filter(Boolean).join('');
      return `<div class="pm-td-row"><span class="pm-td-prio pm-td-${esc(p.pm.level || 'none')}">${esc(p.pm.level ? p.pm.level.toUpperCase() : '—')}</span><div class="pm-td-main">${tdTitle(p)}<div class="pm-td-meta"><span>${esc(tdWhere(p))}</span>${chips}</div></div><div class="pm-td-act">${nextMove(p, false)}</div></div>`;
    }).join('');
    const weeksLeft = Math.max(0, Math.ceil(daysBetween(today, quarterEnd(q)) / 7));
    const bar = quarter.length ? `<div class="pm-td-bar">${[['done', 'pm-td-done'], ['delivery', 'pm-td-delivery'], ['shaping', 'pm-td-shaping'], ['new', 'pm-td-new']].map(([key, cls]) => phases[key] ? `<span class="${cls}" style="flex:${phases[key]}"></span>` : '').join('')}</div>
      <div class="pm-td-legend"><span><i class="pm-td-done"></i>${phases.done} delivered</span><span><i class="pm-td-delivery"></i>${phases.delivery} in delivery</span><span><i class="pm-td-shaping"></i>${phases.shaping} being shaped</span><span><i class="pm-td-new"></i>${phases.new} not started</span><span class="pm-push">${esc(plural(weeksLeft, 'week', 'weeks'))} left in the quarter</span></div>` : '';
    const taskRows = tasks.map((task) => { const due = String(task.deadline || '').slice(0, 10), late = due && due < today;
      return `<div class="pm-td-task"><button type="button" class="pm-td-box" data-pm-task-done="${esc(task.id)}" aria-label="Mark “${esc(task.title)}” done"></button><button type="button" class="vp-link vp-link--small pm-left" data-pm-task="${esc(task.id)}">${esc(task.title)}</button><span class="pm-td-when${late || due === today ? ' pm-td-late' : ''}">${task.status === 'blocked' && !due ? 'Waiting' : !due ? '' : due === today ? 'Today' : late ? `Late · ${esc(shortDay(due))}` : esc(shortDay(due))}</span></div>`; }).join('');
    const answerRows = answers.slice(0, 4).map((p) => {
      const who = p.requesters[0], n = daysAgo(p.node.meta?.createdAt);
      return `<div class="pm-td-row pm-td-row-person">${who ? `<span class="pm-wi-avatar pm-c-${personColour(who.label)}">${esc(initials(who.label))}</span>` : '<span class="pm-td-rank">?</span>'}<div class="pm-td-main"><b>${esc(p.requesters.map((person) => person.label).slice(0, 2).join(', ') || 'Nobody linked yet')}</b>${tdTitle(p)}<div class="pm-td-meta">${n !== undefined ? tdWhy(`asked ${plural(n, 'day', 'days')} ago`, n > 14 ? 'warn' : '') : ''}</div></div><div class="pm-td-act">${p.requesters.length ? agentAskPurpose(p, 'Draft the answer', 'answer') : btn('Add who asked', 'secondary', `data-pm-open="${esc(p.ref)}"`)}</div></div>`;
    }).join('');
    const sinceDays = date.getDay() === 1 ? 3 : date.getDay() === 0 ? 2 : 1, since = addDays(today, -sinceDays);
    const sinceName = new Date(`${since}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long' });
    const inbox = (Array.isArray(state.inbox) ? state.inbox : []).filter((item) => !item.status || item.status === 'pending');
    const recent = [...(Array.isArray(state.captures) ? state.captures : []).map((capture) => ({ at: capture.createdAt, kind: String(capture.contentType || 'capture').replace(/_/g, ' '), title: capture.title, attrs: capture.id ? `data-pm-node="${esc(`capture:${capture.id}`)}"` : '' })),
      ...m.nodes.filter((node) => ['insight', 'problem'].includes(kindOf(node))).map((node) => ({ at: node.meta?.createdAt, kind: KIND_LABELS[kindOf(node)] || kindOf(node), title: node.label, attrs: WORK_KINDS.has(kindOf(node)) ? `data-pm-open="${esc(refOf(node))}"` : `data-pm-node="${esc(node.id)}"` }))]
      .filter((entry) => String(entry.at || '').slice(0, 10) >= since).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 5);
    const feed = recent.map((entry) => `<div class="pm-td-feed"><span class="pm-caption">${esc(String(entry.at).slice(0, 10) === today ? 'Today' : shortDay(String(entry.at).slice(0, 10)))}</span><div><span class="pm-td-kind">${esc(entry.kind)}</span>${entry.attrs ? `<button type="button" class="vp-link vp-link--small pm-left" ${entry.attrs}>${esc(entry.title)}</button>` : `<span>${esc(entry.title)}</span>`}</div></div>`).join('');
    const outcomes = open.filter((p) => hasOutcome(p.pm.outcome)).sort((a, b) => (phaseOf(b) === 'done') - (phaseOf(a) === 'done') || (LEVEL_RANK[a.pm.level] || 9) - (LEVEL_RANK[b.pm.level] || 9)).slice(0, 4);
    const outcomeRows = outcomes.map((p) => { const o = outcomeHead(p.pm.outcome);
      return `<div class="pm-td-outcome"><b>${esc(o.label)}</b><span class="pm-caption">${esc(`${p.node.label} · ${p.step?.label || label(STATES, p.state)}`)}</span>
        ${o.baseline || o.target || o.measureAt ? `<div class="pm-td-meta"><span>${esc([o.baseline, o.target].filter(Boolean).join(' → '))}</span>${o.measureAt ? `<span class="pm-push">measured ${esc(o.measureAt)}</span>` : ''}</div>` : ''}</div>`; }).join('');
    const card = (title, count, link, body, extra = '') => `<section class="pm-td-card${extra}"><div class="pm-td-h"><h2>${esc(title)}${count !== '' ? ` <span>${esc(String(count))}</span>` : ''}</h2>${link}</div>${body}</section>`;
    const head = `<header class="pm-td-head"><div><div class="pm-caption pm-td-date">${esc([dayName, scopeLabel?.()].filter(Boolean).join(' · '))}</div><h1>Your day</h1><p class="pm-td-brief">${brief}.</p></div>
        <div class="pm-row"><button type="button" class="vp-button vp-button--small vp-button--secondary" data-pm-td-plan>${icon('sparkles')} Plan my day with the agent</button>${btn('Edit the page', 'tertiary', 'data-pm-td-edit')}${btn('Refresh', 'tertiary', 'data-pm-td-refresh')}</div></header>`;
    const editHead = `<header class="pm-td-head pm-td-edithead"><div><div class="pm-caption pm-td-date">Editing your page</div><h1>Your day</h1><p class="pm-td-brief">Drag a block where you want it, or use its arrows. Hide what you do not follow.</p></div>
        <div class="pm-row">${btn('Reset the layout', 'tertiary', 'data-pm-td-reset')}${btn('Done', '', 'data-pm-td-edit')}</div></header>`;
    const blocks = {
      waiting: card('Waiting on you', old ? '' : waiting.length > 5 ? `5 of ${waiting.length}` : waiting.length, '<button type="button" class="vp-link vp-link--small" data-pm-td-view="mine">All in Product →</button>', old ? `<p>${esc(plural(old, 'work item is', 'work items are'))} in the old format: convert them once, and they show here again.</p><div class="pm-row">${btn('Convert my work items', '', 'data-pm-td-view="mine"')}</div>` : waitingRows ? `<p class="pm-caption">In the order to take them: deadlines first, then blocking bugs, then the roadmap.</p>${waitingRows}` : '<p class="pm-quiet">Nothing waits on you right now.</p>', ' pm-td-lead'),
      quarter: old ? '' : card(`${quarterName(q)} · planned`, quarter.length ? `${plural(quarter.length, 'work item', 'work items')} · ${phases.done} delivered` : '', '<button type="button" class="vp-link vp-link--small" data-pm-td-view="roadmap">Roadmap →</button>',
          quarter.length ? `${bar}${quarterRows || '<p class="pm-quiet">Everything planned this quarter is delivered.</p>'}${phases.done ? `<button type="button" class="vp-link vp-link--small pm-left" data-pm-td-delivered>${ui.tdDelivered ? 'Hide the delivered' : `Show the ${phases.done} delivered`}</button>` : ''}` : '<p class="pm-quiet">Nothing is planned this quarter yet. Plan work items in a quarter from the Roadmap or their page.</p>'),
      tasks: card('Your tasks this week', tasks.length, '<button type="button" class="vp-link vp-link--small" data-pm-td-tasks>All tasks →</button>', taskRows || '<p class="pm-quiet">No task due this week.</p>'),
      answers: answers.length ? card('Waiting for your answer', answers.length, '', `<p class="pm-caption">Delivered, and who asked does not know yet, oldest first. The agent drafts the answer; you send it.</p>${answerRows}`) : '',
      new: card(`New since ${sinceName}`, '', '', `${inbox.length ? `<div class="pm-td-inbox"><span><b>${esc(plural(inbox.length, 'proposal', 'proposals'))} to review</b> <span class="pm-caption">in the Inbox</span></span>${btn('Review', 'secondary', 'data-pm-td-view="inbox"')}</div>` : ''}${feed || '<p class="pm-quiet">Nothing new in your memory.</p>'}`),
      outcomes: old ? '' : card('Outcomes to follow', outcomes.length || '', '<button type="button" class="vp-link vp-link--small" data-pm-td-view="goals">Goals →</button>', outcomeRows || '<p class="pm-quiet">The outcomes you expect from your work items show here, with their figures.</p>'),
      more: extraHtml ? extraHtml(ui.folds) : ''
    };
    return `${ui.tdEdit ? editHead : head}${loading}${todayLayoutHtml(blocks)}`;
  }

  // ---------------------------------------------------------------- Shared sheets
  // The sheets the user follows with another team or on a project. OneAgent never reads or
  // writes a sheet itself: the agent does, with the user's Google tools. This page shows what the
  // agent read, lets the user decide, and sends the agent exactly the cells to write.
  const SHEET_ROLES = [['title', 'Title of the row'], ['owner', 'Who owns the row'], ['expected', 'What is expected'], ['due', 'Their date'], ['status', 'Status'], ['comment', 'Comment'], ['priority', 'Their priority'], ['info', 'Information'], ['ignore', 'Not used']];
  const SHEET_WRITABLE = new Set(['status', 'comment', 'due']);
  // How a row's status reads, from the sheet's words.
  const ROW_TONE = { done: 'positive', late: 'negative', on_hold: 'quiet', in_progress: 'info', to_do: 'neutral' };
  const ROW_ROLE = { owner: 'Owner', due: 'Their date', priority: 'Priority', comment: 'Comment', expected: 'Expected' };
  const urlName = (url) => {
    try {
      const parsed = new URL(url), host = parsed.hostname.replace(/^www\./, '');
      const site = /atlassian\.net$/.test(host) ? (parsed.pathname.includes('/wiki/') ? 'Confluence' : 'Jira') : /docs\.google\.com$/.test(host) ? (parsed.pathname.includes('/spreadsheets/') ? 'Google Sheet' : parsed.pathname.includes('/presentation/') ? 'Google Slides' : 'Google Doc') : host;
      const last = decodeURIComponent(parsed.pathname.split('/').filter(Boolean).pop() || '').replace(/[+_-]+/g, ' ').trim();
      return site + (last && !/^\d+$/.test(last) && last.length < 70 && !/^(edit|view)$/.test(last) && !/^[A-Za-z0-9]{20,}$/.test(last) ? ` · ${last}` : '');
    } catch { return url; }
  };
  // Find the item a sheet row updates by typing: every word in its name or type (accents and case ignored).
  const foldText = (value) => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const SHEET_HITS = 8;
  function sheetPickResults(change, query) {
    const words = foldText(query).split(/\s+/).filter(Boolean);
    const found = (change.candidates || []).map((candidate) => ({ ref: candidate.ref, kind: candidate.kind || String(candidate.ref).split(':')[0], label: candidate.label, why: candidate.byAgent ? 'matched by the agent' : 'found for this row' }));
    const open = (ui.work?.items || []).filter((row) => row.ref && row.state !== 'closed' && !found.some((entry) => entry.ref === row.ref))
      .map((row) => ({ ref: row.ref, kind: row.kind || String(row.ref).split(':')[0], label: row.label || row.ref, why: row.step?.label || '' }));
    const hits = words.length
      ? [...found, ...open].filter((entry) => { const text = foldText(`${entry.label} ${KIND_LABELS[entry.kind] || entry.kind}`); return words.every((word) => text.includes(word)); })
      : found;
    const id = esc(change.id), shown = hits.slice(0, SHEET_HITS);
    return (shown.length
      ? shown.map((entry) => `<button type="button" class="pm-sh-hit" data-vp="1" data-pm-sheet-pick="${id}" data-pm-sheet-ref="${esc(entry.ref)}">${kindShape(entry.kind)}<span class="pm-sh-hit-l">${esc(entry.label)}</span><span class="pm-caption">${esc([entry.kind === 'feature' ? 'Sub-item' : '', entry.why].filter(Boolean).join(' · '))}</span></button>`).join('')
      : `<p class="pm-caption">${words.length ? 'No item matches: try other words, or create it.' : 'Type a few letters of the item’s name.'}</p>`) +
      (hits.length > shown.length ? `<p class="pm-caption">${hits.length - shown.length} more: type more letters.</p>` : '');
  }
  // A cell's text, its links as chips.
  const cellHtml = (text) => {
    const urls = String(text).match(/https?:\/\/[^\s)>\]]+/g) || [];
    const rest = urls.reduce((value, url) => value.replace(url, ''), String(text)).replace(/\s{2,}/g, ' ').trim();
    return `${rest ? esc(rest) : ''}${urls.map((url) => ` <button type="button" class="vp-link vp-link--small" data-pm-external="${esc(url)}" title="${esc(url)}">${esc(urlName(url))} ${icon('external-link')}</button>`).join('')}`;
  };
  const SHEET_WAIT_MS = 10 * 60 * 1000;
  const SHEET_LINK_KINDS = ['team', 'project', 'product', 'initiative', 'person'];
  const sheetsList = () => Array.isArray(ui.sheets?.sheets) ? ui.sheets.sheets : [];
  const sheetOf = (id) => sheetsList().find((sheet) => sheet.id === id);
  const sheetLive = (request) => Boolean(request && Date.now() - Date.parse(request.at) < SHEET_WAIT_MS);
  const hhmm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const REQUEST_TEXT = { read: 'Reading the sheet', send: 'Preparing or writing your updates', connect: 'Connecting the sheet', meeting: 'Preparing the meeting' };

  async function loadSheets() {
    if (ui.sheetsLoading) return;
    ui.sheetsLoading = true;
    try {
      ui.sheets = await api('sheets', {});
      if (!sheetOf(ui.sheetId)) ui.sheetId = sheetsList()[0]?.id;
      ui.sheetDetail = ui.sheetId ? await api('sheet', { id: ui.sheetId }) : undefined;
      ui.sheetsError = '';
    } catch (error) {
      ui.sheetsError = `Shared sheets unavailable: ${error.message || error}`;
    } finally {
      ui.sheetsLoading = false;
    }
    scheduleSheetsPoll();
    render();
  }
  /** While the agent works on a sheet, read it again every few seconds: its answer shows by itself. */
  function scheduleSheetsPoll() {
    win.clearTimeout(ui.sheetTimer);
    const waiting = sheetsList().some((sheet) => sheetLive(sheet.request)) || (ui.connectSentAt && Date.now() - ui.connectSentAt < SHEET_WAIT_MS);
    if (!waiting || !mounted) return;
    ui.sheetTimer = win.setTimeout(() => {
      if (ui.view !== 'sheets' && !ui.current) return;
      const before = JSON.stringify(sheetsList().map((sheet) => [sheet.id, sheet.updatedAt]));
      void loadSheets().then(() => { if (JSON.stringify(sheetsList().map((sheet) => [sheet.id, sheet.updatedAt])) !== before) void loadWork(); });
    }, 4000);
  }

  /** What the agent is asked to do with a sheet: shown in the chat, editable before it is sent. */
  function sheetMessage(kind, sheet, extra = {}) {
    const where = `the shared sheet “${sheet.label}” (OneAgent id ${sheet.id}): tab “${sheet.tab || 'the first tab'}” of ${sheet.openUrl}${sheet.headerRow ? `, header on row ${sheet.headerRow}` : ''}`;
    if (kind === 'read') return `Get the updates of ${where}.\nRead the tab with my Google tool (formatted values, from the top, header row included), then call oneagent_read_shared_sheet with the rows. Give me a short summary: new rows that are mine or that I wait on, what changed and what it changes, rows that may have been renamed, rows gone from the tab. I decide in OneAgent (Product → Shared sheets) or here: apply nothing before my answer.`;
    if (kind === 'send') return `Prepare my updates for ${where}${extra.item ? `, only for “${extra.label}” (${extra.item})` : ''}.\nRead the tab again with my Google tool, then call oneagent_plan_sheet_send with the rows${extra.item ? ` and items ${extra.item}` : ''}. Show me the cells you would write (row, column, now → new, why) and the conflicts. Write nothing yet: I check them in OneAgent (Product → Shared sheets) or answer here.`;
    if (kind === 'meeting') return `Prepare my ${sheet.meeting ? `meeting “${sheet.meeting}”` : 'review'} on ${where}.\nRead the tab, get its updates (oneagent_read_shared_sheet) and read oneagent_list_shared_sheets with sheet ${sheet.id} and the linked work items. Give me the agenda: what needs a decision or an answer first, then what changed on their side since the last read, my rows (with what is not in the sheet yet) and what I wait on (late first). Change nothing.`;
    if (kind === 'write') {
      const lines = extra.cells.map((cell) => `- ${cell.a1} (${cell.label} · ${cell.header}): write ${JSON.stringify(cell.value)} — it shows ${JSON.stringify(cell.from)} now`).join('\n');
      return `Write my updates in ${where}. I checked them in OneAgent (send plan ${extra.plan}).\nRead these cells first: if one no longer shows the value below, stop and tell me. Then write exactly these cells with my Google tool, and nothing else (no row added, moved or deleted, no format change):\n${lines}\nThen call oneagent_record_sheet_send with sheet ${sheet.id}, plan ${extra.plan} and written ${JSON.stringify(extra.cells.map((cell) => ({ id: cell.id, value: cell.value })))}.`;
    }
    return '';
  }
  function connectMessage(connect) {
    const m = model(), linked = connect.linkedTo ? m.byRef.get(connect.linkedTo) : undefined;
    return `Connect a shared sheet in OneAgent: ${connect.url.trim()}${linked ? `\nIt follows ${linked.label} (${connect.linkedTo}).` : ''}${connect.meeting.trim() ? `\nMeeting: ${connect.meeting.trim()}.` : '\nThere is no regular meeting.'}\n` +
      'Read the tab with my Google tool (header and values). Then propose: what each column means (title, owner, what is expected, their date, status, comment…), which columns you would write on my rows (the status and a comment), the owner values that mean me or my team, the owner values I wait on, and the status words for my steps. Save it with oneagent_save_shared_sheet only after my OK, then get its first updates.';
  }
  function askSheet(kind, sheet, extra = {}) {
    const text = sheetMessage(kind, sheet, extra);
    void run('sheet-ask', { sheet: sheet.id, kind: kind === 'write' ? 'send' : kind, text }, (payload) => {
      if (payload?.sent) ui.notice = kind === 'write' ? 'Sent to the chat: the agent writes these cells, then records them. This page updates when it is done.' : 'Sent to the chat: follow it there. This page updates when the agent answers.';
      else { ui.prompt = { input: { free: true }, place: ui.current ? 'sheet-item' : 'sheets', text: String(payload?.prompt || text) }; ui.error = 'The chat could not be opened: copy the message and paste it in the chat.'; }
      void loadSheets();
    });
  }

  function sheetsScreen() {
    const tools = `<div class="pm-row">${btn('+ Connect a sheet', 'secondary', 'data-pm-sheet-connect')}</div>`;
    const top = head('Shared sheets', 'The sheets you follow with another team or on a project. The agent reads them with your Google tools; OneAgent shows what changed and writes only your rows, once you agree.', tools);
    if (!ui.sheets) return top + `<div class="pm-body">${ui.sheetsError ? `<div class="pm-error" role="alert">${esc(ui.sheetsError)}</div>` : '<p class="pm-quiet">Loading the shared sheets…</p>'}</div>`;
    const sheets = sheetsList(), d = ui.sheetDetail && ui.sheetDetail.id === ui.sheetId ? ui.sheetDetail : undefined;
    const waitingConnect = ui.connectSentAt && Date.now() - ui.connectSentAt < SHEET_WAIT_MS;
    return top + `<div class="pm-body">${ui.connect ? connectForm() : ''}${promptBox('sheets')}
      ${waitingConnect ? `<div class="pm-col-run"><span class="pm-col-pulse" aria-hidden="true"></span><div><b>Connecting a sheet · follow it in the chat</b><span class="pm-caption">The agent reads the sheet and proposes what each column means. It appears here once you agreed.</span></div>${btn('Dismiss', 'tertiary', 'data-pm-sheet-connect-done')}</div>` : ''}
      ${sheets.length ? `<div class="pm-sh-cards">${sheets.map(sheetCard).join('')}</div>` : ui.connect ? '' : '<p class="pm-quiet">No sheet yet. Connect the sync sheet of a team or the follow-up sheet of a project: paste its link, the agent reads it and proposes what each column means. A work item does not need a sheet: most come from elsewhere.</p>'}
      ${d ? sheetDetailHtml(d) : ''}</div>`;
  }
  function sheetCard(s) {
    const p = s.pending?.summary;
    const reviewCount = p ? p.newForYou + p.changed + p.sameRow + p.gone : 0;
    const flags = [
      reviewCount ? sticker(plural(reviewCount, 'update to review', 'updates to review'), 'info') : '',
      s.sendPlan ? sticker(plural(s.sendPlan.cells, 'cell ready to write', 'cells ready to write'), 'warning') : s.counts.toSend ? sticker(`${s.counts.toSend} to send`, 'warning') : '',
      s.counts.late ? sticker(`${s.counts.late} late`, 'negative') : '',
      sheetLive(s.request) ? sticker(REQUEST_TEXT[s.request.kind] || 'With the agent', 'neutral') : ''
    ].filter(Boolean).join('');
    const follows = s.linkedTo ? `${kindShape(s.linkedTo.kind)}<span>${esc(s.linkedTo.label)}</span>${sticker(KIND_LABELS[s.linkedTo.kind] || s.linkedTo.kind[0].toUpperCase() + s.linkedTo.kind.slice(1), 'quiet')}` : '<span class="pm-caption">Follows nothing yet: set it in the settings</span>';
    return `<button type="button" class="pm-sh-card" data-vp="1" data-pm-sheet="${esc(s.id)}" aria-current="${ui.sheetId === s.id}">
      <span class="pm-sh-name">${esc(s.label)}</span>
      <span class="pm-sh-line">${follows}</span>
      <span class="pm-sh-line pm-caption">${icon('file')}<span>${esc(s.tab ? `Tab ${s.tab}` : 'First tab')}</span></span>
      <span class="pm-sh-line pm-caption">${icon('calendar')}<span>${esc(s.meeting || 'No regular meeting')}</span></span>
      <span class="pm-sh-counts"><span><b>${s.counts.yours}</b> yours</span><span><b>${s.counts.awaited}</b> waiting on them</span>${s.counts.notAboutYou ? `<span class="pm-caption">${s.counts.notAboutYou} not about you</span>` : ''}</span>
      <span class="pm-row">${flags}<span class="pm-caption pm-push">${s.lastReadAt ? `Read ${esc(agoText(s.lastReadAt))}` : 'Never read'}</span></span></button>`;
  }
  function connectForm() {
    const m = model(), c = ui.connect;
    const choices = m.nodes.filter((node) => SHEET_LINK_KINDS.includes(kindOf(node))).map((node) => [refOf(node), `${(KIND_LABELS[kindOf(node)] || kindOf(node)).replace(/^./, (ch) => ch.toUpperCase())} · ${node.label}`]).sort((a, b) => a[1].localeCompare(b[1]));
    return `<form class="pm-card pm-form pm-sh-connect" data-pm-form="sheet-connect"><span class="pm-label">Connect a shared sheet</span>
      <label class="pm-field"><span>Link of the Google Sheet (open it on the tab you follow)</span>${input('name="url" required maxlength="2048" placeholder="https://docs.google.com/spreadsheets/d/…/edit#gid=…" data-pm-connect-field="url"', c.url)}</label>
      <div class="pm-fields"><label class="pm-field"><span>It follows</span>${select('name="linkedTo" data-pm-connect-field="linkedTo"', choices, c.linkedTo, 'Choose later')}</label>
        <label class="pm-field"><span>Meeting (optional)</span>${input('name="meeting" maxlength="300" placeholder="e.g. Sync with DKT FF, every 2 weeks" data-pm-connect-field="meeting"', c.meeting)}</label></div>
      <p class="pm-caption">A team for a sync sheet, a project for a follow-up sheet. The agent reads the sheet and proposes what each column means; nothing is saved before your OK in the chat.</p>
      <div class="pm-row">${btn('Send to the agent', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-sheet-connect')}</div></form>`;
  }
  function sheetDetailHtml(d) {
    const live = sheetLive(d.request);
    const actions = `${btn('Get updates', '', `data-pm-sheet-ask="read"${live ? ' disabled' : ''}`)}${btn('Send my updates', 'secondary', `data-pm-sheet-ask="send"${live ? ' disabled' : ''}`)}${btn(d.meeting ? 'Prepare the meeting' : 'Review with the agent', 'secondary', `data-pm-sheet-ask="meeting"${live ? ' disabled' : ''}`)}${btn('Settings', 'tertiary', 'data-pm-sheet-settings')}<button type="button" class="vp-link vp-link--small" data-pm-external="${esc(d.openUrl)}">Open the sheet ${icon('external-link')}</button>`;
    const running = live ? `<div class="pm-col-run"><span class="pm-col-pulse" aria-hidden="true"></span><div><b>${esc(REQUEST_TEXT[d.request.kind] || 'With the agent')} · follow it in the chat</b><span class="pm-caption">Sent at ${esc(hhmm(d.request.at))}. This page updates when the agent answers.</span></div>${btn('Dismiss', 'tertiary', 'data-pm-sheet-cancel')}</div>` : '';
    return `<section class="pm-section pm-sh-detail" aria-label="${esc(d.label)}">
      <div class="pm-sh-detail-h"><h2>${esc(d.label)}${d.tab ? ` <span class="pm-caption">${esc(d.tab)}</span>` : ''}</h2><div class="pm-row">${actions}</div></div>
      ${running}
      ${ui.sheetSettings === d.id ? settingsForm(d) : ''}
      ${d.pendingPlan ? updatesReview(d) : ''}
      ${d.sendPlanDetail ? sendReview(d) : ''}
      ${rowsTable(d)}
      ${d.history?.length ? `<details class="pm-fold"><summary>History <span class="pm-caption">${d.history.length}</span></summary><div class="pm-fold-body">${d.history.map((entry) => `<div class="pm-line"><span>${esc(entry.text)}</span><span class="pm-caption">${esc(day(entry.at))}</span></div>`).join('')}</div></details>` : ''}
    </section>`;
  }
  function rowItem(row) {
    if (row.item) return `<span class="pm-sh-item">${kindShape(row.item.kind)}<button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(row.item.ref)}">${esc(row.item.label)}</button></span><span class="pm-caption">${esc(row.item.state === 'closed' ? 'Closed' : row.item.step || 'Not started')}</span>`;
    if (row.task) return `<span class="pm-sh-item">${icon('check-circle')}<button type="button" class="vp-link vp-link--small pm-left" data-pm-task="${esc(row.task.id)}">${esc(row.task.title)}</button></span><span class="pm-caption">Task · ${esc(row.task.status)}</span>`;
    return '<span class="pm-caption">—</span>';
  }
  const rowSync = (row) => row.missingSince ? sticker('Gone from the tab', 'negative') : row.toSend?.length ? sticker(`${row.toSend.length} to send`, 'warning') : row.late ? sticker('Late', 'negative') : row.done && !row.mine ? sticker('Delivered', 'positive') : sticker('In sync', 'positive');
  function rowsTable(d) {
    const rows = d.rows || [];
    if (!rows.length) return '<p class="pm-quiet">No row followed yet. Get the updates: the rows that are yours or that you wait on are proposed, and become work items once you agree.</p>';
    const mine = rows.filter((row) => row.mine), theirs = rows.filter((row) => !row.mine);
    const line = (row) => `<tr><td class="pm-sh-rn">${row.row}</td><td class="pm-sh-said">${esc(row.title)}</td><td>${esc(row.owner || '')}</td><td>${esc(row.theirDate || '')}</td><td>${esc(row.theirStatus || '')}</td><td><div class="pm-line">${rowItem(row)}</div></td><td>${rowSync(row)}</td></tr>`;
    const group = (title, list) => list.length ? `<tr class="pm-sh-grp"><td colspan="7">${esc(title)} · ${list.length}</td></tr>${list.map(line).join('')}` : '';
    const card = (row) => `<article class="pm-card"><div class="pm-row"><span class="pm-caption">Row ${row.row}${row.mine ? ' · yours' : ''}</span><span class="pm-push">${rowSync(row)}</span></div><span class="pm-sh-said">${esc(row.title)}</span><div class="pm-line">${rowItem(row)}</div><span class="pm-caption">${esc([row.owner, row.theirDate, row.theirStatus].filter(Boolean).join(' · '))}</span></article>`;
    return `<div class="pm-wide-wrap"><table class="pm-table pm-wide pm-sh-table"><thead><tr><th>Row</th><th>As written in the sheet</th><th>Owner</th><th>Their date</th><th>Their status</th><th>Work item</th><th>Sync</th></tr></thead><tbody>${group('Yours', mine)}${group('Waiting on them', theirs)}</tbody></table></div>
      <div class="pm-narrow">${rows.map(card).join('')}</div>
      <span class="pm-caption">${d.counts.notAboutYou ? `${plural(d.counts.notAboutYou, 'row is', 'rows are')} not about you: kept as context, with no work item. ` : ''}The sheet has no row ids: OneAgent recognises a row by its content, and asks you when one may have been renamed.</span>`;
  }

  /** The updates read from a sheet, to accept, change or leave for later. */
  function updatesReview(d) {
    const plan = d.pendingPlan;
    if (ui.decisionsPlan !== plan.plan) { ui.decisionsPlan = plan.plan; ui.sheetDecisions = {}; ui.sheetSearch = {}; ui.sheetPicking = undefined; }
    ui.sheetSearch = ui.sheetSearch || {};
    const dec = (id) => ui.sheetDecisions[id] || (ui.sheetDecisions[id] = {});
    const changes = plan.changes || [];
    const on = (change) => dec(change.id).include !== false;
    const box = (change) => `<input type="checkbox" class="pm-tick-box" data-pm-sheet-include="${esc(change.id)}"${on(change) ? ' checked' : ''} aria-label="Include this update">`;
    const diff = (fields) => `<div class="pm-sh-diff">${(fields || []).map((field) => `<span class="pm-caption">${esc(field.header)}</span><span><del>${esc(field.from || '—')}</del> → <ins>${esc(field.to || '—')}</ins>${field.yours ? ' <span class="pm-caption">· a column you write</span>' : ''}</span>`).join('')}</div>`;
    const effects = (change) => (change.effects || []).map((effect) => `<span class="pm-sh-effect${/late|later|Marked/.test(effect) ? ' pm-sh-warn' : ''}">${esc(effect)}</span>`).join('');
    const item = (change) => change.ref ? `${kindShape(change.kind)}<button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(change.ref)}">${esc(change.label || change.ref)}</button>` : change.label ? `<span>${esc(change.label)}</span>` : '';
    const card = (change, title, body) => `<div class="pm-sh-change${on(change) ? '' : ' pm-sh-off'}">${box(change)}<div class="pm-sh-change-b"><div class="pm-sh-change-t"><b>${title}</b><span class="pm-caption">${esc(change.type === 'gone' ? `was row ${change.lastRow}` : `row ${change.row}`)}${change.owner ? ` · ${esc(change.owner)}` : ''}</span></div>${body}</div></div>`;
    const itemName = (ref, label) => label || (ui.work?.items || []).find((row) => row.ref === ref)?.label || ref;
    const m = model(), whoOf = (fact) => (Array.isArray(fact) ? fact : fact?.who || []).map((who) => m.byRef.get(who)?.label || String(who).replace(/^(team|person):/, '')).join(', ');
    const rowStepsHtml = (change) => { const steps = rowSteps(change), open = ui.wRowEdit === change.id, names = stepNames(steps).join(' → ');
      return `<span class="pm-w-row-steps"><span class="pm-caption">Steps</span>${open ? `<span class="pm-w-pills" role="group" aria-label="Steps it needs">${allSteps().map((node) => `<button type="button" class="pm-wi-node pm-w-node" role="checkbox" aria-checked="${steps.includes(node.id)}" data-pm-w-row-step="${change.id}" data-pm-w-s="${node.id}">${esc(node.label)}</button>`).join('')}</span>` : `<b>${esc(names || 'None')}</b>`}<button type="button" class="vp-link vp-link--small" data-pm-w-row-edit="${open ? '' : change.id}">${open ? 'Finished' : 'Change'}</button></span>`; };
    const pickedLink = (change) => dec(change.id).link || change.suggestedLink || (change.candidates || [])[0]?.ref || '';
    // What accepting does with the row, in its family's colour: an update of an item you have, a new item, or nothing.
    const becomes = (change) => {
      const choice = dec(change.id).as || change.suggested || 'skip';
      if (!on(change)) return '<span class="pm-sh-tag">Left for later</span>';
      if (choice === 'link') { const ref = pickedLink(change); return `<span class="pm-sh-tag pm-sh-tag-upd">↻ ${ref ? `Updates ${esc(itemName(ref, (change.candidates || []).find((candidate) => candidate.ref === ref)?.label))}` : 'Updates an item: choose it'}</span>`; }
      if (choice === 'skip') return `<span class="pm-sh-tag">${change.state === 'on_hold' ? 'Not now' : 'Not created'}</span>`;
      return `<span class="pm-sh-tag pm-sh-tag-new">＋ New ${choice === 'task' ? 'task' : 'work item'}</span>`;
    };
    // What the row says in the sheet: its status (coloured by how it reads), owners, dates, priority, other columns, comment, what is expected.
    const rowFacts = (change) => {
      const row = change.sheetRow;
      if (!row) return '';
      const fields = row.fields || [];
      const status = fields.find((field) => field.role === 'status');
      const facts = fields.filter((field) => !['status', 'expected', 'comment'].includes(field.role));
      const said = fields.filter((field) => ['expected', 'comment'].includes(field.role));
      return `<div class="pm-sh-facts">${status ? `<span class="pm-sh-fact"><span class="pm-caption">Status</span><span class="vp-sticker vp-sticker--small vp-sticker--${ROW_TONE[row.tone] || 'neutral'}">${esc(status.value)}</span></span>` : ''}${facts.map((field) => `<span class="pm-sh-fact"><span class="pm-caption">${esc(field.role === 'info' ? field.header : ROW_ROLE[field.role] || field.header)}</span><span>${cellHtml(field.value)}</span></span>`).join('')}</div>` +
        said.map((field) => `<p class="pm-sh-said"><span class="pm-caption">${esc(ROW_ROLE[field.role] || field.header)}</span> ${cellHtml(field.value)}</p>`).join('');
    };
    // Why OneAgent proposes what it proposes for a row.
    const whyChoice = (change) => {
      const owner = change.owner ? ` (owner: ${change.owner})` : '';
      const found = (change.candidates || []).find((candidate) => candidate.ref === change.suggestedLink);
      if (change.state === 'on_hold') return `It is on hold in the sheet${change.status ? ` (“${change.status}”)` : ''}.`;
      if (change.suggested === 'link' && found?.byAgent) return 'The agent recognised it as this item.';
      if (change.suggested === 'link') return 'Its title is close to this item’s.';
      if (change.suggested === 'item' && change.facts?.waitingOn) return `They owe it to you${owner}.`;
      if (change.suggested === 'skip') return `It is not yours${owner}.`;
      return change.mine ? `The row is yours${owner}${change.status ? `, and its status says “${change.status}”` : ''}.` : '';
    };
    // Three questions, in order: is it something you already have (it updates it), else what to create, or not for you.
    const asChoice = (change) => {
      const id = esc(change.id), choice = dec(change.id).as || change.suggested || 'skip';
      const mode = choice === 'link' ? 'update' : choice === 'skip' ? 'skip' : 'create';
      const picked = pickedLink(change);
      const type = mode === 'create' ? choice : dec(change.id).createAs || 'item';
      const option = (value, text, controls) => `<div class="pm-sh-opt${mode === value ? ' pm-sh-opt-on' : ''}"><label><input type="radio" name="pm-sh-mode-${id}" data-pm-sheet-mode="${id}" value="${value}"${mode === value ? ' checked' : ''}> ${text}</label>${mode === value ? controls : ''}</div>`;
      const why = whyChoice(change);
      return `<fieldset class="pm-sh-decide"><legend class="pm-caption">Is it something you already have?</legend>` +
        option('update', 'Yes, it updates', picked && ui.sheetPicking !== change.id
          ? `<span class="pm-sh-chosen">${kindShape(String(picked).split(':')[0])}<b>${esc(itemName(picked, (change.candidates || []).find((candidate) => candidate.ref === picked)?.label))}</b></span><button type="button" class="vp-link vp-link--small" data-pm-open="${esc(picked)}">Open it ${icon('external-link')}</button><button type="button" class="vp-link vp-link--small" data-pm-sheet-change="${id}">Change</button>`
          : `<div class="pm-sh-picker"><div class="vp-input-container"><input class="vp-input vp-input--small" data-pm-sheet-search="${id}" placeholder="Search your items by name…" autocomplete="off" aria-label="Search the item it updates" value="${esc(ui.sheetSearch[change.id] || '')}"></div><div class="pm-sh-hits" data-pm-sheet-hits="${id}">${sheetPickResults(change, ui.sheetSearch[change.id] || '')}</div></div>`) +
        option('create', 'No, create it', type === 'task' ? `<span class="pm-caption">Just a task to do, with no steps.</span><button type="button" class="vp-link vp-link--small" data-pm-w-row-as="${id}" data-pm-w-as="item">Make it a work item</button>` : `<span class="pm-wi-seg" role="group" aria-label="Good to know">${FACTS.map(([fact, text]) => { const on = rowFactsOf(change)[fact], who = fact === 'bug' ? '' : whoOf(on); return `<button type="button" class="pm-wi-seg-b" role="checkbox" aria-checked="${Boolean(on)}" data-pm-w-row-fact="${id}" data-pm-w-f="${fact}">${factShape(fact)}${esc(text)}${who ? ` ${esc(who)}` : ''}</button>`; }).join('')}</span>${rowStepsHtml(change)}<button type="button" class="vp-link vp-link--small" data-pm-w-row-as="${id}" data-pm-w-as="task">Just a task</button>`) +
        option('skip', change.state === 'on_hold' ? 'Not now' : 'Not for me', '') +
        `</fieldset>${why && (dec(change.id).as === undefined || dec(change.id).as === change.suggested) ? `<span class="pm-caption">Why this choice: ${esc(why)}</span>` : ''}` +
        (mode === 'create' ? `<label class="pm-sh-title"><span class="pm-caption">Title</span>${input(`data-pm-sheet-label="${id}" maxlength="300"`, dec(change.id).label ?? change.title ?? '')}</label>` : '');
    };
    // What waits for a decision, in the order to check it: rows that are items you have, your new rows, what you wait on.
    const isNew = (change) => change.type === 'new' && !change.state;
    const known = changes.filter((change) => isNew(change) && change.suggested === 'link');
    const fresh = changes.filter((change) => isNew(change) && !['link', 'skip'].includes(change.suggested) && !change.facts?.waitingOn);
    const awaited = changes.filter((change) => isNew(change) && change.suggested === 'item' && change.facts?.waitingOn);
    const onHold = changes.filter((change) => change.type === 'new' && change.state === 'on_hold');
    const doneRows = changes.filter((change) => change.type === 'new' && change.state === 'done').length;
    const notMine = changes.filter((change) => isNew(change) && change.suggested === 'skip');
    const changed = changes.filter((change) => change.type === 'changed'), same = changes.filter((change) => change.type === 'same_row'), gone = changes.filter((change) => change.type === 'gone');
    const section = (title, list, html) => list.length ? `<div class="pm-sh-sec"><p class="pm-group">${esc(title)} · ${list.length}</p>${html}</div>` : '';
    const included = changes.filter((change) => on(change) && !(change.type === 'new' && (dec(change.id).as || change.suggested) === 'skip')).length;
    const newCard = (change) => `<div class="pm-sh-change pm-sh-row${on(change) ? '' : ' pm-sh-off'}">${box(change)}<div class="pm-sh-change-b"><div class="pm-sh-change-t"><b>${esc(change.title)}</b><span class="pm-caption">row ${esc(change.row)}</span><span class="pm-push">${becomes(change)}</span></div>${change.sheetRow ? rowFacts(change) : `${change.expected ? `<p class="pm-said">${esc(change.expected)}</p>` : ''}${change.status ? `<span class="pm-caption">Status “${esc(change.status)}”</span>` : ''}`}${change.due && change.dueText && change.dueText !== change.due ? `<span class="pm-caption">Their date read as ${esc(dueText(change.due))}</span>` : ''}${asChoice(change)}</div></div>`;
    const s = plan.summary;
    return `<div class="pm-sh-review" aria-label="Updates to review">
      ${agent(`Read ${plan.rows} rows ${esc(agoText(plan.readAt))} at ${esc(hhmm(plan.readAt))}: ${[s.newForYou ? plural(s.newForYou, 'new row for you', 'new rows for you') : '', s.changed ? `${s.changed} changed` : '', s.sameRow ? plural(s.sameRow, 'row maybe renamed', 'rows maybe renamed') : '', s.gone ? `${s.gone} gone from the tab` : '', s.onHold ? `${s.onHold} on hold` : '', s.done ? `${s.done} already done (not proposed)` : '', `${s.unchanged} unchanged`].filter(Boolean).join(', ')}. Check each row below, then <b>Apply</b> at the bottom.${(plan.warnings || []).length ? ` ${esc(plan.warnings.join(' '))}` : ''}`)}
      ${section('Items you already have', known, known.map(newCard).join(''))}
      ${section('New rows for you', fresh, fresh.map(newCard).join(''))}
      ${section('Rows you wait on', awaited, awaited.map(newCard).join(''))}
      ${section('Changed', changed, changed.map((change) => card(change, item(change) || esc(change.title), `${diff(change.fields)}${effects(change)}`)).join(''))}
      ${section('Same row?', same, same.map((change) => { const yes = dec(change.id).same !== false; return card(change, item(change) || esc(change.title), `${diff(change.fields)}<div class="pm-sh-clues"><span class="pm-caption">Probably the same row, renamed:</span>${(change.clues || []).map((clue) => `<span class="pm-sh-clue${clue.same ? '' : ' pm-sh-clue-no'}">${esc(clue.same ? `same ${clue.header}` : `${clue.header} changed`)}</span>`).join('')}</div><div class="pm-row">${seg('Same row?', [['yes', 'Same subject'], ['no', 'A different subject']], yes ? 'yes' : 'no', `data-pm-sheet-same="${esc(change.id)}" data-pm-sheet-sameval`)}</div>${yes ? '' : asChoice(change)}`); }).join(''))}
      ${section('Gone from the tab', gone, gone.map((change) => card(change, item(change) || esc(change.title), `<span class="pm-caption">“${esc(change.title)}” is no longer in the tab. It may have been archived in another tab: check the sheet.</span><div class="pm-row">${seg('What to do', [['keep', 'Keep it open'], ['close', 'Close it'], ['unlink', 'Stop following the row']], dec(change.id).gone || 'keep', `data-pm-sheet-gone="${esc(change.id)}" data-pm-sheet-goneval`)}</div>`)).join(''))}
      ${onHold.length ? `<details class="pm-fold"><summary>On hold <span class="pm-caption">${plural(onHold.length, 'row', 'rows')} in standby in the sheet: not created unless you choose; they come back at the next read</span></summary><div class="pm-fold-body">${onHold.map(newCard).join('')}</div></details>` : ''}
      ${notMine.length ? `<details class="pm-fold"><summary>Not about you <span class="pm-caption">${notMine.length} new rows, kept as context</span></summary><div class="pm-fold-body">${notMine.map(newCard).join('')}</div></details>` : ''}
      ${doneRows ? `<p class="pm-caption">${plural(doneRows, 'row is', 'rows are')} already done or closed in the sheet: not proposed.</p>` : ''}
      <div class="pm-row pm-sh-foot">${btn(included ? `Apply ${plural(included, 'update', 'updates')}` : 'Apply', '', 'data-pm-sheet-apply')}${btn('Later', 'tertiary', 'data-pm-sheet-later')}<span class="pm-caption pm-push">Untick what you do not want, then apply. Nothing is written to the sheet here; a quarter or a priority never changes from a sheet. What you untick comes back at the next read.</span></div>
    </div>`;
  }

  /** The cells the agent would write: check them, settle the conflicts, then send them to the agent. */
  function sendReview(d) {
    const plan = d.sendPlanDetail;
    if (ui.sendPlan !== plan.id) { ui.sendPlan = plan.id; ui.sendChoices = {}; }
    const choice = sendChoice, valueOf = sendValue;
    const writes = sendWrites(plan);
    const cellCard = (cell) => {
      const c = choice(cell), conflict = cell.conflict;
      const modes = conflict ? (cell.role === 'comment' ? [['append', 'Add mine below theirs'], ['write', 'Replace theirs'], ['keep', 'Keep theirs']] : [['write', 'Write mine'], ['keep', 'Keep theirs']]) : [];
      return `<div class="pm-sh-change${c.include && c.mode !== 'keep' ? '' : ' pm-sh-off'}">${conflict ? '<span></span>' : `<input type="checkbox" class="pm-tick-box" data-pm-send-include="${esc(cell.id)}"${c.include ? ' checked' : ''} aria-label="Write this cell">`}
        <div class="pm-sh-change-b"><div class="pm-sh-change-t"><b>${kindShape(String(cell.ref).split(':')[0])}${esc(cell.label)}</b><span class="pm-caption">${esc(cell.a1)} · ${esc(cell.header)}</span></div>
        ${conflict ? `<div class="pm-sh-conflict"><b>Changed in the sheet after OneAgent last read it.</b><div class="pm-sh-versions"><div><span class="pm-caption">In the sheet now</span><span>${esc(conflict.now || '—')}</span></div><div><span class="pm-caption">Yours · ${esc(cell.reason)}</span><span>${esc(cell.to)}</span></div></div><div class="pm-row">${seg('Conflict', modes, c.mode, `data-pm-send-mode="${esc(cell.id)}" data-pm-send-modeval`)}</div></div>`
          : `<div class="pm-sh-diff"><span class="pm-caption">${esc(cell.header)}</span><span><del>${esc(cell.from || '—')}</del> → <ins>${esc(cell.to)}</ins></span></div><span class="pm-caption">${esc(cell.reason)}</span>`}</div></div>`;
    };
    const preview = writes.length ? `<div class="pm-wide-wrap"><table class="pm-table pm-sh-preview"><thead><tr><th>Cell</th><th>Now</th><th>Will show</th></tr></thead><tbody>${writes.map((cell) => `<tr><td>${esc(cell.a1)}</td><td>${esc(cell.from || '—')}</td><td class="pm-sh-written">${esc(valueOf(cell)).replace(/\n/g, '<br>')}</td></tr>`).join('')}</tbody></table></div>` : '';
    return `<div class="pm-sh-review" aria-label="Cells to write">
      ${agent(plan.cells.length ? `Only your rows and the columns OneAgent writes. ${plural(plan.cells.length, 'cell differs', 'cells differ')} from where your items stand${plan.cells.some((cell) => cell.conflict) ? '; a cell someone changed since the last read waits for your choice' : ''}.` : 'Your rows already say what your items say: nothing to write.')}
      ${(plan.skipped || []).map((text) => `<p class="pm-caption">${esc(text)}</p>`).join('')}
      ${plan.cells.map(cellCard).join('')}
      ${preview}
      <div class="pm-row pm-sh-foot">${btn(writes.length ? `Write ${plural(writes.length, 'cell', 'cells')}` : 'Nothing to write', '', `data-pm-send-write${writes.length && !sheetLive(d.request) ? '' : ' disabled'}`)}${btn('Discard', 'tertiary', 'data-pm-send-discard')}<span class="pm-caption pm-push">The agent writes them with your Google tool and records them. Nothing is deleted, moved or reformatted.</span></div>
    </div>`;
  }

  const sendChoice = (cell) => ui.sendChoices[cell.id] || (ui.sendChoices[cell.id] = { include: !cell.conflict, mode: cell.conflict ? 'keep' : 'write' });
  const sendValue = (cell) => cell.conflict && cell.role === 'comment' && sendChoice(cell).mode === 'append' ? `${String(cell.from).trimEnd()}\n${cell.to}` : cell.to;
  const sendWrites = (plan) => (plan?.cells || []).filter((cell) => sendChoice(cell).include && sendChoice(cell).mode !== 'keep');
  /** The sheet a work item's row belongs to, as the messages to the agent need it. */
  const sheetOfLink = (link) => sheetOf(link.sheet) || { id: link.sheet, label: link.sheetLabel, tab: link.tab, openUrl: link.url, headerRow: link.headerRow };
  /** Who the other team is on a row: the sheet's team or person. */
  const rowPartner = (change) => { const ref = ui.sheetDetail?.linkedTo?.ref || ''; return /^(team|person):/.test(ref) ? [ref] : change?.owner && change.mine === false ? [change.owner] : []; };
  const rowFactsOf = (change) => ui.sheetDecisions[change.id]?.facts || change.facts || {};
  /** The steps a row starts with: what others owe is only received, else the usual ones. */
  const rowSteps = (change) => ui.sheetDecisions[change.id]?.steps || inOrder(rowFactsOf(change).waitingOn && !change.mine ? WAITED_STEPS : USUAL_STEPS);
  function applyUpdates() {
    const d = ui.sheetDetail, plan = d?.pendingPlan;
    if (!plan) return;
    const decisions = {};
    for (const change of plan.changes || []) {
      const dec = ui.sheetDecisions[change.id] || {}, out = {};
      if (dec.include === false) out.include = false;
      if (change.type === 'new' || (change.type === 'same_row' && dec.same === false)) {
        out.as = dec.as || change.suggested || 'skip';
        if (out.as === 'link') out.link = dec.link || change.suggestedLink || change.candidates?.[0]?.ref;
        if (dec.label && dec.label.trim() && dec.label.trim() !== change.title) out.label = dec.label.trim();
      }
      if (change.type === 'same_row') out.same = dec.same !== false;
      if (change.type === 'gone') out.gone = dec.gone || 'keep';
      if (out.as === 'item') { if (dec.facts) out.facts = dec.facts; if (dec.steps) out.steps = dec.steps; }
      decisions[change.id] = out;
    }
    void run('sheet-apply', { sheet: d.id, plan: plan.plan, decisions }, (result) => {
      const applied = (result?.applied || []).length;
      ui.notice = `${plural(applied, 'update applied', 'updates applied')}${result?.leftForLater ? `, ${result.leftForLater} left for the next read` : ''}.`;
      ui.sheetDecisions = {};
      return Promise.all([loadSheets(), loadWork()]);
    });
  }
  function writeCells() {
    const d = ui.sheetDetail, plan = d?.sendPlanDetail;
    if (!plan) return;
    const cells = sendWrites(plan).map((cell) => ({ id: cell.id, a1: cell.a1, label: cell.label, header: cell.header, from: cell.from, value: sendValue(cell) }));
    if (cells.length) askSheet('write', d, { plan: plan.id, cells });
  }
  function settingsForm(d) {
    const m = model(), draft = ui.sheetDraft;
    const linkChoices = m.nodes.filter((node) => SHEET_LINK_KINDS.includes(kindOf(node))).map((node) => [refOf(node), `${(KIND_LABELS[kindOf(node)] || kindOf(node)).replace(/^./, (ch) => ch.toUpperCase())} · ${node.label}`]).sort((a, b) => a[1].localeCompare(b[1]));
    const products = m.ofKind('product').map((node) => [refOf(node), node.label]);
    const columns = draft.columns.map((column, at) => `<tr><td class="pm-sh-rn">${esc(columnLetterOf(column.index))}</td><td>${esc(column.header || '')}</td><td>${select(`data-pm-sheet-role="${at}" aria-label="Meaning of ${esc(column.header)}"`, SHEET_ROLES, column.role)}</td>
      <td>${SHEET_WRITABLE.has(column.role) ? `<label class="pm-row"><input type="checkbox" data-vp-native data-pm-sheet-writable="${at}"${column.writable ? ' checked' : ''}><span class="pm-caption">You, on your rows</span></label>` : '<span class="pm-caption">Them</span>'}</td></tr>`).join('');
    const steps = allSteps().map((node) => [`step:${node.id}`, node.label]);
    const keys = [...new Map([...steps, ['closed:solved', 'Closed · solved'], ['closed:refused', 'Closed · refused or declined']].map((entry) => [entry[0], entry])).values()];
    const words = keys.map(([key, text]) => `<tr><td>${esc(text)}</td><td>${input(`data-pm-sheet-word="${esc(key)}" maxlength="120" placeholder="Not written" aria-label="Word for ${esc(text)}"`, draft.statusWords[key] || '')}</td></tr>`).join('');
    return `<form class="pm-card pm-form pm-sh-settings" data-pm-form="sheet-settings"><span class="pm-label">Settings of ${esc(d.label)}</span>
      <div class="pm-fields"><label class="pm-field"><span>Name</span>${input('name="label" maxlength="200" required', draft.label)}</label>
        <label class="pm-field"><span>It follows</span>${select('name="linkedTo"', linkChoices, draft.linkedTo, 'Nothing')}</label>
        <label class="pm-field"><span>New items belong to</span>${select('name="product"', products, draft.product, 'No product')}</label>
        <label class="pm-field"><span>Meeting (optional)</span>${input('name="meeting" maxlength="300" placeholder="No regular meeting"', draft.meeting)}</label></div>
      <div class="pm-fields"><label class="pm-field"><span>Tab</span>${input('name="tab" maxlength="120"', draft.tab)}</label>
        <label class="pm-field"><span>Row of the column titles</span>${input('name="headerRow" type="number" min="1" max="100"', String(draft.headerRow))}</label></div>
      <p class="pm-group">What each column means</p>
      <div class="pm-wide-wrap"><table class="pm-table pm-sh-cols"><thead><tr><th>Column</th><th>Header</th><th>Means</th><th>Who writes it</th></tr></thead><tbody>${columns}</tbody></table></div>
      <div class="pm-fields"><label class="pm-field"><span>A row is yours when its owner says (comma-separated)</span>${input('name="mine" maxlength="1000" placeholder="e.g. OneFF, Valentin"', draft.mine)}</label>
        <label class="pm-field"><span>You wait on rows whose owner says</span>${input('name="awaited" maxlength="1000" placeholder="e.g. DKT FF"', draft.awaited)}</label></div>
      <div class="pm-fields"><label class="pm-field"><span>Their words for delivered</span>${input('name="doneWords" maxlength="1000" placeholder="e.g. Livré, Terminé"', draft.doneWords)}</label>
        <label class="pm-field"><span>Their words for late</span>${input('name="lateWords" maxlength="1000" placeholder="e.g. En retard"', draft.lateWords)}</label></div>
      <p class="pm-group">What OneAgent writes in the status column of your rows</p>
      <div class="pm-wide-wrap"><table class="pm-table pm-sh-words"><thead><tr><th>Your step</th><th>Written as</th></tr></thead><tbody>${words}</tbody></table></div>
      <div class="pm-row">${btn('Save', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-sheet-settings')}<span class="pm-push"></span>${ui.sheetDelete === d.id ? `${btn('Disconnect: confirm', 'secondary', 'data-pm-sheet-delete-confirm')}<span class="pm-caption">The work items stay; only the link to the sheet is removed.</span>` : btn('Disconnect this sheet', 'tertiary', 'data-pm-sheet-delete')}</div></form>`;
  }
  const columnLetterOf = (index) => { let n = Number(index) + 1, out = ''; while (n > 0) { const r = (n - 1) % 26; out = String.fromCharCode(65 + r) + out; n = Math.floor((n - 1) / 26); } return out; };
  function openSettings(d) {
    const s = d.settings || {};
    ui.sheetDraft = {
      label: d.label, linkedTo: d.linkedTo?.ref || '', product: d.product?.ref || '', meeting: d.meeting || '', tab: d.tab || '', headerRow: d.headerRow || 1,
      columns: (s.columns || []).map((column) => ({ ...column })), mine: (s.mine || []).join(', '), awaited: (s.awaited || []).join(', '),
      doneWords: (s.doneWords || []).join(', '), lateWords: (s.lateWords || []).join(', '), statusWords: { ...(s.statusWords || {}) }
    };
    ui.sheetSettings = d.id; ui.sheetDelete = undefined;
  }

  /** A work item's rows in the shared sheets: what the row says, what is not in it yet, a comment to send. */
  function sheetSection(p) {
    const links = p.row?.sheets || [];
    if (!links.length) return '';
    return links.map((link) => {
      const cells = link.cells.map((cell) => {
        const pending = (link.toSend || []).find((send) => send.header === cell.header);
        return `<div class="pm-sh-cell${pending ? ' pm-sh-cell-send' : ''}"><div class="pm-sh-cell-h"><span>${esc(cell.header)}</span><span class="pm-sh-who${cell.yours ? ' pm-sh-you' : ''}">${cell.yours ? 'You write' : 'Theirs'}</span></div><span>${esc(cell.value || '—')}</span>${pending ? `<b class="pm-caption">→ ${esc(pending.to.slice(cell.value.length && pending.to.startsWith(cell.value) ? cell.value.length : 0).trim() || pending.to)}</b>` : ''}</div>`;
      }).join('');
      const toSend = link.toSend || [];
      const noteOpen = ui.sheetNote === `${p.ref}|${link.sheet}`;
      return `<section class="pm-sh-block" aria-label="Tracked in a shared sheet">
        <div class="pm-sh-block-h"><span class="pm-sh-crumb"><span class="pm-kicker">Tracked in</span>${icon('file')}<button type="button" class="vp-link vp-link--small pm-left" data-pm-sheet-goto="${esc(link.sheet)}" title="Open it in Shared sheets"><b>${esc(link.sheetLabel)}</b></button>${link.tab ? `<span class="pm-caption">› ${esc(link.tab)}</span>` : ''}<span class="pm-caption">› row ${link.row}</span></span>
          <span class="pm-row"><span class="pm-caption">${link.readAt ? `Read ${esc(agoText(link.readAt))}` : ''}</span><button type="button" class="vp-link vp-link--small" data-pm-external="${esc(link.url)}">Open in the sheet ${icon('external-link')}</button></span></div>
        ${link.missingSince ? `<div class="pm-sh-warn">Gone from the tab since ${esc(day(link.missingSince))}: kept open. Get the updates of the sheet to find it again.</div>` : ''}
        <div class="pm-sh-cells">${cells}</div>
        ${link.mine ? '' : `<span class="pm-caption">${icon('lock')} OneAgent only reads this row: it is theirs.</span>`}
        ${toSend.length ? `<div class="pm-sh-pending"><b>${plural(toSend.length, 'change not in the sheet yet', 'changes not in the sheet yet')}</b>${toSend.map((send) => { const added = send.from && send.to.startsWith(send.from) ? send.to.slice(send.from.length).trim() : ''; return `<span>${esc(send.header)}: ${added ? `add “<b>${esc(added)}</b>”` : `${esc(send.from || '—')} → <b>${esc(send.to)}</b>`} <span class="pm-caption">(${esc(send.reason)})</span></span>`; }).join('')}
          <div class="pm-row">${btn('Send to the sheet…', '', `data-pm-sheet-send-item="${esc(link.sheet)}"`)}<span class="pm-caption">The agent reads the sheet again and shows the cells; you check them in Shared sheets.</span></div></div>` : ''}
        ${link.mine && link.commentWritable ? (noteOpen ? `<form class="pm-form" data-pm-form="sheet-note" data-pm-sheet="${esc(link.sheet)}"><label class="pm-field"><span>Comment for the sheet, written at the next send</span><textarea class="vp-textarea" name="note" rows="2" maxlength="2000">${esc(link.note?.text || '')}</textarea></label>
            <div class="pm-row">${select('name="mode" aria-label="How to write it"', [['append', 'Add it below what is there'], ['replace', 'Replace what is there']], link.note?.mode || 'append')}${btn('Keep it', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-sheet-note-close')}</div></form>`
          : `<div class="pm-row">${link.note ? `<span class="pm-caption">Comment to send: “${esc(link.note.text)}”</span>` : ''}<button type="button" class="vp-link vp-link--small" data-pm-sheet-note="${esc(link.sheet)}">${link.note ? 'Edit the comment' : '+ Comment for the sheet'}</button></div>`) : ''}
        ${(link.events || []).length ? `<details class="pm-fold"><summary>From the sheet <span class="pm-caption">${link.events.length}</span></summary><div class="pm-fold-body">${[...link.events].reverse().map((event) => `<div class="pm-line"><span>${esc(event.text)}</span><span class="pm-caption">${esc(`${event.kind === 'sent' ? 'Written' : event.kind === 'linked' ? 'Linked' : 'Read'} · ${day(event.at)}`)}</span></div>`).join('')}</div></details>` : ''}
      </section>`;
    }).join('');
  }
  /** What this item waits on: from whom, what, and their date. */
  function dependsSection(m, p) {
    const f = p.facts.waitingOn;
    if (!f || p.state === 'closed') return '';
    const late = Boolean(p.pm.due && f.due && f.due > p.pm.due);
    return `<section class="pm-wi-sec" aria-label="Waiting on them"><div class="pm-wi-sec-h"><h2>Waiting on them</h2></div>
      <div class="pm-sh-dep">${factShape('waitingOn')}<b>${esc(f.what || whoText(f.who))}</b><span class="pm-row">${late ? sticker('After your deadline', 'negative') : ''}${btn('Received', 'secondary', 'data-pm-w-received')}</span>
        <span class="pm-caption">${esc([f.what ? whoText(f.who) : '', f.due ? `their date ${dueText(f.due)}` : ''].filter(Boolean).join(' · '))}</span></div></section>`;
  }

  function screen(m) {
    if (todayMode) return todayScreen(m);
    if (settingsMode) return workflowsScreen();
    if (ui.converted || ui.work?.toConvert) return convertScreen();
    if (ui.current) return detailScreen(m);
    if (ui.view === 'sheets') { if (!ui.sheets && !ui.sheetsLoading && !ui.sheetsError) void loadSheets(); return sheetsScreen(m); }
    return { list: listScreen, board: boardScreen, matrix: matrixScreen, roadmap: roadmapScreen, goals: goalsScreen }[ui.view]?.(m) ?? mineScreen(m);
  }

  // Work items written with the old types: one button converts them all, then the page opens.
  async function loadReport() {
    if (ui.reportLoading) return;
    ui.reportLoading = true;
    try { ui.report = await api('conversion', {}); } catch (error) { ui.report = { error: error.message || String(error) }; }
    ui.reportLoading = false;
    render(true);
  }
  const JOINED = { problem_and_its_solution: 'A problem and its solution: one item, with both texts', request_attached: 'What someone asked, on the item it is attached to' };
  function convertScreen() {
    const c = ui.converted;
    if (c) {
      const before = c.counts?.before || {}, after = c.counts?.after || {}, waiting = c.waiting || {}, pending = (waiting.inbox || 0) + (waiting.priorities || 0);
      return head('Your work items are converted', '') + `<div class="pm-body"><div class="pm-card pm-conv">
        <ul class="pm-conv-l"><li><b>${esc(plural(after.items || 0, 'work item', 'work items'))}</b>${before.items > after.items ? `, from ${before.items}: ${esc(plural((c.joined || []).length, 'was joined to another', 'were joined to another'))}, with every text kept` : ''}</li>
          ${pending ? `<li><b>${esc(plural(pending, 'proposal', 'proposals'))}</b> in the Inbox, rewritten the same way${waiting.priorities ? `, ${waiting.priorities} of them from the old Priorities` : ''}: nothing was accepted for you</li>` : ''}
          ${waiting.sheetRows ? `<li><b>${esc(plural(waiting.sheetRows, 'row', 'rows'))}</b> of your shared sheets waiting for your answer, rewritten too</li>` : ''}
          ${(waiting.refused || []).length ? `<li>${esc(plural(waiting.refused.length, 'row you had refused was left out', 'rows you had refused were left out'))}: ${esc(waiting.refused.map((entry) => entry.title || entry).join(' · '))}</li>` : ''}
          <li>What was missing stayed empty. You fill it in when you want, or never.</li></ul>
        ${(c.joined || []).length ? `<details class="pm-fold"><summary>What was joined <span class="pm-caption">${c.joined.length}</span></summary><div class="pm-fold-body">${c.joined.map((entry) => `<div class="pm-line"><span>${esc(entry.label)}</span><span class="pm-caption">now in ${esc(rowOf(entry.into)?.label || entry.into)}</span></div>`).join('')}</div></details>` : ''}
        ${(ui.work?.toRead || []).length ? `<p><b>One more thing, if you want it.</b> Their texts are as you wrote them. The agent can read each one again and sort it: what is the problem, what is the solution, who asked, who you wait for. Each change waits in the Inbox, with what it replaces.</p>${promptBox('reread')}` : ''}
        <p class="pm-caption">The copy of your memory made just before, and checked: ${esc(c.backup?.path || '')}</p>
        <div class="pm-row">${btn('See my work items', '', 'data-pm-conv-done')}${pending && openView ? btn('Open the Inbox', 'secondary', 'data-pm-conv-inbox') : ''}${(ui.work?.toRead || []).length ? `<button type="button" class="vp-button vp-button--small vp-button--secondary" data-pm-reread>${icon('sparkles')} Read them again with the agent</button>` : ''}</div></div></div>`;
    }
    const report = ui.report, summary = report?.summary;
    if (!report) void loadReport();
    const keep = ui.convApart ||= new Set();
    const pair = (entry) => { const id = entry.refs.slice(1).join(','); return `<label class="pm-conv-p"><input type="checkbox" data-vp-native data-pm-conv-join="${esc(id)}"${keep.has(id) ? '' : ' checked'}><span>${entry.labels.map((text) => esc(text)).join(' <span class="pm-caption">+</span> ')}<small class="pm-caption">${esc(JOINED[entry.reason] || '')}</small></span></label>`; };
    const merges = (report?.merges || []).filter((entry) => entry.joined), parts = report?.parts || [], waiting = summary?.waiting?.byPlace || {};
    return head('One kind of work item', 'No more types: what each one is becomes what is good to know about it (asked by, promised to, waiting on, bug), and its step is read from what it holds.') + `<div class="pm-body"><div class="pm-card pm-conv">
      <p><b>${esc(plural(ui.work?.toConvert || 0, 'work item is', 'work items are'))} still in the old format.</b> One click converts everything:</p>
      <ul class="pm-conv-l"><li>a copy of your memory is made first and checked: you can come back to it</li>
        <li>every work item, with its texts, links, tasks, dates and history</li>
        <li>what waits${summary ? `: ${esc([plural(waiting.inbox || 0, 'proposal in the Inbox', 'proposals in the Inbox'), plural(waiting.priorities || 0, 'old Priorities row', 'old Priorities rows'), plural(waiting.sheet || 0, 'shared sheet row', 'shared sheet rows')].join(', '))}` : ' in the Inbox, in the old Priorities and in your shared sheets'}. Nothing is accepted for you</li>
        <li>what is missing stays empty: nothing is asked</li></ul>
      ${report?.error ? `<p class="pm-caption">${esc(report.error)}</p>` : !report ? '<p class="pm-quiet">Reading what will be joined…</p>' : ''}
      ${merges.length ? `<details class="pm-fold"><summary>Joined into one item <span class="pm-caption">${merges.length} · untick a pair to keep both</span></summary><div class="pm-fold-body">${merges.map(pair).join('')}</div></details>` : ''}
      ${parts.length ? `<details class="pm-fold"><summary>Sub-items <span class="pm-caption">${parts.reduce((total, entry) => total + entry.refs.length, 0)} ways to solve one problem</span></summary><div class="pm-fold-body">${parts.map((entry) => `<div class="pm-conv-p"><span><b>${esc(entry.label)}</b><small class="pm-caption">${esc(entry.labels.join(' · '))}</small></span></div>`).join('')}</div></details>` : ''}
      <div class="pm-row">${btn('Convert my work items', '', 'data-pm-convert')}<span class="pm-caption">It takes a few seconds.</span></div></div></div>`;
  }

  function render(force) {
    if (!mounted) return;
    if (!force && (ui.dirty || ui.busy || texts?.held())) { queued = true; return; }
    queued = false;
    texts?.commit(); texts?.clear();
    // The work list follows the graph: read it again when the memory changed.
    const key = graphKey();
    if (!settingsMode && key !== ui.workKey && !loadingWork) { ui.workKey = key; void loadWork(); }
    const m = model();
    const scroll = root.querySelector('.pm-page')?.scrollTop || 0;
    // The page can also scroll in what holds it (the cockpit's panel): keep that place too.
    const outer = [];
    for (let el = root.parentElement; el; el = el.parentElement) if (el.scrollTop > 0) outer.push([el, el.scrollTop]);
    // Boards and timelines keep their horizontal scroll across renders and views.
    root.querySelectorAll('[data-pm-keep-x]').forEach((el) => { ui.keepX[el.dataset.pmKeepX] = el.scrollLeft; });
    const content = screen(m);
    const focused = document.activeElement?.matches?.('[data-pm-search]'), finding = document.activeElement?.matches?.('[data-pm-find]') && root.contains(document.activeElement) ? document.activeElement.closest('[data-pm-find-box]').dataset.pmFindBox : undefined;
    const findScroll = root.querySelector('.pm-find-l')?.scrollTop || 0, reading = document.activeElement?.matches?.('[data-wr-text]') && root.contains(document.activeElement) ? document.activeElement.closest('[data-wr]').dataset.wr : undefined;
    root.innerHTML = `<div class="pm-page${todayMode ? ' pm-today' : ''}">${settingsMode || todayMode ? '' : viewTabs()}<div data-pm-error>${ui.error ? `<div class="pm-error" role="alert">${esc(ui.error)}</div>` : ''}${ui.notice ? `<div class="pm-agent" role="status">${esc(ui.notice)}</div>` : ''}</div>${ui.current ? '' : promptBox('page')}${content}</div>`;
    root.querySelector('.pm-page').scrollTop = scroll;
    outer.forEach(([el, top]) => { el.scrollTop = top; });
    root.querySelectorAll('[data-pm-keep-x]').forEach((el) => { if (ui.keepX[el.dataset.pmKeepX] !== undefined) el.scrollLeft = ui.keepX[el.dataset.pmKeepX]; });
    mxAfterRender();
    rmAfterRender();
    fitMenus();
    placeStepMenu();
    root.querySelectorAll('[data-pm-find-box]').forEach((box) => { narrowFinder(box); box.querySelector('.pm-find-l').scrollTop = findScroll; if (box.dataset.pmFindBox === finding) { const field = box.querySelector('[data-pm-find]'); field.focus({ preventScroll: true }); field.setSelectionRange(field.value.length, field.value.length); } });
    if (reading) texts.focusOn(reading);
    if (focused) { const field = root.querySelector('[data-pm-search]'); field?.focus(); field?.setSelectionRange(field.value.length, field.value.length); }
    afterRender?.(root);
  }

  function api(operation, payload) {
    return new Promise((resolve, reject) => {
      const requestId = win.crypto.randomUUID();
      const timer = win.setTimeout(() => { pending.delete(requestId); reject(new Error('OneAgent did not answer. Refresh the page before trying again.')); }, 60000);
      pending.set(requestId, { resolve, reject, timer });
      postMessage({ type: 'productRequest', operation, requestId, input: payload });
    });
  }

  async function loadWorkflows() {
    ui.workflowsError = '';
    try {
      const payload = await api('workflows', {});
      ui.workflows = Array.isArray(payload?.workflows) ? payload.workflows : [];
      if (Array.isArray(payload?.studyTemplates)) ui.studyTemplates = payload.studyTemplates;
    } catch (error) {
      ui.workflowsError = `Workflows unavailable: ${error.message || error}`;
    }
    render();
  }

  async function loadWork() {
    loadingWork = true; ui.workError = '';
    const saved = [...written].filter(([, entry]) => entry.saved);
    try {
      const payload = await api('work', {});
      // The memory now says what was written.
      for (const [key, entry] of saved) if (written.get(key) === entry) written.delete(key);
      ui.work = payload && Array.isArray(payload.items) ? payload : { items: [], order: [], tasks: [], counts: {} };
    } catch (error) {
      ui.workError = `Work items unavailable: ${error.message || error}`;
    } finally {
      loadingWork = false;
    }
    render();
  }

  // A save asked while another runs (an undo right after a move) waits for it.
  const afterSave = [];
  const whenFree = (save) => { if (ui.busy) afterSave.push(save); else save(); };
  async function run(operation, payload, after) {
    ui.busy = true; ui.error = ''; ui.notice = '';
    // The undo of a toast stays usable while the move it undoes is saved.
    const controls = [...root.querySelectorAll('button, select, input, textarea')].filter((control) => !control.disabled && !control.closest('.pm-mx-toast'));
    controls.forEach((control) => { control.disabled = true; });
    try {
      if (savingTexts) await textSaves;
      const result = await api(operation, payload);
      ui.dirty = false;
      if (after) await after(result);
      if (operation !== 'workflows' && !settingsMode) void loadWork();
    } catch (error) {
      ui.error = error.message || String(error);
    } finally {
      ui.busy = false;
      if (ui.dirty) {
        // A failed save keeps what is being typed: show the error in place.
        controls.forEach((control) => { control.disabled = false; });
        const slot = root.querySelector('[data-pm-error]');
        if (slot) slot.innerHTML = `<div class="pm-error" role="alert">${esc(ui.error)}</div>`;
      } else render(true);
      if (afterSave.length) afterSave.shift()();
    }
  }

  const setFields = (ref, change, after) => run('set-fields', { ref, change }, after);
  /** An open menu stays inside the page: moved back by what goes over one of its sides. */
  function fitMenus() {
    const page = root.querySelector('.pm-page').getBoundingClientRect();
    root.querySelectorAll('.pm-wi-menu:not([data-pm-w-menu])').forEach((menu) => {
      const box = menu.getBoundingClientRect(), over = Math.max(0, box.right - (page.left + root.querySelector('.pm-page').clientWidth - 8)), back = Math.min(over, Math.max(0, box.left - page.left - 8));
      if (back > 0) menu.style.marginLeft = `${-Math.ceil(back)}px`;
    });
  }
  /** A list just opened: its field is ready to type in, and in view. */
  function toFinder() {
    const field = root.querySelector('[data-pm-find]');
    if (!field) return;
    field.closest('[data-pm-find-box]').scrollIntoView?.({ block: 'nearest' });
    field.focus({ preventScroll: true });
  }
  const openItem = (ref) => { ui.mxPinned = undefined; ui.current = ref; ui.folds = new Set(); ui.picker = undefined; ui.pop = undefined; ui.prompt = undefined; ui.sent = undefined; ui.present = undefined; ui.copied = undefined; ui.studyOpen = undefined; ui.show = undefined; ui.newIndicator = undefined; ui.error = ''; ui.notice = ''; };

  function updateHypotheses(ref, change) {
    const node = model().byRef.get(ref);
    const list = Array.isArray(node?.meta?.discovery?.hypotheses) ? node.meta.discovery.hypotheses.map((h) => ({ ...h })) : [];
    change(list);
    void run('set-discovery', { ref, change: { hypotheses: list.length ? list : null } });
  }

  const currentItem = () => { const m = model(), node = m.byRef.get(ui.current); return node ? itemInfo(m, node) : undefined; };

  // Canvas gestures: pan the background, drag a node, pull a wire from an output to a node.
  function onPointerDown(event) {
    // Roadmap: a card onto a cell, a bar along the timeline (or one of its edges), a work item from the tray onto the timeline.
    const rmEl = event.target.closest?.('[data-rm-ref], [data-rm-bar], [data-rm-chip]');
    if (rmEl && root.contains(rmEl)) {
      // Moves can follow each other: each is shown at once and saved after the one before.
      if (event.button !== 0) return;
      const bar = rmEl.dataset.rmBar;
      rmDrag = { kind: bar ? 'bar' : rmEl.dataset.rmChip ? 'chip' : 'card', ref: bar || rmEl.dataset.rmChip || rmEl.dataset.rmRef, el: rmEl, x: event.clientX, y: event.clientY, moved: false };
      if (bar) { Object.assign(rmDrag, { mode: event.target.closest('[data-rm-h]')?.dataset.rmH || 'move', s: rmEl.dataset.s, e: rmEl.dataset.e }); event.preventDefault(); }
      return;
    }
    // Matrix: a bubble or a work item to assess is dragged onto a cell.
    const mxEl = event.target.closest?.('[data-mx-ref]');
    if (mxEl && root.contains(mxEl)) { if (event.button === 0 && !ui.busy) mxDrag = { ref: mxEl.dataset.mxRef, el: mxEl, x: event.clientX, y: event.clientY, moved: false }; return; }
  }
  function onPointerMove(event) {
    if (rmDrag) { rmDragMove(event); return; }
    if (mxDrag) mxDragMove(event);
  }
  function onPointerUp(event) {
    if (rmDrag) { rmDragEnd(event); return; }
    if (mxDrag) mxDragEnd();
  }
  function mxDragMove(event) {
    if (!mxDrag.moved && Math.hypot(event.clientX - mxDrag.x, event.clientY - mxDrag.y) < 5) return;
    if (!mxDrag.moved) {
      mxDrag.moved = true; ui.mxPinned = undefined; mxHideCard();
      const ghost = document.createElement('div');
      ghost.className = `pm-mx-ghost ${[...mxDrag.el.classList].filter((name) => /^pm-mx-(p\d|none|askedBy|promisedTo|waitingOn|bug)$/.test(name)).join(' ')}`;
      ghost.style.setProperty('--d', mxDrag.el.style.getPropertyValue('--d') || '24px');
      ghost.innerHTML = '<span class="pm-mx-dot"></span>';
      root.appendChild(ghost);
      mxDrag.ghost = ghost;
      mxDrag.el.classList.add('pm-mx-dragging');
    }
    mxDrag.ghost.style.left = `${event.clientX}px`; mxDrag.ghost.style.top = `${event.clientY}px`;
    const cell = document.elementFromPoint?.(event.clientX, event.clientY)?.closest?.('[data-mx-cell]');
    root.querySelectorAll('.pm-mx-target').forEach((element) => { if (element !== cell) element.classList.remove('pm-mx-target'); });
    if (cell && root.contains(cell)) cell.classList.add('pm-mx-target');
  }
  function mxDragEnd() {
    const drag = mxDrag;
    if (!drag.moved) { mxDrag = null; return; }
    drag.ghost?.remove(); drag.el.classList.remove('pm-mx-dragging');
    const cell = root.querySelector('.pm-mx-target');
    // Leave the flag for the click that follows a drag, then clear it.
    win.setTimeout(() => { if (mxDrag === drag) mxDrag = null; }, 0);
    if (cell) { cell.classList.remove('pm-mx-target'); const [value, effort] = cell.dataset.mxCell.split('|'); mxMove(drag.ref, value, effort); }
  }
  function rmTip(text, event) {
    let tip = root.querySelector('.pm-rm-tip');
    if (!tip && text) { tip = document.createElement('div'); tip.className = 'pm-rm-tip'; root.appendChild(tip); }
    if (!tip) return;
    tip.textContent = text; tip.hidden = !text;
    if (event) { tip.style.left = `${event.clientX + 14}px`; tip.style.top = `${event.clientY + 14}px`; }
  }
  function rmDragMove(event) {
    const drag = rmDrag;
    if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
    const started = !drag.moved;
    drag.moved = true;
    if (drag.kind === 'bar') {
      const canvas = root.querySelector('[data-rm-canvas]');
      if (!canvas) return;
      const ppd = Number(canvas.dataset.ppd) || 6, step = ui.rmZoom === 'quarters' ? 7 : 1, length = daysBetween(drag.s, drag.e);
      const delta = Math.round((event.clientX - drag.x) / ppd / step) * step;
      let start = drag.s, end = drag.e;
      if (drag.mode === 'move') { start = addDays(drag.s, delta); end = addDays(drag.e, delta); }
      else if (drag.mode === 'l') start = addDays(drag.s, Math.min(delta, length));
      else end = addDays(drag.e, Math.max(delta, -length));
      drag.start = start; drag.end = end;
      drag.el.classList.add('pm-rm-active');
      drag.el.style.left = `${daysBetween(canvas.dataset.from, start) * ppd}px`;
      drag.el.style.width = `${Math.max(16, (daysBetween(start, end) + 1) * ppd)}px`;
      rmTip(`${shortDay(start)} → ${shortDay(end)} · ${plural(Math.max(1, Math.round((daysBetween(start, end) + 1) / 7)), 'week', 'weeks')} · ${shortQuarter(quarterOf(end))}`, event);
      return;
    }
    if (started) {
      const ghost = document.createElement('div');
      ghost.className = 'pm-rm-ghost';
      ghost.innerHTML = drag.el.outerHTML;
      ghost.querySelectorAll('[data-rm-ref], [data-rm-chip], [data-pm-open]').forEach((el) => { el.removeAttribute('data-rm-ref'); el.removeAttribute('data-rm-chip'); el.removeAttribute('data-pm-open'); });
      root.appendChild(ghost);
      drag.ghost = ghost;
      drag.el.classList.add('pm-rm-dragging');
      const key = drag.el.closest('[data-rm-cell]')?.dataset.rmCell || '';
      drag.lane = key.slice(key.indexOf('|') + 1);
    }
    drag.ghost.style.left = `${event.clientX - 18}px`; drag.ghost.style.top = `${event.clientY - 14}px`;
    root.querySelectorAll('.pm-rm-target').forEach((el) => el.classList.remove('pm-rm-target'));
    root.querySelectorAll('.pm-rm-dropline').forEach((el) => el.remove());
    const under = document.elementFromPoint?.(event.clientX, event.clientY);
    if (drag.kind === 'card') {
      let cell = under?.closest?.('[data-rm-cell]');
      if (cell && !root.contains(cell)) cell = null;
      // Lanes by product or type: the card changes quarter, never its lane.
      if (cell && ui.rmGroup !== 'level') { const column = cell.dataset.rmCell.slice(0, cell.dataset.rmCell.indexOf('|')); cell = [...root.querySelectorAll('[data-rm-cell]')].find((candidate) => candidate.dataset.rmCell === `${column}|${drag.lane}`) || null; }
      drag.cell = cell?.dataset.rmCell; drag.before = undefined;
      if (cell) {
        cell.classList.add('pm-rm-target');
        if (rmManual()) {
          const after = [...cell.querySelectorAll('[data-rm-ref]:not(.pm-rm-dragging)')].find((card) => { const box = card.getBoundingClientRect(); return box.top + box.height / 2 > event.clientY; });
          const line = document.createElement('div');
          line.className = 'pm-rm-dropline';
          if (after) cell.insertBefore(line, after); else cell.appendChild(line);
          drag.before = after?.dataset.rmRef;
        }
      }
    } else {
      const scroller = under?.closest?.('[data-rm-scroll]');
      drag.over = Boolean(scroller && root.contains(scroller));
      root.querySelector('[data-rm-scroll]')?.classList.toggle('pm-rm-target', drag.over);
    }
    // Near an edge, the board or the timeline scrolls.
    const wrap = root.querySelector(drag.kind === 'card' ? '.pm-rm-wrap' : '[data-rm-scroll]');
    if (wrap) {
      const box = wrap.getBoundingClientRect();
      if (event.clientY >= box.top && event.clientY <= box.bottom) { if (event.clientX < box.left + 40) wrap.scrollLeft -= 16; else if (event.clientX > box.right - 40) wrap.scrollLeft += 16; }
    }
  }
  function rmDragEnd(event) {
    const drag = rmDrag;
    drag.ghost?.remove();
    drag.el.classList.remove('pm-rm-dragging', 'pm-rm-active');
    root.querySelectorAll('.pm-rm-target').forEach((el) => el.classList.remove('pm-rm-target'));
    root.querySelectorAll('.pm-rm-dropline').forEach((el) => el.remove());
    rmTip('');
    if (!drag.moved) { rmDrag = null; return; }
    // Leave the flag for the click that follows a drag, then clear it.
    win.setTimeout(() => { if (rmDrag === drag) rmDrag = null; }, 0);
    if (drag.kind === 'bar') {
      if (drag.start && (drag.start !== drag.s || drag.end !== drag.e)) rmSetDates(drag.ref, drag.start, drag.end); else render(true);
      return;
    }
    if (drag.kind === 'chip') {
      const canvas = root.querySelector('[data-rm-canvas]');
      if (!drag.over || !canvas) return;
      const box = canvas.getBoundingClientRect(), ppd = Number(canvas.dataset.ppd) || 6;
      const node = model().byRef.get(drag.ref), weeks = RM_WEEKS[pmOf(node).effort] || 4;
      const start = addDays(canvas.dataset.from, Math.max(0, Math.round((event.clientX - box.left) / ppd)));
      rmSetDates(drag.ref, start, addDays(start, weeks * 7 - 1), weeks);
      return;
    }
    if (drag.cell) { const at = drag.cell.indexOf('|'); rmPlace(drag.ref, drag.cell.slice(0, at), drag.cell.slice(at + 1), drag.before); }
  }
  /** The keyboard on the roadmap: Enter opens; ← → plan a card in the next quarter, ↑ ↓ order it; a bar moves (Shift: its end). */
  function rmKey(event, el) {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openItem(el.dataset.rmRef || el.dataset.rmBar); render(); return; }
    if (!event.key.startsWith('Arrow')) return;
    event.preventDefault();
    if (el.dataset.rmBar) {
      const step = ui.rmZoom === 'quarters' ? 7 : 1, by = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0, s = el.dataset.s, e = el.dataset.e;
      if (!by) return;
      if (!event.shiftKey) rmSetDates(el.dataset.rmBar, addDays(s, by), addDays(e, by));
      else if (addDays(e, by) >= s) rmSetDates(el.dataset.rmBar, s, addDays(e, by));
      return;
    }
    const cell = el.closest('[data-rm-cell]'), key = cell?.dataset.rmCell || '', at = key.indexOf('|'), column = key.slice(0, at), lane = key.slice(at + 1);
    const columns = ['', ...quarterChoices(), 'later'], index = columns.indexOf(column);
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { const next = columns[index + (event.key === 'ArrowLeft' ? -1 : 1)]; if (index >= 0 && next !== undefined) rmPlace(el.dataset.rmRef, next, lane); return; }
    if (!rmManual()) return;
    const cards = [...cell.querySelectorAll('[data-rm-ref]')], position = cards.indexOf(el);
    if (event.key === 'ArrowUp' && position > 0) rmPlace(el.dataset.rmRef, column, lane, cards[position - 1].dataset.rmRef);
    if (event.key === 'ArrowDown' && position < cards.length - 1) rmPlace(el.dataset.rmRef, column, lane, cards[position + 2]?.dataset.rmRef);
  }
  /** A right-click on a step, or its menu key, opens what can be said about it. */
  function onContextMenu(event) {
    const dot = event.target.closest?.('[data-pm-w-click]');
    if (!dot || !root.contains(dot)) return;
    event.preventDefault();
    texts.release();
    ui.pop = `step:${dot.dataset.pmWClick}`;
    render(true);
    root.querySelector('[data-pm-w-menu] [aria-checked="true"]')?.focus({ preventScroll: true });
  }
  function onKeyDown(event) {
    // A step's menu: arrows move through it, Escape closes it and goes back to the step.
    const stepMenu = event.target.closest?.('[data-pm-w-menu]');
    if (stepMenu && root.contains(stepMenu)) {
      const items = [...stepMenu.querySelectorAll('button')], at = items.indexOf(event.target);
      if (event.key === 'Escape') { event.preventDefault(); const id = stepMenu.dataset.pmWMenu; ui.pop = undefined; render(true); root.querySelector(`[data-pm-w-click="${id}"]`)?.focus(); return; }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); items[(at + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus(); return; }
    }
    const search = event.target.closest?.('[data-pm-sheet-search]');
    if (search && root.contains(search)) {
      const id = search.dataset.pmSheetSearch;
      if (event.key === 'Enter') { event.preventDefault(); root.querySelector(`[data-pm-sheet-hits="${id}"] [data-pm-sheet-pick]`)?.click(); return; }
      if (event.key === 'ArrowDown') { event.preventDefault(); root.querySelector(`[data-pm-sheet-hits="${id}"] [data-pm-sheet-pick]`)?.focus(); return; }
      if (event.key === 'Escape' && ui.sheetPicking === id) { ui.sheetPicking = undefined; render(); return; }
    }
    const hit = event.target.closest?.('[data-pm-sheet-pick]');
    if (hit && root.contains(hit) && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      const sibling = event.key === 'ArrowDown' ? hit.nextElementSibling : hit.previousElementSibling;
      if (sibling?.matches('[data-pm-sheet-pick]')) sibling.focus(); else if (event.key === 'ArrowUp') root.querySelector(`[data-pm-sheet-search="${hit.dataset.pmSheetPick}"]`)?.focus();
      return;
    }
    const box = event.target.closest?.('[data-pm-find-box]');
    if (box && root.contains(box)) {
      const rows = [...box.querySelectorAll('[data-pm-find-row], [data-pm-find-add]')].filter((row) => !row.hidden), at = rows.indexOf(event.target);
      if (event.key === 'Escape') { event.preventDefault(); ui.pop = undefined; ui.picker = undefined; ui.find = undefined; render(); return; }
      if (event.key === 'Enter' && event.target.matches('[data-pm-find]')) { event.preventDefault(); if (ui.find?.text?.trim()) rows[0]?.click(); return; }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); (rows[at + (event.key === 'ArrowDown' ? 1 : -1)] || box.querySelector('[data-pm-find]')).focus(); return; }
    }
    // A step opens its settings with Enter or Space, like a button.
    const wfcCard = event.target.closest?.('[data-pm-wfc]');
    if (wfcCard && root.contains(wfcCard) && (event.key === 'Enter' || event.key === ' ') && event.target === wfcCard) { event.preventDefault(); wfcCard.click(); return; }
    if (event.key === 'Escape' && ui.filterOpen) { ui.filterOpen = false; root.querySelector('[data-pm-fpop]')?.setAttribute('hidden', ''); root.querySelector('[data-pm-fopen]')?.setAttribute('aria-expanded', 'false'); root.querySelector('[data-pm-fopen]')?.focus(); return; }
    if (event.key === 'Escape' && ui.rmCapEdit) { ui.rmCapEdit = undefined; ui.dirty = false; render(true); return; }
    const rmEl = event.target.closest?.('[data-rm-ref], [data-rm-bar]');
    if (rmEl && root.contains(rmEl) && event.target === rmEl) { rmKey(event, rmEl); return; }
    if (event.key === 'Escape' && ui.mxPinned) { ui.mxPinned = undefined; mxHideCard(); return; }
    const bubble = event.target.closest?.('.pm-mx-b[data-mx-ref]');
    if (!bubble || !root.contains(bubble) || !event.key.startsWith('Arrow') || ui.busy) return;
    event.preventDefault();
    const m = model(), node = m.byRef.get(bubble.dataset.mxRef);
    if (!node) return;
    const pm = mxPm(itemInfo(m, node));
    const step = (level, by) => MX_LEVELS[Math.max(0, Math.min(MX_LEVELS.length - 1, MX_LEVELS.indexOf(level) + by))];
    const moves = { ArrowLeft: [pm.value, step(pm.effort, -1)], ArrowRight: [pm.value, step(pm.effort, 1)], ArrowUp: [step(pm.value, 1), pm.effort], ArrowDown: [step(pm.value, -1), pm.effort] };
    if (moves[event.key]) mxMove(bubble.dataset.mxRef, ...moves[event.key]);
  }
  /** Hovering a bubble shows its card; the card stays while the pointer is on it. */
  function onHover(event) {
    // Roadmap timeline: a work item's name and its bar light up together.
    if (ui.view === 'roadmap' && !ui.current) {
      const ref = event.type === 'mouseover' && !rmDrag ? event.target.closest?.('[data-rm-row]')?.dataset.rmRow : undefined;
      root.querySelectorAll('.pm-rm-hl').forEach((el) => { if (el.dataset.rmRow !== ref) el.classList.remove('pm-rm-hl'); });
      if (ref) root.querySelectorAll('[data-rm-row]').forEach((el) => { if (el.dataset.rmRow === ref) el.classList.add('pm-rm-hl'); });
      return;
    }
    if (mxDrag?.moved || ui.mxPinned) return;
    const bubble = event.target.closest?.('.pm-mx-b[data-mx-ref]');
    const into = event.relatedTarget?.closest?.('[data-mx-pop], .pm-mx-b');
    if (event.type === 'mouseover' && bubble && root.contains(bubble)) mxShowCard(bubble.dataset.mxRef, bubble);
    else if (event.type === 'mouseout' && (bubble || event.target.closest?.('[data-mx-pop]')) && !into) mxHideCard();
  }

  /** The buttons that say something about the item open on the page, or about a row of a shared sheet. True when it was one. */
  function itemClick(data) {
    const p = ui.current ? currentItem() : undefined, save = (change) => { ui.pop = undefined; setFields(ui.current, change); return true; }, show = () => { render(); return true; };
    if (data.pmWFact && p) {
      const id = data.pmWFact, on = Boolean(p.facts[id]);
      if (id === 'askedBy') { ui.pop = 'fact-askedBy'; ui.find = undefined; show(); toFinder(); return true; }
      save({ facts: { [id]: on ? null : id === 'bug' ? true : { who: [] } } });
      if (!on && id !== 'bug') ui.pop = 'fact-' + id;
      return true;
    }
    if (data.pmFindAdd && p) {
      const name = String(ui.find?.text || '').trim().replace(/\s+/g, ' '), who = (p.facts[data.pmFindAdd]?.who || []).map((person) => person.ref);
      if (name) save(data.pmFindAdd === 'askedBy' ? { askedBy: [...who, name] } : { facts: { [data.pmFindAdd]: { who: [...who, name] } } });
      ui.find = undefined;
      return true;
    }
    if (data.pmWWho && p) {
      const who = (p.facts[data.pmWWho]?.who || []).map((person) => person.ref), next = who.includes(data.pmWRef) ? who.filter((ref) => ref !== data.pmWRef) : [...who, data.pmWRef];
      return save({ facts: { [data.pmWWho]: { who: next } } });
    }
    if (data.pmWBug) return save({ facts: { bug: true }, severity: data.pmWBug });
    // Received: what others owed is done when there was nothing else to do, else the item goes on without waiting.
    if (data.pmWReceived !== undefined && p) return save(p.steps.length === 1 && p.steps[0] === 'delivery' ? { delivered: todayIso() } : { facts: { waitingOn: null }, history: [...(p.pm.history || []), { at: todayIso(), kind: 'waiting', title: `Received from ${whoText(p.facts.waitingOn?.who)}` }] });
    if (data.pmLinkRm && p) {
      const what = data.pmLinkRm;
      return save(what === 'spec' ? { spec: null } : what === 'source' ? { source: null } : { links: (p.pm.links || []).filter((entry) => entry.url !== data.pmLinkUrl) });
    }
    if (data.pmLinksAll) { ui.linksAll = ui.linksAll === data.pmLinksAll ? undefined : data.pmLinksAll; return show(); }
    // The user's word on a step: a click says done or not done; its menu says to do, in progress, done, or back to what it holds.
    if (data.pmWClick && p) return save({ progress: { [data.pmWClick]: stepState(p, data.pmWClick) === 'done' ? 'doing' : 'done' } });
    if (data.pmWSet) return save({ progress: { [data.pmWSet]: data.pmWV || null } });
    if (data.pmWToggle && p) return save({ steps: inOrder(p.steps.includes(data.pmWToggle) ? p.steps.filter((step) => step !== data.pmWToggle) : [...p.steps, data.pmWToggle]) });
    if (data.pmWEdit !== undefined) { ui.pop = undefined; ui.wEdit = ui.wEdit === ui.current ? undefined : ui.current; return show(); }
    if (data.pmWReopen !== undefined) return save({ step: 'open' });
    if (data.pmWAlone !== undefined && p) { void run('move', { ref: p.ref }, (result) => { openItem(result.item); ui.notice = 'It is now a work item of its own.'; }); return true; }
    if (data.pmWHow) { ui.wNote = root.querySelector('[data-pm-w-note]')?.value || ''; ui.wHow = data.pmWHow; render(true); return true; }
    if (data.pmWClose !== undefined) { const note = root.querySelector('[data-pm-w-note]')?.value || '', closure = ui.wHow || 'solved'; ui.picker = ui.wHow = ui.wNote = undefined; return save({ state: 'closed', closure, closeNote: note || null }); }
    // A row of a shared sheet: what is good to know, its steps, a task or a work item.
    const decide = (id, change) => { ui.sheetDecisions[id] = { ...(ui.sheetDecisions[id] || {}), ...change }; return show(); };
    const row = (id) => ui.sheetDetail?.pendingPlan?.changes.find((change) => change.id === id);
    if (data.pmWRowEdit !== undefined) { ui.wRowEdit = data.pmWRowEdit || undefined; return show(); }
    if (data.pmWRowStep) { const steps = rowSteps(row(data.pmWRowStep)); return decide(data.pmWRowStep, { steps: inOrder(steps.includes(data.pmWS) ? steps.filter((step) => step !== data.pmWS) : [...steps, data.pmWS]) }); }
    if (data.pmWRowFact) {
      const change = row(data.pmWRowFact), facts = { ...rowFactsOf(change) }, id = data.pmWF, who = rowPartner(change);
      if (facts[id]) delete facts[id]; else facts[id] = id === 'bug' ? true : id === 'waitingOn' ? { who } : who;
      return decide(data.pmWRowFact, { facts });
    }
    if (data.pmWRowAs) return decide(data.pmWRowAs, { as: data.pmWAs, createAs: data.pmWAs });
    // The place to act is further down the page: show it, whatever the button opens.
    if (data.pmWGo) { setTimeout(() => root.querySelector(`section[aria-label="${data.pmWGo}"]`)?.scrollIntoView?.({ block: 'center', behavior: 'smooth' }), 60); return Boolean(!data.pmPicker && (!data.pmStudyOpen || ui.studyOpen === data.pmStudyOpen)); }
    return false;
  }

  function onClick(event) {
    if (mxDrag?.moved || rmDrag?.moved) return;
    texts.release();
    const pressed = event.target.closest?.('button');
    // A choice in a step's menu closes it.
    if (pressed?.closest('[data-pm-w-menu]')) ui.pop = undefined;
    if (pressed && root.contains(pressed) && !pressed.disabled && itemClick(pressed.dataset)) return;
    if (ui.filterOpen && !event.target.closest?.('[data-pm-fmenu]')) { ui.filterOpen = false; root.querySelector('[data-pm-fpop]')?.setAttribute('hidden', ''); root.querySelector('[data-pm-fopen]')?.setAttribute('aria-expanded', 'false'); }
    if (ui.mxPinned && !event.target.closest?.('[data-mx-ref], [data-mx-pop]')) { ui.mxPinned = undefined; mxHideCard(); }
    // A property menu closes when you click anywhere else.
    if (ui.pop && !event.target.closest?.('[data-pm-popover], [data-pm-pop]')) { ui.pop = undefined; if (!event.target.closest?.('button, [data-pm-open], summary, input, select, textarea')) { render(); return; } }
    const target = event.target.closest('button, [data-pm-open], summary, [data-pm-wfc]');
    if (!target || !root.contains(target) || target.disabled) return;
    const data = target.dataset;
    if (target.tagName === 'SUMMARY') {
      if (data.pmSameOpen !== undefined) { ui.sameOpen = !target.parentElement.open; return; }
      const filterBox = target.closest('[data-pm-colfilter]');
      if (filterBox) { ui.openFilter = filterBox.open ? undefined : filterBox.dataset.pmColfilter; return; }
      const folded = target.closest('[data-pm-fold]');
      if (folded) { if (folded.open) ui.folds.delete(folded.dataset.pmFold); else ui.folds.add(folded.dataset.pmFold); return; }
      const details = target.closest('[data-pm-details]'); if (details) { const key = { tasks: 'showTasks', triage: 'showTriage' }[details.dataset.pmDetails] || 'showOthers'; ui[key] = !details.open; }
      return;
    }
    if (target.type === 'submit') return;
    if (data.pmCollect !== undefined) {
      const m = model(), node = m.byRef.get(ui.current);
      ui.collect = ui.collect?.ref === ui.current || !node ? undefined : collectDefaults(itemInfo(m, node));
      render(); return;
    }
    if (data.pmCollectSince && ui.collect) { ui.collect.since = data.pmCollectSince; ui.collect.text = undefined; render(); return; }
    if (data.pmCollectSrc && ui.collect) { ui.collect.sources[data.pmCollectSrc] = !ui.collect.sources[data.pmCollectSrc]; ui.collect.text = undefined; render(); return; }
    if (data.pmCollectMsg !== undefined && ui.collect) { ui.collect.message = !ui.collect.message; render(); return; }
    if (data.pmCollectSend !== undefined && ui.collect) {
      const m = model(), node = m.byRef.get(ui.collect.ref);
      if (!node) return;
      const p = itemInfo(m, node), collect = ui.collect;
      const sources = COLLECT_SOURCES.filter(([id]) => collect.sources[id]).map(([id]) => id);
      const text = collect.text ?? collectMessage(p, collect);
      void run('collect', { subject: p.ref, lookFor: collect.lookFor, sources, text }, (payload) => {
        if (payload?.sent) { ui.collect = undefined; ui.notice = 'Sent to the chat: the agent searches, then shows you its list before importing anything.'; }
        else { collect.message = true; collect.text = String(payload?.prompt || text); ui.error = 'The chat could not be opened: copy the message and paste it in the chat.'; }
      });
      return;
    }
    if (data.pmCollectCancel !== undefined) { void run('collect', { subject: ui.current, clear: true }); return; }
    if (data.pmExternal) { postMessage({ type: 'openExternal', url: data.pmExternal }); return; }
    // The steps and the study templates of Settings.
    if (data.pmWfc !== undefined) { ui.wfcSel = ui.wfcSel === data.pmWfc ? undefined : data.pmWfc; ui.dirty = false; render(true); return; }
    if (data.pmWfcClose !== undefined) { ui.wfcSel = undefined; ui.dirty = false; render(true); return; }
    if (data.pmWfcReset !== undefined) { void saveWfSettings('path', null, 'Your settings are removed: the steps read as they came.'); return; }
    if (data.pmStt) { ui.sttId = data.pmStt; ui.sttAdding = false; render(true); return; }
    if (data.pmSttAdding !== undefined) { ui.sttAdding = !ui.sttAdding; ui.dirty = false; render(true); return; }
    if (data.pmSttReset) { void run('study-template', { id: data.pmSttReset, settings: null }, () => loadWorkflows()); return; }
    if (data.pmSttMove) {
      const [partId, step] = data.pmSttMove.split(':'), template = templateOfId(ui.sttId);
      const order = (template?.parts || []).filter((part) => !part.locked).map((part) => part.id), at = order.indexOf(partId), to = at + Number(step);
      if (at < 0 || to < 0 || to >= order.length) return;
      [order[at], order[to]] = [order[to], order[at]];
      saveTemplate(ui.sttId, (current) => ({ ...current, order }));
      return;
    }
    if (data.pmSttRemove) {
      const id = data.pmSttRemove;
      saveTemplate(ui.sttId, (current) => ({ ...current, extra: (current.extra || []).filter((part) => part.id !== id), off: (current.off || []).filter((part) => part !== id), order: (current.order || []).filter((part) => part !== id) }));
      return;
    }
    // Shared sheets.
    if (data.pmSheet !== undefined && target.classList.contains('pm-sh-card')) { ui.sheetId = data.pmSheet; ui.sheetSettings = undefined; ui.sheetDraft = undefined; ui.sheetDetail = undefined; render(); void loadSheets(); return; }
    if (data.pmSheetConnect !== undefined) { ui.connect = ui.connect ? undefined : { url: '', linkedTo: '', meeting: '' }; render(); return; }
    if (data.pmSheetConnectDone !== undefined) { ui.connectSentAt = undefined; render(); return; }
    if (data.pmSheetAsk && ui.sheetDetail) { askSheet(data.pmSheetAsk, ui.sheetDetail); return; }
    if (data.pmSheetCancel !== undefined && ui.sheetId) { void run('sheet-request', { sheet: ui.sheetId, kind: null }, () => loadSheets()); return; }
    if (data.pmSheetSettings !== undefined) { if (ui.sheetSettings) { ui.sheetSettings = undefined; ui.sheetDraft = undefined; } else if (ui.sheetDetail) openSettings(ui.sheetDetail); ui.dirty = false; render(true); return; }
    if (data.pmSheetDelete !== undefined) { ui.sheetDelete = ui.sheetId; render(true); return; }
    if (data.pmSheetDeleteConfirm !== undefined && ui.sheetId) { void run('sheet-delete', { id: ui.sheetId }, () => { ui.sheetSettings = undefined; ui.sheetDraft = undefined; ui.sheetDelete = undefined; ui.sheetId = undefined; ui.sheetDetail = undefined; return loadSheets(); }); return; }
    if (data.pmSheetPick && data.pmSheetRef) {
      ui.sheetDecisions[data.pmSheetPick] = { ...(ui.sheetDecisions[data.pmSheetPick] || {}), as: 'link', link: data.pmSheetRef };
      ui.sheetPicking = undefined; ui.sheetSearch[data.pmSheetPick] = ''; render(); return;
    }
    if (data.pmSheetChange) { ui.sheetPicking = data.pmSheetChange; render(); root.querySelector(`[data-pm-sheet-search="${data.pmSheetChange}"]`)?.focus(); return; }
    if (data.pmSheetAs !== undefined && data.pmSheetAsval) { ui.sheetDecisions[data.pmSheetAs] = { ...(ui.sheetDecisions[data.pmSheetAs] || {}), as: data.pmSheetAsval }; render(); return; }
    if (data.pmSheetSame !== undefined && data.pmSheetSameval) { ui.sheetDecisions[data.pmSheetSame] = { ...(ui.sheetDecisions[data.pmSheetSame] || {}), same: data.pmSheetSameval === 'yes' }; render(); return; }
    if (data.pmSheetGone !== undefined && data.pmSheetGoneval) { ui.sheetDecisions[data.pmSheetGone] = { ...(ui.sheetDecisions[data.pmSheetGone] || {}), gone: data.pmSheetGoneval }; render(); return; }
    if (data.pmSheetApply !== undefined) { applyUpdates(); return; }
    if (data.pmSheetLater !== undefined && ui.sheetDetail?.pendingPlan) { void run('sheet-discard', { sheet: ui.sheetDetail.id, kind: 'read' }, () => { ui.notice = 'Left for later: the next read of the sheet shows these updates again.'; return loadSheets(); }); return; }
    if (data.pmSendMode !== undefined && data.pmSendModeval) { const cell = (ui.sheetDetail?.sendPlanDetail?.cells || []).find((candidate) => candidate.id === data.pmSendMode); if (cell) Object.assign(sendChoice(cell), { mode: data.pmSendModeval, include: true }); render(); return; }
    if (data.pmSendWrite !== undefined) { writeCells(); return; }
    if (data.pmSendDiscard !== undefined && ui.sheetDetail) { void run('sheet-discard', { sheet: ui.sheetDetail.id, kind: 'send' }, () => loadSheets()); return; }
    if (data.pmSheetSendItem) {
      const p = currentItem(), link = (p?.row?.sheets || []).find((candidate) => candidate.sheet === data.pmSheetSendItem);
      if (p && link) { ui.sheetId = link.sheet; askSheet('send', sheetOfLink(link), { item: p.ref, label: p.node.label }); }
      return;
    }
    if (data.pmSheetNote) { ui.sheetNote = `${ui.current}|${data.pmSheetNote}`; render(); return; }
    if (data.pmSheetNoteClose !== undefined) { ui.sheetNote = undefined; ui.dirty = false; render(true); return; }
    if (data.pmTab) { ui.view = data.pmTab; ui.current = undefined; ui.picker = undefined; ui.prompt = undefined; ui.pop = undefined; ui.error = ''; render(true); if (data.pmTab === 'sheets' && ui.sheets) void loadSheets(); return; }
    if (data.pmFopen !== undefined) { ui.filterOpen = !ui.filterOpen; root.querySelector('[data-pm-fpop]')?.toggleAttribute('hidden', !ui.filterOpen); target.setAttribute('aria-expanded', String(ui.filterOpen)); return; }
    if (data.pmFclear !== undefined) { ui.filters = { facts: [], product: [], level: [] }; render(); return; }
    if (data.pmFremove) { const at = data.pmFremove.indexOf('|'), group = data.pmFremove.slice(0, at), value = data.pmFremove.slice(at + 1); if (ui.filters[group]) ui.filters[group] = ui.filters[group].filter((chosen) => chosen !== value); render(); return; }
    if (data.pmSort) { const same = ui.listSort?.key === data.pmSort; ui.listSort = !same ? { key: data.pmSort, dir: 'asc' } : ui.listSort.dir === 'asc' ? { key: data.pmSort, dir: 'desc' } : undefined; render(); return; }
    if (data.pmSortReset !== undefined) { ui.listSort = undefined; render(); return; }
    if (data.pmGroup) { ui.listGroup = data.pmGroup; render(); return; }
    if (data.pmFilterClear) { if (data.pmFilterClear === '*') ui.listFilters = {}; else delete ui.listFilters[data.pmFilterClear]; ui.openFilter = undefined; render(); return; }
    if (data.pmWmTile) { ui.wmFilter = ui.wmFilter === data.pmWmTile || data.pmWmTile === 'mine' ? '' : data.pmWmTile; render(); return; }
    if (data.pmWmFold) { ui.wmOpen[data.pmWmFold] = ui.wmOpen[data.pmWmFold] === false; render(); return; }
    if (data.pmWmAll) { ui.wmTasksAll = true; render(); return; }
    if (data.pmReread !== undefined) { askAgent({ reread: true }, 'reread', 'Sent to the chat: the agent reads your converted items one by one. What it sorts waits in the Inbox, under “Read again by the agent”.'); return; }
    if (data.pmRereadHide !== undefined) { try { win?.localStorage?.setItem(REREAD_KEY, '1'); } catch { /* hidden for this session only */ } ui.rereadHidden = true; render(); return; }
    if (data.pmSameOk !== undefined) { ui.merged = undefined; render(); return; }
    if (data.pmSameMerge || data.pmSameApart) {
      const key = data.pmSameMerge || data.pmSameApart, pair = (ui.work?.sameSubjects || []).find((entry) => entry.refs.join(' ') === key);
      if (!pair) return;
      if (data.pmSameApart) { void run('apart', { refs: pair.refs }, () => loadWork()); return; }
      const into = pair.keep, from = pair.refs.find((ref) => ref !== into), title = pair.labels[Number(ui.sameTitle?.[key] ?? pair.refs.indexOf(into))];
      void run('merge', { ref: from, into, title }, (result) => { ui.merged = result; return loadWork(); });
      return;
    }
    if (data.pmWmLater !== undefined) { ui.wmHidePriorities = true; render(); return; }
    if (data.pmOpenInbox !== undefined) { openView?.('inbox:priorities'); return; }
    if (data.pmConvert !== undefined) { const apart = [...(ui.convApart || [])].flatMap((refs) => refs.split(',')); void run('convert', { apart }, (result) => { ui.converted = result; ui.report = undefined; ui.convApart = undefined; return loadWork(); }); return; }
    if (data.pmConvDone !== undefined) { ui.converted = undefined; ui.view = 'list'; render(); return; }
    if (data.pmConvInbox !== undefined) { ui.converted = undefined; render(); openView?.('inbox'); return; }
    if (data.pmFindKind !== undefined) { const box = target.closest('[data-pm-find-box]'), key = box.dataset.pmFindBox; ui.find = { ...(ui.find?.key === key ? ui.find : { key }), kind: data.pmFindKind }; narrowFinder(box); box.querySelector('[data-pm-find]').focus(); return; }
    if (data.pmLink) { linkTo(data.pmLink, data.pmLinkNode); return; }
    if (data.pmPop) { ui.pop = ui.pop === data.pmPop ? undefined : data.pmPop; ui.find = undefined; render(); toFinder(); return; }
    if (data.pmSaid) { if (!ui.textOpen.delete(data.pmSaid)) ui.textOpen.add(data.pmSaid); render(); return; }
    if (data.pmStudyOpen) { ui.studyOpen = target.getAttribute('aria-expanded') === 'true' ? '' : data.pmStudyOpen; ui.copied = undefined; render(true); return; }
    if (data.pmPresent) { ui.present = data.pmPresent; ui.copied = undefined; ui.prompt = undefined; render(true); root.querySelector('.pm-page')?.scrollTo?.(0, 0); win.scrollTo?.(0, 0); return; }
    if (data.pmPresentClose !== undefined) { ui.present = undefined; ui.copied = undefined; render(true); return; }
    if (data.pmCopyStudy) { copyStudy(data.pmCopyStudy); return; }
    if (data.pmCopyClose !== undefined) { ui.copied = undefined; render(true); return; }
    if (data.pmStudyAsk) {
      const [study, part] = data.pmStudyAsk.split('|'), d = model().byRef.get(study), spec = d && partsOf(d).find(([id]) => id === part);
      if (!d || !spec) return;
      ui.studyOpen = study;
      askAgent({ ref: ui.current, purpose: 'study', study, studyLabel: d.label, part, partLabel: spec[1], hint: spec[3] }, `study:${study}`, `Sent to the chat: the agent drafts “${spec[1]}” from the evidence, and saves it in the study once you agree.`);
      return;
    }
    if (data.pmBmad) {
      const d = model().byRef.get(data.pmBmad);
      if (!d) return;
      ui.studyOpen = data.pmBmad;
      askAgent({ ref: ui.current, purpose: 'bmad', study: data.pmBmad, studyLabel: d.label }, `study:${data.pmBmad}`, 'Sent to the chat: the agent starts the BMAD brief or PRD from this study, shows you its plan, then records the handoff here.');
      return;
    }
    if (data.pmSheetGoto) { ui.view = 'sheets'; ui.sheetId = data.pmSheetGoto; ui.current = undefined; ui.picker = undefined; ui.prompt = undefined; ui.sheetSettings = undefined; ui.sheetDetail = undefined; render(true); root.querySelector('.pm-page')?.scrollTo?.(0, 0); void loadSheets(); return; }
    if (data.pmWmNext !== undefined) {
      askAgent({ next: true }, 'page', 'Sent to the chat: the agent reads this same list and tells you what to take first, and why.');
      return;
    }
    if (data.mxRef) { const pin = ui.mxPinned !== data.mxRef; mxHideCard(); ui.mxPinned = pin ? data.mxRef : undefined; if (pin) { if (target.classList.contains('pm-mx-b')) target.classList.add('pm-mx-on'); mxShowCard(data.mxRef, target); } return; }
    if (data.pmRmView) { ui.rmView = data.pmRmView; render(); return; }
    if (data.pmRmGroup) { ui.rmGroup = data.pmRmGroup; render(); return; }
    if (data.pmRmColour) { ui.rmColour = data.pmRmColour; render(); return; }
    if (data.pmRmZoom) { ui.rmZoom = data.pmRmZoom; render(); return; }
    if (data.pmRmCap) { ui.rmCapEdit = data.pmRmCap; render(true); const field = root.querySelector('[data-pm-form="capacity"] input'); field?.focus(); field?.select?.(); return; }
    if (data.pmRmUndo !== undefined) { rmUndo(); return; }
    if (data.pmMxMore) { ui.mxExpanded.add(data.pmMxMore); render(); return; }
    if (data.pmMxColour) { ui.mxColour = data.pmMxColour; render(); return; }
    if (data.pmMxUndo !== undefined) { const undo = ui.mxUndo; if (undo) mxSave(undo.ref, undo.before); return; }
    if (data.pmMxAssess !== undefined) {
      const m = model(), chips = [...root.querySelectorAll('.pm-mx-chip[data-mx-ref]')];
      const shown = chips.filter((chipEl) => !chipEl.classList.contains('pm-mx-dim'));
      const assess = (shown.length ? shown : chips).slice(0, 12).map((chipEl) => ({ ref: chipEl.dataset.mxRef, label: m.byRef.get(chipEl.dataset.mxRef)?.label || chipEl.dataset.mxRef }));
      askAgent({ assess }, 'page', 'Sent to the chat: the agent proposes the impact and the effort of the work items to assess, with its sources. Move them on the matrix if you see them differently.');
      return;
    }
    if (data.pmAsk) {
      ui.mxPinned = undefined;
      const notices = { answer: 'Sent to the chat: the agent drafts the answer; you send it, then record it on the work item.', outcome: 'Sent to the chat: the agent proposes the expected outcome with its sources; nothing is saved until you write it.' };
      askAgent(data.pmPurpose ? { ref: data.pmAsk, purpose: data.pmPurpose } : { ref: data.pmAsk }, 'page', notices[data.pmPurpose] || 'Sent to the chat: the agent prepares this work item\'s step, fills what it can and tells you what is left to decide.');
      return;
    }
    if (data.pmToggle === 'closed') { ui.showClosed = !ui.showClosed; render(); return; }
    if (data.pmDetail) { ui.folds.add(data.pmDetail); render(); return; }
    if (data.pmPicker) { ui.picker = ui.picker === data.pmPicker && target.classList.contains('pm-wi-val') ? undefined : data.pmPicker; ui.pop = undefined; target.closest('details.pm-menu')?.removeAttribute('open'); ui.find = undefined; render(); toFinder(); return; }
    if (data.pmWrite) {
      if (data.pmShow) { ui.show = data.pmShow; if (ui.secFolded.has(data.pmShow)) toggleSection(data.pmShow); }
      ui.picker = undefined; ui.pop = undefined;
      render(true);
      if (texts.start(data.pmWrite)) document.activeElement?.scrollIntoView?.({ block: 'nearest' });
      return;
    }
    if (data.pmIndicatorAdd !== undefined) {
      const list = indicatorsOf(currentItem()?.pm.outcome);
      ui.show = 'outcome';
      if (ui.newIndicator?.ref !== ui.current) ui.newIndicator = { ref: ui.current };
      render(true); texts.start(`${ui.current}|outcome|${list.length}|label`);
      return;
    }
    if (data.pmIndicatorRemove !== undefined) {
      const o = currentItem()?.pm.outcome || {}, list = indicatorsOf(o), at = Number(data.pmIndicatorRemove);
      if (at >= list.length) { ui.newIndicator = undefined; render(true); return; }
      setFields(ui.current, { outcome: outcomeChange({ ...o, indicators: list.filter((_, index) => index !== at) }) });
      return;
    }
    if (data.pmDismiss) { setFields(data.pmDismiss, { tracked: false }); return; }
    if (data.pmRetake) { setFields(data.pmRetake, { tracked: null }); return; }
    if (data.pmUnlink) { let link; try { link = JSON.parse(data.pmUnlink); } catch { return; } void run('unlink', link); return; }
    if (data.pmSecFold) { toggleSection(data.pmSecFold); render(); return; }
    if (data.pmMovePart) {
      let move; try { move = JSON.parse(data.pmMovePart); } catch { return; }
      const study = model().byRef.get(move.study), text = String(study?.meta?.discovery?.parts?.[move.part] || '').trim();
      if (!text) return;
      const clear = () => api('set-discovery', { ref: move.study, change: { parts: { [move.part]: null } } }).catch(() => undefined);
      if (move.part === 'problem') setFields(move.problem, { problem: text }, clear);
      else setFields(move.problem, { impact: text }, clear);
      return;
    }
    if (data.pmSet) { let change; try { change = JSON.parse(data.pmSet); } catch { return; } ui.pop = undefined; setFields(data.pmRef || ui.current, change); return; }
    if (data.pmOpenFold) { ui.folds.add(data.pmOpenFold); if (data.pmThenPicker) ui.picker = data.pmThenPicker; render(); root.querySelector(`[data-pm-fold="${data.pmOpenFold}"]`)?.scrollIntoView?.({ block: 'start' }); return; }
    if (data.pmHypothesisRemove) { const [ref, index] = data.pmHypothesisRemove.split(/:(?=\d+$)/); updateHypotheses(ref, (list) => list.splice(Number(index), 1)); return; }
    if (data.pmTask) { event.preventDefault(); openTask?.(data.pmTask); return; }
    if (data.pmNode) { event.preventDefault(); openNode(data.pmNode); return; }
    if (data.pmOpen) { event.preventDefault(); if (todayMode && openProduct) { openProduct(data.pmOpen); return; } openItem(data.pmOpen); render(); root.querySelector('.pm-page')?.scrollTo?.(0, 0); return; }
    if (data.pmTdPlan !== undefined) { askAgent({ plan: true }, 'page', 'Sent to the chat: the agent plans your day from what waits on you, this quarter, your tasks and what is new.'); return; }
    if (data.pmTdRefresh !== undefined) { postMessage({ type: 'refresh' }); ui.work = undefined; render(); void loadWork(); return; }
    if (data.pmTdView) { openView?.(data.pmTdView); return; }
    if (data.pmTdTasks !== undefined) { openView?.('tasks'); return; }
    if (data.pmTdEdit !== undefined) { ui.tdEdit = !ui.tdEdit; render(); return; }
    if (data.pmTdReset !== undefined) { tdSave({ zones: Object.fromEntries(TD_ZONES.map(([zone]) => [zone, TD_BLOCKS.filter((entry) => entry[2] === zone).map(([id]) => id)])), hidden: [] }); return; }
    if (data.pmTdMove) { const [id, step] = data.pmTdMove.split('|'); tdShift(id, Number(step)); return; }
    if (data.pmTdHide) { tdHide(data.pmTdHide); return; }
    if (data.pmTdShow) { tdMove(data.pmTdShow, tdBlock(data.pmTdShow)[2]); return; }
    if (data.pmTdDelivered !== undefined) { ui.tdDelivered = !ui.tdDelivered; render(); return; }
    if (data.pmTaskDone) { postMessage({ type: 'updateTask', id: data.pmTaskDone, status: 'done' }); target.classList.add('pm-td-box-on'); target.disabled = true; return; }
    const action = data.pmAction;
    if (action === 'back') { ui.current = undefined; ui.picker = undefined; ui.prompt = undefined; ui.pop = undefined; ui.present = undefined; ui.copied = undefined; render(); }
    else if (action === 'new-item') { ui.creating = true; render(); root.querySelector('[data-pm-form="create"] input[name="label"]')?.focus(); }
    else if (action === 'cancel-create') { ui.creating = false; ui.dirty = false; render(); }
    else if (action === 'close-picker') { ui.picker = undefined; ui.dirty = false; render(); }
    else if (action === 'reload-workflows') { ui.workflows = undefined; render(); void loadWorkflows(); }
    else if (action === 'ask-agent') {
      const purpose = data.pmPurpose || 'prepare';
      const notices = { why: 'Sent to the chat: the agent proposes it with its source; nothing is saved until you agree.', outcome: 'Sent to the chat: the agent proposes the expected outcome with its sources, and saves it here once you agree in the chat.', summary: 'Sent to the chat: the agent sums up this work item.', decide: 'Sent to the chat: the agent prepares the decision; you decide, in the chat or here.', answers: 'Sent to the chat: the agent drafts the answers; you send them, then record each one on its request.',
        parent: 'Sent to the chat: the agent looks for the work item it belongs to, then proposes it. Nothing is created before your OK in the chat.',
        part: 'Sent to the chat: the agent proposes this sub-item’s part of the expected outcome; nothing is saved until you agree.',
        impact: 'Sent to the chat: the agent proposes the impact with its sources; nothing is saved until you agree.' };
      askAgent({ ref: ui.current, purpose }, data.pmPlace || 'now', notices[purpose] || 'Sent to the chat: the agent prepares this step, fills what it can and tells you what is left to decide.');
    }
    else if (action === 'cancel-prompt') { ui.prompt = undefined; ui.dirty = false; render(); }
    else if (action === 'copy-prompt') {
      const area = root.querySelector('[data-pm-form="prompt"] textarea');
      if (area) { area.select(); try { void win.navigator.clipboard?.writeText(area.value)?.catch?.(() => undefined); } catch { /* the text stays selected */ } target.textContent = 'Copied'; }
    }
    else if (action === 'reload-work') { ui.work = undefined; render(); void loadWork(); }
    else if (action === 'migrate') {
      void run('migrate-priorities', {}, (result) => {
        const sent = (result?.proposed || 0) + (result?.alreadyProposed || 0);
        ui.notice = result?.failed
          ? `${plural(result.failed, 'row could not be proposed', 'rows could not be proposed')}: ${(result.proposals || []).filter((entry) => entry.error).map((entry) => `“${entry.title}”: ${entry.error}`).slice(0, 3).join(' · ')}`
          : sent ? `${plural(sent, 'Priorities row is', 'Priorities rows are')} in the Inbox as work items. Open the Inbox, then accept each: the row then leaves Priorities and stays a task attached to the item.`
          : 'No open Priorities subject to move.';
      });
    }
  }

  function onChange(event) {
    if (event.target.dataset?.pmSameTitle !== undefined) { (ui.sameTitle ||= {})[event.target.closest('[data-same]').dataset.same] = event.target.dataset.pmSameTitle; return; }
    const control = event.target;
    if (!root.contains(control)) return;
    const data = control.dataset;
    if (data.pmSttPart) {
      const id = data.pmSttPart, on = control.checked;
      saveTemplate(ui.sttId, (current) => { const off = new Set(current.off || []); if (on) off.delete(id); else off.add(id); return { ...current, off: [...off] }; });
      return;
    }
    if (data.pmSheetInclude) { ui.sheetDecisions[data.pmSheetInclude] = { ...(ui.sheetDecisions[data.pmSheetInclude] || {}), include: control.checked }; render(); return; }
    // A row: updates an item you have, is created, or is not for you.
    if (data.pmSheetMode) {
      const id = data.pmSheetMode, current = ui.sheetDecisions[id] || {}, createAs = current.createAs || 'item';
      ui.sheetDecisions[id] = { ...current, as: control.value === 'update' ? 'link' : control.value === 'skip' ? 'skip' : createAs, createAs };
      render(); return;
    }
    if (data.pmSendInclude) { const cell = (ui.sheetDetail?.sendPlanDetail?.cells || []).find((candidate) => candidate.id === data.pmSendInclude); if (cell) sendChoice(cell).include = control.checked; render(); return; }
    if ((data.pmSheetRole !== undefined || data.pmSheetWritable !== undefined) && ui.sheetDraft) {
      // Keep what was typed in the form, then redraw it with the column's new meaning.
      const form = control.closest('form');
      if (form) for (const [key, value] of new win.FormData(form).entries()) if (key in ui.sheetDraft && typeof ui.sheetDraft[key] !== 'object') ui.sheetDraft[key] = value;
      const column = ui.sheetDraft.columns[Number(data.pmSheetRole ?? data.pmSheetWritable)];
      if (column && data.pmSheetRole !== undefined) { column.role = control.value; if (!SHEET_WRITABLE.has(column.role)) delete column.writable; }
      if (column && data.pmSheetWritable !== undefined) { if (control.checked) column.writable = true; else delete column.writable; }
      ui.dirty = false; render(true);
      return;
    }
    if (data.pmCollectDate !== undefined && ui.collect) { if (/^\d{4}-\d{2}-\d{2}$/.test(control.value)) { ui.collect.date = control.value; ui.collect.text = undefined; } render(); return; }
    if (data.pmConvJoin) { const keep = ui.convApart ||= new Set(); if (control.checked) keep.delete(data.pmConvJoin); else keep.add(data.pmConvJoin); return; }
    if (data.pmF) {
      const chosen = new Set(ui.filters[data.pmF] || []);
      if (control.checked) chosen.add(control.value); else chosen.delete(control.value);
      ui.filters[data.pmF] = [...chosen];
      ui.filterOpen = true;
      render();
      [...root.querySelectorAll('[data-pm-f]')].find((box) => box.dataset.pmF === data.pmF && box.value === control.value)?.focus();
      return;
    }
    if (data.pmRmSort !== undefined) { ui.rmSort = control.value || 'rank'; render(); return; }
    if (data.pmTdZone) { tdMove(data.pmTdZone, control.value); return; }
    if (control.closest('form')) return;
    const value = control.value || null;
    if (data.pmFilter) {
      const chosen = new Set(ui.listFilters[data.pmFilter] || []);
      if (control.checked) chosen.add(control.value); else chosen.delete(control.value);
      ui.listFilters[data.pmFilter] = [...chosen];
      ui.openFilter = data.pmFilter;
      render();
      return;
    }
    if (data.pmWmAttach) { if (value) void run('attach-task', { taskId: data.pmWmAttach, ref: value }, () => { ui.notice = 'Task attached: it now shows on the work item.'; }); return; }
    if (data.pmMxGoal !== undefined) { ui.mxGoal = control.value; render(); return; }
    if (data.pmMxQuarter !== undefined) { ui.mxQuarter = control.value; render(); return; }
    if (data.pmSortSelect !== undefined) { ui.listSort = control.value ? { key: control.value, dir: 'asc' } : undefined; render(); return; }
    if (data.pmDueDate !== undefined) { ui.pop = undefined; setFields(ui.current, { due: control.value || null }); return; }
    if (data.pmDue !== undefined) setFields(ui.current, { due: String(control.value || '').trim() || null });
    else if (data.pmDiscovery) run('set-discovery', { ref: data.pmDiscovery, change: { [data.pmDfield]: value } });
    else if (data.pmOcKpi !== undefined) { const o = currentItem()?.pm.outcome || {}; setFields(ui.current, { outcome: outcomeChange({ ...o, indicators: indicatorsOf(o).map(({ kpi, ...indicator }, index) => index ? { ...indicator, ...(kpi ? { kpi } : {}) } : { ...indicator, ...(value ? { kpi: value } : {}) }) }) }); }
    else if (data.pmHypothesis) { const [ref, index] = data.pmHypothesis.split(/:(?=\d+$)/); updateHypotheses(ref, (list) => { if (list[Number(index)]) list[Number(index)].status = value || 'open'; }); }
  }

  function onSubmit(event) {
    const form = event.target.closest('form[data-pm-form]');
    if (!form || !root.contains(form)) return;
    event.preventDefault();
    const values = Object.fromEntries(new win.FormData(form).entries());
    const kind = form.dataset.pmForm;
    if (kind === 'wf-step') {
      const workflow = workflowOf('path'), settings = wfSettingsOf(workflow), text = (name) => String(values[name] || '').trim();
      settings.steps = { ...(settings.steps || {}), [form.dataset.pmNode]: { label: text('label'), description: text('description'), agentInstructions: text('agentInstructions'), actor: values.actor } };
      ui.dirty = false;
      void saveWfSettings('path', settings, 'Saved: the page of every work item and the agent read it.').then(() => { ui.wfcSel = undefined; render(true); });
      return;
    }
    if (kind === 'stt-add') {
      const labelOf = String(values.label || '').trim(), hint = String(values.hint || '').trim();
      if (!labelOf) return;
      ui.sttAdding = false; ui.dirty = false;
      saveTemplate(ui.sttId, (current) => ({ ...current, extra: [...(current.extra || []), { label: labelOf, ...(hint ? { hint } : {}) }] }), 'Part added: it shows in every study made from this template.');
      return;
    }
    if (kind === 'sheet-connect') {
      const url = String(values.url || '').trim();
      if (!/^https:\/\/docs\.google\.com\/spreadsheets\/d\//.test(url)) { ui.error = 'Paste the link of a Google Sheet (https://docs.google.com/spreadsheets/d/…).'; ui.dirty = false; render(true); return; }
      const connect = { url, linkedTo: String(values.linkedTo || ''), meeting: String(values.meeting || '') };
      void run('sheet-ask', { kind: 'connect', text: connectMessage(connect) }, (payload) => {
        if (payload?.sent) { ui.connect = undefined; ui.connectSentAt = Date.now(); ui.notice = 'Sent to the chat: the agent reads the sheet and proposes what each column means.'; scheduleSheetsPoll(); }
        else { ui.prompt = { input: { free: true }, place: 'sheets', text: String(payload?.prompt || connectMessage(connect)) }; ui.error = 'The chat could not be opened: copy the message and paste it in the chat.'; }
      });
      return;
    }
    if (kind === 'sheet-settings' && ui.sheetDraft && ui.sheetId) {
      const draft = ui.sheetDraft, listOf = (text) => String(text || '').split(',').map((part) => part.trim()).filter(Boolean);
      const words = Object.fromEntries(Object.entries(draft.statusWords || {}).map(([key, word]) => [key, String(word || '').trim()]).filter(([, word]) => word));
      const definition = {
        id: ui.sheetId, label: String(values.label || '').trim() || draft.label, tab: String(values.tab || '').trim(), headerRow: Number(values.headerRow) || 1,
        linkedTo: values.linkedTo || null, product: values.product || null, meeting: String(values.meeting || '').trim(),
        columns: draft.columns.map((column) => ({ index: column.index, header: column.header, role: column.role, ...(column.writable ? { writable: true } : {}) })),
        mine: listOf(values.mine), awaited: listOf(values.awaited), doneWords: listOf(values.doneWords), lateWords: listOf(values.lateWords), statusWords: words
      };
      void run('sheet-save', { definition }, () => { ui.sheetSettings = undefined; ui.sheetDraft = undefined; ui.notice = 'Settings saved.'; return loadSheets(); });
      return;
    }
    if (kind === 'sheet-note') {
      void run('sheet-row', { item: ui.current, sheet: form.dataset.pmSheet, note: String(values.note || ''), noteMode: values.mode === 'replace' ? 'replace' : 'append' }, () => { ui.sheetNote = undefined; });
      return;
    }
    if (kind === 'capacity') {
      const points = String(values.points || '').trim();
      void run('capacity', { quarter: form.dataset.pmQuarter, points: points ? Number(points) : null }, () => { ui.rmCapEdit = undefined; });
      return;
    }
    if (kind === 'create') {
      if (!String(values.label || '').trim()) return;
      const definition = { label: values.label, problem: values.problem, product: values.product, due: values.due };
      for (const key of Object.keys(definition)) if (!definition[key]) delete definition[key];
      void run('create-item', definition, async (payload) => { await loadWork(); ui.creating = false; if (payload?.item) openItem(payload.item); });
    } else if (kind === 'prompt') {
      const asked = ui.prompt, text = String(values.text || '').trim();
      if (!asked || !text || asked.status === 'sending') return;
      // The result shows where the user clicked: sending, sent, or why it failed (with Copy still there).
      ui.prompt = { ...asked, text, status: 'sending', error: undefined };
      render(true);
      api('ask-agent', { ...asked.input, text }).then((payload) => {
        if (payload?.sent) { ui.prompt = undefined; ui.sent = { place: asked.place, text: asked.notice || 'Sent to the chat.' }; }
        else ui.prompt = { ...asked, text, status: 'failed', error: 'The chat could not be reached from here: copy the message and paste it in the chat.' };
      }).catch((error) => {
        ui.prompt = { ...asked, text, status: 'failed', error: `The chat did not take the message: ${error.message || error}. Copy it and paste it in the chat, or send it again.` };
      }).finally(() => render(true));
    } else if (kind === 'link') {
      const p = currentItem(), url = String(values.url || '').trim(), name = String(values.label || '').trim();
      if (!p || !/^https?:\/\/\S+$/i.test(url)) { ui.error = 'Give the full link, starting with https://'; ui.dirty = false; render(true); return; }
      const others = (p.pm.links || []).filter((entry) => entry.url !== url);
      setFields(ui.current, { links: [...others, { url, ...(name ? { label: name } : {}) }] }, () => { ui.picker = undefined; });
    } else if (kind === 'spec') {
      setFields(ui.current, { spec: String(values.spec || '').trim() || null }, () => { ui.picker = undefined; });
    } else if (kind === 'hypothesis') {
      const statement = String(values.statement || '').trim();
      if (statement) updateHypotheses(form.dataset.pmRef, (list) => list.push({ statement, status: 'open' }));
    } else if (kind === 'discovery') {
      const p = currentItem();
      if (p && String(values.label || '').trim()) void run('create-discovery', { label: values.label, problem: p.ref, template: values.template || 'discovery' }, (result) => { ui.picker = undefined; if (result?.discovery) ui.studyOpen = result.discovery; });
    } else if (kind === 'add-solution') {
      const p = currentItem(), name = String(values.label || '').trim();
      if (!p || !name) return;
      void run('create-item', { label: name, solution: String(values.description || '').trim(), partOf: p.ref }, () => { ui.picker = undefined; ui.notice = `Sub-item added to “${p.node.label}”.`; });
    } else if (kind === 'decide') {
      const p = currentItem();
      if (!p) return;
      const choices = [...form.querySelectorAll('tr[data-pm-dec]')].map((row) => ({ ref: row.dataset.pmDec, choice: row.querySelector('[name="choice"]')?.value || '', quarter: row.querySelector('[name="quarter"]')?.value || '', level: row.querySelector('[name="level"]')?.value || '' })).filter((entry) => entry.choice);
      if (!choices.length) { ui.error = 'Choose go, study first, later or drop for at least one sub-item.'; ui.dirty = false; render(true); return; }
      void run('decide', { ref: p.ref, choices, reason: String(values.reason || '') }, (result) => {
        const count = (choice) => choices.filter((entry) => entry.choice === choice).length;
        const parts = [['go', 'go'], ['study', 'study first'], ['later', 'later'], ['drop', 'dropped']].map(([id, text]) => count(id) ? `${count(id)} ${text}` : '').filter(Boolean).join(', ');
        const people = (result?.requesters || []).length;
        ui.notice = `Decision recorded: ${parts}. The item now waits for its sub-items.${people ? ` ${plural(people, 'person waits', 'people wait')} for an answer: the agent drafts it from the item's follow-up.` : ''}`;
      });
    }
  }

  function onInput(event) {
    const control = event.target;
    if (!root.contains(control)) return;
    if (control.matches('[data-pm-search]')) { ui.search = control.value; render(); return; }
    if (control.matches('[data-pm-find]')) { const box = control.closest('[data-pm-find-box]'), key = box.dataset.pmFindBox; ui.find = { ...(ui.find?.key === key ? ui.find : { key }), text: control.value }; narrowFinder(box); return; }
    if (control.matches('[data-pm-collect-look]') && ui.collect) {
      ui.collect.lookFor = control.value; ui.collect.text = undefined;
      const message = root.querySelector('[data-pm-collect-text]');
      if (message) { const m = model(), node = m.byRef.get(ui.collect.ref); if (node) message.value = collectMessage(itemInfo(m, node), ui.collect); }
      return;
    }
    if (control.matches('[data-pm-collect-text]') && ui.collect) { ui.collect.text = control.value; return; }
    if (control.matches('[data-pm-sheet-word]') && ui.sheetDraft) { ui.sheetDraft.statusWords[control.dataset.pmSheetWord] = control.value; ui.dirty = true; return; }
    if (control.matches('[data-pm-sheet-search]')) {
      const id = control.dataset.pmSheetSearch, change = (ui.sheetDetail?.pendingPlan?.changes || []).find((candidate) => candidate.id === id);
      ui.sheetSearch[id] = control.value;
      const hits = root.querySelector(`[data-pm-sheet-hits="${id}"]`);
      if (hits && change) hits.innerHTML = sheetPickResults(change, control.value);
      return;
    }
    if (control.matches('[data-pm-sheet-label]')) { ui.sheetDecisions[control.dataset.pmSheetLabel] = { ...(ui.sheetDecisions[control.dataset.pmSheetLabel] || {}), label: control.value }; return; }
    if (control.matches('[data-pm-connect-field]') && ui.connect) { ui.connect[control.dataset.pmConnectField] = control.value; ui.dirty = true; return; }
    if (control.closest('form')) ui.dirty = true;
  }

  return {
    textHtml, writtenText, textZones, outcomeZones,
    mount() {
      if (!mounted) {
        mounted = true;
        root.addEventListener('click', onClick);
        root.addEventListener('change', onChange);
        root.addEventListener('submit', onSubmit);
        root.addEventListener('input', onInput);
        root.addEventListener('pointerdown', onPointerDown);
        win.addEventListener('pointermove', onPointerMove);
        win.addEventListener('pointerup', onPointerUp);
        root.addEventListener('keydown', onKeyDown);
        root.addEventListener('contextmenu', onContextMenu);
        texts = textZones(root, { open: ui.textOpen, wait: (start) => { if (ui.busy) afterSave.push(start); return Boolean(ui.busy); }, idle: () => {
          // A new indicator left empty is not one, and an empty block opened to write in closes.
          if (ui.newIndicator && Object.keys(ui.newIndicator).length < 2) ui.newIndicator = undefined;
          if (!ui.newIndicator) ui.show = undefined;
          render();
        } });
        root.addEventListener('mouseover', onHover);
        root.addEventListener('mouseout', onHover);
        if (todayMode) {
          root.addEventListener('dragstart', onDragStart);
          root.addEventListener('dragover', onDragOver);
          root.addEventListener('drop', onDrop);
          root.addEventListener('dragend', onDragEnd);
        }
      }
      // Workflows can change from Settings or the agent: read them again on every visit.
      if (!ui.dirty) void loadWorkflows();
      render();
    },
    /** Settings: show the steps, or open one. */
    openWorkflow(id) {
      ui.section = 'workflows';
      if (allSteps().some((node) => node.id === id)) ui.wfcSel = id;
      render(true);
      root.scrollIntoView?.({ block: 'start' });
    },
    render() { if (mounted) render(); },
    /** Tasks: the step a work item is at, once the workflows are read (undefined before). */
    stepOf(pm) {
      return pm && typeof pm === 'object' && pm.step && pm.state !== 'closed' ? (workflowOf('path')?.nodes || []).find((node) => node.id === pm.step)?.label : undefined;
    },
    /** Tasks: the products a work item belongs to (refs), once the work list is read (undefined before). */
    productsOf(ref) {
      if (!ui.work) return undefined;
      const row = rowOf(ref);
      return row ? (row.products || []).map((product) => product.ref).filter(Boolean) : [];
    },
    /** Tasks: read the work list if no page has yet, then call back. */
    loadWorkOnce(done) {
      if (ui.work || loadingWork || ui.workOnce) return;
      ui.workOnce = true;
      void loadWork().finally(() => done?.());
    },
    /** Tasks: read the workflows if no page has yet, then call back. */
    loadWorkflowsOnce(done) {
      if (workflowList().length || ui.workflowsLoading) return;
      ui.workflowsLoading = true;
      void loadWorkflows().finally(() => { ui.workflowsLoading = false; done?.(); });
    },
    /** Settings: the steps, or the study templates. */
    showSection(section) { const next = section === 'studies' ? 'studies' : 'workflows'; if (next !== ui.section) { ui.notice = ''; ui.error = ''; } ui.section = next; if (mounted) render(true); },
    /** Open a work item's page (from Today). */
    open(ref) { openItem(ref); render(true); root.querySelector('.pm-page')?.scrollTo?.(0, 0); },
    /** Open a shared sheet with its updates to review (from the Inbox). */
    openSheet(id) { ui.view = 'sheets'; ui.sheetId = id; ui.current = undefined; ui.picker = undefined; ui.prompt = undefined; ui.sheetSettings = undefined; ui.sheetDetail = undefined; render(true); root.querySelector('.pm-page')?.scrollTo?.(0, 0); void loadSheets(); },
    /** Show one of the views (from Today). */
    showView(view) { if (VIEWS.some(([id]) => id === view)) { ui.view = view; ui.current = undefined; ui.prompt = undefined; render(true); } },
    /** True when the page has an unsaved form the user is typing in. */
    dirty: () => Boolean(ui.dirty || texts?.held()),
    receive(message) {
      if (message?.type !== 'productResult') return false;
      const entry = pending.get(message.requestId);
      // Another page instance (Product or Settings) sent it.
      if (!entry) return false;
      pending.delete(message.requestId); win.clearTimeout(entry.timer);
      message.error ? entry.reject(new Error(message.error)) : entry.resolve(message.payload);
      if (queued && !ui.busy) render();
      return true;
    }
  };
}

module.exports = { createProductPage };
