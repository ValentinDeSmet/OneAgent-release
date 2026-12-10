/**
 * Product page: the user's work hub. Every work item (a problem, a request, a
 * bug, a commitment or a dependency) follows a workflow and sits at one step;
 * the roadmap (horizon and order) is the only priority. Views: Waiting on me,
 * List, Board, Matrix, Roadmap, Goals and Shared sheets, plus the item card and
 * the workflow templates.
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
  const TYPES = [['problem', 'Problem / opportunity', 'Problems & opportunities'], ['feature', 'Solution', 'Solutions'], ['feature_request', 'Request', 'Requests'], ['bug', 'Bug', 'Bugs'], ['commitment', 'Commitment', 'Commitments'], ['dependency', 'Dependency', 'Dependencies']];
  const WORK_KINDS = new Set(TYPES.map(([id]) => id));
  const STATES = [['to_qualify', 'To qualify', 'neutral'], ['qualifying', 'Qualifying', 'warning'], ['discovery', 'Study', 'info'], ['defined', 'Decide', 'secondary'], ['planned', 'Planned', 'secondary'], ['solution_design', 'Specify', 'secondary'], ['delivery', 'Delivery', 'secondary'], ['measuring', 'Measuring', 'positive'], ['closed', 'Closed', 'quiet']];
  // Board columns: the phase every step maps to, named for any type of item.
  const PHASES = [['to_qualify', 'Not started'], ['qualifying', 'Qualify'], ['discovery', 'Study'], ['defined', 'Decide'], ['planned', 'Planned'], ['solution_design', 'Specify'], ['delivery', 'Deliver'], ['measuring', 'Follow up'], ['closed', 'Closed']];
  // Steps of older built-in workflows and the step that replaced them (PM_STEP_ALIASES in pm-workflows.ts).
  const STEP_ALIASES = { full: { outcome: 'decide', define: 'decide', prioritize: 'decide', solution_design: 'being_solved', delivery: 'being_solved' }, direct_delivery: { define: 'decide', prioritize: 'decide', solution_design: 'being_solved', delivery: 'being_solved' }, request: { understand: 'route', small_change: 'wait_solution' }, commitment: { understand: 'agree', assess: 'study_it', negotiate: 'agree', commit: 'planned', handover: 'tell' }, dependency: { check: 'waiting', works: 'waiting' } };
  const CHOICES = [['go', 'Go'], ['study', 'Study first'], ['later', 'Later'], ['drop', 'Drop']];
  // The outcome's indicators, older single-indicator outcomes included (pmIndicatorsOf in taxonomy.ts).
  const indicatorsOf = (outcome) => !outcome ? [] : Array.isArray(outcome.indicators) && outcome.indicators.length ? outcome.indicators
    : outcome.label ? [{ label: outcome.label, baseline: outcome.baseline, target: outcome.target, measureAt: outcome.measureAt, kpi: outcome.kpi }] : [];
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
    ['discovery_linked', 'A study is linked', (s) => s.discoveries.length > 0],
    ['hypotheses_written', 'Hypotheses about the problem written', (s) => s.discoveries.some((d) => (d.hypotheses || []).length > 0)],
    ['discovery_concluded', 'A study is concluded', (s) => s.discoveries.some((d) => d.phase === 'concluded')],
    ['outcome_indicator', 'Expected outcome written', (s) => Boolean(s.pm.outcome?.summary || indicatorsOf(s.pm.outcome).length)],
    ['outcome_target', 'Today and target of an indicator', (s) => indicatorsOf(s.pm.outcome).some((i) => i.baseline && i.target)],
    ['outcome_guardrails', 'What must not get worse', (s) => Boolean(s.pm.outcome?.guardrails?.length)],
    ['outcome_measure_at', 'When to measure', (s) => indicatorsOf(s.pm.outcome).some((i) => i.measureAt)],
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
    ['requester_answered', 'The requester got an answer', (s) => ANSWERED.has(s.pm.answer)],
    ['decision_recorded', 'Decision recorded for its solutions', (s) => Boolean(s.pm.decision?.at)],
    ['solutions_delivered', 'Its chosen solutions are delivered', (s) => { const chosen = s.solutionStates.filter((x) => x.choice === 'go' || x.choice === 'study'); return chosen.length > 0 && chosen.every((x) => x.state === 'closed'); }],
    ['problem_decided', 'The problem it is attached to has decided', (s) => s.problems.some((problem) => Boolean(pmOf(problem).decision?.at) || pmOf(problem).state === 'closed')]
  ];
  // What a concluded discovery means for the problem; the user still decides.
  const DISCOVERY_NEXT = {
    validated: ['The study validated the problem. Decide which solutions to do, and when.', 'next'],
    pivoted: ['The problem is not the one we thought. Reframe the statement, then qualify it again.', 'first'],
    invalidated: ['The study found no real problem. Close it as refused and tell the requesters why.', 'refused'],
    inconclusive: ['The study is inconclusive: keep collecting, or decide with what you have.', ''],
    cancelled: ['The study was cancelled. Put the problem on hold, or start another study.', 'on_hold']
  };
  const EVIDENCE_KINDS = new Set(['insight', 'feature_request', 'bug', 'capture', 'decision', 'question', 'risk', 'concept']);
  const SOLUTION_KINDS = new Set(['feature', 'project', 'initiative']);
  const KIND_LABELS = { insight: 'Insight', feature_request: 'Request', bug: 'Bug', commitment: 'Commitment', capture: 'Capture', decision: 'Decision', question: 'Question', risk: 'Risk', concept: 'Concept', feature: 'Solution', project: 'Project', initiative: 'Initiative', discovery: 'Discovery', kpi: 'KPI', okr: 'OKR', problem: 'Problem', person: 'Person', team: 'Team', product: 'Product' };
  const VIEWS = [['mine', 'Waiting on me'], ['list', 'All work items'], ['board', 'Board'], ['matrix', 'Matrix'], ['roadmap', 'Roadmap'], ['goals', 'Goals'], ['sheets', 'Shared sheets']];
  const ui = { wmKinds: {}, wmOpen: { others: false, tasks: false }, wmFilter: '', wmHidePriorities: false, wmTriageAll: false, wmTasksAll: false, mxPending: new Map(), mxExpanded: new Set(), mxColour: 'priority', mxGoal: '', mxQuarter: '', mxPinned: undefined, mxUndo: undefined, mxFlash: undefined, mxFocus: undefined, listSort: undefined, listFilters: {}, listGroup: 'none', openFilter: undefined, canvases: {}, views: {}, cvSelected: undefined, folds: new Set(), view: 'mine', filters: { type: [], product: [], level: [] }, filterOpen: false, keepX: {}, rmView: 'quarters', rmGroup: 'level', rmSort: 'rank', rmColour: 'priority', rmZoom: 'months', rmPending: new Map(), rmUndo: undefined, rmCapEdit: undefined, rmFlash: undefined, rmFocus: undefined, current: undefined, search: '', showClosed: false, creating: false, createKind: 'feature_request', picker: undefined, dirty: false, busy: false, error: '', notice: '', workflows: undefined, workflowsError: '', work: undefined, workError: '', workKey: '', editing: undefined, draft: undefined, showOthers: false, showTasks: false, sheets: undefined, sheetId: undefined, sheetDetail: undefined, sheetDecisions: {}, sendChoices: {} };
  const pending = new Map();
  let mounted = false, queued = false, loadingWork = false, cvDrag = null, mxDrag = null, rmDrag = null;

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
    // A node first met as the other end of a link only knows its label: its own row completes it.
    const fromLink = new Set();
    for (const row of workRows()) {
      const own = { pm: row.pm, description: row.description, createdAt: row.createdAt, updatedAt: row.updatedAt };
      const node = nodeFor(row.ref, row.label, own);
      if (fromLink.has(row.ref)) { Object.assign(node.meta, own); node.label = row.label || node.label; fromLink.delete(row.ref); }
      for (const link of row.links || []) {
        const known = byRef.has(link.ref);
        const other = nodeFor(link.ref, link.label, link.createdAt ? { createdAt: link.createdAt } : {});
        if (!known) fromLink.add(link.ref);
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
  /**
   * A work item of the Product space. A feature is one once it is worked on as a solution: it follows a
   * workflow, a decision chose it, it is planned, or it addresses a problem (isSolutionWork in the CLI).
   */
  function isWorkNode(m, node) {
    const kind = kindOf(node);
    if (!WORK_KINDS.has(kind)) return false;
    if (kind !== 'feature') return true;
    const pm = pmOf(node);
    return Boolean(pm.workflow || pm.choice || pm.quarter || pm.horizon || pm.level) || m.around(node).some((link) => link.out && link.predicate === 'addresses' && ['problem', 'commitment'].includes(kindOf(link.node)));
  }
  function requestersOf(m, node) {
    // Who asked or reported it, or, for a dependency, who owes it.
    const roles = kindOf(node) === 'dependency' ? ['requested_by', 'reported_by', 'owned_by'] : ['requested_by', 'reported_by'];
    return m.around(node).filter((link) => ['person', 'team'].includes(kindOf(link.node)) && roles.includes(link.predicate)).map((link) => link.node);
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
      discoveries: p.discoveries.map((d) => d.meta?.discovery || { phase: 'framing' }),
      solutionStates: p.solutions.filter((node) => kindOf(node) === 'feature').map((node) => { const spm = pmOf(node); return { choice: spm.choice, state: spm.state || 'to_qualify', closure: spm.closure }; }) };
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
  // A step id read as stored, as the step that replaced it (older built-ins), or as the node a step turned off leads to.
  const nodeAt = (workflow, id) => {
    const find = (candidate) => candidate && workflow.nodes.find((node) => node.id === candidate && node.type !== 'start');
    const alias = STEP_ALIASES[workflow.id]?.[id];
    return find(id) || find(alias) || find(workflow.redirects?.[alias || id]) || firstNode(workflow);
  };
  const CONDITIONS = [...CHECKS.map(([id, text]) => [id, text]),
    ['discovery_validated', 'The discovery validated the problem'], ['discovery_pivoted', 'The discovery found a different problem'], ['discovery_invalidated', 'The discovery found no real problem'],
    ['discovery_inconclusive', 'The discovery is inconclusive'], ['discovery_cancelled', 'The discovery was cancelled'],
    ['route_problem', 'Routed to a problem'], ['route_small_change', 'Routed as a small change'], ['route_refused', 'Refused'], ['route_transferred', 'Transferred'],
    ['choice_go', 'The problem\'s decision: go'], ['choice_study', 'The problem\'s decision: study it first'], ['choice_later', 'The problem\'s decision: later'], ['choice_drop', 'The problem\'s decision: drop']];
  const conditionLabel = (id) => label(CONDITIONS, id) || id;
  function conditionMet(id, s) {
    if (id.startsWith('discovery_')) return s.discoveries.some((d) => d.phase === 'concluded' && d.outcome === id.slice('discovery_'.length));
    if (id.startsWith('route_')) return s.pm.route === id.slice('route_'.length);
    if (id.startsWith('choice_')) return s.pm.choice === id.slice('choice_'.length);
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

  /**
   * Every work item taken into the Product space, as item infos, before the filters. A request
   * attached to a problem is feedback: it shows on its problem, not in the lists, except where
   * it waits on the user (requests: 'waiting'), or everywhere (requests: 'all').
   */
  function allItems(m, { closed = ui.showClosed, requests = 'none' } = {}) {
    return m.nodes.filter((node) => isWorkNode(m, node) && node.status !== 'archived' && pmOf(node).tracked !== false)
      .map((node) => itemInfo(m, node))
      .filter((p) => closed || p.state !== 'closed')
      .filter((p) => p.kind !== 'feature_request' || !p.problems.length || requests === 'all' || (requests === 'waiting' && p.row?.waitingOnMe));
  }
  /** The items the filters and the search keep. */
  const items = (m, options) => allItems(m, options).filter((p) => passes(p) && searched(p));

  // Filters shared by every view: type, product and priority, in one menu.
  const FILTER_GROUPS = [['type', 'Type'], ['product', 'Product'], ['level', 'Priority']];
  const filterCount = () => FILTER_GROUPS.reduce((sum, [group]) => sum + ui.filters[group].length, 0);
  function passes(p, pm = p.pm) {
    const chosen = ui.filters;
    return (!chosen.type.length || chosen.type.includes(p.kind))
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
    if (group === 'type') return typeLabel(value);
    if (group === 'product') return productKeyName(value);
    return value ? value.toUpperCase() : 'no level';
  }
  function filterMenu() {
    const chosen = ui.filters, count = filterCount();
    const box = (group, value, text, mark = '') => `<label><input type="checkbox" data-vp-native data-pm-f="${group}" value="${esc(value)}"${chosen[group].includes(value) ? ' checked' : ''}>${mark}<span>${esc(text)}</span></label>`;
    return `<div class="pm-fmenu" data-pm-fmenu><button type="button" class="pm-fbtn${count ? ' pm-fbtn-on' : ''}" data-pm-fopen aria-haspopup="true" aria-expanded="${ui.filterOpen}" aria-label="${count ? `Filter, ${plural(count, 'filter', 'filters')} on` : 'Filter'}">${icon('filter')}<span>Filter${count ? ` · ${count}` : ''}</span><span aria-hidden="true">▾</span></button>
      <div class="pm-fpop" data-pm-fpop${ui.filterOpen ? '' : ' hidden'}><div class="pm-fgroups">
        <div><span class="pm-caps">Type</span>${TYPES.map(([id, text]) => box('type', id, text, `<span class="pm-sq pm-sq-${id}"></span>`)).join('')}</div>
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

  function requestRow(m, p, due) {
    const people = p.requesters.map((person) => person.label), created = p.node.meta?.createdAt;
    const first = [...p.evidence].sort((a, b) => String(a.meta?.createdAt || '').localeCompare(String(b.meta?.createdAt || '')))[0];
    const origin = [first ? first.label : '', created ? day(created) : ''].filter(Boolean).join(', ');
    const words = String(p.node.meta?.description || '').replace(/^As said: “([\s\S]*)”$/, '$1').trim();
    const waited = created ? Math.max(0, Math.floor((Date.now() - Date.parse(created)) / 864e5)) : undefined;
    const open = !due && ui.sortOpen === p.ref, answering = due && ui.answerOpen === p.ref, hint = p.pm.sortHint;
    const end = p.workflow?.nodes.find((node) => node.type === 'end' && node.closure !== 'merged');
    const acts = due
      ? `${btn('✦ Draft the answer', 'secondary', `data-pm-ask="${esc(p.ref)}" data-pm-purpose="answer"`)}${btn(answering ? 'Answered ▴' : 'Answered ▾', 'tertiary', `data-pm-answer-open="${esc(p.ref)}"`)}`
      : `${waited !== undefined ? `<span class="pm-wr-age${waited > 30 ? ' pm-wr-old' : ''}">${waited ? plural(waited, 'day', 'days') : 'today'}</span>` : ''}${btn(open ? 'Sort it ▴' : 'Sort it ▾', open ? '' : 'secondary', `data-pm-sort-open="${esc(p.ref)}"`)}`;
    const answerChips = answering ? `<div class="pm-wr-answer"><span class="pm-caption">They got an answer:</span>${ANSWERS.filter(([id]) => ANSWERED.has(id)).map(([id, text]) => btn(text.replace('Answered · ', ''), 'secondary', setAttr({ answer: id, ...(end ? { step: end.id } : {}) }, p.ref))).join('')}</div>` : '';
    return `<div class="pm-wr${open ? ' pm-wr-open' : ''}">
      <span class="pm-wi-avatar pm-wr-av" style="background:${personColour(people[0] || p.node.label)}">${esc(initials(people[0] || '?'))}</span>
      <div class="pm-wr-main"><div class="pm-wr-who"><b>${esc(people.join(', ') || 'Nobody linked yet')}</b>${origin ? `<span class="pm-caption">· ${esc(origin)}</span>` : ''}${p.products.map((product) => `<span class="pm-ans-chip">${esc(product.label)}</span>`).join('')}</div>
        <button type="button" class="vp-link vp-link--small pm-left pm-wr-t" data-pm-open="${esc(p.ref)}">${esc(p.node.label)}</button>
        ${words && !due ? `<q class="pm-wr-q">${esc(words)}</q>` : ''}${due ? `<span class="pm-caption">${esc(whyOf(p).main)}</span>` : ''}</div>
      <div class="pm-wr-acts">${acts}</div>
      ${!due && hint && !open ? `<div class="pm-sorting-hint pm-wr-hint">${icon('sparkles')}<span>The agent suggests <b>${esc(sortName(hint.as).replace(/^A /, '').toLowerCase())}</b>${hint.target && m.byRef.get(hint.target) ? `: ${esc(m.byRef.get(hint.target).label)}` : ''}${hint.why ? ` · ${esc(hint.why)}` : ''}</span><button type="button" class="vp-link vp-link--small" data-pm-sort-use="${esc(p.ref)}">Use it</button></div>` : ''}
      ${open ? `<div class="pm-wr-sort">${sortPanel(m, p)}</div>` : ''}${answerChips}</div>`;
  }

  function wmBlock(id, title, count, hint, body) {
    const open = ui.wmOpen[id] !== false;
    return `<section class="pm-wm-block${open ? '' : ' pm-wm-closed'}" data-wm-block="${id}"><button type="button" class="pm-wm-head" data-pm-wm-fold="${id}" aria-expanded="${open}"><span class="pm-wm-chev" aria-hidden="true">▾</span><b>${esc(title)}</b><span class="pm-wm-count">${count}</span><span class="pm-wm-hint">${esc(hint)}</span></button>${open ? `<div class="pm-wm-rows">${body}</div>` : ''}</section>`;
  }

  function mineScreen(m) {
    const all = items(m, { closed: false, requests: 'waiting' });
    const tracked = all.filter((p) => p.row && !p.row.triage);
    const allWaiting = byOrder(tracked.filter((p) => p.row.waitingOnMe));
    // What people asked: sorted and answered in their own block, not one by one in Your move.
    const requests = allWaiting.filter((p) => p.kind === 'feature_request');
    const age = (p) => String(p.node.meta?.createdAt || '');
    // To sort: at its first decision, or not routed yet (older requests start on another step); the others wait for an answer.
    const unsorted = (p) => p.step?.type === 'decision' || !(p.pm.route || p.problems.length || ANSWERED.has(p.pm.answer));
    const toSort = requests.filter(unsorted).sort((a, b) => age(a).localeCompare(age(b)));
    const answersDue = requests.filter((p) => !unsorted(p));
    const waiting = allWaiting.filter((p) => p.kind !== 'feature_request');
    const others = byOrder(tracked.filter((p) => !p.row.waitingOnMe));
    const triage = all.filter((p) => p.row?.triage).sort((a, b) => String(b.node.meta?.createdAt || b.last || '').localeCompare(String(a.node.meta?.createdAt || a.last || '')));
    const tasks = Array.isArray(ui.work?.tasks) ? ui.work.tasks : [];
    const counts = ui.work?.counts || {};
    const loading = ui.work === undefined ? `<p class="pm-quiet">${ui.workError ? esc(ui.workError) : 'Loading your work…'}</p>${ui.workError ? btn('Retry', 'secondary', 'data-pm-action="reload-work"') : ''}` : '';
    const TILES = [
      ['mine', 'Your move', waiting.length, 'decisions and steps', 'brand', () => true],
      ['requests', 'Requests', requests.length, `${toSort.length} to sort · ${answersDue.length} to answer`, 'brand'],
      ['overdue', 'Overdue', tracked.filter((p) => p.row.overdue).length, 'past their deadline', 'red', (p) => p.row.overdue],
      ['soon', 'Due this week', tracked.filter((p) => p.row.dueSoon).length, 'within 7 days', 'orange', (p) => p.row.dueSoon],
      ['triage', 'To triage', triage.length, 'from your memory', 'grey'],
      ['unplanned', 'Not planned', tracked.filter(unplanned).length, 'no quarter yet', 'yellow', unplanned],
      ['after', 'After deadline', tracked.filter((p) => p.row.plannedAfterDue).length, 'planned too late', 'red', (p) => p.row.plannedAfterDue]
    ];
    if (!TILES.some(([id]) => id === ui.wmFilter)) ui.wmFilter = '';
    const tiles = ui.work ? `<div class="pm-wm-tiles">${TILES.map(([id, title, n, small, accent]) => `<button type="button" class="pm-wm-tile pm-wm-${accent}${ui.wmFilter === id ? ' pm-wm-on' : ''}${n ? '' : ' pm-wm-zero'}" data-pm-wm-tile="${id}" aria-pressed="${ui.wmFilter === id}"><b>${n}</b><span>${esc(title)}</span><small>${esc(small)}</small></button>`).join('')}</div>` : '';
    // The move of Priorities: what is left to move, and what already waits for the user's check in the Inbox.
    const inInbox = counts.prioritiesInInbox || 0, refused = counts.prioritiesRefused || 0, toMove = Math.max(0, (counts.priorities || 0) - inInbox - refused);
    const notice = (toMove || inInbox) && !ui.wmHidePriorities ? `<div class="pm-wm-notice"><span>${toMove ? `<b>${esc(plural(toMove, 'row is', 'rows are'))} still in the old Priorities page.</b> Move them here: each is proposed in the Inbox as a work item, with its order, deadline and requester.` : ''}${inInbox ? `${toMove ? ' ' : ''}<b>${esc(plural(inInbox, 'Priorities row waits', 'Priorities rows wait'))} for your check in the Inbox</b>: confirm the type of each, then accept it; it then leaves Priorities and becomes a work item here.` : ''}${refused ? ` ${esc(plural(refused, 'row you refused stays', 'rows you refused stay'))} in Priorities.` : ''}</span>${toMove ? btn('Move them here', 'secondary', 'data-pm-action="migrate"') : ''}${inInbox ? btn('Open the Inbox', toMove ? 'tertiary' : 'secondary', 'data-pm-open-inbox') : ''}<button type="button" class="vp-link vp-link--small" data-pm-wm-later>Later</button></div>` : '';
    // Your move, or the work items a counter selects.
    const filterTile = TILES.find(([id]) => id === ui.wmFilter && !['mine', 'triage', 'requests'].includes(id));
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
    const requestsBlock = requests.length ? wmBlock('requests', 'Requests', requests.length, 'What people asked you: sort them, then answer them',
      `${toSort.length ? `<div class="pm-wr-tools"><p class="pm-wm-sub">To sort · ${toSort.length} · oldest first</p>${btn('✦ Let the agent propose a sort', 'secondary', 'data-pm-sort-agent')}</div>${toSort.map((p) => requestRow(m, p, false)).join('')}` : ''}
      ${answersDue.length ? `<p class="pm-wm-sub">Answers due · ${answersDue.length}</p>${answersDue.map((p) => requestRow(m, p, true)).join('')}` : ''}`) : '';
    const typeOptions = (kind) => TYPES.map(([id, text]) => `<option value="${id}"${id === kind ? ' selected' : ''}>${esc(text)}</option>`).join('');
    const shownTriage = ui.wmTriageAll ? triage : triage.slice(0, 5);
    const triageRow = (p) => {
      const kind = ui.wmKinds[p.ref] || p.kind, workflow = firstFit(kind), added = p.node.meta?.createdAt ? `Added ${day(p.node.meta.createdAt)}` : 'In your memory';
      return `<div class="pm-wm-trow"><div class="pm-topic"><span class="pm-sq pm-sq-${esc(p.kind)}"></span><div><button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(p.ref)}">${esc(p.node.label)}</button><span class="pm-caption">${esc([added, p.requesters.length ? `asked by ${p.requesters.map((person) => person.label).join(', ')}` : ''].filter(Boolean).join(' · '))}</span></div></div>
        <label class="pm-inline-field">Type <select data-pm-wm-kind="${esc(p.ref)}" aria-label="Type of ${esc(p.node.label)}">${typeOptions(kind)}</select></label>
        <span class="pm-caption">Workflow: <b>${esc(workflow?.label || 'none yet')}</b></span>
        <span class="pm-wm-btns">${workflow ? btn('Start', '', `data-pm-take="${esc(p.ref)}"`) : btn('Open', 'secondary', `data-pm-open="${esc(p.ref)}"`)}<button type="button" class="vp-link vp-link--small" data-pm-dismiss="${esc(p.ref)}">Not my work</button></span></div>`;
    };
    const topicOptions = tracked.slice().sort((a, b) => a.node.label.localeCompare(b.node.label)).slice(0, 150).map((p) => `<option value="${esc(p.ref)}">${esc(`${typeLabel(p.kind)} · ${p.node.label}`)}</option>`).join('');
    const today = todayIso();
    const taskRow = (task) => `<div class="pm-wm-task"><span class="pm-wm-ring" aria-hidden="true"></span><button type="button" class="vp-link vp-link--small pm-left" data-pm-task="${esc(task.id)}">${esc(task.title)}</button>${task.deadline ? `<span class="pm-due${task.deadline < today ? ' pm-due-late' : ''}">${task.deadline < today ? 'Overdue · ' : ''}${esc(day(task.deadline))}</span>` : '<span></span>'}${topicOptions ? `<select data-pm-wm-attach="${esc(task.id)}" aria-label="Attach ${esc(task.title)} to a work item"><option value="">Attach to a work item…</option>${topicOptions}</select>` : '<span></span>'}</div>`;
    const shownTasks = ui.wmTasksAll ? tasks : tasks.slice(0, 5);
    return head('Waiting on me', 'What waits on your decision or your action, in the order to take it: deadlines first, then blocking bugs, then the roadmap.', `<div class="pm-row pm-wm-askrow">${btn('✦ What should I work on next?', 'secondary', 'data-pm-wm-next')}</div>${filters()}`) +
      `<div class="pm-body">${ui.creating ? createForm(m) : ''}${loading}${emptyNote(m.nodes.filter((node) => isWorkNode(m, node)).length)}${tiles}${notice}${main}${ui.work ? requestsBlock : ''}
      ${triage.length ? wmBlock('triage', 'To triage', triage.length, 'Already in your memory, never started: choose the type and start it, or set it aside', shownTriage.map(triageRow).join('') + (triage.length > shownTriage.length ? `<div class="pm-wm-more"><button type="button" class="vp-link vp-link--small" data-pm-wm-all="triage">Show the ${triage.length - shownTriage.length} others</button></div>` : '')) : ''}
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
  const productOf = (p) => productsShown(p).map((product) => product.label).join(', ') || 'No product';
  /** The list group by product: your products, else Other products, else No product. */
  const productGroupOf = (p) => { const own = ownProducts(p); return own.length ? own.map((product) => product.label).join(', ') : productKeyName(productKey(p)); };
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
    const total = m.nodes.filter((node) => isWorkNode(m, node)).length;
    // By problem: a problem leads its group, followed by its solutions; the rest is not tied to a problem.
    const problemOf = (p) => p.kind === 'problem' ? p.node : p.problems[0];
    const groupKey = { product: productGroupOf, type: (p) => typeLabel(p.kind, true), quarter: (p) => shortQuarter(plannedQuarter(p.pm)), problem: (p) => problemOf(p)?.label || 'Not tied to a problem' }[ui.listGroup];
    let groups = groupKey ? [...list.reduce((map, p) => map.set(groupKey(p), [...(map.get(groupKey(p)) || []), p]), new Map())] : [['', list]];
    if (ui.listGroup === 'problem') {
      groups = groups.map(([name, group]) => [name, [...group.filter((p) => p.kind === 'problem'), ...group.filter((p) => p.kind !== 'problem')]])
        .sort((a, b) => (a[0] === 'Not tied to a problem') - (b[0] === 'Not tied to a problem'));
    }
    const groupNote = (name, group) => {
      const lead = ui.listGroup === 'problem' ? group.find((p) => p.kind === 'problem' && p.node.label === name) : undefined;
      if (!lead) return '';
      const s = solvingOf(lead);
      return ` · ${lead.step?.label || 'not started'}${s.chosen ? ` · ${s.done} of ${s.chosen} solutions delivered` : ''}`;
    };
    const active = Object.entries(ui.listFilters).filter(([, chosen]) => chosen?.length);
    const chips = active.map(([key, chosen]) => { const column = columnOfKey(key); return `<button type="button" class="pm-fchip" data-pm-filter-clear="${key}">${esc(`${column.label}: ${chosen.map((value) => column.text ? column.text(value) : value).join(', ')}`)} ×</button>`; }).join('');
    const tools = `<div class="pm-row"><span class="pm-inline-field">Group by ${seg('Group by', [['none', 'None'], ['problem', 'Problem'], ['product', 'Product'], ['type', 'Type'], ['quarter', 'Quarter']], ui.listGroup, 'data-pm-group')}</span>${ui.listSort ? btn('Roadmap order', 'tertiary', 'data-pm-sort-reset') : ''}</div>
      ${active.length ? `<div class="pm-factive">${chips}<button type="button" class="pm-flink" data-pm-filter-clear="*">Clear all filters</button></div>` : ''}`;
    const legend = `<div class="pm-legend"><span class="pm-label">Priority</span>${LEVEL_LIST.map(([id, text]) => `<span>${priorityIcon(id)}${esc(text)}</span>`).join('')}<span>${priorityIcon('')}No level yet</span><span class="pm-label">Impact</span><span>${segments('high', 'impact')} your call</span><span class="pm-label">Demand</span><span>who asked + evidence</span><span class="pm-label">Effort</span><span>${segments('medium', 'effort')} estimate</span></div>`;
    let content;
    if (!pool.length) content = total ? `<p class="pm-quiet">No work item matches.</p>` : '';
    else {
      const rows = groups.map(([name, group]) => (name ? `<tr class="pm-group-row"><td colspan="${LIST_COLUMNS.length}"><b>${esc(name)}</b> <span class="pm-caption">${esc(groupNote(name, group))} · ${group.length} · effort ${group.reduce((sum, p) => sum + (LEVEL_POINTS[p.pm.effort] || 0), 0)} pts · ${group.filter((p) => p.pm.level === 'p1').length} P1</span></td></tr>` : '') + group.map(topicRow).join('')).join('');
      content = `<div class="pm-wide-wrap"><table class="pm-table pm-topics pm-wide"><thead><tr>${LIST_COLUMNS.map((column) => columnHeader(column, pool)).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${LIST_COLUMNS.length}"><span class="pm-quiet">No work item matches these filters.</span></td></tr>`}</tbody></table></div>
        <div class="pm-narrow"><div class="pm-row"><label class="pm-inline-field">Sort by ${select('data-pm-sort-select aria-label="Sort by"', [['', 'Roadmap order'], ...LIST_COLUMNS.map((column) => [column.key, column.label])], ui.listSort?.key)}</label></div>${groups.map(([name, group]) => (name ? `<p class="pm-group">${esc(name)} · ${group.length}</p>` : '') + group.map(topicCard).join('')).join('') || '<p class="pm-quiet">No work item matches these filters.</p>'}</div>`;
    }
    return head('All work items', 'Problems, solutions, bugs and commitments, in roadmap order: quarter, then priority. Requests attached to a problem show on their problem. Click a column to sort it, ▾ to filter it.', filters(seg('Show closed work items', [['closed', 'Closed']], ui.showClosed ? 'closed' : '', 'data-pm-toggle'))) + `<div class="pm-body">${ui.creating ? createForm(m) : ''}${emptyNote(total)}${pool.length ? tools + legend : ''}${content}</div>`;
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
      phase: { label: 'Phase', hint: 'Where its workflow is', values: () => PHASES.filter(([id]) => ui.showClosed || id !== 'closed').map(([id, text]) => ({ id, label: text, color: PHASE_COLORS[id] })), of: (p) => p.state },
      level: { label: 'Priority', hint: 'Drag a card to change it', values: levelValues, of: (p) => p.pm.level || '', drop: (ref, level) => { const p = allItems(model(), { closed: true, requests: 'all' }).find((item) => item.ref === ref); if (p && (p.pm.level || '') !== level) setFields(ref, { level: level || null }); } },
      quarter: { label: 'Quarter', hint: 'Plan it in the Roadmap', values: (list) => {
        const planned = [...new Set([...quarterChoices(), ...list.map((p) => plannedQuarter(p.pm)).filter((q) => q && q !== 'later')])].sort();
        return [...planned.map((q) => ({ id: q, label: q === currentQuarter() ? `${quarterName(q)} · now` : quarterName(q), color: q < currentQuarter() ? 'var(--vp-semantic-color-content-quiet)' : 'var(--vp-semantic-color-extended-blue, #1c7ed6)' })), { id: 'later', label: 'Later', color: 'var(--vp-semantic-color-extended-purple, #7048e8)' }, { id: '', label: 'Not planned', color: 'var(--vp-semantic-color-border-quiet)' }];
      }, of: (p) => plannedQuarter(p.pm) || '' },
      product: { label: 'Product', hint: 'The product it belongs to', values: productValues, of: productKey }
    },
    rows: {
      product: { label: 'Product', values: productValues, of: productKey },
      type: { label: 'Type', values: () => TYPES.map(([id, text]) => ({ id, label: text, icon: kindShape(id) })), of: (p) => p.kind },
      level: { label: 'Priority', values: levelValues, of: (p) => p.pm.level || '' }
    },
    quick: [
      { id: 'you', label: 'Your move', title: 'Waiting on you', test: (p) => yourMove(p) },
      { id: 'stuck', label: 'Stuck 14+ days', title: 'In the same phase for 14 days or more', test: (p) => daysInPhase(p) >= 14 },
      { id: 'p1', label: 'P1', test: (p) => p.pm.level === 'p1' },
      { id: 'late', label: 'Overdue', test: (p) => Boolean(p.row?.overdue) }
    ],
    fields: [{ id: 'type', label: 'Type' }, { id: 'step', label: 'Step' }, { id: 'priority', label: 'Priority' }, { id: 'product', label: 'Product' }, { id: 'quarter', label: 'Quarter' }, { id: 'due', label: 'Deadline' }, { id: 'tasks', label: 'Tasks' }, { id: 'age', label: 'Time in phase' }, { id: 'requesters', label: 'Asked by' }, { id: 'outcome', label: 'Outcome' }],
    sorts: [
      ['order', 'Roadmap order', () => 0],
      ['due', 'Deadline', (a, b) => String(a.row?.due || a.pm.due || '9999').localeCompare(String(b.row?.due || b.pm.due || '9999'))],
      ['age', 'Longest in phase', (a, b) => daysInPhase(b) - daysInPhase(a)]
    ],
    // Not started: the items without a workflow are triaged one by one, from their page.
    columnTop: (cols, id, list) => {
      if (cols !== 'phase' || id !== 'to_qualify') return '';
      const waiting = list.filter((p) => !p.workflow);
      if (!waiting.length) return '';
      return `<div class="bv-callout"><b>${esc(plural(waiting.length, 'work item waits', 'work items wait'))} to be triaged</b><span>Choose how to handle ${waiting.length === 1 ? 'it' : 'each one'}: its type and its workflow, on its page.</span><button type="button" class="bv-linkish" data-pm-open="${esc(waiting[0].ref)}">Triage ${waiting.length === 1 ? 'it' : 'the first one'} →</button></div>`;
    },
    card: (p, has, draggable) => boardCard(p, has, draggable),
    open: (ref) => { if (todayMode && openProduct) { openProduct(ref); return; } openItem(ref); render(); root.querySelector('.pm-page')?.scrollTo?.(0, 0); },
    laneMeta: (list) => `${plural(list.length, 'work item', 'work items')} · ${list.filter((p) => yourMove(p)).length} your move`,
    scrollAttrs: 'data-pm-keep-x="board"',
    emptyText: 'No work item matches these filters.'
  }) : undefined;
  if (board) board.bind(root);

  /** A work item on the board: its type and priority, the step it is at, then where it belongs and when. */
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
      : p.workflow && step
        ? `<div class="bv-step" style="--c:${PHASE_COLORS[p.state] || 'var(--vp-semantic-color-container-brand)'}"><span>${you ? '<span class="bv-you">Your move · </span>' : ''}<b>${esc(step.label)}</b></span>${step.total ? board.stepSegments(step.index, step.total) : ''}</div>`
        : `<div class="bv-nowf">${p.pm.workflow ? 'Unknown workflow' : 'No workflow yet'} · <span>Choose…</span></div>`;
    const foot = [
      has('product') && products.length ? `<span class="bv-ent">${kindShape('product')}<span>${esc(products[0].label)}</span></span>${products.length > 1 ? `<span class="bv-quiet" title="${esc(products.slice(1).map((product) => product.label).join(', '))}">+${products.length - 1}</span>` : ''}` : '',
      has('quarter') && quarter ? `<span class="bv-chip" title="${esc(quarterName(quarter))}">${esc(shortQuarter(quarter))}</span>` : '',
      has('due') ? board.dueChip(row.due || p.pm.due, 'Due', row.due ? { late: row.overdue, soon: row.dueSoon } : {}) : '',
      has('tasks') && tasks.length ? `<span class="bv-chip" title="${esc(plural(tasks.length, 'task', 'tasks'))}">☑ ${doneTasks}/${tasks.length}</span>` : '',
      has('age') && age >= 14 ? `<span class="bv-chip stuck" title="In this phase for ${age} days">⏱ ${age} d</span>` : '',
      has('requesters') && p.requesters.length ? `<span class="bv-push">${board.avatars(p.requesters.map((person) => person.label))}</span>` : ''
    ].join('');
    return `<article class="bv-card bv-item${you ? ' you' : ''}" data-bv-card="${esc(p.ref)}"${draggable ? ' data-bv-drag' : ''} tabindex="0" role="button" aria-label="${esc(p.node.label)}">
      <div class="bv-top">${has('type') ? `<span class="bv-kind">${kindShape(p.kind)}${esc(typeLabel(p.kind))}</span>` : ''}${p.pm.severity ? `<span>· ${esc(label(SEVERITIES, p.pm.severity).toLowerCase())}</span>` : ''}${has('priority') && p.pm.level ? `<span class="bv-lvl ${esc(p.pm.level)}">${esc(p.pm.level.toUpperCase())}</span>` : ''}</div>
      <div class="bv-t">${esc(p.node.label)}</div>
      ${has('step') ? stepHtml : ''}
      ${has('outcome') && p.state === 'measuring' && p.pm.outcome?.label ? `<div class="bv-outcome"><span class="bv-quiet">Outcome:</span> ${esc(p.pm.outcome.label)}${p.pm.outcome.target ? ` · target ${esc(p.pm.outcome.target)}` : ''}</div>` : ''}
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
    product: { name: 'product', lanes: () => [...productChoices().map(([ref, name]) => [ref, name]), [OTHER_PRODUCTS, 'Other products'], ['', 'No product']], key: (entry) => productKey(entry), head: () => '' },
    type: { name: 'type', lanes: () => [...TYPES.map(([id, , many]) => [id, many]), ['solution', 'Solutions']], key: (entry) => WORK_KINDS.has(entry.kind) ? entry.kind : 'solution', head: (key) => key === 'solution' ? '' : `<span class="pm-sq pm-sq-${key}"></span>` }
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
    const titles = { problem: 'Problem statement', feature_request: 'What is asked', bug: 'What does not work', commitment: 'What is expected from you', dependency: 'What you need from them' };
    const placeholders = { problem: 'e.g. Orders are lost when the preparation zone saturates', feature_request: 'e.g. Let stores shift the promise instead of cutting the order', bug: 'e.g. Labels print twice on the second printer', commitment: 'e.g. Expose the dock API for the warehouse team', dependency: 'e.g. Real-time store stock feed from the stock team' };
    return `<form class="pm-card pm-form" data-pm-form="create"><span class="pm-label">New work item</span>
      <div class="pm-fields"><label class="pm-field"><span>Type</span>${select('name="kind" data-pm-create-kind', TYPES.map(([id, text]) => [id, text]), kind)}</label>
        ${choices.length ? `<label class="pm-field"><span>Workflow</span>${select('name="workflow"', choices, choices.find(([id]) => id === ({ problem: 'full', feature_request: 'request', bug: 'bug', commitment: 'commitment', dependency: 'dependency' })[kind])?.[0])}</label>` : ''}</div>
      <label class="pm-field"><span>${esc(titles[kind])}</span>${input(`name="label" required maxlength="300" placeholder="${esc(placeholders[kind])}"`, draft.label || '')}</label>
      <label class="pm-field"><span>${kind === 'problem' ? 'Context (who, when, what it costs)' : 'As it was said, and the context'}</span><textarea class="vp-textarea" name="description" rows="3" maxlength="4000">${esc(draft.description || '')}</textarea></label>
      <div class="pm-fields">${kind !== 'problem' && people.length ? `<label class="pm-field"><span>${kind === 'bug' ? 'Reported by' : kind === 'dependency' ? 'Owed by' : 'Asked by'}</span>${select('name="requester"', people, draft.requester, 'Nobody linked')}</label>` : ''}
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
    const kinds = kind === 'evidence' ? ['insight', 'feature_request', 'bug', 'decision', 'question', 'risk'] : kind === 'solution' ? ['feature', 'project', 'initiative'] : kind === 'problem' ? ['problem'] : kind === 'answers' ? ['problem', 'commitment']
      : kind === 'goal' ? ['okr', 'kpi'] : kind === 'requester' ? ['person', 'team'] : kind === 'context' ? (p.kind === 'problem' ? ['product', 'project', 'initiative'] : ['product', 'project', 'initiative', 'problem']) : ['discovery'];
    const linked = new Set(m.around(p.node).map((link) => link.node.id));
    const options = m.nodes.filter((node) => kinds.includes(kindOf(node)) && !linked.has(node.id) && node.id !== p.node.id && pmOf(node).state !== 'closed')
      .sort((a, b) => String(b.meta?.createdAt || '').localeCompare(String(a.meta?.createdAt || '')))
      .map((node) => [node.id, `${KIND_LABELS[kindOf(node)] || kindOf(node)} · ${node.label}`]);
    if (!options.length) return `<p class="pm-caption">Nothing to link: no free ${kind === 'answers' ? 'problem or commitment' : kind === 'evidence' ? 'insight or request' : kind === 'solution' ? 'solution or project' : kind === 'goal' ? 'OKR or KPI' : kind === 'requester' ? 'person or team' : kind === 'context' ? 'product, project or problem' : kind}.</p>`;
    return `<form class="pm-row" data-pm-form="link" data-pm-kind="${kind}">${select('name="node" class="pm-grow" aria-label="Item to link"', options, undefined)}${btn('Link', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</form>`;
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
      case 'evidence': return met ? '' : btn('Link evidence', 'secondary', 'data-pm-picker="evidence"');
      case 'discovery_linked': case 'hypotheses_written': case 'discovery_concluded': {
        if (met) return '';
        // The study is opened in place in the Studies section; without one, start it.
        const study = p.discoveries.find((d) => (d.meta?.discovery?.phase || 'framing') !== 'concluded') || p.discoveries[0];
        return study ? btn('Open the study', 'secondary', `data-pm-study-open="${esc(refOf(study))}"`) : btn('Start a study', 'secondary', 'data-pm-picker="new-discovery"');
      }
      case 'outcome_indicator': case 'outcome_target': case 'outcome_guardrails': case 'outcome_measure_at': return met ? '' : btn('Write the outcome', 'secondary', 'data-pm-picker="outcome"');
      case 'solution_linked': return met ? '' : btn('Add a solution', 'secondary', 'data-pm-picker="add-solution"');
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
  // Sorting a request: what it is. Its words and who asked stay, whatever the choice. A problem keeps it as one
  // of its requests; a solution implements it and it waits for the delivery; a bug or a commitment is what it becomes.
  const SORTS = [
    ['problem', 'A problem', 'problem', 'A need behind it, no solution decided. It stays attached to the problem as one of its requests, answered when the problem decides.'],
    ['solution', 'A solution', 'feature', 'A precise thing to build. A solution implements it; the request waits and the person is told when it is delivered.'],
    ['bug', 'A bug', 'bug', 'Something that does not work. It becomes a bug: who asked becomes who reported it.'],
    ['commitment', 'A commitment', 'commitment', 'Their project, where you have a part. It becomes a commitment: whose project, their deadline.'],
    ['refused', 'Refuse', '', 'Not done. The agent can draft the answer with the reason; you send it.'],
    ['transferred', 'Transfer', '', 'Another team’s scope. The agent can draft the answer saying to whom.']
  ];
  const sortName = (id) => (SORTS.find(([value]) => value === id) || [])[1] || id;
  /** The step a route leads to from the request's current decision (it may have moved on already). */
  const routeStep = (p, route) => p.workflow && p.step?.type === 'decision' ? movesOf(p).find((move) => move.when === `route_${route}`)?.to.id : undefined;
  function sortPanel(m, p) {
    const hint = p.pm.sortHint, chosen = ui.sortAs[p.ref] || hint?.as;
    const card = ([id, text, shape, help]) => `<button type="button" class="pm-sorting-opt${chosen === id ? ' pm-sorting-on' : ''}${hint?.as === id ? ' pm-sorting-agent' : ''}" data-pm-sort-as="${esc(`${p.ref}|${id}`)}" aria-pressed="${chosen === id}"><b>${shape ? kindShape(shape) : id === 'refused' ? '✕ ' : '↗ '}${esc(text)}</b><span>${esc(help)}</span></button>`;
    const suggestion = hint ? `<div class="pm-sorting-hint">${icon('sparkles')}<span>The agent suggests <b>${esc(sortName(hint.as).replace(/^A /, '').toLowerCase())}</b>${hint.target && m.byRef.get(hint.target) ? `: ${esc(m.byRef.get(hint.target).label)}` : ''}${hint.why ? ` · ${esc(hint.why)}` : ''}</span></div>` : '';
    return `<div class="pm-sorting" data-pm-sort="${esc(p.ref)}"><div class="pm-sorting-h"><b>What is it?</b><span class="pm-caption">its words and who asked are kept, whatever you choose</span></div>
      <div class="pm-sorting-opts">${SORTS.map(card).join('')}</div>${suggestion}${chosen ? sortForm(m, p, chosen) : ''}</div>`;
  }
  function sortForm(m, p, as) {
    const hint = p.pm.sortHint?.as === as ? p.pm.sortHint : undefined;
    const open = (kind) => m.ofKind(kind).filter((node) => pmOf(node).state !== 'closed' && node.id !== p.node.id).map((node) => [refOf(node), node.label]).sort((a, b) => a[1].localeCompare(b[1]));
    const problems = open('problem'), solutions = open('feature');
    let body;
    if (as === 'problem') {
      body = `${problems.length ? `<label class="pm-inline-field">Attach to ${select('name="target" aria-label="Problem"', problems, hint?.target, 'Choose a problem…')}</label>${btn('Attach it', '', 'type="submit"')}<span class="pm-caption">or</span>` : ''}${btn('Start a new problem from it', problems.length ? 'tertiary' : '', `data-pm-promote="${esc(p.ref)}"`)}`;
    } else if (as === 'solution') {
      body = `<label class="pm-inline-field">Solution ${select('name="solution" aria-label="Solution"', [['@new', `Create “${p.node.label.slice(0, 80)}”`], ...solutions], hint?.target?.startsWith('feature:') ? hint.target : '@new')}</label>
        <label class="pm-inline-field">It answers ${select('name="answers" aria-label="What the solution answers"', problems, hint?.target?.startsWith('problem:') ? hint.target : undefined, 'Nothing yet: decide on its page')}</label>${btn('Sort it as a solution', '', 'type="submit"')}`;
    } else if (as === 'bug' || as === 'commitment') {
      body = `<span class="pm-caption">${as === 'bug' ? 'It follows the Bug workflow; who asked is told at Inform the reporters.' : 'It follows the Commitment workflow; who asked is told at Tell them.'}</span>${btn(`Make it a ${as}`, '', 'type="submit"')}`;
    } else {
      body = `<span class="pm-caption">It goes to Answer: ${as === 'refused' ? 'say why' : 'say to whom'}, the agent can draft it.</span>${btn(as === 'refused' ? 'Refuse it' : 'Transfer it', '', 'type="submit"')}`;
    }
    return `<form class="pm-sorting-then" data-pm-form="sort" data-pm-ref="${esc(p.ref)}" data-pm-as="${esc(as)}"><div class="pm-row">${body}${btn('Cancel', 'tertiary', `data-pm-sort-as="${esc(`${p.ref}|`)}"`)}</div></form>`;
  }

  function requestAnswer(p) {
    const answer = p.pm.answer;
    return `<div class="pm-row">${ANSWERS.filter(([id]) => ANSWERED.has(id)).map(([id, text]) => chip(text.replace('Answered · ', ''), answer === id, setAttr({ answer: id }))).join('')}</div>`;
  }

  /** The current node: what to do now (a step's criteria, a decision's answers, a wait), then the move. */
  function nowCard(m, p) {
    if (!p.pm.workflow || !p.workflow) return chooseCard(p);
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
    if (node.type === 'decision' && p.kind === 'feature_request' && routeAnswers) {
      answers = sortPanel(m, p);
    } else if (node.type === 'decision') {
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
      <div class="pm-now-top"><div><div class="pm-kicker">${esc(p.workflow.label)} · ${esc(kindText)}</div><div class="pm-step-name">${esc(node.label)}</div></div>${path.length ? `<div class="pm-path" title="The path taken">${path.map((name) => `<span>${esc(name)}</span>`).join('<i>→</i>')}<i>→</i><b>${esc(node.label)}</b></div>` : ''}</div>
      ${node.description ? `<p class="pm-purpose">${esc(node.description)}</p>` : ''}
      ${p.kind === 'problem' && node.id === 'decide' ? decisionForm(p) : ''}
      ${p.kind === 'problem' && node.id === 'being_solved' ? solvingBar(p) : ''}
      ${criteria.length ? `<div class="pm-todo-title">To move on</div><div class="pm-todos">${rows}</div>` : ''}
      ${discoveryNote}${waitNote}${answers}
      ${ui.picker === 'describe' ? describeForm(p) : ''}
      <div class="pm-now-actions">${move}${askBtn('Prepare this step with the agent', 'now')}${back && back.type !== 'end' ? btn(`Back to ${back.label}`, 'tertiary', `data-pm-step="${esc(back.id)}"`) : ''}<span class="pm-caption pm-push">${esc(leftText)}</span></div>
      ${promptBox('now')}
      ${node.agentInstructions ? `<details class="pm-agent-does"><summary>What the agent does here</summary><p>${esc(node.agentInstructions)}</p>${openWorkflows || settingsMode ? `<button type="button" class="vp-link vp-link--small" data-pm-edit-workflow="${esc(p.workflow.id)}">Edit it in Settings → Product workflows</button>` : ''}</details>` : ''}
    </section>`;
  }

  function describeForm(p) {
    return `<form class="pm-form" data-pm-form="describe"><label class="pm-field"><span>${p.kind === 'problem' ? 'Context: who, when, what it costs' : p.kind === 'commitment' ? 'What is expected from you, and the dependency' : 'As it was said, and the context'}</span><textarea class="vp-textarea" name="description" rows="4" maxlength="4000">${esc(p.node.meta?.description || '')}</textarea></label><div class="pm-row">${btn('Save', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</div></form>`;
  }

  const fold = (id, title, count, body) => `<details class="pm-fold" data-pm-fold="${id}"${ui.folds.has(id) ? ' open' : ''}><summary>${esc(title)}${count !== undefined && count !== '' ? ` <span class="pm-caption">${esc(String(count))}</span>` : ''}</summary><div class="pm-fold-body">${body}</div></details>`;

  // The blocks of a work item page fold to their title and a one-line summary. The page remembers
  // which blocks are folded, for every item, until they are unfolded.
  const FOLDS_KEY = 'oneagent.product.folded';
  if (!ui.sortAs) ui.sortAs = {};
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

  // The work item page: what it is about and its outcome, the step to do now, how it got here; its properties on the side.
  const TYPE_SHORT = { problem: 'Problem', feature: 'Solution', feature_request: 'Request', bug: 'Bug', commitment: 'Commitment', dependency: 'Dependency' };
  const kindShape = (kind) => `<i class="pm-wi-shape pm-wi-shape-${esc(kind)}" aria-hidden="true"></i>`;
  const askBtn = (text, place, purpose, variant = 'secondary') => `<button type="button" class="vp-button vp-button--small vp-button--${variant}" data-pm-action="ask-agent" data-pm-place="${place}"${purpose ? ` data-pm-purpose="${purpose}"` : ''}>${icon('sparkles')} ${esc(text)}</button>`;
  const askLink = (text, place, purpose) => `<button type="button" class="vp-link vp-link--small pm-wi-ask" data-pm-action="ask-agent" data-pm-place="${place}" data-pm-purpose="${purpose}">${icon('sparkles')} ${esc(text)}</button>`;
  // Jira keys and pull requests named in the title or the text.
  const mentionsOf = (p) => [...new Set(`${p.node.label} ${p.node.meta?.description || ''}`.match(/\b[A-Z][A-Z0-9]{1,9}-\d+\b|\bPR #\d+\b/g) || [])].slice(0, 6);
  const chooseOf = (p) => (ui.choose?.ref === p.ref ? ui.choose : {});
  const started = (p) => Boolean(p.pm.workflow && p.workflow);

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
      <div class="pm-row">${btn(sending ? 'Sending…' : 'Send to the chat', '', `type="submit"${sending ? ' disabled' : ''}`)}${btn('Copy', 'secondary', 'data-pm-action="copy-prompt"')}${btn('Cancel', 'tertiary', 'data-pm-action="cancel-prompt"')}<span class="pm-caption pm-push">The agent never moves the step or changes the type on its own.</span></div>
      ${ui.prompt.status === 'failed' ? `<div class="pm-ask-status pm-ask-ko" role="alert">${esc(ui.prompt.error || 'The chat did not take the message.')}</div>` : ''}</form>`;
  }

  // A workflow read left to right: one column per position, its alternatives side by side.
  function workflowChain(workflow) {
    const columns = new Map();
    for (const node of workflow.nodes || []) { const x = Math.round((Number(node.x) || 0) / 130); if (!columns.has(x)) columns.set(x, []); columns.get(x).push(node); }
    return [...columns.entries()].sort((a, b) => a[0] - b[0]).map(([, nodes]) => nodes.sort((a, b) => (Number(a.y) || 0) - (Number(b.y) || 0)));
  }
  function workflowOption(workflow, checked, suggested) {
    const steps = (workflow.nodes || []).filter((node) => node.type !== 'start' && node.type !== 'end').length;
    const chain = workflowChain(workflow).map((nodes) => `<span class="pm-wi-node${nodes.some((node) => node.type === 'decision') ? ' pm-wi-dec' : ''}">${esc(nodes.map((node) => (node.type === 'decision' ? '◇ ' : '') + node.label).join(' · or '))}</span>`).join('<i>→</i>');
    return `<button type="button" class="pm-wi-wf" role="radio" aria-checked="${checked}" data-pm-choose-workflow="${esc(workflow.id)}"><span class="pm-wi-radio" aria-hidden="true"></span><span class="pm-wi-wf-name">${esc(workflow.label)}</span><span class="pm-caption pm-wi-wf-meta">${plural(steps, 'step', 'steps')}${suggested ? ' · <span class="pm-wi-sugg">suggested</span>' : ''}</span>${workflow.whenToUse ? `<span class="pm-wi-wf-when">${esc(workflow.whenToUse)}</span>` : ''}<span class="pm-wi-chain">${chain}</span></button>`;
  }

  /** Not started: what it is, and the workflow it follows. One card, nothing nested; nothing is saved before Start. */
  function chooseCard(p) {
    const kind = chooseOf(p).kind || p.kind;
    const loading = ui.workflows === undefined;
    const choices = loading ? [] : workflowList().filter((workflow) => fits(workflow, kind, p.pm.workflow));
    const suggested = firstFit(kind);
    const wanted = chooseOf(p).workflow;
    const chosen = choices.find((workflow) => workflow.id === wanted) || choices.find((workflow) => workflow === suggested) || choices[0];
    const first = chosen ? firstNode(chosen) : undefined;
    const types = `<div class="pm-wi-seg" role="radiogroup" aria-label="Type">${TYPES.map(([id]) => `<button type="button" class="pm-wi-seg-b" role="radio" aria-checked="${id === kind}" data-pm-choose-kind="${id}">${kindShape(id)}${esc(TYPE_SHORT[id])}</button>`).join('')}</div>`;
    const list = loading ? `<p class="pm-caption">${ui.workflowsError ? esc(ui.workflowsError) : 'Loading workflows…'}</p>`
      : choices.length ? choices.map((workflow) => workflowOption(workflow, workflow === chosen, workflow === suggested)).join('') : '<p class="pm-quiet">No workflow applies to this type yet. Create one in Settings → Product workflows.</p>';
    return `<section class="pm-now pm-wi-now" aria-label="What to do now"><div><div class="pm-kicker">${p.pm.workflow ? `The workflow ${esc(p.pm.workflow)} no longer exists` : 'Next step'}</div><div class="pm-step-name">Choose how to handle it</div></div>
      <div class="pm-wi-field"><span class="pm-caption">It is a</span>${types}</div>
      <div class="pm-wi-field"><span class="pm-caption">Workflow</span><div class="pm-wi-wfs" role="radiogroup" aria-label="Workflow">${list}</div></div>
      <div class="pm-now-actions">${chosen ? btn('Start', '', `data-pm-start="${esc(chosen.id)}"`) : ''}${askBtn('Let the agent triage it', 'now')}${btn('Not my work', 'tertiary', `data-pm-dismiss="${esc(p.ref)}"`)}${first ? `<span class="pm-caption pm-push">Starts at “${esc(first.label)}”</span>` : ''}</div>
      ${promptBox('now')}</section>`;
  }

  /** What it is about: as it was said, who asked, where it comes from, why. */
  function aboutSection(p) {
    const text = String(p.node.meta?.description || ''), long = text.length > 280 || text.split('\n').length > 3, open = ui.saidOpen === p.ref;
    const first = [...p.evidence].sort((a, b) => String(a.meta?.createdAt || '').localeCompare(String(b.meta?.createdAt || '')))[0];
    const openAttr = (node) => WORK_KINDS.has(kindOf(node)) ? `data-pm-open="${esc(refOf(node))}"` : `data-pm-node="${esc(node.id)}"`;
    const asked = p.requesters.map((person) => `<span class="pm-wi-person"><span class="pm-wi-avatar" style="background:${personColour(person.label)}">${esc(initials(person.label))}</span>${esc(person.label)}</span>`).join('');
    const mentions = mentionsOf(p), concerns = (p.row?.otherProducts || []).map((product) => product.label);
    const facts = [
      asked ? `<span class="pm-wi-fact"><span class="pm-caption">${p.kind === 'bug' ? 'Reported by' : p.kind === 'dependency' ? 'Owed by' : 'Asked by'}</span>${asked}</span>` : '',
      first ? `<span class="pm-wi-fact"><span class="pm-caption">From</span><button type="button" class="vp-link vp-link--small pm-left" ${openAttr(first)}>${esc(first.label)}</button>${first.meta?.createdAt ? `<span class="pm-caption">${esc(day(first.meta.createdAt))}</span>` : ''}</span>` : '',
      mentions.length ? `<span class="pm-wi-fact"><span class="pm-caption">Mentions</span>${esc(mentions.join(' · '))}</span>` : '',
      concerns.length ? `<span class="pm-wi-fact"><span class="pm-caption">Also concerns</span>${esc(concerns.join(', '))}</span>` : ''].filter(Boolean).join('');
    const title = p.kind === 'problem' ? 'Context' : p.kind === 'commitment' ? 'What is expected' : p.kind === 'dependency' ? 'What you need' : 'As it was said';
    return `<section class="pm-wi-about" aria-label="${esc(title)}">
      ${text ? `<p class="pm-said${long && !open ? ' pm-wi-clamp' : ''}">${esc(text)}</p>` : `<p class="pm-quiet">${esc(title)}: nothing written yet.</p>`}
      <div class="pm-row">${long ? `<button type="button" class="vp-link vp-link--small" data-pm-said="${esc(p.ref)}">${open ? 'Show less' : 'Show all'}</button><span class="pm-caption" aria-hidden="true">·</span>` : ''}${ui.picker === 'describe' ? '' : `<button type="button" class="vp-link vp-link--small" data-pm-picker="describe">${text ? 'Edit' : 'Write it'}</button>`}</div>
      ${ui.picker === 'describe' ? describeForm(p) : ''}
      ${facts ? `<div class="pm-wi-facts">${facts}</div>` : ''}
      ${p.kind === 'feature' ? '' : `<div class="pm-wi-why"><b>Why</b> ${p.pm.why ? `<span>${esc(p.pm.why)}</span> <button type="button" class="vp-link vp-link--small" data-pm-why="${esc(p.ref)}">Edit</button>` : `<span class="pm-caption">not written yet.</span> <button type="button" class="vp-link vp-link--small" data-pm-why="${esc(p.ref)}">Write the why</button>${askLink('let the agent propose it', 'about', 'why')}`}</div>
      ${ui.picker === 'why:' + p.ref ? whyForm(p.ref, p.pm.why) : ''}`}
      ${p.kind === 'problem' ? `<div class="pm-wi-why"><b>Impact</b> ${p.pm.impact ? `<span>${esc(p.pm.impact)}</span> <button type="button" class="vp-link vp-link--small" data-pm-picker="impact">Edit</button>` : `<span class="pm-caption">not written yet.</span> <button type="button" class="vp-link vp-link--small" data-pm-picker="impact">Write the impact</button>${askLink('let the agent propose it', 'about', 'impact')}`}</div>
      ${ui.picker === 'impact' ? impactForm(p) : ''}` : ''}${promptBox('about')}</section>`;
  }

  /** A problem's impact: what it costs, for whom, with figures. Its studies and solutions read it here. */
  function impactForm(p) {
    return `<form class="pm-form" data-pm-form="impact"><label class="pm-field"><span>Impact (what it costs, for whom, with figures)</span><textarea class="vp-textarea" name="impact" rows="3" maxlength="4000">${esc(p.pm.impact || '')}</textarea></label><div class="pm-row">${btn('Save', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</div></form>`;
  }

  /**
   * The expected outcome of a problem: what will change, in free text, as many indicators as needed
   * (today, target, when, measured), and what must not get worse. A solution shows its problem's
   * outcome and its own part; other items show an outcome only when they already have one.
   */
  function outcomeSection(m, p) {
    if (p.kind === 'feature') return '';
    if (p.kind !== 'problem' && !p.pm.outcome) return '';
    const o = p.pm.outcome || {}, list = indicatorsOf(o), editing = ui.picker === 'outcome';
    const body = editing ? outcomeForm(m, o)
      : o.summary || list.length ? `<div class="pm-oc">${outcomeView(m, o, p.state === 'measuring')}</div><div class="pm-row"><button type="button" class="vp-link vp-link--small" data-pm-picker="outcome">Edit</button>${askLink('let the agent revise it', 'outcome', 'outcome')}</div>`
      : `<p class="pm-quiet">What will change once it is solved, and how will you know?</p><div class="pm-row">${btn('Write the outcome', 'secondary', 'data-pm-picker="outcome"')}${askLink('let the agent propose it', 'outcome', 'outcome')}</div>`;
    return `<section class="pm-wi-outcome" aria-label="Expected outcome"><div class="pm-wi-sec-h"><h2>Expected outcome</h2></div>${body}${promptBox('outcome')}</section>`;
  }
  function outcomeView(m, o, measuring) {
    const list = indicatorsOf(o), measured = measuring || list.some((indicator) => indicator.measured);
    const table = list.length ? `<div class="pm-dec-wrap"><table class="pm-dec-t pm-oc-t"><thead><tr><th>Indicator</th><th>Today</th><th>Target</th><th>When</th>${measured ? '<th>Measured</th>' : ''}</tr></thead><tbody>${list.map((indicator) => `<tr><td><b>${esc(indicator.label)}</b>${indicator.kpi ? `<span class="pm-caption"> · KPI ${esc(m.byRef.get(indicator.kpi)?.label || indicator.kpi)}</span>` : ''}</td><td>${esc(indicator.baseline || '—')}</td><td>${esc(indicator.target || '—')}</td><td>${esc(indicator.measureAt || '—')}</td>${measured ? `<td>${esc(indicator.measured || '—')}</td>` : ''}</tr>`).join('')}</tbody></table></div>` : '';
    return `${o.summary ? `<p class="pm-oc-s">${esc(o.summary)}</p>` : ''}${table}${o.guardrails?.length ? `<span class="pm-caption"><b>Must not get worse:</b> ${esc(o.guardrails.join(' · '))}</span>` : ''}`;
  }
  /** The problems and commitments a solution answers, with every link that ties them (one or several). */
  function answeredBy(p) {
    const byNode = new Map();
    for (const link of p.links) {
      if (!['problem', 'commitment'].includes(kindOf(link.node))) continue;
      if (!byNode.has(link.node.id)) byNode.set(link.node.id, { node: link.node, links: [] });
      byNode.get(link.node.id).links.push(link);
    }
    return [...byNode.values()];
  }
  const answersSummary = (p) => {
    const parents = answeredBy(p);
    return parents.length ? [...parents.map(({ node }) => `${kindOf(node) === 'problem' ? 'Problem' : 'Commitment'}: ${node.label}`), p.pm.why ? '' : 'its part not written yet'].filter(Boolean).join(' · ') : 'nothing yet';
  };

  /**
   * What a solution answers: a summary of the problem or the commitment above it, read from there
   * (edited there), and the one thing written here, this solution's part of the expected outcome.
   * Without one, the ways to get it: the agent proposes it in the chat, the user writes it, or links one.
   */
  function answersSection(m, p) {
    if (p.kind !== 'feature') return '';
    const parents = answeredBy(p);
    const part = `<div class="pm-wi-why"><b>This solution’s part</b> ${p.pm.why ? `<span>${esc(p.pm.why)}</span> <button type="button" class="vp-link vp-link--small" data-pm-why="${esc(p.ref)}">Edit</button>` : `<span class="pm-caption">not written yet.</span> <button type="button" class="vp-link vp-link--small" data-pm-why="${esc(p.ref)}">Write it</button>${askLink('let the agent propose it', 'answers', 'part')}`}</div>${ui.picker === 'why:' + p.ref ? whyForm(p.ref, p.pm.why, 'part') : ''}`;
    const linking = ui.picker === 'answers' ? picker('answers', p) : '';
    const projects = p.others.filter((other) => ['project', 'initiative'].includes(kindOf(other)));
    if (!parents.length) {
      return `<section class="pm-wi-sec" aria-label="What it answers"><div class="pm-wi-sec-h"><h2>What it answers</h2></div>
        <div class="pm-ans-empty"><p><b>Nothing yet.</b> A solution answers a <b>problem</b> (what is wrong, for whom) or a <b>commitment</b> (someone else’s project that asks for it). Without one, it cannot be decided or measured.</p>
          <div class="pm-row"><button type="button" class="vp-button vp-button--small" data-pm-action="ask-agent" data-pm-place="answers" data-pm-purpose="parent">${icon('sparkles')} Let the agent propose it</button>${ui.picker === 'answer-new' ? '' : btn('Write it myself', 'secondary', 'data-pm-picker="answer-new"')}${ui.picker === 'answers' ? '' : '<button type="button" class="vp-link vp-link--small" data-pm-picker="answers">Link an existing one</button>'}</div>
          ${ui.picker === 'answer-new' ? answerForm(m, p) : ''}${linking}${p.pm.why ? part : ''}</div>${promptBox('answers')}</section>`;
    }
    const card = ({ node, links }) => {
      const kind = kindOf(node), ref = refOf(node), info = itemInfo(m, node), pm = info.pm, noun = kind === 'problem' ? 'problem' : 'commitment';
      const where = info.state === 'closed' ? 'Closed' : info.step?.label || label(PHASES, info.state) || 'Not started';
      const counts = kind === 'problem' ? [info.requests.length ? plural(info.requests.length, 'request', 'requests') : '', info.discoveries.length ? plural(info.discoveries.length, 'study', 'studies') : ''].filter(Boolean).join(' · ') : '';
      const missing = `<span class="pm-caption">Not written yet.</span> <button type="button" class="vp-link vp-link--small" data-pm-open="${esc(ref)}">Write it on the ${noun}</button>`;
      const text = (value) => value ? `<p class="pm-ans-v pm-wi-clamp">${esc(value)}</p>` : missing;
      const rows = kind === 'problem' ? [
        ['The problem', text(node.meta?.description)],
        ['Impact', text(pm.impact)],
        ['Expected outcome', pm.outcome && (pm.outcome.summary || indicatorsOf(pm.outcome).length) ? `<div>${outcomeView(m, pm.outcome, false)}</div>` : missing]
      ] : [
        ['What is expected', text(node.meta?.description)],
        ['Whose project', info.requesters.length ? `<span>${esc(info.requesters.map((person) => person.label).join(', '))}</span>` : missing],
        ['Their deadline', pm.due ? `<span>${esc(dueText(pm.due))}</span>` : `<span class="pm-caption">None</span>`]
      ];
      const others = info.solutions.filter((solution) => solution.id !== p.node.id);
      const also = [kind === 'problem' ? `<span class="pm-caption">Other solutions to it:</span>${others.length ? others.map((other) => `<button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(refOf(other))}">${esc(other.label)}</button>`).join(', ') : '<span class="pm-caption">none yet</span>'}` : ''].filter(Boolean).join('');
      // A solution addresses what it answers: other links to the same item are offered to be cleaned up.
      const types = [...new Set(links.map((link) => link.predicate))];
      const toPair = (link) => ({ source: link.out ? p.ref : ref, target: link.out ? ref : p.ref, type: link.predicate });
      const extra = links.filter((link) => link.predicate !== 'addresses').map(toPair);
      const named = types.map((type) => `“${String(type).replace(/_/g, ' ')}”`).join(' and ');
      const fix = !types.includes('addresses') ? `<div class="pm-ans-fix" role="note">Linked as ${esc(named)}: a solution addresses what it answers. <button type="button" class="vp-link vp-link--small" data-pm-ans-fix="${esc(JSON.stringify({ add: { source: p.ref, target: ref, type: 'addresses' }, remove: extra }))}">Make it “addresses”</button></div>`
        : extra.length ? `<div class="pm-ans-fix" role="note">This ${noun} is linked twice to this solution (${esc(named)}). <button type="button" class="vp-link vp-link--small" data-pm-ans-fix="${esc(JSON.stringify({ remove: extra }))}">Keep “addresses” only</button></div>` : '';
      return `<article class="pm-ans"><div class="pm-ans-h">${kindShape(kind)}<span class="pm-ans-k">${kind === 'problem' ? 'Problem' : 'Commitment'} · ${esc(where)}</span>${counts ? `<span class="pm-caption">· ${esc(counts)}</span>` : ''}<span class="pm-push">${btn(`Open the ${noun} →`, 'tertiary', `data-pm-open="${esc(ref)}"`)}</span></div>
        <div class="pm-ans-t">${esc(node.label)}</div>
        <div class="pm-ans-rows">${rows.map(([name, value]) => `<div class="pm-ans-r"><span class="pm-caption">${esc(name)}</span><div>${value}</div></div>`).join('')}</div>
        ${also ? `<div class="pm-ans-also">${also}</div>` : ''}</article>${fix}`;
    };
    return `<section class="pm-wi-sec" aria-label="What it answers"><div class="pm-wi-sec-h"><h2>What it answers</h2><span class="pm-caption">read from the ${parents.length > 1 ? 'items above it' : kindOf(parents[0].node) === 'problem' ? 'problem' : 'commitment'}: you edit ${parents.length > 1 ? 'them' : 'it'} there</span><span class="pm-push">${ui.picker === 'answers' ? '' : '<button type="button" class="vp-link vp-link--small" data-pm-picker="answers">+ Link another</button>'}</span></div>
      ${linking}${parents.map(card).join('')}${projects.length ? `<div class="pm-ans-also"><span class="pm-caption">Part of the project</span>${projects.map((project) => `<span class="pm-ans-chip">${kindShape(kindOf(project))}${esc(project.label)}</span>`).join('')}</div>` : ''}<div class="pm-ans-mine">${part}</div>${promptBox('answers')}</section>`;
  }

  /** Writing what a solution answers by hand: a problem or a commitment, created and linked at once. */
  function answerForm(m, p) {
    const kind = ui.answerKind === 'commitment' ? 'commitment' : 'problem';
    const owners = [...m.ofKind('person'), ...m.ofKind('team')].map((node) => [refOf(node), `${kindOf(node) === 'team' ? 'Team: ' : ''}${node.label}`]).sort((a, b) => a[1].localeCompare(b[1]));
    const seg = `<div class="pm-wi-seg" role="radiogroup" aria-label="It answers a">${[['problem', 'Problem'], ['commitment', 'Commitment']].map(([id, text]) => `<button type="button" class="pm-wi-seg-b" role="radio" aria-checked="${kind === id}" data-pm-answer-kind="${id}">${text}</button>`).join('')}</div>`;
    const fields = kind === 'problem'
      ? `<label class="pm-field"><span>The problem, in one sentence</span>${input('name="label" required maxlength="300" placeholder="Who has it, and what goes wrong"')}</label>
        <label class="pm-field"><span>Who has it, what happens <span class="pm-caption">· optional</span></span><textarea class="vp-textarea" name="description" rows="3" maxlength="4000"></textarea></label>
        <label class="pm-field"><span>Expected outcome <span class="pm-caption">· optional, you can write it later on the problem</span></span><textarea class="vp-textarea" name="outcome" rows="2" maxlength="8000" placeholder="What will change once it is solved, and how you will know."></textarea></label>`
      : `<label class="pm-field"><span>The project</span>${input('name="label" required maxlength="300" placeholder="Their project, as they call it"')}</label>
        <div class="pm-fields"><label class="pm-field"><span>Whose project</span>${select('name="requester"', owners, undefined, 'Choose…')}</label><label class="pm-field"><span>Their deadline <span class="pm-caption">· optional</span></span>${input('type="date" name="due"')}</label></div>
        <label class="pm-field"><span>What they expect from you</span><textarea class="vp-textarea" name="description" rows="2" maxlength="4000"></textarea></label>`;
    return `<form class="pm-form pm-ans-form" data-pm-form="answer-new" data-pm-kind="${kind}"><div class="pm-row"><span class="pm-caption">It answers a</span>${seg}</div>${fields}
      <div class="pm-row">${btn('Create and link it', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}<span class="pm-caption pm-push">You stay on this solution.</span></div></form>`;
  }


  function outcomeForm(m, o) {
    const list = indicatorsOf(o), kpis = m.ofKind('kpi').map((kpi) => [refOf(kpi), kpi.label]);
    const lines = list.map((indicator) => [indicator.label, indicator.baseline || '', indicator.target || '', indicator.measureAt || ''].join(' | ').replace(/( \| )+$/, '')).join('\n');
    return `<form class="pm-form" data-pm-form="outcome">
      <label class="pm-field"><span>What will change once it is solved</span><textarea class="vp-textarea" name="summary" rows="4" maxlength="8000" placeholder="In a few sentences: what people will see or do differently.">${esc(o.summary || '')}</textarea></label>
      <label class="pm-field"><span>How you will know <span class="pm-caption">· one indicator per line: indicator | today | target | when</span></span><textarea class="vp-textarea" name="indicators" rows="4" maxlength="4000" placeholder="Shipping → Payment conversion | 68.6 % | +1 pt | 6 weeks after the last delivery">${esc(lines)}</textarea></label>
      ${kpis.length ? `<label class="pm-field"><span>KPI the first indicator feeds</span>${select('name="kpi"', kpis, list[0]?.kpi, 'None')}</label>` : ''}
      <label class="pm-field"><span>What must not get worse <span class="pm-caption">· one per line</span></span><textarea class="vp-textarea" name="guardrails" rows="2">${esc((o.guardrails || []).join('\n'))}</textarea></label>
      <div class="pm-row">${btn('Save the outcome', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</div></form>`;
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
    const rows = p.evidence.filter((item) => kindOf(item) !== 'feature_request').map((item) => {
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
    if (p.node.meta?.createdAt && !p.evidence.length) rows.push({ html: `<div class="pm-tl"><span class="pm-d">${esc(day(p.node.meta.createdAt))}</span><span class="pm-tl-line"></span><div class="pm-tl-c"><span class="pm-label">Added</span><span>Added to the memory as a ${esc(typeLabel(p.kind).toLowerCase())}</span></div></div>` });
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
    const go = started(p), kind = go ? p.kind : chooseOf(p).kind || p.kind;
    return TYPES.map(([id, text]) => opt(text, id === kind, go ? `data-pm-retype-kind="${id}"` : `data-pm-choose-kind="${id}"`, kindShape(id))).join('') +
      `<p class="pm-wi-note">${go ? 'Links, evidence and tasks follow; it restarts at the first step of the new type’s workflow.' : 'Saved when you start it.'}</p>`;
  }

  // Who asked: each one with × when linked directly, those who asked through a request, then add someone.
  function askedMenu(p) {
    const direct = p.links.filter((link) => ['person', 'team'].includes(kindOf(link.node)) && ['requested_by', 'reported_by'].includes(link.predicate));
    const through = p.requesters.filter((person) => !direct.some((link) => link.node.id === person.id));
    const row = (person, end) => `<div class="pm-wi-menu-item"><span class="pm-wi-avatar" style="background:${personColour(person.label)}">${esc(initials(person.label))}</span><span class="pm-wi-t">${esc(person.label)}</span>${end}</div>`;
    return direct.map((link) => row(link.node, `<button type="button" class="pm-x" data-pm-unlink="${esc(JSON.stringify({ source: link.out ? p.ref : refOf(link.node), target: link.out ? refOf(link.node) : p.ref, type: link.predicate }))}" aria-label="Remove the link to ${esc(link.node.label)}">×</button>`)).join('') +
      through.map((person) => row(person, '<span class="pm-caption">through a request</span>')).join('') +
      (direct.length || through.length ? '<hr>' : '') + opt(p.kind === 'bug' ? '+ Add a reporter' : '+ Add who asked', false, 'data-pm-picker="requester"');
  }

  function propsAside(m, p) {
    const kind = started(p) ? p.kind : chooseOf(p).kind || p.kind, q = plannedQuarter(p.pm), due = p.pm.due || '';
    const exact = /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : '';
    const state = p.workflow || p.state === 'closed' ? `<span class="pm-wi-static">${stateSticker(p)}</span>`
      : `<span class="pm-wi-static">${sticker(p.pm.workflow ? 'Unknown workflow' : 'Not started', p.pm.workflow ? 'warning' : 'neutral')}</span>`;
    const people = p.requesters.length ? p.requesters.map((person) => `<span class="pm-wi-avatar" style="background:${personColour(person.label)}">${esc(initials(person.label))}</span>`).join('') + propText(p.requesters.map((person) => person.label).join(', ')) : propText('Nobody yet');
    const products = (p.row?.products || p.products).map((product) => product.label);
    const linked = p.links.filter((link) => ['project', 'initiative', 'problem', 'commitment', 'dependency', 'bug', 'feature_request', 'feature', 'discovery', 'okr', 'kpi'].includes(kindOf(link.node)) && !(p.kind === 'problem' && link.predicate === 'informs' && EVIDENCE_KINDS.has(kindOf(link.node))));
    const linkLine = (link) => { const source = link.out ? p.ref : refOf(link.node), target = link.out ? refOf(link.node) : p.ref, open = WORK_KINDS.has(kindOf(link.node)) ? `data-pm-open="${esc(refOf(link.node))}"` : `data-pm-node="${esc(link.node.id)}"`;
      return `<div class="pm-wi-link">${kindShape(kindOf(link.node))}<button type="button" class="vp-link vp-link--small pm-left" ${open}>${esc(link.node.label)}</button><span class="pm-caption">${esc(String(link.predicate || '').replace(/_/g, ' '))}</span><button type="button" class="pm-x" data-pm-unlink="${esc(JSON.stringify({ source, target, type: link.predicate }))}" aria-label="Remove the link to ${esc(link.node.label)}">×</button></div>`; };
    const levelMenu = LEVEL_LIST.map(([id, text]) => opt(text, p.pm.level === id, setAttr({ level: id }), `<i class="pm-wi-dot pm-wi-dot-${id}"></i>`)).join('') + '<hr>' + opt('No level', !p.pm.level, setAttr({ level: null }));
    const quarterMenu = [...quarterChoices(), 'later'].map((id) => opt(id === currentQuarter() ? `${quarterName(id)} · now` : quarterName(id), q === id, setAttr({ quarter: id }))).join('') + '<hr>' + opt('Not planned', !q, setAttr({ quarter: null }));
    const dueMenu = `<p class="pm-wi-note">A day, or the quarter they expect it in</p><div class="pm-wi-menu-row"><div class="vp-input-container"><input class="vp-input vp-input--small" type="date" data-pm-due-date value="${esc(exact)}" aria-label="Deadline day"></div></div>` +
      quarterChoices().map((id) => opt(quarterName(id), due === id, setAttr({ due: id }))).join('') + '<hr>' + opt('No deadline', !due, setAttr({ due: null }));
    const levels = (field) => LEVELS.map(([id, text]) => opt(text, p.pm[field] === id, setAttr({ [field]: id }))).join('') + '<hr>' + opt('To assess', !p.pm[field], setAttr({ [field]: null }));
    return `<aside class="pm-wi-aside" aria-label="Properties"><div class="pm-wi-props">
      <div class="pm-wi-group">Status</div>
      <div class="pm-wi-prop"><span class="pm-caption">State</span>${state}</div>
      ${prop('Type', 'type', `${kindShape(kind)}${propText(typeLabel(kind))}`, false, typeMenu(p))}
      <div class="pm-wi-prop"><span class="pm-caption">Product</span><div class="pm-wi-pv"><button type="button" class="pm-wi-val${products.length ? '' : ' pm-wi-empty'}" data-pm-picker="context">${products.length ? kindShape('product') : ''}${propText(products.join(', ') || 'None')}<span class="pm-wi-caret" aria-hidden="true">+</span></button></div></div>
      ${prop(p.kind === 'bug' ? 'Reported by' : p.kind === 'dependency' ? 'Owed by' : 'Asked by', 'asked', people, !p.requesters.length, askedMenu(p))}
      ${ui.picker === 'requester' ? `<div class="pm-wi-span">${picker('requester', p)}</div>` : ''}
      ${p.kind === 'bug' ? prop('Severity', 'severity', propText(label(SEVERITIES, p.pm.severity) || 'To set'), !p.pm.severity, SEVERITIES.map(([id, text]) => opt(text, p.pm.severity === id, setAttr({ severity: id }))).join('')) : ''}
      <div class="pm-wi-group">Planning</div>
      ${prop('Quarter', 'quarter', propText(q ? (q === currentQuarter() ? `${quarterName(q)} · now` : quarterName(q)) : 'Not planned'), !q, quarterMenu)}
      ${prop('Priority', 'level', p.pm.level ? `<i class="pm-wi-dot pm-wi-dot-${esc(p.pm.level)}"></i>${propText(label(LEVEL_LIST, p.pm.level))}` : propText('No level'), !p.pm.level, levelMenu)}
      ${prop(p.kind === 'dependency' ? 'Their date' : 'Their deadline', 'due', propText(due ? dueText(due) : 'No deadline'), !due, dueMenu)}
      ${prop('Value', 'value', propText(label(LEVELS, p.pm.value) || 'To assess'), !p.pm.value, levels('value'))}
      ${prop('Effort', 'effort', propText(label(LEVELS, p.pm.effort) || 'To assess'), !p.pm.effort, levels('effort'))}
      ${p.pm.source || (p.row?.sheets || []).length ? `<div class="pm-wi-group">${(p.row?.sheets || []).length ? 'Tracked in' : 'Source'}</div>
      ${(p.row?.sheets || []).map((link) => `<div class="pm-wi-prop"><span class="pm-caption">Sheet</span><div class="pm-wi-pv"><button type="button" class="pm-wi-val" data-pm-sheet-goto="${esc(link.sheet)}" title="Open it in Shared sheets">${icon('file')}${propText(`${link.sheetLabel} · row ${link.row}`)}</button></div></div>`).join('')}
      ${p.pm.source && !(p.row?.sheets || []).some((link) => link.url === p.pm.source) ? `<div class="pm-wi-prop"><span class="pm-caption">Source</span><div class="pm-wi-pv"><button type="button" class="pm-wi-val" data-pm-external="${esc(p.pm.source)}" title="${esc(p.pm.source)}">${icon('external-link')}${propText(sourceName(p.pm.source))}</button></div></div>` : ''}` : ''}
      <div class="pm-wi-group">Links</div>
      <div class="pm-wi-span">${linked.map(linkLine).join('') || '<p class="pm-caption">No product, project or problem linked yet.</p>'}
        ${ui.picker === 'context' ? picker('context', p) : `<button type="button" class="vp-link vp-link--small pm-left" data-pm-picker="context">${p.kind === 'problem' ? '+ Link a product, project or goal' : '+ Link a product, project or problem'}</button>`}
        ${p.kind !== 'problem' && !p.problems.length && p.kind !== 'feature_request' && p.kind !== 'feature' ? `<button type="button" class="vp-link vp-link--small pm-left" data-pm-promote="${esc(p.ref)}">Start a problem from it</button>` : ''}</div>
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

  // ---- Work item page: requests, studies, solutions, decision, outcome, journey -------------
  const TEMPLATES = [['discovery', 'Discovery'], ['simple', 'Simple'], ['experiment', 'Experiment'], ['functional_design', 'Functional design'], ['feasibility', 'Feasibility']];
  const templateOf = (node) => node.meta?.discovery?.template || 'discovery';
  const requestsOf = (m, p) => unique(p.kind === 'problem' ? p.requests : p.links.filter((link) => kindOf(link.node) === 'feature_request').map((link) => link.node));
  /** A solution in a few words: delivered, dropped, later, a candidate, or its phase. */
  function solutionPhase(node) {
    const spm = pmOf(node), state = spm.state || 'to_qualify';
    if (state === 'closed') return spm.closure === 'solved' ? [`Delivered${spm.stateSince ? ` ${day(spm.stateSince)}` : ''}`, 'positive'] : spm.closure === 'on_hold' ? ['Later', 'neutral'] : ['Dropped', 'quiet'];
    if (!spm.choice) return ['Candidate', 'neutral'];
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

  /** Problems whose linked "requests" nobody asked for: they came out of a study and are solutions. */
  function retypeBanner(m, p) {
    if (p.kind !== 'problem' || ui.retypeLater?.has(p.ref)) return '';
    const candidates = p.requests.filter((r) => !requestersOf(m, r).length && pmOf(r).state !== 'closed' && pmOf(r).tracked !== false);
    if (!candidates.length) return '';
    return `<section class="pm-wi-retype" aria-label="Requests that look like solutions"><div class="pm-row"><b>${esc(plural(candidates.length, 'of its requests looks like a solution', 'of its requests look like solutions'))}</b><span class="pm-caption">nobody is linked as asking for ${candidates.length === 1 ? 'it' : 'them'}: ${candidates.length === 1 ? 'it' : 'they'} likely came out of a study</span></div>
      <div class="pm-wi-retype-list">${candidates.map((r) => `<label class="pm-inline-field"><input type="checkbox" data-pm-retype-pick="${esc(refOf(r))}" checked> ${kindShape('feature_request')}<span>${esc(r.label)}</span></label>`).join('')}</div>
      <div class="pm-row">${btn(candidates.length === 1 ? 'Turn it into a solution' : 'Turn them into solutions', '', `data-pm-retype-solutions="${esc(p.ref)}"`)}${btn('Not now', 'tertiary', `data-pm-retype-later="${esc(p.ref)}"`)}<span class="pm-caption pm-push">Their priority, value, effort, links and history are kept.</span></div></section>`;
  }

  /** What people asked, in their words, and whether they got an answer. */
  function requestsSection(m, p) {
    const list = requestsOf(m, p);
    if (!list.length) return p.kind === 'problem' ? `<section class="pm-wi-sec" aria-label="Requests"><div class="pm-wi-sec-h"><h2>Requests</h2></div><p class="pm-quiet">What people ask about this problem appears here, with their words, until they get an answer.</p></section>` : '';
    const open = list.filter((r) => !ANSWERED.has(pmOf(r).answer));
    const decided = p.kind !== 'problem' || Boolean(p.pm.decision?.at);
    const rows = list.map((r) => {
      const people = requestersOf(m, r), text = String(r.meta?.description || '').trim(), answered = ANSWERED.has(pmOf(r).answer);
      const avatar = people[0] ? `<span class="pm-wi-avatar pm-rq-av" style="background:${personColour(people[0].label)}">${esc(initials(people[0].label))}</span>` : '<span class="pm-wi-avatar pm-rq-av pm-rq-none">?</span>';
      const when = day(r.meta?.createdAt);
      return `<div class="pm-rq">${avatar}<div class="pm-rq-b"><div><b>${esc(people.map((person) => person.label).join(', ') || 'Nobody linked yet')}</b>${when ? ` <span class="pm-caption">· ${esc(when)}</span>` : ''} · <button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(refOf(r))}">${esc(r.label)}</button></div>${text ? `<q class="pm-rq-q">${esc(text.length > 300 ? `${text.slice(0, 297)}…` : text)}</q>` : ''}</div>${sticker(answered ? label(ANSWERS, pmOf(r).answer) : 'To answer', answered ? 'positive' : 'warning')}</div>`;
    }).join('');
    const status = open.length ? `${open.length} to answer${decided ? '' : ' once decided'}` : 'all answered';
    return `<section class="pm-wi-sec" aria-label="Requests"><div class="pm-wi-sec-h"><h2>${p.kind === 'problem' ? 'Requests' : 'Requests it answers'}</h2><span class="pm-caption">${esc(`${list.length} · ${status}`)}</span>${open.length && decided ? `<span class="pm-push">${askLink(`draft the answers (${open.length})`, 'requests', 'answers')}</span>` : ''}</div><div class="pm-rqs">${rows}</div>${promptBox('requests')}</section>`;
  }

  /** Studies: one object, its template chosen when it starts (discovery, functional design, feasibility…). */
  function studiesSection(m, p) {
    if (!['problem', 'feature', 'commitment'].includes(p.kind) && !p.discoveries.length) return '';
    const fromProblem = p.kind === 'feature' ? unique(p.problems.flatMap((problem) => m.around(problem).filter((link) => kindOf(link.node) === 'discovery').map((link) => link.node))).filter((d) => !p.discoveries.some((own) => own.id === d.id)) : [];
    const row = (d, inherited) => {
      const meta = d.meta?.discovery || { phase: 'framing' }, ref = refOf(d), open = ui.studyOpen === ref, concluded = meta.phase === 'concluded';
      const when = [meta.startedAt ? day(meta.startedAt) : '', concluded && meta.concludedAt ? `→ ${day(meta.concludedAt)}` : meta.targetEndAt ? `decision ${day(meta.targetEndAt)}` : ''].filter(Boolean).join(' ');
      return `<div class="pm-st"><div class="pm-st-h"><span class="pm-st-t">${esc(label(TEMPLATES, templateOf(d)) || 'Study')}</span><button type="button" class="vp-link vp-link--small pm-left pm-st-n" data-pm-node="${esc(d.id)}">${esc(d.label)}</button>${sticker(concluded ? (meta.outcome ? `Concluded · ${label(OUTCOMES, meta.outcome)}` : 'Concluded') : label(DISCOVERY_PHASES, meta.phase) || 'Framing', concluded ? 'positive' : 'info')}${inherited ? '<span class="pm-caption">from the problem it solves</span>' : ''}${when ? `<span class="pm-caption">${esc(when)}</span>` : ''}${inherited ? '' : `<button type="button" class="vp-link vp-link--small pm-push" data-pm-study-open="${esc(ref)}">${open ? 'Close' : 'Open'}</button>`}</div>${open ? studyCard(m, p, d) : ''}</div>`;
    };
    const start = ui.picker === 'new-discovery' ? `<form class="pm-card pm-form" data-pm-form="discovery"><div class="pm-fields"><label class="pm-field"><span>Template</span>${select('name="template"', TEMPLATES, p.kind === 'problem' ? 'discovery' : 'functional_design')}</label><label class="pm-field pm-grow"><span>Name</span>${input('name="label" required maxlength="300"', p.node.label.slice(0, 300))}</label></div><div class="pm-row">${btn('Start the study', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</div></form>` : '';
    const empty = !p.discoveries.length && !fromProblem.length ? `<p class="pm-quiet">${p.kind === 'problem' ? 'A study confirms the problem, its impact and the expected outcome, and proposes the solutions.' : 'Study it when needed: an exploratory functional design, a feasibility study, an experiment.'}</p>` : '';
    return `<section class="pm-wi-sec" aria-label="Studies"><div class="pm-wi-sec-h"><h2>Studies</h2><span class="pm-push pm-row">${ui.picker === 'new-discovery' ? '' : btn('+ Start a study', 'secondary', 'data-pm-picker="new-discovery"')}${ui.picker === 'discovery' ? '' : `<button type="button" class="vp-link vp-link--small" data-pm-picker="discovery">Link an existing one</button>`}</span></div>
      ${start}${ui.picker === 'discovery' ? picker('discovery', p) : ''}${empty}${[...p.discoveries.map((d) => row(d, false)), ...fromProblem.map((d) => row(d, true))].join('')}</section>`;
  }

  /**
   * A solution's study, in its page: the study that belongs to it alone (a functional design, a
   * feasibility study, an experiment) shows its parts as sections; a study shared with other items,
   * or the study of the problem it solves, stays its own and is linked ("Also studied in").
   */
  function solutionStudySection(m, p) {
    const fromProblem = unique(p.problems.flatMap((problem) => m.around(problem).filter((link) => kindOf(link.node) === 'discovery').map((link) => link.node))).filter((d) => !p.discoveries.some((own) => own.id === d.id));
    const own = p.discoveries.filter((d) => !m.around(d).some((link) => WORK_KINDS.has(kindOf(link.node)) && link.node.id !== p.node.id));
    const shared = [...p.discoveries.filter((d) => !own.includes(d)).map((d) => [d, false]), ...fromProblem.map((d) => [d, true])];
    const STARTS = [['functional_design', 'a functional design'], ['feasibility', 'a feasibility study'], ['experiment', 'an experiment'], ['simple', 'a simple study']];
    const startLink = ([id, text]) => `<button type="button" class="vp-link vp-link--small" data-pm-start-study="${id}">${esc(text)}</button>`;
    const ownHtml = own.map((d) => {
      const meta = d.meta?.discovery || { phase: 'framing' }, concluded = meta.phase === 'concluded';
      return `<div class="pm-st pm-st-own"><div class="pm-st-h"><span class="pm-st-t">${esc(label(TEMPLATES, templateOf(d)) || 'Study')}</span><b class="pm-st-n">${esc(d.label)}</b>${sticker(concluded ? (meta.outcome ? `Concluded · ${label(OUTCOMES, meta.outcome)}` : 'Concluded') : label(DISCOVERY_PHASES, meta.phase) || 'Framing', concluded ? 'positive' : 'info')}</div>${studyCard(m, p, d)}</div>`;
    }).join('');
    const start = own.length
      ? `<div class="pm-row"><span class="pm-caption">Add</span>${STARTS.map(startLink).join('<span class="pm-caption">·</span>')}</div>`
      : `<div class="pm-ans-empty"><p>Work out how it will work, right in this page.</p><div class="pm-row">${btn('+ Start a functional design', '', 'data-pm-start-study="functional_design"')}<span class="pm-caption">or</span>${STARTS.slice(1).map(startLink).join('<span class="pm-caption">·</span>')}</div>
        <span class="pm-caption">Its parts (tracks explored, chosen direction, journeys, rules…) become sections of this page, written by you or by the agent. Send to BMAD hands the functional design over.</span></div>`;
    const sharedHtml = shared.map(([d, inherited]) => {
      const meta = d.meta?.discovery || { phase: 'framing' }, ref = refOf(d), open = ui.studyOpen === ref, concluded = meta.phase === 'concluded';
      return `<div class="pm-st pm-st-shared"><div class="pm-st-h"><span class="pm-caption">Also studied in</span><b class="pm-st-n">${esc(d.label)}</b>${sticker(`${label(TEMPLATES, templateOf(d)) || 'Study'} · ${concluded ? 'Concluded' : label(DISCOVERY_PHASES, meta.phase) || 'Framing'}`, concluded ? 'positive' : 'info')}<span class="pm-caption">${inherited ? 'the study of the problem it solves' : 'shared with other items'}</span>${inherited ? '' : `<button type="button" class="vp-link vp-link--small pm-push" data-pm-study-open="${esc(ref)}">${open ? 'Close' : 'Open'}</button>`}</div>${open && !inherited ? studyCard(m, p, d) : ''}</div>`;
    }).join('');
    return `<section class="pm-wi-sec" aria-label="Its study"><div class="pm-wi-sec-h"><h2>${own.length > 1 ? 'Its studies' : 'Its study'}</h2><span class="pm-caption">how it will work, when it needs to be worked out</span></div>
      ${ownHtml}${start}${sharedHtml}<div class="pm-row">${ui.picker === 'discovery' ? picker('discovery', p) : '<button type="button" class="vp-link vp-link--small" data-pm-picker="discovery">+ Link an existing study</button>'}</div></section>`;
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
  const studyEvidence = (m, p, d) => { const list = d ? studyProblems(m, p, d) : [studySubject(m, p) || p]; return unique(list.flatMap((subject) => subject.evidence)).filter((item) => kindOf(item) !== 'feature_request'); };
  const problemField = (subject, kind) => kind === 'problem' ? subject.node.meta?.description : subject.pm.impact;
  const hasOutcome = (o) => Boolean(o?.summary || indicatorsOf(o).length);
  function partFilled(m, p, d, [id, , kind]) {
    const meta = d.meta?.discovery || {}, list = studyProblems(m, p, d);
    if (kind === 'text') return Boolean(meta.parts?.[id]);
    if (kind === 'problem' || kind === 'impact') return Boolean(meta.parts?.[id]) || list.some((subject) => problemField(subject, kind));
    if (kind === 'hypotheses') return Boolean((meta.hypotheses || []).length);
    if (kind === 'evidence') return studyEvidence(m, p, d).length > 0;
    if (kind === 'outcome') return list.some((subject) => hasOutcome(subject.pm.outcome));
    return list.some((subject) => subject.solutions.length);
  }
  /** A study's text, written in plain Markdown: paragraphs, lists and bold. */
  function mdHtml(text) {
    const inline = (line) => esc(line).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    return String(text || '').split(/\n{2,}/).map((block) => {
      const lines = block.split('\n').filter((line) => line.trim());
      if (lines.length && lines.every((line) => /^\s*([-*•]|\d+[.)])\s+/.test(line))) return `<ul>${lines.map((line) => `<li>${inline(line.replace(/^\s*([-*•]|\d+[.)])\s+/, ''))}</li>`).join('')}</ul>`;
      return `<p>${lines.map(inline).join('<br>')}</p>`;
    }).join('');
  }
  function partBody(m, p, d, [id, name, kind], frozen) {
    const meta = d.meta?.discovery || {}, ref = refOf(d), subject = studySubject(m, p);
    if (kind === 'text') {
      if (ui.picker === `part:${ref}:${id}`) return `<form class="pm-form" data-pm-form="study-part" data-pm-ref="${esc(ref)}" data-pm-part="${esc(id)}"><textarea class="vp-textarea" name="text" rows="7" maxlength="20000" aria-label="${esc(name)}">${esc(meta.parts?.[id] || '')}</textarea><div class="pm-row">${btn('Save', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}<span class="pm-caption pm-push">Lists with “- ”, bold with **</span></div></form>`;
      const text = meta.parts?.[id];
      const actions = frozen ? '' : `<div class="pm-row"><button type="button" class="vp-link vp-link--small" data-pm-picker="part:${esc(ref)}:${esc(id)}">${text ? 'Edit' : 'Write it'}</button><button type="button" class="vp-link vp-link--small pm-wi-ask" data-pm-study-ask="${esc(`${ref}|${id}`)}">${icon('sparkles')} let the agent draft it</button></div>`;
      return `${text ? `<div class="pm-md">${mdHtml(text)}</div>` : '<p class="pm-quiet">Not written yet.</p>'}${actions}`;
    }
    if (kind === 'problem' || kind === 'impact') {
      const list = studyProblems(m, p, d), legacy = meta.parts?.[id], field = kind === 'problem' ? 'describe' : 'impact';
      const rows = list.map((subject) => {
        const value = problemField(subject, kind), here = subject.ref === p.ref;
        const edit = frozen ? '' : here ? (ui.picker === `study-${field}` ? (kind === 'problem' ? describeForm(p) : impactForm(p)) : `<div class="pm-row"><button type="button" class="vp-link vp-link--small" data-pm-picker="study-${field}">${value ? 'Edit' : 'Write it'}</button>${kind === 'impact' && !value ? askLink('let the agent propose it', `study:${ref}`, 'impact') : ''}</div>`)
          : value ? '' : `<div class="pm-row"><button type="button" class="vp-link vp-link--small" data-pm-open="${esc(subject.ref)}">Write it on the problem</button></div>`;
        return `<div class="pm-st-pb">${list.length > 1 || !here ? `<button type="button" class="vp-link vp-link--small pm-left pm-st-pbt" data-pm-open="${esc(subject.ref)}">${kindShape('problem')}${esc(subject.node.label)}</button>` : ''}${value ? `<div class="pm-md">${mdHtml(value)}</div>` : '<p class="pm-quiet">Not written yet.</p>'}${edit}</div>`;
      }).join('');
      const movable = legacy && list.length === 1 && !problemField(list[0], kind) && legacy.length <= 4000;
      const old = legacy ? `<div class="pm-st-legacy"><span class="pm-caption">Written in the study before it was read from the problem:</span><div class="pm-md">${mdHtml(legacy)}</div>${frozen || !movable ? '' : `<div class="pm-row"><button type="button" class="vp-link vp-link--small" data-pm-move-part="${esc(JSON.stringify({ study: ref, part: id, problem: list[0].ref }))}">Move it to the problem</button></div>`}</div>` : '';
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
      return hasOutcome(o) ? outcomeView(m, o, false) : `<p class="pm-quiet">${one ? 'Not written yet: it is the problem’s expected outcome.' : 'Link it to the problem it studies.'}</p>${one === p && !frozen ? '<div class="pm-row"><button type="button" class="vp-link vp-link--small" data-pm-picker="outcome">Write the expected outcome</button></div>' : ''}`;
    }
    if (kind === 'hypotheses') {
      const hypotheses = Array.isArray(meta.hypotheses) ? meta.hypotheses : [];
      return `${hypotheses.length ? hypotheses.map((h, index) => `<div class="pm-row"><span class="pm-grow">${esc(h.statement)}</span>${frozen ? sticker(label(HYPOTHESIS_STATUSES, h.status) || h.status, h.status === 'supported' ? 'positive' : h.status === 'refuted' ? 'negative' : 'neutral') : `${select(`data-pm-hypothesis="${esc(ref)}:${index}" aria-label="Status"`, HYPOTHESIS_STATUSES, h.status)}${btn('Remove', 'tertiary', `data-pm-hypothesis-remove="${esc(ref)}:${index}"`)}`}</div>`).join('') : '<p class="pm-quiet">None yet. What you believe about the problem (who, how often, what it costs), never about a solution.</p>'}
        ${frozen ? '' : `<form class="pm-row" data-pm-form="hypothesis" data-pm-ref="${esc(ref)}"><div class="vp-input-container pm-grow"><input class="vp-input vp-input--small" name="statement" maxlength="500" placeholder="e.g. Store pickers lose 10 minutes per order at peak"></div>${btn('Add', 'secondary', 'type="submit"')}</form>`}`;
    }
    const sols = unique(studyProblems(m, p, d).flatMap((item) => item.solutions));
    return `${sols.length ? `<ul class="pm-st-list">${sols.map((node) => { const [text, tone] = solutionPhase(node); return `<li>${kindShape(kindOf(node))} <button type="button" class="vp-link vp-link--small pm-left" ${WORK_KINDS.has(kindOf(node)) ? `data-pm-open="${esc(refOf(node))}"` : `data-pm-node="${esc(node.id)}"`}>${esc(node.label)}</button> ${sticker(text, tone)}</li>`; }).join('')}</ul>` : '<p class="pm-quiet">No solution yet: add the ways to solve it as solutions.</p>'}${frozen || p.kind !== 'problem' ? '' : '<div class="pm-row"><button type="button" class="vp-link vp-link--small" data-pm-picker="add-solution">+ Add a solution</button></div>'}`;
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
      if (kind === 'text') body = meta.parts?.[id] ? mdHtml(meta.parts[id]) : '<p class="pm-quiet">Not written yet.</p>';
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
    if (p.kind !== 'problem') return '';
    const deciding = p.step?.id === 'decide' && p.state !== 'closed';
    const caption = !p.solutions.length ? '' : deciding ? `${p.solutions.length} · listed in the decision above until you decide` : p.pm.decision?.at ? `decided ${day(p.pm.decision.at)}` : `${p.solutions.length} proposed`;
    const rows = deciding ? '' : p.solutions.map((node) => {
      const spm = pmOf(node), [text, tone] = solutionPhase(node), q = plannedQuarter(spm), off = spm.state === 'closed' && spm.closure !== 'solved';
      return `<div class="pm-sol${off ? ' pm-sol-off' : ''}"><span class="pm-sol-t">${kindShape(kindOf(node))}<button type="button" class="vp-link vp-link--small pm-left" ${WORK_KINDS.has(kindOf(node)) ? `data-pm-open="${esc(refOf(node))}"` : `data-pm-node="${esc(node.id)}"`}>${esc(node.label)}</button></span><span>${sticker(text, tone)}</span><span class="pm-caption">${esc(q ? quarterName(q) : '—')}</span><span class="pm-caption">${spm.level ? `<i class="pm-wi-dot pm-wi-dot-${esc(spm.level)}"></i>${esc(spm.level.toUpperCase())}` : ''}</span></div>`;
    }).join('');
    const empty = !p.solutions.length ? '<p class="pm-quiet">The ways to solve it: proposed by a study or the agent, or added by you. Each one is planned and delivered on its own.</p>' : '';
    return `<section class="pm-wi-sec" aria-label="Solutions"><div class="pm-wi-sec-h"><h2>Solutions</h2>${caption ? `<span class="pm-caption">${esc(caption)}</span>` : ''}<span class="pm-push">${deciding || ui.picker === 'add-solution' ? '' : '<button type="button" class="vp-link vp-link--small" data-pm-picker="add-solution">+ Add a solution</button>'}</span></div>
      ${!deciding && ui.picker === 'add-solution' ? addSolutionForm() : ''}${empty}${rows ? `<div class="pm-sols">${rows}</div>` : ''}</section>`;
  }
  const addSolutionForm = () => `<form class="pm-card pm-form" data-pm-form="add-solution"><label class="pm-field"><span>Solution</span>${input('name="label" required maxlength="300" placeholder="e.g. Delivery date of each parcel in the summary"')}</label><label class="pm-field"><span>What it is, in a line</span>${input('name="description" maxlength="2000"')}</label><div class="pm-row">${btn('Add the solution', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</div></form>`;

  /** The Decide step of a problem: for each solution, go (with its quarter and priority), study first, later, or drop. */
  function decisionForm(p) {
    const sols = p.solutions.filter((node) => kindOf(node) === 'feature' && !(pmOf(node).state === 'closed' && pmOf(node).closure === 'solved'));
    const add = ui.picker === 'add-solution' ? addSolutionForm() : '<div class="pm-row"><button type="button" class="vp-link vp-link--small" data-pm-picker="add-solution">+ Add a solution to decide</button></div>';
    if (!sols.length) return `<p class="pm-caption">No solution to decide on yet: add the solutions the study proposes, or let the agent propose them.</p>${add}`;
    const quarters = [...quarterChoices(), 'later'].map((id) => [id, id === currentQuarter() ? `${quarterName(id)} · now` : quarterName(id)]);
    const rows = sols.map((node) => {
      const spm = pmOf(node), ref = refOf(node);
      return `<tr data-pm-dec="${esc(ref)}"><td>${kindShape('feature')} <button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(ref)}">${esc(node.label)}</button></td><td>${esc(label(LEVELS, spm.value) || '—')}</td><td>${esc(label(LEVELS, spm.effort) || '—')}</td>
        <td>${select('name="choice" aria-label="Decision"', CHOICES, spm.choice, 'Choose…')}</td><td>${select('name="quarter" aria-label="Quarter"', quarters, spm.quarter, '—')}</td><td>${select('name="level" aria-label="Priority"', LEVEL_LIST.map(([id]) => [id, id.toUpperCase()]), spm.level, '—')}</td></tr>`;
    }).join('');
    return `<form class="pm-dec" data-pm-form="decide"><div class="pm-dec-wrap"><table class="pm-dec-t"><thead><tr><th>Solution</th><th>Value</th><th>Effort</th><th>Decision</th><th>Quarter</th><th>Priority</th></tr></thead><tbody>${rows}</tbody></table></div>
      <label class="pm-field"><span>Why this decision <span class="pm-caption">· optional · reused in the answers to the requesters</span></span><textarea class="vp-textarea" name="reason" rows="2" maxlength="2000">${esc(p.pm.decision?.reason || '')}</textarea></label>
      <div class="pm-row">${btn('Record the decision', '', 'type="submit"')}${askLink('prepare it with the agent', 'now', 'decide')}<span class="pm-caption pm-push">Quarter and priority apply to the solutions you go with.</span></div></form>${add}`;
  }

  /** The journey: how the need moved, from the first signal to today, then what comes next. */
  function journeySection(m, p) {
    const events = [];
    const add = (at, kind, title, detail = '', chips = []) => { const when = String(at || '').slice(0, 10); if (/^\d{4}-\d{2}-\d{2}$/.test(when)) events.push({ at: when, kind, title, detail, chips }); };
    const byDay = new Map();
    for (const item of p.evidence) {
      if (kindOf(item) === 'feature_request') continue;
      const at = String(item.meta?.origin?.date || item.meta?.createdAt || '').slice(0, 10);
      if (!byDay.has(at)) byDay.set(at, []);
      byDay.get(at).push(item);
    }
    for (const [at, items] of byDay) add(at, 'signal', items.length === 1 ? `${KIND_LABELS[kindOf(items[0])] || 'Evidence'} added` : `${items.length} pieces of evidence added`, '', items);
    for (const r of requestsOf(m, p)) { const people = requestersOf(m, r).map((person) => person.label).join(', '); add(r.meta?.createdAt, 'request', `${people || 'Someone'} asks: ${r.label}`); }
    add(p.node.meta?.createdAt, 'added', `Added as a ${(TYPE_SHORT[p.kind] || 'work item').toLowerCase()}`);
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
    if (p.pm.choiceAt) add(p.pm.choiceAt, 'decision', `The problem's decision: ${(label(CHOICES, p.pm.choice) || '').toLowerCase()}`);
    if (p.kind === 'problem') for (const node of p.solutions) { const spm = pmOf(node); if (spm.state === 'closed' && spm.closure === 'solved') add(spm.stateSince, 'delivered', `Delivered: ${node.label}`); }
    if (p.state === 'closed' && p.pm.stateSince) add(p.pm.stateSince, 'closed', `Closed · ${(label(CLOSURES, p.pm.closure) || 'done').toLowerCase()}`);
    for (const link of p.row?.sheets || []) for (const event of link.events || []) add(event.at, 'sheet', `${event.kind === 'sent' ? 'Written in' : event.kind === 'linked' ? 'Linked to' : 'Read from'} ${link.sheetLabel}`, event.text);
    for (const run of collectOf(p.ref).runs || []) add(run.at, 'collect', run.declined || !run.kept ? `Collected: ${run.found} found, nothing kept` : `Collected: ${run.found} found, ${run.kept} kept`);
    events.sort((a, b) => a.at.localeCompare(b.at));
    // Today, then what comes next along the workflow.
    const next = [];
    if (p.workflow && p.state !== 'closed' && p.step) {
      let node = p.step;
      for (let i = 0; i < 3 && node; i += 1) {
        const edge = (p.workflow.edges || []).find((candidate) => candidate.from === node.id);
        node = edge && p.workflow.nodes.find((candidate) => candidate.id === edge.to);
        if (node) next.push(node);
        if (!node || node.type === 'end') break;
      }
    }
    const DOTS = { signal: 'pm-jv-signal', request: 'pm-jv-request', added: 'pm-jv-added', study: 'pm-jv-study', decision: 'pm-jv-decision', delivered: 'pm-jv-delivered', closed: 'pm-jv-closed', sheet: 'pm-jv-sheet', collect: 'pm-jv-collect' };
    const KICKERS = { signal: 'Evidence', request: 'Request', added: 'Added', study: 'Study', decision: 'Decision', delivered: 'Delivered', closed: 'Closed', sheet: 'Shared sheet', collect: 'Collected' };
    const row = (event) => `<div class="pm-jv"><span class="pm-jv-d">${esc(day(event.at))}</span><span class="pm-jv-rail"><i class="${DOTS[event.kind] || ''}"></i></span><div class="pm-jv-c"><span class="pm-jv-k">${esc(KICKERS[event.kind] || '')}</span><b>${esc(event.title)}</b>${event.detail ? `<span class="pm-caption">${esc(event.detail)}</span>` : ''}${event.chips.length ? `<div class="pm-row pm-jv-chips">${event.chips.map((item) => `<button type="button" class="pm-jv-chip" ${WORK_KINDS.has(kindOf(item)) ? `data-pm-open="${esc(refOf(item))}"` : `data-pm-node="${esc(item.id)}"`}>${esc(item.label)}</button>`).join('')}</div>` : ''}</div></div>`;
    const waitsOn = p.step ? (p.step.actor === 'wait' || p.step.type === 'wait' ? 'waits on others' : p.step.actor === 'external' ? 'in BMAD and delivery' : 'waits on you') : '';
    const today = p.state === 'closed' ? '' : `<div class="pm-jv pm-jv-now"><span class="pm-jv-d">Today</span><span class="pm-jv-rail"><i></i></span><div class="pm-jv-c"><div class="pm-jv-nowline"><b>${esc(p.step?.label || 'Not started')}</b>${waitsOn ? ` <span class="pm-caption">· ${esc(waitsOn)}</span>` : ''}</div></div></div>`;
    const future = next.map((node) => `<div class="pm-jv pm-jv-next"><span class="pm-jv-d">next</span><span class="pm-jv-rail"><i></i></span><div class="pm-jv-c"><span class="pm-jv-k">${esc(node.type === 'decision' ? 'Decision' : node.type === 'end' ? 'End' : label(PHASES, node.state) || '')}</span><b>${esc(node.label)}</b></div></div>`).join('');
    if (!events.length && !today) return '';
    return `<section class="pm-wi-sec" aria-label="Journey"><div class="pm-wi-sec-h"><h2>Journey</h2><span class="pm-caption">how the need moved, from the first signal to today</span></div><div class="pm-journey">${events.map(row).join('')}${today}${future}</div></section>`;
  }

  function detailScreen(m) {
    const node = m.byRef.get(ui.current);
    if (!node || !WORK_KINDS.has(kindOf(node))) { ui.current = undefined; return screen(m); }
    const p = itemInfo(m, node), tasks = p.row?.tasks || [], go = started(p);
    const presented = ui.present ? m.byRef.get(ui.present) : undefined;
    if (presented) return presentScreen(m, p, presented);
    const mainStudy = discoveryOf(p)?.node;
    const kind = go ? p.kind : chooseOf(p).kind || p.kind;
    const first = [...p.evidence].sort((a, b) => String(a.meta?.createdAt || '').localeCompare(String(b.meta?.createdAt || '')))[0];
    const where = p.state === 'closed' ? `Closed${p.pm.closure ? ` · ${label(CLOSURES, p.pm.closure).toLowerCase()}` : ''}` : go ? `${p.workflow.label} · ${p.step.label}` : 'Not started';
    const sub = [where, p.node.meta?.createdAt ? `added ${day(p.node.meta.createdAt)}` : '', first ? `from ${first.label}` : '', p.pm.tracked === false ? 'set aside: not my work' : ''].filter(Boolean).join(' · ');
    const products = (p.row?.products || p.products).map((product) => product.label), mentions = mentionsOf(p);
    const menu = `<details class="pm-menu"><summary class="vp-icon-button vp-icon-button--small vp-icon-button--tertiary" aria-label="More actions">⋯</summary><div class="pm-menu-list">
      <button type="button" data-pm-node="${esc(node.id)}">Open the memory card</button>
      ${p.pm.tracked === false ? `<button type="button" data-pm-retake="${esc(p.ref)}">Back to my work</button>` : `<button type="button" data-pm-dismiss="${esc(p.ref)}">Not my work</button>`}
      ${p.state === 'closed' ? '' : '<button type="button" data-pm-picker="close">Close…</button>'}</div></details>`;
    const closeForm = ui.picker === 'close' ? `<div class="pm-row"><label class="pm-inline-field">Close as ${select('data-pm-closure aria-label="Closure"', CLOSURES, undefined, 'Choose…')}</label>${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</div>` : '';
    const taskList = tasks.length ? tasks.map((task) => `<div class="pm-line"><button type="button" class="vp-link vp-link--small pm-left" data-pm-task="${esc(task.id)}">${esc(task.title)}</button><span class="pm-caption">${esc([task.status, task.deadline ? `due ${day(task.deadline)}` : '', task.nextAction || ''].filter(Boolean).join(' · '))}</span></div>`).join('') : '<p class="pm-quiet">Personal actions attached to this item (prepare a meeting, chase someone) appear here.</p>';
    return `<header class="pm-wi-head"><button type="button" class="vp-link vp-link--small pm-left" data-pm-action="back">${icon('arrow-left')} ${esc(label(VIEWS, ui.view) || 'Back')}</button>
        <div class="pm-wi-eyebrow"><div class="pm-wi-pv"><button type="button" class="pm-wi-type" data-pm-pop="type-head" aria-haspopup="menu" aria-expanded="${ui.pop === 'type-head'}">${kindShape(kind)}${esc(TYPE_SHORT[kind] || typeLabel(kind))}<span class="pm-wi-caret" aria-hidden="true">▾</span></button>${ui.pop === 'type-head' ? `<div class="pm-wi-menu" role="menu" data-pm-popover>${typeMenu(p)}</div>` : ''}</div>
          ${products.length ? `<span>${esc(products.join(', '))}</span>` : ''}${mentions.map((mention) => `<span class="pm-wi-mention">${esc(mention)}</span>`).join('')}${p.row?.plannedAfterDue ? sticker('Planned after its deadline', 'negative') : ''}</div>
        <div class="pm-wi-title"><h1>${esc(node.label)}</h1><div class="pm-row pm-wi-head-actions">${mainStudy ? btn('Present', 'secondary', `data-pm-present="${esc(refOf(mainStudy))}"`) : ''}${askBtn('Ask the agent', 'head', 'summary')}${menu}</div></div>
        <p class="pm-caption pm-wi-sub">${esc(sub)}</p>${closeForm}${promptBox('head')}</header>
      <div class="pm-wi-layout"><div class="pm-wi-main">
        ${aboutSection(p)}
        ${sheetSection(p)}${promptBox('sheet-item')}
        ${retypeBanner(m, p)}
        ${nowCard(m, p)}
        ${foldable('answers', answersSection(m, p), answersSummary(p))}
        ${foldable('depends', dependsSection(m, p))}
        ${foldable('requests', requestsSection(m, p), plural(p.requests.length, 'request', 'requests'))}
        ${foldable('studies', p.kind === 'feature' ? solutionStudySection(m, p) : studiesSection(m, p), studySummary(p))}
        ${foldable('solutions', solutionsSection(m, p), plural(p.solutions.length, 'solution', 'solutions'))}
        ${foldable('outcome', outcomeSection(m, p), p.pm.outcome?.summary ? p.pm.outcome.summary.slice(0, 140) : 'not written yet')}
        ${foldable('journey', journeySection(m, p), `${p.step?.label ? `today: ${p.step.label}` : ''}${first ? ` · first signal ${day(first.meta?.createdAt)}` : ''}`)}
        ${foldable('evidence', historySection(p), plural(p.evidence.length, 'piece', 'pieces'))}
        <div class="pm-folds">
          ${fold('tasks', 'Tasks', tasks.length || 'none', taskList)}
          ${p.workflow ? fold('workflow', 'Whole workflow', p.workflow.label, `${wfCards(p.workflow, { item: { current: p.state === 'closed' ? undefined : p.step?.id, done: trailOf(p) } })}<div class="pm-row">${btn('Edit this workflow', 'tertiary', `data-pm-edit-workflow="${esc(p.workflow.id)}"`)}</div>`) : ''}
        </div></div>
        ${propsAside(m, p)}</div>`;
  }

  function whyForm(ref, why, as = 'why') {
    return `<form class="pm-form" data-pm-form="why" data-pm-ref="${esc(ref)}"><label class="pm-field"><span>${as === 'part' ? 'This solution’s part (what it changes in the expected outcome)' : 'Why (one sentence: the problem or need it answers)'}</span><textarea class="vp-textarea" name="why" rows="2" maxlength="2000">${esc(why || '')}</textarea></label><div class="pm-row">${btn('Save', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</div></form>`;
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
    ui.graphEdit = true;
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

  // ---------------------------------------------------------------- Workflows as cards
  // The way to read a workflow: its steps in reading order, decisions with their answers. In
  // Settings, optional steps have a switch and a click on a card opens its settings; the canvas
  // stays for changing the graph itself. On a work item: where it stands and what is done.
  const PHASE_TONES = { qualifying: 'explore', discovery: 'explore', defined: 'explore', planned: 'ready', solution_design: 'delivery', delivery: 'delivery', measuring: 'impact' };
  const phaseChip = (state) => state ? `<span class="pm-wfc-ph pm-wfc-ph-${PHASE_TONES[state] || 'explore'}">${esc(label(PHASES, state) || state)}</span>` : '';
  /** Nodes in reading order: from the start, along the links (a decision's answers in order); ends last. */
  function flowOrder(workflow) {
    const nodes = workflow.nodes || [], byId = new Map(nodes.map((node) => [node.id, node]));
    const start = nodes.find((node) => node.type === 'start'), seen = new Set(), order = [], queue = start ? [start.id] : [];
    while (queue.length) {
      const id = queue.shift();
      if (seen.has(id) || !byId.has(id)) continue;
      seen.add(id); order.push(byId.get(id));
      const node = byId.get(id), outputs = node.type === 'decision' ? (node.outputs || []).map((output) => output.id) : ['next'];
      for (const output of outputs) { const edge = (workflow.edges || []).find((candidate) => candidate.from === id && candidate.output === output); if (edge && !seen.has(edge.to)) queue.push(edge.to); }
    }
    for (const node of nodes) if (!seen.has(node.id)) order.push(node);
    return [...order.filter((node) => node.type !== 'end'), ...order.filter((node) => node.type === 'end')];
  }
  const targetLabel = (workflow, id, output) => { const edge = (workflow.edges || []).find((candidate) => candidate.from === id && candidate.output === output); const node = edge && (workflow.nodes || []).find((candidate) => candidate.id === edge.to); return node ? node.label : ''; };
  /** A workflow as cards. opts.settings: switches and selection; opts.item: { current, done } for a work item. */
  function wfCards(workflow, opts = {}) {
    const ordered = flowOrder(workflow);
    // In Settings, a step turned off shows where it was: just before the node it now leads to.
    if (opts.settings) for (const node of workflow.skipped || []) {
      const at = ordered.findIndex((candidate) => candidate.id === node.goesTo);
      ordered.splice(at >= 0 ? at : ordered.length, 0, { ...node, off: true });
    }
    const byId = new Map((workflow.nodes || []).map((node) => [node.id, node]));
    const card = (node) => {
      const done = (opts.item?.done || []).includes(node.id), now = opts.item?.current === node.id, sel = opts.settings && ui.wfcSel === node.id;
      const cls = ['pm-wfc', node.type === 'decision' ? 'pm-wfc-dec' : '', node.type === 'end' ? 'pm-wfc-end' : '', node.template && !node.off ? 'pm-wfc-study' : '', node.off ? 'pm-wfc-off' : '', sel ? 'pm-wfc-sel' : '', now ? 'pm-wfc-now' : '', done ? 'pm-wfc-done' : ''].filter(Boolean).join(' ');
      const attrs = opts.settings && node.type !== 'start' && node.type !== 'end' && !node.off ? ` role="button" tabindex="0" data-pm-wfc="${esc(node.id)}"` : '';
      if (node.type === 'start') return `<div class="${cls}"><div class="pm-wfc-t">${esc(node.label)}</div>${phaseChip('qualifying').replace(/>[^<]*</, '>New<')}</div>`;
      if (node.type === 'end') return `<div class="${cls}"${now ? ' aria-current="step"' : ''}><div class="pm-wfc-t">${esc(node.label)}</div>${sticker(label(CLOSURES, node.closure) || 'Closed', 'neutral')}</div>`;
      const toggle = opts.settings && node.optional ? `<button type="button" class="vp-toggle vp-toggle--small pm-wfc-tg" role="switch" aria-checked="${!node.off}" ${node.off ? '' : 'data-checked'} data-pm-wfc-skip="${esc(node.id)}" aria-label="Use ${esc(node.label)}"></button>` : '';
      if (node.type === 'decision') {
        return `<div class="${cls}"${attrs}><div class="pm-wfc-t">◇ ${esc(node.label)}</div><div class="pm-wfc-outs">${(node.outputs || []).map((output) => { const to = targetLabel(workflow, node.id, output.id); return `<div><span>${esc(output.label)}${to && !output.label.toLowerCase().includes(to.toLowerCase()) ? ` <span class="pm-caption">→ ${esc(to)}</span>` : ''}</span></div>`; }).join('')}</div></div>`;
      }
      const next = node.off ? (byId.get(node.goesTo)?.label || 'the next step') : '';
      return `<div class="${cls}"${attrs}${now ? ' aria-current="step"' : ''}>${toggle}<div class="pm-wfc-t">${node.template ? '<i class="pm-wfc-sq" aria-hidden="true"></i>' : ''}${esc(node.label)}</div>
        <div class="pm-wfc-d">${node.off ? `Turned off: items go straight to ${esc(next)}.` : esc(node.description || '')}</div>
        ${node.off ? '' : `<div class="pm-wfc-meta"><span>${esc(label(ACTORS, node.actor) || '')}</span>${phaseChip(node.state)}${node.template ? `<span>· ${esc(label(TEMPLATES, node.template) || node.template)}</span>` : ''}</div>`}</div>`;
    };
    return `<div class="pm-wfc-flow">${ordered.filter((node) => !(opts.item && node.type === 'start')).map(card).join('<span class="pm-wfc-arrow" aria-hidden="true">→</span>')}</div>`;
  }

  const wfSettingsOf = (workflow) => JSON.parse(JSON.stringify(workflow?.settings || {}));
  const saveWfSettings = (id, settings, notice) => run('workflow-settings', { id, settings }, async () => { if (notice) ui.notice = notice; await loadWorkflows(); });
  function wfCardsPanel(workflow) {
    const node = (workflow.nodes || []).find((candidate) => candidate.id === ui.wfcSel);
    if (!node) return '';
    const base = workflow.settings?.steps?.[node.id] || {}, off = new Set(base.criteriaOff || []);
    // The criteria of the step, including those turned off (they come from the settings).
    const criteria = [...(node.criteria || []).map((criterion) => ({ ...criterion, on: true })), ...[...off].map((labelOff) => ({ label: labelOff, on: false }))];
    return `<form class="pm-wfc-panel" data-pm-form="wf-step" data-pm-wf="${esc(workflow.id)}" data-pm-node="${esc(node.id)}">
      <div class="pm-row"><b>${node.type === 'decision' ? '◇ ' : ''}${esc(node.label)}</b><button type="button" class="vp-icon-button vp-icon-button--small vp-icon-button--tertiary pm-push" data-pm-wfc-close aria-label="Close">✕</button></div>
      ${node.optional ? `<p class="pm-caption">An optional step: its switch on the card turns it off, and items then go straight to the next one.</p>` : ''}
      <label class="pm-field"><span>${node.type === 'decision' ? 'Question' : 'Name'}</span>${input('name="label" maxlength="120" required', node.label)}</label>
      ${node.type === 'step' ? `<label class="pm-field"><span>Who acts</span>${select('name="actor"', ACTORS, node.actor)}</label>` : ''}
      <label class="pm-field"><span>What it is for</span><textarea class="vp-textarea" name="description" rows="3" maxlength="2000">${esc(node.description || '')}</textarea></label>
      ${node.template ? `<label class="pm-field"><span>Suggested study template</span>${select('name="template"', TEMPLATES, node.template)}</label><span class="pm-caption">Its parts are chosen in Settings → Study templates.</span>` : ''}
      ${node.type === 'decision' ? `<div class="pm-field"><span>Answers</span>${(node.outputs || []).map((output) => `<span class="pm-caption">↳ ${esc(output.label)}${targetLabel(workflow, node.id, output.id) ? ` → ${esc(targetLabel(workflow, node.id, output.id))}` : ''}</span>`).join('')}<span class="pm-caption">To change the answers or where they go, use Edit as a graph.</span></div>` : ''}
      ${criteria.length ? `<div class="pm-field"><span>To move on</span>${criteria.map((criterion) => `<label class="pm-wfc-crit"><span>${esc(criterion.label)}<small class="pm-caption">${criterion.check ? 'OneAgent checks it' : criterion.on ? 'Your call' : 'Turned off'}</small></span><input type="checkbox" data-vp-native name="crit" value="${esc(criterion.label)}"${criterion.on ? ' checked' : ''} aria-label="Use “${esc(criterion.label)}”"></label>`).join('')}</div>` : ''}
      <label class="pm-field"><span>What the agent does here</span><textarea class="vp-textarea" name="agentInstructions" rows="3" maxlength="2000">${esc(node.agentInstructions || '')}</textarea></label>
      <div class="pm-row">${btn('Save', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-wfc-close')}</div>
    </form>`;
  }
  function workflowCardsScreen() {
    const list = workflowList().filter((workflow) => !workflow.retired || workflow.usedBy);
    if (!list.some((workflow) => workflow.id === ui.wfcId)) ui.wfcId = list[0]?.id;
    const workflow = workflowOf(ui.wfcId);
    if (!workflow) return '<p class="pm-quiet">No workflow yet.</p>';
    const hasSettings = (candidate) => Boolean(candidate.settings && (candidate.settings.skip?.length || Object.keys(candidate.settings.steps || {}).length));
    const status = (candidate) => candidate.builtIn ? (candidate.modified ? 'your copy of the built-in' : hasSettings(candidate) ? 'built-in · your settings' : 'built-in') : hasSettings(candidate) ? 'your own · your settings' : 'your own';
    const entry = (candidate) => `<button type="button" class="pm-wfs-item" data-vp="1" data-pm-wfc-pick="${esc(candidate.id)}" aria-current="${candidate.id === workflow.id}">${kindShape((candidate.appliesTo || ['problem'])[0])}<b>${esc(candidate.label)}</b><small>${esc(`${candidate.usedBy || 0} open · ${status(candidate)}`)}</small></button>`;
    const optional = [...(workflow.nodes || []).filter((node) => node.optional), ...(workflow.skipped || [])];
    const copyNote = workflow.builtIn && workflow.modified
      ? `<div class="pm-wfs-note pm-wfs-warn"><span>⚠</span><span><b>This is your copy of the built-in workflow, changed on the canvas.</b> OneAgent's improvements to the built-in do not reach it. Go back to the built-in to get them; then turn steps off or rename them here, as settings that stay on top of it.</span>${btn('Back to the built-in', 'secondary', `data-pm-wfc-builtin="${esc(workflow.id)}"`)}</div>`
      : workflow.builtIn ? `<div class="pm-wfs-note"><span>ℹ</span><span>Built-in: your settings stay <b>on top of</b> it, so you get OneAgent's improvements with your settings applied.${optional.length ? ` Optional steps: ${optional.map((node) => `<b>${esc(node.label)}</b>`).join(', ')}.` : ''}</span></div>` : '';
    const waits = (workflow.nodes || []).filter((node) => node.type === 'step' && node.actor === 'you').map((node) => node.label);
    const ends = (workflow.nodes || []).filter((node) => node.type === 'end').map((node) => node.label);
    return `<div class="pm-wfs">
      <nav class="pm-wfs-list" aria-label="Workflows"><div class="pm-group">Built-in</div>${list.filter((candidate) => candidate.builtIn).map(entry).join('')}
        <div class="pm-group">Your own</div>${list.filter((candidate) => !candidate.builtIn).map(entry).join('') || '<p class="pm-caption">None yet.</p>'}<button type="button" class="vp-link vp-link--small pm-left" data-pm-action="new-workflow">+ New workflow</button></nav>
      <section class="pm-wfs-main">
        <div class="pm-wfs-head"><div><h2>${kindShape((workflow.appliesTo || ['problem'])[0])}${esc(workflow.label)} ${sticker(workflow.builtIn ? (workflow.modified ? 'Your copy' : 'Built-in') : 'Your own', workflow.builtIn && !workflow.modified ? 'info' : 'neutral')}</h2>
          <p class="pm-caption">${esc(workflow.description || '')}${workflow.whenToUse ? ` When: ${esc(workflow.whenToUse)}` : ''}</p></div>
          <div class="pm-row">${btn('Edit as a graph', 'tertiary', `data-pm-wfc-graph="${esc(workflow.id)}"`)}${btn('Duplicate', 'tertiary', `data-pm-duplicate-workflow="${esc(workflow.id)}"`)}${hasSettings(workflow) ? btn('Reset my settings', 'tertiary', `data-pm-wfc-reset="${esc(workflow.id)}"`) : ''}</div></div>
        ${copyNote}
        <div class="pm-wfc-wrap${ui.wfcSel ? ' pm-wfc-open' : ''}">${wfCards(workflow, { settings: true })}${wfCardsPanel(workflow)}</div>
        <div class="pm-wfs-foot"><span><b>Waits on you:</b> ${esc(waits.join(', ') || '—')}</span><span><b>Ends:</b> ${esc(ends.join(' · '))}, or closed at any step</span><span><b>Used by</b> ${workflow.usedBy || 0} open items</span></div>
      </section></div>`;
  }

  // Study templates: the parts of each, chosen by the user, for every study made from it.
  const templateOfId = (id) => (ui.studyTemplates || []).find((template) => template.id === id);
  const STT_WHY = { discovery: 'Is it real, how big, what result would prove it solved, what could solve it?', simple: 'The answer is nearly known: write it down to decide and present.', experiment: 'Test one risky belief before building.', functional_design: 'Explore how it could work, before it goes to BMAD.', feasibility: 'Can we, with whom, at what cost?' };
  const SOURCE_LABELS = { text: 'Written', problem: 'From the problem', impact: 'From the problem', evidence: 'From the memory', outcome: 'From the problem', hypotheses: 'From the study', solutions: 'The problem’s solutions' };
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
        <p class="pm-caption">Your choice applies to every study made from this template, in every workflow. A part you turn off is hidden from the studies; what was already written in it is kept, and shows again if you turn it back on.</p>
      </section>
      <aside class="pm-stt-side"><b>A ${esc((label(TEMPLATES, template.id) || template.id).toLowerCase())} study reads</b>${used.map((part, at) => `<div class="pm-stt-p"><b>${at + 1}. ${esc(part.label)}</b><span>${esc(part.hint || '')}</span></div>`).join('')}</aside></div>`;
  }

  function workflowsScreen() {
    if (ui.workflows === undefined) return `<div class="pm-body"><p class="pm-quiet">${ui.workflowsError ? esc(ui.workflowsError) : 'Loading workflows…'}</p>${ui.workflowsError ? btn('Retry', 'secondary', 'data-pm-action="reload-workflows"') : ''}</div>`;
    if (ui.section === 'studies') return studyTemplatesScreen();
    // Workflows read as cards; the canvas opens only to change a graph (Edit as a graph).
    if (!ui.graphEdit) return workflowCardsScreen();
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
      <div class="pm-row">${btn('← Back to the cards', 'tertiary', 'data-pm-wfc-cards')}${saved?.builtIn ? `<span class="pm-caption">Saving the graph of a built-in workflow makes it your own copy: OneAgent's improvements to it no longer reach it. To turn steps off or rename them, use the cards instead.</span>` : ''}</div>
      <div class="pm-cv-bar"><div class="pm-row pm-grow">${pills}${draft.whenToUse ? `<span class="pm-caption">When: ${esc(draft.whenToUse)}</span>` : ''}</div><div class="pm-row">${actions}</div></div>
      <div class="pm-cv-editor">${canvasHtml(draft, { key: 'editor', editable: true, selected: ui.cvSelected, height: 620 })}<aside class="pm-cv-panel">${editorPanel(draft)}</aside></div>`;
  }

  // Today: the PM's day. On the left what you have to do (what waits on you, the quarter's commitments,
  // your tasks); on the right who waits for an answer, what is new, and the outcomes to follow.
  const CHECK_ACTIONS = { statement: 'Write the statement', evidence: 'Link evidence', discovery_linked: 'Start a study', hypotheses_written: 'Write the hypotheses', discovery_concluded: 'Conclude the study', decision_recorded: 'Decide on its solutions', solutions_delivered: 'Follow its solutions', problem_decided: 'Wait for the decision', outcome_indicator: 'Write the outcome', outcome_target: 'Write the outcome', outcome_guardrails: 'Write the outcome', outcome_measure_at: 'Write the outcome', value_effort: 'Assess value and effort', horizon: 'Plan a quarter', level_set: 'Set the priority', solution_linked: 'Link the solution', due_set: 'Set the deadline', severity_set: 'Set the severity', requester_linked: 'Add who asked', route_chosen: 'Choose the route', routed_to_problem: 'Attach to a problem', requester_answered: 'Answer the requester' };
  const agentAskPurpose = (p, text, purpose, link) => `<button type="button" class="${link ? 'vp-link vp-link--small pm-wi-ask' : 'vp-button vp-button--small vp-button--secondary'}" data-pm-ask="${esc(p.ref)}" data-pm-purpose="${purpose}">${icon('sparkles')} ${esc(text)}</button>`;
  const agentAsk = (p, text) => `<button type="button" class="vp-button vp-button--small vp-button--secondary" data-pm-ask="${esc(p.ref)}">${icon('sparkles')} ${esc(text)}</button>`;

  /** The one move a work item asks for now, as a button: start it, decide, do what is missing, or move on. */
  function nextMove(p, primary) {
    const open = `data-pm-open="${esc(p.ref)}"`, variant = primary ? '' : 'secondary';
    if (p.state === 'closed') return btn('Open', 'secondary', open);
    if (!p.workflow) return firstFit(p.kind) ? btn('Start', variant, `data-pm-take="${esc(p.ref)}"`) : btn('Open', 'secondary', open);
    const step = p.step, s = snapshotOf(p);
    if (step.type === 'decision') return btn(`Decide: ${step.label}`, variant, open);
    if (step.type === 'wait') return btn('Open', 'secondary', open);
    const unmet = (step.criteria || []).find((criterion) => { const check = checkOf(criterion.check); return check && !check[2](s); });
    if (unmet && step.actor === 'agent') return agentAsk(p, 'Prepare with the agent');
    if (unmet) return btn(CHECK_ACTIONS[unmet.check] || 'Open the step', variant, open);
    if (step.actor === 'external') return agentAsk(p, 'Check with the agent');
    const ticked = p.pm.ticks?.[step.id] || [];
    if ((step.criteria || []).some((criterion) => !checkOf(criterion.check) && !ticked.includes(criterion.label))) return btn('Open the step', variant, open);
    const next = movesOf(p)[0];
    return next ? btn(next.to.type === 'end' ? `Finish: ${next.to.label}` : `Move to ${next.to.label} →`, variant, setAttr({ step: next.to.id }, p.ref)) : btn('Open', 'secondary', open);
  }

  const tdWhy = (text, tone = '') => `<span class="pm-td-why${tone ? ` pm-td-${tone}` : ''}">${esc(text)}</span>`;
  const tdTitle = (p) => `<div class="pm-td-title"><span class="pm-sq pm-sq-${esc(p.kind)}" title="${esc(typeLabel(p.kind))}"></span><button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(p.ref)}">${esc(p.node.label)}</button></div>`;
  const tdWhere = (p) => [(p.row?.products || p.products).map((product) => product.label).join(', '), p.step?.label || (p.workflow ? '' : 'Not started')].filter(Boolean).join(' · ');
  const daysAgo = (iso) => { const t = Date.parse(iso || ''); return Number.isNaN(t) ? undefined : Math.max(0, Math.floor((Date.now() - t) / 86400000)); };
  const PHASE_OF = { measuring: 'done', closed: 'done', delivery: 'delivery', solution_design: 'shaping', defined: 'shaping', discovery: 'shaping', qualifying: 'shaping' };
  const phaseOf = (p) => !p.workflow && p.state !== 'closed' ? 'new' : PHASE_OF[p.state] || 'new';

  // Today's layout: blocks in four areas (top and bottom span the page, two columns between).
  // "Edit the page" lets you drag each block, move it with its arrows, hide it or bring it back.
  const TD_BLOCKS = [['waiting', 'Waiting on you', 'main'], ['quarter', 'Your commitments this quarter', 'main'], ['tasks', 'Your tasks this week', 'main'],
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
    const all = allItems(m, { closed: true, requests: 'waiting' }).filter((p) => p.pm.tracked !== false);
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
    const answers = open.filter((p) => (p.step?.criteria || []).some((criterion) => criterion.check === 'requester_answered') && !ANSWERED.has(p.pm.answer))
      .sort((a, b) => String(a.node.meta?.createdAt || '').localeCompare(String(b.node.meta?.createdAt || '')));
    const state = getState() || {}, today = todayIso(), week = addDays(today, 7);
    const tasks = (Array.isArray(state.tasks) ? state.tasks : []).filter((task) => !['done', 'cancelled', 'archived'].includes(String(task.status || '')) && ((task.deadline && String(task.deadline).slice(0, 10) <= week) || task.status === 'blocked'))
      .sort((a, b) => String(a.deadline || '9').localeCompare(String(b.deadline || '9'))).slice(0, 6);
    const loading = ui.work === undefined ? `<p class="pm-quiet">${ui.workError ? esc(ui.workError) : 'Loading your work…'}</p>` : '';
    const date = new Date();
    const dayName = date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    const brief = [waiting.length ? `<b>${esc(plural(waiting.length, 'decision', 'decisions'))}</b> ${waiting.length === 1 ? 'waits' : 'wait'} on you` : 'nothing waits on you',
      `<b>${esc(plural(committed.length, 'commitment', 'commitments'))}</b> this quarter${atRisk ? ` (${atRisk} at risk)` : ''}`,
      answers.length ? `<b>${esc(plural(answers.length, 'person', 'people'))}</b> ${answers.length === 1 ? 'waits' : 'wait'} for an answer` : ''].filter(Boolean).join(', ');

    const waitingRows = waiting.slice(0, 5).map((p, index) => {
      const why = whyOf(p), tone = ['late', 'after'].includes(why.kind) || (p.kind === 'bug' && p.pm.severity === 'blocking') ? 'neg' : why.kind === 'soon' ? 'warn' : '';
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
      return `<div class="pm-td-row pm-td-row-person">${who ? `<span class="pm-wi-avatar" style="background:${personColour(who.label)}">${esc(initials(who.label))}</span>` : '<span class="pm-td-rank">?</span>'}<div class="pm-td-main"><b>${esc(p.requesters.map((person) => person.label).slice(0, 2).join(', ') || 'Nobody linked yet')}</b>${tdTitle(p)}<div class="pm-td-meta">${n !== undefined ? tdWhy(`asked ${plural(n, 'day', 'days')} ago`, n > 14 ? 'warn' : '') : ''}${p.pm.route ? `<span>${esc(label(ROUTES, p.pm.route))}</span>` : ''}</div></div><div class="pm-td-act">${p.requesters.length ? agentAskPurpose(p, 'Draft the answer', 'answer') : btn('Add who asked', 'secondary', `data-pm-open="${esc(p.ref)}"`)}</div></div>`;
    }).join('');
    const sinceDays = date.getDay() === 1 ? 3 : date.getDay() === 0 ? 2 : 1, since = addDays(today, -sinceDays);
    const sinceName = new Date(`${since}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long' });
    const inbox = (Array.isArray(state.inbox) ? state.inbox : []).filter((item) => !item.status || item.status === 'pending');
    const recent = [...(Array.isArray(state.captures) ? state.captures : []).map((capture) => ({ at: capture.createdAt, kind: String(capture.contentType || 'capture').replace(/_/g, ' '), title: capture.title, attrs: capture.id ? `data-pm-node="${esc(`capture:${capture.id}`)}"` : '' })),
      ...m.nodes.filter((node) => ['insight', 'feature_request', 'bug', 'problem'].includes(kindOf(node))).map((node) => ({ at: node.meta?.createdAt, kind: KIND_LABELS[kindOf(node)] || kindOf(node), title: node.label, attrs: WORK_KINDS.has(kindOf(node)) ? `data-pm-open="${esc(refOf(node))}"` : `data-pm-node="${esc(node.id)}"` }))]
      .filter((entry) => String(entry.at || '').slice(0, 10) >= since).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 5);
    const feed = recent.map((entry) => `<div class="pm-td-feed"><span class="pm-caption">${esc(String(entry.at).slice(0, 10) === today ? 'Today' : shortDay(String(entry.at).slice(0, 10)))}</span><div><span class="pm-td-kind">${esc(entry.kind)}</span>${entry.attrs ? `<button type="button" class="vp-link vp-link--small pm-left" ${entry.attrs}>${esc(entry.title)}</button>` : `<span>${esc(entry.title)}</span>`}</div></div>`).join('');
    const outcomes = [...open.filter((p) => p.pm.outcome?.label).sort((a, b) => (phaseOf(b) === 'done') - (phaseOf(a) === 'done') || (LEVEL_RANK[a.pm.level] || 9) - (LEVEL_RANK[b.pm.level] || 9)),
      ...committed.filter((p) => !p.pm.outcome?.label && ['p1', 'p2'].includes(p.pm.level))].slice(0, 4);
    const outcomeRows = outcomes.map((p) => { const o = p.pm.outcome || {};
      return `<div class="pm-td-outcome"><b>${esc(o.label || p.node.label)}</b><span class="pm-caption">${esc(o.label ? `${p.node.label} · ${p.step?.label || label(STATES, p.state)}` : 'No outcome written yet')}</span>
        ${o.label ? `<div class="pm-td-meta"><span>${esc(o.baseline || o.target ? `${o.baseline || '?'} → ${o.target || '?'}` : 'baseline and target to set')}</span>${o.measureAt ? `<span class="pm-push">measured ${esc(o.measureAt)}</span>` : ''}</div>` : `<div>${agentAskPurpose(p, 'let the agent propose it', 'outcome', true)}</div>`}</div>`; }).join('');
    const card = (title, count, link, body, extra = '') => `<section class="pm-td-card${extra}"><div class="pm-td-h"><h2>${esc(title)}${count !== '' ? ` <span>${esc(String(count))}</span>` : ''}</h2>${link}</div>${body}</section>`;
    const head = `<header class="pm-td-head"><div><div class="pm-caption pm-td-date">${esc([dayName, scopeLabel?.()].filter(Boolean).join(' · '))}</div><h1>Your day</h1><p class="pm-td-brief">${brief}.</p></div>
        <div class="pm-row"><button type="button" class="vp-button vp-button--small vp-button--secondary" data-pm-td-plan>${icon('sparkles')} Plan my day with the agent</button>${btn('Edit the page', 'tertiary', 'data-pm-td-edit')}${btn('Refresh', 'tertiary', 'data-pm-td-refresh')}</div></header>`;
    const editHead = `<header class="pm-td-head pm-td-edithead"><div><div class="pm-caption pm-td-date">Editing your page</div><h1>Your day</h1><p class="pm-td-brief">Drag a block where you want it, or use its arrows. Hide what you do not follow.</p></div>
        <div class="pm-row">${btn('Reset the layout', 'tertiary', 'data-pm-td-reset')}${btn('Done', '', 'data-pm-td-edit')}</div></header>`;
    const blocks = {
      waiting: card('Waiting on you', waiting.length > 5 ? `5 of ${waiting.length}` : waiting.length, '<button type="button" class="vp-link vp-link--small" data-pm-td-view="mine">All in Product →</button>', waitingRows ? `<p class="pm-caption">In the order to take them: deadlines first, then blocking bugs, then the roadmap.</p>${waitingRows}` : '<p class="pm-quiet">Nothing waits on you right now.</p>', ' pm-td-lead'),
      quarter: card(`${quarterName(q)} · your commitments`, quarter.length ? `${plural(quarter.length, 'work item', 'work items')} · ${phases.done} delivered` : '', '<button type="button" class="vp-link vp-link--small" data-pm-td-view="roadmap">Roadmap →</button>',
          quarter.length ? `${bar}${quarterRows || '<p class="pm-quiet">Everything planned this quarter is delivered.</p>'}${phases.done ? `<button type="button" class="vp-link vp-link--small pm-left" data-pm-td-delivered>${ui.tdDelivered ? 'Hide the delivered' : `Show the ${phases.done} delivered`}</button>` : ''}` : '<p class="pm-quiet">Nothing is planned this quarter yet. Plan work items in a quarter from the Roadmap or their page.</p>'),
      tasks: card('Your tasks this week', tasks.length, '<button type="button" class="vp-link vp-link--small" data-pm-td-tasks>All tasks →</button>', taskRows || '<p class="pm-quiet">No task due this week.</p>'),
      answers: answers.length ? card('Waiting for your answer', answers.length, '', `<p class="pm-caption">Requests at their answer step, oldest first. The agent drafts the answer; you send it.</p>${answerRows}`) : '',
      new: card(`New since ${sinceName}`, '', '', `${inbox.length ? `<div class="pm-td-inbox"><span><b>${esc(plural(inbox.length, 'proposal', 'proposals'))} to review</b> <span class="pm-caption">in the Inbox</span></span>${btn('Review', 'secondary', 'data-pm-td-view="inbox"')}</div>` : ''}${feed || '<p class="pm-quiet">Nothing new in your memory.</p>'}`),
      outcomes: card('Outcomes to follow', outcomes.length || '', '<button type="button" class="vp-link vp-link--small" data-pm-td-view="goals">Goals →</button>', outcomeRows || '<p class="pm-quiet">Write the expected outcome of your work items: what they will change, and how you will measure it.</p>'),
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
  const NEW_ROW_AS = [['commitment', 'Commitment'], ['feature_request', 'Request'], ['problem', 'Problem'], ['feature', 'Solution'], ['dependency', 'Waiting on them'], ['task', 'Task'], ['link', 'An item I have'], ['skip', 'Not about me']];
  const NEW_ROW_WORD = { commitment: 'commitment', feature_request: 'request', problem: 'problem', feature: 'solution', dependency: 'dependency', task: 'task' };
  // What a row can become when it is new to you, with what each means.
  const NEW_ROW_TYPES = [
    ['commitment', 'Commitment', 'Your part in their subject: they count on you.'],
    ['dependency', 'Dependency', 'What they owe you: you wait on them.'],
    ['feature_request', 'Request', 'They ask you for something; you sort out what it is later.'],
    ['problem', 'Problem', 'A problem in your perimeter that needs a choice.'],
    ['feature', 'Solution', 'Something you build to solve a problem.'],
    ['task', 'Task', 'Just a task to do, with no workflow.']
  ];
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
      ? shown.map((entry) => `<button type="button" class="pm-sh-hit" data-vp="1" data-pm-sheet-pick="${id}" data-pm-sheet-ref="${esc(entry.ref)}">${kindShape(entry.kind)}<span class="pm-sh-hit-l">${esc(entry.label)}</span><span class="pm-caption">${esc([KIND_LABELS[entry.kind] || entry.kind, entry.why].filter(Boolean).join(' · '))}</span></button>`).join('')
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
    const itemName = (ref, label) => `${KIND_LABELS[String(ref).split(':')[0]] || 'Item'} · ${label || (ui.work?.items || []).find((row) => row.ref === ref)?.label || ref}`;
    const pickedLink = (change) => dec(change.id).link || change.suggestedLink || (change.candidates || [])[0]?.ref || '';
    // What accepting does with the row, in its family's colour: an update of an item you have, a new item, or nothing.
    const becomes = (change) => {
      const choice = dec(change.id).as || change.suggested || 'skip';
      if (!on(change)) return '<span class="pm-sh-tag">Left for later</span>';
      if (choice === 'link') { const ref = pickedLink(change); return `<span class="pm-sh-tag pm-sh-tag-upd">↻ ${ref ? `Updates ${esc(itemName(ref, (change.candidates || []).find((candidate) => candidate.ref === ref)?.label))}` : 'Updates an item: choose it'}</span>`; }
      if (choice === 'skip') return `<span class="pm-sh-tag">${change.state === 'on_hold' ? 'Not now' : 'Not created'}</span>`;
      return `<span class="pm-sh-tag pm-sh-tag-new">＋ New ${esc(NEW_ROW_WORD[choice] || choice)}</span>`;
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
      if (change.suggested === 'dependency') return `They owe it to you${owner}.`;
      if (change.suggested === 'skip') return `It is not yours${owner}.`;
      return change.mine ? `The row is yours${owner}.` : '';
    };
    // Three questions, in order: is it something you already have (it updates it), else what to create, or not for you.
    const asChoice = (change) => {
      const id = esc(change.id), choice = dec(change.id).as || change.suggested || 'skip';
      const mode = choice === 'link' ? 'update' : choice === 'skip' ? 'skip' : 'create';
      const picked = pickedLink(change);
      const type = mode === 'create' ? choice : dec(change.id).createAs || (['link', 'skip'].includes(change.suggested) ? (change.mine === false ? 'dependency' : 'commitment') : change.suggested);
      const option = (value, text, controls) => `<div class="pm-sh-opt${mode === value ? ' pm-sh-opt-on' : ''}"><label><input type="radio" name="pm-sh-mode-${id}" data-pm-sheet-mode="${id}" value="${value}"${mode === value ? ' checked' : ''}> ${text}</label>${mode === value ? controls : ''}</div>`;
      const typeHint = (NEW_ROW_TYPES.find(([value]) => value === type) || [])[2] || '';
      const why = whyChoice(change);
      return `<fieldset class="pm-sh-decide"><legend class="pm-caption">Is it something you already have?</legend>` +
        option('update', 'Yes, it updates', picked && ui.sheetPicking !== change.id
          ? `<span class="pm-sh-chosen">${kindShape(String(picked).split(':')[0])}<b>${esc(itemName(picked, (change.candidates || []).find((candidate) => candidate.ref === picked)?.label))}</b></span><button type="button" class="vp-link vp-link--small" data-pm-open="${esc(picked)}">Open it ${icon('external-link')}</button><button type="button" class="vp-link vp-link--small" data-pm-sheet-change="${id}">Change</button>`
          : `<div class="pm-sh-picker"><div class="vp-input-container"><input class="vp-input vp-input--small" data-pm-sheet-search="${id}" placeholder="Search your items by name…" autocomplete="off" aria-label="Search the item it updates" value="${esc(ui.sheetSearch[change.id] || '')}"></div><div class="pm-sh-hits" data-pm-sheet-hits="${id}">${sheetPickResults(change, ui.sheetSearch[change.id] || '')}</div></div>`) +
        option('create', 'No, create', `<select data-pm-sheet-type="${id}" aria-label="What to create">${NEW_ROW_TYPES.map(([value, text]) => `<option value="${value}"${value === type ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select><span class="pm-caption">${esc(typeHint)}</span>`) +
        option('skip', change.state === 'on_hold' ? 'Not now' : 'Not for me', '') +
        `</fieldset>${why && (dec(change.id).as === undefined || dec(change.id).as === change.suggested) ? `<span class="pm-caption">Why this choice: ${esc(why)}</span>` : ''}` +
        (mode === 'create' ? `<label class="pm-sh-title"><span class="pm-caption">Title</span>${input(`data-pm-sheet-label="${id}" maxlength="300"`, dec(change.id).label ?? change.title ?? '')}</label>` : '');
    };
    // What waits for a decision, in the order to check it: rows that are items you have, your new rows, what you wait on.
    const isNew = (change) => change.type === 'new' && !change.state;
    const known = changes.filter((change) => isNew(change) && change.suggested === 'link');
    const fresh = changes.filter((change) => isNew(change) && !['link', 'dependency', 'skip'].includes(change.suggested));
    const awaited = changes.filter((change) => isNew(change) && change.suggested === 'dependency');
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
      <div class="pm-row pm-sh-foot">${btn(included ? `Apply ${plural(included, 'update', 'updates')}` : 'Apply', '', 'data-pm-sheet-apply')}${btn('Later', 'tertiary', 'data-pm-sheet-later')}<span class="pm-caption pm-push">Untick what you do not want, then apply. Nothing is written to the sheet here; a step, a quarter or a priority never changes from a sheet. What you untick comes back at the next read.</span></div>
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
      decisions[change.id] = out;
    }
    void run('sheet-apply', { sheet: d.id, plan: plan.plan, decisions }, (result) => {
      const applied = (result?.applied || []).length;
      ui.notice = `${plural(applied, 'update applied', 'updates applied')}${result?.leftForLater ? `, ${result.leftForLater} left for the next read` : ''}.`;
      ui.sheetDecisions = {};
      return loadSheets();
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
    const steps = [];
    for (const workflow of workflowList().filter((candidate) => !candidate.retired && (candidate.appliesTo || []).some((kind) => ['commitment', 'feature_request', 'dependency'].includes(kind)))) {
      for (const node of (workflow.nodes || []).filter((candidate) => candidate.type === 'step')) steps.push([`step:${node.id}`, `${workflow.label} · ${node.label}`]);
    }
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
  /** What this item waits on: the dependencies it depends on, with their date and status. */
  function dependsSection(m, p) {
    if (p.kind === 'dependency') return '';
    const deps = unique(p.links.filter((link) => link.out && link.predicate === 'depends_on' && kindOf(link.node) === 'dependency').map((link) => link.node));
    if (!deps.length) return '';
    const mine = p.pm.due ? (pmDueDayOf(p.pm.due) || '') : '';
    return `<section class="pm-wi-sec" aria-label="Waiting on them"><div class="pm-wi-sec-h"><h2>Waiting on them <span class="pm-caption">${deps.length}</span></h2></div>
      ${deps.map((node) => { const row = rowOf(refOf(node)), pm = pmOf(node), theirs = pmDueDayOf(pm.due) || ''; const late = row?.sheets?.some((link) => link.late) || (mine && theirs && theirs > mine);
        return `<div class="pm-sh-dep">${kindShape('dependency')}<button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(refOf(node))}">${esc(node.label)}</button>${late ? sticker('Late', 'negative') : pm.state === 'closed' ? sticker('Received', 'positive') : ''}
          <span class="pm-caption">${esc([(row?.requesters || []).map((who) => who.label).join(', '), pm.due ? `their date ${dueText(pm.due)}` : '', mine && theirs && theirs > mine ? 'after your own deadline' : '', row?.sheets?.[0]?.theirStatus ? `“${row.sheets[0].theirStatus}”` : ''].filter(Boolean).join(' · '))}</span></div>`; }).join('')}</section>`;
  }
  const pmDueDayOf = (due) => /^\d{4}-\d{2}-\d{2}$/.test(due || '') ? due : /^\d{4}-Q[1-4]$/.test(due || '') ? `${due.slice(0, 4)}-${({ Q1: '03-31', Q2: '06-30', Q3: '09-30', Q4: '12-31' })[due.slice(5)]}` : '';


  function screen(m) {
    if (todayMode) return todayScreen(m);
    if (settingsMode || ui.workflowsOpen) return workflowsScreen();
    if (ui.current) return detailScreen(m);
    if (ui.view === 'sheets') { if (!ui.sheets && !ui.sheetsLoading && !ui.sheetsError) void loadSheets(); return sheetsScreen(m); }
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
    // The page can also scroll in what holds it (the cockpit's panel): keep that place too.
    const outer = [];
    for (let el = root.parentElement; el; el = el.parentElement) if (el.scrollTop > 0) outer.push([el, el.scrollTop]);
    // Boards and timelines keep their horizontal scroll across renders and views.
    root.querySelectorAll('[data-pm-keep-x]').forEach((el) => { ui.keepX[el.dataset.pmKeepX] = el.scrollLeft; });
    const content = screen(m);
    const focused = document.activeElement?.matches?.('[data-pm-search]');
    root.innerHTML = `<div class="pm-page${todayMode ? ' pm-today' : ''}">${settingsMode || todayMode ? '' : viewTabs()}<div data-pm-error>${ui.error ? `<div class="pm-error" role="alert">${esc(ui.error)}</div>` : ''}${ui.notice ? `<div class="pm-agent" role="status">${esc(ui.notice)}</div>` : ''}</div>${ui.current ? '' : promptBox('page')}${content}</div>`;
    root.querySelector('.pm-page').scrollTop = scroll;
    outer.forEach(([el, top]) => { el.scrollTop = top; });
    root.querySelectorAll('[data-pm-keep-x]').forEach((el) => { if (ui.keepX[el.dataset.pmKeepX] !== undefined) el.scrollLeft = ui.keepX[el.dataset.pmKeepX]; });
    applyViews();
    mxAfterRender();
    rmAfterRender();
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
  const openItem = (ref) => { ui.mxPinned = undefined; ui.current = ref; ui.folds = new Set(); ui.picker = undefined; ui.pop = undefined; ui.choose = undefined; ui.prompt = undefined; ui.sent = undefined; ui.present = undefined; ui.copied = undefined; ui.studyOpen = undefined; ui.error = ''; ui.notice = ''; ui.workflowsOpen = false; };

  /** Start a problem from a request, a bug, a commitment or a solution: the item becomes its evidence, a link, or its solution. */
  function promote(ref) {
    const m = model(), node = m.byRef.get(ref);
    if (!node) return;
    const pm = pmOf(node), kind = kindOf(node);
    const links = kind === 'commitment' ? [{ source: '@new', target: ref, type: 'related_to' }] : [{ source: ref, target: '@new', type: kind === 'feature' ? 'addresses' : 'informs' }];
    void run('create-item', { kind: 'problem', label: pm.why || node.label, description: `Raised by the ${typeLabel(kind).toLowerCase()} “${node.label}”.`, links }, async (payload) => {
      if (kind === 'feature_request') await api('set-fields', { ref, change: { route: 'problem' } }).catch(() => undefined);
      if (payload?.item) openItem(payload.item);
    });
  }

  /** Start a work item: its type (when changed) and the chosen workflow, at its first step. */
  function startItem(workflowId) {
    const p = currentItem(), workflow = workflowOf(workflowId);
    if (!p || !workflow) return;
    const kind = chooseOf(p).kind || p.kind, step = firstNode(workflow).id;
    const done = () => { ui.choose = undefined; ui.notice = `Started as a ${typeLabel(kind).toLowerCase()} with the workflow “${workflow.label}”: it now follows its steps.`; };
    if (kind === p.kind) { setFields(p.ref, { workflow: workflow.id, step }, done); return; }
    void run('retype', { ref: p.ref, kind }, async (payload) => {
      const ref = payload?.item || p.ref;
      await api('set-fields', { ref, change: { workflow: workflow.id, step } });
      openItem(ref); done();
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
    // A workflow card opens its settings with Enter or Space, like a button.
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
    // A property menu closes when you click anywhere else.
    if (ui.pop && !event.target.closest?.('[data-pm-popover], [data-pm-pop]')) { ui.pop = undefined; if (!event.target.closest?.('button, [data-pm-open], summary, input, select, textarea')) { render(); return; } }
    const target = event.target.closest('button, [data-pm-open], summary, [data-pm-wfc]');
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
    // Workflows as cards, and study templates.
    if (data.pmWfcSkip) {
      const workflow = workflowOf(ui.wfcId); if (!workflow) return;
      const settings = wfSettingsOf(workflow), skip = new Set(settings.skip || []);
      const off = !skip.has(data.pmWfcSkip); if (off) skip.add(data.pmWfcSkip); else skip.delete(data.pmWfcSkip);
      settings.skip = [...skip]; if (!settings.skip.length) delete settings.skip;
      void saveWfSettings(workflow.id, Object.keys(settings).length ? settings : null, off ? 'Step turned off: items go straight to the next one.' : 'Step used again.');
      return;
    }
    if (data.pmWfc !== undefined) { ui.wfcSel = ui.wfcSel === data.pmWfc ? undefined : data.pmWfc; ui.dirty = false; render(true); return; }
    if (data.pmWfcClose !== undefined) { ui.wfcSel = undefined; ui.dirty = false; render(true); return; }
    if (data.pmWfcPick) { ui.wfcId = data.pmWfcPick; ui.wfcSel = undefined; ui.dirty = false; render(true); return; }
    if (data.pmWfcGraph) { editWorkflow(data.pmWfcGraph); return; }
    if (data.pmWfcCards !== undefined) { leaveEditor(); ui.graphEdit = false; ui.error = ''; render(true); return; }
    if (data.pmWfcReset) { void saveWfSettings(data.pmWfcReset, null, 'Your settings are removed: the workflow is the built-in one again.'); return; }
    if (data.pmWfcBuiltin) { void run('reset-workflow', { id: data.pmWfcBuiltin }, async () => { ui.notice = 'Back to the built-in workflow: OneAgent’s improvements reach it again.'; await loadWorkflows(); }); return; }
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
    if (data.pmTab) { if (ui.editing !== undefined) leaveEditor(); ui.view = data.pmTab; ui.current = undefined; ui.workflowsOpen = false; ui.picker = undefined; ui.prompt = undefined; ui.pop = undefined; ui.error = ''; render(true); if (data.pmTab === 'sheets' && ui.sheets) void loadSheets(); return; }
    if (data.pmFopen !== undefined) { ui.filterOpen = !ui.filterOpen; root.querySelector('[data-pm-fpop]')?.toggleAttribute('hidden', !ui.filterOpen); target.setAttribute('aria-expanded', String(ui.filterOpen)); return; }
    if (data.pmFclear !== undefined) { ui.filters = { type: [], product: [], level: [] }; render(); return; }
    if (data.pmFremove) { const at = data.pmFremove.indexOf('|'), group = data.pmFremove.slice(0, at), value = data.pmFremove.slice(at + 1); if (ui.filters[group]) ui.filters[group] = ui.filters[group].filter((chosen) => chosen !== value); render(); return; }
    if (data.pmSort) { const same = ui.listSort?.key === data.pmSort; ui.listSort = !same ? { key: data.pmSort, dir: 'asc' } : ui.listSort.dir === 'asc' ? { key: data.pmSort, dir: 'desc' } : undefined; render(); return; }
    if (data.pmSortReset !== undefined) { ui.listSort = undefined; render(); return; }
    if (data.pmGroup) { ui.listGroup = data.pmGroup; render(); return; }
    if (data.pmFilterClear) { if (data.pmFilterClear === '*') ui.listFilters = {}; else delete ui.listFilters[data.pmFilterClear]; ui.openFilter = undefined; render(); return; }
    if (data.pmWmTile) { if (data.pmWmTile === 'triage' || data.pmWmTile === 'requests') { ui.wmFilter = ''; ui.wmOpen[data.pmWmTile] = true; render(); root.querySelector(`[data-wm-block="${data.pmWmTile}"]`)?.scrollIntoView?.({ block: 'start' }); } else { ui.wmFilter = ui.wmFilter === data.pmWmTile || data.pmWmTile === 'mine' ? '' : data.pmWmTile; ui.wmOpen.mine = true; render(); } return; }
    if (data.pmWmFold) { ui.wmOpen[data.pmWmFold] = ui.wmOpen[data.pmWmFold] === false; render(); return; }
    if (data.pmWmAll) { if (data.pmWmAll === 'triage') ui.wmTriageAll = true; else ui.wmTasksAll = true; render(); return; }
    if (data.pmWmLater !== undefined) { ui.wmHidePriorities = true; render(); return; }
    if (data.pmOpenInbox !== undefined) { openView?.('inbox:priorities'); return; }
    if (data.pmPop) { ui.pop = ui.pop === data.pmPop ? undefined : data.pmPop; render(); return; }
    if (data.pmChooseKind) { ui.choose = { ref: ui.current, kind: data.pmChooseKind }; ui.pop = undefined; render(); return; }
    if (data.pmChooseWorkflow) { ui.choose = { ...(ui.choose?.ref === ui.current ? ui.choose : {}), ref: ui.current, workflow: data.pmChooseWorkflow }; render(); return; }
    if (data.pmStart) { startItem(data.pmStart); return; }
    if (data.pmRetypeKind) { ui.pop = undefined; const p = currentItem(); if (p && data.pmRetypeKind !== p.kind) void run('retype', { ref: p.ref, kind: data.pmRetypeKind }, (payload) => { if (payload?.item) openItem(payload.item); }); else render(); return; }
    if (data.pmSaid) { ui.saidOpen = ui.saidOpen === data.pmSaid ? undefined : data.pmSaid; render(); return; }
    if (data.pmStudyOpen) { ui.studyOpen = ui.studyOpen === data.pmStudyOpen ? undefined : data.pmStudyOpen; ui.copied = undefined; render(true); return; }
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
    if (data.pmRetypeLater) { (ui.retypeLater ||= new Set()).add(data.pmRetypeLater); render(true); return; }
    if (data.pmRetypeSolutions) {
      // Requests that came out of a study become solutions of the problem, one after the other.
      const refs = [...root.querySelectorAll('[data-pm-retype-pick]')].filter((box) => box.checked).map((box) => box.dataset.pmRetypePick);
      if (!refs.length) return;
      ui.busy = true; ui.error = ''; ui.notice = '';
      root.querySelectorAll('[data-pm-retype-solutions], [data-pm-retype-pick]').forEach((control) => { control.disabled = true; });
      void (async () => {
        let done = 0;
        try { for (const ref of refs) { await api('retype', { ref, kind: 'feature' }); done += 1; } }
        catch (error) { ui.error = error.message || String(error); }
        finally {
          ui.busy = false;
          if (done) ui.notice = `${plural(done, 'request is', 'requests are')} now ${done === 1 ? 'a solution' : 'solutions'} of this problem: decide on ${done === 1 ? 'it' : 'them'} at its Decide step.`;
          postMessage({ type: 'refresh' });
          await loadWork();
          render(true);
        }
      })();
      return;
    }
    if (data.pmTake) {
      const m = model(), node = m.byRef.get(data.pmTake);
      if (!node) return;
      const kind = ui.wmKinds[data.pmTake] || kindOf(node), workflow = firstFit(kind);
      const done = () => { delete ui.wmKinds[data.pmTake]; ui.notice = `Started as a ${typeLabel(kind).toLowerCase()}${workflow ? ` with the workflow “${workflow.label}”` : ''}: it now follows its steps.`; };
      // A new type restarts the work item at the first step of that type's workflow.
      if (kind !== kindOf(node)) void run('retype', { ref: data.pmTake, kind }, done);
      else if (workflow) setFields(data.pmTake, { workflow: workflow.id }, done);
      return;
    }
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
    if (data.pmPicker) { ui.picker = ui.picker === data.pmPicker && target.classList.contains('pm-wi-val') ? undefined : data.pmPicker; ui.pop = undefined; target.closest('details.pm-menu')?.removeAttribute('open'); render(); return; }
    if (data.pmWhy) { ui.picker = 'why:' + data.pmWhy; render(); root.querySelector('[data-pm-form="why"] textarea')?.focus(); return; }
    if (data.pmPromote) { promote(data.pmPromote); return; }
    if (data.pmDismiss) { setFields(data.pmDismiss, { tracked: false }); return; }
    if (data.pmRetake) { setFields(data.pmRetake, { tracked: null }); return; }
    if (data.pmUnlink) { let link; try { link = JSON.parse(data.pmUnlink); } catch { return; } void run('unlink', link); return; }
    if (data.pmSecFold) { toggleSection(data.pmSecFold); render(); return; }
    if (data.pmSortOpen) { ui.sortOpen = ui.sortOpen === data.pmSortOpen ? undefined : data.pmSortOpen; render(); return; }
    if (data.pmSortAs !== undefined) { const [ref, as] = data.pmSortAs.split('|'); ui.sortAs[ref] = as || undefined; render(); return; }
    if (data.pmSortUse) { const node = model().byRef.get(data.pmSortUse); ui.sortAs[data.pmSortUse] = pmOf(node || {}).sortHint?.as; ui.sortOpen = data.pmSortUse; render(); return; }
    if (data.pmAnswerOpen) { ui.answerOpen = ui.answerOpen === data.pmAnswerOpen ? undefined : data.pmAnswerOpen; render(); return; }
    if (data.pmSortAgent !== undefined) {
      const m = model(), list = items(m, { closed: false, requests: 'waiting' }).filter((p) => p.kind === 'feature_request' && p.row?.waitingOnMe && (p.step?.type === 'decision' || !(p.pm.route || p.problems.length)));
      askAgent({ sort: list.map((p) => ({ ref: p.ref, label: p.node.label })) }, 'page', 'Sent to the chat: the agent suggests what each request is, with why. Nothing changes before you use a suggestion.');
      return;
    }
    if (data.pmAnswerKind) { ui.answerKind = data.pmAnswerKind; render(); return; }
    if (data.pmAnsFix) {
      let fix; try { fix = JSON.parse(data.pmAnsFix); } catch { return; }
      const remove = Array.isArray(fix.remove) ? fix.remove : [];
      const unlinkAll = async () => { for (const link of remove) await api('unlink', link).catch(() => undefined); };
      if (fix.add) void run('link', fix.add, unlinkAll);
      else if (remove.length) void run('unlink', remove[0], async () => { for (const link of remove.slice(1)) await api('unlink', link).catch(() => undefined); });
      return;
    }
    if (data.pmStartStudy) {
      const p = currentItem();
      if (!p) return;
      const name = `${label(TEMPLATES, data.pmStartStudy) || 'Study'} · ${p.node.label}`.slice(0, 300);
      void run('create-discovery', { label: name, problem: p.ref, template: data.pmStartStudy }, (result) => { if (result?.discovery) ui.studyOpen = result.discovery; });
      return;
    }
    if (data.pmMovePart) {
      let move; try { move = JSON.parse(data.pmMovePart); } catch { return; }
      const study = model().byRef.get(move.study), text = String(study?.meta?.discovery?.parts?.[move.part] || '').trim();
      if (!text) return;
      const clear = () => api('set-discovery', { ref: move.study, change: { parts: { [move.part]: null } } }).catch(() => undefined);
      if (move.part === 'problem') void run('describe', { ref: move.problem, description: text }, clear);
      else void run('set-fields', { ref: move.problem, change: { impact: text } }, clear);
      return;
    }
    if (data.pmUseWorkflow) { const p = currentItem(); if (p) switchWorkflow(p, data.pmUseWorkflow); return; }
    if (data.pmStep) { setFields(ui.current, { step: data.pmStep }); return; }
    if (data.pmClose) { setFields(ui.current, { state: 'closed', closure: data.pmClose }); return; }
    if (data.pmSet) { let change; try { change = JSON.parse(data.pmSet); } catch { return; } ui.pop = undefined; setFields(data.pmRef || ui.current, change); return; }
    if (data.pmOpenFold) { ui.folds.add(data.pmOpenFold); if (data.pmThenPicker) ui.picker = data.pmThenPicker; render(); root.querySelector(`[data-pm-fold="${data.pmOpenFold}"]`)?.scrollIntoView?.({ block: 'start' }); return; }
    if (data.pmHypothesisRemove) { const [ref, index] = data.pmHypothesisRemove.split(/:(?=\d+$)/); updateHypotheses(ref, (list) => list.splice(Number(index), 1)); return; }
    if (data.pmEditWorkflow) { if (!settingsMode && openWorkflows) openWorkflows(data.pmEditWorkflow); else editWorkflow(data.pmEditWorkflow); return; }
    if (data.pmDuplicateWorkflow) { editWorkflow(data.pmDuplicateWorkflow, true); return; }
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
    else if (action === 'new-item') { ui.creating = true; if (ui.filters.type.length === 1) ui.createKind = ui.filters.type[0]; render(); root.querySelector('[data-pm-form="create"] input[name="label"]')?.focus(); }
    else if (action === 'cancel-create') { ui.creating = false; ui.createDraft = undefined; ui.dirty = false; render(); }
    else if (action === 'close-picker') { ui.picker = undefined; ui.dirty = false; render(); }
    else if (action === 'reload-workflows') { ui.workflows = undefined; render(); void loadWorkflows(); }
    else if (action === 'ask-agent') {
      const purpose = data.pmPurpose || 'prepare';
      const notices = { why: 'Sent to the chat: the agent proposes it with its source; nothing is saved until you agree.', outcome: 'Sent to the chat: the agent proposes the expected outcome with its sources, and saves it here once you agree in the chat.', summary: 'Sent to the chat: the agent sums up this work item.', decide: 'Sent to the chat: the agent prepares the decision; you decide, in the chat or here.', answers: 'Sent to the chat: the agent drafts the answers; you send them, then record each one on its request.',
        parent: 'Sent to the chat: the agent looks for an existing problem or project first, then proposes one. Nothing is created before your OK in the chat.',
        part: 'Sent to the chat: the agent proposes this solution’s part of the expected outcome; nothing is saved until you agree.',
        impact: 'Sent to the chat: the agent proposes the impact with its sources; nothing is saved until you agree.' };
      askAgent({ ref: ui.current, purpose }, data.pmPlace || 'now', notices[purpose] || 'Sent to the chat: the agent prepares this step, fills what it can and tells you what is left to decide.');
    }
    else if (action === 'cancel-prompt') { ui.prompt = undefined; ui.dirty = false; render(); }
    else if (action === 'copy-prompt') {
      const area = root.querySelector('[data-pm-form="prompt"] textarea');
      if (area) { area.select(); try { void win.navigator.clipboard?.writeText(area.value)?.catch?.(() => undefined); } catch { /* the text stays selected */ } target.textContent = 'Copied'; }
    }
    else if (action === 'reload-work') { ui.work = undefined; render(); void loadWork(); }
    else if (action === 'open-workflows') { if (openWorkflows) openWorkflows(); else { ui.workflowsOpen = true; ui.current = undefined; render(); } }
    else if (action === 'close-workflows') { ui.workflowsOpen = false; leaveEditor(); render(true); }
    else if (action === 'migrate') {
      void run('migrate-priorities', {}, (result) => {
        const sent = (result?.proposed || 0) + (result?.alreadyProposed || 0);
        ui.notice = result?.failed
          ? `${plural(result.failed, 'row could not be proposed', 'rows could not be proposed')}: ${(result.proposals || []).filter((entry) => entry.error).map((entry) => `“${entry.title}”: ${entry.error}`).slice(0, 3).join(' · ')}`
          : sent ? `${plural(sent, 'Priorities row is', 'Priorities rows are')} in the Inbox as work items. Open the Inbox, confirm the type of each, then accept: the row then leaves Priorities and stays a task attached to the item.`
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
    if (data.pmSttPart) {
      const id = data.pmSttPart, on = control.checked;
      saveTemplate(ui.sttId, (current) => { const off = new Set(current.off || []); if (on) off.delete(id); else off.add(id); return { ...current, off: [...off] }; });
      return;
    }
    if (data.pmSheetInclude) { ui.sheetDecisions[data.pmSheetInclude] = { ...(ui.sheetDecisions[data.pmSheetInclude] || {}), include: control.checked }; render(); return; }
    // A row: updates an item you have, is created (as the type chosen), or is not for you.
    if (data.pmSheetMode) {
      const id = data.pmSheetMode, current = ui.sheetDecisions[id] || {};
      const change = (ui.sheetDetail?.pendingPlan?.changes || []).find((candidate) => candidate.id === id) || {};
      const createAs = current.createAs || (current.as && !['link', 'skip'].includes(current.as) ? current.as : !['link', 'skip'].includes(change.suggested) ? change.suggested : change.mine === false ? 'dependency' : 'commitment');
      ui.sheetDecisions[id] = { ...current, as: control.value === 'update' ? 'link' : control.value === 'skip' ? 'skip' : createAs, createAs };
      render(); return;
    }
    if (data.pmSheetType) { ui.sheetDecisions[data.pmSheetType] = { ...(ui.sheetDecisions[data.pmSheetType] || {}), as: control.value, createAs: control.value }; render(); return; }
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
    if (data.pmTdZone) { tdMove(data.pmTdZone, control.value); return; }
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
    if (data.pmDueDate !== undefined) { ui.pop = undefined; setFields(ui.current, { due: control.value || null }); return; }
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
    if (kind === 'wf-step') {
      const workflow = workflowOf(form.dataset.pmWf), node = workflow && (workflow.nodes || []).find((candidate) => candidate.id === form.dataset.pmNode);
      if (!workflow || !node) return;
      const settings = wfSettingsOf(workflow), previous = settings.steps?.[node.id] || {};
      const kept = new Set(new win.FormData(form).getAll('crit').map(String));
      const allCriteria = [...(node.criteria || []).map((criterion) => criterion.label), ...(previous.criteriaOff || [])];
      const step = { label: String(values.label || '').trim(), description: String(values.description || '').trim(), agentInstructions: String(values.agentInstructions || '').trim(),
        ...(values.actor ? { actor: values.actor } : {}), ...(values.template ? { template: values.template } : {}), criteriaOff: [...new Set(allCriteria.filter((labelOf) => !kept.has(labelOf)))] };
      settings.steps = { ...(settings.steps || {}), [node.id]: step };
      ui.dirty = false;
      void saveWfSettings(workflow.id, settings, 'Saved as your settings on top of the workflow.').then(() => { ui.wfcSel = undefined; render(true); });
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
      const definition = { kind: values.kind || ui.createKind, label: values.label, description: values.description, workflow: values.workflow, requester: values.requester, product: values.product, due: values.due, severity: values.severity };
      for (const key of Object.keys(definition)) if (!definition[key]) delete definition[key];
      void run('create-item', definition, (payload) => { ui.creating = false; ui.createDraft = undefined; if (payload?.item) openItem(payload.item); });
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
    } else if (kind === 'outcome') {
      // One indicator per line: indicator | today | target | when. The older single-indicator fields are cleared.
      const indicators = String(values.indicators || '').split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 20).map((line) => {
        const [name, baseline, target, measureAt] = line.split('|').map((part) => part.trim());
        return { label: name, ...(baseline ? { baseline } : {}), ...(target ? { target } : {}), ...(measureAt ? { measureAt } : {}) };
      }).filter((indicator) => indicator.label);
      const previous = indicatorsOf(currentItem()?.pm.outcome);
      for (const indicator of indicators) { const same = previous.find((before) => before.label === indicator.label); if (same?.measured) indicator.measured = same.measured; }
      if (indicators[0] && values.kpi) indicators[0].kpi = values.kpi;
      const guardrails = String(values.guardrails || '').split('\n').map((line) => line.trim()).filter(Boolean);
      setFields(ui.current, { outcome: { summary: String(values.summary || '').trim() || null, indicators: indicators.length ? indicators : null, guardrails: guardrails.length ? guardrails : null, label: null, kpi: null, baseline: null, target: null, measureAt: null } }, () => { ui.picker = undefined; });
    } else if (kind === 'describe') {
      void run('describe', { ref: ui.current, description: String(values.description || '') }, () => { ui.picker = undefined; });
    } else if (kind === 'why') {
      setFields(form.dataset.pmRef, { why: String(values.why || '').trim() || null }, () => { ui.picker = undefined; });
    } else if (kind === 'sort') {
      const ref = form.dataset.pmRef, as = form.dataset.pmAs, m = model(), node = m.byRef.get(ref);
      if (!node) return;
      const p = itemInfo(m, node);
      const routed = (route) => { const step = routeStep(p, route); return { route, ...(step ? { step } : {}), sortHint: null }; };
      const done = (text) => { delete ui.sortAs[ref]; ui.sortOpen = undefined; ui.notice = text; };
      if (as === 'problem') {
        if (!values.target) return;
        void run('link', { source: ref, target: values.target, type: 'informs' }, async () => { await api('set-fields', { ref, change: routed('problem') }); done(`“${node.label}” is now one of the requests of “${m.byRef.get(values.target)?.label || 'the problem'}”: it is answered when the problem decides.`); });
      } else if (as === 'solution') {
        const answers = String(values.answers || ''), existing = values.solution && values.solution !== '@new' ? String(values.solution) : '';
        const after = async () => {
          if (existing && answers) await api('link', { source: existing, target: answers, type: 'addresses' }).catch(() => undefined);
          await api('set-fields', { ref, change: routed('small_change') });
          done(`A solution implements “${node.label}”; the request waits for it and comes back in Answers due once it is delivered.`);
        };
        if (existing) void run('link', { source: existing, target: ref, type: 'implements' }, after);
        else void run('create-item', { kind: 'feature', label: node.label, description: String(node.meta?.description || ''), workflow: 'solution', relations: [{ type: 'implements', target: ref }, ...(answers ? [{ type: 'addresses', target: answers }] : [])] }, after);
      } else if (as === 'bug' || as === 'commitment') {
        void run('retype', { ref, kind: as }, (payload) => { if (ui.current === ref && payload?.item) openItem(payload.item); done(`“${node.label}” is now a ${as}, with its words and who asked; it follows the ${as === 'bug' ? 'Bug' : 'Commitment'} workflow.`); });
      } else if (as === 'refused' || as === 'transferred') {
        void run('set-fields', { ref, change: routed(as) }, () => done(`“${node.label}” is ${as === 'refused' ? 'refused' : 'transferred'}: it is in Answers due, the agent can draft the answer.`));
      }
    } else if (kind === 'impact') {
      setFields(ui.current, { impact: String(values.impact || '').trim() || null }, () => { ui.picker = undefined; });
    } else if (kind === 'answer-new') {
      const p = currentItem(), what = form.dataset.pmKind === 'commitment' ? 'commitment' : 'problem', name = String(values.label || '').trim();
      if (!p || !name) return;
      const outcome = String(values.outcome || '').trim();
      const definition = { kind: what, label: name, description: String(values.description || '').trim(), links: [{ source: p.ref, target: '@new', type: 'addresses' }],
        ...(what === 'commitment' && values.requester ? { requester: values.requester } : {}), ...(what === 'commitment' && values.due ? { due: values.due } : {}) };
      void run('create-item', definition, async (payload) => {
        if (what === 'problem' && outcome && payload?.item) await api('set-fields', { ref: payload.item, change: { outcome: { summary: outcome } } }).catch(() => undefined);
        ui.picker = undefined; ui.answerKind = undefined;
        ui.notice = `${what === 'problem' ? 'Problem' : 'Commitment'} “${name}” created: this solution addresses it.`;
      });
    } else if (kind === 'hypothesis') {
      const statement = String(values.statement || '').trim();
      if (statement) updateHypotheses(form.dataset.pmRef, (list) => list.push({ statement, status: 'open' }));
    } else if (kind === 'discovery') {
      const p = currentItem();
      if (p && String(values.label || '').trim()) void run('create-discovery', { label: values.label, problem: p.ref, template: values.template || 'discovery' }, (result) => { ui.picker = undefined; if (result?.discovery) ui.studyOpen = result.discovery; });
    } else if (kind === 'study-part') {
      const ref = form.dataset.pmRef, part = form.dataset.pmPart;
      if (!ref || !part) return;
      void run('set-discovery', { ref, change: { parts: { [part]: String(values.text || '').trim() || null } } }, () => { ui.picker = undefined; ui.studyOpen = ref; });
    } else if (kind === 'add-solution') {
      const p = currentItem(), name = String(values.label || '').trim();
      if (!p || !name) return;
      void run('create-item', { kind: 'feature', label: name, description: String(values.description || '').trim(), workflow: 'solution', relations: [{ type: 'addresses', target: p.ref }] }, () => { ui.picker = undefined; ui.notice = `Solution added to “${p.node.label}”.`; });
    } else if (kind === 'decide') {
      const p = currentItem();
      if (!p) return;
      const choices = [...form.querySelectorAll('tr[data-pm-dec]')].map((row) => ({ ref: row.dataset.pmDec, choice: row.querySelector('[name="choice"]')?.value || '', quarter: row.querySelector('[name="quarter"]')?.value || '', level: row.querySelector('[name="level"]')?.value || '' })).filter((entry) => entry.choice);
      if (!choices.length) { ui.error = 'Choose go, study first, later or drop for at least one solution.'; ui.dirty = false; render(true); return; }
      void run('decide', { ref: p.ref, choices, reason: String(values.reason || '') }, (result) => {
        const count = (choice) => choices.filter((entry) => entry.choice === choice).length;
        const parts = [['go', 'go'], ['study', 'study first'], ['later', 'later'], ['drop', 'dropped']].map(([id, text]) => count(id) ? `${count(id)} ${text}` : '').filter(Boolean).join(', ');
        const people = (result?.requesters || []).length;
        ui.notice = `Decision recorded: ${parts}. The problem now waits for its solutions.${people ? ` ${plural(people, 'person waits', 'people wait')} for an answer: the agent can draft it from the Requests.` : ''}`;
      });
    } else if (kind === 'link' && values.node) {
      const m = model(), node = m.byId.get(values.node), source = node && refOf(node);
      if (!source) return;
      const picked = form.dataset.pmKind;
      const item = currentItem(), pickedKind = kindOf(node);
      const link = picked === 'evidence' ? { source, target: ui.current, type: 'informs' }
        : picked === 'requester' ? { source: ui.current, target: source, type: item?.kind === 'bug' ? 'reported_by' : 'requested_by' }
        : picked === 'context' ? { source: ui.current, target: source, type: pickedKind === 'product' ? 'scoped_to' : pickedKind === 'problem' ? (item?.kind === 'feature' ? 'addresses' : 'informs') : item?.kind === 'commitment' ? 'contributes_to' : 'related_to' }
        : picked === 'answers' ? { source: ui.current, target: source, type: 'addresses' }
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
    /** Settings: show the workflow list, or open one in the editor. */
    openWorkflow(id) {
      ui.section = 'workflows';
      if (id) { ui.wfcId = id; ui.wfcSel = undefined; ui.graphEdit = false; }
      render(true);
      root.scrollIntoView?.({ block: 'start' });
    },
    render() { if (mounted) render(); },
    /** Tasks: the step a work item is at, once the workflows are read (undefined before). */
    stepOf(pm) {
      const workflow = pm && typeof pm === 'object' && pm.workflow ? workflowOf(pm.workflow) : undefined;
      if (!workflow || pm.closure) return undefined;
      return nodeAt(workflow, pm.step)?.label;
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
    /** Settings: the workflows, or the study templates. */
    showSection(section) { const next = section === 'studies' ? 'studies' : 'workflows'; if (next !== ui.section) { ui.notice = ''; ui.error = ''; } ui.section = next; if (mounted) render(true); },
    /** Open a work item's page (from Today). */
    open(ref) { openItem(ref); render(true); root.querySelector('.pm-page')?.scrollTo?.(0, 0); },
    /** Open a shared sheet with its updates to review (from the Inbox). */
    openSheet(id) { ui.view = 'sheets'; ui.sheetId = id; ui.current = undefined; ui.picker = undefined; ui.prompt = undefined; ui.sheetSettings = undefined; ui.sheetDetail = undefined; render(true); root.querySelector('.pm-page')?.scrollTo?.(0, 0); void loadSheets(); },
    /** Show one of the views (from Today). */
    showView(view) { if (VIEWS.some(([id]) => id === view)) { ui.view = view; ui.current = undefined; ui.prompt = undefined; render(true); } },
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
