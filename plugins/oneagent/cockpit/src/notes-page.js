// Notes: get a thought out of your head now, even half-formed. The agent reads notes later and
// proposes in the Inbox what to keep; the list follows each note's life: waiting for the agent,
// in the Inbox, filed. Shared by Copilot and VS Code: the cockpit embeds this factory with
// Function#toString, so it only uses what it receives.
function createNotesPage(deps) {
  const { document, getState, getNotes, noteStatus, noteContent, entityName, entityIcon, writableEntities, defaultLink,
    describeObservation, describeProposal, relativeTime, deriveTitle, post, openNote, openInbox, openNewNote, canEdit,
    icons = {}, storage } = deps;
  const ATTENTION = "needs-attention", RESOLVED = "resolved", GENERAL = "oneagent:oneagent";
  const HANDED = /^Handed to the conversation agent/;
  const DRAFT_KEY = "oneagent.notes.draft", FILED_KEY = "oneagent.notes.filedOpen";
  const mac = /Mac|iPhone|iPad/.test(String(document.defaultView?.navigator?.platform || ""));
  const MOD = mac ? "⌘" : "Ctrl";
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const icon = (name) => icons[name] || "";
  const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
  const kindOf = (ref) => String(ref || "").split(":")[0];
  const kindWord = (ref) => kindOf(ref).replace(/_/g, " ");
  const read = (key, fallback) => { try { const raw = storage?.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; } };
  const write = (key, value) => { try { storage?.setItem(key, JSON.stringify(value)); } catch { /* kept in memory only */ } };

  let tab = "all", search = "", about = "all", savedId, giving, givingAt = 0, sequence = 0;
  const emptyDraft = () => ({ title: "", body: "", kind: "note", today: false, links: [], dismissed: [] });
  let draft = { ...emptyDraft(), ...read(DRAFT_KEY, {}) };
  let composer = { open: Boolean(draft.title || draft.body), busy: false, requestId: "", error: "" };

  // ---- What each note is, from the memory ----------------------------------------------------
  function linksOf(note) {
    const primary = note?.primaryEntityKind && note?.primaryEntityId ? note.primaryEntityKind + ":" + note.primaryEntityId : "";
    const related = (Array.isArray(note?.relatedEntities) ? note.relatedEntities : []).map((entry) => entry.entityKind + ":" + entry.entityId);
    return [...new Set([primary, ...related])].filter((ref) => ref && ref !== GENERAL);
  }
  // A note keeps its first line as its title: the body is what follows it.
  function splitNote(title, content) {
    const text = String(content ?? "");
    const match = /^(#+[ \t]*)?([^\r\n]*)(\r?\n[ \t]*)*/.exec(text);
    const first = String(match?.[2] || "").trim();
    const name = String(title || "").trim();
    if (name && first === name) return { body: text.slice(match[0].length), joined: true, prefix: match[1] || "", first: match[2], sep: text.slice((match[1] || "").length + match[2].length, match[0].length) || "\n", original: text, title: name };
    if (!text.trim() && name) return { body: "", joined: true, prefix: "", first: name, sep: "\n", original: text, title: name };
    return { body: text, joined: false, prefix: "", first: "", sep: "\n", original: text, title: name };
  }
  // Unchanged, a note is written back byte for byte: a different text would send it back to the agent.
  function joinNote(title, body, split) {
    const name = String(title || "").trim(), text = String(body ?? "");
    if (split && split.original !== undefined && name === split.title && text === split.body) return split.original;
    if (!split?.joined) return text.trim() ? text : name;
    if (!name) return text;
    const line = (split.prefix || "") + (split.first && split.first.trim() === name ? split.first : name);
    return text.trim() ? line + (split.sep || "\n") + text : line;
  }
  function preview(note) {
    const loaded = noteContent(note);
    if (loaded?.error) return "Content unavailable. Open the note to retry.";
    if (!loaded) return "";
    const { body } = splitNote(note.title, loaded.content);
    return body.replace(/^#+\s*/gm, "").replace(/\s+/g, " ").trim().slice(0, 240);
  }
  function reviewIndex() {
    const state = getState() || {};
    const byCapture = new Map();
    const seen = new Set();
    for (const detail of [...(state.curationPackages || []), ...(state.curationPackageHistory || [])]) {
      const record = detail?.package;
      if (!record || seen.has(record.id) || record.status === "superseded") continue;
      seen.add(record.id);
      const captureId = detail.capture?.id || record.captureId;
      if (!captureId) continue;
      const entry = byCapture.get(captureId) || { items: [], readAt: "", packageIds: [] };
      entry.packageIds.push(record.id);
      if (String(record.createdAt || "") > entry.readAt) entry.readAt = String(record.createdAt || "");
      for (const observation of Array.isArray(detail.observations) ? detail.observations : []) {
        const status = String(observation?.validationStatus || "proposed");
        if (!["captured", "proposed", "accepted", "rejected"].includes(status)) continue;
        entry.items.push({ ...describeObservation(observation), status: status === "accepted" ? "accepted" : status === "rejected" ? "rejected" : "open" });
      }
      byCapture.set(captureId, entry);
    }
    for (const proposal of Array.isArray(state.noteProposals) ? state.noteProposals : []) {
      if (!proposal?.captureId) continue;
      const entry = byCapture.get(proposal.captureId) || { items: [], readAt: "", packageIds: [] };
      entry.items.push({ ...describeProposal(proposal), status: "open" });
      byCapture.set(proposal.captureId, entry);
    }
    return byCapture;
  }
  function entryOf(note, index) {
    const found = index.get(note.id) || { items: [], readAt: "", packageIds: [] };
    const review = { ...found, total: found.items.length, open: found.items.filter((item) => item.status === "open").length, kept: found.items.filter((item) => item.status === "accepted").length };
    const status = noteStatus(note);
    const curation = String(note.curationStatus || "pending");
    const stage = status === "archived" ? "archived" : review.open > 0 ? "inbox" : curation === "curated" ? "filed" : "waiting";
    const why = curation === "curating" ? "reading" : curation === "failed" ? "failed" : HANDED.test(String(note.curationSummary || "")) ? "handed" : review.total > 0 ? "changed" : "new";
    return { note, review, stage, why, status, question: note.contentType === "question", links: linksOf(note) };
  }
  const entries = () => { const index = reviewIndex(); return getNotes().map((note) => entryOf(note, index)); };
  const inToday = (entry) => entry.status === "active" && (entry.question || (entry.note.tags || []).includes(ATTENTION));
  const givable = (entry) => entry.stage === "waiting" && ["new", "changed", "failed"].includes(entry.why);

  // ---- The list ---------------------------------------------------------------------------
  const TABS = [["all", "All"], ["waiting", "Waiting for the agent"], ["inbox", "In the Inbox"], ["filed", "Filed"], ["question", "Questions"], ["archived", "Archived"]];
  const GROUPS = [
    { stage: "waiting", dot: "nt-d-wait", name: "Waiting for the agent", cap: "Not read yet. Give them to the agent when you want: what it learns waits for your OK in the Inbox." },
    { stage: "inbox", dot: "nt-d-inbox", name: "In the Inbox", cap: "Read by the agent. What it wants to keep waits for your decision.", link: true },
    { stage: "filed", dot: "nt-d-filed", name: "Filed", cap: "Everything decided. The note stays as you wrote it; what was kept points back to it.", fold: true },
    { stage: "archived", dot: "nt-d-arch", name: "Archived", cap: "Kept and searchable, out of the way." }
  ];
  const inTab = (entry, name) => name === "all" ? entry.stage !== "archived" : name === "question" ? entry.question && entry.stage !== "archived" : entry.stage === name;
  function matches(entry) {
    if (about !== "all" && !(about === GENERAL ? entry.links.length === 0 : about === OTHER_PRODUCTS ? aboutOtherProducts(entry, myProducts()) : entry.links.includes(about))) return false;
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return [entry.note.title, preview(entry.note), ...entry.links.map(entityName), ...(entry.note.tags || [])].join(" ").toLowerCase().includes(query);
  }
  function pill(ref, removable) {
    return '<span class="nt-ent" title="' + esc(kindWord(ref)) + '">' + entityIcon(kindOf(ref)) + '<span class="nt-ent-n">' + esc(entityName(ref)) + '</span><small>' + esc(kindWord(ref)) + '</small>' +
      (removable ? '<button type="button" class="nt-x" data-vp="1" data-unlink="' + esc(ref) + '" aria-label="Remove ' + esc(entityName(ref)) + '">×</button>' : '') + '</span>';
  }
  function statePill(entry) {
    const { stage, why, review } = entry;
    if (stage === "inbox") return '<span class="nt-st nt-st-inbox">' + icon("mail") + (review.open === review.total ? review.open + " to review" : review.open + " of " + review.total + " to review") + '</span>';
    if (stage === "archived") return '<span class="nt-st nt-st-wait">Archived</span>';
    if (entry.question && entry.status === "resolved" && stage !== "waiting") return '<span class="nt-st nt-st-filed">' + icon("check-circle") + 'Answered</span>';
    if (stage === "filed") return '<span class="nt-st nt-st-filed">' + icon("check-circle") + (review.kept ? review.kept + " kept" : "Nothing to keep") + '</span>';
    if (why === "reading") return '<span class="nt-st nt-st-inbox">' + icon("sparkles") + 'The agent is reading it</span>';
    if (why === "handed") return '<span class="nt-st nt-st-inbox">' + icon("sparkles") + 'With the agent in the chat</span>';
    if (why === "failed") return '<span class="nt-st nt-st-warn">' + icon("warning-error") + 'Not read: give it again</span>';
    if (why === "changed") return '<span class="nt-st nt-st-wait">' + icon("edit") + 'Changed since it was read</span>';
    return '<span class="nt-st nt-st-wait">' + icon("time") + 'Waiting for the agent</span>';
  }
  function card(entry) {
    const { note } = entry;
    const pin = savedId === note.id ? '<span class="nt-pin">Just saved</span>' : inToday(entry) ? '<span class="nt-pin" title="Shown in Today">' + icon("calendar-date") + 'Today</span>' : '<span></span>';
    const aboutHtml = entry.links.length ? entry.links.map((ref) => pill(ref)).join("")
      : entry.stage === "waiting" ? '<span class="nt-ent nt-ent-agent">' + icon("sparkles") + 'Not linked · the agent will find it</span>'
        : '<span class="nt-ent nt-ent-quiet">General</span>';
    const text = preview(note);
    const when = relativeTime(note.updatedAt || note.createdAt) || "";
    return '<button type="button" class="nt-card' + (savedId === note.id ? " nt-fresh" : "") + '" data-vp="1" data-note-id="' + esc(note.id) + '">' +
      '<span class="nt-card-top"><span class="nt-kind' + (entry.question ? " nt-kind-q" : "") + '">' + icon(entry.question ? "question" : "edit") + '</span><span class="nt-card-t">' + esc(note.title || "Untitled note") + '</span>' + pin + '</span>' +
      (text ? '<span class="nt-card-x">' + esc(text) + '</span>' : '') +
      '<span class="nt-about">' + aboutHtml + '</span>' +
      '<span class="nt-card-foot">' + statePill(entry) + '<span class="nt-when">' + esc(when) + '</span></span></button>';
  }
  function groupsHtml(list) {
    const shown = GROUPS.filter((group) => tab === "archived" ? group.stage === "archived" : group.stage !== "archived");
    const html = shown.map((group) => {
      const items = list.filter((entry) => entry.stage === group.stage);
      if (!items.length) return "";
      const head = '<span class="nt-g-head"><h2><span class="nt-dot ' + group.dot + '"></span>' + esc(group.name) + ' <span class="nt-n">' + items.length + '</span></h2><span class="nt-g-cap">' + esc(group.cap) + '</span>' +
        (group.link ? '<span class="nt-push"><button type="button" class="vp-link vp-link--small" data-notes-inbox>Open the Inbox →</button></span>' : '') +
        (group.fold ? '<span class="nt-push nt-chev">' + icon("chevron-down") + '</span>' : '') + '</span>';
      const grid = '<div class="nt-grid">' + items.map(card).join("") + '</div>';
      return group.fold
        ? '<details class="nt-group nt-fold" data-notes-filed' + (read(FILED_KEY, true) ? " open" : "") + '><summary>' + head + '</summary>' + grid + '</details>'
        : '<section class="nt-group" data-notes-group="' + group.stage + '">' + head + grid + '</section>';
    }).join("");
    if (html) return html;
    const all = entries();
    if (!all.length) return '<p class="nt-empty">No note yet. Write the first one above: a sentence is enough.</p>';
    return '<p class="nt-empty">' + (search.trim() || about !== "all" ? "No note matches this search." : tab === "archived" ? "No archived note." : "Nothing here.") + '</p>';
  }
  // Your products (Settings → My products): the filter names only them; a note about
  // someone else's product is under Other products. With none chosen, every product counts.
  const OTHER_PRODUCTS = "~other-products";
  function myProducts() {
    const entities = getState()?.entities || [];
    return new Set(entities.filter((entity) => entity.kind === "product" && entity.focusLevel === "primary").map((entity) => "product:" + entity.id));
  }
  const isOtherProduct = (ref, mine) => kindOf(ref) === "product" && mine.size > 0 && !mine.has(ref);
  /** Only other people's products: none of its products is yours. */
  const aboutOtherProducts = (entry, mine) => entry.links.some((ref) => isOtherProduct(ref, mine)) && !entry.links.some((ref) => kindOf(ref) === "product" && !isOtherProduct(ref, mine));
  function aboutOptions(all) {
    const mine = myProducts();
    const refs = [...new Set(all.flatMap((entry) => entry.links))].filter((ref) => !isOtherProduct(ref, mine))
      .map((ref) => ({ ref, label: entityName(ref) + " · " + kindWord(ref) }))
      .sort((left, right) => left.label.localeCompare(right.label));
    if (all.some((entry) => aboutOtherProducts(entry, mine))) refs.push({ ref: OTHER_PRODUCTS, label: "Other products" });
    if (all.some((entry) => !entry.links.length)) refs.push({ ref: GENERAL, label: "Not linked yet" });
    if (about !== "all" && !refs.some((option) => option.ref === about)) about = "all";
    return '<option value="all">About: anything</option>' + refs.map((option) => '<option value="' + esc(option.ref) + '"' + (option.ref === about ? " selected" : "") + '>' + esc(option.label) + '</option>').join("");
  }
  function headHtml(all) {
    const give = all.filter(givable);
    if (giving && (Date.now() - givingAt > 120000 || !give.some((entry) => giving.includes(entry.note.id)))) giving = undefined;
    const button = give.length
      ? '<button type="button" class="vp-button vp-button--small vp-button--secondary" id="notesGive"' + (giving ? " disabled" : "") + ' title="The agent reads them, then proposes in the Inbox what to keep">' + icon("sparkles") + ' ' + (giving ? "Giving them to the agent…" : "Give " + plural(give.length, "note", "notes") + " to the agent") + '</button>'
      : "";
    return '<div><h1>Notes</h1><p>Get a thought out of your head now, even half-formed. The agent reads your notes later, proposes what to keep in your memory and links each one to the work it concerns.</p></div>' +
      (button ? '<div class="nt-row">' + button + '</div>' : '');
  }
  function toolsHtml() {
    return '<span class="nt-seg" role="group" aria-label="Show" id="notesTabs">' + TABS.map(([id, label]) => '<button type="button" data-vp="1" data-notes-tab="' + id + '" aria-pressed="' + (tab === id) + '">' + esc(label) + '<b data-notes-count="' + id + '"></b></button>').join("") + '</span>' +
      '<label class="nt-search nt-push">' + icon("search") + '<input type="search" id="noteSearch" data-vp-native placeholder="Search your notes…" aria-label="Search your notes" value="' + esc(search) + '"></label>' +
      '<select class="nt-select" id="noteAboutFilter" data-vp-native aria-label="What the notes are about"></select>';
  }

  // ---- Quick capture --------------------------------------------------------------------------
  function composerHtml() {
    return '<section class="nt-composer" id="noteQuick" data-open="false">' +
      '<div class="nt-c-body"><span class="nt-c-ico">' + icon("edit") + '</span>' +
      '<div class="nt-c-fields">' +
      '<textarea id="noteQuickTitle" class="nt-c-title" rows="1" data-vp-native placeholder="What\'s on your mind? Write it as it comes." aria-label="Your note. The first line becomes its title."></textarea>' +
      '<textarea id="noteQuickText" class="nt-c-text" rows="3" data-vp-native placeholder="Add what you know, if you want. Type @ to link a product, a topic, a person…" aria-label="The rest of your note"></textarea>' +
      '</div>' +
      '<span class="nt-c-keys"><span><kbd>@</kbd> link to your work</span><span><kbd>' + MOD + '</kbd><kbd>↵</kbd> save</span></span></div>' +
      '<div class="nt-ac" id="noteQuickAc" role="listbox" aria-label="Link to" hidden></div>' +
      '<div class="nt-c-about" id="noteQuickAbout"></div>' +
      '<div class="nt-c-bar">' +
      '<span class="nt-seg" role="group" aria-label="Kind"><button type="button" data-vp="1" data-quick-kind="note" aria-pressed="true">' + icon("edit") + 'Note</button><button type="button" data-vp="1" data-quick-kind="question" aria-pressed="false" title="A question stays in Today until it is answered">' + icon("question") + 'Question</button></span>' +
      '<span class="nt-tog" id="noteQuickTodayWrap"><button type="button" class="vp-toggle vp-toggle--small" role="switch" aria-checked="false" id="noteQuickToday" aria-label="Show in Today"></button><span>Show in Today</span></span>' +
      '<span class="nt-c-hint" id="noteQuickQHint" hidden>Stays in Today until it is answered.</span>' +
      '<span class="nt-push nt-row">' +
      '<button type="button" class="vp-icon-button vp-icon-button--small vp-icon-button--ghost" id="noteQuickExpand" title="Write in a larger window" aria-label="Write in a larger window">' + icon("expand") + '</button>' +
      '<button type="button" class="vp-button vp-button--small vp-button--tertiary" id="noteQuickClear">Clear</button>' +
      '<button type="button" class="vp-button vp-button--small" id="noteQuickSave">Save note <kbd class="nt-kbd-on">' + MOD + '↵</kbd></button>' +
      '</span></div></section>' +
      '<p class="nt-c-foot" id="noteQuickFoot" hidden>' + icon("information") + '<span>The first line becomes the title. Saved, the note waits for the agent: nothing enters your memory before you accept it in the Inbox.</span></p>';
  }
  const $ = (root, selector) => root.querySelector(selector);
  function saveDraft() { write(DRAFT_KEY, draft); }
  function syncComposer(root) {
    const box = $(root, "#noteQuick");
    if (!box) return;
    const open = composer.open || Boolean(draft.title.trim() || draft.body.trim());
    box.dataset.open = String(open);
    box.classList.toggle("nt-busy", composer.busy);
    $(root, "#noteQuickFoot").hidden = !open;
    box.querySelectorAll("[data-quick-kind]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.quickKind === draft.kind)));
    const toggle = $(root, "#noteQuickToday");
    toggle.setAttribute("aria-checked", String(draft.today));
    toggle.toggleAttribute("data-checked", draft.today);
    $(root, "#noteQuickTodayWrap").hidden = draft.kind === "question";
    $(root, "#noteQuickQHint").hidden = draft.kind !== "question";
    const save = $(root, "#noteQuickSave");
    save.disabled = composer.busy || !(draft.title.trim() || draft.body.trim()) || !canEdit();
    save.firstChild.textContent = composer.busy ? "Saving… " : "Save note ";
    renderAbout(root);
  }
  function suggestions(text, taken) {
    const lower = " " + text.toLowerCase() + " ";
    if (lower.trim().length < 3) return [];
    const found = [];
    for (const entity of writableEntities()) {
      const ref = entity.kind + ":" + entity.id;
      if (ref === GENERAL || taken.includes(ref)) continue;
      const label = String(entity.label || "").trim();
      const words = [label, ...label.split(/\s+[·:|—–-]\s+/)].map((value) => value.trim()).filter((value) => value.length >= 4 || /\d/.test(value) && value.length >= 3);
      const hit = words.find((word) => {
        const at = lower.indexOf(word.toLowerCase());
        if (at < 0) return false;
        const before = lower[at - 1] || " ", after = lower[at + word.length] || " ";
        return !/[\p{L}\p{N}]/u.test(before) && !/[\p{L}\p{N}]/u.test(after);
      });
      if (hit) found.push({ ref, label, weight: hit.length });
    }
    return found.sort((left, right) => right.weight - left.weight || left.label.localeCompare(right.label));
  }
  function renderAbout(root) {
    const host = $(root, "#noteQuickAbout");
    if (!host) return;
    const links = draft.links.filter(Boolean);
    const related = suggestions(draft.title + "\n" + draft.body, [...links, ...draft.dismissed]);
    host.innerHTML = '<span class="nt-lbl">About</span>' +
      (links.length ? links.map((ref) => pill(ref, true)).join("") : '<span class="nt-ent nt-ent-agent">' + icon("sparkles") + 'Not linked · the agent will find it</span>') +
      (related.length ? '<span class="nt-ag">' + icon("sparkles") + 'Looks related:</span>' + related.map((entry) => '<button type="button" class="nt-ent nt-sug" data-vp="1" data-link="' + esc(entry.ref) + '" title="Found in your memory as you type: click to link">' + entityIcon(kindOf(entry.ref)) + '+ ' + esc(entry.label) + '<small>' + esc(kindWord(entry.ref)) + '</small></button>').join("") : '');
  }

  // @ in a field, or a search field of its own: picks something in the memory to link.
  function mentionOptions(query) {
    const lower = String(query || "").toLowerCase();
    const used = new Map();
    for (const note of getNotes()) for (const ref of linksOf(note)) used.set(ref, (used.get(ref) || 0) + 1);
    return writableEntities()
      .map((entity) => ({ ref: entity.kind + ":" + entity.id, label: String(entity.label || entity.id), id: String(entity.id) }))
      .filter((entry) => entry.ref !== GENERAL && (!lower || entry.label.toLowerCase().includes(lower) || entry.id.toLowerCase().includes(lower)))
      .sort((left, right) => Number(right.label.toLowerCase().startsWith(lower)) - Number(left.label.toLowerCase().startsWith(lower))
        || (used.get(right.ref) || 0) - (used.get(left.ref) || 0) || left.label.localeCompare(right.label));
  }
  function attachPicker(field, list, onPick, whole) {
    let options = [], current = 0, range;
    const close = () => { list.hidden = true; options = []; range = undefined; };
    const draw = () => {
      if (!options.length) { list.innerHTML = '<span class="nt-ac-empty">Nothing in your memory by that name.</span>'; list.hidden = false; return; }
      const used = new Map();
      for (const note of getNotes()) for (const ref of linksOf(note)) used.set(ref, (used.get(ref) || 0) + 1);
      list.innerHTML = options.map((option, index) => '<button type="button" class="nt-ac-o" data-vp="1" role="option" aria-selected="' + (index === current) + '" data-pick="' + index + '">' + entityIcon(kindOf(option.ref)) +
        '<span><b>' + esc(option.label) + '</b> <small>· ' + esc(kindWord(option.ref)) + '</small></span><small>' + (used.get(option.ref) ? esc(plural(used.get(option.ref), "note", "notes")) : '') + '</small></button>').join("") +
        '<span class="nt-ac-f"><kbd>↑</kbd><kbd>↓</kbd> choose · <kbd>↵</kbd> link · <kbd>Esc</kbd> close</span>';
      list.hidden = false;
      list.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: "nearest" });
    };
    const update = () => {
      const value = field.value, caret = field.selectionStart ?? value.length;
      if (whole) {
        if (!value.trim()) { close(); return; }
        range = [0, value.length];
        options = mentionOptions(value.trim());
      } else {
        const match = /(^|[\s(])@([^\s@]{0,40})$/.exec(value.slice(0, caret));
        if (!match) { close(); return; }
        range = [caret - match[2].length - 1, caret];
        options = mentionOptions(match[2]);
      }
      current = Math.min(current, Math.max(0, options.length - 1));
      draw();
    };
    const pick = (option) => {
      if (!option || !range) return;
      const value = field.value;
      const inserted = whole ? "" : option.label + " ";
      field.value = value.slice(0, range[0]) + inserted + value.slice(range[1]);
      const caret = range[0] + inserted.length;
      try { field.setSelectionRange(caret, caret); } catch { /* not a text field */ }
      close();
      onPick(option.ref);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    };
    field.addEventListener("input", update);
    field.addEventListener("click", update);
    field.addEventListener("blur", () => setTimeout(() => { if (!list.contains(document.activeElement)) close(); }, 120));
    field.addEventListener("keydown", (event) => {
      if (list.hidden || !options.length) { if (event.key === "Escape" && !list.hidden) { close(); event.stopPropagation(); } return; }
      if (event.key === "ArrowDown") { current = (current + 1) % options.length; draw(); event.preventDefault(); }
      else if (event.key === "ArrowUp") { current = (current - 1 + options.length) % options.length; draw(); event.preventDefault(); }
      else if ((event.key === "Enter" && !event.metaKey && !event.ctrlKey) || event.key === "Tab") { pick(options[current]); event.preventDefault(); }
      else if (event.key === "Escape") { close(); event.preventDefault(); event.stopPropagation(); }
    });
    list.addEventListener("mousedown", (event) => event.preventDefault());
    list.addEventListener("click", (event) => {
      const button = event.target.closest?.("[data-pick]");
      if (button) pick(options[Number(button.dataset.pick)]);
    });
    return { close, isOpen: () => !list.hidden };
  }
  // A field measured while its page is hidden has no height: leave it to its rows until it shows.
  const grow = (field) => { if (!field) return; field.style.height = "auto"; if (field.scrollHeight) field.style.height = field.scrollHeight + "px"; else field.style.height = ""; };
  // Pasting several lines in the first line: the first one stays the title, the rest goes on.
  function splitTitlePaste(titleField, bodyField, onChange) {
    titleField.addEventListener("paste", (event) => {
      const text = event.clipboardData?.getData("text") || "";
      if (!/\r?\n/.test(text)) return;
      event.preventDefault();
      const [first, ...rest] = text.split(/\r?\n/);
      const start = titleField.selectionStart ?? titleField.value.length, end = titleField.selectionEnd ?? start;
      const after = titleField.value.slice(end);
      titleField.value = titleField.value.slice(0, start) + first;
      bodyField.value = rest.join("\n").replace(/^\s*\n/, "") + after + (bodyField.value ? "\n" + bodyField.value : "");
      onChange();
      bodyField.focus();
    });
    titleField.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || event.metaKey || event.ctrlKey || event.shiftKey || event.defaultPrevented) return;
      event.preventDefault();
      const caret = titleField.selectionStart ?? titleField.value.length;
      const tail = titleField.value.slice(caret);
      if (tail) { titleField.value = titleField.value.slice(0, caret); bodyField.value = tail + (bodyField.value ? "\n" + bodyField.value : ""); onChange(); }
      bodyField.focus();
      try { bodyField.setSelectionRange(0, 0); } catch { /* not a text field */ }
    });
    bodyField.addEventListener("keydown", (event) => {
      if (event.key !== "Backspace" || bodyField.selectionStart !== 0 || bodyField.selectionEnd !== 0) return;
      event.preventDefault();
      const caret = titleField.value.length;
      const [first, ...rest] = bodyField.value.split("\n");
      titleField.value += first;
      bodyField.value = rest.join("\n");
      onChange();
      titleField.focus();
      try { titleField.setSelectionRange(caret, caret); } catch { /* not a text field */ }
    });
  }
  function bindComposer(root) {
    const box = $(root, "#noteQuick"), title = $(root, "#noteQuickTitle"), body = $(root, "#noteQuickText"), list = $(root, "#noteQuickAc");
    title.value = draft.title;
    body.value = draft.body;
    const changed = () => {
      draft.title = title.value; draft.body = body.value;
      composer.error = "";
      saveDraft(); grow(title); grow(body); syncComposer(root);
    };
    const addLink = (ref) => { if (!draft.links.includes(ref)) draft.links.push(ref); draft.dismissed = draft.dismissed.filter((item) => item !== ref); saveDraft(); syncComposer(root); };
    const pickers = [attachPicker(title, list, addLink), attachPicker(body, list, addLink)];
    splitTitlePaste(title, body, changed);
    title.addEventListener("input", changed);
    body.addEventListener("input", changed);
    const open = () => {
      if (composer.open) return;
      composer.open = true;
      const fallback = defaultLink();
      if (fallback && !draft.links.length) draft.links.push(fallback);
      syncComposer(root);
    };
    title.addEventListener("focus", open);
    body.addEventListener("focus", open);
    box.addEventListener("click", (event) => { if (event.target === box || event.target.closest(".nt-c-body") && !event.target.closest("textarea")) { open(); title.focus(); } });
    box.addEventListener("focusout", () => setTimeout(() => {
      if (box.contains(document.activeElement) || draft.title.trim() || draft.body.trim()) return;
      composer.open = false;
      draft.links = []; draft.dismissed = [];
      syncComposer(root);
    }, 150));
    box.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) { event.preventDefault(); saveQuick(root); }
      else if (event.key === "Escape" && !pickers.some((picker) => picker.isOpen())) { event.preventDefault(); document.activeElement?.blur?.(); }
    });
    box.querySelectorAll("[data-quick-kind]").forEach((button) => button.addEventListener("click", () => { draft.kind = button.dataset.quickKind; if (draft.kind === "question") draft.today = false; saveDraft(); syncComposer(root); }));
    $(root, "#noteQuickToday").addEventListener("click", () => { draft.today = !draft.today; saveDraft(); syncComposer(root); });
    $(root, "#noteQuickAbout").addEventListener("click", (event) => {
      const remove = event.target.closest?.("[data-unlink]"), add = event.target.closest?.("[data-link]");
      if (remove) { draft.links = draft.links.filter((ref) => ref !== remove.dataset.unlink); draft.dismissed.push(remove.dataset.unlink); saveDraft(); syncComposer(root); }
      if (add) addLink(add.dataset.link);
    });
    $(root, "#noteQuickClear").addEventListener("click", () => { clearComposer(root); title.focus(); });
    $(root, "#noteQuickSave").addEventListener("click", () => saveQuick(root));
    $(root, "#noteQuickExpand").addEventListener("click", () => openNewNote({ ...draft }));
    grow(title); grow(body);
    syncComposer(root);
  }
  function clearComposer(root) {
    draft = emptyDraft();
    saveDraft();
    const title = $(root, "#noteQuickTitle"), body = $(root, "#noteQuickText");
    if (title) { title.value = ""; grow(title); }
    if (body) { body.value = ""; grow(body); }
    syncComposer(root);
  }
  function tagsFor(base, kind, today) {
    const tags = new Set(Array.isArray(base) ? base : []);
    if (kind === "question" || !today) tags.delete(ATTENTION); else tags.add(ATTENTION);
    if (kind !== "question") tags.delete(RESOLVED);
    return [...tags];
  }
  function saveQuick(root) {
    const firstLine = draft.title.trim(), body = draft.body;
    if (composer.busy || !(firstLine || body.trim()) || !canEdit()) return;
    const content = firstLine ? (body.trim() ? firstLine + "\n" + body : firstLine) : body;
    const links = draft.links.filter(Boolean);
    composer.busy = true;
    composer.requestId = "quick-note-" + (++sequence);
    syncComposer(root);
    post({ type: "createManualNote", requestId: composer.requestId, title: deriveTitle(firstLine || body), content, contentType: draft.kind,
      primary: links[0] || defaultLink() || GENERAL, related: links.slice(1), tags: tagsFor([], draft.kind, draft.today) });
  }

  // ---- The page ---------------------------------------------------------------------------
  function render() {
    const root = document.querySelector("#notes");
    if (!root) return;
    if (!root.querySelector(":scope > .nt-page")) {
      root.innerHTML = '<div class="nt-page"><div class="nt-head" id="notesHead"></div>' + composerHtml() + '<p class="nt-c-err" id="noteQuickError" role="alert" hidden></p>' +
        '<div class="nt-tools">' + toolsHtml() + '</div><div class="nt-list" id="notesList"></div></div>';
      bindPage(root);
      bindComposer(root);
    }
    const all = entries();
    $(root, "#notesHead").innerHTML = headHtml(all);
    for (const [id] of TABS) {
      const count = all.filter((entry) => inTab(entry, id)).length;
      const badge = root.querySelector('[data-notes-count="' + id + '"]');
      if (badge) badge.textContent = count ? String(count) : "";
      root.querySelector('[data-notes-tab="' + id + '"]')?.setAttribute("aria-pressed", String(tab === id));
    }
    const select = $(root, "#noteAboutFilter");
    if (select && document.activeElement !== select) select.innerHTML = aboutOptions(all.filter((entry) => inTab(entry, tab)));
    const list = all.filter((entry) => inTab(entry, tab) && matches(entry));
    $(root, "#notesList").innerHTML = groupsHtml(list);
    const error = $(root, "#noteQuickError");
    const problem = composer.error || (canEdit() ? "" : "The active context cannot hold a new note: change the context to write one.");
    error.hidden = !problem;
    error.textContent = problem;
    syncComposer(root);
    grow($(root, "#noteQuickTitle")); grow($(root, "#noteQuickText"));
  }
  function bindPage(root) {
    root.addEventListener("click", (event) => {
      const cardButton = event.target.closest?.("[data-note-id]");
      if (cardButton && root.contains(cardButton)) { openNote(cardButton.dataset.noteId); return; }
      const tabButton = event.target.closest?.("[data-notes-tab]");
      if (tabButton) { tab = tabButton.dataset.notesTab; render(); return; }
      if (event.target.closest?.("[data-notes-inbox]")) { event.preventDefault(); openInbox(); return; }
      if (event.target.closest?.("#notesGive")) {
        const ids = entries().filter(givable).map((entry) => entry.note.id);
        if (!ids.length) return;
        giving = ids; givingAt = Date.now();
        post({ type: "curateManualNotes", ids });
        render();
      }
    });
    root.addEventListener("toggle", (event) => {
      if (event.target.matches?.("[data-notes-filed]")) write(FILED_KEY, event.target.open);
    }, true);
    $(root, "#noteSearch").addEventListener("input", (event) => { search = event.target.value; render(); });
    $(root, "#noteAboutFilter").addEventListener("change", (event) => { about = event.target.value || "all"; render(); });
  }
  function receive(message) {
    if (!composer.requestId || message?.requestId !== composer.requestId) return false;
    const root = document.querySelector("#notes");
    composer.busy = false;
    composer.requestId = "";
    if (message.type === "manualNoteSaved") {
      savedId = message.id;
      composer.open = true;
      if (root) clearComposer(root);
      root?.querySelector("#noteQuickTitle")?.focus();
    } else {
      composer.error = message.error || "The note could not be saved. It is still here: try again.";
    }
    render();
    return false;
  }

  // ---- One note, in the detail window ---------------------------------------------------------
  const FAMILY = { create: ["＋", "New"], update: ["↻", "Update"], link: ["⇄", "Link"] };
  function tookHtml(entry) {
    const { review } = entry;
    if (!review.total) return "";
    const order = { open: 0, accepted: 1, rejected: 2 };
    const rows = review.items.slice().sort((left, right) => order[left.status] - order[right.status]).map((item) => {
      const family = FAMILY[item.family] ? item.family : "";
      const state = item.status === "accepted" ? '<span class="nt-s-ok">✓ Accepted</span>' : item.status === "rejected" ? '<span class="nt-s-no">✕ Refused</span>' : '<span class="nt-s-todo">To review</span>';
      return '<div class="nt-tk' + (item.status === "open" ? "" : " nt-tk-done") + '"><span class="nt-fam nt-f-' + (family || "fact") + '" title="' + esc(family ? FAMILY[family][1] : "Kept with the note") + '">' + (family ? FAMILY[family][0] : "•") + '</span>' +
        '<span><b>' + esc(item.title || "") + '</b>' + (item.what ? ' <span class="nt-quiet">· ' + esc(item.what) + '</span>' : '') + (item.meta ? '<span class="nt-m">' + esc(item.meta) + '</span>' : '') + '</span>' + state + '</div>';
    }).join("");
    return '<div class="nt-sec"><span class="nt-lbl">What the agent took from it</span><div class="nt-took">' + rows + '</div>' +
      (review.open ? '<div class="nt-row"><button type="button" class="vp-link vp-link--small" data-note-review>Review the ' + (review.open === 1 ? "one" : review.open) + ' left in the Inbox →</button><span class="nt-cap">Each one keeps the sentence of the note it comes from.</span></div>' : '') + '</div>';
  }
  function journeyHtml(entry, creating) {
    if (creating) return "";
    const { note, review, stage, why } = entry;
    const date = (iso) => { const time = Date.parse(iso || ""); return Number.isFinite(time) ? new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : ""; };
    const read = review.total > 0 || stage === "filed" || Boolean(note.curatedAt);
    const readSub = why === "reading" && stage === "waiting" ? "Reading it now"
      : why === "handed" && stage === "waiting" ? "In the chat with the agent"
        : why === "failed" && stage === "waiting" ? "It could not read it: give it again"
          : why === "changed" && stage === "waiting" ? "Changed since: give it again"
            : !read ? "When you give it to the agent"
              : [date(note.curatedAt || review.readAt), review.total ? plural(review.total, "thing to keep", "things to keep") : "nothing to keep"].filter(Boolean).join(" · ");
    const steps = [
      ["done", "Written", [date(note.createdAt), "by you"].filter(Boolean).join(" · ")],
      [read && !(stage === "waiting" && why !== "new" && why !== "handed" && why !== "reading") ? "done" : stage === "waiting" ? "now" : "later", "Read by the agent", readSub],
      [stage === "inbox" ? "now" : stage === "filed" && review.total ? "done" : "later", "You decide in the Inbox", stage === "inbox" ? (review.total - review.open) + " of " + review.total + " decided" : stage === "filed" && review.total ? "all decided" : review.total || stage === "filed" ? "nothing to decide" : "what it wants to keep"],
      [stage === "filed" ? "done" : "later", "Filed", stage === "filed" ? "the note stays as you wrote it" : "when nothing is left to decide"]
    ];
    return '<div class="nt-side-sec"><span class="nt-lbl">Where it is</span><ol class="nt-journey">' + steps.map(([kind, label, sub], index) =>
      '<li class="nt-j-' + kind + '"><span class="nt-jd">' + (kind === "done" ? "✓" : kind === "now" ? String(index + 1) : "") + '</span><span><b>' + esc(label) + '</b><span>' + esc(sub) + '</span></span></li>').join("") + '</ol></div>';
  }
  function editorHtml({ note, detail, prefix, creating, historical, canSave, seed }) {
    const entry = creating ? { note: {}, review: { items: [], total: 0, open: 0, kept: 0 }, stage: "new", why: "new", status: "active", question: seed?.kind === "question", links: [] } : entryOf({ ...detail, ...note }, reviewIndex());
    const current = creating ? {} : { ...(detail || {}), ...(note || {}) };
    const split = creating ? { body: seed?.body || "", joined: true } : splitNote(current.title, detail?.content);
    const title = creating ? seed?.title || "" : current.title || "";
    const kind = creating ? seed?.kind || "note" : current.contentType === "question" ? "question" : "note";
    const links = creating ? (seed?.links || []).filter(Boolean) : entry.links;
    const today = creating ? Boolean(seed?.today) : (current.tags || []).includes(ATTENTION);
    const waiting = !creating && entry.stage === "waiting";
    const written = relativeTime(current.createdAt), readAt = relativeTime(current.curatedAt || entry.review.readAt);
    const crumb = creating ? "New note" : [kind === "question" ? "Question" : "Note", written ? "written " + written : "", readAt ? "read by the agent " + readAt : ""].filter(Boolean).join(" · ");
    const action = creating || historical ? "" : waiting && entry.why !== "reading"
      ? '<button type="button" class="vp-button vp-button--small vp-button--secondary" id="curateManualNote" title="The agent reads it, then proposes in the Inbox what to keep">' + icon("sparkles") + ' ' + (entry.why === "failed" || entry.why === "changed" ? "Give it again" : entry.why === "handed" ? "Give it to the agent again" : "Give it to the agent") + '</button>'
      : '<button type="button" class="vp-button vp-button--small vp-button--secondary" data-note-ask title="Opens the chat with this note">' + icon("sparkles") + ' Ask the agent about it</button>';
    const banner = creating || historical ? "" : entry.why === "failed" && entry.stage === "waiting"
      ? '<div class="nt-banner nt-banner-warn">' + icon("warning-error") + '<span>The agent could not read this note. Give it again; if it fails again, ask it in the chat.</span></div>'
      : entry.stage === "waiting" && entry.why === "changed" ? '<div class="nt-banner">' + icon("edit") + '<span>You changed the note after the agent read it. Give it again so that what it learned follows your changes.</span></div>' : "";
    const statusActions = creating || historical ? "" : entry.status === "archived"
      ? '<button type="button" class="vp-link vp-link--small" id="restoreManualNote">Restore</button>'
      : (kind === "question" && entry.status === "active" ? '<button type="button" class="vp-link vp-link--small" id="resolveManualNote">Mark answered</button>' : '') +
        '<button type="button" class="vp-link vp-link--small" data-career-ref="capture:' + esc(current.id) + '">To highlight in a one-to-one</button>' +
        (entry.status !== "archived" ? '<button type="button" class="vp-link vp-link--small" id="archiveManualNote">Archive</button>' : '');
    return '<div class="nt-win" data-note-editor="' + prefix + '">' +
      '<div class="nt-win-h">' + (creating ? '<span class="nt-st nt-st-wait">' + icon("edit") + 'Not saved yet</span>' : statePill(entry)) + '<span class="nt-crumb">' + esc(crumb) + '</span><span class="nt-push nt-row">' + action + '</span></div>' +
      '<div class="nt-win-b"><div class="nt-win-main">' +
      (historical ? '<div class="nt-banner">' + icon("information") + '<span>This version is kept for history and cannot be changed.</span></div>' : "") +
      (!historical && !canSave ? '<div class="nt-banner nt-banner-warn">' + icon("warning-error") + '<span>The active context cannot hold this note. Change the context to write or move it.</span></div>' : "") +
      '<textarea id="' + prefix + 'Title" class="nt-t-in" rows="1" data-vp-native maxlength="180" placeholder="Title: the first line if you leave it empty" aria-label="Title"' + (historical ? " readonly" : "") + '>' + esc(title) + '</textarea>' +
      '<div class="nt-body"><textarea id="' + prefix + 'Content" class="nt-body-in note-body" data-vp-native maxlength="250000" placeholder="Write it as it comes. Type @ to link a product, a topic, a person…" aria-label="Your note"' + (historical ? " readonly" : "") + '>' + esc(split.body) + '</textarea>' +
      '<div class="nt-ac" data-note-ac role="listbox" aria-label="Link to" hidden></div></div>' +
      tookHtml(entry) + banner +
      '<div class="nt-save-row"><button type="button" class="vp-button vp-button--small vp-button--tertiary" id="cancelManualNote">' + (creating ? "Cancel" : "Close") + '</button>' +
      (historical ? "" : '<button type="button" class="vp-button vp-button--small" id="saveManualNote"' + (canSave ? "" : " disabled") + '>' + (creating ? "Save note" : "Save changes") + '</button>') + '</div>' +
      '</div><aside class="nt-win-side">' +
      '<div class="nt-side-sec"><span class="nt-lbl">About</span><div class="nt-ents" data-note-links></div>' +
      (historical ? "" : '<div class="nt-linker" data-detail-transient><label class="nt-search">' + icon("search") + '<input type="search" data-vp-native data-note-link-search placeholder="Link to your work…" aria-label="Link to your work"></label><div class="nt-ac" data-note-link-ac role="listbox" aria-label="Link to" hidden></div></div>') +
      '<input type="hidden" id="' + prefix + 'Links" value="' + esc(JSON.stringify(links)) + '"></div>' +
      '<div class="nt-side-sec"><span class="nt-lbl">Kind</span><span class="nt-seg" role="group" aria-label="Kind"><button type="button" data-vp="1" data-note-kind="note" aria-pressed="' + (kind === "note") + '"' + (historical ? " disabled" : "") + '>' + icon("edit") + 'Note</button><button type="button" data-vp="1" data-note-kind="question" aria-pressed="' + (kind === "question") + '"' + (historical ? " disabled" : "") + '>' + icon("question") + 'Question</button></span>' +
      '<input type="hidden" id="' + prefix + 'Type" value="' + kind + '">' +
      '<span class="nt-tog" data-note-today-wrap' + (kind === "question" ? " hidden" : "") + '><button type="button" class="vp-toggle vp-toggle--small" role="switch" aria-checked="' + today + '"' + (today ? " data-checked" : "") + ' data-note-today aria-label="Show in Today"' + (historical ? " disabled" : "") + '></button><span>Show in Today</span></span>' +
      '<input type="checkbox" id="' + prefix + 'Attention" data-vp-native hidden' + (today && kind !== "question" ? " checked" : "") + '>' +
      '<span class="nt-c-hint" data-note-q-hint' + (kind === "question" ? "" : " hidden") + '>A question stays in Today until it is answered.</span></div>' +
      journeyHtml(entry, creating) +
      (statusActions ? '<div class="nt-side-acts">' + statusActions + '</div>' : '') +
      '</aside></div></div>';
  }
  function bindEditor({ root, note, prefix, creating, save, cancel }) {
    const title = $(root, "#" + prefix + "Title"), body = $(root, "#" + prefix + "Content");
    const linksInput = $(root, "#" + prefix + "Links"), typeInput = $(root, "#" + prefix + "Type"), attention = $(root, "#" + prefix + "Attention");
    if (!title || !body) return;
    const split = creating ? { joined: true } : splitNote(note?.title, note?.content);
    const changed = (field) => field.dispatchEvent(new Event("change", { bubbles: true }));
    const links = () => { try { return JSON.parse(linksInput.value || "[]"); } catch { return []; } };
    const drawLinks = () => {
      const host = $(root, "[data-note-links]");
      const current = links();
      host.innerHTML = current.length ? current.map((ref) => pill(ref, !title.readOnly)).join("") : '<span class="nt-ent nt-ent-agent">' + icon("sparkles") + 'Not linked · the agent will find it</span>';
    };
    const setLinks = (next) => { linksInput.value = JSON.stringify([...new Set(next)]); changed(linksInput); drawLinks(); };
    const addLink = (ref) => setLinks([...links(), ref]);
    $(root, "[data-note-links]").addEventListener("click", (event) => {
      const remove = event.target.closest?.("[data-unlink]");
      if (remove) setLinks(links().filter((ref) => ref !== remove.dataset.unlink));
    });
    drawLinks();
    if (!title.readOnly) {
      const list = $(root, "[data-note-ac]");
      attachPicker(title, list, addLink);
      attachPicker(body, list, addLink);
      splitTitlePaste(title, body, () => { grow(title); grow(body); changed(body); });
      const search = $(root, "[data-note-link-search]");
      if (search) attachPicker(search, $(root, "[data-note-link-ac]"), addLink, true);
    }
    title.addEventListener("input", () => grow(title));
    body.addEventListener("input", () => grow(body));
    const setKind = (kind) => {
      typeInput.value = kind; changed(typeInput);
      root.querySelectorAll("[data-note-kind]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.noteKind === kind)));
      $(root, "[data-note-today-wrap]").hidden = kind === "question";
      $(root, "[data-note-q-hint]").hidden = kind !== "question";
      if (kind === "question" && attention.checked) { attention.checked = false; changed(attention); syncToday(); }
    };
    const syncToday = () => { const toggle = $(root, "[data-note-today]"); toggle.setAttribute("aria-checked", String(attention.checked)); toggle.toggleAttribute("data-checked", attention.checked); };
    root.querySelectorAll("[data-note-kind]").forEach((button) => button.addEventListener("click", () => setKind(button.dataset.noteKind)));
    $(root, "[data-note-today]")?.addEventListener("click", () => { attention.checked = !attention.checked; changed(attention); syncToday(); });
    root.querySelector("[data-note-editor]").addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) { event.preventDefault(); $(root, "#saveManualNote")?.click(); }
    });
    $(root, "#cancelManualNote")?.addEventListener("click", cancel);
    $(root, "#saveManualNote")?.addEventListener("click", () => {
      const name = title.value.trim();
      const content = joinNote(name, body.value, split);
      if (!content.trim()) { (name ? body : title).focus(); return; }
      const contentType = typeInput.value === "question" ? "question" : "note";
      const current = links();
      const originalLinks = creating ? [] : linksOf(note);
      save({
        type: creating ? "createManualNote" : "updateManualNote",
        id: note?.id,
        expectedUpdatedAt: note?.updatedAt,
        originalPrimary: note ? note.primaryEntityKind + ":" + note.primaryEntityId : undefined,
        originalRelated: creating ? undefined : originalLinks.filter((ref) => ref !== (note.primaryEntityKind + ":" + note.primaryEntityId)),
        title: name || deriveTitle(body.value),
        content,
        contentType,
        primary: current[0] || (creating ? defaultLink() : "") || GENERAL,
        related: current.slice(1),
        tags: tagsFor(note?.tags, contentType, attention.checked)
      });
    });
    $(root, "#curateManualNote")?.addEventListener("click", () => post({ type: "curateManualNote", id: note.id }));
    $(root, "#resolveManualNote")?.addEventListener("click", () => post({ type: "resolveManualNote", id: note.id, primary: note.primaryEntityKind + ":" + note.primaryEntityId }));
    $(root, "#archiveManualNote")?.addEventListener("click", () => post({ type: "archiveManualNote", id: note.id, primary: note.primaryEntityKind + ":" + note.primaryEntityId }));
    $(root, "#restoreManualNote")?.addEventListener("click", () => post({ type: "restoreManualNote", id: note.id, primary: note.primaryEntityKind + ":" + note.primaryEntityId }));
    $(root, "[data-note-review]")?.addEventListener("click", () => openInbox(note.id));
    $(root, "[data-note-ask]")?.addEventListener("click", () => post({ type: "askAgentText", requestId: "note-ask-" + (++sequence), skill: "memory",
      text: "About my OneAgent note “" + (note.title || "Untitled note") + "” (capture " + note.id + "): read it with oneagent_read_note, tell me what is still open in it and what I should do next." }));
    requestAnimationFrameSafe(() => { grow(title); grow(body); });
  }
  function requestAnimationFrameSafe(callback) {
    const view = document.defaultView;
    if (view && typeof view.requestAnimationFrame === "function") view.requestAnimationFrame(callback); else callback();
  }

  function clearDraft() {
    const root = document.querySelector("#notes");
    if (root?.querySelector("#noteQuick")) clearComposer(root); else { draft = emptyDraft(); saveDraft(); }
    composer.open = false;
  }

  return { render, receive, clearDraft, editorHtml, bindEditor, splitNote, joinNote, entryFor: (note) => entryOf(note, reviewIndex()) };
}

module.exports = { createNotesPage };
