// DOM table renderer shared by both hosts. All state belongs to the saved view;
// selections and popover searches are temporary and never activate agent context.
function createMemoryTable(api, createTableColumns) {
  const { root, esc, columns } = api;
  const $ = (selector, node = root) => node.querySelector(selector);
  let page = 1, fingerprint = '', visible = [], selected = new Set(), menuColumn, menuSearch = '', optionLimit = 80;
  const layout = createTableColumns({ root, columns, required: ['title', 'open'], leadingWidth: 40, config: api.config, isFiltered: columnFilters, changed: api.changed, vertical: true,
    onHide(key) { if (api.config().sort === key) { api.config().sort = 'title'; api.config().direction = 'asc'; } } });
  const collator = new Intl.Collator("fr", { numeric: true, sensitivity: "base" });
  const menu = document.createElement('div');
  menu.className = 'memory-column-menu'; menu.hidden = true; menu.setAttribute('role', 'dialog');
  document.body.append(menu);
  const columnButton = key => [...root.querySelectorAll('[data-column-menu]')].find(button => button.dataset.columnMenu === key);
  function closeMenu(restore = false) {
    const button = columnButton(menuColumn); button?.setAttribute("aria-expanded", "false"); menu.hidden = true; menuColumn = undefined;
    if (restore) button?.focus();
  }
  function positionMenu() {
    const anchor = columnButton(menuColumn); if (!anchor) return closeMenu();
    const rect = anchor.getBoundingClientRect(), width = Math.min(320, window.innerWidth - 32);
    menu.style.width = width + 'px';
    menu.style.left = Math.max(16, Math.min(rect.left, window.innerWidth - width - 16)) + 'px';
    const space = window.innerHeight - rect.bottom - 16;
    menu.style.top = (space >= 220 ? rect.bottom + 5 : Math.max(16, rect.top - Math.min(menu.scrollHeight || 400, window.innerHeight - 32) - 5)) + 'px';
    menu.style.maxHeight = Math.max(160, space >= 220 ? space - 5 : rect.top - 32) + 'px';
  }
  document.addEventListener('pointerdown', event => {
    if (!menu.hidden && !menu.contains(event.target) && !event.target.closest('[data-column-menu]')) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) { event.preventDefault(); closeMenu(true); }
  });
  window.addEventListener('resize', () => { if (!menu.hidden) positionMenu(); });
  function updateSelection() {
    const byId = new Map(api.entries().map(entry => [entry.id, entry]));
    selected = new Set([...selected].filter(id => byId.has(id)));
    root.querySelectorAll('[data-memory-id]').forEach(row => {
      const checked = selected.has(row.dataset.memoryId);
      row.classList.toggle('selected', checked);
      const checkbox = $('[data-row-select]', row); if (checkbox) checkbox.checked = checked;
    });
    const count = $('#memorySelectedCount'); if (count) count.textContent = selected.size ? selected.size + ' selected' : '';
    const clear = $('#memoryClearSelection'); if (clear) clear.hidden = !selected.size;
    const bulk = $('#memoryBulk'); if (bulk) bulk.hidden = !selected.size;
    const all = $('#memorySelectPage');
    if (all) { const n = visible.filter(entry => selected.has(entry.id)).length; all.checked = n > 0 && n === visible.length; all.indeterminate = n > 0 && n < visible.length; all.disabled = !visible.length; }
  }
  function select(entry, extend) {
    if (extend) { if (selected.has(entry.id)) selected.delete(entry.id); else selected.add(entry.id); }
    else selected = new Set([entry.id]);
    updateSelection();
  }
  function setSort(key, direction) {
    const config = api.config(); config.sort = key; config.direction = direction;
    api.changed();
  }
  function columnFilters(key) {
    const config = api.config(), column = columns[key];
    if (column.field) return config[column.field].length;
    if (key === 'title' || key === 'location') return config[key + 'Query'] ? 1 : 0;
    if (key === 'updatedAt' || key === 'createdAt') return Number(Boolean(config[key + 'From'] || config[key + 'To']));
    return 0;
  }
  function menuOptions() {
    if (!menuColumn || !columns[menuColumn].field) return;
    const field = columns[menuColumn].field, config = api.config();
    const items = api.options(field).filter(item => api.normalize(item.label).includes(api.normalize(menuSearch)));
    const target = $('[data-filter-options]', menu);
    target.innerHTML = items.slice(0, optionLimit).map(item => '<label class="memory-check"><input type="checkbox" data-filter-value="' + esc(item.value) + '"' + (config[field].includes(item.value) ? ' checked' : '') + '><span>' + esc(item.label) + '</span><small>' + item.count + '</small></label>').join('') || '<p class="memory-muted">No value</p>';
    if (items.length > optionLimit) target.innerHTML += '<button type="button" class="memory-button" data-more-options>Show more (' + optionLimit + ' / ' + items.length + ')</button>';
    target.querySelectorAll('[data-filter-value]').forEach(input => input.addEventListener('change', () => {
      const value = input.dataset.filterValue;
      config[field] = input.checked ? [...new Set([...config[field], value])] : config[field].filter(item => item !== value);
      api.changed();
      [...menu.querySelectorAll('[data-filter-value]')].find(item => item.dataset.filterValue === value)?.focus();
    }));
    $('[data-more-options]', target)?.addEventListener('click', () => { optionLimit += 80; menuOptions(); });
  }
  function renderMenu() {
    if (!menuColumn) return;
    const key = menuColumn, config = api.config(), column = columns[key];
    const focused = menu.contains(document.activeElement) ? document.activeElement.dataset.filterInput : undefined;
    menu.setAttribute('aria-label', 'Sort and filter: ' + column.label);
    menu.innerHTML = '<strong>' + esc(column.label) + '</strong><div class="memory-column-sorts"><button class="memory-button" type="button" data-sort-direction="asc" aria-pressed="' + (config.sort === key && config.direction === 'asc') + '">↑ Ascending</button><button class="memory-button" type="button" data-sort-direction="desc" aria-pressed="' + (config.sort === key && config.direction === 'desc') + '">↓ Descending</button></div>';
    if (column.field) {
      menu.innerHTML += '<input class="control" type="search" data-filter-input="search" placeholder="Search a value…" aria-label="Search in ' + esc(column.label) + '" value="' + esc(menuSearch) + '"><div data-filter-options class="memory-column-options"></div>';
    } else if (['updatedAt', 'createdAt'].includes(key)) {
      menu.innerHTML += '<label>From<input type="date" data-filter-input="from" value="' + esc(config[key + 'From']) + '"></label><label>Until<input type="date" data-filter-input="to" value="' + esc(config[key + 'To']) + '"></label><p class="memory-muted">Unknown dates stay at the end of the sort and are excluded when a period is filtered.</p>';
    } else {
      menu.innerHTML += '<form data-text-filter><label>Contains<input class="control" type="search" data-filter-input="query" value="' + esc(config[key + 'Query']) + '" placeholder="Search in this column…"></label><button type="submit" class="memory-button">Apply</button></form>';
    }
    menu.innerHTML += '<button type="button" class="memory-button" data-clear-column>Clear this column’s filter</button>';
    menu.querySelectorAll('[data-sort-direction]').forEach(button => button.addEventListener('click', () => setSort(key, button.dataset.sortDirection)));
    $('[data-filter-input="search"]', menu)?.addEventListener('input', event => { menuSearch = event.target.value; optionLimit = 80; menuOptions(); });
    $('[data-text-filter]', menu)?.addEventListener('submit', event => { event.preventDefault(); config[key + 'Query'] = $('[data-filter-input="query"]', menu).value; api.changed(); });
    for (const [input, suffix] of [['from', 'From'], ['to', 'To']]) $('[data-filter-input="' + input + '"]', menu)?.addEventListener('change', event => { config[key + suffix] = event.target.value; api.changed(); });
    $('[data-clear-column]', menu).addEventListener('click', () => {
      if (column.field) config[column.field] = [];
      else if (['updatedAt', 'createdAt'].includes(key)) { config[key + 'From'] = ''; config[key + 'To'] = ''; }
      else config[key + 'Query'] = '';
      api.changed();
    });
    menuOptions(); menu.hidden = false; positionMenu();
    if (focused) $('[data-filter-input="' + focused + '"]', menu)?.focus();
  }
  function openMenu(key) {
    if (menuColumn === key) return closeMenu(true);
    closeMenu();
    menuColumn = key; columnButton(key)?.setAttribute('aria-expanded','true'); menuSearch = ''; optionLimit = 80; renderMenu();
    $('input', menu)?.focus();
  }
  // Groups, Productboard-style: by level (the graph's), by product, by type, or none. A header folds its group.
  const GROUPINGS = [['level', 'By level'], ['product', 'By product'], ['kind', 'By type'], ['none', 'Flat']];
  let folded = new Set(), columnsOpen = false;
  function groupOf(entry) {
    const config = api.config(), details = api.details?.(entry) || {};
    if (config.group === 'level') { const [id, title] = details.level || ['docs', 'Documents & follow-up']; return { key: 'level:' + id, title, rank: Math.max(0, api.levels.findIndex(([level]) => level === id)) }; }
    if (config.group === 'product') { const product = (details.belongs || []).find(item => item.kind === 'product' && !item.also) || (details.belongs || []).find(item => item.kind === 'product'); return product ? { key: 'product:' + product.label, title: product.label, rank: 0, name: product.label } : { key: 'product:', title: 'No product', rank: 1, name: '' }; }
    if (config.group === 'kind') return { key: 'kind:' + entry.kind, title: api.label(entry.kind), rank: 0, name: api.label(entry.kind) };
    return undefined;
  }
  function compare(a, b) {
    const config = api.config(), left = api.value(a, config.sort), right = api.value(b, config.sort);
    const ga = groupOf(a), gb = groupOf(b);
    if (ga && gb && ga.key !== gb.key) return ga.rank - gb.rank || String(ga.name || '').localeCompare(String(gb.name || ''), 'fr');
    if (!left !== !right) return left ? -1 : 1;
    return collator.compare(String(left), String(right)) * (config.direction === 'desc' ? -1 : 1) || a.id.localeCompare(b.id);
  }
  const titleAction = entry => entry.taskId || entry.noteId || entry.detailRef || entry.nodeId ? 'inspect' : entry.file ? 'file' : entry.url ? 'url' : '';
  const initials = name => String(name || '?').split(/[\s._-]+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '?';
  const COLOURS = ['#0ca678', '#3643ba', '#7048e8', '#d6336c', '#1c7ed6', '#e8590c', '#2f9e44', '#ae3ec9'];
  const colour = name => COLOURS[[...String(name)].reduce((sum, char) => sum + char.charCodeAt(0), 0) % COLOURS.length];
  function relative(iso) {
    const time = Date.parse(iso || ''); if (!Number.isFinite(time)) return '';
    const days = Math.floor((Date.now() - time) / 86400000), date = new Date(time);
    if (days <= 0) return 'Today'; if (days === 1) return 'Yesterday'; if (days < 7) return days + ' days ago';
    return date.toLocaleDateString('en-GB', date.getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function cell(entry, key) {
    const details = api.details?.(entry) || {};
    // The whole name cell is the button: it opens what the row stands for (its card, task or note, otherwise its file or source).
    if (key === 'title') {
      const action = titleAction(entry), kind = (entry.kinds || [entry.kind]).map(api.label)[0];
      const forms = entry.representations?.length > 1 ? '<span class="memory-representations" title="Same file: ' + esc(entry.representations.map(item => item.title).join(' · ')) + '">' + entry.representations.length + ' representations</span>' : '';
      return '<button type="button" class="memory-title"' + (action ? ' data-memory-action="' + action + '"' : ' data-select-title') + ' title="' + esc(action === 'inspect' ? 'Open the card: ' : action ? 'Open: ' : '') + esc(entry.title) + '">' +
        '<span class="memory-name-icon">' + (details.icon || '') + '</span><span class="memory-name-text">' + esc(entry.title) + '</span>' +
        '<span class="memory-name-sub"><b>' + esc(kind) + '</b>' + (details.path ? '<span>' + esc(details.path) + '</span>' : '') + '</span></button>' + forms;
    }
    if (key === 'kind') return (entry.kinds || [entry.kind]).map(kind => '<span class="memory-kind">' + esc(api.label(kind)) + '</span>').join(' ');
    if (key === 'labels') return '<span title="' + esc(entry.labels.join(' · ')) + '">' + esc(entry.labels.join(' · ') || '—') + '</span>';
    if (key === 'belongs') { const items = details.belongs || []; return items.length ? '<span class="memory-pill' + (items[0].also ? ' also' : '') + '" title="' + esc(items.map(item => item.label + (item.also ? ' (also concerns)' : '')).join(', ')) + '"><i class="memory-pill-dot memory-dot-' + esc(items[0].kind) + '"></i>' + esc(items[0].label) + '</span>' + (items.length > 1 ? '<span class="memory-more">+' + (items.length - 1) + '</span>' : '') : '<span class="memory-muted">—</span>'; }
    if (key === 'status') { const status = api.statusOf?.(entry); return status?.label ? '<span class="memory-status memory-tone-' + esc(status.tone || 'quiet') + '" title="' + esc(status.label) + '">' + esc(status.label) + '</span>' : '<span class="memory-muted">—</span>'; }
    if (key === 'people') { const people = details.people || []; return people.length ? '<span class="memory-people" title="' + esc(people.join(', ')) + '">' + people.slice(0, 3).map(name => '<span class="memory-avatar" style="background:' + colour(name) + '">' + esc(initials(name)) + '</span>').join('') + (people.length > 3 ? '<span class="memory-more">+' + (people.length - 3) + '</span>' : '') + '</span>' : '<span class="memory-muted">—</span>'; }
    if (key === 'links' || key === 'evidence') return details[key] ? '<span class="memory-count" title="' + details[key] + (key === 'links' ? ' links' : ' pieces of evidence') + '"><b>' + details[key] + '</b>' + (key === 'links' ? ' ⇄' : '') + '</span>' : '<span class="memory-muted">—</span>';
    if (key === 'createdAt' || key === 'updatedAt') return entry[key] && Number.isFinite(Date.parse(entry[key])) ? '<time class="memory-date" datetime="' + esc(entry[key]) + '" title="' + esc(new Date(entry[key]).toLocaleString('en-GB')) + '">' + esc(relative(entry[key])) + '</time>' : '<span class="memory-muted">—</span>';
    if (key === 'open') {
      // Quiet actions, shown on hover: the document, the source, the card, the graph.
      const actions = [];
      if (entry.file) actions.push('<button type="button" class="memory-act" data-memory-action="file" title="Open the ' + (/\.(md|markdown)$/i.test(entry.file) ? 'Markdown' : 'file') + '" aria-label="Open the ' + (/\.(md|markdown)$/i.test(entry.file) ? 'Markdown' : 'file') + '">↗</button>');
      if (entry.url) actions.push('<button type="button" class="memory-act" data-memory-action="url" title="Open the source" aria-label="Open the source">⧉</button>');
      if (entry.taskId || entry.noteId || entry.detailRef || entry.nodeId) actions.push('<button type="button" class="memory-act" data-memory-action="inspect" title="Open the ' + (entry.taskId ? 'task' : entry.noteId ? 'note' : 'card') + '" aria-label="Open the ' + (entry.taskId ? 'task' : entry.noteId ? 'note' : 'card') + '">▤</button>');
      if (entry.detailRef || entry.nodeId) actions.push('<button type="button" class="memory-act" data-memory-graph title="Show in the graph" aria-label="Show in the graph">◎</button>');
      return '<div class="memory-row-actions">' + actions.join('') + '</div>';
    }
    return '<span title="' + esc(api.value(entry, key)) + '">' + esc(api.value(entry, key) || '—') + '</span>';
  }
  function render() {
    const config = api.config(), entries = api.entries();
    const nextFingerprint = JSON.stringify([api.query(), config]); if (fingerprint !== nextFingerprint) { page = 1; fingerprint = nextFingerprint; }
    const filtered = entries.filter(entry => api.matches(entry)).sort(compare);
    // A folded group keeps its header in the pages; its rows leave.
    const counts = new Map(), items = [];
    for (const entry of filtered) { const group = groupOf(entry); if (group) counts.set(group.key, (counts.get(group.key) || 0) + 1); }
    const seen = new Set();
    for (const entry of filtered) { const group = groupOf(entry); if (group && folded.has(group.key)) { if (!seen.has(group.key)) { seen.add(group.key); items.push({ group }); } continue; } items.push({ entry, group }); }
    const pages = Math.max(1, Math.ceil(items.length / 80)); page = Math.min(page, pages);
    const pageItems = items.slice((page - 1) * 80, page * 80);
    visible = pageItems.filter(item => item.entry).map(item => item.entry);
    const keys = layout.visible();
    const tableWidth = 40 + keys.reduce((sum,key) => sum + (config.widths[key] || columns[key].width), 0);
    const oldScroll = $('.memory-table-scroll'); const scroll = oldScroll ? { top: oldScroll.scrollTop, left: oldScroll.scrollLeft } : { top: 0, left: 0 };
    let previousGroup;
    const rows = pageItems.map(item => {
      const group = item.group, header = group && group.key !== previousGroup ? '<tr class="memory-group-row"><th colspan="' + (keys.length + 1) + '" scope="rowgroup"><button type="button" class="memory-group-toggle" data-group-fold="' + esc(group.key) + '" aria-expanded="' + !folded.has(group.key) + '"><span class="memory-group-chev" aria-hidden="true">' + (folded.has(group.key) ? '▸' : '▾') + '</span>' + esc(group.title) + '<span class="memory-group-count">' + (counts.get(group.key) || 0) + '</span></button></th></tr>' : '';
      if (group) previousGroup = group.key;
      if (!item.entry) return header;
      const entry = item.entry;
      return header + '<tr class="memory-row" data-memory-id="' + esc(entry.id) + '"><td class="memory-select-cell"><input type="checkbox" data-row-select aria-label="Select ' + esc(entry.title) + '"></td>' + keys.map(key => '<td data-column="' + key + '">' + cell(entry, key) + '</td>').join('') + '</tr>';
    }).join('');
    const groupBar = '<div class="memory-group-seg" role="group" aria-label="Group the rows">' + GROUPINGS.map(([id, title]) => '<button type="button" class="memory-group-b" data-memory-group="' + id + '" aria-pressed="' + (config.group === id) + '">' + title + '</button>').join('') + '</div>';
    const columnsMenu = '<div class="memory-columns-anchor"><button type="button" class="memory-columns-button" id="memoryColumnsButton" aria-expanded="' + columnsOpen + '" aria-haspopup="dialog">Columns ▾</button>' + (columnsOpen ? '<div class="memory-columns-pop" role="dialog" aria-label="Columns"><div class="memory-columns-head"><strong>Columns</strong><span class="memory-muted">Drag to reorder · saved with the view</span></div><div id="memoryColumnSettings" class="memory-column-settings"></div><button type="button" class="memory-button" data-columns-reset>Reset to default</button></div>' : '') + '</div>';
    root.innerHTML = '<div class="memory-results-heading">' + groupBar + '<span class="memory-results-count" role="status">' + filtered.length + ' result' + (filtered.length > 1 ? 's' : '') + ' / ' + entries.length + '</span>' + columnsMenu + '</div><div class="memory-table-scroll"><table class="memory-table" style="width:' + tableWidth + 'px"><caption class="sr-only">Memory table — click a row to open it; sort and filters in the columns</caption><colgroup><col style="width:40px">' + keys.map(key => '<col data-column="' + key + '" style="width:' + (config.widths[key] || columns[key].width) + 'px">').join('') + '</colgroup><thead><tr><th class="memory-select-cell"><input id="memorySelectPage" type="checkbox" aria-label="Select this page of results"></th>' + keys.map(key => '<th scope="col" data-header-column="' + key + '"' + (key !== 'open' ? ' aria-sort="' + (config.sort !== key ? 'none' : config.direction === 'asc' ? 'ascending' : 'descending') + '"' : '') + '><div class="memory-column-heading"><button type="button" draggable="true" class="memory-column-title' + (key === 'open' ? ' sr-only-text' : '') + '" data-sort-column="' + key + '" title="' + (key === 'open' ? 'Available actions' : 'Sort by ' + columns[key].label) + '">' + columns[key].label + (config.sort === key ? config.direction === 'asc' ? ' ↑' : ' ↓' : '') + '</button>' + (key !== 'open' ? '<button type="button" class="memory-filter-button' + (columnFilters(key) ? ' filtered' : '') + '" data-column-menu="' + key + '" aria-label="Filter ' + columns[key].label + '" aria-haspopup="dialog" aria-expanded="' + (menuColumn === key) + '"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h12L9 9v4l-2-1V9Z"/></svg>' + (columnFilters(key) ? '<span>' + columnFilters(key) + '</span>' : '') + '</button>' : '') + '</div><span class="memory-column-resize" role="separator" aria-orientation="vertical" aria-label="Width of ' + columns[key].label + '" aria-valuemin="100" aria-valuemax="900" aria-valuenow="' + (config.widths[key] || columns[key].width) + '" tabindex="0" data-resize-column="' + key + '"></span></th>').join('') + '</tr></thead><tbody>' + (rows || '<tr><td colspan="' + (keys.length + 1) + '" class="memory-empty">No result. Change the search, the Filters or the column filters.</td></tr>') + '</tbody></table></div>' +
      '<nav class="memory-pagination" aria-label="Result pages"><button type="button" class="memory-button" data-page="-1"' + (page === 1 ? ' disabled' : '') + '>Previous</button><span>' + page + ' / ' + pages + '</span><button type="button" class="memory-button" data-page="1"' + (page === pages ? ' disabled' : '') + '>Next</button></nav>' +
      '<div class="memory-bulk" id="memoryBulk" hidden><span id="memorySelectedCount" aria-live="polite"></span><button type="button" class="memory-bulk-button" data-bulk="context">Add to what the agent sees…</button><button type="button" class="memory-bulk-button" data-bulk="graph">Show in the graph</button><button type="button" class="memory-bulk-button" id="memoryClearSelection" hidden>Clear</button></div>';
    $('.memory-table-scroll').scrollTop = scroll.top; $('.memory-table-scroll').scrollLeft = scroll.left;
    $('.memory-table-scroll').addEventListener('scroll', () => { if (!menu.hidden) positionMenu(); }, { passive: true });
    root.querySelectorAll('[data-sort-column]').forEach(button => {
      const key = button.dataset.sortColumn;
      if (key !== 'open') button.addEventListener('click', () => setSort(key, config.sort === key && config.direction === 'asc' ? 'desc' : 'asc'));
    });
    root.querySelectorAll('[data-column-menu]').forEach(button => button.addEventListener('click', () => openMenu(button.dataset.columnMenu)));
    root.querySelectorAll('[data-memory-group]').forEach(button => button.addEventListener('click', () => { config.group = button.dataset.memoryGroup; api.changed(); }));
    root.querySelectorAll('[data-group-fold]').forEach(button => button.addEventListener('click', () => { const key = button.dataset.groupFold; if (folded.has(key)) folded.delete(key); else folded.add(key); render(); }));
    $('#memoryColumnsButton').addEventListener('click', () => { columnsOpen = !columnsOpen; render(); if (columnsOpen) $('.memory-columns-pop input')?.focus(); });
    if (columnsOpen) {
      layout.renderSettings($('#memoryColumnSettings'));
      $('[data-columns-reset]').addEventListener('click', () => { config.columns = [...(api.defaultColumns || [])]; config.columnOrder = Object.keys(columns); config.widths = {}; api.changed(); });
    }
    layout.bind($('.memory-table'));
    const byId = new Map(visible.map(entry => [entry.id, entry]));
    root.querySelectorAll('[data-memory-id]').forEach(row => {
      const entry = byId.get(row.dataset.memoryId);
      // A click anywhere on the row opens it; Cmd or Ctrl adds it to the selection.
      row.addEventListener('click', event => {
        if (event.target.closest('[data-memory-action], [data-memory-graph], input, button')) return;
        if (event.metaKey || event.ctrlKey) { select(entry, true); return; }
        const action = titleAction(entry); if (action) api.open(entry, action);
      });
      $('[data-row-select]', row).addEventListener('change', () => select(entry, true));
      row.querySelectorAll('[data-memory-action]').forEach(button => button.addEventListener('click', event => { if (event.metaKey || event.ctrlKey) { select(entry, true); return; } if (!selected.has(entry.id)) selected.add(entry.id); updateSelection(); api.open(entry, button.dataset.memoryAction); }));
      $('[data-memory-graph]', row)?.addEventListener('click', () => api.showInGraph?.([entry]));
    });
    $('#memorySelectPage').addEventListener('change', event => { visible.forEach(entry => event.target.checked ? selected.add(entry.id) : selected.delete(entry.id)); updateSelection(); });
    $('#memoryClearSelection').addEventListener('click', () => { selected.clear(); updateSelection(); });
    root.querySelectorAll('[data-bulk]').forEach(button => button.addEventListener('click', () => {
      const chosen = api.entries().filter(entry => selected.has(entry.id));
      if (button.dataset.bulk === 'context') api.addToContext?.(chosen); else api.showInGraph?.(chosen);
    }));
    root.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => { page += Number(button.dataset.page); closeMenu(); render(); $('.memory-table-scroll').scrollTop = 0; $('.memory-title')?.focus(); }));
    updateSelection(); if (menuColumn) renderMenu();
  }
  return { render, renderColumns: layout.renderSettings, closeMenu, reset() { page = 1; selected.clear(); closeMenu(); columnsOpen = false; } };
}
module.exports = { createMemoryTable };
