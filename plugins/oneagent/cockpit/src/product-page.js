/**
 * Product page: problems, the workflow each one follows, the roadmap, the
 * incoming requests, the discoveries and the workflow templates. It reads the
 * memory graph already in the cockpit state, loads the workflow templates
 * through productRequest messages and writes through them too. Stringified
 * into the cockpit webview: keep it self-contained (no imports, no closures).
 */
function createProductPage({ document, postMessage, getState, refOf, openNode, icons }) {
  const root = document.querySelector('#product'), win = document.defaultView;
  const STATES = [['to_qualify', 'To qualify', 'neutral'], ['qualifying', 'Qualifying', 'warning'], ['discovery', 'Discovery', 'info'], ['defined', 'Defined', 'secondary'], ['solution_design', 'Solution design', 'secondary'], ['delivery', 'Delivery', 'secondary'], ['measuring', 'Measuring', 'positive'], ['closed', 'Closed', 'quiet']];
  const STEP_STATES = STATES.filter(([id]) => id !== 'to_qualify' && id !== 'closed');
  const CLOSURES = [['solved', 'Solved'], ['refused', 'Refused'], ['merged', 'Merged'], ['on_hold', 'On hold'], ['transferred', 'Transferred']];
  const LEVELS = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['very_high', 'Very high']];
  const HORIZONS = [['now', 'Now'], ['next', 'Next'], ['later', 'Later']];
  const ANSWERS = [['waiting', 'Awaiting answer', 'warning'], ['attached', 'Attached', 'info'], ['as_asked', 'Answered · as asked', 'positive'], ['alternative', 'Answered · differently', 'positive'], ['refused', 'Refused', 'negative'], ['transferred', 'Transferred', 'neutral']];
  const PHASES = [['framing', 'Framing'], ['planning', 'Planning'], ['collecting', 'Collecting'], ['synthesizing', 'Synthesizing'], ['concluded', 'Concluded']];
  const ACTORS = [['you', 'You'], ['agent', 'Agent proposes, you validate'], ['oneagent', 'OneAgent'], ['wait', 'Wait'], ['external', 'BMAD repository']];
  const ACTOR_ICONS = { you: 'user', agent: 'sparkles', oneagent: 'settings', wait: 'time', external: 'external-link' };
  // Same ids and meaning as PM_CHECKS in packages/shared/src/pm-workflows.ts.
  const CHECKS = [
    ['statement', 'Problem statement and context written', (s) => Boolean(String(s.description || '').trim())],
    ['evidence', 'At least two pieces of evidence', (s) => s.evidenceCount >= 2],
    ['discovery_linked', 'A discovery addresses the problem', (s) => s.discoveries.length > 0],
    ['discovery_concluded', 'The discovery is concluded', (s) => s.discoveries.some((d) => d.phase === 'concluded')],
    ['outcome_indicator', 'Outcome indicator', (s) => Boolean(s.pm.outcome?.label)],
    ['outcome_target', 'Baseline and target', (s) => Boolean(s.pm.outcome?.baseline && s.pm.outcome?.target)],
    ['outcome_guardrails', 'Guardrails', (s) => Boolean(s.pm.outcome?.guardrails?.length)],
    ['outcome_measure_at', 'Measurement dates', (s) => Boolean(s.pm.outcome?.measureAt)],
    ['value_effort', 'Value and effort assessed', (s) => Boolean(s.pm.value && s.pm.effort)],
    ['horizon', 'Placed on the roadmap (now, next or later)', (s) => Boolean(s.pm.horizon)],
    ['solution_linked', 'A chosen solution addresses the problem', (s) => s.solutionCount > 0]
  ];
  // What a concluded discovery means for the problem; the user still decides.
  const DISCOVERY_NEXT = {
    validated: ['The discovery validated the problem. Define the statement and the expected outcome next.', 'next'],
    pivoted: ['The problem is not the one we thought. Reframe the statement, then qualify it again.', 'first'],
    invalidated: ['The discovery found no real problem. Close it as refused and tell the requesters why.', 'refused'],
    inconclusive: ['The discovery is inconclusive: keep collecting before moving on.', ''],
    cancelled: ['The discovery was cancelled. Put the problem on hold, or start another discovery.', 'on_hold']
  };
  const EVIDENCE_KINDS = new Set(['insight', 'feature_request', 'capture', 'decision', 'question', 'risk', 'concept']);
  const SOLUTION_KINDS = new Set(['feature', 'project', 'initiative']);
  const ENGAGEMENT_KINDS = new Set(['feature', 'project', 'initiative', 'feature_request']);
  const KIND_LABELS = { insight: 'Insight', feature_request: 'Request', capture: 'Capture', decision: 'Decision', question: 'Question', risk: 'Risk', concept: 'Concept', feature: 'Solution', project: 'Project', initiative: 'Initiative', discovery: 'Discovery', kpi: 'KPI', problem: 'Problem' };
  const STALE_DAYS = 90;
  const ui = { tab: 'problems', view: 'list', current: undefined, detailTab: 'summary', search: '', showClosed: false, requestFilter: 'waiting', creating: false, picker: undefined, dirty: false, busy: false, error: '', workflows: undefined, workflowsError: '', editing: undefined, draft: undefined };
  const pending = new Map();
  let mounted = false, queued = false;

  const label = (list, value) => (list.find(([id]) => id === value) || [])[1] || '';
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (name) => icons[name] || '';
  const sticker = (text, variant = 'neutral') => `<span class="vp-sticker vp-sticker--small vp-sticker--${variant}">${esc(text)}</span>`;
  const btn = (text, variant, attrs = '') => `<button type="button" class="vp-button vp-button--small${variant ? ' vp-button--' + variant : ''}" ${attrs}>${esc(text)}</button>`;
  const chip = (text, pressed, attrs = '') => `<button type="button" class="vp-chip vp-chip--small" aria-pressed="${pressed ? 'true' : 'false'}" ${attrs}>${esc(text)}</button>`;
  const select = (attrs, options, value, empty) => `<select ${attrs}>${empty !== undefined ? `<option value="">${esc(empty)}</option>` : ''}${options.map(([id, text]) => `<option value="${esc(id)}"${id === value ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select>`;
  const agent = (text, actions = '') => `<div class="pm-agent"><span class="pm-agent-who">${icon('sparkles')} Agent</span><div>${text}</div>${actions ? `<div class="pm-row">${actions}</div>` : ''}</div>`;
  const day = (iso) => { const d = iso ? new Date(iso) : undefined; return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
  const ageDays = (iso) => { const t = iso ? Date.parse(iso) : NaN; return Number.isNaN(t) ? undefined : Math.floor((Date.now() - t) / 86400000); };
  const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
  const kindOf = (node) => node?.meta?.kind || node?.type;
  const pmOf = (node) => (node?.meta?.pm && typeof node.meta.pm === 'object') ? node.meta.pm : {};
  const workflowList = () => Array.isArray(ui.workflows) ? ui.workflows : [];
  const workflowOf = (id) => workflowList().find((workflow) => workflow.id === id);

  function model() {
    const graph = getState()?.graph || {};
    const nodes = Array.isArray(graph.nodes) ? graph.nodes : [], edges = Array.isArray(graph.edges) ? graph.edges : [];
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const links = new Map();
    for (const edge of edges) {
      const source = byId.get(edge.source), target = byId.get(edge.target);
      if (!source || !target) continue;
      if (!links.has(source.id)) links.set(source.id, []);
      if (!links.has(target.id)) links.set(target.id, []);
      links.get(source.id).push({ node: target, predicate: edge.predicate || edge.label, out: true });
      links.get(target.id).push({ node: source, predicate: edge.predicate || edge.label, out: false });
    }
    const around = (node) => links.get(node.id) || [];
    const ofKind = (kind) => nodes.filter((node) => kindOf(node) === kind);
    return { nodes, byId, around, ofKind };
  }

  function requestersOf(m, request) {
    return m.around(request).filter((link) => kindOf(link.node) === 'person' && ['requested_by', 'reported_by'].includes(link.predicate)).map((link) => link.node);
  }

  function problemInfo(m, node) {
    const around = m.around(node), pm = pmOf(node);
    const unique = (list) => [...new Map(list.map((item) => [item.id, item])).values()];
    const evidence = unique(around.filter((link) => EVIDENCE_KINDS.has(kindOf(link.node))).map((link) => link.node));
    const requests = evidence.filter((item) => kindOf(item) === 'feature_request');
    const requesters = unique([...requests.flatMap((request) => requestersOf(m, request)), ...around.filter((link) => kindOf(link.node) === 'person' && ['requested_by', 'reported_by'].includes(link.predicate)).map((link) => link.node)]);
    const solutions = unique(around.filter((link) => SOLUTION_KINDS.has(kindOf(link.node))).map((link) => link.node));
    const discoveries = unique(around.filter((link) => kindOf(link.node) === 'discovery').map((link) => link.node));
    const products = unique(around.filter((link) => kindOf(link.node) === 'product').map((link) => link.node));
    // The last signal is the newest evidence; the problem's own date only when it has none.
    const dates = evidence.map((item) => item.meta?.createdAt).filter(Boolean).sort();
    if (!dates.length && node.meta?.createdAt) dates.push(node.meta.createdAt);
    const workflow = pm.workflow ? workflowOf(pm.workflow) : undefined;
    const stepIndex = workflow ? Math.max(0, workflow.steps.findIndex((step) => step.id === pm.step)) : -1;
    return { node, ref: refOf(node), pm, state: pm.state || 'to_qualify', evidence, requests, requesters, solutions, discoveries, products, last: dates[dates.length - 1], workflow, stepIndex, step: workflow ? workflow.steps[stepIndex] : undefined };
  }

  function criteriaOf(p) {
    const s = { description: p.node.meta?.description, pm: p.pm, evidenceCount: p.evidence.length, solutionCount: p.solutions.length, discoveries: p.discoveries.map((d) => d.meta?.discovery || { phase: 'framing' }) };
    return (p.step?.criteria || []).map((criterion) => {
      const check = CHECKS.find(([id]) => id === criterion.check);
      return { label: criterion.label || (check && check[1]) || '', met: check ? check[2](s) : null };
    });
  }

  function problems(m) {
    const query = ui.search.trim().toLowerCase();
    return m.ofKind('problem').map((node) => problemInfo(m, node))
      .filter((p) => ui.showClosed || p.state !== 'closed')
      .filter((p) => !query || [p.node.label, p.node.meta?.description, p.pm.why].join(' ').toLowerCase().includes(query))
      .sort((a, b) => STATES.findIndex(([id]) => id === a.state) - STATES.findIndex(([id]) => id === b.state) || String(b.last || '').localeCompare(String(a.last || '')));
  }

  /** The discovery a problem in discovery follows: one still running, else a concluded one with an outcome. */
  function discoveryOf(p) {
    const list = p.discoveries.map((node) => ({ node, meta: node.meta?.discovery || { phase: 'framing' } }));
    return list.find((d) => d.meta.phase !== 'concluded') || list.find((d) => d.meta.outcome) || list[0];
  }

  function stateSticker(p) {
    const state = typeof p === 'string' ? p : p.state;
    const variant = (STATES.find(([id]) => id === state) || [])[2] || 'neutral';
    if (typeof p !== 'string' && state === 'discovery') {
      const d = discoveryOf(p);
      if (d) return sticker(`Discovery · ${label(PHASES, d.meta.phase) || 'Framing'}`, variant);
    }
    return sticker(label(STATES, state) || 'To qualify', variant);
  }
  const stepCaption = (p) => p.workflow ? `${p.workflow.label} · ${p.step.label} (${p.stepIndex + 1}/${p.workflow.steps.length})` : (p.pm.workflow ? `Unknown workflow ${p.pm.workflow}` : 'No workflow yet');
  const productStickers = (p) => p.products.map((product) => sticker(product.label, 'quiet')).join('');
  const stale = (iso) => { const age = ageDays(iso); return age !== undefined && age > STALE_DAYS ? sticker(`No signal for ${Math.round(age / 30)} months`, 'warning') : ''; };
  const proofLine = (p) => [plural(p.evidence.length, 'piece of evidence', 'pieces of evidence'), p.requesters.length ? plural(p.requesters.length, 'requester', 'requesters') : '', p.last ? `last signal ${day(p.last)}` : ''].filter(Boolean).join(' · ');
  const head = (title, sub, tools = '') => `<header class="pm-head"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}${tools}</header>`;
  const tabs = () => `<div class="vp-tabs pm-tabs"><div class="vp-tabs__list" role="tablist">${[['problems', 'Problems'], ['roadmap', 'Roadmap'], ['requests', 'Requests'], ['discoveries', 'Discoveries'], ['workflows', 'Workflows']].map(([id, text]) => `<button type="button" class="vp-tabs__trigger" role="tab" data-pm-tab="${id}" ${ui.tab === id && !ui.current ? 'data-selected aria-selected="true"' : 'aria-selected="false"'}>${text}</button>`).join('')}</div></div>`;

  /** The workflow as a flow of steps; the current step is highlighted, the ones before it are done. */
  function flow(workflow, current = -1) {
    const steps = workflow?.steps || [];
    return `<ol class="pm-flow" aria-label="${esc(workflow?.label || 'Workflow')}">${steps.map((step, index) => `<li class="pm-flow-node pm-actor-${esc(step.actor)}${index === current ? ' pm-flow-current' : ''}${current >= 0 && index < current ? ' pm-flow-done' : ''}"${index === current ? ' aria-current="step"' : ''}>
      <span class="pm-flow-ico">${icon(current >= 0 && index < current ? 'check-circle' : ACTOR_ICONS[step.actor])}</span><span class="pm-flow-txt"><span class="pm-flow-t">${esc(step.label || 'Untitled step')}</span><span class="pm-flow-o">${esc(label(STEP_STATES, step.state))} · ${esc(label(ACTORS, step.actor))}</span></span></li>`).join('')}
      <li class="pm-flow-node pm-flow-end"><span class="pm-flow-ico">${icon('check-circle')}</span><span class="pm-flow-txt"><span class="pm-flow-t">Close</span><span class="pm-flow-o">Inform the requesters</span></span></li></ol>`;
  }

  function problemsScreen(m) {
    const list = problems(m);
    const total = m.ofKind('problem').length;
    const views = [['list', 'List'], ['board', 'Board'], ['matrix', 'Matrix']].map(([id, text]) => chip(text, ui.view === id, `data-pm-view="${id}"`)).join('');
    const tools = `<div class="pm-row">${views}${chip('Closed', ui.showClosed, 'data-pm-toggle="closed"')}${btn('New problem', '', 'data-pm-action="new-problem"')}</div>
      <div class="pm-row"><div class="vp-input-container pm-grow"><input class="vp-input vp-input--small" type="search" data-pm-search placeholder="Search problems…" aria-label="Search problems" value="${esc(ui.search)}"></div></div>`;
    let content;
    if (!total) content = agent('No problem yet. Create the first one here, or ask the agent to group your insights and requests: it creates a problem only when something in your perimeter needs a choice.');
    else if (!list.length) content = `<p class="pm-quiet">No problem matches.</p>`;
    else if (ui.view === 'board') content = `<div class="pm-board">${STATES.filter(([id]) => ui.showClosed || id !== 'closed').map(([id, text]) => { const items = list.filter((p) => p.state === id); return `<section class="pm-col"><header><span>${text}</span><span>${items.length}</span></header>${items.map((p) => `<article class="pm-card pm-click" data-pm-open="${esc(p.ref)}"><h3>${esc(p.node.label)}</h3><span class="pm-caption">${esc(stepCaption(p))}</span><span class="pm-caption">${esc(proofLine(p))}</span>${p.pm.outcome?.label ? '' : `<div class="pm-row">${sticker('Outcome to define', 'warning')}</div>`}</article>`).join('') || '<span class="pm-caption">—</span>'}</section>`; }).join('')}</div>`;
    else if (ui.view === 'matrix') {
      const placed = list.filter((p) => p.pm.value && p.pm.effort), unplaced = list.filter((p) => !(p.pm.value && p.pm.effort));
      const position = (level) => [12, 37, 63, 88][LEVELS.findIndex(([id]) => id === level)];
      content = `<div class="pm-axis"><span>↑ Value</span><span>Effort →</span></div><div class="pm-matrix">
        <span class="pm-q" style="left:8px;top:6px">Quick wins</span><span class="pm-q" style="right:8px;top:6px">Big bets</span><span class="pm-q" style="left:8px;bottom:6px">Fill-ins</span><span class="pm-q" style="right:8px;bottom:6px">Avoid</span>
        ${placed.map((p, index) => `<button type="button" class="pm-dot" data-pm-open="${esc(p.ref)}" title="${esc(p.node.label)}" style="left:${position(p.pm.effort)}%;top:${100 - position(p.pm.value) + (index % 3) * 4}%;--s:${Math.min(28, 10 + p.evidence.length * 2)}px"><i></i><span>${esc(p.node.label)}</span></button>`).join('')}
      </div><span class="pm-caption">Dot size: amount of evidence. Set value and effort in the problem.</span>
      ${unplaced.length ? `<p class="pm-group">To assess · ${unplaced.length}</p>${unplaced.map((p) => `<button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(p.ref)}">${esc(p.node.label)}</button>`).join('')}` : ''}`;
    } else {
      content = `<table class="pm-table pm-wide"><thead><tr><th>Problem</th><th>State</th><th>Workflow step</th><th>Evidence</th><th>Last signal</th><th>Value</th><th>Effort</th><th>Outcome</th></tr></thead><tbody>${list.map((p) => `<tr class="pm-click" data-pm-open="${esc(p.ref)}"><td><button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(p.ref)}">${esc(p.node.label)}</button><div class="pm-caption">${esc(p.products.map((x) => x.label).join(' · '))}${p.solutions.length ? ` · solutions: ${esc(p.solutions.map((x) => x.label).join(', '))}` : ''}</div></td><td>${stateSticker(p)}</td><td class="pm-caption">${p.workflow ? `${esc(p.step.label)} · ${p.stepIndex + 1}/${p.workflow.steps.length}` : sticker('Choose a workflow', 'warning')}</td><td>${p.evidence.length}${p.requesters.length ? ` · ${p.requesters.length} req.` : ''}</td><td>${day(p.last)} ${stale(p.last)}</td><td>${esc(label(LEVELS, p.pm.value) || '—')}</td><td>${esc(label(LEVELS, p.pm.effort) || '—')}</td><td>${p.pm.outcome?.label ? esc(p.pm.outcome.label) : sticker('To define', 'warning')}</td></tr>`).join('')}</tbody></table>
      <div class="pm-narrow">${list.map((p) => `<article class="pm-card pm-click" data-pm-open="${esc(p.ref)}"><div class="pm-row">${stateSticker(p)}${productStickers(p)}${stale(p.last)}</div><h3>${esc(p.node.label)}</h3><span class="pm-caption">${esc(stepCaption(p))}</span><span class="pm-caption">${esc(proofLine(p))}</span><span class="pm-caption">Value ${esc((label(LEVELS, p.pm.value) || 'to assess').toLowerCase())} · effort ${esc((label(LEVELS, p.pm.effort) || 'to assess').toLowerCase())} · outcome: ${esc(p.pm.outcome?.label || 'to define')}</span></article>`).join('')}</div>`;
    }
    const withoutWorkflow = list.filter((p) => !p.pm.workflow && p.state !== 'closed').length;
    const note = total ? agent(`${plural(total, 'problem', 'problems')}${withoutWorkflow ? `; ${withoutWorkflow} without a workflow yet` : ''}. Commitments taken for other teams and bugs do not need a problem: they keep their “why” and appear on the roadmap.`) : '';
    return head('Problems', 'The problems you own, to qualify and prioritize', tools) + `<div class="pm-body">${ui.creating ? createForm() : ''}${note}${content}</div>`;
  }

  function createForm() {
    const choices = workflowList().map((workflow) => [workflow.id, workflow.label]);
    return `<form class="pm-card pm-form" data-pm-form="create"><span class="pm-label">New problem</span>
      <label class="pm-field"><span>Problem statement</span><div class="vp-input-container"><input class="vp-input vp-input--small" name="label" required maxlength="300" placeholder="e.g. Orders are lost when the preparation zone saturates"></div></label>
      <label class="pm-field"><span>Context (who, when, what it costs)</span><textarea class="vp-textarea" name="description" rows="3"></textarea></label>
      ${choices.length ? `<label class="pm-field"><span>Workflow</span>${select('name="workflow"', choices, undefined, 'Choose while qualifying')}</label>` : ''}
      <div class="pm-row">${btn('Create', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="cancel-create"')}</div></form>`;
  }

  function nodeLine(node, extra = '') {
    const kind = kindOf(node), when = node.meta?.createdAt;
    const caption = [KIND_LABELS[kind] || kind, node.meta?.contentType && kind === 'capture' ? node.meta.contentType.replace(/_/g, ' ') : '', day(when)].filter(Boolean).join(' · ');
    return `<div class="pm-line"><button type="button" class="vp-link vp-link--small pm-left" data-pm-node="${esc(node.id)}">${esc(node.label)}</button><span class="pm-caption">${esc(caption)}</span>${extra}</div>`;
  }

  function picker(kind, p) {
    const m = model();
    // Captures attach through their own entities (curation), not graph relations.
    const kinds = kind === 'evidence' ? ['insight', 'feature_request', 'decision', 'question', 'risk'] : kind === 'solution' ? ['feature', 'project', 'initiative'] : ['discovery'];
    const linked = new Set([...p.evidence, ...p.solutions, ...p.discoveries].map((node) => node.id));
    const options = m.nodes.filter((node) => kinds.includes(kindOf(node)) && !linked.has(node.id))
      .sort((a, b) => String(b.meta?.createdAt || '').localeCompare(String(a.meta?.createdAt || '')))
      .map((node) => [node.id, `${KIND_LABELS[kindOf(node)] || kindOf(node)} · ${node.label}`]);
    if (!options.length) return `<p class="pm-caption">Nothing to link: ${kind === 'evidence' ? 'no free insight or request' : kind === 'solution' ? 'no solution or project' : 'no discovery'}.</p>`;
    return `<form class="pm-row" data-pm-form="link" data-pm-kind="${kind}">${select('name="node" class="pm-grow" aria-label="Item to link"', options, undefined)}${btn('Link', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</form>`;
  }

  function workflowChooser() {
    if (ui.workflows === undefined) return `<p class="pm-caption">${ui.workflowsError ? esc(ui.workflowsError) : 'Loading workflows…'}</p>`;
    return `<div class="pm-card"><span class="pm-label">Choose the workflow</span>
      <span class="pm-caption">Pick it while qualifying: the agent then knows which steps follow, for example whether a discovery comes first.</span>
      <div class="pm-grid2">${workflowList().map((workflow) => `<article class="pm-card pm-choice"><h3>${esc(workflow.label)}</h3>${workflow.whenToUse ? `<span class="pm-caption">When: ${esc(workflow.whenToUse)}</span>` : ''}<span class="pm-caption">${esc(workflow.steps.map((step) => step.label).join(' → '))}</span><div class="pm-row">${btn('Use this workflow', 'secondary', `data-pm-use-workflow="${esc(workflow.id)}"`)}</div></article>`).join('')}</div></div>`;
  }

  function workflowCard(p) {
    if (!p.pm.workflow) return workflowChooser();
    if (!p.workflow) return ui.workflows === undefined ? `<p class="pm-caption">Loading workflows…</p>` : `<div class="pm-card"><span class="pm-label">Workflow</span><span class="pm-quiet">This problem follows ${esc(p.pm.workflow)}, which no longer exists.</span><div class="pm-row">${select('data-pm-switch-workflow aria-label="Switch workflow"', workflowList().map((w) => [w.id, w.label]), undefined, 'Switch to…')}</div></div>`;
    const steps = p.workflow.steps, step = p.step, next = steps[p.stepIndex + 1], previous = steps[p.stepIndex - 1];
    const criteria = criteriaOf(p);
    const missing = criteria.filter((criterion) => criterion.met === false).length;
    const closed = p.state === 'closed';
    let discoveryNote = '';
    if (!closed && step.state === 'discovery') {
      const d = discoveryOf(p);
      if (!d) discoveryNote = agent('No discovery addresses this problem yet. Link one from the Discovery tab, or ask the agent to frame one.', btn('Link a discovery', 'secondary', 'data-pm-detail="discovery"'));
      else if (d.meta.phase === 'concluded' && DISCOVERY_NEXT[d.meta.outcome]) {
        const [text, move] = DISCOVERY_NEXT[d.meta.outcome];
        const action = move === 'next' && next ? btn(`Move to ${next.label}`, '', `data-pm-step="${esc(next.id)}"`)
          : move === 'first' ? btn(`Back to ${steps[0].label}`, '', `data-pm-step="${esc(steps[0].id)}"`)
          : move === 'refused' || move === 'on_hold' ? btn(move === 'refused' ? 'Close as refused' : 'Put on hold', '', `data-pm-close="${move}"`) : '';
        discoveryNote = agent(`${esc(d.node.label)}: ${esc(d.meta.outcome)}. ${esc(text)}`, action);
      } else discoveryNote = `<span class="pm-caption">The state follows ${esc(d.node.label)}: ${esc(label(PHASES, d.meta.phase) || 'Framing')}.</span>`;
    }
    const moves = closed
      ? btn(`Reopen at ${step.label}`, 'secondary', `data-pm-step="${esc(step.id)}"`)
      : `${next ? btn(`Move to ${next.label}`, missing ? 'secondary' : '', `data-pm-step="${esc(next.id)}"`) : btn('Close as solved', '', 'data-pm-close="solved"')}${previous ? btn(`Back to ${previous.label}`, 'tertiary', `data-pm-step="${esc(previous.id)}"`) : ''}`;
    const others = workflowList().filter((w) => w.id !== p.workflow.id).map((w) => [w.id, w.label]);
    return `<div class="pm-card pm-step"><div class="pm-row"><span class="pm-label pm-grow">${esc(p.workflow.label)} · step ${p.stepIndex + 1} of ${steps.length}</span>${others.length ? select('data-pm-switch-workflow aria-label="Switch workflow"', others, undefined, 'Switch workflow…') : ''}</div>
      <ol class="pm-steps">${steps.map((s, index) => `<li class="${index < p.stepIndex ? 'pm-done' : index === p.stepIndex ? 'pm-now' : ''}"${index === p.stepIndex ? ' aria-current="step"' : ''}>${esc(s.label)}</li>`).join('')}</ol>
      <h3>${esc(step.label)}</h3>
      <span class="pm-caption">${esc(label(ACTORS, step.actor))} · state ${esc(label(STATES, step.state).toLowerCase())}</span>
      ${step.description ? `<p class="pm-pre">${esc(step.description)}</p>` : ''}
      ${criteria.length ? `<div class="pm-check">${criteria.map((criterion) => `<div class="${criterion.met === true ? 'pm-ok' : criterion.met === false ? 'pm-no' : 'pm-judge'}">${icon(criterion.met === true ? 'check-circle' : criterion.met === false ? 'warning-error' : 'user')}<span>${esc(criterion.label)}${criterion.met === null ? ' <span class="pm-caption">(your call)</span>' : ''}</span></div>`).join('')}</div>` : ''}
      ${discoveryNote}
      ${!closed && missing && next ? `<span class="pm-caption">${plural(missing, 'criterion is', 'criteria are')} not met yet. You can still move on: the decision is yours.</span>` : ''}
      <div class="pm-row">${moves}</div>
      ${closed ? '' : `<div class="pm-row">${select('data-pm-closure aria-label="Close the problem"', CLOSURES, undefined, 'Close the problem…')}</div>`}</div>`;
  }

  function detailScreen(m) {
    const node = m.nodes.find((candidate) => refOf(candidate) === ui.current);
    if (!node) { ui.current = undefined; return problemsScreen(m); }
    const p = problemInfo(m, node), o = p.pm.outcome || {};
    const items = [['summary', 'Summary'], ['workflow', 'Workflow'], ['evidence', `Evidence (${p.evidence.length})`], ['discovery', 'Discovery'], ['solutions', `Solutions (${p.solutions.length})`], ['measure', 'Outcome']];
    const detailTabs = `<div class="vp-tabs pm-tabs"><div class="vp-tabs__list" role="tablist">${items.map(([id, text]) => `<button type="button" class="vp-tabs__trigger" role="tab" data-pm-detail="${id}" ${ui.detailTab === id ? 'data-selected aria-selected="true"' : 'aria-selected="false"'}>${esc(text)}</button>`).join('')}</div></div>`;
    let content = '';
    if (ui.detailTab === 'summary') {
      content = `${workflowCard(p)}
        <div class="pm-card"><span class="pm-label">Context</span><div class="pm-pre">${node.meta?.description ? esc(node.meta.description) : '<span class="pm-quiet">No context yet. Open the memory card to write it.</span>'}</div></div>
        <div class="pm-card"><span class="pm-label">Decisions</span><div class="pm-fields">
          ${p.workflow ? '' : `<label class="pm-field"><span>State</span>${select('data-pm-field="state"', STATES, p.state)}</label>`}
          ${p.state === 'closed' ? `<label class="pm-field"><span>Closure</span>${select('data-pm-field="closure"', CLOSURES, p.pm.closure, '—')}</label>` : ''}
          <label class="pm-field"><span>Value</span>${select('data-pm-field="value"', LEVELS, p.pm.value, 'To assess')}</label>
          <label class="pm-field"><span>Effort</span>${select('data-pm-field="effort"', LEVELS, p.pm.effort, 'To assess')}</label>
          <label class="pm-field"><span>Horizon</span>${select('data-pm-field="horizon"', HORIZONS, p.pm.horizon, 'Not on the roadmap')}</label>
        </div><span class="pm-caption">${p.workflow ? 'The state follows the workflow step. ' : ''}Nothing changes without your decision; the agent can propose.</span></div>
        <div class="pm-grid2"><div class="pm-card"><span class="pm-label">Requesters</span>${p.requesters.length ? p.requesters.map((person) => nodeLine(person)).join('') : '<span class="pm-quiet">No requester linked.</span>'}</div>
        <div class="pm-card"><span class="pm-label">Solutions</span>${p.solutions.length ? p.solutions.map((solution) => nodeLine(solution)).join('') : '<span class="pm-quiet">No solution yet.</span>'}</div></div>`;
    } else if (ui.detailTab === 'workflow') {
      content = p.workflow ? `${flow(p.workflow, p.state === 'closed' ? -1 : p.stepIndex)}${p.workflow.description ? `<p class="pm-quiet">${esc(p.workflow.description)}</p>` : ''}<div class="pm-row">${btn('Edit this workflow', 'tertiary', `data-pm-edit-workflow="${esc(p.workflow.id)}"`)}</div>`
        : workflowChooser();
    } else if (ui.detailTab === 'evidence') {
      const sorted = [...p.evidence].sort((a, b) => String(a.meta?.createdAt || '').localeCompare(String(b.meta?.createdAt || '')));
      content = `<div class="pm-row">${ui.picker === 'evidence' ? '' : btn('Link evidence', 'secondary', 'data-pm-picker="evidence"')}</div>${ui.picker === 'evidence' ? picker('evidence', p) : ''}
        ${sorted.length ? `<div>${sorted.map((item) => `<div class="pm-tl"><span class="pm-d">${esc(day(item.meta?.createdAt))}</span><span class="pm-tl-line"></span><div class="pm-tl-c"><span class="pm-label">${esc(KIND_LABELS[kindOf(item)] || kindOf(item))}${kindOf(item) === 'feature_request' && requestersOf(m, item).length ? ' · ' + esc(requestersOf(m, item).map((person) => person.label).join(', ')) : ''}</span><button type="button" class="vp-link vp-link--small pm-left" data-pm-node="${esc(item.id)}">${esc(item.label)}</button></div></div>`).join('')}</div>` : agent('No evidence linked. When you give the agent a meeting note or a document, it links what concerns this problem and shows it to you.')}`;
    } else if (ui.detailTab === 'discovery') {
      content = `${p.discoveries.length ? p.discoveries.map((discovery) => `<article class="pm-card"><div class="pm-row">${sticker(label(PHASES, discovery.meta?.discovery?.phase) || 'Framing', 'info')}${discovery.meta?.discovery?.outcome ? sticker(discovery.meta.discovery.outcome, 'positive') : ''}${stale(discovery.meta?.updatedAt)}</div>${nodeLine(discovery)}${discovery.meta?.discovery?.conclusionCriteria?.length ? `<span class="pm-caption">Criteria: ${esc(discovery.meta.discovery.conclusionCriteria.join(' · '))}</span>` : ''}</article>`).join('') : `<div class="pm-card"><span class="pm-label">Discovery</span><div class="pm-quiet">No discovery linked yet.</div></div>`}
        <div class="pm-row">${ui.picker === 'discovery' ? '' : btn('Link a discovery', 'secondary', 'data-pm-picker="discovery"')}</div>${ui.picker === 'discovery' ? picker('discovery', p) : ''}
        <span class="pm-caption">The discovery validates the problem itself. Hypotheses and creating a discovery from here come in a later version; meanwhile, ask the agent.</span>`;
    } else if (ui.detailTab === 'solutions') {
      content = `${p.solutions.length ? p.solutions.map((solution) => { const pm = pmOf(solution); return `<article class="pm-card"><div class="pm-row">${sticker(KIND_LABELS[kindOf(solution)] || kindOf(solution), 'info')}${pm.horizon ? sticker(label(HORIZONS, pm.horizon), 'quiet') : ''}</div>${nodeLine(solution)}${pm.why ? `<span class="pm-caption">Why: ${esc(pm.why)}</span>` : ''}</article>`; }).join('') : `<p class="pm-quiet">No solution linked.</p>`}
        <div class="pm-row">${ui.picker === 'solution' ? '' : btn('Link a solution', 'secondary', 'data-pm-picker="solution"')}</div>${ui.picker === 'solution' ? picker('solution', p) : ''}`;
    } else {
      const kpis = m.ofKind('kpi').map((kpi) => [refOf(kpi), kpi.label]);
      content = `<form class="pm-card pm-form" data-pm-form="outcome"><span class="pm-label">Expected outcome: how you will know it works</span>
        <label class="pm-field"><span>Indicator</span><div class="vp-input-container"><input class="vp-input vp-input--small" name="label" maxlength="500" value="${esc(o.label || '')}" placeholder="e.g. Share of orders cut because of saturation"></div></label>
        ${kpis.length ? `<label class="pm-field"><span>Tracked KPI</span>${select('name="kpi"', kpis, o.kpi, 'None')}</label>` : ''}
        <div class="pm-fields"><label class="pm-field"><span>Baseline</span><div class="vp-input-container"><input class="vp-input vp-input--small" name="baseline" maxlength="200" value="${esc(o.baseline || '')}" placeholder="to measure"></div></label>
        <label class="pm-field"><span>Target</span><div class="vp-input-container"><input class="vp-input vp-input--small" name="target" maxlength="200" value="${esc(o.target || '')}"></div></label>
        <label class="pm-field"><span>Measurements</span><div class="vp-input-container"><input class="vp-input vp-input--small" name="measureAt" maxlength="200" value="${esc(o.measureAt || '')}" placeholder="D+30, D+90 after release"></div></label></div>
        <label class="pm-field"><span>Guardrails (one per line)</span><textarea class="vp-textarea" name="guardrails" rows="3">${esc((o.guardrails || []).join('\n'))}</textarea></label>
        <div class="pm-row">${btn('Save the outcome', '', 'type="submit"')}</div></form>`;
    }
    return `<header class="pm-head"><button type="button" class="vp-link vp-link--small pm-left" data-pm-action="back">${icon('arrow-left')} Problems</button>
      <div class="pm-row">${sticker('Problem', 'neutral')}${stateSticker(p)}${p.state === 'closed' && p.pm.closure ? sticker(label(CLOSURES, p.pm.closure), 'quiet') : ''}${productStickers(p)}</div>
      <h1>${esc(node.label)}</h1><p>${esc([p.workflow ? `${p.workflow.label} · ${p.step.label}` : '', proofLine(p)].filter(Boolean).join(' · '))}</p>
      <div class="pm-row">${btn('Open the memory card', 'tertiary', `data-pm-node="${esc(node.id)}"`)}</div></header>
      <div class="pm-body">${detailTabs}${content}</div>`;
  }

  function engagements(m) {
    return m.nodes.filter((node) => ENGAGEMENT_KINDS.has(kindOf(node)) && pmOf(node).horizon);
  }

  function roadmapScreen(m) {
    const open = m.ofKind('problem').map((node) => problemInfo(m, node)).filter((p) => p.state !== 'closed');
    const work = engagements(m);
    const card = (item) => {
      if (kindOf(item.node || item) === 'problem') {
        const p = item;
        return `<article class="pm-card"><span class="pm-label">Problem</span><button type="button" class="vp-link vp-link--small pm-left pm-title" data-pm-open="${esc(p.ref)}">${esc(p.node.label)}</button>${p.solutions.length ? `<span class="pm-caption">${esc(p.solutions.map((s) => s.label).join(', '))}</span>` : ''}<div class="pm-row">${stateSticker(p)}${productStickers(p)}</div><div class="pm-row">${select(`data-pm-horizon="${esc(p.ref)}" aria-label="Horizon"`, HORIZONS, p.pm.horizon, 'Remove from the roadmap')}</div></article>`;
      }
      const node = item, pm = pmOf(node), ref = refOf(node);
      const addressed = m.around(node).some((link) => kindOf(link.node) === 'problem');
      return `<article class="pm-card"><span class="pm-label">${esc(KIND_LABELS[kindOf(node)] || kindOf(node))}${requestersOf(m, node).length ? ' · ' + esc(requestersOf(m, node).map((person) => person.label).join(', ')) : ''}</span><button type="button" class="vp-link vp-link--small pm-left pm-title" data-pm-node="${esc(node.id)}">${esc(node.label)}</button>
        ${pm.why ? `<span class="pm-caption">Why: ${esc(pm.why)}</span>` : `<div class="pm-row">${sticker('Why missing', 'warning')}</div>`}
        <div class="pm-row">${select(`data-pm-horizon="${esc(ref)}" aria-label="Horizon"`, HORIZONS, pm.horizon, 'Remove from the roadmap')}${btn(pm.why ? 'Edit the why' : 'Write the why', 'tertiary', `data-pm-why="${esc(ref)}"`)}${addressed ? '' : btn('Turn into a problem', 'tertiary', `data-pm-promote="${esc(ref)}"`)}</div>
        ${ui.picker === 'why:' + ref ? whyForm(ref, pm.why) : ''}</article>`;
    };
    const columns = HORIZONS.map(([id, text]) => {
      const items = [...open.filter((p) => p.pm.horizon === id), ...work.filter((node) => pmOf(node).horizon === id)];
      return `<section class="pm-col"><header><span>${text}</span><span>${items.length}</span></header>${items.map(card).join('') || '<span class="pm-caption">—</span>'}</section>`;
    }).join('');
    const unplaced = open.filter((p) => !p.pm.horizon);
    const candidates = m.nodes.filter((node) => SOLUTION_KINDS.has(kindOf(node)) && !pmOf(node).horizon && node.status !== 'archived')
      .map((node) => [refOf(node), `${KIND_LABELS[kindOf(node)]} · ${node.label}`]);
    return head('Roadmap', 'Now, next, later: problems and commitments in the same horizons', `<div class="pm-row">${ui.picker === 'roadmap' ? '' : btn('Add a commitment', 'secondary', 'data-pm-picker="roadmap"')}</div>`) +
      `<div class="pm-body">${ui.picker === 'roadmap' ? (candidates.length ? `<form class="pm-card pm-form" data-pm-form="roadmap"><span class="pm-label">Commitment to place</span>${select('name="ref" aria-label="Commitment"', candidates)}<div class="pm-row">${select('name="horizon" aria-label="Horizon"', HORIZONS, 'now')}${btn('Add', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</div><span class="pm-caption">A solution, a project or an initiative. Remember to write its “why”.</span></form>` : '<p class="pm-caption">No solution or project to place.</p>') : ''}
      ${agent('Every subject has a “why”. A commitment can become a problem when it raises questions. Nothing is shared: the roadmap stays in your memory.')}
      <div class="pm-board">${columns}</div>
      ${unplaced.length ? `<p class="pm-group">Problems without a horizon · ${unplaced.length}</p>${unplaced.map((p) => `<div class="pm-line"><button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(p.ref)}">${esc(p.node.label)}</button>${select(`data-pm-horizon="${esc(p.ref)}" aria-label="Horizon"`, HORIZONS, undefined, 'Place…')}</div>`).join('')}` : ''}</div>`;
  }

  function whyForm(ref, why) {
    return `<form class="pm-form" data-pm-form="why" data-pm-ref="${esc(ref)}"><label class="pm-field"><span>Why (one sentence: the problem or need it answers)</span><textarea class="vp-textarea" name="why" rows="2" maxlength="2000">${esc(why || '')}</textarea></label><div class="pm-row">${btn('Save', '', 'type="submit"')}${btn('Cancel', 'tertiary', 'data-pm-action="close-picker"')}</div></form>`;
  }

  function requestAnswer(m, node) {
    const pm = pmOf(node);
    if (pm.answer) return pm.answer;
    // A request already tied to a problem, a solution or a discovery is being handled.
    return m.around(node).some((link) => ['problem', 'discovery'].includes(kindOf(link.node)) || SOLUTION_KINDS.has(kindOf(link.node))) ? 'attached' : 'waiting';
  }

  function requestsScreen(m) {
    const all = m.ofKind('feature_request').map((node) => ({ node, answer: requestAnswer(m, node), requesters: requestersOf(m, node), targets: [...new Map(m.around(node).filter((link) => ['problem', 'discovery'].includes(kindOf(link.node)) || SOLUTION_KINDS.has(kindOf(link.node))).map((link) => [link.node.id, link.node])).values()] }))
      .sort((a, b) => String(a.node.meta?.createdAt || '').localeCompare(String(b.node.meta?.createdAt || '')));
    const groups = { waiting: (r) => r.answer === 'waiting', attached: (r) => r.answer === 'attached', answered: (r) => ['as_asked', 'alternative', 'refused', 'transferred'].includes(r.answer), all: () => true };
    const list = all.filter(groups[ui.requestFilter] || groups.all);
    const count = (key) => all.filter(groups[key]).length;
    const filters = `<div class="pm-row">${chip(`Awaiting an answer · ${count('waiting')}`, ui.requestFilter === 'waiting', 'data-pm-requests="waiting"')}${chip(`Attached · ${count('attached')}`, ui.requestFilter === 'attached', 'data-pm-requests="attached"')}${chip(`Answered · ${count('answered')}`, ui.requestFilter === 'answered', 'data-pm-requests="answered"')}${chip('All', ui.requestFilter === 'all', 'data-pm-requests="all"')}</div>`;
    const problemsList = m.ofKind('problem').map((node) => [refOf(node), node.label]);
    const old = all.filter((r) => r.answer === 'waiting' && (ageDays(r.node.meta?.createdAt) || 0) > 30).length;
    const card = (r) => {
      const ref = refOf(r.node), age = ageDays(r.node.meta?.createdAt), variant = (ANSWERS.find(([id]) => id === r.answer) || [])[2];
      return `<article class="pm-card"><button type="button" class="vp-link vp-link--small pm-left pm-title" data-pm-node="${esc(r.node.id)}">${esc(r.node.label)}</button>
        <span class="pm-caption">${esc([r.requesters.map((person) => person.label).join(', ') || 'No requester linked', r.node.meta?.createdAt ? 'received ' + day(r.node.meta.createdAt) : '', r.answer === 'waiting' && age !== undefined ? `waiting for ${age} days` : ''].filter(Boolean).join(' · '))}</span>
        ${pmOf(r.node).why ? `<span class="pm-caption">Why: ${esc(pmOf(r.node).why)}</span>` : ''}
        <div class="pm-row">${sticker(label(ANSWERS, r.answer), r.answer === 'waiting' && age > 45 ? 'negative' : variant)}${r.targets.map((target) => `<button type="button" class="vp-link vp-link--small" data-pm-${kindOf(target) === 'problem' ? 'open' : 'node'}="${esc(kindOf(target) === 'problem' ? refOf(target) : target.id)}">→ ${esc(target.label)}</button>`).join('')}</div>
        <div class="pm-row">${select(`data-pm-answer="${esc(ref)}" aria-label="Answer"`, ANSWERS, pmOf(r.node).answer, 'Answer: automatic')}${problemsList.length ? select(`data-pm-attach="${esc(ref)}" aria-label="Attach to a problem"`, problemsList.filter(([id]) => !r.targets.some((target) => refOf(target) === id)), undefined, 'Attach to…') : ''}${btn(pmOf(r.node).why ? 'Edit the why' : 'Write the why', 'tertiary', `data-pm-why="${esc(ref)}"`)}</div>
        ${ui.picker === 'why:' + ref ? whyForm(ref, pmOf(r.node).why) : ''}</article>`;
    };
    return head('Requests', 'What people asked you, as they said it, and the answer you owe them', filters) +
      `<div class="pm-body">${old ? agent(`${plural(old, 'request has', 'requests have')} been waiting for an answer for more than 30 days. Attach them to a problem, or answer the requester and record the answer here.`) : ''}${list.length ? list.map(card).join('') : `<p class="pm-quiet">${all.length ? 'No request in this filter.' : 'No request yet: the agent creates them when you give it an exchange where someone asks for something.'}</p>`}</div>`;
  }

  function discoveriesScreen(m) {
    const list = m.ofKind('discovery');
    const columns = PHASES.map(([id, text]) => {
      const items = list.filter((node) => (node.meta?.discovery?.phase || 'framing') === id);
      return `<section class="pm-col"><header><span>${text}</span><span>${items.length}</span></header>${items.map((node) => {
        const around = m.around(node), problemsLinked = around.filter((link) => kindOf(link.node) === 'problem').map((link) => link.node);
        const insights = around.filter((link) => kindOf(link.node) === 'insight').length, outcome = node.meta?.discovery?.outcome;
        return `<article class="pm-card"><button type="button" class="vp-link vp-link--small pm-left pm-title" data-pm-node="${esc(node.id)}">${esc(node.label)}</button><span class="pm-caption">${esc([node.meta?.discovery?.startedAt ? 'since ' + day(node.meta.discovery.startedAt) : '', insights ? plural(insights, 'insight', 'insights') : ''].filter(Boolean).join(' · '))}</span>
          ${problemsLinked.map((problem) => `<button type="button" class="vp-link vp-link--small pm-left" data-pm-open="${esc(refOf(problem))}">→ ${esc(problem.label)}</button>`).join('')}
          <div class="pm-row">${outcome ? sticker(outcome, 'positive') : ''}${stale(node.meta?.updatedAt)}${problemsLinked.length ? '' : sticker('No problem', 'neutral')}</div></article>`;
      }).join('') || '<span class="pm-caption">—</span>'}</section>`;
    }).join('');
    const framing = list.filter((node) => (node.meta?.discovery?.phase || 'framing') === 'framing').length;
    const orphan = list.filter((node) => !m.around(node).some((link) => kindOf(link.node) === 'problem')).length;
    const notes = [framing > 1 && framing === list.length ? `All your ${list.length} discoveries are in Framing: their phase was probably never updated. Update it in the memory card, or ask the agent to propose it.` : '', orphan ? `${plural(orphan, 'discovery addresses', 'discoveries address')} no problem yet: link them from a problem (Discovery tab).` : ''].filter(Boolean);
    return head('Discoveries', 'Where each discovery stands, and which problem it validates') +
      `<div class="pm-body">${notes.length ? agent(notes.join(' ')) : ''}${list.length ? `<div class="pm-board">${columns}</div>` : '<p class="pm-quiet">No discovery yet.</p>'}</div>`;
  }

  function workflowsScreen() {
    if (ui.editing !== undefined) return editorScreen();
    const tools = `<div class="pm-row">${btn('New workflow', '', 'data-pm-action="new-workflow"')}</div>`;
    let content;
    if (ui.workflows === undefined) content = `<p class="pm-quiet">${ui.workflowsError ? esc(ui.workflowsError) : 'Loading workflows…'}</p>${ui.workflowsError ? btn('Retry', 'secondary', 'data-pm-action="reload-workflows"') : ''}`;
    else content = workflowList().map((workflow) => `<article class="pm-card"><div class="pm-row">${sticker(workflow.builtIn ? (workflow.modified ? 'Built-in · edited' : 'Built-in') : 'Yours', workflow.builtIn ? 'quiet' : 'info')}${workflow.usedBy ? sticker(plural(workflow.usedBy, 'open problem', 'open problems'), 'neutral') : ''}</div>
      <h3>${esc(workflow.label)}</h3>${workflow.whenToUse ? `<span class="pm-caption">When: ${esc(workflow.whenToUse)}</span>` : ''}${workflow.description ? `<span class="pm-caption">${esc(workflow.description)}</span>` : ''}
      ${flow(workflow)}
      <div class="pm-row">${btn('Edit', 'secondary', `data-pm-edit-workflow="${esc(workflow.id)}"`)}${btn('Duplicate', 'tertiary', `data-pm-duplicate-workflow="${esc(workflow.id)}"`)}</div></article>`).join('');
    return head('Workflows', 'The paths a problem can follow. Choose one while qualifying a problem: the agent follows its steps and criteria.', tools) +
      `<div class="pm-body">${agent('Closing (solved, refused, merged, on hold, transferred) is possible at any step, so it is not a step of its own. You can also describe a workflow in words and ask the agent to draft it.')}${content}</div>`;
  }

  const blankStep = () => ({ label: '', state: 'qualifying', actor: 'you', description: '', agentInstructions: '', criteria: [] });

  function stepEditor(step, index, count) {
    const checks = new Set(step.criteria.filter((criterion) => criterion.check).map((criterion) => criterion.check));
    const others = step.criteria.filter((criterion) => !criterion.check).map((criterion) => criterion.label).join('\n');
    return `<article class="pm-card pm-step-edit" data-pm-step-index="${index}"><div class="pm-row"><span class="pm-label pm-grow">Step ${index + 1}</span>
        ${btn('↑', 'tertiary', `data-pm-step-move="${index}:-1" aria-label="Move step ${index + 1} up"${index === 0 ? ' disabled' : ''}`)}${btn('↓', 'tertiary', `data-pm-step-move="${index}:1" aria-label="Move step ${index + 1} down"${index === count - 1 ? ' disabled' : ''}`)}${btn('Remove', 'tertiary', `data-pm-step-remove="${index}"${count === 1 ? ' disabled' : ''}`)}</div>
      <div class="pm-fields"><label class="pm-field"><span>Name</span><div class="vp-input-container"><input class="vp-input vp-input--small" data-pm-s="label" maxlength="120" required value="${esc(step.label)}"></div></label>
        <label class="pm-field"><span>Problem state</span>${select('data-pm-s="state"', STEP_STATES, step.state)}</label>
        <label class="pm-field"><span>Who acts</span>${select('data-pm-s="actor"', ACTORS, step.actor)}</label></div>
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
      saved && !saved.builtIn ? btn('Delete', 'tertiary', `data-pm-action="delete-workflow"${saved.usedBy ? ' disabled title="Open problems follow this workflow"' : ''}`) : ''].join('');
    return `<header class="pm-head"><button type="button" class="vp-link vp-link--small pm-left" data-pm-action="cancel-workflow">${icon('arrow-left')} Workflows</button>
      <h1>${esc(draft.id ? `Edit ${saved?.label || draft.label}` : 'New workflow')}</h1>
      ${saved?.builtIn ? '<p>Built-in workflow: your changes replace it, and “Reset to original” brings it back.</p>' : ''}${saved?.usedBy ? `<p>${plural(saved.usedBy, 'open problem follows', 'open problems follow')} it: removing the step a problem is at is refused.</p>` : ''}</header>
      <form class="pm-body pm-form" data-pm-form="workflow">
        <div class="pm-card"><div class="pm-fields"><label class="pm-field"><span>Name</span><div class="vp-input-container"><input class="vp-input vp-input--small" data-pm-w="label" required maxlength="120" value="${esc(draft.label)}"></div></label>
          <label class="pm-field"><span>When to use it</span><div class="vp-input-container"><input class="vp-input vp-input--small" data-pm-w="whenToUse" maxlength="2000" value="${esc(draft.whenToUse || '')}"></div></label></div>
          <label class="pm-field"><span>Description</span><textarea class="vp-textarea" data-pm-w="description" rows="2" maxlength="2000">${esc(draft.description || '')}</textarea></label></div>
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
    ui.draft.steps = [...form.querySelectorAll('[data-pm-step-index]')].map((card) => {
      const previous = ui.draft.steps[Number(card.dataset.pmStepIndex)] || {};
      const field = (key) => card.querySelector(`[data-pm-s="${key}"]`)?.value ?? '';
      const checks = [...card.querySelectorAll('[data-pm-check]')].filter((box) => box.checked).map((box) => ({ check: box.dataset.pmCheck, label: (CHECKS.find(([id]) => id === box.dataset.pmCheck) || [])[1] }));
      const others = field('criteria').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => ({ label: line }));
      return { ...(previous.id ? { id: previous.id } : {}), label: field('label'), state: field('state'), actor: field('actor'), description: field('description'), agentInstructions: field('agentInstructions'), criteria: [...checks, ...others] };
    });
    return ui.draft;
  }

  function editWorkflow(id, copy) {
    const source = id ? workflowOf(id) : undefined;
    if (source) {
      const draft = JSON.parse(JSON.stringify({ id: source.id, label: source.label, description: source.description || '', whenToUse: source.whenToUse || '', steps: source.steps }));
      ui.draft = copy ? { ...draft, id: undefined, label: `${source.label} (copy)` } : draft;
    } else ui.draft = { label: '', description: '', whenToUse: '', steps: [blankStep()] };
    ui.editing = ui.draft.id || '';
    ui.tab = 'workflows'; ui.current = undefined; ui.dirty = true; ui.error = '';
    render(true);
    root.querySelector('.pm-page')?.scrollTo?.(0, 0);
  }

  function render(force) {
    if (!mounted) return;
    if (!force && (ui.dirty || ui.busy)) { queued = true; return; }
    queued = false;
    const m = model();
    const scroll = root.querySelector('.pm-page')?.scrollTop || 0;
    const screen = ui.current ? detailScreen(m) : ui.tab === 'roadmap' ? roadmapScreen(m) : ui.tab === 'requests' ? requestsScreen(m) : ui.tab === 'discoveries' ? discoveriesScreen(m) : ui.tab === 'workflows' ? workflowsScreen() : problemsScreen(m);
    const focused = document.activeElement?.matches?.('[data-pm-search]');
    root.innerHTML = `<div class="pm-page">${tabs()}<div data-pm-error>${ui.error ? `<div class="pm-error" role="alert">${esc(ui.error)}</div>` : ''}</div>${screen}</div>`;
    root.querySelector('.pm-page').scrollTop = scroll;
    if (focused) { const input = root.querySelector('[data-pm-search]'); input?.focus(); input?.setSelectionRange(input.value.length, input.value.length); }
  }

  function api(operation, input) {
    return new Promise((resolve, reject) => {
      const requestId = win.crypto.randomUUID();
      const timer = win.setTimeout(() => { pending.delete(requestId); reject(new Error('OneAgent did not answer. Refresh the page before trying again.')); }, 60000);
      pending.set(requestId, { resolve, reject, timer });
      postMessage({ type: 'productRequest', operation, requestId, input });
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
    render();
  }

  async function run(operation, input, after) {
    ui.busy = true; ui.error = '';
    const controls = [...root.querySelectorAll('button, select, input, textarea')].filter((control) => !control.disabled);
    controls.forEach((control) => { control.disabled = true; });
    try {
      const payload = await api(operation, input);
      ui.dirty = false;
      if (after) await after(payload);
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

  function promote(ref) {
    const m = model(), node = m.nodes.find((candidate) => refOf(candidate) === ref);
    if (!node) return;
    const pm = pmOf(node);
    void run('create-problem', { label: pm.why || node.label, description: pm.why ? `Raised by the commitment “${node.label}”.` : '', horizon: pm.horizon, links: [{ source: ref, target: '@new', type: kindOf(node) === 'feature_request' ? 'informs' : 'addresses' }] }, (payload) => {
      if (payload?.problem) { ui.current = payload.problem; ui.detailTab = 'summary'; }
    });
  }

  /** Switching workflow keeps the problem at the equivalent step: same id, else same state, else the first step. */
  function switchWorkflow(p, id) {
    const target = workflowOf(id);
    if (!target) return;
    const step = target.steps.find((s) => s.id === p.pm.step) || target.steps.find((s) => s.state === p.state) || target.steps[0];
    setFields(p.ref, { workflow: target.id, step: step.id });
  }

  const currentProblem = () => { const m = model(), node = m.nodes.find((candidate) => refOf(candidate) === ui.current); return node ? problemInfo(m, node) : undefined; };
  const leaveEditor = () => { ui.editing = undefined; ui.draft = undefined; ui.dirty = false; };

  function onClick(event) {
    const target = event.target.closest('button, [data-pm-open]');
    if (!target || !root.contains(target) || target.disabled) return;
    const data = target.dataset;
    if (target.type === 'submit') return;
    if (data.pmTab) { if (ui.editing !== undefined) leaveEditor(); ui.tab = data.pmTab; ui.current = undefined; ui.picker = undefined; ui.error = ''; render(true); return; }
    if (data.pmView) { ui.view = data.pmView; render(); return; }
    if (data.pmToggle === 'closed') { ui.showClosed = !ui.showClosed; render(); return; }
    if (data.pmRequests) { ui.requestFilter = data.pmRequests; render(); return; }
    if (data.pmDetail) { ui.detailTab = data.pmDetail; ui.picker = undefined; render(); return; }
    if (data.pmPicker) { ui.picker = data.pmPicker; render(); return; }
    if (data.pmWhy) { ui.picker = 'why:' + data.pmWhy; render(); root.querySelector('[data-pm-form="why"] textarea')?.focus(); return; }
    if (data.pmPromote) { promote(data.pmPromote); return; }
    if (data.pmUseWorkflow) { const p = currentProblem(); if (p) switchWorkflow(p, data.pmUseWorkflow); return; }
    if (data.pmStep) { setFields(ui.current, { step: data.pmStep }); return; }
    if (data.pmClose) { setFields(ui.current, { state: 'closed', closure: data.pmClose }); return; }
    if (data.pmEditWorkflow) { editWorkflow(data.pmEditWorkflow); return; }
    if (data.pmDuplicateWorkflow) { editWorkflow(data.pmDuplicateWorkflow, true); return; }
    if (data.pmStepMove) { const [index, delta] = data.pmStepMove.split(':').map(Number), steps = readDraft().steps, to = index + delta; if (steps[to]) { [steps[index], steps[to]] = [steps[to], steps[index]]; render(true); } return; }
    if (data.pmStepRemove !== undefined) { const steps = readDraft().steps; if (steps.length > 1) { steps.splice(Number(data.pmStepRemove), 1); render(true); } return; }
    if (data.pmNode) { event.preventDefault(); openNode(data.pmNode); return; }
    if (data.pmOpen) { event.preventDefault(); ui.current = data.pmOpen; ui.detailTab = 'summary'; ui.picker = undefined; ui.error = ''; render(); root.querySelector('.pm-page')?.scrollTo?.(0, 0); return; }
    const action = data.pmAction;
    if (action === 'back') { ui.current = undefined; ui.picker = undefined; render(); }
    else if (action === 'new-problem') { ui.creating = true; render(); root.querySelector('[data-pm-form="create"] input')?.focus(); }
    else if (action === 'cancel-create') { ui.creating = false; ui.dirty = false; render(); }
    else if (action === 'close-picker') { ui.picker = undefined; ui.dirty = false; render(); }
    else if (action === 'reload-workflows') { ui.workflows = undefined; render(); void loadWorkflows(); }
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
    if (!root.contains(control) || control.closest('form')) return;
    const data = control.dataset, value = control.value || null;
    if (data.pmField) setFields(ui.current, data.pmField === 'state' && value !== 'closed' ? { state: value, closure: null } : { [data.pmField]: value });
    else if (data.pmHorizon) setFields(data.pmHorizon, { horizon: value });
    else if (data.pmAnswer) setFields(data.pmAnswer, { answer: value });
    else if (data.pmAttach && value) run('link', { source: data.pmAttach, target: value, type: 'informs' });
    else if (data.pmSwitchWorkflow !== undefined && value) { const p = currentProblem(); if (p) switchWorkflow(p, value); }
    else if (data.pmClosure !== undefined && value) setFields(ui.current, { state: 'closed', closure: value });
  }

  function onSubmit(event) {
    const form = event.target.closest('form[data-pm-form]');
    if (!form || !root.contains(form)) return;
    event.preventDefault();
    const values = Object.fromEntries(new win.FormData(form).entries());
    const kind = form.dataset.pmForm;
    if (kind === 'create') {
      if (!String(values.label || '').trim()) return;
      void run('create-problem', { label: values.label, description: values.description, ...(values.workflow ? { workflow: values.workflow } : {}) }, (payload) => { ui.creating = false; if (payload?.problem) { ui.current = payload.problem; ui.detailTab = 'summary'; } });
    } else if (kind === 'outcome') {
      const guardrails = String(values.guardrails || '').split('\n').map((line) => line.trim()).filter(Boolean);
      setFields(ui.current, { outcome: { label: values.label || null, kpi: values.kpi || null, baseline: values.baseline || null, target: values.target || null, measureAt: values.measureAt || null, guardrails: guardrails.length ? guardrails : null } });
    } else if (kind === 'why') {
      setFields(form.dataset.pmRef, { why: String(values.why || '').trim() || null }, () => { ui.picker = undefined; });
    } else if (kind === 'roadmap') {
      setFields(values.ref, { horizon: values.horizon }, () => { ui.picker = undefined; });
    } else if (kind === 'link' && values.node) {
      const m = model(), node = m.byId.get(values.node), source = node && refOf(node);
      if (!source) return;
      const type = form.dataset.pmKind === 'evidence' ? 'informs' : 'addresses';
      void run('link', { source, target: ui.current, type }, () => { ui.picker = undefined; });
    } else if (kind === 'workflow') {
      const draft = readDraft();
      const definition = {
        ...(draft.id ? { id: draft.id } : {}), label: draft.label.trim(), description: draft.description.trim(), whenToUse: draft.whenToUse.trim(),
        steps: draft.steps.map((step) => ({ ...(step.id ? { id: step.id } : {}), label: step.label.trim(), state: step.state, actor: step.actor, description: step.description.trim(), agentInstructions: step.agentInstructions.trim(), criteria: step.criteria }))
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
        void loadWorkflows();
      }
      render();
    },
    render() { if (mounted) render(); },
    /** True when the page has an unsaved form the user is typing in. */
    dirty: () => ui.dirty,
    receive(message) {
      if (message?.type !== 'productResult') return false;
      const entry = pending.get(message.requestId);
      if (!entry) return true;
      pending.delete(message.requestId); win.clearTimeout(entry.timer);
      message.error ? entry.reject(new Error(message.error)) : entry.resolve(message.payload);
      if (queued && !ui.busy) render();
      return true;
    }
  };
}

module.exports = { createProductPage };
