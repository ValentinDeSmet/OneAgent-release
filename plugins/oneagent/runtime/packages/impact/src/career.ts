import { indexSourceFile } from '../../source-intake/src/index.ts';
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { atomicWriteFile, resolvePhysicalPath, isPathInside, type WorkMemoryConfig } from '../../shared/src/index.ts';
import type { WorkMemoryDatabase } from '../../storage/src/index.ts';
import { globalWikiRoot, withWikiMetadata } from '../../wiki/src/index.ts';
import { upsertOkr, upsertKpi, recordKpiMeasurement, buildOutcomeSnapshot } from './index.ts';
type Obj = Record<string, any>;
export const careerSections = {
    liked: 'What I enjoyed', lessLiked: 'What I enjoyed less', feeling: 'How I feel overall',
    learning: 'Latest decisions and learnings', performance: 'My performance', next: 'My new decisions', managerFeedback: 'After the meeting'
};
export const careerOperations = ['list', 'mission-save', 'mission-version', 'interview-save', 'interview-create', 'interview-refresh', 'interview-reopen', 'interview-delete', 'measure', 'contribution-save', 'contribution-delete', 'context', 'bilan', 'bilan-save', 'decision-task', 'achievement-set', 'work-link'] as const;
/** What a key result can count from the work: results reached by the topics that contribute to its objective. */
export const careerCounts = ['studies_decided', 'solutions_delivered', 'problems_solved', 'achievements'] as const;
const digest = (text: string) => createHash('sha256').update(text).digest('hex');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function obj(v: unknown): Obj { if (!v || typeof v !== 'object' || Array.isArray(v))
    throw new Error('Object expected.'); return v as Obj; }
function str(v: unknown, name: string, max = 20000, required = false): string {
    if (v === undefined || v === null) {
        if (required)
            throw new Error(`${name} is required.`);
        return '';
    }
    if (typeof v !== 'string' || v.includes('\0') || v.length > max || required && !v.trim())
        throw new Error(`${name} is invalid.`);
    return v;
}
function id(v: unknown): string { const s = str(v, 'Identifiant', 100, true); if (!/^[a-z0-9][a-z0-9_-]*$/i.test(s))
    throw new Error('Invalid id.'); return s; }
function date(v: unknown, required = false): string { const s = str(v, 'Date', 10, required); if (s && (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isFinite(Date.parse(s + 'T12:00:00Z')) || new Date(s + 'T12:00:00Z').toISOString().slice(0, 10) !== s))
    throw new Error('Invalid date.'); return s; }
function choice(v: unknown, values: string[], fallback: string): string { const s = v === undefined ? fallback : str(v, 'Choix', 100); if (!values.includes(s))
    throw new Error(`Invalid choice: ${s}`); return s; }
function list(v: unknown, max = 100): Obj[] { if (v === undefined)
    return []; if (!Array.isArray(v) || v.length > max)
    throw new Error('Invalid or too long list.'); return v.map(obj); }
function numeric(v: unknown): number | undefined { if (v === undefined || v === null || v === '')
    return undefined; if (typeof v !== 'number' || !Number.isFinite(v))
    throw new Error('Invalid numeric value.'); return v; }
function url(v: unknown): string { const s = str(v, 'URL', 2000); if (s && !/^https?:\/\//i.test(s))
    throw new Error('URL HTTP(S) requise.'); if (s)
    new URL(s); return s; }
function unique(rows: Obj[]) { if (new Set(rows.map(r => r.id)).size !== rows.length)
    throw new Error('Duplicate ids.'); return rows; }
function range(from: string, to: string) { if (from && to && from > to)
    throw new Error('The period end comes before its start.'); }
function result(raw: Obj, missionId: string): Obj {
    const rid = raw.id ? id(raw.id) : randomUUID();
    return { id: rid, title: str(raw.title, 'Key result', 400, true), kpiId: raw.kpiId ? id(raw.kpiId) : `${missionId}-${rid}`,
        unit: str(raw.unit, 'Unit', 60), baseline: numeric(raw.baseline), target: numeric(raw.target), direction: choice(raw.direction, ['increase', 'decrease', 'target'], 'increase'),
        dueDate: date(raw.dueDate), status: choice(raw.status, ['not_started', 'on_track', 'at_risk', 'off_track', 'achieved'], 'not_started'), comment: str(raw.comment, 'Commentaire'),
        count: choice(raw.count === undefined || raw.count === null ? '' : raw.count, ['', ...careerCounts], '') };
}
function goals(raw: unknown, missionId: string): Obj[] {
    return unique(list(raw, 50).map(g => ({ id: g.id ? id(g.id) : randomUUID(), okrId: g.okrId ? id(g.okrId) : '', title: str(g.title, 'Objectif', 400, true), why: str(g.why, 'Pourquoi'), actions: str(g.actions, 'Comment'),
        priority: choice(g.priority, ['must_win', 'important', 'complementary'], 'important'), status: choice(g.status, ['draft', 'active', 'at_risk', 'off_track', 'achieved', 'closed'], 'active'),
        results: unique(list(g.results, 20).map(r => result(r, missionId))) })));
}
function contribution(raw: Obj): Obj {
    return { id: raw.id ? id(raw.id) : randomUUID(), title: str(raw.title, 'Achievement', 400, true), description: str(raw.description, 'Description'), impact: str(raw.impact, 'Impact'), date: date(raw.date || today(), true),
        origin: choice(raw.origin, ['outside', 'planned'], 'outside'), objectiveId: raw.objectiveId ? id(raw.objectiveId) : '', ref: str(raw.ref, 'Reference', 300), links: (raw.links === undefined ? [] : raw.links).map((s: unknown) => url(s)).filter(Boolean) };
}
function decisions(raw: unknown): Obj[] {
    return unique(list(raw, 100).map(d => ({ id: d.id ? id(d.id) : randomUUID(), title: str(d.title, 'Decision', 500, true), state: choice(d.state, ['open', 'in_progress', 'done', 'postponed', 'abandoned'], 'open'),
        comment: str(d.comment, 'Commentaire'), deadline: date(d.deadline), objectiveId: d.objectiveId ? id(d.objectiveId) : '', taskId: d.taskId ? id(d.taskId) : '', toTask: d.toTask === true })));
}
function location(config: WorkMemoryConfig, missionId: string, name: string): string {
    const root = globalWikiRoot(config), file = path.join(root, 'missions', id(missionId), name);
    if (!isPathInside(resolvePhysicalPath(file), resolvePhysicalPath(root)) || fs.lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink())
        throw new Error('Unsafe memory path.');
    return file;
}
function read(file: string): Obj | undefined {
    if (!fs.existsSync(file))
        return;
    const bytes = fs.readFileSync(file, 'utf8');
    if (Buffer.byteLength(bytes) > 4 * 1024 * 1024)
        throw new Error('Mission document too large.');
    const line = bytes.match(/^oneagent_career: (.+)$/m)?.[1];
    if (!line)
        throw new Error('Mission metadata missing: keep the document for diagnosis.');
    const record = obj(JSON.parse(line));
    if (record.schema !== 'career.v1')
        throw new Error('Unknown document version.');
    return { ...record, revision: digest(bytes), file };
}
function checked(file: string, revision: unknown): Obj | undefined {
    const current = read(file);
    if (current ? revision !== current.revision : revision !== undefined && revision !== '')
        throw new Error('This document changed. Your draft is kept; read the current version before trying again.');
    return current;
}
const snapshot = (m: Obj) => Object.fromEntries(['id', 'label', 'year', 'version', 'periodStart', 'periodEnd', 'role', 'perimeter', 'manager', 'functionalManager', 'description', 'additionalRole', 'goals', 'measurementSources'].map(k => [k, m[k]]));
function withMeasures(db: WorkMemoryDatabase, m: Obj, asOf?: string): Obj {
    return { ...m, goals: m.goals.map((g: Obj) => ({ ...g, results: g.results.map((r: Obj) => {
                const measurements = db.listKpiMeasurements(r.kpiId, { limit: 10000 }).filter(v => !asOf || v.measuredAt.slice(0, 10) <= asOf).sort((a, b) => b.measuredAt.localeCompare(a.measuredAt) || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
                const v = measurements[0];
                return { ...r, currentValue: v?.value, measuredAt: v?.measuredAt, sourceUrl: (v && m.measurementSources?.[v.id]) || '', measurementNote: v?.note || '',
                    history: measurements.slice(0, 60).reverse().map(x => ({ value: x.value, measuredAt: x.measuredAt })) };
            }) })) };
}
function markdown(record: Obj): string {
    const m = record.kind === 'mission' ? record : record.missionSnapshot;
    let body = `# ${record.label || record.title}\n\nPeriod: ${record.periodStart || ''} → ${record.periodEnd || record.date || ''}\n\n`;
    if (record.kind === 'bilan')
        return withWikiMetadata(`---\noneagent_career: ${JSON.stringify(record)}\n---\n\n${record.text}`, { subject: { kind: 'mission', id: record.missionId }, home: { kind: 'mission', id: record.missionId }, related: [] });
    if (record.kind === 'mission') {
        body += `${m.description || ''}\n\n## Perimeter and role\n\n${m.role || ''}\n\n${m.perimeter || ''}\n\n`;
        for (const g of m.goals)
            body += `## ${g.title}\n\n${g.why || ''}\n\nPriority: ${g.priority} · State: ${g.status}\n\n### Key results\n\n${g.results.map((r: Obj) => `- ${r.title} — target: ${r.target ?? 'to define'} ${r.unit || ''}`).join('\n')}\n\n### How\n\n${g.actions || ''}\n\n`;
        body += `## Additional role\n\n${m.additionalRole || ''}\n\n`;
    }
    else {
        for (const [key, title] of Object.entries(careerSections))
            body += `## ${title}\n\n${record.sections[key] || ''}\n\n`;
        body += `## Progress by objective\n\n${(record.objectiveReviews || []).map((r: Obj) => `### ${m.goals.find((g: Obj) => g.id === r.objectiveId)?.title || r.objectiveId}\n\nAchievements: ${r.achievements}\n\nDifficulties: ${r.obstacles}\n\n${r.comment}`).join('\n\n')}\n\n`;
        body += `## Decisions to follow up\n\n${record.decisions.map((d: Obj) => `- ${d.title} — ${d.state}${d.deadline ? ' · ' + d.deadline : ''}\n  ${d.comment || ''}`).join('\n')}\n\n`;
        body += `## Objectives review\n\n${m.goals.map((g: Obj) => `### ${g.title}\n\n${g.results.map((r: Obj) => `- ${r.title} : ${r.currentValue ?? 'not measured'} / ${r.target ?? 'to define'} ${r.unit || ''} · ${r.measuredAt || 'no measurement'}`).join('\n')}`).join('\n\n')}\n\n`;
    }
    const cs = record.unplanned || record.contributions || [];
    body += `## Contributions and achievements outside the mission\n\n${cs.map((c: Obj) => `### ${c.title}\n\n${c.date} · ${c.origin}\n\n${c.description}\n\nImpact: ${c.impact}\n\n${c.links.join('\n')}`).join('\n\n')}\n`;
    return withWikiMetadata(`---\noneagent_career: ${JSON.stringify(record)}\n---\n\n${body}`, { subject: { kind: 'mission', id: record.missionId || record.id }, home: { kind: 'mission', id: record.missionId || record.id }, related: [] });
}
function write(config: WorkMemoryConfig, db: WorkMemoryDatabase, file: string, record: Obj, work?: () => void): Obj {
    const clean = { ...record };
    delete clean.revision;
    delete clean.file;
    clean.schema = 'career.v1';
    clean.updatedAt = new Date().toISOString();
    const old = fs.existsSync(file) ? fs.readFileSync(file) : undefined;
    try {
        db.runInImmediateTransaction(() => { work?.(); atomicWriteFile(file, markdown(clean)); indexSourceFile({ config, db }, { filePath: file, entityRefs: [{ kind: 'mission', id: clean.missionId || clean.id }], sourceType: 'wiki_page', createInbox: false }); });
    }
    catch (error) {
        if (old)
            atomicWriteFile(file, old.toString());
        else if (fs.existsSync(file))
            fs.unlinkSync(file);
        throw error;
    }
    return read(file)!;
}
function synchronize(db: WorkMemoryDatabase, m: Obj) {
    db.upsertEntity({ kind: 'mission', id: m.id, label: m.label, description: m.description, metadata: { ...db.getEntity('mission', m.id)?.metadata, careerVersion: m.version, careerYear: m.year } });
    for (const g of m.goals) {
        for (const r of g.results)
            if (!db.getEntity('kpi', r.kpiId) || r.kpiId.startsWith(m.id + '-'))
                upsertKpi(db, { id: r.kpiId, label: r.title, unit: r.unit || 'result', direction: r.direction, targetValue: r.target });
        upsertOkr(db, { id: g.okrId || `${m.id}-${g.id}`, label: g.title, objective: g.why, missionId: m.id, status: g.status, periodStart: m.periodStart || undefined, periodEnd: m.periodEnd || undefined,
            keyResults: g.results.map((r: Obj) => ({ id: r.id, title: r.title, status: r.status, baselineValue: r.baseline, targetValue: r.target, unit: r.unit, kpiId: r.kpiId, dueDate: r.dueDate || undefined })), kpiIds: g.results.map((r: Obj) => r.kpiId) });
    }
    const ids = new Set(m.goals.map((g: Obj) => g.okrId || `${m.id}-${g.id}`));
    for (const rel of db.listEntityRelations({ kind: 'mission', id: m.id }))
        if (rel.relationType === 'has_okr' && rel.sourceId === m.id && !ids.has(rel.targetId)) {
            const e = db.getEntity('okr', rel.targetId);
            if (e?.metadata?.outcome)
                db.upsertEntity({ ...e, metadata: { ...e.metadata, outcome: { ...(e.metadata.outcome as Obj), status: 'closed' } } });
        }
}
/** Removes a career document and retires its indexed revision, so search no longer returns it. */
function remove(db: WorkMemoryDatabase, file: string) {
    db.runInImmediateTransaction(() => {
        db.db.prepare("UPDATE sources SET status = 'missing', updated_at = ? WHERE raw_path = ? AND status IN ('indexed', 'indexing')").run(new Date().toISOString(), file);
        fs.unlinkSync(file);
    });
}
/** The topics, sub-topics and studies that can serve an objective, and what a memory not converted yet still holds. */
const WORK_KINDS = ['topic', 'problem', 'feature', 'discovery', 'commitment', 'dependency', 'bug', 'feature_request'];
const PHASES: Obj = { to_qualify: 'Not started', qualifying: 'Problem', discovery: 'Study', defined: 'Solution', planned: 'Plan', solution_design: 'Spec', delivery: 'Delivery', measuring: 'Follow-up', closed: 'Closed' };
const CLOSURES: Obj = { solved: 'Solved', refused: 'Refused', merged: 'Merged', on_hold: 'On hold', transferred: 'Transferred' };
const okrOf = (m: Obj, g: Obj) => g.okrId || `${m.id}-${g.id}`;
const dayOf = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : '';
/** Reads the topics and the links that tie them to objectives, once per request. */
function workGraph(db: WorkMemoryDatabase) {
    const items = new Map<string, Obj>();
    for (const kind of WORK_KINDS)
        for (const e of db.listEntities(kind))
            if (e.status !== 'archived' && (e.metadata as Obj)?.pm?.tracked !== false)
                items.set(`${kind}:${e.id}`, e);
    const rows = db.db.prepare("SELECT source_kind AS sk, source_id AS si, target_kind AS tk, target_id AS ti, relation_type AS rt FROM entity_relations WHERE relation_type IN ('contributes_to', 'addresses', 'depends_on', 'part_of')").all() as Obj[];
    const toOkr = new Map<string, Set<string>>(), addresses = new Map<string, Set<string>>(), addressedBy = new Map<string, Set<string>>(), subs = new Set<string>();
    const add = (map: Map<string, Set<string>>, key: string, value: string) => { if (!map.has(key)) map.set(key, new Set()); map.get(key)!.add(value); };
    for (const r of rows) {
        const from = `${r.sk}:${r.si}`, to = `${r.tk}:${r.ti}`;
        if (r.rt === 'contributes_to' && r.tk === 'okr') add(toOkr, from, r.ti);
        if (r.rt === 'addresses') { add(addresses, from, to); add(addressedBy, to, from); }
        // A sub-topic serves what its topic serves.
        if (r.rt === 'part_of' && r.sk === 'topic' && r.tk === 'topic') { add(addresses, from, to); add(addressedBy, to, from); subs.add(from); }
    }
    // A topic reads as the item it was before topics: a main item (problem) or one of its parts (feature).
    const role = (ref: string) => { const kind = ref.split(':')[0]; return kind === 'topic' ? (subs.has(ref) ? 'feature' : 'problem') : kind; };
    return { items, toOkr, addresses, addressedBy, subs, role };
}
/** What the pages show of an item: a topic or a sub-topic, else its kind. */
const shown = (graph: ReturnType<typeof workGraph>, ref: string) => ({ kind: ref.split(':')[0], ...(graph.subs.has(ref) ? { part: true } : {}) });
/** The result a topic reached, if any: delivered, solved, decided. Dated by the day it reached it. */
function resultOf(kind: string, e: Obj, parts = 0): { what: string, date: string, counts: string[], bug?: true } | undefined {
    const pm = (e.metadata?.pm || {}) as Obj, closed = pm.state === 'closed', solved = closed && (pm.closure || 'solved') === 'solved', since = dayOf(pm.stateSince) || dayOf(e.updatedAt);
    // What was closed before there was one kind of topic keeps the result it was counted for.
    const was = pm.converted?.state === 'closed' ? String(pm.converted.kind) : kind;
    const delivered = { what: 'Solution delivered', date: since, counts: ['solutions_delivered'] };
    if (was === 'feature') return pm.state === 'measuring' || solved ? delivered : undefined;
    if (was === 'commitment') return solved ? { what: 'Commitment delivered', date: since, counts: [] } : undefined;
    if (was === 'bug') return solved ? { what: 'Bug fixed', date: since, counts: [], bug: true } : undefined;
    if (was === 'problem') {
        // What others owe the user is received, not a result of their own.
        if (waits(kind, e)) return undefined;
        const own = !parts && Boolean(pm.why || pm.converted?.kind === 'feature');
        if (pm.state === 'measuring') return own ? delivered : undefined;
        if (!solved) return undefined;
        if (pm.facts?.bug) return { what: 'Bug fixed', date: since, counts: [], bug: true };
        return { what: pm.facts?.promisedTo ? 'Commitment delivered' : 'Problem solved', date: since, counts: ['problems_solved', ...(own ? ['solutions_delivered'] : [])] };
    }
    const d = (e.metadata?.discovery || {}) as Obj;
    if (kind === 'discovery' && d.phase === 'concluded' && d.outcome !== 'cancelled')
        return { what: d.outcome === 'inconclusive' ? 'Study concluded' : 'Study decided', date: dayOf(d.concludedAt) || dayOf(e.updatedAt), counts: ['studies_decided'] };
    return undefined;
}
/** Something the user only waits for: no problem of their own is written on it. */
const waits = (kind: string, e: Obj) => kind === 'dependency' || kind === 'problem' && Boolean((e.metadata?.pm as Obj)?.facts?.waitingOn) && !e.description;
/** The sub-topics of a topic. */
const partsOf = (graph: ReturnType<typeof workGraph>, ref: string) => [...(graph.addressedBy.get(ref) || [])].filter(r => (r.startsWith('feature:') || graph.subs.has(r)) && graph.items.has(r));
/** Where a topic stands, in a few words, as the chips of an objective show it. */
function standing(graph: ReturnType<typeof workGraph>, ref: string, e: Obj): Obj {
    const kind = graph.role(ref), pm = (e.metadata?.pm || {}) as Obj, closed = pm.state === 'closed', since = dayOf(pm.stateSince) || dayOf(e.createdAt);
    const parts = partsOf(graph, ref), reached = resultOf(kind, e, parts.length);
    if (kind === 'discovery') {
        const d = (e.metadata?.discovery || {}) as Obj;
        return d.phase === 'concluded' ? { status: d.outcome === 'cancelled' ? 'Cancelled' : 'Decided', since: dayOf(d.concludedAt), closed: true } : { status: 'In progress', since: dayOf(d.startedAt) };
    }
    if (waits(kind, e)) return closed ? { status: 'Received', since, closed: true } : { status: 'Waiting', since, stuck: Boolean(since) && Date.now() - Date.parse(since + 'T12:00:00Z') > 14 * 86400000 };
    if (reached) return { status: closed && kind !== 'feature' ? CLOSURES.solved : 'Delivered', since: reached.date, closed: true };
    if (closed) return { status: CLOSURES[pm.closure] || 'Closed', since, closed: true };
    if (kind === 'problem') {
        const delivered = parts.filter(r => resultOf('feature', graph.items.get(r)!)).length;
        if (parts.length) return { status: PHASES[pm.state || 'to_qualify'] || 'Not started', since, detail: `${delivered} of ${parts.length} sub-topic${parts.length > 1 ? 's' : ''} delivered` };
    }
    return { status: PHASES[pm.state || 'to_qualify'] || 'Not started', since, detail: pm.quarter && !closed ? pm.quarter : '' };
}
/**
 * What the work brings to each objective: the topics linked to it (contributes_to its OKR,
 * directly or through the topic they are part of), the results they reached in the mission's
 * period (achievements, counted for the person) and the decisions taken on its topics.
 */
function insights(db: WorkMemoryDatabase, m: Obj, graph = workGraph(db)): Obj {
    const goals = (m.goals || []) as Obj[], byOkr = new Map(goals.map(g => [okrOf(m, g), g.id]));
    const choices = (m.achievementChoices || {}) as Obj, from = m.periodStart || `${m.year}-01-01`, to = [m.periodEnd || `${m.year}-12-31`, today()].sort()[0];
    const goalsOf = (ref: string) => {
        const direct = [...(graph.toOkr.get(ref) || [])].map(o => byOkr.get(o)).filter(Boolean) as string[];
        if (direct.length) return direct;
        return [...new Set([...(graph.addresses.get(ref) || [])].flatMap(t => [...(graph.toOkr.get(t) || [])].map(o => byOkr.get(o)).filter(Boolean) as string[]))];
    };
    const work: Obj = Object.fromEntries(goals.map(g => [g.id, [] as Obj[]]));
    const events: Obj[] = [];
    let dismissed = 0;
    for (const [ref, e] of graph.items) {
        const kind = graph.role(ref), linked = goalsOf(ref), named = shown(graph, ref);
        for (const goalId of [...(graph.toOkr.get(ref) || [])].map(o => byOkr.get(o)).filter(Boolean) as string[])
            work[goalId].push({ ref, ...named, label: e.label, ...standing(graph, ref, e) });
        const reached = resultOf(kind, e, partsOf(graph, ref).length);
        if (reached && reached.date >= from && reached.date <= to) {
            const choice = (choices[ref] || {}) as Obj;
            if (choice.dismissed) { dismissed++; continue; }
            const chosen = typeof choice.objectiveId === 'string' && (choice.objectiveId === 'outside' || goals.some(g => g.id === choice.objectiveId));
            const objectiveId = chosen ? (choice.objectiveId === 'outside' ? '' : choice.objectiveId) : (linked[0] || '');
            // A fixed bug counts only when it serves an objective; the rest of the results always count.
            if (!reached.bug || objectiveId || chosen)
                events.push({ type: 'achievement', ref, ...named, title: e.label, what: reached.what, date: reached.date, counts: reached.counts, objectiveId, chosen });
        }
        const decision = (e.metadata?.pm as Obj)?.decision as Obj | undefined;
        if (kind === 'problem' && dayOf(decision?.at) >= from && dayOf(decision?.at) <= to)
            events.push({ type: 'decision', ref, ...named, title: e.label, what: 'Solutions decided', text: typeof decision?.reason === 'string' ? decision.reason : '', date: dayOf(decision?.at), objectiveId: linked[0] || '' });
    }
    events.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
    return { work, events, dismissed, from, to };
}
/** Key results counted from the work take their value from the achievements of their objective. */
function counted(m: Obj, found: Obj, asOf = today()): Obj {
    return { ...m, goals: m.goals.map((g: Obj) => ({ ...g, results: g.results.map((r: Obj) => {
        if (!r.count) return r;
        const value = found.events.filter((v: Obj) => v.type === 'achievement' && v.objectiveId === g.id && v.date <= asOf && (r.count === 'achievements' || v.counts?.includes(r.count))).length;
        return { ...r, currentValue: value, measuredAt: asOf, counted: true };
    }) })) };
}
/** Measures and counts of a mission (or of one of its versions) as of a day. */
function measured(db: WorkMemoryDatabase, m: Obj, asOf?: string, graph?: ReturnType<typeof workGraph>): Obj {
    const value = withMeasures(db, m, asOf);
    return counted(value, insights(db, value, graph), asOf && asOf < today() ? asOf : today());
}
function all(config: WorkMemoryConfig, db: WorkMemoryDatabase) {
    const missions = db.listEntities('mission').map(e => read(location(config, e.id, 'career.md'))).filter(Boolean) as Obj[];
    const interviews: Obj[] = [];
    for (const m of missions) {
        const dir = path.dirname(location(config, m.id, 'career.md'));
        for (const name of fs.existsSync(dir) ? fs.readdirSync(dir) : [])
            if (/^ei-[a-z0-9_-]+\.md$/.test(name))
                interviews.push(read(location(config, m.id, name))!);
    }
    const existing = buildOutcomeSnapshot(db).missions.filter(m => !missions.some(record => record.id === m.id)).map(m => ({ id: m.id, label: m.label, template: { id: m.id, label: m.label, year: new Date().getFullYear(), description: m.description || '', periodStart: m.okrs[0]?.definition.periodStart?.slice(0, 10) || '', periodEnd: m.okrs[0]?.definition.periodEnd?.slice(0, 10) || '', goals: m.okrs.map(g => ({ id: g.id, okrId: g.id, title: g.label, why: g.objective || '', actions: '', priority: 'important', status: g.definition.status, results: g.keyResults.map(r => { const k = g.kpis.find(k => k.id === r.kpiId); return { id: r.id, title: r.title, kpiId: r.kpiId, unit: r.unit || k?.definition.unit || '', baseline: r.baselineValue, target: r.targetValue ?? k?.definition.targetValue, direction: k?.definition.direction === 'decrease' ? 'decrease' : k?.definition.direction === 'target' ? 'target' : 'increase', status: r.status, dueDate: r.dueDate || '' }; }) })) } }));
    const graph = workGraph(db);
    const enriched: Obj[] = missions.map(m => { const found = insights(db, m, graph); return { ...counted(withMeasures(db, m), found), insights: found }; });
    // The tasks of the decisions, so each commitment shows where it stands.
    const taskIds = new Set(interviews.flatMap(e => [...(e.decisions || []), ...(e.previousDecisions || [])].map((d: Obj) => d.taskId).filter(Boolean)));
    const tasks = Object.fromEntries([...taskIds].map(t => db.getTask(t)).filter(Boolean).map(t => [t!.id, { title: t!.title, status: t!.status, deadline: t!.deadline || '', updatedAt: t!.updatedAt }]));
    const topicItems = [...graph.items].map(([ref, e]) => ({ ref, ...shown(graph, ref), label: e.label, ...standing(graph, ref, e) }));
    const missionIds = new Set(missions.map(m => m.id));
    const kpis = db.listEntities('kpi').filter(k => k.status !== 'archived' && ![...missionIds].some(mid => k.id.startsWith(mid + '-'))).map(k => ({ id: k.id, label: k.label, unit: (k.metadata as Obj)?.outcome?.unit || '' }));
    const first = missions.map(m => m.periodStart || `${m.year}-01-01`).sort()[0] || today();
    const activity = { notes: db.listCaptures({}).map(c => dayOf(c.createdAt)).filter(d => d >= first), tasks: db.listTasks().filter(t => dayOf(t.updatedAt) >= first).map(t => ({ date: dayOf(t.updatedAt), status: t.status })) };
    return { missions: enriched, interviews: interviews.sort((a, b) => b.date.localeCompare(a.date)), existingMissions: existing, tasks, topicItems, kpis, activity };
}
function findMission(config: WorkMemoryConfig, missionId: unknown) { const file = location(config, id(missionId), 'career.md'), m = read(file); if (!m)
    throw new Error('Mission introuvable.'); return m; }
function findInterview(config: WorkMemoryConfig, missionId: unknown, interviewId: unknown) { const file = location(config, id(missionId), `ei-${id(interviewId)}.md`), e = read(file); if (!e)
    throw new Error('Entretien introuvable.'); return e; }
export function careerCommand(config: WorkMemoryConfig, db: WorkMemoryDatabase, operation: string, raw: unknown): Obj {
    const input = obj(raw);
    if (input.scope !== 'portfolio')
        throw new Error('Explicit portfolio scope required.');
    if (!careerOperations.includes(operation as any))
        throw new Error('Unknown mission operation.');
    if (operation === 'list')
        return all(config, db);
    if (operation === 'bilan-save') {
        const m = findMission(config, input.missionId), year = Number(input.year);
        if (!Number.isInteger(year) || year < 2000 || year > 2200)
            throw new Error('Invalid year.');
        const file = location(config, m.id, `bilan-${year}.md`), old = checked(file, input.revision);
        return write(config, db, file, { schema: 'career.v1', kind: 'bilan', id: `${m.id}-${year}`, missionId: m.id, year, title: `Annual review ${year}`, text: str(input.text, 'Annual review', 200000, true), createdAt: old?.createdAt || new Date().toISOString() });
    }
    if (operation === 'mission-save') {
        const value = obj(input.mission), mid = value.id ? id(value.id) : `mission-${value.year || new Date().getFullYear()}-${randomUUID()}`;
        const file = location(config, mid, 'career.md'), old = checked(file, input.revision), merged = { ...old, ...value };
        const year = Number(merged.year || new Date().getFullYear());
        if (!Number.isInteger(year) || year < 2000 || year > 2200)
            throw new Error('Invalid year.');
        const start = date(merged.periodStart), end = date(merged.periodEnd);
        range(start, end);
        const m = { schema: 'career.v1', kind: 'mission', id: mid, label: str(merged.label, 'Mission', 400, true), year, version: old?.version || 1, history: old?.history || [],
            role: str(merged.role, 'Role'), perimeter: str(merged.perimeter, 'Perimeter'), manager: str(merged.manager, 'Manager', 300), functionalManager: str(merged.functionalManager, 'Manager fonctionnel', 300),
            description: str(merged.description, 'Description'), additionalRole: str(merged.additionalRole, 'Additional role'), periodStart: start, periodEnd: end,
            goals: goals(merged.goals, mid), unplanned: old?.unplanned || [], measurementSources: old?.measurementSources || {}, achievementChoices: old?.achievementChoices || {}, createdAt: old?.createdAt || new Date().toISOString() };
        return withInsights(db, write(config, db, file, m, () => synchronize(db, m)));
    }
    if (operation === 'mission-version') {
        const m = findMission(config, input.missionId);
        checked(m.file, input.revision);
        const start = date(input.periodStart, true);
        if (m.periodStart && start <= m.periodStart)
            throw new Error('The new period must start after the previous one.');
        range(start, m.periodEnd);
        const end = new Date(new Date(start + 'T12:00Z').getTime() - 86400000).toISOString().slice(0, 10);
        const old = snapshot(withMeasures(db, m, end));
        old.periodEnd = end;
        old.changeReason = str(input.reason, 'Raison', 2000, true);
        const next = { ...m, history: [...m.history, old], version: m.version + 1, periodStart: start, perimeter: str(input.perimeter, 'Perimeter', 20000, true) };
        return withInsights(db, write(config, db, m.file, next, () => synchronize(db, next)));
    }
    if (operation === 'interview-create') {
        const m = findMission(config, input.missionId), d = date(input.date || today(), true), start = date(input.periodStart || m.periodStart || d, true), end = date(input.periodEnd || d, true);
        range(start, end);
        const known = all(config, db).interviews.filter(e => e.missionId === m.id && e.status === 'realized' && e.date < d);
        const prior = known[0], applicable = [...m.history, snapshot(m)].filter(v => !v.periodStart || v.periodStart <= d).sort((a, b) => b.version - a.version)[0];
        if (!applicable)
            throw new Error('No mission version applies at this date.');
        const eid = input.id ? id(input.id) : randomUUID(), file = location(config, m.id, `ei-${eid}.md`);
        if (read(file))
            throw new Error('This one-to-one already exists.');
        const e = { schema: 'career.v1', kind: 'interview', id: eid, missionId: m.id, title: str(input.title || `One-to-one of ${d}`, 'Titre', 400, true), date: d, periodStart: start, periodEnd: end, status: 'draft',
            sections: Object.fromEntries(Object.keys(careerSections).map(k => [k, ''])), previousDecisions: prior?.decisions || [], decisions: [], contributions: m.unplanned.filter((c: Obj) => c.date >= start && c.date <= end),
            objectiveReviews: applicable.goals.map((g: Obj) => ({ objectiveId: g.id, achievements: '', obstacles: '', comment: '' })), missionSnapshot: snapshotOf(db, m, applicable, end), createdAt: new Date().toISOString() };
        return write(config, db, file, e);
    }
    if (['interview-save', 'interview-refresh', 'interview-reopen', 'interview-delete', 'decision-task'].includes(operation)) {
        const e = findInterview(config, input.missionId, input.interviewId);
        checked(e.file, input.revision);
        if (operation === 'interview-delete') {
            // Tasks created from its decisions are independent and stay.
            remove(db, e.file);
            return { deleted: true, missionId: e.missionId, interviewId: e.id, title: e.title, date: e.date };
        }
        if (operation === 'interview-reopen') {
            if (e.status !== 'realized')
                throw new Error('Only a completed one-to-one can be reopened.');
            return write(config, db, e.file, { ...e, status: 'draft', revisions: [...(e.revisions || []), { at: new Date().toISOString(), record: { ...e, revisions: undefined, file: undefined, revision: undefined } }] });
        }
        if (e.status === 'realized')
            throw new Error('This one-to-one is completed. Reopen it explicitly to add a dated correction.');
        if (operation === 'interview-refresh')
            return write(config, db, e.file, { ...e, missionSnapshot: refreshed(db, findMission(config, e.missionId), e) });
        if (operation === 'decision-task') {
            const decision = e.decisions.find((d: Obj) => d.id === input.decisionId);
            if (!decision)
                throw new Error('Decision not found.');
            if (decision.taskId)
                return e;
            return write(config, db, e.file, e, () => { const t = db.createTask({ title: decision.title, body: decision.comment, assignee: 'me', deadline: decision.deadline || undefined, tracking: { inPriorities: false } }); db.upsertTaskLink({ taskId: t.id, relationType: 'about', targetKind: 'mission', targetId: e.missionId }); decision.taskId = t.id; });
        }
        const v = obj(input.interview), merged = { ...e, ...v }, sections = obj(merged.sections), d = date(merged.date, true), start = date(merged.periodStart, true), end = date(merged.periodEnd, true);
        range(start, end);
        const next: Obj = { ...e, title: str(merged.title, 'Titre', 400, true), date: d, periodStart: start, periodEnd: end, status: choice(merged.status, ['draft', 'ready', 'realized'], 'draft'),
            objectiveReviews: list(merged.objectiveReviews, 50).map(r => { if (!e.missionSnapshot.goals.some((g: Obj) => g.id === r.objectiveId))
                throw new Error('One-to-one objective not found.'); return { objectiveId: r.objectiveId, achievements: str(r.achievements, 'Achievements'), obstacles: str(r.obstacles, 'Difficulties'), comment: str(r.comment, 'Commentaire') }; }), sections: Object.fromEntries(Object.keys(careerSections).map(k => [k, str(sections[k], k)])), previousDecisions: decisions(merged.previousDecisions), decisions: decisions(merged.decisions), contributions: unique(list(merged.contributions, 200).map(contribution)) };
        if (next.status !== 'realized' || e.status === 'realized')
            return write(config, db, e.file, next);
        // Closing the one-to-one keeps the objectives as they stood that day, and the decisions
        // agreed as tasks ("becomes a task if agreed") are created once.
        next.missionSnapshot = refreshed(db, findMission(config, e.missionId), next);
        return write(config, db, e.file, next, () => { for (const d of next.decisions)
            if (d.toTask && !d.taskId) {
                const t = db.createTask({ title: d.title, body: d.comment, assignee: 'me', deadline: d.deadline || undefined, tracking: { inPriorities: false } });
                db.upsertTaskLink({ taskId: t.id, relationType: 'about', targetKind: 'mission', targetId: e.missionId });
                d.taskId = t.id;
            } });
    }
    if (operation === 'achievement-set') {
        const m = findMission(config, input.missionId);
        checked(m.file, input.revision);
        const ref = str(input.ref, 'Reference', 300, true);
        if (!/^[a-z_]+:[^\s]+$/.test(ref))
            throw new Error('Invalid reference.');
        const choice: Obj = {};
        if (input.dismissed === true)
            choice.dismissed = true;
        if (input.objectiveId !== undefined && input.objectiveId !== null && input.objectiveId !== '') {
            const target = str(input.objectiveId, 'Objective', 100);
            if (target !== 'outside' && !m.goals.some((g: Obj) => g.id === target))
                throw new Error('Objective not found.');
            choice.objectiveId = target;
        }
        const choices = { ...(m.achievementChoices || {}) };
        if (Object.keys(choice).length)
            choices[ref] = choice;
        else
            delete choices[ref];
        return withInsights(db, write(config, db, m.file, { ...m, achievementChoices: choices }));
    }
    if (operation === 'work-link') {
        const m = findMission(config, input.missionId), g = m.goals.find((x: Obj) => x.id === input.objectiveId);
        if (!g)
            throw new Error('Objective not found.');
        const okr = okrOf(m, g), ref = str(input.ref, 'Topic', 300, true), [kind, ...rest] = ref.split(':'), wid = rest.join(':');
        if (!WORK_KINDS.includes(kind) || !db.getEntity(kind, wid))
            throw new Error('Topic not found.');
        if (!db.getEntity('okr', okr))
            throw new Error('Save the objective before linking work to it.');
        if (input.linked === false) {
            for (const r of db.listEntityRelations({ kind: 'okr', id: okr }))
                if (r.relationType === 'contributes_to' && r.sourceKind === kind && r.sourceId === wid)
                    db.deleteEntityRelation(r.id);
        }
        else
            db.upsertEntityRelation({ sourceKind: kind, sourceId: wid, targetKind: 'okr', targetId: okr, relationType: 'contributes_to', description: 'Serves this objective of the mission.' });
        return withInsights(db, read(m.file)!);
    }
    if (operation === 'measure') {
        const m = findMission(config, input.missionId);
        checked(m.file, input.revision);
        const key = m.goals.flatMap((g: Obj) => g.results).find((r: Obj) => r.id === input.resultId);
        if (!key)
            throw new Error('Key result not found.');
        const value = numeric(input.value);
        if (value === undefined)
            throw new Error('Measurement required.');
        const d = date(input.date || today(), true);
        if (d > today())
            throw new Error('A measurement cannot be dated in the future.');
        const sourceUrl = url(input.sourceUrl), note = str(input.note, 'Note');
        m.measurementSources ||= {};
        const next = write(config, db, m.file, m, () => { const v = recordKpiMeasurement(db, { kpiId: key.kpiId, value, measuredAt: d + new Date().toISOString().slice(10), note }); m.measurementSources[v.id] = sourceUrl; });
        return withInsights(db, next);
    }
    if (operation === 'contribution-save') {
        const m = findMission(config, input.missionId);
        checked(m.file, input.revision);
        const c = contribution(obj(input.contribution));
        const unplanned = [...m.unplanned.filter((old: Obj) => old.id !== c.id), c];
        return withInsights(db, write(config, db, m.file, { ...m, unplanned }));
    }
    if (operation === 'contribution-delete') {
        const m = findMission(config, input.missionId);
        checked(m.file, input.revision);
        const contributionId = id(input.contributionId);
        if (!m.unplanned.some((c: Obj) => c.id === contributionId))
            throw new Error('Contribution introuvable.');
        return withInsights(db, write(config, db, m.file, { ...m, unplanned: m.unplanned.filter((c: Obj) => c.id !== contributionId) }));
    }
    if (operation === 'context')
        return context(config, db, input);
    return bilan(config, db, input);
}
/** A mission as the page reads it: measures, counts and what the work brings to each objective. */
function withInsights(db: WorkMemoryDatabase, m: Obj): Obj { const found = insights(db, m); return { ...counted(withMeasures(db, m), found), insights: found }; }
/** The mission version that applies to a one-to-one, measured and counted at the end of its period. */
function snapshotOf(db: WorkMemoryDatabase, m: Obj, version: Obj, asOf: string): Obj {
    return measured(db, { ...version, id: m.id, year: m.year, periodStart: version.periodStart || m.periodStart, periodEnd: version.periodEnd || m.periodEnd, measurementSources: m.measurementSources, achievementChoices: m.achievementChoices || {} }, asOf);
}
/** A one-to-one's snapshot brought up to date: the status the person gives each objective today, and its measures. */
function refreshed(db: WorkMemoryDatabase, m: Obj, e: Obj): Obj {
    const now = new Map(m.goals.map((g: Obj) => [g.id, g.status]));
    const goals = e.missionSnapshot.goals.map((g: Obj) => now.has(g.id) ? { ...g, status: now.get(g.id) } : g);
    return snapshotOf(db, m, { ...e.missionSnapshot, goals }, e.periodEnd);
}
function bilan(config: WorkMemoryConfig, db: WorkMemoryDatabase, input: Obj): Obj {
    const data = all(config, db), year = Number(input.year || new Date().getFullYear());
    if (!Number.isInteger(year) || year < 2000 || year > 2200)
        throw new Error('Invalid year.');
    const missions = data.missions.filter(m => m.year === year && (!input.missionId || m.id === input.missionId)), ids = new Set(missions.map(m => m.id));
    const from = date(input.from) || `${year}-01-01`, to = date(input.to) || `${year}-12-31`;
    range(from, to);
    missions.forEach((m,index) => { missions[index] = withMeasures(db,m,to); });
    const interviews = data.interviews.filter(e => ids.has(e.missionId) && e.date >= from && e.date <= to && (input.includeDrafts === true || e.status === 'realized'));
    const entries = new Map<string, Obj>();
    for (const m of missions)
        for (const c of m.unplanned)
            if (c.date >= from && c.date <= to)
                entries.set(c.id, { ...c, missionId: m.id, interviewIds: [] });
    for (const e of [...interviews].reverse())
        for (const c of e.contributions)
            if (c.date >= from && c.date <= to)
                entries.set(c.id, { ...c, missionId: e.missionId, interviewIds: [...(entries.get(c.id)?.interviewIds || []), e.id] });
    const contributions = [...entries.values()], outside = contributions.filter(c => c.origin === 'outside');
    const markdown = `# Annual review ${year}\n\n${from} → ${to}\n\n${missions.map(m => `## ${m.label}\n\n${[...m.history, snapshot(m)].map(v => `### Perimeter v${v.version} — ${v.periodStart || ''} → ${v.periodEnd || ''}\n\n${v.perimeter}\n\nAdditional role: ${v.additionalRole || ''}\n\n${v.goals.map((g: Obj) => `- ${g.title} · ${g.status}\n${g.results.map((r: Obj) => `  - ${r.title} : ${r.currentValue ?? 'not measured'} / ${r.target ?? 'to define'} ${r.unit || ''} · ${r.measuredAt || ''}`).join('\n')}`).join('\n')}`).join('\n\n')}`).join('\n\n')}\n\n## One-to-ones and achievements\n\n${interviews.map(e => `### ${e.title}\n\n${e.sections.performance}\n\n${(e.objectiveReviews || []).map((r: Obj) => `### ${e.missionSnapshot.goals.find((g: Obj) => g.id === r.objectiveId)?.title || ''}\n\nAchievements: ${r.achievements}\n\nDifficulties: ${r.obstacles}\n\n${r.comment}`).join('\n\n')}\n\n${e.missionSnapshot.goals.map((g: Obj) => `- ${g.title}\n${g.results.map((r: Obj) => `  - ${r.title} : ${r.currentValue ?? 'not measured'} / ${r.target ?? 'to define'} ${r.unit || ''} · ${r.measuredAt || ''}`).join('\n')}`).join('\n')}\n\nLearnings: ${e.sections.learning}\n\nFeedback: ${e.sections.managerFeedback}`).join('\n\n')}\n\n## Achievements linked to objectives\n\n${contributions.filter(c => c.origin === 'planned').map(c => `### ${c.title}\n\n${c.description}\n\nImpact: ${c.impact}\n\n${c.links.join('\n')}`).join('\n\n')}\n\n## Contributions outside the mission\n\n${outside.map(c => `### ${c.title}\n\n${c.date}\n\n${c.description}\n\nImpact: ${c.impact}\n\n${c.links.join('\n')}`).join('\n\n')}\n`;
    return { year, from, to, missions, interviews, contributions, outside, markdown, draft: input.missionId ? read(location(config, id(input.missionId), `bilan-${year}.md`)) : undefined };
}
function context(config: WorkMemoryConfig, db: WorkMemoryDatabase, input: Obj): Obj {
    const m = findMission(config, input.missionId), e = input.interviewId ? findInterview(config, m.id, input.interviewId) : undefined;
    const from = e?.periodStart || m.periodStart || `${m.year}-01-01`, to = e?.periodEnd || today();
    const sources: Obj[] = [];
    const mission = withInsights(db, m), goalTitle = (id: string) => mission.goals.find((g: Obj) => g.id === id)?.title || 'Outside the mission';
    // The journey of the topics comes first: dated by the day each reached its result, not by its last edit.
    for (const v of mission.insights.events.filter((x: Obj) => x.date >= from && x.date <= to))
        sources.push({ ref: v.ref, title: v.title, date: v.date, status: v.what, objective: goalTitle(v.objectiveId), content: v.text || '' });
    for (const g of mission.goals)
        for (const w of mission.insights.work[g.id] || [])
            sources.push({ ref: w.ref, title: w.label, date: w.since || '', status: [w.status, w.detail, w.stuck ? 'waiting for a long time' : ''].filter(Boolean).join(' · '), objective: g.title, content: '' });
    for (const g of mission.goals)
        for (const r of g.results)
            for (const h of (r.history || []).filter((x: Obj) => dayOf(x.measuredAt) >= from && dayOf(x.measuredAt) <= to))
                sources.push({ ref: `kpi:${r.kpiId}`, title: r.title, date: dayOf(h.measuredAt), status: `measured ${h.value} ${r.unit || ''} (target ${r.target ?? 'to define'})`.trim(), objective: g.title, content: '' });
    for (const c of db.listCaptures({}).filter(c => c.createdAt.slice(0, 10) >= from && c.createdAt.slice(0, 10) <= to).slice(0, 40)) {
        if (!c.path)
            continue;
        const physical = resolvePhysicalPath(c.path);
        if (!isPathInside(physical, resolvePhysicalPath(config.workspaceRoot)) || !fs.existsSync(physical))
            continue;
        sources.push({ ref: `capture:${c.id}`, title: c.title, date: c.createdAt, file: c.path, content: fs.readFileSync(physical, 'utf8').slice(0, 8000) });
    }
    for (const t of db.listTasks().filter(t => t.updatedAt.slice(0, 10) >= from && t.updatedAt.slice(0, 10) <= to).slice(0, 60))
        sources.push({ ref: `task:${t.id}`, title: t.title, date: t.updatedAt, status: t.status, content: t.body || '', notes: t.notes || '' });
    return { bilan: input.purpose === 'bilan' ? bilan(config, db, { ...input, year: m.year }) : undefined, mission, interview: e, period: { from, to }, sources, sourceLimit: 100,
        notice: 'Topic results (delivered, solved, decided) are dated by the day the item reached them. Tasks are dated by their last change, not by a certain completion date. Feelings must come from what the person wrote. The context is a sample of the period; flag the missing information.' };
}
