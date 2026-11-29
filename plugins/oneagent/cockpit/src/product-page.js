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
  const VIEWS = [['mine', 'Waiting on me'], ['list', 'List'], ['board', 'Board'], ['matrix', 'Matrix'], ['roadmap', 'Roadmap'], ['goals', 'Goals']];
  const ui = { folds: new Set(), view: 'mine', kind: 'all', current: undefined, search: '', showClosed: false, creating: false, createKind: 'feature_request', picker: undefined, dirty: false, busy: false, error: '', notice: '', workflows: undefined, workflowsError: '', work: undefined, workError: '', workKey: '', editing: undefined, draft: undefined, showOthers: false, showTasks: false };
  const pending = new Map();
  let mounted = false, queued = false, loadingWork = false;

  const label = (list, value) => (list.find(([id]) => id === value) || [])[1] || '';
  const variantOf = (list, value, fallback = 'neutral') => (list.find(([id]) => id === value) || [])[2] || fallback;
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (name) => icons[name] || '';
  const sticker = (text, variant = 'neutral') => `<span class="vp-sticker vp-sticker--small vp-sticker--${variant}">${esc(text)}</span>`;
  const btn = (text, variant, attrs = '') => `<button type="button" class="vp-button vp-button--small${variant ? ' vp-button--' + variant : ''}" ${attrs}>${esc(text)}</button>`;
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
    const stepIndex = workflow ? Math.max(0, workflow.steps.findIndex((step) => step.id === pm.step)) : -1;
    return { node, kind, ref, pm, links: around, state: pm.state || 'to_qualify', evidence, requests, requesters, solutions, discoveries, products, problems, others, last: dates[dates.length - 1], workflow, stepIndex, step: workflow ? workflow.steps[stepIndex] : undefined, row: rowOf(ref) };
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

  /** The next and previous applicable steps: a step whose condition is not met is skipped. */
  function neighbourSteps(p) {
    const steps = p.workflow.steps, s = snapshotOf(p);
    let next = p.stepIndex + 1; while (next < steps.length && !applies(steps[next], s)) next += 1;
    let previous = p.stepIndex - 1; while (previous >= 0 && !applies(steps[previous], s)) previous -= 1;
    return { next: steps[next], previous: steps[previous], skipped: new Set(steps.filter((step) => !applies(step, s)).map((step) => step.id)) };
  }

  function stateSticker(p) {
    if (p.state === 'closed') return sticker(p.pm.closure ? `Closed · ${label(CLOSURES, p.pm.closure).toLowerCase()}` : 'Closed', 'quiet');
    if (p.step) return sticker(p.step.label, variantOf(STATES, p.state));
    return sticker(p.pm.workflow ? 'Unknown workflow' : 'Choose a workflow', 'warning');
  }
  const typeSticker = (kind) => sticker(typeLabel(kind), 'neutral');
  const dueSticker = (row) => !row?.due ? '' : sticker(`${row.overdue ? 'Overdue' : 'Due'} ${dueText(row.due)}`, row.overdue ? 'negative' : row.dueSoon ? 'warning' : 'quiet');
  const severitySticker = (severity) => severity ? sticker(label(SEVERITIES, severity), variantOf(SEVERITIES, severity)) : '';
  const stepCaption = (p) => p.workflow ? `${p.workflow.label} · ${p.step.label} (${p.stepIndex + 1}/${p.workflow.steps.length}) · ${label(ACTORS, p.step.actor)}` : (p.pm.workflow ? `Unknown workflow ${p.pm.workflow}` : 'No workflow yet');
  const head = (title, sub, tools = '') => `<header class="pm-head"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}${tools}</header>`;
  const viewTabs = () => `<div class="vp-tabs pm-tabs"><div class="vp-tabs__list" role="tablist">${VIEWS.map(([id, text]) => `<button type="button" class="vp-tabs__trigger" role="tab" data-pm-tab="${id}" ${ui.view === id && !ui.current ? 'data-selected aria-selected="true"' : 'aria-selected="false"'}>${text}</button>`).join('')}</div></div>`;

  /** Open items of the chosen type matching the search, as item infos. */
  function items(m, { closed = ui.showClosed } = {}) {
    const query = ui.search.trim().toLowerCase();
    return m.nodes.filter((node) => WORK_KINDS.has(kindOf(node)) && node.status !== 'archived' && pmOf(node).tracked !== false)
      .filter((node) => ui.kind === 'all' || kindOf(node) === ui.kind)
      .map((node) => itemInfo(m, node))
      .filter((p) => closed || p.state !== 'closed')
      .filter((p) => !query || [p.node.label, p.node.meta?.description, p.pm.why, p.requesters.map((r) => r.label).join(' ')].join(' ').toLowerCase().includes(query));
  }
  const orderIndex = () => new Map((ui.work?.order || []).map((ref, index) => [ref, index]));
  const byOrder = (list) => { const order = orderIndex(); return [...list].sort((a, b) => (order.get(a.ref) ?? 1e6) - (order.get(b.ref) ?? 1e6) || String(b.last || '').localeCompare(String(a.last || ''))); };

  function filters(extra = '') {
    const kinds = [['all', 'All'], ...TYPES.map(([id, , many]) => [id, many])].map(([id, text]) => chip(text, ui.kind === id, `data-pm-kind="${id}"`)).join('');
    return `<div class="pm-row">${kinds}${extra}</div>
      <div class="pm-row"><div class="vp-input-container pm-grow"><input class="vp-input vp-input--small" type="search" data-pm-search placeholder="Search work items…" aria-label="Search work items" value="${esc(ui.search)}"></div>${btn('New item', '', 'data-pm-action="new-item"')}${btn('Workflows', 'tertiary', 'data-pm-action="open-workflows" title="Settings → Workflows: the templates and the agent instructions"')}</div>`;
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
    return total ? '' : agent('Nothing here yet. Give the agent a meeting note or a document: it proposes requests, bugs, commitments or problems in the Inbox, and you validate them there. You can also create an item here, or move your Priorities into this space.', `${btn('New item', 'secondary', 'data-pm-action="new-item"')}${migrate}`);
  }

  function mineScreen(m) {
    const all = items(m, { closed: false });
    const waiting = byOrder(all.filter((p) => p.row?.waitingOnMe));
    const others = byOrder(all.filter((p) => p.row && !p.row.waitingOnMe && !p.row.triage));
    const triage = all.filter((p) => p.row?.triage).sort((a, b) => String(b.last || '').localeCompare(String(a.last || '')));
    const tasks = Array.isArray(ui.work?.tasks) ? ui.work.tasks : [];
    const counts = ui.work?.counts || {};
    const loading = ui.work === undefined ? `<p class="pm-quiet">${ui.workError ? esc(ui.workError) : 'Loading your work…'}</p>${ui.workError ? btn('Retry', 'secondary', 'data-pm-action="reload-work"') : ''}` : '';
    const notes = [
      counts.overdue ? plural(counts.overdue, 'item is past its deadline', 'items are past their deadline') : '',
      counts.toTriage ? `${plural(counts.toTriage, 'item', 'items')} from your memory to triage` : '',
      counts.unprioritized ? `${plural(counts.unprioritized, 'item is', 'items are')} not planned in a quarter` : '',
      counts.plannedAfterDue ? `${plural(counts.plannedAfterDue, 'item is', 'items are')} planned after its deadline` : ''
    ].filter(Boolean);
    const taskLine = (task) => `<div class="pm-line"><button type="button" class="vp-link vp-link--small pm-left" data-pm-task="${esc(task.id)}">${esc(task.title)}</button><span class="pm-caption">${esc([task.deadline ? `due ${day(task.deadline)}` : '', task.nextAction || ''].filter(Boolean).join(' · '))}</span></div>`;
    return head('Waiting on me', 'What waits on your decision or your action, in the order to take it: deadlines first, then blocking bugs, then the roadmap.', filters()) +
      `<div class="pm-body">${ui.creating ? createForm(m) : ''}${loading}${emptyNote(m.nodes.filter((node) => WORK_KINDS.has(kindOf(node))).length)}
      ${ui.work ? agent(`${waiting.length ? `${plural(waiting.length, 'item waits', 'items wait')} on you.` : 'Nothing waits on you right now.'}${notes.length ? ' ' + esc(notes.join('; ')) + '.' : ''} Ask the agent “what should I work on next?”: it reads this same list.`) : ''}
      ${counts.priorities ? agent(`${plural(counts.priorities, 'row is', 'rows are')} still in Priorities. Move them here: each is proposed in the Inbox as a work item with its order, deadline and requester, and you check its type before validating.`, btn('Move my Priorities here', 'secondary', 'data-pm-action="migrate"')) : ''}
      ${waiting.map((p) => itemCard(p)).join('')}
      ${tasks.length ? `<details class="pm-card"${ui.showTasks ? ' open' : ''} data-pm-details="tasks"><summary class="pm-label">Your other tasks · ${tasks.length}</summary>${tasks.slice(0, 50).map(taskLine).join('')}</details>` : ''}
      ${triage.length ? `<details class="pm-card"${ui.showTriage ? ' open' : ''} data-pm-details="triage"><summary class="pm-label">To triage · ${triage.length}</summary><span class="pm-caption">Requests and problems already in your memory, never taken on. Open one to choose its type and workflow, or set it aside: it stays in the memory.</span>${triage.map((p) => `<div class="pm-line"><button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(p.ref)}">${esc(p.node.label)}</button><div class="pm-row">${typeSticker(p.kind)}${p.requesters.length ? `<span class="pm-caption">${esc(p.requesters.map((r) => r.label).join(', '))}</span>` : ''}${btn('Not my work', 'tertiary', `data-pm-dismiss="${esc(p.ref)}"`)}</div></div>`).join('')}</details>` : ''}
      ${others.length ? `<details class="pm-card"${ui.showOthers ? ' open' : ''} data-pm-details="others"><summary class="pm-label">Waiting on others · ${others.length}</summary><div class="pm-body">${others.map((p) => itemCard(p)).join('')}</div></details>` : ''}</div>`;
  }

  function listScreen(m) {
    const list = byOrder(items(m));
    const total = m.nodes.filter((node) => WORK_KINDS.has(kindOf(node))).length;
    let content;
    if (!list.length) content = total ? `<p class="pm-quiet">No item matches.</p>` : '';
    else content = `<table class="pm-table pm-wide"><thead><tr><th>Item</th><th>Type</th><th>Step</th><th>Who acts</th><th>Quarter</th><th>Level</th><th>Deadline</th><th>Asked by</th><th>Evidence</th></tr></thead><tbody>${list.map((p) => `<tr class="pm-click" data-pm-open="${esc(p.ref)}"><td><button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(p.ref)}">${esc(p.node.label)}</button><div class="pm-caption">${esc(p.products.map((x) => x.label).join(' · '))}</div></td><td>${esc(typeLabel(p.kind))}${p.pm.severity ? ` · ${esc(label(SEVERITIES, p.pm.severity))}` : ''}</td><td>${stateSticker(p)}</td><td class="pm-caption">${p.step ? esc(label(ACTORS, p.step.actor)) : '—'}</td><td>${esc(plannedQuarter(p.pm) ? quarterName(plannedQuarter(p.pm)) : '—')}</td><td>${levelSticker(p.pm.level) || '—'}</td><td>${dueSticker(p.row) || '—'}</td><td class="pm-caption">${esc(p.requesters.map((r) => r.label).join(', ') || '—')}</td><td>${p.evidence.length}</td></tr>`).join('')}</tbody></table>
      <div class="pm-narrow">${list.map((p) => itemCard(p)).join('')}</div>`;
    return head('All work items', 'Problems, requests, bugs and commitments, in the order of the roadmap: quarter, then level', filters(chip('Closed', ui.showClosed, 'data-pm-toggle="closed"'))) + `<div class="pm-body">${ui.creating ? createForm(m) : ''}${emptyNote(total)}${content}</div>`;
  }

  function boardScreen(m) {
    const list = byOrder(items(m));
    const columns = PHASES.filter(([id]) => ui.showClosed || id !== 'closed').map(([id, text]) => {
      const inColumn = list.filter((p) => p.state === id);
      return `<section class="pm-col"><header><span>${text}</span><span>${inColumn.length}</span></header>${inColumn.map((p) => itemCard(p)).join('') || '<span class="pm-caption">—</span>'}</section>`;
    }).join('');
    return head('Board', 'Every item by the phase of its current step', filters(chip('Closed', ui.showClosed, 'data-pm-toggle="closed"'))) + `<div class="pm-body">${ui.creating ? createForm(m) : ''}<div class="pm-board">${columns}</div></div>`;
  }

  function matrixScreen(m) {
    const list = items(m, { closed: false });
    const placed = list.filter((p) => p.pm.value && p.pm.effort), unplaced = list.filter((p) => !(p.pm.value && p.pm.effort));
    const position = (level) => [12, 37, 63, 88][LEVELS.findIndex(([id]) => id === level)];
    return head('Matrix', 'Value and effort: an input to the roadmap decision, not a priority of its own', filters()) + `<div class="pm-body">${ui.creating ? createForm(m) : ''}<div class="pm-axis"><span>↑ Value</span><span>Effort →</span></div><div class="pm-matrix">
        <span class="pm-q" style="left:8px;top:6px">Quick wins</span><span class="pm-q" style="right:8px;top:6px">Big bets</span><span class="pm-q" style="left:8px;bottom:6px">Fill-ins</span><span class="pm-q" style="right:8px;bottom:6px">Avoid</span>
        ${placed.map((p, index) => `<button type="button" class="pm-dot" data-pm-open="${esc(p.ref)}" title="${esc(`${typeLabel(p.kind)} · ${p.node.label}`)}" style="left:${position(p.pm.effort)}%;top:${100 - position(p.pm.value) + (index % 3) * 4}%;--s:${Math.min(28, 10 + p.evidence.length * 2)}px"><i></i><span>${esc(p.node.label)}</span></button>`).join('')}
      </div><span class="pm-caption">Dot size: amount of evidence. Set value and effort in the item.</span>
      ${unplaced.length ? `<p class="pm-group">To assess · ${unplaced.length}</p>${unplaced.map((p) => `<button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(p.ref)}">${esc(`${typeLabel(p.kind)} · ${p.node.label}`)}</button>`).join('')}` : ''}</div>`;
  }

  /** Roadmap entries: open work items and, from before work items existed, solutions placed on the roadmap. */
  function roadmapEntries(m) {
    const open = items(m, { closed: false }).filter((p) => p.pm.workflow && !(p.kind === 'feature_request' && p.pm.route !== 'small_change' && !plannedQuarter(p.pm)));
    const legacy = m.nodes.filter((node) => SOLUTION_KINDS.has(kindOf(node)) && plannedQuarter(pmOf(node)) && node.status !== 'archived').map((node) => ({ node, kind: kindOf(node), ref: refOf(node), pm: pmOf(node), legacy: true }));
    return [...open, ...legacy];
  }
  const rankOf = (entry) => Number.isInteger(entry.pm.rank) ? entry.pm.rank : 1e6;
  const levelIndex = (entry) => entry.pm.level ? Number(entry.pm.level.slice(1)) : 5;
  /** The roadmap column of an entry: a past quarter shows in the current one, a far one in Later. */
  function columnOf(entry) {
    const q = plannedQuarter(entry.pm), current = currentQuarter(), last = shiftQuarter(current, 3);
    if (!q) return undefined;
    if (q === 'later' || q > last) return 'later';
    return q < current ? current : q;
  }
  const byLevel = (list) => [...list].sort((a, b) => levelIndex(a) - levelIndex(b) || rankOf(a) - rankOf(b) || a.node.label.localeCompare(b.node.label));

  function roadmapScreen(m) {
    const entries = roadmapEntries(m), current = currentQuarter();
    const columns = [...quarterChoices(), 'later'].map((column) => {
      const inColumn = byLevel(entries.filter((entry) => columnOf(entry) === column));
      const points = inColumn.reduce((sum, entry) => sum + (EFFORT_POINTS[entry.pm.effort] || 0), 0), unsized = inColumn.filter((entry) => !entry.pm.effort).length;
      // Deadlines falling in this quarter for items planned elsewhere, or not planned.
      const missing = column === 'later' ? [] : items(m, { closed: false }).filter((p) => p.row?.dueDay && quarterOf(p.row.dueDay) === column && columnOf(p) !== column);
      let lastLevel = null;
      const cards = inColumn.map((entry) => {
        const level = entry.pm.level || '';
        const group = level !== lastLevel ? `<span class="pm-level-head">${esc(level ? label(LEVEL_LIST, level) : 'No level yet')}</span>` : '';
        lastLevel = level;
        const sameLevel = inColumn.filter((other) => (other.pm.level || '') === level);
        const position = sameLevel.indexOf(entry);
        const moves = `<div class="pm-row">${btn('↑', 'tertiary', `data-pm-rank="${esc(column)}|${esc(entry.ref)}|-1" aria-label="Move up"${position === 0 ? ' disabled' : ''}`)}${btn('↓', 'tertiary', `data-pm-rank="${esc(column)}|${esc(entry.ref)}|1" aria-label="Move down"${position === sameLevel.length - 1 ? ' disabled' : ''}`)}${select(`data-pm-level-ref="${esc(entry.ref)}" aria-label="Priority level"`, LEVEL_LIST, entry.pm.level, 'Level…')}${select(`data-pm-quarter-ref="${esc(entry.ref)}" aria-label="Quarter"`, [...quarterChoices(), 'later'].map((id) => [id, quarterName(id)]), plannedQuarter(entry.pm), 'Not planned')}</div>`;
        const past = plannedQuarter(entry.pm) && plannedQuarter(entry.pm) !== 'later' && plannedQuarter(entry.pm) < current ? sticker(`From ${quarterName(plannedQuarter(entry.pm))}`, 'warning') : '';
        const far = column === 'later' && plannedQuarter(entry.pm) !== 'later' ? sticker(quarterName(plannedQuarter(entry.pm)), 'quiet') : '';
        if (entry.legacy) return `${group}<article class="pm-card"><div class="pm-row">${sticker(KIND_LABELS[entry.kind] || entry.kind, 'quiet')}${past}${far}</div><button type="button" class="vp-link vp-link--small pm-left pm-title" data-pm-node="${esc(entry.node.id)}">${esc(entry.node.label)}</button>${moves}</article>`;
        return `${group}<article class="pm-card"><div class="pm-row">${typeSticker(entry.kind)}${stateSticker(entry)}${dueSticker(entry.row)}${entry.row?.plannedAfterDue ? sticker('After its deadline', 'negative') : ''}${past}${far}</div><button type="button" class="vp-link vp-link--small pm-left pm-title" data-pm-open="${esc(entry.ref)}">${esc(entry.node.label)}</button>${entry.pm.effort ? `<span class="pm-caption">Effort ${esc(label(LEVELS, entry.pm.effort).toLowerCase())}</span>` : ''}${moves}</article>`;
      }).join('');
      const name = column === current ? `${quarterName(column)} · now` : quarterName(column);
      return `<section class="pm-col" data-pm-column="${esc(column)}"><header><span>${esc(name)}</span><span>${inColumn.length}</span></header>
        <span class="pm-caption">${inColumn.length ? `Effort ${points} pts${unsized ? ` · ${plural(unsized, 'item', 'items')} not sized` : ''}` : 'Nothing planned'}</span>
        ${missing.length ? `<div class="pm-alert">${esc(plural(missing.length, 'deadline falls', 'deadlines fall'))} in this quarter for work planned elsewhere: ${missing.map((p) => `<button type="button" class="vp-link vp-link--small" data-pm-open="${esc(p.ref)}">${esc(p.node.label)}</button>`).join(', ')}</div>` : ''}
        ${cards || '<span class="pm-caption">—</span>'}</section>`;
    }).join('');
    const unplanned = entries.filter((entry) => !entry.legacy && !plannedQuarter(entry.pm));
    return head('Roadmap', 'What you plan each quarter, by priority level. Deadlines and effort help you decide; the order inside a level is yours.', filters()) +
      `<div class="pm-body">${ui.creating ? createForm(m) : ''}${agent('Plan an item in a quarter and give it a level (P1 critical to P4 low); move it up or down inside its level. The agent follows this order when you ask what to do next. Ask it to help prepare a quarter: it shows the load, the deadlines and what is not planned.')}
      <div class="pm-board">${columns}</div>
      ${unplanned.length ? `<p class="pm-group">Not planned · ${unplanned.length}</p>${unplanned.map((p) => `<div class="pm-line"><button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(p.ref)}">${esc(`${typeLabel(p.kind)} · ${p.node.label}`)}</button><div class="pm-row">${levelSticker(p.pm.level)}${dueSticker(p.row)}${select(`data-pm-quarter-ref="${esc(p.ref)}" aria-label="Quarter"`, [...quarterChoices(), 'later'].map((id) => [id, quarterName(id)]), undefined, 'Plan…')}</div></div>`).join('')}` : ''}</div>`;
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
    return head('Goals', 'How you will know each problem is solved, and the OKRs and KPIs they support', `<div class="pm-row">${chip('Closed', ui.showClosed, 'data-pm-toggle="closed"')}</div>`) +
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
    return `<form class="pm-card pm-form" data-pm-form="create"><span class="pm-label">New item</span>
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
      ${choices.map((workflow) => `<article class="pm-card pm-choice"><h3>${esc(workflow.label)}</h3>${workflow.whenToUse ? `<span class="pm-caption">When: ${esc(workflow.whenToUse)}</span>` : ''}${flow(workflow)}<div class="pm-row">${btn('Use this workflow', 'secondary', `data-pm-use-workflow="${esc(workflow.id)}"`)}</div></article>`).join('') || '<span class="pm-quiet">No workflow applies to this type yet. Create one in Workflows.</span>'}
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

  /** The current step: what to do now, each criterion with its action, then the move. */
  function nowCard(m, p) {
    if (!p.pm.workflow || !p.workflow) {
      return `<section class="pm-now" aria-label="What to do now"><div class="pm-now-top"><div><div class="pm-caption">${p.pm.workflow ? `The workflow ${esc(p.pm.workflow)} no longer exists` : 'Not taken on yet'}</div><div class="pm-step-name">Choose how to handle it</div></div></div>
        <p class="pm-quiet">Pick the workflow it follows: the steps, what you check at each one and what the agent does. Not the right type? Change it from ⋯. Not yours?</p>
        <div class="pm-row">${btn('Not my work', 'tertiary', `data-pm-dismiss="${esc(p.ref)}"`)}${btn('✦ Ask the agent to triage it', 'tertiary', 'data-pm-action="ask-agent"')}</div>
        ${workflowChooser(p)}</section>`;
    }
    const steps = p.workflow.steps, step = p.step, { next, previous, skipped } = neighbourSteps(p);
    if (p.state === 'closed') {
      return `<section class="pm-now pm-now--closed"><div class="pm-step-name">Closed · ${esc(label(CLOSURES, p.pm.closure) || 'done')}</div><div class="pm-row">${btn(`Reopen at ${step.label}`, 'secondary', `data-pm-step="${esc(step.id)}"`)}</div></section>`;
    }
    const criteria = (step.criteria || []).map((criterion) => {
      const check = checkOf(criterion.check);
      const ticked = (p.pm.ticks?.[step.id] || []).includes(criterion.label);
      return { label: criterion.label || (check && check[1]) || '', check: criterion.check, met: check ? check[2](snapshotOf(p)) : ticked ? true : null, judged: !check };
    });
    const left = criteria.filter((criterion) => criterion.met !== true).length;
    const progress = steps.map((s, index) => `<span class="${index < p.stepIndex ? 'pm-done' : index === p.stepIndex ? 'pm-now-seg' : skipped.has(s.id) ? 'pm-skip' : ''}" title="${esc(s.label)}"></span>`).join('');
    const rows = criteria.map((criterion) => {
      const tick = criterion.judged
        ? `<input type="checkbox" class="pm-tick-box" data-pm-tick="${esc(criterion.label)}"${criterion.met ? ' checked' : ''} aria-label="${esc(criterion.label)}: done">`
        : `<span class="pm-tick${criterion.met ? ' pm-tick--ok' : ''}" aria-hidden="true">${criterion.met ? '✓' : ''}</span>`;
      const control = criterionControl(m, p, criterion, criterion.check);
      return `<div class="pm-todo"><span>${tick}</span><div class="pm-todo-body"><span class="pm-todo-label">${esc(criterion.label)}${criterion.judged ? ' <span class="pm-caption">· your call</span>' : ''}</span>${control}</div></div>`;
    }).join('');
    let discoveryNote = '';
    if (step.state === 'discovery') {
      const d = discoveryOf(p);
      if (d && d.meta.phase === 'concluded' && DISCOVERY_NEXT[d.meta.outcome]) {
        const [text, move] = DISCOVERY_NEXT[d.meta.outcome];
        const action = move === 'next' && next ? btn(`Move to ${next.label}`, '', `data-pm-step="${esc(next.id)}"`)
          : move === 'first' ? btn(`Back to ${steps[0].label}`, '', `data-pm-step="${esc(steps[0].id)}"`)
          : move === 'refused' || move === 'on_hold' ? btn(move === 'refused' ? 'Close as refused' : 'Put on hold', '', `data-pm-close="${move}"`) : '';
        discoveryNote = agent(`${esc(d.node.label)}: ${esc(label(OUTCOMES, d.meta.outcome) || d.meta.outcome)}. ${esc(text)}`, action);
      }
    }
    const move = next ? btn(`Move to ${next.label} →`, '', `data-pm-step="${esc(next.id)}"`) : btn('Close as solved', '', 'data-pm-close="solved"');
    return `<section class="pm-now" aria-label="What to do now">
      <div class="pm-now-top"><div><div class="pm-caption">Step ${p.stepIndex + 1} of ${steps.length} · ${esc(p.workflow.label)} · ${esc(label(ACTORS, step.actor))}</div><div class="pm-step-name">${esc(step.label)}</div></div><div class="pm-progress" title="${esc(steps.map((s) => s.label).join(' → '))}">${progress}</div></div>
      ${step.description ? `<p class="pm-purpose">${esc(step.description)}</p>` : ''}
      ${criteria.length ? `<div class="pm-todo-title">To move on</div><div class="pm-todos">${rows}</div>` : ''}
      ${discoveryNote}
      ${ui.picker === 'describe' ? describeForm(p) : ''}
      <div class="pm-now-actions">${move}${btn('✦ Ask the agent to prepare this step', 'tertiary', 'data-pm-action="ask-agent"')}${previous ? btn(`Back to ${previous.label}`, 'tertiary', `data-pm-step="${esc(previous.id)}"`) : ''}<span class="pm-caption pm-push">${left ? `${plural(left, 'thing', 'things')} left · you can still move on` : 'Everything is set'}</span></div>
      ${step.agentInstructions ? `<details class="pm-agent-does"><summary>What the agent does at this step</summary><p>${esc(step.agentInstructions)}</p>${openWorkflows ? `<button type="button" class="vp-link vp-link--small" data-pm-edit-workflow="${esc(p.workflow.id)}">Edit it in Settings → Product workflows</button>` : ''}</details>` : ''}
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
    const meta = [typeSticker(p.kind), levelSticker(p.pm.level), quarterSticker(p.pm), p.pm.due ? `<span class="pm-caption">Due ${esc(dueText(p.pm.due))}</span>` : '', p.row?.plannedAfterDue ? sticker('Planned after its deadline', 'negative') : '', p.pm.tracked === false ? sticker('Not my work', 'quiet') : '', products.length ? `<span class="pm-caption">${esc(products.join(', '))}</span>` : ''].filter(Boolean).join('');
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
          ${p.workflow ? fold('workflow', 'Whole workflow', p.workflow.label, `${flow(p.workflow, p.state === 'closed' ? -1 : p.stepIndex)}<div class="pm-row">${btn('Edit this workflow', 'tertiary', `data-pm-edit-workflow="${esc(p.workflow.id)}"`)}</div>`) : ''}
        </div></div>`;
  }

  function whyForm(ref, why) {
    return `<form class="pm-form" data-pm-form="why" data-pm-ref="${esc(ref)}"><label class="pm-field"><span>Why (one sentence: the problem or need it answers)</span><textarea class="vp-textarea" name="why" rows="2" maxlength="2000">${esc(why || '')}</textarea></label><div class="pm-row">${btn('Save', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</div></form>`;
  }

  /** The workflow as a flow of steps; the current step is highlighted, the ones before it are done. */
  function flow(workflow, current = -1) {
    const steps = workflow?.steps || [];
    return `<ol class="pm-flow" aria-label="${esc(workflow?.label || 'Workflow')}">${steps.map((step, index) => `<li class="pm-flow-node pm-actor-${esc(step.actor)}${index === current ? ' pm-flow-current' : ''}${current >= 0 && index < current ? ' pm-flow-done' : ''}"${index === current ? ' aria-current="step"' : ''}>
      <span class="pm-flow-ico">${icon(current >= 0 && index < current ? 'check-circle' : ACTOR_ICONS[step.actor])}</span><span class="pm-flow-txt"><span class="pm-flow-t">${esc(step.label || 'Untitled step')}</span><span class="pm-flow-o">${esc(label(ACTORS, step.actor))}${step.onlyIf ? ` · only if ${esc((checkOf(step.onlyIf) || [])[1] || step.onlyIf).toLowerCase()}` : ''}</span></span></li>`).join('')}
      <li class="pm-flow-node pm-flow-end"><span class="pm-flow-ico">${icon('check-circle')}</span><span class="pm-flow-txt"><span class="pm-flow-t">Close</span><span class="pm-flow-o">Inform who asked</span></span></li></ol>`;
  }

  function workflowsScreen() {
    if (ui.editing !== undefined) return editorScreen();
    const tools = `<div class="pm-row">${btn('New workflow', '', 'data-pm-action="new-workflow"')}</div>`;
    let content;
    if (ui.workflows === undefined) content = `<p class="pm-quiet">${ui.workflowsError ? esc(ui.workflowsError) : 'Loading workflows…'}</p>${ui.workflowsError ? btn('Retry', 'secondary', 'data-pm-action="reload-workflows"') : ''}`;
    else content = workflowList().map((workflow) => `<article class="pm-card"><div class="pm-row">${sticker(workflow.builtIn ? (workflow.modified ? 'Built-in · edited' : 'Built-in') : 'Yours', workflow.builtIn ? 'quiet' : 'info')}${(workflow.appliesTo || ['problem']).map((kind) => sticker(typeLabel(kind, true), 'neutral')).join('')}${workflow.retired ? sticker('Retired', 'warning') : ''}${workflow.usedBy ? sticker(plural(workflow.usedBy, 'open item', 'open items'), 'neutral') : ''}</div>
      <h3>${esc(workflow.label)}</h3>${workflow.whenToUse ? `<span class="pm-caption">When: ${esc(workflow.whenToUse)}</span>` : ''}${workflow.description ? `<span class="pm-caption">${esc(workflow.description)}</span>` : ''}
      ${flow(workflow)}
      <div class="pm-row">${btn('Edit', 'secondary', `data-pm-edit-workflow="${esc(workflow.id)}"`)}${btn('Duplicate', 'tertiary', `data-pm-duplicate-workflow="${esc(workflow.id)}"`)}</div></article>`).join('');
    return `<header class="pm-head">${settingsMode ? '' : `<button type="button" class="vp-link vp-link--small pm-left" data-pm-action="close-workflows">${icon('arrow-left')} ${esc(label(VIEWS, ui.view))}</button>`}${settingsMode ? '' : '<h1>Workflows</h1>'}<p>The paths each type of item follows. At every step the agent reads its instructions and checks its criteria before proposing anything.</p>${tools}</header>` +
      `<div class="pm-body">${agent('Closing (solved, refused, merged, on hold, transferred) is possible at any step, so it is not a step of its own. A step can apply only when a condition is met, like a request routed as a small change. You can also describe a workflow in words and ask the agent to draft it.')}${content}</div>`;
  }

  const blankStep = () => ({ label: '', state: 'qualifying', actor: 'you', description: '', agentInstructions: '', criteria: [] });

  function stepEditor(step, index, count) {
    const checks = new Set(step.criteria.filter((criterion) => criterion.check).map((criterion) => criterion.check));
    const others = step.criteria.filter((criterion) => !criterion.check).map((criterion) => criterion.label).join('\n');
    return `<article class="pm-card pm-step-edit" data-pm-step-index="${index}"><div class="pm-row"><span class="pm-label pm-grow">Step ${index + 1}</span>
        ${btn('↑', 'tertiary', `data-pm-step-move="${index}:-1" aria-label="Move step ${index + 1} up"${index === 0 ? ' disabled' : ''}`)}${btn('↓', 'tertiary', `data-pm-step-move="${index}:1" aria-label="Move step ${index + 1} down"${index === count - 1 ? ' disabled' : ''}`)}${btn('Remove', 'tertiary', `data-pm-step-remove="${index}"${count === 1 ? ' disabled' : ''}`)}</div>
      <div class="pm-fields"><label class="pm-field"><span>Name</span>${input(`data-pm-s="label" maxlength="120" required`, step.label)}</label>
        <label class="pm-field"><span>Phase</span>${select('data-pm-s="state"', STEP_STATES.map(([id]) => [id, label(PHASES, id)]), step.state)}</label>
        <label class="pm-field"><span>Who acts</span>${select('data-pm-s="actor"', ACTORS, step.actor)}</label>
        <label class="pm-field"><span>Only if</span>${select('data-pm-s="onlyIf"', CHECKS.map(([id, text]) => [id, text]), step.onlyIf, 'Always')}</label></div>
      <label class="pm-field"><span>What happens at this step</span><textarea class="vp-textarea" data-pm-s="description" rows="2" maxlength="2000">${esc(step.description || '')}</textarea></label>
      <label class="pm-field"><span>Instructions for the agent</span><textarea class="vp-textarea" data-pm-s="agentInstructions" rows="2" maxlength="2000">${esc(step.agentInstructions || '')}</textarea></label>
      <fieldset class="pm-field pm-checks"><legend>Criteria OneAgent checks</legend>${CHECKS.map(([id, text]) => `<label><input type="checkbox" data-pm-check="${id}"${checks.has(id) ? ' checked' : ''}><span>${esc(text)}</span></label>`).join('')}</fieldset>
      <label class="pm-field"><span>Other criteria, judged by you (one per line)</span><textarea class="vp-textarea" data-pm-s="criteria" rows="2">${esc(others)}</textarea></label></article>`;
  }

  function editorScreen() {
    const draft = ui.draft;
    if (!draft) { ui.editing = undefined; return workflowsScreen(); }
    const saved = draft.id ? workflowOf(draft.id) : undefined;
    const actions = [btn('Save', '', 'type="submit"'), btn('Cancel', 'tertiary', 'data-pm-action="cancel-workflow"'),
      saved?.builtIn && saved.modified ? btn('Reset to original', 'tertiary', 'data-pm-action="reset-workflow"') : '',
      saved && !saved.builtIn ? btn('Delete', 'tertiary', `data-pm-action="delete-workflow"${saved.usedBy ? ' disabled title="Open items follow this workflow"' : ''}`) : ''].join('');
    const kinds = new Set(draft.appliesTo || ['problem']);
    return `<header class="pm-head"><button type="button" class="vp-link vp-link--small pm-left" data-pm-action="cancel-workflow">${icon('arrow-left')} Workflows</button>
      <h1>${esc(draft.id ? `Edit ${saved?.label || draft.label}` : 'New workflow')}</h1>
      ${saved?.builtIn ? '<p>Built-in workflow: your changes replace it, and “Reset to original” brings it back.</p>' : ''}${saved?.usedBy ? `<p>${plural(saved.usedBy, 'open item follows', 'open items follow')} it: removing the step an item is at is refused.</p>` : ''}</header>
      <form class="pm-body pm-form" data-pm-form="workflow">
        <div class="pm-card"><div class="pm-fields"><label class="pm-field"><span>Name</span>${input('data-pm-w="label" required maxlength="120"', draft.label)}</label>
          <label class="pm-field"><span>When to use it</span>${input('data-pm-w="whenToUse" maxlength="2000"', draft.whenToUse || '')}</label></div>
          <label class="pm-field"><span>Description</span><textarea class="vp-textarea" data-pm-w="description" rows="2" maxlength="2000">${esc(draft.description || '')}</textarea></label>
          <fieldset class="pm-field pm-checks"><legend>Applies to</legend>${TYPES.map(([id, , many]) => `<label><input type="checkbox" data-pm-applies="${id}"${kinds.has(id) ? ' checked' : ''}><span>${esc(many)}</span></label>`).join('')}</fieldset></div>
        <span class="pm-label">Preview</span><div data-pm-preview>${flow(draft)}</div>
        ${draft.steps.map((step, index) => stepEditor(step, index, draft.steps.length)).join('')}
        <div class="pm-row">${btn('Add a step', 'secondary', 'data-pm-action="add-step"')}</div>
        <div class="pm-row">${actions}</div></form>`;
  }

  /** Read the editor fields back into the draft, keeping step ids. */
  function readDraft() {
    const form = root.querySelector('[data-pm-form="workflow"]');
    if (!form || !ui.draft) return ui.draft;
    for (const key of ['label', 'whenToUse', 'description']) ui.draft[key] = form.querySelector(`[data-pm-w="${key}"]`)?.value ?? '';
    ui.draft.appliesTo = [...form.querySelectorAll('[data-pm-applies]')].filter((box) => box.checked).map((box) => box.dataset.pmApplies);
    ui.draft.steps = [...form.querySelectorAll('[data-pm-step-index]')].map((card) => {
      const previous = ui.draft.steps[Number(card.dataset.pmStepIndex)] || {};
      const field = (key) => card.querySelector(`[data-pm-s="${key}"]`)?.value ?? '';
      const checks = [...card.querySelectorAll('[data-pm-check]')].filter((box) => box.checked).map((box) => ({ check: box.dataset.pmCheck, label: (checkOf(box.dataset.pmCheck) || [])[1] }));
      const others = field('criteria').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => ({ label: line }));
      return { ...(previous.id ? { id: previous.id } : {}), label: field('label'), state: field('state'), actor: field('actor'), ...(field('onlyIf') ? { onlyIf: field('onlyIf') } : {}), description: field('description'), agentInstructions: field('agentInstructions'), criteria: [...checks, ...others] };
    });
    return ui.draft;
  }

  function editWorkflow(id, copy) {
    const source = id ? workflowOf(id) : undefined;
    if (source) {
      const draft = JSON.parse(JSON.stringify({ id: source.id, label: source.label, description: source.description || '', whenToUse: source.whenToUse || '', appliesTo: source.appliesTo || ['problem'], ...(source.retired ? { retired: true } : {}), steps: source.steps }));
      ui.draft = copy ? { ...draft, id: undefined, retired: undefined, label: `${source.label} (copy)` } : draft;
    } else ui.draft = { label: '', description: '', whenToUse: '', appliesTo: [ui.kind !== 'all' ? ui.kind : 'problem'], steps: [blankStep()] };
    ui.editing = ui.draft.id || '';
    ui.workflowsOpen = true; ui.current = undefined; ui.dirty = true; ui.error = '';
    render(true);
    root.querySelector('.pm-page')?.scrollTo?.(0, 0);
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
    const content = screen(m);
    const focused = document.activeElement?.matches?.('[data-pm-search]');
    root.innerHTML = `<div class="pm-page">${settingsMode ? '' : viewTabs()}<div data-pm-error>${ui.error ? `<div class="pm-error" role="alert">${esc(ui.error)}</div>` : ''}${ui.notice ? `<div class="pm-agent" role="status">${esc(ui.notice)}</div>` : ''}</div>${content}</div>`;
    root.querySelector('.pm-page').scrollTop = scroll;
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

  async function run(operation, payload, after) {
    ui.busy = true; ui.error = ''; ui.notice = '';
    const controls = [...root.querySelectorAll('button, select, input, textarea')].filter((control) => !control.disabled);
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
    }
  }

  const setFields = (ref, change, after) => run('set-fields', { ref, change }, after);
  const openItem = (ref) => { ui.current = ref; ui.folds = new Set(); ui.picker = undefined; ui.error = ''; ui.notice = ''; ui.workflowsOpen = false; };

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
    const step = target.steps.find((s) => s.id === p.pm.step) || target.steps.find((s) => s.state === p.state) || target.steps[0];
    setFields(p.ref, { workflow: target.id, step: step.id });
  }

  /** Move an item up or down inside its level, in a roadmap column: the whole column order is sent. */
  function moveRank(column, ref, delta) {
    const m = model();
    const list = byLevel(roadmapEntries(m).filter((entry) => columnOf(entry) === column));
    const index = list.findIndex((entry) => entry.ref === ref);
    const target = list[index + delta];
    if (index < 0 || !target || (target.pm.level || '') !== (list[index].pm.level || '')) return;
    [list[index], list[index + delta]] = [list[index + delta], list[index]];
    void run('reorder', { quarter: column, order: list.map((entry) => entry.ref) });
  }

  function updateHypotheses(ref, change) {
    const node = model().byRef.get(ref);
    const list = Array.isArray(node?.meta?.discovery?.hypotheses) ? node.meta.discovery.hypotheses.map((h) => ({ ...h })) : [];
    change(list);
    void run('set-discovery', { ref, change: { hypotheses: list.length ? list : null } });
  }

  const currentItem = () => { const m = model(), node = m.byRef.get(ui.current); return node ? itemInfo(m, node) : undefined; };
  const leaveEditor = () => { ui.editing = undefined; ui.draft = undefined; ui.dirty = false; };

  function onClick(event) {
    const target = event.target.closest('button, [data-pm-open], summary');
    if (!target || !root.contains(target) || target.disabled) return;
    const data = target.dataset;
    if (target.tagName === 'SUMMARY') {
      const folded = target.closest('[data-pm-fold]');
      if (folded) { if (folded.open) ui.folds.delete(folded.dataset.pmFold); else ui.folds.add(folded.dataset.pmFold); return; }
      const details = target.closest('[data-pm-details]'); if (details) { const key = { tasks: 'showTasks', triage: 'showTriage' }[details.dataset.pmDetails] || 'showOthers'; ui[key] = !details.open; }
      return;
    }
    if (target.type === 'submit') return;
    if (data.pmTab) { if (ui.editing !== undefined) leaveEditor(); ui.view = data.pmTab; ui.current = undefined; ui.workflowsOpen = false; ui.picker = undefined; ui.error = ''; render(true); return; }
    if (data.pmKind) { ui.kind = data.pmKind; render(); return; }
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
    if (data.pmRank) { const [column, ref, delta] = data.pmRank.split('|'); moveRank(column, ref, Number(delta)); return; }
    if (data.pmSet) { let change; try { change = JSON.parse(data.pmSet); } catch { return; } setFields(data.pmRef || ui.current, change); return; }
    if (data.pmOpenFold) { ui.folds.add(data.pmOpenFold); if (data.pmThenPicker) ui.picker = data.pmThenPicker; render(); root.querySelector(`[data-pm-fold="${data.pmOpenFold}"]`)?.scrollIntoView?.({ block: 'start' }); return; }
    if (data.pmHypothesisRemove) { const [ref, index] = data.pmHypothesisRemove.split(/:(?=\d+$)/); updateHypotheses(ref, (list) => list.splice(Number(index), 1)); return; }
    if (data.pmEditWorkflow) { if (!settingsMode && openWorkflows) openWorkflows(data.pmEditWorkflow); else editWorkflow(data.pmEditWorkflow); return; }
    if (data.pmDuplicateWorkflow) { editWorkflow(data.pmDuplicateWorkflow, true); return; }
    if (data.pmStepMove) { const [index, delta] = data.pmStepMove.split(':').map(Number), steps = readDraft().steps, to = index + delta; if (steps[to]) { [steps[index], steps[to]] = [steps[to], steps[index]]; render(true); } return; }
    if (data.pmStepRemove !== undefined) { const steps = readDraft().steps; if (steps.length > 1) { steps.splice(Number(data.pmStepRemove), 1); render(true); } return; }
    if (data.pmTask) { event.preventDefault(); openTask?.(data.pmTask); return; }
    if (data.pmNode) { event.preventDefault(); openNode(data.pmNode); return; }
    if (data.pmOpen) { event.preventDefault(); openItem(data.pmOpen); render(); root.querySelector('.pm-page')?.scrollTo?.(0, 0); return; }
    const action = data.pmAction;
    if (action === 'back') { ui.current = undefined; ui.picker = undefined; render(); }
    else if (action === 'new-item') { ui.creating = true; if (ui.kind !== 'all') ui.createKind = ui.kind; render(); root.querySelector('[data-pm-form="create"] input[name="label"]')?.focus(); }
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
    else if (action === 'add-step') { readDraft().steps.push(blankStep()); render(true); [...root.querySelectorAll('[data-pm-s="label"]')].pop()?.focus(); }
    else if (action === 'cancel-workflow') { leaveEditor(); ui.error = ''; render(true); }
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
    if (data.pmCreateKind !== undefined) {
      // Changing the type redraws the form: keep what was already typed.
      const form = control.closest('form');
      ui.createDraft = form ? Object.fromEntries(new win.FormData(form).entries()) : {};
      ui.createKind = control.value; ui.dirty = false; render(true);
      root.querySelector('[data-pm-form="create"] input[name="label"]')?.focus();
      return;
    }
    if (control.closest('form')) return;
    const value = control.value || null;
    if (data.pmRetype !== undefined) { if (value) void run('retype', { ref: ui.current, kind: value }, (payload) => { if (payload?.item) openItem(payload.item); }); return; }
    if (data.pmTick !== undefined) { setFields(ui.current, control.checked ? { tick: data.pmTick } : { untick: data.pmTick }); return; }
    if (data.pmDueDate !== undefined) { setFields(ui.current, { due: control.value || null }); return; }
    if (data.pmLevelRef) { setFields(data.pmLevelRef, { level: value }); return; }
    if (data.pmQuarterRef) { setFields(data.pmQuarterRef, { quarter: value }); return; }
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
    } else if (kind === 'workflow') {
      const draft = readDraft();
      const definition = {
        ...(draft.id ? { id: draft.id } : {}), label: draft.label.trim(), description: draft.description.trim(), whenToUse: draft.whenToUse.trim(), appliesTo: draft.appliesTo, ...(draft.retired ? { retired: true } : {}),
        steps: draft.steps.map((step) => ({ ...(step.id ? { id: step.id } : {}), label: step.label.trim(), state: step.state, actor: step.actor, ...(step.onlyIf ? { onlyIf: step.onlyIf } : {}), description: step.description.trim(), agentInstructions: step.agentInstructions.trim(), criteria: step.criteria }))
      };
      void run('save-workflow', { definition }, async (payload) => {
        if (payload?.saved) leaveEditor();
        await loadWorkflows();
      });
    }
  }

  function onInput(event) {
    const control = event.target;
    if (!root.contains(control)) return;
    if (control.matches('[data-pm-search]')) { ui.search = control.value; render(); return; }
    if (control.closest('[data-pm-form="workflow"]')) {
      ui.dirty = true;
      const preview = root.querySelector('[data-pm-preview]');
      if (preview) preview.innerHTML = flow(readDraft());
      return;
    }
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
