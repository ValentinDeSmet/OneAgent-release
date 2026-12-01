// Shared browser controller, embedded by the cockpit in both hosts.
function createMemoryExplorer(api, createMemoryTable) {
  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
  // Name is always shown; the others are picked in Columns, in the order you set. A filter keeps its column visible.
  const columns = {
    title: { label: 'Name', width: 380, hint: 'always shown' }, kind: { label: 'Type', field: 'types', width: 150, hint: 'as its own column' },
    belongs: { label: 'Belongs to', width: 150, hint: 'the product or team holding it' }, status: { label: 'Status', field: 'statuses', width: 170, hint: 'step, state or phase' },
    people: { label: 'People', width: 110, hint: 'owner, who asked, members' }, links: { label: 'Links', width: 90, hint: 'how many' },
    updatedAt: { label: 'Updated', width: 120, hint: 'last change' }, labels: { label: 'Linked entities', field: 'refs', width: 230, hint: 'every entity it mentions' },
    quarter: { label: 'Quarter & priority', width: 150, hint: 'work items' }, due: { label: 'Deadline', width: 120, hint: 'work items' },
    valueEffort: { label: 'Value · effort', width: 140, hint: 'work items' }, evidence: { label: 'Evidence', width: 100, hint: 'insights, captures, sources' },
    createdAt: { label: 'Created', width: 120, hint: 'first seen' }, location: { label: 'Source / location', width: 260, hint: 'file, Google Doc, URL' },
    open: { label: 'Open', width: 120, minWidth: 100 }
  };
  const DEFAULT_COLUMNS = ['belongs', 'status', 'people', 'links', 'updatedAt'];
  const defaults = () => ({ layout: 'list', types: [], refs: [], statuses: [], sort: 'title', direction: 'asc', group: 'level', listVersion: 2, columns: [...DEFAULT_COLUMNS], columnOrder: Object.keys(columns), widths: {}, titleQuery: '', locationQuery: '', query: '', createdAtFrom: '', createdAtTo: '', updatedAtFrom: '', updatedAtTo: '' });
  const sanitize = value => {
    const v = value && typeof value === 'object' ? value : {}, clean = defaults();
    // Missing layout in a saved legacy view means graph; the global view is explicitly a table.
    clean.layout = v.layout === 'list' ? 'list' : 'graph';
    for (const field of ['types', 'refs', 'statuses']) clean[field] = Array.isArray(v[field]) ? [...new Set(v[field].filter(x => typeof x === 'string'))].sort() : [];
    clean.sort = Object.keys(columns).filter(key => key !== 'open').includes(v.sort) ? v.sort : 'title';
    clean.direction = v.direction === 'desc' ? 'desc' : 'asc'; clean.group = v.group === undefined ? clean.group : ['kind', 'level', 'product'].includes(v.group) ? v.group : 'none';
    clean.columns = Array.isArray(v.columns) ? [...new Set(v.columns.filter(key => columns[key] && !['title', 'open'].includes(key)))] : clean.columns;
    // Once: a list still on the former default columns (Type, Linked entities, Last modified), flat,
    // takes the new ones, grouped by level. Columns someone chose stay as they are.
    const formerDefault = Array.isArray(v.columns) && v.columns.length === 3 && ['kind', 'labels', 'updatedAt'].every(key => v.columns.includes(key));
    if (v.listVersion !== 2 && formerDefault && (v.group === undefined || v.group === 'none')) { clean.columns = [...DEFAULT_COLUMNS]; clean.group = 'level'; }
    clean.columnOrder = [...new Set([...(Array.isArray(v.columnOrder) ? v.columnOrder.filter(key => columns[key]) : []), ...Object.keys(columns)])];
    for (const key of Object.keys(columns)) if (Number.isFinite(v.widths?.[key])) clean.widths[key] = Math.max(100, Math.min(900, Math.round(v.widths[key])));
    for (const key of ['titleQuery', 'locationQuery', 'query']) clean[key] = typeof v[key] === 'string' ? v[key].slice(0, 2000) : '';
    for (const key of ['createdAtFrom', 'createdAtTo', 'updatedAtFrom', 'updatedAtTo']) clean[key] = /^\d{4}-\d{2}-\d{2}$/.test(v[key]) && Number.isFinite(Date.parse(v[key])) ? v[key] : '';
    // A filtered column must be visible so its active filter can always be found.
    for (const [key, column] of Object.entries(columns)) if ((column.field && clean[column.field].length) || clean[key + 'Query'] || clean[key + 'From'] || clean[key + 'To']) if (!['title','open'].includes(key) && !clean.columns.includes(key)) clean.columns.push(key);
    if (clean.sort !== "title" && !clean.columns.includes(clean.sort)) clean.columns.push(clean.sort);
    return clean;
  };
  let config = defaults(), facetCount = 100, newViewMode;
  let cachedIndex, cachedGraph, cachedEntries, entryById = new Map();
  const names = { markdown: 'Markdown', google_sheet: 'Google Sheets', google_doc: 'Google Docs', linked_document: 'Linked document', source: 'Source', note: 'Note', task: 'Task', product: 'Product', team: 'Team', person: 'Person', feature: 'Feature', feature_request: 'Request', problem: 'Problem', project: 'Project', repository: 'Repository', decision: 'Decision', question: 'Question', risk: 'Risk', domain: 'Domain', subdomain: 'Subdomain', initiative: 'Initiative', discovery: 'Discovery', practice: 'Practice', mission: 'Mission', okr: 'OKR', kpi: 'KPI', insight: 'Insight', capture: 'Capture' };
  const label = kind => names[kind] || api.typeLabel(kind) || kind.replace(/_/g, ' ');
  const filterInput = $('#filter');
  const topbar = $('.topbar'), stage = $('[data-panel="map"]'), content = $('.content');
  const oldToolbar = $('.map-toolbar'), oldTools = $('.toolbar:last-child', topbar), preset = $('#graphViewControls');
  const head = document.createElement('div'); head.className = 'memory-head';
  // One row: view picker (views, new view, view actions, agent access), save
  // when modified, table/graph switch, display menu, status. Then search and
  // Filters. Fits the half-screen Copilot panel.
  head.innerHTML = '<div class="memory-bar">' +
    '<details class="memory-menu memory-view-menu" id="memoryViewMenu"><summary class="memory-view-current" aria-label="Change view"><span id="memoryViewIcon" class="memory-view-icon" aria-hidden="true">☷</span><span id="memoryViewCurrent" class="memory-view-name">Whole memory</span><span id="memoryDirty" role="status"></span><span class="memory-caret" aria-hidden="true">▾</span></summary>' +
      '<div class="memory-menu-body memory-view-popover"><input id="memoryViewSearch" class="control" type="search" placeholder="Search a view…" aria-label="Search a view"><div class="memory-view-list" role="listbox" aria-label="Memory views"></div><div class="memory-view-sep"></div><button type="button" id="memoryNewView" class="memory-button memory-menu-item">＋ New view</button><div class="memory-view-actions"></div><label class="memory-view-picker" hidden>All views <span class="memory-select-slot"></span></label><div class="memory-view-sep"></div><div class="memory-access-row"><span id="memoryAccessStatus" role="status"></span><button type="button" class="memory-button" id="memoryResetAll" title="Clear the filters and give the agent access to the whole memory again">Whole memory</button></div></div></details>' +
    '<button type="button" id="memorySaveView" class="memory-button primary" hidden>Save</button>' +
    '<div class="memory-layout-seg" role="group" aria-label="View layout"><button type="button" data-memory-layout-switch="list" title="Table" aria-label="Table">☷</button><button type="button" data-memory-layout-switch="graph" title="Graph" aria-label="Graph">⌘</button></div>' +
    '<details class="memory-menu" id="memoryDisplay"><summary id="memoryDisplayLabel" title="Display" aria-label="Display">⋯</summary><div class="memory-menu-body"><div class="memory-list-options"><label>Group by<select id="memoryGroup"><option value="level">Level</option><option value="product">Product</option><option value="kind">Type</option><option value="none">None</option></select></label></div><div class="memory-graph-options"><div class="memory-context-slot"></div></div></div></details>' +
    '<div class="memory-status-slot"></div>' +
  '</div>' +
  '<div class="memory-toolbar"><div class="memory-search-slot"></div><button type="button" id="memoryFilterToggle" class="memory-button memory-filter-toggle" aria-expanded="false" aria-controls="graphFilterPanel">Filters<span id="memoryFilterCount" class="memory-filter-count"></span></button>' +
    '<details class="memory-menu" id="memoryFilters" hidden><summary>Filters</summary><div class="memory-menu-body"><input id="memoryFacetSearch" class="control" type="search" aria-label="Search a filter"><div id="memoryFacets"></div><button class="memory-button" id="memoryResetFilters" type="button">Clear the filters</button><button class="memory-button" id="memoryGraphFilters" type="button">Graph filters</button></div></details></div>' +
  '<div id="memoryFilterChips" class="memory-filter-chips"></div>';
  topbar.append(head);
  $('.memory-select-slot', head).append($('#graphViewPreset'));
  $('.memory-view-actions', head).append(preset);
  const actionNames = { graphViewSaveAs: 'Save as…', graphViewUpdate: 'Save changes', graphViewRename: 'Rename', graphViewDuplicate: 'Duplicate', graphViewCompare: 'Compare', graphViewDelete: 'Delete the view' };
  for (const [id, name] of Object.entries(actionNames)) { const button = $('#'+id); button.textContent = name; button.title = name; }
  const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'control'; cancel.id = 'memoryCancelChanges'; cancel.textContent = 'Restore the view'; cancel.addEventListener('click', () => { api.restoreView(); closeMenus(); }); preset.append(cancel);
  $('.memory-search-slot', head).append($('.graph-search', oldTools));
  $('#filter').placeholder = 'Search, or combine: tag:bcp team:1FF type:person…'; $('#filter').setAttribute('aria-label', 'Search the memory');
  const contextControls = $('[aria-label="Graph interaction mode"]', oldToolbar);
  $('.memory-context-slot', head).append(contextControls);
  // Operation status and the curation badge sit at the end of the bar, in the flow.
  $('.memory-status-slot', head).append(oldTools);
  $('[data-graph-select="navigate"]').textContent = 'Explore'; $('[data-graph-select="context"]').textContent = 'Context';
  $('.memory-graph-options', head).append(oldToolbar);
  $('#memoryViewSearch').addEventListener('input', () => refreshViews());
  $('#memorySaveView').addEventListener('click', () => $('#graphViewUpdate').click());
  head.querySelectorAll('[data-memory-layout-switch]').forEach(button => button.addEventListener('click', () => { if (config.layout === button.dataset.memoryLayoutSwitch) return; config.layout = button.dataset.memoryLayoutSwitch; table.reset?.(); changed(); }));
  $('#memoryFilterToggle').addEventListener('click', () => { closeMenus(); api.toggleGraphFilters(); syncFilterToggle(); });
  function syncFilterToggle() {
    const open = Boolean(api.graphFiltersOpen?.()), button = $('#memoryFilterToggle');
    button.setAttribute('aria-expanded', String(open)); button.classList.toggle('open', open);
    const count = api.graphFilterCount?.() || 0;
    $('#memoryFilterCount').textContent = count ? String(count) : '';
  }
  $('.memory-graph-options', head).append($('#graphHiddenModeToggle'));
  const list = document.createElement('section'); list.id = 'memoryList'; list.setAttribute('aria-label', 'Memory table'); stage.append(list);
  function closeMenus() { head.querySelectorAll('details[open]').forEach(menu => { menu.open = false; }); }
  head.querySelectorAll('details').forEach(menu => menu.addEventListener('toggle', () => { if (menu.open) head.querySelectorAll('details[open]').forEach(other => { if (other !== menu) other.open = false; }); }));
  document.addEventListener('click', event => { if (!head.contains(event.target)) closeMenus(); });
  document.addEventListener('keydown', event => { if (event.key !== 'Escape') return; const menu = $('details[open]', head); if (menu) { menu.open = false; $('summary', menu).focus(); } });
  $('#memoryNewView').addEventListener('click', () => createView());
  $('#memoryResetAll').addEventListener('click', api.reset);
  $('#memoryResetFilters').addEventListener('click', () => {
    for (const field of ['types', 'refs', 'statuses']) config[field] = [];
    for (const field of ['titleQuery', 'locationQuery', 'query', 'createdAtFrom', 'createdAtTo', 'updatedAtFrom', 'updatedAtTo']) config[field] = '';
    changed();
  });
  $('#memoryGraphFilters').addEventListener('click', () => { closeMenus(); api.graphFilters(); });
  $('#memoryFacetSearch').addEventListener('input', () => { facetCount = 100; facets(); });
  $('#memoryGroup').addEventListener('change', event => { config.group = event.target.value; changed(); });
  function changed() { api.changed(); }
  const table = createMemoryTable({ root: list, esc, columns, normalize, label, config: () => config, entries, matches, options: filterOptions, value: columnValue, query: () => filterInput.value, changed, open: openEntry,
    details: entry => details(entry), statusOf: entry => statusOf(entry), levels: api.levels || [], showInGraph: entries => api.showInGraph?.(entries), addToContext: entries => api.addToContext?.(entries), defaultColumns: DEFAULT_COLUMNS });
  function openEntry(entry, action) {
    if (action === 'file' || action === 'url') return api.open({ ...entry, id: action === 'file' ? entry.fileEntryId || entry.id : entry.urlEntryId || entry.id }, action);
    if (entry.taskId) return api.task(entry.taskId);
    if (entry.noteId && api.note(entry.noteId) !== false) return;
    api.inspect(entry);
  }
  const dialog = document.createElement('dialog'); dialog.className = 'memory-view-dialog'; dialog.setAttribute('aria-labelledby', 'memoryViewDialogTitle');
  dialog.innerHTML = '<form id="memoryViewForm"><h2 id="memoryViewDialogTitle">New view</h2><label>Name<input class="control" id="memoryViewName" required maxlength="120" placeholder="e.g. DKT FF documents"></label><fieldset><legend>View layout</legend><label><input type="radio" name="memoryViewLayout" value="list" checked><span><strong>☷ Table</strong><small>Search, filter and open documents</small></span></label><label><input type="radio" name="memoryViewLayout" value="graph"><span><strong>⌘ Graph</strong><small>Explore the relations between items</small></span></label></fieldset><p class="memory-muted" id="memoryViewDialogHint"></p><div class="memory-dialog-actions"><button type="button" class="memory-button" id="memoryViewCancel">Cancel</button><button type="submit" class="memory-button primary">Create the view</button></div></form>';
  document.body.append(dialog);
  const closeDialog = () => { if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open'); $('#memoryNewView').focus(); };
  $('#memoryViewCancel', dialog).addEventListener('click', closeDialog);
  $('#memoryViewForm', dialog).addEventListener('submit', event => {
    event.preventDefault(); const name = $('#memoryViewName', dialog).value.trim(); if (!name) return;
    api.createView({ name, layout: $('input[name="memoryViewLayout"]:checked', dialog).value, copy: newViewMode === 'copy' }); closeDialog();
  });
  function createView(layout, copy = false) {
    closeMenus(); table.closeMenu(); newViewMode = copy ? 'copy' : 'new';
    $('#memoryViewDialogTitle', dialog).textContent = copy ? 'Duplicate the view' : 'New view';
    const view = api.views().views.find(view => view.id === api.views().activeId);
    $('#memoryViewName', dialog).value = copy ? (view?.name || 'Whole memory') + ' — ' + ((layout || config.layout) === 'list' ? 'table' : 'graph') : '';
    $('input[value="' + (layout || 'list') + '"]', dialog).checked = true;
    $('#memoryViewDialogHint', dialog).textContent = copy ? 'This view’s filters, columns, sorting and context are kept. The original view stays as it is.' : 'The new view starts without a filter, with access to the whole memory.';
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    $('#memoryViewName', dialog).focus();
  }
  for (const [layout, title] of [['list', 'Duplicate en table'], ['graph', 'Duplicate en graph']]) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'control'; button.dataset.memoryDuplicate = layout; button.textContent = title;
    button.addEventListener('click', () => createView(layout, true)); preset.append(button);
  }
  function entries() {
    const state = api.state();
    if (cachedEntries && cachedIndex === state.memoryIndex && cachedGraph === state.graph) return cachedEntries;
    cachedIndex = state.memoryIndex; cachedGraph = state.graph;
    const result = [...(state.memoryIndex?.entries || [])];
    const ids = new Set(result.map(entry => entry.id));
    // Retain graph-only kinds (for example Graphify nodes) without duplicating
    // entities already in the complete catalogue.
    for (const node of api.state().graph?.nodes || []) {
      const ref = api.entityRef(node), id = ref ? 'entity:'+ref : node.id;
      if (ids.has(id) || (node.type === 'capture' && ids.has(node.id))) continue;
      result.push({ id, nodeId: node.id, title: node.label, category: 'graph', kind: node.type, refs: ref ? [ref] : [], labels: [], description: node.meta?.description || '', status: node.status, detailRef: ref }); ids.add(id);
    }
    const byFile = new Map();
    for (const entry of result) if (entry.file) { if (!byFile.has(entry.file)) byFile.set(entry.file, []); byFile.get(entry.file).push(entry); }
    const consumed = new Set(), rows = [];
    const rank = entry => ['entity','note','capture','document','source','task','graph'].indexOf(entry.category);
    for (const entry of result) {
      if (consumed.has(entry.id)) continue;
      let group = entry.file ? byFile.get(entry.file) : [entry];
      // Multiple entities/notes can legitimately refer to the same file. Do not
      // collapse distinct business records; only attach representations when unambiguous.
      if (group.filter(item => ['entity','note','capture','task'].includes(item.category)).length > 1) group = [entry];
      group = [...group].sort((a,b) => rank(a) - rank(b) || a.id.localeCompare(b.id));
      const primary = group[0], refs = new Map();
      for (const item of group) { consumed.add(item.id); item.refs.forEach((ref, i) => refs.set(ref, item.labels?.[i] || ref)); }
      const fileEntry = group.find(item => item.file), urlEntry = group.find(item => item.url);
      const dates = group.map(item => item.updatedAt).filter(date => date && Number.isFinite(Date.parse(date))).sort((a,b) => Date.parse(b) - Date.parse(a));
      rows.push({ ...primary, updatedAt: dates[0], refs: [...refs.keys()], labels: [...refs.values()], kinds: [...new Set(group.map(item => item.kind))],
        file: fileEntry?.file, fileEntryId: fileEntry?.id, url: urlEntry?.url, urlEntryId: urlEntry?.id,
        representations: group, searchText: group.map(item => [item.title,item.description,item.file,item.url].join(' ')).join(' ') });
    }
    cachedEntries = rows; entryById = new Map(rows.flatMap(entry => entry.representations.map(item => [item.id, entry])));
    return rows;
  }
  const statusLabels = { open: 'To do', ready: 'Ready to start', in_progress: 'In progress', pending: 'To clarify', candidate: 'To validate', blocked: 'Waiting', clarification: 'To clarify', review: 'To validate', waiting: 'Waiting', done: 'Done', active: 'Active', archived: 'Archived', indexed: 'Indexed' };
  const details = entry => api.details?.(entry) || {};
  // A work item shows its phase, a discovery its phase, an OKR whether it is at risk; the rest their own status.
  function statusOf(entry) {
    const rich = details(entry).status;
    if (rich) return rich;
    const value = entry.status || '__none__';
    const tone = ['blocked', 'waiting'].includes(entry.status) ? 'warn' : entry.status === 'done' ? 'ok' : ['in_progress', 'review', 'candidate', 'pending', 'clarification'].includes(entry.status) ? 'info' : 'quiet';
    // Active and indexed say nothing: they stay quiet.
    return { value, label: ['active', 'indexed'].includes(entry.status) ? '' : statusLabels[entry.status] || entry.status || '', tone };
  }
  function columnValue(entry, key) {
    if (key === 'kind') return (entry.kinds || [entry.kind]).map(label).join(' · ');
    if (key === 'labels') return entry.labels.join(' · ');
    if (key === 'location') return [entry.file, entry.url].filter(Boolean).join(' · ');
    if (key === 'status') return statusOf(entry).label;
    if (key === 'belongs') return (details(entry).belongs || []).map(item => item.label).join(', ');
    if (key === 'people') return (details(entry).people || []).join(', ');
    if (key === 'links' || key === 'evidence') return details(entry)[key] || '';
    if (['quarter', 'due', 'valueEffort'].includes(key)) return details(entry)[key] || '';
    return entry[key] || '';
  }
  // Free words and criteria (tag:, type:, team:, source:…), see memory-query.js.
  function queryIndex() { return api.query.index(api.state(), api.entityRef); }
  function parseQuery(text) { return api.query.parse(text, queryIndex().kinds); }
  function matchesText(entry, text) {
    const query = parseQuery(text);
    if (query.empty) return true;
    const haystack = normalize([entry.title, entry.description, entry.kind, columnValue(entry,'kind'), ...(entry.labels || []), ...(entry.refs || []), entry.file, entry.url, entry.searchText].filter(Boolean).join(' '));
    return api.query.matches(query, entry, haystack, queryIndex(), label);
  }
  function matches(entry, omit) {
    const values = { types: entry.kinds || [entry.kind], refs: entry.refs.length ? entry.refs : ['__none__'], statuses: [statusOf(entry).value] };
    // The table follows the graph's Filters column too: types by level, products, Me, sources.
    if (config.layout === 'list' && omit !== 'graph' && api.graphAllows && !api.graphAllows(entry)) return false;
    if (!matchesText(entry, filterInput.value) || (omit !== 'query' && !matchesText(entry, config.query))) return false;
    for (const field of Object.keys(values)) if (omit !== field && config[field].length && !config[field].some(value => values[field].includes(value))) return false;
    for (const key of ['title', 'location']) if (omit !== key && !normalize(columnValue(entry,key)).includes(normalize(config[key+'Query']))) return false;
    for (const key of ['createdAt', 'updatedAt']) {
      if (omit === key) continue;
      const from = config[key+'From'], to = config[key+'To'];
      if (!from && !to) continue;
      const date = entry[key] && Number.isFinite(Date.parse(entry[key])) ? new Date(entry[key]).toLocaleDateString('sv-SE') : '';
      if ((from || to) && (!date || (from && date < from) || (to && date > to))) return false;
    }
    return true;
  }
  function nodeEntry(node) {
    const ref = api.entityRef(node); entries();
    return entryById.get(ref ? 'entity:'+ref : node.id) || { id: node.id, category: ref ? 'graph' : 'node', detailRef: ref, kind: node.type, refs: ref ? [ref] : [], labels: [], title: node.label, description: node.meta?.description || '' };
  }
  function filterOptions(field) {
    const counts = new Map(), all = entries();
    for (const entry of all) {
      if (!matches(entry, field)) continue;
      const pairs = field === 'types' ? (entry.kinds || [entry.kind]).map(kind => [kind,label(kind)]) : field === 'refs' ? entry.refs.map((ref,i) => [ref,entry.labels[i] || ref]) : [[statusOf(entry).value, statusOf(entry).label || 'No status']];
      if (!pairs.length) pairs.push(['__none__', 'No linked entity']);
      for (const [value,title] of pairs) { const item = counts.get(value) || { value, label: title, count: 0 }; item.count++; counts.set(value,item); }
    }
    for (const value of config[field]) if (!counts.has(value)) counts.set(value,{ value, label: field === 'types' ? label(value) : field === 'statuses' ? statusLabels[value] || (value === '__none__' ? 'No status' : value) : all.find(entry => entry.refs.includes(value))?.labels[all.find(entry => entry.refs.includes(value)).refs.indexOf(value)] || (value === '__none__' ? 'No linked entity' : value), count: 0 });
    return [...counts.values()].sort((a,b) => a.label.localeCompare(b.label,'fr'));
  }
  function facets() {
    const filter = normalize($('#memoryFacetSearch').value);
    const counts = new Map(filterOptions('types').map(item => [item.value,item.count]));
    const refs = new Map(filterOptions('refs').map(item => [item.value,item]));
    const check = (field, value, title, count) => '<label class="memory-check"><input type="checkbox" data-field="'+field+'" value="'+esc(value)+'"'+(config[field].includes(value) ? ' checked' : '')+'><span>'+esc(title)+'</span><small>'+count+'</small></label>';
    const refItems = [...refs].sort((a,b) => a[1].label.localeCompare(b[1].label,'fr')).filter(([,item]) => normalize(item.label).includes(filter));
    $('#memoryFacets').innerHTML = '<fieldset><legend>Type</legend>'+[...counts].sort((a,b) => label(a[0]).localeCompare(label(b[0]), 'fr')).filter(([kind]) => normalize(label(kind)).includes(filter)).map(([kind,count]) => check('types',kind,label(kind),count)).join('')+'</fieldset><fieldset><legend>Linked entities</legend>'+refItems.slice(0, facetCount).map(([ref,item]) => check('refs',ref,item.label,item.count)).join('')+'</fieldset>';
    if (refItems.length > facetCount) { const more = document.createElement('button'); more.type = 'button'; more.className = 'memory-button'; more.textContent = 'Show more ('+facetCount+' / '+refItems.length+')'; more.onclick = () => { facetCount += 100; facets(); }; $('#memoryFacets').append(more); }
    $('#memoryFacets').querySelectorAll('input').forEach(input => input.addEventListener('change', () => { const field = input.dataset.field; config[field] = input.checked ? [...config[field], input.value] : config[field].filter(value => value !== input.value); const value = input.value; changed(); [...$('#memoryFacets').querySelectorAll('input')].find(item => item.dataset.field === field && item.value === value)?.focus(); }));
  }
  function refreshViews() {
    const { views, activeId, dirty } = api.views();
    const query = normalize($('#memoryViewSearch')?.value || '');
    const item = (id, name, layout) => '<button type="button" class="memory-view-item'+(id === (activeId || '') ? ' active' : '')+'" role="option" aria-selected="'+(id === (activeId || ''))+'" data-memory-view="'+esc(id)+'"><span class="memory-view-icon" aria-hidden="true">'+(layout === 'list' ? '☷' : '⌘')+'</span><span>'+esc(name)+'</span><small>'+(layout === 'list' ? 'table' : 'graph')+'</small></button>';
    const all = [['', 'Whole memory', 'list'], ...views.map(view => [view.id, api.viewLabel(view), view.payload?.memory?.layout === 'list' ? 'list' : 'graph'])];
    const html = all.filter(([, name]) => !query || normalize(name).includes(query)).map(entry => item(...entry)).join('') || '<p class="memory-view-empty">No view matches</p>';
    const tabs = $('.memory-view-list');
    if (tabs.innerHTML !== html) { tabs.innerHTML = html; tabs.querySelectorAll('button').forEach(button => button.addEventListener('click', () => { closeMenus(); $('#memoryViewSearch').value = ''; api.selectView(button.dataset.memoryView); })); }
    const active = views.find(view => view.id === activeId);
    $('#memoryViewCurrent').textContent = active ? api.viewLabel(active) : 'Whole memory';
    $('#memoryViewIcon').textContent = config.layout === 'list' ? '☷' : '⌘';
    $('#memoryDirty').textContent = activeId && dirty ? '● Edited' : '';
    $('#memorySaveView').hidden = !activeId || !dirty;
    $('#memoryCancelChanges').hidden = !activeId || !dirty;
    head.querySelectorAll('[data-memory-layout-switch]').forEach(button => { const on = button.dataset.memoryLayoutSwitch === config.layout; button.classList.toggle('active', on); button.setAttribute('aria-pressed', String(on)); });
  }
  function render() {
    const isTable = config.layout === 'list';
    topbar.classList.toggle('memory-list-active', isTable); stage.classList.toggle('memory-list-active', isTable); content.classList.toggle('memory-table-active', isTable);
    list.hidden = !isTable; $('#memoryFilters').hidden = true;
    $('.memory-list-options').hidden = !isTable; $('.memory-graph-options').hidden = isTable;
    $('#memoryDisplayLabel').title = isTable ? 'Grouping' : 'Graph display';
    $('#memoryFilterToggle').hidden = false; syncFilterToggle();
    $('#memoryGroup').value = config.group;
    // The global entry already restores both filters and context. Avoid a second identical action.
    $('#memoryResetAll').hidden = !api.views().activeId;
    $('#memoryFilterChips').innerHTML = '';
    const queryChip = config.query ? '<button type="button" class="memory-chip" data-field="query" data-value="'+esc(config.query)+'" title="Search saved in the view">'+(/^\s*(moi|me):\s*$/i.test(config.query) ? 'What concerns me' : 'Search: '+esc(config.query))+' ×</button>' : '';
    if (isTable && queryChip) {
      $('#memoryFilterChips').innerHTML = queryChip;
      $('#memoryFilterChips button').addEventListener('click', () => { config.query = ''; changed(); });
    }
    if (!isTable) {
      const chips = [...config.types.map(value => ['types',value,label(value)]), ...config.refs.map(value => ['refs',value,filterOptions('refs').find(item => item.value === value)?.label || value])];
      chips.push(...config.statuses.map(value => ['statuses',value,statusLabels[value] || value]));
      for (const [field,title] of [['titleQuery','Title'],['locationQuery','Location'],['createdAtFrom','Created from'],['createdAtTo','Created until'],['updatedAtFrom','Modified from'],['updatedAtTo','Modified until']]) if (config[field]) chips.push([field,config[field],title+' : '+config[field]]);
      $('#memoryFilterChips').innerHTML = queryChip + chips.map(([field,value,title]) => '<button type="button" class="memory-chip" data-field="'+field+'" data-value="'+esc(value)+'">'+esc(title)+' ×</button>').join('');
      $('#memoryFilterChips').querySelectorAll('button').forEach(button => button.addEventListener('click', () => { const field = button.dataset.field; config[field] = Array.isArray(config[field]) ? config[field].filter(value => value !== button.dataset.value) : ''; changed(); }));
      facets(); table.closeMenu();
    }
    refreshViews();
    if (!isTable) return;
    if (api.state().memoryIndex?.error) { table.closeMenu(); list.innerHTML = '<div class="memory-empty" role="alert"><strong>Catalog unavailable</strong><p>'+esc(api.state().memoryIndex.error)+'</p><button type="button" class="memory-button" id="memoryRetry">Try again</button></div>'; $('#memoryRetry').addEventListener('click',api.refresh); return; }
    table.render();
  }
  const resize = () => topbar.style.setProperty('--memory-header-bottom', topbar.getBoundingClientRect().bottom+'px');
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(topbar);
  window.addEventListener('resize', resize); resize();
  return { render, refreshViews, sanitize, createView, defaults, snapshot: () => sanitize(config), apply(value) { config=sanitize(value);table.reset(); },
    setActive(active) { content.classList.toggle('memory-active',active); if (!active) {  table.closeMenu(); } },
    isList: () => config.layout === 'list',
    matchesNode(node) { return matches(nodeEntry(node)); },
    /** Only the search typed in the bar, for the graph search results. */
    matchesSearch(node, text) { return matchesText(nodeEntry(node), text); },
    parseSearch: text => parseQuery(text),
    describeSearch: text => api.query.describe(parseQuery(text), label),
    suggestSearch: text => api.query.suggest(text, queryIndex(), label),
    perimeterSearch: (kind, title) => api.query.perimeterQuery(kind, title),
    /** Keeps a search in the view as a filter, combined with an existing one. */
    pinSearch(text) { const value = String(text || '').trim(); if (!value) return; config.query = [config.query, value].filter(Boolean).join(' ').slice(0, 2000); changed(); },
    pinnedSearch: () => config.query,
    /** The "Moi" preset: keep what concerns the user, or drop that filter. */
    setLayout(layout) { if (config.layout === layout) return; config.layout = layout === 'list' ? 'list' : 'graph'; table.reset?.(); changed(); },
    setPinnedSearch(value) { config.query = String(value || '').slice(0, 2000); changed(); },
    syncFilterToggle
  };
}
module.exports = { createMemoryExplorer };
