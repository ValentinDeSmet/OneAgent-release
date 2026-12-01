// One board for Tasks and the Product board: the same controls (view, columns, rows, display,
// quick filters, filters, search), columns that fold when empty, rows that fold, cards dragged
// to another column, and one column at a time in a narrow panel. Each page brings its cards.
// It runs in the webview, serialised with Function#toString: it uses nothing from outside.
function createBoardView(spec) {
  const esc = spec.esc;
  const fields = spec.fields || [];
  const quick = spec.quick || [];
  const filterSpecs = spec.filters || [];
  const sorts = spec.sorts || [];
  let settings;
  let menu = '';
  let query = '';
  let shown;
  let drag;
  let suppressClick = false;
  const expanded = new Set();

  function defaults() {
    const view = spec.views[0];
    return { view: view.id, cols: view.cols, rows: view.rows || 'none', quick: [...(view.quick || [])], filters: {}, fields: fields.filter((field) => field.on !== false).map((field) => field.id), density: 'comfortable', empty: 'folded', done: 14, sort: sorts[0] ? sorts[0][0] : '', folded: [] };
  }
  /** Saved settings, kept only where they still make sense. */
  function normalize(value) {
    const out = defaults();
    const v = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const list = (raw, allowed) => Array.isArray(raw) ? [...new Set(raw.map(String))].filter((id) => !allowed || allowed.includes(id)).slice(0, 200) : undefined;
    if (spec.views.some((view) => view.id === v.view)) out.view = v.view;
    if (spec.columns[v.cols]) out.cols = v.cols;
    if (v.rows === 'none' || spec.rows[v.rows]) out.rows = v.rows;
    out.quick = list(v.quick, quick.map((item) => item.id)) || out.quick;
    out.fields = list(v.fields, fields.map((field) => field.id)) || out.fields;
    if (['comfortable', 'compact'].includes(v.density)) out.density = v.density;
    if (['folded', 'shown', 'hidden'].includes(v.empty)) out.empty = v.empty;
    if ([0, 7, 14].includes(v.done)) out.done = v.done;
    if (sorts.some(([id]) => id === v.sort)) out.sort = v.sort;
    out.folded = list(v.folded) || [];
    for (const filter of filterSpecs) {
      const chosen = list(v.filters && v.filters[filter.key]);
      if (chosen && chosen.length) out.filters[filter.key] = chosen;
    }
    return out;
  }
  // Saved settings arrive with the page's state, often after the board is created: they apply
  // until the person changes something here, after which this page's choices win.
  let seen;
  let touched = false;
  function sync() {
    const incoming = spec.initial ? spec.initial() : undefined;
    if (incoming === seen) return;
    seen = incoming;
    if (!touched && incoming) settings = normalize(incoming);
  }
  settings = normalize(undefined);
  sync();

  const has = (id) => settings.fields.includes(id);
  const column = () => spec.columns[settings.cols];
  function changed(focus) {
    touched = true;
    if (spec.save) spec.save(JSON.parse(JSON.stringify(settings)));
    rerender(focus);
  }
  function rerender(focus) {
    spec.rerender();
    if (!focus) return;
    const root = spec.root();
    const element = root && root.querySelector(focus.selector);
    if (!element) return;
    element.focus({ preventScroll: true });
    if (typeof focus.start === 'number') { try { element.setSelectionRange(focus.start, focus.end); } catch (error) { /* not a text field */ } }
  }

  /** The filters, the search and the quick filters; `skipQuick` counts what each quick filter would keep. */
  function passes(item, skipQuick) {
    for (const filter of filterSpecs) {
      const chosen = settings.filters[filter.key];
      if (!chosen || !chosen.length) continue;
      const values = [].concat(filter.of(item)).map((value) => String(value === undefined || value === null ? '' : value));
      if (!(values.length ? values : ['']).some((value) => chosen.includes(value))) return false;
    }
    if (query.trim() && spec.search) {
      const text = String(spec.search(item) || '').toLowerCase();
      if (!query.trim().toLowerCase().split(/\s+/).every((word) => text.includes(word))) return false;
    }
    if (!skipQuick) {
      for (const id of settings.quick) {
        const option = quick.find((candidate) => candidate.id === id);
        if (option && !option.test(item)) return false;
      }
    }
    return true;
  }
  const apply = (items) => { sync(); return items.filter((item) => passes(item)); };

  // Toolbar controls ---------------------------------------------------------------------------
  const pop = (id, html, end) => menu === id ? `<div class="bv-pop${end ? ' bv-pop-end' : ''}" data-bv-pop role="dialog">${html}</div>` : '';
  const segButtons = (key, options, current) => `<div class="bv-seg" role="group">${options.map(([id, text]) => `<button type="button" class="bv-seg-b${String(id) === String(current) ? ' on' : ''}" data-bv-set="${esc(key)}" data-bv-value="${esc(String(id))}" aria-pressed="${String(id) === String(current)}">${esc(text)}</button>`).join('')}</div>`;
  function viewEdited() {
    const view = spec.views.find((candidate) => candidate.id === settings.view);
    return Boolean(view) && (view.cols !== settings.cols || (view.rows || 'none') !== settings.rows || [...(view.quick || [])].sort().join() !== [...settings.quick].sort().join());
  }
  function controlsHtml(items, afterView = '') {
    sync();
    const view = spec.views.find((candidate) => candidate.id === settings.view) || spec.views[0];
    const base = items.filter((item) => passes(item, true));
    const viewMenu = `<div class="bv-ps"><b>Views</b>${spec.views.map((candidate) => `<button type="button" class="bv-opt${candidate.id === settings.view ? ' on' : ''}" data-bv-view="${esc(candidate.id)}"><span>${esc(candidate.label)}</span>${candidate.hint ? `<small>${esc(candidate.hint)}</small>` : ''}</button>`).join('')}</div>${viewEdited() ? `<button type="button" class="bv-linkish" data-bv-view="${esc(view.id)}">Reset “${esc(view.label)}”</button>` : ''}`;
    const options = (kind) => Object.entries(kind === 'cols' ? spec.columns : { none: { label: 'None' }, ...spec.rows });
    const choose = (kind) => `<div class="bv-ps"><b>${kind === 'cols' ? 'Columns by' : 'Rows by'}</b>${options(kind).map(([id, option]) => `<button type="button" class="bv-opt${id === settings[kind] ? ' on' : ''}" data-bv-${kind}="${esc(id)}"><span>${esc(option.label)}</span>${option.hint ? `<small>${esc(option.hint)}</small>` : ''}</button>`).join('')}</div>`;
    const rowsLabel = settings.rows === 'none' ? 'None' : spec.rows[settings.rows].label;
    const display = `<div class="bv-ps"><b>On the cards</b><div class="bv-toggles">${fields.map((field) => `<button type="button" class="bv-tog${has(field.id) ? ' on' : ''}" data-bv-field="${esc(field.id)}" aria-pressed="${has(field.id)}">${esc(field.label)}</button>`).join('')}</div></div>
      <div class="bv-ps"><b>Cards</b>${segButtons('density', [['comfortable', 'Comfortable'], ['compact', 'Compact']], settings.density)}</div>
      <div class="bv-ps"><b>Empty columns</b>${segButtons('empty', [['folded', 'Folded'], ['shown', 'Shown'], ['hidden', 'Hidden']], settings.empty)}</div>
      ${spec.doneColumn ? `<div class="bv-ps"><b>${esc(spec.doneLabel || 'Done')}</b>${segButtons('done', [[7, 'Last 7 days'], [14, 'Last 14 days'], [0, 'All']], settings.done)}</div>` : ''}
      ${sorts.length ? `<div class="bv-ps"><b>Inside a column</b>${segButtons('sort', sorts.map(([id, text]) => [id, text]), settings.sort)}</div>` : ''}
      <span class="bv-note">Saved for this page.</span>`;
    const chips = quick.map((option) => `<button type="button" class="bv-q${settings.quick.includes(option.id) ? ' on' : ''}" data-bv-quick="${esc(option.id)}" aria-pressed="${settings.quick.includes(option.id)}"${option.title ? ` title="${esc(option.title)}"` : ''}>${esc(option.label)}<em>${base.filter(option.test).length}</em></button>`).join('');
    return `<span class="bv-anchor"><button type="button" class="bv-view" data-bv-menu="view" aria-expanded="${menu === 'view'}" aria-haspopup="true">▦ ${esc(view.label)}${viewEdited() ? '<small> · edited</small>' : ''} ▾</button>${pop('view', viewMenu)}</span>${afterView}
      <span class="bv-anchor"><button type="button" class="bv-tb" data-bv-menu="cols" aria-expanded="${menu === 'cols'}" aria-haspopup="true">Columns: <b>${esc(column().label)}</b> ▾</button>${pop('cols', choose('cols'))}</span>
      <span class="bv-anchor"><button type="button" class="bv-tb${settings.rows !== 'none' ? ' on' : ''}" data-bv-menu="rows" aria-expanded="${menu === 'rows'}" aria-haspopup="true">Rows: <b>${esc(rowsLabel)}</b> ▾</button>${pop('rows', choose('rows'))}</span>
      <span class="bv-anchor"><button type="button" class="bv-tb" data-bv-menu="display" aria-expanded="${menu === 'display'}" aria-haspopup="true">Display ▾</button>${pop('display', display, true)}</span>
      ${chips ? `<span class="bv-quick" role="group" aria-label="Quick filters">${chips}</span>` : ''}`;
  }
  function filterCount() { return Object.values(settings.filters).reduce((sum, chosen) => sum + chosen.length, 0); }
  function filtersHtml(items) {
    sync();
    if (!filterSpecs.length) return '';
    const count = filterCount();
    const sections = filterSpecs.map((filter) => {
      const counts = new Map();
      for (const item of items) for (const value of [].concat(filter.of(item)).map((x) => String(x === undefined || x === null ? '' : x))) counts.set(value, (counts.get(value) || 0) + 1);
      const options = filter.options ? filter.options(items) : [...counts.keys()].map((value) => ({ value, label: value || 'None' }));
      const chosen = settings.filters[filter.key] || [];
      if (!options.length) return '';
      return `<div class="bv-ps"><b>${esc(filter.label)}</b><div class="bv-checks">${options.map((option) => `<label class="bv-check-row"><input type="checkbox" data-vp-native data-bv-filter="${esc(filter.key)}" value="${esc(option.value)}"${chosen.includes(option.value) ? ' checked' : ''}>${option.icon || ''}<span>${esc(option.label)}</span><em>${counts.get(option.value) || 0}</em></label>`).join('')}</div></div>`;
    }).join('');
    return `<span class="bv-anchor"><button type="button" class="bv-tb${count ? ' on' : ''}" data-bv-menu="filters" aria-expanded="${menu === 'filters'}" aria-haspopup="true">Filters${count ? ` <span class="bv-n">${count}</span>` : ''} ▾</button>${pop('filters', `${sections}<div class="bv-pfoot"><button type="button" class="bv-linkish" data-bv-clear-filters${count ? '' : ' disabled'}>Clear all</button><span class="bv-note">The board follows these filters.</span></div>`)}</span>`;
  }
  const searchHtml = (placeholder) => `<input class="bv-search" type="search" data-vp-native data-bv-search placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}" value="${esc(query)}">`;

  // Board -------------------------------------------------------------------------------------
  function headHtml(value, count) {
    return `<header class="bv-head"><span class="bv-dot" style="--c:${esc(value.color || '#adb5bd')}"></span><b>${esc(value.label)}</b><span class="bv-count">${count}</span>${value.hint ? `<span class="bv-hint">${esc(value.hint)}</span>` : ''}${spec.add && (!spec.canAdd || spec.canAdd(settings.cols, value.id)) ? `<button type="button" class="bv-add" data-bv-add="${esc(value.id)}" title="Add to ${esc(value.label)}" aria-label="Add to ${esc(value.label)}">+</button>` : ''}</header>`;
  }
  function canDrop(value) {
    const col = column();
    return Boolean(col.drop) && (!col.canDrop || col.canDrop(value.id));
  }
  function columnHtml(value, list, lane, slim) {
    const key = `${lane || ''}|${value.id}`;
    const attrs = `data-bv-col="${esc(value.id)}"${lane !== undefined ? ` data-bv-in="${esc(lane)}"` : ''}${canDrop(value) ? ' data-bv-drop' : ''}`;
    const isShown = value.id === shown ? ' shown' : '';
    if (slim) {
      return `<section class="bv-col bv-slim${isShown}" ${attrs} title="${esc(value.label)}: empty${canDrop(value) ? ', drop a card here' : ''}">${lane === undefined ? `<span class="bv-v">${esc(value.label)}</span><span class="bv-count">0</span>` : ''}</section>`;
    }
    let cards = list;
    let more = '';
    if (!expanded.has(key)) {
      const trimmed = spec.trim ? spec.trim(value.id, list, settings) : undefined;
      if (trimmed && trimmed.hidden) { cards = trimmed.list; more = trimmed.label || `Show ${trimmed.hidden} more`; }
      const limit = spec.limit || 40;
      if (!more && cards.length > limit) { more = `Show ${cards.length - limit} more`; cards = cards.slice(0, limit); }
    }
    const draggable = Boolean(column().drop);
    return `<section class="bv-col${isShown}" ${attrs}>${lane === undefined ? headHtml(value, list.length) : ''}${lane === undefined && spec.columnTop ? spec.columnTop(settings.cols, value.id, list) : ''}${cards.map((item) => spec.card(item, has, draggable)).join('')}${more ? `<button type="button" class="bv-more" data-bv-more="${esc(key)}">${esc(more)}</button>` : ''}${!list.length && lane !== undefined ? '' : ''}</section>`;
  }
  function boardHtml(items) {
    sync();
    const col = column();
    const values = col.values(items);
    const sorter = (sorts.find(([id]) => id === settings.sort) || [])[2];
    const groups = new Map(values.map((value) => [value.id, []]));
    for (const item of items) { const id = col.of(item); if (groups.has(id)) groups.get(id).push(item); }
    if (sorter) for (const list of groups.values()) list.sort(sorter);
    const visible = values.filter((value) => settings.empty !== 'hidden' || groups.get(value.id).length);
    if (!visible.length) return `<p class="bv-empty">${esc(spec.emptyText || 'Nothing here.')}</p>`;
    if (!visible.some((value) => value.id === shown)) shown = (visible.find((value) => groups.get(value.id).length) || visible[0]).id;
    const slim = (value) => settings.empty === 'folded' && !groups.get(value.id).length;
    const template = visible.map((value) => slim(value) ? '44px' : 'var(--bv-colw)').join(' ');
    const switcher = `<div class="bv-switch" role="group" aria-label="Column shown">${visible.map((value) => `<button type="button" class="bv-show${value.id === shown ? ' on' : ''}" data-bv-show="${esc(value.id)}" aria-pressed="${value.id === shown}"><i style="--c:${esc(value.color || '#adb5bd')}"></i>${esc(value.label)}<em>${groups.get(value.id).length}</em></button>`).join('')}</div>`;
    const wrap = (inner) => `<div class="bv${settings.density === 'compact' ? ' bv-compact' : ''}" data-bv-board="${esc(spec.id)}">${switcher}<div class="bv-scroll"${spec.scrollAttrs ? ` ${spec.scrollAttrs}` : ''}>${inner}</div></div>`;
    if (settings.rows === 'none' || !spec.rows[settings.rows]) {
      return wrap(`<div class="bv-cols" style="grid-template-columns:${template}">${visible.map((value) => columnHtml(value, groups.get(value.id), undefined, slim(value))).join('')}</div>`);
    }
    const rows = spec.rows[settings.rows];
    const lanes = rows.values(items).filter((lane) => items.some((item) => rows.of(item) === lane.id));
    const heads = `<div class="bv-cols bv-heads" style="grid-template-columns:${template}">${visible.map((value) => slim(value)
      ? `<div class="bv-slim bv-slim-head${value.id === shown ? ' shown' : ''}" title="${esc(value.label)}: empty" aria-label="${esc(value.label)}: empty"><span class="bv-dot" style="--c:${esc(value.color || '#adb5bd')}"></span><span class="bv-count">0</span></div>`
      : `<div class="bv-headcell${value.id === shown ? ' shown' : ''}">${headHtml(value, groups.get(value.id).length)}</div>`).join('')}</div>`;
    const laneHtml = (lane) => {
      const inLane = items.filter((item) => rows.of(item) === lane.id);
      const folded = settings.folded.includes(`${settings.rows}:${lane.id}`);
      const meta = spec.laneMeta ? spec.laneMeta(inLane) : `${inLane.length}`;
      return `<section class="bv-lane${folded ? ' folded' : ''}"><button type="button" class="bv-lanehead" data-bv-lane="${esc(lane.id)}" aria-expanded="${!folded}"><span class="bv-caret" aria-hidden="true">${folded ? '▸' : '▾'}</span>${lane.icon || ''}<b>${esc(lane.label)}</b><span class="bv-meta">${esc(meta)}</span></button>${folded ? '' : `<div class="bv-cols" style="grid-template-columns:${template}">${visible.map((value) => {
        const list = inLane.filter((item) => col.of(item) === value.id);
        if (sorter) list.sort(sorter);
        return slim(value) ? columnHtml(value, list, lane.id, true) : columnHtml(value, list, lane.id, false);
      }).join('')}</div>`}</section>`;
    };
    return wrap(`<div class="bv-rows">${heads}${lanes.map(laneHtml).join('')}</div>`);
  }

  // Interactions ------------------------------------------------------------------------------
  function focusOf(element) {
    if (!element) return undefined;
    const attr = [...element.attributes].find((candidate) => candidate.name.startsWith('data-bv-'));
    if (!attr) return undefined;
    return { selector: attr.value ? `[${attr.name}="${attr.value.replace(/"/g, '\\"')}"]` : `[${attr.name}]`, start: element.selectionStart, end: element.selectionEnd };
  }
  function openCard(card) {
    if (spec.open) spec.open(card.dataset.bvCard);
  }
  function startDrag(card, event) {
    if (!column().drop || event.button !== 0 || event.target.closest('button, a, input, select, textarea')) return;
    drag = { id: card.dataset.bvCard, card, x: event.clientX, y: event.clientY, active: false, target: undefined };
    const doc = card.ownerDocument;
    const move = (moveEvent) => {
      if (!drag) return;
      if (!drag.active && Math.hypot(moveEvent.clientX - drag.x, moveEvent.clientY - drag.y) < 7) return;
      drag.active = true;
      drag.card.classList.add('bv-dragging');
      const under = doc.elementFromPoint ? doc.elementFromPoint(moveEvent.clientX, moveEvent.clientY) : null;
      const target = under && under.closest ? under.closest('[data-bv-drop]') : null;
      if (target !== drag.target) {
        if (drag.target) drag.target.classList.remove('bv-over');
        drag.target = target || undefined;
        if (drag.target) drag.target.classList.add('bv-over');
      }
    };
    const end = () => {
      doc.removeEventListener('pointermove', move);
      doc.removeEventListener('pointerup', end);
      doc.removeEventListener('pointercancel', cancel);
      const done = drag;
      drag = undefined;
      if (!done) return;
      done.card.classList.remove('bv-dragging');
      if (done.target) done.target.classList.remove('bv-over');
      if (!done.active) return;
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
      if (done.target) column().drop(done.id, done.target.dataset.bvCol, done.target.dataset.bvIn);
    };
    const cancel = () => { if (drag) { drag.card.classList.remove('bv-dragging'); if (drag.target) drag.target.classList.remove('bv-over'); } drag = undefined; doc.removeEventListener('pointermove', move); doc.removeEventListener('pointerup', end); doc.removeEventListener('pointercancel', cancel); };
    doc.addEventListener('pointermove', move);
    doc.addEventListener('pointerup', end);
    doc.addEventListener('pointercancel', cancel);
  }
  function setValue(key, raw) {
    if (key === 'done') settings.done = Number(raw);
    else settings[key] = raw;
  }
  function bind(root) {
    if (!root || root.dataset.bvBound === spec.id) return;
    root.dataset.bvBound = spec.id;
    // A click that ends a drag opens nothing.
    root.addEventListener('click', (event) => {
      if (suppressClick && event.target.closest('[data-bv-card]')) { event.preventDefault(); event.stopPropagation(); }
    }, true);
    root.addEventListener('click', (event) => {
      const target = event.target;
      if (menu && !target.closest('[data-bv-pop]') && !target.closest('[data-bv-menu]')) { menu = ''; rerender(); return; }
      const button = target.closest('button');
      const data = button ? button.dataset : {};
      const focus = focusOf(button);
      if (data.bvMenu) { menu = menu === data.bvMenu ? '' : data.bvMenu; rerender(focus); return; }
      if (data.bvView) {
        const view = spec.views.find((candidate) => candidate.id === data.bvView);
        if (view) Object.assign(settings, { view: view.id, cols: view.cols, rows: view.rows || 'none', quick: [...(view.quick || [])] });
        menu = '';
        changed();
        return;
      }
      if (data.bvCols) { settings.cols = data.bvCols; menu = ''; changed(); return; }
      if (data.bvRows) { settings.rows = data.bvRows; menu = ''; changed(); return; }
      if (data.bvField) { settings.fields = has(data.bvField) ? settings.fields.filter((id) => id !== data.bvField) : [...settings.fields, data.bvField]; changed(focus); return; }
      if (data.bvSet) { setValue(data.bvSet, data.bvValue); changed(focus); return; }
      if (data.bvQuick) { settings.quick = settings.quick.includes(data.bvQuick) ? settings.quick.filter((id) => id !== data.bvQuick) : [...settings.quick, data.bvQuick]; changed(focus); return; }
      if (data.bvClearFilters !== undefined) { settings.filters = {}; changed(); return; }
      if (data.bvLane) { const key = `${settings.rows}:${data.bvLane}`; settings.folded = settings.folded.includes(key) ? settings.folded.filter((id) => id !== key) : [...settings.folded, key]; changed(focus); return; }
      if (data.bvShow) { shown = data.bvShow; rerender(focus); return; }
      if (data.bvMore) { expanded.add(data.bvMore); rerender(); return; }
      if (data.bvAdd !== undefined && spec.add) { spec.add(settings.cols, data.bvAdd); return; }
      if (data.bvAct && spec.action) { event.stopPropagation(); spec.action(data.bvAct, data.bvId); return; }
      if (button && !button.matches('[data-bv-card]')) return;
      const card = target.closest('[data-bv-card]');
      if (card && !target.closest('a')) openCard(card);
    });
    root.addEventListener('change', (event) => {
      const input = event.target;
      if (!input.dataset || !input.dataset.bvFilter) return;
      const key = input.dataset.bvFilter, value = input.value, chosen = settings.filters[key] || [];
      settings.filters[key] = input.checked ? [...new Set([...chosen, value])] : chosen.filter((item) => item !== value);
      if (!settings.filters[key].length) delete settings.filters[key];
      changed(focusOf(input));
    });
    root.addEventListener('input', (event) => {
      if (!event.target.dataset || event.target.dataset.bvSearch === undefined) return;
      query = event.target.value;
      rerender(focusOf(event.target));
    });
    root.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menu) { const opener = `[data-bv-menu="${menu}"]`; menu = ''; rerender({ selector: opener }); return; }
      const card = event.target.closest && event.target.closest('[data-bv-card]');
      if (card && event.target === card && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); openCard(card); }
    });
    root.addEventListener('pointerdown', (event) => {
      const card = event.target.closest && event.target.closest('[data-bv-card]');
      if (card) startDrag(card, event);
    });
  }

  // Shared pieces of a card, so both pages read the same.
  function day(iso) {
    const text = String(iso || '').slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(text) ? new Date(`${text}T12:00:00`) : undefined;
  }
  function todayDate() { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12); }
  function daysFromToday(iso) { const date = day(iso); return date ? Math.round((date - todayDate()) / 864e5) : undefined; }
  // A deadline in words; `flags` lets a page that knows better (its own overdue rule) decide.
  function dueChip(iso, prefix = '', flags = {}) {
    const n = daysFromToday(iso);
    if (n === undefined) return '';
    const date = day(iso);
    const late = flags.late !== undefined ? Boolean(flags.late) : n < 0;
    const soon = !late && (flags.soon !== undefined ? Boolean(flags.soon) : n <= 1);
    const text = late ? `Overdue · ${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : `${prefix ? `${prefix} ` : ''}${n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 1 && n < 7 ? date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }) : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
    return `<span class="bv-chip${late ? ' late' : soon ? ' soon' : ''}" title="${esc(`${prefix || 'Due'} ${String(iso).slice(0, 10)}`)}">◷ ${esc(text.charAt(0).toUpperCase() + text.slice(1))}</span>`;
  }
  function initials(name) {
    const words = String(name || '').replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean);
    return ((words[0] || '?')[0] + (words.length > 1 ? words[words.length - 1][0] : (words[0] || '')[1] || '')).toUpperCase();
  }
  function avatars(names) {
    const list = (names || []).filter(Boolean).slice(0, 3);
    if (!list.length) return '';
    const hue = (name) => [...String(name)].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 360;
    return `<span class="bv-avs" title="${esc(names.join(', '))}">${list.map((name) => `<span class="bv-av" style="--h:${hue(name)}">${esc(initials(name))}</span>`).join('')}</span>`;
  }
  // Up to six steps as segments; a longer workflow as a thin bar.
  function stepSegments(index, total) {
    const n = Math.max(1, Number(total) || 1), at = Math.max(0, Math.min(n, Number(index) || 0));
    if (n > 6) return `<span class="bv-prog" title="Step ${at} of ${n}" aria-label="Step ${at} of ${n}"><i style="width:${Math.round(at / n * 100)}%"></i></span>`;
    return `<span class="bv-segs" title="Step ${at} of ${n}" aria-label="Step ${at} of ${n}">${Array.from({ length: n }, (_, i) => `<i class="${i < at ? 'on' : ''}"></i>`).join('')}</span>`;
  }

  return {
    id: spec.id,
    settings: () => settings,
    load(value) { settings = normalize(value); touched = false; seen = value; },
    apply,
    controlsHtml,
    filtersHtml,
    searchHtml,
    boardHtml,
    bind,
    closeMenu() { menu = ''; },
    dueChip,
    daysFromToday,
    avatars,
    stepSegments
  };
}
if (typeof module !== 'undefined') module.exports = { createBoardView };
