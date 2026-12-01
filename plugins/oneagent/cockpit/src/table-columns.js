// Shared column layout for Memory and Priorities, including their standalone canvas.
function createTableColumns(api) {
  const { columns, required = ['title'], root } = api;
  const keys = Object.keys(columns), bound = new WeakSet();
  let dragColumn;
  const normalize = value => {
    const v = value && typeof value === 'object' ? value : {};
    const known = list => Array.isArray(list) ? [...new Set(list.filter(key => keys.includes(key)))] : [];
    const order = [...new Set([...known(v.columnOrder), ...keys])];
    const visible = Array.isArray(v.columns) ? known(v.columns) : [...(api.defaults || keys)];
    const widths = {};
    for (const key of keys) if (Number.isFinite(v.widths?.[key])) widths[key] = Math.max(columns[key].minWidth || 100, Math.min(900, Math.round(v.widths[key])));
    return { columns: visible.filter(key => !required.includes(key)), columnOrder: order, widths };
  };
  const visible = () => api.config().columnOrder.filter(key => required.includes(key) || api.config().columns.includes(key) || api.isFiltered?.(key));
  const width = key => api.config().widths[key] || columns[key].width;
  const disabled = () => Boolean(api.disabled?.());
  function setWidth(key, size, persist = true) {
    if (disabled()) return;
    api.config().widths[key] = Math.max(columns[key].minWidth || 100, Math.min(900, Math.round(size)));
    const table = root.querySelector('.memory-table');
    const col = [...root.querySelectorAll('col[data-column]')].find(col => col.dataset.column === key);
    if (col) col.style.width = width(key) + 'px';
    const handle = [...root.querySelectorAll('[data-resize-column]')].find(handle => handle.dataset.resizeColumn === key);
    handle?.setAttribute('aria-valuenow', String(width(key)));
    if (table) table.style.width = ((api.leadingWidth || 0) + visible().reduce((sum,key) => sum + width(key),0)) + 'px';
    if (persist) api.changed();
  }
  function bind(table) {
    table.querySelectorAll('[data-sort-column]').forEach(button => {
      if (bound.has(button)) return; bound.add(button);
      button.draggable = true;
      button.addEventListener('dragstart', event => {
        if (disabled()) { event.preventDefault(); return; }
        dragColumn = button.dataset.sortColumn; event.dataTransfer?.setData('application/x-oneagent-column', dragColumn);
        if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
      });
      button.addEventListener('dragend', () => { dragColumn = undefined; });
    });
    table.querySelectorAll('[data-header-column]').forEach(th => {
      if (bound.has(th)) return; bound.add(th);
      th.addEventListener('dragover', event => { if (dragColumn && !disabled()) event.preventDefault(); });
      th.addEventListener('drop', event => {
        if (!dragColumn || disabled()) return; event.preventDefault();
        const key = dragColumn, target = th.dataset.headerColumn, order = api.config().columnOrder; dragColumn = undefined;
        if (key === target || !order.includes(key) || !order.includes(target)) return;
        order.splice(order.indexOf(key),1); order.splice(order.indexOf(target),0,key); api.changed();
      });
    });
    table.querySelectorAll('[data-resize-column]').forEach(handle => {
      if (bound.has(handle)) return; bound.add(handle);
      const key = handle.dataset.resizeColumn;
      handle.addEventListener('keydown', event => {
        if (disabled() || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
        event.preventDefault(); setWidth(key,width(key)+(event.key==='ArrowRight'?16:-16));
        [...root.querySelectorAll('[data-resize-column]')].find(el=>el.dataset.resizeColumn===key)?.focus();
      });
      handle.addEventListener('pointerdown', event => {
        if (event.button !== 0 || disabled()) return; event.preventDefault();
        const start = event.clientX, initial = width(key), config = api.config();
        const move = event => { if (api.config() === config) setWidth(key,initial+event.clientX-start,false); };
        const end = () => { document.removeEventListener('pointermove',move); document.removeEventListener('pointerup',end); document.removeEventListener('pointercancel',end); if (api.config() === config) api.changed(); };
        document.addEventListener('pointermove',move); document.addEventListener('pointerup',end); document.addEventListener('pointercancel',end);
      });
    });
  }
  function renderSettings(target) {
    if (api.vertical) { renderColumnsMenu(target); return; }
    const config = api.config(); target.replaceChildren();
    const order = config.columnOrder;
    for (const [i,key] of order.entries()) {
      const row = document.createElement('div'); row.className = 'memory-column-setting';
      const label = document.createElement('label'), input = document.createElement('input'); input.type='checkbox'; input.dataset.visibleColumn=key;
      input.checked=required.includes(key)||config.columns.includes(key)||Boolean(api.isFiltered?.(key));
      input.disabled=disabled()||required.includes(key)||Boolean(api.isFiltered?.(key));
      if (api.isFiltered?.(key)) label.title='Clear the column’s filter before hiding it.';
      label.append(input,document.createTextNode(columns[key].label));
      row.append(label);
      input.addEventListener('change',()=>{
        if (disabled()) return;
        config.columns=input.checked?[...new Set([...config.columns,key])]:config.columns.filter(value=>value!==key);
        if (!input.checked) api.onHide?.(key); api.changed();
      });
      for (const [direction,delta,text] of [['up',-1,'←'],['down',1,'→']]) {
        const button=document.createElement('button'); button.type='button'; button.className='memory-button';button.textContent=text;
        button.dataset[direction==='up'?'columnUp':'columnDown']=key;
        button.setAttribute('aria-label','Move '+columns[key].label+(delta<0?' to the left':' to the right'));
        button.disabled=disabled()||i+delta<0||i+delta>=order.length;
        button.addEventListener('click',()=>{if(disabled())return; const all=config.columnOrder, index=all.indexOf(key), other=all.indexOf(order[i+delta]); if(other<0)return; [all[index],all[other]]=[all[other],all[index]];api.changed();}); row.append(button);
      }
      target.append(row);
    }
  }

  // Memory's Columns menu: the shown columns, then More columns. Drag a line by its grip to reorder it;
  // dropped in the other group, it shows or hides too. Alt+↑ / Alt+↓ move the focused line.
  let dragRow;
  function renderColumnsMenu(target) {
    const config = api.config(); target.replaceChildren();
    const shownKey = key => required.includes(key) || config.columns.includes(key) || Boolean(api.isFiltered?.(key));
    const order = config.columnOrder.filter(key => key !== 'open');
    const groups = [['shown', order.filter(shownKey)], ['more', order.filter(key => !shownKey(key))]];
    // Moves a column next to another one (or to the end of a group) and gives it that group's visibility.
    function place(key, section, targetKey, after) {
      if (disabled() || !key) return;
      const all = config.columnOrder;
      if (targetKey && targetKey !== key) {
        all.splice(all.indexOf(key), 1);
        all.splice(all.indexOf(targetKey) + (after ? 1 : 0), 0, key);
      } else if (!targetKey) {
        const last = groups.find(([id]) => id === section)[1].filter(other => other !== key).at(-1);
        all.splice(all.indexOf(key), 1);
        all.splice(last ? all.indexOf(last) + 1 : all.length, 0, key);
      }
      if (!required.includes(key) && !api.isFiltered?.(key)) {
        if (section === 'shown') config.columns = [...new Set([...config.columns, key])];
        else if (config.columns.includes(key)) { config.columns = config.columns.filter(value => value !== key); api.onHide?.(key); }
      }
      api.changed();
    }
    const clearMarks = () => target.querySelectorAll('.drop-before, .drop-after, .drop-end').forEach(element => element.classList.remove('drop-before', 'drop-after', 'drop-end'));
    for (const [section, keys] of groups) {
      if (section === 'more') { const title = document.createElement('div'); title.className = 'memory-columns-sep'; title.textContent = 'More columns'; target.append(title); }
      const list = document.createElement('div'); list.className = 'memory-columns-list'; list.dataset.columnSection = section;
      for (const key of keys) {
        const locked = required.includes(key);
        const row = document.createElement('div'); row.className = 'memory-column-setting' + (locked ? ' locked' : ''); row.dataset.columnRow = key;
        row.draggable = !locked && !disabled(); row.tabIndex = locked ? -1 : 0;
        if (!locked) row.setAttribute('aria-label', columns[key].label + ': drag, or Alt+arrow keys, to move');
        const grip = document.createElement('span'); grip.className = 'memory-column-grip'; grip.textContent = '⠿'; grip.setAttribute('aria-hidden', 'true');
        const label = document.createElement('label'), input = document.createElement('input'); input.type = 'checkbox'; input.dataset.visibleColumn = key;
        input.checked = shownKey(key); input.disabled = disabled() || locked || Boolean(api.isFiltered?.(key));
        if (api.isFiltered?.(key)) label.title = 'Clear the column’s filter before hiding it.';
        const name = document.createElement('span'); name.className = 'memory-column-name'; name.textContent = columns[key].label;
        label.append(input, name);
        const hint = document.createElement('small'); hint.className = 'memory-column-hint'; hint.textContent = columns[key].hint || '';
        row.append(grip, label, hint);
        input.addEventListener('change', () => {
          if (disabled()) return;
          config.columns = input.checked ? [...new Set([...config.columns, key])] : config.columns.filter(value => value !== key);
          if (!input.checked) api.onHide?.(key); api.changed();
        });
        row.addEventListener('dragstart', event => { if (locked || disabled()) { event.preventDefault(); return; } dragRow = key; row.classList.add('dragging'); if (event.dataTransfer) { event.dataTransfer.setData('text/plain', key); event.dataTransfer.effectAllowed = 'move'; } });
        row.addEventListener('dragend', () => { dragRow = undefined; clearMarks(); row.classList.remove('dragging'); });
        row.addEventListener('dragover', event => {
          if (!dragRow || dragRow === key) return; event.preventDefault(); event.stopPropagation(); clearMarks();
          const box = row.getBoundingClientRect(); row.classList.add(event.clientY < box.top + box.height / 2 ? 'drop-before' : 'drop-after');
        });
        row.addEventListener('drop', event => {
          if (!dragRow) return; event.preventDefault(); event.stopPropagation();
          const box = row.getBoundingClientRect(), moved = dragRow; dragRow = undefined; clearMarks();
          place(moved, section, key, !(event.clientY < box.top + box.height / 2));
        });
        row.addEventListener('keydown', event => {
          if (!event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key) || locked) return;
          event.preventDefault();
          const index = keys.indexOf(key), other = keys[index + (event.key === 'ArrowUp' ? -1 : 1)];
          if (other) place(key, section, other, event.key === 'ArrowDown');
          target.querySelector('[data-column-row="' + key + '"]')?.focus();
        });
        list.append(row);
      }
      list.addEventListener('dragover', event => { if (!dragRow) return; event.preventDefault(); clearMarks(); list.classList.add('drop-end'); });
      list.addEventListener('dragleave', event => { if (!list.contains(event.relatedTarget)) list.classList.remove('drop-end'); });
      list.addEventListener('drop', event => { if (!dragRow) return; event.preventDefault(); const moved = dragRow; dragRow = undefined; clearMarks(); place(moved, section); });
      if (!keys.length) { const empty = document.createElement('p'); empty.className = 'memory-columns-empty'; empty.textContent = section === 'more' ? 'Drop a column here to hide it.' : 'Drop a column here to show it.'; list.append(empty); }
      target.append(list);
    }
  }
  return { normalize, visible, width, bind, renderSettings };
}
if (typeof module !== 'undefined') module.exports = { createTableColumns };
