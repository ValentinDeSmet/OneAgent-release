/**
 * My mission: the objectives of the year read first (key results, the work that serves them,
 * achievements counted from that work), the one-to-ones prepared from the facts in the
 * person's own template, presented as a clean page, and the annual review.
 * Mission, one-to-ones and review share the same private records in both hosts.
 * The factory is serialized into the cockpit webview: everything it needs lives inside it.
 */
function createCareerPage({ document, postMessage, openFile, openTask, openNote, openUrl, openRef, onActivate, icons = {} }) {
    const root = document.querySelector('#career'), win = document.defaultView;
    const icon = name => icons[name] || '';
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const uid = () => win.crypto.randomUUID();
    const clone = v => JSON.parse(JSON.stringify(v));
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    // The one-to-one template, in its order. The personal sections stay the person's words.
    const SECTIONS = [['liked', 'What I enjoyed'], ['lessLiked', 'What I enjoyed less'], ['feeling', 'How I feel overall'], ['learning', 'Latest decisions and learnings'], ['performance', 'My performance']];
    const PERSONAL = ['liked', 'lessLiked', 'feeling'];
    const STATUS = { active: ['On track', 'positive'], at_risk: ['At risk', 'warning'], off_track: ['Off track', 'negative'], achieved: ['Achieved', 'positive'], draft: ['Draft', 'neutral'], closed: ['Closed', 'neutral'] };
    const PRIORITY = { must_win: 'Must win', important: 'Important', complementary: 'Complementary' };
    const WORDS = { topic: 'topic', problem: 'topic', feature: 'sub-topic', discovery: 'study', commitment: 'topic', dependency: 'topic', bug: 'topic', feature_request: 'topic' };
    const wordOf = (v) => v.part ? 'sub-topic' : WORDS[v.kind];
    const COUNTS = { studies_decided: 'Studies decided', solutions_delivered: 'Solutions delivered', problems_solved: 'Problems solved', achievements: 'All achievements' };
    const DECISION = { open: 'Open', in_progress: 'Still open', done: 'Done', postponed: 'Postponed', abandoned: 'Dropped' };
    const REVIEW_TEMPLATE = '## Results\n\n\n## Beyond the mission\n\n\n## What I learned\n\n\n## Next year\n\n';
    let mounted = false, loading = false, loaded = false, stale = false, loadedAt = '', lastPayload = '';
    let data = { missions: [], interviews: [], existingMissions: [], tasks: {}, topicItems: [], kpis: [], activity: { notes: [], tasks: [] } };
    let tab = 'mission', year = new Date().getFullYear(), missionId = '', interviewId = '', presenting = false, hideFeeling = true;
    let draft = null, kind = '', dirty = false, saving = false, failed = false, editVersion = 0, timer;
    let edit = null, bilan = null, linkFor = '', linkQuery = '', achMenu = '', showEarlier = false, notice = '';
    const proposals = {}, busy = new Set(), pending = new Map();

    // ---------- dates and values ----------
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const parts = d => { const [y, mo, da] = String(d).slice(0, 10).split('-').map(Number); return { y, mo: mo - 1, da }; };
    const fmt = (d, withYear) => { if (!d) return ''; const p = parts(d); return `${p.da} ${MONTHS[p.mo]}${withYear || p.y !== year ? ' ' + p.y : ''}`; };
    const fmtWeek = d => `${DAYS[new Date(String(d).slice(0, 10) + 'T12:00:00Z').getUTCDay()]} ${fmt(d)}`;
    const fmtLong = d => { const p = parts(d); return `${p.da} ${LONG[p.mo]} ${p.y}`; };
    const period = (from, to) => from && to && parts(from).y === parts(to).y ? `${fmt(from).replace(/ \d{4}$/, '')} → ${fmt(to, true)}` : `${fmt(from, true)} → ${fmt(to, true)}`;
    const num = v => Number.isInteger(v) ? String(v) : String(Math.round(v * 10) / 10);
    const val = (v, unit) => v === undefined || v === null || v === '' ? '—' : unit === '%' ? `${num(v)} %` : unit && unit !== 'result' ? `${num(v)} ${unit}` : num(v);
    const first = name => String(name || '').trim().split(/\s+/)[0] || '';
    const sticker = (status, suffix = '') => { const [label, tone] = STATUS[status] || [status, 'neutral']; return `<span class="vp-sticker vp-sticker--small vp-sticker--${tone}">${esc(label + suffix)}</span>`; };
    // The same shapes as the graph and the Product space.
    const shape = k => `<i class="pm-wi-shape pm-wi-shape-${esc(k)}"></i>`;
    const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
    const short = (text, max = 26) => text.length > max ? text.slice(0, max - 1).trimEnd() + '…' : text;

    // ---------- data ----------
    const mission = () => data.missions.find(m => m.id === missionId);
    const yearMissions = () => data.missions.filter(m => m.year === year);
    const interviewsOf = m => data.interviews.filter(e => m && e.missionId === m.id);
    const realized = m => interviewsOf(m).filter(e => e.status === 'realized').sort((a, b) => b.date.localeCompare(a.date));
    const nextInterview = m => interviewsOf(m).filter(e => e.status !== 'realized').sort((a, b) => a.date.localeCompare(b.date))[0];
    const priorTo = (m, e) => realized(m).find(x => x.date < e.date && x.id !== e.id);
    const lastMeeting = m => realized(m).find(e => e.date <= today());
    const own = (m, r) => !r.kpiId || r.kpiId.startsWith(m.id + '-');
    const achievements = (m, from = '', to = '9999') => (m.insights?.events || []).filter(v => v.type === 'achievement' && v.date >= from && v.date <= to);
    const goalOf = (m, id) => m.goals.find(g => g.id === id);
    const current = () => tab === 'interviews' && interviewId ? (draft && kind === 'interview' && draft.id === interviewId ? draft : data.interviews.find(e => e.id === interviewId)) : undefined;
    function normalize(value) {
        const v = { missions: [], interviews: [], existingMissions: [], tasks: {}, topicItems: [], kpis: [], ...value };
        v.activity = { notes: [], tasks: [], ...(value.activity || {}) };
        for (const m of v.missions) m.insights = { work: {}, events: [], dismissed: 0, ...(m.insights || {}) };
        return v;
    }
    function replaceMission(m) {
        const i = data.missions.findIndex(x => x.id === m.id);
        if (i >= 0) data.missions[i] = { ...m, insights: m.insights || data.missions[i].insights };
        else data.missions.push(normalize({ missions: [m] }).missions[0]);
        missionId = m.id;
    }

    // ---------- host requests ----------
    const api = (operation, input = {}) => new Promise((resolve, reject) => { const requestId = uid(), t = win.setTimeout(() => { pending.delete(requestId); reject(new Error('No confirmation received. The draft is kept; refresh before trying to create it again.')); }, 120000); pending.set(requestId, { resolve, reject, t }); postMessage({ type: 'careerRequest', operation, requestId, input: { scope: 'portfolio', ...input } }); });
    const ai = (purpose, target = {}) => new Promise((resolve, reject) => { const requestId = uid(), t = win.setTimeout(() => { pending.delete(requestId); reject(new Error('The AI preparation timed out. Your text is kept.')); }, 180000); pending.set(requestId, { resolve, reject, t }); postMessage({ type: 'careerAi', requestId, input: { missionId: target.missionId ?? missionId, interviewId: target.interviewId ?? (kind === 'interview' ? draft?.id : ''), purpose } }); });
    function showError(error) { const n = root.querySelector('.career-error'); if (n) { n.textContent = error.message || String(error); n.hidden = false; } }
    function clearError() { const n = root.querySelector('.career-error'); if (n) { n.hidden = true; n.textContent = ''; } }
    function updateStatus() {
        const n = root.querySelector('#career-save-status');
        if (n && failed) n.innerHTML = 'Not saved: your draft is kept. Keep writing to try again, or <button type="button" class="vp-link vp-link--small" data-act="recover">compare with the saved version</button>';
        else if (n) n.textContent = saving ? 'Saving…' : dirty ? 'Unsaved changes' : notice || (kind ? 'Saved' : '');
        root.dataset.careerDirty = String(dirty || saving || Boolean(edit?.dirty));
    }
    function flash(text) { notice = text; updateStatus(); win.setTimeout(() => { if (notice === text) { notice = ''; updateStatus(); } }, 2500); }
    async function copy(text, done = 'Copied') { try { await win.navigator.clipboard.writeText(text); flash(done); } catch (error) { showError(error); } }

    // ---------- autosave (one-to-one and review texts) ----------
    function touch() { dirty = true; failed = false; editVersion++; updateStatus(); win.clearTimeout(timer); timer = win.setTimeout(save, 700); }
    function valid() { return draft && (kind === 'bilan' ? typeof draft.text === 'string' : draft.title?.trim()); }
    async function save() {
        win.clearTimeout(timer);
        if (!dirty || saving || failed) return;
        if (!valid()) { showError(new Error('Fill in the title to save the draft.')); updateStatus(); return; }
        const version = editVersion, sent = clone(draft);
        if (kind === 'interview') sent.decisions = sent.decisions.filter(d => d.title.trim());
        saving = true; updateStatus();
        try {
            const value = await api(kind === 'bilan' ? 'bilan-save' : 'interview-save', kind === 'bilan' ? { missionId: sent.missionId, year: sent.year, text: sent.text, revision: sent.revision } : { missionId: sent.missionId, interviewId: sent.id, interview: sent, revision: sent.revision });
            if (kind === 'bilan') { if (bilan) bilan.draft = value; }
            else { const i = data.interviews.findIndex(v => v.id === value.id); if (i >= 0) data.interviews[i] = value; else data.interviews.unshift(value); for (const d of draft.decisions) { const saved = value.decisions.find(x => x.id === d.id); if (saved) d.taskId = saved.taskId; } }
            draft.revision = value.revision; draft.file = value.file;
            if (version === editVersion) dirty = false;
        } catch (error) { failed = true; showError(error); }
        finally { saving = false; updateStatus(); if (dirty && !failed && version !== editVersion) void save(); }
    }
    async function settle() { await save(); return !dirty && !saving && !failed; }
    const editing = () => (root.contains(document.activeElement) && document.activeElement?.matches('input,textarea,select')) || Boolean(root.querySelector('dialog[open]')) || Boolean(edit?.dirty);
    async function load(force = false) {
        if (loading || dirty || saving || (!force && editing())) { stale = true; return; }
        loading = true;
        try {
            const value = await api('list'), text = JSON.stringify(value);
            stale = false; loaded = true; loadedAt = new Date().toTimeString().slice(0, 5);
            const changed = text !== lastPayload; lastPayload = text; data = normalize(value);
            if (!data.missions.some(m => m.id === missionId && m.year === year)) missionId = yearMissions().at(-1)?.id || '';
            if (draft && kind === 'interview') { const now = data.interviews.find(e => e.id === draft.id); if (!now) { draft = null; kind = ''; interviewId = ''; } else if (now.revision !== draft.revision) draft = clone(now); }
            if (changed || force) render();
            if (tab === 'bilan') await loadReview();
        } catch (error) { showError(error); }
        finally { loading = false; }
    }
    async function recover() {
        if (saving) return;
        if (kind === 'bilan') { failed = false; dirty = false; await loadReview(true); return; }
        const fresh = await api('list'), now = fresh.interviews.find(v => v.id === draft?.id);
        if (!now) { showError(new Error('No saved version found. Your draft stays on screen.')); return; }
        const readable = [now.title, ...SECTIONS.map(([key, label]) => label + '\n' + (now.sections[key] || ''))].join('\n\n');
        dialog('Review the saved version', form => { const text = plainField(form, 'Current version', readable, 'textarea'); text.readOnly = true; form.append(el('p', 'Loading this version replaces the draft on screen. Cancel keeps it.', 'cr-cap')); return () => ({}); }, async () => {
            dirty = false; failed = false; data = normalize(fresh); draft = clone(now); render();
        }, 'Load it');
    }
    async function loadReview(force) {
        const m = mission();
        if (!m) { bilan = null; return; }
        try {
            bilan = await api('bilan', { year, missionId: m.id });
            if (force || !(kind === 'bilan' && draft?.missionId === m.id && draft.year === year && dirty)) { draft = { missionId: m.id, year, text: bilan.draft?.text || REVIEW_TEMPLATE, revision: bilan.draft?.revision }; kind = 'bilan'; }
            if (tab === 'bilan') render();
        } catch (error) { showError(error); }
    }

    // ---------- DOM helpers for dialogs ----------
    const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
    function dialog(title, build, commit, submitLabel = 'Save') {
        const d = el('dialog', undefined, 'career-dialog'), form = el('form');
        form.append(el('h2', title));
        const message = el('p', '', 'career-dialog-error'); form.append(message);
        const values = build(form), footer = el('div', undefined, 'cr-row cr-dialog-foot');
        const cancel = el('button', commit ? 'Cancel' : 'Close', 'vp-button vp-button--small vp-button--tertiary'); cancel.type = 'button'; cancel.addEventListener('click', () => { d.close(); d.remove(); });
        footer.append(cancel);
        let submit;
        if (commit) { submit = el('button', submitLabel, 'vp-button vp-button--small'); submit.type = 'submit'; footer.append(submit); }
        form.append(footer);
        form.addEventListener('submit', async event => { event.preventDefault(); if (!commit) return; submit.disabled = true; try { await commit(values()); d.close(); d.remove(); } catch (error) { message.textContent = error.message; } finally { submit.disabled = false; } });
        d.append(form); root.append(d); d.showModal(); return d;
    }
    const plainField = (form, label, value, type = 'text') => { const box = el('label', undefined, 'career-field'); box.append(el('span', label)); const n = el(type === 'textarea' ? 'textarea' : 'input'); if (type !== 'textarea') n.type = type; if (type === 'number') n.step = 'any'; n.value = value ?? ''; n.defaultValue = n.value; box.append(n); form.append(box); return n; };

    // ---------- render ----------
    function render() {
        if (!mounted) return;
        const active = root.contains(document.activeElement) ? document.activeElement : null;
        const key = active ? ['data-field', 'data-key', 'data-index', 'data-edit-field', 'data-kr', 'data-kr-field', 'data-search'].map(a => active.getAttribute(a) === null ? '' : `[${a}="${String(active.getAttribute(a)).replace(/"/g, '\\"')}"]`).join('') : '';
        const selection = active && 'selectionStart' in active ? [active.selectionStart, active.selectionEnd] : null;
        const e = current(), m = mission();
        let html = '<div class="career-error" role="alert" hidden></div>';
        if (e && m) html += presenting ? presentHtml(e, m) : prepHtml(e, m);
        else html += headHtml() + (!loaded ? '<p class="cr-cap" role="status">Loading your mission…</p>' : tab === 'mission' ? missionHtml(m) : tab === 'interviews' ? interviewsHtml(m) : reviewHtml(m));
        root.querySelectorAll('dialog').forEach(d => d.remove());
        root.innerHTML = `<div class="cr-page${presenting && e ? ' cr-presenting' : ''}">${html}</div>`;
        if (key) { const again = root.querySelector(key); if (again) { again.focus(); if (selection && 'setSelectionRange' in again) try { again.setSelectionRange(...selection); } catch { /* not a text field */ } } }
        updateStatus();
    }
    function headHtml() {
        const years = [...new Set([...data.missions.map(m => m.year), new Date().getFullYear(), year])].sort((a, b) => a - b);
        const ms = yearMissions(), m = mission(), count = interviewsOf(m).length;
        const menu = [m ? ['new-perimeter', 'The perimeter changed…'] : null, ['new-mission', 'New mission'], data.existingMissions?.length ? ['resume-mission', 'Resume an existing mission'] : null, m?.file ? ['open-file', 'Open the Markdown'] : null].filter(Boolean);
        return `<div class="cr-head"><div><h1>My mission</h1><p>Your objectives for the year, what your work brings to them, and your one-to-ones. Private: nothing here is sent anywhere.</p></div>
<div class="cr-row cr-head-tools"><span id="career-save-status" class="cr-status" role="status"></span>${ms.length > 1 ? `<select class="cr-in cr-select" data-act-change="mission" aria-label="Mission">${ms.map(x => `<option value="${esc(x.id)}"${x.id === missionId ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}</select>` : ''}
<span class="cr-seg cr-small" role="group" aria-label="Year">${years.map(y => `<button type="button" data-act="year" data-year="${y}" aria-pressed="${y === year}">${y}</button>`).join('')}</span>
<span class="cr-menu-wrap"><button type="button" class="vp-icon-button vp-icon-button--small vp-icon-button--tertiary" data-act="menu" aria-label="More" title="More">${icon('more')}</button><span class="cr-menu" hidden>${menu.map(([act, label]) => `<button type="button" data-act="${act}">${esc(label)}</button>`).join('')}</span></span>
<button type="button" class="vp-icon-button vp-icon-button--small vp-icon-button--tertiary" data-act="refresh" aria-label="Refresh" title="Refresh">${icon('refresh')}</button></div></div>
<div class="vp-tabs cr-tabs"><div class="vp-tabs__list" role="tablist">${[['mission', 'Mission'], ['interviews', 'One-to-ones', count], ['bilan', 'Annual review']].map(([t, label, n]) => `<button type="button" class="vp-tabs__trigger" role="tab" data-act="tab" data-tab="${t}" aria-selected="${tab === t}"${tab === t ? ' data-selected' : ''}>${label}${n ? ` <b>${n}</b>` : ''}</button>`).join('')}</div></div>`;
    }

    // ---------- Mission tab ----------
    function missionHtml(m) {
        if (!m) return edit?.type === 'identity' ? identityEditor(null) : `<section class="cr-box cr-empty"><span class="cr-lbl">Mission ${year}</span><h2>Write your mission for ${year}</h2><p>Your role, your perimeter and the objectives of the year, once. OneAgent then follows what your work brings to them, counts your achievements and prepares your one-to-ones.</p><div class="cr-row"><button type="button" class="vp-button vp-button--small" data-act="new-mission">Create the mission</button>${data.existingMissions?.length ? '<button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="resume-mission">Resume an existing mission</button>' : ''}</div></section>`;
        const goals = m.goals, risky = goals.filter(g => ['at_risk', 'off_track'].includes(g.status)).length, fine = goals.filter(g => ['active', 'achieved'].includes(g.status)).length;
        const unmeasured = goals.filter(g => g.results.some(r => !r.counted && (r.currentValue === undefined || r.currentValue === null || Date.now() - Date.parse(r.measuredAt) > 28 * 86400000))).length;
        const summary = [risky ? `${risky} at risk` : '', fine ? `${fine} on track` : '', unmeasured ? `${unmeasured} with no recent measure` : ''].filter(Boolean).join(' · ');
        return `<div class="cr-cols"><div class="cr-main">${edit?.type === 'identity' ? identityEditor(m) : identityHtml(m)}
<div class="cr-sec-h"><h2>Objectives</h2><span class="cr-cap">${esc(summary)}</span><span class="cr-push"><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="new-goal">${icon('add')} Objective</button></span></div>
${goals.length ? '' : '<p class="cr-cap">No objective yet. Add the two to five things the year should change.</p>'}
${goals.map(g => edit?.type === 'goal' && edit.goalId === g.id ? goalEditor(m) : goalHtml(m, g)).join('')}${edit?.type === 'goal' && edit.isNew ? goalEditor(m) : ''}
</div><aside class="cr-side">${nextBox(m)}${newAchievementsBox(m)}${outsideBox(m)}</aside></div>`;
    }
    function identityHtml(m) {
        const facts = [period(m.periodStart, m.periodEnd), m.role ? esc(m.role) : '', m.manager ? `Manager <b>${esc(m.manager)}</b>` : '', m.functionalManager ? `Functional manager <b>${esc(m.functionalManager)}</b>` : ''].filter(Boolean);
        return `<section class="cr-box"><div class="cr-ident"><div><span class="cr-lbl">Mission ${m.year}</span><h2>${esc(m.label)}</h2><div class="cr-facts">${facts.map(f => `<span>${f}</span>`).join('')}</div>${m.perimeter ? `<p class="cr-perim">${esc(m.perimeter)}</p>` : ''}${m.description ? `<p class="cr-desc">${esc(m.description)}</p>` : ''}${m.additionalRole ? `<p class="cr-cap">Additional role: ${esc(m.additionalRole)}</p>` : ''}</div>
<div class="cr-row cr-top">${m.version > 1 ? `<span class="cr-ver"><span class="vp-sticker vp-sticker--small vp-sticker--neutral">Perimeter v${m.version}</span>since ${esc(fmt(m.periodStart))} · <button type="button" class="vp-link vp-link--small" data-act="history">History</button></span>` : ''}<button type="button" class="vp-button vp-button--small vp-button--secondary" data-act="edit-identity">${icon('edit')} Edit the mission</button></div></div></section>`;
    }
    function identityEditor(m) {
        const v = edit.value, f = (name, label, type = 'text') => `<label class="cr-f"><span>${label}</span>${type === 'textarea' ? `<textarea class="cr-in" data-edit-field="${name}" rows="3">${esc(v[name])}</textarea>` : `<input class="cr-in" type="${type}" data-edit-field="${name}" value="${esc(v[name])}">`}</label>`;
        const p = proposals.mission;
        return `<section class="cr-edit"><div class="cr-row"><span class="cr-lbl">${m ? 'Editing the mission' : 'New mission'}</span><span class="cr-push cr-row"><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="ai-mission"${busy.has('mission') || !m ? ' disabled' : ''}>${icon('sparkles')} ${busy.has('mission') ? 'Writing…' : 'Help me write it'}</button></span></div>
${f('label', 'Mission name')}<div class="cr-g2">${f('role', 'Role')}${f('additionalRole', 'Additional role')}</div>${f('perimeter', 'Perimeter', 'textarea')}${f('description', 'What the mission is for', 'textarea')}
<div class="cr-g2">${f('periodStart', 'Start', 'date')}${f('periodEnd', 'End', 'date')}</div><div class="cr-g2">${f('manager', 'Manager')}${f('functionalManager', 'Functional manager')}</div>
${p ? `<div class="cr-draft"><b>Proposal</b><p>${esc(p.mission?.description || p.text)}</p>${(p.mission?.goals || []).length ? `<p class="cr-cap">Objectives proposed: ${esc(p.mission.goals.map(g => g.title).join(' · '))}</p>` : ''}<div class="cr-row"><button type="button" class="vp-button vp-button--small vp-button--secondary" data-act="use-mission">Use it</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="drop-proposal" data-key="mission">Discard</button></div></div>` : ''}
<div class="cr-row"><button type="button" class="vp-button vp-button--small" data-act="save-identity">Save</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="cancel-edit">Cancel</button>${m ? '<span class="cr-push"><button type="button" class="vp-link vp-link--small" data-act="new-perimeter">The perimeter changed…</button></span>' : ''}</div></section>`;
    }
    function krHtml(m, g, r) {
        const start = r.baseline ?? r.history?.[0]?.value ?? 0, now = r.currentValue, target = r.target;
        const pct = target !== undefined && target !== null && now !== undefined && now !== null && target !== start ? Math.max(0, Math.min(1, (now - start) / (target - start))) : 0;
        const tone = g.status === 'at_risk' ? 'warning' : g.status === 'off_track' ? 'negative' : 'positive';
        const source = r.counted ? `<small class="cr-auto">${icon('sparkles')}Counted from your work · ${esc(COUNTS[r.count].toLowerCase())}</small>` : own(m, r) ? `<small>By hand${r.direction === 'decrease' ? ' · lower is better' : ''}</small>` : `<small>KPI · shared with Product → Goals${r.direction === 'decrease' ? ' · lower is better' : ''}</small>`;
        const measure = `<button type="button" class="vp-link vp-link--small" data-act="measure" data-goal="${esc(g.id)}" data-result="${esc(r.id)}">Add a measure</button>`;
        const weeks = r.measuredAt ? Math.floor((Date.now() - Date.parse(r.measuredAt)) / (7 * 86400000)) : 0;
        const value = r.counted ? `<b>${esc(val(now))}</b>today` : now === undefined || now === null ? `<b>—</b><span class="warn">Never measured</span>${measure}` : `<b>${esc(val(now, r.unit))}</b>${weeks >= 4 ? `<span class="warn">Not measured for ${weeks} weeks</span>` : `measured ${esc(fmt(r.measuredAt))}`}${measure}`;
        return `<div class="cr-kr"><span class="t">${esc(r.title)}${source}</span><span><span class="cr-bar"><i style="width:${Math.round(pct * 100)}%;--c:var(--vp-semantic-color-status-${tone})"></i></span><span class="cr-bar-legend"><span>${esc(val(start, r.unit))}</span><span>${target === undefined || target === null ? 'no target yet' : 'target ' + esc(val(target, r.unit))}${r.dueDate ? ' · ' + esc(fmt(r.dueDate)) : ''}</span></span></span><span class="v">${value}</span></div>`;
    }
    const chipStatus = w => [w.status, w.detail, w.since && (w.closed || w.status === 'Waiting') ? (w.closed ? '' : 'since ') + fmt(w.since) : ''].filter(Boolean).join(' · ');
    function goalHtml(m, g) {
        const work = m.insights.work[g.id] || [], since = lastMeeting(m)?.date || '';
        const all = achievements(m).filter(v => v.objectiveId === g.id), fresh = since ? all.filter(v => v.date > since).length : 0;
        const said = realized(m).flatMap(e => e.decisions.filter(d => d.objectiveId === g.id))[0];
        return `<article class="cr-box cr-obj" data-goal="${esc(g.id)}"><div class="cr-obj-top"><div><span class="cr-prio${g.priority === 'must_win' ? ' must' : ''}">${icon('star')}${esc(PRIORITY[g.priority] || g.priority)}</span><h3>${esc(g.title)}</h3>${g.why ? `<p class="cr-why">${esc(g.why)}</p>` : ''}</div>
<div class="cr-obj-acts">${sticker(g.status)}<button type="button" class="vp-icon-button vp-icon-button--small vp-icon-button--tertiary" data-act="edit-goal" data-goal="${esc(g.id)}" aria-label="Edit this objective" title="Edit this objective">${icon('edit')}</button></div></div>
${g.results.length ? `<div>${g.results.map(r => krHtml(m, g, r)).join('')}</div>` : `<p class="cr-cap cr-nokr">No key result yet: how will you know it worked? <button type="button" class="vp-link vp-link--small" data-act="edit-goal" data-goal="${esc(g.id)}">Add one</button></p>`}
<div class="cr-work"><div class="cr-work-h"><span class="cr-lbl">Your work for it</span><span class="cr-cap">· topics that contribute to this objective</span></div><div class="cr-wis">${work.map(w => `<button type="button" class="cr-wi" data-act="open-ref" data-ref="${esc(w.ref)}">${shape(w.kind)}<b>${esc(w.label)}</b><small${w.stuck ? ' class="stuck"' : ''}>${esc(chipStatus(w))}</small></button>`).join('')}<button type="button" class="cr-wi cr-add" data-act="link-open" data-goal="${esc(g.id)}">${icon('add')}Link a topic</button></div>${linkFor === g.id ? linker(m, g) : ''}</div>
<div class="cr-obj-foot"><span>${icon('trophy')}${plural(all.length, 'achievement')}${fresh ? ` · ${fresh} new` : ''}</span>${said ? `<span>${icon('message')}Last one-to-one: “${esc(said.title)}”</span>` : ''}</div></article>`;
    }
    function linker(m, g) {
        return `<div class="cr-linker"><input class="cr-in" data-search="${esc(g.id)}" placeholder="Find a topic, a sub-topic or a study" value="${esc(linkQuery)}" aria-label="Find a topic"><div class="cr-link-list">${linkMatches(m, g)}</div><div><button type="button" class="vp-link vp-link--small" data-act="link-close">Done</button></div></div>`;
    }
    function linkMatches(m, g) {
        const linked = new Set((m.insights.work[g.id] || []).map(w => w.ref)), q = linkQuery.trim().toLocaleLowerCase();
        const found = data.topicItems.filter(w => !linked.has(w.ref) && (!q || w.label.toLocaleLowerCase().includes(q))).sort((a, b) => Number(Boolean(a.closed)) - Number(Boolean(b.closed)) || a.label.localeCompare(b.label));
        if (!found.length) return `<p class="cr-cap">${q ? 'No topic matches.' : 'No topic in the Product space yet.'}</p>`;
        return found.slice(0, 12).map(w => `<button type="button" class="cr-link-item" data-act="link-add" data-goal="${esc(g.id)}" data-ref="${esc(w.ref)}">${shape(w.kind)}<b>${esc(w.label)}</b><small>${esc(wordOf(w) || w.kind)} · ${esc(chipStatus(w))}</small></button>`).join('') + (found.length > 12 ? `<p class="cr-cap">${found.length - 12} more: type to narrow.</p>` : '');
    }
    function goalEditor(m) {
        const v = edit.value, saved = m.goals.some(g => g.id === v.id), p = proposals['objective:' + v.id];
        const seg = (field, options) => `<span class="cr-seg cr-small">${options.map(([value, label]) => `<button type="button" data-act="edit-seg" data-field="${field}" data-value="${value}" aria-pressed="${v[field] === value}">${label}</button>`).join('')}</span>`;
        const measure = r => { const choice = r.count ? 'count:' + r.count : own(m, r) ? 'hand' : 'kpi:' + r.kpiId; const kpis = [...data.kpis]; if (choice.startsWith('kpi:') && !kpis.some(k => 'kpi:' + k.id === choice)) kpis.push({ id: r.kpiId, label: r.kpiId }); return `<select class="cr-in" data-kr="${esc(r.id)}" data-kr-field="measure" aria-label="Measured by"><option value="hand"${choice === 'hand' ? ' selected' : ''}>You, by hand</option>${Object.entries(COUNTS).map(([k, l]) => `<option value="count:${k}"${choice === 'count:' + k ? ' selected' : ''}>Counted: ${l.toLowerCase()}</option>`).join('')}${kpis.map(k => `<option value="kpi:${esc(k.id)}"${choice === 'kpi:' + k.id ? ' selected' : ''}>KPI · ${esc(k.label)}</option>`).join('')}</select>`; };
        const input = (r, field, type = 'text', w = '') => `<input class="cr-in" type="${type}"${type === 'number' ? ' step="any"' : ''} data-kr="${esc(r.id)}" data-kr-field="${field}" value="${esc(r[field] ?? '')}"${w ? ` style="width:${w}"` : ''} aria-label="${field}">`;
        const work = m.insights.work[v.id] || [];
        return `<article class="cr-edit" data-goal="${esc(v.id)}"><div class="cr-row"><span class="cr-lbl">${saved ? 'Editing an objective' : 'New objective'}</span><span class="cr-push"><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="ai-goal"${busy.has('objective') || !saved ? ' disabled' : ''}>${icon('sparkles')} ${busy.has('objective') ? 'Writing…' : 'Help me word it'}</button></span></div>
<input class="cr-in cr-title" data-edit-field="title" value="${esc(v.title)}" placeholder="What the year should change" aria-label="Objective">
<div class="cr-g2"><div class="cr-f"><span>Priority</span>${seg('priority', [['must_win', 'Must win'], ['important', 'Important'], ['complementary', 'Complementary']])}</div><div class="cr-f"><span>Progress</span>${seg('status', [['active', 'On track'], ['at_risk', 'At risk'], ['off_track', 'Off track'], ['achieved', 'Achieved']])}<small>Your judgement. The key results below show the numbers.</small></div></div>
<div class="cr-g2"><label class="cr-f"><span>Why · the expected result</span><textarea class="cr-in" data-edit-field="why" rows="3">${esc(v.why)}</textarea></label><label class="cr-f"><span>How · actions and deliverables</span><textarea class="cr-in" data-edit-field="actions" rows="3">${esc(v.actions)}</textarea></label></div>
<div class="cr-f"><span>Key results</span>${v.results.length ? `<div class="cr-scroll-x"><table class="cr-krt"><tr><th>Key result</th><th>Unit</th><th>Start</th><th>Target</th><th>Better</th><th>By</th><th>Measured by</th><th></th></tr>${v.results.map(r => `<tr><td>${input(r, 'title')}</td><td>${input(r, 'unit', 'text', '64px')}</td><td>${input(r, 'baseline', 'number', '76px')}</td><td>${input(r, 'target', 'number', '76px')}</td><td><select class="cr-in" data-kr="${esc(r.id)}" data-kr-field="direction" aria-label="Better when">${[['increase', 'Higher'], ['decrease', 'Lower'], ['target', 'On target']].map(([d, l]) => `<option value="${d}"${(r.direction || 'increase') === d ? ' selected' : ''}>${l}</option>`).join('')}</select></td><td>${input(r, 'dueDate', 'date')}</td><td>${measure(r)}</td><td><button type="button" class="vp-icon-button vp-icon-button--small vp-icon-button--ghost" data-act="kr-remove" data-kr="${esc(r.id)}" aria-label="Remove this key result" title="Remove">${icon('close')}</button></td></tr>`).join('')}</table></div>` : ''}
<div class="cr-row"><button type="button" class="vp-link vp-link--small" data-act="kr-add">${icon('add')} Key result</button><span class="cr-cap">“Measured by”: a KPI (shared with Product → Goals), a count from your work (such as studies decided), or you, by hand.</span></div></div>
<div class="cr-f"><span>Work that contributes</span>${saved ? `<div class="cr-wis">${work.map(w => `<span class="cr-wi">${shape(w.kind)}<b>${esc(w.label)}</b><button type="button" class="cr-x" data-act="link-remove" data-goal="${esc(v.id)}" data-ref="${esc(w.ref)}" aria-label="Unlink ${esc(w.label)}">${icon('close')}</button></span>`).join('')}<button type="button" class="cr-wi cr-add" data-act="link-open" data-goal="${esc(v.id)}">${icon('search')}Find a topic…</button></div>${linkFor === v.id ? linker(m, v) : ''}` : '<small>Save the objective first, then link the work that serves it.</small>'}</div>
${p?.objective ? `<div class="cr-draft"><b>${esc(p.objective.title)}</b>${p.objective.why ? `<p>${esc(p.objective.why)}</p>` : ''}${p.objective.actions ? `<p class="cr-cap">${esc(p.objective.actions)}</p>` : ''}${p.objective.results.length ? `<p class="cr-cap">Key results: ${esc(p.objective.results.map(r => r.title).join(' · '))}</p>` : ''}<div class="cr-row"><button type="button" class="vp-button vp-button--small vp-button--secondary" data-act="use-objective">Use this wording</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="drop-proposal" data-key="objective:${esc(v.id)}">Discard</button></div></div>` : ''}
<div class="cr-row"><button type="button" class="vp-button vp-button--small" data-act="save-goal">Save</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="cancel-edit">Cancel</button>${saved ? '<span class="cr-push"><button type="button" class="vp-link vp-link--small" data-act="remove-goal">Remove this objective</button></span>' : ''}</div>
<p class="cr-cap">Saved as an objective (OKR) in your memory: Today and Product → Goals read the same objective.</p></article>`;
    }
    function preparation(m, e) {
        const prev = e.previousDecisions || [], known = prev.filter(d => (d.taskId && data.tasks[d.taskId]) || d.state !== 'open').length;
        const written = SECTIONS.filter(([key]) => (e.sections[key] || '').trim()).length, decided = e.decisions.filter(d => d.title.trim()).length;
        const prior = priorTo(m, e);
        const items = [
            { label: `Facts since ${prior ? fmt(prior.date) : 'the start'} gathered`, ok: true, note: 'live' },
            { label: 'Last commitments', ok: known === prev.length, note: prev.length ? `${known} of ${prev.length}` : 'none' },
            { label: 'In your words', ok: written === SECTIONS.length, note: `${written} of ${SECTIONS.length}` },
            { label: 'My new decisions', ok: decided > 0, note: decided ? String(decided) : 'none yet' }
        ];
        return { items, pct: Math.round(items.filter(i => i.ok).length / items.length * 100) };
    }
    const checklist = (r, numbered) => `<span class="cr-meter"><i style="width:${r.pct}%"></i></span><ul class="cr-check">${r.items.map((i, n) => `<li class="${i.ok ? 'ok' : 'todo'}">${i.ok ? icon('check-circle') : '<span class="dot"></span>'}<span>${numbered ? `${n + 1} · ` : ''}${esc(i.label)}</span><small>${esc(i.note)}</small></li>`).join('')}</ul>`;
    function nextBox(m) {
        const e = nextInterview(m);
        if (!e) return `<section class="cr-box cr-info cr-next"><span class="cr-lbl">Next one-to-one</span><p class="cr-cap">Prepare it a few days before: the facts since the last one are gathered for you, and what you decided last time comes back.</p><div><button type="button" class="vp-button vp-button--small" data-act="new-interview">Prepare the next one-to-one</button></div></section>`;
        return `<section class="cr-box cr-info cr-next"><span class="cr-lbl">Next one-to-one</span><span class="cr-when">${esc(fmtWeek(e.date))}${m.manager ? ' · with ' + esc(first(m.manager)) : ''}</span>${checklist(preparation(m, e))}<div><button type="button" class="vp-button vp-button--small" data-act="open-interview" data-id="${esc(e.id)}">Prepare it ${icon('arrow-right')}</button></div></section>`;
    }
    function newAchievementsBox(m) {
        const since = lastMeeting(m)?.date || '', list = achievements(m).filter(v => !since || v.date > since);
        const rows = list.map(v => { const g = goalOf(m, v.objectiveId); return `<div class="cr-nw">${shape(v.kind)}<span><b>${esc(v.title)}</b><small>${esc(v.what)} · ${esc(fmt(v.date))}</small><span class="cr-menu-wrap"><button type="button" class="cr-for" data-act="ach-menu" data-ref="${esc(v.ref)}" aria-haspopup="true">${esc(g ? short(g.title) : 'Outside the mission')} ${icon('chevron-down')}</button>${achMenu === v.ref ? `<span class="cr-menu">${m.goals.map(x => `<button type="button" data-act="ach-move" data-ref="${esc(v.ref)}" data-goal="${esc(x.id)}">${esc(x.title)}</button>`).join('')}<button type="button" data-act="ach-move" data-ref="${esc(v.ref)}" data-goal="outside">Outside the mission</button></span>` : ''}</span></span><button type="button" class="vp-icon-button vp-icon-button--small vp-icon-button--ghost" data-act="ach-dismiss" data-ref="${esc(v.ref)}" aria-label="Not an achievement" title="Not an achievement">${icon('close')}</button></div>`; }).join('');
        return `<section class="cr-box"><div class="cr-box-h"><h3>${icon('trophy')}New achievements</h3><span class="cr-cap cr-push">${list.length ? `${list.length} since ${since ? esc(fmt(since)) : 'the start'}` : ''}</span></div><div class="cr-box-b">${list.length ? `<p class="cr-cap">Counted for you when your work reaches a result. Not yours? <b>×</b>. Wrong objective? Click it.</p>${rows}` : `<p class="cr-cap">Nothing new${since ? ' since ' + esc(fmt(since)) : ' yet'}. An achievement appears when a topic is delivered, solved or decided.</p>`}${m.insights.dismissed ? `<p class="cr-cap">${plural(m.insights.dismissed, 'result')} you removed this year.</p>` : ''}</div></section>`;
    }
    function outsideOf(m, from, to) {
        const manual = (m.unplanned || []).filter(c => c.date >= from && c.date <= to).map(c => ({ id: c.id, title: c.title, date: c.date, note: c.impact || c.description || '', manual: true }));
        const counted = achievements(m, from, to).filter(v => !v.objectiveId).map(v => ({ ref: v.ref, kind: v.kind, ...(v.part ? { part: true } : {}), title: v.title, date: v.date, note: v.what }));
        return [...manual, ...counted].sort((a, b) => b.date.localeCompare(a.date));
    }
    function outsideBox(m) {
        const list = outsideOf(m, `${m.year}-01-01`, `${m.year}-12-31`);
        return `<section class="cr-box"><div class="cr-box-h"><h3>${icon('rocket')}Outside the mission</h3><span class="cr-cap cr-push">${list.length ? `${list.length} this year` : ''}</span></div><div class="cr-box-b">${list.length ? list.map(c => `<div class="cr-outside">${c.manual ? `<button type="button" class="cr-linkish" data-act="edit-contribution" data-id="${esc(c.id)}"><b>${esc(c.title)}</b></button>` : `<button type="button" class="cr-linkish" data-act="open-ref" data-ref="${esc(c.ref)}"><b>${esc(c.title)}</b></button>`}<small>${esc(MONTHS[parts(c.date).mo])}${c.note ? ' · ' + esc(c.note) : ''}</small></div>`).join('') : '<p class="cr-cap">What you did beyond your objectives: help to another team, a workshop, an onboarding. It counts in your review.</p>'}<div><button type="button" class="vp-link vp-link--small" data-act="add-contribution">${icon('add')} Add one</button></div></div></section>`;
    }

    // ---------- One-to-ones tab ----------
    function interviewsHtml(m) {
        if (!m) return '<section class="cr-box cr-empty"><h2>No mission yet</h2><p>Write your mission first: each one-to-one starts from its objectives.</p><div><button type="button" class="vp-button vp-button--small" data-act="tab" data-tab="mission">Go to the mission</button></div></section>';
        const e = nextInterview(m), past = realized(m), cols = [...past].reverse().filter(x => parts(x.date).y === year);
        const next = e ? `<section class="cr-box cr-info cr-mtg-next"><div class="cr-stack"><span class="cr-lbl">Next one-to-one</span><span class="cr-big">${esc(fmtWeek(e.date))}${m.manager ? ' · with ' + esc(m.manager) : ''}</span><span class="cr-cap">Covers ${esc(period(e.periodStart, e.periodEnd))}. Started from what you decided last time, and from your work since then.</span><div class="cr-row"><button type="button" class="vp-button vp-button--small" data-act="open-interview" data-id="${esc(e.id)}">Continue preparing ${icon('arrow-right')}</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="present" data-id="${esc(e.id)}">${icon('play')} Present</button></div></div><div class="cr-stack">${checklist(preparation(m, e))}</div></section>`
            : `<section class="cr-box cr-info cr-mtg-next"><div class="cr-stack"><span class="cr-lbl">Next one-to-one</span><span class="cr-cap">Prepare it a few days before: the facts since the last one are gathered for you, and what you decided last time comes back.</span><div><button type="button" class="vp-button vp-button--small" data-act="new-interview">Prepare the next one-to-one</button></div></div></section>`;
        const cell = (x, g, prev) => { const s = x.missionSnapshot?.goals?.find(y => y.id === g.id)?.status, changed = prev && prev.missionSnapshot?.version !== x.missionSnapshot?.version; return `<div><i class="cr-cell ${s === 'at_risk' ? 'c-risk' : s === 'off_track' ? 'c-off' : s && s !== 'draft' && s !== 'closed' ? 'c-ok' : 'c-none'}${changed ? ' c-v2' : ''}" title="${esc(x.date)} · ${esc(STATUS[s]?.[0] || 'Not discussed')}"></i></div>`; };
        const label = x => cols.filter(y => parts(y.date).mo === parts(x.date).mo).length > 1 ? fmt(x.date) : MONTHS[parts(x.date).mo];
        const grid = cols.length ? `<section class="cr-box"><div class="cr-box-h"><h2>${icon('bar-chart')}Your objectives, one-to-one after one-to-one</h2><span class="cr-cap cr-push">the status at each meeting</span></div><div class="cr-box-b"><div class="cr-scroll-x"><div class="cr-grid-st" style="grid-template-columns:minmax(150px,230px) repeat(${cols.length + (e ? 1 : 0)},minmax(34px,1fr))"><div class="ch rh"></div>${cols.map(x => `<div class="ch">${esc(label(x))}</div>`).join('')}${e ? `<div class="ch next">${esc(fmt(e.date))}</div>` : ''}${m.goals.map(g => `<div class="rh" title="${esc(g.title)}">${esc(short(g.title, 34))}</div>${cols.map((x, i) => cell(x, g, cols[i - 1])).join('')}${e ? '<div><i class="cr-cell c-none"></i></div>' : ''}`).join('')}</div></div><div class="cr-legend"><span><i class="cr-cell c-ok"></i>On track</span><span><i class="cr-cell c-risk"></i>At risk</span><span><i class="cr-cell c-off"></i>Off track</span><span><i class="cr-cell c-none"></i>Not discussed</span>${cols.some((x, i) => i && cols[i - 1].missionSnapshot?.version !== x.missionSnapshot?.version) ? '<span><i class="cr-cell c-ok c-v2"></i>Perimeter changed</span>' : ''}</div></div></section>` : '';
        const row = x => { const ach = achievements(m, x.periodStart, x.periodEnd).length, changed = past[past.indexOf(x) + 1] && past[past.indexOf(x) + 1].missionSnapshot?.version !== x.missionSnapshot?.version; const said = x.decisions[0]?.title || x.sections.managerFeedback || ''; return `<div class="cr-mtg${changed ? ' v2' : ''}"><span class="d">${esc(fmt(x.date))}<small>${esc(period(x.periodStart, x.periodEnd))}</small></span><span class="s">${changed ? `<b>Perimeter v${x.missionSnapshot.version}</b> · ` : ''}<b>${plural(x.decisions.length, 'decision')}</b> · <b>${plural(ach, 'achievement')}</b>${said ? ` · “${esc(short(said, 90))}”` : ''}</span><span class="vp-sticker vp-sticker--small vp-sticker--positive">Done</span><button type="button" class="vp-link vp-link--small" data-act="open-interview" data-id="${esc(x.id)}">Open</button></div>`; };
        const shown = showEarlier ? past : past.slice(0, 6);
        return `<div class="cr-main">${next}${grid}<section class="cr-box"><div class="cr-box-h"><h2>${icon('history')}Past one-to-ones</h2><span class="cr-push"><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="new-interview">${icon('add')} One-to-one</button></span></div><div>${past.length ? shown.map(row).join('') + (past.length > shown.length ? `<div class="cr-mtg"><span class="d cr-cap">${past.length - shown.length} earlier</span><span class="s"></span><span></span><button type="button" class="vp-link vp-link--small" data-act="earlier">Show</button></div>` : '') : '<p class="cr-cap cr-pad">No one-to-one done yet. Each one you close here keeps its objectives, decisions and achievements.</p>'}</div></section></div>`;
    }

    // ---------- Preparing a one-to-one ----------
    function factsFor(m, g, from, to) {
        const facts = [];
        for (const v of (m.insights.events || []).filter(v => v.objectiveId === g.id && v.date >= from && v.date <= to))
            facts.push(v.type === 'achievement' ? { cls: 'win', icon: 'trophy', text: `${v.what}: ${v.title}`, date: v.date, ref: v.ref, word: wordOf(v) } : { cls: 'dec', icon: 'check-circle', text: `Solutions decided on ${v.title}${v.text ? ': ' + v.text : ''}`, date: v.date, ref: v.ref, word: wordOf(v) });
        for (const r of g.results) {
            if (r.counted) {
                const all = achievements(m).filter(v => v.objectiveId === g.id && (r.count === 'achievements' || v.counts?.includes(r.count))), before = all.filter(v => v.date < from).length, now = all.filter(v => v.date <= to).length;
                if (now !== before) facts.push({ cls: 'num', icon: 'line-chart', html: `${esc(r.title)}: ${before} → <b>${now}</b>${r.target != null ? ` of ${esc(val(r.target))}` : ''}`, note: 'counted from your work' });
                continue;
            }
            const history = r.history || [], within = history.filter(h => h.measuredAt.slice(0, 10) >= from && h.measuredAt.slice(0, 10) <= to);
            if (!within.length) continue;
            const before = [...history].reverse().find(h => h.measuredAt.slice(0, 10) < from)?.value ?? r.baseline, latest = within.at(-1);
            facts.push({ cls: 'num', icon: 'line-chart', html: `${esc(r.title)}: ${before === undefined || before === null ? '' : esc(val(before, r.unit)) + ' → '}<b>${esc(val(latest.value, r.unit))}</b>${r.target != null ? ` (target ${esc(val(r.target, r.unit))})` : ''}`, date: latest.measuredAt.slice(0, 10), note: own(m, r) ? 'measure' : 'KPI' });
        }
        for (const w of (m.insights.work[g.id] || []).filter(w => w.stuck))
            facts.push({ cls: 'stuck', icon: 'warning-error', text: `${w.label} still waits${w.since ? ' since ' + fmt(w.since) : ''}.`, ref: w.ref, word: wordOf(w) });
        return facts;
    }
    const factLi = f => `<li class="${f.cls}">${icon(f.icon)}<span>${f.html || esc(f.text)}</span><small>${[f.date ? esc(fmt(f.date)) : '', f.note ? esc(f.note) : '', f.ref ? `<button type="button" class="cr-linkish" data-act="open-ref" data-ref="${esc(f.ref)}">${esc(f.word || 'open')}</button>` : ''].filter(Boolean).join(' · ')}</small></li>`;
    function sinceHtml(m, e, goals) {
        const from = e.periodStart, to = e.periodEnd || today(), prior = priorTo(m, e);
        const blocks = goals.map(g => { const facts = factsFor(m, g, from, to), before = prior?.missionSnapshot?.goals?.find(x => x.id === g.id)?.status; return `<div class="cr-since"><div class="cr-since-h"><b>${esc(g.title)}</b>${before ? `<span class="cr-moved">${sticker(before)}as on ${esc(fmt(prior.date))}</span>` : `<span class="cr-moved">${sticker(g.status)}today</span>`}</div>${facts.length ? `<ul class="cr-facts-l">${facts.map(factLi).join('')}</ul>` : '<p class="cr-cap">Nothing moved in the period.</p>'}</div>`; });
        const outside = outsideOf(m, from, to);
        if (outside.length) blocks.push(`<div class="cr-since"><div class="cr-since-h"><b>Outside the mission</b></div><ul class="cr-facts-l">${outside.map(c => factLi({ cls: 'win', icon: 'trophy', text: c.title, date: c.date, ref: c.ref, word: wordOf(c) })).join('')}</ul></div>`);
        return blocks.join('');
    }
    function commitHtml(e, d, i, readonly) {
        const t = d.taskId && data.tasks[d.taskId];
        const seg = readonly ? '' : `<span class="cr-seg cr-small">${[['done', 'Done'], ['in_progress', 'Still open'], ['postponed', 'Postponed'], ['abandoned', 'Dropped']].map(([s, l]) => `<button type="button" data-act="prev-state" data-index="${i}" data-value="${s}" aria-pressed="${d.state === s}">${l}</button>`).join('')}</span>`;
        if (t) { const done = ['done', 'archived'].includes(t.status), running = ['in_progress', 'ready', 'blocked'].includes(t.status); return `<div class="cr-commit"><span class="${done ? 'ok' : 'run'}">${icon(done ? 'check-circle' : 'time')}</span><span>${esc(d.title)}<small>${done ? `Done${t.updatedAt ? ' on ' + esc(fmt(t.updatedAt)) : ''} · from its task` : `Task ${running ? 'in progress' : 'open'}${t.deadline ? ' · due ' + esc(fmt(t.deadline)) : ''}`} · <button type="button" class="cr-linkish" data-act="open-task" data-id="${esc(d.taskId)}">task</button></small></span><span class="vp-sticker vp-sticker--small vp-sticker--${done ? 'positive' : running ? 'info' : 'neutral'}">${done ? 'Done' : running ? 'In progress' : 'Open'}</span></div>`; }
        if (d.state !== 'open') return `<div class="cr-commit"><span class="${d.state === 'done' ? 'ok' : 'run'}">${icon(d.state === 'done' ? 'check-circle' : 'time')}</span><span>${esc(d.title)}<small>Your answer${d.deadline ? ' · was due ' + esc(fmt(d.deadline)) : ''}</small></span>${seg || `<span class="vp-sticker vp-sticker--small vp-sticker--neutral">${esc(DECISION[d.state])}</span>`}</div>`;
        return `<div class="cr-commit"><span class="ask">${icon('question')}</span><span>${esc(d.title)}<small>No task, no news. Where is it?</small></span>${seg}</div>`;
    }
    function wordHtml(e, key, label, readonly) {
        const personal = PERSONAL.includes(key), q = proposals['questions:' + key + ':' + e.id], p = proposals['section:' + key + ':' + e.id], working = busy.has(key + ':' + e.id);
        const ask = readonly ? '' : personal ? `<span class="cr-push"><button type="button" class="vp-link vp-link--small" data-act="ai-questions" data-key="${key}"${working ? ' disabled' : ''}>${icon('sparkles')} ${working ? 'Thinking…' : 'Ask me a few questions'}</button></span>` : `<span class="cr-push"><button type="button" class="vp-link vp-link--small" data-act="ai-section" data-key="${key}"${working ? ' disabled' : ''}>${icon('sparkles')} ${working ? 'Drafting…' : 'Draft from the facts'}</button></span>`;
        return `<div class="cr-word"><div class="cr-word-h"><b>${esc(label)}</b><span class="cr-own">${personal ? icon('lock') + 'Only you write this' : icon('sparkles') + 'The agent can draft it from the facts'}</span>${ask}</div>
<textarea class="cr-in cr-txt" data-field="section" data-key="${key}" rows="3" placeholder="${personal ? 'Write it as it comes…' : 'Nothing yet.'}"${readonly ? ' disabled' : ''}>${esc(e.sections[key] || '')}</textarea>
${q?.length ? `<ul class="cr-qs">${q.map(x => `<li>${esc(x)}</li>`).join('')}<li class="cr-qs-x"><button type="button" class="vp-link vp-link--small" data-act="drop-proposal" data-key="questions:${key}:${esc(e.id)}">Hide the questions</button></li></ul>` : ''}
${p ? `<div class="cr-draft"><p>${esc(p.text)}</p>${p.sources?.length ? `<span class="cite">From: ${esc(p.sources.slice(0, 6).map(s => s.title).join(' · '))}</span>` : ''}<div class="cr-row"><button type="button" class="vp-button vp-button--small vp-button--secondary" data-act="keep-draft" data-key="${key}">Keep it</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="keep-draft" data-key="${key}" data-then="edit">Edit</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="drop-proposal" data-key="section:${key}:${esc(e.id)}">Discard</button></div></div>` : ''}</div>`;
    }
    function agenda(m, e, goals) {
        const items = [], from = e.periodStart, to = e.periodEnd || today();
        for (const g of goals) {
            const wins = achievements(m, from, to).filter(v => v.objectiveId === g.id), stuck = (m.insights.work[g.id] || []).filter(w => w.stuck);
            if (wins.length) items.push([wins.length === 1 ? wins[0].title : `${short(g.title, 40)}: ${plural(wins.length, 'result')}`, 'win']);
            if (['at_risk', 'off_track'].includes(g.status)) items.push([short(g.title, 60), `${STATUS[g.status][0].toLowerCase()}${stuck.length ? ' · need your help' : ''}`]);
        }
        const prev = e.previousDecisions || [];
        if (prev.length) { const open = prev.filter(d => !(d.taskId && ['done', 'archived'].includes(data.tasks[d.taskId]?.status)) && d.state !== 'done').length; items.push(['Last commitments', open ? `${prev.length - open} done, ${open} open` : 'all done']); }
        for (const d of e.decisions.filter(d => d.title.trim())) items.push([d.title, 'to decide']);
        return items;
    }
    function prepHtml(e, m) {
        const readonly = e.status === 'realized', goals = readonly ? e.missionSnapshot.goals : m.goals, prior = priorTo(m, e);
        const prev = e.previousDecisions || [], known = prev.filter(d => (d.taskId && data.tasks[d.taskId]) || d.state !== 'open').length;
        const written = SECTIONS.filter(([key]) => (e.sections[key] || '').trim()).length, items = agenda(m, e, goals);
        const carried = readonly ? [] : prev.filter(d => ['in_progress', 'postponed'].includes(d.state) && !d.taskId && !e.decisions.some(x => x.title.trim().toLocaleLowerCase() === d.title.trim().toLocaleLowerCase()));
        const suggested = proposals['decisions:' + e.id] || [], from = e.periodStart, to = e.periodEnd || today();
        const status = e.status === 'realized' ? ['Done', 'positive'] : e.status === 'ready' ? ['Meeting held', 'info'] : ['Preparing', 'info'];
        const goalName = id => goalOf(m, id)?.title;
        const decisionRow = (d, i) => `<div class="cr-raise">${icon('message')}<span><input class="cr-in cr-plain" data-field="decision-title" data-index="${i}" value="${esc(d.title)}" placeholder="A decision, or a point to raise" aria-label="Decision"${readonly ? ' disabled' : ''}><small>${[d.taskId ? `<button type="button" class="cr-linkish" data-act="open-task" data-id="${esc(d.taskId)}">Its task</button>` : '', goalName(d.objectiveId) ? esc(short(goalName(d.objectiveId), 40)) : '', d.comment ? esc(d.comment) : ''].filter(Boolean).join(' · ')}</small></span><span class="cr-row">${d.taskId ? '' : `<label class="cr-tog"><button type="button" class="vp-toggle vp-toggle--small" role="switch" aria-checked="${Boolean(d.toTask)}"${d.toTask ? ' data-checked' : ''} data-act="decision-task" data-index="${i}"${readonly ? ' disabled' : ''}></button>Becomes a task if agreed</label>`}${readonly ? '' : `<button type="button" class="vp-icon-button vp-icon-button--small vp-icon-button--ghost" data-act="decision-remove" data-index="${i}" aria-label="Remove" title="Remove">${icon('close')}</button>`}</span></div>`;
        const reads = [['Topic results', (m.insights.events || []).filter(v => v.date >= from && v.date <= to).length], ['Tasks done or changed', data.activity.tasks.filter(t => t.date >= from && t.date <= to).length], ['KPI measures', goals.flatMap(g => g.results).flatMap(r => r.history || []).filter(h => h.measuredAt.slice(0, 10) >= from && h.measuredAt.slice(0, 10) <= to).length], ['Notes and meetings', data.activity.notes.filter(d => d >= from && d <= to).length]];
        const step5 = e.status === 'draft' ? `<div class="cr-locked">${icon('lock')}<span>Opens once the meeting happened: ${esc(first(m.manager) ? first(m.manager) + '’s' : 'your manager’s')} feedback, and the decisions you agreed on. Agreed decisions become tasks, and the next one-to-one starts from them.</span></div><div><button type="button" class="vp-button vp-button--small vp-button--secondary" data-act="meeting-held">${icon('check')} The meeting happened</button></div>`
            : `<label class="cr-f"><span>${esc(first(m.manager) ? first(m.manager) + '’s feedback' : 'Your manager’s feedback')}</span><small>Their words, as you noted them. Never drafted by the agent.</small><textarea class="cr-in cr-txt" data-field="section" data-key="managerFeedback" rows="3"${readonly ? ' disabled' : ''}>${esc(e.sections.managerFeedback || '')}</textarea></label>${readonly ? `<div class="cr-row"><span class="cr-cap">Closed. Decisions agreed as tasks were created.</span><span class="cr-push"><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="reopen">Add a correction</button></span></div>` : `<p class="cr-cap">Check “Becomes a task if agreed” on the decisions above that you agreed on.</p><div><button type="button" class="vp-button vp-button--small" data-act="close-interview">${icon('check')} Close the one-to-one</button></div>`}`;
        return `<div class="cr-crumb"><button type="button" class="vp-link vp-link--small" data-act="back">${icon('arrow-left')} One-to-ones</button><span id="career-save-status" class="cr-status" role="status"></span></div>
<div class="cr-head"><div><h1>One-to-one · ${esc(fmtWeek(e.date))}</h1><div class="cr-meta">${m.manager ? `<span>with ${esc(m.manager)}</span>` : ''}<span>covers ${esc(period(e.periodStart, e.periodEnd))}</span><span class="vp-sticker vp-sticker--small vp-sticker--${status[1]}">${status[0]}</span></div></div>
<div class="cr-row"><button type="button" class="vp-button vp-button--small vp-button--secondary" data-act="present" data-id="${esc(e.id)}">${icon('play')} Present</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="copy-doc">${icon('file-copy')} Copy for a doc</button><span class="cr-menu-wrap"><button type="button" class="vp-icon-button vp-icon-button--small vp-icon-button--tertiary" data-act="menu" aria-label="More" title="More">${icon('more')}</button><span class="cr-menu" hidden>${readonly ? '' : '<button type="button" data-act="change-date">Change the date…</button>'}${e.file ? '<button type="button" data-act="open-interview-file">Open the Markdown</button>' : ''}<button type="button" data-act="delete-interview">Delete this one-to-one…</button></span></span></div></div>
<div class="cr-cols"><div class="cr-main">
<section class="cr-box"><div class="cr-box-h"><span class="cr-step">1</span><h2>Since last time</h2><span class="cr-built cr-push">${icon('sparkles')}Built from your work${loadedAt ? ' at ' + esc(loadedAt) : ''} · <button type="button" class="vp-link vp-link--small" data-act="refresh">Rebuild</button></span></div><div class="cr-box-b">${sinceHtml(m, e, goals)}<p class="cr-cap">Facts only, dated by when each topic reached its result, not by its last edit. Achievements are counted for you; <b>×</b> on the Mission page removes one.</p></div></section>
<section class="cr-box"><div class="cr-box-h"><span class="cr-step">2</span><h2>${prior ? `What you committed to on ${esc(fmt(prior.date))}` : 'What you committed to last time'}</h2><span class="cr-cap cr-push">${prev.length ? `${known} of ${prev.length} known` : ''}</span></div><div class="cr-box-b">${prev.length ? prev.map((d, i) => commitHtml(e, d, i, readonly)).join('') : '<p class="cr-cap">Nothing was decided last time.</p>'}</div></section>
<section class="cr-box"><div class="cr-box-h"><span class="cr-step">3</span><h2>In your words</h2><span class="cr-cap cr-push">${written} of ${SECTIONS.length} written</span></div><div class="cr-box-b cr-words">${SECTIONS.map(([key, label]) => wordHtml(e, key, label, readonly)).join('')}</div></section>
<section class="cr-box"><div class="cr-box-h"><span class="cr-step">4</span><h2>My new decisions</h2><span class="cr-cap">and what you want to raise</span>${readonly ? '' : `<span class="cr-push cr-row"><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="ai-decisions"${busy.has('decisions:' + e.id) ? ' disabled' : ''}>${icon('sparkles')} ${busy.has('decisions:' + e.id) ? 'Thinking…' : 'Suggest'}</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="decision-add">${icon('add')} Point</button></span>`}</div><div class="cr-box-b">
${e.decisions.map(decisionRow).join('')}
${carried.map(d => `<div class="cr-raise sug">${icon('history')}<span><b>${esc(d.title)}</b><small>${esc(DECISION[d.state])} since ${prior ? esc(fmt(prior.date)) : 'last time'}</small></span><span class="cr-row"><button type="button" class="vp-button vp-button--small vp-button--secondary" data-act="carry" data-id="${esc(d.id)}">Carry it over</button></span></div>`).join('')}
${suggested.map((d, i) => `<div class="cr-raise sug">${icon('sparkles')}<span><b>${esc(d.title)}</b><small>Suggested${d.why ? ': ' + esc(d.why) : ''}</small></span><span class="cr-row"><button type="button" class="vp-button vp-button--small vp-button--secondary" data-act="suggest-add" data-index="${i}">Add</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="suggest-drop" data-index="${i}">No</button></span></div>`).join('')}
${!e.decisions.length && !carried.length && !suggested.length ? '<p class="cr-cap">What you will do next, and what you need from your manager.</p>' : ''}
${(e.sections.next || '').trim() ? `<label class="cr-f"><span>Notes</span><textarea class="cr-in cr-txt" data-field="section" data-key="next" rows="3"${readonly ? ' disabled' : ''}>${esc(e.sections.next)}</textarea></label>` : ''}</div></section>
<section class="cr-box${e.status === 'draft' ? ' cr-alt' : ''}"><div class="cr-box-h"><span class="cr-step">5</span><h2>After the meeting</h2></div><div class="cr-box-b">${step5}</div></section>
</div><aside class="cr-side">
<section class="cr-box"><div class="cr-box-h"><h3>${icon('list-check')}Ready for the meeting?</h3></div><div class="cr-box-b">${checklist(preparation(m, e), true)}</div></section>
<section class="cr-box"><div class="cr-box-h"><h3>${icon('text')}Agenda</h3><span class="cr-push"><button type="button" class="vp-link vp-link--small" data-act="copy-agenda">${icon('file-copy')} Copy</button></span></div><div class="cr-box-b">${items.length ? `<ol class="cr-agenda">${items.map(([t, s]) => `<li>${esc(t)}<small>${esc(s)}</small></li>`).join('')}</ol>` : '<p class="cr-cap">It fills in from steps 1 to 4.</p>'}<p class="cr-cap">Built from steps 1 to 4. Copy it into the meeting invite.</p></div></section>
<section class="cr-box"><div class="cr-box-h"><h3>${icon('database')}What the agent read</h3></div><div class="cr-box-b cr-srcs">${reads.map(([l, n]) => `<span><span>${l}</span><b>${n}</b></span>`).join('')}<span class="cr-cap">Between ${esc(fmt(from))} and ${esc(fmt(to))}.</span></div></section>
</aside></div>`;
    }

    // ---------- Presenting ----------
    function sheet(m, e) {
        const goals = e.status === 'realized' ? e.missionSnapshot.goals : m.goals, outside = outsideOf(m, e.periodStart, e.periodEnd || today());
        const krs = g => g.results.map(r => `${r.title}: ${r.counted ? val(r.currentValue) : val(r.currentValue, r.unit)}${r.target != null ? ` (target ${val(r.target, r.unit)})` : ''}${r.measuredAt && !r.counted ? ` · ${fmt(r.measuredAt)}` : ''}`);
        const prev = (e.previousDecisions || []).map(d => { const t = d.taskId && data.tasks[d.taskId]; const state = t ? (['done', 'archived'].includes(t.status) ? 'Done' : ['in_progress', 'ready', 'blocked'].includes(t.status) ? 'In progress' : 'Open') : DECISION[d.state]; return [state, d.title]; });
        const sections = SECTIONS.map(([key, label]) => ({ key, label, text: (e.sections[key] || '').trim() }));
        return { goals, outside, krs, prev, sections, decisions: e.decisions.filter(d => d.title.trim()), next: (e.sections.next || '').trim(), feedback: (e.sections.managerFeedback || '').trim() };
    }
    function presentHtml(e, m) {
        const s = sheet(m, e), para = text => text ? text.split(/\n{2,}/).map(p => `<p>${esc(p)}</p>`).join('') : '<p class="cr-quiet">Not written.</p>';
        return `<div class="cr-present"><div class="cr-present-bar"><b>Presenting · One-to-one ${esc(fmt(e.date))}</b><label class="cr-tog"><button type="button" class="vp-toggle vp-toggle--small" role="switch" aria-checked="${hideFeeling}"${hideFeeling ? ' data-checked' : ''} data-act="hide-feeling"></button>Hide “How I feel”</label><span class="cr-push cr-row"><span id="career-save-status" class="cr-status" role="status"></span><button type="button" class="vp-button vp-button--small vp-button--secondary" data-act="copy-doc">${icon('file-copy')} Copy for a doc</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="stop-presenting">${icon('close')} Stop presenting</button></span></div>
<article class="cr-sheet"><div><h1>One-to-one · ${esc(fmtLong(e.date))}</h1><p class="cr-sub">${m.manager ? `With ${esc(m.manager)} · ` : ''}covers ${esc(fmtLong(e.periodStart))} → ${esc(fmtLong(e.periodEnd || e.date))} · ${esc(m.label)}${e.missionSnapshot?.version > 1 ? `, perimeter v${e.missionSnapshot.version}` : ''}</p></div>
<section><h2>Objectives</h2><div class="cr-scroll-x"><table class="cr-pt"><tr><th>Objective</th><th>Status</th><th>Key results</th></tr>${s.goals.map(g => { const k = s.krs(g); return `<tr><td><b>${esc(g.title)}</b><small>${esc(PRIORITY[g.priority] || '')}</small></td><td>${sticker(g.status)}</td><td>${k.length ? esc(k[0]) + k.slice(1).map(x => `<small>${esc(x)}</small>`).join('') : '<span class="cr-quiet">No key result</span>'}</td></tr>`; }).join('')}</table></div></section>
${s.prev.length ? `<section><h2>What I committed to last time</h2><ul>${s.prev.map(([state, title]) => `<li><b>${esc(state)}</b> · ${esc(title)}</li>`).join('')}</ul></section>` : ''}
${s.outside.length ? `<section><h2>Outside the mission</h2><ul>${s.outside.map(c => `<li>${esc(c.title)}</li>`).join('')}</ul></section>` : ''}
${s.sections.map(x => x.key === 'feeling' && hideFeeling ? `<div class="cr-hidden-sec">${icon('eye-off')}“How I feel overall” is hidden while presenting. It stays in your one-to-one.</div>` : `<section><h2>${esc(x.label)}</h2>${para(x.text)}</section>`).join('')}
<section><h2>My new decisions</h2>${s.decisions.length ? `<ul>${s.decisions.map(d => `<li>${esc(d.title)}</li>`).join('')}</ul>` : ''}${s.next ? para(s.next) : s.decisions.length ? '' : '<p class="cr-quiet">Not written.</p>'}</section>
${s.feedback ? `<section><h2>After the meeting</h2>${para(s.feedback)}</section>` : ''}</article></div>`;
    }
    function presentMarkdown(e, m) {
        const s = sheet(m, e), lines = [`# One-to-one · ${fmtLong(e.date)}`, '', `${m.manager ? `With ${m.manager} · ` : ''}covers ${fmtLong(e.periodStart)} → ${fmtLong(e.periodEnd || e.date)} · ${m.label}`, '', '## Objectives', ''];
        for (const g of s.goals) { lines.push(`- **${g.title}** · ${STATUS[g.status]?.[0] || g.status}`); for (const k of s.krs(g)) lines.push(`  - ${k}`); }
        if (s.prev.length) lines.push('', '## What I committed to last time', '', ...s.prev.map(([state, title]) => `- **${state}** · ${title}`));
        if (s.outside.length) lines.push('', '## Outside the mission', '', ...s.outside.map(c => `- ${c.title}`));
        for (const x of s.sections) if (!(x.key === 'feeling' && hideFeeling)) lines.push('', `## ${x.label}`, '', x.text || '_Not written._');
        lines.push('', '## My new decisions', '', ...s.decisions.map(d => `- ${d.title}`));
        if (s.next) lines.push('', s.next);
        if (s.feedback) lines.push('', '## After the meeting', '', s.feedback);
        return lines.join('\n') + '\n';
    }

    // ---------- Annual review ----------
    function reviewHtml(m) {
        if (!m) return '<section class="cr-box cr-empty"><h2>No mission this year</h2><p>The annual review is built from your mission, your one-to-ones and your achievements.</p></section>';
        const end = bilan?.missions?.find(x => x.id === m.id) || m, done = realized(m).filter(e => parts(e.date).y === year), ach = achievements(m, `${year}-01-01`, `${year}-12-31`), p = proposals['bilan:' + m.id];
        const versions = [...(m.history || []), m];
        const ribbon = g => Array.from({ length: 12 }, (_, i) => { const x = done.filter(e => parts(e.date).mo === i)[0], s = x?.missionSnapshot?.goals?.find(y => y.id === g.id)?.status; return `<i class="${!s || s === 'draft' || s === 'closed' ? 'gap' : s === 'at_risk' ? 'c-risk' : s === 'off_track' ? 'c-off' : 'c-ok'}" title="${esc(MONTHS[i])}${s ? ' · ' + esc(STATUS[s]?.[0] || s) : ''}"></i>`; }).join('');
        const blocked = g => done.flatMap(e => (e.objectiveReviews || []).filter(r => r.objectiveId === g.id && r.obstacles?.trim()).map(r => r.obstacles.trim()));
        const outside = outsideOf(m, `${year}-01-01`, `${year}-12-31`);
        const text = kind === 'bilan' && draft?.missionId === m.id ? draft.text : (bilan?.draft?.text || REVIEW_TEMPLATE);
        return `<div class="cr-main"><div class="cr-row"><span class="cr-cap">Built from ${plural(done.length, 'one-to-one')} and ${plural(ach.length, 'achievement')} counted this year. Private: nothing is sent to HR or anyone.</span><span class="cr-push cr-row"><button type="button" class="vp-button vp-button--small vp-button--secondary" data-act="ai-review"${busy.has('bilan') ? ' disabled' : ''}>${icon('sparkles')} ${busy.has('bilan') ? 'Drafting…' : 'Draft my review'}</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="copy-review">${icon('file-copy')} Copy for the HR form</button></span></div>
<section class="cr-box"><div class="cr-box-h"><h2>${icon('layers-three')}Your perimeter this year</h2></div><div class="cr-box-b"><div class="cr-perims">${versions.map(v => `<div class="${v.version > 1 ? 'v2' : ''}"><b>v${v.version} · ${esc(period(v.periodStart, v.periodEnd))}</b>${esc(v.perimeter || '')}${v.changeReason ? `<small>${esc(v.changeReason)}</small>` : ''}</div>`).join('')}</div></div></section>
<section class="cr-box"><div class="cr-box-h"><h2>${icon('focus')}Objectives over the year</h2></div><div>${m.goals.map(g => { const eg = end.goals.find(x => x.id === g.id) || g, wins = ach.filter(v => v.objectiveId === g.id), why = blocked(g); return `<div class="cr-yr"><div><span class="cr-prio${g.priority === 'must_win' ? ' must' : ''}">${icon('star')}${esc(PRIORITY[g.priority] || '')}</span><h3>${esc(g.title)}</h3><div class="cr-months">${MONTHS.map(x => `<span>${x[0]}</span>`).join('')}</div><div class="cr-ribbon">${ribbon(g)}</div>${wins.length ? `<ul>${wins.map(v => `<li>${esc(v.title)} <small>· ${esc(v.what.toLowerCase())} · ${esc(fmt(v.date))}</small></li>`).join('')}</ul>` : '<p class="cr-cap">No achievement counted for it yet.</p>'}${why.length ? `<p class="cr-cap">What got in the way (from your one-to-ones): ${esc(why.join(' · '))}</p>` : ''}</div><div class="cr-endkr">${sticker(g.status, year < new Date().getFullYear() ? ' at year end' : ' today')}${eg.results.map(x => g.results.find(y => y.id === x.id && y.counted) || x).map(r => `<div><b>${esc(r.title)} ${esc(val(r.baseline ?? r.history?.[0]?.value ?? (r.counted ? 0 : undefined), r.unit))} → ${esc(r.counted ? val(r.currentValue) : val(r.currentValue, r.unit))}</b><span class="cr-cap">${r.target != null ? 'target ' + esc(val(r.target, r.unit)) : 'no target'}${r.counted ? ' · counted from your work' : r.measuredAt ? ' · last measure ' + esc(fmt(r.measuredAt)) : ' · never measured'}</span></div>`).join('')}</div></div>`; }).join('') || '<p class="cr-cap cr-pad">No objective.</p>'}</div></section>
<section class="cr-box"><div class="cr-box-h"><h2>${icon('rocket')}Outside the mission</h2><span class="cr-cap cr-push">${outside.length ? `${outside.length} counted this year` : ''}</span></div><div class="cr-box-b">${outside.length ? outside.map(c => `<div class="cr-outside"><b>${esc(c.title)}</b><small>${esc(MONTHS[parts(c.date).mo])}${c.note ? ' · ' + esc(c.note) : ''}</small></div>`).join('') : '<p class="cr-cap">Nothing yet.</p>'}</div></section>
<section class="cr-box"><div class="cr-box-h"><h2>${icon('edit')}Your review</h2>${bilan?.draft ? `<span class="vp-sticker vp-sticker--small vp-sticker--neutral">Draft · edited ${esc(fmt(bilan.draft.updatedAt || ''))}</span>` : ''}<span class="cr-cap cr-push">The agent drafts the facts, never your feelings.</span></div><div class="cr-doc">
${p ? `<div class="cr-draft"><b>Proposal</b><p class="cr-pre">${esc(p.text)}</p><div class="cr-row"><button type="button" class="vp-button vp-button--small vp-button--secondary" data-act="use-review">Replace my text with it</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-act="drop-proposal" data-key="bilan:${esc(m.id)}">Discard</button></div></div>` : ''}
<textarea id="career-bilan-text" class="cr-in cr-review" data-field="bilan" rows="16" aria-label="Your annual review">${esc(text)}</textarea></div></section></div>`;
    }

    // ---------- actions ----------
    async function missionCall(operation, input) {
        const m = mission(), value = await api(operation, { missionId: m.id, revision: m.revision, ...input });
        replaceMission(value); render(); return value;
    }
    const missionFields = m => ({ id: m.id, label: m.label, year: m.year, periodStart: m.periodStart, periodEnd: m.periodEnd, role: m.role, perimeter: m.perimeter, manager: m.manager, functionalManager: m.functionalManager, description: m.description, additionalRole: m.additionalRole, goals: m.goals });
    const goalFields = g => ({ id: g.id, okrId: g.okrId, title: g.title, why: g.why, actions: g.actions, priority: g.priority, status: g.status, results: g.results.map(r => ({ id: r.id, title: r.title, kpiId: r.kpiId, unit: r.unit, baseline: r.baseline, target: r.target, direction: r.direction, dueDate: r.dueDate, status: r.status, comment: r.comment, count: r.count || '' })) });
    async function saveMission(value, revision) {
        const saved = await api('mission-save', { mission: value, revision });
        replaceMission(saved); edit = null; render(); return saved;
    }
    function openInterview(id, present = false) {
        const e = data.interviews.find(x => x.id === id);
        if (!e) return;
        tab = 'interviews'; interviewId = id; presenting = present; draft = clone(e); kind = 'interview'; dirty = false; failed = false; editVersion++; render();
        root.scrollIntoView?.({ block: 'start' });
    }
    async function leaveInterview() { if (!await settle()) return false; interviewId = ''; presenting = false; draft = null; kind = ''; return true; }
    async function requestAi(key, purpose, target) {
        if (!await settle()) return;
        busy.add(key); render();
        try { return await ai(purpose, target); }
        catch (error) { busy.delete(key); render(); showError(error); }
        finally { busy.delete(key); }
    }
    function newInterviewDialog() {
        const m = mission();
        if (!m) { showError(new Error('Write your mission first.')); return; }
        const last = realized(m)[0];
        dialog('Prepare the next one-to-one', form => { const d = plainField(form, 'Meeting date', today(), 'date'), from = plainField(form, 'It covers the work since', last?.date || m.periodStart || today(), 'date'); form.append(el('p', 'The facts of this period are gathered for you, and the decisions of the last one-to-one come back.', 'cr-cap')); return () => ({ id: uid(), date: d.value, periodStart: from.value, periodEnd: d.value }); },
            async v => { const e = await api('interview-create', { missionId: m.id, ...v }); data.interviews.unshift(e); openInterview(e.id); }, 'Prepare it');
    }
    function measureDialog(goalId, resultId) {
        const m = mission(), r = goalOf(m, goalId)?.results.find(x => x.id === resultId);
        if (!r) return;
        dialog('New measure · ' + r.title, form => { const value = plainField(form, `Value${r.unit && r.unit !== 'result' ? ' (' + r.unit + ')' : ''}`, '', 'number'), d = plainField(form, 'Measured on', today(), 'date'), url = plainField(form, 'Source link (optional)', '', 'url'), note = plainField(form, 'Comment', '', 'textarea'); return () => ({ value: value.value === '' ? undefined : Number(value.value), date: d.value, sourceUrl: url.value, note: note.value }); },
            v => missionCall('measure', { resultId, ...v }));
    }
    function versionDialog() {
        const m = mission();
        if (!m) return;
        dialog('The perimeter changed', form => { const start = plainField(form, 'Start of the new perimeter', today(), 'date'), perimeter = plainField(form, 'New perimeter', m.perimeter, 'textarea'), reason = plainField(form, 'Why it changed', '', 'textarea'); form.append(el('p', 'The previous perimeter is kept with its objectives and measures as they stood: your review covers both.', 'cr-cap')); return () => ({ periodStart: start.value, perimeter: perimeter.value, reason: reason.value }); },
            v => missionCall('mission-version', v));
    }
    function historyDialog() {
        const m = mission();
        dialog('Perimeter history', form => { for (const v of [...(m.history || []), m].reverse()) { const box = el('div', undefined, 'cr-hist'); box.append(el('b', `v${v.version} · ${period(v.periodStart, v.periodEnd)}`), el('p', v.perimeter || ''), el('p', v.changeReason ? 'Why it changed: ' + v.changeReason : '', 'cr-cap'), el('p', v.goals.map(g => g.title).join(' · '), 'cr-cap')); form.append(box); } return () => ({}); });
    }
    function contributionDialog(evidence) {
        if (!data.missions.length) { showError(new Error('Write your mission first; you can then attach this achievement to it.')); return; }
        dialog(evidence.id ? 'Achievement outside the mission' : 'Highlight a contribution outside the mission', form => {
            const picker = el('select', undefined, 'cr-in'); for (const m of data.missions) { const o = el('option', `${m.label} · ${m.year}`); o.value = m.id; picker.append(o); } picker.value = evidence.missionId || missionId || data.missions.at(-1).id; if (data.missions.length > 1) form.append(picker);
            const title = plainField(form, 'What you achieved', evidence.title || ''), description = plainField(form, 'What was done', evidence.description || '', 'textarea'), impact = plainField(form, 'Impact · what it changed', evidence.impact || '', 'textarea'), d = plainField(form, 'Date', evidence.date || today(), 'date'), links = plainField(form, 'Links or evidence (one URL per line)', (evidence.links || (evidence.url ? [evidence.url] : [])).join('\n'), 'textarea');
            return () => ({ missionId: picker.value, contribution: { id: evidence.id || uid(), title: title.value, description: description.value, impact: impact.value, date: d.value, origin: 'outside', ref: evidence.ref || '', links: links.value.split('\n').map(s => s.trim()).filter(Boolean) } });
        }, async v => { const m = data.missions.find(x => x.id === v.missionId); const saved = await api('contribution-save', { ...v, revision: m.revision }); replaceMission(saved); year = saved.year; render(); });
    }
    function confirmDialog(title, text, label, commit) { dialog(title, form => { form.append(el('p', text)); return () => ({}); }, commit, label); }

    const handlers = {
        tab: async t => { if (!await settle()) return; tab = t.dataset.tab; edit = null; linkFor = ''; interviewId = ''; presenting = false; if (kind && !(kind === 'bilan' && tab === 'bilan')) { draft = null; kind = ''; } render(); if (tab === 'bilan') await loadReview(); },
        year: async t => { if (!await settle()) return; year = Number(t.dataset.year); missionId = yearMissions().at(-1)?.id || ''; edit = null; bilan = null; if (kind === 'bilan') { draft = null; kind = ''; } render(); if (tab === 'bilan') await loadReview(); },
        menu: t => { const menu = t.parentElement.querySelector('.cr-menu'); if (menu) menu.hidden = !menu.hidden; },
        refresh: () => dirty || failed ? recover() : load(true),
        recover: () => recover(),
        'new-mission': async () => { if (!await settle()) return; tab = 'mission'; missionId = ''; edit = { type: 'identity', isNew: true, value: { id: `mission-${year}-${uid()}`, label: `Mission ${year}`, year, periodStart: `${year}-01-01`, periodEnd: `${year}-12-31`, role: '', perimeter: '', description: '', manager: '', functionalManager: '', additionalRole: '', goals: [] } }; render(); },
        'resume-mission': () => dialog('Resume an existing mission', form => { const n = el('select', undefined, 'cr-in'); for (const m of data.existingMissions) { const o = el('option', m.label); o.value = m.id; n.append(o); } form.append(n, el('p', 'Its objectives and key results already in your memory are kept, not duplicated.', 'cr-cap')); return () => ({ id: n.value }); }, async v => { const template = data.existingMissions.find(m => m.id === v.id)?.template; if (!template) throw new Error('Mission not found.'); tab = 'mission'; await saveMission({ ...template, year }); }, 'Resume it'),
        'new-perimeter': () => versionDialog(),
        history: () => historyDialog(),
        'open-file': () => mission()?.file && openFile(mission().file),
        'edit-identity': () => { const m = mission(); edit = { type: 'identity', value: { ...missionFields(m) } }; render(); },
        'save-identity': async () => { const v = edit.value; if (!v.label.trim()) throw new Error('Give the mission a name.'); const m = mission(); await saveMission({ ...(m ? missionFields(m) : {}), ...v, goals: [...(m ? m.goals.map(goalFields) : []), ...(edit.addGoals || [])] }, edit.isNew ? undefined : m.revision); },
        'cancel-edit': () => { edit = null; linkFor = ''; render(); },
        'new-goal': () => { const id = uid(); edit = { type: 'goal', goalId: id, isNew: true, value: { id, title: '', why: '', actions: '', priority: 'important', status: 'active', results: [] } }; render(); root.querySelector('.cr-edit .cr-title')?.focus(); },
        'edit-goal': t => { const g = goalOf(mission(), t.dataset.goal); edit = { type: 'goal', goalId: g.id, value: goalFields(g) }; linkFor = ''; render(); },
        'edit-seg': t => { edit.value[t.dataset.field] = t.dataset.value; edit.dirty = true; render(); },
        'kr-add': () => { const m = mission(), id = uid(); edit.value.results.push({ id, title: '', kpiId: `${m.id}-${id}`, unit: '', direction: 'increase', status: 'not_started', count: '' }); edit.dirty = true; render(); root.querySelector(`[data-kr="${id}"][data-kr-field="title"]`)?.focus(); },
        'kr-remove': t => { edit.value.results = edit.value.results.filter(r => r.id !== t.dataset.kr); edit.dirty = true; render(); },
        'save-goal': async () => { const v = edit.value; if (!v.title.trim()) throw new Error('Give the objective a title.'); if (v.results.some(r => !r.title.trim())) throw new Error('Give each key result a title, or remove it.'); const m = mission(), goals = m.goals.map(goalFields); const i = goals.findIndex(g => g.id === v.id); if (i >= 0) goals[i] = v; else goals.push(v); await saveMission({ ...missionFields(m), goals }, m.revision); },
        'remove-goal': () => { const m = mission(), v = edit.value; confirmDialog('Remove this objective?', `“${v.title}” leaves the mission. Its objective is closed in your memory; past one-to-ones keep it as it was.`, 'Remove it', () => saveMission({ ...missionFields(m), goals: m.goals.filter(g => g.id !== v.id).map(goalFields) }, m.revision)); },
        'ai-goal': async () => { const v = edit.value, p = await requestAi('objective', 'objective:' + v.id); if (p) proposals['objective:' + v.id] = p; render(); },
        'use-objective': () => { const v = edit.value, p = proposals['objective:' + v.id].objective, m = mission(); v.title = p.title || v.title; v.why = p.why || v.why; v.actions = p.actions || v.actions; for (const r of p.results) if (!v.results.some(x => x.title.toLocaleLowerCase() === r.title.toLocaleLowerCase())) { const id = uid(); v.results.push({ id, title: r.title, unit: r.unit, target: r.target, kpiId: `${m.id}-${id}`, direction: 'increase', status: 'not_started', count: '' }); } delete proposals['objective:' + v.id]; edit.dirty = true; render(); },
        'ai-mission': async () => { const p = await requestAi('mission', 'mission'); if (p) proposals.mission = p; render(); },
        'use-mission': () => { const p = proposals.mission; if (p.mission?.description || p.text) edit.value.description = p.mission?.description || p.text; const known = new Set((mission()?.goals || []).map(g => g.title.toLocaleLowerCase())); edit.addGoals = (p.mission?.goals || []).filter(g => typeof g.title === 'string' && g.title.trim() && !known.has(g.title.toLocaleLowerCase())).map(g => ({ id: uid(), title: g.title, why: typeof g.why === 'string' ? g.why : '', actions: typeof g.actions === 'string' ? g.actions : '', priority: 'important', status: 'active', results: (Array.isArray(g.results) ? g.results : []).filter(r => typeof r.title === 'string' && r.title.trim()).map(r => ({ id: uid(), title: r.title, unit: typeof r.unit === 'string' ? r.unit : '', target: typeof r.target === 'number' ? r.target : undefined, direction: 'increase', status: 'not_started' })) })); delete proposals.mission; edit.dirty = true; render(); flash(edit.addGoals.length ? `${plural(edit.addGoals.length, 'objective')} added on save` : 'Description updated'); },
        'drop-proposal': t => { delete proposals[t.dataset.key]; render(); },
        measure: t => measureDialog(t.dataset.goal, t.dataset.result),
        'link-open': t => { linkFor = linkFor === t.dataset.goal ? '' : t.dataset.goal; linkQuery = ''; render(); root.querySelector(`[data-search="${linkFor}"]`)?.focus(); },
        'link-close': () => { linkFor = ''; render(); },
        'link-add': async t => { const m = await api('work-link', { missionId, objectiveId: t.dataset.goal, ref: t.dataset.ref }); replaceMission(m); linkQuery = ''; render(); root.querySelector(`[data-search="${t.dataset.goal}"]`)?.focus(); },
        'link-remove': async t => { const m = await api('work-link', { missionId, objectiveId: t.dataset.goal, ref: t.dataset.ref, linked: false }); replaceMission(m); render(); },
        'open-ref': t => openRef?.(t.dataset.ref),
        'open-task': t => openTask(t.dataset.id),
        'ach-menu': t => { achMenu = achMenu === t.dataset.ref ? '' : t.dataset.ref; render(); },
        'ach-move': async t => { achMenu = ''; await missionCall('achievement-set', { ref: t.dataset.ref, objectiveId: t.dataset.goal }); },
        'ach-dismiss': async t => { await missionCall('achievement-set', { ref: t.dataset.ref, dismissed: true }); flash('Removed from your achievements'); },
        'add-contribution': () => contributionDialog({}),
        'edit-contribution': t => { const c = (mission().unplanned || []).find(x => x.id === t.dataset.id); if (c) contributionDialog({ ...c, missionId }); },
        'new-interview': async () => { if (!await settle()) return; newInterviewDialog(); },
        'open-interview': async t => { if (!await settle()) return; openInterview(t.dataset.id); },
        present: async t => { if (!await settle()) return; if (interviewId === t.dataset.id && draft) { presenting = true; render(); } else openInterview(t.dataset.id, true); },
        'stop-presenting': () => { presenting = false; render(); },
        'hide-feeling': () => { hideFeeling = !hideFeeling; render(); },
        back: async () => { if (await leaveInterview()) render(); },
        earlier: () => { showEarlier = true; render(); },
        'copy-doc': () => copy(presentMarkdown(draft, mission()), 'Copied for a doc'),
        'copy-agenda': () => copy(agenda(mission(), draft, draft.status === 'realized' ? draft.missionSnapshot.goals : mission().goals).map(([t, s], i) => `${i + 1}. ${t} (${s})`).join('\n'), 'Agenda copied'),
        'prev-state': t => { draft.previousDecisions[Number(t.dataset.index)].state = t.dataset.value; touch(); render(); },
        carry: t => { const d = draft.previousDecisions.find(x => x.id === t.dataset.id); draft.decisions.push({ id: uid(), title: d.title, state: 'open', comment: '', deadline: '', objectiveId: d.objectiveId || '', taskId: '', toTask: false }); touch(); render(); },
        'decision-add': () => { draft.decisions.push({ id: uid(), title: '', state: 'open', comment: '', deadline: '', objectiveId: '', taskId: '', toTask: false }); render(); root.querySelector(`[data-field="decision-title"][data-index="${draft.decisions.length - 1}"]`)?.focus(); },
        'decision-remove': t => { draft.decisions.splice(Number(t.dataset.index), 1); touch(); render(); },
        'decision-task': t => { const d = draft.decisions[Number(t.dataset.index)]; d.toTask = !d.toTask; touch(); render(); },
        'ai-decisions': async () => { const e = draft, p = await requestAi('decisions:' + e.id, 'decisions', { interviewId: e.id }); if (p) proposals['decisions:' + e.id] = (p.decisions || []).filter(d => !e.decisions.some(x => x.title.toLocaleLowerCase() === d.title.toLocaleLowerCase())); render(); if (p && !proposals['decisions:' + e.id].length) flash('Nothing to suggest from the facts'); },
        'suggest-add': t => { const list = proposals['decisions:' + draft.id], d = list.splice(Number(t.dataset.index), 1)[0]; draft.decisions.push({ id: uid(), title: d.title, state: 'open', comment: d.why || '', deadline: '', objectiveId: mission().goals.some(g => g.id === d.objectiveId) ? d.objectiveId : '', taskId: '', toTask: false }); touch(); render(); },
        'suggest-drop': t => { proposals['decisions:' + draft.id].splice(Number(t.dataset.index), 1); render(); },
        'ai-questions': async t => { const e = draft, key = t.dataset.key, p = await requestAi(key + ':' + e.id, 'questions:' + key, { interviewId: e.id }); if (p) proposals['questions:' + key + ':' + e.id] = p.questions || []; render(); },
        'ai-section': async t => { const e = draft, key = t.dataset.key, p = await requestAi(key + ':' + e.id, 'section:' + key, { interviewId: e.id }); if (p) proposals['section:' + key + ':' + e.id] = p; render(); },
        'keep-draft': t => { const key = t.dataset.key, p = proposals['section:' + key + ':' + draft.id]; draft.sections[key] = (draft.sections[key] ? draft.sections[key] + '\n\n' : '') + p.text; delete proposals['section:' + key + ':' + draft.id]; touch(); render(); if (t.dataset.then === 'edit') { const n = root.querySelector(`[data-field="section"][data-key="${key}"]`); n?.focus(); n?.setSelectionRange?.(n.value.length, n.value.length); } },
        'meeting-held': () => { draft.status = 'ready'; touch(); render(); },
        'close-interview': async () => { if (!await settle()) return; draft.status = 'realized'; touch(); await save(); if (failed) { draft.status = 'ready'; render(); return; } await load(true); },
        reopen: async () => { const v = await api('interview-reopen', { missionId: draft.missionId, interviewId: draft.id, revision: draft.revision }); const i = data.interviews.findIndex(x => x.id === v.id); data.interviews[i] = v; draft = clone(v); render(); },
        'change-date': () => dialog('Change the date', form => { const d = plainField(form, 'Meeting date', draft.date, 'date'), from = plainField(form, 'It covers the work since', draft.periodStart, 'date'); return () => ({ date: d.value, periodStart: from.value }); }, v => { if (!v.date || !v.periodStart || v.periodStart > v.date) throw new Error('The period must end on the meeting date, after it starts.'); draft.date = v.date; draft.periodStart = v.periodStart; draft.periodEnd = v.date; touch(); render(); }),
        'open-interview-file': () => draft?.file && openFile(draft.file),
        'delete-interview': () => confirmDialog('Delete this one-to-one?', `The one-to-one of ${fmtLong(draft.date)} and what you wrote in it are deleted. Tasks created from its decisions stay. This cannot be undone.`, 'Delete it', async () => { await settle(); await api('interview-delete', { missionId: draft.missionId, interviewId: draft.id, revision: draft.revision }); data.interviews = data.interviews.filter(x => x.id !== draft.id); interviewId = ''; draft = null; kind = ''; presenting = false; render(); }),
        'ai-review': async () => { const m = mission(), p = await requestAi('bilan', 'bilan', { interviewId: '' }); if (p) proposals['bilan:' + m.id] = p; render(); },
        'use-review': () => { const m = mission(); draft.text = proposals['bilan:' + m.id].text; delete proposals['bilan:' + m.id]; touch(); render(); },
        'copy-review': () => copy(root.querySelector('#career-bilan-text')?.value || '', 'Copied for the HR form')
    };
    root.addEventListener('click', event => {
        const t = event.target.closest?.('[data-act]');
        if (!t || !root.contains(t) || t.disabled) { if (!event.target.closest?.('.cr-menu-wrap')) { root.querySelectorAll('.cr-menu:not([hidden])').forEach(menu => { menu.hidden = true; }); if (achMenu) { achMenu = ''; render(); } } return; }
        if (t.closest('.cr-menu') && t.dataset.act !== 'ach-move') t.closest('.cr-menu').hidden = true;
        clearError();
        const handler = handlers[t.dataset.act];
        if (handler) Promise.resolve(handler(t)).catch(showError);
    });
    root.addEventListener('input', event => {
        const n = event.target;
        if (n.dataset.search !== undefined) { linkQuery = n.value; const m = mission(), g = goalOf(m, n.dataset.search) || (edit?.value?.id === n.dataset.search ? edit.value : null), list = n.parentElement.querySelector('.cr-link-list'); if (list && g) list.innerHTML = linkMatches(m, g); return; }
        if (n.dataset.editField && edit) { edit.value[n.dataset.editField] = n.value; edit.dirty = true; updateStatus(); return; }
        if (n.dataset.kr && n.dataset.krField && edit && n.tagName !== 'SELECT') { const r = edit.value.results.find(x => x.id === n.dataset.kr); r[n.dataset.krField] = n.type === 'number' ? (n.value === '' ? undefined : Number(n.value)) : n.value; edit.dirty = true; updateStatus(); return; }
        if (n.dataset.field === 'section' && draft) { draft.sections[n.dataset.key] = n.value; touch(); return; }
        if (n.dataset.field === 'decision-title' && draft) { draft.decisions[Number(n.dataset.index)].title = n.value; touch(); return; }
        if (n.dataset.field === 'bilan' && draft) { draft.text = n.value; touch(); }
    });
    root.addEventListener('change', event => {
        const n = event.target;
        if (n.dataset.actChange === 'mission') { Promise.resolve(settle()).then(ok => { if (!ok) { n.value = missionId; return; } missionId = n.value; edit = null; bilan = null; render(); if (tab === 'bilan') void loadReview(); }); return; }
        if (n.tagName === 'SELECT' && n.dataset.kr && edit) {
            const m = mission(), r = edit.value.results.find(x => x.id === n.dataset.kr);
            if (n.dataset.krField === 'direction') r.direction = n.value;
            else if (n.value === 'hand') { r.count = ''; r.kpiId = `${m.id}-${r.id}`; }
            else if (n.value.startsWith('count:')) { r.count = n.value.slice(6); r.kpiId = `${m.id}-${r.id}`; }
            else { r.count = ''; r.kpiId = n.value.slice(4); const k = data.kpis.find(x => x.id === r.kpiId); if (k?.unit && !r.unit) r.unit = k.unit; }
            edit.dirty = true; updateStatus();
        }
    });
    root.addEventListener('keydown', event => { if (event.key === 'Escape' && presenting) { presenting = false; render(); } });
    root.addEventListener('focusout', () => win.setTimeout(() => { if (stale && !editing() && !dirty && !saving) void load(); }, 0));

    function mount() { if (mounted) { if (stale && !dirty && !saving) void load(); return; } mounted = true; render(); void load(); }
    async function collect(evidence) {
        onActivate(); mount();
        if (!data.missions.length) await load();
        if (!data.missions.length) { showError(new Error('Write your mission first; you can then attach this achievement to it.')); return; }
        if (!await settle()) return;
        contributionDialog(evidence);
    }
    function receive(value) {
        if (['careerResult', 'careerAiResult'].includes(value?.type)) {
            const p = pending.get(value.requestId);
            if (!p) return true;
            pending.delete(value.requestId); win.clearTimeout(p.t);
            value.error ? p.reject(new Error(value.error)) : p.resolve(value.payload);
            return true;
        }
        if (value?.type === 'cockpitInvalidated' && !value.except?.includes('career')) {
            stale = true;
            if (root.closest('[data-panel]')?.classList.contains('active') && !dirty && !saving) void load();
        }
        return false;
    }
    function canLeave() {
        if (dirty || saving) { showError(new Error('Saving is in progress or still to check. Your draft is kept.')); void save(); return false; }
        if (edit?.dirty) { showError(new Error(edit.type === 'goal' ? 'Save or cancel the objective you are editing.' : 'Save or cancel the mission you are editing.')); return false; }
        return true;
    }
    return { mount, receive, collect, canLeave, dirty: () => dirty || saving };
}
module.exports = { createCareerPage };
