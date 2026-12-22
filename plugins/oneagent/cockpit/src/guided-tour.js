// The guided tour: why each page exists and how to use it, shown on pictures of the real pages taken from an
// example memory with fictitious data (media/tour, made by scripts/tour/capture.mjs). A large pop-up: the
// picture on top, the part in question clear and the rest softly dimmed, what it is about below. Each page
// starts with the whole window, its menu icon lit, then goes inside to its parts.
// It runs in the webview, serialised with Function#toString: it uses nothing from outside.
function createGuidedTour(spec) {
  const doc = spec.document;
  const esc = spec.esc;
  const CHAPTERS = ["Get started", "Give context", "Decide in the Inbox", "Work on your topics", "Everyday helpers", "Your memory and settings"];
  // The first moment of a page shows the whole window, the page and its menu icon lit; the next ones go inside.
  const whole = (shot, label, text, marks) => ({ shot, marks: marks || ["menu", "page"], label, text, whole: true });
  const part = (shot, mark, label, text) => ({ shot, marks: [mark], label, text, whole: false });
  const STOPS = [
    { chapter: 0, short: "Chat or interface", page: "product:list",
      title: "The chat or the interface: your choice",
      why: "Either you use the chat, or you use the interface of the plugin: both work on the same memory. What you do in the interface, you can also ask the agent in the chat, and the other way round.",
      moments: [
        whole("chat", "The chat", "Ask in your own words: “Read this document”, “What should I work on next?”, “Prepare my one-to-one with Tom”. The agent works in your memory and says what it did.", ["chat"]),
        whole("chat", "The interface", "See everything at a glance, sort it and decide. The menu on the left opens each page; the pages show what the agent did and wait for your OK.", ["interface"]),
        part("chat", "next", "Buttons that ask the agent", "A button marked ✦ writes the request for you and sends it to the chat: here, What should I work on next?")] },
    { chapter: 1, short: "Ingest information", page: "inbox",
      title: "Give the agent context",
      why: "The agent is only as relevant as what it knows. Start with your professional context: product documentation, product visions, roadmaps, org charts, meeting notes.",
      moments: [
        whole("inbox", "The Inbox", "The Inbox, lit in the menu on the left, is where you give the agent context, and where what it found waits for your decision."),
        part("inbox", "button", "Ingest information", "At the top of the Inbox, Ingest information opens a panel to give the agent something to read. You can also simply ask in the chat: “Read this document”."),
        part("ingest", "where", "From your tools", "Choose what it is about, since when, and where the agent looks: your meetings, mail, chats and Drive."),
        part("ingest", "plugin", "Google sources", "Meetings, mail, chat and Drive come from Google: the agent needs the Decathlon SDLC plugin in Copilot."),
        part("ingest", "doc", "A document you have", "Import a file, or paste a text or a link: a product vision, an org chart, a spec. The agent reads it with the sources you ticked, or alone."),
        part("ingest", "send", "Send to the agent", "The agent reads in the chat. What it found waits in your Inbox: nothing enters your memory yet.")] },
    { chapter: 2, short: "The Inbox", page: "inbox",
      title: "The agent proposes, you decide",
      why: "Nothing enters your memory without you. From each document, the agent proposes the topics you work on, new or changed, and what it learned: facts, figures, insights, decisions, tasks, risks, questions, people and the links between them.",
      moments: [
        whole("inbox", "Documents and proposals", "Click a document on the left: on the right, everything the agent proposes from it."),
        part("inbox", "list", "Your documents", "The documents the agent read, newest first, each with what it brought. To decide shows those still waiting for you; All documents keeps every one."),
        part("inbox", "topics", "A topic first", "Did the agent find a subject you work on? It shows first: a new topic, or a change to one of yours. If it found none, nothing shows here."),
        part("inbox", "decide", "How you validate it", "Right there, without leaving the document: Create the topic, and it becomes one of yours; Refuse it, and it stays in the document only. For a change to one of your topics, Update applies it, and Correct lets you change or leave out each change first."),
        part("proposal", "proposal", "Correct it first", "Correct asks how, as on every card of the Inbox: tell the agent what is wrong, and it reads the document again; or Edit myself, which unfolds the topic in its card: change the title, the product, the planning, the problem or the solution in place, or say it is a topic you already have. Then create it."),
        part("inbox", "learned", "Then what it learned", "Below, everything else, one proposal at a time, each with its kind: here a link between a person and a product, a task, an insight."),
        part("inbox", "quote", "Check it", "Each proposal shows the exact sentence it comes from. Is it true? Is it linked to the right product, topic or person?"),
        part("inbox", "act", "Accept, correct or refuse", "Accepted, it enters your memory with its source. Refused, it stays in its document only. Once you have checked, Accept the rest does the others."),
        part("correct", "fix", "Correct it", "Correct offers two ways: tell the agent what is wrong and it rewrites the proposal from the document, and remembers it for the next ones; or edit it yourself for a quick fix.")] },
    { chapter: 3, short: "All topics", page: "product:list",
      title: "Topics: what you work on",
      why: "A topic is a subject you carry: a problem to solve, a request, an idea, a promise. Topics are what you prioritise and move forward, and every other page follows them.",
      moments: [
        whole("topics", "All topics", "Product, lit in the menu, gathers your topics. All topics lists them in roadmap order, each with where it is: step, quarter, priority, impact, effort and deadline."),
        part("topics", "tools", "Filters", "Filter on any field of a topic: quarter, deadline, priority, product, goal, who asked, a bug… The same filters on every page. Search, and group the list by product or quarter."),
        part("topics", "next", "Ask the agent", "What should I work on next? asks the agent to read the same list and tell you what to take first, and why.")] },
    { chapter: 3, short: "A topic", page: "product:list",
      title: "A topic, built with the agent",
      why: "The agent creates topics from your documents, or you create one with New topic. Then you complete it together.",
      moments: [
        whole("topic", "The topic page", "Click a topic to open its page: where it is at the top, what it is about in the middle, its planning and what is good to know on the side."),
        part("topic", "problem", "The problem", "Who has it and why it matters. The agent proposes what your documents say; you write or correct it in place."),
        part("topic", "solution", "The solution", "How you plan to solve it, in a few lines: what you will build or change."),
        part("topic", "planning", "Priority and planning", "Priority, quarter, deadline, impact and effort. They decide where the topic shows on the Roadmap, the Matrix and Today."),
        part("topic", "know", "Good to know", "Who asked, who it was promised to, who you are waiting on, a bug."),
        part("topic", "ask", "Ask the agent", "The agent can fill these for you: it reads the topic, your documents and everything linked to it, and completes the problem, the solution and the planning.")] },
    { chapter: 3, short: "Roadmap and Matrix", page: "product:roadmap",
      title: "Prioritise and plan",
      why: "The same topics, seen to decide what comes first and when.",
      moments: [
        whole("roadmap", "Roadmap", "Topics by quarter and priority. Drag a topic to another quarter or level."),
        part("matrix", "board", "Matrix", "Impact against effort. Top left, quick wins: much impact for little effort. Top right, big bets: much impact, much effort. Bottom right, time sinks. Drag a topic to change both.")] },
    { chapter: 4, short: "Notes", page: "notes",
      title: "Notes: your brain dump",
      why: "An idea, a worry, something heard in a corridor: get it out of your head in one line, without choosing where it goes.",
      moments: [
        whole("notes", "The Notes page", "Notes, lit in the menu: what you write down, newest first, notes and questions together."),
        part("notes", "quick", "Write it as it comes", "One line is enough. No form, nothing else to fill in."),
        part("notes", "question", "A question", "A question you need answered stays a question until it has its answer."),
        part("notes", "give", "Give your notes to the agent", "When you want, the agent files each note: a task, a topic, a fact for your memory or an answer. What it files waits in the Inbox.")] },
    { chapter: 4, short: "Tasks", page: "tasks",
      title: "Tasks: everything to do, in one place",
      why: "What you have to do, from every topic, meeting and document, gathered instead of scattered.",
      moments: [
        whole("tasks", "The Tasks page", "Tasks, lit in the menu: by due date, overdue, today, this week, later. Tick a task when it is done."),
        part("tasks", "card", "Created for you", "The agent creates tasks from what was agreed in a meeting or a document, each linked to its topic or person.")] },
    { chapter: 4, short: "My mission", page: "career",
      title: "My mission: what matters to you",
      why: "Your objectives for the year, including those not tied to a product: coaching someone, a skill to build, a team goal. The agent knows what counts for you: it weighs its suggestions with it and prepares your one-to-ones from it.",
      moments: [
        whole("mission", "The My mission page", "My mission, lit in the menu: your objectives for the year, your one-to-ones and your annual review."),
        part("mission", "goal", "Your objectives", "Each one with why it matters and its key results."),
        part("mission", "work", "Your topics serve them", "Link a topic to an objective: what you deliver counts as an achievement, without rewriting it at review time."),
        part("mission", "tabs", "One-to-ones and annual review", "Prepare each one-to-one and your annual review from all of it.")] },
    { chapter: 5, short: "Your memory", page: "map",
      title: "Your memory",
      why: "First of all the agent's tool: everything it knows, linked. Useful to you too: find something, see who works on what.",
      moments: [
        whole("memory", "The graph", "Memory, lit in the menu: products, topics, people and how they are linked. One level at a time: double-click to go inside."),
        part("memory", "search", "Search", "Find anything by name, or combine kinds and tags."),
        part("memory", "agent", "What the agent sees", "Everything by default. Click here to limit it to a product and what is around it; looking at your memory never changes it."),
        part("table", "list", "The table", "The same memory as a list: filter it, sort it, open an entity to see everything linked to it.")] },
    { chapter: 5, short: "Settings", page: "settings",
      title: "Settings",
      why: "Who you are, your products and their specs, and how your memory is kept.",
      moments: [
        whole("settings", "The Settings page", "Settings, lit in the menu: who you are, your products, the backup and what the agent sees."),
        part("settings", "you", "You and your products", "Who you are and the products you carry. The agent uses them to put each answer in your context."),
        part("settings", "specs", "A spec repository per product", "Link each product to its spec repository: the product knowledge (briefs, PRDs, architecture) the agent reads when it works on that product. In the chat too: “Home delivery specs are in acme/home-delivery-specs”."),
        part("settings", "backup", "GitHub backup", "A private repository keeps a copy of your memory, so nothing is lost with this computer."),
        part("settings", "context", "Agent context", "What the agent sees: your whole memory, or a part you choose on the graph.")] }
  ];
  const minutes = Math.max(1, Math.round(STOPS.reduce((sum, one) => sum + one.moments.length, 0) * 12 / 60));
  const WELCOME = { title: "Welcome to OneAgent",
    why: "OneAgent gives the agent in GitHub Copilot a memory of your work: your products, topics, people, decisions and what matters to you. The agent's answers fit your context, and you see everything you manage in one place.",
    points: [`${CHAPTERS.length} parts, about ${minutes} minutes: ${CHAPTERS.join(", ")}.`, "Each one says why a page exists and how to use it. The pictures show an example memory, not yours.", "Leave whenever you want: the tour stays in Settings → General."] };
  const END_NEW = { title: "You're ready", why: "Start by giving the agent your context: one document is enough to begin.",
    points: ["Ingest information in the Inbox, or ask in the chat.", "Check and accept what it found, in the Inbox.", "Your topics then appear in Product."] };
  const END_KNOWN = { title: "That's the tour", why: "Carry on where you left off.",
    points: ["What waits on you is on Today.", "Each page has its guide in Help and guides.", "The tour stays in Settings → General, to take again."] };

  const pictures = {};
  let open = false, stop = -1, moment = 0, shownStop, returnFocus;

  // Pictures come from the host, one at a time, as data the page can show under both hosts' rules.
  function want(id) {
    if (!id || pictures[id]) return;
    pictures[id] = { loading: true };
    spec.post({ type: "tourPicture", id });
  }
  function preload() {
    for (const index of [stop, stop + 1]) for (const one of STOPS[index]?.moments || []) want(one.shot);
  }
  function received(message) {
    if (!message || !message.id) return;
    pictures[message.id] = message.error || !message.src ? { error: message.error || "Missing picture." } : { src: message.src, marks: message.marks || {}, width: message.width || 1440, height: message.height || 900 };
    const current = STOPS[stop]?.moments[moment];
    if (open && current && current.shot === message.id) render();
  }

  const union = (rects) => {
    const list = rects.filter(Boolean);
    if (!list.length) return undefined;
    const x = Math.min(...list.map((r) => r.x)), y = Math.min(...list.map((r) => r.y));
    return { x, y, w: Math.max(...list.map((r) => r.x + r.w)) - x, h: Math.max(...list.map((r) => r.y + r.h)) - y };
  };
  // Where the picture looks: the whole window, or zoomed on the part in question, enough to read it.
  function view(moment, marks) {
    const rect = union(moment.marks.map((name) => marks[name]));
    if (moment.whole || !rect) return { zoom: 1, tx: 0, ty: 0 };
    const zoom = Math.max(1, Math.min(2, 0.8 / rect.w, 0.7 / rect.h));
    let tx = 0.5 - (rect.x + rect.w / 2) * zoom, ty = 0.5 - (rect.y + rect.h / 2) * zoom;
    if (rect.w * zoom > 0.94) tx = 0.03 - rect.x * zoom;
    if (rect.h * zoom > 0.94) ty = 0.04 - rect.y * zoom;
    const clamp = (value) => Math.max(1 - zoom, Math.min(0, value));
    return { zoom, tx: clamp(tx), ty: clamp(ty) };
  }
  function picture(current) {
    const shot = pictures[current.shot];
    const ratio = shot && shot.width ? shot.width / shot.height : 1.6;
    const frame = (inside, extra) => `<div class="tg-frame${extra || ""}" style="aspect-ratio:${ratio.toFixed(4)};--ratio:${ratio.toFixed(4)}">${inside}</div>`;
    if (!shot || shot.loading) return frame(`<span class="tg-wait vp-caption">Loading the picture…</span>`, " tg-empty");
    if (shot.error) return frame(`<span class="tg-wait vp-caption">This picture could not be shown.</span>`, " tg-empty");
    const { zoom, tx, ty } = view(current, shot.marks), width = shot.width, height = shot.height, pad = 6;
    const holes = current.marks.map((name) => shot.marks[name]).filter(Boolean)
      .map((r) => `<rect x="${(r.x * width - pad).toFixed(1)}" y="${(r.y * height - pad).toFixed(1)}" width="${(r.w * width + pad * 2).toFixed(1)}" height="${(r.h * height + pad * 2).toFixed(1)}" rx="10" fill="#000"/>`).join("");
    const dim = holes ? `<svg class="tg-dim" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true"><defs><mask id="tgMask"><rect width="${width}" height="${height}" fill="#fff"/>${holes}</mask></defs><rect width="${width}" height="${height}" mask="url(#tgMask)"/></svg>` : "";
    return frame(`<div class="tg-zoom" data-shot="${esc(current.shot)}" style="transform:translate(${(tx * 100).toFixed(2)}%, ${(ty * 100).toFixed(2)}%) scale(${zoom.toFixed(3)})"><img src="${shot.src}" alt="">${dim}</div>`);
  }
  function art() {
    const steps = [["You give", "documents, notes", 54, "doc"], ["The agent", "reads, proposes", 138, "agent"], ["You decide", "in the Inbox", 222, "check"], ["You act", "topics, tasks", 306, "act"]];
    return `<svg class="tg-art-svg" viewBox="0 0 360 166" role="img" aria-label="You give documents, the agent proposes, you decide, your memory helps you act">
      <defs><marker id="tgArrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L8 4 L0 8z" class="ti-grey"/></marker></defs>
      ${steps.map(([title, sub, x, icon], index) => `<g class="ti-in" style="animation-delay:${index * 0.35}s">
        <circle cx="${x}" cy="58" r="26" class="${icon === "agent" ? "ti-brand" : "ti-box"}"/>
        ${icon === "doc" ? `<rect x="${x - 10}" y="44" width="20" height="27" rx="3" class="ti-box"/><rect x="${x - 6}" y="51" width="12" height="2" class="ti-grey"/><rect x="${x - 6}" y="56" width="12" height="2" class="ti-grey"/><rect x="${x - 6}" y="61" width="8" height="2" class="ti-brand-m"/>` : ""}
        ${icon === "agent" ? `<text x="${x}" y="64" text-anchor="middle" class="ti-tw">✦</text>` : ""}
        ${icon === "check" ? `<path d="M${x - 9} 58 l6 6 l12 -13" class="ti-brand-line"/>` : ""}
        ${icon === "act" ? `<path d="M${x} 44 l12 12 l-12 12 l-12 -12z" class="ti-topic"/>` : ""}
        <text x="${x}" y="104" text-anchor="middle" class="ti-t">${title}</text><text x="${x}" y="118" text-anchor="middle" class="ti-tq">${sub}</text></g>
        ${index < 3 ? `<path d="M${x + 30} 58 h22" class="ti-edge ti-draw" style="animation-delay:${index * 0.35 + 0.2}s" marker-end="url(#tgArrow)"/>` : ""}`).join("")}
      <path d="M306 126 C 296 146, 64 146, 54 126" class="ti-edge ti-in" stroke-dasharray="4 4" style="animation-delay:1.5s" marker-end="url(#tgArrow)"/>
      <text x="180" y="160" text-anchor="middle" class="ti-tq ti-in" style="animation-delay:1.7s">and every new document makes it richer</text></svg>`;
  }
  function dots() {
    return `<div class="tg-dots" aria-hidden="true">${CHAPTERS.map((name, chapter) => `<span class="tg-chap" title="${esc(name)}">${STOPS.map((one, index) => one.chapter === chapter ? `<span class="tg-dot${index === stop ? " tg-now" : index < stop ? " tg-done" : ""}"></span>` : "").join("")}</span>`).join("")}</div>`;
  }
  const button = (label, action, variant) => `<button type="button" class="vp-button vp-button--small${variant ? " vp-button--" + variant : ""}" data-tg="${action}">${esc(label)}</button>`;

  function render() {
    if (!open) return;
    let back = doc.querySelector(".tg-back");
    if (!back) { back = doc.createElement("div"); back.className = "tg-back"; doc.body.append(back); }
    let pop = doc.querySelector(".tg");
    if (!pop) {
      pop = doc.createElement("div"); pop.className = "tg"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-modal", "true"); pop.setAttribute("aria-label", "Guided tour");
      doc.body.append(pop);
    }
    let top = "", body, narrow = false;
    if (stop < 0) {
      top = `<div class="tg-art">${art()}</div>`;
      body = `<div class="tg-text"><div class="tg-head"><div class="tg-over vp-overline">Guided tour</div><h2 class="tg-title vp-title-m">${esc(WELCOME.title)}</h2><p class="tg-why vp-body-s">${esc(WELCOME.why)}</p></div>` +
        `<ul class="tg-points vp-body-s">${WELCOME.points.map((point) => `<li>${esc(point)}</li>`).join("")}</ul></div>` +
        `<div class="tg-foot"><span class="tg-grow vp-caption">You can leave at any time.</span>${button("Not now", "close", "tertiary")}${button("Start the tour", "next")}</div>`;
    } else if (stop >= STOPS.length) {
      const end = spec.hasDocuments?.() ? END_KNOWN : END_NEW;
      narrow = true;
      body = `<div class="tg-end"><h2 class="tg-title vp-title-m">${esc(end.title)}</h2><p class="tg-why vp-body-m">${esc(end.why)}</p><ul class="tg-points vp-body-s">${end.points.map((point) => `<li>${esc(point)}</li>`).join("")}</ul></div>` +
        `<div class="tg-foot">${button("Back", "back", "tertiary")}<span class="tg-grow"></span>` +
        (end === END_KNOWN ? button("Close", "close") : button("Close", "close", "secondary") + button("Ingest information", "ingest")) + `</div>`;
    } else {
      const here = STOPS[stop], current = here.moments[moment], next = STOPS[stop + 1], last = moment === here.moments.length - 1;
      if (shownStop !== stop) { shownStop = stop; spec.go?.(here.page); }
      preload();
      top = picture(current);
      body = `<div class="tg-text"><div class="tg-head"><div class="tg-over vp-overline">${here.chapter + 1} · ${esc(CHAPTERS[here.chapter])}</div>` +
        `<h2 class="tg-title vp-title-m">${esc(here.title)}</h2><p class="tg-why vp-body-s">${esc(here.why)}</p></div>` +
        `<div class="tg-now-box">${here.moments.length > 1 ? `<div class="tg-steps" role="group" aria-label="${esc(here.short)}">${here.moments.map((one, index) => `<button type="button" data-vp="1" class="${index === moment ? "tg-cur" : index < moment ? "tg-seen" : ""}"${index === moment ? ' aria-current="step"' : ""} data-tg="moment" data-i="${index}">${esc(one.label)}</button>`).join("")}</div>` : ""}` +
        `<b class="tg-label">${esc(current.label)}</b><p class="vp-body-m">${esc(current.text)}</p></div></div>` +
        `<div class="tg-foot">${dots()}<span class="tg-grow"></span>${button("Back", "back", "tertiary")}${button(last ? (next ? "Next: " + next.short : "Finish") : "Next", "next")}</div>`;
    }
    pop.classList.toggle("tg-narrow", narrow);
    // On the same picture, the view slides from the last part to this one, so you keep your place in the page.
    const before = pop.querySelector(".tg-zoom"), was = before && { shot: before.dataset.shot, transform: before.style.transform };
    const close = `<span class="tg-x"><button type="button" class="vp-icon-button vp-icon-button--small vp-icon-button--ghost" data-tg="close" aria-label="Close the tour" title="Close the tour">✕</button></span>`;
    pop.innerHTML = `<div class="tg-in">${top ? `<div class="tg-top">${top}</div>` : ""}<div class="tg-bottom">${close}${body}</div></div>`;
    const after = pop.querySelector(".tg-zoom");
    if (was && after && was.shot === after.dataset.shot && was.transform !== after.style.transform) {
      const target = after.style.transform;
      after.style.transition = "none"; after.style.transform = was.transform;
      void after.offsetWidth;
      after.style.transition = ""; after.style.transform = target;
    }
    const focus = pop.querySelector('[data-tg="next"]') || pop.querySelector('[data-tg="close"]');
    if (!pop.contains(doc.activeElement) || doc.activeElement === doc.body || doc.activeElement?.dataset?.tg === "next") focus?.focus({ preventScroll: true });
  }
  function step(delta) {
    if (stop < 0) { if (delta > 0) { stop = 0; moment = 0; } }
    else if (stop >= STOPS.length) { if (delta < 0) { stop = STOPS.length - 1; moment = STOPS[stop].moments.length - 1; } }
    else {
      moment += delta;
      if (moment >= STOPS[stop].moments.length) { stop += 1; moment = 0; }
      else if (moment < 0) { stop -= 1; moment = stop >= 0 ? STOPS[stop].moments.length - 1 : 0; }
    }
    render();
  }
  function start(at) {
    returnFocus = doc.activeElement;
    open = true; stop = at?.stop ?? -1; moment = at?.moment ?? 0; shownStop = undefined;
    doc.body.classList.add("tg-on");
    want(STOPS[0].moments[0].shot);
    render();
  }
  function close() {
    if (!open) return;
    open = false;
    doc.querySelectorAll(".tg, .tg-back").forEach((element) => element.remove());
    doc.body.classList.remove("tg-on");
    spec.seen?.();
    if (returnFocus && doc.contains(returnFocus)) returnFocus.focus?.({ preventScroll: true });
  }

  doc.addEventListener("click", (event) => {
    const target = event.target.closest?.("[data-tg]");
    if (!open || !target || !target.closest(".tg")) return;
    const action = target.dataset.tg;
    if (action === "next") step(1);
    else if (action === "back") step(-1);
    else if (action === "moment") { moment = Number(target.dataset.i) || 0; render(); }
    else if (action === "close") close();
    else if (action === "ingest") { close(); spec.ingest?.(); }
  });
  doc.addEventListener("keydown", (event) => {
    if (!open) return;
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
    else if (event.key === "ArrowRight" && !event.target.closest?.("input, textarea, select")) { event.preventDefault(); step(1); }
    else if (event.key === "ArrowLeft" && !event.target.closest?.("input, textarea, select")) { event.preventDefault(); step(-1); }
  }, true);

  return { open: start, close, received, isOpen: () => open, where: () => ({ stop, moment }), stops: STOPS, chapters: CHAPTERS };
}

module.exports = { createGuidedTour };
