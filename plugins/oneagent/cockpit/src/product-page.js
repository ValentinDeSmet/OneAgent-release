/**
 * Product page: the user's work hub. Every work item (a problem, a request, a
 * bug or a commitment) follows a workflow and sits at one step; the roadmap
 * (horizon and order) is the only priority. Views: Waiting on me, List, Board,
 * Matrix, Roadmap and Goals, plus the item card and the workflow templates.
 * It reads the work items through productRequest messages (the same read model
 * the agent uses) and the memory graph already in the cockpit state for the
 * links, and writes through productRequest too. Stringified into the cockpit
 * webview: keep it self-contained (no imports, no closures).
 */
function createProductPage({ document, postMessage, getState, refOf, openNode, openTask, openWorkflows, icons, rootSelector = '#product', mode = 'product' }) {
  // mode "workflows": the same page reduced to the workflow templates, for Settings.
  const root = document.querySelector(rootSelector), win = document.defaultView;
  const settingsMode = mode === 'workflows';
  const TYPES = [['problem', 'Problem / opportunity', 'Problems & opportunities'], ['feature_request', 'Request', 'Requests'], ['bug', 'Bug', 'Bugs'], ['commitment', 'Commitment', 'Commitments']];
  const WORK_KINDS = new Set(TYPES.map(([id]) => id));
  const STATES = [['to_qualify', 'To qualify', 'neutral'], ['qualifying', 'Qualifying', 'warning'], ['discovery', 'Discovery', 'info'], ['defined', 'Defined', 'secondary'], ['solution_design', 'Solution design', 'secondary'], ['delivery', 'Delivery', 'secondary'], ['measuring', 'Measuring', 'positive'], ['closed', 'Closed', 'quiet']];
  // Board columns: the phase every step maps to, named for any type of item.
  const PHASES = [['to_qualify', 'Not started'], ['qualifying', 'Qualify'], ['discovery', 'Discovery'], ['defined', 'Decide'], ['solution_design', 'Design'], ['delivery', 'Deliver'], ['measuring', 'Follow up'], ['closed', 'Closed']];
  const STEP_STATES = STATES.filter(([id]) => id !== 'to_qualify' && id !== 'closed');
  const CLOSURES = [['solved', 'Solved'], ['refused', 'Refused'], ['merged', 'Merged'], ['on_hold', 'On hold'], ['transferred', 'Transferred']];
  const LEVELS = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['very_high', 'Very high']];
  const HORIZONS = [['now', 'Now'], ['next', 'Next'], ['later', 'Later']];
  const SEVERITIES = [['blocking', 'Blocking', 'negative'], ['major', 'Major', 'warning'], ['minor', 'Minor', 'neutral']];
  const ROUTES = [['problem', 'Attach to a problem'], ['small_change', 'Small change'], ['refused', 'Refuse'], ['transferred', 'Transfer to another team']];
  const ANSWERS = [['waiting', 'Awaiting answer', 'warning'], ['attached', 'Attached', 'info'], ['as_asked', 'Answered · as asked', 'positive'], ['alternative', 'Answered · differently', 'positive'], ['refused', 'Refused', 'negative'], ['transferred', 'Transferred', 'neutral']];
  const ANSWER_CLOSURE = { as_asked: 'solved', alternative: 'solved', refused: 'refused', transferred: 'transferred' };
  const DISCOVERY_PHASES = [['framing', 'Framing'], ['planning', 'Planning'], ['collecting', 'Collecting'], ['synthesizing', 'Synthesizing'], ['concluded', 'Concluded']];
  const OUTCOMES = [['validated', 'Validated'], ['pivoted', 'Pivoted: a different problem'], ['invalidated', 'Invalidated: nothing to do'], ['inconclusive', 'Inconclusive'], ['cancelled', 'Cancelled']];
  const HYPOTHESIS_STATUSES = [['open', 'Open'], ['supported', 'Supported'], ['refuted', 'Refuted']];
  const ACTORS = [['you', 'You'], ['agent', 'Agent proposes, you decide'], ['oneagent', 'OneAgent'], ['wait', 'Waiting'], ['external', 'BMAD / delivery']];
  const ACTOR_ICONS = { you: 'user', agent: 'sparkles', oneagent: 'settings', wait: 'time', external: 'external-link' };
  const ANSWERED = new Set(['as_asked', 'alternative', 'refused', 'transferred']);
  // Same ids and meaning as PM_CHECKS in packages/shared/src/pm-workflows.ts.
  const CHECKS = [
    ['statement', 'Statement and context written', (s) => Boolean(String(s.description || '').trim())],
    ['evidence', 'At least two pieces of evidence', (s) => s.evidenceCount >= 2],
    ['discovery_linked', 'A discovery addresses the problem', (s) => s.discoveries.length > 0],
    ['hypotheses_written', 'Hypotheses about the problem written', (s) => s.discoveries.some((d) => (d.hypotheses || []).length > 0)],
    ['discovery_concluded', 'The discovery is concluded', (s) => s.discoveries.some((d) => d.phase === 'concluded')],
    ['outcome_indicator', 'Goal indicator', (s) => Boolean(s.pm.outcome?.label)],
    ['outcome_target', 'Baseline and target', (s) => Boolean(s.pm.outcome?.baseline && s.pm.outcome?.target)],
    ['outcome_guardrails', 'Guardrails', (s) => Boolean(s.pm.outcome?.guardrails?.length)],
    ['outcome_measure_at', 'Measurement dates', (s) => Boolean(s.pm.outcome?.measureAt)],
    ['value_effort', 'Value and effort assessed', (s) => Boolean(s.pm.value && s.pm.effort)],
    ['horizon', 'Placed on the roadmap (now, next or later)', (s) => Boolean(s.pm.horizon)],
    ['solution_linked', 'A chosen solution addresses the problem', (s) => s.solutionCount > 0],
    ['due_set', 'Deadline known', (s) => Boolean(s.pm.due)],
    ['severity_set', 'Severity set', (s) => Boolean(s.pm.severity)],
    ['requester_linked', 'Who asked is linked', (s) => s.requesterCount > 0],
    ['route_chosen', 'Route chosen', (s) => Boolean(s.pm.route) || s.problems.length > 0 || ANSWERED.has(s.pm.answer)],
    ['routed_to_problem', 'Attached to a problem', (s) => s.pm.route === 'problem' || (!s.pm.route && s.problems.length > 0)],
    ['small_change', 'Handled as a small change', (s) => s.pm.route === 'small_change'],
    ['problem_closed', 'The problem it waits for is closed', (s) => s.problems.length > 0 && s.problems.every((problem) => pmOf(problem).state === 'closed')],
    ['requester_answered', 'The requester got an answer', (s) => ANSWERED.has(s.pm.answer)]
  ];
  // What a concluded discovery means for the problem; the user still decides.
  const DISCOVERY_NEXT = {
    validated: ['The discovery validated the problem. Define the statement and its goal next.', 'next'],
    pivoted: ['The problem is not the one we thought. Reframe the statement, then qualify it again.', 'first'],
    invalidated: ['The discovery found no real problem. Close it as refused and tell the requesters why.', 'refused'],
    inconclusive: ['The discovery is inconclusive: keep collecting, or decide with what you have.', ''],
    cancelled: ['The discovery was cancelled. Put the problem on hold, or start another discovery.', 'on_hold']
  };
  const EVIDENCE_KINDS = new Set(['insight', 'feature_request', 'bug', 'capture', 'decision', 'question', 'risk', 'concept']);
  const SOLUTION_KINDS = new Set(['feature', 'project', 'initiative']);
  const KIND_LABELS = { insight: 'Insight', feature_request: 'Request', bug: 'Bug', commitment: 'Commitment', capture: 'Capture', decision: 'Decision', question: 'Question', risk: 'Risk', concept: 'Concept', feature: 'Solution', project: 'Project', initiative: 'Initiative', discovery: 'Discovery', kpi: 'KPI', okr: 'OKR', problem: 'Problem', person: 'Person', team: 'Team', product: 'Product' };
  const VIEWS = [['mine', 'Waiting on me'], ['list', 'All work items'], ['board', 'Board'], ['matrix', 'Matrix'], ['roadmap', 'Roadmap'], ['goals', 'Goals']];
  const ui = { wmKinds: {}, wmOpen: { others: false, tasks: false }, wmFilter: '', wmHidePriorities: false, wmTriageAll: false, wmTasksAll: false, mxPending: new Map(), mxExpanded: new Set(), mxColour: 'priority', mxGoal: '', mxQuarter: '', mxPinned: undefined, mxUndo: undefined, mxFlash: undefined, mxFocus: undefined, listSort: undefined, listFilters: {}, listGroup: 'none', openFilter: undefined, canvases: {}, views: {}, cvSelected: undefined, folds: new Set(), view: 'mine', filters: { type: [], product: [], level: [] }, filterOpen: false, keepX: {}, rmView: 'quarters', rmGroup: 'level', rmSort: 'rank', rmColour: 'priority', rmZoom: 'months', rmPending: new Map(), rmUndo: undefined, rmCapEdit: undefined, rmFlash: undefined, rmFocus: undefined, current: undefined, search: '', showClosed: false, creating: false, createKind: 'feature_request', picker: undefined, dirty: false, busy: false, error: '', notice: '', workflows: undefined, workflowsError: '', work: undefined, workError: '', workKey: '', editing: undefined, draft: undefined, showOthers: false, showTasks: false };
  const pending = new Map();
  let mounted = false, queued = false, loadingWork = false, cvDrag = null, mxDrag = null, rmDrag = null;

  const label = (list, value) => (list.find(([id]) => id === value) || [])[1] || '';
  const variantOf = (list, value, fallback = 'neutral') => (list.find(([id]) => id === value) || [])[2] || fallback;
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (name) => icons[name] || '';
  const sticker = (text, variant = 'neutral') => `<span class="vp-sticker vp-sticker--small vp-sticker--${variant}">${esc(text)}</span>`;
  const btn = (text, variant, attrs = '') => `<button type="button" class="vp-button vp-button--small${variant ? ' vp-button--' + variant : ''}" ${attrs}>${esc(text)}</button>`;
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
  const pmOf = (node) => (node?.meta?.pm && typeof node.meta.pm === 'object') ? node.meta.pm : {};
  const typeLabel = (kind, many) => (TYPES.find(([id]) => id === kind) || [])[many ? 2 : 1] || KIND_LABELS[kind] || kind;
  const workflowList = () => Array.isArray(ui.workflows) ? ui.workflows : [];
  const workflowOf = (id) => workflowList().find((workflow) => workflow.id === id);
  const fits = (workflow, kind, current) => (workflow.appliesTo || ['problem']).includes(kind) && (!workflow.retired || workflow.id === current);
  const workRows = () => Array.isArray(ui.work?.items) ? ui.work.items : [];
  const rowOf = (ref) => workRows().find((row) => row.ref === ref);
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

  function model() {
    const graph = getState()?.graph || {};
    const nodes = Array.isArray(graph.nodes) ? [...graph.nodes] : [], edges = Array.isArray(graph.edges) ? graph.edges : [];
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
    for (const row of workRows()) {
      const node = nodeFor(row.ref, row.label, { pm: row.pm, description: row.description, createdAt: row.createdAt, updatedAt: row.updatedAt });
      for (const link of row.links || []) {
        const other = nodeFor(link.ref, link.label, link.createdAt ? { createdAt: link.createdAt } : {});
        const [source, target] = link.outgoing ? [node, other] : [other, node];
        if (linked(source, target, link.relation)) continue;
        if (!links.has(source.id)) links.set(source.id, []);
        if (!links.has(target.id)) links.set(target.id, []);
        links.get(source.id).push({ node: target, predicate: link.relation, out: true });
        links.get(target.id).push({ node: source, predicate: link.relation, out: false });
      }
    }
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
  function requestersOf(m, node) {
    return m.around(node).filter((link) => ['person', 'team'].includes(kindOf(link.node)) && ['requested_by', 'reported_by'].includes(link.predicate)).map((link) => link.node);
  }

  /** Everything the page shows about a work item, read from the graph and the work list. */
  function itemInfo(m, node) {
    const around = m.around(node), pm = pmOf(node), kind = kindOf(node), ref = refOf(node);
    const evidence = unique(around.filter((link) => kind === 'problem' ? EVIDENCE_KINDS.has(kindOf(link.node)) : ['insight', 'capture'].includes(kindOf(link.node))).map((link) => link.node));
    const requests = evidence.filter((item) => kindOf(item) === 'feature_request');
    const requesters = unique([...requestersOf(m, node), ...(kind === 'problem' ? requests.flatMap((request) => requestersOf(m, request)) : [])]);
    const solutions = unique(around.filter((link) => SOLUTION_KINDS.has(kindOf(link.node))).map((link) => link.node));
    const discoveries = unique(around.filter((link) => kindOf(link.node) === 'discovery').map((link) => link.node));
    const products = unique(around.filter((link) => kindOf(link.node) === 'product').map((link) => link.node));
    const problems = kind === 'problem' ? [] : unique(around.filter((link) => kindOf(link.node) === 'problem').map((link) => link.node));
    const others = unique(around.filter((link) => ['project', 'initiative', 'commitment', 'bug', 'feature_request'].includes(kindOf(link.node)) && kind !== 'problem').map((link) => link.node));
    const dates = evidence.map((item) => item.meta?.createdAt).filter(Boolean).sort();
    if (!dates.length && node.meta?.createdAt) dates.push(node.meta.createdAt);
    const workflow = pm.workflow ? workflowOf(pm.workflow) : undefined;
    const current = workflow ? nodeAt(workflow, pm.step) : undefined;
    return { node, kind, ref, pm, links: around, state: pm.state || 'to_qualify', evidence, requests, requesters, solutions, discoveries, products, problems, others, last: dates[dates.length - 1], workflow, step: current, row: rowOf(ref) };
  }

  function snapshotOf(p) {
    return { description: p.node.meta?.description, pm: p.pm, evidenceCount: p.evidence.length, solutionCount: p.solutions.length, requesterCount: p.requesters.length, problems: p.problems,
      discoveries: p.discoveries.map((d) => d.meta?.discovery || { phase: 'framing' }) };
  }
  const checkOf = (id) => CHECKS.find(([candidate]) => candidate === id);
  const applies = (step, s) => !step.onlyIf || Boolean(checkOf(step.onlyIf)?.[2](s));

  function criteriaOf(p) {
    const s = snapshotOf(p);
    return (p.step?.criteria || []).map((criterion) => {
      const check = checkOf(criterion.check);
      return { label: criterion.label || (check && check[1]) || '', met: check ? check[2](s) : null };
    });
  }

  // Workflows are graphs: nodes (start, steps, decisions, waits, ends) joined by edges.
  const nodesOf = (workflow) => (workflow?.nodes || []).filter((node) => node.type !== 'start');
  function firstNode(workflow) {
    const edge = (workflow.edges || []).find((candidate) => workflow.nodes.find((node) => node.id === candidate.from)?.type === 'start');
    return workflow.nodes.find((node) => node.id === edge?.to) || nodesOf(workflow)[0];
  }
  const nodeAt = (workflow, id) => workflow.nodes.find((node) => node.id === id && node.type !== 'start') || firstNode(workflow);
  const CONDITIONS = [...CHECKS.map(([id, text]) => [id, text]),
    ['discovery_validated', 'The discovery validated the problem'], ['discovery_pivoted', 'The discovery found a different problem'], ['discovery_invalidated', 'The discovery found no real problem'],
    ['discovery_inconclusive', 'The discovery is inconclusive'], ['discovery_cancelled', 'The discovery was cancelled'],
    ['route_problem', 'Routed to a problem'], ['route_small_change', 'Routed as a small change'], ['route_refused', 'Refused'], ['route_transferred', 'Transferred']];
  const conditionLabel = (id) => label(CONDITIONS, id) || id;
  function conditionMet(id, s) {
    if (id.startsWith('discovery_')) return s.discoveries.some((d) => d.phase === 'concluded' && d.outcome === id.slice('discovery_'.length));
    if (id.startsWith('route_')) return s.pm.route === id.slice('route_'.length);
    const check = checkOf(id);
    return check ? check[2](s) : false;
  }
  /** Where an item can go from its node: one move after a step or a wait, one per answer at a decision. */
  function movesOf(p) {
    const node = p.step, workflow = p.workflow, s = snapshotOf(p);
    const outputs = node.type === 'decision' ? node.outputs || [] : node.type === 'end' ? [] : [{ id: 'next', label: 'Next' }];
    return outputs.map((output) => {
      const edge = workflow.edges.find((candidate) => candidate.from === node.id && candidate.output === output.id);
      let target = edge && workflow.nodes.find((candidate) => candidate.id === edge.to);
      // Older steps with a condition are skipped when it is not met.
      for (let guard = 0; target && target.type === 'step' && !applies(target, s) && guard < 20; guard += 1) {
        const next = workflow.edges.find((candidate) => candidate.from === target.id && candidate.output === 'next');
        if (!next) break;
        target = workflow.nodes.find((candidate) => candidate.id === next.to);
      }
      if (!target) return null;
      const when = node.type === 'wait' ? node.until : output.when;
      return { output: output.id, label: node.type === 'decision' ? output.label : target.label, to: target, when, met: when ? conditionMet(when, s) : undefined, yourCall: node.type === 'decision' && !output.when };
    }).filter(Boolean);
  }
  const trailOf = (p) => (p.pm.trail || []).filter((id) => p.workflow.nodes.some((node) => node.id === id));

  function stateSticker(p) {
    if (p.state === 'closed') return sticker(p.pm.closure ? `Closed · ${label(CLOSURES, p.pm.closure).toLowerCase()}` : 'Closed', 'quiet');
    if (p.step) return sticker(p.step.label, variantOf(STATES, p.state));
    return sticker(p.pm.workflow ? 'Unknown workflow' : 'Choose a workflow', 'warning');
  }
  const typeSticker = (kind) => sticker(typeLabel(kind), 'neutral');
  const dueSticker = (row) => !row?.due ? '' : sticker(`${row.overdue ? 'Overdue' : 'Due'} ${dueText(row.due)}`, row.overdue ? 'negative' : row.dueSoon ? 'warning' : 'quiet');
  const severitySticker = (severity) => severity ? sticker(label(SEVERITIES, severity), variantOf(SEVERITIES, severity)) : '';
  const stepCaption = (p) => p.workflow ? `${p.workflow.label} · ${p.step.label}${p.step.actor ? ` · ${label(ACTORS, p.step.actor)}` : ''}` : (p.pm.workflow ? `Unknown workflow ${p.pm.workflow}` : 'No workflow yet');
  const head = (title, sub, tools = '') => `<header class="pm-head"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}${tools}</header>`;
  const viewTabs = () => `<div class="vp-tabs pm-tabs"><div class="vp-tabs__list" role="tablist">${VIEWS.map(([id, text]) => `<button type="button" class="vp-tabs__trigger" role="tab" data-pm-tab="${id}" ${ui.view === id && !ui.current ? 'data-selected aria-selected="true"' : 'aria-selected="false"'}>${text}</button>`).join('')}</div></div>`;

  /** Every work item taken into the Product space, as item infos, before the filters. */
  function allItems(m, { closed = ui.showClosed } = {}) {
    return m.nodes.filter((node) => WORK_KINDS.has(kindOf(node)) && node.status !== 'archived' && pmOf(node).tracked !== false)
      .map((node) => itemInfo(m, node))
      .filter((p) => closed || p.state !== 'closed');
  }
  /** The items the filters and the search keep. */
  const items = (m, options) => allItems(m, options).filter((p) => passes(p) && searched(p));

  // Filters shared by every view: type, product and priority, in one menu.
  const FILTER_GROUPS = [['type', 'Type'], ['product', 'Product'], ['level', 'Priority']];
  const filterCount = () => FILTER_GROUPS.reduce((sum, [group]) => sum + ui.filters[group].length, 0);
  function passes(p, pm = p.pm) {
    const chosen = ui.filters, products = p.products || [];
    return (!chosen.type.length || chosen.type.includes(p.kind))
      && (!chosen.product.length || (products.length ? products.some((product) => chosen.product.includes(refOf(product))) : chosen.product.includes('')))
      && (!chosen.level.length || chosen.level.includes(pm.level || ''));
  }
  function searched(p) {
    const query = ui.search.trim().toLowerCase();
    return !query || [p.node.label, p.node.meta?.description, p.pm.why, (p.requesters || []).map((r) => r.label).join(' ')].join(' ').toLowerCase().includes(query);
  }
  /** The products the work items belong to, for the filter and the lanes: yours first (focus level primary). */
  function productChoices() {
    const seen = new Map();
    for (const row of workRows()) for (const product of row.products || []) if (product?.ref && !seen.has(product.ref)) seen.set(product.ref, [product.ref, product.label || product.ref, Boolean(product.mine)]);
    return [...seen.values()].sort((a, b) => Number(b[2]) - Number(a[2]) || String(a[1]).localeCompare(String(b[1])));
  }
  function filterText(group, value) {
    if (group === 'type') return typeLabel(value);
    if (group === 'product') return value ? (productChoices().find(([ref]) => ref === value) || [])[1] || value : 'No product';
    return value ? value.toUpperCase() : 'no level';
  }
  function filterMenu() {
    const chosen = ui.filters, count = filterCount();
    const box = (group, value, text, mark = '') => `<label><input type="checkbox" data-vp-native data-pm-f="${group}" value="${esc(value)}"${chosen[group].includes(value) ? ' checked' : ''}>${mark}<span>${esc(text)}</span></label>`;
    return `<div class="pm-fmenu" data-pm-fmenu><button type="button" class="pm-fbtn${count ? ' pm-fbtn-on' : ''}" data-pm-fopen aria-haspopup="true" aria-expanded="${ui.filterOpen}" aria-label="${count ? `Filter, ${plural(count, 'filter', 'filters')} on` : 'Filter'}">${icon('filter')}<span>Filter${count ? ` · ${count}` : ''}</span><span aria-hidden="true">▾</span></button>
      <div class="pm-fpop" data-pm-fpop${ui.filterOpen ? '' : ' hidden'}><div class="pm-fgroups">
        <div><span class="pm-caps">Type</span>${TYPES.map(([id, text]) => box('type', id, text, `<span class="pm-sq pm-sq-${id}"></span>`)).join('')}</div>
        <div><span class="pm-caps">Product</span>${(() => {
          // Your products first, then a line, then the others.
          const choices = productChoices(), mine = choices.filter((choice) => choice[2]), others = choices.filter((choice) => !choice[2]);
          return mine.map(([ref, name]) => box('product', ref, name)).join('') + (mine.length && others.length ? '<hr class="pm-fsep" aria-hidden="true">' : '') + others.map(([ref, name]) => box('product', ref, name)).join('');
        })()}${box('product', '', 'No product')}</div>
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
    return `<div class="pm-toolbar">${lead}${filterMenu()}${extra}<input class="pm-search" type="search" data-vp-native data-pm-search placeholder="Search work items…" aria-label="Search work items" value="${esc(ui.search)}">${tail}<span class="pm-toolbar-end">${btn('New work item', '', 'data-pm-action="new-item"')}${btn('Workflows', 'tertiary', 'data-pm-action="open-workflows" title="Settings → Workflows: the templates and the agent instructions"')}</span></div>${activeFilters()}`;
  }

  /** The card of a work item in a list or a board column. */
  function itemCard(p, extra = '') {
    const row = p.row;
    return `<article class="pm-card pm-click" data-pm-open="${esc(p.ref)}"><div class="pm-row">${typeSticker(p.kind)}${stateSticker(p)}${levelSticker(p.pm.level)}${quarterSticker(p.pm)}${severitySticker(p.pm.severity)}${dueSticker(row)}</div>
      <h3>${esc(p.node.label)}</h3>
      ${row?.reasons?.length ? `<span class="pm-caption pm-reason">${esc(row.reasons.join(' · '))}</span>` : `<span class="pm-caption">${esc(stepCaption(p))}</span>`}
      ${p.requesters.length || p.products.length ? `<span class="pm-caption">${esc([p.requesters.map((person) => person.label).join(', '), p.products.map((product) => product.label).join(', ')].filter(Boolean).join(' · '))}</span>` : ''}
      ${row?.tasks?.length ? `<span class="pm-caption">${esc(plural(row.tasks.length, 'task', 'tasks'))}: ${esc(row.tasks.map((task) => task.title).join(', '))}</span>` : ''}${extra}</article>`;
  }

  function emptyNote(total) {
    // The move of Priorities has its own note when rows are left: no second button.
    const migrate = ui.work?.counts?.priorities ? '' : btn('Move my Priorities here', 'tertiary', 'data-pm-action="migrate"');
    return total ? '' : agent('Nothing here yet. Give the agent a meeting note or a document: it proposes requests, bugs, commitments or problems in the Inbox, and you validate them there. You can also create a work item here, or move your Priorities into this space.', `${btn('New work item', 'secondary', 'data-pm-action="new-item"')}${migrate}`);
  }

  // Waiting on me: counters you can click, then what waits on you in the order to take it,
  // each row with why now and the action; the memory's work items are triaged in place.
  const WHY_ORDER = ['late', 'soon', 'decide', 'ready', 'agent', 'step', 'after'];
  const WHY_TESTS = [['late', /^Deadline passed|workflow no longer exists/], ['soon', /^Due (today|in)/], ['decide', /: your decision$/], ['ready', /move on$|ready to move on$|answer the requester$/], ['agent', /the agent proposes/], ['step', /: your step$/], ['after', /^Planned after/]];
  const whyKind = (reason) => (WHY_TESTS.find(([, test]) => test.test(reason)) || ['step'])[0];
  const reasonText = (reason) => String(reason).replace(/(\d+) day\(s\)/, (all, n) => plural(Number(n), 'day', 'days'));
  function whyOf(p) {
    const reasons = [...(p.row?.reasons || [])].sort((a, b) => WHY_ORDER.indexOf(whyKind(a)) - WHY_ORDER.indexOf(whyKind(b)));
    const criteria = p.row?.criteria, total = criteria ? criteria.met + criteria.missing + (criteria.judged || 0) : 0;
    const main = reasons[0] || (p.row?.tasks?.length ? `Your task: ${p.row.tasks[0].title}` : 'Your step');
    const detail = reasons.slice(1).map(reasonText).join(' · ') || (total ? `${criteria.met} of ${total} criteria met` : '');
    // The action follows the step, even when a deadline comes first.
    const act = reasons.map(whyKind).find((kind) => ['decide', 'ready', 'agent', 'step'].includes(kind)) || 'step';
    return { kind: reasons.length ? whyKind(reasons[0]) : 'step', main: reasonText(main), detail, act };
  }
  function waitingOn(p) {
    const step = p.step;
    if (!step) return 'a workflow';
    if (step.id === 'wait_problem' && p.problems.length) return `the problem “${p.problems[0].label}”`;
    if (step.actor === 'external') return 'BMAD / delivery';
    if (step.actor === 'oneagent') return 'OneAgent';
    if (step.type === 'decision') return `the answer to “${step.label}”`;
    return step.label;
  }
  const groupOf = (p) => p.row?.overdue || p.row?.dueSoon ? 'deadline' : p.kind === 'bug' && p.pm.severity === 'blocking' ? 'blocking' : 'roadmap';
  const unplanned = (p) => !p.row?.triage && !plannedQuarter(p.pm) && !(p.kind === 'feature_request' && p.pm.route !== 'small_change');
  const firstFit = (kind) => workflowList().find((workflow) => fits(workflow, kind) && !workflow.retired);

  function wmRow(p, rank, mine) {
    const q = plannedQuarter(p.pm), row = p.row || {}, why = mine ? whyOf(p) : undefined;
    const open = `data-pm-open="${esc(p.ref)}"`;
    const action = !mine ? btn('Open', 'secondary', open)
      : why.act === 'decide' ? btn('Decide', '', open)
      : why.act === 'ready' ? btn('Move on →', 'secondary', open)
      : why.act === 'agent' ? btn('✦ Prepare', 'secondary', `data-pm-ask="${esc(p.ref)}"`)
      : btn('Open', 'secondary', open);
    const sub = [typeLabel(p.kind), p.products.map((product) => product.label).join(', '), p.requesters.map((person) => person.label).slice(0, 2).join(', ')].filter(Boolean).join(' · ');
    const dueCell = row.due ? `<span class="pm-due${row.overdue ? ' pm-due-late' : row.dueSoon ? ' pm-due-soon' : ''}">${row.overdue ? 'Overdue · ' : ''}${esc(dueText(row.due))}</span>` : '<span class="pm-due pm-quiet">—</span>';
    const quarterCell = `<span class="pm-quarter${q === currentQuarter() ? ' pm-quarter-now' : !q ? ' pm-quarter-none' : ''}">${esc(shortQuarter(q))}${q === currentQuarter() ? ' · now' : ''}</span>`;
    const whyCell = mine ? `<span class="pm-wm-why pm-wm-${why.kind}"><i></i><span>${esc(why.main)}${why.detail ? `<small>${esc(why.detail)}</small>` : ''}</span></span>` : `<span class="pm-caption">Waiting on <b>${esc(waitingOn(p))}</b></span>`;
    const stepPill = `<span class="pm-steppill${yourMove(p) ? ' pm-steppill-you' : ''}">${esc(p.step?.label || 'No workflow')}</span>`;
    return `<div class="pm-wm-row pm-click" ${open}>
      <span class="pm-wm-rank">${rank}</span>
      <div class="pm-topic"><span class="pm-sq pm-sq-${esc(p.kind)}" title="${esc(typeLabel(p.kind))}"></span><div><b>${esc(p.node.label)}</b><span class="pm-caption">${esc(sub)}</span></div></div>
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
    const all = items(m, { closed: false });
    const tracked = all.filter((p) => p.row && !p.row.triage);
    const waiting = byOrder(tracked.filter((p) => p.row.waitingOnMe));
    const others = byOrder(tracked.filter((p) => !p.row.waitingOnMe));
    const triage = all.filter((p) => p.row?.triage).sort((a, b) => String(b.node.meta?.createdAt || b.last || '').localeCompare(String(a.node.meta?.createdAt || a.last || '')));
    const tasks = Array.isArray(ui.work?.tasks) ? ui.work.tasks : [];
    const counts = ui.work?.counts || {};
    const loading = ui.work === undefined ? `<p class="pm-quiet">${ui.workError ? esc(ui.workError) : 'Loading your work…'}</p>${ui.workError ? btn('Retry', 'secondary', 'data-pm-action="reload-work"') : ''}` : '';
    const TILES = [
      ['mine', 'Your move', waiting.length, 'decisions and steps', 'brand', () => true],
      ['overdue', 'Overdue', tracked.filter((p) => p.row.overdue).length, 'past their deadline', 'red', (p) => p.row.overdue],
      ['soon', 'Due this week', tracked.filter((p) => p.row.dueSoon).length, 'within 7 days', 'orange', (p) => p.row.dueSoon],
      ['triage', 'To triage', triage.length, 'from your memory', 'grey'],
      ['unplanned', 'Not planned', tracked.filter(unplanned).length, 'no quarter yet', 'yellow', unplanned],
      ['after', 'After deadline', tracked.filter((p) => p.row.plannedAfterDue).length, 'planned too late', 'red', (p) => p.row.plannedAfterDue]
    ];
    if (!TILES.some(([id]) => id === ui.wmFilter)) ui.wmFilter = '';
    const tiles = ui.work ? `<div class="pm-wm-tiles">${TILES.map(([id, title, n, small, accent]) => `<button type="button" class="pm-wm-tile pm-wm-${accent}${ui.wmFilter === id ? ' pm-wm-on' : ''}${n ? '' : ' pm-wm-zero'}" data-pm-wm-tile="${id}" aria-pressed="${ui.wmFilter === id}"><b>${n}</b><span>${esc(title)}</span><small>${esc(small)}</small></button>`).join('')}</div>` : '';
    const notice = counts.priorities && !ui.wmHidePriorities ? `<div class="pm-wm-notice"><span><b>${esc(plural(counts.priorities, 'row is', 'rows are'))} still in the old Priorities page.</b> Move them here: each is proposed in the Inbox as a work item, with its order, deadline and requester.</span>${btn('Move them here', 'secondary', 'data-pm-action="migrate"')}<button type="button" class="vp-link vp-link--small" data-pm-wm-later>Later</button></div>` : '';
    // Your move, or the work items a counter selects.
    const filterTile = TILES.find(([id]) => id === ui.wmFilter && !['mine', 'triage'].includes(id));
    let main;
    if (filterTile) {
      const list = byOrder(tracked.filter(filterTile[5]));
      main = wmBlock('mine', filterTile[1], list.length, 'Click the counter again to see your move', list.map((p, index) => wmRow(p, index + 1, p.row.waitingOnMe)).join('') || '<p class="pm-quiet pm-wm-empty">None.</p>');
    } else {
      let rank = 0;
      const groups = [['deadline', 'Deadlines'], ['blocking', 'Blocking bugs'], ['roadmap', 'Roadmap order']].map(([id, name]) => {
        const list = waiting.filter((p) => groupOf(p) === id);
        return list.length ? `<p class="pm-wm-sub">${esc(name)} · ${list.length}</p>${list.map((p) => wmRow(p, ++rank, true)).join('')}` : '';
      }).join('');
      main = ui.work ? wmBlock('mine', 'Your move', waiting.length, 'In the order to take them: deadlines first, then blocking bugs, then the roadmap', groups || '<p class="pm-quiet pm-wm-empty">Nothing waits on you right now.</p>') : '';
    }
    const typeOptions = (kind) => TYPES.map(([id, text]) => `<option value="${id}"${id === kind ? ' selected' : ''}>${esc(text)}</option>`).join('');
    const shownTriage = ui.wmTriageAll ? triage : triage.slice(0, 5);
    const triageRow = (p) => {
      const kind = ui.wmKinds[p.ref] || p.kind, workflow = firstFit(kind), added = p.node.meta?.createdAt ? `Added ${day(p.node.meta.createdAt)}` : 'In your memory';
      return `<div class="pm-wm-trow"><div class="pm-topic"><span class="pm-sq pm-sq-${esc(p.kind)}"></span><div><button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(p.ref)}">${esc(p.node.label)}</button><span class="pm-caption">${esc([added, p.requesters.length ? `asked by ${p.requesters.map((person) => person.label).join(', ')}` : ''].filter(Boolean).join(' · '))}</span></div></div>
        <label class="pm-inline-field">Type <select data-pm-wm-kind="${esc(p.ref)}" aria-label="Type of ${esc(p.node.label)}">${typeOptions(kind)}</select></label>
        <span class="pm-caption">Workflow: <b>${esc(workflow?.label || 'none yet')}</b></span>
        <span class="pm-wm-btns">${workflow ? btn('Take on', '', `data-pm-take="${esc(p.ref)}"`) : btn('Open', 'secondary', `data-pm-open="${esc(p.ref)}"`)}<button type="button" class="vp-link vp-link--small" data-pm-dismiss="${esc(p.ref)}">Not my work</button></span></div>`;
    };
    const topicOptions = tracked.slice().sort((a, b) => a.node.label.localeCompare(b.node.label)).slice(0, 150).map((p) => `<option value="${esc(p.ref)}">${esc(`${typeLabel(p.kind)} · ${p.node.label}`)}</option>`).join('');
    const today = todayIso();
    const taskRow = (task) => `<div class="pm-wm-task"><span class="pm-wm-ring" aria-hidden="true"></span><button type="button" class="vp-link vp-link--small pm-left" data-pm-task="${esc(task.id)}">${esc(task.title)}</button>${task.deadline ? `<span class="pm-due${task.deadline < today ? ' pm-due-late' : ''}">${task.deadline < today ? 'Overdue · ' : ''}${esc(day(task.deadline))}</span>` : '<span></span>'}${topicOptions ? `<select data-pm-wm-attach="${esc(task.id)}" aria-label="Attach ${esc(task.title)} to a work item"><option value="">Attach to a work item…</option>${topicOptions}</select>` : '<span></span>'}</div>`;
    const shownTasks = ui.wmTasksAll ? tasks : tasks.slice(0, 5);
    return head('Waiting on me', 'What waits on your decision or your action, in the order to take it: deadlines first, then blocking bugs, then the roadmap.', `<div class="pm-row pm-wm-askrow">${btn('✦ What should I work on next?', 'secondary', 'data-pm-wm-next')}</div>${filters()}`) +
      `<div class="pm-body">${ui.creating ? createForm(m) : ''}${loading}${emptyNote(m.nodes.filter((node) => WORK_KINDS.has(kindOf(node))).length)}${tiles}${notice}${main}
      ${triage.length ? wmBlock('triage', 'To triage', triage.length, 'Already in your memory, never taken on: choose the type and take it on, or set it aside', shownTriage.map(triageRow).join('') + (triage.length > shownTriage.length ? `<div class="pm-wm-more"><button type="button" class="vp-link vp-link--small" data-pm-wm-all="triage">Show the ${triage.length - shownTriage.length} others</button></div>` : '')) : ''}
      ${others.length ? wmBlock('others', 'Waiting on others', others.length, 'Nothing to do until they move', others.map((p) => wmRow(p, '·', false)).join('')) : ''}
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
  const productOf = (p) => p.products.map((product) => product.label).join(', ') || 'No product';
  /** Each column: how it sorts, and the values its filter offers (from the work items shown). */
  const LIST_COLUMNS = [
    { key: 'topic', label: 'Work item', first: ['A to Z', 'Z to A'], sort: (p) => p.node.label.toLowerCase(), values: (p) => [p.kind], text: (value) => typeLabel(value) },
    { key: 'step', label: 'Step', first: ['A to Z', 'Z to A'], sort: (p) => p.step?.label || '~', values: (p) => [p.step?.label || 'No workflow'] },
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
      <td><div class="pm-topic"><span class="pm-sq pm-sq-${p.kind}" title="${esc(typeLabel(p.kind))}"></span><div><button type="button" class="vp-link vp-link--small pm-left pm-title" data-pm-open="${esc(p.ref)}">${esc(p.node.label)}</button><span class="pm-caption">${esc([typeLabel(p.kind), ui.listGroup === 'product' ? '' : p.products.map((product) => product.label).join(', ')].filter(Boolean).join(' · '))}</span></div></div></td>
      <td><span class="pm-steppill${yourMove(p) ? ' pm-steppill-you' : ''}">${esc(p.state === 'closed' ? `Closed · ${label(CLOSURES, p.pm.closure) || 'done'}` : p.step?.label || 'Choose a workflow')}</span></td>
      <td><span class="pm-quarter${q === currentQuarter() ? ' pm-quarter-now' : !q ? ' pm-quarter-none' : ''}">${esc(shortQuarter(q))}${q === currentQuarter() ? ' · now' : ''}</span></td>
      <td class="pm-c">${priorityIcon(p.pm.level)}</td><td class="pm-c">${segments(p.pm.value, 'impact')}</td><td>${demandCell(p)}</td><td class="pm-c">${segments(p.pm.effort, 'effort')}</td>
      <td>${p.row?.due ? `<span class="pm-due${p.row.overdue ? ' pm-due-late' : p.row.dueSoon ? ' pm-due-soon' : ''}">${p.row.overdue ? 'Overdue · ' : ''}${esc(dueText(p.row.due))}</span>` : '<span class="pm-caption">—</span>'}</td>
      <td>${peopleCell(p)}</td></tr>`;
  }

  function topicCard(p) {
    const q = plannedQuarter(p.pm);
    return `<article class="pm-card pm-click pm-topic-card" data-pm-open="${esc(p.ref)}"><div class="pm-topic-top"><span class="pm-sq pm-sq-${p.kind}"></span><div><h3>${esc(p.node.label)}</h3><span class="pm-caption">${esc(typeLabel(p.kind))} · <span class="${yourMove(p) ? 'pm-you' : ''}">${esc(p.step?.label || 'Choose a workflow')}</span></span></div>${priorityIcon(p.pm.level)}</div>
      <div class="pm-signals"><span>${esc(shortQuarter(q))}</span><span>Impact ${segments(p.pm.value, 'impact')}</span><span>Demand <b>${demandOf(p)}</b></span><span>Effort ${segments(p.pm.effort, 'effort')}</span>${p.row?.due ? `<span class="pm-due${p.row.overdue ? ' pm-due-late' : ''}">${esc(dueText(p.row.due))}</span>` : ''}</div></article>`;
  }

  function listScreen(m) {
    const pool = byOrder(items(m));
    const list = listed(m);
    const total = m.nodes.filter((node) => WORK_KINDS.has(kindOf(node))).length;
    const groupKey = { product: productOf, type: (p) => typeLabel(p.kind, true), quarter: (p) => shortQuarter(plannedQuarter(p.pm)) }[ui.listGroup];
    const groups = groupKey ? [...list.reduce((map, p) => map.set(groupKey(p), [...(map.get(groupKey(p)) || []), p]), new Map())] : [['', list]];
    const active = Object.entries(ui.listFilters).filter(([, chosen]) => chosen?.length);
    const chips = active.map(([key, chosen]) => { const column = columnOfKey(key); return `<button type="button" class="pm-fchip" data-pm-filter-clear="${key}">${esc(`${column.label}: ${chosen.map((value) => column.text ? column.text(value) : value).join(', ')}`)} ×</button>`; }).join('');
    const tools = `<div class="pm-row"><span class="pm-inline-field">Group by ${seg('Group by', [['none', 'None'], ['product', 'Product'], ['type', 'Type'], ['quarter', 'Quarter']], ui.listGroup, 'data-pm-group')}</span>${ui.listSort ? btn('Roadmap order', 'tertiary', 'data-pm-sort-reset') : ''}</div>
      ${active.length ? `<div class="pm-factive">${chips}<button type="button" class="pm-flink" data-pm-filter-clear="*">Clear all filters</button></div>` : ''}`;
    const legend = `<div class="pm-legend"><span class="pm-label">Priority</span>${LEVEL_LIST.map(([id, text]) => `<span>${priorityIcon(id)}${esc(text)}</span>`).join('')}<span>${priorityIcon('')}No level yet</span><span class="pm-label">Impact</span><span>${segments('high', 'impact')} your call</span><span class="pm-label">Demand</span><span>who asked + evidence</span><span class="pm-label">Effort</span><span>${segments('medium', 'effort')} estimate</span></div>`;
    let content;
    if (!pool.length) content = total ? `<p class="pm-quiet">No work item matches.</p>` : '';
    else {
      const rows = groups.map(([name, group]) => (name ? `<tr class="pm-group-row"><td colspan="${LIST_COLUMNS.length}"><b>${esc(name)}</b> <span class="pm-caption">${group.length} · effort ${group.reduce((sum, p) => sum + (LEVEL_POINTS[p.pm.effort] || 0), 0)} pts · ${group.filter((p) => p.pm.level === 'p1').length} P1</span></td></tr>` : '') + group.map(topicRow).join('')).join('');
      content = `<div class="pm-wide-wrap"><table class="pm-table pm-topics pm-wide"><thead><tr>${LIST_COLUMNS.map((column) => columnHeader(column, pool)).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${LIST_COLUMNS.length}"><span class="pm-quiet">No work item matches these filters.</span></td></tr>`}</tbody></table></div>
        <div class="pm-narrow"><div class="pm-row"><label class="pm-inline-field">Sort by ${select('data-pm-sort-select aria-label="Sort by"', [['', 'Roadmap order'], ...LIST_COLUMNS.map((column) => [column.key, column.label])], ui.listSort?.key)}</label></div>${groups.map(([name, group]) => (name ? `<p class="pm-group">${esc(name)} · ${group.length}</p>` : '') + group.map(topicCard).join('')).join('') || '<p class="pm-quiet">No work item matches these filters.</p>'}</div>`;
    }
    return head('All work items', 'Problems, requests, bugs and commitments, in roadmap order: quarter, then priority. Click a column to sort it, ▾ to filter it.', filters(seg('Show closed work items', [['closed', 'Closed']], ui.showClosed ? 'closed' : '', 'data-pm-toggle'))) + `<div class="pm-body">${ui.creating ? createForm(m) : ''}${emptyNote(total)}${pool.length ? tools + legend : ''}${content}</div>`;
  }

  function boardScreen(m) {
    const list = byOrder(items(m));
    const columns = PHASES.filter(([id]) => ui.showClosed || id !== 'closed').map(([id, text]) => {
      const inColumn = list.filter((p) => p.state === id);
      return `<section class="pm-col"><header><span>${text}</span><span>${inColumn.length}</span></header>${inColumn.map((p) => itemCard(p)).join('') || '<span class="pm-caption">—</span>'}</section>`;
    }).join('');
    return head('Board', 'Every item by the phase of its current step', filters(seg('Show closed work items', [['closed', 'Closed']], ui.showClosed ? 'closed' : '', 'data-pm-toggle'))) + `<div class="pm-body">${ui.creating ? createForm(m) : ''}<div class="pm-board">${columns}</div></div>`;
  }

  // Matrix: impact against effort, in the manner of the Productboard matrix. A bubble's colour is
  // the priority level (or the type), its size the demand. Dragging a bubble sets impact and effort.
  const MX_LEVELS = LEVELS.map(([id]) => id);
  const MX_FLAG = '<svg class="pm-mx-flag" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3v18" stroke="currentColor" stroke-width="2" opacity=".45"/><path d="M6 4h12l-3 4 3 4H6z" fill="currentColor"/></svg>';
  const mxPm = (p) => ({ ...p.pm, ...(ui.mxPending.get(p.ref) || {}) });
  const mxPlaced = (pm) => Boolean(pm.value && pm.effort);
  const mxSize = (p) => Math.round(Math.min(60, 16 + Math.sqrt(demandOf(p)) * 9));
  const mxColour = (p, pm) => ui.mxColour === 'type' ? `pm-mx-${p.kind}` : `pm-mx-${pm.level || 'none'}`;
  const mxUnset = (pm) => !pm.level && ui.mxColour !== 'type';
  const mxLevel = (id) => (label(LEVELS, id) || '?').toLowerCase();
  const mxJitter = (ref) => [...ref].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 17 - 8;
  const levelRank = (pm) => pm.level ? Number(pm.level.slice(1)) : 5;

  /** The goals a work item serves: OKRs and KPIs it is linked to, its own goal, and those of the problem it is attached to. */
  function goalsOf(m, p, depth = 0) {
    const keys = new Set();
    for (const link of p.links) if (['okr', 'kpi'].includes(kindOf(link.node))) keys.add(refOf(link.node));
    if (p.pm.outcome?.kpi) keys.add(p.pm.outcome.kpi);
    if (p.kind === 'problem' && p.pm.outcome?.label) keys.add(`goal:${p.ref}`);
    if (!depth) for (const problem of p.problems) for (const key of goalsOf(m, itemInfo(m, problem), 1)) keys.add(key);
    return keys;
  }
  function goalName(m, key) {
    if (key.startsWith('goal:')) return `Goal · ${pmOf(m.byRef.get(key.slice(5))).outcome?.label || key.slice(5)}`;
    const node = m.byRef.get(key);
    return `${KIND_LABELS[kindOf(node)] || (key.startsWith('kpi:') ? 'KPI' : 'OKR')} · ${node?.label || key}`;
  }

  function mxBubble(p, dim) {
    const pm = mxPm(p);
    return `<button type="button" class="pm-mx-b ${mxColour(p, pm)}${dim ? ' pm-mx-dim' : ''}${ui.mxPinned === p.ref ? ' pm-mx-on' : ''}" data-mx-ref="${esc(p.ref)}" style="--d:${mxSize(p)}px;--dy:${mxJitter(p.ref)}px" aria-label="${esc(`${p.node.label} · impact ${mxLevel(pm.value)}, effort ${mxLevel(pm.effort)}`)}"><span class="pm-mx-dot${mxUnset(pm) ? ' pm-mx-unset' : ''}"></span><span class="pm-mx-lbl">${esc(p.node.label)}</span></button>`;
  }

  function mxChip(p, dim) {
    const pm = mxPm(p);
    return `<button type="button" class="pm-mx-chip ${mxColour(p, pm)}${dim ? ' pm-mx-dim' : ''}" data-mx-ref="${esc(p.ref)}"><span class="pm-mx-dot${mxUnset(pm) ? ' pm-mx-unset' : ''}"></span><span>${esc(p.node.label)}<small>${esc(`${typeLabel(p.kind)} · impact ${pm.value ? mxLevel(pm.value) : '?'} · effort ${pm.effort ? mxLevel(pm.effort) : '?'}`)}</small></span></button>`;
  }

  function matrixScreen(m) {
    const pool = m.nodes.filter((node) => WORK_KINDS.has(kindOf(node)) && node.status !== 'archived' && pmOf(node).tracked !== false)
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
        <span class="pm-inline-field">Colour ${seg('Colour', [['priority', 'Priority'], ['type', 'Type']], ui.mxColour === 'type' ? 'type' : 'priority', 'data-pm-mx-colour')}</span></div>`;
    const swatch = (cls, size = 12, dashed) => `<i class="pm-mx-swatch ${cls}" style="--d:${size}px"${dashed ? ' data-dashed' : ''}></i>`;
    const legend = `<div class="pm-legend pm-mx-legend"><span class="pm-label">Colour</span>${ui.mxColour === 'type'
      ? TYPES.map(([id, text]) => `<span>${swatch(`pm-mx-${id}`)}${esc(text)}</span>`).join('')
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
    return `<header><span class="pm-mx-kind"><span class="pm-sq pm-sq-${esc(p.kind)}"></span>${esc(typeLabel(p.kind))}${p.products.length ? ` · ${esc(productOf(p))}` : ''}</span><b>${esc(p.node.label)}</b></header>
      <div class="pm-mx-rows">
        <div>${priorityIcon(pm.level)}<span>${esc(pm.level ? label(LEVEL_LIST, pm.level) : 'No level yet')}</span><small>priority</small></div>
        <div>${MX_FLAG}<span>${esc(q === currentQuarter() ? `${shortQuarter(q)} · now` : shortQuarter(q))}</span><small>quarter</small></div>
        <div><span class="pm-steppill${mine ? ' pm-steppill-you' : ''}">${esc(p.step?.label || 'No workflow')}</span><small>${mine ? 'waits on you' : 'step'}</small></div>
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

  /** Roadmap entries: open work items and, from before work items existed, solutions placed on the roadmap. Before the filters. */
  function roadmapEntries(m) {
    const open = allItems(m, { closed: false }).filter((p) => p.pm.workflow && !(p.kind === 'feature_request' && p.pm.route !== 'small_change' && !plannedQuarter(p.pm)));
    const legacy = m.nodes.filter((node) => SOLUTION_KINDS.has(kindOf(node)) && plannedQuarter(pmOf(node)) && node.status !== 'archived').map((node) => ({ node, kind: kindOf(node), ref: refOf(node), pm: pmOf(node), legacy: true }));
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
  const rmColour = (entry, pm) => ui.rmColour === 'type' ? `pm-mx-${WORK_KINDS.has(entry.kind) ? entry.kind : 'none'}` : `pm-mx-${pm.level || 'none'}`;
  const RM_GROUPS = {
    level: { name: 'priority level', lanes: () => [...LEVEL_LIST.map(([id, text]) => [id, text]), ['', 'No level yet']], key: (entry, pm) => pm.level || '', head: (key) => priorityIcon(key), keepEmpty: true },
    product: { name: 'product', lanes: () => [...productChoices(), ['', 'No product']], key: (entry) => (entry.products || [])[0] ? refOf(entry.products[0]) : '', head: () => '' },
    type: { name: 'type', lanes: () => [...TYPES.map(([id, , many]) => [id, many]), ['solution', 'Solutions']], key: (entry) => WORK_KINDS.has(entry.kind) ? entry.kind : 'solution', head: (key) => key === 'solution' ? '' : `<span class="pm-sq pm-sq-${key}"></span>` }
  };
  const rmGroup = () => RM_GROUPS[ui.rmGroup] || RM_GROUPS.level;
  const rmLaneOf = (entry) => rmGroup().key(entry, rmPm(entry));
  function rmLanes(list) {
    const group = rmGroup(), keys = new Set(list.map(rmLaneOf));
    let lanes = group.lanes();
    if (ui.rmGroup === 'product') {
      // Every product of the work items shown, by name, then the work items without one.
      const names = new Map(lanes.filter(([key]) => key));
      for (const entry of list) { const product = (entry.products || [])[0]; if (product && !names.has(refOf(product))) names.set(refOf(product), product.label); }
      lanes = [...[...names].sort((a, b) => String(a[1]).localeCompare(String(b[1]))), ['', 'No product']];
    }
    return lanes.filter(([key]) => (group.keepEmpty && key !== 'solution') || keys.has(key));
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
    const name = `${entry.node.label} · ${typeLabel(entry.kind)} · ${shortQuarter(q)} · ${pm.level ? label(LEVEL_LIST, pm.level) : 'no level'}`;
    return `<div class="pm-rm-card ${rmColour(entry, pm)}${flash}" data-rm-ref="${esc(entry.ref)}" data-pm-open="${esc(entry.ref)}" tabindex="0" role="button" aria-label="${esc(name)}. Drag it, or use the arrow keys, to plan it.">
      <span class="pm-rm-title">${esc(entry.node.label)}</span>
      <span class="pm-rm-foot"><span class="pm-sq pm-sq-${esc(entry.kind)}" title="${esc(typeLabel(entry.kind))}"></span>${segments(pm.effort, 'effort')}<span title="Demand: who asked + evidence">◔ ${rmDemand(entry)}</span>${due}${dates}${from}${people}</span></div>`;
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
        names += `<div class="pm-rm-row" data-rm-row="${esc(entry.ref)}"><span class="pm-sq pm-sq-${esc(entry.kind)}" title="${esc(typeLabel(entry.kind))}"></span><button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(entry.ref)}" title="${esc(entry.node.label)}">${esc(entry.node.label)}</button>${ui.rmGroup === 'level' ? '' : priorityIcon(pm.level)}</div>`;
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
    const lead = `<span class="pm-inline-field">Group by ${seg('Group by', [['level', 'Priority'], ['product', 'Product'], ['type', 'Type']], ui.rmGroup, 'data-pm-rm-group')}</span>
      <label class="pm-inline-field">Sort ${select('class="pm-sel" data-vp-native data-pm-rm-sort aria-label="Sort"', RM_SORTS, ui.rmSort)}</label>
      <span class="pm-inline-field">Colour ${seg('Colour', [['priority', 'Priority'], ['type', 'Type']], ui.rmColour === 'type' ? 'type' : 'priority', 'data-pm-rm-colour')}</span>`;
    const zoom = ui.rmView === 'timeline' ? `<span class="pm-inline-field">Zoom ${seg('Zoom', [['months', 'Months'], ['quarters', 'Quarters']], ui.rmZoom === 'quarters' ? 'quarters' : 'months', 'data-pm-rm-zoom')}</span>` : '';
    const swatch = (cls, dashed) => `<i class="pm-rm-sw ${cls}"${dashed ? ' data-dashed' : ''}></i>`;
    const colours = ui.rmColour === 'type'
      ? TYPES.map(([id, text]) => `<span>${swatch(`pm-mx-${id}`)}${esc(text)}</span>`).join('')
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
    const problems = m.ofKind('problem').map((node) => itemInfo(m, node)).filter((p) => ui.showClosed || p.state !== 'closed');
    const withGoal = problems.filter((p) => p.pm.outcome?.label);
    const missing = problems.filter((p) => !p.pm.outcome?.label && ['defined', 'solution_design', 'delivery', 'measuring'].includes(p.state));
    const measuring = withGoal.filter((p) => p.state === 'measuring');
    const goals = [...m.ofKind('okr'), ...m.ofKind('kpi')].map((node) => ({ node, problems: unique(m.around(node).filter((link) => kindOf(link.node) === 'problem').map((link) => link.node)) }))
      .filter((entry) => entry.problems.length || withGoal.some((p) => p.pm.outcome?.kpi === refOf(entry.node)));
    const goalRow = (p) => { const o = p.pm.outcome || {}; return `<tr class="pm-click" data-pm-open="${esc(p.ref)}"><td><button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(p.ref)}">${esc(p.node.label)}</button></td><td>${esc(o.label || '')}</td><td>${esc([o.baseline || '?', o.target || '?'].join(' → '))}</td><td>${esc(o.measureAt || '—')}</td><td>${stateSticker(p)}</td></tr>`; };
    const goalCard = (p) => { const o = p.pm.outcome || {}; return `<article class="pm-card pm-click" data-pm-open="${esc(p.ref)}"><div class="pm-row">${stateSticker(p)}</div><h3>${esc(p.node.label)}</h3><span class="pm-caption">${esc(o.label || '')}: ${esc([o.baseline || '?', o.target || '?'].join(' → '))}${o.measureAt ? ` · measure ${esc(o.measureAt)}` : ''}</span></article>`; };
    return head('Goals', 'How you will know each problem is solved, and the OKRs and KPIs they support', `<div class="pm-row">${seg('Show closed work items', [['closed', 'Closed']], ui.showClosed ? 'closed' : '', 'data-pm-toggle')}</div>`) +
      `<div class="pm-body">${measuring.length ? agent(`${plural(measuring.length, 'problem is', 'problems are')} at the measure step: record the indicator and the guardrails, then close and answer the requesters.`) : ''}
      ${missing.length ? `<div class="pm-card"><span class="pm-label">Goal to define · ${missing.length}</span>${missing.map((p) => `<button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(p.ref)}">${esc(p.node.label)}</button>`).join('')}</div>` : ''}
      ${withGoal.length ? `<table class="pm-table pm-wide"><thead><tr><th>Problem</th><th>Goal</th><th>Baseline → target</th><th>Measure</th><th>Step</th></tr></thead><tbody>${withGoal.map(goalRow).join('')}</tbody></table><div class="pm-narrow">${withGoal.map(goalCard).join('')}</div>` : `<p class="pm-quiet">No problem has a goal yet. A goal is written at the Define step: indicator, baseline, target, measurement dates and guardrails.</p>`}
      <p class="pm-group">OKRs and KPIs linked to problems</p>
      ${goals.length ? goals.map((entry) => `<div class="pm-line"><button type="button" class="vp-link vp-link--small pm-left" data-pm-node="${esc(entry.node.id)}">${esc(`${KIND_LABELS[kindOf(entry.node)]} · ${entry.node.label}`)}</button><span class="pm-caption">${esc(entry.problems.map((problem) => problem.label).join(', ') || 'Measured by a problem goal')}</span></div>`).join('') : '<p class="pm-quiet">None yet. Link a problem to an OKR or a KPI from its Goal tab.</p>'}
      <span class="pm-caption">The OKRs of your mission stay in My mission; they appear here only when a problem is linked to them.</span></div>`;
  }

  function createForm(m) {
    const kind = ui.createKind, draft = ui.createDraft || {};
    const choices = workflowList().filter((workflow) => fits(workflow, kind)).map((workflow) => [workflow.id, workflow.label]);
    const people = [...m.ofKind('person'), ...m.ofKind('team')].map((node) => [refOf(node), `${KIND_LABELS[kindOf(node)]} · ${node.label}`]).sort((a, b) => a[1].localeCompare(b[1]));
    const products = m.ofKind('product').map((node) => [refOf(node), node.label]);
    const titles = { problem: 'Problem statement', feature_request: 'What is asked', bug: 'What does not work', commitment: 'What is expected from you' };
    const placeholders = { problem: 'e.g. Orders are lost when the preparation zone saturates', feature_request: 'e.g. Let stores shift the promise instead of cutting the order', bug: 'e.g. Labels print twice on the second printer', commitment: 'e.g. Expose the dock API for the warehouse team' };
    return `<form class="pm-card pm-form" data-pm-form="create"><span class="pm-label">New work item</span>
      <div class="pm-fields"><label class="pm-field"><span>Type</span>${select('name="kind" data-pm-create-kind', TYPES.map(([id, text]) => [id, text]), kind)}</label>
        ${choices.length ? `<label class="pm-field"><span>Workflow</span>${select('name="workflow"', choices, choices.find(([id]) => id === ({ problem: 'full', feature_request: 'request', bug: 'bug', commitment: 'commitment' })[kind])?.[0])}</label>` : ''}</div>
      <label class="pm-field"><span>${esc(titles[kind])}</span>${input(`name="label" required maxlength="300" placeholder="${esc(placeholders[kind])}"`, draft.label || '')}</label>
      <label class="pm-field"><span>${kind === 'problem' ? 'Context (who, when, what it costs)' : 'As it was said, and the context'}</span><textarea class="vp-textarea" name="description" rows="3" maxlength="4000">${esc(draft.description || '')}</textarea></label>
      <div class="pm-fields">${kind !== 'problem' && people.length ? `<label class="pm-field"><span>${kind === 'bug' ? 'Reported by' : 'Asked by'}</span>${select('name="requester"', people, draft.requester, 'Nobody linked')}</label>` : ''}
        ${products.length ? `<label class="pm-field"><span>Product</span>${select('name="product"', products, draft.product, 'None')}</label>` : ''}
        <label class="pm-field"><span>Deadline (day or quarter)</span>${input('name="due" maxlength="10" placeholder="2027-03-31 or 2027-Q1"', draft.due || '')}</label>
        ${kind === 'bug' ? `<label class="pm-field"><span>Severity</span>${select('name="severity"', SEVERITIES, undefined, 'To assess')}</label>` : ''}</div>
      <div class="pm-row">${btn('Create', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="cancel-create"')}</div></form>`;
  }

  function nodeLine(node, extra = '') {
    const kind = kindOf(node), when = node.meta?.createdAt;
    const caption = [KIND_LABELS[kind] || kind, node.meta?.contentType && kind === 'capture' ? node.meta.contentType.replace(/_/g, ' ') : '', day(when)].filter(Boolean).join(' · ');
    const open = WORK_KINDS.has(kind) ? `data-pm-open="${esc(refOf(node))}"` : `data-pm-node="${esc(node.id)}"`;
    return `<div class="pm-line"><button type="button" class="vp-link vp-link--small pm-left" ${open}>${esc(node.label)}</button><span class="pm-caption">${esc(caption)}</span>${extra}</div>`;
  }

  function picker(kind, p) {
    const m = model();
    // Captures attach through their own entities (curation), not graph relations.
    const kinds = kind === 'evidence' ? ['insight', 'feature_request', 'bug', 'decision', 'question', 'risk'] : kind === 'solution' ? ['feature', 'project', 'initiative'] : kind === 'problem' ? ['problem']
      : kind === 'goal' ? ['okr', 'kpi'] : kind === 'requester' ? ['person', 'team'] : kind === 'context' ? (p.kind === 'problem' ? ['product', 'project', 'initiative'] : ['product', 'project', 'initiative', 'problem']) : ['discovery'];
    const linked = new Set(m.around(p.node).map((link) => link.node.id));
    const options = m.nodes.filter((node) => kinds.includes(kindOf(node)) && !linked.has(node.id) && node.id !== p.node.id && pmOf(node).state !== 'closed')
      .sort((a, b) => String(b.meta?.createdAt || '').localeCompare(String(a.meta?.createdAt || '')))
      .map((node) => [node.id, `${KIND_LABELS[kindOf(node)] || kindOf(node)} · ${node.label}`]);
    if (!options.length) return `<p class="pm-caption">Nothing to link: no free ${kind === 'evidence' ? 'insight or request' : kind === 'solution' ? 'solution or project' : kind === 'goal' ? 'OKR or KPI' : kind === 'requester' ? 'person or team' : kind === 'context' ? 'product, project or problem' : kind}.</p>`;
    return `<form class="pm-row" data-pm-form="link" data-pm-kind="${kind}">${select('name="node" class="pm-grow" aria-label="Item to link"', options, undefined)}${btn('Link', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</form>`;
  }

  function workflowChooser(p) {
    if (ui.workflows === undefined) return `<p class="pm-caption">${ui.workflowsError ? esc(ui.workflowsError) : 'Loading workflows…'}</p>`;
    const choices = workflowList().filter((workflow) => fits(workflow, p.kind, p.pm.workflow));
    return `<div class="pm-card"><span class="pm-label">Choose the workflow</span>
      <span class="pm-caption">The agent then knows which steps follow${p.kind === 'problem' ? ', for example whether a discovery comes first' : ''}.</span>
      ${choices.map((workflow) => `<article class="pm-card pm-choice"><h3>${esc(workflow.label)}</h3>${workflow.whenToUse ? `<span class="pm-caption">When: ${esc(workflow.whenToUse)}</span>` : ''}${canvasHtml(workflow, { key: `choose:${workflow.id}`, height: 240 })}<div class="pm-row">${btn('Use this workflow', 'secondary', `data-pm-use-workflow="${esc(workflow.id)}"`)}</div></article>`).join('') || '<span class="pm-quiet">No workflow applies to this type yet. Create one in Workflows.</span>'}
      <span class="pm-caption">Not the right type? Change it under Decisions below. Not yours to handle?</span><div class="pm-row">${btn('Not my work', 'tertiary', `data-pm-dismiss="${esc(p.ref)}"`)}</div></div>`;
  }

  /** The discovery a problem in discovery follows: one still running, else a concluded one with an outcome. */
  function discoveryOf(p) {
    const list = p.discoveries.map((node) => ({ node, meta: node.meta?.discovery || { phase: 'framing' } }));
    return list.find((d) => d.meta.phase !== 'concluded') || list.find((d) => d.meta.outcome) || list[0];
  }

  function discoveryCard(discovery) {
    const meta = discovery.meta?.discovery || { phase: 'framing' }, ref = refOf(discovery);
    const hypotheses = Array.isArray(meta.hypotheses) ? meta.hypotheses : [];
    return `<article class="pm-card"><div class="pm-row">${sticker(label(DISCOVERY_PHASES, meta.phase) || 'Framing', 'info')}${meta.outcome ? sticker(label(OUTCOMES, meta.outcome), 'positive') : ''}</div>${nodeLine(discovery)}
      <div class="pm-fields"><label class="pm-field"><span>Phase</span>${select(`data-pm-discovery="${esc(ref)}" data-pm-dfield="phase"`, DISCOVERY_PHASES, meta.phase)}</label>
        ${meta.phase === 'concluded' ? `<label class="pm-field"><span>Conclusion</span>${select(`data-pm-discovery="${esc(ref)}" data-pm-dfield="outcome"`, OUTCOMES, meta.outcome, 'Choose…')}</label>` : ''}
        <label class="pm-field"><span>Decision date</span>${input(`type="date" data-pm-discovery="${esc(ref)}" data-pm-dfield="targetEndAt"`, String(meta.targetEndAt || '').slice(0, 10))}</label></div>
      <span class="pm-label">Hypotheses about the problem</span>
      ${hypotheses.length ? hypotheses.map((h, index) => `<div class="pm-row"><span class="pm-grow">${esc(h.statement)}</span>${select(`data-pm-hypothesis="${esc(ref)}:${index}" aria-label="Status"`, HYPOTHESIS_STATUSES, h.status)}${btn('Remove', 'tertiary', `data-pm-hypothesis-remove="${esc(ref)}:${index}"`)}</div>`).join('') : '<span class="pm-quiet">None yet. Write what you believe about the problem (who, how often, what it costs), never about a solution.</span>'}
      <form class="pm-row" data-pm-form="hypothesis" data-pm-ref="${esc(ref)}"><div class="vp-input-container pm-grow"><input class="vp-input vp-input--small" name="statement" maxlength="500" placeholder="e.g. Store pickers lose 10 minutes per order at peak"></div>${btn('Add', 'secondary', 'type="submit"')}</form></article>`;
  }

  const setAttr = (change, ref) => `data-pm-set="${esc(JSON.stringify(change))}"${ref ? ` data-pm-ref="${esc(ref)}"` : ''}`;
  const quarterChips = (p) => { const q = plannedQuarter(p.pm); return [...quarterChoices(), 'later'].map((id) => chip(id === currentQuarter() ? `${quarterName(id)} · now` : quarterName(id), q === id, setAttr({ quarter: id }))).join('') + chip('Not planned', !q, setAttr({ quarter: null })); };
  const levelChips = (p) => LEVEL_LIST.map(([id, text]) => chip(text, p.pm.level === id, setAttr({ level: id }))).join('');
  function dueControl(p) {
    const due = p.pm.due || '', exact = /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : '';
    return `<div class="pm-row"><div class="vp-input-container"><input class="vp-input vp-input--small" type="date" data-pm-due-date value="${esc(exact)}" aria-label="Deadline day"></div><span class="pm-caption">or a quarter</span>${quarterChoices().map((id) => chip(quarterName(id), due === id, setAttr({ due: id }))).join('')}${due ? btn('Clear', 'tertiary', setAttr({ due: null })) : ''}</div>`;
  }
  const openFold = (fold, text, extra = '') => btn(text, 'secondary', `data-pm-open-fold="${fold}"${extra}`);

  /** What to do for one criterion of the current step, right there. Met criteria show what is set. */
  function criterionControl(m, p, criterion, check) {
    const met = criterion.met === true;
    switch (check) {
      case 'requester_linked': return met ? `<span class="pm-caption">${esc(p.requesters.map((r) => r.label).join(', '))}</span>` : ui.picker === 'requester' ? picker('requester', p) : btn(p.kind === 'bug' ? 'Add a reporter' : 'Add who asked', 'secondary', 'data-pm-picker="requester"');
      case 'due_set': return met ? `<span class="pm-caption">${esc(dueText(p.pm.due))} ${btn('Change', 'tertiary', 'data-pm-open-fold="planning"')}</span>` : dueControl(p);
      case 'severity_set': return `<div class="pm-row">${SEVERITIES.map(([id, text]) => chip(text, p.pm.severity === id, setAttr({ severity: id }))).join('')}</div>`;
      case 'horizon': return `<div class="pm-row">${quarterChips(p)}</div>`;
      case 'level_set': return `<div class="pm-row">${levelChips(p)}</div>`;
      case 'value_effort': return `<div class="pm-row"><label class="pm-inline-field">Value ${select('data-pm-field="value"', LEVELS, p.pm.value, 'To assess')}</label><label class="pm-inline-field">Effort ${select('data-pm-field="effort"', LEVELS, p.pm.effort, 'To assess')}</label></div>`;
      case 'statement': return met ? '' : btn('Write it', 'secondary', 'data-pm-picker="describe"');
      case 'evidence': return openFold('evidence', 'Link evidence', ' data-pm-then-picker="evidence"');
      case 'discovery_linked': case 'hypotheses_written': case 'discovery_concluded': return met ? '' : openFold('discovery', 'Open the discovery');
      case 'outcome_indicator': case 'outcome_target': case 'outcome_guardrails': case 'outcome_measure_at': return met ? '' : openFold('goal', 'Write the goal');
      case 'solution_linked': return met ? '' : openFold('solutions', 'Link the chosen solution', ' data-pm-then-picker="solution"');
      case 'route_chosen': return requestRoute(m, p);
      case 'routed_to_problem': case 'problem_closed': return p.problems.length ? `<span class="pm-caption">${p.problems.map((problem) => `<button type="button" class="vp-link vp-link--small" data-pm-open="${esc(refOf(problem))}">${esc(problem.label)}</button> (${esc(label(STATES, pmOf(problem).state) || 'To qualify')})`).join(', ')}</span>` : '';
      case 'requester_answered': return requestAnswer(p);
      default: return '';
    }
  }

  function requestRoute(m, p) {
    const problemsList = m.ofKind('problem').filter((node) => pmOf(node).state !== 'closed' && !p.problems.some((problem) => problem.id === node.id)).map((node) => [refOf(node), node.label]);
    return `<div class="pm-row">${ROUTES.map(([id, text]) => chip(text, p.pm.route === id, setAttr({ route: id }))).join('')}</div>
      ${(p.pm.route === 'problem' || !p.pm.route) && problemsList.length ? `<div class="pm-row"><label class="pm-inline-field">Attach to ${select(`data-pm-attach="${esc(p.ref)}"`, problemsList, undefined, 'Choose a problem…')}</label>${p.problems.length ? '' : btn('Start a new problem from it', 'tertiary', `data-pm-promote="${esc(p.ref)}"`)}</div>` : ''}`;
  }
  function requestAnswer(p) {
    const answer = p.pm.answer;
    return `<div class="pm-row">${ANSWERS.filter(([id]) => ANSWERED.has(id)).map(([id, text]) => chip(text.replace('Answered · ', ''), answer === id, setAttr({ answer: id }))).join('')}</div>`;
  }

  /** The current node: what to do now (a step's criteria, a decision's answers, a wait), then the move. */
  function nowCard(m, p) {
    if (!p.pm.workflow || !p.workflow) {
      return `<section class="pm-now" aria-label="What to do now"><div class="pm-now-top"><div><div class="pm-caption">${p.pm.workflow ? `The workflow ${esc(p.pm.workflow)} no longer exists` : 'Not taken on yet'}</div><div class="pm-step-name">Choose how to handle it</div></div></div>
        <p class="pm-quiet">Pick the workflow it follows: the steps, the decisions, what you check and what the agent does. Not the right type? Change it from ⋯. Not yours?</p>
        <div class="pm-row">${btn('Not my work', 'tertiary', `data-pm-dismiss="${esc(p.ref)}"`)}${btn('✦ Ask the agent to triage it', 'tertiary', 'data-pm-action="ask-agent"')}</div>
        ${workflowChooser(p)}</section>`;
    }
    const node = p.step, trail = trailOf(p), moves = movesOf(p);
    const back = trail.length ? p.workflow.nodes.find((candidate) => candidate.id === trail[trail.length - 1]) : undefined;
    if (p.state === 'closed') {
      const reopen = back && back.type !== 'end' ? back : node.type === 'end' ? firstNode(p.workflow) : node;
      return `<section class="pm-now pm-now--closed"><div class="pm-step-name">Closed · ${esc(label(CLOSURES, p.pm.closure) || 'done')}</div>${node.type === 'end' ? `<p class="pm-purpose">${esc(node.label)}</p>` : ''}<div class="pm-row">${btn(`Reopen at ${reopen.label}`, 'secondary', `data-pm-step="${esc(reopen.id)}"`)}</div></section>`;
    }
    const routeAnswers = moves.some((move) => move.when?.startsWith('route_'));
    const kindText = node.type === 'decision' ? (moves.some((move) => move.yourCall) || routeAnswers ? 'Decision · you decide' : 'Decision · taken from the data') : node.type === 'wait' ? 'Waiting' : label(ACTORS, node.actor);
    const path = trail.slice(-3).map((id) => p.workflow.nodes.find((candidate) => candidate.id === id)?.label).filter(Boolean);
    const criteria = (node.criteria || []).map((criterion) => {
      const check = checkOf(criterion.check);
      const ticked = (p.pm.ticks?.[node.id] || []).includes(criterion.label);
      return { label: criterion.label || (check && check[1]) || '', check: criterion.check, met: check ? check[2](snapshotOf(p)) : ticked ? true : null, judged: !check };
    });
    const left = criteria.filter((criterion) => criterion.met !== true).length;
    const rows = criteria.map((criterion) => {
      const tick = criterion.judged
        ? `<input type="checkbox" class="pm-tick-box" data-pm-tick="${esc(criterion.label)}"${criterion.met ? ' checked' : ''} aria-label="${esc(criterion.label)}: done">`
        : `<span class="pm-tick${criterion.met ? ' pm-tick--ok' : ''}" aria-hidden="true">${criterion.met ? '✓' : ''}</span>`;
      return `<div class="pm-todo"><span>${tick}</span><div class="pm-todo-body"><span class="pm-todo-label">${esc(criterion.label)}${criterion.judged ? ' <span class="pm-caption">· your call</span>' : ''}</span>${criterionControl(m, p, criterion, criterion.check)}</div></div>`;
    }).join('');
    let discoveryNote = '';
    if (node.state === 'discovery' && node.type === 'step') {
      const d = discoveryOf(p);
      if (d && d.meta.phase === 'concluded' && DISCOVERY_NEXT[d.meta.outcome]) discoveryNote = agent(`${esc(d.node.label)}: ${esc(label(OUTCOMES, d.meta.outcome) || d.meta.outcome)}. ${esc(DISCOVERY_NEXT[d.meta.outcome][0])}`);
    }
    let answers = '', move = '';
    if (node.type === 'decision') {
      answers = `<div class="pm-todo-title">${routeAnswers || moves.some((candidate) => candidate.yourCall) ? 'Your answer' : 'The answer the data gives'}</div><div class="pm-answers">${moves.map((candidate) => {
        const then = `then ${esc(candidate.to.label)}${candidate.to.type === 'end' ? ' (closes it)' : ''}`;
        if (candidate.when && !candidate.when.startsWith('route_')) {
          return `<div class="pm-answer${candidate.met ? ' pm-answer--met' : ''}">${candidate.met ? btn(candidate.label, '', `data-pm-step="${esc(candidate.to.id)}"`) : `<span class="pm-answer-off">${esc(candidate.label)}</span>`}<span class="pm-caption">${candidate.met ? 'This is what the data says' : `When ${esc(conditionLabel(candidate.when).toLowerCase())}`} · ${then}</span></div>`;
        }
        const change = candidate.when ? { route: candidate.when.slice('route_'.length), step: candidate.to.id } : { step: candidate.to.id };
        return `<div class="pm-answer">${btn(candidate.label, candidate.met ? '' : 'secondary', setAttr(change))}<span class="pm-caption">${then}</span></div>`;
      }).join('')}</div>`;
    } else if (moves[0]) {
      const next = moves[0], waiting = node.type === 'wait' && next.when && !next.met;
      move = btn(next.to.type === 'end' ? `Finish: ${next.to.label}` : `Move to ${next.to.label} →`, waiting ? 'secondary' : '', `data-pm-step="${esc(next.to.id)}"`);
    } else move = btn('Close as solved', '', 'data-pm-close="solved"');
    const waitNote = node.type === 'wait' && moves[0]?.when ? `<p class="pm-caption">${moves[0].met ? `Ready: ${esc(conditionLabel(moves[0].when).toLowerCase())}.` : `Moves on when ${esc(conditionLabel(moves[0].when).toLowerCase())}. You can move on earlier.`}</p>` : '';
    const leftText = node.type === 'decision' ? 'Choose an answer' : left ? `${plural(left, 'thing', 'things')} left · you can still move on` : 'Everything is set';
    return `<section class="pm-now" aria-label="What to do now">
      <div class="pm-now-top"><div><div class="pm-caption">${esc(p.workflow.label)} · ${esc(kindText)}</div><div class="pm-step-name">${esc(node.label)}</div></div>${path.length ? `<div class="pm-path" title="The path taken">${path.map((name) => `<span>${esc(name)}</span>`).join('<i>→</i>')}<i>→</i><b>${esc(node.label)}</b></div>` : ''}</div>
      ${node.description ? `<p class="pm-purpose">${esc(node.description)}</p>` : ''}
      ${criteria.length ? `<div class="pm-todo-title">To move on</div><div class="pm-todos">${rows}</div>` : ''}
      ${discoveryNote}${waitNote}${answers}
      ${ui.picker === 'describe' ? describeForm(p) : ''}
      <div class="pm-now-actions">${move}${btn('✦ Ask the agent to prepare this step', 'tertiary', 'data-pm-action="ask-agent"')}${back && back.type !== 'end' ? btn(`Back to ${back.label}`, 'tertiary', `data-pm-step="${esc(back.id)}"`) : ''}<span class="pm-caption pm-push">${esc(leftText)}</span></div>
      ${node.agentInstructions ? `<details class="pm-agent-does"><summary>What the agent does here</summary><p>${esc(node.agentInstructions)}</p>${openWorkflows || settingsMode ? `<button type="button" class="vp-link vp-link--small" data-pm-edit-workflow="${esc(p.workflow.id)}">Edit it in Settings → Product workflows</button>` : ''}</details>` : ''}
    </section>`;
  }

  function describeForm(p) {
    return `<form class="pm-form" data-pm-form="describe"><label class="pm-field"><span>${p.kind === 'problem' ? 'Context: who, when, what it costs' : p.kind === 'commitment' ? 'What is expected from you, and the dependency' : 'As it was said, and the context'}</span><textarea class="vp-textarea" name="description" rows="4" maxlength="4000">${esc(p.node.meta?.description || '')}</textarea></label><div class="pm-row">${btn('Save', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</div></form>`;
  }

  /** A direct link of the item, with a button that removes it. */
  function linkRow(p, link, kindText) {
    const source = link.out ? p.ref : refOf(link.node), target = link.out ? refOf(link.node) : p.ref;
    const open = WORK_KINDS.has(kindOf(link.node)) ? `data-pm-open="${esc(refOf(link.node))}"` : `data-pm-node="${esc(link.node.id)}"`;
    return `<div class="pm-link-row"><span class="pm-caption">${esc(kindText || KIND_LABELS[kindOf(link.node)] || kindOf(link.node))}</span><button type="button" class="vp-link vp-link--small pm-left" ${open}>${esc(link.node.label)}</button><span class="pm-caption">${esc(String(link.predicate || '').replace(/_/g, ' '))}</span><button type="button" class="pm-x" data-pm-unlink="${esc(JSON.stringify({ source, target, type: link.predicate }))}" aria-label="Remove the link to ${esc(link.node.label)}">×</button></div>`;
  }

  function linksSection(m, p) {
    const asked = p.links.filter((link) => ['person', 'team'].includes(kindOf(link.node)) && ['requested_by', 'reported_by'].includes(link.predicate));
    const viaRequests = p.requesters.filter((person) => !asked.some((link) => link.node.id === person.id));
    const contextKinds = p.kind === 'problem' ? ['product', 'project', 'initiative', 'okr', 'kpi'] : ['product', 'project', 'initiative', 'problem', 'commitment', 'bug', 'feature_request', 'feature'];
    const linked = p.links.filter((link) => contextKinds.includes(kindOf(link.node)) && !(p.kind === 'problem' && link.predicate === 'informs'));
    const askedName = p.kind === 'bug' ? 'Reported by' : 'Asked by';
    return `<section class="pm-section"><h2>People and links</h2><div class="pm-links">
      ${asked.map((link) => linkRow(p, link, askedName)).join('')}${viaRequests.map((person) => `<div class="pm-link-row"><span class="pm-caption">${askedName}</span>${nodeLine(person)}<span class="pm-caption">through a request</span><span></span></div>`).join('')}
      ${asked.length || viaRequests.length ? '' : `<div class="pm-link-row"><span class="pm-caption">${askedName}</span><span class="pm-quiet">Nobody yet</span><span></span><span></span></div>`}
      ${linked.map((link) => linkRow(p, link)).join('')}</div>
      <div class="pm-row">${ui.picker === 'requester' ? '' : btn(p.kind === 'bug' ? '+ Add a reporter' : '+ Add who asked', 'tertiary', 'data-pm-picker="requester"')}${ui.picker === 'context' ? '' : btn(p.kind === 'problem' ? '+ Link a product, project or goal' : '+ Link a product, project or problem', 'tertiary', 'data-pm-picker="context"')}${p.kind !== 'problem' && !p.problems.length && p.kind !== 'feature_request' ? btn('Start a problem from it', 'tertiary', `data-pm-promote="${esc(p.ref)}"`) : ''}</div>
      ${ui.picker === 'requester' ? picker('requester', p) : ''}${ui.picker === 'context' ? picker('context', p) : ''}</section>`;
  }

  const fold = (id, title, count, body) => `<details class="pm-fold" data-pm-fold="${id}"${ui.folds.has(id) ? ' open' : ''}><summary>${esc(title)}${count !== undefined && count !== '' ? ` <span class="pm-caption">${esc(String(count))}</span>` : ''}</summary><div class="pm-fold-body">${body}</div></details>`;

  function detailScreen(m) {
    const node = m.byRef.get(ui.current);
    if (!node || !WORK_KINDS.has(kindOf(node))) { ui.current = undefined; return screen(m); }
    const p = itemInfo(m, node), o = p.pm.outcome || {}, tasks = p.row?.tasks || [];
    const products = p.products.map((product) => product.label);
    const concerns = (p.row?.otherProducts || []).map((product) => product.label);
    const meta = [typeSticker(p.kind), levelSticker(p.pm.level), quarterSticker(p.pm), p.pm.due ? `<span class="pm-caption">Due ${esc(dueText(p.pm.due))}</span>` : '', p.row?.plannedAfterDue ? sticker('Planned after its deadline', 'negative') : '', p.pm.tracked === false ? sticker('Not my work', 'quiet') : '', products.length ? `<span class="pm-caption">${esc(products.join(', '))}</span>` : '', concerns.length ? `<span class="pm-caption">Also concerns ${esc(concerns.join(', '))}</span>` : ''].filter(Boolean).join('');
    const menu = `<details class="pm-menu"><summary class="vp-icon-button vp-icon-button--small vp-icon-button--tertiary" aria-label="More actions">⋯</summary><div class="pm-menu-list">
      <button type="button" data-pm-picker="type">Change type…</button>
      <button type="button" data-pm-node="${esc(node.id)}">Open the memory card</button>
      ${p.pm.tracked === false ? `<button type="button" data-pm-retake="${esc(p.ref)}">Take it on again</button>` : `<button type="button" data-pm-dismiss="${esc(p.ref)}">Not my work</button>`}
      ${p.state === 'closed' ? '' : '<button type="button" data-pm-picker="close">Close…</button>'}</div></details>`;
    const headerForms = ui.picker === 'type'
      ? `<div class="pm-row"><label class="pm-inline-field">Type ${select('data-pm-retype aria-label="Type"', TYPES.map(([id, text]) => [id, text]), p.kind)}</label>${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}<span class="pm-caption">Links, captures, tasks and page follow; it restarts at the first step of that type's workflow.</span></div>`
      : ui.picker === 'close' ? `<div class="pm-row"><label class="pm-inline-field">Close as ${select('data-pm-closure aria-label="Closure"', CLOSURES, undefined, 'Choose…')}</label>${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</div>` : '';
    const sortedEvidence = [...p.evidence].sort((a, b) => String(a.meta?.createdAt || '').localeCompare(String(b.meta?.createdAt || '')));
    const evidence = `${sortedEvidence.length ? sortedEvidence.map((item) => `<div class="pm-tl"><span class="pm-d">${esc(day(item.meta?.createdAt))}</span><span class="pm-tl-line"></span><div class="pm-tl-c"><span class="pm-label">${esc(KIND_LABELS[kindOf(item)] || kindOf(item))}</span><button type="button" class="vp-link vp-link--small pm-left" ${WORK_KINDS.has(kindOf(item)) ? `data-pm-open="${esc(refOf(item))}"` : `data-pm-node="${esc(item.id)}"`}>${esc(item.label)}</button></div></div>`).join('') : '<p class="pm-quiet">Meeting notes and documents the agent links to this item appear here, by date.</p>'}
      <div class="pm-row">${ui.picker === 'evidence' ? '' : btn('Link evidence', 'tertiary', 'data-pm-picker="evidence"')}</div>${ui.picker === 'evidence' ? picker('evidence', p) : ''}`;
    const discovery = `${p.discoveries.map(discoveryCard).join('')}
      ${ui.picker === 'new-discovery' ? `<form class="pm-card pm-form" data-pm-form="discovery"><label class="pm-field"><span>Discovery name</span>${input('name="label" required maxlength="300"', `Discovery: ${p.node.label}`.slice(0, 300))}</label><div class="pm-row">${btn('Create', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</div></form>` : ''}
      <div class="pm-row">${ui.picker === 'new-discovery' ? '' : btn('Create a discovery', p.discoveries.length ? 'tertiary' : 'secondary', 'data-pm-picker="new-discovery"')}${ui.picker === 'discovery' ? '' : btn('Link an existing one', 'tertiary', 'data-pm-picker="discovery"')}</div>${ui.picker === 'discovery' ? picker('discovery', p) : ''}
      <p class="pm-caption">A discovery validates the problem itself: who has it and how many, how often and what it costs, how they cope today, why now, which result would prove it solved. Hypotheses first, then methods and a decision date two to six weeks ahead.</p>`;
    const solutions = `${p.solutions.length ? p.solutions.map((solution) => nodeLine(solution, pmOf(solution).why ? `<span class="pm-caption">Why: ${esc(pmOf(solution).why)}</span>` : '')).join('') : '<p class="pm-quiet">The solution is designed in BMAD from this problem; link it here once chosen. Ideas can be linked as options before.</p>'}
      <div class="pm-row">${ui.picker === 'solution' ? '' : btn('Link a solution or an idea', 'tertiary', 'data-pm-picker="solution"')}</div>${ui.picker === 'solution' ? picker('solution', p) : ''}`;
    const kpis = m.ofKind('kpi').map((kpi) => [refOf(kpi), kpi.label]);
    const goal = `<form class="pm-form" data-pm-form="outcome">
      <label class="pm-field"><span>Indicator</span>${input('name="label" maxlength="500" placeholder="e.g. Share of orders cut because of saturation"', o.label || '')}</label>
      ${kpis.length ? `<label class="pm-field"><span>Tracked KPI</span>${select('name="kpi"', kpis, o.kpi, 'None')}</label>` : ''}
      <div class="pm-fields"><label class="pm-field"><span>Baseline</span>${input('name="baseline" maxlength="200" placeholder="to measure"', o.baseline || '')}</label>
      <label class="pm-field"><span>Target</span>${input('name="target" maxlength="200"', o.target || '')}</label>
      <label class="pm-field"><span>Measurements</span>${input('name="measureAt" maxlength="200" placeholder="D+30, D+90 after release"', o.measureAt || '')}</label></div>
      <label class="pm-field"><span>Guardrails (one per line)</span><textarea class="vp-textarea" name="guardrails" rows="3">${esc((o.guardrails || []).join('\n'))}</textarea></label>
      <div class="pm-row">${btn('Save the goal', '', 'type="submit"')}</div></form>`;
    const taskList = tasks.length ? tasks.map((task) => `<div class="pm-line"><button type="button" class="vp-link vp-link--small pm-left" data-pm-task="${esc(task.id)}">${esc(task.title)}</button><span class="pm-caption">${esc([task.status, task.deadline ? `due ${day(task.deadline)}` : '', task.nextAction || ''].filter(Boolean).join(' · '))}</span></div>`).join('') : '<p class="pm-quiet">Personal actions attached to this item (prepare a meeting, chase someone) appear here.</p>';
    const planning = `<section class="pm-section"><h2>Planning</h2>
      <div class="pm-prow"><span class="pm-caption">Quarter</span><div class="pm-row">${quarterChips(p)}</div></div>
      <div class="pm-prow"><span class="pm-caption">Priority level</span><div class="pm-row">${levelChips(p)}${p.pm.level ? chip('No level', false, setAttr({ level: null })) : ''}</div></div>
      <div class="pm-prow"><span class="pm-caption">Their deadline</span>${dueControl(p)}</div>
      ${p.kind === 'bug' ? `<div class="pm-prow"><span class="pm-caption">Severity</span><div class="pm-row">${SEVERITIES.map(([id, text]) => chip(text, p.pm.severity === id, setAttr({ severity: id }))).join('')}</div></div>` : ''}
      <div class="pm-prow"><span class="pm-caption">Value · effort</span><div class="pm-row"><label class="pm-inline-field">Value ${select('data-pm-field="value"', LEVELS, p.pm.value, 'To assess')}</label><label class="pm-inline-field">Effort ${select('data-pm-field="effort"', LEVELS, p.pm.effort, 'To assess')}</label></div></div>
      ${p.workflow ? '' : `<div class="pm-prow"><span class="pm-caption">State</span>${select('data-pm-field="state"', STATES, p.state)}</div>`}</section>`;
    const contextTitle = p.kind === 'problem' ? 'Context' : p.kind === 'commitment' ? 'What is expected' : 'As it was said';
    return `<header class="pm-head pm-item-head"><button type="button" class="vp-link vp-link--small pm-left" data-pm-action="back">${icon('arrow-left')} ${esc(label(VIEWS, ui.view) || 'Back')}</button>
        <div class="pm-title-row"><h1>${esc(node.label)}</h1>${menu}</div>
        <div class="pm-row">${meta}</div>${headerForms}</header>
      <div class="pm-body">${nowCard(m, p)}
        <section class="pm-section"><h2>${contextTitle}</h2>${node.meta?.description ? `<p class="pm-said">${esc(node.meta.description)}</p>` : '<p class="pm-quiet">Nothing written yet.</p>'}
          ${p.pm.why ? `<p class="pm-caption">Why: ${esc(p.pm.why)}</p>` : ''}
          <div class="pm-row">${ui.picker === 'describe' ? '' : btn('Edit', 'tertiary', 'data-pm-picker="describe"')}${btn(p.pm.why ? 'Edit the why' : 'Write the why', 'tertiary', `data-pm-why="${esc(p.ref)}"`)}</div>${ui.picker === 'why:' + p.ref ? whyForm(p.ref, p.pm.why) : ''}</section>
        ${planning}
        ${linksSection(m, p)}
        <div class="pm-folds">
          ${fold('evidence', 'Evidence', p.evidence.length || 'none yet', evidence)}
          ${p.kind === 'problem' ? fold('discovery', 'Discovery', p.discoveries.length ? label(DISCOVERY_PHASES, discoveryOf(p)?.meta.phase) : 'none', discovery) : ''}
          ${p.kind === 'problem' ? fold('solutions', 'Solutions', p.solutions.length || 'none yet', solutions) : ''}
          ${p.kind === 'problem' ? fold('goal', 'Goal', o.label || 'to define', goal) : ''}
          ${fold('tasks', 'Tasks', tasks.length || 'none', taskList)}
          ${p.workflow ? fold('workflow', 'Whole workflow', p.workflow.label, `${canvasHtml(p.workflow, { key: `item:${p.ref}`, current: p.state === 'closed' ? undefined : p.step.id, trail: trailOf(p), height: 460 })}<div class="pm-row">${btn('Edit this workflow', 'tertiary', `data-pm-edit-workflow="${esc(p.workflow.id)}"`)}</div>`) : ''}
        </div></div>`;
  }

  function whyForm(ref, why) {
    return `<form class="pm-form" data-pm-form="why" data-pm-ref="${esc(ref)}"><label class="pm-field"><span>Why (one sentence: the problem or need it answers)</span><textarea class="vp-textarea" name="why" rows="2" maxlength="2000">${esc(why || '')}</textarea></label><div class="pm-row">${btn('Save', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</div></form>`;
  }

  // Canvas: a workflow drawn as a graph. Geometry is computed (not measured), so wires
  // follow the nodes exactly, in the page and in tests.
  const CV = { W: 210, H: 56, ROW: 24, COL: 270, LINE: 150 };
  const NODE_GLYPHS = { start: '▶', decision: '?', wait: '⏸', end: '■' };
  const nodeHeight = (node) => node.type === 'decision' ? CV.H + 9 + (node.outputs || []).length * CV.ROW : CV.H;
  const portIn = (node) => ({ x: node.x, y: node.y + CV.H / 2 });
  function portOut(node, output) {
    if (node.type !== 'decision') return { x: node.x + CV.W, y: node.y + CV.H / 2 };
    const index = Math.max(0, (node.outputs || []).findIndex((candidate) => candidate.id === output));
    return { x: node.x + CV.W, y: node.y + CV.H + 5 + index * CV.ROW + CV.ROW / 2 };
  }
  function curve(a, b) {
    if (b.x < a.x + 30) { // A loop back: go around below both nodes.
      const drop = Math.max(a.y, b.y) + 110;
      return `M${a.x},${a.y} C${a.x + 80},${a.y} ${a.x + 80},${drop} ${a.x - 20},${drop} L${b.x + 20},${drop} C${b.x - 80},${drop} ${b.x - 80},${b.y} ${b.x},${b.y}`;
    }
    const dx = Math.max(50, (b.x - a.x) / 2);
    return `M${a.x},${a.y} C${a.x + dx},${a.y} ${b.x - dx},${b.y} ${b.x},${b.y}`;
  }
  // A request's route is set by the user: only other conditions are decided by the data.
  const byData = (output) => Boolean(output.when) && !String(output.when).startsWith('route_');
  const nodeSub = (node) => node.type === 'start' ? 'Start' : node.type === 'decision' ? ((node.outputs || []).some(byData) ? 'Decided from the data' : 'You decide')
    : node.type === 'wait' ? (node.until ? `Until ${conditionLabel(node.until).toLowerCase()}` : 'Wait') : node.type === 'end' ? `Closes as ${(label(CLOSURES, node.closure) || 'solved').toLowerCase()}` : label(ACTORS, node.actor);

  function wiresSvg(workflow, opts = {}) {
    const byId = new Map(workflow.nodes.map((node) => [node.id, node]));
    // The path taken: consecutive nodes of the trail, then the current node.
    const walked = new Set();
    const route = [...(opts.trail || []), opts.current].filter(Boolean);
    for (let index = 1; index < route.length; index += 1) walked.add(`${route[index - 1]}>${route[index]}`);
    const paths = workflow.edges.map((edge, index) => {
      const from = byId.get(edge.from), to = byId.get(edge.to);
      if (!from || !to) return '';
      const d = curve(portOut(from, edge.output), portIn(to));
      const cls = ['pm-cv-wire', opts.selected === `edge:${index}` ? 'pm-cv-wire--selected' : '', walked.has(`${edge.from}>${edge.to}`) ? 'pm-cv-wire--walked' : ''].join(' ');
      return `<path class="pm-cv-hit" data-cv-edge="${index}" d="${d}"/><path class="${cls}" d="${d}" marker-end="url(#pm-cv-arrow)"/>`;
    }).join('');
    return `<defs><marker id="pm-cv-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="pm-cv-arrow"/></marker></defs>${paths}${opts.ghost ? `<path class="pm-cv-wire pm-cv-wire--ghost" d="${curve(opts.ghost.a, opts.ghost.b)}"/>` : ''}`;
  }

  function cvNode(node, opts) {
    const cls = ['pm-cv-node', `pm-cv-${node.type}`, node.type === 'step' ? `pm-actor-${node.actor}` : '', opts.selected === node.id ? 'pm-cv-selected' : '', opts.current === node.id ? 'pm-cv-current' : '', (opts.trail || []).includes(node.id) ? 'pm-cv-done' : ''].filter(Boolean).join(' ');
    const glyph = node.type === 'step' ? icon(ACTOR_ICONS[node.actor]) || '•' : `<span>${NODE_GLYPHS[node.type]}</span>`;
    const outs = node.type === 'decision'
      ? `<div class="pm-cv-outs">${(node.outputs || []).map((output) => `<div class="pm-cv-out">${byData(output) ? '<i>auto</i>' : ''}<span>${esc(output.label)}</span><b class="pm-cv-port pm-cv-port-out" data-cv-port="${esc(node.id)}|${esc(output.id)}"></b></div>`).join('')}</div>`
      : node.type !== 'end' ? `<b class="pm-cv-port pm-cv-port-out pm-cv-port-single" data-cv-port="${esc(node.id)}|next"></b>` : '';
    return `<div class="${cls}" data-cv-node="${esc(node.id)}" style="left:${node.x}px;top:${node.y}px">${opts.current === node.id ? '<span class="pm-cv-badge">Now</span>' : ''}${node.type !== 'start' ? '<b class="pm-cv-port pm-cv-port-in"></b>' : ''}<div class="pm-cv-head"><span class="pm-cv-ico">${glyph}</span><span class="pm-cv-txt"><span class="pm-cv-t">${esc(node.label)}</span><span class="pm-cv-o">${esc(nodeSub(node))}</span></span></div>${outs}</div>`;
  }

  /** A workflow canvas; editable in Settings, read-only on a card and in the workflow choice. */
  function canvasHtml(workflow, opts) {
    ui.canvases[opts.key] = workflow;
    const tools = `<div class="pm-cv-tools">${btn('Fit', 'tertiary', `data-cv-tool="fit" data-cv-key="${esc(opts.key)}"`)}${btn('−', 'tertiary', `data-cv-tool="out" data-cv-key="${esc(opts.key)}" aria-label="Zoom out"`)}${btn('+', 'tertiary', `data-cv-tool="in" data-cv-key="${esc(opts.key)}" aria-label="Zoom in"`)}${opts.editable ? btn('Tidy up', 'tertiary', `data-cv-tool="tidy" data-cv-key="${esc(opts.key)}"`) : ''}</div>`;
    const palette = opts.editable ? `<div class="pm-cv-palette"><span class="pm-label">Add</span>${[['step', 'Step'], ['decision', 'Decision'], ['wait', 'Wait'], ['end', 'End']].map(([type, text]) => `<button type="button" class="vp-button vp-button--small vp-button--tertiary pm-cv-add pm-cv-add-${type}" data-cv-add="${type}"><span class="pm-cv-dot" aria-hidden="true"></span>${text}</button>`).join('')}</div>` : '';
    return `<div class="pm-cv${opts.editable ? ' pm-cv--edit' : ''}" data-pm-canvas="${esc(opts.key)}" style="height:${opts.height || 560}px" aria-label="${esc(workflow.label)} workflow"><div class="pm-cv-world" data-cv-world><svg class="pm-cv-wires" data-cv-wires>${wiresSvg(workflow, opts)}</svg>${workflow.nodes.map((node) => cvNode(node, opts)).join('')}</div>${palette}${tools}</div>`;
  }

  function fitView(workflow, element) {
    const width = element?.clientWidth || 900, height = element?.clientHeight || 500;
    const xs = workflow.nodes.map((node) => node.x), ys = workflow.nodes.map((node) => node.y);
    const minX = Math.min(...xs) - 30, maxX = Math.max(...xs) + CV.W + 30, minY = Math.min(...ys) - 30, maxY = Math.max(...workflow.nodes.map((node) => node.y + nodeHeight(node))) + 130;
    const z = Math.min(1, width / (maxX - minX), height / (maxY - minY));
    // A wide graph stays readable: start at its beginning and pan to see the rest.
    if (z < 0.55) return { z: 0.55, x: 140 - minX * 0.55, y: (height - (maxY - minY) * 0.55) / 2 - minY * 0.55 };
    return { z, x: (width - (maxX - minX) * z) / 2 - minX * z, y: (height - (maxY - minY) * z) / 2 - minY * z };
  }
  function applyView(element) {
    const key = element.dataset.pmCanvas, workflow = ui.canvases[key];
    if (!workflow) return;
    const view = ui.views[key] || (ui.views[key] = fitView(workflow, element));
    const world = element.querySelector('[data-cv-world]');
    if (world) world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`;
    element.style.backgroundPosition = `${view.x}px ${view.y}px`;
    element.style.backgroundSize = `${18 * view.z}px ${18 * view.z}px`;
  }
  const applyViews = () => root.querySelectorAll('[data-pm-canvas]').forEach(applyView);
  function toWorld(element, event) {
    const rect = element.getBoundingClientRect(), view = ui.views[element.dataset.pmCanvas] || { x: 0, y: 0, z: 1 };
    return { x: (event.clientX - rect.left - view.x) / view.z, y: (event.clientY - rect.top - view.y) / view.z };
  }
  function zoomCanvas(element, factor, event) {
    const key = element.dataset.pmCanvas, view = ui.views[key];
    if (!view) return;
    const rect = element.getBoundingClientRect(), cx = event ? event.clientX - rect.left : (element.clientWidth || 900) / 2, cy = event ? event.clientY - rect.top : (element.clientHeight || 500) / 2;
    const z = Math.min(1.6, Math.max(0.3, view.z * factor));
    ui.views[key] = { z, x: cx - (cx - view.x) * z / view.z, y: cy - (cy - view.y) * z / view.z };
    applyView(element);
  }
  const redrawWires = (element) => {
    const key = element.dataset.pmCanvas, svg = element.querySelector('[data-cv-wires]');
    if (svg) svg.innerHTML = wiresSvg(ui.canvases[key], { selected: ui.cvSelected, ghost: cvDrag?.ghost });
  };

  /** Lay the graph out in columns by distance from the start, ignoring loops. */
  function tidy(workflow) {
    const start = workflow.nodes.find((node) => node.type === 'start'), depth = new Map([[start.id, 0]]), queue = [start.id];
    while (queue.length) {
      const id = queue.shift();
      for (const edge of workflow.edges.filter((candidate) => candidate.from === id)) if (!depth.has(edge.to)) { depth.set(edge.to, depth.get(id) + 1); queue.push(edge.to); }
    }
    const columns = new Map();
    for (const node of workflow.nodes) { const d = depth.get(node.id) ?? 0; if (!columns.has(d)) columns.set(d, []); columns.get(d).push(node); }
    for (const [d, list] of columns) list.forEach((node, index) => { node.x = d * CV.COL; node.y = Math.round((index - (list.length - 1) / 2) * CV.LINE); });
  }

  // Settings → Product workflows: the canvas editor and its side panel.
  const workflowDefinition = (draft) => ({
    ...(draft.id ? { id: draft.id } : {}), label: String(draft.label || '').trim(), description: String(draft.description || '').trim(), whenToUse: String(draft.whenToUse || '').trim(),
    appliesTo: draft.appliesTo, ...(draft.retired ? { retired: true } : {}),
    nodes: draft.nodes.map((node) => Object.fromEntries(Object.entries(node).filter(([, value]) => value !== undefined && value !== ''))),
    edges: draft.edges
  });
  const uniqueNodeId = (draft, base) => { let id = base, n = 2; while (draft.nodes.some((node) => node.id === id)) id = `${base}_${n++}`; return id; };

  function startEditing(id, copy) {
    const source = id ? workflowOf(id) : undefined;
    if (source) {
      const draft = JSON.parse(JSON.stringify({ id: source.id, label: source.label, description: source.description || '', whenToUse: source.whenToUse || '', appliesTo: source.appliesTo || ['problem'], ...(source.retired ? { retired: true } : {}), nodes: source.nodes, edges: source.edges }));
      ui.draft = copy ? { ...draft, id: undefined, retired: undefined, label: `${source.label} (copy)` } : draft;
    } else {
      ui.draft = { label: 'New workflow', description: '', whenToUse: '', appliesTo: [ui.filters.type.length === 1 ? ui.filters.type[0] : 'problem'],
        nodes: [{ id: 'start', type: 'start', label: 'Start', x: 0, y: 40 }, { id: 'first_step', type: 'step', label: 'First step', x: CV.COL, y: 20, actor: 'you', state: 'qualifying', criteria: [] }, { id: 'done', type: 'end', label: 'Done', x: 2 * CV.COL, y: 30, closure: 'solved' }],
        edges: [{ from: 'start', output: 'next', to: 'first_step' }, { from: 'first_step', output: 'next', to: 'done' }] };
    }
    ui.editing = ui.draft.id || '';
    ui.cvSelected = undefined;
    delete ui.views['editor'];
    ui.dirty = !source || Boolean(copy);
  }

  function editWorkflow(id, copy) {
    if (ui.dirty && ui.editing !== undefined && !copy && id !== ui.editing) { ui.error = 'Save or cancel your changes to this workflow first.'; render(true); return; }
    startEditing(id, copy);
    ui.workflowsOpen = true; ui.current = undefined; ui.error = '';
    render(true);
  }

  function nodePanel(draft, node) {
    const field = (title, html) => `<label class="pm-field"><span>${title}</span>${html}</label>`;
    let body = field('Name', input(`data-cv-f="label" maxlength="120"`, node.label));
    if (node.type === 'step') {
      const checks = new Set((node.criteria || []).filter((criterion) => criterion.check).map((criterion) => criterion.check));
      const judgedText = (node.criteria || []).filter((criterion) => !criterion.check).map((criterion) => criterion.label).join('\n');
      body += `<div class="pm-fields">${field('Who acts', select('data-cv-f="actor"', ACTORS, node.actor))}${field('Phase', select('data-cv-f="state"', STEP_STATES.map(([id]) => [id, label(PHASES, id)]), node.state))}</div>
        ${field('What happens at this step', `<textarea class="vp-textarea" data-cv-f="description" rows="3" maxlength="2000">${esc(node.description || '')}</textarea>`)}
        ${field('Instructions for the agent', `<textarea class="vp-textarea" data-cv-f="agentInstructions" rows="4" maxlength="2000" placeholder="What the agent does here: what it searches, what it fills, what it proposes.">${esc(node.agentInstructions || '')}</textarea>`)}
        <fieldset class="pm-field pm-checks"><legend>Criteria OneAgent checks</legend>${CHECKS.map(([id, text]) => `<label><input type="checkbox" data-cv-check="${id}"${checks.has(id) ? ' checked' : ''}><span>${esc(text)}</span></label>`).join('')}</fieldset>
        ${field('Criteria you judge (one per line)', `<textarea class="vp-textarea" data-cv-judged rows="3">${esc(judgedText)}</textarea>`)}`;
    } else if (node.type === 'decision') {
      body += `${field('Phase', select('data-cv-f="state"', STEP_STATES.map(([id]) => [id, label(PHASES, id)]), node.state))}
        <span class="pm-label">Answers</span>${(node.outputs || []).map((output, index) => `<div class="pm-cv-outrow">${input(`data-cv-out-label="${index}" maxlength="80" aria-label="Answer ${index + 1}"`, output.label)}${select(`data-cv-out-when="${index}" aria-label="Who decides answer ${index + 1}"`, CONDITIONS, output.when, 'You decide')}${btn('×', 'tertiary', `data-cv-out-remove="${index}" aria-label="Remove answer ${index + 1}"${(node.outputs || []).length <= 2 ? ' disabled' : ''}`)}</div>`).join('')}
        <div class="pm-row">${btn('+ Add an answer', 'tertiary', `data-cv-action="add-output"${(node.outputs || []).length >= 8 ? ' disabled' : ''}`)}</div>
        <p class="pm-caption">“You decide”: the card asks the question with one button per answer. With a condition, the item takes that answer when the data says so.</p>
        ${field('What to look at', `<textarea class="vp-textarea" data-cv-f="description" rows="2" maxlength="2000">${esc(node.description || '')}</textarea>`)}
        ${field('Instructions for the agent', `<textarea class="vp-textarea" data-cv-f="agentInstructions" rows="3" maxlength="2000" placeholder="How the agent helps answer: what it looks at, what it proposes.">${esc(node.agentInstructions || '')}</textarea>`)}`;
    } else if (node.type === 'wait') {
      body += `${field('Moves on when', select('data-cv-f="until"', CONDITIONS, node.until, 'You decide when'))}${field('Phase', select('data-cv-f="state"', STEP_STATES.map(([id]) => [id, label(PHASES, id)]), node.state))}
        ${field('What it waits for', `<textarea class="vp-textarea" data-cv-f="description" rows="2" maxlength="2000">${esc(node.description || '')}</textarea>`)}`;
    } else if (node.type === 'end') {
      body += field('Closes the item as', select('data-cv-f="closure"', CLOSURES, node.closure));
    } else body += '<p class="pm-caption">Where the workflow starts: an item of this type is created, or accepted from the Inbox.</p>';
    const kind = { start: 'Start', step: 'Step', decision: 'Decision', wait: 'Wait', end: 'End' }[node.type];
    return `<span class="pm-label">${kind}</span>${body}${node.type !== 'start' ? `<div class="pm-row">${btn('Delete this node', 'tertiary', 'data-cv-action="delete-node"')}</div>` : ''}`;
  }

  function editorPanel(draft) {
    const selected = ui.cvSelected;
    if (selected?.startsWith('edge:')) {
      const edge = draft.edges[Number(selected.slice(5))];
      if (edge) {
        const from = draft.nodes.find((node) => node.id === edge.from), answer = from?.type === 'decision' ? (from.outputs || []).find((output) => output.id === edge.output)?.label : '';
        return `<span class="pm-label">Link</span><p class="pm-caption">${esc(from?.label)}${answer ? ` · “${esc(answer)}”` : ''}</p>
          <label class="pm-field"><span>Goes to</span>${select('data-cv-edge-to', draft.nodes.filter((node) => node.type !== 'start' && node.id !== edge.from).map((node) => [node.id, node.label]), edge.to)}</label>
          <div class="pm-row">${btn('Delete this link', 'tertiary', 'data-cv-action="delete-edge"')}</div>`;
      }
    }
    const node = selected && draft.nodes.find((candidate) => candidate.id === selected);
    if (node) return nodePanel(draft, node);
    const kinds = new Set(draft.appliesTo || ['problem']);
    return `<span class="pm-label">Workflow</span>
      <label class="pm-field"><span>Name</span>${input('data-cv-w="label" maxlength="120"', draft.label)}</label>
      <label class="pm-field"><span>When to use it</span><textarea class="vp-textarea" data-cv-w="whenToUse" rows="2" maxlength="2000">${esc(draft.whenToUse || '')}</textarea></label>
      <label class="pm-field"><span>Description</span><textarea class="vp-textarea" data-cv-w="description" rows="2" maxlength="2000">${esc(draft.description || '')}</textarea></label>
      <fieldset class="pm-field pm-checks"><legend>Applies to</legend>${TYPES.map(([id, , many]) => `<label><input type="checkbox" data-cv-applies="${id}"${kinds.has(id) ? ' checked' : ''}><span>${esc(many)}</span></label>`).join('')}</fieldset>
      <p class="pm-caption">Add a step, a decision, a wait or an end from the palette. Pull a wire from a ● output to the next node. A decision has one output per answer; loops are allowed. Click a node to edit what happens there and what the agent does.</p>`;
  }

  function workflowsScreen() {
    if (ui.workflows === undefined) return `<div class="pm-body"><p class="pm-quiet">${ui.workflowsError ? esc(ui.workflowsError) : 'Loading workflows…'}</p>${ui.workflowsError ? btn('Retry', 'secondary', 'data-pm-action="reload-workflows"') : ''}</div>`;
    if (ui.editing === undefined || !ui.draft) { const first = workflowList()[0]; if (first) startEditing(first.id); }
    const draft = ui.draft;
    if (!draft) return '<p class="pm-quiet">No workflow yet.</p>';
    const saved = draft.id ? workflowOf(draft.id) : undefined;
    const tabs = `<div class="pm-row">${workflowList().map((workflow) => chip(workflow.label, workflow.id === draft.id, `data-pm-edit-workflow="${esc(workflow.id)}"`)).join('')}${chip('+ New workflow', !draft.id, 'data-pm-action="new-workflow"')}</div>`;
    const pills = [saved ? sticker(saved.builtIn ? (saved.modified ? 'Built-in · edited' : 'Built-in') : 'Yours', saved.builtIn ? 'quiet' : 'info') : sticker('New', 'info'), ...(draft.appliesTo || []).map((kind) => sticker(typeLabel(kind, true), 'neutral')), draft.retired ? sticker('Retired', 'warning') : '', saved?.usedBy ? sticker(plural(saved.usedBy, 'open item', 'open items'), 'neutral') : ''].join('');
    const actions = [ui.dirty ? btn('Cancel changes', 'tertiary', 'data-pm-action="cancel-workflow"') : '', saved ? btn('Duplicate', 'tertiary', `data-pm-duplicate-workflow="${esc(saved.id)}"`) : '',
      saved?.builtIn && saved.modified ? btn('Reset to original', 'tertiary', 'data-pm-action="reset-workflow"') : '', saved && !saved.builtIn ? btn('Delete', 'tertiary', `data-pm-action="delete-workflow"${saved.usedBy ? ' disabled title="Open items follow this workflow"' : ''}`) : '',
      btn(ui.dirty ? 'Save' : 'Saved', '', `data-pm-action="save-workflow"${ui.dirty ? '' : ' disabled'}`)].join('');
    return `<header class="pm-head">${settingsMode ? '' : `<button type="button" class="vp-link vp-link--small pm-left" data-pm-action="close-workflows">${icon('arrow-left')} ${esc(label(VIEWS, ui.view))}</button><h1>Workflows</h1><p>The paths each type of item follows. At every node the agent reads its instructions and checks its criteria before proposing anything.</p>`}${tabs}</header>
      <div class="pm-cv-bar"><div class="pm-row pm-grow">${pills}${draft.whenToUse ? `<span class="pm-caption">When: ${esc(draft.whenToUse)}</span>` : ''}</div><div class="pm-row">${actions}</div></div>
      <div class="pm-cv-editor">${canvasHtml(draft, { key: 'editor', editable: true, selected: ui.cvSelected, height: 620 })}<aside class="pm-cv-panel">${editorPanel(draft)}</aside></div>`;
  }

  function screen(m) {
    if (settingsMode || ui.workflowsOpen) return workflowsScreen();
    if (ui.current) return detailScreen(m);
    return { list: listScreen, board: boardScreen, matrix: matrixScreen, roadmap: roadmapScreen, goals: goalsScreen }[ui.view]?.(m) ?? mineScreen(m);
  }

  function render(force) {
    if (!mounted) return;
    if (!force && (ui.dirty || ui.busy)) { queued = true; return; }
    queued = false;
    // The work list follows the graph: read it again when the memory changed.
    const key = graphKey();
    if (!settingsMode && key !== ui.workKey && !loadingWork) { ui.workKey = key; void loadWork(); }
    const m = model();
    const scroll = root.querySelector('.pm-page')?.scrollTop || 0;
    // Boards and timelines keep their horizontal scroll across renders and views.
    root.querySelectorAll('[data-pm-keep-x]').forEach((el) => { ui.keepX[el.dataset.pmKeepX] = el.scrollLeft; });
    const content = screen(m);
    const focused = document.activeElement?.matches?.('[data-pm-search]');
    root.innerHTML = `<div class="pm-page">${settingsMode ? '' : viewTabs()}<div data-pm-error>${ui.error ? `<div class="pm-error" role="alert">${esc(ui.error)}</div>` : ''}${ui.notice ? `<div class="pm-agent" role="status">${esc(ui.notice)}</div>` : ''}</div>${content}</div>`;
    root.querySelector('.pm-page').scrollTop = scroll;
    root.querySelectorAll('[data-pm-keep-x]').forEach((el) => { if (ui.keepX[el.dataset.pmKeepX] !== undefined) el.scrollLeft = ui.keepX[el.dataset.pmKeepX]; });
    applyViews();
    mxAfterRender();
    rmAfterRender();
    if (focused) { const field = root.querySelector('[data-pm-search]'); field?.focus(); field?.setSelectionRange(field.value.length, field.value.length); }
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
    } catch (error) {
      ui.workflowsError = `Workflows unavailable: ${error.message || error}`;
    }
    if (ui.pendingEdit !== undefined) { const id = ui.pendingEdit; ui.pendingEdit = undefined; if (workflowOf(id)) { editWorkflow(id); return; } }
    render();
  }

  async function loadWork() {
    loadingWork = true; ui.workError = '';
    try {
      const payload = await api('work', {});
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
      const result = await api(operation, payload);
      ui.dirty = false;
      if (after) await after(result);
      if (operation !== 'workflows' && !settingsMode) void loadWork();
    } catch (error) {
      ui.error = error.message || String(error);
    } finally {
      ui.busy = false;
      if (ui.dirty && ui.editing === undefined) {
        // A failed save keeps what is being typed: show the error in place.
        controls.forEach((control) => { control.disabled = false; });
        const slot = root.querySelector('[data-pm-error]');
        if (slot) slot.innerHTML = `<div class="pm-error" role="alert">${esc(ui.error)}</div>`;
      } else render(true);
      if (afterSave.length) afterSave.shift()();
    }
  }

  const setFields = (ref, change, after) => run('set-fields', { ref, change }, after);
  const openItem = (ref) => { ui.mxPinned = undefined; ui.current = ref; ui.folds = new Set(); ui.picker = undefined; ui.error = ''; ui.notice = ''; ui.workflowsOpen = false; };

  /** Start a problem from a request, a bug or a commitment: the item becomes its evidence or a link. */
  function promote(ref) {
    const m = model(), node = m.byRef.get(ref);
    if (!node) return;
    const pm = pmOf(node), kind = kindOf(node);
    const links = kind === 'commitment' ? [{ source: '@new', target: ref, type: 'related_to' }] : [{ source: ref, target: '@new', type: 'informs' }];
    void run('create-item', { kind: 'problem', label: pm.why || node.label, description: `Raised by the ${typeLabel(kind).toLowerCase()} “${node.label}”.`, links }, async (payload) => {
      if (kind === 'feature_request') await api('set-fields', { ref, change: { route: 'problem' } }).catch(() => undefined);
      if (payload?.item) openItem(payload.item);
    });
  }

  /** Switching workflow keeps the item at the equivalent step: same id, else same state, else the first step. */
  function switchWorkflow(p, id) {
    const target = workflowOf(id);
    if (!target) return;
    const step = target.nodes.find((s) => s.id === p.pm.step && s.type !== 'start' && s.type !== 'end') || target.nodes.find((s) => s.type === 'step' && s.state === p.state) || firstNode(target);
    setFields(p.ref, { workflow: target.id, step: step.id });
  }

  function updateHypotheses(ref, change) {
    const node = model().byRef.get(ref);
    const list = Array.isArray(node?.meta?.discovery?.hypotheses) ? node.meta.discovery.hypotheses.map((h) => ({ ...h })) : [];
    change(list);
    void run('set-discovery', { ref, change: { hypotheses: list.length ? list : null } });
  }

  const currentItem = () => { const m = model(), node = m.byRef.get(ui.current); return node ? itemInfo(m, node) : undefined; };
  const leaveEditor = () => { ui.editing = undefined; ui.draft = undefined; ui.dirty = false; };

  function addNode(type) {
    const draft = ui.draft, canvas = root.querySelector('[data-pm-canvas="editor"]'), view = ui.views.editor || { x: 0, y: 0, z: 1 };
    const x = Math.round(((canvas?.clientWidth || 900) / 2 - view.x) / view.z - CV.W / 2), y = Math.round(((canvas?.clientHeight || 500) / 3 - view.y) / view.z);
    const id = uniqueNodeId(draft, { step: 'step', decision: 'decision', wait: 'wait', end: 'end' }[type]);
    const node = type === 'step' ? { id, type, label: 'New step', x, y, actor: 'you', state: 'qualifying', criteria: [] }
      : type === 'decision' ? { id, type, label: 'New question?', x, y, state: 'defined', outputs: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }] }
      : type === 'wait' ? { id, type, label: 'Wait', x, y, state: 'delivery' } : { id, type, label: 'Done', x, y, closure: 'solved' };
    draft.nodes.push(node);
    ui.cvSelected = id; ui.dirty = true;
    render(true);
  }

  function editorAction(action) {
    const draft = ui.draft, selected = ui.cvSelected;
    if (action === 'delete-node' && selected && !selected.startsWith('edge:')) {
      draft.nodes = draft.nodes.filter((node) => node.id !== selected || node.type === 'start');
      draft.edges = draft.edges.filter((edge) => edge.from !== selected && edge.to !== selected);
    } else if (action === 'delete-edge' && selected?.startsWith('edge:')) draft.edges.splice(Number(selected.slice(5)), 1);
    else if (action === 'add-output') {
      const node = draft.nodes.find((candidate) => candidate.id === selected);
      if (!node?.outputs || node.outputs.length >= 8) return;
      let n = node.outputs.length + 1, id = `answer_${n}`;
      while (node.outputs.some((output) => output.id === id)) id = `answer_${++n}`;
      node.outputs.push({ id, label: `Answer ${n}` });
    } else return;
    if (action !== 'add-output') ui.cvSelected = undefined;
    ui.dirty = true;
    render(true);
  }

  /** Edits from the editor's side panel go straight to the draft; structural changes redraw. */
  function editorInput(control, committed) {
    const data = control.dataset, draft = ui.draft;
    if (!draft || !control.closest?.('.pm-cv-panel')) return false;
    const node = draft.nodes.find((candidate) => candidate.id === ui.cvSelected);
    let redraw = false;
    if (data.cvW !== undefined) draft[data.cvW] = control.value;
    else if (data.cvApplies !== undefined) { draft.appliesTo = [...root.querySelectorAll('[data-cv-applies]')].filter((box) => box.checked).map((box) => box.dataset.cvApplies); redraw = committed; }
    else if (data.cvF !== undefined && node) {
      const value = control.value;
      if (value === '' && ['until'].includes(data.cvF)) delete node[data.cvF]; else node[data.cvF] = value;
      if (data.cvF === 'label') { const title = root.querySelector(`[data-cv-node="${node.id}"] .pm-cv-t`); if (title) title.textContent = value; }
      redraw = committed && ['actor', 'state', 'until', 'closure'].includes(data.cvF);
    } else if (data.cvOutLabel !== undefined && node) {
      node.outputs[Number(data.cvOutLabel)].label = control.value;
      const rows = root.querySelectorAll(`[data-cv-node="${node.id}"] .pm-cv-out span`); if (rows[Number(data.cvOutLabel)]) rows[Number(data.cvOutLabel)].textContent = control.value;
    } else if (data.cvOutWhen !== undefined && node) { const output = node.outputs[Number(data.cvOutWhen)]; if (control.value) output.when = control.value; else delete output.when; redraw = committed; }
    else if (data.cvCheck !== undefined && node) {
      const judgedCriteria = (node.criteria || []).filter((criterion) => !criterion.check);
      const checks = [...root.querySelectorAll('[data-cv-check]')].filter((box) => box.checked).map((box) => ({ label: (checkOf(box.dataset.cvCheck) || [])[1], check: box.dataset.cvCheck }));
      node.criteria = [...checks, ...judgedCriteria];
    } else if (data.cvJudged !== undefined && node) {
      node.criteria = [...(node.criteria || []).filter((criterion) => criterion.check), ...control.value.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => ({ label: line }))];
    } else if (data.cvEdgeTo !== undefined && ui.cvSelected?.startsWith('edge:')) { draft.edges[Number(ui.cvSelected.slice(5))].to = control.value; redraw = committed; }
    else return false;
    ui.dirty = true;
    if (redraw) render(true);
    else if (!committed) { const save = root.querySelector('[data-pm-action="save-workflow"]'); if (save) { save.disabled = false; save.textContent = 'Save'; } }
    return true;
  }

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
    const canvas = event.target.closest?.('[data-pm-canvas]');
    if (!canvas || !root.contains(canvas) || event.target.closest('button, input, select, textarea')) return;
    const key = canvas.dataset.pmCanvas, editable = canvas.classList.contains('pm-cv--edit'), view = ui.views[key];
    if (!view) return;
    const port = event.target.closest('[data-cv-port]'), nodeEl = event.target.closest('[data-cv-node]'), edgeEl = event.target.closest('[data-cv-edge]');
    if (editable && port) { const [from, output] = port.dataset.cvPort.split('|'); const node = ui.draft.nodes.find((candidate) => candidate.id === from); cvDrag = { kind: 'wire', canvas, from, output, a: portOut(node, output) }; event.preventDefault(); return; }
    if (editable && nodeEl) { const node = ui.draft.nodes.find((candidate) => candidate.id === nodeEl.dataset.cvNode), at = toWorld(canvas, event); cvDrag = { kind: 'node', canvas, node, el: nodeEl, dx: at.x - node.x, dy: at.y - node.y, moved: false }; event.preventDefault(); return; }
    if (editable && edgeEl) { ui.cvSelected = `edge:${edgeEl.dataset.cvEdge}`; render(true); return; }
    cvDrag = { kind: 'pan', canvas, key, sx: event.clientX, sy: event.clientY, vx: view.x, vy: view.y, moved: false };
    canvas.classList.add('pm-cv--panning');
  }
  function onPointerMove(event) {
    if (rmDrag) { rmDragMove(event); return; }
    if (mxDrag) { mxDragMove(event); return; }
    if (!cvDrag) return;
    if (cvDrag.kind === 'pan') { ui.views[cvDrag.key] = { ...ui.views[cvDrag.key], x: cvDrag.vx + event.clientX - cvDrag.sx, y: cvDrag.vy + event.clientY - cvDrag.sy }; cvDrag.moved = true; applyView(cvDrag.canvas); return; }
    if (cvDrag.kind === 'node') {
      const at = toWorld(cvDrag.canvas, event);
      cvDrag.node.x = Math.round((at.x - cvDrag.dx) / 10) * 10; cvDrag.node.y = Math.round((at.y - cvDrag.dy) / 10) * 10;
      cvDrag.el.style.left = `${cvDrag.node.x}px`; cvDrag.el.style.top = `${cvDrag.node.y}px`; cvDrag.moved = true;
      redrawWires(cvDrag.canvas);
      return;
    }
    if (cvDrag.kind === 'wire') { cvDrag.ghost = { a: cvDrag.a, b: toWorld(cvDrag.canvas, event) }; redrawWires(cvDrag.canvas); }
  }
  function onPointerUp(event) {
    if (rmDrag) { rmDragEnd(event); return; }
    if (mxDrag) { mxDragEnd(); return; }
    const drag = cvDrag;
    if (!drag) return;
    drag.canvas.classList.remove('pm-cv--panning');
    if (drag.kind === 'wire') {
      const target = document.elementFromPoint?.(event.clientX, event.clientY)?.closest?.('[data-cv-node]');
      const node = target && ui.draft.nodes.find((candidate) => candidate.id === target.dataset.cvNode);
      cvDrag = null;
      if (node && node.id !== drag.from && node.type !== 'start') {
        ui.draft.edges = ui.draft.edges.filter((edge) => !(edge.from === drag.from && edge.output === drag.output));
        ui.draft.edges.push({ from: drag.from, output: drag.output, to: node.id });
        ui.dirty = true;
      }
      render(true);
      return;
    }
    if (drag.kind === 'node') {
      // Leave the flag for the click that follows a drag, then clear it.
      win.setTimeout(() => { if (cvDrag === drag) cvDrag = null; }, 0);
      if (drag.moved) { ui.dirty = true; const save = root.querySelector('[data-pm-action="save-workflow"]'); if (save) { save.disabled = false; save.textContent = 'Save'; } }
      return;
    }
    cvDrag = null;
    if (!drag.moved && drag.canvas.classList.contains('pm-cv--edit') && ui.cvSelected) { ui.cvSelected = undefined; render(true); }
  }
  function mxDragMove(event) {
    if (!mxDrag.moved && Math.hypot(event.clientX - mxDrag.x, event.clientY - mxDrag.y) < 5) return;
    if (!mxDrag.moved) {
      mxDrag.moved = true; ui.mxPinned = undefined; mxHideCard();
      const ghost = document.createElement('div');
      ghost.className = `pm-mx-ghost ${[...mxDrag.el.classList].filter((name) => /^pm-mx-(p\d|none|problem|feature_request|bug|commitment)$/.test(name)).join(' ')}`;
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
  function onKeyDown(event) {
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

  function onWheel(event) {
    const canvas = event.target.closest?.('[data-pm-canvas]');
    if (!canvas || !root.contains(canvas) || !ui.views[canvas.dataset.pmCanvas]) return;
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) zoomCanvas(canvas, event.deltaY < 0 ? 1.1 : 1 / 1.1, event);
    else { const view = ui.views[canvas.dataset.pmCanvas]; ui.views[canvas.dataset.pmCanvas] = { ...view, x: view.x - event.deltaX, y: view.y - event.deltaY }; applyView(canvas); }
  }

  function onClick(event) {
    if (mxDrag?.moved || rmDrag?.moved) return;
    if (ui.filterOpen && !event.target.closest?.('[data-pm-fmenu]')) { ui.filterOpen = false; root.querySelector('[data-pm-fpop]')?.setAttribute('hidden', ''); root.querySelector('[data-pm-fopen]')?.setAttribute('aria-expanded', 'false'); }
    if (ui.mxPinned && !event.target.closest?.('[data-mx-ref], [data-mx-pop]')) { ui.mxPinned = undefined; mxHideCard(); }
    // A click on a node of the editable canvas selects it (dragging is handled by the pointer events).
    const cvNodeEl = event.target.closest?.('.pm-cv--edit [data-cv-node]');
    if (cvNodeEl && root.contains(cvNodeEl) && !event.target.closest('[data-cv-port]') && !cvDrag?.moved) { if (ui.cvSelected !== cvNodeEl.dataset.cvNode) { ui.cvSelected = cvNodeEl.dataset.cvNode; render(true); } return; }
    const target = event.target.closest('button, [data-pm-open], summary');
    if (!target || !root.contains(target) || target.disabled) return;
    const data = target.dataset;
    if (target.tagName === 'SUMMARY') {
      const filterBox = target.closest('[data-pm-colfilter]');
      if (filterBox) { ui.openFilter = filterBox.open ? undefined : filterBox.dataset.pmColfilter; return; }
      const folded = target.closest('[data-pm-fold]');
      if (folded) { if (folded.open) ui.folds.delete(folded.dataset.pmFold); else ui.folds.add(folded.dataset.pmFold); return; }
      const details = target.closest('[data-pm-details]'); if (details) { const key = { tasks: 'showTasks', triage: 'showTriage' }[details.dataset.pmDetails] || 'showOthers'; ui[key] = !details.open; }
      return;
    }
    if (target.type === 'submit') return;
    if (data.cvTool) { const canvas = root.querySelector(`[data-pm-canvas="${data.cvKey}"]`); if (!canvas) return; if (data.cvTool === 'fit') { delete ui.views[data.cvKey]; applyView(canvas); } else if (data.cvTool === 'tidy' && ui.draft) { tidy(ui.draft); ui.dirty = true; delete ui.views[data.cvKey]; render(true); } else zoomCanvas(canvas, data.cvTool === 'in' ? 1.2 : 1 / 1.2); return; }
    if (data.cvAdd && ui.draft) { addNode(data.cvAdd); return; }
    if (data.cvAction && ui.draft) { editorAction(data.cvAction); return; }
    if (data.cvOutRemove !== undefined && ui.draft) { const node = ui.draft.nodes.find((candidate) => candidate.id === ui.cvSelected); if (node?.outputs?.length > 2) { const [removed] = node.outputs.splice(Number(data.cvOutRemove), 1); ui.draft.edges = ui.draft.edges.filter((edge) => !(edge.from === node.id && edge.output === removed.id)); ui.dirty = true; render(true); } return; }
    if (data.pmTab) { if (ui.editing !== undefined) leaveEditor(); ui.view = data.pmTab; ui.current = undefined; ui.workflowsOpen = false; ui.picker = undefined; ui.error = ''; render(true); return; }
    if (data.pmFopen !== undefined) { ui.filterOpen = !ui.filterOpen; root.querySelector('[data-pm-fpop]')?.toggleAttribute('hidden', !ui.filterOpen); target.setAttribute('aria-expanded', String(ui.filterOpen)); return; }
    if (data.pmFclear !== undefined) { ui.filters = { type: [], product: [], level: [] }; render(); return; }
    if (data.pmFremove) { const at = data.pmFremove.indexOf('|'), group = data.pmFremove.slice(0, at), value = data.pmFremove.slice(at + 1); if (ui.filters[group]) ui.filters[group] = ui.filters[group].filter((chosen) => chosen !== value); render(); return; }
    if (data.pmSort) { const same = ui.listSort?.key === data.pmSort; ui.listSort = !same ? { key: data.pmSort, dir: 'asc' } : ui.listSort.dir === 'asc' ? { key: data.pmSort, dir: 'desc' } : undefined; render(); return; }
    if (data.pmSortReset !== undefined) { ui.listSort = undefined; render(); return; }
    if (data.pmGroup) { ui.listGroup = data.pmGroup; render(); return; }
    if (data.pmFilterClear) { if (data.pmFilterClear === '*') ui.listFilters = {}; else delete ui.listFilters[data.pmFilterClear]; ui.openFilter = undefined; render(); return; }
    if (data.pmWmTile) { if (data.pmWmTile === 'triage') { ui.wmFilter = ''; ui.wmOpen.triage = true; render(); root.querySelector('[data-wm-block="triage"]')?.scrollIntoView?.({ block: 'start' }); } else { ui.wmFilter = ui.wmFilter === data.pmWmTile || data.pmWmTile === 'mine' ? '' : data.pmWmTile; ui.wmOpen.mine = true; render(); } return; }
    if (data.pmWmFold) { ui.wmOpen[data.pmWmFold] = ui.wmOpen[data.pmWmFold] === false; render(); return; }
    if (data.pmWmAll) { if (data.pmWmAll === 'triage') ui.wmTriageAll = true; else ui.wmTasksAll = true; render(); return; }
    if (data.pmWmLater !== undefined) { ui.wmHidePriorities = true; render(); return; }
    if (data.pmTake) {
      const m = model(), node = m.byRef.get(data.pmTake);
      if (!node) return;
      const kind = ui.wmKinds[data.pmTake] || kindOf(node), workflow = firstFit(kind);
      const done = () => { delete ui.wmKinds[data.pmTake]; ui.notice = `Taken on as a ${typeLabel(kind).toLowerCase()}${workflow ? ` with the workflow “${workflow.label}”` : ''}: it now follows its steps.`; };
      // A new type restarts the work item at the first step of that type's workflow.
      if (kind !== kindOf(node)) void run('retype', { ref: data.pmTake, kind }, done);
      else if (workflow) setFields(data.pmTake, { workflow: workflow.id }, done);
      return;
    }
    if (data.pmWmNext !== undefined) {
      void run('ask-agent', { next: true }, (payload) => {
        ui.notice = payload?.sent ? 'Sent to the chat: the agent reads this same list and tells you what to take first, and why.' : `Ask the agent in the chat: ${payload?.prompt || ''}`;
      });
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
      void run('ask-agent', { assess }, (payload) => {
        ui.notice = payload?.sent ? 'Sent to the chat: the agent proposes the impact and the effort of the work items to assess, with its sources. Move them on the matrix if you see them differently.' : `Ask the agent in the chat: ${payload?.prompt || ''}`;
      });
      return;
    }
    if (data.pmAsk) {
      ui.mxPinned = undefined;
      void run('ask-agent', { ref: data.pmAsk }, (payload) => {
        ui.notice = payload?.sent ? 'Sent to the chat: the agent prepares this work item\'s step, fills what it can and tells you what is left to decide.' : `Ask the agent in the chat: ${payload?.prompt || ''}`;
      });
      return;
    }
    if (data.pmToggle === 'closed') { ui.showClosed = !ui.showClosed; render(); return; }
    if (data.pmDetail) { ui.folds.add(data.pmDetail); render(); return; }
    if (data.pmPicker) { ui.picker = data.pmPicker; target.closest('details.pm-menu')?.removeAttribute('open'); render(); return; }
    if (data.pmWhy) { ui.picker = 'why:' + data.pmWhy; render(); root.querySelector('[data-pm-form="why"] textarea')?.focus(); return; }
    if (data.pmPromote) { promote(data.pmPromote); return; }
    if (data.pmDismiss) { setFields(data.pmDismiss, { tracked: false }); return; }
    if (data.pmRetake) { setFields(data.pmRetake, { tracked: null }); return; }
    if (data.pmUnlink) { let link; try { link = JSON.parse(data.pmUnlink); } catch { return; } void run('unlink', link); return; }
    if (data.pmUseWorkflow) { const p = currentItem(); if (p) switchWorkflow(p, data.pmUseWorkflow); return; }
    if (data.pmStep) { setFields(ui.current, { step: data.pmStep }); return; }
    if (data.pmClose) { setFields(ui.current, { state: 'closed', closure: data.pmClose }); return; }
    if (data.pmSet) { let change; try { change = JSON.parse(data.pmSet); } catch { return; } setFields(data.pmRef || ui.current, change); return; }
    if (data.pmOpenFold) { ui.folds.add(data.pmOpenFold); if (data.pmThenPicker) ui.picker = data.pmThenPicker; render(); root.querySelector(`[data-pm-fold="${data.pmOpenFold}"]`)?.scrollIntoView?.({ block: 'start' }); return; }
    if (data.pmHypothesisRemove) { const [ref, index] = data.pmHypothesisRemove.split(/:(?=\d+$)/); updateHypotheses(ref, (list) => list.splice(Number(index), 1)); return; }
    if (data.pmEditWorkflow) { if (!settingsMode && openWorkflows) openWorkflows(data.pmEditWorkflow); else editWorkflow(data.pmEditWorkflow); return; }
    if (data.pmDuplicateWorkflow) { editWorkflow(data.pmDuplicateWorkflow, true); return; }
    if (data.pmTask) { event.preventDefault(); openTask?.(data.pmTask); return; }
    if (data.pmNode) { event.preventDefault(); openNode(data.pmNode); return; }
    if (data.pmOpen) { event.preventDefault(); openItem(data.pmOpen); render(); root.querySelector('.pm-page')?.scrollTo?.(0, 0); return; }
    const action = data.pmAction;
    if (action === 'back') { ui.current = undefined; ui.picker = undefined; render(); }
    else if (action === 'new-item') { ui.creating = true; if (ui.filters.type.length === 1) ui.createKind = ui.filters.type[0]; render(); root.querySelector('[data-pm-form="create"] input[name="label"]')?.focus(); }
    else if (action === 'cancel-create') { ui.creating = false; ui.createDraft = undefined; ui.dirty = false; render(); }
    else if (action === 'close-picker') { ui.picker = undefined; ui.dirty = false; render(); }
    else if (action === 'reload-workflows') { ui.workflows = undefined; render(); void loadWorkflows(); }
    else if (action === 'ask-agent') {
      void run('ask-agent', { ref: ui.current }, (payload) => {
        ui.notice = payload?.sent ? 'Sent to the chat: the agent prepares this step, fills what it can and tells you what is left to decide.' : `Ask the agent in the chat: ${payload?.prompt || ''}`;
      });
    }
    else if (action === 'reload-work') { ui.work = undefined; render(); void loadWork(); }
    else if (action === 'open-workflows') { if (openWorkflows) openWorkflows(); else { ui.workflowsOpen = true; ui.current = undefined; render(); } }
    else if (action === 'close-workflows') { ui.workflowsOpen = false; leaveEditor(); render(true); }
    else if (action === 'migrate') {
      void run('migrate-priorities', {}, (result) => {
        ui.notice = result?.proposed || result?.alreadyProposed
          ? `${plural(result.proposed + result.alreadyProposed, 'Priorities row is', 'Priorities rows are')} proposed in the Inbox as work items. Check each type there, then validate: the row then leaves Priorities and stays a task attached to the item.`
          : 'No open Priorities subject to move.';
      });
    }
    else if (action === 'new-workflow') editWorkflow();
    else if (action === 'cancel-workflow') { const id = ui.draft?.id; leaveEditor(); if (id) startEditing(id); ui.error = ''; render(true); }
    else if (action === 'save-workflow') {
      const definition = workflowDefinition(ui.draft);
      void run('save-workflow', { definition }, async (payload) => { const id = payload?.saved?.id; leaveEditor(); ui.pendingEdit = id; await loadWorkflows(); });
    }
    else if (action === 'reset-workflow' || action === 'delete-workflow') {
      const id = ui.draft?.id;
      if (!id) return;
      void run(action, { id }, async () => { leaveEditor(); await loadWorkflows(); });
    }
  }

  function onChange(event) {
    const control = event.target;
    if (!root.contains(control)) return;
    const data = control.dataset;
    if (editorInput(control, true)) return;
    if (data.pmCreateKind !== undefined) {
      // Changing the type redraws the form: keep what was already typed.
      const form = control.closest('form');
      ui.createDraft = form ? Object.fromEntries(new win.FormData(form).entries()) : {};
      ui.createKind = control.value; ui.dirty = false; render(true);
      root.querySelector('[data-pm-form="create"] input[name="label"]')?.focus();
      return;
    }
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
    if (control.closest('form')) return;
    const value = control.value || null;
    if (data.pmRetype !== undefined) { if (value) void run('retype', { ref: ui.current, kind: value }, (payload) => { if (payload?.item) openItem(payload.item); }); return; }
    if (data.pmFilter) {
      const chosen = new Set(ui.listFilters[data.pmFilter] || []);
      if (control.checked) chosen.add(control.value); else chosen.delete(control.value);
      ui.listFilters[data.pmFilter] = [...chosen];
      ui.openFilter = data.pmFilter;
      render();
      return;
    }
    if (data.pmWmKind) { ui.wmKinds[data.pmWmKind] = control.value; render(); return; }
    if (data.pmWmAttach) { if (value) void run('attach-task', { taskId: data.pmWmAttach, ref: value }, () => { ui.notice = 'Task attached: it now shows on the work item.'; }); return; }
    if (data.pmMxGoal !== undefined) { ui.mxGoal = control.value; render(); return; }
    if (data.pmMxQuarter !== undefined) { ui.mxQuarter = control.value; render(); return; }
    if (data.pmSortSelect !== undefined) { ui.listSort = control.value ? { key: control.value, dir: 'asc' } : undefined; render(); return; }
    if (data.pmTick !== undefined) { setFields(ui.current, control.checked ? { tick: data.pmTick } : { untick: data.pmTick }); return; }
    if (data.pmDueDate !== undefined) { setFields(ui.current, { due: control.value || null }); return; }
    if (data.pmField) setFields(ui.current, data.pmField === 'state' && value !== 'closed' ? { state: value, closure: null } : { [data.pmField]: value });
    else if (data.pmDue !== undefined) setFields(ui.current, { due: String(control.value || '').trim() || null });
    else if (data.pmHorizon) setFields(data.pmHorizon, { horizon: value, ...(value ? {} : { rank: null }) });
    else if (data.pmAttach && value) run('link', { source: data.pmAttach, target: value, type: 'informs' }, () => api('set-fields', { ref: data.pmAttach, change: { route: 'problem' } }).catch(() => undefined));
    else if (data.pmSwitchWorkflow !== undefined && value) { const p = currentItem(); if (p) switchWorkflow(p, value); }
    else if (data.pmClosure !== undefined && value) setFields(ui.current, { state: 'closed', closure: value }, () => { ui.picker = undefined; });
    else if (data.pmDiscovery) run('set-discovery', { ref: data.pmDiscovery, change: { [data.pmDfield]: value } });
    else if (data.pmHypothesis) { const [ref, index] = data.pmHypothesis.split(/:(?=\d+$)/); updateHypotheses(ref, (list) => { if (list[Number(index)]) list[Number(index)].status = value || 'open'; }); }
  }

  function onSubmit(event) {
    const form = event.target.closest('form[data-pm-form]');
    if (!form || !root.contains(form)) return;
    event.preventDefault();
    const values = Object.fromEntries(new win.FormData(form).entries());
    const kind = form.dataset.pmForm;
    if (kind === 'capacity') {
      const points = String(values.points || '').trim();
      void run('capacity', { quarter: form.dataset.pmQuarter, points: points ? Number(points) : null }, () => { ui.rmCapEdit = undefined; });
      return;
    }
    if (kind === 'create') {
      if (!String(values.label || '').trim()) return;
      const definition = { kind: values.kind || ui.createKind, label: values.label, description: values.description, workflow: values.workflow, requester: values.requester, product: values.product, due: values.due, severity: values.severity };
      for (const key of Object.keys(definition)) if (!definition[key]) delete definition[key];
      void run('create-item', definition, (payload) => { ui.creating = false; ui.createDraft = undefined; if (payload?.item) openItem(payload.item); });
    } else if (kind === 'outcome') {
      const guardrails = String(values.guardrails || '').split('\n').map((line) => line.trim()).filter(Boolean);
      setFields(ui.current, { outcome: { label: values.label || null, kpi: values.kpi || null, baseline: values.baseline || null, target: values.target || null, measureAt: values.measureAt || null, guardrails: guardrails.length ? guardrails : null } });
    } else if (kind === 'describe') {
      void run('describe', { ref: ui.current, description: String(values.description || '') }, () => { ui.picker = undefined; });
    } else if (kind === 'why') {
      setFields(form.dataset.pmRef, { why: String(values.why || '').trim() || null }, () => { ui.picker = undefined; });
    } else if (kind === 'hypothesis') {
      const statement = String(values.statement || '').trim();
      if (statement) updateHypotheses(form.dataset.pmRef, (list) => list.push({ statement, status: 'open' }));
    } else if (kind === 'discovery') {
      const p = currentItem();
      if (p && String(values.label || '').trim()) void run('create-discovery', { label: values.label, problem: p.ref }, () => { ui.picker = undefined; });
    } else if (kind === 'link' && values.node) {
      const m = model(), node = m.byId.get(values.node), source = node && refOf(node);
      if (!source) return;
      const picked = form.dataset.pmKind;
      const item = currentItem(), pickedKind = kindOf(node);
      const link = picked === 'evidence' ? { source, target: ui.current, type: 'informs' }
        : picked === 'requester' ? { source: ui.current, target: source, type: item?.kind === 'bug' ? 'reported_by' : 'requested_by' }
        : picked === 'context' ? { source: ui.current, target: source, type: pickedKind === 'product' ? 'scoped_to' : pickedKind === 'problem' ? 'informs' : item?.kind === 'commitment' ? 'contributes_to' : 'related_to' }
        : picked === 'goal' ? { source: ui.current, target: source, type: 'supports' }
        : picked === 'problem' ? { source: ui.current, target: source, type: 'informs' }
        : { source, target: ui.current, type: 'addresses' };
      void run('link', link, () => { ui.picker = undefined; });
    }
  }

  function onInput(event) {
    const control = event.target;
    if (!root.contains(control)) return;
    if (control.matches('[data-pm-search]')) { ui.search = control.value; render(); return; }
    if (editorInput(control, false)) return;
    if (control.closest('form')) ui.dirty = true;
  }

  return {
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
        root.addEventListener('wheel', onWheel, { passive: false });
        root.addEventListener('keydown', onKeyDown);
        root.addEventListener('mouseover', onHover);
        root.addEventListener('mouseout', onHover);
      }
      // Workflows can change from Settings or the agent: read them again on every visit.
      if (!ui.dirty) void loadWorkflows();
      render();
    },
    /** Settings: show the workflow list, or open one in the editor. */
    openWorkflow(id) {
      if (id) { if (workflowOf(id)) editWorkflow(id); else ui.pendingEdit = id; }
      else if (ui.editing === undefined) render(true);
      root.scrollIntoView?.({ block: 'start' });
    },
    render() { if (mounted) render(); },
    /** True when the page has an unsaved form the user is typing in. */
    dirty: () => ui.dirty,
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
