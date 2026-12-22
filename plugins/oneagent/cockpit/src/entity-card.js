/**
 * The entity card: what the memory knows about a person, a product, a goal, an insight…, in one window.
 * It is drawn with the topic page's own components (product-page.css) and follows one rule: a block shows
 * only when it has content, and its title says why it is there. Each linked entity shows once, whatever the
 * number of links and documents behind it.
 *
 * Injected in the webview with toString(): it only uses what it is given.
 */
function createEntityCard(deps) {
  const { esc, text, markdown, kindLabel, viewKind, getEntities, avatar, docKind, taskStatus, relationWord, icons = {} } = deps;
  const NL = String.fromCharCode(10);
  const LINKS_SHOWN = 6, TOPICS_SHOWN = 6, POINTS_SHOWN = 6, HISTORY_SHOWN = 5;
  /** What a link says, in a word or two: [this card's entity is the source, it is the target]. */
  const REASONS = {
    part_of: ['part of', 'inside it'], contains: ['contains', 'part of'], owns: ['owns', 'owner'], owned_by: ['owner', 'owns'], scoped_to: ['attached', 'attached'],
    depends_on: ['depends on', 'depends on it'], related_to: ['related', 'related'], drives: ['drives', 'driven by'], supports: ['supports', 'supported by'],
    contributes_to: ['contributes', 'contributes'], blocks: ['blocks', 'blocked by'], impacts: ['impacts', 'impacted by'], informs: ['feeds', 'informed by'],
    implements: ['implements', 'implemented by'], validates: ['validates', 'validated by'], supersedes: ['replaces', 'replaced by'], addresses: ['answers', 'solution'],
    subject: ['subject', 'subject'], owner: ['owner', 'owner'], reviewer: ['reviewer', 'reviewer'], manager: ['manages', 'manager'], stakeholder_of: ['stakeholder', 'stakeholder'],
    requested_by: ['asked by', 'asked for'], reported_by: ['reported by', 'reported'], contact_for: ['contact', 'contact'], expert_on: ['expert', 'expert'],
    decision_maker_for: ['decides', 'decides'], contributor_to: ['contributes', 'contributes'], has_okr: ['its goal', 'goal of'], has_repository: ['repository', 'repository of'],
    applies_practice: ['applies', 'applied by'], development_area: ['to develop', 'to develop'], measured_by: ['measured by', 'measures'], informs_mission: ['feeds', 'informed by'],
    tracks_progress_for: ['tracks', 'tracked by'], discussed_in: ['discussed in', 'discussed here']
  };
  const GROUPS = [
    ['products', 'Products', ['product']], ['people', 'People', ['person']], ['teams', 'Teams', ['team']], ['organization', 'Organization', ['domain', 'subdomain']],
    ['projects', 'Projects', ['project', 'initiative']], ['repositories', 'Repositories', ['repository']], ['goals', 'Goals', ['okr', 'kpi', 'mission']],
    ['topics', 'Topics', ['topic', 'feature']], ['studies', 'Studies', ['discovery']], ['insights', 'Insights', ['insight']], ['practices', 'Practices', ['practice']]
  ];
  /** What "+ Link…" offers first, by kind of card. */
  const ADD_LABELS = { person: 'Link a product, project or goal', product: 'Link a person, project or goal', team: 'Link a person or a product', insight: 'Link a topic or a goal' };
  /** A page's title for what the entity is. */
  const ABOUT = { person: 'In short', team: 'In short', insight: 'What it means', okr: 'What it aims at', topic: 'What it is about', feature: 'What it is about' };
  /** The kinds whose topics are a table of their own, and why they are there. */
  const TOPIC_TITLES = { product: 'Topics', team: 'Topics of this team', project: 'Topics of this project', initiative: 'Topics of this initiative', okr: 'Topics that serve this goal', kpi: 'Topics that serve this goal', mission: 'Topics that serve this goal' };
  const POINT_COLOURS = { risk: '#e03131', question: '#1c7ed6', decision: '#3643ba', task: '#868e96', todo: '#f08c00' };
  const POINT_LABELS = { risk: 'Risk', question: 'Question', decision: 'Decision', task: 'Task' };
  const POINT_TYPES = ['risk', 'question', 'decision'];

  const list = (value) => Array.isArray(value) ? value : [];
  const refOf = (kind, id) => `${kind}:${id}`;
  const attr = (name, value) => value === undefined || value === '' ? '' : ` data-${name}="${esc(value)}"`;
  const act = (name, ref, more = '') => `data-ec="${name}"${attr('ref', ref)}${more}`;
  const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
  const upper = (value) => value ? value.charAt(0).toUpperCase() + value.slice(1) : '';
  const and = (names) => names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] || '';
  const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  function day(value) {
    const date = value ? new Date(String(value).length === 10 ? `${value}T00:00:00` : value) : null;
    return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  }
  const number = (value) => typeof value === 'number' && Number.isFinite(value) ? (Math.round(value * 100) / 100).toLocaleString('en-GB') : '';
  const record = (kind, id) => list(getEntities()).find((entity) => entity.kind === kind && entity.id === id);
  const shape = (kind) => `<i class="pm-wi-shape pm-wi-shape-${esc(viewKind(kind))}" aria-hidden="true"></i>`;
  const lead = (entry) => entry.kind === 'person' ? avatar(entry.label) : shape(entry.kind);
  const pill = (colour, label) => `<span class="ec-k" style="--c:${colour}"><i></i>${esc(label)}</span>`;
  const link = (label, attrs) => `<button type="button" class="vp-link vp-link--small pm-left" ${attrs}>${esc(label)}</button>`;
  const button = (label, attrs, icon = '') => `<button type="button" class="vp-button vp-button--small vp-button--secondary" ${attrs}>${icon ? `${icon} ` : ''}${esc(label)}</button>`;
  /** A person's first name reads better in a title; anything else keeps its whole name. */
  const shortName = (entity) => entity.kind === 'person' ? String(entity.label || entity.id).trim().split(/\s+/)[0] : entity.label || entity.id;

  function reasonWord(type, out, kind, otherKind) {
    if (type === 'contributor_to' && (kind === 'team' || otherKind === 'team')) return 'member';
    const pair = REASONS[type];
    return pair ? pair[out ? 0 : 1] : relationWord ? relationWord(type) : String(type || 'related').replace(/_/g, ' ');
  }

  /**
   * Everything linked to the entity, once each: the links behind it (removable when they have an id)
   * and the documents that name both.
   */
  function linked(ctx) {
    const { kind, id } = ctx.entity, self = refOf(kind, id), found = new Map();
    const at = (otherKind, otherId, label) => {
      if (!otherKind || !otherId || refOf(otherKind, otherId) === self) return undefined;
      const ref = refOf(otherKind, otherId);
      if (!found.has(ref)) found.set(ref, { ref, kind: otherKind, id: otherId, label: label || record(otherKind, otherId)?.label || '', reasons: [], documents: [] });
      const entry = found.get(ref);
      if (!entry.label && label) entry.label = label;
      return entry;
    };
    const add = (entry, reason) => {
      if (!entry) return;
      const known = entry.reasons.find((other) => other.type === reason.type && other.out === reason.out);
      if (!known) entry.reasons.push({ ...reason, word: reasonWord(reason.type, reason.out, kind, entry.kind) });
      else if (!known.id && reason.id) Object.assign(known, reason);
    };
    for (const relation of list(ctx.relations)) {
      const out = refOf(relation.sourceKind, relation.sourceId) === self;
      if (!out && refOf(relation.targetKind, relation.targetId) !== self) continue;
      add(at(out ? relation.targetKind : relation.sourceKind, out ? relation.targetId : relation.sourceId), { type: relation.relationType, out, id: relation.id, note: relation.description });
    }
    for (const other of [...list(ctx.relatedEntities), ...list(ctx.relatedPeople)]) {
      const entry = at(other.kind, other.id, other.label);
      if (other.direction !== 'capture') add(entry, { type: other.relation, out: other.direction !== 'incoming' });
    }
    for (const [ids, type] of [[ctx.entity.ownerIds, 'owner'], [ctx.entity.contributorIds, 'contributor_to']]) {
      for (const value of list(ids)) {
        const [first, ...rest] = String(value).split(':');
        const entry = rest.length ? at(first, rest.join(':')) : at('person', first);
        if (entry && !entry.reasons.some((reason) => reason.type === type)) add(entry, { type, out: false });
      }
    }
    for (const capture of list(ctx.captures)) {
      const main = refOf(capture.primaryEntityKind, capture.primaryEntityId) === self;
      const others = main ? list(capture.relatedEntities).map((other) => [other.entityKind, other.entityId]) : [[capture.primaryEntityKind, capture.primaryEntityId]];
      for (const [otherKind, otherId] of others) {
        const entry = at(otherKind, otherId);
        if (entry && !entry.documents.some((document) => document.id === capture.id)) entry.documents.push({ id: capture.id, title: capture.title, path: capture.path });
      }
    }
    return [...found.values()]
      // The agent itself stands for "General" in documents: it is not something the entity is linked to.
      .filter((entry) => entry.kind !== 'oneagent' || entry.reasons.length)
      .map((entry) => ({ ...entry, label: entry.label || entry.id }))
      .sort((a, b) => Number(b.reasons.length > 0) - Number(a.reasons.length > 0) || a.label.localeCompare(b.label));
  }

  /** Where the entity sits: its domain, subdomain and team, from the top. */
  function parents(entity) {
    const chain = [];
    let next = record(entity.kind, entity.id)?.parentId;
    for (let level = 0; next && level < 6; level += 1) {
      const parent = list(getEntities()).find((candidate) => candidate.id === next && ['domain', 'subdomain', 'team'].includes(candidate.kind));
      if (!parent || chain.includes(parent)) break;
      chain.unshift(parent);
      next = parent.parentId;
    }
    return chain;
  }

  // ---- Its page ----

  function pageBody(content) {
    let value = String(content || '').replace(/\r/g, '');
    if (value.startsWith('---')) {
      const close = value.indexOf(`${NL}---`, 3);
      if (close >= 0) value = value.slice(close + 4);
    }
    return value.trim();
  }
  /** What a page says before its first title, then its parts. */
  function pageParts(content) {
    const lines = pageBody(content).split(NL), parts = [];
    if (/^# /.test(lines[0] || '')) lines.shift();
    const level = Math.min(...lines.map((line) => /^(#{1,6}) /.exec(line)?.[1].length || 9));
    let intro = [], current;
    for (const line of lines) {
      const title = /^(#{1,6}) +(.*)$/.exec(line);
      if (title && title[1].length === level) { current = { title: title[2].replace(/[*_`]/g, '').trim(), lines: [] }; parts.push(current); }
      else (current ? current.lines : intro).push(line);
    }
    return { intro: intro.join(NL).trim(), parts: parts.map((part) => ({ title: part.title, body: part.lines.join(NL).trim() })).filter((part) => part.body) };
  }
  const shorten = (body, most = 14) => {
    const lines = body.split(NL);
    return lines.length > most ? { body: lines.slice(0, most).join(NL).trim(), cut: true } : { body, cut: false };
  };
  /** The names a text writes in bold open their card, when they are linked to this one. */
  function withLinks(html, links) {
    return html.replace(/<strong>([^<]+)<\/strong>/g, (all, name) => {
      const entry = links.find((one) => esc(one.label) === name);
      return entry ? `<button type="button" class="vp-link vp-link--small pm-left ec-inline" data-ec="openEntity" data-target="${esc(entry.ref)}">${name}</button>` : all;
    });
  }

  // ---- The blocks ----

  function section(ref, ui, key, title, note, body, more = '') {
    const folded = Boolean(ui.folds?.[key]);
    return `<section class="pm-wi-sec${folded ? ' pm-sec-folded' : ''}" data-card-section="${esc(key)}"><div class="pm-wi-sec-h"><button type="button" class="pm-sec-fold" ${act('fold', ref, attr('key', key))} aria-expanded="${!folded}" aria-label="${folded ? 'Unfold' : 'Fold'}" title="${folded ? 'Unfold' : 'Fold'}">${folded ? '▸' : '▾'}</button><h2 class="vp-subtitle-l">${esc(title)}</h2>${note ? `<span class="pm-caption">${esc(note)}</span>` : ''}${more}</div>${body}</section>`;
  }
  const showAll = (ref, ui, key, total, shown, what) => total <= shown ? '' : `<div>${link(ui.all?.[key] ? 'Show less' : `Show all ${total} ${what}`, act('showAll', ref, attr('key', key)))}</div>`;

  function aboutHtml(ref, ctx, ui, links, pages) {
    const { entity } = ctx, kind = viewKind(entity.kind), blocks = [];
    const said = kind === 'insight' ? list(ctx.observations).filter((one) => one.excerpt && one.validationStatus !== 'rejected') : [];
    if (said.length) {
      const first = said[0], who = links.filter((entry) => entry.kind === 'person' && entry.reasons.some((reason) => reason.type === 'reported_by')).map((entry) => entry.label);
      const source = first.sourceTitle ? `in ${link(first.sourceTitle, documentAttrs({ id: first.captureId, title: first.sourceTitle, path: list(ctx.captures).find((capture) => capture.id === first.captureId)?.path }))}` : '';
      blocks.push(['What was said', `<p>“${esc(first.excerpt)}”</p>${who.length || source ? `<p class="pm-caption">${[esc(and(who)), source].filter(Boolean).join(', ')}</p>` : ''}`]);
    }
    const objective = kind === 'okr' ? okrOf(ctx)?.objective : '';
    const description = String(entity.description || objective || '').trim();
    const page = pages.find((candidate) => candidate.content), { intro, parts } = page ? pageParts(page.content) : { intro: '', parts: [] };
    const known = description || intro;
    if (known && !blocks.some(([, html]) => html.includes(esc(known)))) {
      const long = known.length > 700, open = Boolean(ui.descExpanded);
      blocks.push([ABOUT[kind] || 'What it is', `<div class="${long && !open ? 'pm-md-fold' : ''}">${description ? text(description) : markdown(intro)}</div>`, long ? link(open ? 'Show less' : 'Show more', act('toggleDesc', ref)) : '']);
    }
    // One part of its page: the need for what is worked on, else the first part that says something.
    const need = ['topic', 'feature', 'project', 'initiative', 'discovery', 'insight'].includes(kind) ? parts.find((part) => /besoin|need|probl|contexte|context|pourquoi|why/i.test(part.title)) : undefined;
    const part = need || parts.find((one) => !/^(liens?|links?|related|sources?|historique|history|r[ée]f[ée]rences?|tags?|voir aussi|see also)\b/i.test(one.title));
    const extra = part ? { title: part.title, ...shorten(part.body) } : description && intro && !description.includes(intro) && !intro.includes(description) ? { title: 'From its page', ...shorten(intro) } : undefined;
    if (extra) blocks.push([extra.title, markdown(extra.body), extra.cut ? link('Read the whole page', act('openPage', ref)) : '']);
    if (!blocks.length) return '';
    return `<section class="pm-wi-about">${blocks.map(([title, html, more = ''], index) => index
      ? `<div class="pm-wi-text"><span class="pm-caps pm-w-part">${esc(title)}</span><div class="pm-md">${withLinks(html, links)}</div>${more}</div>`
      : `<span class="pm-caps pm-w-part">${esc(title)}</span><div class="pm-said pm-md">${withLinks(html, links)}</div>${more}`).join('')}</section>`;
  }

  /**
   * The topics, each once, under the reason it is on the card: what the person asked for, what waits on
   * them, what they were promised; for a product, a project or a goal, its topics.
   */
  function topicBlocks(ctx, links, topics) {
    const { entity } = ctx, kind = viewKind(entity.kind), name = shortName(entity), used = new Set(), blocks = [];
    const add = (key, title, refs) => { const own = refs.filter((ref) => !used.has(ref)); own.forEach((ref) => used.add(ref)); if (own.length) blocks.push({ key, title, refs: own }); };
    if (['person', 'team'].includes(kind)) {
      add('asked', `What ${name} asked for`, topics ? topics.asked : links.filter((entry) => viewKind(entry.kind) === 'topic' && entry.reasons.some((reason) => ['requested_by', 'reported_by'].includes(reason.type) && !reason.out)).map((entry) => entry.ref));
      if (topics) { add('waiting', `What waits on ${name}`, topics.waiting); add('promised', `Promised to ${name}`, topics.promised); }
    }
    if (TOPIC_TITLES[kind]) add('topics', TOPIC_TITLES[kind], topics ? topics.linked : links.filter((entry) => viewKind(entry.kind) === 'topic' && entry.reasons.length).map((entry) => entry.ref));
    return blocks;
  }
  function topicsHtml(ref, ui, blocks, topics) {
    return blocks.map(({ key, title, refs }) => {
      if (!topics) return section(ref, ui, key, title, '', '<p class="pm-caption" role="status">Reading the topics…</p>');
      const shown = ui.all?.[key] ? refs : refs.slice(0, TOPICS_SHOWN);
      const note = [refs.length > shown.length ? `${shown.length} of ${refs.length}` : plural(refs.length, 'topic'), key === 'topics' && refs.length > 1 ? 'in roadmap order' : ''].filter(Boolean).join(', ');
      return section(ref, ui, key, title, note, `<div class="ec-topics"><table class="pm-table pm-topics"><thead><tr><th>Topic</th><th>Step</th><th>Quarter</th><th class="pm-c">Priority</th></tr></thead><tbody>${deps.topicRows(shown)}</tbody></table></div>${showAll(ref, ui, key, refs.length, TOPICS_SHOWN, 'topics')}`);
    }).join('');
  }

  const openTasks = (ctx) => list(ctx.tasks).filter((task) => !['done', 'cancelled', 'archived'].includes(task.status));
  const taskRows = (tasks) => `<div class="ec-points">${tasks.map((task) => `<div class="pm-sh-dep ec-point">${pill(POINT_COLOURS.task, 'Task')}${link(task.title || 'Task', act('openTask', '', attr('id', task.id)))}<span class="pm-caption">${esc(task.deadline ? `by ${day(task.deadline)}` : taskStatus(task.status))}</span></div>`).join('')}</div>`;

  /** Risks, questions and decisions: those kept as such, and those read in a document. */
  function points(ctx) {
    const found = [], seen = new Set();
    const add = (type, title, item, note, source) => {
      const key = `${type}:${String(title || '').trim().toLowerCase()}`;
      if (!title || seen.has(key)) return;
      seen.add(key); found.push({ type, title, at: item.createdAt || '', note, source, more: item.excerpt || item.body || item.curationSummary || '' });
    };
    for (const [type, items] of [['risk', ctx.risks], ['question', ctx.questions], ['decision', ctx.decisions]]) for (const item of list(items)) add(type, item.title, item, day(item.createdAt), { id: item.id, title: item.title, path: item.path });
    for (const item of list(ctx.observations)) if (POINT_TYPES.includes(item.kind) && item.validationStatus !== 'rejected') {
      add(item.kind, item.title, item, item.validationStatus === 'accepted' ? day(item.createdAt) : 'to decide in the Inbox', { id: item.captureId, title: item.sourceTitle, path: list(ctx.captures).find((capture) => capture.id === item.captureId)?.path });
    }
    return found.sort((a, b) => POINT_TYPES.indexOf(a.type) - POINT_TYPES.indexOf(b.type) || String(b.at).localeCompare(String(a.at)));
  }
  function pointsHtml(ref, ui, found) {
    if (!found.length) return '';
    const names = POINT_TYPES.filter((type) => found.some((point) => point.type === type)).map((type) => `${POINT_LABELS[type].toLowerCase()}s`);
    const shown = ui.all?.points ? found : found.slice(0, POINTS_SHOWN);
    return section(ref, ui, 'points', upper(and(names)), found.length > shown.length ? `${shown.length} of ${found.length}` : '', `<div class="ec-points">${shown.map((point) => `<div class="pm-sh-dep ec-point">${pill(POINT_COLOURS[point.type], POINT_LABELS[point.type])}${point.source.id || point.source.path
      ? `<button type="button" class="vp-link vp-link--small pm-left" title="${esc(point.more ? String(point.more).slice(0, 300) : 'Open where it was read')}" ${documentAttrs(point.source)}>${esc(point.title)}</button>` : `<b title="${esc(String(point.more).slice(0, 300))}">${esc(point.title)}</b>`}<span class="pm-caption">${esc(point.note)}</span></div>`).join('')}</div>${showAll(ref, ui, 'points', found.length, POINTS_SHOWN, '')}`);
  }

  const documentAttrs = (document) => `data-ec="openDocument"${attr('id', document.id)}${attr('path', document.path)}`;
  /** The documents that name the entity, the latest first, with what was said about it in each. */
  function history(ctx) {
    const entries = new Map();
    for (const capture of list(ctx.captures)) if (!POINT_TYPES.includes(capture.contentType)) entries.set(capture.id, { id: capture.id, title: capture.title, path: capture.path, at: capture.createdAt || '', capture, said: [] });
    const own = new Set(list(ctx.captures).map((capture) => capture.id));
    for (const observation of list(ctx.observations)) {
      if (observation.validationStatus === 'rejected') continue;
      const key = observation.captureId || observation.sourceId;
      if (!key || (own.has(key) && !entries.has(key))) continue;
      if (!entries.has(key)) entries.set(key, { id: observation.captureId, title: observation.sourceTitle || 'A document', at: observation.createdAt || '', said: [] });
      entries.get(key).said.push(observation);
    }
    return [...entries.values()].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  }
  function historyHtml(ref, ctx, ui, entries) {
    if (!entries.length) return '';
    const { entity } = ctx, self = refOf(entity.kind, entity.id), shown = ui.all?.history ? entries : entries.slice(0, HISTORY_SHOWN);
    const rows = shown.map((entry) => {
      const quotes = [...new Set(entry.said.map((one) => String(one.excerpt || one.title || '').trim()).filter(Boolean))];
      const related = [...list(entry.capture?.relatedEntities).map((other) => [other.entityKind, other.entityId]), ...(entry.capture ? [[entry.capture.primaryEntityKind, entry.capture.primaryEntityId]] : [])]
        .map(([kind, id]) => ({ ref: refOf(kind, id), kind, label: record(kind, id)?.label })).filter((other, index, all) => other.label && other.ref !== self && all.findIndex((one) => one.ref === other.ref) === index);
      const people = related.filter((other) => other.kind === 'person').map((other) => other.label), chips = related.filter((other) => viewKind(other.kind) === 'topic').slice(0, 4);
      const note = quotes.length ? quotes.slice(0, 2).map((quote) => `<span class="pm-caption">“${esc(quote.length > 260 ? `${quote.slice(0, 260).trim()}…` : quote)}”</span>`).join('') + (quotes.length > 2 ? `<span class="pm-caption">and ${plural(quotes.length - 2, 'more thing', 'more things')} learned</span>` : '')
        : people.length ? `<span class="pm-caption">with ${esc(people.length > 4 ? `${people.slice(0, 3).join(', ')} and ${people.length - 3} others` : and(people))}</span>` : '';
      return `<div class="pm-jv"><span class="pm-jv-d">${esc(day(entry.at))}</span><span class="pm-jv-rail"><i class="pm-jv-signal"></i></span><div class="pm-jv-c"><span class="pm-jv-k">${esc(entry.capture ? docKind(entry.capture) : 'Document')}</span><b>${entry.id || entry.path ? link(entry.title, documentAttrs(entry)) : esc(entry.title)}</b>${note}${chips.length ? `<div class="pm-row pm-jv-chips">${chips.map((chip) => `<button type="button" class="pm-jv-chip" data-ec="openTopic" data-target="${esc(chip.ref)}">${esc(chip.label)}</button>`).join('')}</div>` : ''}</div></div>`;
    }).join('');
    return section(ref, ui, 'history', 'History', entity.kind === 'person' ? `the documents that name ${shortName(entity)}` : 'the documents about it', `<div class="pm-journey">${rows}</div>${showAll(ref, ui, 'history', entries.length, HISTORY_SHOWN, 'documents')}`);
  }

  // ---- Goals ----

  function okrOf(ctx) {
    const outcomes = ctx.outcomes || {};
    return [...list(outcomes.missions).flatMap((mission) => list(mission.okrs)), ...list(outcomes.standaloneOkrs)].find((okr) => okr.id === ctx.entity.id);
  }
  const RESULT_STATES = { not_started: ['Not started', '#868e96'], on_track: ['On track', '#2f9e44'], at_risk: ['At risk', '#f08c00'], off_track: ['Off track', '#e03131'], achieved: ['Achieved', '#2f9e44'] };
  /** The memory gives progress as a percentage. */
  const bar = (value) => { const percent = Math.max(0, Math.min(100, Math.round(value))); return `<div class="ec-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><i style="width:${percent}%"></i></div>`; };
  function goalHtml(ref, ctx, ui) {
    const kind = viewKind(ctx.entity.kind);
    if (kind === 'okr') {
      const results = okrOf(ctx)?.keyResults || ctx.entity.metadata?.outcome?.keyResults || [];
      if (!results.length) return '';
      const rows = results.map((result) => {
        const { baselineValue: from, targetValue: to, currentValue: now } = result, isNumber = (value) => typeof value === 'number';
        // Without a starting point, a value above its target may be good or bad: no bar then.
        const progress = isNumber(result.progress) ? result.progress : isNumber(from) && isNumber(to) && to !== from && isNumber(now) ? (now - from) / (to - from) * 100 : !isNumber(from) && isNumber(now) && to && now <= to ? now / to * 100 : undefined;
        const state = RESULT_STATES[result.status] || [upper(String(result.status || '').replace(/_/g, ' ')), '#868e96'];
        const unit = result.unit ? ` ${result.unit}` : '';
        const values = [isNumber(now) ? `${number(now)}${unit} now` : '', isNumber(to) ? isNumber(from) ? `from ${number(from)} to ${number(to)}${unit}` : `target ${number(to)}${unit}` : ''].filter(Boolean).join(' · ');
        return `<div class="ec-kr"><div class="ec-kr-top"><b>${esc(result.title || '')}</b>${state[0] ? pill(state[1], state[0]) : ''}</div>${isNumber(progress) ? bar(progress) : ''}<span class="pm-caption">${esc([values, result.dueDate ? `by ${day(result.dueDate)}` : ''].filter(Boolean).join(' · '))}</span></div>`;
      }).join('');
      return section(ref, ui, 'results', 'Key results', `${results.filter((result) => result.status === 'achieved').length} of ${results.length} achieved`, `<div class="ec-points">${rows}</div>`);
    }
    if (kind === 'kpi') {
      const kpi = list(ctx.outcomes?.kpis).find((entry) => entry.id === ctx.entity.id);
      if (!kpi?.latest) return '';
      const notes = [`on ${day(kpi.latest.measuredAt)}`, typeof kpi.changePercent === 'number' ? `${kpi.changePercent > 0 ? '+' : ''}${number(kpi.changePercent)}%` : '', { improving: 'improving', worsening: 'worsening', stable: 'stable' }[kpi.trend] || '', kpi.targetMet === true ? 'target met' : kpi.targetMet === false ? 'target not met' : '', kpi.stale ? 'an old measurement' : ''];
      return section(ref, ui, 'measure', 'Latest measurement', '', `<div class="ec-kr"><strong class="ec-figure">${esc(number(kpi.latest.value))}${kpi.definition?.unit ? ` ${esc(kpi.definition.unit)}` : ''}</strong><span class="pm-caption">${esc(notes.filter(Boolean).join(' · '))}</span></div>`);
    }
    if (kind === 'mission') {
      const okrs = list(list(ctx.outcomes?.missions).find((entry) => entry.id === ctx.entity.id)?.okrs);
      if (!okrs.length) return '';
      return section(ref, ui, 'okrs', 'Goals', plural(okrs.length, 'goal'), `<div class="ec-points">${okrs.map((okr) => `<div class="ec-kr"><div class="ec-kr-top">${link(okr.label, `data-ec="openEntity" data-target="okr:${esc(okr.id)}"`)}${okr.atRisk ? pill('#f08c00', 'At risk') : ''}</div>${typeof okr.progress === 'number' ? bar(okr.progress) : ''}</div>`).join('')}</div>`);
    }
    if (kind === 'discovery') {
      const criteria = list(ctx.discovery?.lifecycle?.conclusionCriteria);
      return criteria.length ? section(ref, ui, 'criteria', 'What will conclude it', '', `<ul class="ec-list">${criteria.map((one) => `<li>${esc(one)}</li>`).join('')}</ul>`) : '';
    }
    return '';
  }

  // ---- The frame on the right ----

  const group = (title) => `<div class="pm-wi-group">${esc(title)}</div>`;
  const caret = '<span class="pm-wi-caret" aria-hidden="true">▾</span>';
  const fixed = (name, html) => `<div class="pm-wi-prop"><span class="pm-caption">${esc(name)}</span><span class="pm-wi-static">${html}</span></div>`;
  const removeButton = (ref, ctx, entry, reason) => reason.id ? `<button type="button" class="pm-x" ${act('deleteRelation', ref, `${attr('relation-id', reason.id)}${attr('label', `${ctx.entity.label || ctx.entity.id} · ${entry.label} (${reason.word})`)}`)} title="Remove this link" aria-label="Remove the link with ${esc(entry.label)}: ${esc(reason.word)}">×</button>` : '<span></span>';
  /** Why two entities are linked: each reason with its ×, then the documents that name both. */
  function whyMenu(ref, ctx, entry) {
    const documents = entry.documents.slice(0, 5);
    return `<div class="pm-wi-menu ec-menu" role="group" aria-label="Why ${esc(entry.label)} is here"><p class="pm-wi-note">Why ${esc(ctx.entity.label || ctx.entity.id)} is linked to ${esc(entry.label)}</p>${entry.reasons.map((reason) => `<div class="pm-wi-menu-item"><span>${esc(upper(reason.word))}${reason.note ? `<span class="pm-caption ec-note">${esc(reason.note)}</span>` : ''}</span>${removeButton(ref, ctx, entry, reason)}</div>`).join('')}${documents.length ? `${entry.reasons.length ? '<hr>' : ''}<p class="pm-wi-note">Named together in</p>${documents.map((document) => `<div class="pm-wi-menu-item"><span>${link(document.title, documentAttrs(document))}</span><span></span></div>`).join('')}${entry.documents.length > documents.length ? `<p class="pm-wi-note">and ${plural(entry.documents.length - documents.length, 'more document')}</p>` : ''}` : ''}</div>`;
  }
  function linkRow(ref, ctx, ui, entry) {
    const { reasons, documents } = entry, more = reasons.length - 1 + (documents.length ? 1 : 0), key = `why:${entry.ref}`, open = ui.menu === key;
    const why = reasons.length === 1 && !documents.length
      ? `<span class="pm-caption ec-one"${reasons[0].note ? ` title="${esc(reasons[0].note)}"` : ''}>${esc(reasons[0].word)}</span>${removeButton(ref, ctx, entry, reasons[0])}`
      : `<span class="pm-wi-pv"><button type="button" class="pm-wi-val ec-why" ${act('cardMenu', ref, attr('key', key))} aria-expanded="${open}" title="Why ${esc(entry.label)} is here"><span class="pm-caption">${esc(reasons.length ? `${reasons[0].word}${more ? ` +${more}` : ''}` : plural(documents.length, 'document'))}</span>${caret}</button>${open ? whyMenu(ref, ctx, entry) : ''}</span>`;
    return `<div class="pm-wi-link">${lead(entry)}${link(entry.label, viewKind(entry.kind) === 'topic' ? `data-ec="openTopic" data-target="${esc(entry.ref)}"` : `data-ec="openEntity" data-target="${esc(entry.ref)}"`)}${why}</div>`;
  }
  /** One property that is a link (a team, a manager, an owner): its value, or "Not known", which opens the link to add. */
  function linkProp(ref, ctx, ui, name, entries, add) {
    const key = `prop:${name}`, open = ui.menu === key, target = `${attr('kind', add.kind)}${attr('type', add.type)}${attr('out', String(add.out))}`;
    if (!entries.length) return `<div class="pm-wi-prop"><span class="pm-caption">${esc(name)}</span><div class="pm-wi-pv"><button type="button" class="pm-wi-val" ${act('linkTo', ref, target)}><span class="pm-wi-t pm-wi-empty">Not known</span>${caret}</button></div></div>`;
    const menu = `<div class="pm-wi-menu ec-menu" role="group" aria-label="${esc(name)}">${entries.map((entry) => entry.reasons.length
      ? entry.reasons.map((reason) => `<div class="pm-wi-menu-item"><span>${link(entry.label, `data-ec="openEntity" data-target="${esc(entry.ref)}"`)}<span class="pm-caption ec-note">${esc(reason.note || reason.word)}</span></span>${removeButton(ref, ctx, entry, reason)}</div>`).join('')
      : `<div class="pm-wi-menu-item"><span>${link(entry.label, `data-ec="openEntity" data-target="${esc(entry.ref)}"`)}</span><span></span></div>`).join('')}<hr><button type="button" class="pm-wi-opt" ${act('linkTo', ref, target)}>+ ${esc(add.label)}</button></div>`;
    const value = entries.slice(0, 2).map((entry) => `${entry.kind === 'person' ? avatar(entry.label) : ''}<span class="pm-wi-t">${esc(entry.label)}</span>`).join('') + (entries.length > 2 ? `<span class="pm-caption">+${entries.length - 2}</span>` : '');
    return `<div class="pm-wi-prop"><span class="pm-caption">${esc(name)}</span><div class="pm-wi-pv"><button type="button" class="pm-wi-val" ${act('cardMenu', ref, attr('key', key))} aria-expanded="${open}">${value}${caret}</button>${open ? menu : ''}</div></div>`;
  }

  function propsHtml(ref, ctx, ui, links, used) {
    const { entity } = ctx, kind = viewKind(entity.kind);
    const pick = (test) => { const entries = links.filter((entry) => !used.has(entry.ref) && test(entry)); entries.forEach((entry) => used.add(entry.ref)); return entries; };
    const by = (type, out) => (entry) => entry.reasons.some((reason) => reason.type === type && (out === undefined || reason.out === out));
    const chain = parents(entity).map((parent) => links.find((entry) => entry.ref === refOf(parent.kind, parent.id)) || { ref: refOf(parent.kind, parent.id), kind: parent.kind, label: parent.label || parent.id, reasons: [], documents: [] });
    const above = (kinds, found) => { const own = chain.filter((entry) => kinds.includes(entry.kind) && !found.some((one) => one.ref === entry.ref)); own.forEach((entry) => used.add(entry.ref)); return [...found, ...own.slice(-1)]; };
    if (kind === 'person') {
      const managers = pick((entry) => entry.kind === 'person' && by('manager', false)(entry));
      const teams = above(['team', 'subdomain', 'domain'], pick((entry) => entry.kind === 'team' && (by('contributor_to', true)(entry) || by('part_of', true)(entry) || by('manager', true)(entry))));
      return group('Role') + linkProp(ref, ctx, ui, 'Team', teams, { kind: 'team', type: 'contributor_to', out: true, label: 'Link another team' })
        + linkProp(ref, ctx, ui, 'Manager', managers, { kind: 'person', type: 'manager', out: false, label: 'Link another manager' });
    }
    if (kind === 'product') {
      const owners = above(['team'], pick((entry) => entry.kind === 'team' && (by('owns', false)(entry) || by('owned_by', true)(entry) || by('owner', false)(entry))));
      const domains = above(['domain', 'subdomain'], pick((entry) => ['domain', 'subdomain'].includes(entry.kind) && (by('part_of', true)(entry) || by('contains', false)(entry))));
      return group('Team') + linkProp(ref, ctx, ui, 'Owned by', owners, { kind: 'team', type: 'owns', out: false, label: 'Link another team' })
        + linkProp(ref, ctx, ui, 'Domain', domains, { kind: 'domain', type: 'part_of', out: true, label: 'Link another domain' });
    }
    if (kind === 'insight') {
      const people = pick((entry) => entry.kind === 'person' && by('reported_by', true)(entry)), products = pick((entry) => entry.kind === 'product' && entry.reasons.length > 0);
      return group('Status') + (STATES[entity.status] ? fixed('State', pill(STATES[entity.status][1], STATES[entity.status][0])) : '') + linkProp(ref, ctx, ui, 'Said by', people, { kind: 'person', type: 'reported_by', out: true, label: 'Link someone else' })
        + linkProp(ref, ctx, ui, 'Product', products, { kind: 'product', type: 'informs', out: true, label: 'Link another product' });
    }
    const outcome = entity.metadata?.outcome || {};
    if (['okr', 'kpi', 'mission'].includes(kind)) {
      const rows = [outcome.periodStart || outcome.periodEnd ? fixed('Period', esc([day(outcome.periodStart), day(outcome.periodEnd)].filter(Boolean).join(' → '))) : '', outcome.unit ? fixed('Unit', esc(outcome.unit)) : '', typeof outcome.targetValue === 'number' ? fixed('Target', esc(`${number(outcome.targetValue)}${outcome.unit ? ` ${outcome.unit}` : ''}`)) : ''].join('');
      return rows ? group('Goal') + rows : '';
    }
    if (kind === 'discovery') {
      const life = ctx.discovery?.lifecycle || {}, said = (value) => esc(upper(String(value).replace(/_/g, ' ')));
      const rows = [life.phase ? fixed('Phase', said(life.phase)) : '', life.outcome ? fixed('Outcome', said(life.outcome)) : '', life.startedAt ? fixed('Started', esc(day(life.startedAt))) : '', life.concludedAt ? fixed('Concluded', esc(day(life.concludedAt))) : life.targetEndAt ? fixed('Target', esc(day(life.targetEndAt))) : ''].join('');
      return rows ? group('Study') + rows : '';
    }
    return '';
  }

  function frameHtml(ref, ctx, ui, links, used) {
    const kind = viewKind(ctx.entity.kind);
    let html = propsHtml(ref, ctx, ui, links, used);
    const rest = links.filter((entry) => !used.has(entry.ref)), known = new Set(GROUPS.flatMap(([, , kinds]) => kinds));
    const others = [...new Set(rest.map((entry) => viewKind(entry.kind)).filter((one) => !known.has(one)))].map((one) => [one, kindLabel(one), [one]]);
    // On a product, a team or a project the people come first; on a person, the products.
    const order = [...GROUPS].sort((a, b) => Number(b[0] === 'people') - Number(a[0] === 'people'));
    for (const [key, title, kinds] of [...(['product', 'team', 'project', 'initiative'].includes(kind) ? order : GROUPS), ...others]) {
      const entries = rest.filter((entry) => kinds.includes(viewKind(entry.kind)));
      if (!entries.length) continue;
      const all = `links:${key}`, shown = ui.all?.[all] ? entries : entries.slice(0, LINKS_SHOWN);
      html += `${group(kind === 'team' && key === 'people' ? 'Members and people' : title)}<div class="pm-wi-span">${shown.map((entry) => linkRow(ref, ctx, ui, entry)).join('')}${showAll(ref, ui, all, entries.length, LINKS_SHOWN, '')}</div>`;
    }
    return `${html}<div class="pm-wi-span ec-add">${link(`+ ${ADD_LABELS[kind] || 'Link something else'}`, act('toggleComposer', ref))}</div>`;
  }

  // ---- The header ----

  function askHtml(ref, ui) {
    const ask = ui.ask;
    if (!ask) return '';
    if (ask.status === 'sent') return '<div class="pm-ask-status pm-ask-ok" role="status">Sent to the chat: the agent answers there.</div>';
    const sending = ask.status === 'sending';
    return `<div class="pm-ask" data-detail-transient><div class="pm-ask-head"><b>${icons.sparkles || ''} Ask the agent</b><span class="pm-caption">Type your question after the name: the agent knows what you mean. ⌘↵ sends it.</span></div>
      <textarea class="vp-textarea" id="ecAsk" rows="3" maxlength="8000" aria-label="Your question to the agent">${esc(ask.text)}</textarea>
      <div class="pm-row"><button type="button" class="vp-button vp-button--small" ${act('askSend', ref)}${sending ? ' disabled' : ''}>${sending ? 'Sending…' : 'Send to the chat'}</button>${button('Copy', act('askCopy', ref))}<button type="button" class="vp-button vp-button--small vp-button--tertiary" ${act('askCancel', ref)}>Cancel</button></div>
      ${ask.status === 'failed' ? '<div class="pm-ask-status pm-ask-ko" role="alert">The chat could not be reached from here: copy the message and paste it in the chat.</div>' : ''}</div>`;
  }
  const kindPill = (kind, label) => `<span class="pm-wi-type pm-w-pill${kind === 'person' ? ' ec-person' : ''}">${kind === 'person' ? avatar(label) : shape(kind)}${esc(kindLabel(kind))}</span>`;
  const closeButton = '<button type="button" class="vp-icon-button vp-icon-button--small vp-icon-button--tertiary ec-close" data-ec="closeCard" aria-label="Close" title="Close">✕</button>';
  const STATES = { candidate: ['To validate', POINT_COLOURS.todo], inactive: ['Inactive', POINT_COLOURS.task], archived: ['Archived', POINT_COLOURS.task] };

  function headHtml(ref, ctx, ui, { links, pages, documents, topics, topicCount }) {
    const { entity } = ctx, known = record(entity.kind, entity.id), state = viewKind(entity.kind) === 'insight' ? undefined : STATES[entity.status], page = pages.find((candidate) => candidate.absolutePath);
    const where = entity.kind === 'person' ? links.filter((entry) => entry.kind === 'team' && entry.reasons.some((reason) => reason.type === 'contributor_to' && reason.out)).map((entry) => entry.label) : [];
    const crumb = where.length ? where.join(', ') : parents(entity).map((parent) => parent.label || parent.id).join(' › ');
    const sub = [known?.createdAt ? `Added ${day(known.createdAt)}` : '', topics && topicCount ? plural(topicCount, 'topic') : '', documents ? entity.kind === 'person' ? `named in ${plural(documents, 'document')}` : plural(documents, 'document') : '', entity.kind === 'product' && entity.focusLevel === 'primary' ? 'one of your products' : ''].filter(Boolean).join(' · ');
    const item = (label, name, more = '') => `<button type="button" ${act(name, ref, more)}>${esc(label)}</button>`;
    const topic = viewKind(entity.kind) === 'topic';
    return `<header class="pm-wi-head"><div class="pm-wi-eyebrow">${kindPill(entity.kind, entity.label || entity.id)}${crumb ? `<span>${esc(crumb)}</span>` : ''}${state ? pill(state[1], state[0]) : ''}</div>
      <div class="pm-wi-title"><h1 class="vp-title-s">${esc(entity.label || entity.id)}</h1><div class="pm-row pm-wi-head-actions">${topic ? button('Open the topic', `data-ec="openTopic" data-target="${esc(ref)}"`) : ''}${button('Ask the agent', act('ask', ref), icons.sparkles)}${topic ? '' : button('Show in the graph', act('focus', ref))}
        <details class="pm-menu"><summary class="vp-icon-button vp-icon-button--small vp-icon-button--tertiary" aria-label="More actions" title="More actions">⋯</summary><div class="pm-menu-list">${item('Edit', 'edit')}${topic ? item('Show in the graph', 'focus') : ''}${item('Show everything around it', 'perimeter')}${page ? item('Open its page as a file', 'openWikiPage', attr('path', page.absolutePath)) : ''}${item('Open its workspace', 'workspace')}${item('Add a note', 'note')}${item('Add a document', 'capture')}</div></details>${closeButton}</div></div>
      ${sub ? `<p class="pm-caption pm-wi-sub">${esc(sub)}</p>` : ''}${askHtml(ref, ui)}</header>`;
  }

  /** Its pages, when they say more than their title and what the card already shows. */
  function pageFold(ref, ctx, ui, pages) {
    const written = (page) => pageBody(page.content).replace(/^# .*(\n|$)/, '').trim();
    const read = pages.filter((page) => written(page) && !same(written(page), ctx.entity.description));
    if (!read.length) return '';
    const updated = read.map((page) => page.updatedAt).filter(Boolean).sort().pop();
    const title = (page) => /^# +(.+)$/m.exec(pageBody(page.content))?.[1] || String(page.relativePath || '').split('/').pop().replace(/\.md$/, '');
    return `<details class="pm-fold" data-card-fold="page"${ui.folds?.page ? ' open' : ''}><summary>Whole page <span class="pm-caption">${esc([read.length > 1 ? plural(read.length, 'page') : '', updated ? `updated ${day(updated)}` : ''].filter(Boolean).join(' · '))}</span></summary><div class="pm-fold-body">${read.map((page) => `<article class="ec-page-text">${read.length > 1 ? `<h3>${esc(title(page))}</h3>` : ''}<div class="ep-doc">${markdown(written(page))}</div>${page.truncated ? '<p class="pm-caption">The page goes on: open the file to read all of it.</p>' : ''}${page.absolutePath ? link('Open the file', act('openWikiPage', ref, attr('path', page.absolutePath))) : ''}</article>`).join('')}</div></details>`;
  }

  return {
    linked,
    reasonWord,
    pageBody,
    day,
    kindPill,
    closeButton,
    /** The whole card. `composer` is the link form, when it is open. */
    html(ref, ctx, ui, composer = '') {
      const links = linked(ctx), pages = list(ctx.wikiPages), used = new Set(), kind = viewKind(ctx.entity.kind);
      // undefined while the topics are read; false when they cannot be: they then show as plain links.
      const topics = deps.topicsOf(ref);
      const blocks = topics === false ? [] : topicBlocks(ctx, links, topics);
      blocks.forEach((block) => block.refs.forEach((one) => used.add(one)));
      const tasks = openTasks(ctx), found = points(ctx), documents = history(ctx);
      const frame = frameHtml(ref, ctx, ui, links, used);
      const tasksFirst = ['person', 'team'].includes(kind);
      const main = [
        aboutHtml(ref, ctx, ui, links, pages),
        goalHtml(ref, ctx, ui),
        topicsHtml(ref, ui, blocks, topics),
        tasksFirst && tasks.length ? section(ref, ui, 'tasks', 'Tasks', `${tasks.length} open with ${shortName(ctx.entity)}`, taskRows(tasks)) : '',
        pointsHtml(ref, ui, found),
        historyHtml(ref, ctx, ui, documents)
      ].join('');
      const folds = `${!tasksFirst && tasks.length ? `<details class="pm-fold" data-card-fold="tasks"${ui.folds?.tasks ? ' open' : ''}><summary>Tasks <span class="pm-caption">${tasks.length} open</span></summary><div class="pm-fold-body">${taskRows(tasks)}</div></details>` : ''}${pageFold(ref, ctx, ui, pages)}`;
      const nothing = main || folds ? '' : '<p class="pm-caption">Nothing written about it yet. A note, a document or a link you add shows here.</p>';
      return `<div class="ec-page">${headHtml(ref, ctx, ui, { links, pages, documents: documents.length, topics, topicCount: blocks.find((block) => block.key === 'topics')?.refs.length || 0 })}${composer}<div class="pm-wi-layout"><div class="pm-wi-main">${main}${nothing}${folds ? `<div class="pm-folds">${folds}</div>` : ''}</div><aside class="pm-wi-aside"><div class="pm-wi-props">${frame}</div></aside></div></div>`;
    },
    /** While the card is read, or when it could not be. */
    statusHtml(ref, info, error, inWindow) {
      return `<div class="ec-page"><header class="pm-wi-head"><div class="pm-wi-eyebrow">${kindPill(info.kind, info.label || ref)}</div><div class="pm-wi-title"><h1 class="vp-title-s">${esc(info.label || ref)}</h1>${inWindow ? `<div class="pm-row pm-wi-head-actions">${closeButton}</div>` : ''}</div></header>${error
        ? `<div class="pm-wi-sec" role="alert"><p class="pm-said">Unable to load this entity.</p><p class="pm-caption">${esc(error)}</p><div>${button('Retry', act('retry', ref))}</div></div>`
        : '<p class="pm-caption" role="status">Loading entity context…</p>'}</div>`;
    }
  };
}

module.exports = { createEntityCard };
