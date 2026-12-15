const { createCareerPage } = require("./career-page.js");
const { createProductPage } = require("./product-page.js");
const { createNotesPage } = require("./notes-page.js");
const { createGraphContainment } = require("./graph-containment.js");
const { vpIcon } = require("./vitamin-icons.js");
const PRODUCT_PAGE_ICONS = Object.fromEntries(["sparkles", "arrow-left", "check-circle", "warning-error", "user", "settings", "time", "external-link", "filter", "calendar", "mail", "message", "file", "lock", "task", "text", "function-rows", "bezier-curve", "grid", "link", "check", "add"].map((name) => [name, vpIcon(name, 16)]));
const CAREER_PAGE_ICONS = Object.fromEntries(["edit", "add", "star", "trophy", "message", "sparkles", "line-chart", "close", "search", "check-circle", "arrow-right", "arrow-left", "chevron-down", "rocket", "play", "bar-chart", "history", "file-copy", "warning-error", "time", "lock", "check", "list-check", "text", "eye-off", "layers-three", "focus", "database", "more", "question", "refresh"].map((name) => [name, vpIcon(name, 16)]));
const NOTES_PAGE_ICONS = Object.fromEntries(["edit", "question", "sparkles", "expand", "information", "search", "chevron-down", "time", "check-circle", "mail", "calendar-date", "warning-error"].map((name) => [name, vpIcon(name, 16)]));
const { createTableColumns } = require("./table-columns.js");
const { createMemoryTable } = require("./memory-table.js");
const { createMemoryExplorer } = require("./memory-explorer.js");
const { createMemoryQuery } = require("./memory-query.js");
const memoryExplorerCss = ["memory-explorer.css", "table-view.css"].map(name => require("node:fs").readFileSync(require("node:path").join(__dirname, name), "utf8")).join("\n");
const { prioritiesBootstrap } = require("./priorities-view.js");
const { documentReviewBootstrap } = require("./inbox-documents.js");
const { createInboxReviewWindow } = require("./inbox-review-window.js");
const { createBoardView } = require("./board-view.js");
const { createDetailWindows } = require("./detail-windows.js");
const { vitaminPlayHead, vitaminPlayEnhancer, VITAMIN_PLAY_TOKENS } = require("./vitamin-play-ui.js");

function renderCockpitHtml(payload, assets = {}) {
  const data = JSON.stringify(payload).replace(/</g, "\\u003c");
  const nonce = assets.nonce || "";
  const graphViewerScript = assets.graphViewerScript || "";
  const csp = assets.cspSource
    ? `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${assets.cspSource} data:; style-src ${assets.cspSource} 'unsafe-inline'; font-src ${assets.cspSource} data:; script-src ${assets.cspSource} 'nonce-${escapeHtmlAttribute(nonce)}'; ${assets.connectSource ? `connect-src ${escapeHtmlAttribute(assets.connectSource)};` : ''}">`
    : "";
  const graphViewerTag = graphViewerScript
    ? `<script nonce="${escapeHtmlAttribute(nonce)}" src="${escapeHtmlAttribute(graphViewerScript)}"></script>`
    : "";
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    ${csp}
    <title>OneAgent Cockpit</title>
    ${vitaminPlayHead(assets)}
    <style>
      /* When Vitamin Play is loaded, every OneAgent rule sits in a cascade layer, so the
         unlayered Vitamin Play component styles always win, whatever their specificity. */
      ${assets.vitaminPlayCss ? "@layer oneagent {" : ""}
      /* Theming: every colour is a Vitamin Play semantic token (vitamin-play-ui.js).
         Light is wonder-light; dark adds .vp--dark-mode to <html> (wonder-dark). */
${VITAMIN_PLAY_TOKENS}
      * { box-sizing: border-box; }
      [hidden] { display: none !important; }
      html, body { width: 100%; height: 100%; margin: 0; }
      body {
        background: var(--bg);
        color: var(--text);
        overflow: hidden;
      }
      button, input, select { font: inherit; color: inherit; }
      button { cursor: pointer; }
      .app { display: grid; grid-template-columns: 58px minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); height: 100vh; }
      .rail {
        display: grid;
        grid-template-rows: 58px 1fr auto;
        border-inline-end: 1px solid var(--border);
        background: var(--rail-bg);
      }
      .logo { display: grid; place-items: center; border-bottom: 1px solid var(--border); }
      .logo-mark { width: 24px; height: 24px; position: relative; }
      .logo-mark span { position: absolute; width: 8px; height: 8px; border-radius: var(--vp-semantic-border-radius-full); background: var(--vp-semantic-color-content-brand); }
      .logo-mark span:nth-child(1) { inset-inline-start: 0; top: 8px; }
      .logo-mark span:nth-child(2) { inset-inline-start: 8px; top: 0; }
      .logo-mark span:nth-child(3) { inset-inline-start: 16px; top: 8px; }
      .logo-mark span:nth-child(4) { inset-inline-start: 8px; top: 16px; }
      .nav, .rail-foot { display: flex; flex-direction: column; align-items: center; gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-s) 0; }
      .nav button { color: var(--vp-semantic-color-content-quiet); }
      .nav button.active {
        background: var(--vp-semantic-color-active-container-alpha-brand);
        color: var(--vp-semantic-color-content-brand);
      }
      .shell { display: grid; grid-template-rows: 58px minmax(0, 1fr); min-width: 0; min-height: 0; }
      .shell:has(#agentAccessBanner:not([hidden])) { grid-template-rows: auto minmax(0, 1fr); }
      .topbar:has(#agentAccessBanner:not([hidden])) { height: auto; }
      .agent-access { grid-column: 1 / -1; order: -1; display: flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; min-width: 0; margin: 0 0 6px; padding: 6px 10px; border: 1px solid var(--warning); border-left-width: 4px; border-radius: 6px; background: color-mix(in srgb, var(--warning) 12%, transparent); font-size: 12px; line-height: 1.35; }
      .agent-access[hidden] { display: none !important; }
      .agent-access > span { flex: 1 1 220px; min-width: 0; overflow-wrap: anywhere; }
      .agent-access strong { font-weight: 600; }
      .topbar {
        display: grid;
        grid-template-columns: minmax(150px, 0.7fr) minmax(0, auto) minmax(180px, 0.55fr);
        align-items: center;
        gap: var(--vp-semantic-spacing-xs);
        padding: 0 var(--vp-semantic-spacing-m);
        border-bottom: 1px solid var(--border);
        background: var(--topbar-bg);
        position: relative;
        z-index: 20;
      }
      .brand { display: flex; min-width: 0; align-items: baseline; gap: var(--vp-semantic-spacing-xs); }
      .brand strong { font-size: var(--vp-typography-body-s-font-size); }
      .brand span { min-width: 0; overflow: hidden; color: var(--muted); font-size: var(--vp-typography-caption-font-size); text-overflow: ellipsis; white-space: nowrap; }
      .toolbar { display: flex; min-width: 0; align-items: center; gap: var(--vp-semantic-spacing-2xs); }
      .map-toolbar { overflow: visible; }
      .topbar:not(.map-active) .map-toolbar { display: none; }
      .topbar:not(.map-active) .graph-search { display: none; }
      .topbar:not(.map-active) .hidden-mode { display: none; }
      .topbar.help-active { grid-template-columns: minmax(0, 1fr); }
      .topbar.help-active .toolbar { display: none; }
      .graph-search { position: relative; flex: 1 1 auto; min-width: 120px; max-width: 260px; }
      .graph-search .vp-input-container { width: 100%; min-width: 0; }
      .graph-search-results {
        position: absolute;
        top: 38px;
        inset-inline-start: 0;
        z-index: 130;
        display: grid;
        gap: var(--vp-semantic-spacing-3xs);
        width: 380px;
        max-height: 340px;
        overflow-y: auto;
        padding: var(--vp-semantic-spacing-2xs);
        border: 1px solid var(--border-strong);
        border-radius: var(--vp-semantic-border-radius-s);
        background: var(--overlay);
        box-shadow: 0 18px 44px rgba(0,0,0,0.42);
      }
      .graph-search-results[hidden] { display: none; }
      .graph-search-empty { padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs); color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .graph-search-head { display: grid; gap: var(--vp-semantic-spacing-2xs); padding: var(--vp-semantic-spacing-xs); border-bottom: 1px solid var(--border); }
      .graph-search-criteria { display: flex; flex-wrap: wrap; gap: var(--vp-semantic-spacing-3xs); }
      .graph-search-criterion { padding: 1px var(--vp-semantic-spacing-xs); border: 1px solid var(--accent-soft-border); border-radius: var(--vp-semantic-border-radius-full); background: var(--accent-soft-bg); color: var(--text); font-size: var(--vp-typography-caption-font-size); }
      .graph-search-criterion.negate { border-color: var(--border-strong); background: var(--negative-soft-bg); }
      .graph-search-summary { display: flex; align-items: center; justify-content: space-between; gap: var(--vp-semantic-spacing-xs); color: var(--muted); }
      .graph-search-pin { height: 24px; padding: 0 var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface-2); color: var(--text); font-size: var(--vp-typography-caption-font-size); cursor: pointer; }
      .graph-search-suggestions { border-bottom: 1px solid var(--border); }
      .graph-search-hint { padding: var(--vp-semantic-spacing-xs); border-top: 1px solid var(--border); color: var(--muted); font-size: var(--vp-typography-caption-font-size); line-height: 1.6; }
      .graph-search-hint code { padding: 0 3px; border-radius: 3px; background: var(--surface-2); font-size: inherit; }
      .graph-search-row {
        display: flex;
        align-items: center;
        gap: var(--vp-semantic-spacing-xs);
        min-height: 30px;
        padding: var(--vp-semantic-spacing-3xs) var(--vp-semantic-spacing-xs);
        border: 1px solid transparent;
        border-radius: var(--vp-semantic-border-radius-main);
        background: transparent;
        color: var(--fg);
        font-size: var(--vp-typography-caption-font-size);
        text-align: start;
        cursor: pointer;
      }
      .graph-search-row:hover { border-color: var(--border); background: var(--surface-2); }
      .graph-search-row .dot { flex: none; width: 9px; height: 9px; border-radius: var(--vp-semantic-border-radius-full); }
      .graph-search-row .graph-search-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .graph-search-row small { flex: none; color: var(--dim); font-size: var(--vp-typography-caption-font-size); }
      .graph-search-row.hidden-node .graph-search-label { color: var(--muted); }
      .graph-search-reason {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        color: var(--warning, var(--vp-semantic-color-status-warning));
        font-size: var(--vp-typography-caption-font-size);
        text-align: end;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .graph-search-reveal {
        flex: none;
        height: 22px;
        padding: 0 var(--vp-semantic-spacing-xs);
        border: 1px solid var(--accent-soft-border);
        border-radius: var(--vp-semantic-border-radius-main);
        background: var(--accent-soft);
        color: var(--fg);
        font-size: var(--vp-typography-caption-font-size);
        cursor: pointer;
      }
      .hidden-mode { display: flex; flex: none; align-items: center; gap: var(--vp-semantic-spacing-3xs); padding: var(--vp-semantic-spacing-3xs) var(--vp-semantic-spacing-2xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); }
      .hidden-mode span { padding: 0 var(--vp-semantic-spacing-3xs); color: var(--dim); font-size: var(--vp-typography-caption-font-size); text-transform: uppercase; }
      .hidden-mode button { height: 24px; padding: 0 var(--vp-semantic-spacing-xs); border: 0; border-radius: var(--vp-semantic-border-radius-main); background: transparent; color: var(--muted); font-size: var(--vp-typography-caption-font-size); cursor: pointer; }
      .hidden-mode button.active { background: var(--active-bg); color: var(--active-fg); }
      .graph-visibility-chip {
        position: absolute;
        bottom: 26px;
        inset-inline-end: 178px;
        z-index: 3;
        padding: var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-s);
        border: 1px solid var(--border);
        border-radius: var(--vp-semantic-border-radius-full);
        background: var(--topbar-bg);
        color: var(--muted);
        font-size: var(--vp-typography-caption-font-size);
        cursor: pointer;
        box-shadow: none;
      }
      .graph-visibility-chip strong { color: var(--fg); }
      .graph-visibility-chip .warn { color: var(--warning, var(--vp-semantic-color-status-warning)); }
      .graph-visibility-breakdown {
        position: absolute;
        bottom: 62px;
        inset-inline-end: 178px;
        z-index: 4;
        display: grid;
        gap: var(--vp-semantic-spacing-3xs);
        min-width: 220px;
        padding: var(--vp-semantic-spacing-2xs);
        border: 1px solid var(--border-strong);
        border-radius: var(--vp-semantic-border-radius-s);
        background: var(--overlay);
        box-shadow: 0 18px 44px rgba(0,0,0,0.42);
      }
      .graph-visibility-breakdown[hidden] { display: none; }
      .visibility-cause {
        display: flex;
        justify-content: space-between;
        gap: var(--vp-semantic-spacing-s);
        min-height: 26px;
        padding: var(--vp-semantic-spacing-3xs) var(--vp-semantic-spacing-xs);
        border: 1px solid transparent;
        border-radius: var(--vp-semantic-border-radius-main);
        background: transparent;
        color: var(--muted);
        font-size: var(--vp-typography-caption-font-size);
        text-align: start;
        cursor: pointer;
      }
      .visibility-cause:hover { border-color: var(--border); background: var(--surface-2); }
      .visibility-cause strong { color: var(--fg); }
      .visibility-cause.warn strong { color: var(--warning, var(--vp-semantic-color-status-warning)); }
      .visibility-cause.none { cursor: default; }
      .node.ghost { opacity: 0.2; }
      .node.ghost:hover { opacity: 0.55; }
      .edge.ghost { opacity: 0.16; stroke-dasharray: 4 4; }
      .scope-tabs { display: flex; }
      .vp-select-container:has(> .control), .vp-input-container:has(> .control) { min-width: 104px; }
      .graph-context-menu {
        position: fixed;
        z-index: 120;
        display: grid;
        gap: var(--vp-semantic-spacing-3xs);
        width: 198px;
        padding: var(--vp-semantic-spacing-2xs);
        border: 1px solid var(--border-strong);
        border-radius: var(--vp-semantic-border-radius-s);
        background: var(--overlay);
        box-shadow: 0 18px 44px rgba(0,0,0,0.42);
      }
      .graph-context-menu[hidden] { display: none; }
      .graph-context-menu { max-height: calc(100vh - 16px); overflow: auto; }
      .graph-menu-sep { height: 1px; margin: 2px 6px; background: var(--border); }
      .graph-menu-title {
        padding: var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-2xs);
        color: var(--dim);
        font-size: var(--vp-typography-caption-font-size);
        font-weight: 800;
        overflow: hidden;
        text-overflow: ellipsis;
        text-transform: uppercase;
        white-space: nowrap;
      }
      .graph-menu-reason {
        padding: var(--vp-semantic-spacing-3xs) var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-2xs);
        color: var(--warning, var(--vp-semantic-color-status-warning));
        font-size: var(--vp-typography-caption-font-size);
      }
      .graph-menu-item {
        min-height: 30px;
        border: 1px solid transparent;
        border-radius: var(--vp-semantic-border-radius-s);
        background: transparent;
        color: var(--text);
        padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs);
        text-align: start;
      }
      .graph-menu-item:hover { border-color: var(--accent-soft-border); background: var(--accent-soft-bg); }
      .graph-menu-item[disabled] { color: var(--dim); pointer-events: none; }
      .graph-menu-item.danger { color: var(--red); }
      .graph-menu-item.danger:hover { border-color: var(--vp-semantic-color-status-negative); background: var(--vp-semantic-color-status-negative-quiet); }
      .focus-section .filter-section-body { gap: var(--vp-semantic-spacing-2xs); }
      .focus-field { display: flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); }
      .focus-field > span { min-width: 44px; color: var(--dim); font-size: var(--vp-typography-caption-font-size); text-transform: uppercase; }
      .focus-field :is(.vp-select-container, .vp-input-container) { flex: 1; min-width: 0; }
      .focus-field .focus-filter button { min-width: 0; flex: 1; }
      .relation-quick { display: flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); }
      .relation-quick > span { color: var(--dim); font-size: var(--vp-typography-caption-font-size); text-transform: uppercase; padding-inline-end: var(--vp-semantic-spacing-3xs); }
      .relation-quick button { flex: 1; height: 24px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: transparent; color: var(--muted); font: inherit; cursor: pointer; }
      .relation-quick button:hover { border-color: var(--accent-soft-border); color: var(--text); }
      .relation-quick button.active { border-color: var(--active-bg); background: var(--active-bg); color: var(--active-fg); }
      .focus-filter { display: inline-flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); padding: var(--vp-semantic-spacing-3xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--panel); }
      .focus-filter span { padding: 0 var(--vp-semantic-spacing-2xs); color: var(--dim); font-size: var(--vp-typography-caption-font-size); text-transform: uppercase; letter-spacing: 0; }
      .focus-filter button { min-width: 76px; height: 24px; border: 1px solid transparent; border-radius: var(--vp-semantic-border-radius-main); background: transparent; color: var(--muted); font: inherit; cursor: pointer; }
      .focus-filter button:hover { border-color: var(--accent-soft-border); background: var(--accent-soft-bg); color: var(--text); }
      .focus-filter button.active { border-color: var(--active-bg); background: var(--active-bg); color: var(--active-fg); }
      #graphGroupMode { min-width: 112px; width: 124px; }
      #graphLayoutMode { min-width: 118px; width: 132px; }
      .inbox-explainer { margin: var(--vp-semantic-spacing-3xs) 0 0; padding: var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-xs); border: 1px solid var(--accent-soft-border); border-radius: var(--vp-semantic-border-radius-main); background: var(--accent-soft-bg); color: var(--muted); font-size: var(--vp-typography-caption-font-size); line-height: 1.45; }
      .view-preset { display: inline-flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); }
      #graphViewPreset { min-width: 118px; max-width: 168px; }
      #graphViewPreset.dirty { border-color: var(--accent-soft-border); }
      .view-preset .view-action { min-width: 26px; width: 26px; padding: var(--vp-semantic-spacing-2xs) 0; text-align: center; }
      .operation { display: none; max-width: 260px; min-height: 28px; align-items: center; padding: 0 var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); color: var(--muted); font-size: var(--vp-typography-caption-font-size); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .operation.active { display: inline-flex; }
      .operation.running { border-color: var(--vp-semantic-color-border-brand); color: var(--blue); }
      .operation.success { border-color: var(--vp-semantic-color-status-positive); color: var(--green); }
      .operation.warning { border-color: var(--vp-semantic-color-status-warning); color: var(--yellow); }
      .operation.error { border-color: var(--vp-semantic-color-status-negative); color: var(--red); }
      .content {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr);
        min-height: 0;
      }
      .content.side-hidden { grid-template-columns: minmax(0, 1fr); }
      .stage { position: relative; overflow: hidden; min-width: 0; min-height: 0; }
      .panel { display: none; height: 100%; }
      .panel.active { display: block; }
      .graph-stage { position: relative; width: 100%; height: 100%; min-height: 100%; }
      #graphCanvas { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1; }
      #graph { position: absolute; inset: 0; z-index: 0; width: 100%; height: 100%; }
      .enhanced-graph #graph { display: none; }
      .graph-stage:not(.enhanced-graph) #graphCanvas { display: none; }
      .oneagent-graph-viewer { width: 100%; height: 100%; min-height: 100%; background: var(--graph-bg); }
      .edge { stroke: var(--edge); stroke-width: 1.4; marker-end: url(#arrow); }
      .edge.graphify { stroke: var(--edge-graphify); stroke-width: 2; }
      .edge.indirect { stroke: var(--edge-indirect); stroke-dasharray: 4 6; }
      .fold-badge circle { fill: var(--overlay); stroke: var(--border-strong); stroke-width: 1.2; }
      .fold-badge text { font-size: var(--vp-typography-caption-font-size); font-weight: 700; fill: var(--text); }
      .edge.low { stroke-dasharray: 5 6; }
      .node { cursor: pointer; }
      .node.pulse { animation: nodePulse 0.9s ease-in-out 4; }
      @keyframes nodePulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }
      .live-toast { position: fixed; inset-inline-end: 18px; bottom: 16px; z-index: 80; padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-s); border-radius: var(--vp-semantic-border-radius-full); background: var(--panel); color: var(--text); border: 1px solid var(--accent-soft-border); font-size: var(--vp-typography-caption-font-size); opacity: 0; transform: translateY(8px); transition: opacity 0.25s ease, transform 0.25s ease; pointer-events: none; }
      .live-toast.visible { opacity: 1; transform: translateY(0); }
      .node circle, .node rect, .node polygon { stroke: var(--node-stroke); stroke-width: 1.2; }
      .node.selected circle, .node.selected rect, .node.selected polygon { stroke-width: 2.5; filter: drop-shadow(0 0 18px var(--vp-semantic-color-alpha-neutral-l)); }
      .node.focus-primary circle, .node.focus-primary rect, .node.focus-primary polygon { stroke: var(--node-stroke-strong); stroke-width: 3; filter: drop-shadow(0 0 16px var(--vp-semantic-color-content-brand)); }
      .node.focus-supporting circle, .node.focus-supporting rect, .node.focus-supporting polygon { stroke: var(--vp-semantic-color-status-warning); stroke-width: 2.2; }
      .node.in-context circle, .node.in-context rect, .node.in-context polygon { stroke: var(--incontext); stroke-width: 2.6; }
      .node.dimmed { opacity: 0.18; }
      .node text { fill: var(--text); font-size: var(--vp-typography-caption-font-size); pointer-events: none; }
      .node .kind { fill: var(--muted); font-size: var(--vp-typography-caption-font-size); text-transform: uppercase; }
      .legend { display: none; }
      .graph-tools { position: absolute; inset-inline-end: 18px; bottom: 18px; z-index: 3; display: grid; grid-template-columns: repeat(3, 34px); gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--topbar-bg); box-shadow: none; }
      .graph-tools button { min-width: 34px; height: 30px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface-2); }
      .graph-tools button.active { border-color: var(--border-strong); color: var(--text); background: var(--vp-semantic-color-alpha-neutral-m); }
      .graph-filter-panel { position: absolute; inset-inline-start: 18px; top: 18px; bottom: 18px; z-index: 3; width: min(380px, calc(100% - 36px)); min-height: 0; display: flex; flex-direction: column; gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--overlay); box-shadow: none; overflow-y: auto; overscroll-behavior: contain; scrollbar-gutter: stable; }
      .graph-filter-panel.collapsed { bottom: auto; width: min(260px, calc(100% - 36px)); max-height: none; overflow: hidden; }
      .graph-filter-panel.collapsed .filter-head { cursor: pointer; }
      /* Filter drawer: opens from the Filters button, over the right of the graph. */
      .graph-filter-panel.filter-drawer { inset: 0 0 0 auto; top: 0; bottom: 0; width: min(400px, 100%); max-height: none; z-index: 6; display: flex; flex-direction: column; gap: 0; padding: 0; overflow: hidden; border: 0; border-inline-start: 1px solid var(--border); border-radius: 0; background: var(--overlay); box-shadow: -12px 0 40px rgba(0,0,0,0.18); }
      .graph-filter-panel.filter-drawer[hidden] { display: none; }
      /* Containment: where you are, one right column (the details of what you selected or
         entered, or the filters, never over the graph) and the legend. */
      .graph-stage { --graph-column: 0px; }
      .graph-stage.graph-column-open { --graph-column: min(380px, 100%); }
      .graph-stage.graph-column-open #graphCanvas { inset: 0 var(--graph-column) 0 0; width: auto; }
      .graph-stage.graph-column-open .graph-tools { inset-inline-end: calc(var(--graph-column) + 18px); }
      .graph-stage.graph-column-open .graph-visibility-chip { inset-inline-end: calc(var(--graph-column) + 178px); }
      .graph-stage.graph-column-open .graph-filter-panel.filter-drawer { width: var(--graph-column); box-shadow: none; }
      .graph-level { position: absolute; z-index: 4; top: 12px; inset-inline-start: 14px; display: flex; flex-wrap: wrap; align-items: center; gap: 2px; max-width: calc(100% - var(--graph-column) - 28px); padding: 4px 10px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-full); background: var(--overlay); color: var(--text); font-size: var(--vp-typography-caption-font-size); }
      .graph-level[hidden], .graph-side[hidden], .graph-legend[hidden] { display: none; }
      .gc-lead { font-size: 10.5px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: var(--muted); margin-inline-end: 6px; }
      .gc-crumb, .gc-link { border: 0; background: none; padding: 2px 5px; border-radius: 6px; font: inherit; color: var(--blue); cursor: pointer; text-align: start; overflow-wrap: anywhere; }
      .gc-crumb:hover, .gc-link:hover { text-decoration: underline; }
      .gc-here { font-weight: 700; padding: 2px 5px; }
      .gc-sep { color: var(--muted); }
      .graph-side { position: absolute; z-index: 5; top: 0; bottom: 0; inset-inline-end: 0; width: var(--graph-column); overflow: auto; overscroll-behavior: contain; padding: 16px 18px 22px; display: grid; align-content: start; gap: 14px; border-inline-start: 1px solid var(--border); background: var(--overlay); color: var(--text); font-size: 13px; }
      .graph-side h2 { margin: 0; font-size: 16px; line-height: 1.3; overflow-wrap: anywhere; }
      .gc-top { display: grid; gap: 6px; }
      .gc-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
      .gc-kind { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); }
      .gc-kind svg, .gc-chip svg, .gc-option svg { width: 13px; height: 13px; flex: none; }
      .gc-why { margin: 0; font-size: 12.5px; line-height: 1.45; color: var(--muted); }
      .gc-why b { color: var(--text); font-weight: 600; }
      .gc-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
      .gc-btn { display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--border); background: var(--surface); color: var(--text); border-radius: var(--vp-semantic-border-radius-full); padding: 5px 12px; font: inherit; font-size: 12.5px; cursor: pointer; }
      .gc-btn.primary { background: var(--vp-semantic-color-content-brand); border-color: transparent; color: #fff; }
      .gc-btn[aria-pressed="true"] { background: var(--vp-semantic-color-content-brand); border-color: transparent; color: #fff; }
      .gc-sec { display: grid; gap: 6px; border-top: 1px solid var(--border); padding-top: 12px; }
      .gc-sec h3 { margin: 0; display: flex; justify-content: space-between; gap: 8px; font-size: 11px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: var(--muted); }
      .gc-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; min-width: 0; font-size: 12.5px; }
      .gc-row > div { display: grid; gap: 1px; min-width: 0; }
      .gc-path { font-size: 11px; color: var(--muted); overflow-wrap: anywhere; }
      .gc-tag { font-size: 11px; color: var(--muted); }
      .gc-x { border: 0; background: none; color: var(--muted); cursor: pointer; font-size: 15px; line-height: 1; padding: 0 2px; }
      .gc-x:hover { color: var(--red); }
      .gc-x:disabled { opacity: .35; cursor: default; }
      .gc-group { display: grid; gap: 3px; }
      .gc-group > span { font-size: 11.5px; color: var(--muted); }
      .gc-names { display: flex; flex-wrap: wrap; gap: 3px 10px; }
      .gc-stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .gc-stats div { display: grid; gap: 2px; padding: 8px 10px; border: 1px solid var(--border); border-radius: 10px; }
      .gc-stats b { font-size: 18px; }
      .gc-stats span { font-size: 11.5px; color: var(--muted); }
      .gc-pick { display: grid; gap: 6px; padding: 8px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); }
      .gc-pick input { width: 100%; }
      .gc-options { display: grid; max-height: 230px; overflow: auto; }
      .gc-option { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 1px 8px; align-items: center; border: 0; background: none; padding: 6px 8px; border-radius: 8px; font: inherit; color: inherit; text-align: start; cursor: pointer; }
      .gc-option:hover { background: var(--hover); }
      .gc-option .gc-path { grid-column: 2; }
      .gc-sub { display: flex; gap: 6px; align-items: baseline; margin-top: 2px; font-size: 11.5px; font-weight: 600; color: var(--muted); }
      .gc-sub span { font-weight: 400; }
      .gc-cards { display: grid; gap: 6px; }
      .gc-card { display: grid; gap: 5px; min-width: 0; padding: 8px 10px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); }
      .gc-card:hover { border-color: var(--border-strong); }
      .gc-card-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; min-width: 0; }
      .gc-card .gc-path { padding-inline-start: 2px; }
      .gc-ent { display: inline-flex; align-items: flex-start; gap: 6px; padding: 1px 4px; font-weight: 600; color: var(--text); min-width: 0; }
      .gc-ent:hover { color: var(--blue); background: var(--hover); }
      .gc-ent svg { width: 12px; height: 12px; flex: none; margin-top: 3px; }
      .gc-rel-line { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; min-width: 0; }
      .gc-rel, .gc-pill { font: inherit; font-size: 11.5px; font-weight: 600; border-radius: var(--vp-semantic-border-radius-full); padding: 2px 8px; max-width: 170px; }
      .gc-rel { appearance: none; -webkit-appearance: none; field-sizing: content; padding-inline-end: 22px; color: var(--blue); background-color: var(--accent-soft-bg, var(--hover)); background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%238a8a8a' stroke-width='1.6'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 8px center; background-size: 9px 6px; border: 1px solid transparent; cursor: pointer; }
      .gc-rel:hover, .gc-rel:focus-visible { border-color: var(--blue); }
      .gc-rel:disabled { opacity: .55; cursor: progress; }
      .gc-pill { color: var(--muted); background: var(--hover); }
      .gc-arrow { color: var(--muted); font-size: 12px; }
      .gc-ends { display: grid; grid-template-columns: minmax(0, auto) minmax(18px, 1fr) minmax(0, auto); align-items: center; gap: 6px; }
      .gc-end { display: inline-flex; align-items: center; gap: 6px; min-width: 0; border: 1px solid var(--border); background: var(--surface); color: var(--text); border-radius: var(--vp-semantic-border-radius-full); padding: 5px 11px 5px 8px; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
      .gc-end span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .gc-end svg { width: 13px; height: 13px; flex: none; }
      .gc-end:hover { border-color: var(--blue); }
      .gc-ends-bar { height: 3px; border-radius: 3px; background: var(--vp-semantic-color-content-brand); }
      .gc-types { display: flex; flex-wrap: wrap; gap: 4px; }
      .gc-type { display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--border); background: none; color: var(--text); border-radius: var(--vp-semantic-border-radius-full); padding: 2px 9px; font: inherit; font-size: 11.5px; cursor: pointer; }
      .gc-type b { font-weight: 700; color: var(--muted); }
      .gc-type[aria-pressed="true"] { background: var(--vp-semantic-color-content-brand); border-color: transparent; color: #fff; }
      .gc-type[aria-pressed="true"] b { color: #fff; }
      .graph-legend { position: absolute; z-index: 3; bottom: 18px; inset-inline-start: 14px; max-width: calc(100% - var(--graph-column) - 360px); display: flex; flex-wrap: wrap; gap: 4px 6px; }
      .gc-chip { display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--border); background: var(--overlay); color: var(--text); border-radius: var(--vp-semantic-border-radius-full); padding: 3px 10px 3px 7px; font: inherit; font-size: 11.5px; cursor: pointer; }
      .gc-chip[aria-pressed="false"] { opacity: .45; text-decoration: line-through; }
      .gc-chip.gc-edit { color: var(--blue); padding-inline-start: 10px; }
      .gc-switch { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 12px; align-items: center; }
      .gc-switch b { font-size: 12.5px; font-weight: 600; }
      .gc-switch span { grid-column: 1; font-size: 11.5px; line-height: 1.4; color: var(--muted); }
      .gc-switch .vp-toggle { grid-column: 2; grid-row: 1 / 3; }
      .filter-containment { display: grid; gap: 10px; margin: 0 0 12px; padding: 10px 12px; border: 1px solid var(--accent-soft-border); border-radius: 10px; }
      .filter-containment > strong { font-size: 12.5px; }
      .gc-look { display: grid; gap: 5px; padding: 8px 0; border-top: 1px solid var(--border); }
      .gc-look-name { display: flex; align-items: center; gap: 7px; font-size: 12.5px; }
      .gc-look-name svg { width: 15px; height: 15px; }
      .gc-warn { margin-inline-start: auto; font-size: 11px; color: var(--vp-semantic-color-status-warning); }
      .gc-swatches { display: flex; flex-wrap: wrap; gap: 5px; }
      .gc-swatch { width: 20px; height: 20px; padding: 0; border-radius: 50%; border: 2px solid var(--overlay); background: var(--c); box-shadow: 0 0 0 1px var(--border); cursor: pointer; }
      .gc-swatch[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--vp-semantic-color-border-brand); }
      .gc-shape { width: 26px; height: 24px; display: grid; place-items: center; padding: 0; border: 1px solid var(--border); border-radius: 6px; background: var(--surface); cursor: pointer; }
      .gc-shape svg { width: 14px; height: 14px; }
      .gc-shape[aria-pressed="true"] { border-color: var(--vp-semantic-color-border-brand); box-shadow: 0 0 0 1px var(--vp-semantic-color-border-brand); }
      @media (max-width: 760px) {
        .graph-stage.graph-column-open #graphCanvas { inset: 0; width: 100%; }
        .graph-stage.graph-column-open { --graph-column: 100%; }
        .graph-legend { max-width: calc(100% - 28px); bottom: 64px; }
      }
      .filter-drawer-head { display: flex; align-items: center; gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-s) var(--vp-semantic-spacing-m); border-bottom: 1px solid var(--border); }
      .filter-drawer-head strong { flex: 1; font-size: var(--vp-typography-body-m-font-size); }
      .filter-drawer-search { flex: none; padding: var(--vp-semantic-spacing-s) var(--vp-semantic-spacing-m); border-bottom: 1px solid var(--border); }
      .filter-drawer-search .control, .filter-values-page .control { width: 100%; }
      .filter-drawer-body { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; display: grid; align-content: start; gap: var(--vp-semantic-spacing-m); padding: var(--vp-semantic-spacing-s) var(--vp-semantic-spacing-m) var(--vp-semantic-spacing-l); }
      .filter-drawer-foot { display: flex; align-items: center; gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-s) var(--vp-semantic-spacing-m); border-top: 1px solid var(--border); color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .filter-drawer-foot span { flex: 1; }
      .filter-link { border: 0; background: transparent; padding: 0; color: var(--blue); font: inherit; font-size: var(--vp-typography-caption-font-size); cursor: pointer; }
      .filter-link:hover { text-decoration: underline; }
      .filter-presets { display: flex; flex-wrap: wrap; gap: var(--vp-semantic-spacing-2xs); }
      .filter-preset { height: 28px; padding: 0 var(--vp-semantic-spacing-s); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-full); background: var(--panel); color: var(--muted); font: inherit; font-size: var(--vp-typography-caption-font-size); cursor: pointer; }
      .filter-preset.active { border-color: var(--blue); background: var(--accent-soft-bg); color: var(--blue); font-weight: 700; }
      .filter-preset-warn { display: inline-block; margin-top: var(--vp-semantic-spacing-2xs); color: var(--warning); }
      .filter-preset-help { margin: 0; padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-s); border-radius: var(--vp-semantic-border-radius-main); background: var(--accent-soft-bg); font-size: var(--vp-typography-caption-font-size); line-height: 1.5; }
      .filter-group { display: grid; gap: var(--vp-semantic-spacing-xs); }
      .filter-group-head { display: flex; justify-content: space-between; align-items: baseline; margin: 0; color: var(--muted); font-size: var(--vp-typography-caption-font-size); font-weight: 700; }
      .filter-group-links { font-weight: 400; }
      .type-chips { display: flex; flex-wrap: wrap; gap: var(--vp-semantic-spacing-2xs); }
      .type-chip { display: inline-flex; align-items: stretch; height: 30px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-full); background: var(--panel); overflow: hidden; }
      .type-chip.on { border-color: var(--blue); background: var(--accent-soft-bg); }
      .type-chip.partial { border-style: dashed; background: var(--panel); }
      .type-chip.partial small { color: var(--blue); font-weight: 700; }
      .type-chip.off .type-chip-main span { color: var(--muted); text-decoration: line-through; }
      .type-chip-main { display: inline-flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); padding: 0 var(--vp-semantic-spacing-xs) 0 var(--vp-semantic-spacing-s); border: 0; background: transparent; color: var(--text); font: inherit; font-size: var(--vp-typography-caption-font-size); cursor: pointer; }
      .type-chip-main small { color: var(--muted); }
      .type-chip-more { padding: 0 var(--vp-semantic-spacing-xs); border: 0; border-inline-start: 1px solid var(--border); background: transparent; color: var(--blue); font: inherit; font-weight: 700; cursor: pointer; }
      .type-chip-more:hover, .type-chip-main:hover { background: var(--hover); }
      .type-chip mark, .filter-group-head mark, .filter-value-row mark { background: var(--warning-soft-bg); color: inherit; border-radius: 2px; }
      .filter-open-values { justify-self: start; border: 0; background: transparent; padding: 0; color: var(--blue); font: inherit; font-size: var(--vp-typography-caption-font-size); font-weight: 600; cursor: pointer; }
      .filter-values-page { display: grid; gap: var(--vp-semantic-spacing-s); }
      .filter-back { justify-self: start; border: 0; background: transparent; padding: 0; color: var(--blue); font: inherit; font-weight: 600; cursor: pointer; }
      .filter-values-title { display: flex; align-items: center; gap: var(--vp-semantic-spacing-xs); margin: 0; font-weight: 700; font-size: var(--vp-typography-body-m-font-size); }
      .filter-values-title small { color: var(--muted); font-weight: 400; font-size: var(--vp-typography-caption-font-size); }
      .filter-bulk { display: flex; flex-wrap: wrap; gap: var(--vp-semantic-spacing-s); }
      .filter-values-list { display: grid; gap: 2px; }
      .filter-value-row { display: flex; align-items: center; gap: var(--vp-semantic-spacing-xs); min-height: 30px; padding: 0 var(--vp-semantic-spacing-2xs); border-radius: var(--vp-semantic-border-radius-main); font-size: var(--vp-typography-caption-font-size); cursor: pointer; }
      .filter-value-row:hover { background: var(--hover); }
      .filter-value-row > span:last-child { min-width: 0; overflow-wrap: anywhere; }
      .filter-value-kind { display: inline-flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); min-width: 110px; color: var(--muted); }
      .filter-empty { margin: 0; color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .filter-adv { border-top: 1px solid var(--border); padding-top: var(--vp-semantic-spacing-s); }
      .filter-adv > summary { cursor: pointer; font-weight: 600; font-size: var(--vp-typography-caption-font-size); }
      .filter-adv > summary small { color: var(--muted); font-weight: 400; margin-inline-start: var(--vp-semantic-spacing-2xs); }
      .filter-adv[open] > summary { margin-bottom: var(--vp-semantic-spacing-s); }
      .graph-context-panel {
        position: absolute;
        top: 18px;
        inset-inline-end: 18px;
        z-index: 12;
        display: flex;
        flex-direction: column;
        width: min(390px, calc(100% - 36px));
        max-height: calc(100% - 110px);
        overflow: hidden;
        border: 1px solid var(--border-strong);
        border-radius: var(--vp-semantic-border-radius-main);
        background: var(--overlay);
        box-shadow: none;
      }
      .graph-context-panel[hidden] { display: none; }
      .graph-context-panel-head { display: flex; align-items: center; justify-content: space-between; gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-s); border-bottom: 1px solid var(--border); background: var(--surface); }
      .graph-context-panel-title { display: grid; min-width: 0; gap: var(--vp-semantic-spacing-3xs); }
      .graph-context-panel-title strong { overflow: hidden; font-size: var(--vp-typography-caption-font-size); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
      .graph-context-panel-title small { overflow: hidden; color: var(--muted); font-size: var(--vp-typography-caption-font-size); text-overflow: ellipsis; white-space: nowrap; }
      .graph-context-panel-head-actions { display: flex; flex: none; align-items: center; gap: var(--vp-semantic-spacing-2xs); }
      .context-status { min-height: 22px; padding: var(--vp-semantic-spacing-3xs) var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-full); color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .context-status.active { border-color: var(--vp-semantic-color-status-positive); color: var(--green); }
      .context-status.draft { border-color: var(--vp-semantic-color-status-warning); color: var(--yellow); }
      .graph-context-close { width: 24px; height: 24px; border: 0; border-radius: var(--vp-semantic-border-radius-main); background: transparent; color: var(--muted); }
      .graph-context-close:hover { background: var(--hover); color: var(--text); }
      .graph-context-panel-body { min-height: 0; overflow-y: auto; padding: var(--vp-semantic-spacing-s); overscroll-behavior: contain; }
      .context-panel-section { display: grid; gap: var(--vp-semantic-spacing-xs); }
      .context-panel-section + .context-panel-section { margin-top: var(--vp-semantic-spacing-s); padding-top: var(--vp-semantic-spacing-s); border-top: 1px solid var(--border); }
      .context-panel-section-head { display: flex; align-items: baseline; justify-content: space-between; gap: var(--vp-semantic-spacing-xs); }
      .context-panel-section-head strong { font-size: var(--vp-typography-caption-font-size); }
      .context-panel-section-head small { color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .context-panel-metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(70px, 1fr)); gap: var(--vp-semantic-spacing-2xs); }
      .context-panel-metric { min-width: 0; padding: var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); }
      .context-panel-metric span { display: block; overflow: hidden; color: var(--dim); font-size: var(--vp-typography-caption-font-size); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
      .context-panel-metric strong { display: block; margin-top: var(--vp-semantic-spacing-3xs); overflow: hidden; font-size: var(--vp-typography-caption-font-size); text-overflow: ellipsis; white-space: nowrap; }
      .context-panel-tabs { display: grid; grid-template-columns: repeat(2, 1fr); gap: var(--vp-semantic-spacing-2xs); }
      .context-panel-tabs button { height: 28px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: transparent; color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .context-panel-tabs button.active { border-color: var(--active-bg); background: var(--active-bg); color: var(--active-fg); }
      .context-panel-row { display: grid; grid-template-columns: 1fr 1fr; gap: var(--vp-semantic-spacing-xs); }
      .context-panel-field { display: grid; min-width: 0; gap: var(--vp-semantic-spacing-2xs); color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .context-panel-field input, .context-panel-field select, .context-pack-objective { width: 100%; min-width: 0; height: 30px; padding: 0 var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface-2); color: var(--text); }
      .context-pack-objective { height: 58px; padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs); resize: vertical; line-height: 1.35; }
      .context-panel-actions { display: flex; justify-content: flex-end; gap: var(--vp-semantic-spacing-xs); }
      .context-panel-actions button { min-height: 30px; padding: 0 var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface-2); color: var(--text); font-size: var(--vp-typography-caption-font-size); }
      .context-panel-actions button[disabled] { opacity: 0.45; cursor: default; }
      .context-role-list { display: grid; gap: var(--vp-semantic-spacing-2xs); max-height: 152px; overflow-y: auto; }
      .context-role-row { display: grid; grid-template-columns: minmax(0,1fr) 88px 22px; gap: var(--vp-semantic-spacing-2xs); align-items: center; min-height: 30px; padding: var(--vp-semantic-spacing-2xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); }
      .context-role-row.proposed { border-color: var(--vp-semantic-color-status-warning); background: var(--vp-semantic-color-status-warning-quiet); }
      .context-role-main { display: grid; min-width: 0; gap: var(--vp-semantic-spacing-3xs); }
      .context-role-main span { overflow: hidden; font-size: var(--vp-typography-caption-font-size); text-overflow: ellipsis; white-space: nowrap; }
      .context-role-main small { overflow: hidden; color: var(--muted); font-size: var(--vp-typography-caption-font-size); line-height: 1.25; text-overflow: ellipsis; white-space: nowrap; }
      .context-role-row select { min-width: 0; height: 23px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface-2); font-size: var(--vp-typography-caption-font-size); }
      .context-role-row button { width: 22px; height: 22px; border: 0; background: transparent; color: var(--muted); }
      .context-advanced { border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); }
      .context-advanced summary { padding: var(--vp-semantic-spacing-xs); color: var(--muted); font-size: var(--vp-typography-caption-font-size); cursor: pointer; }
      .context-advanced-body { display: grid; gap: var(--vp-semantic-spacing-xs); padding: 0 var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs); }
      .context-pack-summary { padding: var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); color: var(--muted); font-size: var(--vp-typography-caption-font-size); line-height: 1.45; }
      .context-pack-summary strong { color: var(--text); }
      .context-pack-summary.warning { border-color: var(--vp-semantic-color-status-warning); color: var(--yellow); }
      .context-pack-history { display: grid; gap: var(--vp-semantic-spacing-2xs); }
      .context-pack-history button { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: var(--vp-semantic-spacing-xs); align-items: center; min-height: 32px; padding: var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); color: var(--muted); text-align: start; }
      .context-pack-history button:hover, .context-pack-history button.active { border-color: var(--accent-soft-border); background: var(--accent-soft-bg); color: var(--text); }
      .context-pack-history button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .context-pack-history button small { font-size: var(--vp-typography-caption-font-size); }
      .context-pack-entry { margin-top: var(--vp-semantic-spacing-2xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); }
      .context-pack-entry summary { padding: var(--vp-semantic-spacing-xs); font-size: var(--vp-typography-caption-font-size); cursor: pointer; }
      .context-pack-entry-body { padding: 0 var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs); color: var(--muted); font-size: var(--vp-typography-caption-font-size); line-height: 1.45; white-space: pre-wrap; word-break: break-word; }
      @media (max-width: 900px) {
        .graph-context-panel { inset-inline-end: 10px; top: 10px; width: min(350px, calc(100% - 20px)); max-height: calc(100% - 90px); }
      }
      .filter-head, .filter-actions, .filter-row { display: flex; align-items: center; gap: var(--vp-semantic-spacing-xs); }
      .filter-head { justify-content: space-between; }
      .filter-head-actions { display: flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); }
      .filter-head strong { font-size: var(--vp-typography-caption-font-size); text-transform: uppercase; color: var(--muted); }
      .filter-head span { color: var(--dim); font-size: var(--vp-typography-caption-font-size); }
      .filter-toggle-caret { min-width: 28px; height: 28px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); color: var(--muted); }
      .filter-toggle-caret:hover { border-color: var(--border-strong); color: var(--text); }
      .filter-sections { display: grid; flex: 0 0 auto; gap: var(--vp-semantic-spacing-xs); min-height: 0; padding-inline-end: var(--vp-semantic-spacing-3xs); }
      .filter-section { border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); overflow: hidden; }
      .filter-section.off { opacity: 0.58; }
      .filter-section.empty { opacity: 0.45; }
      .filter-section-head { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--vp-semantic-spacing-2xs); min-height: 34px; padding: var(--vp-semantic-spacing-2xs); cursor: pointer; }
      .filter-section-head:hover { background: var(--surface); }
      .filter-section-toggle { min-width: 0; height: 28px; display: flex; align-items: center; gap: var(--vp-semantic-spacing-xs); border: 0; border-radius: var(--vp-semantic-border-radius-main); background: transparent; color: var(--text); text-align: start; }
      .filter-section-toggle:hover { background: var(--surface-2); }
      .filter-section-title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--vp-typography-caption-font-size); font-weight: 700; text-transform: capitalize; }
      .filter-section-count { padding: var(--vp-semantic-spacing-4xs) var(--vp-semantic-spacing-2xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-full); color: var(--muted); font-size: var(--vp-typography-caption-font-size); line-height: 16px; }
      .filter-section-caret { color: var(--dim); font-size: var(--vp-typography-caption-font-size); }
      .filter-section-body { display: grid; gap: var(--vp-semantic-spacing-xs); min-height: 0; padding: 0 var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs); }
      .filter-section-state { height: 26px; padding: 0 var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .filter-section-state:hover { border-color: var(--border-strong); color: var(--text); }
      .filter-actions { flex-wrap: wrap; }
      .filter-action { min-height: 28px; padding: 0 var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .filter-action:hover { border-color: var(--border-strong); color: var(--text); }
      .filter-select, .filter-search { width: 100%; min-height: 32px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--overlay); color: var(--text); color-scheme: dark; padding: 0 var(--vp-semantic-spacing-xs); }
      .filter-select option { background: var(--overlay); color: var(--text); }
      .filter-select option:checked { background: var(--select-checked-bg); color: var(--vp-semantic-color-container-neutral); }
      .filter-values { display: grid; gap: var(--vp-semantic-spacing-2xs); min-height: 0; max-height: 250px; overflow: auto; padding-inline-end: var(--vp-semantic-spacing-3xs); }
      .relation-type-box { display: grid; gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); }
      .relation-type-head { display: grid; gap: var(--vp-semantic-spacing-3xs); }
      .relation-type-head strong { color: var(--text); font-size: var(--vp-typography-caption-font-size); }
      .relation-type-head small { color: var(--dim); font-size: var(--vp-typography-caption-font-size); line-height: 1.35; }
      .relation-type-box .filter-values { max-height: 220px; }
      .filter-value { display: grid; grid-template-columns: 18px minmax(0, 1fr) auto; align-items: center; gap: var(--vp-semantic-spacing-xs); min-height: 28px; padding: var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-2xs); border: 1px solid transparent; border-radius: var(--vp-semantic-border-radius-main); color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .filter-value:hover { border-color: var(--border); background: var(--surface); color: var(--text); }
      .filter-value.select-all { border-top: 1px solid var(--border); border-radius: 0; margin-top: var(--vp-semantic-spacing-3xs); padding-top: var(--vp-semantic-spacing-xs); color: var(--text); }
      .filter-value input { width: 14px; height: 14px; accent-color: var(--blue); }
      .filter-value span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .filter-value small { color: var(--dim); font-size: var(--vp-typography-caption-font-size); }
      .relation-category-box { display: grid; gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); }
      .relation-category-head { display: grid; gap: var(--vp-semantic-spacing-3xs); }
      .relation-category-head strong { color: var(--text); font-size: var(--vp-typography-caption-font-size); }
      .relation-category-head small { color: var(--dim); font-size: var(--vp-typography-caption-font-size); line-height: 1.35; }
      .relation-category-list { display: grid; gap: var(--vp-semantic-spacing-2xs); }
      .relation-category-option { display: grid; grid-template-columns: 18px minmax(0, 1fr); align-items: start; gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-2xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--overlay); color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .relation-category-option:hover { border-color: var(--border-strong); color: var(--text); }
      .relation-category-option.active { border-color: var(--accent-soft-border); background: var(--accent-soft-bg); color: var(--text); }
      .relation-category-option input { width: 14px; height: 14px; margin-top: var(--vp-semantic-spacing-3xs); accent-color: var(--blue); }
      .relation-category-option span { display: grid; min-width: 0; gap: var(--vp-semantic-spacing-3xs); }
      .relation-category-option strong { display: inline-flex; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--vp-typography-caption-font-size); }
      .relation-category-option small { color: var(--dim); font-size: var(--vp-typography-caption-font-size); }
      .relation-category-option em { min-width: 0; overflow: hidden; color: var(--text-soft); font-size: var(--vp-typography-caption-font-size); font-style: normal; line-height: 1.35; text-overflow: ellipsis; white-space: nowrap; }
      .relation-category-empty { padding: var(--vp-semantic-spacing-xs); color: var(--dim); font-size: var(--vp-typography-caption-font-size); }
      .chip:not(.vp-sticker):not(.vp-chip) { display: inline-flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); }
      .legend-chip.disabled { opacity: 0.42; text-decoration: line-through; }
      .legend-chip:hover { border-color: var(--border-strong); color: var(--text); }
      .dot { width: 8px; height: 8px; border-radius: var(--vp-semantic-border-radius-full); }
      .list-panel { padding: var(--vp-semantic-spacing-m); overflow: auto; }
      .title-row { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--vp-semantic-spacing-m); margin-bottom: var(--vp-semantic-spacing-m); }
      .title-row h1 { margin: 0; font-size: var(--vp-typography-title-s-font-size); letter-spacing: 0; }
      .title-row p { margin: var(--vp-semantic-spacing-2xs) 0 0; color: var(--muted); font-size: var(--vp-typography-body-s-font-size); }
      .task-view-controls { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--vp-semantic-spacing-xs); }
      .task-view-controls .vp-select-container { min-width: 136px; }
      .task-entity-filter { position: relative; }
      .task-entity-filter-toggle { display: inline-flex; align-items: center; justify-content: space-between; gap: var(--vp-semantic-spacing-xs); }
      .task-entity-filter-toggle::after { content: "▾"; color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .task-entity-filter.open .task-entity-filter-toggle::after { content: "▴"; }
      .task-entity-filter-panel {
        display: none;
        position: absolute;
        z-index: 25;
        inset-inline-end: 0;
        top: calc(100% + 6px);
        width: min(320px, 78vw);
        max-height: 360px;
        overflow: auto;
        padding: var(--vp-semantic-spacing-xs);
        border: 1px solid var(--border);
        border-radius: var(--vp-semantic-border-radius-main);
        background: var(--overlay);
        box-shadow: none;
      }
      .task-entity-filter.open .task-entity-filter-panel { display: grid; gap: var(--vp-semantic-spacing-2xs); }
      .task-entity-filter-actions { display: flex; justify-content: space-between; gap: var(--vp-semantic-spacing-2xs); padding-bottom: var(--vp-semantic-spacing-2xs); border-bottom: 1px solid var(--border); }
      .task-entity-filter-actions button { min-height: 26px; padding: 0 var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface-2); color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .task-entity-filter-actions button:hover { color: var(--text); border-color: var(--border-strong); }
      .task-entity-filter-option { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--vp-semantic-spacing-xs); min-height: 30px; padding: var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-2xs); border-radius: var(--vp-semantic-border-radius-main); color: var(--text); font-size: var(--vp-typography-caption-font-size); }
      .task-entity-filter-option:hover { background: var(--hover); }
      .task-entity-filter-option span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .task-entity-filter-option small { color: var(--dim); font-size: var(--vp-typography-caption-font-size); }
      .task-entity-filter-empty { margin: var(--vp-semantic-spacing-2xs); color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .columns { display: grid; grid-template-columns: repeat(5, minmax(180px, 1fr)); gap: var(--vp-semantic-spacing-s); min-width: 960px; }
      #tasks .columns { grid-template-columns: repeat(6, minmax(180px, 1fr)); min-width: 1150px; }
      .task-groups { display: grid; gap: var(--vp-semantic-spacing-m); min-width: 960px; }
      .task-group { display: grid; gap: var(--vp-semantic-spacing-xs); }
      .task-group > h2 { display: flex; align-items: center; justify-content: space-between; margin: 0; color: var(--text); font-size: var(--vp-typography-body-s-font-size); letter-spacing: 0; }
      .task-group > h2 span { color: var(--muted); font-size: var(--vp-typography-caption-font-size); font-weight: 650; }
      .lane, .card { border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); }
      .lane h2 { display: flex; justify-content: space-between; margin: 0; padding: var(--vp-semantic-spacing-s); border-bottom: 1px solid var(--border); color: var(--muted); font-size: var(--vp-typography-caption-font-size); text-transform: uppercase; }
      .task, .proposal { margin: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-s); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--panel); }
      .task { display: grid; gap: var(--vp-semantic-spacing-xs); width: calc(100% - 20px); text-align: start; cursor: grab; touch-action: none; }
      .task:hover, .task.selected { border-color: var(--border-strong); background: var(--hover); }
      .task { user-select: none; }
      .task.dragging { opacity: .52; border-color: var(--vp-semantic-color-border-brand); cursor: grabbing; }
      .lane.drag-over { border-color: var(--vp-semantic-color-border-brand); background: var(--vp-semantic-color-alpha-brand-s); }
      .task strong, .proposal strong { display: block; margin-bottom: var(--vp-semantic-spacing-2xs); font-size: var(--vp-typography-body-s-font-size); }
      .task span, .proposal span { color: var(--muted); font-size: var(--vp-typography-caption-font-size); line-height: 1.45; }
      .task-meta { display: flex; flex-wrap: wrap; gap: var(--vp-semantic-spacing-2xs); }
      .inbox-kind { border-color: var(--accent-soft-border); color: var(--blue); background: var(--accent-soft-bg); }
      .inbox-kind.create { border-color: var(--vp-semantic-color-status-positive); color: var(--green); }
      .inbox-kind.update { border-color: var(--vp-semantic-color-status-warning); color: var(--yellow); }
      .inbox-kind.link { border-color: var(--vp-semantic-color-extended-purple); color: var(--violet); }
      .inbox-kind.attention { border-color: var(--vp-semantic-color-status-negative); color: var(--red); background: var(--vp-semantic-color-status-negative-quiet); }
      .inbox-problems { display: grid; gap: var(--vp-semantic-spacing-2xs); padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs); border: 1px solid var(--vp-semantic-color-status-negative); border-radius: var(--vp-semantic-border-radius-main); background: var(--vp-semantic-color-status-negative-quiet); }
      .inbox-problems strong { color: var(--red); font-size: var(--vp-typography-caption-font-size); }
      .inbox-problems span { color: var(--muted); font-size: var(--vp-typography-caption-font-size); line-height: 1.4; }
      .inbox-problems .repair { color: var(--dim); }
      .diag-action { justify-self: start; margin-top: var(--vp-semantic-spacing-2xs); padding: var(--vp-semantic-spacing-3xs) var(--vp-semantic-spacing-xs); font-size: var(--vp-typography-caption-font-size); }
      .proposal { display: grid; grid-template-columns: 1fr auto; gap: var(--vp-semantic-spacing-s); align-items: center; }
      .proposal.selected { border-color: var(--border-strong); background: var(--hover); }
      .proposal-actions { display: flex; flex-wrap: wrap; gap: var(--vp-semantic-spacing-xs); }
      .proposal-meta { display: flex; flex-wrap: wrap; gap: var(--vp-semantic-spacing-2xs); margin-top: var(--vp-semantic-spacing-xs); }
      .inbox-section-head { display: flex; align-items: baseline; justify-content: space-between; gap: var(--vp-semantic-spacing-s); margin: var(--vp-semantic-spacing-m) var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs); color: var(--muted); }
      .inbox-section-head strong { color: var(--text); font-size: var(--vp-typography-caption-font-size); text-transform: uppercase; }
      .inbox-section-head span { color: var(--dim); font-size: var(--vp-typography-caption-font-size); }
      #inbox .proposal { grid-template-columns: minmax(0, 1fr) auto; cursor: pointer; }
      #inbox .proposal > div { min-width: 0; overflow-wrap: anywhere; }
      #inbox .proposal > div > span:not(.badge) { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      /* Inbox list: kind, title, two-line summary, meta line, decisions at hand. */
      #inbox .ib-card { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--vp-semantic-spacing-s); padding: var(--vp-semantic-spacing-s) var(--vp-semantic-spacing-m); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-s); background: var(--panel); margin-bottom: var(--vp-semantic-spacing-xs); cursor: pointer; }
      #inbox .ib-card:hover { border-color: var(--border-strong); }
      #inbox .ib-card.busy { opacity: 0.6; }
      .ib-main { display: grid; gap: var(--vp-semantic-spacing-3xs); min-width: 0; }
      .ib-top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--vp-semantic-spacing-xs); }
      .ib-progress { color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .ib-title { font-size: var(--vp-typography-body-s-font-size); line-height: 1.4; overflow-wrap: anywhere; }
      #inbox .ib-body { margin: 0; color: var(--muted); font-size: var(--vp-typography-caption-font-size); line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      .ib-meta { display: flex; flex-wrap: wrap; gap: var(--vp-semantic-spacing-2xs); color: var(--dim); font-size: var(--vp-typography-caption-font-size); min-width: 0; }
      .ib-path { max-width: 280px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--vp-typography-code-font-family, monospace); }
      .ib-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: var(--vp-semantic-spacing-xs); }
      .ib-open { border: 0; background: transparent; padding: 0 var(--vp-semantic-spacing-2xs); color: var(--blue); font: inherit; font-size: var(--vp-typography-caption-font-size); font-weight: 600; cursor: pointer; white-space: nowrap; }
      .ib-open:hover { text-decoration: underline; }
      .ib-busy { color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      @media (max-width: 720px) { #inbox .ib-card { grid-template-columns: minmax(0, 1fr); } .ib-actions { justify-content: flex-start; } }
      /* Inbox: the list grouped by where things come from, the picked one beside it. */
      #inbox { container-type: inline-size; }
      #inbox .ibx-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px 20px; align-items: flex-start; padding-bottom: 12px; border-bottom: 1px solid var(--border); }
      #inbox .ibx-head h1 { margin: 0; }
      #inbox .ibx-head p { margin: 2px 0 0; color: var(--muted); }
      #inbox .ibx-tools { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; }
      #inbox .ibx-col-wrap { display: grid; gap: 10px; }
      #inbox .ibx-col-wrap:not(:empty) { margin-top: 12px; }
      #inbox .ibx-col-notice { margin: 0; font-size: 12.5px; color: var(--muted); }
      #inbox .ibx-ic .ibx-src { width: 100%; height: 100%; margin: 0; border-radius: inherit; }
      #inbox .ibx-pill .ibx-src { width: 16px; height: 16px; margin: 0 2px 0 -4px; }
      #inbox .ibx-for { grid-column: 2; font-size: 11.5px; color: var(--vp-semantic-color-content-brand); }
      #inbox .ibx-for-new { color: var(--vp-semantic-color-content-neutral); font-weight: 600; }
      #inbox .ibx-nested { margin: -2px 0 4px 22px; padding-left: 8px; border-left: 2px solid var(--vp-semantic-color-border-brand); }
      #inbox .ibx-nested .ibx-m { color: var(--vp-semantic-color-content-brand); }
      #inbox .ibx-origin { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 12px; margin-top: 10px; padding: 8px 12px; border-radius: 10px; background: var(--vp-semantic-color-background-alternative); font-size: 12.5px; color: var(--muted); }
      #inbox .ibx-newsub { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 10px; padding: 10px 12px; border: 1px solid var(--vp-semantic-color-border-quiet); border-radius: 12px; font-size: 13px; }
      #inbox .pm-col-target { max-width: 320px; font-size: 13px; }
      #inbox .ibx-tabs { display: flex; gap: 2px; max-width: 100%; overflow-x: auto; padding: 3px; border-radius: var(--vp-semantic-border-radius-full); background: var(--hover); }
      #inbox .ibx-tab { flex: none; border: 0; border-radius: var(--vp-semantic-border-radius-full); padding: 5px 12px; background: none; color: var(--text); font: inherit; font-size: 12.5px; white-space: nowrap; cursor: pointer; }
      #inbox .ibx-tab[aria-pressed="true"] { background: var(--panel); box-shadow: 0 1px 3px #0002; font-weight: 600; }
      #inbox .ibx-tab b { margin-inline-start: 5px; color: var(--muted); font-weight: 600; }
      #inbox .ibx-how { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)) auto; gap: 14px; align-items: start; margin-top: 12px; padding: 12px 14px; border-radius: var(--vp-semantic-border-radius-main); background: var(--accent-soft-bg); font-size: 12.5px; line-height: 1.45; }
      #inbox .ibx-how b { display: block; }
      #inbox .ibx-n { display: inline-grid; place-items: center; width: 20px; height: 20px; margin-bottom: 4px; border-radius: 50%; background: var(--blue); color: #fff; font-size: 11px; font-weight: 700; }
      #inbox .ibx-x { border: 0; background: none; color: var(--muted); font-size: 16px; cursor: pointer; }
      #inbox .ibx-linkish { border: 0; padding: 0; background: none; color: var(--blue); font: inherit; font-size: 12.5px; cursor: pointer; }
      #inbox .ibx-linkish:hover { text-decoration: underline; }
      #inbox .ibx-split { display: grid; grid-template-columns: minmax(280px, 380px) minmax(0, 1fr); min-height: 520px; }
      #inbox .ibx-list { display: grid; align-content: start; gap: 4px; padding: 6px 12px 24px 0; border-inline-end: 1px solid var(--border); }
      #inbox .ibx-g { display: flex; justify-content: space-between; padding: 14px 8px 6px; color: var(--muted); font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
      #inbox .ibx-g-note { margin: 0 8px 6px; color: var(--muted); font-size: 12px; line-height: 1.4; }
      #inbox .ibx-row { position: relative; }
      #inbox .ibx-it { display: grid; grid-template-columns: 22px minmax(0, 1fr); gap: 2px 10px; width: 100%; padding: 10px 34px 10px 10px; border: 1px solid transparent; border-radius: var(--vp-semantic-border-radius-main); background: none; color: var(--text); font: inherit; text-align: start; cursor: pointer; }
      #inbox .ibx-it:hover { background: var(--hover); }
      #inbox .ibx-row.current .ibx-it { border-color: var(--blue); background: var(--accent-soft-bg); }
      #inbox .ibx-ic { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 6px; background: var(--hover); color: var(--muted); font-size: 12px; }
      /* What a proposal does: created (positive), updated (info), linked (neutral). An update never looks like a creation. */
      #inbox .ibx-ic.ibx-fam-create, #inbox .ibx-fam-tag.ibx-fam-create { background: var(--vp-semantic-color-status-positive-quiet); color: var(--vp-semantic-color-status-positive); }
      #inbox .ibx-ic.ibx-fam-update, #inbox .ibx-fam-tag.ibx-fam-update { background: var(--vp-semantic-color-status-info-quiet); color: var(--vp-semantic-color-status-info); }
      #inbox .ibx-ic.ibx-fam-link, #inbox .ibx-fam-tag.ibx-fam-link { background: var(--hover); color: var(--vp-semantic-color-content-neutral); }
      #inbox .ibx-ic.ibx-fam-create, #inbox .ibx-ic.ibx-fam-update, #inbox .ibx-ic.ibx-fam-link { font-weight: 700; font-size: 13px; }
      #inbox .ibx-fam-tag { display: inline-flex; align-items: center; gap: 4px; padding: 2px 9px; border-radius: var(--vp-semantic-border-radius-full); font-size: 12px; font-weight: 600; white-space: nowrap; }
      /* A proposed work item: what it is, where it goes, its context, what accepting does. */
      #inbox .ibx-wk { display: grid; gap: 18px; margin-top: 12px; }
      #inbox .ibx-d-head.ibx-d-head-wk { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px 16px; }
      #inbox .ibx-d-head.ibx-d-head-wk .ibx-meta { flex: 1 1 260px; }
      #inbox .ibx-d-head-wk .ibx-meta > span:not(.ibx-fam-tag) { white-space: nowrap; }
      #inbox .ibx-title { display: grid; gap: 4px; }
      #inbox .ibx-title-in { display: block; width: calc(100% + 9px); margin-left: -9px; padding: 4px 8px; border: 1px solid transparent; border-radius: 8px; background: none; color: var(--text); font: inherit; font-size: 21px; font-weight: 700; line-height: 1.3; resize: none; overflow: hidden; field-sizing: content; min-height: 0; }
      #inbox .ibx-title-in:hover { border-color: var(--vp-semantic-color-border-quiet); }
      #inbox .ibx-title-in:focus { outline: none; border-color: var(--vp-semantic-color-border-brand); background: var(--vp-semantic-color-background-main); }
      #inbox .ibx-title-h { font-size: 21px; font-weight: 700; line-height: 1.3; overflow-wrap: anywhere; }
      #inbox .ibx-title-h .ibx-linkish { font-size: 13px; font-weight: 500; margin-left: 6px; }
      #inbox .ibx-said { color: var(--muted); font-size: 12.5px; }
      #inbox .ibx-said b { color: var(--text); font-weight: 500; }
      #inbox .ibx-sec { display: grid; gap: 8px; }
      #inbox .ibx-like { padding: 12px 14px; border: 1px solid var(--vp-semantic-color-border-brand); border-radius: 12px; }
      #inbox .ibx-lbl { font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
      #inbox .ibx-lbl-q { text-transform: none; letter-spacing: 0; font-weight: 400; }
      #inbox .ibx-types { display: flex; flex-wrap: wrap; gap: 6px; }
      #inbox .ibx-dot { display: inline-block; width: 8px; height: 8px; margin-inline-end: 6px; border-radius: 50%; background: var(--c); }
      #inbox .vp-chip[aria-pressed="false"] > .ibx-dot { opacity: .35; }
      #inbox .ibx-who { display: inline-flex; align-items: center; gap: 6px; color: var(--vp-semantic-color-content-quiet); font-size: 12.5px; }
      #inbox .ibx-who input { width: 190px; }
      #inbox .ibx-steps { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; }
      #inbox .ibx-steps .vp-chip[aria-pressed="true"] { border-color: var(--vp-semantic-color-border-brand); background: var(--vp-semantic-color-background-alternative); font-weight: 600; }
      #inbox .ibx-steps-why { flex-basis: 100%; color: var(--vp-semantic-color-content-quiet); font-size: 12px; font-weight: 400; }
      #inbox .ibx-types .vp-chip[aria-pressed="true"] { border-color: var(--vp-semantic-color-border-brand); background: var(--vp-semantic-color-background-alternative); font-weight: 600; }
      #inbox .ibx-thint { margin: 0; color: var(--muted); font-size: 12.5px; }
      #inbox .ibx-facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border: 1px solid var(--vp-semantic-color-border-quiet); border-radius: 12px; overflow: hidden; }
      #inbox .ibx-fact { display: grid; gap: 3px; align-content: start; padding: 10px 14px; border-right: 1px solid var(--vp-semantic-color-border-quiet); border-bottom: 1px solid var(--vp-semantic-color-border-quiet); }
      #inbox .ibx-fact:nth-child(3n) { border-right: 0; }
      #inbox .ibx-fact:nth-last-child(-n+3) { border-bottom: 0; }
      #inbox .ibx-fk { color: var(--muted); font-size: 11.5px; font-weight: 400; }
      #inbox .ibx-fv { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-weight: 600; overflow-wrap: anywhere; }
      #inbox .ibx-fv svg { flex: none; width: 11px; height: 11px; }
      #inbox .ibx-fv-empty { color: var(--muted); font-weight: 400; }
      #inbox .ibx-ctx { padding: 2px 0 2px 14px; border-left: 3px solid var(--vp-semantic-color-border-quiet); line-height: 1.5; overflow-wrap: anywhere; }
      #inbox .ibx-ctx p { margin: 0 0 6px; }
      #inbox .ibx-ctx ol, #inbox .ibx-ctx ul { margin: 4px 0 6px; padding-left: 20px; }
      #inbox .ibx-ctx li { margin: 3px 0; }
      #inbox .ibx-ctx .pm-md-h { font-weight: 600; }
      #inbox .ibx-ctx-clamped { max-height: 7.6em; overflow: hidden; -webkit-mask-image: linear-gradient(#000 55%, transparent); mask-image: linear-gradient(#000 55%, transparent); }
      #inbox .ibx-links { display: flex; flex-wrap: wrap; gap: 6px; }
      #inbox .ibx-links .vp-chip { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #inbox .ibx-next { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 10px; padding: 10px 14px; border-radius: 10px; background: var(--vp-semantic-color-status-warning-quiet); overflow-wrap: anywhere; }
      #inbox .ibx-next b { white-space: nowrap; }
      #inbox .ibx-accept { display: grid; gap: 6px; padding: 12px 14px; border-radius: 12px; background: var(--vp-semantic-color-background-alternative); }
      #inbox .ibx-accept ul { margin: 0; padding-left: 18px; display: grid; gap: 3px; }
      #inbox .ibx-card { padding: 10px 14px; border: 1px solid var(--vp-semantic-color-border-quiet); border-radius: 12px; overflow-wrap: anywhere; }
      #inbox .ibx-changes, #inbox .ibx-srows { display: grid; border: 1px solid var(--vp-semantic-color-border-quiet); border-radius: 12px; overflow: hidden; }
      #inbox .ibx-ch { display: grid; grid-template-columns: 120px minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 10px 14px; border-bottom: 1px solid var(--vp-semantic-color-border-quiet); }
      #inbox .ibx-ch:last-child, #inbox .ibx-sr:last-child { border-bottom: 0; }
      #inbox .ibx-ch-k { color: var(--muted); font-size: 12.5px; }
      #inbox .ibx-ch-v { overflow-wrap: anywhere; white-space: pre-line; }
      #inbox .ibx-ch del { color: var(--muted); }
      #inbox .ibx-ch ins { text-decoration: none; font-weight: 700; }
      #inbox .ibx-ch-keep { opacity: .65; }
      #inbox .ibx-sr { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; gap: 10px; align-items: center; padding: 9px 14px; border-bottom: 1px solid var(--vp-semantic-color-border-quiet); overflow-wrap: anywhere; }
      #inbox .ibx-srl { margin: 4px 0 0; padding-left: 18px; display: grid; gap: 2px; }
      #inbox .ibx-srl b { font-weight: 600; }
      #inbox .ibx-row-wrap { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; }
      /* To decide / All documents. */
      #inbox .ibx-modes { display: flex; gap: 2px; padding: 3px; border-radius: var(--vp-semantic-border-radius-full); background: var(--hover); }
      #inbox .ibx-mode { flex: none; border: 0; border-radius: var(--vp-semantic-border-radius-full); padding: 6px 14px; background: none; color: var(--text); font: inherit; font-size: 13px; font-weight: 600; white-space: nowrap; cursor: pointer; }
      #inbox .ibx-mode[aria-pressed="true"] { background: var(--vp-semantic-color-container-brand); color: var(--vp-semantic-color-content-on-brand-neutral); }
      #inbox .ibx-mode b { margin-inline-start: 6px; font-weight: 600; opacity: .75; }
      #inbox .ibx-to-docs { margin: 14px 8px 0; color: var(--muted); font-size: 12.5px; }
      #inbox .ibx-doc-tools { display: grid; gap: 8px; padding: 10px 0 4px; }
      #inbox .ibx-doc-q { width: 100%; min-height: 0; height: 36px; padding: 6px 12px; box-sizing: border-box; font-size: 13.5px; }
      #inbox .ibx-lang { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px 16px; margin-top: 12px; padding: 10px 14px; border-radius: 12px; background: var(--vp-semantic-color-background-alternative); font-size: 13px; }
      #inbox .ibx-lang > span:first-child { flex: 1 1 320px; }
      #inbox .ibx-lang .ibx-fix { flex-basis: 100%; }
      #inbox .ibx-find { display: grid; gap: 8px; padding: 10px 0 2px; }
      #inbox .ibx-find-row { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 6px 12px; font-size: 12.5px; color: var(--muted); }
      #inbox .ibx-find .pm-fpop { min-width: 0; width: max-content; max-width: min(760px, calc(100vw - 110px)); max-height: 60vh; overflow: auto; box-sizing: border-box; }
      #inbox .ibx-find .pm-fgroups { display: flex; flex-wrap: wrap; gap: 14px 28px; }
      #inbox .ibx-find .pm-fgroups > div { max-height: none; min-width: 130px; }
      #inbox .ibx-find .pm-fgroups label b { margin-left: auto; padding-left: 10px; color: var(--muted); font-weight: 500; }
      #inbox .ibx-find .pm-fgroups .ibx-dot { margin: 0; }
      #inbox .ibx-doc-filters { display: flex; flex-wrap: wrap; gap: 4px; }
      #inbox .ibx-doc-filters .ibx-tab { background: var(--hover); }
      #inbox .ibx-doc-filters .ibx-tab[aria-pressed="true"] { background: var(--vp-semantic-color-container-brand); color: var(--vp-semantic-color-content-on-brand-neutral); box-shadow: none; }
      #inbox .ibx-doc-filters .ibx-tab[aria-pressed="true"] b { color: inherit; opacity: .8; }
      #inbox .ibx-doc-row2 { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 6px 12px; font-size: 12.5px; color: var(--muted); }
      #inbox .ibx-doc-before { display: inline-flex; align-items: center; gap: 6px; }
      #inbox .ibx-doc-before select { font: inherit; font-size: 12.5px; }
      #inbox .ibx-doc-selbar { position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 8px 10px; border-radius: 10px; background: var(--accent-soft-bg); font-size: 12.5px; font-weight: 600; }
      #inbox .ibx-doc-selbar .vp-button { margin-inline-start: auto; }
      #inbox .ibx-doc-row { display: flex; align-items: flex-start; gap: 4px; }
      #inbox .ibx-doc-row .ibx-it { flex: 1; min-width: 0; padding-inline-end: 10px; }
      #inbox .ibx-doc-check { flex: none; width: 16px; height: 16px; margin: 13px 0 0 6px; accent-color: var(--blue); }
      #inbox .ibx-doc-st { grid-column: 2; margin-top: 3px; font-size: 11.5px; font-weight: 600; }
      #inbox .ibx-doc-st .ibx-quiet { font-weight: 400; }
      #inbox .ibx-doc-review { color: var(--vp-semantic-color-status-info, var(--blue)); }
      #inbox .ibx-doc-unread, #inbox .ibx-doc-reading { color: var(--vp-semantic-color-status-warning, #b35c00); }
      #inbox .ibx-doc-failed { color: var(--vp-semantic-color-status-negative, #c92a2a); }
      #inbox .ibx-doc-decided { color: var(--muted); font-weight: 500; }
      #inbox .ibx-doc-banner { margin: 0; padding: 9px 12px; border-radius: 10px; background: var(--vp-semantic-color-background-alternative); font-size: 13px; }
      #inbox .ibx-doc-banner-reading { background: var(--vp-semantic-color-status-warning-quiet); }
      #inbox .ibx-doc-banner-failed { background: var(--vp-semantic-color-status-negative-quiet, #fde8e8); }
      #inbox .ibx-ra { display: grid; gap: 8px; padding: 12px 14px; border: 1.5px solid var(--vp-semantic-color-border-brand); border-radius: 14px; }
      #inbox .ibx-ra-h { display: grid; gap: 2px; }
      #inbox .ibx-ra-h b { font-size: 15px; }
      #inbox .ibx-ra textarea { width: 100%; box-sizing: border-box; font: inherit; }
      #inbox .ibx-ra-docs { margin: 0; padding-left: 18px; display: grid; gap: 2px; font-size: 13px; }
      #inbox .ibx-ra .ibx-hint { margin: 0; }
      #inbox .ibx-rds { gap: 6px; }
      #inbox .ibx-rd-list { margin: 0; padding: 0; list-style: none; display: grid; gap: 0; }
      #inbox .ibx-rd { display: grid; grid-template-columns: 14px minmax(0, 1fr); gap: 10px; padding: 6px 0; font-size: 12.5px; position: relative; }
      #inbox .ibx-rd:not(:last-child)::before { content: ""; position: absolute; left: 6px; top: 18px; bottom: -6px; border-left: 2px solid var(--vp-semantic-color-border-quiet); }
      #inbox .ibx-rd-dot { width: 10px; height: 10px; margin-top: 3px; border-radius: 50%; background: var(--vp-semantic-color-status-positive, #2f9e44); }
      #inbox .ibx-rd-failed .ibx-rd-dot { background: var(--vp-semantic-color-status-negative, #c92a2a); }
      #inbox .ibx-rd-requested .ibx-rd-dot, #inbox .ibx-rd-reading .ibx-rd-dot { background: var(--vp-semantic-color-status-warning, #b35c00); }
      #inbox .ibx-rd-ask { margin: 4px 0 0; padding: 4px 10px; border-left: 3px solid var(--vp-semantic-color-border-brand); color: var(--text); font-style: italic; overflow-wrap: anywhere; }
      #inbox .ibx-rd-res { color: var(--muted); margin-top: 2px; }
      #inbox .ibx-doc-foot { display: flex; flex-wrap: wrap; gap: 8px 18px; padding-top: 10px; border-top: 1px solid var(--vp-semantic-color-border-quiet); }
      #inbox .ibx-danger { color: var(--vp-semantic-color-status-negative, #c92a2a); }
      @container (max-width: 640px) { #inbox .ibx-facts { grid-template-columns: repeat(2, minmax(0, 1fr)); } #inbox .ibx-fact { border-right: 1px solid var(--vp-semantic-color-border-quiet) !important; border-bottom: 1px solid var(--vp-semantic-color-border-quiet) !important; } #inbox .ibx-ch { grid-template-columns: minmax(0, 1fr) auto; } #inbox .ibx-ch-k { grid-column: 1 / -1; } }
      /* The work items a document brings, first: the rest of what it learned feeds them. */
      #inbox .ibx-wi-sec { display: grid; gap: 8px; margin: 14px 0 6px; padding: 12px 14px; border: 1.5px solid var(--vp-semantic-color-border-brand); border-radius: 14px; }
      #inbox .ibx-wi-card { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 6px 12px; align-items: center; padding: 8px 0; border-top: 1px solid var(--vp-semantic-color-border-quiet); }
      #inbox .ibx-wi-sec .ibx-lbl + .ibx-wi-card { border-top: 0; }
      #inbox .ibx-wi-b { display: grid; gap: 2px; min-width: 0; overflow-wrap: anywhere; }
      #inbox .ibx-feeds { margin: 10px 0 4px; }
      #inbox .ibx-sols { display: grid; gap: 6px; }
      #inbox .ibx-sol { display: flex; flex-wrap: nowrap; gap: 8px 10px; align-items: flex-start; padding: 10px 12px; border: 1px solid var(--vp-semantic-color-border-quiet); border-radius: 10px; cursor: pointer; }
      /* Vitamin Play turns the box into vp-checkbox and puts the text in its label. */
      #inbox .ibx-sol .vp-checkbox__label { flex: 1; display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: flex-start; justify-content: space-between; min-width: 0; }
      #inbox .ibx-sol-t { flex: 1 1 220px; display: grid; gap: 2px; min-width: 0; overflow-wrap: anywhere; }
      #inbox .ibx-sol .ibx-fam-tag { align-self: start; }
      #inbox .ibx-asker { display: inline-flex; flex-wrap: wrap; gap: 4px 6px; align-items: center; }
      #inbox .ibx-asker svg { flex: none; width: 11px; height: 11px; }
      @container (max-width: 640px) { #inbox .ibx-wi-card { grid-template-columns: minmax(0, 1fr); } }
      #inbox .ibx-takeon { display: grid; gap: 10px; }
      #inbox .ibx-tk-item { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; font-size: 12.5px; }
      #inbox .ibx-tk-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
      #inbox .ibx-tk-table th, #inbox .ibx-tk-table td { padding: 6px 8px; border-bottom: 1px solid var(--vp-semantic-color-border-quiet); text-align: left; vertical-align: top; overflow-wrap: break-word; }
      #inbox .ibx-tk-table thead th { color: var(--muted); font-weight: 500; font-size: 11.5px; }
      #inbox .ibx-tk-table tbody th { color: var(--muted); font-weight: 500; white-space: nowrap; }
      #inbox .ibx-tk-act { color: var(--muted); font-size: 11.5px; white-space: nowrap; }
      #inbox .ibx-tk-replace .ibx-tk-act, #inbox .ibx-tk-fill .ibx-tk-act, #inbox .ibx-tk-add .ibx-tk-act { color: var(--vp-semantic-color-status-info); font-weight: 600; }
      #inbox .ibx-tk-keep td { color: var(--muted); }
      #inbox .ibx-warn { color: var(--vp-semantic-color-status-negative, #c92a2a); }
      #inbox .ibx-t { font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
      #inbox .ibx-m { grid-column: 2; color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
      #inbox .ibx-kinds { grid-column: 2; display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
      #inbox .ibx-k { display: inline-flex; align-items: center; gap: 5px; padding: 1px 8px; border-radius: var(--vp-semantic-border-radius-full); background: var(--hover); color: var(--text); font-size: 11.5px; font-weight: 600; white-space: nowrap; }
      #inbox .ibx-k i { width: 7px; height: 7px; border-radius: 50%; background: var(--c); }
      #inbox .ibx-prog { grid-column: 2; display: flex; align-items: center; gap: 8px; margin-top: 6px; color: var(--muted); font-size: 11.5px; }
      #inbox .ibx-bar { position: relative; flex: 1; height: 4px; overflow: hidden; border-radius: 2px; background: var(--border); }
      #inbox .ibx-bar i { position: absolute; inset: 0 auto 0 0; background: var(--vp-semantic-color-status-positive, #2f9e44); }
      #inbox .ibx-open { position: absolute; top: 8px; right: 6px; width: 24px; height: 24px; border: 0; border-radius: 6px; background: none; color: var(--muted); cursor: pointer; opacity: 0; }
      #inbox .ibx-row:hover .ibx-open, #inbox .ibx-open:focus-visible { opacity: 1; }
      #inbox .ibx-open:hover { background: var(--hover); color: var(--text); }
      #inbox .ibx-auto { margin: 10px 8px 0; color: var(--muted); font-size: 12px; }
      #inbox .ibx-auto-list { display: grid; gap: 4px; }
      #inbox .ibx-auto-list > .ibx-linkish { justify-self: start; margin: 4px 8px; }
      #inbox .ibx-empty, #inbox .ibx-alldone { margin: 12px 8px; color: var(--muted); }
      #inbox .ibx-history { margin-top: 18px; }
      #inbox .ibx-detail { display: grid; align-content: start; gap: 14px; min-width: 0; padding: 14px 4px 40px 22px; }
      #inbox .ibx-none { display: grid; gap: 4px; padding: 40px 0; color: var(--muted); text-align: center; }
      #inbox .ibx-back { display: none; justify-self: start; border: 0; padding: 0; background: none; color: var(--blue); font: inherit; cursor: pointer; }
      #inbox .ibx-d-head { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 16px; align-items: start; }
      #inbox .ibx-d-head h2 { margin: 4px 0 0; font-size: 18px; line-height: 1.3; overflow-wrap: anywhere; }
      #inbox .ibx-d-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
      #inbox .ibx-meta { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; color: var(--muted); font-size: 12.5px; }
      #inbox .ibx-pill { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; padding: 2px 9px 2px 7px; border-radius: var(--vp-semantic-border-radius-full); background: var(--hover); color: var(--text); font-size: 12px; overflow-wrap: anywhere; }
      #inbox .ibx-pill svg { flex: none; width: 11px; height: 11px; }
      #inbox .ibx-doc { padding-inline: 9px; font-weight: 600; }
      #inbox .ibx-help-pill { color: var(--vp-semantic-color-status-negative, #c92a2a); }
      #inbox .ibx-summary, #inbox .ibx-why { margin: 0; line-height: 1.5; }
      #inbox .ibx-summary { color: var(--muted); }
      #inbox .ibx-bigprog { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 10px 14px; border-radius: var(--vp-semantic-border-radius-main); background: var(--hover); font-size: 12.5px; }
      #inbox .ibx-bigprog .ibx-bar { height: 6px; border-radius: 3px; }
      #inbox .ibx-keys { color: var(--muted); font-size: 11.5px; }
      #inbox .ibx-keys kbd { padding: 0 5px; border: 1px solid var(--border); border-radius: 4px; background: var(--panel); font: inherit; font-size: 11px; }
      #inbox .ibx-obs { display: grid; gap: 10px; padding: 14px 16px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--panel); }
      #inbox .ibx-obs.cur { border-color: var(--blue); box-shadow: 0 0 0 3px var(--accent-soft-bg); }
      #inbox .ibx-obs.fixed { border-color: color-mix(in srgb, #0ca678 55%, var(--border)); }
      #inbox .ibx-obs.busy { opacity: .6; }
      #inbox .ibx-obs-top { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
      #inbox .ibx-conf { color: var(--muted); font-size: 11.5px; }
      #inbox .ibx-stmt { font-size: 14.5px; font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
      #inbox .ibx-body { margin: 0; color: var(--muted); line-height: 1.5; overflow-wrap: anywhere; }
      #inbox .ibx-was { font-size: 12.5px; }
      #inbox .ibx-was s { color: var(--muted); }
      #inbox .ibx-quote { margin: 0; padding: 8px 12px; border-left: 3px solid var(--c, #868e96); border-radius: 0 8px 8px 0; background: color-mix(in srgb, var(--c, #868e96) 8%, transparent); font-size: 13px; line-height: 1.5; overflow-wrap: anywhere; }
      #inbox .ibx-quote small { display: block; margin-top: 4px; color: var(--muted); font-size: 11.5px; }
      #inbox .ibx-quote small .ibx-linkish { font-size: 11.5px; }
      #inbox .ibx-where { display: flex; flex-wrap: wrap; gap: 6px 8px; align-items: center; font-size: 12.5px; }
      #inbox .ibx-quiet { color: var(--muted); }
      #inbox .ibx-act { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
      #inbox .ibx-hint { margin-inline-start: auto; color: var(--muted); font-size: 12px; }
      #inbox p.ibx-hint { margin: 0; }
      #inbox .ibx-busy { color: var(--muted); font-size: 12.5px; font-weight: 600; }
      /* Vitamin Play's textarea and checkbox styles win over this layer: their size comes from these inherited tokens. */
      #inbox .ibx-fix { display: grid; gap: 10px; padding: 12px; border-radius: var(--vp-semantic-border-radius-main); background: var(--hover); --vp-semantic-typography-screen-s-body-m-font-size: 13px; --vp-semantic-typography-screen-s-body-m-line-height: 1.45; }
      #inbox .ibx-fix-mem .vp-checkbox__label { flex-wrap: wrap; column-gap: 4px; }
      #inbox .ibx-fix.ibx-sent { color: var(--text); font-size: 12.5px; }
      #inbox .ibx-fix-l { font-size: 13px; font-weight: 600; }
      #inbox .ibx-fix textarea { width: 100%; min-height: 64px; box-sizing: border-box; resize: vertical; padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--panel); color: var(--text); font: inherit; font-size: 13px; }
      #inbox .ibx-fix textarea:focus { border-color: var(--blue); outline: none; }
      #inbox .ibx-fix-mem { display: flex; flex-wrap: wrap; gap: 6px 8px; align-items: center; font-size: 12.5px; }
      #inbox .ibx-seg2 { display: inline-flex; flex-wrap: wrap; gap: 2px; justify-self: start; padding: 3px; border-radius: 12px; background: var(--panel); }
      #inbox .ibx-seg-b { padding: 6px 12px; border: 0; border-radius: 9px; background: none; color: var(--text); font: inherit; font-size: 12.5px; font-weight: 600; text-align: start; cursor: pointer; }
      #inbox .ibx-seg-b small { display: block; color: var(--muted); font-size: 11px; font-weight: 400; }
      #inbox .ibx-seg-b[aria-pressed="true"] { background: var(--accent-soft-bg); color: var(--blue); }
      #inbox .ibx-edit-grid { display: grid; grid-template-columns: 90px minmax(0, 1fr); gap: 8px 12px; align-items: center; font-size: 12.5px; }
      #inbox .ibx-edit-grid > label { color: var(--muted); }
      #inbox .ibx-edit-grid textarea { min-height: 44px; }
      #inbox .ibx-edit-grid input { width: 100%; box-sizing: border-box; }
      #inbox .ibx-select { justify-self: start; padding: 4px 10px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-full); background: var(--panel); color: var(--text); font: inherit; font-size: 12.5px; }
      #inbox .ibx-done-list { display: grid; gap: 6px; }
      #inbox .ibx-done { display: grid; gap: 8px; padding: 8px 12px; border-radius: 10px; background: var(--hover); font-size: 12.5px; }
      #inbox .ibx-done-line { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: center; }
      #inbox .ibx-done-tools { display: inline-flex; flex-wrap: wrap; gap: 4px 12px; margin-inline-start: auto; }
      #inbox .ibx-done .ibx-fix { background: var(--panel); }
      #inbox .ibx-hist { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; }
      #inbox .ibx-hist li { display: flex; flex-wrap: wrap; gap: 2px 10px; }
      #inbox .ibx-hist li > .ibx-quiet:first-child { min-width: 92px; }
      #inbox .ibx-rel { display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: baseline; padding: 6px 10px; border-radius: 8px; background: color-mix(in srgb, var(--vp-semantic-color-status-positive, #2f9e44) 10%, transparent); font-size: 12.5px; }
      #inbox .ibx-rel.against { background: color-mix(in srgb, var(--vp-semantic-color-status-warning, #f08c00) 14%, transparent); }
      #inbox .ibx-rel-t { min-width: 0; flex: 1 1 180px; overflow-wrap: anywhere; }
      #inbox .ibx-rel > :last-child:not(.ibx-rel-t) { margin-inline-start: auto; }
      #inbox .ibx-rel-acts { display: inline-flex; gap: 12px; }
      #inbox .ibx-use { display: grid; gap: 10px; margin-top: 6px; }
      #inbox .ibx-use-tip { margin: 0; font-size: 12.5px; }
      #inbox .ibx-use-acts { background: var(--hover); }
      #inbox .ibx-use-chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 12.5px; }
      #inbox .ibx-chip-b { padding: 3px 10px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-full); background: var(--panel); color: var(--text); font: inherit; font-size: 12px; cursor: pointer; }
      #inbox .ibx-chip-b[aria-pressed="true"] { border-color: var(--blue); color: var(--blue); }
      #inbox .ibx-done-t { flex: 1 1 200px; min-width: 0; overflow-wrap: anywhere; }
      #inbox .ibx-push { margin-inline-start: auto; }
      #inbox .ibx-ok { color: var(--vp-semantic-color-status-positive, #2f9e44); font-weight: 700; }
      #inbox .ibx-no { color: var(--muted); font-weight: 700; }
      #inbox .ibx-links { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; }
      #inbox .ibx-details summary { color: var(--muted); font-size: 12.5px; cursor: pointer; }
      #inbox .ibx-notes { padding: 14px 18px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--panel); font-size: 13.5px; line-height: 1.65; overflow-wrap: anywhere; }
      #inbox .ibx-notes h3 { margin: 10px 0 4px; font-size: 14px; }
      #inbox .ibx-notes p { margin: 0; }
      #inbox .ibx-gap { height: 10px; }
      #inbox .ibx-mark { padding: 0 2px; border-bottom: 2px solid var(--c); border-radius: 3px; background: color-mix(in srgb, var(--c) 18%, transparent); color: inherit; cursor: pointer; }
      #inbox .ibx-mark.decided { background: none; border-bottom-style: dotted; }
      #inbox .ibx-path { font-family: var(--vscode-editor-font-family, ui-monospace, monospace); font-size: 12px; color: var(--muted); overflow-wrap: anywhere; }
      #inbox .ibx-changes { display: grid; gap: 8px; margin: 0; padding-inline-start: 18px; }
      #inbox .ibx-changes li { line-height: 1.8; }
      #inbox .ibx-diffs { overflow: auto; max-height: 420px; border-radius: 8px; font-family: var(--vscode-editor-font-family, ui-monospace, monospace); font-size: 12px; }
      #inbox .ibx-diff { display: grid; grid-template-columns: 16px minmax(0, 1fr); gap: 6px; padding: 2px 8px; white-space: pre-wrap; overflow-wrap: anywhere; }
      #inbox .ibx-diff.add { background: color-mix(in srgb, #2f9e44 14%, transparent); }
      #inbox .ibx-diff.remove { background: color-mix(in srgb, #e03131 12%, transparent); text-decoration: line-through; text-decoration-color: color-mix(in srgb, #e03131 60%, transparent); }
      #inbox .ibx-diff.context { color: var(--muted); }
      #inbox .ibx-diff-gap { padding: 0 8px; color: var(--muted); }
      @container (max-width: 860px) {
        #inbox .ibx-split { grid-template-columns: minmax(0, 1fr); }
        #inbox .ibx-list { padding-inline-end: 0; border-inline-end: 0; }
        #inbox .ibx-split.has-pick .ibx-list, #inbox .ibx-split:not(.has-pick) .ibx-detail { display: none; }
        #inbox .ibx-detail { padding-inline-start: 0; }
        #inbox .ibx-back { display: inline-flex; }
        #inbox .ibx-how { grid-template-columns: minmax(0, 1fr) auto; }
        #inbox .ibx-how > div { grid-column: 1; }
        #inbox .ibx-how .ibx-x { grid-column: 2; grid-row: 1; }
        #inbox .ibx-d-head { grid-template-columns: minmax(0, 1fr); }
        #inbox .ibx-d-actions { justify-content: flex-start; }
        #inbox .ibx-hint { margin-inline-start: 0; flex-basis: 100%; }
        #inbox .ibx-keys { display: none; }
        #inbox .ibx-tab { padding: 5px 9px; }
        #inbox .ibx-bigprog { grid-template-columns: auto minmax(0, 1fr); }
        #inbox .ibx-edit-grid { grid-template-columns: minmax(0, 1fr); }
      }
      .inbox-history { margin-top: var(--vp-semantic-spacing-xl); border-top: 1px solid var(--border); padding-top: var(--vp-semantic-spacing-m); }
      .inbox-history > summary { cursor: pointer; color: var(--muted); font-size: var(--vp-typography-body-s-font-size); }
      .inbox-review-dialog { width: min(1040px, calc(100vw - 48px)); max-width: none; height: min(900px, calc(100dvh - 48px)); max-height: calc(100dvh - 48px); padding: 0; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-s); background: var(--overlay); color: var(--text); box-shadow: 0 24px 80px rgba(0,0,0,.3); overflow: hidden; }
      .inbox-review-dialog[open] { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; }
      .inbox-review-dialog::backdrop { background: var(--vp-semantic-color-alpha-neutral-xl); }
      .inbox-review-header { display: flex; justify-content: space-between; align-items: center; gap: var(--vp-semantic-spacing-m); padding: var(--vp-semantic-spacing-m) var(--vp-semantic-spacing-xl); border-bottom: 1px solid var(--border); }
      .inbox-review-header > div { display: flex; align-items: center; gap: var(--vp-semantic-spacing-s); flex-wrap: wrap; min-width: 0; }
      .inbox-review-header h2 { font-size: var(--vp-typography-body-m-font-size); margin: 0; }
      .inbox-review-header button { flex-shrink: 0; }
      .inbox-review-body { padding: var(--vp-semantic-spacing-xl); min-width: 0; overflow: auto; overscroll-behavior: contain; }
      .inbox-review-body .detail-title b { font-size: var(--vp-typography-title-s-font-size); line-height: 1.4; overflow-wrap: anywhere; }
      .inbox-review-body .help-doc { line-height: 1.65; overflow-wrap: anywhere; }
      .inbox-review-body .help-doc pre, .inbox-review-body .help-doc table { max-width: 100%; overflow: auto; }
      .inbox-review-footer { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-s) var(--vp-semantic-spacing-xl); border-top: 1px solid var(--border); color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .inbox-review-footer:has(#inboxCloseNotice:empty) { display: none !important; }
      @media (max-width: 640px) {
        .inbox-review-dialog { width: calc(100vw - 16px); height: calc(100dvh - 16px); max-height: calc(100dvh - 16px); border-radius: var(--vp-semantic-border-radius-s); }
        .inbox-review-header, .inbox-review-footer { padding: var(--vp-semantic-spacing-s); }
        .inbox-review-body { padding: var(--vp-semantic-spacing-m); }
        .inbox-review-header > div { gap: var(--vp-semantic-spacing-2xs); }
        .inbox-section-head { flex-wrap: wrap; }
      }
      .inbox-history-empty { margin: 0 var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs); border: 1px dashed var(--border); border-radius: var(--vp-semantic-border-radius-main); color: var(--dim); font-size: var(--vp-typography-caption-font-size); }
      .observation-quote { margin: 0; padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs); border-inline-start: 3px solid var(--accent-soft-border); border-radius: 0 var(--vp-semantic-border-radius-main) var(--vp-semantic-border-radius-main) 0; background: var(--overlay); color: var(--text-soft); font-size: var(--vp-typography-caption-font-size); line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
      .observation-citation { color: var(--dim); font-size: var(--vp-typography-caption-font-size); overflow-wrap: anywhere; }
      .observation-relation { display: grid; gap: var(--vp-semantic-spacing-2xs); padding: var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--overlay); }
      .observation-relation span { color: var(--muted); font-size: var(--vp-typography-caption-font-size); line-height: 1.4; }
      .metadata-json { margin: var(--vp-semantic-spacing-2xs) 0 0; padding: var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--overlay); color: var(--text-soft); font-family: var(--vscode-editor-font-family); font-size: var(--vp-typography-caption-font-size); line-height: 1.4; white-space: pre-wrap; overflow-wrap: anywhere; }
      .list-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: var(--vp-semantic-spacing-s); }
      .settings-card { padding: var(--vp-semantic-spacing-s); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); }
      .my-products { display: flex; flex-wrap: wrap; gap: 6px 16px; margin-top: var(--vp-semantic-spacing-xs); }
      .you-field { display: flex; align-items: center; gap: var(--vp-semantic-spacing-xs); margin-top: var(--vp-semantic-spacing-xs); }
      .you-field[hidden] { display: none; }
      .you-field :is(.vp-select-container, .vp-input-container, select, input) { flex: 1; min-width: 0; }
      .my-product { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
      .settings-card strong { display: block; margin-bottom: var(--vp-semantic-spacing-2xs); font-size: var(--vp-typography-body-s-font-size); }
      .settings-card span { display: block; color: var(--muted); font-size: var(--vp-typography-caption-font-size); line-height: 1.5; overflow-wrap: anywhere; }
      .settings-card span.backup-failed { color: var(--vp-semantic-color-status-negative, #c4122f); }
      .indexed-files-card { grid-column: 1 / -1; }
      .indexed-files-card summary { margin-top: var(--vp-semantic-spacing-xs); color: var(--blue); cursor: pointer; font-size: var(--vp-typography-caption-font-size); }
      .indexed-files { display: grid; gap: 6px; margin: 8px 0 0; padding: 0; list-style: none; max-height: 420px; overflow: auto; }
      .indexed-files li { display: grid; gap: 1px; padding: 6px 0; border-top: 1px solid var(--border); font-size: var(--vp-typography-caption-font-size); }
      .indexed-files li span { display: inline; }
      .indexed-files code { color: var(--muted); overflow-wrap: anywhere; font-size: 11px; }
      .note-card { display: grid; gap: var(--vp-semantic-spacing-xs); min-width: 0; padding: var(--vp-semantic-spacing-s); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); color: var(--text); text-align: start; }
      .note-card:hover, .note-card.selected { border-color: var(--border-strong); background: var(--hover); }
      .note-card strong { overflow: hidden; font-size: var(--vp-typography-body-s-font-size); text-overflow: ellipsis; white-space: nowrap; }
      .note-card p { display: -webkit-box; min-height: 34px; margin: 0; overflow: hidden; color: var(--text-soft); font-size: var(--vp-typography-caption-font-size); line-height: 1.45; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
      .note-body { min-height: 220px !important; }
      .side-card { border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--panel); overflow: hidden; }
      .side-head { display: flex; justify-content: space-between; align-items: center; min-height: 40px; padding: 0 var(--vp-semantic-spacing-s); border-bottom: 1px solid var(--border); }
      .side-head h2 { margin: 0; color: var(--muted); font-size: var(--vp-typography-caption-font-size); text-transform: uppercase; }
      .side-body { padding: var(--vp-semantic-spacing-s); }
      .detail-window .side-card { border: 0; background: transparent; overflow: visible; }
      .detail-window .side-head { padding: 0 0 var(--vp-semantic-spacing-s); }
      .detail-window .side-body { padding: var(--vp-semantic-spacing-m) 0 0; }
      .detail-window [data-detail-pane] > .side-head h2 { display: none; }
      .detail-window .metrics { grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); }
      .inbox-review-footer:has(#detailWindowNotice:empty) { display: none !important; }
      #tasks .task { min-width: 0; overflow-wrap: anywhere; }
      #tasks .task > span { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
      #tasks .task strong { overflow-wrap: anywhere; }
      #tasks .title-row { flex-wrap: wrap; align-items: center; }
      #tasks .task-view-controls { flex-wrap: wrap; }
      .detail-title { display: flex; align-items: baseline; gap: var(--vp-semantic-spacing-xs); margin-bottom: var(--vp-semantic-spacing-xs); }
      .detail-title b { font-size: var(--vp-typography-body-m-font-size); }
      .detail-title span, .summary { color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .summary { margin: 0 0 var(--vp-semantic-spacing-s); line-height: 1.45; color: var(--text-soft); }
      .metrics { display: grid; grid-template-columns: 1fr 1fr; gap: var(--vp-semantic-spacing-xs); }
      .metric { min-height: 64px; padding: var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); }
      .metric span { display: block; color: var(--dim); font-size: var(--vp-typography-caption-font-size); text-transform: uppercase; }
      .metric strong { display: block; margin-top: var(--vp-semantic-spacing-xs); font-size: var(--vp-typography-subtitle-l-font-size); }
      .bar { height: 7px; border-radius: var(--vp-semantic-border-radius-full); background: var(--track); overflow: hidden; }
      .bar span { display: block; height: 100%; border-radius: inherit; }
      .feed { min-height: 0; overflow: auto; }
      .feed-item { padding: var(--vp-semantic-spacing-s); border-bottom: 1px solid var(--border); }
      .feed-item strong { display: block; margin-bottom: var(--vp-semantic-spacing-2xs); font-size: var(--vp-typography-caption-font-size); }
      .feed-item span { color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .tasks-head-actions { display: grid; justify-items: end; gap: 6px; max-width: 420px; }
      .tasks-head-actions .summary { margin: 0; text-align: end; }
      .task-ask-copy { width: 100%; box-sizing: border-box; font: inherit; font-size: 12px; }
      .task-work-item { display: grid; gap: 4px; margin: 10px 0; padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); font-size: 12.5px; }
      .task-work-item > span { color: var(--muted); line-height: 1.45; }
      .task-work-item .detail-actions { margin-top: 4px; }
      .bv-step { color: var(--muted); }
      .ac-wrap { display: grid; gap: 14px; max-width: 860px; container-type: inline-size; }
      .ac-now { margin: 0; padding: 10px 14px; border-radius: var(--vp-semantic-border-radius-main); background: var(--hover); font-size: 13.5px; line-height: 1.5; }
      .ac-now.on { background: var(--accent-soft-bg); color: var(--text); }
      .ac-choices { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 8px; }
      .ac-choice { display: grid; gap: 4px; padding: 12px 14px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--panel); color: var(--text); font: inherit; text-align: start; cursor: pointer; }
      .ac-choice b { font-size: 13.5px; }
      .ac-choice span { color: var(--muted); font-size: 12.5px; line-height: 1.45; }
      .ac-choice[aria-pressed="true"] { border-color: var(--blue); box-shadow: inset 0 0 0 1px var(--blue); }
      .ac-choice[aria-pressed="true"] b { color: var(--blue); }
      .ac-seg { display: inline-flex; flex-wrap: wrap; gap: 2px; justify-self: start; padding: 3px; border-radius: 12px; background: var(--hover); }
      .ac-seg button { display: grid; gap: 2px; max-width: 300px; padding: 7px 12px; border: 0; border-radius: 9px; background: none; color: var(--text); font: inherit; font-size: 12.5px; text-align: start; cursor: pointer; }
      .ac-seg small { color: var(--muted); font-size: 11.5px; line-height: 1.4; }
      .ac-seg button[aria-pressed="true"] { background: var(--panel); color: var(--blue); box-shadow: 0 1px 2px rgba(0, 0, 0, .08); }
      .ac-pick { display: grid; gap: 8px; }
      .ac-chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 12.5px; }
      .ac-chip { display: inline-flex; align-items: center; gap: 2px; padding: 2px 4px 2px 10px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-full); background: var(--panel); font-size: 12.5px; }
      .ac-chip.out { color: var(--muted); text-decoration: line-through; }
      .ac-x { width: 20px; height: 20px; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--muted); font: inherit; cursor: pointer; }
      .ac-x:hover { background: var(--hover); color: var(--text); }
      .ac-add { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
      .ac-input, .ac-select, .ac-date, .ac-number { min-height: 32px; box-sizing: border-box; padding: 4px 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--panel); color: var(--text); font: inherit; font-size: 12.5px; }
      .ac-input { flex: 1 1 240px; min-width: 0; }
      .ac-number { width: 110px; }
      .ac-link { padding: 0; border: 0; background: none; color: var(--blue); font: inherit; font-size: 12.5px; cursor: pointer; }
      .ac-link:hover { text-decoration: underline; }
      .ac-quiet { color: var(--muted); font-size: 12.5px; }
      p.ac-quiet, .ac-note { margin: 0; font-size: 12.5px; }
      .ac-advanced { border-top: 1px solid var(--border); padding-top: 10px; }
      .ac-advanced summary { color: var(--muted); font-size: 12.5px; cursor: pointer; }
      .ac-advanced-body { display: grid; gap: 12px; padding-top: 12px; }
      .ac-field { display: grid; grid-template-columns: 190px minmax(0, 1fr); gap: 4px 14px; align-items: start; font-size: 12.5px; }
      .ac-l { padding-top: 7px; color: var(--muted); }
      .ac-c { display: grid; gap: 4px; justify-items: start; min-width: 0; }
      .ac-dates, .ac-budget { display: inline-flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; }
      .ac-checks { display: grid; gap: 6px; }
      .ac-check { display: flex; gap: 8px; align-items: baseline; }
      .ac-actions { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; }
      .ac-foot { border-top: 1px solid var(--border); padding-top: 10px; }
      @container (max-width: 560px) { .ac-field { grid-template-columns: minmax(0, 1fr); } .ac-l { padding-top: 0; } }
      .settings-section { margin-top: var(--vp-semantic-spacing-s); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--panel); overflow: hidden; }
      .diagnostic-list { border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); overflow: hidden; }
      .task-detail { display: grid; gap: var(--vp-semantic-spacing-s); align-content: start; grid-auto-rows: max-content; }
      /* The task card: written in place, properties as one-click choices (Linear-like). */
      .detail-window .side-task > .side-head { display: none; }
      .td { gap: var(--vp-semantic-spacing-xs); container-type: inline-size; }
      .td textarea.td-title, .td textarea.td-desc, .td textarea.td-notes { display: block; width: 100%; box-sizing: border-box; resize: none; overflow: hidden; border: 1px solid transparent; border-radius: var(--vp-semantic-border-radius-s); background: transparent; color: var(--text); font: inherit; padding: 4px 8px; margin-inline-start: -8px; width: calc(100% + 16px); }
      .td textarea.td-title { font-size: var(--vp-typography-title-s-font-size, 22px); line-height: 1.3; font-weight: 700; min-height: 0; }
      .td textarea.td-desc { font-size: 14px; line-height: 1.5; color: var(--text); min-height: 44px; }
      .td textarea.td-notes { font-size: 13px; line-height: 1.5; min-height: 44px; border-color: var(--border); margin-inline-start: 0; width: 100%; padding: 8px 10px; }
      .td textarea:hover { border-color: var(--border); }
      .td textarea:focus { outline: none; border-color: var(--vp-semantic-color-border-brand); background: var(--panel); }
      .td textarea::placeholder { color: var(--dim); font-weight: 400; }
      .td-props { display: grid; gap: 2px; margin: 6px 0 4px; padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-m, 12px); }
      .td-prop { display: grid; grid-template-columns: 112px minmax(0, 1fr); align-items: center; gap: 8px; min-height: 36px; }
      .td-prop-for { align-items: start; padding-top: 6px; }
      .td-l { color: var(--muted); font-size: 13px; }
      .td-seg { display: flex; flex-wrap: wrap; gap: 4px; }
      .td-opt { border: 1px solid var(--border); background: transparent; color: var(--muted); border-radius: 999px; padding: 4px 11px; font-size: 12.5px; line-height: 1.3; cursor: pointer; }
      .td-opt:hover { border-color: var(--border-strong); color: var(--text); }
      .td-opt[aria-checked="true"] { border-color: transparent; background: var(--vp-semantic-color-container-brand, #3643ba); color: var(--vp-semantic-color-content-on-brand-neutral, #fff); font-weight: 600; }
      .td-opt-critical[aria-checked="true"] { background: var(--vp-semantic-color-status-negative, #e03131); }
      .td-opt-high[aria-checked="true"] { background: var(--vp-semantic-color-status-warning, #f08c00); color: #1a1a1a; }
      .td-opt-blocked[aria-checked="true"] { background: var(--vp-semantic-color-status-warning, #f08c00); color: #1a1a1a; }
      .td-opt-done[aria-checked="true"] { background: var(--vp-semantic-color-status-positive, #2f9e44); }
      .td-opt:focus-visible { outline: 2px solid var(--vp-semantic-color-border-brand); outline-offset: 1px; }
      .td-due { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .td input.td-date { border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-s); background: transparent; color: var(--text); font: inherit; font-size: 13px; padding: 4px 8px; }
      .td-clear { border: 0; background: none; color: var(--muted); font-size: 12.5px; cursor: pointer; text-decoration: underline; padding: 0; }
      .td-for { display: grid; gap: 6px; min-width: 0; }
      .td-links { display: flex; flex-wrap: wrap; gap: 6px; }
      .td-link { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; min-width: 0; padding: 3px 4px 3px 10px; border: 1px solid var(--border); border-radius: 999px; font-size: 12.5px; }
      .td-link small { color: var(--dim); }
      .td-link .bv-ent { color: var(--text); font-size: 12.5px; }
      .td-link .chip-x { border: 0; background: none; color: var(--muted); cursor: pointer; font-size: 14px; line-height: 1; padding: 0 6px; border-radius: 999px; }
      .td-link .chip-x:hover { background: var(--track); color: var(--text); }
      .td-none { color: var(--dim); font-size: 13px; }
      .td-add > summary { cursor: pointer; color: var(--vp-semantic-color-content-brand, var(--accent)); font-size: 12.5px; list-style: none; width: max-content; }
      .td-add > summary::-webkit-details-marker { display: none; }
      .td-add[open] { display: grid; gap: var(--vp-semantic-spacing-xs); padding: 10px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-s); }
      .td-notes-l { color: var(--muted); font-size: 13px; margin-top: 6px; }
      .td .task-work-item { margin: 6px 0 0; }
      .td-meta { margin: 4px 0 0; color: var(--dim); font-size: 12px; }
      .td-meta:empty { display: none; }
      .td-foot { display: flex; align-items: center; gap: var(--vp-semantic-spacing-m); flex-wrap: wrap; margin-top: 6px; padding-top: 12px; border-top: 1px solid var(--border); }
      .td-foot > .vp-button { margin-inline-start: auto; }
      .td-quiet { color: var(--muted) !important; }
      @container (max-width: 460px) {
        .td-prop { grid-template-columns: minmax(0, 1fr); gap: 4px; padding: 4px 0; }
        .td-foot > .vp-button { width: 100%; justify-content: center; order: -1; }
      }
      .field { display: grid; gap: var(--vp-semantic-spacing-2xs); }
      .field label { color: var(--dim); font-size: var(--vp-typography-caption-font-size); text-transform: uppercase; }
      .action-group { display: grid; gap: var(--vp-semantic-spacing-2xs); margin-top: var(--vp-semantic-spacing-s); }
      .action-group > label { color: var(--dim); font-size: var(--vp-typography-caption-font-size); text-transform: uppercase; letter-spacing: .06em; }
      .field input, .field textarea, .field select {
        width: 100%;
        min-height: 34px;
        border: 1px solid var(--border);
        border-radius: var(--vp-semantic-border-radius-main);
        background: var(--surface-2);
        padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs);
      }
      .field textarea { min-height: 96px; resize: vertical; line-height: 1.45; }
      .inbox-document textarea[data-document-content] { min-height: 280px; font-family: var(--vscode-editor-font-family, monospace); }
      .inbox-document .help-doc { padding: var(--vp-semantic-spacing-s); border: 1px solid var(--line); border-radius: var(--vp-semantic-border-radius-main); }
      /* Entity selection panel (graph): read-first layout, edit on demand. */
      #detailLegacy.hidden { display: none; }
      .ep { margin: -12px; font-size: var(--vp-typography-caption-font-size); }
      .ep-head { padding: var(--vp-semantic-spacing-s) var(--vp-semantic-spacing-s) var(--vp-semantic-spacing-s); border-bottom: 1px solid var(--border); }
      .ep-kindrow { display: flex; align-items: center; justify-content: space-between; gap: var(--vp-semantic-spacing-xs); margin-bottom: var(--vp-semantic-spacing-2xs); }
      .ep-kind { display: inline-flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); color: var(--dim); font-size: var(--vp-typography-caption-font-size); letter-spacing: .08em; text-transform: uppercase; }
      .ep-dot { width: 9px; height: 9px; border-radius: var(--vp-semantic-border-radius-full); flex: none; background: var(--dim); }
      .ep-iconbtn { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: transparent; color: var(--muted); font-size: var(--vp-typography-body-s-font-size); }
      .ep-iconbtn:hover { border-color: var(--border-strong); color: var(--text); }
      .ep-name { margin: 0 0 var(--vp-semantic-spacing-xs); font-size: var(--vp-typography-body-m-font-size); font-weight: 700; line-height: 1.3; overflow-wrap: anywhere; }
      .ep-pills { display: flex; flex-wrap: wrap; gap: var(--vp-semantic-spacing-2xs); }
      .ep-pill { display: inline-flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); padding: var(--vp-semantic-spacing-3xs) var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-full); background: var(--surface); color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .ep-pill i { width: 6px; height: 6px; border-radius: var(--vp-semantic-border-radius-full); background: currentColor; }
      .ep-pill.ok { color: var(--green); border-color: var(--vp-semantic-color-status-positive); background: var(--vp-semantic-color-status-positive-quiet); font-weight: 600; }
      .ep-pill.warn { color: var(--yellow); border-color: var(--vp-semantic-color-status-warning); background: var(--vp-semantic-color-status-warning-quiet); }
      .ep-pill.dim { color: var(--dim); }
      .ep-actions { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: var(--vp-semantic-spacing-2xs); padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-s); border-bottom: 1px solid var(--border); }
      .ep-actions button { display: flex; flex-direction: column; align-items: center; gap: var(--vp-semantic-spacing-3xs); padding: var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-2xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); color: var(--text); font-size: var(--vp-typography-caption-font-size); font-weight: 600; }
      .ep-actions button:hover { border-color: var(--accent-soft-border); background: var(--accent-soft-bg); }
      .ep-actions button span { font-size: var(--vp-typography-body-s-font-size); line-height: 1; color: var(--muted); }
      .ep-desc { padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-s); border-bottom: 1px solid var(--border); }
      .ep-desc p { margin: 0; color: var(--text-soft); line-height: 1.5; overflow-wrap: anywhere; }
      .ep-desc p.clamped { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
      .ep-linkish { margin-top: var(--vp-semantic-spacing-3xs); padding: 0; border: 0; background: none; color: var(--blue); font-size: var(--vp-typography-caption-font-size); font-weight: 600; }
      .ep-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(44px, 1fr)); border-bottom: 1px solid var(--border); }
      .ep-stat { padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-3xs) var(--vp-semantic-spacing-xs); text-align: center; }
      .ep-stat b { display: block; font-size: var(--vp-typography-body-s-font-size); line-height: 1.15; font-variant-numeric: tabular-nums; }
      .ep-stat span { display: block; color: var(--dim); font-size: var(--vp-typography-caption-font-size); letter-spacing: .04em; text-transform: uppercase; }
      .ep-stat.zero b, .ep-stat.zero span { opacity: 0.32; }
      .ep-stat.hot b { color: var(--blue); }
      .ep-tabs { display: flex; gap: var(--vp-semantic-spacing-3xs); padding: var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-s) 0; border-bottom: 1px solid var(--border); }
      .ep-tab { display: flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); margin-bottom: -1px; padding: var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs); border: 0; border-bottom: 2px solid transparent; background: none; color: var(--muted); font-size: var(--vp-typography-caption-font-size); font-weight: 600; }
      .ep-tab:hover { color: var(--text); }
      .ep-tab.active { color: var(--text); border-bottom-color: var(--active-bg); }
      .ep-count { padding: var(--vp-semantic-spacing-4xs) var(--vp-semantic-spacing-2xs); border-radius: var(--vp-semantic-border-radius-full); background: var(--surface-2); color: var(--muted); font-size: var(--vp-typography-caption-font-size); font-weight: 700; font-variant-numeric: tabular-nums; }
      .ep-tab.active .ep-count { background: var(--accent-soft-bg); color: var(--blue); }
      .ep-sec { padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-s); border-bottom: 1px solid var(--border); }
      .ep-sec:last-child { border-bottom: 0; }
      .ep-sec-title { margin: 0 0 var(--vp-semantic-spacing-xs); color: var(--dim); font-size: var(--vp-typography-caption-font-size); font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
      .ep-sec-head { display: flex; align-items: center; justify-content: space-between; gap: var(--vp-semantic-spacing-xs); margin-bottom: var(--vp-semantic-spacing-xs); }
      .ep-sec-head .ep-sec-title { margin: 0; }
      .ep-minibtn { padding: var(--vp-semantic-spacing-3xs) var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); color: var(--blue); font-size: var(--vp-typography-caption-font-size); font-weight: 700; }
      .ep-minibtn:hover { border-color: var(--accent-soft-border); }
      .ep-capture { padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); margin-bottom: var(--vp-semantic-spacing-2xs); }
      .ep-capture:last-child { margin-bottom: 0; }
      .ep-capture b { display: block; font-size: var(--vp-typography-caption-font-size); line-height: 1.4; overflow-wrap: anywhere; }
      .ep-capture span { color: var(--dim); font-size: var(--vp-typography-caption-font-size); }
      .ep-capture blockquote { margin: var(--vp-semantic-spacing-2xs) 0 0; padding-inline-start: var(--vp-semantic-spacing-xs); border-inline-start: 2px solid var(--accent-soft-border); color: var(--text-soft); font-size: var(--vp-typography-caption-font-size); line-height: 1.4; }
      .ep-chips { display: flex; flex-wrap: wrap; gap: var(--vp-semantic-spacing-2xs); }
      .ep-chip { display: inline-flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); max-width: 100%; padding: var(--vp-semantic-spacing-3xs) var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-full); background: var(--surface); color: var(--text-soft); font-size: var(--vp-typography-caption-font-size); }
      .ep-chip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .ep-relgroup { margin-bottom: var(--vp-semantic-spacing-xs); }
      .ep-relgroup:last-of-type { margin-bottom: 0; }
      .ep-relgroup-h { display: flex; align-items: baseline; gap: var(--vp-semantic-spacing-2xs); margin: 0 0 var(--vp-semantic-spacing-2xs); color: var(--dim); font-size: var(--vp-typography-caption-font-size); }
      .ep-relgroup-h b { color: var(--text); font-weight: 700; }
      .ep-relrow { display: flex; align-items: center; gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-2xs); border-radius: var(--vp-semantic-border-radius-main); }
      .ep-relrow:hover { background: var(--surface-2); }
      .ep-reldir { flex: none; width: 14px; color: var(--dim); font-size: var(--vp-typography-caption-font-size); text-align: center; }
      .ep-rellabel { flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); font-size: var(--vp-typography-caption-font-size); }
      .ep-rellabel span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .ep-reldel { flex: none; padding: var(--vp-semantic-spacing-3xs) var(--vp-semantic-spacing-2xs); border: 0; border-radius: var(--vp-semantic-border-radius-main); background: none; color: var(--red); font-size: var(--vp-typography-caption-font-size); opacity: 0; }
      .ep-relrow:hover .ep-reldel, .ep-reldel:focus-visible { opacity: 1; }
      .ep-composer { margin-top: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); display: grid; gap: var(--vp-semantic-spacing-xs); }
      .ep-foot { display: flex; flex-wrap: wrap; gap: var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-s); border-top: 1px solid var(--border); background: var(--surface); color: var(--dim); font-size: var(--vp-typography-caption-font-size); font-family: var(--vscode-editor-font-family, ui-monospace, monospace); }
      .ep-editbar { position: sticky; bottom: 0; display: flex; justify-content: flex-end; gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-s); border-top: 1px solid var(--border); background: var(--overlay); }
      .ep-edit-fields { display: grid; gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-s); }
      .ep-doc-wrap { position: relative; overflow: hidden; }
      /* Entity card: header, synthesis per kind, tabs, counters. */
      .ec-card { display: flex; flex-direction: column; min-height: 100%; }
      .ec-head { display: grid; gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-s) var(--vp-semantic-spacing-m) var(--vp-semantic-spacing-s); border-bottom: 1px solid var(--border); }
      .ec-top { display: flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); min-width: 0; }
      .ec-grow { flex: 1; }
      .ec-icon { display: inline-grid; place-items: center; width: 32px; height: 32px; padding: 0; border: 0; border-radius: var(--vp-semantic-border-radius-main); background: transparent; color: var(--muted); cursor: pointer; list-style: none; }
      .ec-icon::-webkit-details-marker { display: none; }
      .ec-icon:hover { background: var(--hover); color: var(--text); }
      .ec-more-menu { position: relative; }
      .ec-menu { position: absolute; z-index: 20; inset-inline-end: 0; top: calc(100% + 4px); display: grid; min-width: 200px; padding: var(--vp-semantic-spacing-2xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-s); background: var(--overlay); box-shadow: 0 10px 30px rgba(0,0,0,0.18); }
      .ec-menu-item { min-height: 32px; padding: 0 var(--vp-semantic-spacing-xs); border: 0; border-radius: var(--vp-semantic-border-radius-main); background: transparent; color: var(--text); font: inherit; text-align: start; cursor: pointer; }
      .ec-menu-item:hover { background: var(--hover); }
      .ec-title { margin: 0; font-size: var(--vp-typography-subtitle-l-font-size); line-height: 1.3; }
      .ec-lead { margin: 0; color: var(--text); font-size: var(--vp-typography-body-s-font-size); line-height: 1.55; white-space: pre-wrap; }
      .ec-lead.clamped { display: -webkit-box; -webkit-line-clamp: 6; -webkit-box-orient: vertical; overflow: hidden; }
      .ec-facts { display: flex; flex-wrap: wrap; gap: var(--vp-semantic-spacing-2xs); }
      .ec-facts:empty { display: none; }
      .ec-fact { padding: 2px var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-full); color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .ec-tabs { padding-inline: var(--vp-semantic-spacing-m); }
      .ec-body, .ec-sec, .lk-composer, .lk-picker, .lk-relpicker { grid-template-columns: minmax(0, 1fr); min-width: 0; }
      .lk-composer .vp-input-container, .lk-picker .control { width: 100%; max-width: 100%; min-width: 0; box-sizing: border-box; }
      .lk-result-main strong { overflow-wrap: anywhere; }
      .ec-body { flex: 1; display: grid; align-content: start; gap: var(--vp-semantic-spacing-m); padding: var(--vp-semantic-spacing-m); }
      .ec-body > .ep-sec { padding: 0; border: 0; }
      .ec-sec { display: grid; gap: var(--vp-semantic-spacing-xs); }
      .ec-sec .ep-sec-title { margin: 0; }
      .ec-chips { display: flex; flex-wrap: wrap; gap: var(--vp-semantic-spacing-2xs); align-items: center; }
      .ec-ent { display: inline-flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); max-width: 100%; min-height: 28px; padding: 0 var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-full); background: var(--surface); color: var(--text); font: inherit; font-size: var(--vp-typography-caption-font-size); cursor: pointer; }
      .ec-ent span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .ec-ent:hover { border-color: var(--accent-soft-border); background: var(--accent-soft-bg); color: var(--blue); }
      .ec-more { color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .ec-rel { display: grid; gap: var(--vp-semantic-spacing-3xs); }
      .ec-rel > span { color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .ec-row { display: flex; gap: var(--vp-semantic-spacing-xs); align-items: flex-start; padding: var(--vp-semantic-spacing-2xs) 0; border-bottom: 1px solid var(--border); }
      .ec-row:last-of-type { border-bottom: 0; }
      .ec-row strong { display: block; font-size: var(--vp-typography-caption-font-size); font-weight: 600; }
      .ec-row small { color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .ec-row-icon { flex: none; width: 16px; color: var(--muted); text-align: center; }
      .ec-row-icon.risk { color: var(--red); }
      .ec-note { margin: 0; color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .ec-kr { display: grid; gap: var(--vp-semantic-spacing-2xs); padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-s); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-s); }
      .ec-kr-top { display: flex; align-items: baseline; gap: var(--vp-semantic-spacing-xs); }
      .ec-kr-top strong, .ec-kr-top .ec-linkish { flex: 1; font-size: var(--vp-typography-caption-font-size); }
      .ec-kr small { color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .ec-bar { height: 6px; border-radius: 3px; background: var(--track); overflow: hidden; }
      .ec-bar i { display: block; height: 100%; border-radius: 3px; background: var(--blue); }
      .ec-kpi { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--vp-semantic-spacing-xs); }
      .ec-kpi strong { font-size: var(--vp-typography-subtitle-l-font-size); }
      .ec-kpi span { color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .ec-excerpt { padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-s); border-inline-start: 3px solid var(--border-strong); background: var(--surface); border-radius: 0 var(--vp-semantic-border-radius-s) var(--vp-semantic-border-radius-s) 0; }
      .ec-linkish { justify-self: start; padding: 0; border: 0; background: transparent; color: var(--blue); font: inherit; font-size: var(--vp-typography-caption-font-size); font-weight: 600; text-align: start; cursor: pointer; }
      .ec-linkish:hover { text-decoration: underline; }
      /* Link composer and links list (Links tab). */
      .lk-composer { display: grid; gap: var(--vp-semantic-spacing-s); margin-bottom: var(--vp-semantic-spacing-s); padding: var(--vp-semantic-spacing-s); border: 1px solid var(--accent-soft-border); border-radius: var(--vp-semantic-border-radius-s); background: var(--panel); }
      .lk-head { display: flex; align-items: center; justify-content: space-between; }
      .lk-sentence { display: flex; flex-wrap: wrap; align-items: center; gap: var(--vp-semantic-spacing-2xs); padding: var(--vp-semantic-spacing-xs); border-radius: var(--vp-semantic-border-radius-s); background: var(--surface); }
      .lk-ent { display: inline-flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); max-width: 100%; min-height: 32px; padding: 0 var(--vp-semantic-spacing-s); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-full); background: var(--panel); color: var(--text); font: inherit; font-size: var(--vp-typography-caption-font-size); font-weight: 600; }
      .lk-ent span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .lk-target { cursor: pointer; }
      .lk-target.empty { border-style: dashed; color: var(--muted); font-weight: 500; }
      .lk-rel { min-height: 32px; padding: 0 var(--vp-semantic-spacing-s); border: 1px dashed var(--accent-soft-border); border-radius: var(--vp-semantic-border-radius-full); background: var(--accent-soft-bg); color: var(--blue); font: inherit; font-size: var(--vp-typography-caption-font-size); font-weight: 700; cursor: pointer; }
      .lk-rel.set { border-style: solid; }
      .lk-rel:disabled { opacity: 0.5; cursor: default; }
      .lk-swap { margin-inline-start: auto; }
      .lk-picker, .lk-relpicker { display: grid; gap: var(--vp-semantic-spacing-xs); }
      .lk-picker .control { width: 100%; }
      .lk-picker .ep-sec-title, .lk-relpicker .ep-sec-title { margin: 0; }
      .lk-kinds, .lk-relchips { display: flex; flex-wrap: wrap; gap: var(--vp-semantic-spacing-2xs); }
      .lk-kind { display: inline-flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); min-height: 26px; padding: 0 var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-full); background: var(--panel); color: var(--text); font: inherit; font-size: var(--vp-typography-caption-font-size); cursor: pointer; }
      .lk-kind.on { border-color: var(--blue); background: var(--accent-soft-bg); color: var(--blue); font-weight: 700; }
      .lk-results { display: grid; gap: 2px; max-height: 280px; overflow: auto; overscroll-behavior: contain; }
      .lk-result { display: flex; align-items: center; gap: var(--vp-semantic-spacing-xs); width: 100%; padding: var(--vp-semantic-spacing-xs); border: 0; border-radius: var(--vp-semantic-border-radius-main); background: transparent; color: var(--text); font: inherit; text-align: start; cursor: pointer; }
      .lk-result:hover, .lk-result:focus-visible { background: var(--hover); }
      .lk-result-main { flex: 1; min-width: 0; display: grid; }
      .lk-result-main strong { font-size: var(--vp-typography-caption-font-size); }
      .lk-result-main small, .lk-why { color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .lk-why { color: var(--blue); white-space: nowrap; }
      .lk-result mark { background: var(--warning-soft-bg); color: inherit; border-radius: 2px; }
      .lk-relchip { min-height: 32px; padding: 0 var(--vp-semantic-spacing-s); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-full); background: var(--panel); color: var(--text); font: inherit; font-size: var(--vp-typography-caption-font-size); cursor: pointer; }
      .lk-relchip:hover { border-color: var(--blue); color: var(--blue); }
      .lk-relchip.on { border-color: var(--blue); background: var(--blue); color: var(--active-fg); font-weight: 700; }
      .lk-more > summary { cursor: pointer; color: var(--blue); font-size: var(--vp-typography-caption-font-size); font-weight: 600; }
      .lk-relall { display: grid; gap: var(--vp-semantic-spacing-xs); margin-top: var(--vp-semantic-spacing-xs); }
      .lk-relgroup { display: grid; gap: var(--vp-semantic-spacing-3xs); }
      .lk-relgroup > span { color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .lk-recap { display: grid; gap: 2px; padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-s); border-radius: var(--vp-semantic-border-radius-s); background: var(--positive-soft-bg); font-size: var(--vp-typography-caption-font-size); line-height: 1.5; }
      .lk-recap.warn { background: var(--warning-soft-bg); }
      .lk-recap small { color: var(--muted); }
      .lk-composer textarea { width: 100%; }
      .lk-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--vp-semantic-spacing-xs); }
      .lk-listhead { display: flex; align-items: center; justify-content: space-between; gap: var(--vp-semantic-spacing-xs); }
      .lk-listhead .ep-sec-title { margin: 0; }
      .lk-rows { display: grid; gap: 2px; }
      .lk-row { display: flex; align-items: center; gap: var(--vp-semantic-spacing-xs); min-height: 30px; padding: 0 var(--vp-semantic-spacing-2xs); border-radius: var(--vp-semantic-border-radius-main); }
      .lk-row:hover { background: var(--hover); }
      .lk-row-name { color: var(--text); }
      .lk-row small { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .lk-del { padding: 0 var(--vp-semantic-spacing-2xs); border: 0; background: transparent; color: var(--muted); cursor: pointer; opacity: 0; }
      .lk-row:hover .lk-del, .lk-del:focus-visible { opacity: 1; color: var(--red); }
      .pending-detail { display: block; margin: var(--vp-semantic-spacing-xs) 0; padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-s); border: 1px solid var(--accent-soft-border); border-radius: var(--vp-semantic-border-radius-main); background: var(--accent-soft-bg); color: var(--text); font-size: var(--vp-typography-caption-font-size); }
      .ec-foot { display: flex; flex-wrap: wrap; gap: var(--vp-semantic-spacing-s); padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-m); border-top: 1px solid var(--border); color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .ep-doc-wrap.clamped { max-height: 300px; }
      .ep-doc-wrap.clamped::after { content: ""; position: absolute; inset-inline-start: 0; inset-inline-end: 0; bottom: 0; height: 52px; background: linear-gradient(transparent, var(--panel)); pointer-events: none; }
      .ep-doc { font-size: var(--vp-typography-caption-font-size); line-height: 1.6; color: var(--text-soft); overflow-wrap: anywhere; }
      .ep-doc h1, .ep-doc h2, .ep-doc h3, .ep-doc h4 { color: var(--text); line-height: 1.3; }
      .ep-doc h1 { margin: 0 0 var(--vp-semantic-spacing-xs); font-size: var(--vp-typography-body-s-font-size); }
      .ep-doc h2 { margin: var(--vp-semantic-spacing-s) 0 var(--vp-semantic-spacing-2xs); font-size: var(--vp-typography-caption-font-size); }
      .ep-doc h3, .ep-doc h4 { margin: var(--vp-semantic-spacing-s) 0 var(--vp-semantic-spacing-2xs); font-size: var(--vp-typography-caption-font-size); }
      .ep-doc p { margin: 0 0 var(--vp-semantic-spacing-xs); }
      .ep-doc ul, .ep-doc ol { margin: 0 0 var(--vp-semantic-spacing-xs); padding-inline-start: var(--vp-semantic-spacing-m); }
      .ep-doc li { margin-bottom: var(--vp-semantic-spacing-3xs); }
      .ep-doc code { padding: var(--vp-semantic-spacing-4xs) var(--vp-semantic-spacing-2xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface-2); font-family: var(--vscode-editor-font-family, ui-monospace, monospace); font-size: var(--vp-typography-caption-font-size); }
      .ep-doc pre { margin: 0 0 var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface-2); overflow-x: auto; }
      .ep-doc pre code { padding: 0; border: 0; background: none; white-space: pre; }
      .ep-doc blockquote { margin: 0 0 var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-3xs) 0 var(--vp-semantic-spacing-3xs) var(--vp-semantic-spacing-xs); border-inline-start: 2px solid var(--border-strong); color: var(--muted); }
      .md-external, .md-internal {
        display: inline;
        padding: 0;
        border: 0;
        background: none;
        color: var(--blue);
        font: inherit;
        text-align: inherit;
        text-decoration: underline;
        text-underline-offset: 2px;
      }
      .md-external:hover, .md-internal:hover { color: var(--cyan); }
      .help-panel { padding: 0; overflow: hidden; }
      .help-shell {
        display: grid;
        grid-template-columns: minmax(240px, 310px) minmax(0, 1fr);
        width: 100%;
        height: 100%;
        min-height: 0;
      }
      .help-sidebar {
        display: flex;
        min-height: 0;
        flex-direction: column;
        border-inline-end: 1px solid var(--border);
        background: var(--panel);
      }
      .help-sidebar-head { display: grid; gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-m) var(--vp-semantic-spacing-m) var(--vp-semantic-spacing-s); border-bottom: 1px solid var(--border); }
      .help-sidebar-title { display: flex; align-items: baseline; justify-content: space-between; gap: var(--vp-semantic-spacing-xs); }
      .help-sidebar-title h1 { margin: 0; font-size: var(--vp-typography-subtitle-l-font-size); }
      .help-sidebar-title span { color: var(--dim); font-size: var(--vp-typography-caption-font-size); text-transform: uppercase; letter-spacing: .07em; }
      .help-sidebar-head p { margin: 0; color: var(--muted); font-size: var(--vp-typography-caption-font-size); line-height: 1.45; }
      .help-search { position: relative; }
      .help-search::before {
        content: "⌕";
        position: absolute;
        top: 50%;
        inset-inline-start: 10px;
        color: var(--dim);
        font-size: var(--vp-typography-body-m-font-size);
        transform: translateY(-52%);
        pointer-events: none;
      }
      .help-search input {
        width: 100%;
        height: 36px;
        padding: 0 var(--vp-semantic-spacing-2xl) 0 var(--vp-semantic-spacing-2xl);
        border: 1px solid var(--border);
        border-radius: var(--vp-semantic-border-radius-main);
        outline: 0;
        background: var(--surface-2);
        color: var(--text);
      }
      .help-search input:focus { border-color: var(--accent-soft-border); box-shadow: none; }
      .help-search button {
        position: absolute;
        top: 50%;
        inset-inline-end: 6px;
        width: 24px;
        height: 24px;
        border: 0;
        border-radius: var(--vp-semantic-border-radius-main);
        background: transparent;
        color: var(--muted);
        transform: translateY(-50%);
      }
      .help-search button:hover { background: var(--hover); color: var(--text); }
      .help-guide-list { min-height: 0; overflow-y: auto; padding: var(--vp-semantic-spacing-xs); }
      .help-category + .help-category { margin-top: var(--vp-semantic-spacing-s); }
      .help-category-label {
        margin: 0 var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-2xs);
        color: var(--dim);
        font-size: var(--vp-typography-caption-font-size);
        font-weight: 750;
        letter-spacing: .08em;
        text-transform: uppercase;
      }
      .help-guide {
        display: grid;
        width: 100%;
        gap: var(--vp-semantic-spacing-3xs);
        margin-bottom: var(--vp-semantic-spacing-3xs);
        padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs);
        border: 1px solid transparent;
        border-radius: var(--vp-semantic-border-radius-main);
        background: transparent;
        color: var(--text);
        text-align: start;
      }
      .help-guide:hover { border-color: var(--border); background: var(--hover); }
      .help-guide.active { border-color: var(--accent-soft-border); background: var(--accent-soft-bg); }
      .help-guide strong { font-size: var(--vp-typography-caption-font-size); line-height: 1.3; }
      .help-guide span {
        display: -webkit-box;
        overflow: hidden;
        color: var(--muted);
        font-size: var(--vp-typography-caption-font-size);
        line-height: 1.4;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
      }
      .help-search-summary { margin: 0 var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-xs); color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .help-no-results { display: grid; gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-xl) var(--vp-semantic-spacing-s); color: var(--muted); font-size: var(--vp-typography-caption-font-size); line-height: 1.5; text-align: center; }
      .help-no-results button { justify-self: center; min-height: 30px; padding: 0 var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-s); background: var(--surface-2); }
      .help-article-wrap { min-width: 0; min-height: 0; overflow-y: auto; scroll-behavior: smooth; }
      .help-article { width: min(860px, 100%); margin: 0 auto; padding: var(--vp-semantic-spacing-2xl) clamp(var(--vp-semantic-spacing-l), 5vw, var(--vp-semantic-spacing-5xl)) var(--vp-semantic-spacing-5xl); }
      .help-breadcrumb { margin: 0 0 var(--vp-semantic-spacing-xs); color: var(--dim); font-size: var(--vp-typography-caption-font-size); font-weight: 700; letter-spacing: .07em; text-transform: uppercase; }
      .help-article-title { margin: 0; font-size: clamp(var(--vp-typography-title-s-font-size), 3vw, var(--vp-typography-title-s-font-size)); line-height: 1.15; letter-spacing: -.025em; }
      .help-article-summary { max-width: 720px; margin: var(--vp-semantic-spacing-xs) 0 var(--vp-semantic-spacing-xl); color: var(--muted); font-size: var(--vp-typography-body-s-font-size); line-height: 1.55; }
      .help-banner {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: var(--vp-semantic-spacing-s);
        margin: 0 0 var(--vp-semantic-spacing-xl);
        padding: var(--vp-semantic-spacing-s) var(--vp-semantic-spacing-s);
        border: 1px solid var(--accent-soft-border);
        border-radius: var(--vp-semantic-border-radius-main);
        background: var(--accent-soft-bg);
      }
      .help-banner strong { display: block; margin-bottom: var(--vp-semantic-spacing-3xs); font-size: var(--vp-typography-caption-font-size); }
      .help-banner span { color: var(--muted); font-size: var(--vp-typography-caption-font-size); line-height: 1.4; }
      .help-banner button { min-height: 30px; padding: 0 var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface-2); color: var(--text); }
      .help-doc { color: var(--text-soft); font-size: var(--vp-typography-body-s-font-size); line-height: 1.72; overflow-wrap: anywhere; }
      .help-doc h1 { display: none; }
      .help-doc h2 { margin: var(--vp-semantic-spacing-2xl) 0 var(--vp-semantic-spacing-xs); color: var(--text); font-size: var(--vp-typography-subtitle-l-font-size); line-height: 1.3; }
      .help-doc h3 { margin: var(--vp-semantic-spacing-xl) 0 var(--vp-semantic-spacing-xs); color: var(--text); font-size: var(--vp-typography-body-m-font-size); line-height: 1.35; }
      .help-doc h4 { margin: var(--vp-semantic-spacing-l) 0 var(--vp-semantic-spacing-xs); color: var(--text); font-size: var(--vp-typography-body-s-font-size); line-height: 1.35; }
      .help-doc p { margin: 0 0 var(--vp-semantic-spacing-s); }
      .help-doc ul, .help-doc ol { margin: 0 0 var(--vp-semantic-spacing-m); padding-inline-start: var(--vp-semantic-spacing-xl); }
      .help-doc li { margin: var(--vp-semantic-spacing-2xs) 0; padding-inline-start: var(--vp-semantic-spacing-3xs); }
      .help-doc blockquote { margin: var(--vp-semantic-spacing-m) 0; padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-s); border-inline-start: 3px solid var(--blue); background: var(--surface); color: var(--text-soft); }
      .help-doc code { padding: var(--vp-semantic-spacing-3xs) var(--vp-semantic-spacing-2xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface-2); font-family: var(--vscode-editor-font-family, ui-monospace, monospace); font-size: var(--vp-typography-caption-font-size); }
      .help-doc pre { margin: var(--vp-semantic-spacing-m) 0; padding: var(--vp-semantic-spacing-s) var(--vp-semantic-spacing-s); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface-2); overflow-x: auto; }
      .help-doc pre code { padding: 0; border: 0; background: none; white-space: pre; }
      .help-doc .md-table-wrap { max-width: 100%; margin: var(--vp-semantic-spacing-m) 0; overflow-x: auto; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); }
      .help-doc table { width: 100%; border-collapse: collapse; min-width: 560px; background: var(--surface); }
      .help-doc th, .help-doc td { padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-s); border-inline-end: 1px solid var(--border); border-bottom: 1px solid var(--border); text-align: start; vertical-align: top; }
      .help-doc th:last-child, .help-doc td:last-child { border-inline-end: 0; }
      .help-doc tr:last-child td { border-bottom: 0; }
      .help-doc th { color: var(--text); font-size: var(--vp-typography-caption-font-size); background: var(--surface-2); }
      .help-release-notes { margin-bottom: var(--vp-semantic-spacing-xl); padding: var(--vp-semantic-spacing-s) var(--vp-semantic-spacing-m); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); }
      .help-release-notes h2 { margin-top: 0; font-size: var(--vp-typography-body-m-font-size); }
      .help-release-notes p:last-child, .help-release-notes ul:last-child { margin-bottom: 0; }
      .nav button[data-view="help"] { position: relative; }
      .nav button[data-view="help"].has-update::after {
        content: "";
        position: absolute;
        top: 5px;
        inset-inline-end: 5px;
        width: 7px;
        height: 7px;
        border: 2px solid var(--rail-bg);
        border-radius: var(--vp-semantic-border-radius-full);
        background: var(--blue);
      }
      .ep-doc-page { margin-bottom: var(--vp-semantic-spacing-s); }
      .ep-doc-page:last-child { margin-bottom: 0; }
      .ep-doc-meta { display: flex; align-items: center; justify-content: space-between; gap: var(--vp-semantic-spacing-xs); margin: 0 0 var(--vp-semantic-spacing-2xs); color: var(--dim); font-size: var(--vp-typography-caption-font-size); font-family: var(--vscode-editor-font-family, ui-monospace, monospace); }
      .ep-discovery-lifecycle { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--vp-semantic-spacing-2xs); }
      .ep-discovery-field { padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); }
      .ep-discovery-field span { display: block; margin-bottom: var(--vp-semantic-spacing-3xs); color: var(--dim); font-size: var(--vp-typography-caption-font-size); letter-spacing: .06em; text-transform: uppercase; }
      .ep-discovery-field b { display: block; overflow-wrap: anywhere; font-size: var(--vp-typography-caption-font-size); }
      .ep-discovery-criteria { margin: var(--vp-semantic-spacing-xs) 0 0; padding-inline-start: var(--vp-semantic-spacing-m); color: var(--text-soft); line-height: 1.45; }
      .ep-discovery-criteria li { margin-bottom: var(--vp-semantic-spacing-3xs); }
      /* Settings › Taxonomy manager */
      .tax-tabs { display: flex; gap: var(--vp-semantic-spacing-2xs); margin-bottom: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-2xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); width: fit-content; }
      .tax-tabs button { min-width: 120px; height: 28px; border: 1px solid transparent; border-radius: var(--vp-semantic-border-radius-main); background: transparent; color: var(--muted); font: inherit; font-size: var(--vp-typography-caption-font-size); }
      .tax-tabs button.active { background: var(--active-bg); color: var(--active-fg); }
      .tax-banner { margin: 0 0 var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); color: var(--muted); font-size: var(--vp-typography-caption-font-size); line-height: 1.5; }
      .tax-banner b { color: var(--text); }
      .tax-sec-head { display: flex; align-items: center; justify-content: space-between; gap: var(--vp-semantic-spacing-xs); margin: var(--vp-semantic-spacing-s) 0 var(--vp-semantic-spacing-2xs); }
      .tax-sec-head label { color: var(--dim); font-size: var(--vp-typography-caption-font-size); text-transform: uppercase; letter-spacing: .06em; }
      .tax-intro { margin: 0 0 var(--vp-semantic-spacing-xs); color: var(--muted); font-size: 12.5px; line-height: 1.5; max-width: 760px; }
      .tax-group { margin-top: var(--vp-semantic-spacing-s); }
      .tax-group .tax-sec-head { align-items: flex-end; border-bottom: 1px solid var(--border); padding-bottom: 6px; margin: 0 0 4px; }
      .tax-group h3 { margin: 0; font-size: 13.5px; }
      .tax-group .tax-sec-head p { margin: 2px 0 0; color: var(--muted); font-size: 12px; }
      .tax-count { color: var(--muted); font-weight: 400; font-size: 12px; }
      .tax-usage.none { color: var(--dim); font-family: inherit; }
      #taxonomyBody { container-type: inline-size; }
      @container (max-width: 560px) {
        #taxonomyBody .tax-row { flex-wrap: wrap; row-gap: 4px; }
        #taxonomyBody .tax-main { flex: 1 1 calc(100% - 24px); }
        #taxonomyBody .tax-row > .tax-usage { margin-inline-start: 18px; margin-inline-end: auto; }
      }
      .tax-row { display: flex; align-items: center; gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-xs); border-radius: var(--vp-semantic-border-radius-main); }
      .tax-row:hover { background: var(--surface); }
      .tax-dot { width: 10px; height: 10px; border-radius: var(--vp-semantic-border-radius-full); flex: none; background: var(--dim); }
      .tax-main { flex: 1; min-width: 0; }
      .tax-title { display: flex; align-items: baseline; gap: var(--vp-semantic-spacing-xs); }
      .tax-title b { font-size: var(--vp-typography-caption-font-size); }
      .tax-title code { font-family: var(--vscode-editor-font-family, ui-monospace, monospace); font-size: var(--vp-typography-caption-font-size); color: var(--dim); }
      .tax-desc { margin: var(--vp-semantic-spacing-4xs) 0 0; color: var(--muted); font-size: var(--vp-typography-caption-font-size); line-height: 1.45; }
      .tax-usage { flex: none; font-family: var(--vscode-editor-font-family, ui-monospace, monospace); font-size: var(--vp-typography-caption-font-size); color: var(--muted); font-variant-numeric: tabular-nums; }
      .tax-badge { flex: none; font-size: var(--vp-typography-caption-font-size); font-weight: 700; letter-spacing: .05em; text-transform: uppercase; padding: var(--vp-semantic-spacing-3xs) var(--vp-semantic-spacing-xs); border-radius: var(--vp-semantic-border-radius-full); border: 1px solid var(--border); color: var(--muted); background: var(--surface); }
      .tax-badge.custom { border-color: var(--accent-soft-border); background: var(--accent-soft-bg); color: var(--blue); }
      .tax-actions { flex: none; display: flex; gap: var(--vp-semantic-spacing-2xs); align-items: center; }
      .tax-lock { flex: none; color: var(--dim); font-size: var(--vp-typography-caption-font-size); cursor: help; }
      .tax-box { margin: var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xl); padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-s); border: 1px solid var(--vp-semantic-color-status-warning); border-radius: var(--vp-semantic-border-radius-main); background: var(--vp-semantic-color-status-warning-quiet); font-size: var(--vp-typography-caption-font-size); display: grid; gap: var(--vp-semantic-spacing-xs); }
      .tax-box p { margin: 0; line-height: 1.5; }
      .tax-box-row { display: flex; gap: var(--vp-semantic-spacing-xs); align-items: center; flex-wrap: wrap; }
      .tax-box-row select { min-height: 28px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface-2); color: var(--text); padding: var(--vp-semantic-spacing-3xs) var(--vp-semantic-spacing-xs); font: inherit; font-size: var(--vp-typography-caption-font-size); }
      .tax-box-row label { display: inline-flex; align-items: center; gap: var(--vp-semantic-spacing-2xs); font-size: var(--vp-typography-caption-font-size); color: var(--text); }
      .tax-form { margin: var(--vp-semantic-spacing-xs) 0; padding: var(--vp-semantic-spacing-s); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); display: grid; gap: var(--vp-semantic-spacing-xs); }
      .tax-form .hint { color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .tax-form .hint b { color: var(--yellow); }
      .tax-swatches { display: flex; gap: var(--vp-semantic-spacing-2xs); flex-wrap: wrap; }
      .tax-swatch { width: 22px; height: 22px; border-radius: var(--vp-semantic-border-radius-full); border: 2px solid transparent; cursor: pointer; padding: 0; }
      .tax-swatch.sel { border-color: var(--text); box-shadow: none; }
      .tax-relgroup { margin: var(--vp-semantic-spacing-3xs) 0; color: var(--muted); font-size: var(--vp-typography-caption-font-size); line-height: 1.6; }
      .tax-relgroup b { color: var(--dim); font-size: var(--vp-typography-caption-font-size); font-weight: 700; letter-spacing: .05em; text-transform: uppercase; }
      .tax-toggle { display: block; width: 100%; text-align: start; border: 0; background: none; color: var(--muted); font-size: var(--vp-typography-caption-font-size); padding: var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-xs); cursor: pointer; border-radius: var(--vp-semantic-border-radius-main); }
      .tax-toggle:hover { background: var(--surface); color: var(--text); }
      .entity-edit-grid { display: grid; grid-template-columns: 1fr 1fr; gap: var(--vp-semantic-spacing-xs); }
      .entity-relation-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--vp-semantic-spacing-xs); padding: var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); }
      .entity-relation-row strong { display: block; overflow-wrap: anywhere; font-size: var(--vp-typography-caption-font-size); }
      .entity-relation-row span { display: block; margin-top: var(--vp-semantic-spacing-3xs); color: var(--muted); font-size: var(--vp-typography-caption-font-size); overflow-wrap: anywhere; }
      .link-preview { padding: var(--vp-semantic-spacing-xs); border: 1px solid var(--accent-soft-border); border-radius: var(--vp-semantic-border-radius-main); background: var(--accent-soft-bg); color: var(--text); font-size: var(--vp-typography-caption-font-size); line-height: 1.45; overflow-wrap: anywhere; }
      details.field summary { color: var(--dim); font-size: var(--vp-typography-caption-font-size); text-transform: uppercase; cursor: pointer; }
      details.field textarea { margin-top: var(--vp-semantic-spacing-2xs); }
      .diff-view { display: grid; gap: 0; max-height: 360px; overflow: auto; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface-2); font-family: var(--vscode-editor-font-family, ui-monospace, SFMono-Regular, Menlo, monospace); font-size: var(--vp-typography-caption-font-size); line-height: 1.45; }
      .diff-line { display: grid; grid-template-columns: 26px minmax(0, 1fr); gap: var(--vp-semantic-spacing-xs); min-height: 20px; padding: var(--vp-semantic-spacing-3xs) var(--vp-semantic-spacing-xs); white-space: pre-wrap; overflow-wrap: anywhere; border-bottom: 1px solid var(--vp-semantic-color-border-quiet); }
      .diff-line.add { background: var(--vp-semantic-color-status-positive-quiet); color: var(--text); }
      .diff-line.remove { background: var(--vp-semantic-color-status-negative-quiet); color: var(--text); }
      .diff-line.context { color: var(--muted); }
      .diff-prefix { color: var(--dim); user-select: none; }
      .menu-control { display: grid; gap: var(--vp-semantic-spacing-2xs); }
      .menu-button, .menu-option {
        width: 100%;
        min-height: 34px;
        border: 1px solid var(--border);
        border-radius: var(--vp-semantic-border-radius-s);
        background: var(--surface-2);
        padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs);
        text-align: start;
      }
      .menu-button { display: flex; align-items: center; justify-content: space-between; gap: var(--vp-semantic-spacing-s); font-weight: 650; }
      .menu-button:hover, .menu-control.open .menu-button { border-color: var(--border-strong); background: var(--track); }
      .menu-chevron { color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .menu-options {
        display: none;
        gap: var(--vp-semantic-spacing-3xs);
        padding: var(--vp-semantic-spacing-2xs);
        border: 1px solid var(--border);
        border-radius: var(--vp-semantic-border-radius-s);
        background: var(--overlay);
      }
      .menu-control.open .menu-options { display: grid; }
      .menu-option { min-height: 30px; color: var(--muted); }
      .menu-option:hover, .menu-option.selected { border-color: var(--accent-soft-border); background: var(--accent-soft-bg); color: var(--text); }
      .task-link-picker { display: grid; gap: var(--vp-semantic-spacing-2xs); }
      .task-link-picker-panel { display: none; gap: var(--vp-semantic-spacing-xs); grid-auto-rows: max-content; align-content: start; max-height: 420px; overflow: auto; padding: var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-s); background: var(--overlay); }
      .task-link-picker.open .task-link-picker-panel { display: grid; }
      .task-link-picker-summary { color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .task-link-section { border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface); overflow: hidden; }
      .task-link-section-head { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--vp-semantic-spacing-2xs); min-height: 34px; padding: var(--vp-semantic-spacing-2xs); cursor: pointer; }
      .task-link-section-head:hover { background: var(--surface-2); }
      .task-link-section-toggle { min-width: 0; display: flex; align-items: center; gap: var(--vp-semantic-spacing-xs); border: 0; background: transparent; color: var(--text); text-align: start; }
      .task-link-section-toggle span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--vp-typography-caption-font-size); font-weight: 700; text-transform: capitalize; }
      .task-link-section-toggle small { color: var(--muted); font-size: var(--vp-typography-caption-font-size); }
      .task-link-section-body { display: grid; gap: var(--vp-semantic-spacing-2xs); padding: 0 var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-xs); }
      .task-link-options { display: grid; gap: var(--vp-semantic-spacing-2xs); max-height: 220px; overflow: auto; padding-inline-end: var(--vp-semantic-spacing-3xs); }
      .task-link-option { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--vp-semantic-spacing-xs); min-height: 32px; padding: var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-xs); border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface-2); color: var(--muted); text-align: start; }
      .task-link-option:hover, .task-link-option.selected { border-color: var(--accent-soft-border); background: var(--accent-soft-bg); color: var(--text); }
      .task-link-option span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .task-link-option small { color: var(--dim); font-size: var(--vp-typography-caption-font-size); }
      .detail-actions { display: flex; justify-content: flex-end; gap: var(--vp-semantic-spacing-xs); }
      .link-entity { display: grid; gap: var(--vp-semantic-spacing-xs); margin-top: var(--vp-semantic-spacing-s); padding-top: var(--vp-semantic-spacing-s); border-top: 1px solid var(--border); }
      .link-entity-label { color: var(--dim); font-size: var(--vp-typography-caption-font-size); text-transform: uppercase; letter-spacing: .06em; }
      .link-entity-row { display: grid; grid-template-columns: minmax(0, auto) minmax(0, 1fr); gap: var(--vp-semantic-spacing-xs); }
      .link-select { width: 100%; min-height: 34px; border: 1px solid var(--border); border-radius: var(--vp-semantic-border-radius-main); background: var(--surface-2); color: var(--text); padding: var(--vp-semantic-spacing-2xs) var(--vp-semantic-spacing-xs); font: inherit; }
      .link-select:focus { outline: none; border-color: var(--border-strong); }
      .empty { display: grid; place-items: center; height: 100%; color: var(--muted); }
      @media (max-width: 1180px) {
        body { overflow: auto; }
        .app { grid-template-columns: 58px minmax(0, 1fr); height: auto; min-height: 100vh; }
        .rail {
          position: sticky;
          top: 0;
          z-index: 10;
          height: 100vh;
        }
        .shell {
          grid-template-rows: auto minmax(0, 1fr);
          min-height: 100vh;
        }
        .topbar {
          grid-template-columns: minmax(0, 1fr) auto;
          height: auto;
          min-height: 56px;
          padding: var(--vp-semantic-spacing-xs) var(--vp-semantic-spacing-s);
        }
        .brand {
          min-width: 0;
        }
        .brand strong,
        .brand span {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .map-toolbar {
          grid-column: 1 / -1;
          overflow-x: auto;
        }
        .toolbar:last-child {
          justify-content: flex-end;
        }
        .scope-tabs {
          max-width: 100%;
          overflow-x: auto;
        }
        .content { grid-template-columns: 1fr; grid-template-rows: none; }
        .stage {
          overflow: visible;
        }
        .panel.active {
          height: auto;
          min-height: 0;
        }
        .panel[data-panel="map"].active {
          min-height: 520px;
        }
        #graph {
          min-height: 520px;
        }
        .list-panel {
          padding: var(--vp-semantic-spacing-s);
        }
        .help-panel { padding: 0; }
        .title-row {
          align-items: flex-start;
        }
        .columns {
          min-width: 0;
          grid-template-columns: 1fr;
          gap: var(--vp-semantic-spacing-xs);
        }
        .lane {
          min-height: 0;
        }
        .task {
          width: auto;
        }
        .proposal {
          grid-template-columns: 1fr;
          align-items: stretch;
        }
        .proposal-actions {
          justify-content: flex-start;
        }
        .help-shell { grid-template-columns: minmax(210px, 270px) minmax(0, 1fr); }
      }
      @media (max-width: 680px) {
        .nav button::after {
          display: none;
        }
        .topbar {
          grid-template-columns: 1fr;
        }
        .toolbar,
        .toolbar:last-child {
          justify-content: flex-start;
        }
        .control {
          width: 100%;
          min-width: 0;
        }
        .title-row {
          flex-direction: column;
        }
        .metrics {
          grid-template-columns: 1fr;
        }
        .help-panel { overflow: auto; }
        .help-shell { display: block; height: auto; }
        .help-sidebar { border-inline-end: 0; border-bottom: 1px solid var(--border); }
        .help-guide-list { max-height: 300px; }
        .help-article-wrap { overflow: visible; }
        .help-article { padding: var(--vp-semantic-spacing-xl) var(--vp-semantic-spacing-m) var(--vp-semantic-spacing-4xl); }
        .help-banner { grid-template-columns: 1fr; }
      }
      ${memoryExplorerCss}
      ${require("node:fs").readFileSync(require("node:path").join(__dirname,"career-page.css"),"utf8")}
      ${require("node:fs").readFileSync(require("node:path").join(__dirname,"board-view.css"),"utf8")}
      ${require("node:fs").readFileSync(require("node:path").join(__dirname,"product-page.css"),"utf8")}
      ${require("node:fs").readFileSync(require("node:path").join(__dirname,"notes-page.css"),"utf8")}
      ${assets.vitaminPlayCss ? "}" : ""}
    </style>
  </head>
  <body>
    <main class="app">
      <aside class="rail">
        <div class="logo" title="OneAgent"><div class="logo-mark"><span></span><span></span><span></span><span></span></div></div>
        <nav class="nav">
          <button data-view="today" title="Today">★</button>
          <button class="active" data-view="map" title="Memory · graph and list">⌘</button>
          <button data-view="priorities" title="Priorities" aria-label="Priorities">!</button>
          <button data-view="product" title="Product · work items, roadmap, shared sheets" aria-label="Product">◆</button>
          <button data-view="career" title="My mission · one-to-ones and review" aria-label="My mission">◎</button>
          <button data-view="tasks" title="Tasks">✓</button>
          <button data-view="notes" title="Notes">✎</button>
          <button data-view="inbox" title="Inbox">↧</button>
          <button data-view="help" title="Help and guides" aria-label="Help and guides">?</button>
          <button data-view="settings" title="Settings">⚙</button>
        </nav>
        <div class="rail-foot"><button id="refresh" title="Refresh">↻</button><button id="themeToggle" title="Toggle light / dark theme" aria-label="Toggle light or dark theme">◐</button></div>
      </aside>
      <section class="shell">
        <header class="topbar map-active">
          <div id="agentAccessBanner" class="agent-access" role="status" hidden><span id="agentAccessText"></span><button type="button" class="memory-button" id="agentAccessReset" title="Clear the filters and give the agent access to the whole memory again">Whole memory</button></div>
          <div class="brand"><strong>OneAgent</strong><span id="scope"></span></div>
          <div class="toolbar map-toolbar">
            <div class="view-preset" id="graphViewControls">
              <select class="control" id="graphViewPreset" title="Saved graph views — presets of every graph filter for a task or topic"><option value="">View: none</option></select>
              <button class="control view-action" id="graphViewSaveAs" title="Save the current view as a new preset">＋</button>
              <button class="control view-action" id="graphViewUpdate" title="Update this view with the current filters" style="display:none">✓</button>
              <button class="control view-action" id="graphViewRename" title="Rename this view" style="display:none">✎</button>
              <button class="control view-action" id="graphViewDuplicate" title="Duplicate this view" style="display:none">⧉</button>
              <button class="control view-action" id="graphViewCompare" title="Compare this view" style="display:none">⇄</button>
              <button class="control view-action" id="graphViewDelete" title="Delete this view" style="display:none">✕</button>
            </div>
            <div class="scope-tabs" role="tablist" aria-label="Graph perspective">
              <button class="tab" data-graph-mode="map" title="Full graph for the active scope">Overview</button>
              <button class="tab active" data-graph-mode="focus" title="Memory around the focused entity">Focus</button>
              <button class="tab" data-graph-mode="deps" title="Focused product and related products">Dependencies</button>
            </div>
            <div class="scope-tabs" role="tablist" aria-label="Graph interaction mode">
              <button class="tab active" data-graph-select="navigate" title="Click selects and inspects a node">Navigate</button>
              <button class="tab" data-graph-select="context" title="Click toggles a node into the agent context">Context</button>
            </div>
            <div class="scope-tabs" role="tablist" aria-label="Nodes outside the context" id="graphIsolateTabs" style="display:none">
              <button class="tab active" data-graph-isolate="show" title="Show every node normally">Show</button>
              <button class="tab" data-graph-isolate="dim" title="Dim nodes outside the context (still clickable to add)">Dim</button>
              <button class="tab" data-graph-isolate="hide" title="Hide nodes outside the context">Hide</button>
            </div>
            <div class="scope-tabs" role="tablist" aria-label="Links of the workspace owner (me)" id="selfLinksTabs" style="display:none">
              <button class="tab active" data-self-links="show" title="Show my links normally">★ Show</button>
              <button class="tab" data-self-links="fade" title="Fade my links to declutter the graph">★ Fade</button>
              <button class="tab" data-self-links="hide" title="Hide my links entirely (my node stays visible)">★ Hide</button>
            </div>
            <select class="control" id="graphLayoutMode" title="Graph layout algorithm"><option value="force">Layout: force</option><option value="hierarchy">Layout: hierarchy</option><option value="circle">Layout: circle</option><option value="grid">Layout: grid</option></select>
            <select class="control" id="graphGroupMode" title="Group visible nodes without changing the memory graph"><option value="none">Group: none</option><option value="auto">Group: auto</option><option value="by_type">Group: type</option></select>
          </div>
          <div class="toolbar"><div class="graph-search"><input class="control" id="filter" placeholder="Find or filter nodes" autocomplete="off"><div class="graph-search-results" id="graphSearchResults" hidden></div></div><div class="hidden-mode" id="graphHiddenModeToggle" title="What to do with nodes hidden by filters: remove them or keep them as faded ghosts"><span>Hidden</span><button type="button" data-hidden-mode="hide" class="active">Hide</button><button type="button" data-hidden-mode="fade">Fade</button></div><div class="operation" id="operationStatus"></div><button class="control" id="curationQueueBadge" style="display:none" title="Documents the agent has not read yet: see them in Inbox → All documents"></button></div>
        </header>
        <div class="content">
          <section class="stage">
            <section class="panel active graph-stage" data-panel="map">
              <div id="graphCanvas" aria-label="OneAgent Graph 2D and 3D"></div>
              <svg id="graph" role="img" aria-label="OneAgent Graph">
                <defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="rgba(244,241,234,0.34)"></path></marker></defs>
                <g id="graphLayer"></g>
              </svg>
              <div class="legend" id="legend"></div>
              <nav class="graph-level" id="graphLevelBar" aria-label="Where you are in the graph" hidden></nav>
              <div class="graph-legend" id="graphLegend" hidden></div>
              <aside class="graph-side" id="graphSidePanel" aria-live="polite" hidden></aside>
              <div class="graph-filter-panel" id="graphFilterPanel"></div>
              <aside class="graph-context-panel" id="graphContextPanel" aria-label="Context View and Context Pack" hidden></aside>
              <div class="graph-tools"><button id="zoomOut" title="Zoom out">−</button><button id="zoomIn" title="Zoom in">+</button><button id="zoomReset" title="Reset view">Fit</button><button id="openFullCockpit" title="Open cockpit in an editor tab">↗</button><button id="openSidebarCockpit" title="Focus the docked cockpit view">▣</button><button id="refreshGraphify" title="Refresh Graphify">G↻</button></div>
              <div class="graph-context-menu" id="graphContextMenu" hidden></div>
              <button type="button" class="graph-visibility-chip" id="graphVisibilityChip" title="How many nodes the current filters show, fade and hide — click for the breakdown"></button>
              <div class="graph-visibility-breakdown" id="graphVisibilityBreakdown" hidden></div>
            </section>
            <section class="panel list-panel" data-panel="priorities"><div id="priorities"></div></section>
            <section class="panel list-panel" data-panel="product"><div id="product"></div></section>
            <section class="panel list-panel" data-panel="career"><div id="career"></div></section>
            <section class="panel list-panel" data-panel="tasks"><div id="tasks"></div></section>
            <section class="panel list-panel" data-panel="notes"><div id="notes"></div></section>
            <section class="panel list-panel" data-panel="inbox"><div id="inbox"></div></section>
            <section class="panel list-panel help-panel" data-panel="help"><div id="help"></div></section>
            <section class="panel list-panel" data-panel="settings"><div id="settings"></div><section class="settings-workflows" id="workflowSettingsWrap" hidden><div id="workflowSettings"></div></section></section>
            <section class="panel list-panel" data-panel="workspace"><div id="workspace"></div></section>
            <section class="panel list-panel" data-panel="today"><div id="today"></div></section>
          </section>

        </div>
      </section>
      <dialog id="detailWindow" class="inbox-review-dialog detail-window" aria-labelledby="detailWindowTitle">
        <header class="inbox-review-header"><h2 id="detailWindowTitle">Detail</h2><button type="button" class="action" id="detailWindowClose">Close ×</button></header>
        <div class="inbox-review-body"><div class="detail-panes">
            <section class="side-card side-graph" data-detail-pane="map" hidden>
              <div class="side-head"><h2>Selection</h2><span class="chip"><i class="dot" id="detailDot"></i><span id="detailType">none</span></span></div>
              <div class="side-body">
                <div id="detailLegacy">
                  <div class="detail-title"><b id="detailTitle">No selection</b><span id="detailStatus"></span></div>
                  <p class="summary" id="detailSummary">Select an entity or relation to inspect and edit it.</p>
                  <div class="metrics"><div class="metric"><span>Provider</span><strong id="detailProvider">-</strong></div><div class="metric"><span>Confidence</span><strong id="detailConfidence">-</strong></div></div>
                </div>
                <div id="detailExtra"></div>
              </div>
            </section>
            <section class="side-card side-task" data-detail-pane="tasks" hidden>
              <div class="side-head"><h2>Task Detail</h2><span class="chip" id="taskDetailStatus">none</span></div>
              <div class="side-body" id="taskDetail"></div>
            </section>
            <section class="side-card side-notes" data-detail-pane="notes" hidden>
              <div class="side-head"><h2>Note</h2><span class="chip" id="noteDetailStatus">none</span></div>
              <div class="side-body" id="noteDetail"></div>
            </section>
            <section class="side-card side-settings" data-detail-pane="settings" hidden>
              <div class="side-head"><h2>Runtime Actions</h2><span class="chip">local</span></div>
              <div class="side-body" id="settingsDetail"></div>
            </section>
          </div></div>
        <footer class="inbox-review-footer"><span id="detailWindowNotice" role="status"></span><button type="button" class="action" id="detailWindowDiscard" hidden>Discard changes and close</button></footer>
      </dialog>
      <dialog id="inboxReviewDialog" class="inbox-review-dialog" aria-labelledby="inboxReviewTitle">
        <header class="inbox-review-header"><div><h2 id="inboxReviewTitle">Review the proposal</h2><span class="chip" id="inboxDetailStatus">none</span></div><button type="button" class="action" id="inboxCloseReview" aria-label="Close the review">Close ×</button></header>
        <div id="inboxDetail" class="inbox-review-body"></div>
        <footer class="inbox-review-footer"><span id="inboxCloseNotice" role="status"></span><button type="button" class="action" id="inboxDiscardClose" hidden>Discard changes and close</button></footer>
      </dialog>
      <div class="live-toast" id="liveToast" role="status" aria-live="polite"></div>
    </main>
    ${assets.hostBridgeScript ? `<script nonce="${escapeHtmlAttribute(nonce)}" src="${escapeHtmlAttribute(assets.hostBridgeScript)}"></script>` : ""}
    ${graphViewerTag}
    <script nonce="${escapeHtmlAttribute(nonce)}">
      ${vitaminPlayEnhancer()}
      const hostApi = typeof acquireVsCodeApi === "function" ? acquireVsCodeApi() : undefined;
      const vscode = hostApi ? { postMessage: message => hostApi.postMessage({ ...message, cockpitPage: activeCockpitView }) } : undefined;
      let state = ${data};
      let memoryExplorer;
      let memoryViewRequest = 0, memoryViewPending;
      function selectMemoryView(id, layout) {
        if (memoryViewPending) return;
        memoryViewPending = { requestId: ++memoryViewRequest, layout };
        renderMemoryAccessStatus();
        vscode?.postMessage({ type: "selectMemoryView", id: id || undefined, requestId: memoryViewRequest });
      }
      function resetMemoryView() { selectMemoryView(undefined, "list"); }
      document.querySelector("#agentAccessReset")?.addEventListener("click", () => resetMemoryView());
      function renderMemoryAccessStatus() {
        const scope = state.contextScope?.scope;
        // Limited access must be visible on every page, not only in the view menu.
        const banner = document.querySelector("#agentAccessBanner");
        if (banner) {
          const limited = !memoryViewPending && scope?.mode === "strict";
          banner.hidden = !limited;
          if (limited) {
            const names = (scope.selectedEntities || []).map(ref => (state.entities || []).find(entity => entity.kind === ref.kind && entity.id === ref.id)?.label || refLabel(ref.kind + ":" + ref.id));
            banner.querySelector("#agentAccessText").innerHTML = "<strong>Agent access limited to " + escapeHtml(names.join(", ") || "a selection") + ".</strong> In the chat, it only reads and changes this selection and what is linked to it; what you ask it to add is always saved.";
          }
        }
        const label = document.querySelector("#memoryAccessStatus");
        if (!label) return;
        label.textContent = memoryViewPending ? "Agent access: updating…" : scope?.mode === "strict" ? "Agent access: limited to " + (scope.selectedEntities || []).map(ref => refLabel(ref.kind + ":" + ref.id)).join(", ") : "Agent access: whole memory";
        label.title = label.textContent;
        label.dataset.restricted = String(scope?.mode === "strict");
        document.querySelectorAll("[data-memory-view], #graphViewPreset, #memoryResetAll, #memoryNewView, #agentAccessReset").forEach(button => { button.disabled = Boolean(memoryViewPending); });
      }
      const defaultContextTokenBudget = Math.max(0, Number(state.contextTokenBudget) || 0);
      function contextTokenBudgetOrDefault(value) {
        const parsed = Number(value);
        return !Number.isFinite(parsed)
          ? defaultContextTokenBudget
          : Math.max(0, parsed);
      }
      let graphPerspective = "focus";
      let graphSelectionMode = "navigate";
      let graphIsolateMode = "show";
      let selfLinksMode = "show";
      let cockpitTheme = normalizeCockpitTheme(state && state.cockpitTheme);
      function normalizeCockpitTheme(value) { return value === "dark" ? "dark" : "light"; }
      let selectedNodeId = undefined;
      let selectedRelationId = undefined;
      let entityPanelUi = { ref: undefined, tab: undefined, editing: false, composerOpen: false, descExpanded: false, expandedDocs: {} };
      let taxonomyUi = { tab: "entities", kindFormOpen: false, editKindId: undefined, mergeKindId: undefined, relFormOpen: false, formalizeType: undefined, mergeRelType: undefined };
      let selectedTaskId = undefined;
      let selectedNoteId = undefined;
      let activeCockpitView = "today";
      let cockpitRendered = false;
      const staleCockpitPages = new Set();
      const pendingPageRefreshes = new Set();
      function invalidateCockpitPages(except = []) {
        for (const element of document.querySelectorAll("[data-panel]")) {
          if (!except.includes(element.dataset.panel)) staleCockpitPages.add(element.dataset.panel);
        }
      }
      function refreshStalePage() {
        const page = activeCockpitView;
        if ((page === "priorities" || page === "career") || !staleCockpitPages.has(page) || pendingPageRefreshes.has(page)) return;
        pendingPageRefreshes.add(page);
        vscode?.postMessage({ type: "refresh" });
      }
      let selectedDocumentationId = state.documentation?.defaultGuideId;
      let documentationSearch = "";
      let documentationWelcomeAcknowledged = false;
      let documentationReleaseNotesAcknowledged = false;
      let documentationWorkspaceAcknowledged = false;
      let pendingNoteDetailId = undefined;
      let noteDraftSeed = undefined;
      const pendingSavedManualNotes = new Map();
      const noteDetailCache = {};
      const manualNoteDetailFailures = {};
      const pendingManualNoteDetailIds = new Set();
      let inboxHistoryExpanded = false;
      let selectedInboxId = undefined;
      const inboxQuickBusy = new Map();
      // The Inbox page: the tab, the picked item, and what is being corrected.
      const IBX_KINDS = {
        decision: ["Decision", "#3643ba"], insight: ["Insight", "#f08c00"], feature_request: ["Request", "#7a5af8"],
        task: ["Task", "#868e96"], claim: ["Fact", "#0b7285"], question: ["Question", "#1c7ed6"],
        risk: ["Risk", "#e03131"], metric: ["Figure", "#2f9e44"], relationship: ["Link", "#0ca678"]
      };
      const IBX_DOC_KINDS = { meeting: "Meeting notes", note: "Note", document: "Document", user_interview: "User interview", one_to_one: "One-to-one", feedback: "Feedback" };
      let inboxTab = "all";
      // What finds something in the list: the words searched, the filters and the order (the order is remembered).
      let inboxQuery = "";
      let inboxFilterOpen = false;
      const inboxFilters = { type: [], product: [], level: [], facts: [] };
      let inboxSort = (() => { try { return localStorage.getItem("oneagent.inboxSort") || "group"; } catch { return "group"; } })();
      // All documents: every document given to OneAgent, its readings, and Read again (one or several).
      let inboxMode = (() => { try { return localStorage.getItem("oneagent.inboxMode") === "documents" ? "documents" : "decide"; } catch { return "decide"; } })();
      let inboxDocQuery = "";
      let inboxDocFilter = "all";
      let inboxDocBefore = "";
      let inboxDocSelecting = false;
      const inboxDocSelected = new Set();
      let inboxReadAgain = undefined;
      const inboxReadAgainSent = new Map();
      let inboxPick = undefined;
      let inboxPickExplicit = false;
      let inboxNotesFor = undefined;
      let inboxCurrentObs = undefined;
      let inboxAutoOpen = false;
      let inboxAskSeq = 0;
      let inboxHeightTimer;
      // The type and title chosen in the Inbox for a proposed work item, sent when it is accepted.
      const inboxWorkEdits = {};
      // The proposal being added to an item you have ({ id, query }), and the ones asked for: id → item, or "" for a new one.
      let inboxPointing;
      const inboxPointed = new Map();
      const inboxCtxOpen = new Set();
      // The texts of a proposed work item, written where they are shown (made with the Inbox).
      let ibxTexts;
      const inboxCaptureText = {};
      const inboxCorrect = {};
      const inboxEdits = {};
      const inboxLinkEdits = {};
      const inboxHelpDraft = {};
      const inboxAsks = {};
      // A decided piece of information shows its history or a correction form; a document asks the agent for a page or a graph change.
      const inboxDoneOpen = {};
      let inboxUse = undefined;
      const inboxObsBusy = new Map();
      const inboxDetailRequested = new Set();
      // Collect what's new: the panel's choices while it is open, and the requests sent to the chat.
      let inboxCollect = undefined;
      let inboxCollectNotice = "";
      let inboxCollectSeq = 0;
      const inboxCollectAsks = {};
      const IBX_ICONS = ${JSON.stringify(PRODUCT_PAGE_ICONS).replace(/</g, "\\u003c")};
      const IBX_ORIGIN = { meeting: ["Meeting", "calendar"], mail: ["Mail thread", "mail"], chat: ["Chat", "message"], document: ["Document", "file"] };
      const IBX_COL_SOURCES = [
        ["meetings", "Meetings", "calendar", "yours", "Meetings I attended (Gemini notes)", "Meetings (Gemini notes)"],
        ["mail", "Mail", "mail", "written to you", "Mail written to me", "Mail"],
        ["chat", "Chat", "message", "direct messages and mentions", "Chat (direct messages and mentions)", "Chat"],
        ["drive", "Drive", "file", "", "Drive", "Drive"]
      ];
      const IBX_WORK_KINDS = ["problem", "feature"];
      const IBX_COLLECT_STALE_MS = 6 * 3600e3;

      let pendingInboxDetailId = undefined;
      const inboxDetailCache = {};
      const curationPackageDetailCache = {};
      let graphResizeFrame = undefined;
      let taskLinkPickerState = {};
      let focusedNodeId = undefined;
      let graphTransform = { x: 0, y: 0, k: 1 };
      let graphDrag = undefined;
      let operationStatus = undefined;
      let recentGraphChanges = undefined;
      let liveToastTimer = undefined;
      let entityContextCache = {};
      const entityContextFailures = {};
      const entityContextRequests = new Map();
      let entityContextRequestSequence = 0;
      let workspaceRef = undefined;
      let graphDepth = 0;
      let graphViewer = undefined;
      const graphPositions = new Map();
      // Group folding: any node with part_of/contains children can collapse into a
      // single badge node. Explicit user choices win over the automatic threshold.
      const userCollapsedGroups = new Set();
      const userExpandedGroups = new Set();
      const pendingFoldSeeds = new Map();
      let groupFoldState = { childrenIndex: new Map(), collapsed: new Set(), hiddenReps: new Map() };
      const GROUP_FOLD_AUTO_THRESHOLD = 8;
      // Containment: one level of the graph at a time (see graph-containment.js).
      const graphContainment = (${createGraphContainment.toString()})();
      let graphContainmentOn = true, graphContainmentShare = true, graphContainmentGroup = true;
      // Sources and captures stay hidden unless the user turns them on (their own switch in Filters).
      let graphShowSources = false;
      let graphLevelPath = [];
      let graphPinnedOut = new Set();
      let graphSideSelection;
      let graphParentPicker;
      // "+ Add a link" in the right column: { id, q, type, focus }.
      let graphLinkComposer;
      // Scroll the right column to a section after its next render ("links").
      let graphSideScrollTo;
      let graphAppearanceOpen = false;
      let graphAppearance = {};
      let graphContainmentIndex, graphContainmentIndexSource, lastContainmentView, graphRoomInput;
      // One shape per family of types, the same everywhere; colours come from the design tokens.
      const DEFAULT_GRAPH_SHAPES = {
        domain: "hexagon", subdomain: "hexagon", team: "octagon", oneagent: "octagon", person: "circle",
        product: "square", repository: "square", project: "square", initiative: "square", task: "square",
        problem: "diamond", feature: "diamond",
        discovery: "triangle", insight: "star", concept: "star", mission: "pentagon", okr: "pentagon", kpi: "pentagon", practice: "pentagon"
      };
      const GRAPH_SHAPE_CHOICES = ["circle", "square", "diamond", "hexagon", "octagon", "triangle", "pentagon", "star"];
      const GRAPH_COLOUR_CHOICES = ["content-brand", "extended-cobalt", "extended-purple", "extended-pink", "extended-red", "extended-orange", "extended-yellow", "extended-green", "extended-turquoise", "extended-grey", "content-neutral"];
      /* Themes of the design system: wonder-light and wonder-dark. Node colours
         come from Vitamin Play tokens (GRAPH_NODE_TOKENS) and are resolved for the
         graph canvas each time the theme changes. */
      const THEMES = { light: { mode: "light" }, dark: { mode: "dark" } };
      let colors = {};
      const BASE_RAW_TYPE_ORDER = ["domain", "subdomain", "team", "product", "repository", "project", "discovery", "initiative", "problem", "feature", "practice", "mission", "okr", "kpi", "person", "oneagent", "capture", "insight", "concept", "decision", "question", "risk", "task", "source"];
      const BASE_TYPE_ORDER = ["domain", "subdomain", "team", "product", "repository", "project", "discovery", "initiative", "problem", "feature", "practice", "mission", "okr", "kpi", "person", "oneagent", "insight", "concept", "decision", "question", "risk", "task", "source"];
      const BASE_ENTITY_NODE_KINDS = ["domain", "subdomain", "team", "product", "repository", "project", "discovery", "initiative", "problem", "feature", "practice", "mission", "okr", "kpi", "insight", "person", "oneagent"];
      let rawTypeOrder = BASE_RAW_TYPE_ORDER.slice();
      let typeOrder = BASE_TYPE_ORDER.slice();
      let ENTITY_NODE_KINDS = BASE_ENTITY_NODE_KINDS.slice();
      let GRAPH_GROUPABLE_TYPES = new Set(typeOrder);
      const RELATION_FILTER_TYPE = "__relation_types";
      const FOCUS_LEVEL_ORDER = ["primary", "supporting", "informational"];

      // Workspace taxonomy (state.taxonomy): custom entity kinds become first-class
      // node types — colored, filterable and selectable like the built-in ones.
      function taxonomyModel() {
        const model = state && state.taxonomy && typeof state.taxonomy === "object" ? state.taxonomy : {};
        return {
          entityKinds: Array.isArray(model.entityKinds) ? model.entityKinds : [],
          relationTypes: Array.isArray(model.relationTypes) ? model.relationTypes : [],
          detectedCustomRelations: Array.isArray(model.detectedCustomRelations) ? model.detectedCustomRelations : [],
          entityKindAliases: model.entityKindAliases && typeof model.entityKindAliases === "object" ? model.entityKindAliases : {},
          relationTypeAliases: model.relationTypeAliases && typeof model.relationTypeAliases === "object" ? model.relationTypeAliases : {}
        };
      }

      function customEntityKinds() {
        return taxonomyModel().entityKinds.filter((kind) => !kind.builtin);
      }

      function syncTaxonomyTypes() {
        const customIds = customEntityKinds().map((kind) => kind.id);
        const insertAt = BASE_TYPE_ORDER.indexOf("insight") + 1;
        typeOrder = [...BASE_TYPE_ORDER.slice(0, insertAt), ...customIds, ...BASE_TYPE_ORDER.slice(insertAt)];
        rawTypeOrder = [...BASE_RAW_TYPE_ORDER, ...customIds];
        ENTITY_NODE_KINDS = [...BASE_ENTITY_NODE_KINDS, ...customIds];
        GRAPH_GROUPABLE_TYPES = new Set(typeOrder);
      }

      function lightenHex(hex, amount) {
        const value = String(hex || "").replace("#", "");
        if (!/^[0-9a-fA-F]{6}$/.test(value)) return hex;
        const channel = (offset) => Math.round(parseInt(value.slice(offset, offset + 2), 16) * (1 - amount) + 255 * amount);
        return "#" + [channel(0), channel(2), channel(4)].map((part) => part.toString(16).padStart(2, "0")).join("");
      }
      const RELATION_CATEGORY_ORDER = ["structural", "ownership", "dependency", "evidence", "operational", "informational", "other"];
      const IMPORTANT_RELATION_CATEGORIES = new Set(["structural", "dependency", "ownership"]);
      const RELATION_CATEGORY_LABELS = {
        structural: "Structural",
        dependency: "Dependency",
        ownership: "Ownership",
        evidence: "Evidence",
        operational: "Operational",
        informational: "Informational",
        other: "Other"
      };
      const RELATION_CATEGORY_BY_TYPE = {
        contains: "structural",
        part_of: "structural",
        owns: "ownership",
        owned_by: "ownership",
        owner: "ownership",
        contributor_to: "ownership",
        stakeholder_of: "ownership",
        expert_on: "ownership",
        contact_for: "ownership",
        manager: "ownership",
        reviewer: "ownership",
        decision_maker_for: "ownership",
        has_repository: "structural",
        scoped_to: "structural",
        depends_on: "dependency",
        blocks: "dependency",
        supports: "dependency",
        implements: "dependency",
        validates: "evidence",
        captures: "evidence",
        evidenced_by: "evidence",
        requested_by: "operational",
        reported_by: "operational",
        drives: "operational",
        impacts: "operational",
        contributes_to: "operational",
        has_okr: "structural",
        measured_by: "operational",
        tracks_progress_for: "operational",
        supersedes: "operational",
        applies_practice: "operational",
        development_area: "operational",
        related_to: "informational",
        informs: "informational",
        informs_mission: "informational",
        discussed_in: "informational",
        subject: "informational",
        concept_mention: "informational",
        grouped_links: "other"
      };
      syncTaxonomyTypes();
      const activeGraphTypes = new Set(typeOrder);
      // Value filters store EXCLUSIONS: a node is visible unless its id was
      // explicitly unchecked. New entities therefore default to visible even
      // under an old saved view (the historic inclusion lists silently hid
      // everything created after the filter was set).
      const graphExcludedValues = {};
      const graphFilterSearches = {};
      let graphRelationValueMode = "all";
      let graphSelectedRelationTypes = new Set();
      let graphRelationQuickMode = "all";
      let graphSelectedRelationCategories = new Set(RELATION_CATEGORY_ORDER);
      const graphExpandedFilterTypes = new Set(["product", "team", "source"]);
      let selectedGraphFilterType = "product";
      let graphFilterPanelOpen = false;
      let graphFocusThreshold = "informational";
      let graphGroupMode = "none";
      let graphLayoutMode = "force";
      const graphExpandedTypeGroups = new Set();
      const graphCollapsedTypeGroups = new Set();
      let graphTypeGroupState = { groups: new Map(), memberToGroup: new Map() };
      // Pinned nodes are always visible: Reveal uses this when the hiding
      // cause is not a filter the user can simply uncheck (depth, node cap,
      // perspective, focus level, context scope).
      let graphPinnedNodeIds = new Set();
      // "hide" removes filtered nodes entirely; "fade" keeps the ones adjacent
      // to a visible node in the layout as low-opacity ghosts.
      let graphHiddenMode = "hide";
      let lastGraphVisibility = { hidden: new Map(), renderedIds: new Set(), shown: 0, faded: 0, capLimit: 0 };
      let graphFilterSaveTimer = undefined;
      let graphViews = [];
      let activeGraphViewId = undefined;
      let contextScopeDraft = undefined;
      let contextScopeCounts = { entities: 0, captures: 0, sources: 0 };
      let contextScopePreviewDetails = undefined;
      let contextScopeActivated = false;
      let contextScopeDraftDirty = false;
      let contextScopePreviewTimer = undefined;
      let contextPanelDismissed = false;
      let contextPackObjective = "";
      let contextPackBusy = false;
      let contextPackHistory = [];
      let selectedContextPack = undefined;
      let contextPackOutdated = false;
      let contextActivationBusy = false;
      let contextPackErrorMessage = "";
      const cockpitContextPackSessionId = "cockpit-" + Date.now().toString(36);
      graphViews = Array.isArray(state.graphViews) ? state.graphViews : [];
      hydrateGraphFilters(state.graphFilters);
      initContextScopeFromState();
      applyCockpitTheme();
      renderContextScopePanel();

      function graphViewTypeForType(type) {
        // Items not converted yet show as the one kind of work item.
        return type === "capture" ? "source" : ["feature_request", "bug", "commitment", "dependency"].includes(type) ? "problem" : type;
      }

      function graphViewType(node) {
        return graphViewTypeForType(node?.type);
      }

      window.addEventListener("message", (event) => {
        if (typeof careerPage !== "undefined" && careerPage.receive(event.data)) return;
        if (typeof notesPage !== "undefined") notesPage.receive(event.data);
        if (typeof productPage !== "undefined" && productPage.receive(event.data)) return;
        if (typeof workflowsPage !== "undefined" && workflowsPage.receive(event.data)) return;
        if (typeof todayPage !== "undefined" && todayPage.receive(event.data)) return;
        if (detailWindows.receive(event.data)) return;
        if (event.data?.type === "cockpitInvalidated") { invalidateCockpitPages(event.data.except); refreshStalePage(); return; }
        if (event.data?.type === "pageRefreshFailed") {
          pendingPageRefreshes.delete(event.data.page); staleCockpitPages.add(event.data.page); return;
        }
        if (event.data?.type === "statePatch") {
          if (event.data.invalidated) invalidateCockpitPages([event.data.page]);
          staleCockpitPages.delete(event.data.page); pendingPageRefreshes.delete(event.data.page);
          window.dispatchEvent(new MessageEvent("message", { data: { type: "state", payload: { ...state, ...event.data.payload }, patch: true, page: event.data.page } }));
          return;
        }
        if (event.data?.type === "state") {
          if (!event.data.patch) { staleCockpitPages.clear(); pendingPageRefreshes.clear(); }
          const previousNodeId = selectedNodeId;
          const previousGraph = state?.graph;
          const nextState = event.data.payload;
          mergePendingSavedManualNotes(nextState);
          if (!nextState.documentation && state?.documentation) {
            nextState.documentation = {
              ...state.documentation,
              launchState: nextState.documentationState || state.documentation.launchState
            };
          }
          invalidateChangedManualNoteDetails(state, nextState);
          rememberCurationPackages(state);
          state = nextState;
          rememberCurationPackages(state);
          if (Array.isArray(state.graphViews)) graphViews = state.graphViews;
          syncTaxonomyTypes();
          hydrateGraphFilters(state.graphFilters, { preserveLocal: true });
          cockpitTheme = normalizeCockpitTheme(state.cockpitTheme);
          applyCockpitTheme();
          if (!contextScopeDraftDirty) initContextScopeFromState();
          if (previousGraph !== state.graph && !detailWindows.dirty("map") && !detailWindows.busy("map")) selectedNodeId = undefined;
          if (!detailWindows.isOpen("tasks") && !findTask(selectedTaskId)) selectedTaskId = undefined;
          if (!detailWindows.isOpen("notes") && selectedNoteId !== "__new__" && !findManualNote(selectedNoteId)) selectedNoteId = undefined;
          if (!findInboxItem(selectedInboxId)) selectedInboxId = undefined;
          const graphDelta = previousGraph === state.graph ? undefined : computeGraphDelta(previousGraph, state.graph);
          if (graphDelta) {
            recentGraphChanges = { ids: graphDelta.ids, at: Date.now() };
            showLiveUpdateToast(graphDelta);
          }
          if (!event.data.patch || event.data.page === activeCockpitView) render();
          refreshStalePage();
          if (previousGraph !== state.graph && previousNodeId && detailWindows.isOpen("map") && !detailWindows.dirty("map") && !detailWindows.busy("map")) {
            const stillThere = (state.graph?.nodes || []).find((node) => node.id === previousNodeId);
            if (stillThere) selectNode(stillThere, { restore: true });
          }
        }
        if (event.data?.type === "operation") {
          operationStatus = event.data.payload;
          if (event.data.payload?.status === "error") {
            if ((contextPackBusy || contextActivationBusy) && !contextPackErrorMessage) {
              contextPackErrorMessage = String(event.data.payload.message || "Unable to update the Context control plane.");
            }
            contextPackBusy = false;
            contextActivationBusy = false;
            renderGraphContextPanel();
          }
          renderOperation();
        }
        if (event.data?.type === "agentAsked" && event.data.requestId && taskAsks[event.data.requestId]) {
          const key = taskAsks[event.data.requestId];
          delete taskAsks[event.data.requestId];
          taskAskState[key] = event.data.sent ? { sent: true } : { prompt: event.data.prompt || taskAskState[key]?.prompt };
          if (activeCockpitView === "tasks") renderTasks();
          renderTaskDetail();
        }
        if (event.data?.type === "inboxDetail" && event.data.id) {
          inboxDetailCache[event.data.id] = event.data.payload;
          if (pendingInboxDetailId === event.data.id) pendingInboxDetailId = undefined;
          if (selectedInboxId === event.data.id) renderInboxDetail();
          if (inboxDetailRequested.delete(event.data.id) || inboxPick === "item:" + event.data.id) renderInbox();
        }
        if (event.data?.type === "inboxCapture" && event.data.id) {
          inboxCaptureText[event.data.id] = { content: typeof event.data.content === "string" ? event.data.content : "", title: event.data.title, error: event.data.error };
          renderInbox();
        }
        if (event.data?.type === "collectAsked" && event.data.requestId && inboxCollectAsks[event.data.requestId]) {
          delete inboxCollectAsks[event.data.requestId];
          if (event.data.cleared) { renderInbox(); return; }
          if (inboxCollect) {
            inboxCollect.busy = false;
            if (event.data.error) inboxCollect.error = event.data.error;
            else if (event.data.sent) { inboxCollect = undefined; inboxCollectNotice = "Sent to the chat: the agent searches, then shows you its list before importing anything."; }
            else { inboxCollect.message = true; inboxCollect.text = event.data.prompt || inboxCollect.text; inboxCollect.error = "The chat could not be opened: copy the message and paste it in the chat."; }
          }
          renderInbox();
        }
        if (event.data?.type === "agentAsked" && event.data.requestId && inboxAsks[event.data.requestId]) {
          const key = inboxAsks[event.data.requestId];
          delete inboxAsks[event.data.requestId];
          const fix = inboxCorrect[key];
          if (fix) { fix.pending = false; if (event.data.sent) fix.sent = true; else fix.prompt = event.data.prompt || fix.lastPrompt; }
          renderInbox();
        }
        if (documentReview.receive(event.data)) {
          const item = event.data.payload?.item;
          if (event.data.type === "inboxDocumentSaved" && item) {
            state.inbox = (state.inbox || []).map((entry) => entry.id === item.id ? item : entry);
            inboxDetailCache[item.id] = { item, preview: event.data.payload.preview };
          }
          renderInboxDetail();
        }
        if (event.data?.type === "manualNoteDetail" && event.data.id) {
          const id = event.data.id;
          const detail = event.data.payload;
          pendingManualNoteDetailIds.delete(id);
          if (pendingNoteDetailId === id) pendingNoteDetailId = undefined;
          if (!detail || detail.detailError) {
            delete noteDetailCache[id];
            manualNoteDetailFailures[id] = String(detail?.detailError || "The note content could not be loaded.");
          } else {
            noteDetailCache[id] = detail;
            delete manualNoteDetailFailures[id];
          }
          renderNotes();
          if (selectedNoteId === id) renderNoteDetail();
        }
        if (event.data?.type === "manualNoteDetails" && Array.isArray(event.data.payload)) {
          const receivedIds = new Set();
          for (const detail of event.data.payload) {
            if (!detail?.id) continue;
            const id = detail.id;
            receivedIds.add(id);
            pendingManualNoteDetailIds.delete(id);
            if (detail.detailError) {
              delete noteDetailCache[id];
              manualNoteDetailFailures[id] = String(detail.detailError);
            } else {
              noteDetailCache[id] = detail;
              delete manualNoteDetailFailures[id];
            }
          }
          for (const id of event.data.requestedIds || []) {
            pendingManualNoteDetailIds.delete(id);
            if (!receivedIds.has(id)) {
              delete noteDetailCache[id];
              manualNoteDetailFailures[id] = "The note content could not be loaded.";
            }
          }
          renderNotes();
          renderNoteDetail();
        }
        if (event.data?.type === "manualNoteSaved" && event.data.id) {
          if (event.data.payload) {
            noteDetailCache[event.data.id] = event.data.payload;
            rememberSavedManualNote(event.data.payload);
          }
          const noteEditor = document.querySelector("#noteDetail");
          if (noteEditor) noteEditor.dataset.manualNoteEditorDirty = "false";
          delete manualNoteDetailFailures[event.data.id];
          pendingManualNoteDetailIds.delete(event.data.id);
          pendingNoteDetailId = undefined;
          // A note saved from the quick capture leaves the open window alone; one written in the
          // window from the quick capture's draft empties that draft.
          if (!event.data.requestId) {
            if (selectedNoteId === "__new__" && noteDraftSeed?.fromQuick) notesPage.clearDraft();
            selectedNoteId = event.data.id;
            noteDraftSeed = undefined;
          }
          renderNotes();
          renderNoteDetail();
        }
        if (event.data?.type === "manualNoteSaveFailed") {
          const saveButton = document.querySelector("#saveManualNote");
          if (saveButton) {
            saveButton.disabled = false;
            saveButton.textContent = selectedNoteId === "__new__" ? "Save note" : "Save changes";
          }
        }
        if (event.data?.type === "openNewManualNote") {
          openNewManualNote(event.data.primary);
        }
        if (event.data?.type === "openDocumentation") {
          openDocumentationGuide(event.data.id);
        }
        if (event.data?.type === "documentationState" && state.documentation) {
          state.documentation = {
            ...state.documentation,
            launchState: event.data.payload
          };
          renderDocumentation();
        }
        if (event.data?.type === "entityContext" && event.data.ref) {
          receiveEntityContext(event.data);
        }
        if (event.data?.type === "focusEntity" && event.data.ref) {
          focusGraphOnEntity(event.data.ref);
        }
        if (event.data?.type === "graphViews") {
          graphViews = Array.isArray(event.data.views) ? event.data.views : [];
          if (event.data.activeId) {
            activeGraphViewId = String(event.data.activeId);
            scheduleGraphFiltersSave();
          } else if (activeGraphViewId && !graphViews.some((view) => view.id === activeGraphViewId)) {
            activeGraphViewId = undefined;
            scheduleGraphFiltersSave();
          }
          if (event.data.applyView && activeGraphView()) applyGraphView(activeGraphView());
          renderGraphViewControls();
          renderGraphContextPanel();
        }
        if (event.data?.type === "memoryViewSelected" && event.data.requestId === memoryViewPending?.requestId) {
          const result = event.data, pending = memoryViewPending;
          memoryViewPending = undefined;
          if (result.error) {
            operationStatus = { status: "error", message: result.error };
            renderOperation();
          } else {
            state.contextScope = result.payload || null;
            initContextScopeFromState();
            activeGraphViewId = result.view?.id;
            window.clearTimeout(contextScopePreviewTimer);
            graphIsolateMode = "show";
            graphSelectionMode = "navigate";
            contextPanelDismissed = true;
            graphPinnedNodeIds.clear();
            graphExpandedTypeGroups.clear(); graphCollapsedTypeGroups.clear();
            userCollapsedGroups.clear(); userExpandedGroups.clear();
            applyGraphView(result.view || { payload: { perspective: "map", memory: { layout: pending.layout || "list" } } });
            updateGraphIsolateControls();
            document.querySelectorAll("[data-graph-select]").forEach(button => button.classList.toggle("active", button.dataset.graphSelect === "navigate"));
            contextPackHistory = []; selectedContextPack = undefined; contextPackOutdated = false;
            scheduleGraphFiltersSave();
          }
          renderMemoryAccessStatus();
        }
        if (event.data?.type === "contextScope") {
          const payload = event.data.payload;
          state.contextScope = payload || null;
          contextScopeDraft = normalizeContextScopeDraft(payload?.scope);
          renderMemoryAccessStatus();
          contextScopeCounts = payload && payload.counts ? payload.counts : { entities: 0, captures: 0, sources: 0 };
          contextScopePreviewDetails = payload || undefined;
          contextScopeActivated = Boolean(payload && payload.scope && (payload.scope.selectedEntities || []).length > 0);
          contextScopeDraftDirty = false;
          contextActivationBusy = false;
          agentSeesChoice = undefined;
          if (payload?.scope) contextScopeDraft = normalizeContextScopeDraft(payload.scope);
          renderContextScopePanel();
        }
        if (event.data?.type === "contextBoundaryCancelled") {
          contextActivationBusy = false;
          contextPackBusy = false;
          contextPackErrorMessage = "";
          renderContextScopePanel();
        }
        if (event.data?.type === "contextScopePreview") {
          if (event.data.payload && contextScopeDraft?.selectedEntities?.length && !memoryViewPending) {
            const previewCounts = event.data.payload.counts || event.data.payload.resolved?.counts;
            if (previewCounts) contextScopeCounts = previewCounts;
            contextScopePreviewDetails = event.data.payload;
            renderContextScopePanel();
          }
        }
        if (event.data?.type === "contextViewActivated") {
          contextActivationBusy = false;
          contextScopeActivated = true;
          contextPackErrorMessage = "";
          const activatedView = event.data.payload?.view;
          contextPackOutdated = Boolean(selectedContextPack && (
            !activatedView
            || selectedContextPack.viewId !== activatedView.id
            || Number(selectedContextPack.viewVersion || 0) !== Number(activatedView.version || 0)
          ));
          renderContextScopePanel();
          requestContextPackHistory();
        }
        if (event.data?.type === "contextPacks") {
          const responseViewId = typeof event.data.viewId === "string" && event.data.viewId ? event.data.viewId : undefined;
          if (responseViewId !== activeGraphViewId) return;
          contextPackHistory = Array.isArray(event.data.payload) ? event.data.payload : [];
          if (!selectedContextPack && contextPackHistory.length > 0) selectedContextPack = contextPackHistory[0];
          contextPackErrorMessage = "";
          if (selectedContextPack?.viewId && contextScopeDraft?.viewId) {
            contextPackOutdated = selectedContextPack.viewId !== contextScopeDraft.viewId
              || Number(selectedContextPack.viewVersion || 0) !== Number(contextScopeDraft.viewVersion || 0);
          }
          renderGraphContextPanel();
        }
        if (event.data?.type === "contextPackCompiled") {
          contextPackBusy = false;
          contextPackErrorMessage = "";
          selectedContextPack = event.data.payload;
          contextPackOutdated = false;
          const summary = contextPackSummaryFromDetail(event.data.payload);
          contextPackHistory = [summary, ...contextPackHistory.filter((pack) => pack.id !== summary.id)].slice(0, 8);
          renderGraphContextPanel();
        }
        if (event.data?.type === "contextPackDetail") {
          contextPackBusy = false;
          contextPackErrorMessage = "";
          selectedContextPack = event.data.payload;
          renderGraphContextPanel();
        }
        if (event.data?.type === "contextPackError") {
          contextPackBusy = false;
          contextPackErrorMessage = String(event.data.error || event.data.message || "Unable to prepare the Context Pack.");
          renderGraphContextPanel();
        }
      });

      document.querySelectorAll("[data-view]").forEach((button) => {
        button.addEventListener("click", () => {
          setActiveView(button.dataset.view);
        });
      });
      document.querySelectorAll("[data-graph-mode]").forEach((button) => {
        button.addEventListener("click", () => {
          setGraphPerspective(button.dataset.graphMode);
          renderGraph();
        });
      });
      document.querySelectorAll("[data-graph-select]").forEach((button) => {
        button.addEventListener("click", () => setGraphSelectionMode(button.dataset.graphSelect));
      });
      function setGraphSelectionMode(mode) {
        graphSelectionMode = mode === "context" ? "context" : "navigate";
        if (graphSelectionMode === "context") {
          contextPanelDismissed = false;
          const currentView = activeGraphView();
          const boundViewId = contextScopeDraft?.viewId;
          const viewBindingChanged = Boolean(currentView?.id || boundViewId) && currentView?.id !== boundViewId;
          const activeContextNeedsSync = contextScopeActivated && (currentView ? graphViewVisualIsDirty() : true);
          if (!contextScopeDraft?.nodeSelections?.length || viewBindingChanged || activeContextNeedsSync) seedContextScopeFromView();
          requestContextPackHistory();
        }
        document.querySelectorAll("[data-graph-select]").forEach((button) => button.classList.toggle("active", button.dataset.graphSelect === graphSelectionMode));
        renderGraphContextPanel();
        renderGraph();
      }
      document.querySelectorAll("[data-graph-isolate]").forEach((button) => {
        button.addEventListener("click", () => setGraphIsolateMode(button.dataset.graphIsolate));
      });
      function setGraphIsolateMode(mode) {
        if (!contextScopeHasSelection()) {
          mode = "show";
        }
        graphIsolateMode = mode === "dim" || mode === "hide" ? mode : "show";
        document.querySelectorAll("[data-graph-isolate]").forEach((button) => button.classList.toggle("active", button.dataset.graphIsolate === graphIsolateMode));
        updateGraphIsolateControls();
        renderGraph();
      }
      document.querySelectorAll("[data-self-links]").forEach((button) => {
        button.addEventListener("click", () => setSelfLinksMode(button.dataset.selfLinks));
      });
      function setSelfLinksMode(mode) {
        selfLinksMode = mode === "fade" || mode === "hide" ? mode : "show";
        document.querySelectorAll("[data-self-links]").forEach((button) => button.classList.toggle("active", button.dataset.selfLinks === selfLinksMode));
        renderGraph();
      }
      function applyCockpitTheme() {
        const theme = THEMES[cockpitTheme] || THEMES.light;
        document.body.dataset.theme = cockpitTheme;
        window.vitaminPlay?.setDarkMode(theme.mode === "dark");
        const extended = Object.assign({}, window.vitaminPlay?.graphNodeColors() || {});
        for (const kind of customEntityKinds()) {
          const color = kind.color || colors.capture;
          extended[kind.id] = theme.mode === "dark" ? lightenHex(color, 0.38) : color;
        }
        // Colours chosen in Colours and shapes, resolved for the current theme.
        for (const [type, look] of Object.entries(graphAppearance)) {
          const color = look?.token ? window.vitaminPlay?.tokenColor?.("--vp-semantic-color-" + look.token) : "";
          if (color) extended[type] = color;
        }
        colors = extended;
      }
      document.querySelector("#themeToggle")?.addEventListener("click", () => {
        const order = Object.keys(THEMES);
        cockpitTheme = order[(order.indexOf(cockpitTheme) + 1) % order.length];
        applyCockpitTheme();
        renderGraph();
        vscode?.postMessage({ type: "setCockpitTheme", theme: cockpitTheme });
      });
      function contextScopeHasSelection() {
        return Boolean(contextScopeDraft && contextScopeDraft.selectedEntities.length > 0);
      }
      function updateGraphIsolateControls() {
        const hasContext = contextScopeHasSelection();
        if (!hasContext && graphIsolateMode !== "show") {
          graphIsolateMode = "show";
        }
        const group = document.querySelector("#graphIsolateTabs");
        if (group) {
          group.style.display = hasContext ? "" : "none";
        }
        document.querySelectorAll("[data-graph-isolate]").forEach((button) => {
          button.classList.toggle("active", button.dataset.graphIsolate === graphIsolateMode);
        });
      }
      document.querySelector("#graphGroupMode")?.addEventListener("change", (event) => {
        graphGroupMode = ["none", "auto", "by_type"].includes(event.target.value) ? event.target.value : "none";
        renderGraph();
        scheduleGraphFiltersSave();
      });
      document.querySelector("#graphLayoutMode")?.addEventListener("change", (event) => {
        graphLayoutMode = ["force", "hierarchy", "circle", "grid"].includes(event.target.value) ? event.target.value : "force";
        renderGraph();
        scheduleGraphFiltersSave();
      });
      document.querySelector("#graphViewPreset")?.addEventListener("change", (event) => {
        const requestedId = event.target.value;
        event.target.value = activeGraphViewId || "";
        selectMemoryView(requestedId, "list");
      });
      document.querySelector("#graphViewSaveAs")?.addEventListener("click", () => {
        memoryExplorer?.createView(memoryExplorer.snapshot().layout, true);
      });
      document.querySelector("#graphViewUpdate")?.addEventListener("click", () => {
        if (!activeGraphViewId) return;
        vscode?.postMessage({ type: "saveGraphView", id: activeGraphViewId, payload: serializeGraphView() });
      });
      document.querySelector("#graphViewRename")?.addEventListener("click", () => {
        if (activeGraphViewId) vscode?.postMessage({ type: "renameGraphView", id: activeGraphViewId });
      });
      document.querySelector("#graphViewDuplicate")?.addEventListener("click", () => {
        if (activeGraphViewId) memoryExplorer?.createView(memoryExplorer.snapshot().layout, true);
      });
      document.querySelector("#graphViewCompare")?.addEventListener("click", () => {
        if (activeGraphViewId) vscode?.postMessage({ type: "compareGraphView", id: activeGraphViewId });
      });
      document.querySelector("#graphViewDelete")?.addEventListener("click", () => {
        if (activeGraphViewId) vscode?.postMessage({ type: "deleteGraphView", id: activeGraphViewId });
      });
      document.querySelector("#filter").addEventListener("input", () => {
        renderGraph();
        renderGraphSearchResults();
      });
      document.querySelector("#filter").addEventListener("focus", renderGraphSearchResults);
      document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || !graphFilterPanelOpen || event.defaultPrevented) return;
        if (document.querySelector("#graphFilterPanel")?.contains(event.target) || !document.querySelector("dialog[open]")) toggleGraphFilterPanel(false);
      });
      // Esc closes what is open in the right column, then goes up one level.
      bindGraphContainmentChrome();
      document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || event.defaultPrevented || graphFilterPanelOpen || !graphContainmentActive()) return;
        if (!document.querySelector('[data-panel="map"]')?.classList.contains("active") || document.querySelector("dialog[open]")) return;
        if (event.target?.closest?.("input, textarea, select, [contenteditable='true']") && !event.target.matches?.("[data-gc-pick-query], [data-gc-link-query]")) return;
        if (graphAppearanceOpen) { graphAppearanceOpen = false; renderGraphContainmentChrome(); return; }
        if (graphParentPicker) { graphParentPicker = undefined; renderGraphContainmentChrome(); return; }
        if (graphLinkComposer) { graphLinkComposer = undefined; renderGraphContainmentChrome(); return; }
        if (graphSideSelection) { graphSideSelection = undefined; selectedNodeId = undefined; renderGraph(); return; }
        graphLevelUp();
      });
      document.querySelectorAll("[data-hidden-mode]").forEach((button) => {
        button.addEventListener("click", () => setGraphHiddenMode(button.dataset.hiddenMode));
      });
      document.querySelector("#graphVisibilityChip")?.addEventListener("click", () => {
        const breakdown = document.querySelector("#graphVisibilityBreakdown");
        if (!breakdown) return;
        breakdown.hidden = !breakdown.hidden;
        if (!breakdown.hidden) renderGraphVisibilityBreakdown();
      });
      document.querySelector("#toggleGraphFilters")?.addEventListener("click", () => {
        toggleGraphFilterPanel();
      });
      document.querySelector("#graphFilterPanel")?.addEventListener("wheel", (event) => {
        event.stopPropagation();
        const scroller = graphFilterWheelTarget(event.target, event.deltaY);
        if (!scroller) return;
        event.preventDefault();
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scroller.clientHeight : 1;
        scroller.scrollTop += event.deltaY * unit;
      }, { capture: true, passive: false });
      document.querySelector("#openFullCockpit").addEventListener("click", () => vscode?.postMessage({ type: "openFullCockpit" }));
      document.querySelector("#openSidebarCockpit").addEventListener("click", () => vscode?.postMessage({ type: "openSidebarCockpit" }));
      document.querySelector("#zoomIn").addEventListener("click", () => zoomGraph(1.18));
      document.querySelector("#zoomOut").addEventListener("click", () => zoomGraph(0.84));
      document.querySelector("#zoomReset").addEventListener("click", () => {
        if (graphViewer) {
          graphViewer.reset();
          return;
        }
        graphTransform = { x: 0, y: 0, k: 1 };
        applyGraphTransform();
      });
      bindGraphNavigation();
      document.querySelector("#refresh").addEventListener("click", () => vscode?.postMessage({ type: "refresh" }));
      document.querySelector("#refreshGraphify").addEventListener("click", () => vscode?.postMessage({ type: "refreshGraphify" }));
      document.addEventListener("click", (event) => {
        const helpLink = event.target.closest("[data-help-guide]");
        if (helpLink) {
          event.preventDefault();
          openDocumentationGuide(helpLink.dataset.helpGuide);
        }
        const externalLink = event.target.closest("[data-open-external]");
        if (externalLink) {
          event.preventDefault();
          vscode?.postMessage({ type: "openExternal", url: externalLink.dataset.openExternal });
        }
        if (!event.target.closest("[data-menu-control]")) closeMenus();
        if (!event.target.closest("[data-task-link-picker]")) closeTaskLinkPickers();
        if (!event.target.closest("#graphContextMenu")) closeGraphContextMenu();
        if (!event.target.closest(".graph-search")) {
          const searchResults = document.querySelector("#graphSearchResults");
          if (searchResults) searchResults.hidden = true;
        }
        if (!event.target.closest("#graphVisibilityChip") && !event.target.closest("#graphVisibilityBreakdown")) {
          const breakdown = document.querySelector("#graphVisibilityBreakdown");
          if (breakdown) breakdown.hidden = true;
        }
      });
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          closeGraphContextMenu();
          const searchResults = document.querySelector("#graphSearchResults");
          if (searchResults) searchResults.hidden = true;
        }
      });
      ${prioritiesBootstrap()}
      ${documentReviewBootstrap()}
      let reviewWindowItemId;
      const inboxReviewWindow = (${createInboxReviewWindow.toString()})({
        document,
        draftState: () => documentReview.state(reviewWindowItemId),
        discardDraft: () => documentReview.discard(reviewWindowItemId),
        onClose: () => { selectedInboxId = undefined; reviewWindowItemId = undefined; renderInbox(); }
      });

      const detailWindows = (${createDetailWindows.toString()})({ document, onClose: kind => {
        if (kind === "tasks") { selectedTaskId = undefined; document.querySelector("#taskDetail").replaceChildren(); renderTasks(); }
        if (kind === "notes") { selectedNoteId = undefined; const root = document.querySelector("#noteDetail"); root.replaceChildren(); delete root.dataset.manualNoteEditorId; delete root.dataset.manualNoteEditorVersion; root.dataset.manualNoteEditorDirty = "false"; renderNotes(); }
        if (kind === "map") { selectedNodeId = undefined; selectedRelationId = undefined; entityPanelUi.editing = false; entityPanelUi.composerOpen = false; document.querySelector("#detailExtra").replaceChildren(); }
        if (kind === "settings") document.querySelector("#settingsDetail").replaceChildren();
      }});
      const careerPage = (${createCareerPage.toString()})({ document,
        postMessage: message => vscode?.postMessage(message), openFile: file => vscode?.postMessage({type:"openFile",path:file}),
        openTask: id => { setActiveView("tasks"); if (activeCockpitView === "tasks") openTaskDetail(id); },
        openNote: id => { setActiveView("notes"); if (activeCockpitView === "notes") selectManualNote(id); }, openUrl: url => vscode?.postMessage({type:"openExternal",url}), onActivate: () => setActiveView("career"),
        openRef: ref => { const node = (state.graph?.nodes || []).find(candidate => entityRefForNode(candidate) === ref); if (node) selectNode(node, { restore: true }); },
        icons: ${JSON.stringify(CAREER_PAGE_ICONS).replace(/</g, "\\u003c")} });
      // Tasks and the Product board share one board frame (board-view.js).
      const boardViewFactory = (${createBoardView.toString()});
      const productPage = (${createProductPage.toString()})({ document, createBoard: boardViewFactory,
        postMessage: message => vscode?.postMessage(message), getState: () => state, refOf: node => node.id.startsWith("capture:") ? node.id : entityRefForNode(node),
        openNode: id => { const node = (state.graph?.nodes || []).find(candidate => candidate.id === id); if (node) selectNode(node, { restore: true }); },
        openTask: id => { setActiveView("tasks"); if (activeCockpitView === "tasks") openTaskDetail(id); },
        openWorkflows: id => { settingsTab = "workflows"; setActiveView("settings"); workflowsPage.showSection("workflows"); workflowsPage.mount(); workflowsPage.openWorkflow(id); },
        openView: view => { if (view.startsWith("inbox:")) openInboxAt(view.slice(6)); else setActiveView(view); },
        icons: ${JSON.stringify(PRODUCT_PAGE_ICONS).replace(/</g, "\\u003c")} });
      // Today: the same page, as the PM's day; a work item opens in Product.
      const todayPage = (${createProductPage.toString()})({ document, rootSelector: "#today", mode: "today",
        postMessage: message => vscode?.postMessage(message), getState: () => state, refOf: node => node.id.startsWith("capture:") ? node.id : entityRefForNode(node),
        openNode: id => { const node = (state.graph?.nodes || []).find(candidate => candidate.id === id); if (node) selectNode(node, { restore: true }); },
        openTask: id => { setActiveView("tasks"); if (activeCockpitView === "tasks") openTaskDetail(id); },
        openProduct: ref => { setActiveView("product"); productPage.open(ref); },
        openView: view => { if (["mine", "list", "board", "matrix", "roadmap", "goals", "sheets"].includes(view)) { setActiveView("product"); productPage.showView(view); } else if (view.startsWith("inbox:")) openInboxAt(view.slice(6)); else setActiveView(view); },
        extraHtml: folds => todayExtraHtml(folds), afterRender: root => bindTodayExtra(root), scopeLabel: () => todayScopeLabel(),
        icons: ${JSON.stringify(PRODUCT_PAGE_ICONS).replace(/</g, "\\u003c")} });
      // Settings → Work item steps: the same page, reduced to its settings.
      const workflowsPage = (${createProductPage.toString()})({ document, rootSelector: "#workflowSettings", mode: "workflows",
        postMessage: message => vscode?.postMessage(message), getState: () => state, refOf: node => node.id.startsWith("capture:") ? node.id : entityRefForNode(node),
        openNode: () => undefined, icons: ${JSON.stringify(PRODUCT_PAGE_ICONS).replace(/</g, "\\u003c")} });
      document.addEventListener("click", event => {
        const button = event.target.closest?.("[data-career-ref]"); if (!button) return;
        const ref = button.dataset.careerRef, note = ref.startsWith("capture:") ? findManualNote(ref.slice(8)) : undefined;
        const task = ref.startsWith("task:") ? findTask(ref.slice(5)) : undefined;
        window.dispatchEvent(new CustomEvent("oneagent-career-collect", { detail: { ref, title: note?.title || task?.title || "", description: note?.content || task?.body || "" } }));
      });
      window.addEventListener("oneagent-career-collect", event => { if (!detailWindows.requestClose()) return; void careerPage.collect(event.detail || {}); });
      const submitDetail = message => detailWindows.submit(message, value => vscode?.postMessage(value));
      const notesPage = (${createNotesPage.toString()})({ document, storage: (() => { try { return window.localStorage; } catch { return undefined; } })(),
        getState: () => state, getNotes: () => manualNotes(), noteStatus: note => manualNoteStatus(note),
        noteContent: note => { const detail = noteDetailCache[note.id]; if (manualNoteDetailFailures[note.id] || detail?.detailError) return { error: true }; return detail ? { content: String(detail.content || "") } : undefined; },
        entityName: ref => ref === "oneagent:oneagent" ? "General" : ibxEntityName(ref), entityIcon: kind => graphTypeIcon(graphViewTypeForType(kind)),
        writableEntities: () => manualNoteWritableEntities(),
        defaultLink: () => { if (!activeStrictContext()) return ""; const first = manualNoteWritableEntities()[0]; return first ? first.kind + ":" + first.id : ""; },
        canEdit: () => !activeStrictContext() || manualNoteWritableEntities().length > 0,
        describeObservation: observation => notesObservationSummary(observation), describeProposal: proposal => notesProposalSummary(proposal),
        relativeTime: iso => relativeTime(iso), deriveTitle: text => deriveCaptureTitle(String(text || "")),
        post: message => vscode?.postMessage(message), openNote: id => selectManualNote(id), openInbox: captureId => openInboxForNote(captureId),
        openNewNote: seed => openNewManualNote(undefined, { ...seed, fromQuick: true }),
        icons: ${JSON.stringify(NOTES_PAGE_ICONS).replace(/</g, "\\u003c")} });
      function openTaskDetail(id) {
        if (!detailWindows.open("tasks", id, id === "__new__" ? "New task" : "Task")) return;
        selectedTaskId = id; renderTasks(); renderTaskDetail();
      }
      function openSettingsDetail() {
        if (!detailWindows.open("settings", "actions", "Actions and diagnostics")) return;
        renderSettingsDetail(); renderDiagnostics();
      }

      function setActiveView(view) {
        if (activeCockpitView === "career" && view !== "career" && !careerPage.canLeave()) return;
        activeCockpitView = view;
        memoryExplorer?.setActive(view === "map");
        document.querySelectorAll("[data-view]").forEach((item) => item.classList.toggle("active", item.dataset.view === view));
        document.querySelectorAll("[data-panel]").forEach((panel) => panel.classList.toggle("active", panel.dataset.panel === view));
        document.querySelector(".topbar").classList.toggle("map-active", view === "map");
        document.querySelector(".topbar").classList.toggle("help-active", view === "help");
        const scopeLabel = document.querySelector("#scope");
        if (scopeLabel) {
          scopeLabel.textContent = view === "help"
            ? "Help & guides"
            : state.graph?.includedProductIds?.length
              ? state.graph.includedProductIds.join(" · ")
              : "No product configured";
        }
        document.querySelector(".content").classList.add("side-hidden");
        if (view === "career") careerPage.mount();
        if (view === "priorities") mountPriorities();
        if (view === "product") productPage.mount();
        if (view === "today") todayPage.mount();
        if (view === "settings" && (settingsTab === "workflows" || settingsTab === "studies")) { workflowsPage.showSection(settingsTab); workflowsPage.mount(); }
        vscode?.postMessage({ type: "cockpitPageChanged" });
        if (cockpitRendered) render();
        refreshStalePage();
        if (view === "help") acknowledgeDocumentation();
      }

      function scheduleGraphResize() {
        if (graphResizeFrame !== undefined) return;
        graphResizeFrame = requestAnimationFrame(() => {
          graphResizeFrame = undefined;
          if (document.querySelector('[data-panel="map"]')?.classList.contains("active")) {
            renderGraph();
          }
        });
      }

      function setGraphPerspective(mode) {
        const perspective = mode === "product" ? "focus" : mode || "map";
        graphPerspective = ["map", "focus", "deps"].includes(perspective) ? perspective : "focus";
        document.querySelectorAll("[data-graph-mode]").forEach((item) => item.classList.toggle("active", item.dataset.graphMode === graphPerspective));
      }

      function render() {
        rememberCurationPackages(state);
        const graph = state.graph;
        document.querySelector("#scope").textContent = activeCockpitView === "help"
          ? "Help & guides"
          : graph.includedProductIds.length
            ? graph.includedProductIds.join(" · ")
            : "No product configured";
        const initial = !cockpitRendered;
        const visible = name => initial || activeCockpitView === name;
        renderCurationQueue();
        if (visible("map")) {
          renderFocusSelector(); renderLegend(); renderGraphFilterPanel(); renderGraphFocusFilter();
          renderGraphGroupControls(); renderGraphRelationQuickControls(); updateGraphIsolateControls();
          renderGraph(); renderContextScopePanel();
        }
        if (visible("tasks")) renderTasks();
        if (visible("notes")) renderNotes();
        if (visible("inbox")) renderInbox();
        if (visible("help")) renderDocumentation();
        if (visible("settings")) { renderSettings(); renderContextScopePanel(); }
        if (visible("workspace")) renderWorkspace();
        if (visible("today")) renderToday();
        if (activeCockpitView === "product") productPage.render();
        renderTaskDetail(); renderNoteDetail(); renderInboxDetail(); renderSettingsDetail();
        if (visible("settings")) renderDiagnostics();
        renderOperation();
        cockpitRendered = true;
      }

      function computeGraphDelta(previousGraph, nextGraph) {
        if (!Array.isArray(previousGraph?.nodes) || !Array.isArray(nextGraph?.nodes)) return undefined;
        const previousById = new Map(previousGraph.nodes.map((node) => [node.id, JSON.stringify(node)]));
        const ids = new Set();
        let added = 0;
        let changed = 0;
        for (const node of nextGraph.nodes) {
          const before = previousById.get(node.id);
          if (before === undefined) {
            added += 1;
            ids.add(node.id);
          } else if (before !== JSON.stringify(node)) {
            changed += 1;
            ids.add(node.id);
          }
          previousById.delete(node.id);
        }
        const removed = previousById.size;
        if (added === 0 && changed === 0 && removed === 0) return undefined;
        return { ids, added, changed, removed };
      }

      function isRecentlyChanged(node) {
        return Boolean(recentGraphChanges && recentGraphChanges.ids.has(node.id) && Date.now() - recentGraphChanges.at < 8000);
      }

      function showLiveUpdateToast(delta) {
        const toast = document.querySelector("#liveToast");
        if (!toast) return;
        const parts = [];
        if (delta.added) parts.push(delta.added + " added");
        if (delta.changed) parts.push(delta.changed + " updated");
        if (delta.removed) parts.push(delta.removed + " removed");
        toast.textContent = "Graph · " + parts.join(" · ");
        toast.classList.add("visible");
        clearTimeout(liveToastTimer);
        liveToastTimer = setTimeout(() => toast.classList.remove("visible"), 4000);
      }

      function renderOperation() {
        const target = document.querySelector("#operationStatus");
        if (!target) return;
        if (!operationStatus) {
          target.className = "operation";
          target.textContent = "";
          return;
        }
        target.className = "operation active " + escapeAttr(operationStatus.status || "");
        target.textContent = operationStatus.message || "";
        target.title = operationStatus.message || "";
      }

      function buildGroupChildrenIndex(graph) {
        const children = new Map();
        for (const edge of graph.edges || []) {
          let parent;
          let child;
          if (edge.predicate === "part_of") { parent = edge.target; child = edge.source; }
          else if (edge.predicate === "contains") { parent = edge.source; child = edge.target; }
          else continue;
          if (!parent || !child || parent === child) continue;
          if (!children.has(parent)) children.set(parent, new Set());
          children.get(parent).add(child);
        }
        return children;
      }

      function isGroupCollapsed(nodeId, childCount) {
        if (userExpandedGroups.has(nodeId)) return false;
        if (userCollapsedGroups.has(nodeId)) return true;
        return false; // Folding is explicit; All must really show all nodes.
      }

      // Fold collapsed groups: hide their part_of/contains descendants and reroute
      // the hidden nodes' edges onto the group node, aggregated with a count.
      function applyGroupFolding(graph) {
        if (!graph || !Array.isArray(graph.nodes)) return graph;
        const childrenIndex = buildGroupChildrenIndex(graph);
        groupFoldState = { childrenIndex, collapsed: new Set(), hiddenReps: new Map() };
        if (childrenIndex.size === 0) return graph;

        const parentIndex = new Map();
        for (const [parent, kids] of childrenIndex) {
          for (const kid of kids) {
            if (!parentIndex.has(kid)) parentIndex.set(kid, []);
            parentIndex.get(kid).push(parent);
          }
        }
        const collapsed = groupFoldState.collapsed;
        for (const [parent, kids] of childrenIndex) {
          if (isGroupCollapsed(parent, kids.size)) collapsed.add(parent);
        }
        if (collapsed.size === 0) return graph;

        // A child stays visible while at least one of its parent groups is both
        // expanded and itself visible; roots are always visible.
        const visibleMemo = new Map();
        const nodeVisible = (id, stack) => {
          if (visibleMemo.has(id)) return visibleMemo.get(id);
          const parents = parentIndex.get(id);
          if (!parents || parents.length === 0) return true;
          if (stack.has(id)) return true;
          stack.add(id);
          const visible = parents.some((parent) => !collapsed.has(parent) && nodeVisible(parent, stack));
          stack.delete(id);
          visibleMemo.set(id, visible);
          return visible;
        };
        // Hidden nodes roll up to their nearest visible collapsed ancestor.
        const representative = (id, stack) => {
          if (stack.has(id)) return undefined;
          stack.add(id);
          const parents = parentIndex.get(id) || [];
          for (const parent of parents) {
            if (collapsed.has(parent) && nodeVisible(parent, new Set())) return parent;
          }
          for (const parent of parents) {
            const found = representative(parent, stack);
            if (found) return found;
          }
          return undefined;
        };

        const hiddenReps = new Map();
        for (const node of graph.nodes) {
          if (nodeVisible(node.id, new Set())) continue;
          const rep = representative(node.id, new Set());
          if (rep) hiddenReps.set(node.id, rep);
        }
        groupFoldState.hiddenReps = hiddenReps;
        if (hiddenReps.size === 0) return graph;

        const foldedCounts = new Map();
        for (const rep of hiddenReps.values()) {
          foldedCounts.set(rep, (foldedCounts.get(rep) || 0) + 1);
        }

        const nodes = [];
        for (const node of graph.nodes) {
          if (hiddenReps.has(node.id)) continue;
          const count = foldedCounts.get(node.id);
          nodes.push(count ? { ...node, foldedCount: count } : node);
        }

        const edges = [];
        const aggregated = new Map();
        for (const edge of graph.edges || []) {
          const source = hiddenReps.get(edge.source) || edge.source;
          const target = hiddenReps.get(edge.target) || edge.target;
          if (source === edge.source && target === edge.target) {
            edges.push(edge);
            continue;
          }
          if (source === target) continue;
          const key = source < target ? source + "::" + target : target + "::" + source;
          const existing = aggregated.get(key);
          if (existing) {
            existing.meta.foldedRelationCount += 1;
            existing.label = existing.meta.foldedRelationCount + " relations";
            continue;
          }
          aggregated.set(key, {
            ...edge,
            id: "folded:" + key,
            source,
            target,
            label: edge.label || edge.predicate,
            meta: { ...(edge.meta || {}), foldedRelationCount: 1 }
          });
        }
        for (const entry of aggregated.values()) edges.push(entry);
        return { ...graph, nodes, edges };
      }

      function graphGroupChildCount(nodeId) {
        const kids = groupFoldState.childrenIndex.get(nodeId);
        return kids ? kids.size : 0;
      }

      function isCollapsedGroupNode(nodeId) {
        return groupFoldState.collapsed.has(nodeId);
      }

      function collapseGraphGroup(nodeId) {
        userCollapsedGroups.add(nodeId);
        userExpandedGroups.delete(nodeId);
        renderGraph();
      }

      function expandGraphGroup(nodeId) {
        userExpandedGroups.add(nodeId);
        userCollapsedGroups.delete(nodeId);
        const kids = groupFoldState.childrenIndex.get(nodeId);
        if (kids) {
          // Seed children around the group so the expand reads as a local unfold
          // instead of a full relayout (legacy SVG uses graphPositions, the
          // force-graph viewer consumes pendingFoldSeeds via foldSeedId).
          for (const kid of kids) pendingFoldSeeds.set(kid, nodeId);
          seedFoldPositions(nodeId, kids);
        }
        renderGraph();
      }

      function seedFoldPositions(groupId, kids) {
        const center = graphPositions.get(groupId);
        if (!center) return;
        let index = 0;
        for (const kid of kids) {
          if (!graphPositions.has(kid)) {
            const angle = (Math.PI * 2 * index) / kids.size;
            graphPositions.set(kid, { x: center.x + Math.cos(angle) * 56, y: center.y + Math.sin(angle) * 56 });
          }
          index += 1;
        }
      }

      function toggleGraphGroupFold(node) {
        if (!node) return false;
        if (isVirtualTypeGroup(node)) {
          setTypeGroupExpanded(node.meta?.groupType, true);
          return true;
        }
        if (isCollapsedGroupNode(node.id)) {
          expandGraphGroup(node.id);
          return true;
        }
        if (graphGroupChildCount(node.id) > 0) {
          collapseGraphGroup(node.id);
          return true;
        }
        return false;
      }

      function matchesGraphTextFilter(node, filter) {
        if (memoryExplorer) return memoryExplorer.matchesNode(node);
        return !filter || node.label.toLowerCase().includes(filter) || graphViewType(node).includes(filter) || node.type.includes(filter) || (node.provider || "").includes(filter);
      }

      // Runs the whole node filter pipeline while recording WHY each node was
      // dropped, so the search dropdown, the fade mode and the visibility chip
      // can explain (and undo) every hiding cause instead of silently losing
      // nodes. Pinned nodes bypass everything; context-scope nodes keep their
      // historic bypass of type/value/perspective only.
      function computeGraphVisibility(graph, filter) {
        const hidden = new Map();
        const mark = (node, cause, label) => {
          if (!hidden.has(node.id)) hidden.set(node.id, { cause, label });
        };
        // With containment the level replaces the focus window.
        const focus = graphPerspective === "map" || graphContainmentActive() ? undefined : focusedNodeId || ensureFocusedNode(graph);
        const perspectiveNodes = focus ? nodesWithinDepth(graph, focus, graphPerspective === "deps" ? 3 : 2) : undefined;
        let nodes = [];
        for (const node of graph.nodes || []) {
          if (memoryExplorer && node.provider !== "containment" && !memoryExplorer.matchesNode(node)) { mark(node, "memory", "Memory filter"); continue; }
          const pinned = graphPinnedNodeIds.has(node.id) || node.provider === "containment";
          if (!pinned && !isNodeInContextScope(node)) {
            const viewType = graphViewType(node);
            if (!activeGraphTypes.has(viewType)) { mark(node, "type", typeLabel(viewType) + " hidden"); continue; }
            if (viewType === "source" && !graphShowSources) { mark(node, "sources", "sources and captures hidden (Filters)"); continue; }
            if (!matchesGraphValueFilter(node)) { mark(node, "value", "unchecked in " + typeLabel(viewType)); continue; }
            if (!matchesGraphPerspective(node, perspectiveNodes)) { mark(node, "perspective", "outside " + graphPerspective + " perspective"); continue; }
          }
          if (!pinned && !matchesGraphFocusFilter(node)) { mark(node, "focus", "below focus level"); continue; }
          if (!pinned && !matchesGraphTextFilter(node, filter)) { mark(node, "text", "text filter"); continue; }
          nodes.push(node);
        }
        const depthFocus = selectedNodeId || focusedNodeId;
        if (graphDepth > 0 && depthFocus) {
          const within = nodesWithinDepth(graph, depthFocus, graphDepth);
          nodes = nodes.filter((node) => {
            if (within.has(node.id) || graphPinnedNodeIds.has(node.id)) return true;
            mark(node, "depth", "beyond depth " + graphDepth);
            return false;
          });
        }
        if (graphIsolateMode === "hide" && contextScopeHasSelection()) {
          nodes = nodes.filter((node) => {
            if (isNodeInContextScope(node) || graphPinnedNodeIds.has(node.id)) return true;
            mark(node, "scope", "outside context scope");
            return false;
          });
        }
        nodes = prioritizeGraphNodes(nodes, filter);
        const limit = graphNodeLimit(filter);
        if (nodes.length > limit) {
          const kept = [];
          let budget = limit;
          for (const node of nodes) {
            if (graphPinnedNodeIds.has(node.id) || node.id === selectedNodeId || node.id === focusedNodeId) {
              kept.push(node);
              continue;
            }
            if (budget > 0) {
              kept.push(node);
              budget -= 1;
            } else {
              mark(node, "cap", "over the " + limit + " node display limit");
            }
          }
          nodes = kept;
        }
        return { nodes, hidden, capLimit: limit };
      }

      // In fade mode, filtered-out nodes that touch a visible node stay in the
      // layout as ghosts (capped, most-connected first) so missing context is
      // noticeable and recoverable via right-click.
      function collectGhostNodes(graph, hidden, nodeIds) {
        const GHOST_LIMIT = 80;
        const candidates = new Map();
        for (const edge of graph.edges || []) {
          let ghostId;
          let anchorId;
          if (hidden.has(edge.source) && nodeIds.has(edge.target)) { ghostId = edge.source; anchorId = edge.target; }
          else if (hidden.has(edge.target) && nodeIds.has(edge.source)) { ghostId = edge.target; anchorId = edge.source; }
          else continue;
          if (!candidates.has(ghostId)) candidates.set(ghostId, { edges: [], links: 0 });
          const entry = candidates.get(ghostId);
          entry.links += 1;
          if (entry.edges.length < 6) entry.edges.push({ ...edge, ghost: true });
          void anchorId;
        }
        const nodesById = new Map((graph.nodes || []).map((node) => [node.id, node]));
        const picked = Array.from(candidates.entries())
          .sort((left, right) => right[1].links - left[1].links)
          .slice(0, GHOST_LIMIT);
        const ghostNodes = [];
        const ghostEdges = [];
        for (const [ghostId, entry] of picked) {
          const node = nodesById.get(ghostId);
          if (!node) continue;
          ghostNodes.push({ ...node, ghost: true });
          for (const edge of entry.edges) ghostEdges.push(edge);
        }
        return { ghostNodes, ghostEdges };
      }

      // Explains why a node is absent from the current render: a filter cause
      // recorded by computeGraphVisibility, a collapsed part_of/contains group,
      // or a virtual type group.
      function hiddenReasonForNode(nodeId) {
        if (lastGraphVisibility.renderedIds.has(nodeId)) return undefined;
        const filtered = lastGraphVisibility.hidden.get(nodeId);
        if (filtered) return filtered;
        const groupId = graphTypeGroupState.memberToGroup.get(nodeId);
        if (groupId) {
          const group = graphTypeGroupState.groups.get(groupId);
          return { cause: "type-group", label: "inside " + (group ? group.label : "a type") + " group", groupId };
        }
        const rep = groupFoldState.hiddenReps.get(nodeId);
        if (rep) {
          const parent = (state.graph.nodes || []).find((node) => node.id === rep);
          return { cause: "fold", label: "inside collapsed " + compactLabel(parent?.label || "group", 18), rep };
        }
        if (graphContainmentActive() && lastContainmentView) {
          const holder = lastContainmentView.rep.get(nodeId);
          return { cause: "inside", label: holder ? "inside " + compactLabel(containmentLabel(holder), 18) : "at another level" };
        }
        return { cause: "unknown", label: "not in the current render" };
      }

      // Undoes whatever hides the node: uncheckable filters are fixed in
      // place, structural causes (depth, cap, perspective, focus, scope) pin
      // the node instead, groups are expanded. Ends with the camera on it.
      function revealGraphNode(nodeId) {
        const node = (state.graph.nodes || []).find((entry) => entry.id === nodeId);
        if (!node) return;
        for (let pass = 0; pass < 4; pass += 1) {
          const reason = hiddenReasonForNode(nodeId);
          if (!reason) break;
          if (reason.cause === "inside") { showEntityInLevel(nodeId); return; }
          if (reason.cause === "type") {
            activeGraphTypes.add(graphViewType(node));
          } else if (reason.cause === "value") {
            const viewType = graphViewType(node);
            graphExcludedValues[viewType]?.delete(nodeId);
            if (graphExcludedValues[viewType] && !graphExcludedValues[viewType].size) delete graphExcludedValues[viewType];
          } else if (reason.cause === "text") {
            const filterInput = document.querySelector("#filter");
            if (filterInput) filterInput.value = "";
          } else if (reason.cause === "type-group") {
            const group = graphTypeGroupState.groups.get(reason.groupId);
            setTypeGroupExpanded(group?.meta?.groupType, true);
          } else if (reason.cause === "fold") {
            userExpandedGroups.add(reason.rep);
            userCollapsedGroups.delete(reason.rep);
          } else {
            graphPinnedNodeIds.add(nodeId);
          }
          renderGraph();
        }
        recentGraphChanges = { ids: new Set([nodeId]), at: Date.now() };
        renderGraphFilterSurfaces();
        const rendered = (state.graph.nodes || []).find((entry) => entry.id === nodeId);
        if (rendered) {
          selectNode(rendered);
          window.setTimeout(() => graphViewer?.focusSelected?.(), 120);
        }
      }

      function unpinGraphNode(nodeId) {
        graphPinnedNodeIds.delete(nodeId);
        renderGraphFilterSurfaces();
      }

      // Shows a whole search in the graph (perimeter, document): the full map,
      // no focus depth, the search in the bar with its pin action.
      function showGraphSearch(text) {
        const input = document.querySelector("#filter");
        if (!input) return;
        if (focusedNodeId || graphPerspective !== "map" || graphDepth) {
          focusedNodeId = undefined;
          setGraphPerspective("map");
          graphDepth = 0;
          renderGraphFilterPanel();
        }
        input.value = text;
        renderGraph();
        input.focus();
        renderGraphSearchResults();
      }

      function renderGraphSearchResults() {
        if (memoryExplorer?.isList()) return;
        const container = document.querySelector("#graphSearchResults");
        const input = document.querySelector("#filter");
        if (!container || !input) return;
        const text = input.value;
        const onGraphView = document.querySelector(".topbar")?.classList.contains("map-active");
        if (!text.trim() || !onGraphView) {
          container.hidden = true;
          container.innerHTML = "";
          return;
        }
        const search = memoryExplorer.parseSearch(text);
        const structured = search.criteria.length > 0;
        const all = search.empty ? [] : (state.graph.nodes || []).filter((node) => memoryExplorer.matchesSearch(node, text));
        const matches = all
          .sort((left, right) => {
            const leftHidden = hiddenReasonForNode(left.id) ? 1 : 0;
            const rightHidden = hiddenReasonForNode(right.id) ? 1 : 0;
            if (leftHidden !== rightHidden) return leftHidden - rightHidden;
            return (left.label || "").localeCompare(right.label || "");
          })
          .slice(0, 12);
        const suggestions = memoryExplorer.suggestSearch(text);
        const suggestionHtml = suggestions.length
          ? '<div class="graph-search-suggestions" role="listbox" aria-label="Complete the search">' + suggestions.map((item, index) =>
            '<div class="graph-search-row graph-search-suggestion" role="option" tabindex="0" data-search-suggestion="' + index + '"><span class="graph-search-label">' + escapeHtml(item.label) + '</span><small>' + escapeHtml(item.hint || "") + '</small></div>').join("") + '</div>'
          : "";
        const chips = memoryExplorer.describeSearch(text);
        const headHtml = !search.empty
          ? '<div class="graph-search-head"><div class="graph-search-criteria">' + chips.map((chip) => '<span class="graph-search-criterion' + (chip.negate ? " negate" : "") + '">' + (chip.negate ? "Sauf " : "") + escapeHtml(chip.text) + '</span>').join("") + '</div>' +
            '<div class="graph-search-summary"><small>' + all.length + (all.length === 1 ? " node" : " nodes") + '</small><button type="button" class="graph-search-pin" data-search-pin title="Keep this search as a filter of the view">Pin to the view</button></div></div>'
          : "";
        const hint = '<div class="graph-search-hint">Combine: <code>tag:</code> <code>type:</code> <code>team:</code> <code>project:</code> <code>source:</code> · <code>-</code> to exclude · <code>,</code> for “or”</div>';
        const rowsHtml = matches.length ? matches.map((node) => {
          const reason = hiddenReasonForNode(node.id);
          const dot = '<i class="dot" style="background:' + (colors[graphViewType(node)] || "var(--muted)") + (reason ? ";opacity:0.35" : "") + '"></i>';
          const meta = '<small>' + escapeHtml(typeLabel(graphViewType(node))) + '</small>';
          const status = reason
            ? '<span class="graph-search-reason" title="' + escapeAttr(reason.label) + '">' + escapeHtml(reason.label) + '</span><button type="button" class="graph-search-reveal" data-search-reveal="' + escapeAttr(node.id) + '">Reveal</button>'
            : "";
          return '<div class="graph-search-row' + (reason ? " hidden-node" : "") + '" role="button" tabindex="0" data-search-node="' + escapeAttr(node.id) + '">' + dot + '<span class="graph-search-label">' + escapeHtml(compactLabel(node.label || node.id, 34)) + '</span>' + meta + status + '</div>';
        }).join("") + (all.length > matches.length ? '<div class="graph-search-empty">… and ' + (all.length - matches.length) + ' more, shown in the graph</div>' : "")
          : search.empty ? "" : '<div class="graph-search-empty">No node matches</div>';
        container.innerHTML = suggestionHtml + headHtml + rowsHtml + (structured || suggestions.length || search.empty ? hint : "");
        container.hidden = false;
        container.querySelectorAll("[data-search-suggestion]").forEach((row) => {
          const pick = () => {
            input.value = suggestions[Number(row.dataset.searchSuggestion)].text;
            input.focus();
            renderGraph();
            renderGraphSearchResults();
          };
          row.addEventListener("mousedown", (event) => event.preventDefault());
          row.addEventListener("click", pick);
          row.addEventListener("keydown", (event) => { if (event.key === "Enter") pick(); });
        });
        container.querySelector("[data-search-pin]")?.addEventListener("click", (event) => {
          event.stopPropagation();
          const value = input.value;
          container.hidden = true;
          input.value = "";
          memoryExplorer.pinSearch(value);
        });
        // Picking a result ends a plain search: it must not linger as a text
        // filter that hides the rest of the graph. A criteria search (a
        // perimeter, a tag…) stays, so its nodes can be explored one by one.
        const clearSearch = () => {
          container.hidden = true;
          if (structured) return;
          input.value = "";
          renderGraph();
        };
        container.querySelectorAll("[data-search-reveal]").forEach((button) => {
          button.addEventListener("click", (event) => {
            event.stopPropagation();
            clearSearch();
            revealGraphNode(button.dataset.searchReveal);
          });
        });
        container.querySelectorAll("[data-search-node]").forEach((row) => {
          row.addEventListener("click", () => {
            const id = row.dataset.searchNode;
            const reason = hiddenReasonForNode(id);
            clearSearch();
            if (reason) {
              revealGraphNode(id);
              return;
            }
            const node = (state.graph.nodes || []).find((entry) => entry.id === id);
            if (node) {
              recentGraphChanges = { ids: new Set([id]), at: Date.now() };
              selectNode(node);
              window.setTimeout(() => graphViewer?.focusSelected?.(), 120);
            }
          });
        });
      }

      function setGraphHiddenMode(mode) {
        graphHiddenMode = mode === "fade" ? "fade" : "hide";
        document.querySelectorAll("[data-hidden-mode]").forEach((button) => {
          button.classList.toggle("active", button.dataset.hiddenMode === graphHiddenMode);
        });
        renderGraph();
        scheduleGraphFiltersSave();
      }

      function renderGraphVisibilityChip() {
        const chip = document.querySelector("#graphVisibilityChip");
        if (!chip) return;
        const hiddenCount = Math.max(0, lastGraphVisibility.hidden.size - lastGraphVisibility.faded);
        const parts = ['<strong>' + lastGraphVisibility.shown + '</strong> shown'];
        if (lastGraphVisibility.faded) parts.push(lastGraphVisibility.faded + " faded");
        parts.push((hiddenCount ? '<span class="warn">' + hiddenCount + " hidden</span>" : "0 hidden"));
        const dataTruncated = (state.graph?.diagnostics || []).some((diagnostic) => diagnostic.provider === "work-memory" && diagnostic.status === "degraded" && String(diagnostic.message || "").startsWith("Graph data truncated"));
        if (dataTruncated) parts.push('<span class="warn">data truncated</span>');
        chip.innerHTML = parts.join(" · ");
        chip.classList.toggle("has-hidden", hiddenCount > 0 || dataTruncated);
        const breakdown = document.querySelector("#graphVisibilityBreakdown");
        if (breakdown && !breakdown.hidden) renderGraphVisibilityBreakdown();
      }

      function renderGraphVisibilityBreakdown() {
        const breakdown = document.querySelector("#graphVisibilityBreakdown");
        if (!breakdown) return;
        const CAUSE_LABELS = {
          type: "Types unchecked",
          value: "Value selections",
          perspective: "Perspective",
          focus: "Focus level",
          text: "Text filter",
          depth: "Focus depth",
          scope: "Context scope",
          cap: "Node display limit"
        };
        const counts = new Map();
        for (const reason of lastGraphVisibility.hidden.values()) {
          counts.set(reason.cause, (counts.get(reason.cause) || 0) + 1);
        }
        const rows = Array.from(counts.entries())
          .sort((left, right) => right[1] - left[1])
          .map(([cause, count]) =>
            '<button type="button" class="visibility-cause' + (cause === "cap" ? " warn" : "") + '" data-visibility-cause="' + escapeAttr(cause) + '"><span>' + escapeHtml(CAUSE_LABELS[cause] || cause) + '</span><strong>' + count + '</strong></button>'
          ).join("");
        breakdown.innerHTML = rows || '<div class="visibility-cause none">Nothing is hidden</div>';
        breakdown.querySelectorAll("[data-visibility-cause]").forEach((button) => {
          button.addEventListener("click", () => {
            breakdown.hidden = true;
            graphFilterPanelOpen = true;
            renderGraphFilterToggle();
            renderGraphFilterPanel();
          });
        });
      }

      /* ---------- Containment: one level of the graph at a time ---------- */
      let lastRenderedGraphTypes = [];

      // A search or a perimeter (like Me) looks across the whole memory: it shows its matches
      // wherever they are, so the levels step aside while it is on.
      function graphContainmentActive() {
        if (!graphContainmentOn || memoryExplorer?.isList?.()) return false;
        if (String(document.querySelector("#filter")?.value || "").trim()) return false;
        return !String(memoryExplorer?.pinnedSearch?.() || "").trim();
      }

      function containmentIndex() {
        const graph = state.graph || { nodes: [], edges: [] };
        if (graphContainmentIndexSource !== graph || !graphContainmentIndex) {
          graphContainmentIndex = graphContainment.index(graph, (node) => (node ? graphViewType(node) : ""));
          graphContainmentIndexSource = graph;
        }
        return graphContainmentIndex;
      }

      function containmentKindLabel(type, count) {
        if (count !== 1) return typeLabel(type).toLowerCase();
        const singular = { person: "person", problem: "work item", feature: "sub-item", source: "source", repository: "repository", discovery: "discovery", capture: "capture", group: "group" };
        return singular[type] || String(type || "item").replace(/_/g, " ");
      }

      function describeHeld(kinds) {
        return kinds.slice().sort((left, right) => right[1] - left[1]).slice(0, 3).map(([type, count]) => count + " " + containmentKindLabel(type, count)).join(" · ");
      }

      function containmentLabel(id) {
        if (id === graphContainment.TO_SORT) return "To sort";
        const node = containmentIndex().nodes.get(id);
        return node ? String(node.label || node.name || id) : String(id || "");
      }

      function containmentPathText(id) {
        const chain = graphContainment.chainTo(containmentIndex(), id);
        chain.pop();
        return chain.map(containmentLabel).join(" › ") || "Top level";
      }

      // The current level of the graph: what the entity you are in holds, folded and grouped.
      function containmentGraph() {
        const ix = containmentIndex();
        const view = graphContainment.view(state.graph || { nodes: [], edges: [] }, ix, {
          path: graphLevelPath,
          isHidden: (node) => Boolean(node) && !graphPinnedNodeIds.has(node.id) && !isNodeInContextScope(node) && (!activeGraphTypes.has(graphViewType(node)) || (graphViewType(node) === "source" && !graphShowSources)),
          share: graphContainmentShare,
          group: graphContainmentGroup,
          pinned: graphPinnedOut,
          describe: describeHeld
        });
        graphLevelPath = view.path;
        for (const node of view.nodes) {
          if (!node.containment?.outside) continue;
          const holder = ix.parentsOf(node.id)[0];
          node.containment.sub = holder ? containmentLabel(holder) : "Top level";
        }
        lastContainmentView = view;
        const container = view.container;
        graphRoomInput = container ? { label: containmentLabel(container), kind: container === graphContainment.TO_SORT ? "group" : containmentKindLabel(graphViewType(ix.nodes.get(container)), 1) } : undefined;
        return { ...(state.graph || {}), nodes: view.nodes, edges: view.edges };
      }

      function graphShapes() {
        const shapes = { ...DEFAULT_GRAPH_SHAPES };
        for (const [type, look] of Object.entries(graphAppearance)) {
          if (look && GRAPH_SHAPE_CHOICES.includes(look.shape)) shapes[type] = look.shape;
        }
        return shapes;
      }

      function graphShapeSvg(shape, color) {
        const r = 5.6;
        const poly = (sides, radius, offset, inner) => {
          const points = [], steps = inner ? sides * 2 : sides;
          for (let index = 0; index < steps; index += 1) {
            const angle = (offset + (index * 360) / steps) * Math.PI / 180, rr = inner && index % 2 ? inner : radius;
            points.push((Math.cos(angle) * rr).toFixed(2) + "," + (Math.sin(angle) * rr).toFixed(2));
          }
          return '<polygon points="' + points.join(" ") + '"/>';
        };
        const body = shape === "square" ? '<rect x="-5.2" y="-5.2" width="10.4" height="10.4" rx="1.9"/>'
          : shape === "diamond" ? poly(4, r * 1.04, -90)
          : shape === "hexagon" ? poly(6, r * 1.1, -90)
          : shape === "octagon" ? poly(8, r * 1.06, 22.5)
          : shape === "triangle" ? '<g transform="translate(0 1)">' + poly(3, r * 1.38, -90) + '</g>'
          : shape === "pentagon" ? poly(5, r * 1.12, -90)
          : shape === "star" ? poly(5, r * 1.32, -90, r * 0.62)
          : '<circle r="' + r + '"/>';
        return '<svg viewBox="-8 -8 16 16" aria-hidden="true"><g fill="' + escapeAttr(color || "#888") + '">' + body + '</g></svg>';
      }

      function graphTypeIcon(type) {
        return graphShapeSvg(graphShapes()[type] || "circle", colors[type] || colors.group);
      }

      function setGraphLevel(path, selectId) {
        graphLevelPath = path;
        graphParentPicker = undefined;
        graphLinkComposer = undefined;
        graphSideSelection = selectId ? { node: selectId } : undefined;
        selectedNodeId = selectId;
        selectedRelationId = undefined;
        scheduleGraphFiltersSave();
        renderGraph();
      }

      function enterGraphLevel(id) {
        if (!containmentIndex().kidsOf(id).length) return;
        setGraphLevel([...graphLevelPath, id]);
      }

      function graphLevelUp() {
        if (!graphLevelPath.length) return;
        setGraphLevel(graphLevelPath.slice(0, -1), graphLevelPath[graphLevelPath.length - 1]);
      }

      // Opens the level where an entity sits (inside its first holder), with the entity selected.
      function showEntityInLevel(id) {
        const ix = containmentIndex();
        const node = ix.nodes.get(id);
        if (!node) return;
        const chain = graphContainment.chainTo(ix, id);
        chain.pop();
        activeGraphTypes.add(graphViewType(node));
        setGraphLevel(chain, id);
      }

      function selectGraphSide(selection) {
        graphSideSelection = selection;
        graphParentPicker = undefined;
        graphLinkComposer = undefined;
        graphAppearanceOpen = false;
        selectedNodeId = selection?.node;
        selectedRelationId = undefined;
        renderGraph();
      }

      // The right column: the details of what you selected or entered, the filters, or Colours and shapes.
      function renderGraphContainmentChrome() {
        const stage = document.querySelector('[data-panel="map"]');
        const levelBar = document.querySelector("#graphLevelBar");
        const legend = document.querySelector("#graphLegend");
        const side = document.querySelector("#graphSidePanel");
        if (!stage || !levelBar || !legend || !side) return;
        const list = Boolean(memoryExplorer?.isList?.());
        const active = graphContainmentActive();
        const mode = list ? "" : graphAppearanceOpen ? "appearance" : graphFilterPanelOpen ? "" : active && (graphSideSelection || graphLevelPath.length) ? "details" : "";
        stage.classList.toggle("graph-column-open", !list && (Boolean(mode) || graphFilterPanelOpen));
        stage.classList.toggle("memory-filters-open", list && graphFilterPanelOpen);
        levelBar.hidden = !active;
        if (active) levelBar.innerHTML = graphLevelBarHtml();
        legend.hidden = list || !lastRenderedGraphTypes.length;
        if (!legend.hidden) legend.innerHTML = graphLegendHtml();
        const scroll = side.scrollTop;
        side.hidden = !mode;
        side.innerHTML = mode === "appearance" ? graphAppearanceHtml() : mode === "details" ? graphSideHtml() : "";
        side.scrollTop = scroll;
        const query = side.querySelector("[data-gc-pick-query]");
        if (query && graphParentPicker?.focus) { query.focus(); query.setSelectionRange(query.value.length, query.value.length); graphParentPicker.focus = false; }
        const linkQuery = side.querySelector("[data-gc-link-query]");
        if (linkQuery && graphLinkComposer?.focus) { linkQuery.focus(); linkQuery.setSelectionRange(linkQuery.value.length, linkQuery.value.length); graphLinkComposer.focus = false; }
        if (graphSideScrollTo && mode === "details") {
          const section = side.querySelector('[data-gc-section="' + graphSideScrollTo + '"]');
          if (section) side.scrollTop = Math.max(0, section.offsetTop - 12);
          graphSideScrollTo = undefined;
        }
      }

      function graphLevelBarHtml() {
        const parts = ['<span class="gc-lead">Level</span>', graphLevelPath.length ? '<button type="button" class="gc-crumb" data-gc-level="-1">Top</button>' : '<span class="gc-here">Top</span>'];
        graphLevelPath.forEach((id, index) => {
          parts.push('<span class="gc-sep">›</span>');
          parts.push(index === graphLevelPath.length - 1 ? '<span class="gc-here">' + escapeHtml(containmentLabel(id)) + '</span>' : '<button type="button" class="gc-crumb" data-gc-level="' + index + '">' + escapeHtml(containmentLabel(id)) + '</button>');
        });
        return parts.join("");
      }

      function graphLegendHtml() {
        return lastRenderedGraphTypes.filter((type) => type !== "group").map((type) =>
          '<button type="button" class="gc-chip" data-gc-legend="' + escapeAttr(type) + '" aria-pressed="true" title="Hide ' + escapeAttr(typeLabel(type).toLowerCase()) + ' (Filters shows them again)">' + graphTypeIcon(type) + escapeHtml(typeLabel(type)) + '</button>').join("") +
          '<button type="button" class="gc-chip gc-edit" data-gc-appearance aria-expanded="' + graphAppearanceOpen + '">Colours and shapes…</button>';
      }

      function graphSideHtml() {
        const view = lastContainmentView;
        if (!view) return "";
        const selection = graphSideSelection;
        if (selection?.line) return graphSideLineHtml(selection.line);
        if (selection?.node) {
          const node = view.nodes.find((candidate) => candidate.id === selection.node);
          if (node?.containment?.outside) return graphSideOutsideHtml(node);
          if (node) return graphSideNodeHtml(node);
        }
        return graphSideLevelHtml();
      }

      function gcKind(type, label) {
        return '<span class="gc-kind">' + graphTypeIcon(type) + escapeHtml(label || containmentKindLabel(type, 1).replace(/^./, (c) => c.toUpperCase())) + '</span>';
      }

      // The stored link behind what the graph draws (a carried line keeps the original id after its prefix).
      function graphOriginalEdge(id) {
        const key = String(id || "").replace(/^containment-carried:/, "");
        return (state.graph?.edges || []).find((edge) => String(edge.id) === key);
      }

      function relationTypeSelectHtml(type, attrs) {
        const known = RELATION_TYPE_GROUPS.some((group) => group[1].includes(type));
        return '<select class="gc-rel" data-vp-native ' + attrs + '>' + (known ? "" : '<option value="' + escapeAttr(type) + '" selected>' + escapeHtml(type.replace(/_/g, " ")) + '</option>') + relationTypeOptionsHtml(type) + '</select>';
      }

      // A link's type: a menu for an explicit relation, a plain pill for an organisation or derived link.
      function gcRelControl(edge) {
        const type = graphRelationType(edge);
        const payload = graphRelationDeletePayload(edge);
        if (payload?.relationId) return relationTypeSelectHtml(type, 'data-gc-reltype="' + escapeAttr(String(edge.id)) + '" aria-label="Link type" title="Change the type of this link"');
        return '<span class="gc-pill" title="' + (payload ? "Organisation link: delete it and add another to change its type" : "Comes from a source or a capture: it changes there") + '">' + escapeHtml(type.replace(/_/g, " ")) + '</span>';
      }

      function gcUnlinkButton(edge) {
        if (!graphRelationDeletePayload(edge)) return "";
        return '<button type="button" class="gc-x" data-gc-unlink="' + escapeAttr(String(edge.id)) + '" title="Delete this link" aria-label="Delete this link">×</button>';
      }

      function gcEntityButton(id) {
        const node = containmentIndex().nodes.get(id);
        return '<button type="button" class="gc-link gc-ent" data-gc-reveal="' + escapeAttr(id) + '" title="Show where it is">' + graphTypeIcon(node ? graphViewType(node) : "group") + '<span>' + escapeHtml(containmentLabel(id)) + '</span></button>';
      }

      // One link of the selected entity, read as a sentence: "[type] other" going out, "other [type]" coming in.
      function gcLinkCard(edge, from) {
        const out = edge.source === from;
        const other = out ? edge.target : edge.source;
        const sentence = out ? gcRelControl(edge) + gcEntityButton(other) : gcEntityButton(other) + gcRelControl(edge);
        return '<div class="gc-card"><div class="gc-card-head"><div class="gc-rel-line">' + sentence + '</div>' + gcUnlinkButton(edge) + '</div><span class="gc-path">' + escapeHtml(containmentPathText(other)) + '</span></div>';
      }

      function gcLinksSection(node, own) {
        const id = node.id, all = Boolean(graphSideSelection?.allLinks), limit = 12;
        const order = (left, right) => graphRelationType(left).localeCompare(graphRelationType(right)) || containmentLabel(left.source === id ? left.target : left.source).localeCompare(containmentLabel(right.source === id ? right.target : right.source));
        const outs = own.filter((edge) => edge.source === id).sort(order), ins = own.filter((edge) => edge.source !== id).sort(order);
        const name = escapeHtml(compactLabel(containmentLabel(id), 24));
        const list = (edges, title) => edges.length ? '<div class="gc-sub">' + title + ' <span>' + edges.length + '</span></div><div class="gc-cards">' + (all ? edges : edges.slice(0, limit)).map((edge) => gcLinkCard(edge, id)).join("") + '</div>' : "";
        const more = all ? 0 : Math.max(0, outs.length - limit) + Math.max(0, ins.length - limit);
        const composer = entityRefForNode(node) ? (graphLinkComposer?.id === id ? graphLinkComposerHtml(node) : '<div><button type="button" class="gc-link" data-gc-linker="' + escapeAttr(id) + '">+ Add a link</button></div>') : "";
        return '<div class="gc-sec" data-gc-section="links"><h3>Links <span>' + own.length + '</span></h3>' +
          (own.length ? list(outs, name + " →") + list(ins, "→ " + name) : '<p class="gc-why">No link of its own: what holds it says enough.</p>') +
          (more ? '<div><button type="button" class="gc-link" data-gc-links-all>Show ' + more + ' more</button></div>' : "") + composer + '</div>';
      }

      function graphLinkComposerHtml(node) {
        const query = String(graphLinkComposer.q || "").trim().toLowerCase();
        const options = query ? (state.graph?.nodes || []).filter((candidate) => candidate.id !== node.id && entityRefForNode(candidate) && String(candidate.label || "").toLowerCase().includes(query))
          .sort((left, right) => String(left.label || "").localeCompare(String(right.label || ""))).slice(0, 10) : [];
        return '<div class="gc-pick"><div class="gc-rel-line"><span class="gc-tag">' + escapeHtml(compactLabel(containmentLabel(node.id), 26)) + '</span>' + relationTypeSelectHtml(graphLinkComposer.type || "related_to", 'data-gc-link-type aria-label="Type of the new link"') + '<span class="gc-tag">…</span></div>' +
          '<input class="control" type="search" data-gc-link-query value="' + escapeAttr(graphLinkComposer.q || "") + '" placeholder="Search the entity to link…" aria-label="Find the entity to link">' +
          '<div class="gc-options">' + (options.map((candidate) => '<button type="button" class="gc-option" data-gc-addlink="' + escapeAttr(candidate.id) + '">' + graphTypeIcon(graphViewType(candidate)) + '<span>' + escapeHtml(candidate.label || candidate.id) + '</span><span class="gc-path">' + escapeHtml(typeLabel(graphViewType(candidate)) + " · " + containmentPathText(candidate.id)) + '</span></button>').join("") || '<p class="gc-why">' + (query ? "Nothing matches." : "Type a name to find the entity.") + '</p>') + '</div>' +
          '<div><button type="button" class="gc-link" data-gc-linker-close>Cancel</button></div></div>';
      }

      function graphSideNodeHtml(node) {
        const ix = containmentIndex(), view = lastContainmentView, id = node.id, type = graphViewType(node);
        const virtual = id === graphContainment.TO_SORT;
        const ups = virtual ? [] : ix.parentsOf(id);
        const orphan = ups[0] === graphContainment.TO_SORT;
        const parents = ups.filter((parent) => parent !== graphContainment.TO_SORT);
        const container = view.container;
        const reps = [...new Set(ups.map((parent) => view.rep.get(parent)).filter(Boolean))];
        const bold = (ids) => ids.map((other) => "<b>" + escapeHtml(containmentLabel(other)) + "</b>").join(" and ");
        const why = virtual ? "Entities that nothing holds yet. The agent proposes where each one belongs; until then they wait here."
          : node.containment?.shared
            ? (graphPinnedOut.has(id) && reps.length < 2 ? "Pinned: shown next to " + bold([reps[0] || parents[0]]) + " instead of inside it." : "Out on its own here: it is inside " + bold(reps) + ", which you can both see.")
            : "Inside <b>" + escapeHtml(container ? containmentLabel(container) : "the top level") + "</b>" + (parents.filter((parent) => parent !== container).length && container ? ", and also inside " + bold(parents.filter((parent) => parent !== container)) : "") + ".";
        const kids = ix.kidsOf(id);
        const groups = new Map();
        for (const kid of kids) { const kidType = graphViewType(ix.nodes.get(kid)); if (!groups.has(kidType)) groups.set(kidType, []); groups.get(kidType).push(kid); }
        const contains = [...groups.entries()].sort((left, right) => right[1].length - left[1].length).map(([kidType, list]) =>
          '<div class="gc-group"><span>' + escapeHtml(list.length + " " + containmentKindLabel(kidType, list.length)) + '</span><div class="gc-names">' +
          list.slice(0, 8).map((kid) => '<button type="button" class="gc-link" data-gc-enter-select="' + escapeAttr(id + "|" + kid) + '">' + escapeHtml(containmentLabel(kid)) + (ix.parentsOf(kid).length > 1 ? " ⧉" : "") + '</button>').join("") +
          (list.length > 8 ? '<span class="gc-tag">+' + (list.length - 8) + '</span>' : "") + '</div></div>').join("");
        const parentRows = parents.map((parent) => {
          const payload = graphRelationDeletePayload(ix.edgeOf.get(parent + ">" + id));
          // The last holder can go too: the entity then waits in To sort.
          const remove = payload || parents.length > 1 ? '<button type="button" class="gc-x" data-gc-unparent="' + escapeAttr(parent) + '"' + (payload ? ' title="No longer inside ' + escapeAttr(containmentLabel(parent)) + (parents.length > 1 ? "" : ": it goes to To sort") + '" aria-label="No longer inside ' + escapeAttr(containmentLabel(parent)) + '"' : ' disabled title="Set in the organisation settings"') + '>×</button>' : "";
          return '<div class="gc-row"><div><button type="button" class="gc-link" data-gc-reveal="' + escapeAttr(parent) + '">' + escapeHtml(containmentLabel(parent)) + '</button><span class="gc-path">' + escapeHtml(containmentPathText(parent)) + (parent === container ? " · this level" : "") + '</span></div>' + remove + '</div>';
        }).join("");
        const canAdd = !virtual && Boolean(graphContainment.PARENT_KINDS[type]) && Boolean(entityRefForNode(node));
        const own = virtual ? [] : (state.graph?.edges || []).filter((edge) => !ix.holder(edge) && (edge.source === id || edge.target === id));
        const held = new Set(view.inside.get(id) || []);
        const carried = (state.graph?.edges || []).filter((edge) => !ix.holder(edge) && (held.has(edge.source) !== held.has(edge.target)) && edge.source !== id && edge.target !== id);
        const goInside = kids.length ? '<button type="button" class="gc-btn primary" data-gc-enter="' + escapeAttr(id) + '">Go inside · ' + (node.containment?.count ?? kids.length) + '</button>' : "";
        const card = virtual ? "" : '<button type="button" class="gc-btn" data-gc-card="' + escapeAttr(id) + '">Open the card</button>';
        const pin = !virtual && (parents.length || orphan) ? '<button type="button" class="gc-btn" data-gc-pin="' + escapeAttr(id) + '" aria-pressed="' + graphPinnedOut.has(id) + '" title="Show it next to what holds it instead of inside">Show on its own</button>' : "";
        return '<div class="gc-top"><div class="gc-head">' + gcKind(type) + '<button type="button" class="gc-x" data-gc-close aria-label="Close">✕</button></div><h2>' + escapeHtml(containmentLabel(id)) + '</h2><p class="gc-why">' + why + '</p><div class="gc-actions">' + goInside + card + pin + '</div></div>' +
          (virtual ? "" : '<div class="gc-sec"><h3>Inside <span>' + parents.length + '</span></h3><div class="gc-group">' + (orphan ? '<p class="gc-why">No holder yet: it waits in To sort.</p>' : parentRows || '<p class="gc-why">Top level</p>') + '</div>' +
            (canAdd ? (graphParentPicker?.id === id ? graphParentPickerHtml(node) : '<div><button type="button" class="gc-link" data-gc-picker="' + escapeAttr(id) + '">+ Also inside…</button></div>') : "") + '</div>') +
          (kids.length ? '<div class="gc-sec"><h3>Contains <span>' + kids.length + '</span></h3>' + contains + '</div>' : "") +
          (virtual ? "" : gcLinksSection(node, own)) +
          (carried.length ? '<div class="gc-sec"><h3>Carried for what is inside <span>' + carried.length + '</span></h3>' + carried.slice(0, 12).map((edge) => '<div class="gc-row"><div><span>' + escapeHtml(containmentLabel(edge.source)) + ' <span class="gc-tag">' + escapeHtml(String(edge.predicate || "").replace(/_/g, " ")) + '</span> ' + escapeHtml(containmentLabel(edge.target)) + '</span></div></div>').join("") + '</div>' : "");
      }

      function graphParentPickerHtml(node) {
        const ix = containmentIndex(), type = graphViewType(node);
        const allowed = graphContainment.PARENT_KINDS[type] || [];
        const banned = new Set([node.id, ...graphContainment.descendants(ix, node.id), ...ix.parentsOf(node.id)]);
        const query = String(graphParentPicker.q || "").trim().toLowerCase();
        const options = (state.graph?.nodes || []).filter((candidate) => allowed.includes(graphViewType(candidate)) && !banned.has(candidate.id) && entityRefForNode(candidate) && (!query || String(candidate.label || "").toLowerCase().includes(query)))
          .sort((left, right) => String(left.label || "").localeCompare(String(right.label || ""))).slice(0, 10);
        return '<div class="gc-pick"><input class="control" type="search" data-gc-pick-query value="' + escapeAttr(graphParentPicker.q || "") + '" placeholder="Search ' + escapeAttr(allowed.slice(0, 2).map((kind) => typeLabel(kind).toLowerCase()).join(", ")) + '…" aria-label="Find what it is also inside">' +
          '<div class="gc-options">' + (options.map((candidate) => '<button type="button" class="gc-option" data-gc-addparent="' + escapeAttr(candidate.id) + '">' + graphTypeIcon(graphViewType(candidate)) + '<span>' + escapeHtml(candidate.label || candidate.id) + '</span><span class="gc-path">' + escapeHtml(containmentPathText(candidate.id)) + '</span></button>').join("") || '<p class="gc-why">Nothing matches.</p>') + '</div>' +
          '<div><button type="button" class="gc-link" data-gc-picker-close>Cancel</button></div></div>';
      }

      function graphSideOutsideHtml(node) {
        const view = lastContainmentView, id = node.id;
        const own = (state.graph?.edges || []).filter((edge) => !containmentIndex().holder(edge) && (edge.source === id || edge.target === id));
        return '<div class="gc-top"><div class="gc-head">' + gcKind(graphViewType(node)) + '<button type="button" class="gc-x" data-gc-close aria-label="Close">✕</button></div><h2>' + escapeHtml(containmentLabel(id)) + '</h2>' +
          '<p class="gc-why">Outside <b>' + escapeHtml(containmentLabel(view.container)) + '</b>, in ' + escapeHtml(containmentPathText(id)) + '. Shown because something at this level links to it.</p>' +
          '<div class="gc-actions"><button type="button" class="gc-btn primary" data-gc-reveal="' + escapeAttr(id) + '">Go there</button><button type="button" class="gc-btn" data-gc-card="' + escapeAttr(id) + '">Open the card</button></div></div>' +
          gcLinksSection(node, own);
      }

      function graphSideLineHtml(edgeId) {
        const view = lastContainmentView;
        const edge = view.edges.find((candidate) => candidate.id === edgeId);
        if (!edge) return graphSideLevelHtml();
        const close = '<button type="button" class="gc-x" data-gc-close aria-label="Close">✕</button>';
        if (edge.provider === "containment") {
          return '<div class="gc-top"><div class="gc-head"><span class="gc-kind">Inside</span>' + close + '</div><h2>' + escapeHtml(containmentLabel(edge.target)) + '</h2><p class="gc-why">is inside ' + (edge.meta?.via || []).map((id) => "<b>" + escapeHtml(containmentLabel(id)) + "</b>").join(" and ") + ((edge.meta?.via || [])[0] !== edge.source ? ", which you see here as <b>" + escapeHtml(containmentLabel(edge.source)) + "</b>" : "") + '.</p></div>';
        }
        const all = (edge.meta?.links || [edge]).map((link) => graphOriginalEdge(link.id) || link);
        const counts = new Map();
        for (const link of all) counts.set(graphRelationType(link), (counts.get(graphRelationType(link)) || 0) + 1);
        const only = graphSideSelection?.relType && counts.has(graphSideSelection.relType) ? graphSideSelection.relType : "";
        // Same order as the chips: the most frequent type first, then by name.
        const links = all.filter((link) => !only || graphRelationType(link) === only)
          .sort((left, right) => (counts.get(graphRelationType(right)) - counts.get(graphRelationType(left))) || graphRelationType(left).localeCompare(graphRelationType(right)) || containmentLabel(left.source).localeCompare(containmentLabel(right.source)));
        const chips = counts.size > 1 ? '<div class="gc-types">' + [...counts.entries()].sort((left, right) => right[1] - left[1]).map(([type, count]) => '<button type="button" class="gc-type" data-gc-reltype-only="' + escapeAttr(type) + '" aria-pressed="' + (only === type) + '" title="' + (only === type ? "Show every link" : "Show only these links") + '">' + escapeHtml(type.replace(/_/g, " ")) + '<b>' + count + '</b></button>').join("") + '</div>' : "";
        const ends = [edge.source, edge.target];
        return '<div class="gc-top"><div class="gc-head"><span class="gc-kind">' + (all.length === 1 ? "1 link" : all.length + " links in one line") + '</span>' + close + '</div>' +
          '<div class="gc-ends">' + gcEndChip(edge.source) + '<span class="gc-ends-bar" aria-hidden="true"></span>' + gcEndChip(edge.target) + '</div>' + chips +
          '<p class="gc-why">' + (all.length > 1 ? "The highlighted line joins what you can see. " : "") + 'Each link is stored once, on the entities that really carry it: change its type or delete it here.</p></div>' +
          '<div class="gc-sec"><div class="gc-cards">' + links.map((link) => gcLineLinkCard(link, ends)).join("") + '</div>' +
          (all.length === 1 && graphRelationDeletePayload(all[0])?.relationId ? '<div class="gc-actions"><button type="button" class="gc-btn" data-gc-relcard="' + escapeAttr(String(all[0].id)) + '">Edit its ends or note</button></div>' : "") + '</div>';
      }

      function gcEndChip(id) {
        const node = containmentIndex().nodes.get(id);
        return '<button type="button" class="gc-end" data-gc-select="' + escapeAttr(id) + '" title="' + escapeAttr(containmentLabel(id)) + '">' + graphTypeIcon(node ? graphViewType(node) : "group") + '<span>' + escapeHtml(containmentLabel(id)) + '</span></button>';
      }

      // One link of a line, as a sentence: who carries it, its type (editable), the other end; then where folded ends live.
      function gcLineLinkCard(link, ends) {
        const folded = [link.source, link.target].filter((id) => !ends.includes(id));
        const where = folded.map((id) => '<span class="gc-path">' + (folded.length > 1 ? escapeHtml(compactLabel(containmentLabel(id), 22)) + ": " : "") + escapeHtml(containmentPathText(id)) + '</span>').join("");
        return '<div class="gc-card"><div class="gc-card-head">' + gcEntityButton(link.source) + gcUnlinkButton(link) + '</div>' +
          '<div class="gc-rel-line">' + gcRelControl(link) + '<span class="gc-arrow" aria-hidden="true">→</span>' + gcEntityButton(link.target) + '</div>' + where + '</div>';
      }

      function graphSideLevelHtml() {
        const view = lastContainmentView, ix = containmentIndex(), container = view.container;
        if (!container) return "";
        const counts = new Map();
        for (const id of view.base) { const type = graphViewType(ix.nodes.get(id)) || "group"; counts.set(type, (counts.get(type) || 0) + 1); }
        const here = [...counts.entries()].sort((left, right) => right[1] - left[1]).map(([type, count]) => count + " " + containmentKindLabel(type, count)).join(" · ");
        const sharedRows = view.shared.map((id) => '<div class="gc-row"><div><button type="button" class="gc-link" data-gc-select="' + escapeAttr(id) + '">' + escapeHtml(containmentLabel(id)) + '</button><span class="gc-path">inside ' + escapeHtml([...new Set(ix.parentsOf(id).map((parent) => view.rep.get(parent)).filter(Boolean))].map(containmentLabel).join(" and ")) + '</span></div></div>').join("");
        const outsideRows = view.outside.map((id) => '<div class="gc-row"><div><button type="button" class="gc-link" data-gc-reveal="' + escapeAttr(id) + '">' + escapeHtml(containmentLabel(id)) + '</button><span class="gc-path">' + escapeHtml(containmentPathText(id)) + '</span></div></div>').join("");
        const parents = container === graphContainment.TO_SORT ? [] : ix.parentsOf(container).filter((parent) => parent !== graphContainment.TO_SORT);
        const node = ix.nodes.get(container);
        const kind = container === graphContainment.TO_SORT ? "group" : graphViewType(node);
        return '<div class="gc-top"><div class="gc-head"><span class="gc-kind">You are in</span><button type="button" class="gc-x" data-gc-up aria-label="Go up one level" title="Go up one level (Esc)">↑</button></div><h2>' + escapeHtml(containmentLabel(container)) + '</h2>' + gcKind(kind) +
          '<p class="gc-why">' + (here ? "Here: " + escapeHtml(here) + ". " : "Nothing inside with these filters. ") + 'Double-click an entity to go inside it; Esc goes back up.</p>' +
          (node ? '<div class="gc-actions"><button type="button" class="gc-btn" data-gc-card="' + escapeAttr(container) + '">Open the card</button></div>' : "") + '</div>' +
          '<div class="gc-stats"><div><b>' + view.nodes.filter((entry) => !entry.containment?.outside).length + '</b><span>shown out of ' + view.total + '</span></div><div><b>' + view.lineCount + '</b><span>' + (view.lineCount === 1 ? "line carries " : "lines carry ") + view.linkCount + ' links</span></div></div>' +
          (view.carried ? '<p class="gc-why">' + view.carried + (view.carried === 1 ? " more link stays" : " more links stay") + ' hidden: both ends are inside the same entity.</p>' : "") +
          (sharedRows ? '<div class="gc-sec"><h3>Out on their own <span>' + view.shared.length + '</span></h3><p class="gc-why">Inside two things you can see, so they sit between them.</p>' + sharedRows + '</div>' : "") +
          (outsideRows ? '<div class="gc-sec"><h3>Linked, outside <span>' + view.outside.length + '</span></h3>' + outsideRows + '</div>' : "") +
          (parents.length ? '<div class="gc-sec"><h3>This ' + escapeHtml(containmentKindLabel(kind, 1)) + ' is inside</h3>' + parents.map((parent) => '<div class="gc-row"><div><button type="button" class="gc-link" data-gc-reveal="' + escapeAttr(parent) + '">' + escapeHtml(containmentLabel(parent)) + '</button><span class="gc-path">' + escapeHtml(containmentPathText(parent)) + '</span></div></div>').join("") + '</div>' : "");
      }

      function graphAppearanceHtml() {
        const counts = graphTypeCounts();
        const types = typeOrder.filter((type) => (counts.get(type) || 0) > 0 && type !== "group");
        const shapes = graphShapes();
        const sig = (type) => shapes[type] + "|" + String(colors[type] || "").toLowerCase();
        const rows = types.map((type) => {
          const twin = types.find((other) => other !== type && sig(other) === sig(type));
          // The colour in use is marked, whether it is the default one or a choice.
          const current = String(colors[type] || "").toLowerCase();
          const token = graphAppearance[type]?.token || GRAPH_COLOUR_CHOICES.find((choice) => String(window.vitaminPlay?.tokenColor?.("--vp-semantic-color-" + choice) || "").toLowerCase() === current);
          const swatches = GRAPH_COLOUR_CHOICES.map((choice) => '<button type="button" class="gc-swatch" style="--c:var(--vp-semantic-color-' + choice + ')" data-gc-look-color="' + escapeAttr(type + "|" + choice) + '" aria-pressed="' + (token === choice) + '" title="' + escapeAttr(choice.replace(/^(extended|content)-/, "")) + '" aria-label="' + escapeAttr(typeLabel(type) + ": " + choice.replace(/^(extended|content)-/, "")) + '"></button>').join("");
          const shapeButtons = GRAPH_SHAPE_CHOICES.map((choice) => '<button type="button" class="gc-shape" data-gc-look-shape="' + escapeAttr(type + "|" + choice) + '" aria-pressed="' + (shapes[type] === choice) + '" title="' + choice + '" aria-label="' + escapeAttr(typeLabel(type) + ": " + choice) + '">' + graphShapeSvg(choice, colors[type] || colors.group) + '</button>').join("");
          return '<div class="gc-look"><div class="gc-look-name">' + graphTypeIcon(type) + '<b>' + escapeHtml(typeLabel(type)) + '</b>' + (twin ? '<span class="gc-warn">same as ' + escapeHtml(typeLabel(twin)) + '</span>' : "") + '</div><div class="gc-swatches">' + swatches + '</div><div class="gc-swatches">' + shapeButtons + '</div></div>';
        }).join("");
        return '<div class="gc-top"><div class="gc-head"><h2>Colours and shapes</h2><span><button type="button" class="gc-link" data-gc-look-reset>Reset</button><button type="button" class="gc-x" data-gc-look-done aria-label="Close">✕</button></span></div>' +
          '<p class="gc-why">One shape and one colour per type, the same everywhere in the graph and its legend. Saved for the whole memory.</p></div>' + rows +
          '<div class="gc-actions"><button type="button" class="gc-btn primary" data-gc-look-done>Done</button></div>';
      }

      function bindGraphContainmentChrome() {
        document.querySelector("#graphLevelBar")?.addEventListener("click", (event) => {
          const crumb = event.target.closest("[data-gc-level]");
          if (!crumb) return;
          const index = Number(crumb.dataset.gcLevel);
          setGraphLevel(graphLevelPath.slice(0, index + 1), graphLevelPath[index + 1]);
        });
        document.querySelector("#graphLegend")?.addEventListener("click", (event) => {
          const chip = event.target.closest("[data-gc-legend]");
          if (chip) { activeGraphTypes.delete(chip.dataset.gcLegend); renderGraphFilterSurfaces(); return; }
          if (event.target.closest("[data-gc-appearance]")) { graphAppearanceOpen = !graphAppearanceOpen; if (graphAppearanceOpen && graphFilterPanelOpen) toggleGraphFilterPanel(false); renderGraphContainmentChrome(); }
        });
        const side = document.querySelector("#graphSidePanel");
        side?.addEventListener("input", (event) => {
          if (event.target.matches?.("[data-gc-link-query]") && graphLinkComposer) {
            graphLinkComposer.q = event.target.value;
            graphLinkComposer.focus = true;
            renderGraphContainmentChrome();
            return;
          }
          if (!event.target.matches?.("[data-gc-pick-query]") || !graphParentPicker) return;
          graphParentPicker.q = event.target.value;
          graphParentPicker.focus = true;
          renderGraphContainmentChrome();
        });
        // Changing a link's type keeps its note and evidence: the relation is rewritten with the new type.
        side?.addEventListener("change", (event) => {
          const select = event.target;
          if (select.matches?.("[data-gc-link-type]")) { if (graphLinkComposer) graphLinkComposer.type = select.value; return; }
          if (!select.matches?.("[data-gc-reltype]")) return;
          const edge = graphOriginalEdge(select.dataset.gcReltype);
          const payload = graphRelationDeletePayload(edge);
          const sourceNode = edge && graphNodeForEndpoint(edge.source), targetNode = edge && graphNodeForEndpoint(edge.target);
          const source = sourceNode && entityRefForNode(sourceNode), target = targetNode && entityRefForNode(targetNode);
          if (!payload?.relationId || !source || !target || select.value === graphRelationType(edge)) return;
          select.disabled = true;
          vscode?.postMessage({ type: "updateGraphRelation", relationId: payload.relationId, originalSource: source, originalTarget: target, originalRelationType: graphRelationType(edge), source, target, relationType: select.value, description: String(edge.meta?.description || ""), capturedFrom: Array.isArray(edge.meta?.capturedFrom) ? edge.meta.capturedFrom : [] });
        });
        side?.addEventListener("click", (event) => {
          const target = event.target.closest("button");
          if (!target) return;
          const data = target.dataset;
          const ix = containmentIndex();
          if ("gcClose" in data) { graphSideSelection = undefined; graphParentPicker = undefined; selectedNodeId = undefined; renderGraph(); }
          else if ("gcUp" in data) graphLevelUp();
          else if (data.gcEnter) enterGraphLevel(data.gcEnter);
          else if (data.gcEnterSelect) { const [holder, child] = data.gcEnterSelect.split("|"); setGraphLevel([...graphLevelPath, holder], child); }
          else if (data.gcSelect) selectGraphSide({ node: data.gcSelect });
          else if (data.gcReveal) showEntityInLevel(data.gcReveal);
          else if (data.gcCard) { const node = (state.graph?.nodes || []).find((candidate) => candidate.id === data.gcCard); if (node) selectNode(node); }
          else if (data.gcPin) { graphPinnedOut.has(data.gcPin) ? graphPinnedOut.delete(data.gcPin) : graphPinnedOut.add(data.gcPin); scheduleGraphFiltersSave(); renderGraph(); }
          else if (data.gcPicker) { graphParentPicker = { id: data.gcPicker, q: "", focus: true }; renderGraphContainmentChrome(); }
          else if ("gcPickerClose" in data) { graphParentPicker = undefined; renderGraphContainmentChrome(); }
          else if (data.gcLinker) { graphLinkComposer = { id: data.gcLinker, q: "", type: "related_to", focus: true }; graphParentPicker = undefined; renderGraphContainmentChrome(); }
          else if ("gcLinkerClose" in data) { graphLinkComposer = undefined; renderGraphContainmentChrome(); }
          else if (data.gcRelcard) { const edge = graphOriginalEdge(data.gcRelcard); if (edge) selectRelation(edge); }
          else if ("gcLinksAll" in data) { graphSideSelection = { ...(graphSideSelection || {}), allLinks: true }; renderGraphContainmentChrome(); }
          else if (data.gcReltypeOnly) { graphSideSelection = { ...(graphSideSelection || {}), relType: graphSideSelection?.relType === data.gcReltypeOnly ? undefined : data.gcReltypeOnly }; renderGraphContainmentChrome(); }
          else if (data.gcAddlink && graphLinkComposer) {
            const from = ix.nodes.get(graphLinkComposer.id), to = ix.nodes.get(data.gcAddlink);
            const source = from && entityRefForNode(from), relationTarget = to && entityRefForNode(to);
            if (source && relationTarget && source !== relationTarget) vscode?.postMessage({ type: "createRelation", source, target: relationTarget, relationType: graphLinkComposer.type || "related_to", description: "" });
            graphLinkComposer = undefined;
            renderGraphContainmentChrome();
          } else if (data.gcUnlink) {
            const edge = graphOriginalEdge(data.gcUnlink);
            const payload = graphRelationDeletePayload(edge);
            if (payload) vscode?.postMessage({ type: "deleteGraphRelation", label: containmentLabel(edge.source) + " " + graphRelationType(edge).replace(/_/g, " ") + " " + containmentLabel(edge.target), ...payload });
          }
          else if (data.gcAddparent && graphParentPicker) {
            const child = ix.nodes.get(graphParentPicker.id), parent = ix.nodes.get(data.gcAddparent);
            const source = child && entityRefForNode(child), relationTarget = parent && entityRefForNode(parent);
            if (source && relationTarget) vscode?.postMessage({ type: "createRelation", source, target: relationTarget, relationType: graphContainment.relationFor(graphViewType(child), graphViewType(parent)), description: "" });
            graphParentPicker = undefined;
            renderGraphContainmentChrome();
          } else if (data.gcUnparent) {
            const childId = graphSideSelection?.node;
            const payload = childId && graphRelationDeletePayload(ix.edgeOf.get(data.gcUnparent + ">" + childId));
            if (payload) vscode?.postMessage({ type: "deleteGraphRelation", label: containmentLabel(childId) + " inside " + containmentLabel(data.gcUnparent), ...payload });
          } else if (data.gcLookColor || data.gcLookShape) {
            const [type, value] = String(data.gcLookColor || data.gcLookShape).split("|");
            graphAppearance = { ...graphAppearance, [type]: { ...(graphAppearance[type] || {}), [data.gcLookColor ? "token" : "shape"]: value } };
            applyCockpitTheme();
            scheduleGraphFiltersSave();
            renderGraph();
          } else if ("gcLookReset" in data) { graphAppearance = {}; applyCockpitTheme(); scheduleGraphFiltersSave(); renderGraph(); }
          else if ("gcLookDone" in data) { graphAppearanceOpen = false; renderGraphContainmentChrome(); }
        });
      }

      function sanitizeGraphAppearance(value) {
        const clean = {};
        if (!value || typeof value !== "object") return clean;
        for (const [type, look] of Object.entries(value)) {
          if (!look || typeof look !== "object" || !/^[a-z0-9_]{1,60}$/.test(type)) continue;
          const entry = {};
          if (GRAPH_COLOUR_CHOICES.includes(look.token)) entry.token = look.token;
          if (GRAPH_SHAPE_CHOICES.includes(look.shape)) entry.shape = look.shape;
          if (entry.token || entry.shape) clean[type] = entry;
        }
        return clean;
      }

      function renderGraph() {
        renderGraphViewControls();
        memoryExplorer?.render();
        // The Filters column follows the layout: the list hides what only the graph uses.
        const filterPanel = document.querySelector("#graphFilterPanel");
        if (graphFilterPanelOpen && filterPanel && filterPanel.dataset.mode && filterPanel.dataset.mode !== (memoryExplorer?.isList() ? "list" : "graph")) renderGraphFilterPanel();
        if (memoryExplorer?.isList()) { renderGraphContainmentChrome(); return; }
        // Containment shows one level at a time; without it, the explicit folds and type groups apply.
        const containment = graphContainmentActive();
        const graph = containment ? containmentGraph() : applyGroupFolding(state.graph);
        if (!containment) { lastContainmentView = undefined; graphRoomInput = undefined; }
        const svg = document.querySelector("#graph");
        const width = svg.clientWidth || 900;
        const height = svg.clientHeight || 640;
        svg.setAttribute("viewBox", "0 0 " + width + " " + height);
        const filter = document.querySelector("#filter").value.trim().toLowerCase();
        if (graphPerspective !== "map" && !containment) ensureFocusedNode(graph);
        const visibility = computeGraphVisibility(graph, filter);
        let nodes = visibility.nodes;
        let nodeIds = new Set(nodes.map((node) => node.id));
        let edges = prioritizeGraphEdges(buildVisibleGraphEdges(graph, nodeIds)).slice(0, graphEdgeLimit(filter));
        const groupedGraph = containment ? { nodes, edges } : applyTypeGrouping(nodes, edges, filter);
        nodes = groupedGraph.nodes;
        edges = groupedGraph.edges;
        nodeIds = new Set(nodes.map((node) => node.id));
        let ghostCount = 0;
        if (graphHiddenMode === "fade") {
          const ghosts = collectGhostNodes(graph, visibility.hidden, nodeIds);
          ghostCount = ghosts.ghostNodes.length;
          nodes = nodes.concat(ghosts.ghostNodes);
          edges = edges.concat(ghosts.ghostEdges);
          for (const ghost of ghosts.ghostNodes) nodeIds.add(ghost.id);
        }
        lastGraphVisibility = {
          hidden: visibility.hidden,
          renderedIds: nodeIds,
          shown: nodeIds.size - ghostCount,
          faded: ghostCount,
          capLimit: visibility.capLimit
        };
        const drawerCount = document.querySelector("#graphFilterPanel .filter-drawer-foot span");
        if (drawerCount) drawerCount.textContent = lastGraphVisibility.shown + (lastGraphVisibility.shown === 1 ? " node shown" : " nodes shown");
        if (selectedNodeId && !nodeIds.has(selectedNodeId)) { resetNodeDetail(); if (graphSideSelection?.node) graphSideSelection = undefined; }
        if (selectedRelationId && !edges.some((edge) => String(edge.id || graphRelationMenuTitle(edge)) === selectedRelationId)) resetNodeDetail();
        if (graphSideSelection?.line && !edges.some((edge) => edge.id === graphSideSelection.line)) graphSideSelection = undefined;
        renderGraphViewControls();
        renderGraphVisibilityChip();
        const renderedTypes = new Set(nodes.filter((node) => !node.ghost).map((node) => graphViewType(node)));
        lastRenderedGraphTypes = typeOrder.filter((type) => renderedTypes.has(type)).concat([...renderedTypes].filter((type) => !typeOrder.includes(type)));
        renderGraphContainmentChrome();

        const degrees = new Map();
        for (const edge of edges) {
          degrees.set(edge.source, (degrees.get(edge.source) || 0) + 1);
          degrees.set(edge.target, (degrees.get(edge.target) || 0) + 1);
        }
        // The legacy SVG renderer has no hierarchy layout; fall back to force.

        svg.querySelectorAll(".empty").forEach((item) => item.remove());
        const layer = ensureGraphLayer(svg);
        layer.innerHTML = "";
        applyGraphTransform();
        if (nodes.length === 0) {
          clearEnhancedGraphViewer();
          const text = createSvg("text", { class: "empty", x: width / 2, y: height / 2, "text-anchor": "middle" });
          text.textContent = graph.diagnostics?.[0]?.message || "No graph data";
          svg.appendChild(text);
          return;
        }

        if (renderEnhancedGraph(nodes, edges, degrees)) {
          return;
        }
        // Never run the quadratic SVG force layout before the Canvas renderer.
        const fallbackLayout = nodes.length > 500 && ["force", "hierarchy"].includes(graphLayoutMode) ? "grid" : graphLayoutMode === "hierarchy" ? "force" : graphLayoutMode;
        const positions = layoutNodes(nodes, edges, width, height, fallbackLayout);

        for (const edge of edges) {
          const left = positions.get(edge.source);
          const right = positions.get(edge.target);
          if (!left || !right) continue;
          const line = createSvg("line", {
            class: "edge " + (edge.ghost ? "ghost " : "") + (edge.provider === "graphify" ? "graphify " : "") + (edge.provider === "compressed" ? "indirect " : "") + ((edge.confidence || 1) < 0.7 ? "low" : ""),
            x1: left.x,
            y1: left.y,
            x2: right.x,
            y2: right.y
          });
          line.addEventListener("click", () => selectRelation(edge));
          line.addEventListener("contextmenu", (event) => showGraphRelationContextMenu(edge, event));
          layer.appendChild(line);
        }

        for (const node of nodes) {
          const position = positions.get(node.id);
          const focusClass = isPrimaryFocus(node) ? " focus-primary" : isSupportingFocus(node) ? " focus-supporting" : "";
          const group = createSvg("g", { class: "node" + focusClass + (node.ghost ? " ghost" : "") + (node.id === selectedNodeId ? " selected" : "") + (isNodeInContextScope(node) ? " in-context" : "") + (isRecentlyChanged(node) ? " pulse" : "") + (graphIsolateMode === "dim" && contextScopeHasSelection() && !isNodeInContextScope(node) ? " dimmed" : ""), transform: "translate(" + position.x + " " + position.y + ")" });
          group.addEventListener("click", () => selectNode(node));
          group.addEventListener("contextmenu", (event) => showGraphContextMenu(node, event));
          group.addEventListener("dblclick", () => {
            if (toggleGraphGroupFold(node)) return;
            if (node.path) vscode?.postMessage({ type: "openFile", path: node.path });
          });
          drawNodeShape(group, node, degrees.get(node.id) || 0);
          if (node.foldedCount) {
            const badge = createSvg("g", { class: "fold-badge", transform: "translate(16 -16)" });
            badge.appendChild(createSvg("circle", { r: 10 }));
            const count = createSvg("text", { "text-anchor": "middle", y: 3 });
            count.textContent = node.foldedCount > 99 ? "99+" : String(node.foldedCount);
            badge.appendChild(count);
            group.appendChild(badge);
          }
          if (shouldRenderNodeLabel(node, nodes.length, filter)) {
            const label = createSvg("text", { x: 28, y: -2 });
            label.textContent = compactLabel(node.label, nodes.length > 32 ? 18 : 28);
            const kind = createSvg("text", { class: "kind", x: 28, y: 15 });
            kind.textContent = graphViewType(node) + (node.provider === "graphify" ? " · graphify" : "");
            group.appendChild(label);
            group.appendChild(kind);
          }
          layer.appendChild(group);
        }
        pendingFoldSeeds.clear();
      }

      function clearEnhancedGraphViewer() {
        document.querySelector('[data-panel="map"]')?.classList.remove("enhanced-graph");
        if (graphViewer) {
          graphViewer.destroy?.();
          graphViewer = undefined;
        }
        const host = document.querySelector("#graphCanvas");
        if (host) {
          host.innerHTML = "";
          delete host.dataset.edgeCount;
          delete host.dataset.compressedEdgeCount;
          delete host.dataset.compressedEdges;
        }
      }

      function buildVisibleGraphEdges(graph, visibleNodeIds) {
        const direct = [];
        for (const edge of graph.edges || []) {
          if (!matchesGraphRelationFilter(edge)) continue;
          if (visibleNodeIds.has(edge.source) && visibleNodeIds.has(edge.target)) {
            direct.push(edge);
          }
        }
        return direct;
      }

      function typeGroupKey(type) {
        return "type:" + type;
      }

      function typeGroupNodeId(type) {
        return "virtual-group:type:" + type;
      }

      function isVirtualTypeGroup(node) {
        return Boolean(node?.meta?.virtualGroup && node.meta.groupKind === "type");
      }

      function typeLabel(type) {
        const labels = {
          domain: "Domains",
          subdomain: "Subdomains",
          team: "Teams",
          product: "Products",
          project: "Projects",
          discovery: "Discoveries",
          initiative: "Initiatives",
          problem: "Work items",
          feature: "Sub-items",
          practice: "Practices",
          mission: "Missions",
          okr: "OKRs",
          kpi: "KPIs",
          oneagent: "OneAgents",
          person: "People",
          insight: "Insights",
          capture: "Captures",
          source: "Sources & captures",
          task: "Tasks",
          question: "Questions",
          risk: "Risks",
          decision: "Decisions",
          concept: "Concepts",
          wiki_page: "Wiki pages",
          repository: "Repositories"
        };
        if (labels[type]) return labels[type];
        const custom = customEntityKinds().find((kind) => kind.id === type);
        if (custom) return custom.label || custom.id;
        return String(type || "Nodes").replace(/_/g, " ");
      }

      function shouldGroupType(type, count, filter) {
        if (!GRAPH_GROUPABLE_TYPES.has(type)) return false;
        const key = typeGroupKey(type);
        if (graphExpandedTypeGroups.has(key)) return false;
        if (graphCollapsedTypeGroups.has(key)) return count >= 2;
        if (graphGroupMode === "by_type") return count >= 2;
        if (graphGroupMode === "auto") return count >= GROUP_FOLD_AUTO_THRESHOLD;
        return false;
      }

      function nodeCanBeTypeGrouped(node) {
        if (!node || isVirtualTypeGroup(node)) return false;
        if (!GRAPH_GROUPABLE_TYPES.has(graphViewType(node))) return false;
        return true;
      }

      function applyTypeGrouping(nodes, edges, filter) {
        graphTypeGroupState = { groups: new Map(), memberToGroup: new Map() };
        const buckets = new Map();
        for (const node of nodes) {
          if (!nodeCanBeTypeGrouped(node)) continue;
          const type = graphViewType(node);
          if (!buckets.has(type)) buckets.set(type, []);
          buckets.get(type).push(node);
        }

        const groups = new Map();
        const representative = new Map();
        for (const [type, members] of buckets) {
          if (!shouldGroupType(type, members.length, filter)) continue;
          const groupId = typeGroupNodeId(type);
          const memberRefs = members.map((member) => entityRefForNode(member)).filter(Boolean);
          const groupNode = {
            id: groupId,
            label: typeLabel(type),
            type: "group",
            status: "active",
            provider: "visual-group",
            foldedCount: members.length,
            meta: {
              virtualGroup: true,
              groupKind: "type",
              groupType: type,
              memberCount: members.length,
              memberRefs,
              members: members.map((member) => ({
                id: member.id,
                label: member.label || member.name || member.id,
                type: member.type,
                ref: entityRefForNode(member)
              })),
              description: "Visual group for " + members.length + " " + typeLabel(type).toLowerCase() + "."
            }
          };
          groups.set(groupId, groupNode);
          graphTypeGroupState.groups.set(groupId, groupNode);
          for (const member of members) {
            representative.set(member.id, groupId);
            graphTypeGroupState.memberToGroup.set(member.id, groupId);
          }
        }
        if (groups.size === 0) return { nodes, edges };

        const groupedNodeIds = new Set(representative.keys());
        const nextNodes = nodes.filter((node) => !groupedNodeIds.has(node.id)).concat(Array.from(groups.values()));
        const aggregated = new Map();
        for (const edge of edges) {
          const source = representative.get(edge.source) || edge.source;
          const target = representative.get(edge.target) || edge.target;
          if (source === target) continue;
          const key = source + "::" + target;
          const existing = aggregated.get(key);
          if (existing) {
            existing.meta.groupedRelationCount += 1;
            const relationType = graphRelationType(edge);
            existing.meta.relationTypes[relationType] = (existing.meta.relationTypes[relationType] || 0) + 1;
            existing.label = existing.meta.groupedRelationCount + " links";
            continue;
          }
          const relationType = graphRelationType(edge);
          aggregated.set(key, {
            id: "type-group-edge:" + key,
            source,
            target,
            label: representative.has(edge.source) || representative.has(edge.target) ? "1 link" : edge.label,
            predicate: "grouped_links",
            status: "active",
            confidence: edge.confidence,
            provider: representative.has(edge.source) || representative.has(edge.target) ? "compressed" : edge.provider,
            meta: {
              ...(edge.meta || {}),
              virtualGroupEdge: representative.has(edge.source) || representative.has(edge.target),
              groupedRelationCount: 1,
              relationTypes: { [relationType]: 1 }
            }
          });
        }
        return { nodes: nextNodes, edges: Array.from(aggregated.values()) };
      }

      function renderEnhancedGraph(nodes, edges, degrees) {
        const host = document.querySelector("#graphCanvas");
        const panel = document.querySelector('[data-panel="map"]');
        if (!host || !window.OneAgentGraphViewer?.create) {
          panel?.classList.remove("enhanced-graph");
          return false;
        }
        if (!graphViewer) {
          graphViewer = window.OneAgentGraphViewer.create(host, {
            // With containment a click shows the entity in the right column; "Open the card" opens its card.
            onNodeClick: (node) => (graphContainmentActive() && graphSelectionMode !== "context" ? selectGraphSide({ node: node.id }) : selectNode(node)),
            onLinkClick: (edge) => (graphContainmentActive() ? selectGraphSide({ line: edge.id }) : selectRelation(edge)),
            onNodeContextMenu: (node, event) => showGraphContextMenu(node, event),
            onLinkContextMenu: (edge, event) => showGraphRelationContextMenu(edge, event),
            onBackgroundClick: () => {
              graphSideSelection = undefined;
              graphParentPicker = undefined;
              resetNodeDetail();
              renderGraph();
            },
            onNodeDoubleClick: (node) => {
              if (graphContainmentActive()) {
                if (node.containment?.outside) { showEntityInLevel(node.id); return; }
                if (containmentIndex().kidsOf(node.id).length) { enterGraphLevel(node.id); return; }
              }
              if (toggleGraphGroupFold(node)) return;
              if (node.path) vscode?.postMessage({ type: "openFile", path: node.path });
            }
          });
        }
        panel?.classList.add("enhanced-graph");
        window.__oneAgentGraphDebug = { nodes, edges };
        host.dataset.edgeCount = String(edges.length);
        host.dataset.compressedEdgeCount = String(edges.filter((edge) => edge.provider === "compressed").length);
        host.dataset.compressedEdges = edges
          .filter((edge) => edge.provider === "compressed")
          .map((edge) => edge.source + ">" + edge.target + ":" + edge.label)
          .join("|");
        const selfLinksTabs = document.querySelector("#selfLinksTabs");
        if (selfLinksTabs) {
          selfLinksTabs.style.display = nodes.some((node) => node?.meta?.self) ? "" : "none";
        }
        graphViewer.render({
          nodes: nodes.map((node) => ({ ...node, degree: degrees.get(node.id) || 0, inContext: isNodeInContextScope(node), recentChange: isRecentlyChanged(node) ? recentGraphChanges.at : 0, dimmed: graphIsolateMode === "dim" && contextScopeHasSelection() && !isNodeInContextScope(node), foldSeedId: pendingFoldSeeds.get(node.id) })),
          edges,
          layoutMode: graphLayoutMode,
          selfLinks: selfLinksMode,
          showLabels: true,
          showArrows: true,
          shapes: graphShapes(),
          room: graphContainmentActive() ? graphRoomInput : undefined
        }, {
          mode: "2d",
          selectedNodeId,
          // The line open in the right column stays highlighted, so you know which one you clicked.
          selectedLinkId: graphContainmentActive() ? graphSideSelection?.line : undefined,
          selectionColor: window.vitaminPlay?.tokenColor?.("--vp-semantic-color-content-brand") || undefined,
          colors,
          theme: (THEMES[cockpitTheme] || THEMES.light).mode
        });
        pendingFoldSeeds.clear();
        return true;
      }

      function nodesWithinDepth(graph, startId, depth) {
        const adjacency = new Map();
        for (const edge of graph.edges || []) {
          if (!matchesGraphRelationFilter(edge)) continue;
          if (!adjacency.has(edge.source)) adjacency.set(edge.source, []);
          if (!adjacency.has(edge.target)) adjacency.set(edge.target, []);
          adjacency.get(edge.source).push(edge.target);
          adjacency.get(edge.target).push(edge.source);
        }
        const seen = new Set([startId]);
        let frontier = [startId];
        for (let level = 0; level < depth; level += 1) {
          const next = [];
          for (const id of frontier) {
            for (const neighbour of adjacency.get(id) || []) {
              if (!seen.has(neighbour)) {
                seen.add(neighbour);
                next.push(neighbour);
              }
            }
          }
          frontier = next;
        }
        return seen;
      }

      function prioritizeGraphNodes(nodes, filter) {
        const recentSourceIds = new Set((state.sources || []).slice(0, 8).map((source) => "source:" + source.id));
        const typeRank = { domain: 0, subdomain: 1, team: 2, product: 3, wiki_page: 4, concept: 5, decision: 6, question: 7, risk: 8, task: 9, source: 10, repository: 11 };
        return [...nodes].sort((left, right) => {
          if (left.id === selectedNodeId) return -1;
          if (right.id === selectedNodeId) return 1;
          const leftRecent = recentSourceIds.has(left.id) ? -2 : 0;
          const rightRecent = recentSourceIds.has(right.id) ? -2 : 0;
          const leftGraphify = left.provider === "graphify" && !filter ? 4 : 0;
          const rightGraphify = right.provider === "graphify" && !filter ? 4 : 0;
          return (leftRecent + (typeRank[left.type] ?? 9) + leftGraphify) - (rightRecent + (typeRank[right.type] ?? 9) + rightGraphify);
        });
      }

      function prioritizeGraphEdges(edges) {
        return [...edges].sort((left, right) => {
          const leftSelected = left.source === selectedNodeId || left.target === selectedNodeId ? -2 : 0;
          const rightSelected = right.source === selectedNodeId || right.target === selectedNodeId ? -2 : 0;
          const leftGraphify = left.provider === "graphify" ? 2 : 0;
          const rightGraphify = right.provider === "graphify" ? 2 : 0;
          return (leftSelected + leftGraphify) - (rightSelected + rightGraphify);
        });
      }

      function graphNodeLimit() { return Infinity; }
      function graphEdgeLimit() { return Infinity; }

      function shouldRenderNodeLabel(node, visibleCount, filter) {
        if (node.ghost) return false;
        if (isVirtualTypeGroup(node)) return true;
        if (filter || node.id === selectedNodeId) return true;
        if (visibleCount <= 28) return true;
        return node.type === "product" || node.type === "repository" || (state.sources || []).slice(0, 3).some((source) => node.id === "source:" + source.id);
      }

      function ensureGraphLayer(svg) {
        let layer = svg.querySelector("#graphLayer");
        if (!layer) {
          layer = createSvg("g", { id: "graphLayer" });
          svg.appendChild(layer);
        }
        return layer;
      }

      function applyGraphTransform() {
        const layer = document.querySelector("#graphLayer");
        if (layer) {
          layer.setAttribute("transform", "translate(" + graphTransform.x + " " + graphTransform.y + ") scale(" + graphTransform.k + ")");
        }
      }

      function zoomGraph(factor, center) {
        if (graphViewer) {
          graphViewer.zoom(factor);
          return;
        }
        const svg = document.querySelector("#graph");
        const rect = svg.getBoundingClientRect();
        const point = center || { x: rect.width / 2, y: rect.height / 2 };
        const nextK = Math.max(0.35, Math.min(3.5, graphTransform.k * factor));
        const scale = nextK / graphTransform.k;
        graphTransform = {
          k: nextK,
          x: point.x - (point.x - graphTransform.x) * scale,
          y: point.y - (point.y - graphTransform.y) * scale
        };
        applyGraphTransform();
      }

      function bindGraphNavigation() {
        const svg = document.querySelector("#graph");
        svg.addEventListener("wheel", (event) => {
          if (!event.metaKey && !event.ctrlKey && !event.altKey) return;
          event.preventDefault();
          const rect = svg.getBoundingClientRect();
          zoomGraph(event.deltaY < 0 ? 1.12 : 0.89, { x: event.clientX - rect.left, y: event.clientY - rect.top });
        }, { passive: false });
        svg.addEventListener("pointerdown", (event) => {
          if (event.target.closest && event.target.closest(".node")) return;
          graphDrag = { x: event.clientX, y: event.clientY, tx: graphTransform.x, ty: graphTransform.y };
          svg.setPointerCapture(event.pointerId);
        });
        svg.addEventListener("pointermove", (event) => {
          if (!graphDrag) return;
          graphTransform.x = graphDrag.tx + event.clientX - graphDrag.x;
          graphTransform.y = graphDrag.ty + event.clientY - graphDrag.y;
          applyGraphTransform();
        });
        svg.addEventListener("pointerup", () => {
          graphDrag = undefined;
        });
        svg.addEventListener("pointercancel", () => {
          graphDrag = undefined;
        });
      }

      function matchesGraphPerspective(node, perspectiveNodes) {
        if (graphPerspective === "map") return true;
        if (perspectiveNodes && !perspectiveNodes.has(node.id)) return false;
        return graphPerspective !== "deps" || ["domain", "subdomain", "team", "product", "repository", "source", "decision", "question", "risk", "task"].includes(graphViewType(node));
      }

      function renderFocusSelector() {
        if (graphPerspective !== "map") ensureFocusedNode(state.graph);
      }

      function setGraphFocusNode(node) {
        if (!node) return;
        const filterInput = document.querySelector("#filter");
        if (filterInput) filterInput.value = "";
        selectedNodeId = node.id;
        focusedNodeId = node.id;
        setGraphPerspective("focus");
        graphDepth = 2;
        closeGraphContextMenu();
        renderGraphFilterPanel();
        renderGraph();
        window.setTimeout(() => graphViewer?.focusSelected?.(), 80);
      }

      function clearGraphFocus() {
        focusedNodeId = undefined;
        closeGraphContextMenu();
        setGraphPerspective("map");
        graphDepth = 0;
        renderFocusSelector();
        renderGraphFilterPanel();
        renderGraph();
      }

      function showGraphContextMenu(node, event) {
        event?.preventDefault?.();
        event?.stopPropagation?.();
        if (!node) return;
        if (!graphContainmentActive()) selectedNodeId = node.id;
        const menu = document.querySelector("#graphContextMenu");
        if (node.ghost) {
          const reason = lastGraphVisibility.hidden.get(node.id);
          menu.innerHTML =
            '<div class="graph-menu-title">' + escapeHtml(compactLabel(node.label || node.name || node.id, 26)) + '</div>' +
            '<div class="graph-menu-reason">Hidden: ' + escapeHtml(reason ? reason.label : "filtered out") + '</div>' +
            '<button type="button" class="graph-menu-item" data-graph-menu="reveal">Add to view</button>' +
            '<button type="button" class="graph-menu-item" data-graph-menu="reveal-focus">Focus here</button>' +
            '<button type="button" class="graph-menu-item" data-graph-menu="show-type">Show all ' + escapeHtml(typeLabel(graphViewType(node))) + '</button>';
          menu.querySelector('[data-graph-menu="reveal"]')?.addEventListener("click", () => {
            closeGraphContextMenu();
            revealGraphNode(node.id);
          });
          menu.querySelector('[data-graph-menu="reveal-focus"]')?.addEventListener("click", () => {
            closeGraphContextMenu();
            revealGraphNode(node.id);
            setGraphFocusNode(node);
          });
          menu.querySelector('[data-graph-menu="show-type"]')?.addEventListener("click", () => {
            closeGraphContextMenu();
            applyGraphFilterAction("all-values", graphViewType(node));
          });
          menu.hidden = false;
          const ghostX = Math.max(8, Math.min((event?.clientX || 120), window.innerWidth - 214));
          const ghostY = Math.max(8, Math.min((event?.clientY || 120), window.innerHeight - 156));
          menu.style.left = ghostX + "px";
          menu.style.top = ghostY + "px";
          return;
        }
        const isFocused = focusedNodeId === node.id && graphPerspective === "focus";
        const contextRef = entityRefForNode(node);
        const inContext = contextRef ? isNodeInContextScope(node) : false;
        const virtualTypeGroup = isVirtualTypeGroup(node);
        const viewType = graphViewType(node);
        // With containment, links are edited in the right column and grouping does not apply.
        const contained = graphContainmentActive() && !node.containment?.outside;
        const canEnter = contained && containmentIndex().kidsOf(node.id).length > 0;
        const localTypeGrouped = graphCollapsedTypeGroups.has(typeGroupKey(viewType)) || (graphGroupMode !== "none" && GRAPH_GROUPABLE_TYPES.has(viewType) && !graphExpandedTypeGroups.has(typeGroupKey(viewType)));
        menu.innerHTML =
          '<div class="graph-menu-title">' + escapeHtml(compactLabel(node.label || node.name || node.id, 26)) + '</div>' +
          (contextRef && !virtualTypeGroup ? '<button type="button" class="graph-menu-item" data-graph-menu="links">Edit links…</button>' : "") +
          (contained && canEnter ? '<button type="button" class="graph-menu-item" data-graph-menu="enter">Go inside</button>' : "") +
          (contextRef && !virtualTypeGroup ? '<button type="button" class="graph-menu-item" data-graph-menu="card">Open the card</button>' : "") +
          (contextRef && !virtualTypeGroup ? '<div class="graph-menu-sep" role="separator"></div>' : "") +
          (virtualTypeGroup ? "" : '<button type="button" class="graph-menu-item" data-graph-menu="focus"' + (isFocused ? " disabled" : "") + '>' + (isFocused ? "Current focus" : "Set as focus") + '</button>') +
          (!virtualTypeGroup && focusedNodeId ? '<button type="button" class="graph-menu-item" data-graph-menu="clear">Clear focus</button>' : "") +
          (contextRef && !virtualTypeGroup ? '<button type="button" class="graph-menu-item" data-graph-menu="perimeter" title="Everything filed under this entity, at any depth, and what is directly attached to it">Show the perimeter</button>' : "") +
          (!contextRef && !virtualTypeGroup && ["capture", "source"].includes(node.type) ? '<button type="button" class="graph-menu-item" data-graph-menu="from-source">Show what comes from this document</button>' : "") +
          (contextRef ? '<button type="button" class="graph-menu-item" data-graph-menu="context">' + (inContext ? "Remove from context" : "Include in context") + '</button>' : "") +
          (contextRef ? '<button type="button" class="graph-menu-item" data-graph-menu="context-pin">Pin in context</button>' : "") +
          (contextRef ? '<button type="button" class="graph-menu-item" data-graph-menu="context-exclude">Exclude from context</button>' : "") +
          (virtualTypeGroup ? '<button type="button" class="graph-menu-item" data-graph-menu="expand-type-group">Expand ' + escapeHtml(typeLabel(node.meta?.groupType)) + '</button>' : "") +
          (virtualTypeGroup && Array.isArray(node.meta?.memberRefs) && node.meta.memberRefs.length ? '<button type="button" class="graph-menu-item" data-graph-menu="context-group">Add group to context</button>' : "") +
          (!virtualTypeGroup && !contained && GRAPH_GROUPABLE_TYPES.has(viewType)
            ? '<button type="button" class="graph-menu-item" data-graph-menu="' + (localTypeGrouped ? "expand-similar" : "group-similar") + '">' + (localTypeGrouped ? "Keep " + escapeHtml(typeLabel(viewType)) + " expanded" : "Group visible " + escapeHtml(typeLabel(viewType))) + '</button>'
            : "") +
          (contained ? "" : isCollapsedGroupNode(node.id)
            ? '<button type="button" class="graph-menu-item" data-graph-menu="expand-group">Expand group (' + (node.foldedCount || graphGroupChildCount(node.id)) + ')</button>'
            : graphGroupChildCount(node.id) > 0
              ? '<button type="button" class="graph-menu-item" data-graph-menu="collapse-group">Collapse group (' + graphGroupChildCount(node.id) + ')</button>'
              : "") +
          (graphPinnedNodeIds.has(node.id) ? '<button type="button" class="graph-menu-item" data-graph-menu="unpin">Unpin from view</button>' : "") +
          (!virtualTypeGroup ? '<button type="button" class="graph-menu-item" data-graph-menu="hide">Hide node</button>' : "") +
          (!virtualTypeGroup ? '<button type="button" class="graph-menu-item" data-graph-menu="show-type">Show all ' + escapeHtml(typeLabel(viewType)) + '</button>' : "") +
          (contextRef ? '<button type="button" class="graph-menu-item danger" data-graph-menu="delete-entity">Delete entity</button>' : "") +
          (!virtualTypeGroup && node.path ? '<button type="button" class="graph-menu-item" data-graph-menu="open">Open source</button>' : "");
        menu.querySelector('[data-graph-menu="links"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          if (graphContainmentActive()) {
            graphSideScrollTo = "links";
            selectGraphSide({ node: node.id });
          } else {
            selectNode(node);
          }
        });
        menu.querySelector('[data-graph-menu="enter"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          enterGraphLevel(node.id);
        });
        menu.querySelector('[data-graph-menu="card"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          selectNode(node);
        });
        menu.querySelector('[data-graph-menu="focus"]')?.addEventListener("click", () => setGraphFocusNode(node));
        menu.querySelector('[data-graph-menu="clear"]')?.addEventListener("click", clearGraphFocus);
        menu.querySelector('[data-graph-menu="perimeter"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          showGraphSearch(memoryExplorer.perimeterSearch(contextRef.split(":")[0], node.label || node.name || contextRef.split(":").slice(1).join(":")));
        });
        menu.querySelector('[data-graph-menu="from-source"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          showGraphSearch('source:"' + String(node.label || node.id).replace(/"/g, "") + '"');
        });
        menu.querySelector('[data-graph-menu="context"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          if (contextRef) contextScopeToggleRef(contextRef);
          renderGraph();
        });
        menu.querySelector('[data-graph-menu="context-pin"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          if (contextRef) contextScopeSetRole(contextRef, "pinned");
        });
        menu.querySelector('[data-graph-menu="context-exclude"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          if (contextRef) contextScopeSetRole(contextRef, "excluded");
        });
        menu.querySelector('[data-graph-menu="context-group"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          addRefsToContextScope(node.meta?.memberRefs || []);
          renderGraph();
        });
        menu.querySelector('[data-graph-menu="group-similar"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          setTypeGroupExpanded(viewType, false);
        });
        menu.querySelector('[data-graph-menu="expand-similar"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          setTypeGroupExpanded(viewType, true);
        });
        menu.querySelector('[data-graph-menu="expand-type-group"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          setTypeGroupExpanded(node.meta?.groupType, true);
        });
        menu.querySelector('[data-graph-menu="collapse-group"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          collapseGraphGroup(node.id);
        });
        menu.querySelector('[data-graph-menu="expand-group"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          expandGraphGroup(node.id);
        });
        menu.querySelector('[data-graph-menu="unpin"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          unpinGraphNode(node.id);
        });
        menu.querySelector('[data-graph-menu="hide"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          graphPinnedNodeIds.delete(node.id);
          toggleGraphValue(viewType, node.id, false);
        });
        menu.querySelector('[data-graph-menu="show-type"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          applyGraphFilterAction("all-values", viewType);
        });
        menu.querySelector('[data-graph-menu="delete-entity"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          if (contextRef) {
            vscode?.postMessage({ type: "deleteGraphEntity", ref: contextRef, label: node.label || node.name || node.id });
          }
        });
        menu.querySelector('[data-graph-menu="open"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          vscode?.postMessage({ type: "openFile", path: node.path });
        });
        // The menu alone: the card opens from "Open the card", never behind the menu.
        menu.hidden = false;
        const x = Math.max(8, Math.min((event?.clientX || 120), window.innerWidth - (menu.offsetWidth || 198) - 8));
        const y = Math.max(8, Math.min((event?.clientY || 120), window.innerHeight - (menu.offsetHeight || 156) - 8));
        menu.style.left = x + "px";
        menu.style.top = y + "px";
      }

      function showGraphRelationContextMenu(edge, event) {
        event?.preventDefault?.();
        event?.stopPropagation?.();
        if (!edge) return;
        const menu = document.querySelector("#graphContextMenu");
        const relationType = graphRelationType(edge);
        const deletePayload = graphRelationDeletePayload(edge);
        const title = graphRelationMenuTitle(edge);
        menu.innerHTML =
          '<div class="graph-menu-title">' + escapeHtml(compactLabel(title, 34)) + '</div>' +
          '<button type="button" class="graph-menu-item" data-graph-menu="hide-relation-type">Hide relation type</button>' +
          '<button type="button" class="graph-menu-item" data-graph-menu="show-relation-type">Show only this relation type</button>' +
          '<button type="button" class="graph-menu-item" data-graph-menu="show-all-relation-types">Show all relation types</button>' +
          (deletePayload
            ? '<button type="button" class="graph-menu-item danger" data-graph-menu="delete-relation">Delete relation</button>'
            : '<button type="button" class="graph-menu-item" disabled>Derived relation</button>');
        menu.querySelector('[data-graph-menu="hide-relation-type"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          toggleGraphRelationType(relationType, false);
        });
        menu.querySelector('[data-graph-menu="show-relation-type"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          graphRelationQuickMode = "custom";
          graphRelationValueMode = "selected";
          graphSelectedRelationTypes = new Set([relationType]);
          graphSelectedRelationCategories = new Set([relationCategoryForType(relationType)]);
          graphExpandedFilterTypes.add(RELATION_FILTER_TYPE);
          renderGraphFilterSurfaces();
        });
        menu.querySelector('[data-graph-menu="show-all-relation-types"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          graphRelationQuickMode = "all";
          graphRelationValueMode = "all";
          graphSelectedRelationTypes = new Set();
          graphSelectedRelationCategories = new Set(RELATION_CATEGORY_ORDER);
          renderGraphFilterSurfaces();
        });
        menu.querySelector('[data-graph-menu="delete-relation"]')?.addEventListener("click", () => {
          closeGraphContextMenu();
          vscode?.postMessage({ type: "deleteGraphRelation", label: title, ...deletePayload });
        });
        menu.hidden = false;
        const x = Math.max(8, Math.min((event?.clientX || 120), window.innerWidth - 234));
        const y = Math.max(8, Math.min((event?.clientY || 120), window.innerHeight - 156));
        menu.style.left = x + "px";
        menu.style.top = y + "px";
      }

      function closeGraphContextMenu() {
        const menu = document.querySelector("#graphContextMenu");
        if (!menu) return;
        menu.hidden = true;
        menu.innerHTML = "";
      }

      function ensureFocusedNode(graph) {
        const nodes = focusSelectableNodes(graph);
        if (!nodes.length) {
          focusedNodeId = undefined;
          return undefined;
        }
        if (focusedNodeId && nodes.some((node) => node.id === focusedNodeId)) return focusedNodeId;
        const included = graph.includedProductIds || [];
        const preferred = nodes.find((node) => isPrimaryFocus(node))
          || nodes.find((node) => isSupportingFocus(node))
          || nodes.find((node) => included.some((id) => node.id === id || node.id === "product:" + id || node.label === id))
          || nodes.find((node) => node.type === "product");
        focusedNodeId = (preferred || nodes[0]).id;
        return focusedNodeId;
      }

      function focusSelectableNodes(graph) {
        const byId = new Map();
        for (const node of graph?.nodes || []) {
          byId.set(node.id, { id: node.id, label: focusOptionLabel(node), type: node.type, meta: node.meta || {} });
        }
        for (const entity of state.entities || []) {
          if (ENTITY_NODE_KINDS.includes(entity.kind)) {
            const id = entity.kind === "product" ? "product:" + entity.id : entity.kind === "repository" ? "repository:" + entity.id : entity.kind === "domain" || entity.kind === "subdomain" || entity.kind === "team" ? "entity:" + entity.id : "entity:" + entity.kind + ":" + entity.id;
            if (!byId.has(id)) {
              byId.set(id, { id, label: focusOptionLabel({ label: entity.label || entity.id, type: entity.kind, meta: { focusLevel: entity.focusLevel } }), type: entity.kind, meta: { focusLevel: entity.focusLevel } });
            }
          }
        }
        return [...byId.values()].sort((left, right) => focusSortScore(left) - focusSortScore(right) || left.label.localeCompare(right.label));
      }

      function focusOptionLabel(node) {
        const level = node.meta?.focusLevel;
        const prefix = level === "primary" ? "★ " : level === "supporting" ? "• " : "";
        return prefix + (node.label || node.id);
      }

      function focusSortScore(node) {
        if (isPrimaryFocus(node)) return 0;
        if (isSupportingFocus(node)) return 1;
        if (node.type === "product") return 2;
        return 3;
      }

      function focusLevelForNode(node) {
        return node?.meta?.focusLevel || "informational";
      }

      function focusRank(level) {
        const index = FOCUS_LEVEL_ORDER.indexOf(String(level || "informational"));
        return index >= 0 ? index : FOCUS_LEVEL_ORDER.length - 1;
      }

      function matchesGraphFocusFilter(node) {
        return focusRank(focusLevelForNode(node)) <= focusRank(graphFocusThreshold);
      }

      function applyGraphFocusFilter(nodes) {
        if (graphFocusThreshold === "informational") return nodes;
        const filtered = nodes.filter((node) => isNodeInContextScope(node) || matchesGraphFocusFilter(node));
        return filtered.length > 0 ? filtered : nodes;
      }

      function setGraphFocusThreshold(level) {
        graphFocusThreshold = FOCUS_LEVEL_ORDER.includes(level) ? level : "informational";
        renderGraphFocusFilter();
        renderGraph();
        scheduleGraphFiltersSave();
      }

      function renderGraphFocusFilter() {
        document.querySelectorAll("[data-graph-focus]").forEach((button) => {
          button.classList.toggle("active", button.dataset.graphFocus === graphFocusThreshold);
        });
      }

      function renderGraphGroupControls() {
        const input = document.querySelector("#graphGroupMode");
        if (input) {
          input.value = graphGroupMode;
        }
        const layoutInput = document.querySelector("#graphLayoutMode");
        if (layoutInput) {
          layoutInput.value = graphLayoutMode;
        }
      }

      function setGraphRelationQuickMode(mode) {
        graphRelationQuickMode = ["important", "all", "custom"].includes(mode) ? mode : "all";
        if (graphRelationQuickMode === "custom") {
          ensureGraphRelationCategories();
          graphFilterPanelOpen = true;
          selectedGraphFilterType = RELATION_FILTER_TYPE;
          graphExpandedFilterTypes.add(RELATION_FILTER_TYPE);
        }
        renderGraphRelationQuickControls();
        renderGraphFilterPanel();
        renderGraph();
        scheduleGraphFiltersSave();
      }

      function renderGraphRelationQuickControls() {
        document.querySelectorAll("[data-relation-quick]").forEach((button) => {
          button.classList.toggle("active", button.dataset.relationQuick === graphRelationQuickMode);
        });
      }

      function setTypeGroupExpanded(type, expanded) {
        type = graphViewTypeForType(type);
        const key = typeGroupKey(type);
        if (expanded) {
          graphExpandedTypeGroups.add(key);
          graphCollapsedTypeGroups.delete(key);
        } else {
          graphCollapsedTypeGroups.add(key);
          graphExpandedTypeGroups.delete(key);
        }
        renderGraph();
        scheduleGraphFiltersSave();
      }

      function isPrimaryFocus(node) {
        return focusLevelForNode(node) === "primary";
      }

      function isSupportingFocus(node) {
        return focusLevelForNode(node) === "supporting";
      }

      function layoutNodes(nodes, edges, width, height, mode) {
        const positions = new Map();
        if (mode === "circle") {
          const radius = Math.min(width, height) * 0.34;
          nodes.forEach((node, index) => {
            const angle = (Math.PI * 2 * index) / Math.max(nodes.length, 1);
            positions.set(node.id, { x: width / 2 + Math.cos(angle) * radius, y: height / 2 + Math.sin(angle) * radius });
          });
          return positions;
        }
        if (mode === "grid") {
          const cols = Math.ceil(Math.sqrt(nodes.length));
          nodes.forEach((node, index) => {
            const col = index % cols;
            const row = Math.floor(index / cols);
            positions.set(node.id, { x: 90 + col * ((width - 180) / Math.max(cols - 1, 1)), y: 90 + row * 108 });
          });
          return positions;
        }

        // Force-directed layout (Obsidian-like): repulsion between all nodes + spring attraction
        // along edges + gentle centering. Positions persist across renders so the graph stays stable.
        const n = nodes.length;
        if (n === 0) return positions;
        const cx = width / 2;
        const cy = height / 2;
        const nodeState = nodes.map((node) => {
          const cached = graphPositions.get(node.id);
          if (cached) {
            return { id: node.id, x: cached.x, y: cached.y };
          }
          const seed = hashString(node.id);
          const angle = (seed % 360) * Math.PI / 180;
          const radius = 60 + (seed % Math.max(1, Math.round(Math.min(width, height) * 0.32)));
          return { id: node.id, x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
        });
        const indexOfId = new Map(nodeState.map((node, i) => [node.id, i]));
        const links = (edges || [])
          .map((edge) => [indexOfId.get(edge.source), indexOfId.get(edge.target)])
          .filter(([a, b]) => a !== undefined && b !== undefined && a !== b);

        const area = width * height;
        const repulsion = Math.min(11000, Math.max(2500, (area / n) * 0.85));
        const springLength = Math.max(70, Math.min(150, Math.sqrt(area / n) * 0.85));
        const iterations = Math.min(320, Math.max(120, Math.round(12000 / n)));
        let alpha = 1;

        for (let step = 0; step < iterations && alpha > 0.02; step += 1) {
          const fx = new Float64Array(n);
          const fy = new Float64Array(n);
          for (let i = 0; i < n; i += 1) {
            for (let j = i + 1; j < n; j += 1) {
              let dx = nodeState[i].x - nodeState[j].x;
              let dy = nodeState[i].y - nodeState[j].y;
              let d2 = dx * dx + dy * dy;
              if (d2 < 0.01) { dx = (i - j) || 0.5; dy = 0.5; d2 = dx * dx + dy * dy; }
              const d = Math.sqrt(d2);
              const force = repulsion / d2;
              const ux = (dx / d) * force;
              const uy = (dy / d) * force;
              fx[i] += ux; fy[i] += uy;
              fx[j] -= ux; fy[j] -= uy;
            }
          }
          for (const [a, b] of links) {
            let dx = nodeState[b].x - nodeState[a].x;
            let dy = nodeState[b].y - nodeState[a].y;
            const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
            const force = (d - springLength) * 0.06;
            const ux = (dx / d) * force;
            const uy = (dy / d) * force;
            fx[a] += ux; fy[a] += uy;
            fx[b] -= ux; fy[b] -= uy;
          }
          for (let i = 0; i < n; i += 1) {
            fx[i] += (cx - nodeState[i].x) * 0.015;
            fy[i] += (cy - nodeState[i].y) * 0.015;
            const dispX = Math.max(-32, Math.min(32, fx[i] * alpha * 0.5));
            const dispY = Math.max(-32, Math.min(32, fy[i] * alpha * 0.5));
            nodeState[i].x = Math.max(36, Math.min(width - 36, nodeState[i].x + dispX));
            nodeState[i].y = Math.max(36, Math.min(height - 36, nodeState[i].y + dispY));
          }
          alpha *= 0.985;
        }

        for (const node of nodeState) {
          positions.set(node.id, { x: node.x, y: node.y });
          graphPositions.set(node.id, { x: node.x, y: node.y });
        }
        return positions;
      }

      function hashString(value) {
        let hash = 0;
        for (let i = 0; i < value.length; i += 1) {
          hash = (hash * 31 + value.charCodeAt(i)) | 0;
        }
        return Math.abs(hash);
      }

      function drawNodeShape(group, node, degree) {
        const viewType = graphViewType(node);
        const fill = colors[viewType] || colors.group;
        // Obsidian-like: hubs (more connections) render larger.
        const scale = 1 + Math.min(0.9, (degree || 0) * 0.12);
        if (viewType === "domain" || viewType === "subdomain" || viewType === "team" || viewType === "product" || viewType === "repository" || viewType === "wiki_page") {
          const half = Math.round(18 * scale);
          group.appendChild(createSvg("rect", { x: -half, y: -half, width: half * 2, height: half * 2, rx: viewType === "product" ? Math.round(10 * scale) : 6, fill }));
        } else if (viewType === "question") {
          const r = Math.round(21 * scale);
          group.appendChild(createSvg("polygon", { points: "0," + (-r) + " " + r + ",0 0," + r + " " + (-r) + ",0", fill }));
        } else if (viewType === "risk") {
          const r = Math.round(22 * scale);
          const h = Math.round(r / 2);
          group.appendChild(createSvg("polygon", { points: (-r + 2) + "," + (-h) + " 0," + (-r) + " " + (r - 2) + "," + (-h) + " " + (r - 2) + "," + h + " 0," + r + " " + (-r + 2) + "," + h, fill }));
        } else {
          group.appendChild(createSvg("circle", { r: Math.round((viewType === "task" ? 18 : 20) * scale), fill }));
        }
      }

      function selectNode(node, options) {
        const opts = options || {};
        if (!opts.restore && graphSelectionMode === "context") {
          if (isVirtualTypeGroup(node)) {
            addRefsToContextScope(node.meta?.memberRefs || []);
          } else {
            const contextRef = entityRefForNode(node);
            if (contextRef) {
              contextScopeToggleRef(contextRef);
            }
          }
        }
        if (!opts.restore && graphSelectionMode === "context") { renderGraph(); return; }
        if (!detailWindows.open("map", node.id, "Memory card")) return;
        selectedRelationId = undefined;
        selectedNodeId = node.id;
        document.querySelector("#detailType").textContent = graphViewType(node);
        document.querySelector("#detailDot").style.background = colors[graphViewType(node)] || colors.group;
        const ref = isVirtualTypeGroup(node) ? undefined : entityRefForNode(node);
        if (ref) {
          if (entityPanelUi.ref !== ref) {
            entityPanelUi = { ref, tab: undefined, editing: false, composerOpen: false, descExpanded: false, expandedDocs: {} };
          }
          setDetailLegacyVisible(false);
          if (!entityContextCache[ref] && !entityContextFailures[ref]) requestEntityContext(ref);
          renderEntityContext(ref);
        } else {
          setDetailLegacyVisible(true);
          const detailTag = document.querySelector("#detailType"), detailHead = typeof detailTag?.closest === "function" ? detailTag.closest(".side-head") : null;
          if (detailHead) detailHead.hidden = false;
          document.querySelector("#detailTitle").textContent = node.label;
          document.querySelector("#detailStatus").textContent = node.status || "";
          document.querySelector("#detailSummary").textContent = node.meta?.description || node.meta?.body || node.path || node.id;
          document.querySelector("#detailProvider").textContent = node.provider || "-";
          document.querySelector("#detailConfidence").textContent = node.confidence == null ? "-" : Number(node.confidence).toFixed(2);
          document.querySelector("#detailExtra").innerHTML = renderNodeExtra(node);
          document.querySelectorAll("[data-detail-open]").forEach((button) => button.addEventListener("click", () => vscode?.postMessage({ type: "openFile", path: button.dataset.detailOpen })));
          bindGraphGroupDetailActions();
          detailWindows.markClean("map");
        }
        renderFocusSelector();
        renderGraph();
      }

      function selectRelation(edge) {
        if (!edge || !detailWindows.open("map", String(edge.id || graphRelationMenuTitle(edge)), "Relation")) return;
        selectedNodeId = undefined;
        selectedRelationId = String(edge.id || graphRelationMenuTitle(edge));
        setDetailLegacyVisible(true);
        const relationType = graphRelationType(edge);
        document.querySelector("#detailTitle").textContent = relationType;
        document.querySelector("#detailType").textContent = "relation";
        document.querySelector("#detailStatus").textContent = edge.status || "";
        document.querySelector("#detailSummary").textContent = graphRelationMenuTitle(edge);
        document.querySelector("#detailProvider").textContent = edge.provider || "-";
        document.querySelector("#detailConfidence").textContent = edge.confidence == null ? "-" : Number(edge.confidence).toFixed(2);
        document.querySelector("#detailDot").style.background = "var(--edge-default)";
        document.querySelector("#detailExtra").innerHTML = renderRelationExtra(edge);
        bindRelationDetailActions(edge);
        detailWindows.markClean("map");
        renderFocusSelector();
        renderGraph();
      }

      // ENTITY_NODE_KINDS is declared with the type orders above and extended with
      // workspace-defined custom kinds by syncTaxonomyTypes().

      // Mirrors the controlled vocabulary in packages/shared/src/taxonomy.ts (RELATION_TYPES).
      const RELATION_TYPE_GROUPS = [
        ["Structure", ["related_to", "part_of", "contains", "depends_on", "scoped_to", "owns", "owned_by", "has_okr"]],
        ["Work", ["drives", "supports", "blocks", "impacts", "contributes_to", "informs", "implements", "validates", "supersedes"]],
        ["People", ["owner", "reviewer", "manager", "stakeholder_of", "contributor_to", "expert_on", "decision_maker_for", "contact_for", "requested_by", "reported_by", "subject"]],
        ["Practice & mission", ["applies_practice", "development_area", "measured_by", "informs_mission", "tracks_progress_for", "discussed_in"]]
      ];

      function relationTypeOptionsHtml(selectedType) {
        return RELATION_TYPE_GROUPS.map((group) =>
          '<optgroup label="' + escapeAttr(group[0]) + '">' +
          group[1].map((type) => '<option value="' + escapeAttr(type) + '"' + (type === (selectedType || "related_to") ? " selected" : "") + '>' + escapeHtml(type.replace(/_/g, " ")) + '</option>').join("") +
          '</optgroup>'
        ).join("");
      }

      function entityKindOptionsHtml(selectedKind) {
        const aliases = taxonomyModel().entityKindAliases;
        return ENTITY_NODE_KINDS
          .filter((kind) => !aliases[kind] || kind === selectedKind)
          .map((kind) => {
            const custom = customEntityKinds().find((entry) => entry.id === kind);
            const label = custom ? (custom.label || kind) : kind.replace(/_/g, " ");
            return '<option value="' + escapeAttr(kind) + '"' + (kind === selectedKind ? " selected" : "") + '>' + escapeHtml(label) + '</option>';
          }).join("");
      }

      function entityStatusOptionsHtml(selectedStatus) {
        return ["active", "inactive", "candidate", "archived"].map((status) =>
          '<option value="' + escapeAttr(status) + '"' + (status === selectedStatus ? " selected" : "") + '>' + escapeHtml(status) + '</option>'
        ).join("");
      }

      function entityFocusOptionsHtml(selectedFocus) {
        return ["primary", "supporting", "informational"].map((focus) =>
          '<option value="' + escapeAttr(focus) + '"' + (focus === selectedFocus ? " selected" : "") + '>' + escapeHtml(focus) + '</option>'
        ).join("");
      }

      function entityKindLocked(kind) {
        return kind === "oneagent" || kind === "repository" || kind === "discovery";
      }

      function entityLinkTargetOptionsHtml(excludeRef) {
        const byKind = {};
        for (const entity of (state.entities || [])) {
          const ref = entity.kind + ":" + entity.id;
          if (ref === excludeRef) continue;
          (byKind[entity.kind] = byKind[entity.kind] || []).push(entity);
        }
        return Object.keys(byKind).sort().map((kind) =>
          '<optgroup label="' + escapeAttr(kind) + '">' +
          byKind[kind]
            .sort((a, b) => String(a.label || a.id).localeCompare(String(b.label || b.id)))
            .map((entity) => '<option value="' + escapeAttr(entity.kind + ":" + entity.id) + '">' + escapeHtml(entity.label || entity.id) + '</option>').join("") +
          '</optgroup>'
        ).join("");
      }

      function relationEntityOptionsHtml(selectedRef) {
        const options = new Map();
        for (const entity of (state.entities || [])) {
          const ref = entity.kind + ":" + entity.id;
          options.set(ref, entity.label || entity.id);
        }
        for (const node of (state.graph?.nodes || [])) {
          const ref = entityRefForNode(node);
          if (ref && !options.has(ref)) options.set(ref, node.label || ref);
        }
        if (selectedRef && !options.has(selectedRef)) options.set(selectedRef, selectedRef);
        return [...options.entries()]
          .sort((left, right) => String(left[1]).localeCompare(String(right[1])))
          .map(([ref, label]) => '<option value="' + escapeAttr(ref) + '"' + (ref === selectedRef ? " selected" : "") + '>' + escapeHtml(label + " · " + ref) + '</option>')
          .join("");
      }

      function entityDisplayLabel(ref) {
        const [kind, ...idParts] = String(ref || "").split(":");
        const id = idParts.join(":");
        const entity = (state.entities || []).find((candidate) => candidate.kind === kind && candidate.id === id);
        return entity ? (entity.label || entity.id) + " (" + kind + ":" + id + ")" : ref;
      }

      function entityRefForNode(node) {
        if (node.meta && node.meta.kind && node.meta.entityId) {
          return node.meta.kind + ":" + node.meta.entityId;
        }
        if (!ENTITY_NODE_KINDS.includes(node.type)) {
          return undefined;
        }
        if (node.id.indexOf("entity:") === 0) {
          const rest = node.id.slice(7);
          const parts = rest.split(":");
          if (parts.length >= 2 && ENTITY_NODE_KINDS.includes(parts[0])) {
            return parts[0] + ":" + parts.slice(1).join(":");
          }
          return node.type + ":" + rest;
        }
        if (node.id.indexOf("product:") === 0) return "product:" + node.id.slice(8);
        if (node.id.indexOf("repository:") === 0) return "repository:" + node.id.slice(11);
        return undefined;
      }

      function graphEndpointId(endpoint) {
        return typeof endpoint === "object" && endpoint ? endpoint.id : String(endpoint || "");
      }

      function graphNodeForEndpoint(endpoint) {
        if (typeof endpoint === "object" && endpoint) return endpoint;
        const id = graphEndpointId(endpoint);
        if (graphTypeGroupState.groups.has(id)) return graphTypeGroupState.groups.get(id);
        return (state.graph?.nodes || []).find((node) => node.id === id);
      }

      function graphRelationType(edge) {
        return String(edge?.predicate || edge?.label || "related");
      }

      function relationCategoryForType(type) {
        return RELATION_CATEGORY_BY_TYPE[String(type || "")] || (String(type || "").startsWith("custom:") ? "other" : "other");
      }

      function relationCategoryLabel(type) {
        const category = relationCategoryForType(type);
        return RELATION_CATEGORY_LABELS[category] || "Other";
      }

      function relationCategoryName(category) {
        return RELATION_CATEGORY_LABELS[category] || "Other";
      }

      function relationCategorySelectionForMode(mode) {
        if (mode === "custom") return graphSelectedRelationCategories.size ? new Set(graphSelectedRelationCategories) : new Set(RELATION_CATEGORY_ORDER);
        if (mode === "important") return new Set(IMPORTANT_RELATION_CATEGORIES);
        return new Set(RELATION_CATEGORY_ORDER);
      }

      function ensureGraphRelationCategories() {
        if (graphSelectedRelationCategories.size > 0) return;
        graphSelectedRelationCategories = relationCategorySelectionForMode(graphRelationQuickMode);
      }

      function graphRelationQuickDescription() {
        if (graphRelationQuickMode === "all") return "All relation categories are visible.";
        if (graphRelationQuickMode === "important") {
          return "Important relations: " + RELATION_CATEGORY_ORDER
            .filter((category) => IMPORTANT_RELATION_CATEGORIES.has(category))
            .map((category) => relationCategoryName(category))
            .join(", ");
        }
        const selected = RELATION_CATEGORY_ORDER
          .filter((category) => graphSelectedRelationCategories.has(category))
          .map((category) => relationCategoryName(category));
        return selected.length ? "Custom relation categories: " + selected.join(", ") : "No relation categories selected.";
      }

      function edgeRelationTypes(edge) {
        const grouped = edge?.meta?.relationTypes;
        if (grouped && typeof grouped === "object") {
          return Object.keys(grouped);
        }
        return [graphRelationType(edge)];
      }

      function edgeHasImportantRelation(edge) {
        return edgeRelationTypes(edge).some((type) => IMPORTANT_RELATION_CATEGORIES.has(relationCategoryForType(type)));
      }

      function graphRelationMenuTitle(edge) {
        const sourceId = graphEndpointId(edge?.source);
        const targetId = graphEndpointId(edge?.target);
        const nodes = state.graph?.nodes || [];
        const source = nodes.find((node) => node.id === sourceId) || (typeof edge?.source === "object" ? edge.source : undefined);
        const target = nodes.find((node) => node.id === targetId) || (typeof edge?.target === "object" ? edge.target : undefined);
        const sourceLabel = source?.label || source?.name || sourceId;
        const targetLabel = target?.label || target?.name || targetId;
        return sourceLabel + " --" + graphRelationType(edge) + "--> " + targetLabel;
      }

      function graphRelationDeletePayload(edge) {
        const relationId = typeof edge?.meta?.relationId === "string" ? edge.meta.relationId : (typeof edge?.id === "string" && edge.id.indexOf("erel_") === 0 ? edge.id : "");
        if (relationId) return { relationId };
        const linkId = typeof edge?.meta?.linkId === "string" ? edge.meta.linkId : "";
        if (linkId) return { linkId };
        return undefined;
      }

      function relationOriginLabel(edge) {
        const meta = edge?.meta || {};
        if (meta.relationId) return "Explicit entity relation";
        if (meta.linkId) return "Organization link";
        if (meta.origin === "capture_primary_entity") return "Capture primary classification";
        if (meta.origin === "capture_related_entity") return "Capture related entity";
        if (meta.origin === "concept_mention") return "Concept mention in source";
        if (meta.origin === "source_product") return "Source attached to product";
        if (edge?.provider === "graphify") return "Graphify repository analysis";
        if (edge?.provider === "compressed") return "Collapsed hidden path";
        return edge?.provider || "Graph model";
      }

      function relationSourceRecord(edge) {
        const sourceId = edge?.sourceId || edge?.meta?.sourceId;
        return sourceId ? (state.sources || []).find((source) => source.id === sourceId) : undefined;
      }

      function relationCaptureRecord(edge) {
        const captureId = edge?.meta?.captureId;
        return captureId ? (state.captures || []).find((capture) => capture.id === captureId) : undefined;
      }

      function relationCapturedFromRecords(edge) {
        const ids = Array.isArray(edge?.meta?.capturedFrom) ? edge.meta.capturedFrom.map(String) : [];
        return ids.map((id) => (state.captures || []).find((capture) => capture.id === id) || { id }).filter(Boolean);
      }

      function isNodeInContextScope(node) {
        if (!contextScopeDraft) return false;
        const ref = entityRefForNode(node);
        if (!ref) return false;
        const selection = contextScopeSelection(ref);
        return Boolean(selection && ["pinned", "included", "exploratory"].includes(selection.role));
      }

      function ecMetric(label, value) {
        return '<div class="metric"><span>' + escapeHtml(label) + '</span><strong>' + escapeHtml(String(value || 0)) + '</strong></div>';
      }

      function setDetailLegacyVisible(visible) {
        document.querySelector("#detailLegacy")?.classList.toggle("hidden", !visible);
      }

      function entityShortInfo(ref) {
        const [kind, ...idParts] = String(ref || "").split(":");
        const id = idParts.join(":");
        const entity = (state.entities || []).find((candidate) => candidate.kind === kind && candidate.id === id);
        if (entity) return { kind, label: entity.label || entity.id };
        const node = (state.graph?.nodes || []).find((candidate) => entityRefForNode(candidate) === ref);
        return { kind, label: node ? (node.label || id) : id };
      }

      function entityKindColor(kind) {
        return colors[kind] || colors.group;
      }

      // Minimal Markdown renderer for the selection panel's Content tab. Input is
      // escaped first, so the output only contains tags produced here. The code-fence
      // marker is built from char codes because this whole script lives inside a
      // template literal (a literal backtick would end it).
      const MD_FENCE = String.fromCharCode(96, 96, 96);
      function mdToHtml(markdown, options = {}) {
        const lines = String(markdown || "").replace(/\\r\\n/g, "\\n").split("\\n");
        const html = [];
        let list = null;
        let inCode = false;
        let codeLines = [];
        let paragraph = [];
        const closeList = () => { if (list) { html.push("</" + list + ">"); list = null; } };
        const flushParagraph = () => { if (paragraph.length) { html.push("<p>" + inlineMd(paragraph.join(" "), options) + "</p>"); paragraph = []; } };
        for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
          const line = lines[lineIndex];
          if (inCode) {
            if (line.indexOf(MD_FENCE) === 0) {
              html.push("<pre><code>" + escapeHtml(codeLines.join("\\n")) + "</code></pre>");
              inCode = false;
              codeLines = [];
            } else {
              codeLines.push(line);
            }
            continue;
          }
          if (line.indexOf(MD_FENCE) === 0) { flushParagraph(); closeList(); inCode = true; continue; }
          const nextLine = lines[lineIndex + 1] || "";
          if (line.includes("|") && markdownTableSeparator(nextLine)) {
            flushParagraph();
            closeList();
            const headings = markdownTableCells(line);
            const rows = [];
            lineIndex += 2;
            while (lineIndex < lines.length && lines[lineIndex].includes("|") && lines[lineIndex].trim()) {
              rows.push(markdownTableCells(lines[lineIndex]));
              lineIndex += 1;
            }
            lineIndex -= 1;
            html.push('<div class="md-table-wrap"><table><thead><tr>' +
              headings.map((cell) => "<th>" + inlineMd(cell, options) + "</th>").join("") +
              "</tr></thead><tbody>" +
              rows.map((row) => "<tr>" + headings.map((_heading, index) => "<td>" + inlineMd(row[index] || "", options) + "</td>").join("") + "</tr>").join("") +
              "</tbody></table></div>");
            continue;
          }
          const heading = line.match(/^(#{1,4})\\s+(.*)$/);
          if (heading) {
            flushParagraph(); closeList();
            const level = heading[1].length;
            html.push("<h" + level + ">" + inlineMd(heading[2], options) + "</h" + level + ">");
            continue;
          }
          const bullet = line.match(/^\\s*[-*+]\\s+(.*)$/);
          if (bullet) {
            flushParagraph();
            if (list !== "ul") { closeList(); html.push("<ul>"); list = "ul"; }
            html.push("<li>" + inlineMd(bullet[1], options) + "</li>");
            continue;
          }
          const ordered = line.match(/^\\s*\\d+[.)]\\s+(.*)$/);
          if (ordered) {
            flushParagraph();
            if (list !== "ol") { closeList(); html.push("<ol>"); list = "ol"; }
            html.push("<li>" + inlineMd(ordered[1], options) + "</li>");
            continue;
          }
          const quote = line.match(/^>\\s?(.*)$/);
          if (quote) { flushParagraph(); closeList(); html.push("<blockquote>" + inlineMd(quote[1], options) + "</blockquote>"); continue; }
          if (!line.trim()) { flushParagraph(); closeList(); continue; }
          paragraph.push(line.trim());
        }
        if (inCode) html.push("<pre><code>" + escapeHtml(codeLines.join("\\n")) + "</code></pre>");
        flushParagraph();
        closeList();
        return html.join("");
      }

      function markdownTableSeparator(line) {
        return /^\\s*\\|?\\s*:?-{3,}:?\\s*(?:\\|\\s*:?-{3,}:?\\s*)+\\|?\\s*$/.test(String(line || ""));
      }

      function markdownTableCells(line) {
        return String(line || "")
          .trim()
          .replace(/^\\|/, "")
          .replace(/\\|$/, "")
          .split("|")
          .map((cell) => cell.trim());
      }

      const MD_TICK = String.fromCharCode(96);
      const MD_CODE_RE = new RegExp(MD_TICK + "([^" + MD_TICK + "]+)" + MD_TICK, "g");
      function inlineMd(text, options = {}) {
        let value = escapeHtml(text);
        value = value.replace(MD_CODE_RE, "<code>$1</code>");
        value = value.replace(/\\*\\*([^*]+)\\*\\*/g, "<strong>$1</strong>");
        value = value.replace(/\\*([^*]+)\\*/g, "<em>$1</em>");
        value = value.replace(/\\[\\[([^\\]]+)\\]\\]/g, "<strong>$1</strong>");
        if (options.documentationLinks === true) {
          value = value.replace(/\\[([^\\]]+)\\]\\(([a-zA-Z0-9._\\/-]+\\.md)(?:#[^)]*)?\\)/g, function (_match, label, target) {
            const guideId = documentationGuideIdForSourceFile(target);
            return guideId
              ? '<button type="button" class="md-internal" data-help-guide="' + escapeAttr(guideId) + '">' + label + '</button>'
              : label;
          });
        }
        if (options.externalLinks === true) {
          value = value.replace(/\\[([^\\]]+)\\]\\((https?:\\/\\/[^)\\s]+)\\)/g, function (_match, label, url) {
            return '<button type="button" class="md-external" data-open-external="' + url + '">' + label + ' ↗</button>';
          });
        }
        value = value.replace(/\\[([^\\]]*)\\]\\(([^)]*)\\)/g, "$1");
        return value;
      }

      function documentationGuides() {
        return Array.isArray(state.documentation?.guides) ? state.documentation.guides : [];
      }

      function documentationGuide(id) {
        return documentationGuides().find((guide) => guide.id === id);
      }

      function documentationGuideIdForSourceFile(sourceFile) {
        const normalized = String(sourceFile || "").replace(/^\\.\\//, "");
        return documentationGuides().find((guide) => guide.sourceFile === normalized)?.id;
      }

      function normalizeDocumentationText(value) {
        return String(value || "")
          .normalize("NFD")
          .replace(/[\\u0300-\\u036f]/g, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, " ")
          .trim();
      }

      function documentationPlainText(markdown) {
        return String(markdown || "")
          .split(MD_FENCE).join(" ")
          .replace(/^#{1,6}\\s+/gm, "")
          .replace(/^\\s*[-*+>]\\s*/gm, "")
          .replace(/\\[([^\\]]+)\\]\\([^)]+\\)/g, "$1")
          .replace(/[\\[\\]_*#()]/g, " ")
          .replace(/\\s+/g, " ")
          .trim();
      }

      function documentationHeadings(markdown) {
        return String(markdown || "")
          .split("\\n")
          .map((line) => line.match(/^#{1,4}\\s+(.+)$/)?.[1] || "")
          .filter(Boolean)
          .join(" ");
      }

      function documentationExcerpt(guide, normalizedQuery) {
        const text = documentationPlainText(guide.markdown);
        if (!text) return guide.summary || "";
        const normalized = normalizeDocumentationText(text);
        const firstTerm = normalizedQuery.split(/\\s+/).find(Boolean);
        const matchAt = firstTerm ? normalized.indexOf(firstTerm) : -1;
        if (matchAt < 0) return guide.summary || text.slice(0, 150);
        const start = Math.max(0, matchAt - 55);
        const end = Math.min(text.length, matchAt + 125);
        return (start > 0 ? "…" : "") + text.slice(start, end).trim() + (end < text.length ? "…" : "");
      }

      function searchDocumentation(query) {
        const normalizedQuery = normalizeDocumentationText(query);
        if (!normalizedQuery) {
          return documentationGuides().map((guide) => ({ guide, score: 0, excerpt: guide.summary || "" }));
        }
        const terms = normalizedQuery.split(/\\s+/).filter(Boolean);
        return documentationGuides().map((guide) => {
          const title = normalizeDocumentationText(guide.title);
          const summary = normalizeDocumentationText(guide.summary);
          const headings = normalizeDocumentationText(documentationHeadings(guide.markdown));
          const keywords = normalizeDocumentationText((guide.keywords || []).join(" "));
          const body = normalizeDocumentationText(documentationPlainText(guide.markdown));
          const combined = [title, summary, headings, keywords, body].join(" ");
          if (!terms.every((term) => combined.includes(term))) return undefined;
          let score = 0;
          for (const term of terms) {
            if (title === term) score += 180;
            else if (title.startsWith(term)) score += 120;
            else if (title.includes(term)) score += 90;
            if (keywords.includes(term)) score += 55;
            if (headings.includes(term)) score += 35;
            if (summary.includes(term)) score += 22;
            if (body.includes(term)) score += 5;
          }
          return { guide, score, excerpt: documentationExcerpt(guide, normalizedQuery) };
        }).filter(Boolean).sort((left, right) =>
          right.score - left.score ||
          left.guide.order - right.guide.order ||
          left.guide.title.localeCompare(right.guide.title)
        );
      }

      function documentationBannerHtml(guide) {
        const launch = state.documentation?.launchState || {};
        if (state.documentationOnly) {
          return '<div class="help-banner"><div><strong>OneAgent data is temporarily unavailable</strong><span>The bundled guides remain available. Use Troubleshooting for runtime, indexing, or configuration checks, then refresh OneAgent.</span></div><button type="button" data-help-guide="troubleshooting">Open troubleshooting</button></div>';
        }
        if (launch.showWelcome && !documentationWelcomeAcknowledged) {
          return '<div class="help-banner"><div><strong>Welcome to OneAgent</strong><span>This guide is built into OneAgent and stays available from the ? button. Start here, then use search whenever a term or screen is unclear.</span></div></div>';
        }
        if (launch.isFirstWorkspaceUse && !documentationWorkspaceAcknowledged) {
          return '<div class="help-banner"><div><strong>First time in this workspace</strong><span>OneAgent keeps onboarding separate for every workspace, so this short starting point appears where it is useful.</span></div></div>';
        }
        if (launch.hasUnreadReleaseNotes && !documentationReleaseNotesAcknowledged && guide?.id !== "whats-new" && documentationGuide("whats-new")) {
          return '<div class="help-banner"><div><strong>OneAgent ' + escapeHtml(launch.currentVersion || "") + ' is ready</strong><span>The local release notes have not been opened yet.</span></div><button type="button" data-help-guide="whats-new">What\\'s new</button></div>';
        }
        return "";
      }

      function documentationGuideButton(result) {
        const guide = result.guide;
        const detail = documentationSearch.trim() ? result.excerpt : guide.summary;
        return '<button type="button" class="help-guide' + (guide.id === selectedDocumentationId ? " active" : "") + '" data-help-guide="' + escapeAttr(guide.id) + '" aria-current="' + (guide.id === selectedDocumentationId ? "page" : "false") + '">' +
          '<strong>' + escapeHtml(guide.title) + '</strong>' +
          (detail ? '<span>' + escapeHtml(detail) + '</span>' : "") +
          '</button>';
      }

      function renderDocumentation() {
        const root = document.querySelector("#help");
        if (!root) return;
        const previousScrollTop = root.querySelector(".help-article-wrap")?.scrollTop || 0;
        const searchWasFocused = document.activeElement?.id === "helpSearch";
        const previousSearchCursor = searchWasFocused ? document.activeElement.selectionStart : undefined;
        const guides = documentationGuides();
        if (!guides.length) {
          root.innerHTML = '<div class="empty">The bundled OneAgent guides could not be loaded.</div>';
          return;
        }
        if (!documentationGuide(selectedDocumentationId)) {
          selectedDocumentationId = state.documentation?.defaultGuideId || guides[0].id;
        }
        const selected = documentationGuide(selectedDocumentationId) || guides[0];
        const results = searchDocumentation(documentationSearch);
        let listHtml = "";
        if (documentationSearch.trim()) {
          listHtml = '<p class="help-search-summary">' + results.length + ' guide' + (results.length === 1 ? "" : "s") + ' found</p>' +
            (results.length
              ? '<div class="help-category">' + results.map(documentationGuideButton).join("") + '</div>'
              : '<div class="help-no-results"><span>No guide matches every word in this search.</span><button type="button" data-help-clear>Clear search</button></div>');
        } else {
          const categories = [];
          for (const result of results) {
            let category = categories.find((entry) => entry.name === result.guide.category);
            if (!category) {
              category = { name: result.guide.category, results: [] };
              categories.push(category);
            }
            category.results.push(result);
          }
          listHtml = categories.map((category) =>
            '<div class="help-category"><p class="help-category-label">' + escapeHtml(category.name) + '</p>' +
            category.results.map(documentationGuideButton).join("") + '</div>'
          ).join("");
        }
        const releaseNotes = selected.id === "whats-new" && state.documentation?.releaseNotesMarkdown
          ? '<div class="help-release-notes help-doc">' + mdToHtml(state.documentation.releaseNotesMarkdown, { externalLinks: true, documentationLinks: true }) + '</div>'
          : "";
        root.innerHTML = '<div class="help-shell">' +
          '<aside class="help-sidebar"><div class="help-sidebar-head">' +
          '<div class="help-sidebar-title"><h1>Help</h1><span>Local guides</span></div>' +
          '<p>Learn OneAgent at your pace. Search covers guide titles, sections and full content.</p>' +
          '<div class="help-search"><input id="helpSearch" type="search" value="' + escapeAttr(documentationSearch) + '" placeholder="Search the guides" aria-label="Search OneAgent help">' +
          (documentationSearch ? '<button type="button" data-help-clear aria-label="Clear documentation search">×</button>' : "") + '</div></div>' +
          '<nav class="help-guide-list" aria-label="OneAgent guides">' + listHtml + '</nav></aside>' +
          '<div class="help-article-wrap"><article class="help-article">' +
          '<p class="help-breadcrumb">' + escapeHtml(selected.category || "Guide") + '</p>' +
          '<h1 class="help-article-title">' + escapeHtml(selected.title) + '</h1>' +
          (selected.summary ? '<p class="help-article-summary">' + escapeHtml(selected.summary) + '</p>' : "") +
          documentationBannerHtml(selected) + releaseNotes +
          '<div class="help-doc">' + mdToHtml(selected.markdown, { externalLinks: true, documentationLinks: true }) + '</div>' +
          '</article></div></div>';
        const articleWrap = root.querySelector(".help-article-wrap");
        if (articleWrap) articleWrap.scrollTop = previousScrollTop;
        if (searchWasFocused) {
          requestAnimationFrame(() => {
            const nextSearch = root.querySelector("#helpSearch");
            nextSearch?.focus();
            if (Number.isFinite(previousSearchCursor)) {
              nextSearch?.setSelectionRange(previousSearchCursor, previousSearchCursor);
            }
          });
        }
        const search = root.querySelector("#helpSearch");
        search?.addEventListener("input", () => {
          documentationSearch = search.value;
          const cursor = search.selectionStart;
          renderDocumentation();
          requestAnimationFrame(() => {
            const nextSearch = document.querySelector("#helpSearch");
            nextSearch?.focus();
            if (Number.isFinite(cursor)) nextSearch?.setSelectionRange(cursor, cursor);
          });
        });
        root.querySelectorAll("[data-help-clear]").forEach((button) => button.addEventListener("click", () => {
          documentationSearch = "";
          renderDocumentation();
          requestAnimationFrame(() => document.querySelector("#helpSearch")?.focus());
        }));
        const helpButton = document.querySelector('[data-view="help"]');
        helpButton?.classList.toggle("has-update", Boolean(state.documentation?.launchState?.hasUnreadReleaseNotes && !documentationReleaseNotesAcknowledged));
      }

      function acknowledgeDocumentation() {
        const launch = state.documentation?.launchState || {};
        const acknowledgeWelcome = !documentationWelcomeAcknowledged &&
          launch.showWelcome &&
          selectedDocumentationId === (state.documentation?.defaultGuideId || "start");
        const acknowledgeReleaseNotes = !documentationReleaseNotesAcknowledged &&
          launch.hasUnreadReleaseNotes &&
          selectedDocumentationId === "whats-new";
        const acknowledgeWorkspace = !documentationWorkspaceAcknowledged && launch.isFirstWorkspaceUse;
        if (!acknowledgeWelcome && !acknowledgeReleaseNotes && !acknowledgeWorkspace) return;
        if (acknowledgeWelcome) documentationWelcomeAcknowledged = true;
        if (acknowledgeReleaseNotes) documentationReleaseNotesAcknowledged = true;
        if (acknowledgeWorkspace) documentationWorkspaceAcknowledged = true;
        document.querySelector('[data-view="help"]')?.classList.toggle(
          "has-update",
          Boolean(launch.hasUnreadReleaseNotes && !documentationReleaseNotesAcknowledged)
        );
        vscode?.postMessage({
          type: "documentationShown",
          welcome: acknowledgeWelcome,
          releaseNotes: acknowledgeReleaseNotes,
          workspace: acknowledgeWorkspace
        });
      }

      function openDocumentationGuide(id) {
        const requested = documentationGuide(id);
        selectedDocumentationId = requested?.id || state.documentation?.defaultGuideId || documentationGuides()[0]?.id;
        setActiveView("help");
        const article = document.querySelector(".help-article-wrap");
        if (article) article.scrollTop = 0;
      }

      function requestEntityContext(ref) {
        if (!ref || entityContextRequests.get(ref)?.pending) return;
        const requestId = "entity-" + (++entityContextRequestSequence);
        delete entityContextFailures[ref];
        const request = { requestId, pending: true, timer: undefined };
        entityContextRequests.set(ref, request);
        request.timer = setTimeout(() => {
          if (entityContextRequests.get(ref) !== request || !request.pending) return;
          request.pending = false;
          entityContextFailures[ref] = "OneAgent has not responded. Check the memory connection, then retry.";
          renderRequestedEntityContext(ref);
        }, 60000);
        vscode?.postMessage({ type: "loadEntityContext", ref, requestId });
      }

      function receiveEntityContext(message) {
        const ref = message.ref;
        const request = entityContextRequests.get(ref);
        if (message.requestId && message.requestId !== request?.requestId) return;
        if (request) {
          clearTimeout(request.timer);
          request.pending = false;
        }
        const ctx = message.payload;
        if (message.error || !ctx?.entity || ctx.entity.kind + ":" + ctx.entity.id !== ref) {
          delete entityContextCache[ref];
          entityContextFailures[ref] = String(message.error || "OneAgent returned an invalid entity context.");
        } else {
          entityContextCache[ref] = ctx;
          delete entityContextFailures[ref];
        }
        renderRequestedEntityContext(ref);
      }

      function renderRequestedEntityContext(ref) {
        const selected = (state.graph?.nodes || []).find((node) => node.id === selectedNodeId);
        if ((selected && entityRefForNode(selected) === ref) || (memoryExplorer?.isList() && entityPanelUi.ref === ref)) renderEntityContext(ref);
        if (workspaceRef === ref) renderWorkspace();
      }

      function entityPanelStatusHtml(ref) {
        const info = entityShortInfo(ref);
        const error = entityContextFailures[ref];
        return '<div class="ep"><div class="ep-head">' +
          '<div class="ep-kindrow"><span class="ep-kind"><i class="ep-dot" style="background:' + escapeAttr(entityKindColor(info.kind)) + '"></i>' + escapeHtml(String(info.kind).replace(/_/g, " ")) + '</span></div>' +
          '<h3 class="ep-name">' + escapeHtml(info.label || ref) + '</h3></div>' +
          '<div class="ep-sec">' + (error
            ? '<p class="summary" role="alert">Unable to load this entity.</p><p class="summary">' + escapeHtml(error) + '</p><button class="action" data-ec="retry" data-ref="' + escapeAttr(ref) + '">Retry</button>'
            : '<p class="summary" style="margin:0" role="status">Loading entity context…</p>') + '</div></div>';
      }

      // Entity card (prototypes/ui-proposals.html, screen 3): one structure for
      // every kind (header, Summary, Links, Activity, Document, counters) and a
      // block specific to the kind at the top of the synthesis.
      const CARD_KIND_LABELS = { domain: "Domain", subdomain: "Subdomain", team: "Team", person: "Person", product: "Product", repository: "Repository", project: "Project", discovery: "Discovery", initiative: "Initiative", problem: "Work item", feature: "Sub-item", practice: "Practice", mission: "Mission", okr: "OKR", kpi: "KPI", insight: "Insight", oneagent: "OneAgent" };
      const CARD_STATUS_LABELS = { active: "Active", inactive: "Inactive", candidate: "To validate", archived: "Archived" };
      const CARD_BLOCKS = {
        domain: [["Organization", ["subdomain", "team"]], ["Products", ["product"]]],
        subdomain: [["Teams", ["team"]], ["Products", ["product"]]],
        team: [["Owns", ["product", "project", "problem", "feature", "initiative", "repository"]], ["Members", ["person"]]],
        person: [["Teams", ["team", "subdomain", "domain"]], ["Subjects", ["product", "project", "problem", "feature", "initiative", "okr", "mission", "discovery"]]],
        product: [["Team", ["team"]], ["Repositories", ["repository"]], ["Work items", ["problem"]], ["Projects", ["project", "initiative"]]],
        repository: [["Product", ["product"]], ["Work items", ["problem", "feature"]]],
        project: [["Team", ["team"]], ["Concerns", ["product", "problem", "feature"]], ["People", ["person"]]],
        initiative: [["Projects", ["project"]], ["Objectives", ["okr", "kpi", "mission"]]],
        problem: [["Product", ["product"]], ["Asked by", ["person", "team"], ["requested_by", "reported_by"]], ["Sub-items", ["feature"]], ["Study", ["discovery"]], ["Evidence", ["insight"]], ["Project", ["project", "initiative"]], ["Goal", ["kpi", "okr"]]],
        feature: [["Part of", ["problem"]], ["Product", ["product"]], ["Study", ["discovery"]], ["Project", ["project", "initiative"]]],
        mission: [["KPI", ["kpi"]]],
        okr: [["Mission", ["mission"]], ["KPI", ["kpi"]]],
        kpi: [["Measures", ["okr", "product", "project", "problem", "feature"]]],
        practice: [["Applied by", ["team", "product", "project", "person"]]],
        insight: [["Informs", ["product", "problem", "feature"]], ["Reported by", ["person"]]],
        oneagent: []
      };
      const CARD_RELATIONS = { part_of: ["Part of", "Contains"], contains: ["Contains", "Part of"], owns: ["Owns", "Owned by"], owned_by: ["Owned by", "Owns"], depends_on: ["Depends on", "Required by"], related_to: ["Related to", "Related to"], measured_by: ["Measured by", "Measures"], contributes_to: ["Contributes to", "Contributions"], implements: ["Implements", "Implemented by"], requested_by: ["Requested by", "Requested"], reported_by: ["Reported by", "Reported"], scoped_to: ["Attached to", "Groups"], has_okr: ["OKR", "OKR of"], has_repository: ["Repositories", "Repository of"], supports: ["Supports", "Supported by"], blocks: ["Blocks", "Blocked by"], impacts: ["Impacts", "Impacted by"], drives: ["Drives", "Driven by"], informs: ["Informs", "Informed by"], informs_mission: ["Informs the mission", "Informed by"], owner: ["Responsible for", "Responsible"], manager: ["Manages", "Manager"], reviewer: ["Reviews", "Reviewers"], stakeholder_of: ["Stakeholder of", "Stakeholders"], contributor_to: ["Contributes to", "Contributors"], expert_on: ["Expert on", "Experts"], contact_for: ["Contact for", "Contacts"], decision_maker_for: ["Decides for", "Decision makers"], validates: ["Validates", "Validated by"], supersedes: ["Supersedes", "Superseded by"], addresses: ["Addresses", "Solutions"], applies_practice: ["Applies", "Applied by"], tracks_progress_for: ["Tracks", "Tracked by"], discussed_in: ["Discussed in", "Discusses"], subject: ["Subject of", "Subject"] };
      const NL = String.fromCharCode(10);
      const cardKindLabel = (kind) => CARD_KIND_LABELS[kind] || CARD_KIND_LABELS[graphViewTypeForType(kind)] || (customEntityKinds().find((entry) => entry.id === kind) || {}).label || String(kind || "").replace(/_/g, " ");
      const cardDate = (value) => { const date = value ? new Date(String(value).length === 10 ? value + "T00:00:00" : value) : null; return date && !isNaN(date) ? date.toLocaleDateString("en-GB") : ""; };
      const cardNumber = (value) => typeof value === "number" && isFinite(value) ? (Math.round(value * 100) / 100).toLocaleString("en-GB") : "";

      function cardRelationLabel(entry) {
        if (entry.direction === "capture") return "Mentioned in";
        const pair = CARD_RELATIONS[entry.relation];
        if (!pair) return String(entry.relation || "Related to").replace(/_/g, " ");
        return entry.direction === "incoming" ? pair[1] : pair[0];
      }

      function cardEntityChip(entry) {
        const ref = entry.kind + ":" + entry.id;
        return '<button type="button" class="ec-ent" data-ec="openEntity" data-target="' + escapeAttr(ref) + '" title="' + escapeAttr(cardKindLabel(entry.kind) + " · open the card") + '"><i class="ep-dot" style="background:' + escapeAttr(entityKindColor(entry.kind)) + '"></i><span>' + escapeHtml(entry.label || entry.id) + '</span></button>';
      }

      function cardChips(entries, limit = 8) {
        return '<div class="ec-chips">' + entries.slice(0, limit).map(cardEntityChip).join("") + (entries.length > limit ? '<span class="ec-more">+ ' + (entries.length - limit) + '</span>' : "") + '</div>';
      }

      function cardRelated(ctx) {
        const seen = new Set();
        return (Array.isArray(ctx.relatedEntities) ? ctx.relatedEntities : []).concat(Array.isArray(ctx.relatedPeople) ? ctx.relatedPeople : []).filter((entry) => {
          const key = entry.kind + ":" + entry.id + ":" + (entry.relation || "") + ":" + (entry.direction || "");
          if (seen.has(key) || !entry.kind || !entry.id) return false;
          seen.add(key);
          return true;
        });
      }

      function cardEntityLabel(kind, id) {
        const entity = (state.entities || []).find((candidate) => candidate.id === id && (!kind || candidate.kind === kind));
        return entity ? entity.label || entity.id : id;
      }

      function cardFacts(ctx) {
        const entity = ctx.entity;
        const facts = [];
        const byId = new Map((state.entities || []).map((candidate) => [candidate.kind + ":" + candidate.id, candidate]));
        const record = byId.get(entity.kind + ":" + entity.id);
        const chain = [];
        let parent = record?.parentId;
        for (let level = 0; parent && level < 5; level += 1) {
          const next = (state.entities || []).find((candidate) => candidate.id === parent && ["domain", "subdomain", "team"].includes(candidate.kind));
          if (!next) break;
          chain.unshift(next.label || next.id);
          parent = next.parentId;
        }
        if (chain.length) facts.push(chain.join(" › "));
        const outcome = entity.metadata?.outcome || {};
        if (outcome.periodStart || outcome.periodEnd) facts.push(cardDate(outcome.periodStart) + " → " + cardDate(outcome.periodEnd));
        if (entity.kind === "kpi" && outcome.unit) facts.push("Unit: " + outcome.unit + (typeof outcome.targetValue === "number" ? " · target " + cardNumber(outcome.targetValue) : ""));
        const owners = (entity.ownerIds || []).map((id) => cardEntityLabel("person", id));
        if (owners.length) facts.push("Owner: " + owners.join(", "));
        if (entity.focusLevel === "primary") facts.push("Focus principal");
        return facts;
      }

      function cardOkrSummary(ctx) {
        const outcomes = ctx.outcomes || {};
        const okrs = (outcomes.missions || []).flatMap((mission) => mission.okrs || []).concat(outcomes.standaloneOkrs || []);
        return okrs.find((okr) => okr.id === ctx.entity.id);
      }

      function cardKeyResultsHtml(ctx) {
        const summary = cardOkrSummary(ctx);
        const results = (summary && summary.keyResults) || (ctx.entity.metadata?.outcome?.keyResults) || [];
        if (!results.length) return "";
        const statusLabels = { not_started: ["Not started", "dim"], on_track: ["On track", "ok"], at_risk: ["At risk", "warn"], off_track: ["Off track", "bad"], achieved: ["Achieved", "ok"] };
        const achieved = results.filter((result) => result.status === "achieved").length;
        return '<div class="ec-sec"><p class="ep-sec-title">Key results · ' + achieved + ' / ' + results.length + ' atteints</p>' + results.map((result) => {
          const span = typeof result.targetValue === "number" && typeof result.baselineValue === "number" ? result.targetValue - result.baselineValue : undefined;
          const progress = typeof result.progress === "number" ? result.progress
            : span && typeof result.currentValue === "number" ? (result.currentValue - result.baselineValue) / span
            : typeof result.currentValue === "number" && typeof result.targetValue === "number" && result.targetValue ? result.currentValue / result.targetValue : undefined;
          const percent = typeof progress === "number" ? Math.max(0, Math.min(100, Math.round(progress * 100))) : undefined;
          const status = statusLabels[result.status] || [String(result.status || ""), "dim"];
          const values = typeof result.targetValue === "number" ? cardNumber(typeof result.currentValue === "number" ? result.currentValue : result.baselineValue || 0) + " / " + cardNumber(result.targetValue) + (result.unit ? " " + result.unit : "") : "";
          return '<div class="ec-kr"><div class="ec-kr-top"><strong>' + escapeHtml(result.title || "") + '</strong><span class="ep-pill ' + status[1] + '">' + escapeHtml(status[0]) + '</span></div>' +
            (percent === undefined ? "" : '<div class="ec-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + percent + '"><i style="width:' + percent + '%"></i></div>') +
            '<small>' + escapeHtml([values, result.dueDate ? "due " + cardDate(result.dueDate) : ""].filter(Boolean).join(" · ")) + '</small></div>';
        }).join("") + '</div>';
      }

      function cardKpiHtml(ctx) {
        const kpi = ((ctx.outcomes || {}).kpis || []).find((entry) => entry.id === ctx.entity.id);
        if (!kpi) return "";
        const unit = kpi.definition?.unit ? " " + kpi.definition.unit : "";
        const trend = { improving: "improving", worsening: "worsening", stable: "stable", unknown: "" }[kpi.trend] || "";
        return '<div class="ec-sec"><p class="ep-sec-title">Latest measurement</p><div class="ec-kpi"><strong>' + (kpi.latest ? escapeHtml(cardNumber(kpi.latest.value) + unit) : "No measurement") + '</strong>' +
          '<span>' + escapeHtml([kpi.latest ? "on " + cardDate(kpi.latest.measuredAt) : "", typeof kpi.changePercent === "number" ? (kpi.changePercent > 0 ? "+" : "") + cardNumber(kpi.changePercent) + " %" : "", trend, kpi.targetMet === true ? "target met" : kpi.targetMet === false ? "target not met" : "", kpi.stale ? "old measurement" : ""].filter(Boolean).join(" · ")) + '</span></div></div>';
      }

      function cardMissionHtml(ctx) {
        const mission = ((ctx.outcomes || {}).missions || []).find((entry) => entry.id === ctx.entity.id);
        if (!mission || !(mission.okrs || []).length) return "";
        return '<div class="ec-sec"><p class="ep-sec-title">OKR · ' + mission.okrs.length + '</p>' + mission.okrs.map((okr) => {
          const percent = typeof okr.progress === "number" ? Math.round(Math.max(0, Math.min(1, okr.progress)) * 100) : undefined;
          return '<div class="ec-kr"><div class="ec-kr-top"><button type="button" class="ec-linkish" data-ec="openEntity" data-target="okr:' + escapeAttr(okr.id) + '">' + escapeHtml(okr.label) + '</button>' + (okr.atRisk ? '<span class="ep-pill warn">At risk</span>' : "") + '</div>' +
            (percent === undefined ? "" : '<div class="ec-bar"><i style="width:' + percent + '%"></i></div><small>' + percent + ' %</small>') + '</div>';
        }).join("") + '</div>';
      }

      function cardDocBody(content) {
        let text = String(content || "");
        if (text.startsWith("---")) {
          const close = text.indexOf(NL + "---", 3);
          if (close >= 0) text = text.slice(close + 4);
        }
        return text.trim();
      }

      // The first section titled like a need, a problem or a context, from the main page.
      function cardNeedHtml(wikiPages) {
        const page = wikiPages.find((candidate) => candidate.content);
        if (!page) return "";
        const lines = cardDocBody(page.content).split(NL);
        const start = lines.findIndex((line) => line.startsWith("#") && /besoin|need|probl|contexte|context|pourquoi|why/i.test(line));
        if (start < 0) return "";
        const level = lines[start].indexOf(" ");
        const body = [];
        for (const line of lines.slice(start + 1)) {
          const hashes = line.startsWith("#") ? line.indexOf(" ") : 0;
          if (hashes > 0 && hashes <= level) break;
          body.push(line);
          if (body.length > 14) break;
        }
        const markdown = body.join(NL).trim();
        if (!markdown) return "";
        return '<div class="ec-sec"><p class="ep-sec-title">' + escapeHtml(lines[start].replace(/^#+ /, "")) + '</p><div class="ec-excerpt ep-doc">' + mdToHtml(markdown) + '</div><button type="button" class="ec-linkish" data-ep-tab="content" data-ref="' + escapeAttr(entityPanelUi.ref || "") + '">Read the whole page →</button></div>';
      }

      // The start of the main page (YAML header and repeated title removed), so
      // the card says what the page says without opening it.
      function cardPageExcerptHtml(ref, ctx, wikiPages) {
        const page = wikiPages.find((candidate) => candidate.content);
        if (!page) return "";
        const lines = cardDocBody(page.content).split(NL);
        if (lines[0] && lines[0].startsWith("# ") && lines[0].slice(2).trim().toLowerCase() === String(ctx.entity.label || "").trim().toLowerCase()) lines.shift();
        const body = [];
        let headings = 0;
        for (const line of lines) {
          if (line.startsWith("#") && body.some((entry) => entry.trim())) { headings += 1; if (headings > 1) break; }
          body.push(line);
          if (body.length > 16) break;
        }
        const markdown = body.join(NL).trim();
        if (!markdown || markdown === String(ctx.entity.description || "").trim()) return "";
        return '<div class="ec-sec"><p class="ep-sec-title">Page excerpt</p><div class="ec-excerpt ep-doc">' + mdToHtml(markdown) + '</div><button type="button" class="ec-linkish" data-ep-tab="content" data-ref="' + escapeAttr(ref) + '">Read the whole page →</button></div>';
      }

      function cardTypeBlocks(ref, ctx, wikiPages, related, used) {
        const kind = ctx.entity.kind;
        let html = "";
        if (kind === "discovery") html += discoveryPanelHtml(ref, ctx, []);
        if (kind === "okr") html += cardKeyResultsHtml(ctx);
        if (kind === "kpi") html += cardKpiHtml(ctx);
        if (kind === "mission") html += cardMissionHtml(ctx);
        if (["problem", "feature", "project", "discovery", "insight", "initiative"].includes(graphViewTypeForType(kind))) html += cardNeedHtml(wikiPages);
        for (const [title, kinds, relations] of CARD_BLOCKS[graphViewTypeForType(kind)] || []) {
          const entries = related.filter((entry) => kinds.includes(graphViewTypeForType(entry.kind)) && (!relations || relations.includes(entry.relation)) && !used.has(entry.kind + ":" + entry.id));
          if (!entries.length) continue;
          entries.forEach((entry) => used.add(entry.kind + ":" + entry.id));
          html += '<div class="ec-sec"><p class="ep-sec-title">' + escapeHtml(title) + ' · ' + entries.length + '</p>' + cardChips(entries, 10) + '</div>';
        }
        return html;
      }

      function cardSynthesisHtml(ref, ctx, wikiPages) {
        const related = cardRelated(ctx);
        const used = new Set();
        let html = cardTypeBlocks(ref, ctx, wikiPages, related, used);
        if (!html.includes('class="ec-excerpt') && ctx.entity.kind !== "discovery") html += cardPageExcerptHtml(ref, ctx, wikiPages);
        const groups = new Map();
        for (const entry of related) {
          if (used.has(entry.kind + ":" + entry.id)) continue;
          const label = cardRelationLabel(entry);
          if (!groups.has(label)) groups.set(label, []);
          if (!groups.get(label).some((other) => other.kind === entry.kind && other.id === entry.id)) groups.get(label).push(entry);
        }
        if (groups.size) {
          const sorted = [...groups].sort((a, b) => b[1].length - a[1].length).slice(0, 6);
          html += '<div class="ec-sec"><p class="ep-sec-title">Related to</p>' + sorted.map(([label, entries]) => '<div class="ec-rel"><span>' + escapeHtml(label) + '</span>' + cardChips(entries) + '</div>').join("") +
            (groups.size > 6 ? '<button type="button" class="ec-linkish" data-ep-tab="relations" data-ref="' + escapeAttr(ref) + '">See all links →</button>' : "") + '</div>';
        }
        const tasks = (Array.isArray(ctx.tasks) ? ctx.tasks : []).filter((task) => task.status !== "done");
        if (tasks.length) {
          html += '<div class="ec-sec"><p class="ep-sec-title">To do · ' + tasks.length + '</p>' + tasks.slice(0, 3).map((task) =>
            '<div class="ec-row"><span class="ec-row-icon">○</span><div><strong>' + escapeHtml(task.title || "") + '</strong><small>' + escapeHtml([taskStatusLabel(task.status), task.priority && task.priority !== "medium" ? ({ critical: "Critical", high: "High", low: "Low" }[task.priority] || task.priority) : "", task.deadline ? cardDate(task.deadline) : ""].filter(Boolean).join(" · ")) + '</small></div></div>').join("") +
            (tasks.length > 3 ? '<p class="ec-note">+ ' + (tasks.length - 3) + ' more open tasks</p>' : "") + '</div>';
        }
        const attention = [...(Array.isArray(ctx.risks) ? ctx.risks : []).map((item) => ["▲", "Risque", item]), ...(Array.isArray(ctx.questions) ? ctx.questions : []).map((item) => ["?", "Question", item])];
        if (attention.length) {
          html += '<div class="ec-sec"><p class="ep-sec-title">Points of attention · ' + attention.length + '</p>' + attention.slice(0, 4).map(([icon, label, item]) =>
            '<div class="ec-row"><span class="ec-row-icon' + (icon === "▲" ? " risk" : "") + '">' + icon + '</span><div><strong>' + escapeHtml(item.title || "") + '</strong><small>' + escapeHtml(label + (item.createdAt ? " · " + cardDate(item.createdAt) : "")) + '</small></div></div>').join("") + '</div>';
        }
        const decisions = Array.isArray(ctx.decisions) ? ctx.decisions : [];
        if (decisions.length) {
          html += '<div class="ec-sec"><p class="ep-sec-title">Latest decisions</p>' + decisions.slice(0, 2).map((item) =>
            '<div class="ec-row"><span class="ec-row-icon">◆</span><div><strong>' + escapeHtml(item.title || "") + '</strong><small>' + escapeHtml(cardDate(item.createdAt)) + '</small></div></div>').join("") + '</div>';
        }
        return html || '<div class="ec-sec"><p class="ec-note">Nothing else yet. Add a note or a capture to enrich this card.</p></div>';
      }

      function cardActivityHtml(ref, ctx) {
        const observations = Array.isArray(ctx.observations) ? ctx.observations : [];
        const captures = Array.isArray(ctx.captures) ? ctx.captures : [];
        let html = "";
        if (observations.length) {
          html += '<div class="ec-sec"><p class="ep-sec-title">Observations · ' + observations.length + '</p>' + observations.slice(0, 8).map((observation) =>
            '<div class="ep-capture"><b>' + escapeHtml(observation.title) + '</b><span>' + escapeHtml([observation.validationStatus, observation.sourceTitle || observation.sourceId].filter(Boolean).join(" · ")) + '</span>' + (observation.excerpt ? '<blockquote>“' + escapeHtml(String(observation.excerpt).slice(0, 280)) + '”</blockquote>' : "") + '</div>').join("") + '</div>';
        }
        if (captures.length) {
          html += '<div class="ec-sec"><p class="ep-sec-title">Captures · ' + captures.length + '</p>' + captures.slice(0, 8).map((capture) =>
            '<div class="ep-capture"><b>' + escapeHtml(capture.title) + '</b><span>' + escapeHtml([capture.contentType, cardDate(capture.createdAt)].filter(Boolean).join(" · ")) + '</span>' + (capture.path ? '<button type="button" class="ec-linkish" data-ec="openCapture" data-path="' + escapeAttr(capture.path) + '">Open ↗</button>' : "") + '</div>').join("") + '</div>';
        }
        return html || '<div class="ec-sec"><p class="ec-note">No observation or capture attached.</p></div>';
      }

      // The same four statuses as the Tasks page; a proposed task is still to validate.
      const TASK_STATUS_FR = { open: "To do", ready: "To do", in_progress: "In progress", pending: "To do", candidate: "To validate", blocked: "Waiting", done: "Done" };
      const taskStatusLabel = (status) => TASK_STATUS_FR[status] || String(status || "");
      function setMemoryLayoutGraph() { memoryExplorer?.setLayout?.("graph"); }

      /** Opens another entity's card from a card (related chips, OKR lists). */
      function openEntityCard(ref) {
        if (!ref || !ref.includes(":")) return;
        const kind = ref.split(":")[0], id = ref.split(":").slice(1).join(":");
        const node = (state.graph?.nodes || []).find((candidate) => entityRefForNode(candidate) === ref)
          || { id: "entity:" + ref, type: kind, label: cardEntityLabel(kind, id), status: "active", meta: { kind, entityId: id } };
        selectNode(node, { restore: true });
      }

      function entityPanelReadHtml(ref, ctx, wikiPages) {
        const ui = entityPanelUi;
        const entity = ctx.entity;
        const primaryWikiPage = wikiPages.find((page) => page.absolutePath);
        const s = ctx.summary || {};
        const status = entity.status || "";
        const statusClass = status === "active" ? "ok" : status === "candidate" ? "warn" : "dim";
        const description = String(entity.description || (entity.kind === "okr" ? cardOkrSummary(ctx)?.objective : "") || "");
        const relations = Array.isArray(ctx.relations) ? ctx.relations : [];
        const activityCount = (s.observations || 0) + (s.captures || 0);
        const long = description.length > 600;
        let html = '<div class="ep ec-card">';
        html += '<div class="ec-head">' +
          '<div class="ec-top"><span class="ep-kind"><i class="ep-dot" style="background:' + escapeAttr(entityKindColor(entity.kind)) + '"></i>' + escapeHtml(cardKindLabel(entity.kind)) + '</span>' +
          (status ? '<span class="ep-pill ' + statusClass + '"><i></i>' + escapeHtml(CARD_STATUS_LABELS[status] || status) + '</span>' : "") + '<span class="ec-grow"></span>' +
          '<button type="button" class="ec-icon" data-ec="edit" data-ref="' + escapeAttr(ref) + '" title="Edit" aria-label="Edit">✎</button>' +
          '<button type="button" class="ec-icon" data-ec="focus" data-ref="' + escapeAttr(ref) + '" title="Show in the graph" aria-label="Show in the graph">◎</button>' +
          '<button type="button" class="ec-icon" data-ec="perimeter" data-ref="' + escapeAttr(ref) + '" title="Show the perimeter in the graph" aria-label="Show the perimeter">⊙</button>' +
          (primaryWikiPage ? '<button type="button" class="ec-icon" data-ec="openWikiPage" data-path="' + escapeAttr(primaryWikiPage.absolutePath) + '" title="Open the Markdown page" aria-label="Open the Markdown page">↗</button>' : "") +
          '<details class="ec-more-menu"><summary class="ec-icon" title="More actions" aria-label="More actions">⋯</summary><div class="ec-menu">' +
          '<button type="button" class="ec-menu-item" data-ec="workspace" data-ref="' + escapeAttr(ref) + '">Workspace</button>' +
          '<button type="button" class="ec-menu-item" data-ec="note" data-ref="' + escapeAttr(ref) + '">Add a note</button>' +
          '<button type="button" class="ec-menu-item" data-ec="capture" data-ref="' + escapeAttr(ref) + '">Add a capture</button></div></details></div>' +
          '<h3 class="ec-title">' + escapeHtml(entity.label || entity.id) + '</h3>' +
          (description ? '<p class="ec-lead' + (long && !ui.descExpanded ? " clamped" : "") + '">' + escapeHtml(description) + '</p>' + (long ? '<button type="button" class="ec-linkish" data-ec="toggleDesc" data-ref="' + escapeAttr(ref) + '">' + (ui.descExpanded ? "Show less" : "Show more") + '</button>' : "") : "") +
          '<div class="ec-facts">' + cardFacts(ctx).map((fact) => '<span class="ec-fact">' + escapeHtml(fact) + '</span>').join("") + '</div>' +
          '</div>';
        const tabs = [["synthesis", "Summary"], ["relations", "Links", relations.length], ["activity", "Activity", activityCount]];
        if (wikiPages.length) tabs.push(["content", "Document", wikiPages.length > 1 ? wikiPages.length : undefined]);
        html += '<div class="ep-tabs ec-tabs" role="tablist">' + tabs.map((tab) =>
          '<button class="ep-tab' + (ui.tab === tab[0] ? " active" : "") + '" role="tab" aria-selected="' + (ui.tab === tab[0]) + '" data-ep-tab="' + escapeAttr(tab[0]) + '" data-ref="' + escapeAttr(ref) + '">' + escapeHtml(tab[1]) +
          (tab[2] ? '<span class="ep-count">' + escapeHtml(String(tab[2])) + '</span>' : "") + '</button>').join("") + '</div>';
        html += '<div class="ec-body">';
        if (ui.tab === "content") html += entityPanelContentHtml(ref, wikiPages);
        else if (ui.tab === "relations") html += entityPanelRelationsHtml(ref, relations);
        else if (ui.tab === "activity") html += cardActivityHtml(ref, ctx);
        else html += cardSynthesisHtml(ref, ctx, wikiPages);
        html += '</div>';
        html += '<div class="ec-foot"><span>' + (s.relatedEntities || 0) + ' links</span><span>' + (s.observations || 0) + ' observations</span><span>' + (s.captures || 0) + ' captures</span>' + (s.tasks ? '<span>' + s.tasks + ' tasks</span>' : "") + '</div>';
        html += '</div>';
        return html;
      }

      function entityPanelOverviewHtml(ref, ctx) {
        let html = "";
        const owners = Array.isArray(ctx.entity.ownerIds) ? ctx.entity.ownerIds : [];
        const contributors = Array.isArray(ctx.entity.contributorIds) ? ctx.entity.contributorIds : [];
        const observations = Array.isArray(ctx.observations) ? ctx.observations : [];
        const captures = Array.isArray(ctx.captures) ? ctx.captures : [];
        const related = Array.isArray(ctx.relatedEntities) ? ctx.relatedEntities : [];
        if (observations.length) {
          html += '<div class="ep-sec"><p class="ep-sec-title">Sourced observations</p>' + observations.slice(0, 4).map((observation) =>
            '<div class="ep-capture"><b>' + escapeHtml(observation.title) + '</b><span>' + escapeHtml(observation.validationStatus + " · " + observation.evidenceStatus + " · " + (observation.sourceTitle || observation.sourceId) + (observation.sourceRevision ? " @" + observation.sourceRevision : "")) + '</span><blockquote>“' + escapeHtml(observation.excerpt) + '”</blockquote></div>'
          ).join("") + (observations.length > 4 ? '<p class="summary" style="margin:4px 0 0">+ ' + (observations.length - 4) + ' more observation(s) in the entity workspace.</p>' : '') + '</div>';
        }
        if (captures.length) {
          html += '<div class="ep-sec"><p class="ep-sec-title">Latest captures</p>' + captures.slice(0, 3).map((capture) =>
            '<div class="ep-capture"><b>' + escapeHtml(capture.title) + '</b><span>' + escapeHtml(capture.contentType + " · " + capture.ingestionStatus + (capture.createdAt ? " · " + String(capture.createdAt).slice(0, 10) : "")) + '</span></div>'
          ).join("") + '</div>';
        }
        if (related.length) {
          const chips = related.slice(0, 8).map((entry) =>
            '<span class="ep-chip" title="' + escapeAttr(entry.relation + " · " + entry.direction) + '"><i class="ep-dot" style="background:' + escapeAttr(entityKindColor(entry.kind)) + '"></i><span>' + escapeHtml(entry.label || entry.id) + '</span></span>'
          ).join("");
          const more = related.length > 8 ? '<span class="ep-chip"><span>+ ' + (related.length - 8) + ' more</span></span>' : "";
          html += '<div class="ep-sec"><p class="ep-sec-title">Related entities</p><div class="ep-chips">' + chips + more + '</div></div>';
        }
        if (owners.length || contributors.length) {
          html += '<div class="ep-sec"><p class="ep-sec-title">Ownership</p><p class="summary" style="margin:0">' +
            (owners.length ? "Owners: " + escapeHtml(owners.join(", ")) : "") +
            (owners.length && contributors.length ? "<br>" : "") +
            (contributors.length ? "Contributors: " + escapeHtml(contributors.join(", ")) : "") + '</p></div>';
        }
        if (!html) {
          html = '<div class="ep-sec"><p class="summary" style="margin:0">No sourced observations, captures or related entities yet. Use Capture to attach knowledge to this entity.</p></div>';
        }
        return html;
      }

      function discoveryPanelHtml(ref, ctx, wikiPages) {
        const discovery = ctx.discovery || {};
        const lifecycle = discovery.lifecycle || { phase: "framing" };
        const observations = Array.isArray(ctx.observations) ? ctx.observations : [];
        const decisions = Array.isArray(ctx.decisions) ? ctx.decisions : [];
        const questions = Array.isArray(ctx.questions) ? ctx.questions : [];
        const risks = Array.isArray(ctx.risks) ? ctx.risks : [];
        const sources = Array.isArray(ctx.sources) ? ctx.sources : [];
        const tasks = Array.isArray(ctx.tasks) ? ctx.tasks : [];
        let html = '<div class="ep-sec"><p class="ep-sec-title">Research lifecycle</p><div class="ep-discovery-lifecycle">' +
          discoveryFieldHtml("Phase", lifecycle.phase || "framing") +
          discoveryFieldHtml("Outcome", lifecycle.outcome || "Pending") +
          discoveryFieldHtml("Started", lifecycle.startedAt ? String(lifecycle.startedAt).slice(0, 10) : "—") +
          discoveryFieldHtml("Target / concluded", lifecycle.concludedAt ? String(lifecycle.concludedAt).slice(0, 10) : lifecycle.targetEndAt ? String(lifecycle.targetEndAt).slice(0, 10) : "—") +
          '</div>';
        if (Array.isArray(lifecycle.conclusionCriteria) && lifecycle.conclusionCriteria.length) {
          html += '<p class="ep-sec-title" style="margin-top:10px">Conclusion criteria</p><ul class="ep-discovery-criteria">' + lifecycle.conclusionCriteria.map((criterion) => '<li>' + escapeHtml(criterion) + '</li>').join("") + '</ul>';
        }
        html += '</div>';

        if (wikiPages.length) {
          html += '<div class="ep-sec"><p class="ep-sec-title">Curated discovery synthesis</p>' + wikiPages.map((page) => {
            const key = page.relativePath;
            const expanded = Boolean(entityPanelUi.expandedDocs[key]);
            const long = String(page.content || "").length > 700;
            return '<div class="ep-doc-page"><div class="ep-doc-meta"><span>' + escapeHtml(key) + '</span>' +
              (page.absolutePath ? '<button class="ep-linkish" data-ec="openWikiPage" data-path="' + escapeAttr(page.absolutePath) + '">Open ↗</button>' : "") + '</div>' +
              '<div class="ep-doc-wrap' + (long && !expanded ? " clamped" : "") + '"><div class="ep-doc">' + mdToHtml(page.content) + '</div></div>' +
              (long ? '<button class="ep-linkish" data-ec="toggleDoc" data-doc="' + escapeAttr(key) + '" data-ref="' + escapeAttr(ref) + '">' + (expanded ? "Collapse" : "Show all") + '</button>' : "") + '</div>';
          }).join("") + '</div>';
        }

        html += discoveryEntitiesSectionHtml("Products", discovery.products);
        html += discoveryEntitiesSectionHtml("Projects", discovery.projects);
        html += discoveryEntitiesSectionHtml("Insights", discovery.insights);
        html += discoveryEntitiesSectionHtml("Work items", discovery.workItems);
        html += discoveryEntitiesSectionHtml("Participants & contributors", discovery.people);
        if ((ctx.entity.ownerIds || []).length || (ctx.entity.contributorIds || []).length) {
          html += '<div class="ep-sec"><p class="ep-sec-title">Ownership</p><p class="summary" style="margin:0">' +
            ((ctx.entity.ownerIds || []).length ? "Owners: " + escapeHtml(ctx.entity.ownerIds.join(", ")) : "") +
            ((ctx.entity.ownerIds || []).length && (ctx.entity.contributorIds || []).length ? "<br>" : "") +
            ((ctx.entity.contributorIds || []).length ? "Contributors: " + escapeHtml(ctx.entity.contributorIds.join(", ")) : "") + '</p></div>';
        }
        html += discoveryCapturesSectionHtml("User interviews", discovery.interviews);
        html += discoveryCapturesSectionHtml("Other research sources", discovery.evidence);
        html += discoverySourcesSectionHtml("Indexed sources", sources);
        html += discoveryObservationsSectionHtml("Sourced observations", observations);
        html += discoveryCapturesSectionHtml("Decisions", decisions);
        html += discoveryCapturesSectionHtml("Open questions", questions);
        html += discoveryCapturesSectionHtml("Risks", risks);
        html += discoveryTasksSectionHtml("Next steps & tasks", tasks);
        if (!wikiPages.length && !observations.length && !(discovery.interviews || []).length && !(discovery.evidence || []).length) {
          html += '<div class="ep-sec"><p class="summary" style="margin:0">This discovery has no curated synthesis or research evidence yet. Capture an interview, research note or document to start building it.</p></div>';
        }
        return html;
      }

      function discoveryFieldHtml(label, value) {
        return '<div class="ep-discovery-field"><span>' + escapeHtml(label) + '</span><b>' + escapeHtml(String(value || "—").replace(/_/g, " ")) + '</b></div>';
      }

      function discoveryEntitiesSectionHtml(title, entries) {
        if (!Array.isArray(entries) || !entries.length) return "";
        return '<div class="ep-sec"><p class="ep-sec-title">' + escapeHtml(title) + '</p><div class="ep-chips">' + entries.map((entry) =>
          '<span class="ep-chip" title="' + escapeAttr((entry.relation || "related") + " · " + (entry.direction || "unknown")) + '"><i class="ep-dot" style="background:' + escapeAttr(entityKindColor(entry.kind)) + '"></i><span>' + escapeHtml(entry.label || entry.id) + '</span></span>'
        ).join("") + '</div></div>';
      }

      function discoveryCapturesSectionHtml(title, captures) {
        if (!Array.isArray(captures) || !captures.length) return "";
        return '<div class="ep-sec"><p class="ep-sec-title">' + escapeHtml(title) + '</p>' + captures.map((capture) =>
          '<div class="ep-capture"><div class="ep-sec-head" style="margin:0"><b>' + escapeHtml(capture.title) + '</b>' +
          (capture.path ? '<button class="ep-linkish" data-ec="openCapture" data-path="' + escapeAttr(capture.path) + '">Open ↗</button>' : "") + '</div>' +
          '<span>' + escapeHtml(capture.contentType + " · " + capture.ingestionStatus + (capture.createdAt ? " · " + String(capture.createdAt).slice(0, 10) : "")) + '</span>' +
          (capture.curationSummary ? '<blockquote>' + escapeHtml(capture.curationSummary) + '</blockquote>' : "") + '</div>'
        ).join("") + '</div>';
      }

      function discoveryObservationsSectionHtml(title, observations) {
        if (!Array.isArray(observations) || !observations.length) return "";
        return '<div class="ep-sec"><p class="ep-sec-title">' + escapeHtml(title) + '</p>' + observations.map((observation) =>
          '<div class="ep-capture"><b>' + escapeHtml(observation.title) + '</b><span>' + escapeHtml(observation.kind + " · " + observation.validationStatus + " · " + observation.evidenceStatus) + '</span>' +
          (observation.body ? '<p class="summary" style="margin:6px 0 0">' + escapeHtml(observation.body) + '</p>' : "") +
          (observation.excerpt ? '<blockquote>“' + escapeHtml(observation.excerpt) + '”</blockquote>' : "") + '</div>'
        ).join("") + '</div>';
      }

      function discoverySourcesSectionHtml(title, sources) {
        if (!Array.isArray(sources) || !sources.length) return "";
        return '<div class="ep-sec"><p class="ep-sec-title">' + escapeHtml(title) + '</p>' + sources.map((source) =>
          '<div class="ep-capture"><div class="ep-sec-head" style="margin:0"><b>' + escapeHtml(source.title || source.id) + '</b>' +
          (source.rawPath ? '<button class="ep-linkish" data-ec="openCapture" data-path="' + escapeAttr(source.rawPath) + '">Open ↗</button>' : "") + '</div>' +
          '<span>' + escapeHtml((source.sourceType || "source") + " · " + (source.status || "unknown") + (source.chunkCount != null ? " · " + source.chunkCount + " chunks" : "")) + '</span></div>'
        ).join("") + '</div>';
      }

      function discoveryTasksSectionHtml(title, tasks) {
        if (!Array.isArray(tasks) || !tasks.length) return "";
        return '<div class="ep-sec"><p class="ep-sec-title">' + escapeHtml(title) + '</p>' + tasks.map((task) =>
          '<div class="ep-capture"><b>' + escapeHtml(task.title) + '</b><span>' + escapeHtml((task.status || "unknown") + (task.priority ? " · " + task.priority : "") + (task.deadline ? " · due " + String(task.deadline).slice(0, 10) : "")) + '</span>' +
          (task.body ? '<p class="summary" style="margin:6px 0 0">' + escapeHtml(task.body) + '</p>' : "") + '</div>'
        ).join("") + '</div>';
      }

      function entityPanelContentHtml(ref, wikiPages) {
        const ui = entityPanelUi;
        return '<div class="ep-sec">' + wikiPages.map((page) => {
          const key = page.relativePath;
          const expanded = Boolean(ui.expandedDocs[key]);
          const long = String(page.content || "").length > 700;
          return '<div class="ep-doc-page">' +
            '<div class="ep-doc-meta"><span>' + escapeHtml(key + (page.updatedAt ? " · " + String(page.updatedAt).slice(0, 10) : "")) + '</span>' +
            (page.absolutePath ? '<button class="ep-linkish" data-ec="openWikiPage" data-path="' + escapeAttr(page.absolutePath) + '" title="Open the Markdown file in the editor">Open ↗</button>' : "") +
            '</div>' +
            '<div class="ep-doc-wrap' + (long && !expanded ? " clamped" : "") + '"><div class="ep-doc">' + mdToHtml(cardDocBody(page.content)) + '</div></div>' +
            (long ? '<button class="ep-linkish" data-ec="toggleDoc" data-doc="' + escapeAttr(key) + '" data-ref="' + escapeAttr(ref) + '">' + (expanded ? "Collapse" : "Show all") + '</button>' : "") +
            (page.truncated ? '<p class="summary" style="margin:4px 0 0">Content truncated — open the file for the full page.</p>' : "") +
            '</div>';
        }).join("") + '</div>';
      }

      // Links tab (prototypes/ui-proposals.html, screen 4): links grouped by
      // meaning, and a composer that reads as the sentence it creates:
      // "this entity · link · other entity", ⇄ to swap the direction.
      const LINK_VERBS = { part_of: "is part of", contains: "contains", owns: "owns", owned_by: "is owned by", scoped_to: "is attached to", depends_on: "depends on", related_to: "is related to", contributor_to: "is a member of", manager: "manages", contact_for: "is the contact for", requested_by: "is requested by", reported_by: "is reported by", informs: "informs", informs_mission: "informs the mission", contributes_to: "contributes to", drives: "drives", supports: "supports", blocks: "blocks", impacts: "impacts", implements: "implements", owner: "is responsible for", expert_on: "is an expert on", stakeholder_of: "is a stakeholder of", decision_maker_for: "decides for", reviewer: "reviews", has_okr: "has the OKR", has_repository: "has the repository", measured_by: "is measured by", validates: "validates", supersedes: "supersedes", applies_practice: "applies", tracks_progress_for: "tracks", discussed_in: "is discussed in", development_area: "has the development area", subject: "has the subject" };
      const linkVerb = (type) => LINK_VERBS[type] || String(type || "").replace(/_/g, " ");
      const LINK_WORK_KINDS = ["project", "problem", "feature", "initiative", "discovery"];

      /** Usual links between two kinds, from this entity's point of view: [label, predicate, this entity is the source]. */
      function usualLinks(selfKind, targetKind) {
        const links = [];
        const add = (label, type, out) => { if (!links.some((link) => link[1] === type && link[2] === out)) links.push([label, type, out]); };
        if (["domain", "subdomain"].includes(selfKind) && ["subdomain", "team", "product"].includes(targetKind)) add("contains", "contains", true);
        if (["domain", "subdomain"].includes(targetKind)) add("is part of", "part_of", true);
        if (["person", "team"].includes(targetKind) && ["problem", "feature"].includes(selfKind)) add("asked by", "requested_by", true);
        if (["person", "team"].includes(selfKind) && ["problem", "feature"].includes(targetKind)) add("asked for", "requested_by", false);
        if (targetKind === "person") {
          if (selfKind === "team") { add("has the member", "contributor_to", false); add("has the manager", "manager", false); }
          if (selfKind === "insight") add("reported by", "reported_by", true);
          add("has the owner", "owner", false); add("has the contact", "contact_for", false);
        }
        if (selfKind === "person") {
          if (targetKind === "team") { add("member of", "contributor_to", true); add("manages", "manager", true); }
          add("responsible for", "owner", true); add("contributes to", "contributor_to", true); add("expert on", "expert_on", true);
        }
        if (targetKind === "team" && ["product", "repository", ...LINK_WORK_KINDS].includes(selfKind)) add("owned by", "owns", false);
        if (selfKind === "team" && ["product", "repository", ...LINK_WORK_KINDS].includes(targetKind)) add("owns", "owns", true);
        if (targetKind === "product" && selfKind === "repository") add("is part of", "part_of", true);
        if (selfKind === "product" && targetKind === "repository") add("contains", "contains", true);
        if (LINK_WORK_KINDS.includes(selfKind) && ["product", "team", "project", "initiative"].includes(targetKind)) add("attached to", "scoped_to", true);
        if (selfKind === "mission" && targetKind === "okr") add("has the OKR", "has_okr", true);
        if (selfKind === "okr" && targetKind === "mission") add("OKR of", "has_okr", false);
        if (targetKind === "kpi") add("measured by", "measured_by", true);
        if (["okr", "mission", "initiative"].includes(targetKind)) add("contributes to", "contributes_to", true);
        if (targetKind === "practice") add("applies", "applies_practice", true);
        if (targetKind === "insight") add("informed by", "informs", false);
        if (selfKind === "insight") add("informs", "informs", true);
        add("depends on", "depends_on", true);
        add("related to", "related_to", true);
        return links.slice(0, 5);
      }

      function linkCandidates(ref, ctx) {
        const entities = new Map();
        for (const entity of state.entities || []) entities.set(entity.kind + ":" + entity.id, { ref: entity.kind + ":" + entity.id, kind: entity.kind, label: entity.label || entity.id, parentId: entity.parentId });
        for (const node of state.graph?.nodes || []) { const nodeRef = entityRefForNode(node); if (nodeRef && !entities.has(nodeRef)) entities.set(nodeRef, { ref: nodeRef, kind: nodeRef.split(":")[0], label: node.label || nodeRef, parentId: node.meta?.parentId }); }
        entities.delete(ref);
        const self = entities.get(ref) || (state.entities || []).find((entity) => entity.kind + ":" + entity.id === ref) || {};
        const linked = new Set((Array.isArray(ctx?.relations) ? ctx.relations : []).flatMap((relation) => [relation.sourceKind + ":" + relation.sourceId, relation.targetKind + ":" + relation.targetId]));
        const cited = new Set((Array.isArray(ctx?.relatedEntities) ? ctx.relatedEntities : []).filter((entry) => entry.direction === "capture").map((entry) => entry.kind + ":" + entry.id));
        const recent = Object.keys(entityContextCache).slice(-8);
        const selfId = ref.split(":").slice(1).join(":");
        const parentOf = (entity) => { const parent = entity.parentId && [...entities.values()].find((candidate) => candidate.ref.split(":").slice(1).join(":") === entity.parentId); return parent ? parent.label : ""; };
        return [...entities.values()].map((entity) => ({
          ...entity,
          parent: parentOf(entity),
          linked: linked.has(entity.ref),
          why: linked.has(entity.ref) ? "already linked" : cited.has(entity.ref) ? "cited in a capture" : entity.parentId && (entity.parentId === self.parentId || entity.parentId === selfId) ? "same parent" : recent.includes(entity.ref) ? "viewed recently" : ""
        }));
      }

      function linkComposerHtml(ref, ctx) {
        const link = entityPanelUi.link || (entityPanelUi.link = { query: "", kind: "", target: "", type: "", out: true, noteOpen: false, relOpen: false });
        const selfKind = ref.split(":")[0];
        const selfLabel = ctx?.entity?.label || ref;
        const candidates = linkCandidates(ref, ctx);
        const target = link.target ? candidates.find((entry) => entry.ref === link.target) || { ref: link.target, kind: link.target.split(":")[0], label: link.target } : null;
        const chip = (entry) => '<i class="ep-dot" style="background:' + escapeAttr(entityKindColor(entry.kind)) + '"></i><span>' + escapeHtml(entry.label) + '</span>';
        const usual = target ? usualLinks(selfKind, target.kind) : [];
        const relLabel = link.type ? (usual.find((entry) => entry[1] === link.type && entry[2] === link.out) || [])[0] || (link.out ? linkVerb(link.type) : linkVerb(link.type) + " (inverse)") : "";
        const allLinksHtml = '<div class="lk-relall">' + RELATION_TYPE_GROUPS.map(([group, types]) => '<div class="lk-relgroup"><span>' + escapeHtml({ Structure: "Structure", Work: "Work", People: "People", "Practice & mission": "Practice & mission" }[group] || group) + '</span><div class="lk-relchips">' + types.map((type) => '<button type="button" class="lk-relchip' + (link.type === type ? " on" : "") + '" data-lk-type="' + escapeAttr(type) + '" data-lk-out="true">' + escapeHtml(linkVerb(type)) + '</button>').join("") + '</div></div>').join("") + '</div>';
        let html = '<div class="lk-composer" data-detail-transient>' +
          '<div class="lk-head"><strong>Add a link</strong><button type="button" class="ec-icon" data-ec="toggleComposer" data-ref="' + escapeAttr(ref) + '" title="Cancel" aria-label="Cancel">✕</button></div>' +
          '<div class="lk-sentence" aria-label="Link to create">' +
            '<span class="lk-ent lk-self">' + chip({ kind: selfKind, label: selfLabel }) + '</span>' +
            '<button type="button" class="lk-rel' + (link.type ? " set" : "") + '" data-lk="rel" aria-expanded="' + Boolean(link.relOpen || (target && !link.type)) + '">' + escapeHtml(link.type ? relLabel : "choose a link") + ' ▾</button>' +
            '<button type="button" class="lk-ent lk-target' + (target ? "" : " empty") + '" data-lk="target">' + (target ? chip(target) : "choose an entity ▾") + '</button>' +
            '<button type="button" class="ec-icon lk-swap" data-lk="swap" title="Reverse the direction" aria-label="Reverse the direction"' + (link.type ? "" : " disabled") + '>⇄</button>' +
          '</div>';
        if (!target && link.relOpen) {
          html += '<div class="lk-relpicker"><p class="ep-sec-title">Link type</p>' + allLinksHtml + '<p class="ec-note">Then choose the entity to link; the usual links between the two types are proposed.</p></div>';
        }
        if (!target) {
          const query = normalizeFilterText(link.query.trim());
          const kinds = [...new Set(candidates.map((entry) => entry.kind))].sort((a, b) => cardKindLabel(a).localeCompare(cardKindLabel(b), "fr"));
          let list = candidates.filter((entry) => (!link.kind || entry.kind === link.kind) && (!query || normalizeFilterText(entry.label).includes(query) || normalizeFilterText(entry.parent).includes(query)));
          const suggesting = !query && !link.kind;
          const suggested = suggesting ? list.filter((entry) => entry.why && !entry.linked) : [];
          if (suggested.length) list = suggested;
          list.sort((a, b) => (normalizeFilterText(a.label).indexOf(query) - normalizeFilterText(b.label).indexOf(query)) || a.label.localeCompare(b.label, "fr"));
          html += '<div class="lk-picker">' +
            '<input class="control" type="search" id="lkSearch" data-lk="search" placeholder="Search a team, a product, a person…" value="' + escapeAttr(link.query) + '" autocomplete="off" aria-label="Search an entity">' +
            '<div class="lk-kinds">' + ['<button type="button" class="lk-kind' + (!link.kind ? " on" : "") + '" data-lk-kind="">All</button>'].concat(kinds.map((kind) => '<button type="button" class="lk-kind' + (link.kind === kind ? " on" : "") + '" data-lk-kind="' + escapeAttr(kind) + '"><i class="ep-dot" style="background:' + escapeAttr(entityKindColor(kind)) + '"></i>' + escapeHtml(cardKindLabel(kind)) + '</button>')).join("") + '</div>' +
            '<p class="ep-sec-title">' + (suggested.length ? "Suggestions" : list.length + (list.length > 1 ? " entities" : " entity")) + '</p>' +
            '<div class="lk-results">' + (list.slice(0, 40).map((entry) => '<button type="button" class="lk-result" data-lk-pick="' + escapeAttr(entry.ref) + '"><i class="ep-dot" style="background:' + escapeAttr(entityKindColor(entry.kind)) + '"></i><span class="lk-result-main"><strong>' + highlightFilterText(entry.label, query) + '</strong><small>' + escapeHtml(cardKindLabel(entry.kind) + (entry.parent ? " · " + entry.parent : "")) + '</small></span>' + (entry.why ? '<span class="lk-why">' + escapeHtml(entry.why) + '</span>' : "") + '</button>').join("") ||
              '<p class="ec-note">No entity matches.</p>') +
            (list.length > 40 ? '<p class="ec-note">… ' + (list.length - 40) + ' more: refine the search</p>' : "") + '</div></div>';
        } else if (!link.type || link.relOpen) {
          html += '<div class="lk-relpicker"><p class="ep-sec-title">Usual links with ' + escapeHtml("a " + cardKindLabel(target.kind).toLowerCase()) + '</p><div class="lk-relchips">' +
            usual.map(([label, type, out]) => '<button type="button" class="lk-relchip' + (link.type === type && link.out === out ? " on" : "") + '" data-lk-type="' + escapeAttr(type) + '" data-lk-out="' + out + '">' + escapeHtml(label) + '</button>').join("") + '</div>' +
            '<details class="lk-more"' + (link.type && !usual.some((entry) => entry[1] === link.type) ? " open" : "") + '><summary>Other link type</summary>' + allLinksHtml + '</details></div>';
        }
        if (target && link.type) {
          const source = link.out ? ref : target.ref, destination = link.out ? target.ref : ref;
          const sourceLabel = link.out ? selfLabel : target.label, destinationLabel = link.out ? target.label : selfLabel;
          const existing = (Array.isArray(ctx?.relations) ? ctx.relations : []).find((relation) => {
            const from = relation.sourceKind + ":" + relation.sourceId, to = relation.targetKind + ":" + relation.targetId;
            return relation.relationType === link.type && ((from === source && to === destination) || (from === destination && to === source));
          });
          html += '<div class="lk-recap' + (existing ? " warn" : "") + '"><span>' + (existing ? "⚠ This link already exists: " : "✓ ") + '<strong>' + escapeHtml(sourceLabel) + '</strong> <em>' + escapeHtml(linkVerb(link.type)) + '</em> <strong>' + escapeHtml(destinationLabel) + '</strong></span><small>' + escapeHtml(link.type) + '</small></div>' +
            (link.noteOpen ? '<textarea id="ecLinkDescription" class="control" rows="2" maxlength="1000" placeholder="Why this link? e.g. “team member since 2025”">' + escapeHtml(link.note || "") + '</textarea>' : '<button type="button" class="ec-linkish" data-lk="note">＋ Add a reason (optional)</button>') +
            '<div class="lk-actions"><button type="button" class="action" data-ec="toggleComposer" data-ref="' + escapeAttr(ref) + '">Cancel</button><button type="button" class="action" data-ec="createRelation" data-more="1" data-ref="' + escapeAttr(ref) + '"' + (existing ? " disabled" : "") + '>Create and add another</button><button type="button" class="action primary" data-ec="createRelation" data-ref="' + escapeAttr(ref) + '"' + (existing ? " disabled" : "") + '>Create the link</button></div>';
        }
        return html + '</div>';
      }

      function entityPanelRelationsHtml(ref, relations) {
        const ui = entityPanelUi;
        const ctx = entityContextCache[ref];
        const groups = new Map();
        for (const relation of relations) {
          const source = relation.sourceKind + ":" + relation.sourceId;
          const outgoing = source === ref;
          const label = cardRelationLabel({ relation: relation.relationType, direction: outgoing ? "outgoing" : "incoming" });
          if (!groups.has(label)) groups.set(label, []);
          groups.get(label).push({ relation, outgoing, other: outgoing ? relation.targetKind + ":" + relation.targetId : source });
        }
        const ordered = [...groups.entries()].sort((left, right) => right[1].length - left[1].length || left[0].localeCompare(right[0], "fr"));
        let html = '<div class="ec-sec">' + (ui.composerOpen ? linkComposerHtml(ref, ctx) : "") +
          '<div class="lk-listhead"><p class="ep-sec-title">Links · ' + relations.length + '</p>' + (ui.composerOpen ? "" : '<button type="button" class="action" data-ec="toggleComposer" data-ref="' + escapeAttr(ref) + '">＋ Add a link</button>') + '</div>';
        if (!ordered.length) html += '<p class="ec-note">No link yet.</p>';
        html += ordered.map(([label, rows]) => '<div class="ec-rel"><span>' + escapeHtml(label) + (rows.length > 1 ? " · " + rows.length : "") + '</span><div class="lk-rows">' + rows.map(({ relation, other }) => {
          const info = entityShortInfo(other);
          const fullLabel = entityDisplayLabel(relation.sourceKind + ":" + relation.sourceId) + " —" + relation.relationType + "→ " + entityDisplayLabel(relation.targetKind + ":" + relation.targetId);
          return '<div class="lk-row"><i class="ep-dot" style="background:' + escapeAttr(entityKindColor(info.kind)) + '"></i>' +
            '<button type="button" class="ec-linkish lk-row-name" data-ec="openEntity" data-target="' + escapeAttr(other) + '">' + escapeHtml(info.label) + '</button>' +
            '<small>' + escapeHtml(cardKindLabel(info.kind) + (relation.description ? " · “" + relation.description + "”" : "")) + '</small>' +
            '<button type="button" class="lk-del" data-ec="deleteRelation" data-ref="' + escapeAttr(ref) + '" data-relation-id="' + escapeAttr(relation.id) + '" data-label="' + escapeAttr(fullLabel) + '" title="Delete this link" aria-label="Delete the link with ' + escapeAttr(info.label) + '">✕</button></div>';
        }).join("") + '</div></div>').join("");
        return html + '</div>';
      }

      function entityPanelEditHtml(ref, ctx) {
        const entity = ctx.entity;
        const lifecycle = ctx.discovery?.lifecycle || { phase: "framing" };
        const discoveryFields = entity.kind === "discovery" ?
          '<div class="entity-edit-grid"><div class="field"><label>Discovery phase</label><select id="ecDiscoveryPhase">' + ["framing", "planning", "collecting", "synthesizing", "concluded"].map((phase) => '<option value="' + phase + '"' + (phase === lifecycle.phase ? " selected" : "") + '>' + phase + '</option>').join("") + '</select></div>' +
          '<div class="field"><label>Outcome</label><select id="ecDiscoveryOutcome"' + (lifecycle.phase === "concluded" ? "" : " disabled") + '><option value="">Pending</option>' + ["validated", "invalidated", "inconclusive", "pivoted", "cancelled"].map((outcome) => '<option value="' + outcome + '"' + (outcome === lifecycle.outcome ? " selected" : "") + '>' + outcome + '</option>').join("") + '</select></div>' +
          '<div class="field"><label>Started</label><input id="ecDiscoveryStarted" type="date" value="' + escapeAttr(lifecycle.startedAt ? String(lifecycle.startedAt).slice(0, 10) : "") + '"></div>' +
          '<div class="field"><label>Target end</label><input id="ecDiscoveryTarget" type="date" value="' + escapeAttr(lifecycle.targetEndAt ? String(lifecycle.targetEndAt).slice(0, 10) : "") + '"></div>' +
          '<div class="field"><label>Concluded</label><input id="ecDiscoveryConcluded" type="date" value="' + escapeAttr(lifecycle.concludedAt ? String(lifecycle.concludedAt).slice(0, 10) : "") + '"></div></div>' +
          '<div class="field"><label>Conclusion criteria</label><textarea id="ecDiscoveryCriteria" placeholder="One criterion per line">' + escapeHtml((lifecycle.conclusionCriteria || []).join("\\n")) + '</textarea></div>' : "";
        return '<div class="ep">' +
          '<div class="ep-head"><div class="ep-kindrow"><span class="ep-kind"><i class="ep-dot" style="background:' + escapeAttr(entityKindColor(entity.kind)) + '"></i>' + escapeHtml(String(entity.kind).replace(/_/g, " ")) + ' · editing</span></div>' +
          '<h3 class="ep-name">' + escapeHtml(entity.label || entity.id) + '</h3></div>' +
          '<div class="ep-edit-fields">' +
            '<div class="field"><label>Name</label><input id="ecLabel" maxlength="180" value="' + escapeAttr(entity.label || entity.id || "") + '"></div>' +
            '<div class="entity-edit-grid">' +
              '<div class="field"><label>Type</label><select id="ecKind"' + (entityKindLocked(entity.kind) ? " disabled" : "") + '>' + entityKindOptionsHtml(entity.kind) + '</select></div>' +
              '<div class="field"><label>Status</label><select id="ecStatus">' + entityStatusOptionsHtml(entity.status || "active") + '</select></div>' +
              '<div class="field"><label>Focus level</label><select id="ecFocus">' + entityFocusOptionsHtml(entity.focusLevel || "informational") + '</select></div>' +
              '<div class="field"><label>Owners</label><input id="ecOwners" value="' + escapeAttr((entity.ownerIds || []).join(", ")) + '" placeholder="person:me, team:core"></div>' +
            '</div>' +
            '<div class="field"><label>Contributors</label><input id="ecContributors" value="' + escapeAttr((entity.contributorIds || []).join(", ")) + '" placeholder="person:name, team:name"></div>' +
            '<div class="field"><label>Description</label><textarea id="ecDescription" maxlength="2000" placeholder="Short description used by the agent, search and graph.">' + escapeHtml(entity.description || "") + '</textarea></div>' +
            discoveryFields +
            (entityKindLocked(entity.kind) ? '<p class="summary" style="margin:0">This core node type cannot be changed after creation.</p>' : "") +
          '</div>' +
          '<div class="ep-editbar"><button class="action" data-ec="cancelEdit" data-ref="' + escapeAttr(ref) + '">Cancel</button><button class="action" data-ec="saveEntity" data-ref="' + escapeAttr(ref) + '">Save</button></div>' +
          '</div>';
      }

      function renderEntityContext(ref, force = false) { detailWindows.render("map", () => renderEntityContextContent(ref), force); }
      function renderEntityContextContent(ref) {
        const ctx = entityContextCache[ref];
        if (!ctx) {
          const extra = document.querySelector("#detailExtra");
          if (extra) {
            extra.innerHTML = entityPanelStatusHtml(ref);
            bindEntityContextActions(extra);
          }
          return;
        }
        if (entityPanelUi.ref !== ref) {
          entityPanelUi = { ref, tab: undefined, editing: false, composerOpen: false, descExpanded: false, expandedDocs: {} };
        }
        const ui = entityPanelUi;
        const wikiPages = Array.isArray(ctx.wikiPages) ? ctx.wikiPages : [];
        if (!["synthesis", "relations", "activity", "content"].includes(ui.tab) || (ui.tab === "content" && wikiPages.length === 0)) {
          ui.tab = "synthesis";
        }
        // The card shows its own kind and status: the window's generic tag would repeat it.
        const detailTag = document.querySelector("#detailType"), detailHead = typeof detailTag?.closest === "function" ? detailTag.closest(".side-head") : null;
        if (detailHead) detailHead.hidden = true;
        const extra = document.querySelector("#detailExtra");
        extra.innerHTML = ui.editing ? entityPanelEditHtml(ref, ctx) : entityPanelReadHtml(ref, ctx, wikiPages);
        bindEntityContextActions(extra);
        if (!ui.editing && ui.tab === "relations" && ui.composerOpen) {
          updateEntityLinkPreview(ref);
        }
      }

      function bindLinkComposer(root) {
        const composer = root.querySelector(".lk-composer");
        if (!composer) return;
        const ref = entityPanelUi.ref;
        const link = entityPanelUi.link;
        const rerender = (focusSearch) => {
          renderEntityContext(ref);
          if (!focusSearch) return;
          const field = document.querySelector("#lkSearch");
          field?.focus(); field?.setSelectionRange(field.value.length, field.value.length);
        };
        composer.querySelector("#lkSearch")?.addEventListener("input", (event) => { link.query = event.target.value; rerender(true); });
        composer.querySelectorAll("[data-lk-kind]").forEach((button) => button.addEventListener("click", () => { link.kind = button.dataset.lkKind; rerender(true); }));
        composer.querySelectorAll("[data-lk-pick]").forEach((button) => button.addEventListener("click", () => {
          link.target = button.dataset.lkPick;
          link.relOpen = false;
          // A link chosen before the entity takes its usual direction between the two kinds.
          const usual = link.type ? usualLinks(ref.split(":")[0], link.target.split(":")[0]).find((entry) => entry[1] === link.type) : undefined;
          if (usual) link.out = usual[2];
          rerender();
        }));
        composer.querySelectorAll("[data-lk-type]").forEach((button) => button.addEventListener("click", () => { link.type = button.dataset.lkType; link.out = button.dataset.lkOut !== "false"; link.relOpen = false; rerender(); }));
        composer.querySelector('[data-lk="target"]')?.addEventListener("click", () => { link.target = ""; link.relOpen = false; rerender(true); });
        composer.querySelector('[data-lk="rel"]')?.addEventListener("click", () => { link.relOpen = !link.relOpen; rerender(); });
        composer.querySelector('[data-lk="swap"]')?.addEventListener("click", () => { link.out = !link.out; rerender(); });
        composer.querySelector('[data-lk="note"]')?.addEventListener("click", () => { link.noteOpen = true; rerender(); document.querySelector("#ecLinkDescription")?.focus(); });
        composer.querySelector("#ecLinkDescription")?.addEventListener("input", (event) => { link.note = event.target.value; });
        composer.querySelector("#lkSearch")?.addEventListener("keydown", (event) => {
          if (event.key === "Enter") { event.preventDefault(); composer.querySelector("[data-lk-pick]")?.click(); }
        });
      }

      function bindEntityContextActions(root) {
        bindLinkComposer(root);
        root.querySelector("#ecDiscoveryPhase")?.addEventListener("change", (event) => {
          const outcome = root.querySelector("#ecDiscoveryOutcome");
          if (!outcome) return;
          outcome.disabled = event.target.value !== "concluded";
          if (outcome.disabled) outcome.value = "";
        });
        ["#ecLinkTarget", "#ecLinkType", "#ecLinkDir"].forEach((selector) => {
          root.querySelector(selector)?.addEventListener("change", () => updateEntityLinkPreview(root.querySelector("[data-ec='createRelation']")?.dataset.ref));
        });
        root.querySelectorAll("[data-ep-tab]").forEach((button) => button.addEventListener("click", () => {
          entityPanelUi.tab = button.dataset.epTab;
          renderEntityContext(button.dataset.ref);
        }));
        root.querySelectorAll("[data-ec]").forEach((button) => button.addEventListener("click", () => {
          const ref = button.dataset.ref;
          if (button.dataset.ec === "retry") {
            requestEntityContext(ref);
            renderRequestedEntityContext(ref);
          } else if (button.dataset.ec === "saveEntity") {
            const label = document.querySelector("#ecLabel")?.value || "";
            const kind = document.querySelector("#ecKind")?.value || "";
            const status = document.querySelector("#ecStatus")?.value || "";
            const focusLevel = document.querySelector("#ecFocus")?.value || "";
            const ownerIds = parseCsvList(document.querySelector("#ecOwners")?.value || "");
            const contributorIds = parseCsvList(document.querySelector("#ecContributors")?.value || "");
            const description = document.querySelector("#ecDescription")?.value || "";
            const discoveryPhase = document.querySelector("#ecDiscoveryPhase")?.value;
            const discoveryOutcome = discoveryPhase === "concluded" ? document.querySelector("#ecDiscoveryOutcome")?.value : "";
            const discoveryStartedAt = document.querySelector("#ecDiscoveryStarted")?.value;
            const discoveryTargetEndAt = document.querySelector("#ecDiscoveryTarget")?.value;
            const discoveryConcludedAt = document.querySelector("#ecDiscoveryConcluded")?.value;
            const discoveryConclusionCriteria = String(document.querySelector("#ecDiscoveryCriteria")?.value || "").split(/\\n/).map((value) => value.trim()).filter(Boolean);
            submitDetail({ type: "updateGraphEntity", ref, label, kind, status, focusLevel, ownerIds, contributorIds, description, discoveryPhase, discoveryOutcome, discoveryStartedAt, discoveryTargetEndAt, discoveryConcludedAt, discoveryConclusionCriteria });
          } else if (button.dataset.ec === "edit") {
            entityPanelUi.editing = true;
            renderEntityContext(ref);
          } else if (button.dataset.ec === "cancelEdit") {
            entityPanelUi.editing = false;
            renderEntityContext(ref, true);
          } else if (button.dataset.ec === "toggleDesc") {
            entityPanelUi.descExpanded = !entityPanelUi.descExpanded;
            renderEntityContext(ref);
          } else if (button.dataset.ec === "toggleComposer") {
            entityPanelUi.composerOpen = !entityPanelUi.composerOpen;
            entityPanelUi.link = undefined;
            renderEntityContext(ref);
            if (entityPanelUi.composerOpen) document.querySelector("#lkSearch")?.focus();
          } else if (button.dataset.ec === "toggleDoc") {
            entityPanelUi.expandedDocs[button.dataset.doc] = !entityPanelUi.expandedDocs[button.dataset.doc];
            renderEntityContext(ref);
          } else if (button.dataset.ec === "openWikiPage") {
            vscode?.postMessage({ type: "openFile", path: button.dataset.path });
          } else if (button.dataset.ec === "openCapture") {
            vscode?.postMessage({ type: "openFile", path: button.dataset.path });
          } else if (button.dataset.ec === "workspace") {
            openEntityWorkspace(ref);
          } else if (button.dataset.ec === "note") {
            openNewManualNote(ref);
          } else if (button.dataset.ec === "capture") {
            setActiveView("settings");
            renderCaptureForm(ref);
          } else if (button.dataset.ec === "focus") {
            focusGraphOnEntity(ref);
          } else if (button.dataset.ec === "perimeter") {
            const ctx = entityContextCache[ref];
            document.querySelector("#detailWindowClose")?.click();
            if (memoryExplorer?.isList()) setMemoryLayoutGraph();
            showGraphSearch(memoryExplorer.perimeterSearch(ref.split(":")[0], ctx?.entity?.label || ref.split(":").slice(1).join(":")));
          } else if (button.dataset.ec === "openEntity") {
            openEntityCard(button.dataset.target);
          } else if (button.dataset.ec === "focusLevel") {
            vscode?.postMessage({ type: "updateEntityFocus", ref, focusLevel: button.dataset.focusLevel });
          } else if (button.dataset.ec === "createRelation") {
            // Sent directly (not as a card edit): the card stays open and
            // refreshes with the new link, so several links can follow.
            const link = entityPanelUi.link || {};
            if (!link.target || !link.type) return;
            const note = document.querySelector("#ecLinkDescription")?.value ?? link.note ?? "";
            vscode?.postMessage({ type: "createRelation", source: link.out ? ref : link.target, target: link.out ? link.target : ref, relationType: link.type, description: note });
            entityPanelUi.link = undefined;
            entityPanelUi.composerOpen = Boolean(button.dataset.more);
            renderEntityContext(ref);
            if (button.dataset.more) document.querySelector("#lkSearch")?.focus();
          } else if (button.dataset.ec === "deleteRelation") {
            vscode?.postMessage({ type: "deleteGraphRelation", relationId: button.dataset.relationId, label: button.dataset.label, ref });
          }
        }));
      }

      function updateEntityLinkPreview(ref) {
        const preview = document.querySelector("#ecLinkPreview");
        if (!preview || !ref) return;
        const picked = document.querySelector("#ecLinkTarget")?.value || "";
        const relationType = document.querySelector("#ecLinkType")?.value || "related_to";
        const inbound = document.querySelector("#ecLinkDir")?.value === "in";
        if (!picked) {
          preview.textContent = "Select a target to preview the relation direction.";
          return;
        }
        const source = inbound ? picked : ref;
        const target = inbound ? ref : picked;
        preview.textContent = entityDisplayLabel(source) + " --" + relationType + "--> " + entityDisplayLabel(target);
      }

      function openEntityWorkspace(ref) {
        if (detailWindows.isOpen("map") && !detailWindows.requestClose()) return;
        workspaceRef = ref;
        if (!entityContextCache[ref] && !entityContextFailures[ref]) requestEntityContext(ref);
        setActiveView("workspace");
        renderWorkspace();
      }

      function focusGraphOnEntity(ref) {
        if (detailWindows.isOpen("map") && !detailWindows.requestClose()) return;
        const target = findGraphNodeForEntityRef(ref);
        const filterInput = document.querySelector("#filter");
        if (filterInput) filterInput.value = "";
        setGraphPerspective("focus");
        graphDepth = 2;
        setActiveView("map");
        if (target) {
          activeGraphTypes.add(graphViewType(target));
          graphExcludedValues[graphViewType(target)]?.delete(target.id);
          focusedNodeId = target.id;
          renderLegend();
          renderGraphFilterPanel();
          selectedNodeId = target.id;
          renderFocusSelector();
          renderGraph();
          window.setTimeout(() => graphViewer?.focusSelected?.(), 80);
          return;
        }
        selectedNodeId = graphNodeIdForEntityRef(ref);
        focusedNodeId = selectedNodeId;
        renderFocusSelector();
        renderGraph();
      }

      function findGraphNodeForEntityRef(ref) {
        const targetId = graphNodeIdForEntityRef(ref);
        return (state.graph.nodes || []).find((node) => node.id === targetId || entityRefForNode(node) === ref);
      }

      function graphNodeIdForEntityRef(ref) {
        const parts = String(ref || "").split(":");
        const kind = parts.shift();
        const id = parts.join(":");
        if (!kind || !id) return ref;
        if (kind === "product") return "product:" + id;
        if (kind === "repository") return "repository:" + id;
        if (kind === "domain" || kind === "subdomain" || kind === "team") return "entity:" + id;
        return "entity:" + kind + ":" + id;
      }

      function renderWorkspace() {
        const root = document.querySelector("#workspace");
        if (!root) return;
        const ctx = workspaceRef ? entityContextCache[workspaceRef] : undefined;
        if (!ctx) {
          root.innerHTML = workspaceRef ? entityPanelStatusHtml(workspaceRef) : '<div class="title-row"><div><h1>Entity workspace</h1><p>Select an entity in the graph to open its workspace.</p></div></div>';
          bindEntityContextActions(root);
          return;
        }
        const s = ctx.summary;
        const section = (title, items, render) => items && items.length
          ? '<section class="lane"><h2>' + escapeHtml(title) + '<span>' + items.length + '</span></h2>' + items.map(render).join("") + '</section>'
          : '';
        const captureCard = (c) => '<div class="task"><strong>' + escapeHtml(c.title) + '</strong><span>' + escapeHtml(c.contentType + " · " + c.ingestionStatus + " · " + c.primaryEntityKind + ":" + c.primaryEntityId) + '</span></div>';
        const observationCard = (observation) => '<div class="task"><strong>' + escapeHtml(observation.title) + '</strong><span>' + escapeHtml(observation.validationStatus + " · " + observation.evidenceStatus + " · " + (observation.sourceTitle || observation.sourceId) + (observation.sourceRevision ? " @" + observation.sourceRevision : "")) + '</span><span>“' + escapeHtml(observation.excerpt) + '”</span></div>';
        const packageCard = (detail) => '<div class="task"><strong>' + escapeHtml(detail.title) + '</strong><span>' + escapeHtml(detail.status + " · wiki " + detail.wikiDecision) + '</span></div>';
        const relCard = (r) => '<div class="task"><strong>' + escapeHtml(r.label || r.id) + '</strong><span>' + escapeHtml(r.kind + " · " + r.relation + " · " + r.direction) + '</span></div>';
        const taskCard = (t) => '<div class="task"><strong>' + escapeHtml(t.title) + '</strong><span>' + escapeHtml((t.status || "") + " · " + (t.priority || "")) + '</span></div>';
        root.innerHTML =
          '<div class="title-row"><div><h1>' + escapeHtml(ctx.entity.label) + '</h1><p>' + escapeHtml(ctx.entity.kind + " · " + (ctx.entity.status || "unknown") + (ctx.entity.description ? " — " + ctx.entity.description : "")) + '</p></div>' +
          '<div class="proposal-actions"><button class="action" data-ec="note" data-ref="' + escapeAttr(workspaceRef) + '">Add note</button><button class="action" data-ec="capture" data-ref="' + escapeAttr(workspaceRef) + '">Capture</button><button class="action" data-ec="focus" data-ref="' + escapeAttr(workspaceRef) + '">Focus graph</button></div></div>' +
          '<div class="metrics">' + ecMetric("Observations", s.observations) + ecMetric("Accepted", s.acceptedObservations) + ecMetric("Proposed", s.proposedObservations) + ecMetric("Contradicted", s.contradictedObservations) + ecMetric("Captures", s.captures) + ecMetric("Objectives", s.objectives) + ecMetric("Decisions", s.decisions) + ecMetric("Questions", s.openQuestions) + ecMetric("Risks", s.risks) + ecMetric("Tasks", s.tasks) + ecMetric("Sources", s.sources) + ecMetric("Related people", s.relatedPeople) + '</div>' +
          '<div class="columns">' +
          section("Observations", ctx.observations, observationCard) +
          section("Curation packages", ctx.curationPackages, packageCard) +
          section("Objectives", ctx.objectives, captureCard) +
          section("Captures", ctx.captures, captureCard) +
          section("Decisions", ctx.decisions, captureCard) +
          section("Questions", ctx.questions, captureCard) +
          section("Risks", ctx.risks, captureCard) +
          section("Tasks", ctx.tasks, taskCard) +
          section("Related entities", ctx.relatedEntities, relCard) +
          '</div>' +
          (ctx.notes && ctx.notes.length ? '<p class="summary">' + ctx.notes.map(escapeHtml).join(" ") + '</p>' : '');
        bindEntityContextActions(root);
      }

      function resetNodeDetail() {
        selectedNodeId = undefined;
        selectedRelationId = undefined;
        setDetailLegacyVisible(true);
        document.querySelector("#detailTitle").textContent = "No selection";
        document.querySelector("#detailType").textContent = graphPerspective;
        document.querySelector("#detailStatus").textContent = "";
        document.querySelector("#detailSummary").textContent = "Select a visible node or relation to inspect its source, direction, status and provider.";
        document.querySelector("#detailProvider").textContent = "-";
        document.querySelector("#detailConfidence").textContent = "-";
        document.querySelector("#detailDot").style.background = "transparent";
        document.querySelector("#detailExtra").innerHTML = "";
        renderFocusSelector();
      }

      function renderNodeExtra(node) {
        if (isVirtualTypeGroup(node)) {
          const members = Array.isArray(node.meta?.members) ? node.meta.members : [];
          const memberList = members.slice(0, 24).map((member) =>
            '<span class="chip">' + escapeHtml(member.label || member.id) + '</span>'
          ).join("");
          const overflow = members.length > 24 ? '<p class="summary">+' + escapeHtml(String(members.length - 24)) + ' more members hidden in this group.</p>' : "";
          return '<div class="task-detail" style="margin-top:12px">' +
            '<div class="metrics">' + ecMetric("Members", members.length) + ecMetric("Type", typeLabel(node.meta?.groupType)) + '</div>' +
            '<p class="summary">This is a visual group only. It does not exist in the memory database.</p>' +
            '<div class="chips">' + (memberList || '<span class="chip">No entity member</span>') + '</div>' +
            overflow +
            '<div class="detail-actions"><button class="action" data-group-action="context" data-group-id="' + escapeAttr(node.id) + '">Add group to context</button><button class="action" data-group-action="expand" data-group-id="' + escapeAttr(node.id) + '">Expand group</button></div>' +
            '</div>';
        }
        const rows = [
          ["Type", graphViewType(node)],
          ["Stored type", node.type !== graphViewType(node) ? node.type : undefined],
          ["Status", node.status],
          ["Source", node.sourceId],
          ["Path", node.path],
          ["Provider", node.provider],
          ["Focus", node.meta?.focusLevel],
          ["Owners", Array.isArray(node.meta?.ownerIds) ? node.meta.ownerIds.join(", ") : undefined],
          ["Contributors", Array.isArray(node.meta?.contributorIds) ? node.meta.contributorIds.join(", ") : undefined],
          ["Concept type", node.meta?.conceptType],
          ["Inbox type", node.meta?.inboxType],
          ["Source type", node.meta?.sourceType],
          ["Members", Array.isArray(node.meta?.members) ? node.meta.members.map((member) => member.role ? member.name + " - " + member.role : member.name).join("; ") : undefined]
        ].filter((row) => row[1]);
        const fields = rows.map((row) => '<div class="field"><label>' + escapeHtml(row[0]) + '</label><input readonly value="' + escapeAttr(row[1]) + '"></div>').join("");
        const body = node.meta?.body && node.meta.body !== node.meta?.description ? '<div class="field"><label>Body</label><textarea readonly>' + escapeHtml(node.meta.body) + '</textarea></div>' : "";
        const action = node.path ? '<div class="detail-actions"><button class="action" data-detail-open="' + escapeAttr(node.path) + '">Open source</button></div>' : "";
        return fields || body || action ? '<div class="task-detail" style="margin-top:12px">' + fields + body + action + '</div>' : "";
      }

      function bindGraphGroupDetailActions() {
        document.querySelectorAll("[data-group-action]").forEach((button) => button.addEventListener("click", () => {
          const group = graphTypeGroupState.groups.get(button.dataset.groupId);
          if (!group) return;
          if (button.dataset.groupAction === "context") {
            addRefsToContextScope(group.meta?.memberRefs || []);
          } else if (button.dataset.groupAction === "expand") {
            setTypeGroupExpanded(group.meta?.groupType, true);
          }
        }));
      }

      function renderRelationExtra(edge) {
        const sourceNode = graphNodeForEndpoint(edge?.source);
        const targetNode = graphNodeForEndpoint(edge?.target);
        const sourceLabel = sourceNode?.label || sourceNode?.name || graphEndpointId(edge?.source);
        const targetLabel = targetNode?.label || targetNode?.name || graphEndpointId(edge?.target);
        const sourceRef = sourceNode ? entityRefForNode(sourceNode) : undefined;
        const targetRef = targetNode ? entityRefForNode(targetNode) : undefined;
        const meta = edge?.meta || {};
        const deletePayload = graphRelationDeletePayload(edge);
        const source = relationSourceRecord(edge);
        const capture = relationCaptureRecord(edge);
        const capturedFrom = relationCapturedFromRecords(edge);
        const editable = Boolean(deletePayload?.relationId && sourceRef && targetRef);
        const rows = [
          ...(!editable ? [
            ["Source", sourceRef ? sourceLabel + " (" + sourceRef + ")" : sourceLabel],
            ["Target", targetRef ? targetLabel + " (" + targetRef + ")" : targetLabel],
            ["Direction", sourceLabel + " -> " + targetLabel],
            ["Relation type", graphRelationType(edge)]
          ] : []),
          ["Relation category", edgeRelationTypes(edge).map((type) => relationCategoryLabel(type)).filter((value, index, values) => values.indexOf(value) === index).join(", ")],
          ["Status", edge?.status],
          ["Created by", relationOriginLabel(edge)],
          ["Relation id", deletePayload?.relationId],
          ["Organization link id", deletePayload?.linkId],
          ["Source evidence", source ? source.title || source.id : edge?.sourceId],
          ["Capture evidence", capture ? capture.title || capture.id : meta.captureId],
          ["Captured from", capturedFrom.length ? capturedFrom.map((item) => item.title || item.id).join("; ") : undefined]
        ].filter((row) => row[1]);
        const fields = rows.map((row) => '<div class="field"><label>' + escapeHtml(row[0]) + '</label><input readonly value="' + escapeAttr(row[1]) + '"></div>').join("");
        const editor = editable
          ? '<div class="field"><label>Source</label><select id="relationEditSource">' + relationEntityOptionsHtml(sourceRef) + '</select></div>' +
            '<div class="field"><label>Target</label><select id="relationEditTarget">' + relationEntityOptionsHtml(targetRef) + '</select></div>' +
            '<div class="field"><label>Relation type</label><select id="relationEditType">' + relationTypeOptionsHtml(graphRelationType(edge)) + '</select></div>' +
            '<div class="field"><label>Why / note</label><textarea id="relationEditDescription" maxlength="1000" placeholder="Optional reason or context for this relation.">' + escapeHtml(String(meta.description || "")) + '</textarea></div>'
          : (meta.description ? '<div class="field"><label>Why / note</label><textarea readonly>' + escapeHtml(String(meta.description)) + '</textarea></div>' : '<p class="summary">This relation is derived from its source and cannot be edited directly.</p>');
        const metadata = Object.keys(meta).length
          ? '<details class="field"><summary>Technical metadata</summary><textarea readonly>' + escapeHtml(JSON.stringify(meta, null, 2)) + '</textarea></details>'
          : "";
        const actions = '<div class="detail-actions">' +
          (editable ? '<button class="action" data-relation-save="true">Save relation</button>' : '') +
          (sourceRef ? '<button class="action" data-relation-focus="' + escapeAttr(sourceRef) + '">Focus source</button>' : '') +
          (targetRef ? '<button class="action" data-relation-focus="' + escapeAttr(targetRef) + '">Focus target</button>' : '') +
          (deletePayload ? '<button class="action" data-relation-delete="true">Delete relation</button>' : '') +
          '</div>';
        return '<div class="task-detail" style="margin-top:12px">' + editor + fields + metadata + actions + '</div>';
      }

      function bindRelationDetailActions(edge) {
        document.querySelector("[data-relation-save]")?.addEventListener("click", () => {
          const payload = graphRelationDeletePayload(edge);
          const sourceNode = graphNodeForEndpoint(edge?.source);
          const targetNode = graphNodeForEndpoint(edge?.target);
          const originalSource = sourceNode ? entityRefForNode(sourceNode) : undefined;
          const originalTarget = targetNode ? entityRefForNode(targetNode) : undefined;
          const source = document.querySelector("#relationEditSource")?.value || "";
          const target = document.querySelector("#relationEditTarget")?.value || "";
          const relationType = document.querySelector("#relationEditType")?.value || "";
          if (!payload?.relationId || !source || !target || !relationType || source === target) return;
          submitDetail({
            type: "updateGraphRelation",
            relationId: payload.relationId,
            originalSource,
            originalTarget,
            originalRelationType: graphRelationType(edge),
            source,
            target,
            relationType,
            description: document.querySelector("#relationEditDescription")?.value || "",
            capturedFrom: Array.isArray(edge?.meta?.capturedFrom) ? edge.meta.capturedFrom : []
          });
        });
        document.querySelectorAll("[data-relation-focus]").forEach((button) => {
          button.addEventListener("click", () => focusGraphOnEntity(button.dataset.relationFocus));
        });
        document.querySelector("[data-relation-delete]")?.addEventListener("click", () => {
          const payload = graphRelationDeletePayload(edge);
          if (payload) vscode?.postMessage({ type: "deleteGraphRelation", label: graphRelationMenuTitle(edge), ...payload });
        });
      }

      // Documents the agent has not read yet (notes are read when you give them, from Notes). A click opens them in Inbox → All documents.
      function curationQueueCounts() {
        const documents = (state.captures || []).filter((capture) => !["note", "question"].includes(capture.contentType) && capture.status !== "archived");
        return { unread: documents.filter((capture) => capture.curationStatus === "pending").length, failed: documents.filter((capture) => capture.curationStatus === "failed").length };
      }
      function renderCurationQueue() {
        const badge = document.querySelector("#curationQueueBadge");
        if (!badge) return;
        const { unread, failed } = curationQueueCounts();
        badge.style.display = unread + failed > 0 ? "" : "none";
        badge.textContent = "▤ " + [unread ? unread + " not read" : "", failed ? failed + " failed" : ""].filter(Boolean).join(" · ");
      }

      document.querySelector("#curationQueueBadge")?.addEventListener("click", () => {
        const { unread } = curationQueueCounts();
        inboxMode = "documents";
        try { localStorage.setItem("oneagent.inboxMode", inboxMode); } catch { /* the mode is only remembered when possible */ }
        inboxDocFilter = unread ? "unread" : "failed";
        inboxDocQuery = "";
        inboxDocBefore = "";
        inboxPick = undefined;
        setActiveView("inbox");
        renderInbox();
      });

      function renderDiagnostics() {
        const diagnostics = (state.graph.diagnostics || []).slice();
        const countElement = document.querySelector("#diagCount");
        const diagnosticsElement = document.querySelector("#diagnostics");
        if (countElement) countElement.textContent = diagnostics.length + "";
        if (diagnosticsElement) diagnosticsElement.innerHTML = diagnostics.length ? diagnostics.map((diagnostic) =>
          '<div class="feed-item"><strong>' + escapeHtml(diagnostic.provider + " · " + diagnostic.status) + '</strong><span>' + escapeHtml(diagnostic.message) + '</span>' +
          (diagnostic.action ? '<button class="action diag-action" data-diag-action="' + escapeAttr(diagnostic.action.id) + '">' + escapeHtml(diagnostic.action.label) + '</button>' : '') +
          '</div>'
        ).join("") : '<div class="feed-item"><strong>Ready</strong><span>No diagnostics.</span></div>';
        document.querySelectorAll("[data-diag-action]").forEach((button) => {
          button.addEventListener("click", () => {
            button.disabled = true;
            vscode?.postMessage({ type: button.dataset.diagAction });
          });
        });
      }

      // Filter drawer (prototypes/ui-proposals.html, screen 2): search over
      // groups, types and values; presets; types as chips grouped by family,
      // with › to pick values; relations and focus folded away.
      // Types by level, from the coarsest to the most detailed. A level is not a container: a hidden
      // level is see-through, so a sub-item moves up to its product when Work items is off.
      const FILTER_GROUPS = [
        ["1 · Organization", ["domain", "subdomain", "team", "person", "oneagent"]],
        ["2 · Products", ["product", "repository", "project"]],
        ["3 · Work items", ["problem", "feature"]],
        ["4 · Discovery & evidence", ["discovery", "insight"]],
        ["Goals & steering", ["initiative", "okr", "kpi", "mission", "practice"]],
        ["Follow-up", null]
      ];
      // The presets keep their own type lists, whatever the grouping above.
      const FILTER_PRESET_TYPES = {
        org: ["domain", "subdomain", "team", "person", "oneagent"],
        product: ["product", "repository", "problem", "feature", "project", "discovery"],
        steer: ["initiative", "okr", "kpi", "mission", "practice"]
      };
      const FILTER_TYPE_LABELS = { domain: "Domains", subdomain: "Subdomains", team: "Teams", person: "People", oneagent: "OneAgent", product: "Products", repository: "Repositories", problem: "Work items", feature: "Sub-items", project: "Projects", discovery: "Discoveries", initiative: "Initiatives", okr: "OKRs", kpi: "KPIs", mission: "Missions", practice: "Practices", insight: "Insights", concept: "Concepts", decision: "Decisions", question: "Questions", risk: "Risks", task: "Tasks", source: "Sources and captures" };
      const QUIET_FILTER_TYPES = ["source", "question", "concept", "discovery"];
      let graphFilterQuery = "";
      let graphFilterValuesType = "";
      const graphFilterOpenDetails = new Set();
      const filterTypeLabel = (type) => FILTER_TYPE_LABELS[type] || typeLabel(type);
      const normalizeFilterText = (value) => String(value || "").normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase();

      function graphFilterGroups(types) {
        const known = new Set(FILTER_GROUPS.flatMap((entry) => entry[1] || []));
        return FILTER_GROUPS.map(([name, members]) => [name, types.filter((type) => members ? members.includes(type) : !known.has(type))]).filter((entry) => entry[1].length);
      }

      function graphFilterChipHtml(type, counts, query) {
        const total = counts.get(type) || 0;
        const checked = graphCheckedCountForType(type);
        const on = activeGraphTypes.has(type) && checked > 0;
        const partial = on && checked < total;
        const name = filterTypeLabel(type);
        const label = query ? highlightFilterText(name, query) : escapeHtml(name);
        return '<span class="type-chip' + (on ? " on" : " off") + (partial ? " partial" : "") + '">' +
          '<button type="button" class="type-chip-main" data-type-toggle="' + escapeAttr(type) + '" aria-pressed="' + on + '" title="' + (on ? "Hide " : "Show ") + escapeAttr(name) + '"><i class="dot" style="background:' + escapeAttr(graphFilterSectionColor(type)) + '"></i><span>' + label + '</span><small>' + (partial ? checked + "/" + total : total) + '</small></button>' +
          '<button type="button" class="type-chip-more" data-type-open="' + escapeAttr(type) + '" aria-label="Choose ' + escapeAttr(name.toLowerCase()) + '" title="Choose values">›</button></span>';
      }

      function highlightFilterText(text, query) {
        const at = normalizeFilterText(text).indexOf(query);
        if (!query || at < 0) return escapeHtml(text);
        return escapeHtml(text.slice(0, at)) + "<mark>" + escapeHtml(text.slice(at, at + query.length)) + "</mark>" + escapeHtml(text.slice(at + query.length));
      }

      function graphMineNodes() {
        return (state.graph.nodes || []).filter((node) => memoryExplorer?.matchesSearch?.(node, "me:"));
      }

      // What Moi found, by type, and whether the user's own person is known.
      function graphMineHelp() {
        const mine = graphMineNodes();
        const counts = new Map();
        for (const node of mine) counts.set(graphViewType(node), (counts.get(graphViewType(node)) || 0) + 1);
        const found = [...counts].sort((a, b) => b[1] - a[1]).map(([type, count]) => count + " " + filterTypeLabel(type).toLowerCase()).join(", ");
        const self = (state.graph.nodes || []).some((node) => node.meta?.self);
        return '<p class="filter-preset-help"><strong>What concerns me</strong>: ' + (found ? escapeHtml(found) + "." : "nothing in this graph yet.") +
          ' Your tasks, your notes, your mission and its OKRs' + (self ? ", your perimeter and what you own or contribute to" : "") + '. Your one-to-ones and your review are in your mission card (Document tab) and in the table. Same as the search <code>me:</code>.' +
          (self ? "" : '<br><span class="filter-preset-warn">OneAgent does not know which person is you yet, so your perimeter is not included. Choose your card in Settings → General → You, or tell the agent who you are.</span>') + '</p>';
      }

      function graphFilterPresetState(types) {
        const pinned = memoryExplorer?.pinnedSearch?.() || "";
        const allOn = types.every((type) => activeGraphTypes.has(type) && !graphExcludedValues[type]?.size);
        const onlyGroup = (members) => types.every((type) => members.includes(type) === (activeGraphTypes.has(type) && !graphExcludedValues[type]?.size));
        return {
          all: allOn,
          me: ["me:", "moi:"].includes(pinned.trim().toLowerCase()),
          products: types.includes("product") && onlyGroup(["product"]),
          org: onlyGroup(FILTER_PRESET_TYPES.org),
          product: onlyGroup(FILTER_PRESET_TYPES.product),
          steer: onlyGroup(FILTER_PRESET_TYPES.steer),
          calm: types.every((type) => QUIET_FILTER_TYPES.includes(type) !== activeGraphTypes.has(type)) && types.some((type) => QUIET_FILTER_TYPES.includes(type))
        };
      }

      function applyGraphFilterPreset(name, types) {
        const state = graphFilterPresetState(types);
        const showOnly = (keep) => { for (const type of types) { delete graphExcludedValues[type]; keep(type) ? activeGraphTypes.add(type) : activeGraphTypes.delete(type); } };
        if (name === "me") {
          // Moi selects the types of what concerns the user, so the chips show
          // it; a second click shows everything again.
          if (state.me) {
            showOnly(() => true);
            memoryExplorer?.setPinnedSearch?.("");
          } else {
            // Like a perimeter, Moi covers the whole memory: no focus window.
            focusedNodeId = undefined;
            setGraphPerspective("map");
            graphDepth = 0;
            const mineTypes = new Set(graphMineNodes().map((node) => graphViewType(node)));
            showOnly((type) => !mineTypes.size || mineTypes.has(type));
            memoryExplorer?.setPinnedSearch?.("me:");
          }
          renderGraphFilterSurfaces();
          return;
        }
        if (name === "all") showOnly(() => !state.all);
        else if (state[name]) showOnly(() => true);
        else if (name === "calm") showOnly((type) => !QUIET_FILTER_TYPES.includes(type));
        // With containment the hidden types are see-through, so the products come to the top level.
        else if (name === "products") showOnly((type) => type === "product");
        else { const members = FILTER_PRESET_TYPES[name] || []; showOnly((type) => members.includes(type)); }
        renderGraphFilterSurfaces();
      }

      function renderGraphFilterValuesPage(type) {
        const values = graphValuesForType(type);
        const excluded = graphExcludedValues[type] || new Set();
        const search = normalizeFilterText(graphFilterSearches[type] || "");
        const shown = values.filter((value) => !search || normalizeFilterText(value.label).includes(search));
        const checked = graphCheckedCountForType(type);
        const name = filterTypeLabel(type);
        return '<div class="filter-values-page">' +
          '<button type="button" class="filter-back" data-filter-back>‹ All filters</button>' +
          '<p class="filter-values-title"><i class="dot" style="background:' + escapeAttr(graphFilterSectionColor(type)) + '"></i>' + escapeHtml(name) + ' <small>' + checked + ' / ' + values.length + ' shown</small></p>' +
          '<input class="control" type="search" data-filter-search="' + escapeAttr(type) + '" placeholder="Search in ' + escapeAttr(name.toLowerCase()) + '…" value="' + escapeAttr(graphFilterSearches[type] || "") + '" aria-label="Search in ' + escapeAttr(name.toLowerCase()) + '">' +
          '<div class="filter-bulk"><button type="button" class="filter-link" data-filter-bulk="all" data-type="' + escapeAttr(type) + '">Select all</button><button type="button" class="filter-link" data-filter-bulk="none" data-type="' + escapeAttr(type) + '">Clear all</button>' + (search ? '<button type="button" class="filter-link" data-filter-bulk="only" data-type="' + escapeAttr(type) + '">Only the search</button>' : "") + '</div>' +
          '<div class="filter-values-list">' + (shown.slice(0, 400).map((value) =>
            '<label class="filter-value-row"><input type="checkbox" data-filter-type="' + escapeAttr(type) + '" data-filter-node="' + escapeAttr(value.id) + '"' + (activeGraphTypes.has(type) && !excluded.has(value.id) ? " checked" : "") + '><span>' + escapeHtml(value.label) + '</span></label>').join("") || '<p class="filter-empty">No value</p>') +
          (shown.length > 400 ? '<p class="filter-empty">… ' + (shown.length - 400) + ' more: refine the search</p>' : "") + '</div></div>';
      }

      function renderGraphFilterSearchResults(types, counts, query) {
        let html = "";
        for (const [group, members] of graphFilterGroups(types)) {
          const groupHit = normalizeFilterText(group).includes(query);
          const typeHits = members.filter((type) => groupHit || normalizeFilterText(filterTypeLabel(type)).includes(query) || normalizeFilterText(type).includes(query));
          if (!typeHits.length) continue;
          html += '<div class="filter-group"><p class="filter-group-head"><span>' + highlightFilterText(group, groupHit ? query : "") + '</span></p><div class="type-chips">' + typeHits.map((type) => graphFilterChipHtml(type, counts, groupHit ? "" : query)).join("") + '</div>' +
            (!groupHit ? typeHits.map((type) => '<button type="button" class="filter-open-values" data-type-open="' + escapeAttr(type) + '">Choose among the ' + (counts.get(type) || 0) + ' ' + escapeHtml(filterTypeLabel(type).toLowerCase()) + ' ›</button>').join("") : "") + '</div>';
        }
        const hits = [];
        for (const type of types) for (const value of graphValuesForType(type)) {
          const at = normalizeFilterText(value.label).indexOf(query);
          if (at >= 0) hits.push({ type, value, exact: normalizeFilterText(value.label) === query, at });
        }
        hits.sort((a, b) => (b.exact - a.exact) || (a.at - b.at) || a.value.label.localeCompare(b.value.label));
        if (hits.length) {
          html = '<div class="filter-group"><p class="filter-group-head"><span>Valeurs · ' + hits.length + '</span></p>' + hits.slice(0, 80).map((hit) => {
            const checked = activeGraphTypes.has(hit.type) && !(graphExcludedValues[hit.type] || new Set()).has(hit.value.id);
            return '<label class="filter-value-row filter-value-hit"><input type="checkbox" data-filter-type="' + escapeAttr(hit.type) + '" data-filter-node="' + escapeAttr(hit.value.id) + '"' + (checked ? " checked" : "") + '><span class="filter-value-kind"><i class="dot" style="background:' + escapeAttr(graphFilterSectionColor(hit.type)) + '"></i>' + escapeHtml(filterTypeLabel(hit.type)) + '</span><span>' + highlightFilterText(hit.value.label, query) + '</span></label>';
          }).join("") + (hits.length > 80 ? '<p class="filter-empty">… ' + (hits.length - 80) + ' more: refine the search</p>' : "") + '</div>' + html;
        }
        return html || '<p class="filter-empty">No group, type or value matches.</p>';
      }

      function renderGraphFilterPanel() {
        const panel = document.querySelector("#graphFilterPanel");
        if (!panel) return;
        renderGraphFilterToggle();
        memoryExplorer?.syncFilterToggle?.();
        panel.classList.add("filter-drawer");
        panel.classList.toggle("collapsed", !graphFilterPanelOpen);
        panel.hidden = !graphFilterPanelOpen;
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-label", "Graph filters");
        if (!graphFilterPanelOpen) { panel.innerHTML = ""; return; }
        const counts = graphTypeCounts();
        // Sources and captures have their own switch: All, Hide all and the presets leave them as they are.
        const types = graphFilterSectionOrder(counts).filter((type) => type !== RELATION_FILTER_TYPE && type !== "source" && ((counts.get(type) || 0) > 0 || graphExcludedValues[type]?.size));
        const query = normalizeFilterText(graphFilterQuery.trim());
        const presets = graphFilterPresetState(types);
        const anyOn = types.some((type) => activeGraphTypes.has(type) && graphCheckedCountForType(type) > 0);
        const valuesType = graphFilterValuesType && types.includes(graphFilterValuesType) ? graphFilterValuesType : "";
        const presetButtons = [["all", presets.all ? "All ✓" : "All"], ["me", "Me"], ["products", "Products only"], ["org", "Organization"], ["product", "Product & delivery"], ["steer", "Steering"], ["calm", "Without the noise"]]
          .map(([id, label]) => '<button type="button" class="filter-preset' + (presets[id] && (id !== "all" || !Object.entries(presets).some(([key, on]) => key !== "all" && on)) ? " active" : "") + '" data-filter-preset="' + id + '" aria-pressed="' + Boolean(presets[id]) + '"' + (id === "all" ? ' title="Show everything; a second click hides everything"' : "") + '>' + label + '</button>').join("");
        const presetHelp = presets.me ? graphMineHelp()
          : presets.calm ? '<p class="filter-preset-help">Hides sources and captures, questions, concepts and discoveries.</p>' : "";
        const groups = graphFilterGroups(types).map(([group, members]) =>
          '<div class="filter-group"><p class="filter-group-head"><span>' + escapeHtml(group) + '</span><span class="filter-group-links"><button type="button" class="filter-link" data-filter-group-all="' + escapeAttr(group) + '">all</button> · <button type="button" class="filter-link" data-filter-group-none="' + escapeAttr(group) + '">none</button></span></p>' +
          '<div class="type-chips">' + members.map((type) => graphFilterChipHtml(type, counts, "")).join("") + '</div></div>').join("");
        const relationCount = graphRelationValues().length;
        const advanced =
          (relationCount ? '<details class="filter-adv" data-filter-details="relations"' + (graphFilterOpenDetails.has("relations") ? " open" : "") + '><summary>Relations <small>' + escapeHtml(graphRelationQuickMode === "all" ? "all" : graphRelationQuickMode === "important" ? "important" : "custom") + '</small></summary>' +
            '<div class="relation-quick"><span>Preset</span>' + [["important", "Importantes"], ["all", "All"], ["custom", "Custom"]].map((entry) => '<button type="button" data-relation-quick="' + entry[0] + '"' + (graphRelationQuickMode === entry[0] ? ' class="active"' : "") + '>' + entry[1] + '</button>').join("") + '</div>' +
            renderRelationCategoryFilters() + '</details>' : "") +
          '<details class="filter-adv" data-filter-details="focus"' + (graphFilterOpenDetails.has("focus") ? " open" : "") + '><summary>Focus and depth <small>' + (focusedNodeId ? "on" : "none") + '</small></summary>' + renderGraphFocusSection() + '</details>';
        const containmentSwitch = (key, on, title, help) => '<div class="gc-switch"><b>' + title + '</b><span>' + help + '</span><button type="button" class="vp-toggle vp-toggle--small" role="switch" aria-checked="' + on + '"' + (on ? " data-checked" : "") + ' data-containment-switch="' + key + '" aria-label="' + escapeAttr(title) + '"></button></div>';
        const containmentSection = '<div class="filter-containment"><strong>Containment</strong>' +
          containmentSwitch("on", graphContainmentOn, "Fold entities inside what holds them", "Off shows everything at the same level, as before.") +
          containmentSwitch("share", graphContainmentShare, "Bring shared entities out", "An entity inside two things you can see sits between them.") +
          containmentSwitch("group", graphContainmentGroup, "Group lines", "Links between the same two entities become one line with their number.") +
          '<p class="filter-preset-help">A hidden type is see-through: what it holds moves up. With <strong>Products only</strong>, the products come straight to the top level.</p></div>';
        const sourceCount = counts.get("source") || 0;
        // The list uses the types, products and Me; folding, relations and the focus window are the graph's.
        const listMode = Boolean(memoryExplorer?.isList?.());
        const sourcesSection = sourceCount ? '<div class="filter-containment"><strong>Sources &amp; captures</strong>' +
          containmentSwitch("sources", graphShowSources, "Show sources and captures (" + sourceCount + ")", "Hidden by default: entities come from them, and each card lists its own. All and Hide all leave them as they are.") + '</div>' : "";
        const body = valuesType ? renderGraphFilterValuesPage(valuesType)
          : query ? renderGraphFilterSearchResults(types, counts, query)
          : '<div class="filter-presets">' + presetButtons + '</div>' + presetHelp + (groups || '<p class="filter-empty">No node in this graph.</p>') + (listMode ? '<p class="filter-preset-help">In the list, documents, notes, sources and captures always show: narrow them with the Type column.</p>' : sourcesSection + containmentSection + advanced);
        const shown = lastGraphVisibility?.shown;
        const searchFocused = document.activeElement?.id === "graphFilterSearch";
        const caret = searchFocused ? document.activeElement.selectionStart : null;
        panel.dataset.mode = listMode ? "list" : "graph";
        panel.innerHTML =
          '<div class="filter-drawer-head"><strong>Filters</strong><button type="button" class="filter-link" data-filter-toggle-all>' + (anyOn ? "Hide all" : "Show all again") + '</button><button type="button" class="filter-close" data-filter-close aria-label="Close the filters">✕</button></div>' +
          (valuesType ? "" : '<div class="filter-drawer-search"><input class="control" type="search" id="graphFilterSearch" placeholder="Filter: organization, person, OneFF…" value="' + escapeAttr(graphFilterQuery) + '" aria-label="Filter groups, types and values" autocomplete="off"></div>') +
          '<div class="filter-drawer-body">' + body + '</div>' +
          '<div class="filter-drawer-foot"><span>' + (listMode ? "The list follows these filters" : typeof shown === "number" ? shown + (shown === 1 ? " node shown" : " nodes shown") : "") + '</span><button type="button" class="primary filter-apply" data-filter-close>' + (listMode ? "Done" : "See the graph") + '</button></div>';
        if (searchFocused) { const field = panel.querySelector("#graphFilterSearch"); field?.focus(); if (caret !== null) field?.setSelectionRange(caret, caret); }
        bindGraphFilterDrawer(panel, types);
        renderGraphContainmentChrome();
      }

      function bindGraphFilterDrawer(panel, types) {
        panel.querySelectorAll("[data-filter-close]").forEach((button) => button.addEventListener("click", () => toggleGraphFilterPanel(false)));
        panel.querySelector("[data-filter-toggle-all]")?.addEventListener("click", () => {
          const anyOn = types.some((type) => activeGraphTypes.has(type) && graphCheckedCountForType(type) > 0);
          for (const type of types) { delete graphExcludedValues[type]; anyOn ? activeGraphTypes.delete(type) : activeGraphTypes.add(type); }
          renderGraphFilterSurfaces();
        });
        panel.querySelector("#graphFilterSearch")?.addEventListener("input", (event) => { graphFilterQuery = event.target.value; renderGraphFilterPanel(); });
        panel.querySelectorAll("[data-filter-preset]").forEach((button) => button.addEventListener("click", () => applyGraphFilterPreset(button.dataset.filterPreset, types)));
        panel.querySelectorAll("[data-containment-switch]").forEach((button) => button.addEventListener("click", () => {
          const key = button.dataset.containmentSwitch;
          if (key === "on") graphContainmentOn = !graphContainmentOn;
          else if (key === "share") graphContainmentShare = !graphContainmentShare;
          else if (key === "group") graphContainmentGroup = !graphContainmentGroup;
          else if (key === "sources") graphShowSources = !graphShowSources;
          graphSideSelection = undefined;
          renderGraphFilterSurfaces();
        }));
        panel.querySelectorAll("[data-type-toggle]").forEach((button) => button.addEventListener("click", () => {
          const type = button.dataset.typeToggle;
          const on = activeGraphTypes.has(type) && graphCheckedCountForType(type) > 0;
          if (on) applyGraphFilterAction("hide-type", type);
          else { if (!graphCheckedCountForType(type)) delete graphExcludedValues[type]; applyGraphFilterAction("show-type", type); }
        }));
        panel.querySelectorAll("[data-type-open]").forEach((button) => button.addEventListener("click", () => { graphFilterValuesType = button.dataset.typeOpen; renderGraphFilterPanel(); panel.querySelector("[data-filter-search]")?.focus(); }));
        panel.querySelector("[data-filter-back]")?.addEventListener("click", () => { graphFilterValuesType = ""; renderGraphFilterPanel(); });
        panel.querySelectorAll("[data-filter-group-all],[data-filter-group-none]").forEach((button) => button.addEventListener("click", () => {
          const show = button.hasAttribute("data-filter-group-all");
          const group = (graphFilterGroups(types).find((entry) => entry[0] === (button.dataset.filterGroupAll || button.dataset.filterGroupNone)) || [])[1] || [];
          for (const type of group) { delete graphExcludedValues[type]; show ? activeGraphTypes.add(type) : activeGraphTypes.delete(type); }
          renderGraphFilterSurfaces();
        }));
        panel.querySelectorAll("[data-filter-search]").forEach((input) => input.addEventListener("input", () => {
          graphFilterSearches[input.dataset.filterSearch] = input.value;
          const caret = input.selectionStart;
          renderGraphFilterPanel();
          const field = panel.querySelector("[data-filter-search]");
          field?.focus(); field?.setSelectionRange(caret, caret);
        }));
        panel.querySelectorAll("[data-filter-bulk]").forEach((button) => button.addEventListener("click", () => {
          const type = button.dataset.type;
          if (button.dataset.filterBulk === "all") toggleGraphTypeValues(type, true);
          else if (button.dataset.filterBulk === "none") toggleGraphTypeValues(type, false);
          else {
            const search = normalizeFilterText(graphFilterSearches[type] || "");
            graphExcludedValues[type] = new Set(graphValuesForType(type).filter((value) => !normalizeFilterText(value.label).includes(search)).map((value) => value.id));
            if (!graphExcludedValues[type].size) delete graphExcludedValues[type];
            activeGraphTypes.add(type);
            renderGraphFilterSurfaces();
          }
        }));
        panel.querySelectorAll("[data-filter-node]").forEach((input) => input.addEventListener("change", () => {
          const type = input.dataset.filterType;
          if (input.checked && !activeGraphTypes.has(type)) {
            // Showing one value of a hidden type shows only that value.
            graphExcludedValues[type] = new Set(graphValuesForType(type).map((value) => value.id).filter((id) => id !== input.dataset.filterNode));
            activeGraphTypes.add(type);
            renderGraphFilterSurfaces();
            return;
          }
          toggleGraphValue(type, input.dataset.filterNode, input.checked);
        }));
        panel.querySelectorAll("[data-filter-details]").forEach((details) => details.addEventListener("toggle", () => { details.open ? graphFilterOpenDetails.add(details.dataset.filterDetails) : graphFilterOpenDetails.delete(details.dataset.filterDetails); }));
        panel.querySelectorAll("[data-relation-quick]").forEach((button) => button.addEventListener("click", () => setGraphRelationQuickMode(button.dataset.relationQuick)));
        panel.querySelectorAll("[data-relation-category]").forEach((input) => input.addEventListener("change", () => toggleGraphRelationCategory(input.dataset.relationCategory, input.checked)));
        panel.querySelector("#graphFocusEntity")?.addEventListener("change", (event) => {
          const id = event.target.value || undefined;
          if (!id) { clearGraphFocus(); return; }
          focusedNodeId = id;
          if (graphPerspective === "map") setGraphPerspective("focus");
          renderGraphFilterPanel();
          renderGraph();
        });
        panel.querySelector("#graphDepth")?.addEventListener("change", (event) => { graphDepth = Number(event.target.value) || 0; renderGraph(); });
        panel.querySelectorAll("[data-graph-focus]").forEach((button) => button.addEventListener("click", () => setGraphFocusThreshold(button.dataset.graphFocus)));
      }

      function bindGraphFilterPanelToggle() {
        document.querySelector("#graphFilterHead")?.addEventListener("click", (event) => {
          if (event.target.closest("#resetGraphFilters")) return;
          toggleGraphFilterPanel();
        });
        document.querySelector("#collapseGraphFilters")?.addEventListener("click", (event) => {
          event.stopPropagation();
          toggleGraphFilterPanel();
        });
      }

      function toggleGraphFilterPanel(open = !graphFilterPanelOpen) {
        graphFilterPanelOpen = open;
        renderGraphFilterPanel();
        // The list keeps the Filters column beside it, like the graph.
        document.querySelector('[data-panel="map"]')?.classList.toggle("memory-filters-open", Boolean(memoryExplorer?.isList?.()) && open);
        memoryExplorer?.syncFilterToggle?.();
        scheduleGraphFiltersSave();
      }

      // Filters that change what the graph shows: hidden or partly filtered
      // types, a narrowed relation set, a focus level. Shown on the Filters button.
      function activeGraphFilterCount() {
        const counts = graphTypeCounts();
        let count = 0;
        for (const type of typeOrder) {
          if (!(counts.get(type) || 0) || type === "source") continue;
          if (!activeGraphTypes.has(type) || graphExcludedValues[type]?.size) count += 1;
        }
        if (graphRelationQuickMode !== "all") count += 1;
        if (graphFocusThreshold !== "informational") count += 1;
        return count;
      }

      function renderGraphFilterToggle() {
        const button = document.querySelector("#toggleGraphFilters");
        if (!button) return;
        button.classList.toggle("active", graphFilterPanelOpen);
        button.setAttribute("aria-expanded", graphFilterPanelOpen ? "true" : "false");
        button.title = graphFilterPanelOpen ? "Close graph filters" : "Open graph filters";
      }

      function graphFilterWheelTarget(target, deltaY) {
        const candidates = [];
        const nested = target?.closest?.(".filter-values");
        const panel = document.querySelector("#graphFilterPanel");
        if (nested) candidates.push(nested);
        if (panel) candidates.push(panel);
        for (const candidate of candidates) {
          const maxScroll = candidate.scrollHeight - candidate.clientHeight;
          if (maxScroll <= 1) continue;
          if (deltaY < 0 && candidate.scrollTop > 0) return candidate;
          if (deltaY > 0 && candidate.scrollTop < maxScroll) return candidate;
        }
        return candidates.find((candidate) => candidate.scrollHeight - candidate.clientHeight > 1);
      }

      // The Focus controls (focused entity, depth, focus level) are node filters,
      // so they live at the top of the filter panel rather than in the toolbar.
      function renderGraphFocusSection() {
        if (graphPerspective !== "map") ensureFocusedNode(state.graph);
        const nodes = focusSelectableNodes(state.graph);
        const options = ['<option value="">None (overview)</option>'].concat(nodes.slice(0, 400).map((node) =>
          '<option value="' + escapeAttr(node.id) + '"' + (node.id === focusedNodeId ? " selected" : "") + '>' + escapeHtml(compactLabel(node.label, 34)) + '</option>'
        )).join("");
        const depthOptions = [["0", "All levels"], ["1", "1 level"], ["2", "2 levels"], ["3", "3 levels"]].map((entry) =>
          '<option value="' + entry[0] + '"' + (String(graphDepth) === entry[0] ? " selected" : "") + '>' + entry[1] + '</option>'
        ).join("");
        const levels = [["primary", "Primary"], ["supporting", "Supporting"], ["informational", "All"]].map((entry) =>
          '<button type="button" data-graph-focus="' + entry[0] + '"' + (graphFocusThreshold === entry[0] ? ' class="active"' : "") + '>' + entry[1] + '</button>'
        ).join("");
        return '<section class="filter-section focus-section">' +
          '<div class="filter-section-head">' +
          '<button class="filter-section-toggle" type="button"><i class="dot" style="background:var(--accent-soft-border)"></i><span class="filter-section-title">Focus</span><span class="filter-section-count">' + (focusedNodeId ? "on" : "off") + '</span></button>' +
          '</div>' +
          '<div class="filter-section-body">' +
          '<label class="focus-field" title="Entity at the center of the focus perspective"><span>Entity</span><select class="control" id="graphFocusEntity">' + options + '</select></label>' +
          '<label class="focus-field" title="Hierarchy levels kept around the focused entity"><span>Depth</span><select class="control" id="graphDepth">' + depthOptions + '</select></label>' +
          '<div class="focus-field" title="Filter nodes by focus level"><span>Level</span><div class="focus-filter" id="graphFocusFilter">' + levels + '</div></div>' +
          '</div></section>';
      }

      function renderGraphFilterSection(type, count) {
        const values = graphValuesForType(type);
        const excluded = graphExcludedValues[type] || new Set();
        const relationSection = type === RELATION_FILTER_TYPE;
        const search = graphFilterSearches[type] || "";
        const expanded = graphExpandedFilterTypes.has(type);
        const checkedCount = graphCheckedCountForType(type);
        const active = graphFilterSectionActive(type);
        const title = graphFilterSectionTitle(type);
        const filteredValues = values.filter((value) => !search || value.label.toLowerCase().includes(search) || value.id.toLowerCase().includes(search));
        const valueRows = filteredValues.slice(0, 180).map((value) => {
          const checked = relationSection ? graphRelationTypeChecked(value.id) : !excluded.has(value.id);
          return '<label class="filter-value" title="' + escapeAttr(value.label) + '"><input type="checkbox" data-filter-type="' + escapeAttr(type) + '" data-filter-node="' + escapeAttr(value.id) + '"' + (checked ? " checked" : "") + '><span>' + escapeHtml(value.label) + '</span><small>' + escapeHtml(value.provider || "") + '</small></label>';
        }).join("");
        const relationCategoryControls = relationSection ? renderRelationCategoryFilters() : "";
        const preciseFilters =
          '<input class="filter-search" data-filter-search="' + escapeAttr(type) + '" placeholder="Search ' + escapeAttr(title) + '" value="' + escapeAttr(search) + '">' +
          '<div class="filter-values">' +
          (valueRows || '<div class="filter-value"><span>No values</span><small></small></div>') +
          '<label class="filter-value select-all"><input type="checkbox" data-filter-select-all="' + escapeAttr(type) + '"' + (checkedCount === count && active ? " checked" : "") + '><span>Select all</span><small>' + escapeHtml(String(count)) + '</small></label>' +
          '</div>';
        const relationPreciseFilters = relationSection
          ? '<div class="relation-type-box"><div class="relation-type-head"><strong>Precise relation types</strong><small>Check individual predicates such as depends_on, owns, part_of or related_to.</small></div>' + preciseFilters + '</div>'
          : preciseFilters;
        const relationQuickControls = relationSection
          ? '<div class="relation-quick" title="' + escapeAttr(graphRelationQuickDescription()) + '"><span>Preset</span>' +
            [["important", "Important"], ["all", "All"], ["custom", "Custom"]].map((entry) =>
              '<button type="button" data-relation-quick="' + entry[0] + '"' + (graphRelationQuickMode === entry[0] ? ' class="active"' : "") + '>' + entry[1] + '</button>'
            ).join("") +
            '</div>'
          : "";
        const body = expanded
          ? '<div class="filter-section-body">' +
            relationQuickControls +
            relationPreciseFilters +
            relationCategoryControls +
            '</div>'
          : "";
        const emptySection = !relationSection && count === 0;
        return '<section class="filter-section' + (active ? "" : " off") + (emptySection ? " empty" : "") + '">' +
          '<div class="filter-section-head" data-filter-section-row="' + escapeAttr(type) + '" title="' + (expanded ? "Close " : "Open ") + escapeAttr(title) + ' filters">' +
          '<button class="filter-section-toggle" type="button" data-filter-section-toggle="' + escapeAttr(type) + '"><i class="dot" style="background:' + escapeAttr(graphFilterSectionColor(type)) + '"></i><span class="filter-section-title">' + escapeHtml(title) + '</span><span class="filter-section-count">' + escapeHtml(active ? checkedCount + "/" + count : "off") + '</span><span class="filter-section-caret">' + (expanded ? "▲" : "▼") + '</span></button>' +
          '<button class="filter-section-state" type="button" data-filter-type-state="' + escapeAttr(type) + '">' + (active ? "Hide" : "Show") + '</button>' +
          '</div>' +
          body +
          '</section>';
      }

      function renderRelationCategoryFilters() {
        const summaries = relationCategorySummaries();
        const visible = summaries.filter((summary) => summary.edgeCount > 0 || graphSelectedRelationCategories.has(summary.id) || IMPORTANT_RELATION_CATEGORIES.has(summary.id));
        const preset = graphRelationQuickMode === "important"
          ? "Important preset = Structural + Ownership + Dependency"
          : graphRelationQuickMode === "all"
            ? "All relation categories are visible"
            : graphRelationQuickDescription();
        const rows = visible.map((summary) => {
          const checked = graphRelationCategoryChecked(summary.id);
          const typeList = summary.types.length ? summary.types.map((entry) => entry.type + " (" + String(entry.count) + ")").join(", ") : "No relation type in this graph";
          return '<label class="relation-category-option' + (checked ? " active" : "") + '" title="' + escapeAttr(typeList) + '">' +
            '<input type="checkbox" data-relation-category="' + escapeAttr(summary.id) + '"' + (checked ? " checked" : "") + '>' +
            '<span><strong>' + escapeHtml(relationCategoryName(summary.id)) + '</strong><small>' + escapeHtml(String(summary.edgeCount)) + ' links</small><em>' + escapeHtml(typeList) + '</em></span>' +
            '</label>';
        }).join("");
        return '<div class="relation-category-box">' +
          '<div class="relation-category-head"><strong>Relation categories</strong><small>' + escapeHtml(preset) + '</small></div>' +
          '<div class="relation-category-list">' + (rows || '<div class="relation-category-empty">No relations in this graph.</div>') + '</div>' +
          '</div>';
      }

      function graphRelationCategoryChecked(category) {
        if (graphRelationQuickMode === "all") return true;
        if (graphRelationQuickMode === "important") return IMPORTANT_RELATION_CATEGORIES.has(category);
        return graphSelectedRelationCategories.has(category);
      }

      function graphRelationTypeChecked(type) {
        const category = relationCategoryForType(type);
        if (graphRelationQuickMode === "all") return true;
        if (graphRelationQuickMode === "important") return IMPORTANT_RELATION_CATEGORIES.has(category);
        if (!graphSelectedRelationCategories.has(category)) return false;
        return graphRelationValueMode === "selected" ? graphSelectedRelationTypes.has(type) : true;
      }

      function relationCategorySummaries() {
        const summaries = new Map(RELATION_CATEGORY_ORDER.map((category) => [category, { id: category, edgeCount: 0, typeCounts: new Map(), types: [] }]));
        for (const edge of state.graph.edges || []) {
          const edgeCategories = new Set();
          for (const type of edgeRelationTypes(edge)) {
            const category = relationCategoryForType(type);
            if (!summaries.has(category)) summaries.set(category, { id: category, edgeCount: 0, typeCounts: new Map(), types: [] });
            const summary = summaries.get(category);
            summary.typeCounts.set(type, (summary.typeCounts.get(type) || 0) + 1);
            edgeCategories.add(category);
          }
          for (const category of edgeCategories) {
            const summary = summaries.get(category);
            if (summary) summary.edgeCount += 1;
          }
        }
        const ordered = [];
        const pushSummary = (summary) => {
          summary.types = Array.from(summary.typeCounts.entries())
            .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
            .map(([type, count]) => ({ type, count }));
          ordered.push(summary);
        };
        for (const category of RELATION_CATEGORY_ORDER) {
          const summary = summaries.get(category);
          if (summary) pushSummary(summary);
        }
        for (const [category, summary] of summaries.entries()) {
          if (!RELATION_CATEGORY_ORDER.includes(category)) pushSummary(summary);
        }
        return ordered;
      }

      function toggleGraphFilterSection(type) {
        if (!graphFilterSectionExists(type)) return;
        selectedGraphFilterType = type;
        if (graphExpandedFilterTypes.has(type)) {
          graphExpandedFilterTypes.delete(type);
        } else {
          graphExpandedFilterTypes.add(type);
        }
        renderGraphFilterPanel();
        scheduleGraphFiltersSave();
      }

      function toggleGraphTypeValues(type, checked) {
        type = graphViewTypeForType(type);
        if (!graphFilterSectionExists(type)) return;
        if (type === RELATION_FILTER_TYPE) {
          graphRelationQuickMode = "custom";
          graphSelectedRelationCategories = checked ? new Set(RELATION_CATEGORY_ORDER) : new Set();
          graphRelationValueMode = checked ? "all" : "selected";
          graphSelectedRelationTypes = new Set();
          renderGraphFilterSurfaces();
          return;
        }
        if (checked) {
          delete graphExcludedValues[type];
          delete graphFilterSearches[type];
          activeGraphTypes.add(type);
        } else {
          graphExcludedValues[type] = new Set(graphValuesForType(type).map((value) => value.id));
          activeGraphTypes.add(type);
        }
        renderGraphFilterSurfaces();
      }

      function graphCheckedCountForType(type) {
        const values = graphValuesForType(type);
        if (type === RELATION_FILTER_TYPE) {
          if (graphRelationQuickMode === "all") return values.length;
          if (graphRelationQuickMode === "important") {
            return values.filter((value) => IMPORTANT_RELATION_CATEGORIES.has(relationCategoryForType(value.id))).length;
          }
          const categoryFiltered = values.filter((value) => graphSelectedRelationCategories.has(relationCategoryForType(value.id)));
          return graphRelationValueMode === "selected"
            ? categoryFiltered.filter((value) => graphSelectedRelationTypes.has(value.id)).length
            : categoryFiltered.length;
        }
        const excluded = graphExcludedValues[type];
        return excluded && excluded.size ? values.filter((value) => !excluded.has(value.id)).length : values.length;
      }

      function renderGraphFilterSurfaces() {
        renderLegend();
        renderGraphFilterPanel();
        renderGraphRelationQuickControls();
        renderGraph();
        scheduleGraphFiltersSave();
      }

      function applyGraphFilterAction(action, type) {
        type = graphViewTypeForType(type);
        if (type === RELATION_FILTER_TYPE) {
          graphRelationQuickMode = action === "show-type" || action === "all-values" ? "all" : "custom";
          if (action === "show-type" || action === "all-values") {
            graphRelationValueMode = "all";
            graphSelectedRelationTypes = new Set();
            graphSelectedRelationCategories = new Set(RELATION_CATEGORY_ORDER);
          } else if (action === "hide-type" || action === "no-values") {
            graphRelationValueMode = "selected";
            graphSelectedRelationTypes = new Set();
            graphSelectedRelationCategories = new Set(RELATION_CATEGORY_ORDER);
          }
          renderGraphFilterSurfaces();
          return;
        }
        if (action === "show-type") {
          activeGraphTypes.add(type);
        } else if (action === "hide-type") {
          activeGraphTypes.delete(type);
        } else if (action === "all-values") {
          delete graphExcludedValues[type];
          activeGraphTypes.add(type);
        } else if (action === "no-values") {
          graphExcludedValues[type] = new Set(graphValuesForType(type).map((value) => value.id));
          activeGraphTypes.add(type);
        }
        renderGraphFilterSurfaces();
      }

      function toggleGraphValue(type, nodeId, checked) {
        type = graphViewTypeForType(type);
        if (type === RELATION_FILTER_TYPE) {
          toggleGraphRelationType(nodeId, checked);
          return;
        }
        activeGraphTypes.add(type);
        const excluded = graphExcludedValues[type] || new Set();
        if (checked) {
          excluded.delete(nodeId);
        } else {
          excluded.add(nodeId);
        }
        if (excluded.size) {
          graphExcludedValues[type] = excluded;
        } else {
          delete graphExcludedValues[type];
        }
        renderGraphFilterSurfaces();
      }

      function matchesGraphValueFilter(node) {
        return !graphExcludedValues[graphViewType(node)]?.has(node.id);
      }

      function toggleGraphRelationType(relationType, checked) {
        const values = graphRelationValues();
        const previousMode = graphRelationQuickMode;
        graphRelationQuickMode = "custom";
        graphSelectedRelationCategories = relationCategorySelectionForMode(previousMode);
        if (graphRelationValueMode !== "selected") {
          graphSelectedRelationTypes = new Set(values.map((value) => value.id));
          graphRelationValueMode = "selected";
        }
        if (checked) {
          graphSelectedRelationTypes.add(relationType);
          graphSelectedRelationCategories.add(relationCategoryForType(relationType));
        } else {
          graphSelectedRelationTypes.delete(relationType);
        }
        graphExpandedFilterTypes.add(RELATION_FILTER_TYPE);
        renderGraphFilterSurfaces();
      }

      function toggleGraphRelationCategory(category, checked) {
        if (!RELATION_CATEGORY_ORDER.includes(category)) return;
        const previousMode = graphRelationQuickMode;
        graphRelationQuickMode = "custom";
        graphSelectedRelationCategories = relationCategorySelectionForMode(previousMode);
        if (checked) {
          graphSelectedRelationCategories.add(category);
        } else {
          graphSelectedRelationCategories.delete(category);
        }
        graphExpandedFilterTypes.add(RELATION_FILTER_TYPE);
        renderGraphFilterSurfaces();
      }

      function matchesGraphRelationFilter(edge) {
        if (graphRelationQuickMode === "all") return true;
        if (graphRelationQuickMode === "important") return edgeHasImportantRelation(edge);
        const types = edgeRelationTypes(edge);
        const selectedTypes = types.filter((type) => graphSelectedRelationCategories.has(relationCategoryForType(type)));
        if (!selectedTypes.length) return false;
        if (graphRelationValueMode !== "selected") return true;
        return selectedTypes.some((type) => graphSelectedRelationTypes.has(type));
      }

      function graphTypeCounts() {
        const counts = new Map();
        for (const node of state.graph.nodes || []) {
          const type = graphViewType(node);
          counts.set(type, (counts.get(type) || 0) + 1);
        }
        return counts;
      }

      function graphValuesForType(type) {
        if (type === RELATION_FILTER_TYPE) return graphRelationValues();
        return (state.graph.nodes || [])
          .filter((node) => graphViewType(node) === type)
          .sort((left, right) => left.label.localeCompare(right.label));
      }

      function graphFilterSectionOrder(counts) {
        // Every taxonomy type keeps a section even with no loaded node — hiding
        // empty categories made whole entity kinds look unfilterable. Populated
        // categories come first, empty ones after, both in taxonomy order.
        const populated = typeOrder.filter((type) => (counts.get(type) || 0) > 0 || graphExcludedValues[type]?.size);
        const empty = typeOrder.filter((type) => !populated.includes(type));
        const visible = [...populated, ...empty];
        const relationCount = graphRelationValues().length;
        if (relationCount > 0 || graphRelationValueMode === "selected") {
          visible.push(RELATION_FILTER_TYPE);
        }
        return visible;
      }

      function graphFilterSectionExists(type) {
        return type === RELATION_FILTER_TYPE || typeOrder.includes(type);
      }

      function graphFilterSectionActive(type) {
        return type === RELATION_FILTER_TYPE ? graphCheckedCountForType(type) > 0 : activeGraphTypes.has(type);
      }

      function graphFilterSectionTitle(type) {
        if (type === RELATION_FILTER_TYPE) return "Relation types";
        return typeLabel(type);
      }

      function graphFilterSectionColor(type) {
        return type === RELATION_FILTER_TYPE ? "var(--edge-default)" : colors[type] || "var(--muted)";
      }

      function graphRelationValues() {
        const counts = new Map();
        for (const edge of state.graph.edges || []) {
          const type = graphRelationType(edge);
          counts.set(type, (counts.get(type) || 0) + 1);
        }
        return Array.from(counts.entries())
          .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
          .map(([type, count]) => ({ id: type, label: type, provider: relationCategoryLabel(type) + " · " + String(count) }));
      }

      // Accepts both the current shape ({ excludedValues }) and the legacy
      // inclusion shape ({ valueMode, selectedValues }); legacy selections are
      // converted to exclusions against the values currently in the graph, so
      // entities created after the filter was saved stay visible.
      function normalizedExcludedValues(saved) {
        const result = {};
        if (!saved || typeof saved !== "object") return result;
        if (saved.excludedValues && typeof saved.excludedValues === "object") {
          for (const [rawType, ids] of Object.entries(saved.excludedValues)) {
            const type = graphViewTypeForType(rawType);
            if (!typeOrder.includes(type) || !Array.isArray(ids) || !ids.length) continue;
            result[type] = (result[type] || []).concat(ids.map((id) => String(id)));
          }
          return result;
        }
        const valueMode = saved.valueMode || {};
        const selectedValues = saved.selectedValues || {};
        for (const type of typeOrder) {
          const legacyTypes = rawTypeOrder.filter((rawType) => graphViewTypeForType(rawType) === type);
          if (valueMode[type] !== "selected" && !legacyTypes.some((rawType) => valueMode[rawType] === "selected")) continue;
          const legacySelected = new Set(legacyTypes.flatMap((rawType) => Array.isArray(selectedValues[rawType]) ? selectedValues[rawType] : []));
          (Array.isArray(selectedValues[type]) ? selectedValues[type] : []).forEach((id) => legacySelected.add(id));
          const excluded = graphValuesForType(type).map((value) => value.id).filter((id) => !legacySelected.has(id));
          if (excluded.length) result[type] = excluded;
        }
        return result;
      }

      function hydrateGraphFilters(saved, options = {}) {
        if (options.preserveLocal) {
          return;
        }
        if (!saved || typeof saved !== "object") {
          return;
        }
        // Deterministic reset: a field absent from the saved payload falls back to its
        // default rather than keeping the value from a previously applied view. Otherwise
        // switching views leaks stale focus/group/layout/level settings (an empty
        // activeTypes array is respected — it means "all types deselected").
        activeGraphTypes.clear();
        for (const type of Array.isArray(saved.activeTypes) ? saved.activeTypes : typeOrder) {
          const viewType = graphViewTypeForType(type);
          if (typeOrder.includes(viewType)) activeGraphTypes.add(viewType);
        }
        const savedSelectedType = graphViewTypeForType(saved.selectedType);
        if (savedSelectedType && graphFilterSectionExists(savedSelectedType)) {
          selectedGraphFilterType = savedSelectedType;
        }
        if (typeof saved.panelOpen === "boolean") {
          graphFilterPanelOpen = saved.panelOpen;
        }
        if (Array.isArray(saved.expandedTypes)) {
          graphExpandedFilterTypes.clear();
          for (const type of saved.expandedTypes) {
            const viewType = graphViewTypeForType(type);
            if (graphFilterSectionExists(viewType)) graphExpandedFilterTypes.add(viewType);
          }
        }
        for (const key of Object.keys(graphExcludedValues)) delete graphExcludedValues[key];
        const excludedValues = normalizedExcludedValues(saved);
        for (const [type, ids] of Object.entries(excludedValues)) {
          if (ids.length) graphExcludedValues[type] = new Set(ids);
        }
        graphHiddenMode = saved.hiddenMode === "fade" ? "fade" : "hide";
        document.querySelectorAll("[data-hidden-mode]").forEach((button) => {
          button.classList.toggle("active", button.dataset.hiddenMode === graphHiddenMode);
        });
        graphPinnedNodeIds = new Set(Array.isArray(saved.pinnedNodes) ? saved.pinnedNodes.map((id) => String(id)) : []);
        graphRelationValueMode = saved.relationValueMode === "selected" ? "selected" : "all";
        graphSelectedRelationTypes = new Set(Array.isArray(saved.selectedRelationTypes) ? saved.selectedRelationTypes : []);
        graphSelectedRelationCategories = new Set(
          Array.isArray(saved.selectedRelationCategories)
            ? saved.selectedRelationCategories.filter((category) => RELATION_CATEGORY_ORDER.includes(category))
            : RELATION_CATEGORY_ORDER
        );
        // Set-or-default (never leave a previous view's value in place).
        graphFocusThreshold = FOCUS_LEVEL_ORDER.includes(saved.focusThreshold) ? saved.focusThreshold : "informational";
        graphGroupMode = ["none", "auto", "by_type"].includes(saved.groupMode) ? saved.groupMode : "none";
        graphLayoutMode = ["force", "hierarchy", "circle", "grid"].includes(saved.layoutMode) ? saved.layoutMode : "force";
        graphRelationQuickMode = ["important", "all", "custom"].includes(saved.relationQuickMode) ? saved.relationQuickMode : "all";
        // activeGraphViewId is not part of a view's own payload; only adopt it when present.
        if (typeof saved.activeGraphViewId === "string" && saved.activeGraphViewId) {
          activeGraphViewId = saved.activeGraphViewId;
        }
        graphExpandedTypeGroups.clear();
        for (const key of Array.isArray(saved.expandedTypeGroups) ? saved.expandedTypeGroups : []) {
          if (String(key).startsWith("type:")) graphExpandedTypeGroups.add(String(key));
        }
        graphCollapsedTypeGroups.clear();
        for (const key of Array.isArray(saved.collapsedTypeGroups) ? saved.collapsedTypeGroups : []) {
          if (String(key).startsWith("type:")) graphCollapsedTypeGroups.add(String(key));
        }
        // Containment is on unless turned off; a view also brings back the level it was saved at.
        const containment = saved.containment && typeof saved.containment === "object" ? saved.containment : {};
        graphContainmentOn = containment.on !== false;
        graphContainmentShare = containment.share !== false;
        graphContainmentGroup = containment.group !== false;
        graphLevelPath = Array.isArray(containment.level) ? containment.level.map(String).slice(0, 12) : [];
        graphPinnedOut = new Set(Array.isArray(containment.pinnedOut) ? containment.pinnedOut.map(String) : []);
        graphShowSources = saved.showSources === true;
        graphSideSelection = undefined;
        // Colours and shapes belong to the whole memory, not to a view.
        if (saved.appearance && typeof saved.appearance === "object") {
          graphAppearance = sanitizeGraphAppearance(saved.appearance);
          applyCockpitTheme();
        }
      }

      function serializeGraphFilters() {
        const excludedValues = {};
        for (const [type, values] of Object.entries(graphExcludedValues)) {
          if (values.size) excludedValues[type] = Array.from(values);
        }
        return {
          memory: memoryExplorer?.snapshot(),
          activeTypes: Array.from(activeGraphTypes),
          excludedValues,
          hiddenMode: graphHiddenMode,
          pinnedNodes: Array.from(graphPinnedNodeIds),
          relationValueMode: graphRelationValueMode,
          selectedRelationTypes: Array.from(graphSelectedRelationTypes),
          selectedRelationCategories: Array.from(graphSelectedRelationCategories),
          focusThreshold: graphFocusThreshold,
          groupMode: graphGroupMode,
          layoutMode: graphLayoutMode,
          activeGraphViewId: activeGraphViewId,
          relationQuickMode: graphRelationQuickMode,
          expandedTypeGroups: Array.from(graphExpandedTypeGroups),
          collapsedTypeGroups: Array.from(graphCollapsedTypeGroups),
          selectedType: selectedGraphFilterType,
          panelOpen: graphFilterPanelOpen,
          expandedTypes: Array.from(graphExpandedFilterTypes),
          containment: { on: graphContainmentOn, share: graphContainmentShare, group: graphContainmentGroup, level: graphLevelPath.slice(), pinnedOut: Array.from(graphPinnedOut) },
          showSources: graphShowSources,
          appearance: graphAppearance
        };
      }

      function scheduleGraphFiltersSave() {
        window.clearTimeout(graphFilterSaveTimer);
        graphFilterSaveTimer = window.setTimeout(() => {
          vscode?.postMessage({ type: "saveGraphFilters", payload: serializeGraphFilters() });
        }, 350);
      }

      function activeGraphView() {
        return graphViews.find((view) => view.id === activeGraphViewId);
      }

      // Context view identity and revision are persistence metadata. They change
      // after every successful save and must not make an otherwise identical
      // local draft look dirty forever.
      function comparableGraphViewContext(value) {
        if (!value || typeof value !== "object") return undefined;
        const comparable = normalizeContextScopeDraft(value);
        delete comparable.viewId;
        delete comparable.viewVersion;
        delete comparable.updatedAt;
        return comparable;
      }

      // A saved view is the full visual state minus camera and panel chrome.
      function serializeGraphView() {
        const filters = serializeGraphFilters();
        delete filters.memory;
        delete filters.panelOpen;
        delete filters.selectedType;
        delete filters.expandedTypes;
        delete filters.activeGraphViewId;
        delete filters.appearance;
        return {
          filters,
          perspective: graphPerspective,
          depth: graphDepth,
          selfLinks: selfLinksMode,
          focusedNodeId: focusedNodeId || undefined,
          memory: memoryExplorer?.snapshot(),
          context: comparableGraphViewContext(contextScopeDraft)
        };
      }

      function applyGraphView(view) {
        const payload = view?.payload || {};
        memoryExplorer?.apply(payload.memory);
        hydrateGraphFilters(payload.filters || {});
        setGraphPerspective(payload.perspective || "map");
        graphDepth = Number(payload.depth) || 0;
        selfLinksMode = payload.selfLinks === "fade" || payload.selfLinks === "hide" ? payload.selfLinks : "show";
        document.querySelectorAll("[data-self-links]").forEach((button) => button.classList.toggle("active", button.dataset.selfLinks === selfLinksMode));
        focusedNodeId = payload.focusedNodeId || undefined;
        const filterInput = document.querySelector("#filter");
        if (filterInput) filterInput.value = payload.textFilter || "";
        const savedContext = view?.context || payload.context || { mode: "guided", selectedEntities: [] };
        if (savedContext) {
          contextScopeDraft = normalizeContextScopeDraft(savedContext);
          contextScopeDraftDirty = false;
          contextScopeActivated = Boolean(state.contextScope?.scope?.viewId === view.id && state.contextScope?.scope?.viewVersion === view.version);
          contextScopeCounts = { entities: 0, captures: 0, sources: 0 };
          contextScopePreviewDetails = undefined;
          contextPackHistory = [];
          selectedContextPack = undefined;
          contextPackOutdated = false;
          renderContextScopePanel();
          previewContextScopeDraft();
          if (graphSelectionMode === "context") requestContextPackHistory();
        }
        renderFocusSelector();
        renderGraphFilterPanel();
        renderGraphFocusFilter();
        renderGraphGroupControls();
        renderGraphRelationQuickControls();
        renderGraph();
      }

      // Stable stringify for dirty-compare: object keys sorted, string arrays
      // treated as sets for filters, but columnOrder retains its display order.
      function stableGraphViewString(value, field) {
        if (Array.isArray(value)) {
          const items = value.map(item => stableGraphViewString(item));
          if (field !== "columnOrder" && value.every((item) => typeof item === "string")) items.sort();
          return "[" + items.join(",") + "]";
        }
        if (value && typeof value === "object") {
          return "{" + Object.keys(value).filter((key) => key !== "updatedAt" || field === "widths").sort().map((key) => {
            const item = value[key];
            if (item === undefined) return "";
            return JSON.stringify(key) + ":" + stableGraphViewString(item, key);
          }).filter(Boolean).join(",") + "}";
        }
        return JSON.stringify(value === undefined ? null : value);
      }

      // Views saved before the exclusion model carry inclusion lists; compare
      // them through the same normalization used by hydrate so applying an old
      // view does not immediately read as dirty.
      function normalizedGraphViewPayload(payload) {
        const filters = payload && typeof payload.filters === "object" && payload.filters ? { ...payload.filters } : {};
        delete filters.memory;
        const excludedValues = normalizedExcludedValues(filters);
        delete filters.valueMode;
        delete filters.selectedValues;
        filters.excludedValues = excludedValues;
        if (filters.hiddenMode !== "fade") filters.hiddenMode = "hide";
        if (!Array.isArray(filters.pinnedNodes)) filters.pinnedNodes = [];
        const defaults = { activeTypes: typeOrder, relationValueMode: "all", selectedRelationTypes: [], selectedRelationCategories: RELATION_CATEGORY_ORDER, focusThreshold: "informational", groupMode: "none", layoutMode: "force", relationQuickMode: "all", expandedTypeGroups: [], collapsedTypeGroups: [], showSources: false };
        for (const [key, value] of Object.entries(defaults)) if (filters[key] === undefined) filters[key] = value;
        for (const key of ["panelOpen", "selectedType", "expandedTypes", "activeGraphViewId", "appearance"]) delete filters[key];
        // Going inside or up does not change a view; the containment switches and pins do.
        const containment = filters.containment && typeof filters.containment === "object" ? filters.containment : {};
        filters.containment = { on: containment.on !== false, share: containment.share !== false, group: containment.group !== false, pinnedOut: Array.isArray(containment.pinnedOut) ? containment.pinnedOut.map(String).sort() : [] };
        const normalized = { perspective: "map", depth: 0, selfLinks: "show", ...payload, filters, memory: memoryExplorer?.sanitize(payload?.memory), context: comparableGraphViewContext(payload?.context) };
        delete normalized.textFilter;
        return normalized;
      }

      function graphViewIsDirty() {
        const view = activeGraphView();
        if (!view) return false;
        const current = normalizedGraphViewPayload(serializeGraphView());
        const saved = normalizedGraphViewPayload({ ...(view.payload || {}), context: view.context || view.payload?.context });
        if (!view.context && !view.payload?.context) { delete current.context; delete saved.context; }
        return stableGraphViewString(current) !== stableGraphViewString(saved);
      }

      function graphViewVisualIsDirty() {
        const view = activeGraphView();
        if (!view) return false;
        const current = normalizedGraphViewPayload(serializeGraphView());
        const saved = normalizedGraphViewPayload({ ...(view.payload || {}), context: view.context });
        delete current.context;
        delete saved.context;
        return stableGraphViewString(current) !== stableGraphViewString(saved);
      }

      function memoryViewLabel(view) {
        return /^(all|tout)$/i.test(String(view.name).trim()) ? "Overview — " + (view.payload?.memory?.layout === "list" ? "tableau" : "graphe") : view.name;
      }

      function renderGraphViewControls() {
        const select = document.querySelector("#graphViewPreset");
        if (!select) return;
        if (activeGraphViewId && !graphViews.some((view) => view.id === activeGraphViewId)) {
          activeGraphViewId = undefined;
        }
        const dirty = graphViewIsDirty();
        let html = '<option value="">☷ Whole memory</option>';
        for (const view of graphViews) {
          const isActive = view.id === activeGraphViewId;
          html += '<option value="' + escapeAttr(view.id) + '"' + (isActive ? " selected" : "") + '>' + (view.payload?.memory?.layout === "list" ? "☷ " : "⌘ ") + escapeHtml(memoryViewLabel(view)) + (isActive && dirty ? " ●" : "") + '</option>';
        }
        select.innerHTML = html;
        select.value = activeGraphViewId || "";
        select.classList.toggle("dirty", dirty);
        select.title = dirty
          ? "Filters differ from this saved view — ✓ updates it, ＋ saves them as a new view"
          : "Saved graph views — presets of every graph filter for a task or topic";
        const updateBtn = document.querySelector("#graphViewUpdate");
        if (updateBtn) updateBtn.style.display = activeGraphViewId && dirty ? "" : "none";
        const renameBtn = document.querySelector("#graphViewRename");
        if (renameBtn) renameBtn.style.display = activeGraphViewId ? "" : "none";
        const duplicateBtn = document.querySelector("#graphViewDuplicate");
        if (duplicateBtn) duplicateBtn.style.display = activeGraphViewId ? "" : "none";
        const compareBtn = document.querySelector("#graphViewCompare");
        if (compareBtn) compareBtn.style.display = activeGraphViewId && graphViews.length > 1 ? "" : "none";
        const deleteBtn = document.querySelector("#graphViewDelete");
        if (deleteBtn) deleteBtn.style.display = activeGraphViewId ? "" : "none";
        memoryExplorer?.refreshViews();
        renderMemoryAccessStatus();
      }

      function parseEntityRefString(ref) {
        const index = String(ref || "").indexOf(":");
        if (index <= 0) return undefined;
        return { kind: ref.slice(0, index), id: ref.slice(index + 1) };
      }

      function refLabel(ref) {
        const node = (state.graph?.nodes || []).find((candidate) => entityRefForNode(candidate) === ref);
        return node?.label || ref;
      }

      function initContextScopeFromState() {
        const stored = state.contextScope && state.contextScope.scope ? state.contextScope.scope : undefined;
        contextScopeDraft = normalizeContextScopeDraft(stored || {});
        contextScopeCounts = state.contextScope && state.contextScope.counts ? state.contextScope.counts : { entities: 0, captures: 0, sources: 0 };
        contextScopePreviewDetails = state.contextScope || undefined;
        contextScopeActivated = Boolean(stored && Array.isArray(stored.selectedEntities) && stored.selectedEntities.length > 0);
        contextScopeDraftDirty = false;
      }

      function normalizeContextScopeDraft(value) {
        const source = value && typeof value === "object" ? value : {};
        const byRef = new Map();
        for (const selection of Array.isArray(source.nodeSelections) ? source.nodeSelections : []) {
          const entity = selection?.entity;
          if (!entity?.kind || !entity.id) continue;
          const role = ["pinned", "included", "proposed", "exploratory", "excluded"].includes(selection.role) ? selection.role : "included";
          byRef.set(entity.kind + ":" + entity.id, { ...selection, entity: { kind: entity.kind, id: entity.id }, role });
        }
        for (const entity of Array.isArray(source.selectedEntities) ? source.selectedEntities : []) {
          if (!entity?.kind || !entity.id) continue;
          const ref = entity.kind + ":" + entity.id;
          if (!byRef.has(ref)) byRef.set(ref, { entity: { kind: entity.kind, id: entity.id }, role: "included" });
        }
        for (const entity of Array.isArray(source.excludedEntities) ? source.excludedEntities : []) {
          if (!entity?.kind || !entity.id) continue;
          const ref = entity.kind + ":" + entity.id;
          const existing = byRef.get(ref) || { entity: { kind: entity.kind, id: entity.id } };
          byRef.set(ref, { ...existing, role: "excluded" });
        }
        const draft = {
          ...source,
          depth: Number.isFinite(Number(source.depth)) ? Math.max(0, Math.min(3, Number(source.depth))) : 1,
          mode: ["strict", "guided", "disabled"].includes(source.mode) ? source.mode : "guided",
          includedTypes: Array.isArray(source.includedTypes) ? source.includedTypes.slice() : undefined,
          nodeSelections: Array.from(byRef.values()),
          allowedRelationTypes: Array.isArray(source.allowedRelationTypes) ? source.allowedRelationTypes.slice() : undefined,
          validationStatuses: Array.isArray(source.validationStatuses) ? source.validationStatuses.slice() : undefined,
          entityStatuses: Array.isArray(source.entityStatuses) ? source.entityStatuses.slice() : undefined,
          sourceStatuses: Array.isArray(source.sourceStatuses) ? source.sourceStatuses.slice() : undefined,
          observationValidationStatuses: Array.isArray(source.observationValidationStatuses) ? source.observationValidationStatuses.slice() : undefined,
          observationEvidenceStatuses: Array.isArray(source.observationEvidenceStatuses) ? source.observationEvidenceStatuses.slice() : undefined,
          observationMeasurement: ["any", "measured", "unmeasured"].includes(source.observationMeasurement)
            ? source.observationMeasurement
            : (Array.isArray(source.observationEvidenceStatuses) && source.observationEvidenceStatuses.includes("measured") ? "measured" : "any"),
          sourceAccess: ["none", "metadata", "snippets", "full"].includes(source.sourceAccess) ? source.sourceAccess : "full",
          refreshPolicy: ["frozen", "monitored", "dynamic"].includes(source.refreshPolicy) ? source.refreshPolicy : "monitored",
          tokenBudget: contextTokenBudgetOrDefault(source.tokenBudget)
        };
        syncContextScopeDraft(draft);
        return draft;
      }

      function syncContextScopeDraft(draft = contextScopeDraft) {
        if (!draft) return;
        const activeRoles = new Set(["pinned", "included", "exploratory"]);
        draft.selectedEntities = (draft.nodeSelections || []).filter((selection) => activeRoles.has(selection.role)).map((selection) => selection.entity);
        const excluded = (draft.nodeSelections || []).filter((selection) => selection.role === "excluded").map((selection) => selection.entity);
        draft.excludedEntities = excluded.length ? excluded : undefined;
      }

      function contextScopeSelection(ref) {
        return (contextScopeDraft?.nodeSelections || []).find((selection) => selection.entity.kind + ":" + selection.entity.id === ref);
      }

      function markContextDraftChanged() {
        contextScopeActivated = false;
        contextScopeDraftDirty = true;
        contextPackOutdated = Boolean(selectedContextPack);
      }

      function contextScopeToggleRef(ref) {
        const parsed = parseEntityRefString(ref);
        if (!parsed || !contextScopeDraft) return;
        const existing = contextScopeSelection(ref);
        if (existing) {
          contextScopeDraft.nodeSelections = contextScopeDraft.nodeSelections.filter((selection) => selection !== existing);
        } else {
          contextScopeDraft.nodeSelections.push({ entity: parsed, role: "included" });
        }
        syncContextScopeDraft();
        markContextDraftChanged();
        renderContextScopePanel();
        updateGraphIsolateControls();
        renderGraph();
        previewContextScopeDraft();
      }

      function addRefsToContextScope(refs) {
        if (!contextScopeDraft) return;
        const known = new Set(contextScopeDraft.nodeSelections.map((entry) => entry.entity.kind + ":" + entry.entity.id));
        for (const ref of refs || []) {
          const parsed = parseEntityRefString(ref);
          if (!parsed) continue;
          const key = parsed.kind + ":" + parsed.id;
          if (known.has(key)) continue;
          known.add(key);
          contextScopeDraft.nodeSelections.push({ entity: parsed, role: "included" });
        }
        syncContextScopeDraft();
        markContextDraftChanged();
        renderContextScopePanel();
        updateGraphIsolateControls();
        renderGraph();
        previewContextScopeDraft();
      }

      function seedContextScopeFromView() {
        const seen = new Set();
        const selected = [];
        const types = new Set();
        const previousSelections = new Map((contextScopeDraft?.nodeSelections || []).map((selection) => [selection.entity.kind + ":" + selection.entity.id, selection]));
        const filter = (document.querySelector("#filter")?.value || "").trim().toLowerCase();
        const visibleNodes = computeGraphVisibility(state.graph || { nodes: [], edges: [] }, filter).nodes || [];
        for (const node of visibleNodes) {
          const ref = entityRefForNode(node);
          if (!ref || seen.has(ref)) continue;
          const parsed = parseEntityRefString(ref);
          if (!parsed) continue;
          seen.add(ref);
          selected.push(parsed);
          types.add(parsed.kind);
        }
        contextScopeDraft = normalizeContextScopeDraft({
          ...(contextScopeDraft || {}),
          selectedEntities: selected,
          nodeSelections: selected.map((entity) => {
            const previous = previousSelections.get(entity.kind + ":" + entity.id);
            return previous ? { ...previous, entity } : { entity, role: "included" };
          }),
          depth: 0,
          mode: (contextScopeDraft && contextScopeDraft.mode) || "guided",
          includedTypes: types.size > 0 ? Array.from(types) : undefined,
          sourceAccess: contextScopeDraft?.sourceAccess || "full",
          refreshPolicy: contextScopeDraft?.refreshPolicy || "monitored",
          tokenBudget: contextScopeDraft?.tokenBudget ?? defaultContextTokenBudget
        });
        markContextDraftChanged();
        renderContextScopePanel();
        updateGraphIsolateControls();
        renderGraph();
        previewContextScopeDraft();
      }

      function contextScopeSetRole(ref, role) {
        const parsed = parseEntityRefString(ref);
        if (!parsed || !contextScopeDraft || !["pinned", "included", "proposed", "exploratory", "excluded"].includes(role)) return;
        const existing = contextScopeSelection(ref);
        if (existing) existing.role = role;
        else contextScopeDraft.nodeSelections.push({ entity: parsed, role });
        syncContextScopeDraft();
        markContextDraftChanged();
        renderContextScopePanel();
        updateGraphIsolateControls();
        renderGraph();
        previewContextScopeDraft();
      }

      function contextScopeSetMode(mode) {
        if (!contextScopeDraft) return;
        contextScopeDraft.mode = mode;
        markContextDraftChanged();
        renderContextScopePanel();
        updateGraphIsolateControls();
        renderGraph();
        previewContextScopeDraft();
      }

      function contextScopeChangeDepth(delta) {
        if (!contextScopeDraft) return;
        contextScopeDraft.depth = Math.max(0, Math.min(3, (Number(contextScopeDraft.depth) || 0) + delta));
        markContextDraftChanged();
        renderContextScopePanel();
        previewContextScopeDraft();
      }

      function previewContextScopeDraft() {
        if (!contextScopeDraft || contextScopeDraft.selectedEntities.length === 0) {
          contextScopeCounts = { entities: 0, captures: 0, sources: 0 };
          renderContextScopeCounts();
          return;
        }
        window.clearTimeout(contextScopePreviewTimer);
        contextScopePreviewTimer = window.setTimeout(() => {
          vscode?.postMessage({ type: "previewContextScope", scope: contextScopeDraft });
        }, 250);
      }

      function activateContextScope() {
        if (!contextScopeDraft || contextScopeDraft.selectedEntities.length === 0) return;
        vscode?.postMessage({ type: "setContextScope", scope: contextScopeDraft });
      }

      function clearContextScope() {
        vscode?.postMessage({ type: "clearContextScope" });
      }

      function renderContextScopeCounts() {
        const status = document.querySelector("#contextScopeStatus");
        if (status) status.textContent = agentSeesNow().chip;
        updateGraphIsolateControls();
      }

      function contextBudgetControl(id, draft) {
        const budget = contextTokenBudgetOrDefault(draft.tokenBudget);
        return '<label class="context-panel-field">Context budget<select id="' + id + 'Mode"><option value="auto"' + (!budget ? ' selected' : '') + '>Automatic</option><option value="manual"' + (budget ? ' selected' : '') + '>Manual</option></select><input id="' + id + '" type="number" min="1" max="1000000" aria-label="Manual budget in tokens" value="' + (budget || 128000) + '"' + (!budget ? ' hidden' : '') + '></label>';
      }
      function bindContextBudget(id, container) {
        container.querySelector("#" + id + "Mode")?.addEventListener("change", event => contextScopeUpdatePolicy("tokenBudget", event.target.value === "auto" ? 0 : 128000));
      }

      function renderContextScopePanel() {
        renderGraphContextPanel();
        const body = document.querySelector("#contextScopeBody");
        if (!body || !contextScopeDraft) return;
        renderAgentSeesPanel(body);
        renderContextScopeCounts();
      }

      // Settings → Agent context: what the agent sees, in three choices. The policies are folded under Advanced.
      let agentSeesChoice = undefined;
      let agentSeesAdvanced = false;
      const AGENT_SEES_LINKS = [["Structure", "part of, depends on, owns…"], ["Work", "drives, blocks, implements…"], ["People", "owner, stakeholder, asked by…"], ["Practice & mission", "measured by, informs the mission…"]];
      /** Yours (Settings → My products), or any product while you have chosen none: groups and filters by product show only these. */
      function isMyProduct(nodeOrRef) {
        const mine = myProductRefs(), ref = typeof nodeOrRef === "string" ? nodeOrRef : entityRefForNode(nodeOrRef);
        return !mine.length || mine.includes(ref);
      }
      let myProductsMemo = {};
      function myProductRefs() {
        if (myProductsMemo.refs && myProductsMemo.entities === state.entities && myProductsMemo.graph === state.graph) return myProductsMemo.refs;
        const refs = [];
        for (const entity of state.entities || []) if (entity.kind === "product" && entity.focusLevel === "primary") refs.push("product:" + entity.id);
        for (const node of state.graph?.nodes || []) {
          if (node.type !== "product" || node.meta?.focusLevel !== "primary") continue;
          const ref = entityRefForNode(node);
          if (ref && !refs.includes(ref)) refs.push(ref);
        }
        myProductsMemo = { entities: state.entities, graph: state.graph, refs };
        return refs;
      }
      function agentSeesRefs(scope, key = "selectedEntities") { return (Array.isArray(scope?.[key]) ? scope[key] : []).filter((entity) => entity?.kind && entity.id).map((entity) => entity.kind + ":" + entity.id); }
      function agentSeesDraftChoice(draft) {
        const refs = agentSeesRefs(draft);
        if (!refs.length) return "all";
        const mine = myProductRefs();
        return mine.length && refs.length === mine.length && mine.every((ref) => refs.includes(ref)) && !agentSeesRefs(draft, "excludedEntities").length ? "products" : "selection";
      }
      function agentSeesNames(refs, max = 3) {
        const names = refs.map((ref) => ibxEntityName(ref));
        if (names.length > max) return names.slice(0, max).join(", ") + " and " + (names.length - max) + " more";
        return names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names.at(-1) : names[0] || "";
      }
      // What applies now, from the stored context (not the draft being prepared).
      function agentSeesNow() {
        const stored = state.contextScope?.scope;
        const refs = stored && stored.mode !== "disabled" ? agentSeesRefs(stored) : [];
        if (!refs.length) return { active: false, chip: "Whole memory", text: "Right now the agent sees all of your memory." };
        const depth = Number(stored.depth) || 0;
        const around = depth ? ", with what is linked to " + (refs.length > 1 ? "them" : "it") + (depth > 1 ? " up to " + depth + " links away" : "") : "";
        return stored.mode === "strict"
          ? { active: true, chip: "Limited", text: "Right now the agent only sees " + agentSeesNames(refs) + around + ". It cannot read or change anything else." }
          : { active: true, chip: "Focused", text: "Right now the agent focuses on " + agentSeesNames(refs) + around + ". It may use the rest of your memory, and tells you when it does." };
      }
      function agentSeesSelect(attr, value, options) {
        return '<select class="ac-select" data-vp-native ' + attr + '>' + options.map(([key, label]) => '<option value="' + escapeAttr(key) + '"' + (key === value ? ' selected' : '') + '>' + escapeHtml(label) + '</option>').join("") + '</select>';
      }
      function agentSeesAdvancedHtml(draft) {
        const validation = (draft.observationValidationStatuses || draft.validationStatuses || []).slice().sort().join(",");
        const evidence = (draft.observationEvidenceStatuses || []).filter((value) => value !== "measured").slice().sort().join(",");
        const allowed = Array.isArray(draft.allowedRelationTypes) ? new Set(draft.allowedRelationTypes) : undefined;
        const budget = contextTokenBudgetOrDefault(draft.tokenBudget);
        const links = RELATION_TYPE_GROUPS.map(([group, types], index) => {
          const on = !allowed || types.some((type) => allowed.has(type));
          return '<label class="ac-check"><input type="checkbox" data-vp-native data-ac-links="' + index + '"' + (on ? ' checked' : '') + '><span><b>' + escapeHtml(group) + '</b> <span class="ac-quiet">' + escapeHtml(AGENT_SEES_LINKS[index][1]) + '</span></span></label>';
        }).join("");
        const row = (label, control, hint) => '<div class="ac-field"><span class="ac-l">' + label + '</span><div class="ac-c">' + control + (hint ? '<small class="ac-quiet">' + hint + '</small>' : '') + '</div></div>';
        return '<details class="ac-advanced"' + (agentSeesAdvanced ? ' open' : '') + ' data-ac-advanced><summary>Advanced</summary><div class="ac-advanced-body">' +
          row("How far around it", agentSeesSelect("data-ac-depth", String(Number(draft.depth) || 0), [["0", "Only what you picked"], ["1", "And what is directly linked to it"], ["2", "Up to two links away"], ["3", "Up to three links away"]])) +
          row("Documents it reads", agentSeesSelect("data-ac-sources", draft.sourceAccess || "full", [["full", "The whole text"], ["snippets", "The relevant passages"], ["metadata", "Their titles only"], ["none", "No documents"]]),
            "Reading documents again or checking a quote needs the passages or the whole text.") +
          row("Dates", '<span class="ac-dates"><label>From <input type="date" class="ac-date" data-vp-native data-ac-from value="' + escapeAttr(draft.timeRange?.from?.slice(0, 10) || "") + '"></label><label>to <input type="date" class="ac-date" data-vp-native data-ac-to value="' + escapeAttr(draft.timeRange?.to?.slice(0, 10) || "") + '"></label></span>', "Leave empty for any date.") +
          row("Links it follows", '<div class="ac-checks">' + links + '</div>') +
          row("What it learned from documents", agentSeesSelect("data-ac-obs", validation, [["", "Everything, even what you have not decided"], ["accepted,proposed", "What you accepted, and what waits in the Inbox"], ["accepted", "Only what you accepted"]])) +
          row("When documents disagree", agentSeesSelect("data-ac-evidence", evidence, [["", "Keep everything"], ["corroborated,standalone", "Leave out what another document contradicts"], ["corroborated", "Only what another document confirms"]])) +
          row("When your memory changes", agentSeesSelect("data-ac-refresh", draft.refreshPolicy || "monitored", [["monitored", "Suggest what to add"], ["dynamic", "Follow it on its own"], ["frozen", "Keep this context as it is"]])) +
          row("Size", agentSeesSelect("data-ac-budget-mode", budget ? "manual" : "auto", [["auto", "Automatic"], ["manual", "Limit it"]]) + (budget ? '<label class="ac-budget"><input type="number" min="1000" step="1000" class="ac-number" data-vp-native data-ac-budget value="' + escapeAttr(budget) + '"> tokens</label>' : ''),
            "Only the packs prepared for one task are cut to this size; what the agent can read does not change.") +
          '</div></details>';
      }
      function renderAgentSeesPanel(body) {
        const draft = contextScopeDraft, now = agentSeesNow(), mine = myProductRefs();
        const choice = agentSeesChoice || agentSeesDraftChoice(draft);
        const refs = agentSeesRefs(draft), left = agentSeesRefs(draft, "excludedEntities");
        const ready = choice === "all" || (choice === "products" ? mine.length > 0 : refs.length > 0);
        const pending = choice === "all" ? now.active : (contextScopeDraftDirty || !contextScopeActivated);
        const card = (id, title, text) => '<button type="button" class="ac-choice" data-ac-choice="' + id + '" aria-pressed="' + (choice === id) + '"><b>' + title + '</b><span>' + text + '</span></button>';
        let detail = "";
        if (choice === "products" && !mine.length) {
          detail = '<p class="ac-note">None of your products is ticked yet. <button type="button" class="ac-link" data-ac-general>Tick yours in General → My products</button></p>';
        } else if (choice !== "all") {
          const strict = draft.mode === "strict";
          detail += '<div class="ac-seg" role="group" aria-label="How the agent uses it">' +
            '<button type="button" data-ac-mode="guided" aria-pressed="' + !strict + '"><b>Focus on it</b><small>It may use the rest of your memory, and tells you when it does</small></button>' +
            '<button type="button" data-ac-mode="strict" aria-pressed="' + strict + '"><b>Only this</b><small>It cannot read or change anything else. What you ask it to add stays allowed</small></button></div>';
          if (choice === "selection") {
            const chip = (ref, out) => '<span class="ac-chip' + (out ? ' out' : '') + '">' + escapeHtml(ibxEntityName(ref)) + '<button type="button" class="ac-x" data-ac-remove="' + escapeAttr(ref) + '" aria-label="Remove ' + escapeAttr(ibxEntityName(ref)) + '">×</button></span>';
            detail += '<div class="ac-pick">' + (refs.length ? '<div class="ac-chips">' + refs.map((ref) => chip(ref, false)).join("") + '</div>' : '<p class="ac-quiet">Nothing picked yet.</p>') +
              (left.length ? '<div class="ac-chips"><span class="ac-quiet">Left out:</span>' + left.map((ref) => chip(ref, true)).join("") + '</div>' : '') +
              '<div class="ac-add"><input class="ac-input" data-vp-native list="acEntities" autocomplete="off" placeholder="Add a product, a work item, a person…" data-ac-add-input aria-label="Add an entity">' +
              '<button type="button" class="vp-button vp-button--small vp-button--secondary" data-ac-add>Add</button>' +
              ((state.graph?.nodes || []).length ? '<button type="button" class="ac-link" data-ac-seed>Take what the Memory page shows</button>' : '') + '</div>' +
              '<datalist id="acEntities">' + (state.entities || []).map((entity) => '<option value="' + escapeAttr(ibxEntityText(entity.kind + ":" + entity.id)) + '"></option>').join("") + '</datalist></div>';
          }
          const counts = contextScopeCounts || {};
          if (refs.length && Number(counts.entities)) {
            const parts = [[counts.entities, "entity", "entities"], [counts.captures, "document", "documents"], [counts.tasks, "task", "tasks"]].filter(([n]) => Number(n) > 0).map(([n, one, many]) => n + " " + (Number(n) === 1 ? one : many));
            detail += '<p class="ac-quiet ac-counts">With what is linked: ' + escapeHtml(parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts.at(-1) : parts[0]) + '.</p>';
          }
          detail += agentSeesAdvancedHtml(draft);
        }
        const actions = pending ? '<div class="ac-actions"><button type="button" class="vp-button vp-button--small" data-ac-apply' + (!ready || contextActivationBusy ? ' disabled' : '') + '>' + (contextActivationBusy ? 'Applying…' : 'Apply') + '</button>' +
          '<button type="button" class="vp-button vp-button--small vp-button--tertiary" data-ac-cancel>Cancel changes</button><span class="ac-quiet">Not applied yet: the agent still works as described above.</span></div>' : '';
        body.innerHTML = '<div class="ac-wrap"><p class="ac-now' + (now.active ? ' on' : '') + '" role="status">' + escapeHtml(now.text) + '</p>' +
          '<div class="ac-choices" role="group" aria-label="What the agent sees">' +
          card("all", "All of your memory", "Every product, work item, note and document.") +
          card("products", "My products", mine.length ? escapeHtml(agentSeesNames(mine)) + ", with what is linked to " + (mine.length > 1 ? "them." : "it.") : "The products you ticked as yours.") +
          card("selection", "A selection", "The products, work items or people you pick.") + '</div>' +
          detail + actions +
          '<p class="ac-quiet ac-foot">It applies to every chat with the agent, from its next message. A saved view and the packs prepared for one task are on the Memory page, in Context. <button type="button" class="ac-link" data-help-guide="context">How the agent context works</button></p></div>';
        body.onclick = (event) => {
          const button = event.target.closest("button");
          if (!button || !body.contains(button)) return;
          const data = button.dataset;
          if (data.acChoice) { agentSeesPick(data.acChoice); return; }
          if (data.acMode) { contextScopeSetMode(data.acMode); return; }
          if (data.acRemove) { contextScopeToggleRef(data.acRemove); return; }
          if (data.acAdd !== undefined) { agentSeesAdd(); return; }
          if (data.acSeed !== undefined) { seedContextScopeFromView(); return; }
          if (data.acGeneral !== undefined) { settingsTab = "general"; try { localStorage.setItem("oneagent.settingsTab", settingsTab); } catch {} renderSettings(); return; }
          if (data.acApply !== undefined) { agentSeesApply(); return; }
          if (data.acCancel !== undefined) { agentSeesChoice = undefined; initContextScopeFromState(); renderContextScopePanel(); updateGraphIsolateControls(); }
        };
        body.onkeydown = (event) => { if (event.key === "Enter" && event.target.matches?.("[data-ac-add-input]")) { event.preventDefault(); agentSeesAdd(); } };
        body.onchange = (event) => {
          const data = event.target.dataset || {}, value = event.target.value;
          if (data.acDepth !== undefined) { contextScopeDraft.depth = Number(value) || 0; agentSeesChanged(); return; }
          if (data.acSources !== undefined) { contextScopeUpdatePolicy("sourceAccess", value); return; }
          if (data.acRefresh !== undefined) { contextScopeUpdatePolicy("refreshPolicy", value); return; }
          if (data.acFrom !== undefined) { contextScopeUpdateTimeRange("from", value); return; }
          if (data.acTo !== undefined) { contextScopeUpdateTimeRange("to", value); return; }
          if (data.acObs !== undefined) { contextScopeDraft.validationStatuses = undefined; contextScopeUpdatePolicy("observationValidationStatuses", value ? value.split(",") : undefined); return; }
          if (data.acEvidence !== undefined) { contextScopeUpdatePolicy("observationEvidenceStatuses", value ? value.split(",") : undefined); return; }
          if (data.acBudgetMode !== undefined) { contextScopeUpdatePolicy("tokenBudget", value === "auto" ? 0 : 128000); return; }
          if (data.acBudget !== undefined) { contextScopeUpdatePolicy("tokenBudget", Math.max(0, Number(value) || 0)); return; }
          if (data.acLinks !== undefined) {
            const known = new Set(RELATION_TYPE_GROUPS.flatMap(([, types]) => types));
            const allowed = Array.isArray(contextScopeDraft.allowedRelationTypes) ? contextScopeDraft.allowedRelationTypes : [...known];
            const groups = RELATION_TYPE_GROUPS.map(([, types], index) => body.querySelector('[data-ac-links="' + index + '"]')?.checked ? types : []);
            const own = allowed.filter((type) => !known.has(type));
            const next = [...groups.flat(), ...own];
            contextScopeUpdatePolicy("allowedRelationTypes", groups.every((types, index) => types.length === RELATION_TYPE_GROUPS[index][1].length) && !own.length ? undefined : next);
          }
        };
        body.querySelector("[data-ac-advanced]")?.addEventListener("toggle", (event) => { agentSeesAdvanced = event.target.open; });
      }
      function agentSeesChanged() {
        markContextDraftChanged();
        renderContextScopePanel();
        previewContextScopeDraft();
      }
      function agentSeesPick(choice) {
        agentSeesChoice = choice;
        if (choice === "products") {
          const mine = myProductRefs();
          if (mine.length) {
            contextScopeDraft.nodeSelections = mine.map((ref) => ({ entity: parseEntityRefString(ref), role: "included" }));
            syncContextScopeDraft();
            if (!Number(contextScopeDraft.depth)) contextScopeDraft.depth = 1;
            agentSeesChanged();
            updateGraphIsolateControls();
            return;
          }
        }
        renderContextScopePanel();
      }
      function agentSeesAdd() {
        const field = document.querySelector("#contextScopeBody [data-ac-add-input]");
        const ref = ibxResolveEntity(field?.value);
        if (!ref) {
          field?.focus();
          field?.setCustomValidity("Pick an entity from the list.");
          field?.reportValidity();
          field?.addEventListener("input", () => field.setCustomValidity(""), { once: true });
          return;
        }
        addRefsToContextScope([ref]);
        document.querySelector("#contextScopeBody [data-ac-add-input]")?.focus();
      }
      function agentSeesApply() {
        const choice = agentSeesChoice || agentSeesDraftChoice(contextScopeDraft);
        contextActivationBusy = true;
        renderContextScopePanel();
        // The Apply click is the confirmation: the host does not ask again.
        if (choice === "all") vscode?.postMessage({ type: "clearContextScope", confirmed: true });
        else if (contextScopeDraft?.selectedEntities?.length) vscode?.postMessage({ type: "setContextScope", scope: contextScopeDraft, confirmed: true });
        else { contextActivationBusy = false; renderContextScopePanel(); }
      }

      function renderGraphContextPanel() {
        const panel = document.querySelector("#graphContextPanel");
        const contextButton = document.querySelector('[data-graph-select="context"]');
        const activeCount = contextScopeDraft?.selectedEntities?.length || 0;
        if (contextButton) contextButton.textContent = activeCount > 0 ? "Context · " + activeCount : "Context";
        if (!panel) return;
        const visible = graphSelectionMode === "context" && !contextPanelDismissed;
        panel.hidden = !visible;
        if (!visible || !contextScopeDraft) return;

        const draft = contextScopeDraft;
        const savedView = activeGraphView();
        const viewDirty = Boolean(savedView && graphViewIsDirty());
        const status = activeCount === 0 ? "off" : (contextScopeActivated && !viewDirty ? "active" : "draft");
        const statusLabel = contextActivationBusy ? "activating" : status;
        const preview = contextScopePreviewDetails || {};
        const counts = contextScopeCounts || {};
        const estimated = Number(preview.estimatedTokens || 0);
        const budget = Number(preview.budget ?? draft.tokenBudget ?? defaultContextTokenBudget);
        const selections = (draft.nodeSelections || []).slice().sort((left, right) => left.role.localeCompare(right.role) || refLabel(left.entity.kind + ":" + left.entity.id).localeCompare(refLabel(right.entity.kind + ":" + right.entity.id)));
        const roleOptions = (selected) => ["pinned", "included", "proposed", "exploratory", "excluded"].map((role) => '<option value="' + role + '"' + (role === selected ? " selected" : "") + '>' + role + '</option>').join("");
        const roleRows = selections.length > 0
          ? selections.map((selection) => {
              const ref = selection.entity.kind + ":" + selection.entity.id;
              const detail = [
                selection.reason,
                Number.isFinite(selection.confidence) ? Math.round(selection.confidence * 100) + "% confidence" : "",
                Number.isFinite(selection.estimatedTokens) ? "~" + selection.estimatedTokens + " tokens" : ""
              ].filter(Boolean).join(" · ");
              return '<div class="context-role-row ' + escapeAttr(selection.role) + '"><div class="context-role-main"><span title="' + escapeAttr(ref) + '">' + escapeHtml(refLabel(ref)) + '</span>' + (detail ? '<small title="' + escapeAttr(detail) + '">' + escapeHtml(detail) + '</small>' : '') + '</div><select data-graph-context-role="' + escapeAttr(ref) + '" title="Review Context role">' + roleOptions(selection.role) + '</select><button type="button" data-graph-context-remove="' + escapeAttr(ref) + '" title="Reject or remove">×</button></div>';
            }).join("")
          : '<div class="context-pack-summary">No entity selected. Return to Navigate, prepare the graph, then reopen Context.</div>';
        const modeButton = (mode) => '<button type="button" data-graph-context-mode="' + mode + '" class="' + (draft.mode === mode ? "active" : "") + '">' + (mode === 'strict' ? 'Limit to this selection' : 'Whole memory') + '</button>';
        const viewLabel = savedView
          ? savedView.name + " · v" + savedView.version + (viewDirty ? " · modified" : "")
          : "Unsaved ad-hoc view";
        const activateLabel = contextActivationBusy
          ? "Activating…"
          : savedView && viewDirty
            ? "Save & activate"
            : savedView
              ? "Activate view"
              : "Activate draft";
        const previewWarning = budget > 0 && estimated > budget
          ? '<div class="context-pack-summary warning">Estimated context exceeds the token budget. The compiled pack will be truncated.</div>'
          : "";
        const pack = selectedContextPack;
        const packSummary = pack
          ? '<div class="context-pack-summary' + (contextPackOutdated ? " warning" : "") + '"><strong>Pack v' + escapeHtml(pack.version) + '</strong> · ' + escapeHtml(pack.actualTokens || 0) + '/' + escapeHtml(pack.budget || 'automatic') + ' tokens · ' + escapeHtml(pack.entryCount ?? (pack.entries || []).length) + ' entries' + (pack.truncated ? ' · truncated' : '') + '<br>' + escapeHtml(pack.request || "") + (contextPackOutdated ? '<br>This pack predates the current Context View draft.' : '') + '</div>'
          : '<div class="context-pack-summary">No Context Pack compiled yet. Activate the view, describe the agent objective, then prepare the concrete pack.</div>';
        const packError = contextPackErrorMessage
          ? '<div class="context-pack-summary warning">' + escapeHtml(contextPackErrorMessage) + '</div>'
          : "";
        const packEntries = pack && Array.isArray(pack.entries) && pack.entries.length > 0
          ? '<div>' + pack.entries.map((entry) => '<details class="context-pack-entry"><summary>' + escapeHtml(entry.title || entry.ref) + ' · ' + escapeHtml(entry.kind) + ' · ' + escapeHtml(entry.tokenCount || 0) + ' tok</summary><div class="context-pack-entry-body">' + escapeHtml(entry.content ? compactLabel(entry.content, 1800) : entry.ref) + (entry.provenance?.length ? '\\n\\nProvenance: ' + escapeHtml(entry.provenance.join(", ")) : '') + (contextPackCitationText(entry) ? '\\nCitation: ' + escapeHtml(contextPackCitationText(entry)) : '') + '</div></details>').join("") + '</div>'
          : "";
        const history = contextPackHistory.length > 0
          ? '<div class="context-pack-history">' + contextPackHistory.slice(0, 6).map((item) => '<button type="button" data-context-pack-id="' + escapeAttr(item.id) + '" class="' + (pack?.id === item.id ? "active" : "") + '"><span>' + escapeHtml(item.request || item.id) + '</span><small>v' + escapeHtml(item.version) + ' · ' + escapeHtml(item.actualTokens || 0) + ' tok</small></button>').join("") + '</div>'
          : '<small style="color:var(--dim);">No pack history for this view.</small>';
        const canCompile = activeCount > 0 && contextScopeActivated && contextPackObjective.trim().length > 0 && !contextPackBusy;

        panel.innerHTML =
          '<div class="graph-context-panel-head"><div class="graph-context-panel-title"><strong>View context</strong><small>' + escapeHtml(viewLabel) + '</small></div><div class="graph-context-panel-head-actions"><button type="button" class="graph-context-close" data-help-guide="context" title="Learn about agent context">?</button><span class="context-status ' + status + '">' + escapeHtml(statusLabel) + '</span><button type="button" class="graph-context-close" id="graphContextPanelClose" title="Close panel">×</button></div></div>'
          + '<div class="graph-context-panel-body">'
          + '<section class="context-panel-section"><div class="context-panel-section-head"><strong>Context View</strong><small>Agent access</small></div>'
          + '<div class="context-panel-metrics"><div class="context-panel-metric"><span>Selected</span><strong>' + activeCount + '</strong></div><div class="context-panel-metric"><span>Resolved</span><strong>' + escapeHtml(counts.entities || 0) + '</strong></div><div class="context-panel-metric"><span>Sources</span><strong>' + escapeHtml(counts.sources || 0) + '</strong></div><div class="context-panel-metric"><span>Observations</span><strong>' + escapeHtml(counts.observations || 0) + '</strong></div></div>'
          + '<div class="context-panel-tabs">' + modeButton("guided") + modeButton("strict") + '</div>'
          + '<div class="context-role-list">' + roleRows + '</div>'
          + '<div class="context-panel-row"><label class="context-panel-field">Depth<select id="graphContextDepth">' + [0,1,2,3].map((value) => '<option value="' + value + '"' + (Number(draft.depth) === value ? " selected" : "") + '>' + value + ' level' + (value === 1 ? "" : "s") + '</option>').join("") + '</select></label><label class="context-panel-field">Source access<select id="graphContextSourceAccess">' + ["none", "metadata", "snippets", "full"].map((value) => '<option value="' + value + '"' + (draft.sourceAccess === value ? " selected" : "") + '>' + value + '</option>').join("") + '</select></label></div>'
          + '<details class="context-advanced"><summary>Advanced settings</summary><div class="context-advanced-body"><div class="context-panel-row"><label class="context-panel-field">Refresh policy<select id="graphContextRefreshPolicy">' + ["frozen", "monitored", "dynamic"].map((value) => '<option value="' + value + '"' + (draft.refreshPolicy === value ? " selected" : "") + '>' + value + '</option>').join("") + '</select></label> ' + contextBudgetControl("graphContextTokenBudget", draft) + ' </div><div class="context-panel-row"><label class="context-panel-field">From<input id="graphContextTimeFrom" type="date" value="' + escapeAttr(draft.timeRange?.from?.slice(0,10) || "") + '"></label><label class="context-panel-field">To<input id="graphContextTimeTo" type="date" value="' + escapeAttr(draft.timeRange?.to?.slice(0,10) || "") + '"></label></div><label class="context-panel-field">Allowed relations<input id="graphContextAllowedRelations" value="' + escapeAttr((draft.allowedRelationTypes || []).join(", ")) + '" placeholder="all relation types"></label><label class="context-panel-field">Observation validation<input id="graphContextObservationValidationStatuses" value="' + escapeAttr((draft.observationValidationStatuses || draft.validationStatuses || []).join(", ")) + '" placeholder="accepted, proposed"></label><div class="context-panel-row"><label class="context-panel-field">Evidence status<input id="graphContextObservationEvidenceStatuses" value="' + escapeAttr((draft.observationEvidenceStatuses || []).filter((value) => value !== "measured").join(", ")) + '" placeholder="standalone, corroborated, contradicted"></label><label class="context-panel-field">Measurement<select id="graphContextObservationMeasurement">' + ["any", "measured", "unmeasured"].map((value) => '<option value="' + value + '"' + (draft.observationMeasurement === value ? ' selected' : '') + '>' + value + '</option>').join("") + '</select></label></div></div></details>'
          + '<div class="context-pack-summary">Included ' + escapeHtml(preview.included?.length || activeCount) + ' · proposed ' + escapeHtml(preview.proposed?.length || 0) + ' · excluded ' + escapeHtml(preview.excluded?.length || 0) + ' · stale ' + escapeHtml(preview.stale?.length || 0) + '<br>~' + estimated + ' / ' + (budget || 'automatic') + ' tokens</div>' + previewWarning
          + '<div class="context-panel-actions"><button type="button" id="graphContextSync">Use visible nodes</button><button type="button" id="graphContextClear">Clear</button><button type="button" class="primary" id="graphContextActivate"' + (activeCount === 0 || contextActivationBusy ? " disabled" : "") + '>' + escapeHtml(activateLabel) + '</button></div></section>'
          + '<section class="context-panel-section"><div class="context-panel-section-head"><strong>Context Pack</strong><small>Concrete agent payload</small></div>'
          + '<label class="context-panel-field">Agent objective<textarea class="context-pack-objective" id="contextPackObjective" placeholder="What should the agent accomplish with this context?">' + escapeHtml(contextPackObjective) + '</textarea></label>'
          + packError + packSummary + packEntries
          + '<div class="context-panel-actions"><button type="button" id="contextPackRefresh">Refresh history</button><button type="button" class="primary" id="contextPackCompile"' + (canCompile ? "" : " disabled") + '>' + (contextPackBusy ? "Preparing…" : "Prepare pack") + '</button></div>'
          + '<div class="context-panel-section-head"><strong>Recent packs</strong><small>Versioned and auditable</small></div>' + history + '</section></div>';

        panel.querySelector("#graphContextPanelClose")?.addEventListener("click", () => { contextPanelDismissed = true; renderGraphContextPanel(); });
        panel.querySelectorAll("[data-graph-context-mode]").forEach((button) => button.addEventListener("click", () => contextScopeSetMode(button.dataset.graphContextMode)));
        panel.querySelectorAll("[data-graph-context-role]").forEach((select) => select.addEventListener("change", () => contextScopeSetRole(select.dataset.graphContextRole, select.value)));
        panel.querySelectorAll("[data-graph-context-remove]").forEach((button) => button.addEventListener("click", () => contextScopeToggleRef(button.dataset.graphContextRemove)));
        panel.querySelector("#graphContextDepth")?.addEventListener("change", (event) => contextScopeUpdatePolicy("depth", Number(event.target.value)));
        panel.querySelector("#graphContextSourceAccess")?.addEventListener("change", (event) => contextScopeUpdatePolicy("sourceAccess", event.target.value));
        panel.querySelector("#graphContextRefreshPolicy")?.addEventListener("change", (event) => contextScopeUpdatePolicy("refreshPolicy", event.target.value));
        bindContextBudget("graphContextTokenBudget", panel);
        panel.querySelector("#graphContextTokenBudget")?.addEventListener("change", (event) => contextScopeUpdatePolicy("tokenBudget", Math.max(0, Number(event.target.value) || 0)));
        panel.querySelector("#graphContextTimeFrom")?.addEventListener("change", (event) => contextScopeUpdateTimeRange("from", event.target.value));
        panel.querySelector("#graphContextTimeTo")?.addEventListener("change", (event) => contextScopeUpdateTimeRange("to", event.target.value));
        panel.querySelector("#graphContextAllowedRelations")?.addEventListener("change", (event) => contextScopeUpdatePolicy("allowedRelationTypes", commaValues(event.target.value)));
        panel.querySelector("#graphContextObservationValidationStatuses")?.addEventListener("change", (event) => contextScopeUpdatePolicy("observationValidationStatuses", commaValues(event.target.value)));
        panel.querySelector("#graphContextObservationEvidenceStatuses")?.addEventListener("change", (event) => contextScopeUpdatePolicy("observationEvidenceStatuses", commaValues(event.target.value)));
        panel.querySelector("#graphContextObservationMeasurement")?.addEventListener("change", (event) => contextScopeUpdatePolicy("observationMeasurement", event.target.value));
        panel.querySelector("#graphContextSync")?.addEventListener("click", seedContextScopeFromView);
        panel.querySelector("#graphContextClear")?.addEventListener("click", clearContextScope);
        panel.querySelector("#graphContextActivate")?.addEventListener("click", activateContextFromGraphPanel);
        panel.querySelector("#contextPackObjective")?.addEventListener("input", (event) => {
          contextPackObjective = event.target.value;
          const compileButton = panel.querySelector("#contextPackCompile");
          if (compileButton) {
            compileButton.disabled = !(activeCount > 0 && contextScopeActivated && contextPackObjective.trim().length > 0 && !contextPackBusy);
          }
        });
        panel.querySelector("#contextPackCompile")?.addEventListener("click", compileContextPackFromGraphPanel);
        panel.querySelector("#contextPackRefresh")?.addEventListener("click", requestContextPackHistory);
        panel.querySelectorAll("[data-context-pack-id]").forEach((button) => button.addEventListener("click", () => {
          contextPackBusy = true;
          contextPackErrorMessage = "";
          renderGraphContextPanel();
          vscode?.postMessage({ type: "getContextPack", id: button.dataset.contextPackId });
        }));
      }

      function activateContextFromGraphPanel() {
        if (!contextScopeDraft || contextScopeDraft.selectedEntities.length === 0 || contextActivationBusy) return;
        const view = activeGraphView();
        const dirty = Boolean(view && graphViewIsDirty());
        const visualState = serializeGraphView();
        delete visualState.context;
        contextActivationBusy = true;
        contextPackErrorMessage = "";
        renderGraphContextPanel();
        vscode?.postMessage({
          type: "activateContextDraft",
          scope: contextScopeDraft,
          viewId: view?.id,
          saveChanges: dirty,
          visualState
        });
      }

      function compileContextPackFromGraphPanel() {
        const request = contextPackObjective.trim();
        if (!request || !contextScopeActivated || !contextScopeDraft?.selectedEntities?.length || contextPackBusy) return;
        const cleanSavedView = activeGraphViewId && !graphViewIsDirty() && contextScopeDraft.viewId === activeGraphViewId;
        contextPackBusy = true;
        contextPackErrorMessage = "";
        renderGraphContextPanel();
        vscode?.postMessage({
          type: "compileContextPack",
          request,
          viewId: cleanSavedView ? activeGraphViewId : undefined,
          scope: cleanSavedView ? undefined : contextScopeDraft,
          sessionId: cockpitContextPackSessionId,
          tokenBudget: contextScopeDraft.tokenBudget
        });
      }

      function requestContextPackHistory() {
        contextPackErrorMessage = "";
        vscode?.postMessage({ type: "listContextPacks", viewId: activeGraphViewId, limit: 8 });
      }

      function contextPackSummaryFromDetail(pack) {
        if (!pack || typeof pack !== "object") return {};
        return {
          id: pack.id,
          version: pack.version,
          viewId: pack.viewId,
          viewVersion: pack.viewVersion,
          sessionId: pack.sessionId,
          request: pack.request,
          entryCount: Number.isFinite(Number(pack.entryCount)) ? Number(pack.entryCount) : (Array.isArray(pack.entries) ? pack.entries.length : 0),
          entries: Array.isArray(pack.entries) ? pack.entries.map((entry) => ({ kind: entry.kind, ref: entry.ref, title: entry.title, role: entry.role, content: entry.content, tokenCount: entry.tokenCount, provenance: entry.provenance, citations: entry.citations })) : [],
          exclusions: pack.exclusions,
          provenance: pack.provenance,
          estimatedTokens: pack.estimatedTokens,
          actualTokens: pack.actualTokens,
          budget: pack.budget,
          truncated: Boolean(pack.truncated),
          createdAt: pack.createdAt
        };
      }

      function contextPackCitationText(entry) {
        const citation = Array.isArray(entry?.citations) ? entry.citations[0] : undefined;
        if (!citation) return "";
        return [
          citation.observationId ? "observation:" + citation.observationId : "",
          citation.sourceId ? "source:" + citation.sourceId + (citation.sourceRevision ? "@" + citation.sourceRevision : "") : "",
          citation.chunkId ? "chunk:" + citation.chunkId : ""
        ].filter(Boolean).join(" · ");
      }

      function commaValues(value) {
        const values = String(value || "").split(",").map((item) => item.trim()).filter(Boolean);
        return values.length ? Array.from(new Set(values)) : undefined;
      }

      function contextScopeUpdatePolicy(key, value) {
        if (!contextScopeDraft) return;
        contextScopeDraft[key] = value;
        markContextDraftChanged();
        renderContextScopePanel();
        previewContextScopeDraft();
      }

      function contextScopeUpdateTimeRange(key, value) {
        if (!contextScopeDraft) return;
        contextScopeDraft.timeRange = { ...(contextScopeDraft.timeRange || {}), [key]: value || undefined };
        if (!contextScopeDraft.timeRange.from && !contextScopeDraft.timeRange.to) contextScopeDraft.timeRange = undefined;
        markContextDraftChanged();
        renderContextScopePanel();
        previewContextScopeDraft();
      }

      function renderLegend() {
        const counts = graphTypeCounts();
        document.querySelector("#legend").innerHTML = typeOrder.map((type) => {
          const count = counts.get(type) || 0;
          const excluded = graphExcludedValues[type];
          const selected = excluded && excluded.size ? graphCheckedCountForType(type) : count;
          const valueLabel = selected === count ? String(count) : selected + "/" + count;
          return '<button class="chip legend-chip' + (activeGraphTypes.has(type) ? "" : " disabled") + '" data-toggle-type="' + escapeAttr(type) + '" title="Show or hide ' + escapeAttr(typeLabel(type)) + ' nodes"><i class="dot" style="background:' + colors[type] + '"></i>' + escapeHtml(typeLabel(type)) + '<span class="badge">' + escapeHtml(valueLabel) + '</span></button>';
        }).join("");
        document.querySelectorAll("[data-toggle-type]").forEach((button) => {
          button.addEventListener("click", () => {
            const type = button.dataset.toggleType;
            selectedGraphFilterType = type;
            if (activeGraphTypes.has(type)) {
              activeGraphTypes.delete(type);
            } else {
              activeGraphTypes.add(type);
            }
            const selected = (state.graph.nodes || []).find((node) => node.id === selectedNodeId);
            if (selected && !activeGraphTypes.has(selected.type)) resetNodeDetail();
            renderGraphFilterSurfaces();
          });
        });
      }

      function taskEntityOptions(tasks) {
        const options = new Map();
        for (const task of tasks || []) {
          for (const ref of taskEntityRefs(task)) {
            const existing = options.get(ref);
            if (existing) {
              existing.count += 1;
            } else {
              options.set(ref, {
                ref,
                label: taskEntityLabel(ref),
                count: 1
              });
            }
          }
        }
        return Array.from(options.values()).sort((left, right) => left.label.localeCompare(right.label));
      }

      function taskEntityRefs(task) {
        const refs = [];
        addTaskEntityRef(refs, "product", task.productId);
        addTaskEntityRef(refs, "source", task.sourceId);
        for (const link of task.links || []) {
          const ref = taskLinkEntityRef(link);
          if (ref) refs.push(ref);
        }
        return Array.from(new Set(refs));
      }

      function addTaskEntityRef(refs, kind, id) {
        const cleanId = String(id || "").trim();
        if (!cleanId || cleanId === "none" || cleanId === "-" || cleanId === "clear") return;
        refs.push(kind + ":" + cleanId);
      }

      function taskLinkEntityRef(link) {
        if (typeof link === "string") {
          const parts = link.split(":").map((part) => part.trim()).filter(Boolean);
          if (parts.length >= 3) return parts[1] + ":" + parts[2];
          if (parts.length === 2) return parts[0] + ":" + parts[1];
          return undefined;
        }
        const targetKind = String(link?.targetKind || link?.kind || "").trim();
        const targetId = String(link?.targetId || link?.id || "").trim();
        if (!targetKind || !targetId) return undefined;
        return targetKind + ":" + targetId;
      }

      function taskEntityLabel(ref) {
        if (!ref || ref === "none:none") return "No linked entity";
        if (ref.endsWith(":*")) return ref.slice(0, -2).replace(/_/g, " ");
        const [kind, ...idParts] = ref.split(":");
        const id = idParts.join(":");
        const entity = (state.entities || []).find((candidate) => candidate.kind === kind && candidate.id === id);
        if (entity) return (entity.label || entity.id) + " · " + entity.kind;
        const graphNode = (state.graph?.nodes || []).find((node) => entityRefForNode(node) === ref || node.id === ref || node.id === kind + ":" + id);
        if (graphNode) return (graphNode.label || id) + " · " + (graphNode.type || kind);
        return id + " · " + kind;
      }

      function taskEditableLinks(task) {
        const links = Array.isArray(task?.links) ? task.links.filter(link => link.metadata?.priorityWork !== true) : [];
        if (task?.productId && !links.some((link) => link.targetKind === "product" && link.targetId === task.productId)) {
          links.unshift({ relationType: "concerns", targetKind: "product", targetId: task.productId });
        }
        if (task?.sourceId && !links.some((link) => link.targetKind === "source" && link.targetId === task.sourceId)) {
          links.push({ relationType: "related_to", targetKind: "source", targetId: task.sourceId });
        }
        return links;
      }

      // Tasks on the shared board (board-view.js): status, due date, priority or what they are linked to
      // as columns, rows by product, and a task done in one click.
      function renderTasks() {
        const root = document.querySelector("#tasks");
        if (!root) return;
        const allTasks = state.tasks || [];
        // The product of a task linked to a work item comes from the work list: read it once.
        if (typeof productPage !== "undefined") productPage.loadWorkOnce(() => { if (activeCockpitView === "tasks") renderTasks(); });
        const tasks = tasksBoard.apply(allTasks);
        const scrollLeft = root.querySelector(".bv-scroll")?.scrollLeft || 0;
        root.innerHTML = '<div class="title-row"><div><h1>Tasks</h1><p>What you have to do, from every work item, product and note.</p></div>' +
          '<div class="tasks-head-actions"><button type="button" class="vp-button vp-button--small vp-button--secondary" id="tasksWorkItems"' + (taskAskState.list?.pending ? ' disabled' : '') + ' title="The agent looks for the tasks that are really work items and asks you about each one">Find the tasks that are work items</button>' +
          taskAskNotice("list", "Sent to the agent: it asks you about each task in the chat.") + '</div></div>' +
          '<div class="bv-bar">' + tasksBoard.controlsHtml(allTasks, tasksBoard.searchHtml("Search tasks…") + tasksBoard.filtersHtml(allTasks)) +
          '<button type="button" class="action primary bv-new" id="addTask">+ Add task</button></div>' +
          tasksBoard.boardHtml(tasks);
        const scroller = root.querySelector(".bv-scroll");
        if (scroller) scroller.scrollLeft = scrollLeft;
        root.querySelector("#addTask").addEventListener("click", () => openTaskDetail("__new__"));
        root.querySelector("#tasksWorkItems")?.addEventListener("click", () => taskAskAgent("list", tasksWorkItemsPrompt()));
        tasksBoard.bind(root);
      }

      function taskPriority(task) {
        return ["critical", "high", "medium", "low"].includes(task.priority) ? task.priority : "medium";
      }
      function localDay(date) {
        return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
      }
      function dayOffset(days) {
        const date = new Date();
        date.setDate(date.getDate() + days);
        return localDay(date);
      }
      // Today, this week (to Sunday), next week, later; done tasks have no due column.
      function taskDueBucket(task) {
        if (normalizeTaskStatus(task.status) === "done") return undefined;
        const n = tasksBoard.daysFromToday(task.deadline);
        if (n === undefined) return "none";
        const toSunday = (7 - new Date().getDay()) % 7;
        return n < 0 ? "late" : n === 0 ? "today" : n <= toSunday ? "week" : n <= toSunday + 7 ? "next" : "later";
      }
      // What a task is for: a work item or a study first, then any entity but a source.
      const TASK_FOR_FIRST = ["problem", "feature", "discovery"];
      function taskMainRef(task) {
        const refs = taskEntityRefs(task);
        return refs.find((ref) => TASK_FOR_FIRST.includes(graphViewTypeForType(ref.split(":")[0]))) || refs.find((ref) => !ref.startsWith("source:")) || refs[0];
      }
      // A task's product: one it is linked to, else the product of the work item it serves (once the work list is read).
      // Only your products (Settings → My products) make a group: the others gather under Other products.
      const TASK_OTHER_PRODUCTS = "other-products";
      function taskProductRefs(task) {
        const refs = taskEntityRefs(task), products = refs.filter((ref) => ref.startsWith("product:"));
        if (typeof productPage !== "undefined") for (const ref of refs) if (!ref.startsWith("product:")) products.push(...(productPage.productsOf(ref) || []));
        return [...new Set(products)];
      }
      function taskProductRef(task) {
        const products = taskProductRefs(task), mine = products.filter((ref) => isMyProduct(ref));
        return mine[0] || (products.length ? TASK_OTHER_PRODUCTS : undefined);
      }
      function taskProductValues(tasks) {
        const keys = new Set(tasks.map((task) => taskProductRef(task) || "none"));
        const refs = [...keys].filter((key) => key.startsWith("product:")).sort((left, right) => taskEntityName(left).localeCompare(taskEntityName(right)));
        return [...refs.map((ref) => ({ id: ref, label: taskEntityName(ref), color: "var(--vp-semantic-color-extended-teal, #0b7285)", icon: graphTypeIcon("product") })),
          ...(keys.has(TASK_OTHER_PRODUCTS) ? [{ id: TASK_OTHER_PRODUCTS, label: "Other products", color: "var(--vp-semantic-color-content-quiet)", icon: graphTypeIcon("product") }] : []),
          ...(keys.has("none") ? [{ id: "none", label: "No product", color: "var(--vp-semantic-color-border-quiet)" }] : [])];
      }
      function taskEntityName(ref) {
        if (!ref) return "";
        const [kind, ...rest] = ref.split(":");
        const id = rest.join(":");
        const entity = (state.entities || []).find((candidate) => candidate.kind === kind && candidate.id === id);
        if (entity) return entity.label || entity.id;
        const graphNode = (state.graph?.nodes || []).find((node) => entityRefForNode(node) === ref || node.id === ref);
        return graphNode?.label || id;
      }
      const TASK_FOR_KINDS = { problem: "the work item", feature: "the sub-item", discovery: "the study", product: "the product", person: "", team: "the team", project: "the project", okr: "the OKR", mission: "your mission" };
      // A work item's current step, once its steps are read.
      function taskForStep(ref) {
        // The entity list holds every entity; the graph only the level the Memory page shows.
        const [kind, ...rest] = String(ref).split(":"), id = rest.join(":");
        const entity = (state.entities || []).find((candidate) => candidate.kind === kind && candidate.id === id);
        const node = entity ? undefined : (state.graph?.nodes || []).find((candidate) => entityRefForNode(candidate) === ref);
        const pm = entity ? entity.metadata?.pm : node?.meta?.pm;
        if (!pm || typeof pm !== "object" || typeof productPage === "undefined") return "";
        const step = productPage.stepOf(pm);
        if (!step && pm.workflow) productPage.loadWorkflowsOnce(() => { if (activeCockpitView === "tasks") renderTasks(); });
        return step || "";
      }
      function taskEntityPill(ref) {
        const kind = ref.split(":")[0], name = taskEntityName(ref), step = taskForStep(ref);
        const what = TASK_FOR_KINDS[graphViewTypeForType(kind)] ?? ("the " + kind.replace(/_/g, " "));
        const title = "For " + (what ? what + " “" + name + "”" : name) + (step ? ", at the step “" + step + "”" : "");
        return '<span class="bv-ent" title="' + escapeAttr(title) + '">' + graphTypeIcon(graphViewTypeForType(kind)) + '<span>' + escapeHtml(name) + '</span>' + (step ? '<span class="bv-step">· ' + escapeHtml(step) + '</span>' : '') + '</span>';
      }
      function taskRefValues(tasks, of, noneLabel) {
        const refs = [...new Set(tasks.map(of).filter(Boolean))].sort((left, right) => taskEntityName(left).localeCompare(taskEntityName(right)));
        const values = refs.map((ref) => ({ id: ref, label: taskEntityName(ref), color: colors[graphViewTypeForType(ref.split(":")[0])] || "var(--vp-semantic-color-content-quiet)", icon: graphTypeIcon(graphViewTypeForType(ref.split(":")[0])) }));
        return tasks.some((task) => !of(task)) ? [...values, { id: "none", label: noneLabel, color: "var(--vp-semantic-color-border-quiet)" }] : values;
      }
      // Four columns: To do gathers the older pending, ready and open values; Waiting is a blocked task.
      const TASK_STATUSES = [["todo", "To do", "var(--vp-semantic-color-extended-blue, #1c7ed6)"], ["in_progress", "In progress", "var(--vp-semantic-color-extended-purple, #7048e8)"], ["blocked", "Waiting", "var(--vp-semantic-color-status-warning, #f08c00)"], ["done", "Done", "var(--vp-semantic-color-status-positive, #2f9e44)"]];
      function taskColumn(task) {
        const status = normalizeTaskStatus(task?.status);
        return status === "in_progress" || status === "blocked" || status === "done" ? status : "todo";
      }
      const taskColumnLabel = (task) => (TASK_STATUSES.find(([id]) => id === taskColumn(task)) || [])[1] || "To do";
      const TASK_DUE = [["late", "Overdue", "var(--vp-semantic-color-status-negative, #e03131)"], ["today", "Today", "var(--vp-semantic-color-status-warning, #f08c00)"], ["week", "This week", "var(--vp-semantic-color-extended-blue, #1c7ed6)"], ["next", "Next week", "var(--vp-semantic-color-extended-purple, #7048e8)"], ["later", "Later", "var(--vp-semantic-color-content-quiet)"], ["none", "No date", "var(--vp-semantic-color-border-quiet)"]];
      const TASK_PRIORITIES = [["critical", "Critical", "var(--vp-semantic-color-status-negative, #e03131)"], ["high", "High", "var(--vp-semantic-color-extended-orange, #e8590c)"], ["medium", "Medium", "var(--vp-semantic-color-extended-blue, #1c7ed6)"], ["low", "Low", "var(--vp-semantic-color-content-quiet)"]];
      const listValues = (list) => () => list.map(([id, label, color]) => ({ id, label, color }));
      const PRIORITY_RANK = { critical: 0, high: 1, medium: 2, low: 3 };
      const tasksBoard = boardViewFactory({
        id: "tasks",
        esc: escapeHtml,
        root: () => document.querySelector("#tasks"),
        initial: () => state.tasksBoard,
        save: (value) => { state.tasksBoard = value; vscode?.postMessage({ type: "saveBoardSettings", key: "tasksBoard", value }); },
        rerender: () => renderTasks(),
        views: [
          { id: "week", label: "My week", hint: "Yours, by due date", cols: "due", rows: "none", quick: ["me"] },
          { id: "all", label: "All tasks", hint: "By status", cols: "status", rows: "none", quick: [] },
          { id: "product", label: "By product", hint: "One row per product, by status", cols: "status", rows: "product", quick: [] }
        ],
        columns: {
          status: { label: "Status", hint: "Drag a card to change its status", values: listValues(TASK_STATUSES), of: taskColumn, drop: (id, column) => moveTaskToStatus(id, column === "todo" ? "open" : column) },
          due: { label: "Due date", hint: "Drag a card to give it a date", values: listValues(TASK_DUE), of: taskDueBucket, drop: (id, bucket) => setTaskDue(id, bucket), canDrop: (bucket) => ["today", "week", "next", "none"].includes(bucket) },
          priority: { label: "Priority", hint: "Drag a card to change its priority", values: listValues(TASK_PRIORITIES), of: taskPriority, drop: (id, priority) => updateTaskField(id, { priority }) },
          linked: { label: "What it is for", hint: "The work item, product or person it serves", values: (tasks) => taskRefValues(tasks, taskMainRef, "Nothing yet"), of: (task) => taskMainRef(task) || "none" }
        },
        rows: {
          product: { label: "Product", values: taskProductValues, of: (task) => taskProductRef(task) || "none" },
          linked: { label: "What it is for", values: (tasks) => taskRefValues(tasks, taskMainRef, "Nothing yet"), of: (task) => taskMainRef(task) || "none" },
          priority: { label: "Priority", values: listValues(TASK_PRIORITIES), of: taskPriority }
        },
        quick: [
          { id: "me", label: "Me", title: "Tasks assigned to you", test: (task) => !task.assignee || task.assignee === "me" },
          { id: "late", label: "Overdue", test: (task) => taskDueBucket(task) === "late" },
          { id: "week", label: "Due this week", test: (task) => ["late", "today", "week"].includes(taskDueBucket(task)) }
        ],
        filters: [
          { key: "linked", label: "For", of: (task) => taskEntityRefs(task), options: (tasks) => taskEntityOptions(tasks).filter((option) => !option.ref.startsWith("product:") || isMyProduct(option.ref)).map((option) => ({ value: option.ref, label: taskEntityName(option.ref), icon: graphTypeIcon(graphViewTypeForType(option.ref.split(":")[0])) })).sort((left, right) => left.label.localeCompare(right.label)).concat(tasks.some((task) => !taskEntityRefs(task).length) ? [{ value: "", label: "Not linked" }] : []) },
          { key: "product", label: "Product", of: (task) => taskProductRef(task) || "none", options: (tasks) => taskProductValues(tasks).map((value) => ({ value: value.id, label: value.label, icon: value.icon })) },
          { key: "priority", label: "Priority", of: taskPriority, options: () => TASK_PRIORITIES.map(([value, label]) => ({ value, label })) },
          { key: "assignee", label: "Assigned to", of: (task) => task.assignee || "me", options: () => [{ value: "me", label: "Me" }, { value: "agent", label: "The agent" }] }
        ],
        fields: [{ id: "entity", label: "What it is for" }, { id: "due", label: "Due date" }, { id: "priority", label: "Priority" }, { id: "description", label: "Description" }, { id: "links", label: "Links" }, { id: "assignee", label: "Assignee" }],
        sorts: [
          ["due", "Due date", (left, right) => String(left.deadline || "9999").localeCompare(String(right.deadline || "9999")) || PRIORITY_RANK[taskPriority(left)] - PRIORITY_RANK[taskPriority(right)]],
          ["priority", "Priority", (left, right) => PRIORITY_RANK[taskPriority(left)] - PRIORITY_RANK[taskPriority(right)] || String(left.deadline || "9999").localeCompare(String(right.deadline || "9999"))],
          ["recent", "Recently updated", (left, right) => String(right.updatedAt || "").localeCompare(String(left.updatedAt || ""))]
        ],
        doneColumn: "done",
        doneLabel: "Done tasks",
        // The Done column keeps the recent ones; the others are one click away.
        trim: (id, list, settings) => {
          if (id !== "done" || !settings.done) return undefined;
          const recent = list.filter((task) => -(tasksBoard.daysFromToday(task.updatedAt) ?? -9999) <= settings.done);
          return recent.length < list.length ? { list: recent, hidden: list.length - recent.length, label: "Show " + (list.length - recent.length) + " older" } : undefined;
        },
        search: (task) => [task.title, task.body, task.notes, taskEntityRefs(task).map(taskEntityName).join(" ")].join(" "),
        card: (task, has, draggable) => renderTaskCard(task, has, draggable),
        open: (id) => openTaskDetail(id),
        action: (name, id) => { if (name === "done") { const task = findTask(id); if (task) moveTaskToStatus(id, normalizeTaskStatus(task.status) === "done" ? "open" : "done"); } },
        add: () => openTaskDetail("__new__"),
        laneMeta: (list) => list.length + (list.length === 1 ? " task" : " tasks") + " · " + list.filter((task) => normalizeTaskStatus(task.status) === "done").length + " done",
        emptyText: "No task matches. Clear the filters, or add a task."
      });

      function updateTaskField(id, change) {
        const task = findTask(id);
        if (!task || Object.entries(change).every(([key, value]) => (task[key] || "") === (value || ""))) return;
        state.tasks = (state.tasks || []).map((candidate) => candidate.id === id ? { ...candidate, ...change } : candidate);
        renderTasks();
        renderTaskDetail();
        vscode?.postMessage({ type: "updateTask", id, ...change });
      }

      // Dropped on a due column: today, the end of this week, the end of next week, or no date.
      function setTaskDue(id, bucket) {
        const weekday = new Date().getDay(), toFriday = (5 - weekday + 7) % 7, toSunday = (7 - weekday) % 7;
        const thisWeek = toFriday > 0 && toFriday <= toSunday ? toFriday : Math.max(1, toSunday);
        const deadline = bucket === "today" ? dayOffset(0) : bucket === "week" ? dayOffset(thisWeek) : bucket === "next" ? dayOffset(toSunday + 5) : bucket === "none" ? "" : undefined;
        if (deadline !== undefined) updateTaskField(id, { deadline });
      }

      function moveTaskToStatus(id, status) {
        const task = findTask(id);
        if (!task || !status || taskColumn(task) === taskColumn({ status })) return;
        selectedTaskId = id;
        state.tasks = (state.tasks || []).map((candidate) => candidate.id === id ? { ...candidate, status, updatedAt: new Date().toISOString() } : candidate);
        renderTasks();
        renderTaskDetail();
        vscode?.postMessage({ type: "updateTask", id, status });
      }

      // A task card: done in one click, then what it belongs to, when it is due and how urgent it is.
      function renderTaskCard(task, has = () => true, draggable = false) {
        const id = escapeAttr(task.id);
        const done = normalizeTaskStatus(task.status) === "done";
        const priority = taskPriority(task);
        const ref = taskMainRef(task);
        const links = Array.isArray(task.links) ? task.links.length : 0;
        const who = task.assignee && task.assignee !== "me" ? task.assignee : "";
        const description = String(task.body || "").trim();
        const foot = done
          ? (ref && has("entity") ? taskEntityPill(ref) : "") + '<span class="bv-quiet bv-push">Done' + (task.updatedAt ? " " + escapeHtml(new Date(task.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })) : "") + '</span>'
          : (ref && has("entity") ? taskEntityPill(ref) : "") + (has("due") ? tasksBoard.dueChip(task.deadline) : "") +
            ((priority === "critical" || priority === "high") && has("priority") ? '<span class="bv-flag ' + priority + '">⚑ ' + (priority === "critical" ? "Critical" : "High") + '</span>' : "") +
            (has("links") && links > 1 ? '<span class="bv-quiet" title="' + links + ' links">⛓ ' + links + '</span>' : "") +
            (who && has("assignee") ? '<span class="bv-push bv-who" title="Assigned to ' + escapeAttr(who) + '">' + (who === "agent" ? "✦ agent" : escapeHtml(who)) + '</span>' : "");
        return '<article class="bv-card bv-task' + (done ? " done" : "") + (task.id === selectedTaskId ? " selected" : "") + '" data-bv-card="' + id + '" data-task="' + id + '"' + (draggable ? " data-bv-drag" : "") + ' tabindex="0" role="button" aria-label="' + escapeAttr(task.title) + '">' +
          '<button type="button" class="bv-check" data-bv-act="done" data-bv-id="' + id + '" aria-label="' + (done ? "Mark as not done" : "Mark as done") + '" title="' + (done ? "Mark as not done" : "Mark as done") + '">✓</button>' +
          '<div class="bv-t">' + escapeHtml(task.title) + '</div>' +
          (description && !done && has("description") ? '<div class="bv-d">' + escapeHtml(description) + '</div>' : "") +
          (foot ? '<div class="bv-foot">' + foot + '</div>' : "") + '</article>';
      }

      const taskAsks = {}, taskAskState = {};
      let taskAskSeq = 0;
      function taskAskAgent(key, text) {
        const requestId = "task-" + (++taskAskSeq);
        taskAsks[requestId] = key;
        taskAskState[key] = { pending: true, prompt: text };
        vscode?.postMessage({ type: "askAgentText", requestId, text });
        if (activeCockpitView === "tasks") renderTasks();
        renderTaskDetail();
      }
      function taskAskNotice(key, sentText) {
        const ask = taskAskState[key];
        if (!ask) return "";
        if (ask.pending) return '<p class="summary" role="status">Sending to the agent…</p>';
        if (ask.sent) return '<p class="summary" role="status">' + escapeHtml(sentText) + '</p>';
        return '<p class="summary" role="status">The chat could not be opened. Paste this into it:</p><textarea class="task-ask-copy" readonly rows="4">' + escapeHtml(ask.prompt || "") + '</textarea>';
      }
      const TASK_WORK_ITEM_RULE = "A task is an action someone does. A work item is something you follow in Product until it is done: a problem to solve, what someone asked, what you promised, what you wait for, a bug.";
      function taskWorkItemPrompt(task) {
        return "In OneAgent, the task “" + task.title + "” (task id " + task.id + ") may really be a work item rather than an action. " + TASK_WORK_ITEM_RULE +
          " Read the task and what it is linked to, then ask me one short question: whether it should be one and why, or say it is a real task. On my yes, create the work item in English with the task's description, its links (product, people, other items) and what is good to know (asked by, promised to, waiting on, bug), then archive the task and tell me what you did. Change nothing before my answer.";
      }
      function tasksWorkItemsPrompt() {
        return "In OneAgent, go through my open tasks and find the ones that are really work items rather than actions. " + TASK_WORK_ITEM_RULE +
          " Take them one at a time: for each, ask me one short question (whether it should be one and why). On my yes, create the work item in English with the task's description, its links and what is good to know (asked by, promised to, waiting on, bug), archive the task, then go on to the next one. On my no, leave it as a task. Change nothing before my answer, and stop when I say so.";
      }
      function taskWorkItemHtml(task) {
        if (task.status === "archived") return "";
        return '<div class="task-work-item"><b>Is it a work item?</b><span>' + escapeHtml(TASK_WORK_ITEM_RULE) + '</span>' +
          '<div class="detail-actions"><button class="action" id="taskWorkItem" type="button"' + (taskAskState["item:" + task.id]?.pending ? ' disabled' : '') + '>Ask the agent to turn it into one</button></div>' +
          '<p class="summary" id="taskWorkItemNotice" role="status"></p>' + taskAskNotice("item:" + task.id, "Sent to the agent: answer its question in the chat.") + '</div>';
      }

      // The task card: its title and description written in place, its properties as one-click
      // choices, what it is for as pills, then its notes. Creating a task uses the same card.
      const TASK_PRIORITY_CHOICES = [["low", "Low"], ["medium", "Medium"], ["high", "High"], ["critical", "Critical"]];
      const TASK_ASSIGNEE_CHOICES = [["me", "Me"], ["agent", "The agent"]];
      const TASK_ORIGINS = { manual: "Added by you", agent: "Added by the agent", inbox: "Accepted in the Inbox", concept: "Found in a document", task: "Added from another task" };
      const taskOneLine = (value) => String(value || "").replace(/\\s*\\n\\s*/g, " ").trim();
      function taskMetaText(task) {
        return [TASK_ORIGINS[task.origin] || "", task.createdAt ? "created " + relativeTime(task.createdAt) : "", task.updatedAt && task.updatedAt !== task.createdAt ? "changed " + relativeTime(task.updatedAt) : ""].filter(Boolean).join(" · ");
      }
      function taskChoiceHtml(id, label, choices, value) {
        return '<div class="td-prop"><span class="td-l" id="' + escapeAttr(id) + 'Label">' + escapeHtml(label) + '</span>' +
          '<div class="td-seg" role="radiogroup" aria-labelledby="' + escapeAttr(id) + 'Label" data-td-seg="' + escapeAttr(id) + '">' +
          choices.map(([choice, text]) => '<button type="button" role="radio" class="td-opt td-opt-' + escapeAttr(choice) + '" data-td-value="' + escapeAttr(choice) + '" aria-checked="' + (choice === value) + '">' + escapeHtml(text) + '</button>').join("") +
          '</div><input type="hidden" id="' + escapeAttr(id) + '" value="' + escapeAttr(value) + '"></div>';
      }
      function taskFormHtml(ids, values) {
        const prefix = ids.links;
        return '<textarea id="' + ids.title + '" class="td-title" rows="1" maxlength="180" data-vp-native placeholder="What is there to do?" aria-label="Title">' + escapeHtml(values.title) + '</textarea>' +
          '<textarea id="' + ids.body + '" class="td-desc" rows="2" maxlength="2000" data-vp-native placeholder="Add a description…" aria-label="Description">' + escapeHtml(values.body) + '</textarea>' +
          '<div class="td-props">' +
          taskChoiceHtml(ids.status, "Status", TASK_STATUSES.map(([value, label]) => [value === "todo" ? "open" : value, label]), values.status) +
          taskChoiceHtml(ids.priority, "Priority", TASK_PRIORITY_CHOICES, values.priority) +
          taskChoiceHtml(ids.assignee, "Assigned to", TASK_ASSIGNEE_CHOICES, values.assignee) +
          '<div class="td-prop"><label class="td-l" for="' + ids.deadline + '">Due</label><div class="td-due"><input id="' + ids.deadline + '" class="td-date" type="date" data-vp-native value="' + escapeAttr(values.deadline) + '">' +
          '<button type="button" class="td-clear" data-td-clear="' + ids.deadline + '"' + (values.deadline ? '' : ' hidden') + '>No date</button></div></div>' +
          '<div class="td-prop td-prop-for"><span class="td-l">What it is for</span><div class="td-for">' +
          '<div class="td-links" id="' + escapeAttr(prefix) + 'TaskLinkChips"></div>' +
          '<input type="hidden" id="' + escapeAttr(prefix) + 'TaskLinks" value="' + escapeAttr(taskLinksToText(values.links || [])) + '">' +
          '<details class="td-add" data-td-add="' + escapeAttr(prefix) + '"><summary>+ Link it to a work item, a product or a person</summary>' +
          customMenuHtml(prefix + "TaskRelation", "How it is linked", TASK_RELATION_TYPES, "concerns") +
          taskLinkEntityPickerHtml(prefix, captureEntities()) +
          '<div class="detail-actions"><button type="button" class="action" id="' + escapeAttr(prefix) + 'AddTaskLink">Add the link</button></div>' +
          '</details></div></div>' +
          '</div>' +
          '<label class="td-notes-l" for="' + ids.notes + '">Notes</label>' +
          '<textarea id="' + ids.notes + '" class="td-notes" rows="2" data-vp-native placeholder="What to remember while doing it">' + escapeHtml(values.notes) + '</textarea>';
      }
      function taskGrow(area) { if (!area?.style) return; area.style.height = "auto"; area.style.height = area.scrollHeight + "px"; }
      function bindTaskForm(root, prefix) {
        if (!root?.querySelectorAll) return;
        bindMenus(root);
        bindTaskLinkSelector(prefix);
        root.querySelectorAll("[data-td-seg]").forEach((group) => group.querySelectorAll("[data-td-value]").forEach((option) => option.addEventListener("click", () => {
          const input = document.querySelector("#" + group.dataset.tdSeg);
          if (input) input.value = option.dataset.tdValue;
          group.querySelectorAll("[data-td-value]").forEach((other) => other.setAttribute("aria-checked", String(other === option)));
        })));
        root.querySelectorAll("[data-td-clear]").forEach((button) => button.addEventListener("click", () => {
          const input = document.querySelector("#" + button.dataset.tdClear);
          if (input) input.value = "";
          button.hidden = true;
        }));
        root.querySelectorAll(".td-date").forEach((input) => input.addEventListener("change", () => { const clear = root.querySelector('[data-td-clear="' + input.id + '"]'); if (clear) clear.hidden = !input.value; }));
        root.querySelectorAll(".td-title, .td-desc, .td-notes").forEach((area) => { taskGrow(area); area.addEventListener("input", () => taskGrow(area)); });
        // The title stays one line: Enter does not break it.
        root.querySelectorAll(".td-title").forEach((area) => area.addEventListener("keydown", (event) => { if (event.key === "Enter") event.preventDefault(); }));
        document.querySelector("#" + prefix + "AddTaskLink")?.addEventListener("click", () => { const add = root.querySelector('[data-td-add="' + prefix + '"]'); if (add) add.open = false; });
      }

      function renderTaskDetail() { detailWindows.render("tasks", renderTaskDetailContent); }
      function renderTaskDetailContent() {
        if (selectedTaskId === "__new__") {
          renderNewTaskDetail();
          return;
        }
        const task = findTask(selectedTaskId);
        document.querySelector("#taskDetailStatus").textContent = task ? taskColumnLabel(task) : "none";
        if (!task) {
          document.querySelector("#taskDetail").innerHTML = '<p class="summary">Select a task to inspect details, set owner, priority and deadline.</p><button class="action" id="emptyAddTask">Add task</button>';
          document.querySelector("#emptyAddTask").addEventListener("click", () => {
            selectedTaskId = "__new__";
            renderTasks();
            renderTaskDetail();
          });
          return;
        }
        document.querySelector("#taskDetail").innerHTML =
          '<div class="task-detail td">' +
          taskFormHtml({ title: "taskTitle", body: "taskBody", status: "taskStatus", priority: "taskPriority", assignee: "taskAssignee", deadline: "taskDeadline", notes: "taskNotes", links: "edit" }, {
            title: task.title, body: task.body || "", status: taskColumn(task) === "todo" ? "open" : taskColumn(task), priority: task.priority || "medium",
            assignee: task.assignee || "me", deadline: task.deadline || "", notes: task.notes || "", links: taskEditableLinks(task)
          }) +
          taskWorkItemHtml(task) +
          '<p class="td-meta">' + escapeHtml(taskMetaText(task)) + '</p>' +
          '<div class="td-foot"><button type="button" class="vp-link vp-link--small td-quiet" data-career-ref="task:' + escapeAttr(task.id) + '">To highlight in a one-to-one</button>' +
          '<button type="button" class="vp-link vp-link--small td-quiet" id="archiveTask">Archive</button>' +
          '<button type="button" class="vp-button vp-button--small" id="saveTask">Save</button></div>' +
          '</div>';
        bindTaskForm(document.querySelector("#taskDetail"), "edit");
        const draftSnapshot = () => JSON.stringify(["taskTitle", "taskBody", "taskStatus", "taskPriority", "taskAssignee", "taskDeadline", "taskNotes", "editTaskLinks"].map(id => document.querySelector("#" + id)?.value || ""));
        const originalDraft = draftSnapshot();
        document.querySelector("#taskWorkItem")?.addEventListener("click", () => {
          if (draftSnapshot() !== originalDraft) {
            document.querySelector("#taskWorkItemNotice").textContent = "Save the card’s changes first.";
            return;
          }
          taskAskAgent("item:" + task.id, taskWorkItemPrompt(task));
        });
        document.querySelector("#saveTask").addEventListener("click", () => {
          submitDetail({
            type: "updateTask",
            id: task.id,
            title: taskOneLine(document.querySelector("#taskTitle").value) || "none",
            body: document.querySelector("#taskBody").value || "none",
            status: document.querySelector("#taskStatus").value === "open" && taskColumn(task) === "todo" ? normalizeTaskStatus(task.status) : document.querySelector("#taskStatus").value,
            priority: document.querySelector("#taskPriority").value,
            assignee: document.querySelector("#taskAssignee").value,
            deadline: document.querySelector("#taskDeadline").value || "none",
            notes: document.querySelector("#taskNotes").value || "none",
            links: parseTaskLinksText(document.querySelector("#editTaskLinks").value)
          });
        });
        document.querySelector("#archiveTask").addEventListener("click", () => {
          submitDetail({ type: "deleteTask", id: task.id });
        });
      }

      function renderNewTaskDetail() {
        document.querySelector("#taskDetailStatus").textContent = "new";
        document.querySelector("#taskDetail").innerHTML =
          '<div class="task-detail td">' +
          taskFormHtml({ title: "newTaskTitle", body: "newTaskBody", status: "newTaskStatus", priority: "newTaskPriority", assignee: "newTaskAssignee", deadline: "newTaskDeadline", notes: "newTaskNotes", links: "new" }, {
            title: "", body: "", status: "open", priority: "medium", assignee: "me", deadline: "", notes: "", links: []
          }) +
          '<div class="td-foot"><button type="button" class="vp-link vp-link--small td-quiet" id="cancelNewTask">Cancel</button>' +
          '<button type="button" class="vp-button vp-button--small" id="createTask">Create the task</button></div>' +
          '</div>';
        bindTaskForm(document.querySelector("#taskDetail"), "new");
        document.querySelector("#newTaskTitle")?.focus();
        document.querySelector("#cancelNewTask").addEventListener("click", () => {
          detailWindows.requestClose();
        });
        document.querySelector("#createTask").addEventListener("click", () => {
          const title = taskOneLine(document.querySelector("#newTaskTitle").value);
          if (!title) {
            document.querySelector("#newTaskTitle").focus();
            return;
          }
          submitDetail({
            type: "createTask",
            title,
            body: document.querySelector("#newTaskBody").value || "",
            status: document.querySelector("#newTaskStatus").value,
            priority: document.querySelector("#newTaskPriority").value,
            assignee: document.querySelector("#newTaskAssignee").value,
            deadline: document.querySelector("#newTaskDeadline").value || "",
            notes: document.querySelector("#newTaskNotes").value || "",
            links: parseTaskLinksText(document.querySelector("#newTaskLinks").value)
          });
        });
      }

      const NOTE_ATTENTION_TAG = "needs-attention";
      const NOTE_RESOLVED_TAG = "resolved";

      function isManualNote(capture) {
        return Boolean(capture && (capture.contentType === "note" || capture.contentType === "question"));
      }

      function manualNoteStateItems(value) {
        const scoped = Array.isArray(value?.manualNotes) ? value.manualNotes : value?.captures;
        return (scoped || []).filter(isManualNote);
      }

      function manualNoteVersion(note) {
        return [
          note?.updatedAt,
          note?.contentHash,
          note?.sourceId,
          note?.status,
          note?.title,
          note?.contentType,
          note?.primaryEntityKind,
          note?.primaryEntityId,
          note?.curationStatus,
          note?.curatedAt,
          JSON.stringify(note?.relatedEntities || []),
          JSON.stringify(note?.tags || [])
        ].join("|");
      }

      function rememberSavedManualNote(note) {
        pendingSavedManualNotes.set(note.id, {
          note,
          scopeKey: JSON.stringify(state.contextScope?.scope || null)
        });
        state.manualNotes = [
          ...(state.manualNotes || []).filter((item) => item.id !== note.id),
          note
        ];
      }

      function mergePendingSavedManualNotes(nextState) {
        // A background snapshot may have started before a save. Keep the
        // confirmed local note visible until a snapshot contains its version.
        const incomingNotes = Array.isArray(nextState.manualNotes) ? nextState.manualNotes : [];
        const scopeKey = JSON.stringify(nextState.contextScope?.scope || null);
        for (const [id, pending] of pendingSavedManualNotes) {
          if (pending.scopeKey !== scopeKey) {
            pendingSavedManualNotes.delete(id);
            continue;
          }
          const saved = pending.note;
          const incoming = incomingNotes.find((note) => note.id === id);
          if (incoming && (manualNoteVersion(incoming) === manualNoteVersion(saved)
            || manualNoteRecency(incoming) > manualNoteRecency(saved))) {
            pendingSavedManualNotes.delete(id);
          } else {
            nextState.manualNotes = [...(nextState.manualNotes || []).filter((note) => note.id !== id), saved];
          }
        }
      }

      function invalidateChangedManualNoteDetails(previousState, nextState) {
        const previous = new Map(manualNoteStateItems(previousState).map((note) => [note.id, note]));
        const next = new Map(manualNoteStateItems(nextState).map((note) => [note.id, note]));
        const trackedIds = new Set([
          ...Object.keys(noteDetailCache),
          ...Object.keys(manualNoteDetailFailures),
          ...pendingManualNoteDetailIds
        ]);
        for (const id of trackedIds) {
          if (!next.has(id) || manualNoteVersion(previous.get(id)) !== manualNoteVersion(next.get(id))) {
            delete noteDetailCache[id];
            delete manualNoteDetailFailures[id];
            pendingManualNoteDetailIds.delete(id);
            if (pendingNoteDetailId === id) pendingNoteDetailId = undefined;
          }
        }
      }

      function manualNoteTimestamp(note, field) {
        const timestamp = Date.parse(note?.[field] || "");
        return Number.isFinite(timestamp) ? timestamp : undefined;
      }

      function manualNoteRecency(note) {
        return manualNoteTimestamp(note, "updatedAt") ?? manualNoteTimestamp(note, "createdAt") ?? 0;
      }

      function manualNotes() {
        return manualNoteStateItems(state).slice().sort((left, right) =>
          manualNoteRecency(right) - manualNoteRecency(left)
          || String(left.id || "").localeCompare(String(right.id || ""))
        );
      }

      function findManualNote(id) {
        if (!id || id === "__new__") return undefined;
        return manualNotes().find((note) => note.id === id);
      }

      function manualNoteEntityRef(note) {
        return note?.primaryEntityKind && note?.primaryEntityId
          ? note.primaryEntityKind + ":" + note.primaryEntityId
          : "";
      }

      function manualNoteEntityRefs(note) {
        return [...new Set([
          manualNoteEntityRef(note),
          ...(note?.relatedEntities || []).map((related) => related.entityKind + ":" + related.entityId)
        ].filter(Boolean))];
      }

      function manualNoteStatus(note) {
        const tags = new Set(Array.isArray(note?.tags) ? note.tags : []);
        if (note?.status === "superseded") return "archived";
        if (note?.status === "archived" && tags.has(NOTE_RESOLVED_TAG)) return "resolved";
        if (note?.status === "archived") return "archived";
        return "active";
      }

      function activeStrictContext() {
        if (state.contextScope?.scope?.mode !== "strict") return undefined;
        return state.contextScope.resolved || state.contextScope;
      }

      function manualNoteWritableEntities() {
        const entities = captureEntities();
        const context = activeStrictContext();
        if (!context) return entities;
        if ((context.scope?.sourceAccess || "full") !== "full") return [];
        const allowed = new Set((context.entities || []).map((entity) => entity.kind + ":" + entity.id));
        const metadataOnly = new Set(context.metadataOnlyEntityRefs || []);
        return entities.filter((entity) => {
          const ref = entity.kind + ":" + entity.id;
          return allowed.has(ref) && !metadataOnly.has(ref);
        });
      }

      function manualNotePreview(note) {
        const detail = noteDetailCache[note.id];
        if (manualNoteDetailFailures[note.id] || detail?.detailError) {
          return "Content unavailable. Open this note to retry.";
        }
        const content = String(detail?.content || "").trim();
        if (!content) return "Open to read this note.";
        return content.replace(/^#+\\s*/gm, "").replace(/\\s+/g, " ").slice(0, 220);
      }

      // Notes (notes-page.js): quick capture on top, then each note by where it is in its life.
      function renderNotes() {
        const root = document.querySelector("#notes");
        if (!root) return;
        const allNotes = manualNotes();
        if (document.querySelector('[data-panel="notes"]')?.classList.contains("active")) {
          const missingDetailIds = allNotes
            .filter((note) =>
              !noteDetailCache[note.id]
              && !manualNoteDetailFailures[note.id]
              && !pendingManualNoteDetailIds.has(note.id)
            )
            .map((note) => note.id);
          for (let offset = 0; offset < missingDetailIds.length; offset += 100) {
            const ids = missingDetailIds.slice(offset, offset + 100);
            for (const id of ids) pendingManualNoteDetailIds.add(id);
            vscode?.postMessage({ type: "loadManualNotes", ids });
          }
        }
        notesPage.render();
      }

      // What the agent took from a note, in the words of the Inbox: new (＋), adds to (↻) or links (⇄).
      function notesObservationSummary(observation) {
        const meta = observation?.metadata && typeof observation.metadata === "object" ? observation.metadata : {};
        const subject = observation?.subjectKind && observation?.subjectId ? observation.subjectKind + ":" + observation.subjectId : "";
        const link = ibxLinkOf(observation);
        if (link) return { family: "link", title: ibxEntityName(link.source) + " → " + ibxEntityName(link.target), what: String(link.type || "related_to").replace(/_/g, " "), meta: "A link between two things you have" };
        if (meta.newEntity && meta.newEntity.kind) return { family: "create", title: String(meta.newEntity.label || observation.title || ""), what: "new " + String(meta.newEntity.kind).replace(/_/g, " "), meta: subject ? "Linked to " + ibxEntityName(subject) : "" };
        const kind = ibxKind(observation);
        return { family: subject ? "update" : "", title: String(observation?.title || ""), what: kind.label.toLowerCase(), meta: subject ? "Adds to " + ibxEntityName(subject) : "Stays with the note" };
      }
      function notesProposalSummary(proposal) {
        return proposal.existing
          ? { family: "update", title: ibxEntityName(proposal.existing), what: "update of a work item", meta: "From this note" }
          : { family: "create", title: String(proposal.label || ""), what: "new work item", meta: "From this note" };
      }
      // Opens the Inbox on what a note brought, when something is left to decide.
      function openInboxForNote(captureId) {
        inboxMode = "decide";
        inboxTab = "all";
        ibxFindReset();
        const found = captureId && (state.curationPackages || []).find((detail) => (detail.capture?.id || detail.package?.captureId) === captureId && ibxObservations(detail).some(ibxOpen));
        const proposal = captureId && !found && (state.noteProposals || []).find((entry) => entry.captureId === captureId);
        if (found) { inboxPick = "package:" + found.package.id; inboxPickExplicit = true; }
        else if (proposal) { inboxPick = "item:" + proposal.id; inboxPickExplicit = true; }
        if (detailWindows.isOpen("notes") && !detailWindows.requestClose()) return;
        setActiveView("inbox");
        renderInbox();
      }

      function openNewManualNote(primary, seed) {
        if (!detailWindows.open("notes", "__new__", "New note")) return;
        const available = new Set(manualNoteWritableEntities().map((entity) => entity.kind + ":" + entity.id));
        const links = (Array.isArray(seed?.links) ? seed.links : []).filter((ref) => available.has(ref));
        if (primary && available.has(primary) && !links.includes(primary)) links.unshift(primary);
        noteDraftSeed = { title: String(seed?.title || ""), body: String(seed?.body || ""), kind: seed?.kind === "question" ? "question" : "note", today: Boolean(seed?.today), links, fromQuick: Boolean(seed?.fromQuick) };
        selectedNoteId = "__new__";
        // Opening another new note should start with a fresh editor.
        const detailRoot = document.querySelector("#noteDetail");
        if (detailRoot) delete detailRoot.dataset.manualNoteEditorId;
        setActiveView("notes");
        renderNoteDetail();
      }

      function selectManualNote(id) {
        if (!detailWindows.open("notes", id, "Note")) return;
        selectedNoteId = id;
        renderNoteDetail();
      }

      function manualNoteEditorHtml(note, detail) {
        const creating = !note;
        const current = creating ? {} : { ...(detail || {}), ...(note || {}) };
        const historical = current.status === "superseded";
        const strict = activeStrictContext();
        const writable = manualNoteWritableEntities().map((entity) => entity.kind + ":" + entity.id);
        const canSave = !historical && (!strict || (writable.length > 0 && (creating || writable.includes(manualNoteEntityRef(current)))));
        return notesPage.editorHtml({ note, detail, prefix: creating ? "newNote" : "editNote", creating, historical, canSave, seed: creating ? noteDraftSeed : undefined });
      }

      function renderNoteDetail() { detailWindows.render("notes", renderNoteDetailContent); }
      function renderNoteDetailContent() {
        const root = document.querySelector("#noteDetail");
        const statusChip = document.querySelector("#noteDetailStatus");
        if (!root || !statusChip) return;
        if (!document.querySelector('[data-panel="notes"]')?.classList.contains("active")) return;
        if (selectedNoteId === "__new__") {
          statusChip.textContent = "new";
          // Background note loads and cockpit refreshes must not replace the
          // textarea while someone is typing in a new note.
          if (root.dataset.manualNoteEditorId === "__new__" && root.querySelector("#newNoteContent")) return;
          root.innerHTML = manualNoteEditorHtml(undefined, undefined);
          root.dataset.manualNoteEditorId = "__new__";
          root.dataset.manualNoteEditorVersion = "";
          root.dataset.manualNoteEditorDirty = "false";
          bindManualNoteEditor(undefined);
          return;
        }
        const note = findManualNote(selectedNoteId);
        statusChip.textContent = note ? manualNoteStatus(note) : "none";
        if (!note) {
          root.innerHTML = '<p class="summary">This note is no longer here.</p><button class="action" id="emptyAddManualNote">Write a note</button>';
          root.querySelector("#emptyAddManualNote")?.addEventListener("click", () => openNewManualNote());
          return;
        }
        if (root.dataset.manualNoteEditorId === note.id
          && root.dataset.manualNoteEditorDirty === "true"
          && root.querySelector("#editNoteContent")) return;
        const detail = noteDetailCache[note.id];
        const detailFailure = manualNoteDetailFailures[note.id] || detail?.detailError;
        if (detailFailure) {
          root.innerHTML =
            '<div class="inbox-problems"><strong>Note content unavailable</strong><span>' + escapeHtml(detailFailure) + '</span></div>' +
            '<div class="detail-actions"><button class="action" id="retryManualNoteDetail">Retry</button></div>';
          root.querySelector("#retryManualNoteDetail")?.addEventListener("click", () => {
            delete noteDetailCache[note.id];
            delete manualNoteDetailFailures[note.id];
            pendingManualNoteDetailIds.add(note.id);
            pendingNoteDetailId = note.id;
            root.innerHTML = '<p class="summary">Loading note…</p>';
            vscode?.postMessage({ type: "loadManualNote", id: note.id });
          });
          return;
        }
        if (!detail) {
          root.innerHTML = '<p class="summary">Loading note…</p>';
          if (!pendingManualNoteDetailIds.has(note.id)) {
            pendingNoteDetailId = note.id;
            pendingManualNoteDetailIds.add(note.id);
            vscode?.postMessage({ type: "loadManualNote", id: note.id });
          }
          return;
        }
        const version = manualNoteVersion(note);
        if (root.dataset.manualNoteEditorId === note.id
          && root.dataset.manualNoteEditorVersion === version
          && root.querySelector("#editNoteContent")) return;
        root.innerHTML = manualNoteEditorHtml(note, detail);
        root.dataset.manualNoteEditorId = note.id;
        root.dataset.manualNoteEditorVersion = version;
        root.dataset.manualNoteEditorDirty = "false";
        bindManualNoteEditor({ ...detail, ...note, content: detail.content });
      }

      function bindManualNoteEditor(note) {
        const creating = !note;
        const editor = document.querySelector("#noteDetail");
        if (editor && !editor.dataset.manualNoteDirtyBound) {
          editor.addEventListener("input", () => { editor.dataset.manualNoteEditorDirty = "true"; });
          editor.addEventListener("change", () => { editor.dataset.manualNoteEditorDirty = "true"; });
          editor.dataset.manualNoteDirtyBound = "true";
        }
        notesPage.bindEditor({ root: editor, note, prefix: creating ? "newNote" : "editNote", creating,
          save: (message) => submitDetail(message), cancel: () => detailWindows.requestClose() });
      }

      function ibxHowHidden() { try { return window.localStorage.getItem("oneagent.inbox.howHidden") === "1"; } catch { return false; } }
      function ibxSetHowHidden(hidden) { try { window.localStorage.setItem("oneagent.inbox.howHidden", hidden ? "1" : "0"); } catch { /* the banner simply shows again */ } }
      function ibxPlural(word, n) {
        if (n === 1) return word;
        if (/person$/.test(word)) return word.replace(/person$/, "people");
        if (/[^aeiou]y$/.test(word)) return word.slice(0, -1) + "ies";
        return word + "s";
      }
      function ibxDate(iso, year) {
        const time = Date.parse(iso || "");
        return Number.isFinite(time) ? new Date(time).toLocaleDateString("en-GB", year ? { day: "numeric", month: "short", year: "numeric" } : { day: "numeric", month: "short" }) : "";
      }
      function ibxDocKind(capture) {
        const type = String(capture?.contentType || "");
        return IBX_DOC_KINDS[type] || (type ? type.charAt(0).toUpperCase() + type.slice(1).replace(/_/g, " ") : "Document");
      }
      function ibxEntityName(ref) {
        const parsed = parseEntityRefString(String(ref || ""));
        if (!parsed) return String(ref || "");
        const entity = (state.entities || []).find((candidate) => candidate.kind === parsed.kind && candidate.id === parsed.id);
        if (entity) return entity.label || entity.id;
        const label = refLabel(parsed.kind + ":" + parsed.id);
        return label && label !== parsed.kind + ":" + parsed.id ? label : parsed.id;
      }
      function ibxEntityText(ref) {
        const parsed = parseEntityRefString(String(ref || ""));
        return parsed ? ibxEntityName(ref) + " (" + parsed.kind.replace(/_/g, " ") + ")" : "";
      }
      // What the person typed or picked in an entity field: a known entity's ref, "" when empty, undefined when unknown.
      function ibxResolveEntity(text) {
        const value = String(text || "").trim();
        if (!value) return "";
        const entities = state.entities || [];
        const parsed = parseEntityRefString(value);
        if (parsed && entities.some((entity) => entity.kind === parsed.kind && entity.id === parsed.id)) return parsed.kind + ":" + parsed.id;
        const lower = value.toLowerCase();
        const hit = entities.find((entity) => ((entity.label || entity.id) + " (" + String(entity.kind).replace(/_/g, " ") + ")").toLowerCase() === lower)
          || entities.find((entity) => String(entity.label || entity.id).toLowerCase() === lower);
        return hit ? hit.kind + ":" + hit.id : undefined;
      }
      function ibxPill(ref) {
        const parsed = parseEntityRefString(String(ref || ""));
        if (!parsed) return '<span class="ibx-pill">' + escapeHtml(String(ref || "")) + '</span>';
        return '<span class="ibx-pill" title="' + escapeAttr(parsed.kind.replace(/_/g, " ")) + '">' + graphTypeIcon(graphViewTypeForType(parsed.kind)) + escapeHtml(ibxEntityName(ref)) + '</span>';
      }
      function ibxKind(observation) {
        const meta = observation?.metadata && typeof observation.metadata === "object" ? observation.metadata : {};
        if (meta.newEntity && meta.newEntity.kind) {
          const kind = String(meta.newEntity.kind).replace(/_/g, " ");
          return { key: "new:" + kind, label: "New " + kind, color: "#e8590c" };
        }
        if (meta.link && typeof meta.link === "object" && meta.link.target) return { key: "relationship", label: "Link", color: "#0ca678" };
        const known = IBX_KINDS[observation?.kind];
        return { key: String(observation?.kind || "claim"), label: known ? known[0] : String(observation?.kind || "Information").replace(/_/g, " "), color: known ? known[1] : "#868e96" };
      }
      function ibxChips(observations) {
        const counts = new Map();
        for (const observation of observations) {
          const kind = ibxKind(observation);
          const entry = counts.get(kind.key) || { kind, n: 0 };
          entry.n += 1;
          counts.set(kind.key, entry);
        }
        return [...counts.values()].map(({ kind, n }) => '<span class="ibx-k" style="--c:' + kind.color + '"><i></i>' + n + ' ' + escapeHtml(ibxPlural(kind.label.toLowerCase(), n)) + '</span>').join("");
      }
      function ibxObservations(detail) {
        return (Array.isArray(detail?.observations) ? detail.observations : []).filter((observation) => ["captured", "proposed", "accepted", "rejected"].includes(String(observation.validationStatus || "proposed")));
      }
      function ibxOpen(observation) { return ["captured", "proposed"].includes(String(observation?.validationStatus || "proposed")); }
      function ibxFindObs(id) {
        for (const detail of liveCurationPackageDetails()) {
          const observation = (Array.isArray(detail?.observations) ? detail.observations : []).find((candidate) => candidate.id === id);
          if (observation) return { detail, observation };
        }
        return undefined;
      }
      function ibxLinkOf(observation) {
        const meta = observation?.metadata && typeof observation.metadata === "object" ? observation.metadata : {};
        const base = meta.link && typeof meta.link === "object" && meta.link.target ? meta.link : undefined;
        if (!base) return undefined;
        const edit = inboxLinkEdits[observation.id] || {};
        const subject = observation.subjectKind && observation.subjectId ? observation.subjectKind + ":" + observation.subjectId : "";
        return { source: edit.source || String(base.source || subject), target: edit.target || String(base.target), type: edit.type || String(base.type || "related_to") };
      }
      function ibxLinkOverride(observation) {
        const base = observation?.metadata?.link, now = ibxLinkOf(observation);
        if (!base || !now) return undefined;
        return now.source !== String(base.source || "") || now.target !== String(base.target) || now.type !== String(base.type || "") ? now : undefined;
      }
      function ibxGroups() {
        const time = (entry) => Date.parse(entry?.package?.createdAt || entry?.createdAt || "") || 0;
        const newest = (left, right) => time(right) - time(left);
        const learned = (state.curationPackages || []).filter((detail) => detail && detail.package).slice().sort(newest);
        const changes = [], help = [], auto = [];
        for (const item of (state.inbox || []).filter((entry) => entry.status === "pending")) {
          const payload = item.payload || {};
          const violations = Array.isArray(payload.violations) ? payload.violations : [];
          if (payload.proposalKind === "curation_review") (violations.length ? help : auto).push(item);
          else changes.push(item);
        }
        return { learned, changes: changes.sort(newest), help: help.sort(newest), auto: auto.sort(newest) };
      }

      // The groups of the list, each with its name at the top of the page and its title in the list.
      const IBX_GROUPS = [
        ["sheets", "Shared sheets", "From your shared sheets"],
        ["priorities", "Moved from Priorities", "Moved from Priorities"],
        ["reread", "Read again", "Read again by the agent"],
        ["learned", "Learned from documents", "Learned from your documents"],
        ["changes", "Proposed changes", "Changes proposed by the agent"],
        ["help", "Needs your help", "Needs your help"]
      ];
      const IBX_LIKE_NOTE = (n) => '<b>' + n + '</b> ' + (n === 1 ? 'looks like an item you already have: open it' : 'look like items you already have: open them') + ' to add ' + (n === 1 ? 'it' : 'them') + ' there, or create ' + (n === 1 ? 'it' : 'them') + ' on ' + (n === 1 ? 'its' : 'their') + ' own.';
      const IBX_SORTS = [["group", "By group"], ["newest", "Newest first"], ["oldest", "Oldest first"], ["level", "Highest priority first"], ["title", "Title, A to Z"]];
      const IBX_FILTERS = [["type", "Type"], ["product", "Product"], ["level", "Priority"], ["facts", "Good to know"]];
      // Everything that waits, one line per row, in its group. A work item found in a document goes with it.
      function ibxLines(groups = ibxGroups()) {
        const line = (group, item, parent) => ({ group, key: "item:" + item.id, item, parent });
        const learned = groups.learned.flatMap((detail) => {
          const key = "package:" + detail.package.id;
          return [{ group: "learned", key, detail }, ...ibxNewSubjects(detail.capture?.id || detail.package.captureId).map((item) => line("learned", item, key))];
        });
        const nested = new Set(learned.filter((entry) => entry.item).map((entry) => entry.item.id));
        const groupOf = (item) => item.type === "sheet_review" ? "sheets" : ibxFromPriorities(item) ? "priorities" : ibxReread(item) ? "reread" : "changes";
        return [...learned, ...groups.changes.filter((item) => !nested.has(item.id)).map((item) => line(groupOf(item), item)), ...groups.help.map((item) => line("help", item))];
      }
      function ibxWorkTitle(item) {
        const proposal = item.payload?.proposal || {};
        return proposal.existing ? item.takeOn?.item?.label || ibxEntityName(proposal.existing) : (inboxWorkEdits[item.id] || {}).label || proposal.label || item.title;
      }
      // My products by name; the others together.
      function ibxProductKeys(refs, names) {
        const found = new Set();
        for (const ref of refs.filter(Boolean)) {
          if (String(ref).startsWith("product:")) found.add(ref);
          else if (typeof productPage !== "undefined") for (const product of productPage.productsOf(ref) || []) found.add(product);
        }
        for (const name of names || []) { const entity = (state.entities || []).find((candidate) => candidate.kind === "product" && candidate.label === name); if (entity) found.add("product:" + entity.id); }
        const mine = [...found].filter((ref) => isMyProduct(ref));
        return mine.length ? mine : [found.size ? "other" : "none"];
      }
      // What a line is, to search it, filter it and put it in order.
      function ibxLineInfo(line) {
        if (line.info) return line.info;
        if (line.detail) {
          const record = line.detail.package, capture = line.detail.capture || {}, source = line.detail.source || {};
          const origin = ibxOriginOf(capture), from = origin && IBX_ORIGIN[origin.kind];
          const subject = capture.primaryEntityKind && capture.primaryEntityId ? capture.primaryEntityKind + ":" + capture.primaryEntityId : "";
          const title = capture.title || record.title || source.title || record.id, type = from ? from[0] : ibxDocKind(capture);
          line.info = { title, type, product: ibxProductKeys([subject]), level: "", facts: [], at: Date.parse(record.createdAt || "") || 0,
            text: [title, origin?.title, type, subject ? ibxEntityName(subject) : "", ...ibxObservations(line.detail).map((observation) => observation.title)] };
        } else {
          const item = line.item, payload = item.payload || {}, work = payload.proposalKind === "work_item", proposal = work ? payload.proposal || {} : {};
          const facts = work ? ibxFactsOf(item) : {}, title = work ? ibxWorkTitle(item) : item.title, type = line.group === "help" ? "Unfinished reading" : inboxProposalKind(item).label;
          const products = [proposal.product, proposal.existing, proposal.partOf, typeof payload.primaryEntity === "string" ? payload.primaryEntity : "", item.productId ? "product:" + item.productId : ""];
          line.info = { title, type, product: ibxProductKeys(products, item.takeOn?.item?.products), level: String(proposal.level || "").toUpperCase(), facts: Object.keys(facts), at: Date.parse(item.createdAt || "") || 0,
            text: [title, item.title, type, proposal.rowTitle, proposal.label, proposal.problem, proposal.solution, proposal.quarter, proposal.due, proposal.product ? ibxEntityName(proposal.product) : "", ...(item.takeOn?.item?.products || []),
              ...Object.entries(facts).map(([key, fact]) => ibxFactText(key, fact)), ...(Array.isArray(proposal.solutions) ? proposal.solutions.map((solution) => solution.label) : []), inboxCaptureLabel(item), payload.targetPath] };
        }
        line.info.text = line.info.text.filter(Boolean).join(" \\n ").toLowerCase();
        return line.info;
      }
      const ibxFilterValues = (info, group) => Array.isArray(info[group]) ? info[group] : info[group] ? [info[group]] : [];
      const ibxFilterCount = () => IBX_FILTERS.reduce((sum, [group]) => sum + inboxFilters[group].length, 0);
      const ibxFinding = () => Boolean(inboxQuery.trim() || ibxFilterCount());
      function ibxFindReset() { inboxQuery = ""; inboxFilterOpen = false; IBX_FILTERS.forEach(([group]) => { inboxFilters[group] = []; }); }
      function ibxMatches(line) {
        if (!ibxFinding()) return true;
        const info = ibxLineInfo(line), words = inboxQuery.trim().toLowerCase().split(/\\s+/).filter(Boolean);
        return words.every((word) => info.text.includes(word)) &&
          IBX_FILTERS.every(([group]) => !inboxFilters[group].length || ibxFilterValues(info, group).some((value) => inboxFilters[group].includes(value)));
      }
      function ibxFilterText(group, value) {
        if (group === "facts") return (IBX_FACTS.find(([key]) => key === value) || [])[1] || value;
        if (group === "product") return value === "other" ? "Other products" : value === "none" ? "No product" : ibxEntityName(value);
        return value;
      }
      // The same order whatever is shown, so a line keeps its place while the list is filtered.
      function ibxSorted(lines, order) {
        const level = (line) => ibxLineInfo(line).level || "P9", title = (line) => ibxLineInfo(line).title;
        const by = { oldest: (a, b) => ibxLineInfo(a).at - ibxLineInfo(b).at, level: (a, b) => level(a).localeCompare(level(b)), title: (a, b) => title(a).localeCompare(title(b), undefined, { sensitivity: "base", numeric: true }) }[order];
        return lines.slice().sort((a, b) => (by ? by(a, b) : 0) || ibxLineInfo(b).at - ibxLineInfo(a).at);
      }
      // The heading a line goes under, for the orders that have one.
      function ibxSortHeading(line, order) {
        const info = ibxLineInfo(line);
        if (order === "level") return info.level || "Without a priority";
        if (order !== "newest" && order !== "oldest") return "";
        if (!info.at) return "Undated";
        const start = (time) => { const day = new Date(time); day.setHours(0, 0, 0, 0); return day.getTime(); };
        const days = Math.round((start(Date.now()) - start(info.at)) / 864e5);
        return days <= 0 ? "Today" : days === 1 ? "Yesterday" : days < 7 ? "Last 7 days" : days < 30 ? "Last 30 days" : new Date(info.at).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
      }
      // Search, filters and order, above the list.
      function ibxFindHtml(lines, sort) {
        const count = ibxFilterCount();
        const groups = IBX_FILTERS.map(([group, name]) => {
          const found = new Map(inboxFilters[group].map((value) => [value, 0]));
          if (inboxFilterOpen) for (const line of lines) for (const value of ibxFilterValues(ibxLineInfo(line), group)) found.set(value, (found.get(value) || 0) + 1);
          const rank = (value) => group === "facts" ? String(IBX_FACTS.findIndex(([key]) => key === value)) : group === "product" && !value.startsWith("product:") ? (value === "none" ? "3" : "2") : "1" + ibxFilterText(group, value).toLowerCase();
          const values = [...found.keys()].sort((left, right) => rank(left).localeCompare(rank(right)));
          return values.length ? '<div role="group" aria-label="' + name + '"><span class="pm-caps">' + name + '</span>' + values.map((value) => '<label><input type="checkbox" data-vp-native data-ibx-f="' + escapeAttr(group + "|" + value) + '"' + (inboxFilters[group].includes(value) ? ' checked' : '') + '>' +
            (group === "facts" ? '<i class="ibx-dot" style="--c:' + (IBX_FACTS.find(([key]) => key === value) || [])[2] + '"></i>' : '') + '<span>' + escapeHtml(ibxFilterText(group, value)) + '</span><b>' + found.get(value) + '</b></label>').join("") + '</div>' : '';
        }).join("");
        const menu = '<div class="pm-fmenu" data-ibx-fmenu><button type="button" class="pm-fbtn' + (count ? ' pm-fbtn-on' : '') + '" data-ibx-fopen aria-haspopup="true" aria-expanded="' + inboxFilterOpen + '" aria-label="' + (count ? 'Filter, ' + count + ' ' + ibxPlural("filter", count) + ' on' : 'Filter') + '">' + (IBX_ICONS.filter || "") + '<span>Filter' + (count ? ' · ' + count : '') + '</span><span aria-hidden="true">▾</span></button>' +
          '<div class="pm-fpop" data-ibx-fpop' + (inboxFilterOpen ? '' : ' hidden') + '><div class="pm-fgroups">' + groups + '</div><div class="pm-ffoot"><button type="button" class="pm-flink" data-ibx-fclear>Clear all</button></div></div></div>';
        const order = '<label class="ibx-doc-before">Sort <select data-vp-native class="ibx-select" data-ibx-sort>' + IBX_SORTS.filter(([id]) => id !== "group" || inboxTab === "all").map(([id, label]) => '<option value="' + id + '"' + (id === sort ? ' selected' : '') + '>' + label + '</option>').join("") + '</select></label>';
        const chips = count ? '<div class="pm-factive">' + IBX_FILTERS.flatMap(([group, name]) => inboxFilters[group].map((value) => '<button type="button" class="pm-fchip" data-ibx-fremove="' + escapeAttr(group + "|" + value) + '" aria-label="Remove the filter ' + escapeAttr(name + ": " + ibxFilterText(group, value)) + '">' + escapeHtml(ibxFilterText(group, value)) + ' ×</button>')).join("") + '<button type="button" class="pm-flink" data-ibx-fclear>Clear all</button></div>' : '';
        return '<div class="ibx-find"><input type="search" class="vp-input ibx-doc-q" data-vp-native data-ibx-q placeholder="Search a title, a product, a person…" value="' + escapeAttr(inboxQuery) + '" aria-label="Search what waits for you"><div class="ibx-find-row">' + menu + order + '</div>' + chips + '</div>';
      }
      // Everything is in English: what was written in French before is counted here, and the agent translates it.
      function ibxFrenchNotice() {
        const n = Number(state.inboxFrench?.count || 0), ask = inboxCorrect["english"];
        let hidden = 0;
        try { hidden = Number(localStorage.getItem("oneagent.inboxFrenchHidden") || 0); } catch { /* only remembered when possible */ }
        if (!n || (n <= hidden && !ask?.prompt)) return '';
        return '<div class="ibx-lang" role="note"><span><b>' + n + ' ' + (n === 1 ? 'is' : 'are') + ' still in French</b> (titles of documents, or what the agent wrote). ' + (ask?.sent ? 'Follow it in the chat: each text changes here as it is translated.' : 'The agent can put ' + (n === 1 ? 'it' : 'them') + ' in English. Quotes stay as they were said, and nothing is accepted for you.') + '</span>' +
          (ask?.sent ? '' : '<span class="ibx-row-wrap"><button type="button" class="vp-button vp-button--small vp-button--secondary" data-ibx-english' + (ask?.pending ? ' disabled' : '') + '>' + (ask?.pending ? 'Sending…' : 'Put ' + (n === 1 ? 'it' : 'them') + ' in English') + '</button><button type="button" class="ibx-linkish" data-ibx-english-hide>Leave ' + (n === 1 ? 'it' : 'them') + '</button></span>') +
          (ask?.prompt ? '<div class="ibx-fix"><b class="ibx-fix-l">The chat could not be opened: copy this message into it.</b><textarea readonly rows="5" data-ibx-prompt="english">' + escapeHtml(ask.prompt) + '</textarea><div class="ibx-act"><button type="button" class="vp-button vp-button--small" data-ibx-copy="english">Copy</button></div></div>' : '') + '</div>';
      }
      function ibxFilterClose() {
        inboxFilterOpen = false;
        document.querySelector("#inbox [data-ibx-fpop]")?.setAttribute("hidden", "");
        document.querySelector("#inbox [data-ibx-fopen]")?.setAttribute("aria-expanded", "false");
      }
      document.addEventListener("click", (event) => { if (inboxFilterOpen && !event.target.closest?.("[data-ibx-fmenu]")) ibxFilterClose(); });
      document.addEventListener("keydown", (event) => { if (event.key === "Escape" && inboxFilterOpen) { ibxFilterClose(); document.querySelector("#inbox [data-ibx-fopen]")?.focus(); } });

      function ibxListItem(key, icon, title, meta, extra, openAttr, family) {
        const current = key === inboxPick;
        return '<div class="ibx-row' + (current ? ' current' : '') + '"><button type="button" class="ibx-it" data-ibx-pick="' + escapeAttr(key) + '" aria-current="' + current + '">' +
          '<span class="ibx-ic' + (family ? ' ibx-fam-' + family : '') + '"' + (family ? ' title="' + IBX_FAMILY[family][1] + '"' : '') + '>' + icon + '</span><span class="ibx-t">' + escapeHtml(title || "") + '</span>' + (meta ? '<span class="ibx-m">' + escapeHtml(meta) + '</span>' : '') + (extra || '') + '</button>' +
          (openAttr ? '<button type="button" class="ibx-open" ' + openAttr + ' title="Open the full review" aria-label="Open the full review">↗</button>' : '') + '</div>';
      }
      function ibxPackageItem(detail) {
        const record = detail.package, capture = detail.capture || {}, source = detail.source || {};
        const all = ibxObservations(detail), decided = all.filter((observation) => !ibxOpen(observation)).length;
        const subject = capture.primaryEntityKind && capture.primaryEntityId ? ibxEntityName(capture.primaryEntityKind + ":" + capture.primaryEntityId) : "";
        const origin = ibxOriginOf(capture), from = origin && IBX_ORIGIN[origin.kind];
        const meta = from ? [from[0], ibxDate(origin.date || capture.createdAt || record.createdAt)].filter(Boolean).join(" · ")
          : [ibxDocKind(capture), ibxDate(capture.createdAt || record.createdAt), subject].filter(Boolean).join(" · ");
        const pct = all.length ? Math.round(decided / all.length * 100) : 0;
        const tag = from && subject ? '<span class="ibx-for">→ ' + escapeHtml(subject) + '</span>' : '';
        const extra = tag + (all.length ? '<span class="ibx-kinds">' + ibxChips(all) + '</span>' : '') +
          '<span class="ibx-prog"><span class="ibx-bar"><i style="width:' + pct + '%"></i></span>' + (all.length ? decided + ' of ' + all.length + ' decided' : 'Nothing proposed yet') + '</span>';
        const icon = from ? '<span class="pm-col-src ibx-src pm-col-' + escapeAttr(origin.kind) + '">' + (IBX_ICONS[from[1]] || "") + '</span>' : "▤";
        return ibxListItem("package:" + record.id, icon, capture.title || record.title || source.title || record.id, meta, extra);
      }
      // What a proposal does to the memory: creates something new, updates something that exists, or links two things.
      // An update must never look like a creation: each family has its sign and its colour everywhere in the Inbox.
      const IBX_FAMILY = { create: ["＋", "New"], update: ["↻", "Update"], link: ["⇄", "Link"] };
      function ibxFamily(item) {
        const payload = item?.payload || {}, kind = String(payload.proposalKind || ""), action = String(item?.previewAction || "");
        if (item?.type === "sheet_review") return "update";
        if (kind === "work_item") return payload.proposal?.existing ? "update" : "create";
        if (kind === "entity_created") return "create";
        if (kind === "relation_created" || kind === "organization_link_created") return "link";
        if (kind === "graph_change") {
          const ops = (Array.isArray(payload.changes) ? payload.changes : []).map((change) => change && change.op);
          if (ops.includes("update_entity")) return "update";
          if (ops.length && ops.every((op) => op === "upsert_relation")) return "link";
          return ops.includes("create_entity") ? "create" : "update";
        }
        if (action === "create") return "create";
        if (action === "replace" || action === "append") return "update";
        if (["wiki_lint", "wiki_write_review", "markdown_document_review", "external_wiki_change"].includes(kind)) return "update";
        return "";
      }
      // A sign and its word, coloured by family: "↻ Update", "＋ New request", "⇄ Link".
      const ibxFamTag = (family, text) => '<span class="ibx-fam-tag ibx-fam-' + family + '">' + IBX_FAMILY[family][0] + ' ' + escapeHtml(text || IBX_FAMILY[family][1]) + '</span>';
      function ibxChangeIcon(item) {
        const kind = String(item.payload?.proposalKind || ""), family = ibxFamily(item);
        if (item.type === "sheet_review") return "▦";
        if (family) return IBX_FAMILY[family][0];
        if (kind === "curation_review") return "✓";
        return "✎";
      }
      const ibxFromPriorities = (item) => item?.payload?.proposalKind === "work_item" && Boolean(item.payload.proposal?.sourceTaskId);
      // What the agent sorted in an item it read again after the conversion.
      const ibxReread = (item) => item?.payload?.proposalKind === "work_item" && item.payload.proposal?.reread === true;
      function ibxChangeItem(item) {
        const payload = item.payload || {};
        if (ibxFromPriorities(item)) {
          const proposal = payload.proposal || {}, edit = inboxWorkEdits[item.id] || {};
          const takeOn = item.takeOn, changed = (takeOn?.changes || []).filter((change) => change.action !== "keep").length;
          const meta = [proposal.existing ? "Updates this work item" + (changed ? " · " + changed + " " + ibxPlural("change", changed) : "") : "New work item", proposal.level ? String(proposal.level).toUpperCase() : "", proposal.due ? "due " + proposal.due : "", ibxDate(item.createdAt)].filter(Boolean).join(" · ");
          return ibxListItem("item:" + item.id, ibxChangeIcon(item), proposal.existing ? (takeOn?.item?.label || proposal.label || item.title) : edit.label || proposal.label || item.title, meta, proposal.existing ? "" : ibxFactKinds(item), 'data-inspect="' + escapeAttr(item.id) + '"', ibxFamily(item));
        }
        if (item.type === "sheet_review") {
          const n = Number(payload.toReview || 0);
          return ibxListItem("item:" + item.id, ibxChangeIcon(item), item.title, ["Shared sheet", n ? n + " to review" : "", ibxDate(item.createdAt)].filter(Boolean).join(" · "), "", "", "update");
        }
        const where = payload.targetPath || (typeof payload.primaryEntity === "string" && payload.primaryEntity ? ibxEntityName(payload.primaryEntity) : "") || inboxCaptureLabel(item);
        const work = payload.proposalKind === "work_item", proposal = payload.proposal || {};
        const title = work ? ibxWorkTitle(item) : item.title;
        return ibxListItem("item:" + item.id, ibxChangeIcon(item), title, [inboxProposalKind(item).label, work && proposal.existing ? "" : where, ibxDate(item.createdAt)].filter(Boolean).join(" · "), work && !proposal.existing ? ibxFactKinds(item) : "", 'data-inspect="' + escapeAttr(item.id) + '"', ibxFamily(item));
      }
      // Opens the Inbox on a group: the Product page's banner sends to the rows moved from Priorities.
      function openInboxAt(group) {
        inboxMode = "decide";
        ibxFindReset();
        const first = group && ibxLines().find((line) => line.group === group);
        inboxTab = first ? group : "all";
        if (first) { inboxPick = undefined; inboxPickExplicit = false; }
        setActiveView("inbox");
        renderInbox();
      }
      // A work item proposed from a document, right under it: what the document is mainly for.
      function ibxSubjectItem(item) {
        const proposal = item.payload?.proposal || {}, family = ibxFamily(item);
        const solutions = Array.isArray(proposal.solutions) ? proposal.solutions.length : 0;
        const meta = [family === "update" ? "Update of a work item" : "New work item", solutions ? solutions + " " + (solutions === 1 ? "solution" : "solutions") : "", "from this document"].filter(Boolean).join(" · ");
        return '<div class="ibx-nested">' + ibxListItem("item:" + item.id, IBX_FAMILY[family || "create"][0], ibxWorkTitle(item), meta, family === "update" ? "" : ibxFactKinds(item), 'data-inspect="' + escapeAttr(item.id) + '"', family || "create") + '</div>';
      }
      function ibxHelpItem(item) {
        return ibxListItem("item:" + item.id, '<b class="ibx-warn">!</b>', item.title, ["The agent stopped and needs you", ibxDate(item.createdAt)].filter(Boolean).join(" · "), "", 'data-inspect="' + escapeAttr(item.id) + '"');
      }
      // ---- All documents ----------------------------------------------------------------------------
      function ibxVer(left, right) {
        const parts = (value) => String(value || "").split(".").map((part) => Number.parseInt(part, 10) || 0);
        const a = parts(left), b = parts(right);
        for (let index = 0; index < Math.max(a.length, b.length); index += 1) if ((a[index] || 0) !== (b[index] || 0)) return (a[index] || 0) - (b[index] || 0);
        return 0;
      }
      function ibxDocsAll() { return Array.isArray(state.documents) ? state.documents : []; }
      function ibxDocLast(doc) { return (doc.readings || []).filter((reading) => reading.status === "done").at(-1); }
      function ibxDocOpenReading(doc) { const last = (doc.readings || []).at(-1); return last && (last.status === "requested" || last.status === "reading") ? last : undefined; }
      function ibxDocAsked(doc) {
        const at = inboxReadAgainSent.get(doc.id);
        if (!at) return false;
        const latest = Date.parse((doc.readings || []).at(-1)?.requestedAt || "") || 0;
        if (latest >= at - 2000 || Date.now() - at > 10 * 60000) { inboxReadAgainSent.delete(doc.id); return false; }
        return true;
      }
      // Where a document is: being read, not read, failed, with proposals to decide, or decided.
      function ibxDocState(doc) {
        const open = ibxDocOpenReading(doc), obs = doc.observations || {};
        const workOpen = (doc.workItems || []).filter((item) => item.status === "pending").length;
        const toReview = Number(obs.proposed || 0) + workOpen;
        if (ibxDocAsked(doc) || (open && open.status === "requested")) {
          return /conversation agent/i.test(String(doc.curationSummary || "")) ? { key: "reading", label: "With the agent in the chat" } : { key: "reading", label: (doc.readings || []).some((reading) => reading.status === "done") ? "Waiting to be read again" : "Waiting for the agent" };
        }
        if (doc.curationStatus === "curating" || (open && open.status === "reading")) return { key: "reading", label: "The agent is reading it" };
        if (doc.curationStatus === "failed") return { key: "failed", label: "Reading failed" };
        if (!(doc.readings || []).length && doc.curationStatus !== "curated") return { key: "unread", label: /conversation agent/i.test(String(doc.curationSummary || "")) ? "With the agent in the chat" : "Not read yet" };
        if (toReview) return { key: "review", label: toReview + " to review" };
        const kept = Number(obs.accepted || 0) + (doc.workItems || []).filter((item) => item.status === "accepted").length;
        const refused = Number(obs.rejected || 0) + (doc.workItems || []).filter((item) => item.status === "rejected").length;
        return { key: "decided", label: kept || refused ? [kept ? kept + " kept" : "", refused ? refused + " refused" : ""].filter(Boolean).join(" · ") : "Nothing proposed" };
      }
      function ibxDocSubject(doc) { return doc.primaryEntityKind && doc.primaryEntityId && doc.primaryEntityKind !== "oneagent" ? doc.primaryEntityKind + ":" + doc.primaryEntityId : ""; }
      function ibxDocShown() {
        const query = inboxDocQuery.trim().toLowerCase();
        return ibxDocsAll().filter((doc) => {
          const archived = doc.status === "archived";
          if (inboxDocFilter === "archived" ? !archived : archived) return false;
          if (!["all", "archived"].includes(inboxDocFilter) && ibxDocState(doc).key !== inboxDocFilter) return false;
          if (inboxDocBefore) { const last = ibxDocLast(doc); if (!last || !last.version || ibxVer(last.version, inboxDocBefore) >= 0) return false; }
          if (!query) return true;
          const subject = ibxDocSubject(doc);
          return [doc.title, doc.origin?.title, ibxDocKind(doc), subject ? ibxEntityName(subject) : "", doc.curationSummary].some((text) => String(text || "").toLowerCase().includes(query));
        });
      }
      function ibxDocDetailFor(doc) {
        // A document read several times may have several packages (one per version of its text): merged here.
        const details = liveCurationPackageDetails().filter((detail) => detail?.package && (detail.package.captureId === doc.id || detail.capture?.id === doc.id))
          .sort((left, right) => (Date.parse(left.package.createdAt || "") || 0) - (Date.parse(right.package.createdAt || "") || 0));
        if (!details.length) return undefined;
        const latest = details.at(-1);
        const seen = new Set();
        const observations = details.flatMap((detail) => detail.observations || []).filter((observation) => !seen.has(observation.id) && seen.add(observation.id));
        return { ...latest, capture: { ...(latest.capture || {}), ...doc }, observations };
      }
      function ibxDocRow(doc) {
        const key = "doc:" + doc.id, current = key === inboxPick, st = ibxDocState(doc);
        const origin = ibxOriginOf(doc), from = origin && IBX_ORIGIN[origin.kind], subject = ibxDocSubject(doc);
        const meta = [from ? from[0] : ibxDocKind(doc), ibxDate((origin && origin.date) || doc.createdAt), subject ? ibxEntityName(subject) : ""].filter(Boolean).join(" · ");
        const icon = from ? '<span class="pm-col-src ibx-src pm-col-' + escapeAttr(origin.kind) + '">' + (IBX_ICONS[from[1]] || "") + '</span>' : "▤";
        const times = (doc.readings || []).filter((reading) => reading.status === "done").length;
        const check = inboxDocSelecting ? '<input type="checkbox" class="ibx-doc-check" data-vp-native data-ibx-doc-check="' + escapeAttr(doc.id) + '"' + (inboxDocSelected.has(doc.id) ? ' checked' : '') + ' aria-label="Select ' + escapeAttr(doc.title || "this document") + '">' : '';
        return '<div class="ibx-row ibx-doc-row' + (current ? ' current' : '') + (inboxDocSelecting ? ' selecting' : '') + '">' + check +
          '<button type="button" class="ibx-it" data-ibx-doc="' + escapeAttr(doc.id) + '" aria-current="' + current + '"><span class="ibx-ic">' + icon + '</span><span class="ibx-t">' + escapeHtml(doc.title || doc.id) + '</span>' +
          '<span class="ibx-m">' + escapeHtml(meta) + '</span><span class="ibx-doc-st ibx-doc-' + st.key + '">' + escapeHtml(st.label) + (times > 1 ? '<span class="ibx-quiet"> · read ' + times + ' times</span>' : '') + '</span></button></div>';
      }
      function ibxDocListHtml() {
        if (state.documents && !Array.isArray(state.documents)) return '<p class="ibx-empty">The documents could not be read: ' + escapeHtml(state.documents.error || "unknown error") + '</p>';
        const all = ibxDocsAll(), shown = ibxDocShown();
        const count = (key) => all.filter((doc) => doc.status !== "archived" && ibxDocState(doc).key === key).length;
        const filters = [["all", "All", all.filter((doc) => doc.status !== "archived").length], ["review", "To review", count("review")], ["unread", "Not read", count("unread")], ["reading", "Being read", count("reading")], ["decided", "Decided", count("decided")], ["failed", "Failed", count("failed")], ["archived", "Archived", all.filter((doc) => doc.status === "archived").length]]
          .filter(([id, , n]) => id === "all" || n || id === inboxDocFilter);
        const versions = [...new Set(all.map((doc) => ibxDocLast(doc)?.version).filter(Boolean))].sort((left, right) => ibxVer(right, left));
        const tools = '<div class="ibx-doc-tools"><input type="search" class="vp-input ibx-doc-q" data-vp-native data-ibx-doc-q placeholder="Search a document, a product, a kind…" value="' + escapeAttr(inboxDocQuery) + '" aria-label="Search the documents">' +
          '<div class="ibx-doc-filters" role="group" aria-label="Show">' + filters.map(([id, label, n]) => '<button type="button" class="ibx-tab" aria-pressed="' + (inboxDocFilter === id) + '" data-ibx-doc-filter="' + id + '">' + label + '<b>' + n + '</b></button>').join("") + '</div>' +
          '<div class="ibx-doc-row2">' + (versions.length > 1 || inboxDocBefore ? '<label class="ibx-doc-before">Last read <select data-vp-native class="ibx-select" data-ibx-doc-before><option value="">with any version</option>' +
            versions.slice(0, -1).map((version) => '<option value="' + escapeAttr(version) + '"' + (version === inboxDocBefore ? ' selected' : '') + '>before ' + escapeHtml(version) + '</option>').join("") + '</select></label>' : '<span></span>') +
          '<span class="ibx-row-wrap"><button type="button" class="ibx-linkish" data-help-guide="ingestion">How documents are read</button>' +
          (all.length ? '<button type="button" class="ibx-linkish" data-ibx-doc-select>' + (inboxDocSelecting ? 'Done selecting' : 'Select several') + '</button>' : '') + '</span></div>' +
          (inboxDocSelecting ? '<div class="ibx-doc-selbar"><span>' + inboxDocSelected.size + ' selected</span><button type="button" class="ibx-linkish" data-ibx-doc-all>' + (shown.length && shown.every((doc) => inboxDocSelected.has(doc.id)) ? 'Unselect the ' + shown.length + ' shown' : 'Select the ' + shown.length + ' shown') + '</button>' +
            '<button type="button" class="vp-button vp-button--small" data-ibx-reread-sel' + (inboxDocSelected.size ? '' : ' disabled') + '>Read again…</button></div>' : '') + '</div>';
        if (!all.length) return tools + '<p class="ibx-empty">No document yet. Give OneAgent meeting notes, a file or a pasted text, or use Collect what’s new: each document shows here with what the agent learned from it.</p>';
        if (!shown.length) return tools + '<p class="ibx-empty">No document matches.</p>';
        const groups = [];
        for (const doc of shown) {
          const time = Date.parse(doc.createdAt || "");
          const month = Number.isFinite(time) ? new Date(time).toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : "Undated";
          if (groups.at(-1)?.month !== month) groups.push({ month, docs: [] });
          groups.at(-1).docs.push(doc);
        }
        return tools + groups.map((group) => '<div class="ibx-g"><span>' + escapeHtml(group.month) + '</span><span>' + group.docs.length + '</span></div>' + group.docs.map(ibxDocRow).join("")).join("");
      }
      // Each reading: when, with which version, the instruction given, and what it proposed.
      function ibxDocReadings(doc) {
        const readings = doc.readings || [];
        if (!readings.length) return '';
        const ends = readings.map((reading) => Date.parse(reading.finishedAt || "") || Infinity);
        const counts = readings.map(() => ({ total: 0, accepted: 0, rejected: 0 }));
        const place = (at, status) => {
          const time = Date.parse(at || "") || 0;
          let index = ends.findIndex((end) => time <= end + 2000);
          if (index < 0) index = readings.length - 1;
          counts[index].total += 1;
          if (status === "accepted") counts[index].accepted += 1;
          if (status === "rejected") counts[index].rejected += 1;
        };
        for (const entry of doc.observations?.times || []) place(entry.at, entry.status);
        for (const item of doc.workItems || []) place(item.createdAt, item.status);
        const rows = readings.map((reading, index) => {
          const when = ibxDate(reading.finishedAt || reading.requestedAt, true);
          const c = counts[index];
          const result = reading.status === "failed" ? 'Failed' + (reading.summary ? ': ' + escapeHtml(reading.summary) : '')
            : reading.status === "requested" ? 'Waiting for the agent' : reading.status === "reading" ? 'Being read'
            : c.total ? c.total + ' ' + (c.total === 1 ? 'proposal' : 'proposals') + (c.accepted || c.rejected ? ': ' + [c.accepted ? c.accepted + ' kept' : '', c.rejected ? c.rejected + ' refused' : '', c.total - c.accepted - c.rejected ? (c.total - c.accepted - c.rejected) + ' to review' : ''].filter(Boolean).join(', ') : '') : 'Nothing new proposed';
          return '<li class="ibx-rd ibx-rd-' + escapeAttr(reading.status) + '"><span class="ibx-rd-dot"></span><div><b>' + (index ? 'Read again' : 'First reading') + '</b> · ' + escapeHtml(when) +
            (reading.version ? '<span class="ibx-quiet"> · OneAgent ' + escapeHtml(reading.version) + '</span>' : '') +
            (reading.instruction ? '<blockquote class="ibx-rd-ask">“' + escapeHtml(reading.instruction) + '”</blockquote>' : '') +
            '<div class="ibx-rd-res">' + result + '</div></div></li>';
        }).reverse();
        return '<section class="ibx-sec ibx-rds" aria-label="Readings"><div class="ibx-lbl">Readings · ' + readings.length + '</div><ol class="ibx-rd-list">' + rows.join("") + '</ol></section>';
      }
      function ibxReadAgainPanel(ids) {
        const docs = ids.map((id) => ibxDocsAll().find((doc) => doc.id === id)).filter(Boolean);
        if (!docs.length) return '';
        const one = docs.length === 1, last = one ? ibxDocLast(docs[0]) : undefined;
        const since = one
          ? (last ? 'Last read ' + ibxDate(last.finishedAt || last.requestedAt, true) + (last.version ? ' with OneAgent ' + last.version : '') + ': the agent also gets what changed in OneAgent since.' : 'It has not been read yet.')
          : 'Each document is read with what changed in OneAgent since it was last read.';
        const list = one ? '' : '<ul class="ibx-ra-docs">' + docs.slice(0, 6).map((doc) => '<li>' + escapeHtml(doc.title || doc.id) + '</li>').join("") + (docs.length > 6 ? '<li class="ibx-quiet">and ' + (docs.length - 6) + ' more</li>' : '') + '</ul>';
        return '<section class="ibx-ra" aria-label="Read again"><div class="ibx-ra-h"><b>' + (one ? 'Read it again' : 'Read ' + docs.length + ' documents again') + '</b><span class="ibx-quiet">' + escapeHtml(since) + '</span></div>' + list +
          '<label class="ibx-fix-l" for="ibxRaText">What should the agent do differently? <span class="ibx-quiet">Optional</span></label>' +
          '<textarea id="ibxRaText" class="vp-textarea" data-vp-native rows="3" maxlength="4000" data-ibx-ra-text placeholder="For example: OneAgent can now propose problems and their solutions: look for them, and link the requests to the people who asked.">' + escapeHtml(inboxReadAgain?.instruction || "") + '</textarea>' +
          '<p class="ibx-hint">It sees what it proposed before and what you decided: it proposes only what is new or better now. What you refused stays refused, unless you ask; what you kept comes back as an update, never twice.</p>' +
          '<div class="ibx-act"><button type="button" class="vp-button vp-button--small" data-ibx-ra-send>' + (one ? 'Read it again' : 'Read the ' + docs.length + ' again') + '</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-ibx-ra-cancel>Cancel</button></div></section>';
      }
      function ibxDocDetailHtml() {
        const back = '<button type="button" class="ibx-back" data-ibx-back>← All documents</button>';
        if (inboxReadAgain && inboxReadAgain.ids.length > 1) return back + ibxReadAgainPanel(inboxReadAgain.ids);
        const id = inboxPick && inboxPick.startsWith("doc:") ? inboxPick.slice(4) : "";
        const doc = ibxDocsAll().find((entry) => entry.id === id);
        if (!doc) return '<div class="ibx-none"><b>All your documents</b><span>Pick one to see what the agent learned from it, each time it read it, and to read it again.</span></div>';
        const st = ibxDocState(doc), detail = ibxDocDetailFor(doc), subject = ibxDocSubject(doc);
        const absolute = typeof doc.path === "string" && (doc.path.startsWith("/") || /^[A-Za-z]:[\\/]/.test(doc.path));
        const read = (doc.readings || []).some((reading) => reading.status === "done") || doc.curationStatus === "curated";
        const busy = st.key === "reading" || (inboxReadAgain && inboxReadAgain.ids[0] === doc.id);
        const readButton = busy ? '' : '<button type="button" class="vp-button vp-button--small" data-ibx-reread="' + escapeAttr(doc.id) + '">' + (read ? '↻ Read again' : 'Read it') + '</button>';
        const banner = st.key === "reading" ? '<p class="ibx-doc-banner ibx-doc-banner-reading" role="status">' + escapeHtml(st.label) + '. What it proposes shows here and in To decide.</p>'
          : st.key === "failed" ? '<p class="ibx-doc-banner ibx-doc-banner-failed">The last reading failed' + (doc.curationSummary ? ': ' + escapeHtml(doc.curationSummary) : '') + '. Read it again to try once more.</p>'
          : st.key === "unread" ? '<p class="ibx-doc-banner">The agent has not read it yet.</p>' : '';
        const panel = inboxReadAgain && inboxReadAgain.ids[0] === doc.id ? ibxReadAgainPanel([doc.id]) : '';
        const decidedWork = (doc.workItems || []).filter((item) => item.status !== "pending");
        const work = decidedWork.length ? '<section class="ibx-sec"><div class="ibx-lbl">Work items it brought · ' + decidedWork.length + '</div><div class="ibx-done-list">' + decidedWork.map((item) => {
          const ok = item.status === "accepted";
          return '<div class="ibx-done"><span class="' + (ok ? 'ibx-ok' : 'ibx-no') + '">' + (ok ? '✓' : '✕') + '</span><span class="ibx-done-t"><b>' + (item.existing ? 'Update of a work item' : 'New work item') + '</b> · ' + escapeHtml(item.existing ? ibxEntityName(item.existing) : item.label || "") + '</span><span class="ibx-quiet ibx-push">' + (ok ? 'Accepted' : 'Refused') + '</span></div>';
        }).join("") + '</div></section>' : '';
        const foot = '<div class="ibx-doc-foot">' + (subject ? '<button type="button" class="ibx-linkish" data-ibx-doc-graph="' + escapeAttr(subject) + '">Show in the graph</button>' : '') +
          (absolute ? '<button type="button" class="ibx-linkish" data-ibx-open-file="' + escapeAttr(doc.path) + '">Open the file ↗</button>' : '') +
          (doc.status === "archived" ? '<button type="button" class="ibx-linkish" data-ibx-doc-restore="' + escapeAttr(doc.id) + '">Restore it</button>'
            : (doc.observations?.total || (doc.workItems || []).length) ? '<button type="button" class="ibx-linkish" data-ibx-doc-archive="' + escapeAttr(doc.id) + '">Archive it</button>'
            : '<button type="button" class="ibx-linkish ibx-danger" data-ibx-doc-delete="' + escapeAttr(doc.id) + '" data-ibx-doc-title="' + escapeAttr(doc.title || "") + '">Delete it</button>') + '</div>';
        const meta = '<div class="ibx-meta"><span class="ibx-pill ibx-doc">' + escapeHtml(ibxDocKind(doc)) + '</span><span>' + escapeHtml(ibxDate(ibxOriginOf(doc)?.date || doc.createdAt, true)) + '</span>' + (subject ? ibxPill(subject) : '') + '</div>';
        if (inboxNotesFor === inboxPick) return back + ibxNotesView(doc.id, doc.title || "", meta, detail ? ibxObservations(detail) : [], doc.path, "← Back");
        const extra = banner + panel + ibxDocReadings(doc);
        if (detail) return back + ibxPackageView(detail, { actions: readButton, afterHead: extra }) + work + foot;
        return back + '<div class="ibx-d-head"><div>' + meta + '<h2>' + escapeHtml(doc.title || doc.id) + '</h2></div><div class="ibx-d-actions">' + readButton +
          '<button type="button" class="vp-button vp-button--small vp-button--secondary" data-ibx-notes="' + escapeAttr(inboxPick) + '">▤ Read the text</button></div></div>' + extra +
          (ibxNewSubjects(doc.id).length ? '<section class="ibx-wi-sec" aria-label="Work items"><div class="ibx-lbl">Work items from this document · ' + ibxNewSubjects(doc.id).length + '</div>' + ibxNewSubjects(doc.id).map(ibxWorkItemCard).join("") + '</section>' : '') +
          (Number(doc.observations?.total || 0) ? '<p class="ibx-alldone">It learned ' + doc.observations.total + ' ' + (doc.observations.total === 1 ? 'thing' : 'things') + ' from it: ' + [doc.observations.accepted ? doc.observations.accepted + ' kept' : '', doc.observations.rejected ? doc.observations.rejected + ' refused' : '', doc.observations.proposed ? doc.observations.proposed + ' to review' : ''].filter(Boolean).join(', ') + '.</p>'
            : read && !banner ? '<p class="ibx-alldone">The agent proposed nothing else from this document.</p>' : '') + work + foot;
      }
      function ibxReadAgainSend() {
        if (!inboxReadAgain || !inboxReadAgain.ids.length) return;
        const ids = inboxReadAgain.ids.slice(), instruction = String(inboxReadAgain.instruction || "").trim();
        const now = Date.now();
        ids.forEach((id) => inboxReadAgainSent.set(id, now));
        vscode?.postMessage({ type: "readAgain", ids, instruction });
        inboxReadAgain = undefined;
        inboxDocSelecting = false;
        inboxDocSelected.clear();
        if (ids.length > 1) { inboxPick = "doc:" + ids[0]; inboxPickExplicit = false; }
        renderInbox();
      }

      function ibxHistoryHtml() {
        const history = state.curationPackageHistory || [], graphHistory = state.graphChangeHistory || [];
        const historyState = state.curationPackageHistoryState || {}, graphHistoryState = state.graphChangeHistoryState || {};
        const notices = (historyState.available === false
          ? '<div class="inbox-problems"><strong>Review history unavailable</strong><span>' + escapeHtml(historyState.error || "The installed runtime cannot load accepted and rejected packages. Cached details remain read-only; no action is available until the backend is updated.") + '</span></div>'
          : historyState.partial === true ? '<div class="inbox-problems"><strong>Recent history only</strong><span>The snapshot reached its 500-package safety cap. Older packages are not loaded.</span></div>' : '') +
          (graphHistoryState.available === false
            ? '<div class="inbox-problems"><strong>Graph history partially unavailable</strong><span>' + escapeHtml(graphHistoryState.error || "Some reviewed graph transactions could not be loaded.") + '</span></div>'
            : graphHistoryState.partial === true ? '<div class="inbox-problems"><strong>Recent graph history only</strong><span>At least one decision list reached its 50-transaction safety cap.</span></div>' : '');
        // What was learned from documents, decided or not, is in All documents; the other decisions stay here.
        const total = graphHistory.length;
        return '<p class="ibx-to-docs">' + (history.length ? 'Documents already decided: ' : 'Every document you gave OneAgent: ') + '<button type="button" class="ibx-linkish" data-ibx-view="documents">All documents →</button></p>' +
          (total || notices ? '<details class="inbox-history ibx-history" id="inboxHistory"' + (inboxHistoryExpanded ? ' open' : '') + '><summary>Already decided · ' + total + ' <span class="ibx-quiet">· changes that come from no document</span></summary>' +
          graphHistory.map((item) => renderInboxCard(item, true)).join("") + notices + '</details>' : '');
      }

      function renderInbox() {
        const root = document.querySelector("#inbox");
        if (!root) return;
        // Never drawn again while a text is being written: it is, once the text is left.
        if (ibxTexts?.held()) return;
        if (!ibxTexts) ibxTexts = productPage.textZones(root, { open: inboxCtxOpen, linkAttr: "data-ibx-external", idle: () => renderInbox() });
        ibxTexts.clear();
        const pendingIds = new Set((state.inbox || []).filter((item) => item.status === "pending").map((item) => item.id));
        for (const id of [...inboxQuickBusy.keys()]) if (!pendingIds.has(id)) inboxQuickBusy.delete(id);
        for (const [id, target] of [...inboxPointed]) if (!pendingIds.has(id) || String(findInboxItem(id)?.payload?.proposal?.existing || "") === target) { inboxPointed.delete(id); inboxQuickBusy.delete(id); }
        for (const [id, busy] of [...inboxObsBusy.entries()]) {
          const found = ibxFindObs(id);
          if (!found || !ibxOpen(found.observation) || (busy.updatedAt && found.observation.updatedAt !== busy.updatedAt)) inboxObsBusy.delete(id);
        }
        const groups = ibxGroups();
        const lines = ibxLines(groups), finding = ibxFinding(), matching = lines.filter(ibxMatches);
        const shown = matching.filter((line) => inboxTab === "all" || line.group === inboxTab);
        const showAuto = !finding && ["all", "changes"].includes(inboxTab) && groups.auto.length > 0;
        // Inside one group there is nothing to group: its newest rows come first.
        const sort = !IBX_SORTS.some(([id]) => id === inboxSort) ? (inboxTab === "all" ? "group" : "newest") : inboxSort === "group" && inboxTab !== "all" ? "newest" : inboxSort;
        const row = (line) => line.detail ? ibxPackageItem(line.detail) : line.group === "help" ? ibxHelpItem(line.item) : ibxChangeItem(line.item);
        // What can be accepted together: only the rows shown.
        const together = { priorities: ['Accept the ones you want to follow: each becomes a work item and leaves Priorities. ' + IBX_FAMILY.update[0] + ' updates an item that already exists, ' + IBX_FAMILY.create[0] + ' creates one.'],
          reread: ['Your work items, each with its texts sorted into problem and solution and the people it names. Open one to see what it replaces.'] };
        // A row that looks like an item the user has waits for an answer of its own.
        const note = (id, total) => { const like = shown.filter((line) => line.group === id && line.item?.sameSubject).length, n = total - like; return together[id] && !n ? '<p class="ibx-g-note">' + IBX_LIKE_NOTE(like) + '</p>' : noteOf(id, n) + (together[id] && like ? '<p class="ibx-g-note">' + IBX_LIKE_NOTE(like) + '</p>' : ''); };
        const noteOf = (id, n) => together[id] ? '<p class="ibx-g-note">' + together[id][0] + ' <button type="button" class="ibx-linkish" data-ibx-all="' + id + '">' + (n === 1 ? 'Accept it' : 'Accept the ' + n + (finding ? ' shown' : '')) + '</button></p>' : '';
        // Each category keeps its rows newest first; the category changed last comes first.
        const changedAt = (entry) => Math.max(Date.parse(entry?.package?.updatedAt || entry?.package?.createdAt || "") || 0, Date.parse(entry?.updatedAt || "") || 0, Date.parse(entry?.createdAt || "") || 0);
        const groupLines = IBX_GROUPS.map(([id, , title]) => ({ id, title, lines: shown.filter((line) => line.group === id) })).filter((section) => section.lines.length)
          .map((section) => ({ ...section, at: section.lines.reduce((max, line) => Math.max(max, changedAt(line.detail || line.item)), 0) })).sort((left, right) => right.at - left.at);
        const sorted = sort === "group" ? groupLines.flatMap((section) => section.lines) : ibxSorted(shown, sort);
        const order = [...sorted.map((line) => line.key), ...(showAuto && inboxAutoOpen ? groups.auto.map((item) => "item:" + item.id) : [])];
        const docMode = inboxMode === "documents";
        if (docMode) {
          const first = ibxDocShown()[0];
          if (!inboxPick || !inboxPick.startsWith("doc:") || !ibxDocsAll().some((doc) => "doc:" + doc.id === inboxPick)) {
            inboxPick = first ? "doc:" + first.id : undefined;
            inboxPickExplicit = false;
            inboxNotesFor = undefined;
            inboxCurrentObs = undefined;
          }
        } else if (!inboxPick || !order.includes(inboxPick)) {
          inboxPick = order[0];
          inboxPickExplicit = false;
          inboxNotesFor = undefined;
          inboxCurrentObs = undefined;
        }
        ibxRequestDetail(groups);
        const group = (title, n, html, id) => '<div class="ibx-g"' + (id ? ' data-ibx-group="' + id + '"' : '') + '><span>' + escapeHtml(title) + '</span><span>' + n + '</span></div>' + html;
        let list = "";
        if (docMode) list = ibxDocListHtml();
        else {
          if (lines.length > 1 || finding) list += ibxFindHtml(lines, sort);
          if (sort === "group") {
            // A work item shows right under the document it was found in, when both are shown.
            const keys = new Set(shown.map((line) => line.key));
            list += groupLines.map((section) => group(section.title, section.lines.length, note(section.id, section.lines.length) + section.lines.map((line) => line.parent && keys.has(line.parent) ? ibxSubjectItem(line.item) : row(line)).join(""), section.id)).join("");
          } else if (sorted.length) {
            const one = IBX_GROUPS.find(([id]) => id === inboxTab), parts = [];
            for (const line of sorted) {
              const heading = ibxSortHeading(line, sort);
              if (!parts.length || parts.at(-1).heading !== heading) parts.push({ heading, lines: [] });
              parts.at(-1).lines.push(line);
            }
            const rows = parts.map((part) => part.heading && (parts.length > 1 || !one) ? group(part.heading, part.lines.length, part.lines.map(row).join("")) : part.lines.map(row).join("")).join("");
            list += one ? group(one[2], sorted.length, note(one[0], sorted.length) + rows, one[0]) : rows;
          }
        }
        if (!docMode && showAuto) {
          list += '<p class="ibx-auto">✓ ' + groups.auto.length + ' ' + (groups.auto.length === 1 ? 'check' : 'checks') + ' done automatically: nothing new to decide. <button type="button" class="ibx-linkish" data-ibx-auto>' + (inboxAutoOpen ? 'Hide them' : 'See them') + '</button></p>' +
            (inboxAutoOpen ? '<div class="ibx-auto-list">' + groups.auto.map(ibxChangeItem).join("") + '<button type="button" class="ibx-linkish" data-ibx-auto-clear>Mark them all as seen</button></div>' : '');
        }
        if (!docMode && !shown.length && !showAuto) {
          const elsewhere = inboxTab === "all" ? 0 : matching.length;
          list += '<p class="ibx-empty">' + (finding ? 'Nothing matches here.' : lines.length ? 'Nothing left here.' : 'Nothing waiting for you. When OneAgent reads a document, what it learned shows here.') +
            (elsewhere ? ' <button type="button" class="ibx-linkish" data-ibx-tab="all">' + (finding ? 'See the ' + elsewhere + ' in the other groups' : 'See the ' + elsewhere + ' left') + '</button>' : finding ? ' <button type="button" class="ibx-linkish" data-ibx-fclear>Clear the search and the filters</button>' : '') + '</p>';
        }
        if (!docMode && !finding) list += ibxHistoryHtml();
        // Only the groups that hold something, and the one being read. While searching, each says how many match.
        const tabs = [["all", "All"], ...IBX_GROUPS.filter(([id]) => id === inboxTab || lines.some((line) => line.group === id))];
        const tabCount = (id) => matching.filter((line) => id === "all" || line.group === id).length;
        const docCount = ibxDocsAll().filter((doc) => doc.status !== "archived").length;
        const modes = '<div class="ibx-modes" role="group" aria-label="Inbox">' +
          '<button type="button" class="ibx-mode" aria-pressed="' + !docMode + '" data-ibx-view="decide">To decide<b>' + lines.length + '</b></button>' +
          '<button type="button" class="ibx-mode" aria-pressed="' + docMode + '" data-ibx-view="documents">All documents<b>' + docCount + '</b></button></div>';
        const head = '<header class="ibx-head"><div><h1>Inbox</h1><p>' + (docMode ? 'Every document you gave OneAgent, what the agent learned from it each time it read it, and what you decided.' : 'What OneAgent learned from your documents, and what it wants to change, waiting for your OK.') + '</p></div>' +
          '<div class="ibx-tools">' + modes + (docMode ? '' : '<div class="ibx-tabs" role="group" aria-label="Show">' + tabs.map(([id, label]) =>
            '<button type="button" class="ibx-tab" aria-pressed="' + (inboxTab === id) + '" data-ibx-tab="' + id + '">' + label + '<b>' + tabCount(id) + '</b></button>').join("") + '</div>') +
          (ibxHowHidden() && !docMode ? '<button type="button" class="ibx-linkish" data-ibx-how="show">How it works</button>' : '') +
          '<button type="button" class="vp-button vp-button--small vp-button--secondary" data-ibx-collect aria-expanded="' + Boolean(inboxCollect) + '">' + (IBX_ICONS.sparkles || "✦") + ' Collect what’s new</button></div></header>';
        const how = ibxHowHidden() || docMode ? '' : '<div class="ibx-how" id="inboxHow">' +
          '<div><span class="ibx-n">1</span><b>You give OneAgent a document</b>Meeting notes, a pasted text, a file or a Google Doc. It is kept as is: nothing is rewritten.</div>' +
          '<div><span class="ibx-n">2</span><b>The agent reads it</b>It proposes what it learned (decisions, insights, requests, tasks, links…), each with the exact sentence it comes from, and where it would go.</div>' +
          '<div><span class="ibx-n">3</span><b>You decide here</b>Accepted, it enriches the entity (a product, a work item…); refused, it stays in the document only. Page edits, new entities and links wait here too.</div>' +
          '<button type="button" class="ibx-x" data-ibx-how="hide" aria-label="Hide how it works" title="Hide">×</button></div>';
        // A refresh keeps what was being typed, and where.
        const active = document.activeElement;
        let focus;
        if (active && root.contains(active)) {
          const attr = [...active.attributes].find((candidate) => candidate.name.startsWith("data-ibx-"));
          if (attr) focus = { selector: '[' + attr.name + '="' + attr.value + '"]', start: active.selectionStart, end: active.selectionEnd };
        }
        const collect = '<div class="ibx-col-wrap">' + ibxCollectRunning() + (inboxCollect ? ibxCollectPanel() : '') +
          (inboxCollectNotice && !inboxCollect ? '<p class="ibx-col-notice" role="status">' + escapeHtml(inboxCollectNotice) + '</p>' : '') + '</div>';
        // A refresh keeps the reader where they are. The page keeps its height for a moment, so a
        // refresh that briefly shows less (a detail loading again) never sends it back to the top.
        const scrollers = [root.closest(".list-panel"), document.scrollingElement].filter(Boolean);
        const kept = scrollers.map((element) => element.scrollTop);
        if (root.offsetHeight) root.style.minHeight = root.offsetHeight + "px";
        window.clearTimeout(inboxHeightTimer);
        inboxHeightTimer = window.setTimeout(() => { root.style.minHeight = ""; }, 1500);
        const popTop = root.querySelector("[data-ibx-fpop]")?.scrollTop || 0;
        root.innerHTML = head + collect + ibxFrenchNotice() + how + '<div class="ibx-split' + (inboxPickExplicit || (docMode && inboxReadAgain && inboxReadAgain.ids.length > 1) ? ' has-pick' : '') + (docMode ? ' ibx-docs' : '') + '"><nav class="ibx-list" aria-label="' + (docMode ? 'Documents' : 'To review') + '">' + list + '</nav>' +
          '<section class="ibx-detail" aria-label="Detail">' + (docMode ? ibxDocDetailHtml() : ibxDetailHtml(groups)) + '</section></div>';
        scrollers.forEach((element, index) => { if (element.scrollTop !== kept[index]) element.scrollTop = kept[index]; });
        if (popTop) root.querySelector("[data-ibx-fpop]").scrollTop = popTop;
        if (focus) {
          try {
            const field = root.querySelector(focus.selector);
            if (field) { field.focus({ preventScroll: true }); if (typeof focus.start === "number") field.setSelectionRange(focus.start, focus.end); }
          } catch { /* the field is gone */ }
        }
        root.querySelector("#inboxHistory")?.addEventListener("toggle", (event) => { if (event.currentTarget.isConnected) inboxHistoryExpanded = event.currentTarget.open; });
        bindInbox(root);
      }

      // A page change shows its lines: load them once when it is picked.
      function ibxRequestDetail(groups) {
        if (activeCockpitView !== "inbox" || !inboxPick || !inboxPick.startsWith("item:")) return;
        const id = inboxPick.slice(5);
        const item = groups.changes.find((entry) => entry.id === id);
        if (!item || inboxDetailCache[id] || inboxDetailRequested.has(id)) return;
        const kind = String(item.payload?.proposalKind || "");
        if (!item.payload?.targetPath && !["markdown_document_review", "wiki_write_review"].includes(kind)) return;
        inboxDetailRequested.add(id);
        vscode?.postMessage({ type: "inspectInbox", id });
      }

      function ibxDetailHtml(groups) {
        if (!inboxPick) return ibxFinding() ? '<div class="ibx-none"><b>Nothing matches.</b><span>Change the search or the filters to see the rest.</span></div>' : '<div class="ibx-none"><b>All clear.</b><span>Nothing to decide here.</span></div>';
        const back = '<button type="button" class="ibx-back" data-ibx-back>← All</button>';
        const split = inboxPick.indexOf(":");
        const type = inboxPick.slice(0, split), id = inboxPick.slice(split + 1);
        if (type === "package") {
          const detail = groups.learned.find((entry) => entry.package.id === id);
          if (!detail) return "";
          const record = detail.package, capture = detail.capture || {};
          if (inboxNotesFor === inboxPick) return back + ibxNotesView(capture.id || record.captureId, capture.title || record.title || "", ibxPackageMeta(detail), ibxObservations(detail), capture.path, "← What was learned");
          return back + ibxPackageView(detail);
        }
        const item = (state.inbox || []).find((entry) => entry.id === id);
        if (!item) return "";
        if (groups.help.includes(item)) {
          if (inboxNotesFor === inboxPick) return back + ibxNotesView(item.payload?.captureId, inboxCaptureLabel(item) || item.title, '<div class="ibx-meta"><span class="ibx-pill ibx-doc">Document</span></div>', [], "", "← Back");
          return back + ibxHelpView(item);
        }
        return back + ibxChangeView(item, groups.auto.includes(item));
      }

      function ibxPackageMeta(detail) {
        const record = detail.package, capture = detail.capture || {};
        const subject = capture.primaryEntityKind && capture.primaryEntityId ? capture.primaryEntityKind + ":" + capture.primaryEntityId : "";
        const origin = ibxOriginOf(capture), from = origin && IBX_ORIGIN[origin.kind];
        const date = ibxDate((origin && origin.date) || capture.createdAt || record.createdAt, true);
        const people = origin && Array.isArray(origin.participants) ? origin.participants.slice(0, 6).join(", ") : "";
        return '<div class="ibx-meta"><span class="ibx-pill ibx-doc">' + (from ? '<span class="pm-col-src ibx-src pm-col-' + escapeAttr(origin.kind) + '">' + (IBX_ICONS[from[1]] || "") + '</span>' : '') + escapeHtml(from ? from[0] : ibxDocKind(capture)) + '</span>' +
          (date ? '<span>' + escapeHtml(date) + '</span>' : '') + (people ? '<span>' + escapeHtml(people) + '</span>' : '') + (subject ? ibxPill(subject) : '') + '</div>';
      }

      function ibxPackageView(detail, options = {}) {
        const record = detail.package, capture = detail.capture || {}, source = detail.source || {};
        const all = ibxObservations(detail), open = all.filter(ibxOpen), decided = all.filter((observation) => !ibxOpen(observation));
        const readOnly = !isCurationPackageLoaded(record.id);
        if (!open.some((observation) => observation.id === inboxCurrentObs && !inboxObsBusy.has(observation.id))) inboxCurrentObs = (open.find((observation) => !inboxObsBusy.has(observation.id)) || open[0])?.id;
        const captureId = capture.id || record.captureId;
        const left = open.filter((observation) => !inboxObsBusy.has(observation.id));
        const actions = '<div class="ibx-d-actions">' + (options.actions || '') + (captureId ? '<button type="button" class="vp-button vp-button--small vp-button--secondary" data-ibx-notes="' + escapeAttr(inboxPick) + '">▤ Read the notes</button>' : '') +
          (left.length && !readOnly ? '<button type="button" class="vp-button vp-button--small" data-ibx-accept-rest="' + escapeAttr(record.id) + '">Accept the ' + left.length + ' left</button>' : '') + '</div>';
        const pct = all.length ? Math.round(decided.length / all.length * 100) : 0;
        const progress = all.length ? '<div class="ibx-bigprog"><b>' + decided.length + ' of ' + all.length + ' decided</b><span class="ibx-bar"><i style="width:' + pct + '%"></i></span><span class="ibx-keys"><kbd>A</kbd> accept · <kbd>C</kbd> correct · <kbd>R</kbd> refuse · <kbd>↓</kbd> next</span></div>' : '';
        const needsList = open.some((observation) => inboxCorrect[observation.id] && !inboxCorrect[observation.id].sent && inboxCorrect[observation.id].mode === "self");
        const origin = ibxOriginOf(capture);
        const originRow = origin ? '<div class="ibx-origin"><span>Collected ' + escapeHtml(ibxDate(origin.collectedAt || capture.createdAt, true)) +
          (origin.collectedFor && origin.collectedFor !== "my_work" ? ' for ' + escapeHtml(ibxEntityName(origin.collectedFor)) : ' · what’s new') + (origin.title && origin.title !== capture.title ? ' · original title “' + escapeHtml(origin.title) + '”' : '') + '</span>' +
          (origin.url ? '<button type="button" class="ibx-linkish" data-ibx-external="' + escapeAttr(origin.url) + '">Open the original ↗</button>' : '') + '</div>' : '';
        // The work items it brings come first: they are what the document is for; the rest feeds them.
        const subjects = ibxNewSubjects(captureId);
        const newSubjects = subjects.length ? '<section class="ibx-wi-sec" aria-label="Work items"><div class="ibx-lbl">Work items from this document · ' + subjects.length + '</div>' + subjects.map(ibxWorkItemCard).join("") + '</section>' +
          (open.length ? '<div class="ibx-lbl ibx-feeds">What it learned · ' + open.length + ' <span class="ibx-lbl-q">· feeds these work items or the product</span></div>' : '') : '';
        return '<div class="ibx-d-head"><div>' + ibxPackageMeta(detail) + '<h2>' + escapeHtml(capture.title || record.title || source.title || record.id) + '</h2></div>' + actions + '</div>' + (options.afterHead || '') + originRow + newSubjects +
          (readOnly ? '<div class="inbox-problems"><strong>Read only</strong><span>The detail of this document could not be loaded again: what you see may be out of date, and nothing can be decided on it.</span></div>' : '') +
          (record.summary ? '<p class="ibx-summary">' + escapeHtml(record.summary) + '</p>' : '') + progress +
          (open.length ? open.map((observation) => ibxObsCard(detail, observation, readOnly)).join("") : '<p class="ibx-alldone">' + (all.length ? '✓ Everything from this document is decided.' : 'The agent has not proposed anything from this document yet.') + '</p>') +
          (decided.length ? '<div class="ibx-done-list">' + decided.map((observation) => ibxDoneRow(observation, readOnly)).join("") + '</div>' : '') +
          ibxUseSection(detail, readOnly) +
          (needsList || (inboxUse?.pkg === record.id && inboxUse.kind === "wiki") || decided.some((observation) => inboxDoneOpen[observation.id] === "fix") ? ibxEntityDatalist() : '');
      }

      function ibxWorkItemCard(item) {
        const proposal = item.payload?.proposal || {}, family = ibxFamily(item) || "create", id = escapeAttr(item.id), known = ibxFactsOf(item);
        const busy = inboxQuickBusy.get(item.id), solutions = Array.isArray(proposal.solutions) ? proposal.solutions : [];
        const title = family === "update" ? (item.takeOn?.item?.label || ibxEntityName(proposal.existing)) : proposal.label || item.title || "";
        const facts = [solutions.length ? (solutions.length === 1 ? "1 solution: " : solutions.length + " solutions: ") + solutions.map((solution) => solution.label).join(", ") : "", ...IBX_FACTS.filter(([key]) => known[key]).map(([key]) => ibxFactText(key, known[key])), proposal.product ? ibxEntityName(proposal.product) : ""].filter(Boolean);
        return '<div class="ibx-wi-card">' + ibxFamTag(family, family === "update" ? "Update of a work item" : "New work item") +
          '<div class="ibx-wi-b"><b>' + escapeHtml(title) + '</b>' + (facts.length ? '<span class="ibx-said">' + escapeHtml(facts.join(" · ")) + '</span>' : '') + '</div>' +
          '<div class="ibx-wi-act">' + (busy ? '<span class="ibx-busy" role="status">' + escapeHtml(busy) + '</span>' : '<button type="button" class="vp-button vp-button--small vp-button--secondary" data-ibx-pick="item:' + id + '">Review →</button>') + '</div></div>';
      }

      function ibxEntityDatalist() {
        const entities = (state.entities || []).slice().sort((left, right) => String(left.label || left.id).localeCompare(String(right.label || right.id))).slice(0, 2000);
        return '<datalist id="ibxEntities">' + entities.map((entity) => '<option value="' + escapeAttr((entity.label || entity.id) + " (" + String(entity.kind).replace(/_/g, " ") + ")") + '"></option>').join("") + '</datalist>';
      }

      function ibxObsCard(detail, observation, readOnly) {
        const id = escapeAttr(observation.id);
        const kind = ibxKind(observation);
        const meta = observation.metadata && typeof observation.metadata === "object" ? observation.metadata : {};
        const busy = inboxObsBusy.get(observation.id);
        const fix = inboxCorrect[observation.id];
        const corrected = (Array.isArray(observation.events) ? observation.events : []).filter((event) => event && event.actor === "agent" && event.action === "edited").at(-1);
        const revised = typeof meta.revisesObservationId === "string" ? findObservationInCurationState(meta.revisesObservationId)?.observation : undefined;
        const was = corrected?.before && typeof corrected.before === "object" ? String(corrected.before.title || "") : revised ? String(revised.title || "") : "";
        const confidence = Number(observation.confidence);
        const confText = !Number.isFinite(confidence) ? "" : confidence >= 0.85 ? "clear in the document" : confidence >= 0.6 ? "fairly clear" : "unsure: check it";
        const subject = observation.subjectKind && observation.subjectId ? observation.subjectKind + ":" + observation.subjectId : "";
        const link = ibxLinkOf(observation);
        const captureId = detail.capture?.id || detail.package?.captureId;
        let where, hint;
        if (link) {
          where = ibxFamTag("link") + ibxPill(link.source) + relationTypeSelectHtml(link.type, 'data-ibx-linktype="' + id + '" aria-label="Link type"' + (readOnly ? ' disabled' : '')) + ibxPill(link.target) +
            (readOnly ? '' : '<button type="button" class="ibx-linkish" data-ibx-swap="' + id + '">⇄ Swap</button>');
          hint = "Change the type or swap the direction, then accept: the link is created with this quote as its source.";
        } else if (meta.newEntity && meta.newEntity.kind) {
          const newKind = String(meta.newEntity.kind);
          where = ibxFamTag("create", "New " + newKind.replace(/_/g, " ")) + '<span class="ibx-pill">' + graphTypeIcon(graphViewTypeForType(newKind)) + escapeHtml(String(meta.newEntity.label || observation.title || "")) + '</span>' +
            (subject ? '<span class="ibx-quiet">linked to</span>' + ibxPill(subject) : '');
          hint = "Accepted, the " + newKind.replace(/_/g, " ") + " is created in your memory.";
        } else if (subject) {
          where = ibxFamTag("update", "Adds to") + ibxPill(subject);
          hint = "Accepted, it enriches " + ibxEntityName(subject) + ", with this quote as its source.";
        } else {
          where = '<span class="ibx-quiet">Stays with the document: no entity picked.</span>';
          hint = "Correct it to attach it to an entity.";
        }
        const quote = observation.excerpt
          ? '<blockquote class="ibx-quote" style="--c:' + kind.color + '">“' + escapeHtml(observation.excerpt) + '”<small>In the document' + (captureId ? ' · <button type="button" class="ibx-linkish" data-ibx-notes="' + escapeAttr(inboxPick) + '" data-ibx-at="' + id + '">see it in place</button>' : '') + '</small></blockquote>'
          : '';
        const actions = readOnly ? '' : busy
          ? '<div class="ibx-act"><span class="ibx-busy" role="status">' + escapeHtml(busy.text) + '</span></div>'
          : '<div class="ibx-act"><button type="button" class="vp-button vp-button--small" data-ibx-accept="' + id + '">✓ Accept</button>' +
            '<button type="button" class="vp-button vp-button--small vp-button--secondary" data-ibx-correct="' + id + '" aria-pressed="' + Boolean(fix && !fix.sent) + '">✎ ' + (corrected ? 'Correct again' : 'Correct') + '</button>' +
            '<button type="button" class="vp-button vp-button--small vp-button--tertiary" data-ibx-refuse="' + id + '">✕ Refuse</button>' +
            '<span class="ibx-hint">' + escapeHtml(hint) + '</span></div>';
        return '<article class="ibx-obs' + (observation.id === inboxCurrentObs ? ' cur' : '') + (corrected ? ' fixed' : '') + (busy ? ' busy' : '') + '" data-ibx-obs="' + id + '">' +
          '<div class="ibx-obs-top"><span class="ibx-k" style="--c:' + kind.color + '"><i></i>' + escapeHtml(kind.label) + '</span>' +
          (corrected ? '<span class="ibx-k" style="--c:#0ca678"><i></i>Corrected by the agent</span>' : revised ? '<span class="ibx-k" style="--c:#0ca678"><i></i>Corrects ' + (meta.revisedValidationStatus === "rejected" ? 'a refused' : 'an accepted') + ' one</span>' : '') +
          (confText ? '<span class="ibx-conf">' + escapeHtml(confText) + '</span>' : '') + '</div>' +
          '<div class="ibx-stmt">' + escapeHtml(observation.title || "") + '</div>' +
          (observation.body && observation.body !== observation.title ? '<p class="ibx-body">' + escapeHtml(observation.body) + '</p>' : '') +
          (was && was !== observation.title ? '<div class="ibx-was"><span class="ibx-quiet">Was:</span> <s>' + escapeHtml(was) + '</s></div>' : '') +
          quote + ibxRelations(observation, readOnly) + '<div class="ibx-where">' + where + '</div>' + actions +
          (fix && !readOnly && !busy ? ibxFixPanel(detail, observation, link) : '') + '</article>';
      }

      function ibxFixPanel(detail, observation, link) {
        const id = escapeAttr(observation.id), fix = inboxCorrect[observation.id];
        if (fix.sent) return '<div class="ibx-fix ibx-sent" role="status">✓ Sent to the agent. It rewrites it from the document and it comes back here, marked “Corrected by the agent”.' + (fix.remember === false ? '' : ' It keeps your note as a rule for the next documents.') + '</div>';
        if (fix.pending) return '<div class="ibx-fix ibx-sent" role="status">Sending to the agent…</div>';
        if (fix.prompt) {
          return '<div class="ibx-fix"><b class="ibx-fix-l">The chat could not be opened: copy this message into it.</b><textarea readonly rows="6" data-ibx-prompt="' + id + '">' + escapeHtml(fix.prompt) + '</textarea>' +
            '<div class="ibx-act"><button type="button" class="vp-button vp-button--small" data-ibx-copy="' + id + '">Copy</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-ibx-cancel="' + id + '">Close</button></div></div>';
        }
        const self = fix.mode === "self";
        const seg = '<div class="ibx-seg2" role="group" aria-label="How to correct it">' +
          '<button type="button" class="ibx-seg-b" data-ibx-mode="agent" data-ibx-for="' + id + '" aria-pressed="' + !self + '">✦ Ask the agent<small>to rewrite it from the document</small></button>' +
          '<button type="button" class="ibx-seg-b" data-ibx-mode="self" data-ibx-for="' + id + '" aria-pressed="' + self + '">✎ Edit myself<small>for a quick fix</small></button></div>';
        if (!self) {
          return '<div class="ibx-fix">' + seg + '<label class="ibx-fix-l" for="ibxFix-' + id + '">What is wrong, and how should it be?</label>' +
            '<textarea id="ibxFix-' + id + '" rows="3" maxlength="2000" data-ibx-fix-text="' + id + '" placeholder="For example: it only concerns the stores with a pickup point, and the product owner said it.">' + escapeHtml(fix.text || "") + '</textarea>' +
            '<label class="ibx-fix-mem"><input type="checkbox" data-ibx-fix-remember="' + id + '"' + (fix.remember === false ? '' : ' checked') + '> Remember it for the next documents <span class="ibx-quiet">— the agent keeps it as a rule when it reads your notes</span></label>' +
            '<div class="ibx-act"><button type="button" class="vp-button vp-button--small" data-ibx-send="' + id + '">Send to the agent</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-ibx-cancel="' + id + '">Cancel</button>' +
            '<span class="ibx-hint">The agent rewrites it from the document and it comes back here to check.</span></div></div>';
        }
        if (link) {
          const edit = inboxLinkEdits[observation.id] || {};
          return '<div class="ibx-fix">' + seg + '<div class="ibx-edit-grid">' +
            '<label for="ibxFrom-' + id + '">From</label><input id="ibxFrom-' + id + '" list="ibxEntities" autocomplete="off" data-ibx-link-source="' + id + '" value="' + escapeAttr(edit.sourceText !== undefined ? edit.sourceText : ibxEntityText(link.source)) + '">' +
            '<label for="ibxTo-' + id + '">To</label><input id="ibxTo-' + id + '" list="ibxEntities" autocomplete="off" data-ibx-link-target="' + id + '" value="' + escapeAttr(edit.targetText !== undefined ? edit.targetText : ibxEntityText(link.target)) + '">' +
            '</div><div class="ibx-act"><button type="button" class="vp-button vp-button--small" data-ibx-save-accept="' + id + '">Save and accept</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-ibx-cancel="' + id + '">Cancel</button>' +
            '<span class="ibx-hint">The type and the direction change above, in the sentence.</span></div></div>';
        }
        return '<div class="ibx-fix">' + seg + ibxEditFields(observation) +
          '<div class="ibx-act"><button type="button" class="vp-button vp-button--small" data-ibx-save-accept="' + id + '">Save and accept</button><button type="button" class="vp-button vp-button--small vp-button--secondary" data-ibx-save="' + id + '">Save</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-ibx-cancel="' + id + '">Cancel</button>' +
          '<span class="ibx-hint">The quote stays the source; your version replaces the agent’s.</span></div></div>';
      }

      function ibxEditFields(observation) {
        const id = escapeAttr(observation.id);
        const edit = ibxEdit(observation.id);
        const kinds = Object.keys(IBX_KINDS).filter((key) => key !== "relationship" || edit.kind === key);
        if (!kinds.includes(edit.kind)) kinds.push(edit.kind);
        return '<div class="ibx-edit-grid">' +
          '<label for="ibxKind-' + id + '">It is a</label><select id="ibxKind-' + id + '" data-vp-native class="ibx-select" data-ibx-edit-kind="' + id + '">' + kinds.map((key) => '<option value="' + escapeAttr(key) + '"' + (key === edit.kind ? ' selected' : '') + '>' + escapeHtml(IBX_KINDS[key] ? IBX_KINDS[key][0] : String(key).replace(/_/g, " ")) + '</option>').join("") + '</select>' +
          '<label for="ibxTitle-' + id + '">It says</label><textarea id="ibxTitle-' + id + '" rows="2" maxlength="500" data-ibx-edit-title="' + id + '">' + escapeHtml(edit.title) + '</textarea>' +
          '<label for="ibxBody-' + id + '">Details</label><textarea id="ibxBody-' + id + '" rows="2" maxlength="4000" placeholder="Optional" data-ibx-edit-body="' + id + '">' + escapeHtml(edit.body) + '</textarea>' +
          '<label for="ibxEntity-' + id + '">Adds to</label><input id="ibxEntity-' + id + '" list="ibxEntities" autocomplete="off" placeholder="Search an entity, or leave empty" data-ibx-edit-entity="' + id + '" value="' + escapeAttr(edit.entityText) + '">' + '</div>';
      }

      function ibxEdit(id) {
        if (!inboxEdits[id]) {
          const observation = ibxFindObs(id)?.observation || {};
          const subject = observation.subjectKind && observation.subjectId ? observation.subjectKind + ":" + observation.subjectId : "";
          inboxEdits[id] = { kind: String(observation.kind || "claim"), title: String(observation.title || ""), body: String(observation.body || ""), entityText: ibxEntityText(subject) };
        }
        return inboxEdits[id];
      }

      function ibxDoneRow(observation, readOnly) {
        const id = escapeAttr(observation.id), kind = ibxKind(observation), ok = observation.validationStatus === "accepted";
        const subject = observation.subjectKind && observation.subjectId ? ibxEntityName(observation.subjectKind + ":" + observation.subjectId) : "";
        const status = ok ? "Accepted" + (subject ? " · on " + subject : "") : "Refused" + (observation.reviewNote ? " · “" + observation.reviewNote + "”" : " · it stays in the document only");
        const open = inboxDoneOpen[observation.id];
        const meta = observation.metadata && typeof observation.metadata === "object" ? observation.metadata : {};
        const history = ibxHistoryEvents(observation);
        // A link or a new entity already changed the memory: it is corrected there, not here.
        const pending = (ibxFindObs(observation.id)?.detail?.observations || []).some((other) => ibxOpen(other) && other.metadata?.revisesObservationId === observation.id);
        const canFix = !readOnly && !pending && !ibxLinkOf(observation) && !(meta.newEntity && meta.newEntity.kind);
        const tools = (history.length ? '<button type="button" class="ibx-linkish" data-ibx-done-history="' + id + '" aria-expanded="' + (open === "history") + '">History</button>' : '') +
          (canFix ? '<button type="button" class="ibx-linkish" data-ibx-done-fix="' + id + '" aria-expanded="' + (open === "fix") + '">Correct</button>' : '') +
          (pending ? '<span class="ibx-quiet">Its correction is waiting above</span>' : '');
        return '<div class="ibx-done' + (open ? ' open' : '') + '" data-ibx-done="' + id + '"><div class="ibx-done-line"><span class="' + (ok ? 'ibx-ok' : 'ibx-no') + '">' + (ok ? '✓' : '✕') + '</span>' +
          '<span class="ibx-done-t"><b>' + escapeHtml(kind.label) + '</b> · ' + escapeHtml(observation.title || "") + '</span><span class="ibx-quiet ibx-push">' + escapeHtml(status) + '</span>' +
          (tools ? '<span class="ibx-done-tools">' + tools + '</span>' : '') + '</div>' +
          ibxRelations(observation, readOnly) +
          (open === "history" ? ibxHistoryHtmlOf(history) : open === "fix" && canFix ? ibxDoneFix(observation) : '') + '</div>';
      }
      // What happened to a piece of information, in words: retries and internal checks are left out.
      function ibxHistoryEvents(observation) {
        return (Array.isArray(observation.events) ? observation.events : [])
          .filter((event) => event && event.action && !(event.action === "evidence_changed" && !/^Evidence link (supports|contradicts) (accepted|rejected)/.test(String(event.reason || ""))))
          .sort((left, right) => String(left.createdAt || "").localeCompare(String(right.createdAt || "")));
      }
      function ibxHistoryHtmlOf(events) {
        const who = { agent: " by the agent", human: " by you" };
        const what = { created: "Proposed", edited: "Corrected", accepted: "Accepted", rejected: "Refused", reclassified: "Type changed", merged: "Merged with another one", superseded: "Replaced by a correction" };
        return '<ol class="ibx-hist">' + events.map((event) => {
          const link = /^Evidence link (supports|contradicts) (accepted|rejected)/.exec(String(event.reason || ""));
          const text = link
            ? (link[1] === "supports" ? (link[2] === "accepted" ? "Confirmed by another document" : "Not the same as in another document") : (link[2] === "accepted" ? "Contradiction with another document confirmed" : "No conflict with another document"))
            : (what[event.action] || String(event.action).replace(/_/g, " ")) + (who[event.actor] || "");
          const reason = link ? "" : String(event.reason || "").trim();
          return '<li><span class="ibx-quiet">' + escapeHtml(ibxDate(event.createdAt, true)) + '</span><span>' + escapeHtml(text) + (reason ? ' <span class="ibx-quiet">· ' + escapeHtml(reason) + '</span>' : '') + '</span></li>';
        }).join("") + '</ol>';
      }
      function ibxDoneFix(observation) {
        const id = escapeAttr(observation.id), ok = observation.validationStatus === "accepted";
        return '<div class="ibx-fix">' + ibxEditFields(observation) +
          '<div class="ibx-act"><button type="button" class="vp-button vp-button--small" data-ibx-done-save="' + id + '">Save the correction</button>' +
          '<button type="button" class="vp-button vp-button--small vp-button--tertiary" data-ibx-done-fix="' + id + '">Cancel</button>' +
          '<span class="ibx-hint">' + (ok ? 'Your version comes back above to accept: once accepted, it replaces this one.' : 'Your version comes back above, to decide again.') + '</span></div></div>';
      }
      function ibxSaveCorrection(id) {
        if (!ibxFindObs(id)) return;
        const edit = ibxEdit(id), title = String(edit.title || "").trim();
        if (!title) { ibxInvalid('[data-ibx-edit-title="' + id + '"]', "Write what it says."); return; }
        const entity = ibxResolveEntity(edit.entityText);
        if (entity === undefined) { ibxInvalid('[data-ibx-edit-entity="' + id + '"]', "Pick an entity from the list, or leave it empty."); return; }
        delete inboxDoneOpen[id];
        delete inboxEdits[id];
        vscode?.postMessage({ type: "editObservation", id, kind: edit.kind, title, body: String(edit.body || "").trim() || title, subjectEntity: entity, reason: "Corrected in the Inbox" });
        renderInbox();
      }
      // Another document says the same thing, or the opposite. Once both are accepted, the person says if they really match.
      function ibxRelations(observation, readOnly) {
        const relations = (Array.isArray(observation.relations) ? observation.relations : []).filter((relation) =>
          ["supports", "contradicts"].includes(relation.type) && relation.status !== "rejected" &&
          (relation.sourceObservationId === observation.id || relation.targetObservationId === observation.id));
        return relations.map((relation) => {
          const otherId = relation.sourceObservationId === observation.id ? relation.targetObservationId : relation.sourceObservationId;
          const found = findObservationInCurationState(otherId), other = found?.observation;
          const doc = found?.detail?.capture?.title || found?.detail?.package?.title || found?.detail?.source?.title || "";
          const against = relation.type === "contradicts";
          const text = (against ? "Says the opposite of " : "Also said in ") + (doc ? "“" + doc + "”" : "another document") + (other?.title ? ": " + other.title : "");
          let end = "";
          if (relation.status === "accepted") end = '<span class="ibx-quiet">' + (against ? "Contradiction confirmed" : "Confirmed") + '</span>';
          else if (!readOnly && observation.validationStatus === "accepted") {
            if (found?.loaded && other?.validationStatus === "accepted") {
              const attrs = ' data-ibx-rel-from="' + escapeAttr(relation.sourceObservationId) + '" data-ibx-rel-to="' + escapeAttr(relation.targetObservationId) + '" data-ibx-rel-type="' + escapeAttr(relation.type) + '"';
              end = '<span class="ibx-rel-acts"><button type="button" class="ibx-linkish" data-ibx-rel="accepted"' + attrs + '>' + (against ? "✓ They disagree" : "✓ Same fact") + '</button>' +
                '<button type="button" class="ibx-linkish" data-ibx-rel="rejected"' + attrs + '>' + (against ? "✕ No conflict" : "✕ Not the same") + '</button></span>';
            } else if (other && ibxOpen(other)) end = '<span class="ibx-quiet">Decide it in that document to compare them.</span>';
          }
          return '<div class="ibx-rel' + (against ? ' against' : '') + '"><span class="ibx-rel-i" aria-hidden="true">' + (against ? "⚠" : "＝") + '</span><span class="ibx-rel-t">' + escapeHtml(text) + '</span>' + end + '</div>';
        }).join("");
      }

      // What was accepted, put to use: a page written from it, or a change to the graph. The agent drafts both; nothing changes before the person agrees.
      function ibxUseCandidates(detail) {
        const accepted = ibxObservations(detail).filter((observation) => observation.validationStatus === "accepted");
        const counts = new Map();
        for (const observation of accepted) {
          if (!observation.subjectKind || !observation.subjectId) continue;
          const ref = observation.subjectKind + ":" + observation.subjectId;
          counts.set(ref, (counts.get(ref) || 0) + 1);
        }
        const refs = [...counts.keys()].sort((left, right) => counts.get(right) - counts.get(left));
        const capture = detail.capture || {};
        const primary = capture.primaryEntityKind && capture.primaryEntityId ? capture.primaryEntityKind + ":" + capture.primaryEntityId : "";
        if (primary && !refs.includes(primary)) refs.push(primary);
        return { accepted, refs };
      }
      function ibxUseSection(detail, readOnly) {
        const pkg = detail.package?.id, { accepted, refs } = ibxUseCandidates(detail);
        if (readOnly || !pkg || !accepted.length) return '';
        const open = inboxUse && inboxUse.pkg === pkg ? inboxUse.kind : "";
        const tip = detail.wikiAssessment?.recommended ? '<p class="ibx-use-tip">✦ Worth a page: several documents or decisions now say things about the same subject.</p>' : '';
        return '<section class="ibx-use" aria-label="Use what you accepted"><div class="ibx-lbl">Use what you accepted · ' + accepted.length + '</div>' + tip +
          '<div class="ibx-seg2 ibx-use-acts" role="group" aria-label="Use what you accepted">' +
          '<button type="button" class="ibx-seg-b" data-ibx-use="wiki" data-ibx-pkg="' + escapeAttr(pkg) + '" aria-pressed="' + (open === "wiki") + '">✎ Write a page from it<small>The agent drafts it, you review it here</small></button>' +
          '<button type="button" class="ibx-seg-b" data-ibx-use="graph" data-ibx-pkg="' + escapeAttr(pkg) + '" aria-pressed="' + (open === "graph") + '">⇄ Change the graph from it<small>Entities and links, with this document as source</small></button></div>' +
          (open ? ibxUsePanel(detail, open, refs, accepted) : '') + '</section>';
      }
      function ibxUsePanel(detail, kind, refs, accepted) {
        const key = "use:" + detail.package.id + ":" + kind, ask = inboxCorrect[key], use = inboxUse;
        const close = (label) => '<button type="button" class="vp-button vp-button--small vp-button--tertiary" data-ibx-use-close>' + label + '</button>';
        if (ask?.sent) return '<div class="ibx-fix ibx-sent" role="status">✓ Sent to the agent. ' + (kind === "wiki"
          ? 'It drafts the page, and the draft comes to your Inbox: you read it, change it, then publish it or not.'
          : 'It shows you its plan in the chat and changes nothing before you agree.') + '<div class="ibx-act">' + close("Close") + '</div></div>';
        if (ask?.pending) return '<div class="ibx-fix ibx-sent" role="status">Sending to the agent…</div>';
        if (ask?.prompt) return '<div class="ibx-fix"><b class="ibx-fix-l">The chat could not be opened: copy this message into it.</b><textarea readonly rows="6" data-ibx-prompt="' + escapeAttr(key) + '">' + escapeHtml(ask.prompt) + '</textarea>' +
          '<div class="ibx-act"><button type="button" class="vp-button vp-button--small" data-ibx-copy="' + escapeAttr(key) + '">Copy</button>' + close("Close") + '</div></div>';
        const used = accepted.length === 1 ? "the piece of information you accepted here" : "the " + accepted.length + " pieces of information you accepted here";
        if (kind === "wiki") {
          const picked = ibxResolveEntity(use.entityText);
          const chips = refs.length > 1 ? '<div class="ibx-use-chips"><span class="ibx-quiet">From this document:</span>' + refs.map((ref) =>
            '<button type="button" class="ibx-chip-b" data-ibx-use-pick="' + escapeAttr(ref) + '" aria-pressed="' + (picked === ref) + '">' + escapeHtml(ibxEntityName(ref)) + '</button>').join("") + '</div>' : '';
          return '<div class="ibx-fix ibx-use-panel"><div class="ibx-edit-grid"><label for="ibxUseEntity">Page of</label>' +
            '<input id="ibxUseEntity" list="ibxEntities" autocomplete="off" placeholder="Search an entity" data-ibx-use-entity value="' + escapeAttr(use.entityText || "") + '"></div>' + chips +
            '<label class="ibx-fix-l" for="ibxUseText">What should the page say, or leave out? <span class="ibx-quiet">Optional</span></label>' +
            '<textarea id="ibxUseText" rows="3" maxlength="4000" data-ibx-use-text placeholder="For example: a short page for the store teams, with the decisions first.">' + escapeHtml(use.text || "") + '</textarea>' +
            '<div class="ibx-act"><button type="button" class="vp-button vp-button--small" data-ibx-use-send>Ask the agent to write it</button>' + close("Cancel") +
            '<span class="ibx-hint">It uses ' + used + ', and keeps what is still right on the current page.</span></div></div>';
        }
        return '<div class="ibx-fix ibx-use-panel"><label class="ibx-fix-l" for="ibxUseText">What should change in the graph? <span class="ibx-quiet">Optional: without it, the agent proposes</span></label>' +
          '<textarea id="ibxUseText" rows="3" maxlength="4000" data-ibx-use-text placeholder="For example: Store pickup becomes a feature of OneFF, and depends on the stock API.">' + escapeHtml(use.text || "") + '</textarea>' +
          '<div class="ibx-act"><button type="button" class="vp-button vp-button--small" data-ibx-use-send>Ask the agent</button>' + close("Cancel") +
          '<span class="ibx-hint">It uses ' + used + ', shows you its plan in the chat and changes nothing before you agree.</span></div></div>';
      }
      function ibxToggleUse(pkg, kind) {
        const key = "use:" + pkg + ":" + kind;
        if (inboxUse && inboxUse.pkg === pkg && inboxUse.kind === kind && !inboxCorrect[key]?.pending) { inboxUse = undefined; delete inboxCorrect[key]; renderInbox(); return; }
        const detail = findCurationPackage(pkg);
        const first = detail ? ibxUseCandidates(detail).refs[0] : "";
        if (inboxUse) delete inboxCorrect["use:" + inboxUse.pkg + ":" + inboxUse.kind];
        inboxUse = { pkg, kind, entityText: first ? ibxEntityText(first) : "", text: "" };
        renderInbox();
        document.querySelector(kind === "wiki" && !first ? "#inbox [data-ibx-use-entity]" : "#inbox [data-ibx-use-text]")?.focus();
      }
      function ibxUseSend() {
        const use = inboxUse, detail = use && findCurationPackage(use.pkg);
        if (!detail) return;
        const { accepted } = ibxUseCandidates(detail);
        const title = detail.capture?.title || detail.package?.title || detail.source?.title || "the document";
        const lines = accepted.map((observation) => "- " + (observation.title || "") + " (" + ibxKind(observation).label.toLowerCase() +
          (observation.subjectKind && observation.subjectId ? ", on " + observation.subjectKind + ":" + observation.subjectId : "") + "; observation " + observation.id + ")");
        const text = String(use.text || "").trim();
        let prompt;
        if (use.kind === "wiki") {
          const entity = ibxResolveEntity(use.entityText);
          if (!entity) { ibxInvalid("[data-ibx-use-entity]", "Pick the entity the page is about."); return; }
          prompt = ["In OneAgent, write the wiki page of " + ibxEntityName(entity) + " (" + entity + ") from what I accepted in “" + title + "”.", "Accepted information:", ...lines,
            text ? "What I want: " + text : "",
            "First read its current page with get_entity_context and keep what is still right. Then propose the complete page with oneagent_propose_document (title, entity, Markdown): it comes to my Inbox to review. Do not publish it."];
        } else {
          prompt = ["In OneAgent, change the memory graph (entities and links) from what I accepted in “" + title + "”.", "Accepted information:", ...lines,
            text ? "What should change: " + text : "Propose what should change: entities to create or update, links to add or remove.",
            "Show me the exact plan first, each change with the information behind it, and change nothing before my go-ahead."];
        }
        ibxAskAgent("use:" + use.pkg + ":" + use.kind, prompt.filter(Boolean).join("\\n"));
      }

      // The document's text, with what was learned highlighted in place.
      function ibxFind(text, excerpt) {
        if (!excerpt) return undefined;
        const exact = text.indexOf(excerpt);
        if (exact >= 0) return [exact, exact + excerpt.length];
        // Spaces, line breaks, emphasis marks and case may differ: compare without them.
        const skip = (character) => /\\s/.test(character) || character === "*" || character === "_";
        const map = [];
        let flat = "", needle = "";
        for (let index = 0; index < text.length; index++) { if (!skip(text[index])) { map.push(index); flat += text[index].toLowerCase(); } }
        for (const character of excerpt) if (!skip(character)) needle += character.toLowerCase();
        if (needle.length < 8) return undefined;
        const at = flat.indexOf(needle);
        return at < 0 ? undefined : [map[at], map[at + needle.length - 1] + 1];
      }
      function ibxNotesHtml(content, observations) {
        let text = String(content || "").replace(/\\r\\n/g, "\\n");
        const front = /^---\\n[\\s\\S]*?\\n---\\n?/.exec(text);
        if (front) text = text.slice(front[0].length);
        const ranges = [];
        for (const observation of observations) {
          const range = ibxFind(text, String(observation.excerpt || "").trim());
          if (range) ranges.push({ start: range[0], end: range[1], observation });
        }
        ranges.sort((left, right) => left.start - right.start);
        const kept = [];
        for (const range of ranges) if (!kept.length || range.start >= kept[kept.length - 1].end) kept.push(range);
        let html = "", offset = 0;
        for (const line of text.split("\\n")) {
          const start = offset, end = offset + line.length;
          offset = end + 1;
          const heading = /^#{1,6}\\s+/.exec(line);
          let at = start + (heading ? heading[0].length : 0), inner = "";
          for (const range of kept) {
            if (range.end <= at || range.start >= end) continue;
            const from = Math.max(range.start, at), to = Math.min(range.end, end);
            const kind = ibxKind(range.observation), status = range.observation.validationStatus;
            inner += escapeHtml(text.slice(at, from)) + '<mark class="ibx-mark' + (ibxOpen(range.observation) ? '' : ' decided') + '" style="--c:' + kind.color + '" data-ibx-mark="' + escapeAttr(range.observation.id) + '" title="' + escapeAttr(kind.label + (status === "accepted" ? " · accepted" : status === "rejected" ? " · refused" : " · to decide")) + '">' + escapeHtml(text.slice(from, to)) + '</mark>';
            at = to;
          }
          inner += escapeHtml(text.slice(at, end));
          html += !line.trim() ? '<div class="ibx-gap"></div>' : heading ? '<h3>' + inner + '</h3>' : '<p>' + inner + '</p>';
        }
        return { html, found: kept.length };
      }
      function ibxNotesView(captureId, title, metaHtml, observations, path, backLabel) {
        if (captureId && !inboxCaptureText[captureId]) {
          inboxCaptureText[captureId] = { loading: true };
          vscode?.postMessage({ type: "loadInboxCapture", id: captureId });
        }
        const entry = captureId ? inboxCaptureText[captureId] : undefined;
        const withQuotes = observations.filter((observation) => observation.excerpt);
        let body;
        if (!entry) body = '<p class="ibx-empty">OneAgent keeps no text for this document.</p>';
        else if (entry.loading) body = '<p class="ibx-hint">Loading the document…</p>';
        else if (!entry.content) body = '<p class="ibx-empty">' + escapeHtml(entry.error || "This document has no text.") + '</p>';
        else {
          const notes = ibxNotesHtml(entry.content, withQuotes);
          const missing = withQuotes.length - notes.found;
          body = (withQuotes.length ? '<p class="ibx-hint">Highlighted: what the agent learned. Click a highlight to decide on it.' + (missing > 0 ? ' ' + missing + ' ' + (missing === 1 ? 'quote is' : 'quotes are') + ' not in this version of the text.' : '') + '</p>' : '') +
            '<div class="ibx-notes">' + notes.html + '</div>';
        }
        const absolute = typeof path === "string" && (path.startsWith("/") || /^[A-Za-z]:[\\\\/]/.test(path));
        return '<div class="ibx-d-head"><div>' + metaHtml + '<h2>' + escapeHtml(title) + '</h2></div><div class="ibx-d-actions">' +
          '<button type="button" class="vp-button vp-button--small vp-button--secondary" data-ibx-notes-close>' + escapeHtml(backLabel) + '</button>' +
          (absolute ? '<button type="button" class="vp-button vp-button--small vp-button--secondary" data-ibx-open-file="' + escapeAttr(path) + '">↗ Open the file</button>' : '') + '</div></div>' + body;
      }

      // A proposed work item, new or an update of one you have: what it says, what is good to know,
      // where it goes and what accepting does. An update shows the item and what changes on it.
      // Several facts can be true at once, and none is fine.
      const IBX_FACTS = [["askedBy", "Asked by", "#7a5af8"], ["promisedTo", "Promised to", "#1971c2"], ["waitingOn", "Waiting on", "#f08c00"], ["bug", "Bug", "#e03131"]];
      const IBX_STEPS = [["problem", "Problem"], ["study", "Study"], ["solution", "Solution"], ["plan", "Plan"], ["spec", "Spec"], ["delivery", "Delivery"], ["follow_up", "Follow-up"]];
      const ibxWho = (key, fact) => key === "bug" || !fact ? [] : key === "waitingOn" ? fact.who || [] : fact;
      const ibxWhoName = (value) => parseEntityRefString(String(value || "")) ? ibxEntityName(value) : String(value || "");
      function ibxKnownFacts(proposal) {
        const facts = { ...(proposal.facts || {}) };
        if (!(facts.askedBy || []).length && proposal.requesterText) facts.askedBy = [proposal.requesterText];
        return facts;
      }
      // What the proposal says, with what was changed here.
      function ibxFactsOf(item) {
        const known = ibxKnownFacts(item.payload?.proposal || {}), edit = (inboxWorkEdits[item.id] || {}).facts || {};
        return Object.fromEntries(IBX_FACTS.map(([key]) => [key, key in edit ? edit[key] : known[key]]).filter(([, fact]) => fact));
      }
      const ibxFactText = (key, fact) => { const label = IBX_FACTS.find(([id]) => id === key)[1]; return key === "bug" ? label : label + " " + (ibxWho(key, fact).map(ibxWhoName).filter(Boolean).join(", ") || "someone"); };
      function ibxFactKinds(item) {
        const facts = ibxFactsOf(item), on = IBX_FACTS.filter(([key]) => facts[key]), like = item.sameSubject;
        return (like ? '<span class="ibx-for">≈ ' + escapeHtml(like.label) + ' ?</span>' : '') + (on.length ? '<span class="ibx-kinds">' + on.map(([key, , color]) => '<span class="ibx-k" style="--c:' + color + '"><i></i>' + escapeHtml(ibxFactText(key, facts[key])) + '</span>').join("") + '</span>' : '');
      }
      function ibxStepsOf(item) {
        const proposal = item.payload?.proposal || {}, edit = inboxWorkEdits[item.id] || {};
        const steps = edit.steps || (proposal.steps && proposal.steps.length ? proposal.steps : proposal.partOf ? ["solution", "delivery"] : ["problem", "solution", "delivery", "follow_up"]);
        return IBX_STEPS.map(([key]) => key).filter((key) => steps.includes(key) || (!edit.steps && key === proposal.at));
      }
      // The text of a proposal: its paragraphs, the links it gives, and its next action apart.
      function ibxContextParts(text) {
        const parts = { body: [], links: [], next: [] };
        for (const paragraph of String(text || "").split(/\\n{2,}/).map((value) => value.trim()).filter(Boolean)) {
          const link = /^Link:\\s*(https?:\\/\\/\\S+)$/i.exec(paragraph);
          const next = /^Next action:\\s*([\\s\\S]+)$/i.exec(paragraph);
          if (link) parts.links.push(link[1]);
          else if (next) parts.next.push(next[1]);
          else parts.body.push(paragraph);
        }
        for (const paragraph of parts.body) for (const found of paragraph.matchAll(/https?:\\/\\/[^\\s)>\\]]+/g)) if (!parts.links.includes(found[0])) parts.links.push(found[0]);
        return parts;
      }
      function ibxLinkName(url) {
        try {
          const parsed = new URL(url), host = parsed.hostname.replace(/^www\\./, "");
          const site = /atlassian\\.net$/.test(host) ? (parsed.pathname.includes("/wiki/") ? "Confluence" : "Jira") : /docs\\.google\\.com$/.test(host) ? (parsed.pathname.includes("/spreadsheets/") ? "Google Sheet" : parsed.pathname.includes("/presentation/") ? "Google Slides" : "Google Doc") : host;
          const last = decodeURIComponent(parsed.pathname.split("/").filter(Boolean).pop() || "").replace(/[+_-]+/g, " ").trim();
          return site + (last && !/^\\d+$/.test(last) && last.length < 90 && !/^(edit|view)$/.test(last) ? " · " + last : "");
        } catch { return url; }
      }
      function ibxFactChips(item) {
        const id = escapeAttr(item.id), proposal = item.payload?.proposal || {}, known = ibxKnownFacts(proposal), facts = ibxFactsOf(item), pending = item.status === "pending";
        const who = (key) => ibxWho(key, facts[key]).map(ibxWhoName).filter(Boolean).join(", ");
        const chips = IBX_FACTS.map(([key, , color]) => '<button type="button" class="vp-chip vp-chip--small" data-ibx-fact="' + id + '" data-key="' + key + '" aria-pressed="' + Boolean(facts[key]) + '"' + (pending ? '' : ' disabled') + '><i class="ibx-dot" style="--c:' + color + '"></i>' + escapeHtml(ibxFactText(key, facts[key] || known[key] || (key === "waitingOn" ? {} : []))) + '</button>').join("");
        // A fact added here can name someone, or stay as it is.
        const names = IBX_FACTS.filter(([key]) => key !== "bug" && facts[key] && !ibxWho(key, known[key]).length).map(([key, label]) =>
          '<label class="ibx-who"><span>' + escapeHtml(label) + '</span><input type="text" class="vp-input vp-input--small" data-vp-native list="ibxPeople" data-ibx-fwho="' + id + ':' + key + '" value="' + escapeAttr(who(key)) + '" placeholder="Name, optional"' + (pending ? '' : ' readonly') + '></label>').join("");
        const expected = facts.waitingOn && facts.waitingOn.due ? ", expected " + facts.waitingOn.due : "";
        const said = [facts.askedBy ? (who("askedBy") || "Who asked") + (ibxWho("askedBy", facts.askedBy).length > 1 ? " get" : " gets") + " an answer when it is decided." : "", facts.promisedTo ? "It shows in Promised, with its date." : "",
          facts.waitingOn ? "It comes back to you when " + (who("waitingOn") || "they") + " answers, or is late" + expected + "." : "", facts.bug ? "It shows with the bugs." : ""].filter(Boolean);
        return '<div class="ibx-sec"><span class="ibx-lbl">Good to know <span class="ibx-lbl-q">· optional, several can be true</span></span><div class="ibx-types" role="group" aria-label="Good to know">' + chips + '</div>' +
          (names ? '<div class="ibx-row-wrap">' + names + '</div><datalist id="ibxPeople">' + (state.entities || []).filter((entity) => ["person", "team"].includes(entity.kind)).map((entity) => '<option value="' + escapeAttr(entity.label || entity.id) + '"></option>').join("") + '</datalist>' : '') +
          '<span class="ibx-thint">' + escapeHtml(said.join(" ") || "Nothing special: you can create it like this, and add it later.") + '</span></div>';
      }
      function ibxStepsHtml(item) {
        const id = escapeAttr(item.id), proposal = item.payload?.proposal || {}, steps = ibxStepsOf(item), edit = inboxWorkEdits[item.id] || {}, pending = item.status === "pending";
        const name = (key) => (IBX_STEPS.find(([step]) => step === key) || [])[1] || "";
        return '<span class="ibx-steps">' + (edit.stepsOpen && pending
          ? IBX_STEPS.map(([key, label]) => '<button type="button" class="vp-chip vp-chip--small" data-ibx-step="' + id + '" data-key="' + key + '" aria-pressed="' + steps.includes(key) + '">' + label + '</button>').join("")
          : '<b>' + steps.map(name).join(" → ") + '</b>') +
          (pending ? ' <button type="button" class="ibx-linkish" data-ibx-steps="' + id + '" aria-expanded="' + Boolean(edit.stepsOpen) + '">' + (edit.stepsOpen ? "Finished" : "Change") + '</button>' : '') +
          (!edit.stepsOpen && !edit.steps && (proposal.stepsWhy || proposal.at || (proposal.inProgress || []).length) ? '<span class="ibx-steps-why">' + escapeHtml([proposal.at ? "Now at " + name(proposal.at) + "." : "", (proposal.inProgress || []).length ? "In progress: " + proposal.inProgress.map(name).join(", ") + "." : "", proposal.stepsWhy || ""].filter(Boolean).join(" ")) + '</span>' : '') + '</span>';
      }
      // Already followed? The proposal becomes an update of that item, and shows what changes on it first.
      const ibxWords = (text) => new Set(normalizeFilterText(text).split(/[^a-z0-9]+/).filter((word) => word.length > 3));
      function ibxAlready(item) {
        if (item.status !== "pending") return "";
        const id = escapeAttr(item.id), open = inboxPointing && inboxPointing.id === item.id, like = item.sameSubject;
        if (!open && like) return '<div class="ibx-sec ibx-like"><span class="ibx-lbl">Already in your items?</span><span>It looks like <button type="button" class="ibx-linkish" data-ibx-open-item="' + escapeAttr(like.ref) + '">' + escapeHtml(like.label) + '</button>: ' + escapeHtml(like.why) + '.</span><div class="ibx-row-wrap"><button type="button" class="vp-button vp-button--small" data-ibx-into="' + id + '" data-ref="' + escapeAttr(like.ref) + '">↻ Add it to that one</button><button type="button" class="vp-button vp-button--small vp-button--tertiary" data-ibx-already="' + id + '">Another one…</button><span class="ibx-thint">You see what changes on it before you accept. Creating it keeps two items.</span></div></div>';
        if (!open) return '<div class="ibx-sec"><span class="ibx-lbl">Already in your items?</span><div class="ibx-row-wrap"><button type="button" class="vp-button vp-button--small vp-button--secondary" data-ibx-already="' + id + '">↻ Add it to one I have</button><span class="ibx-thint">You see what changes on it before you accept.</span></div></div>';
        const words = ibxWords((inboxWorkEdits[item.id] || {}).label ?? item.payload?.proposal?.label), query = inboxPointing.query.trim().toLowerCase();
        const near = (entity) => [...ibxWords(entity.label)].filter((word) => words.has(word)).length;
        const items = (state.entities || []).filter((entity) => ["problem", "feature"].includes(entity.kind) && entity.status !== "archived" && (!query || String(entity.label || entity.id).toLowerCase().includes(query)))
          .map((entity) => ({ entity, score: near(entity) })).sort((left, right) => right.score - left.score || String(left.entity.label).localeCompare(String(right.entity.label)));
        return '<div class="ibx-sec"><span class="ibx-lbl">Already in your items?</span><input type="search" class="vp-input vp-input--small" data-vp-native data-ibx-already-q="' + id + '" value="' + escapeAttr(inboxPointing.query) + '" placeholder="Search your work items…" aria-label="Search your work items">' +
          '<div class="ibx-row-wrap">' + (items.slice(0, 8).map(({ entity }) => '<button type="button" class="ibx-chip-b" data-ibx-into="' + id + '" data-ref="' + escapeAttr(entity.kind + ":" + entity.id) + '">' + escapeHtml(entity.label || entity.id) + '</button>').join("") || '<span class="ibx-thint">No work item with this name.</span>') +
          '<button type="button" class="ibx-linkish" data-ibx-already="">Cancel</button></div></div>';
      }
      const ibxFact = (label, html, empty) => '<div class="ibx-fact"><span class="ibx-fk">' + escapeHtml(label) + '</span><span class="ibx-fv' + (html ? '' : ' ibx-fv-empty') + '">' + (html || escapeHtml(empty || "—")) + '</span></div>';
      const ibxRefName = (ref) => graphTypeIcon(graphViewTypeForType(String(ref).split(":")[0])) + escapeHtml(ibxEntityName(ref));
      function ibxWorkHead(item, tag, origin, acceptLabel) {
        const id = escapeAttr(item.id), quick = inboxQuickActions(item), busy = inboxQuickBusy.get(item.id), date = ibxDate(item.createdAt, true);
        const actions = '<div class="ibx-d-actions">' + (busy ? '<span class="ibx-busy" role="status">' + escapeHtml(busy) + '</span>' :
          (quick.accept && item.status === "pending" ? '<button type="button" class="vp-button vp-button--small" data-quick-accept="' + id + '">' + escapeHtml(acceptLabel) + '</button>' : '') +
          (quick.reject && item.status === "pending" ? '<button type="button" class="vp-button vp-button--small vp-button--tertiary" data-quick-reject="' + id + '">✕ Refuse</button>' : '')) +
          '<button type="button" class="vp-button vp-button--small vp-button--secondary" data-inspect="' + id + '">Review in full ↗</button></div>';
        return '<div class="ibx-d-head ibx-d-head-wk"><div class="ibx-meta">' + tag + '<span>' + escapeHtml([origin, date].filter(Boolean).join(" · ")) + '</span></div>' + actions + '</div>';
      }
      // One text of the proposal, as it was written: the problem (with the words of who asked), or the solution.
      const ibxLevelName = (level) => escapeHtml(String(level).replace(/_/g, " ").replace(/^./, (first) => first.toUpperCase()));
      function ibxOutcomeText(outcome) {
        if (!outcome) return "";
        const indicators = (outcome.indicators || []).map((indicator) => "- " + indicator.label + ([indicator.baseline, indicator.target].some(Boolean) ? ": " + [indicator.baseline, indicator.target].filter(Boolean).join(" → ") : "") + (indicator.measureAt ? " (" + indicator.measureAt + ")" : ""));
        return [outcome.summary, indicators.join("\\n"), (outcome.guardrails || []).length ? "Must not get worse: " + outcome.guardrails.join(", ") : ""].filter(Boolean).join("\\n\\n");
      }
      // The texts of a new work item the reader can write before accepting it.
      const IBX_WRITTEN = ["problem", "solution", "impact"];
      /** What was written in place of a text: its links and next actions stay as they were. */
      function ibxWrite(item, key, value) {
        const proposal = item.payload?.proposal || {}, edit = inboxWorkEdits[item.id] = inboxWorkEdits[item.id] || {};
        const kept = String(proposal[key] || "").split(/\\n{2,}/).map((paragraph) => paragraph.trim()).filter((paragraph) => /^Link:\\s*https?:\\/\\/\\S+$/i.test(paragraph) || /^Next action:/i.test(paragraph));
        edit.texts = { ...(edit.texts || {}), [key]: [String(value || "").trim(), ...kept].filter(Boolean).join("\\n\\n") };
      }
      function ibxTextHtml(item, key, label, text, verbatim) {
        const proposal = item.payload?.proposal || {}, edit = inboxWorkEdits[item.id] || {}, open = inboxCtxOpen.has(item.id + ":" + key);
        const writable = Boolean(ibxTexts) && item.status === "pending" && !proposal.existing && IBX_WRITTEN.includes(key), written = writable && edit.texts && key in edit.texts;
        if (written) text = edit.texts[key];
        const parts = ibxContextParts(text);
        if (!parts.body.length && !parts.links.length && !parts.next.length && !verbatim && !written) return "";
        const asker = ibxWho("askedBy", ibxKnownFacts(proposal).askedBy).map(ibxWhoName).join(", ");
        const long = parts.body.join(" ").length > 360 || parts.body.join("\\n").split("\\n").length > 4;
        const from = proposal.sourceTaskId ? "from the Priorities row" + (item.payload?.translated ? "" : ", kept as written") : proposal.captureId ? "from the document" : "";
        return '<div class="ibx-sec"><span class="ibx-lbl">' + escapeHtml(label) + (from ? ' <span class="ibx-lbl-q">· ' + escapeHtml(from) + '</span>' : '') + '</span>' +
          (verbatim ? '<blockquote class="ibx-quote" style="--c:#7a5af8">“' + escapeHtml(verbatim) + '”<small>As it was said' + (asker ? ' · ' + escapeHtml(asker) : '') + '</small></blockquote>' : '') +
          (writable && (parts.body.length || written) ? '<div class="ibx-ctx ibx-ctx-wr">' + ibxTexts.html(item.id + ":" + key, { value: parts.body.join("\\n\\n"), name: label, empty: "Nothing written", lines: 5, save: (value) => ibxWrite(item, key, value) }) + '</div>' : '') +
          (!writable && parts.body.length ? '<div class="ibx-ctx' + (long && !open ? ' ibx-ctx-clamped' : '') + '">' + productPage.textHtml(parts.body.join("\\n\\n"), "data-ibx-external") + '</div>' + (long ? '<div><button type="button" class="ibx-linkish" data-ibx-ctx="' + escapeAttr(item.id + ":" + key) + '">' + (open ? 'Show less' : 'Show all') + '</button></div>' : '') : '') +
          (parts.links.length ? '<div class="ibx-links">' + parts.links.map((url) => '<button type="button" class="vp-chip vp-chip--small" data-ibx-external="' + escapeAttr(url) + '" title="' + escapeAttr(url) + '">' + escapeHtml(ibxLinkName(url)) + ' ↗</button>').join("") + '</div>' : '') +
          parts.next.map((text) => '<div class="ibx-next"><b>Next action</b><span>' + escapeHtml(text) + '</span></div>').join("") + '</div>';
      }
      function ibxWorkView(item) {
        const payload = item.payload || {}, proposal = payload.proposal || {}, edit = inboxWorkEdits[item.id] || {}, id = escapeAttr(item.id), reason = String(proposal.reason || "");
        const origin = proposal.sourceTaskId ? "From the old Priorities page" : proposal.reread ? "Read again by the agent" : proposal.captureId ? "From a document" : "Proposed by the agent";
        if (proposal.existing) {
          // ↻ An update of an item you have.
          const takeOn = item.takeOn || {}, changes = takeOn.changes || [], target = takeOn.item || { ref: proposal.existing, label: ibxEntityName(proposal.existing) };
          const matched = /^The agent matched/.test(reason), moves = changes.some((change) => change.field === "step");
          const IBX_STICKER = { fill: ["added", "positive"], replace: ["replaces", "info"], add: ["added", "positive"], keep: ["yours stays", "quiet"] };
          const rows = changes.map((change) => {
            const [text, tone] = change.field === "tasks" ? ["attached", "positive"] : IBX_STICKER[change.action] || [change.action, "quiet"];
            return '<div class="ibx-ch' + (change.action === "keep" ? ' ibx-ch-keep' : '') + '"><span class="ibx-ch-k">' + escapeHtml(change.label) + '</span><span class="ibx-ch-v">' + (change.from ? '<del>' + escapeHtml(change.from) + '</del> → ' : change.action === "fill" ? '<span class="ibx-quiet">none</span> → ' : '') + '<ins>' + escapeHtml(change.to) + '</ins></span><span class="vp-sticker vp-sticker--small vp-sticker--' + tone + '">' + escapeHtml(text) + '</span></div>';
          }).join("");
          const shown = rows
            ? '<div class="ibx-changes">' + rows + '<div class="ibx-ch ibx-ch-keep"><span class="ibx-ch-k">' + (moves ? 'Title' : 'Title, step') + '</span><span class="ibx-ch-v">' + (moves ? 'stays as it is' : 'stay as they are') + '</span><span class="vp-sticker vp-sticker--small vp-sticker--quiet">unchanged</span></div></div>'
            : '<p class="ibx-thint">Nothing changes on it: it already has all of this. Accepting only records the proposal as handled.</p>';
          const why = proposal.reread ? "The agent sorted what was already written on it. What it replaces is crossed out." : takeOn.replaces ? "From the old Priorities page, your real follow-up: its values replace the item’s." : changes.some((change) => change.action === "keep") ? "What the item already has stays: only empty fields are filled." : "";
          return ibxWorkHead(item, ibxFamTag("update", "Update of a work item"), proposal.sourceTaskId && matched ? "Matched by the agent with a Priorities row" : origin, "✓ Update the work item") +
            '<div class="ibx-wk">' +
            '<div class="ibx-title"><div class="ibx-title-h">' + escapeHtml(target.label || "") + ' <button type="button" class="ibx-linkish" data-ibx-open-item="' + escapeAttr(target.ref || proposal.existing) + '">Open it ↗</button></div>' +
              '<span class="ibx-said">' + escapeHtml([target.products && target.products.length ? "In " + target.products.join(", ") : "", target.step ? "at " + target.step : "", moves ? "" : "its step does not move"].filter(Boolean).join(" · ")) + '</span></div>' +
            (reason ? '<div class="ibx-sec"><span class="ibx-lbl">' + (matched ? 'Why the agent thinks it is the same' : proposal.reread ? 'Why' : 'Why it is this item') + '</span><div class="ibx-card">' + escapeHtml(reason) + '</div></div>' : '') +
            '<div class="ibx-sec"><span class="ibx-lbl">What changes on it</span>' + shown + (why ? '<span class="ibx-thint">' + escapeHtml(why) + '</span>' : '') + '</div>' +
            (item.status === "pending" && !proposal.reread ? '<div class="ibx-sec"><span class="ibx-lbl">Not the same after all?</span><div class="ibx-row-wrap"><button type="button" class="vp-button vp-button--small vp-button--secondary" data-ibx-asnew="' + id + '">＋ Make it a new work item</button><span class="ibx-thint">It keeps everything the agent found, and you check it before you create it.</span></div></div>' : '') +
            '</div>';
        }
        // ＋ A new item.
        const label = edit.label ?? proposal.label ?? item.title ?? "", facts = ibxFactsOf(item);
        const solutions = Array.isArray(proposal.solutions) ? proposal.solutions : [], solutionsOff = new Set(edit.solutionsOff || []), keptSolutions = solutions.filter((_, index) => !solutionsOff.has(index));
        const linked = (Array.isArray(proposal.relations) ? proposal.relations : []).map((relation) => relation.target).filter((ref) => /^(project|initiative):/.test(String(ref || "")));
        const level = proposal.level ? String(proposal.level).toUpperCase() : "";
        const due = proposal.due ? escapeHtml(proposal.due) + (/^\\d{4}-Q\\d$/.test(String(proposal.due)) ? ' <span class="ibx-fk">approximate</span>' : '') : "";
        const where = '<div class="ibx-facts">' +
          ibxFact("Product", proposal.product ? ibxRefName(proposal.product) : "", "None") +
          (proposal.partOf ? ibxFact("Part of", ibxRefName(proposal.partOf)) : ibxFact("Linked to", linked.map(ibxRefName).join(", "), "Nothing yet")) +
          ibxFact("Steps", ibxStepsHtml(item)) +
          ibxFact("Planned", proposal.quarter ? escapeHtml(proposal.quarter) + (proposal.start && proposal.end ? ' <span class="ibx-fk">' + escapeHtml(proposal.start + " → " + proposal.end) + '</span>' : '') : "", "Not planned") +
          ibxFact("Priority", level || proposal.severity ? (level ? '<span class="vp-sticker vp-sticker--small vp-sticker--neutral">' + escapeHtml(level) + '</span>' : '') + (proposal.severity ? ' <span class="ibx-fk">' + escapeHtml(proposal.severity) + '</span>' : '') : "", "Not set") +
          ibxFact("Deadline", due, "None") +
          // Only when the agent found them: nothing is asked for.
          (proposal.value ? ibxFact("Value", ibxLevelName(proposal.value)) : '') + (proposal.effort ? ibxFact("Effort", ibxLevelName(proposal.effort)) : '') +
          (proposal.spec ? ibxFact("Spec", '<button type="button" class="ibx-linkish" data-ibx-external="' + escapeAttr(proposal.spec) + '">' + escapeHtml(ibxLinkName(proposal.spec)) + ' ↗</button>') : '') +
          // Its tickets, documents and designs elsewhere, each opening its original.
          ((proposal.links || []).length ? ibxFact("Documents and tickets", proposal.links.map((entry) => '<button type="button" class="ibx-linkish" data-ibx-external="' + escapeAttr(entry.url) + '">' + escapeHtml(entry.label || ibxLinkName(entry.url)) + ' ↗</button>').join(" ")) : '') + '</div>';
        // Names nobody in the memory has yet: they are created with it.
        const people = new Set((state.entities || []).filter((entity) => ["person", "team"].includes(entity.kind)).map((entity) => String(entity.label || entity.id).toLowerCase()));
        const unknown = [...new Set(IBX_FACTS.flatMap(([key]) => ibxWho(key, facts[key])).filter((value) => value !== proposal.requesterText && !parseEntityRefString(String(value)) && !people.has(String(value).toLowerCase())))];
        const next = ibxContextParts(proposal.problem).next.length;
        const bullets = [
          'A work item <b>' + escapeHtml(label || "…") + '</b>' + (proposal.partOf ? ', a part of ' + escapeHtml(ibxEntityName(proposal.partOf)) : '') + (proposal.product ? ', in ' + escapeHtml(ibxEntityName(proposal.product)) : '') + '.',
          proposal.quarter && level ? 'Planned in ' + escapeHtml(proposal.quarter) + ' with priority ' + escapeHtml(level) + '.' : level ? 'Priority ' + escapeHtml(level) + ', not planned in a quarter yet.' : proposal.quarter ? 'Planned in ' + escapeHtml(proposal.quarter) + '.' : '',
          linked.length ? 'It is linked to ' + linked.map((ref) => escapeHtml(ibxEntityName(ref))).join(", ") + '.' : '',
          'It moves from step to step on its own, as it is filled in. You can add or leave out a step at any time.',
          proposal.verbatim ? 'Their words stay on it.' : '',
          unknown.length ? escapeHtml(unknown.join(", ")) + (unknown.length === 1 ? ' is' : ' are') + ' added to your people.' : '',
          keptSolutions.length === 1 && !proposal.solution ? 'Its solution <b>' + escapeHtml(keptSolutions[0].label) + '</b> is written on it.' : keptSolutions.length ? (keptSolutions.length === 1 ? 'Its solution ' : 'Its ' + keptSolutions.length + ' solutions ') + keptSolutions.map((solution) => '<b>' + escapeHtml(solution.label) + '</b>').join(", ") + (keptSolutions.length === 1 ? ' is' : ' are') + ' added as ' + (keptSolutions.length === 1 ? 'a sub-item' : 'sub-items, to choose from') + '.' : '',
          proposal.sourceTaskId ? 'The row leaves Priorities and stays attached as a task' + (next ? ', with its next action' : '') + '.' : '',
          proposal.captureId ? 'It stays linked to the document it comes from.' : ''
        ].filter(Boolean);
        const solutionsHtml = solutions.length ? '<div class="ibx-sec"><span class="ibx-lbl">Solutions it brings · ' + solutions.length + '</span><div class="ibx-sols">' + solutions.map((solution, index) => '<label class="ibx-sol"><input type="checkbox" data-ibx-sol="' + id + '" data-index="' + index + '"' + (solutionsOff.has(index) ? '' : ' checked') + (item.status === "pending" ? '' : ' disabled') + '><span class="ibx-sol-t"><b>' + escapeHtml(solution.label) + '</b>' + (solution.description ? '<span class="ibx-said">' + escapeHtml(solution.description) + '</span>' : '') + '</span><span class="ibx-fam-tag ibx-fam-create">＋ Solution</span></label>').join("") + '</div><span class="ibx-thint">Untick a solution you do not want created with it.</span></div>' : '';
        return ibxWorkHead(item, ibxFamTag("create", "New work item"), origin, "✓ Create the work item" + (keptSolutions.length ? " and " + (keptSolutions.length === 1 ? "its solution" : "its " + keptSolutions.length + " solutions") : "")) +
          '<div class="ibx-wk">' +
          '<div class="ibx-title"><textarea class="ibx-title-in" data-vp-native rows="1" id="ibxWiLabel-' + id + '" maxlength="300" data-ibx-wlabel="' + id + '" aria-label="Title"' + (item.status === "pending" ? '' : ' readonly') + '>' + escapeHtml(label) + '</textarea>' +
            (proposal.sourceTaskId ? '<span class="ibx-said">As written in Priorities: <b>“' + escapeHtml(proposal.rowTitle || proposal.label || "") + '”</b> · titles are in English: change it here before creating.</span>' : '<span class="ibx-said">Change the title here before creating.</span>') + '</div>' +
          (item.sameSubject ? ibxAlready(item) : '') +
          ibxFactChips(item) +
          '<div class="ibx-sec"><span class="ibx-lbl">Where it goes</span>' + where + '</div>' +
          ibxTextHtml(item, "problem", "Problem", proposal.problem, proposal.verbatim) +
          ibxTextHtml(item, "solution", "Solution", proposal.solution) +
          solutionsHtml +
          ibxTextHtml(item, "impact", "Impact", proposal.impact) +
          ibxTextHtml(item, "outcome", "Expected outcome", ibxOutcomeText(proposal.outcome)) +
          '<div class="ibx-accept"><b>When you create it</b><ul>' + bullets.map((text) => '<li>' + text + '</li>').join("") + '</ul></div>' +
          (item.sameSubject ? '' : ibxAlready(item)) +
          '</div>';
      }
      // ▦ Updates read from a shared sheet: what the read found, decided in its review (Product → Shared sheets).
      function ibxSheetView(item) {
        const payload = item.payload || {}, found = payload.found, summary = payload.summary || {};
        const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
        const row = (family, html, hint) => '<div class="ibx-sr">' + (family ? '<span class="ibx-ic ibx-fam-' + family + '">' + IBX_FAMILY[family][0] + '</span>' : '<span class="ibx-ic">·</span>') + '<span>' + html + '</span><span class="ibx-fk">' + escapeHtml(hint || "") + '</span></div>';
        const list = (values, more) => values.map((value) => escapeHtml(value)).join(", ") + (more > 0 ? ", …" : "");
        let rows = "";
        if (found) {
          if (found.links.length) rows += row("update", '<b>' + plural(found.links.length + (found.moreLinks || 0), 'row is an item you already have', 'rows are items you already have') + '</b><ul class="ibx-srl">' + found.links.map((link) => '<li>' + escapeHtml(link.title) + ' <span class="ibx-quiet">→</span> ' + '<b>' + escapeHtml(link.item.label) + '</b></li>').join("") + (found.moreLinks ? '<li class="ibx-quiet">and ' + found.moreLinks + ' more</li>' : '') + '</ul>', "check them");
          if (found.mine.count) rows += row("create", '<b>' + plural(found.mine.count, 'new row for you', 'new rows for you') + '</b> · ' + list(found.mine.titles, found.mine.count - found.mine.titles.length), "to create");
          if (found.awaited.count) rows += row("create", '<b>' + plural(found.awaited.count, 'row you wait on', 'rows you wait on') + '</b>' + (found.awaited.owners.length ? ' · from ' + list(found.awaited.owners, 0) : ''), "waiting on them");
          if (found.changed.count) rows += row("update", '<b>' + plural(found.changed.count, 'row changed', 'rows changed') + '</b> · ' + list(found.changed.titles, found.changed.count - found.changed.titles.length), "dates, status");
          if (found.sameRow) rows += row("update", '<b>' + plural(found.sameRow, 'row maybe renamed', 'rows maybe renamed') + '</b>', "same row?");
          if (found.gone) rows += row("", '<b>' + plural(found.gone, 'row gone from the tab', 'rows gone from the tab') + '</b>', "keep or close");
          if (found.onHold) rows += row("", '<b>' + plural(found.onHold, 'row on hold', 'rows on hold') + '</b> in the sheet: set aside, unchecked', "not now");
          const quiet = [found.done ? plural(found.done, 'row already done', 'rows already done') + ' (not proposed)' : "", found.notAboutYou ? plural(found.notAboutYou, 'row not about you', 'rows not about you') : "", found.unchanged ? found.unchanged + ' unchanged' : ""].filter(Boolean);
          if (quiet.length) rows += row("", '<span class="ibx-quiet">' + escapeHtml(quiet.join(", ")) + ': kept as context</span>', "");
        } else {
          rows = [["New rows for you", summary.newForYou], ["Changed", summary.changed], ["Maybe renamed", summary.sameRow], ["Gone from the tab", summary.gone], ["Unchanged", summary.unchanged]].filter(([, n]) => Number(n) > 0).map(([name, n]) => row("", '<b>' + escapeHtml(String(n)) + '</b> · ' + escapeHtml(name.toLowerCase()), "")).join("");
        }
        const follows = payload.follows ? 'Follows the ' + escapeHtml(String(payload.follows.kind || "").replace(/_/g, " ")) + ' <b>' + escapeHtml(payload.follows.label) + '</b> · nothing changes before you apply' : 'Nothing changes before you apply';
        return '<div class="ibx-d-head ibx-d-head-wk"><div class="ibx-meta">' + ibxFamTag("update", "Updates from a shared sheet") + '<span>' + escapeHtml(["Read " + ibxDate(payload.readAt || item.createdAt, true), payload.rows ? payload.rows + " rows" : ""].filter(Boolean).join(" · ")) + '</span></div>' +
          '<div class="ibx-d-actions"><button type="button" class="vp-button vp-button--small" data-ibx-sheet="' + escapeAttr(String(payload.sheet || "")) + '">Review and apply ↗</button></div></div>' +
          '<div class="ibx-wk"><div class="ibx-title"><div class="ibx-title-h">' + escapeHtml(payload.label || item.title || "") + '</div><span class="ibx-said">' + follows + '</span></div>' +
          '<div class="ibx-sec"><span class="ibx-lbl">What the read found</span><div class="ibx-srows">' + rows + '</div>' +
          '<span class="ibx-thint">Each row says what it would become: an update of an item you have, a new item, or nothing. You choose there, then apply; the sheet itself is never written from the review.</span></div></div>';
      }

      function ibxChangeView(item, automatic) {
        const kind = inboxProposalKind(item, inboxDetailCache[item.id]);
        const payload = item.payload || {};
        const quick = inboxQuickActions(item);
        const busy = inboxQuickBusy.get(item.id);
        const id = escapeAttr(item.id);
        const page = Boolean(payload.targetPath) || ["markdown_document_review", "wiki_write_review"].includes(String(payload.proposalKind || ""));
        const date = ibxDate(item.createdAt, true);
        const primary = typeof payload.primaryEntity === "string" && payload.primaryEntity ? payload.primaryEntity : "";
        if (item.type === "sheet_review") return ibxSheetView(item);
        if (payload.proposalKind === "work_item") return ibxWorkView(item);
        const family = ibxFamily(item);
        const meta = '<div class="ibx-meta">' + (family ? ibxFamTag(family, kind.label) : '<span class="ibx-pill ibx-doc">' + escapeHtml(kind.label) + '</span>') + (date ? '<span>' + escapeHtml(date) + '</span>' : '') + (primary ? ibxPill(primary) : '') + '</div>';
        const actions = '<div class="ibx-d-actions">' + (busy ? '<span class="ibx-busy" role="status">' + escapeHtml(busy) + '</span>' :
          (quick.accept ? '<button type="button" class="vp-button vp-button--small" data-quick-accept="' + id + '">' + (page || payload.proposalKind === "graph_change" ? "✓ Apply" : automatic ? "✓ Mark as seen" : "✓ Accept") + '</button>' : '') +
          (quick.reject && !automatic ? '<button type="button" class="vp-button vp-button--small vp-button--tertiary" data-quick-reject="' + id + '"' + (quick.rejectNeedsReason ? ' title="A reason is required: the full review opens"' : '') + '>✕ Refuse</button>' : '') +
          (quick.dismiss ? '<button type="button" class="vp-button vp-button--small vp-button--tertiary" data-quick-reject="' + id + '">Dismiss</button>' : '')) +
          '<button type="button" class="vp-button vp-button--small vp-button--secondary" data-inspect="' + id + '">Review in full ↗</button></div>';
        const body = inboxDisplayBody(item);
        return '<div class="ibx-d-head"><div>' + meta + '<h2>' + escapeHtml(item.title || "") + '</h2></div>' + actions + '</div>' +
          (automatic ? '<p class="ibx-summary">The agent checked this document on its own: nothing new needs your decision.</p>' : '') +
          (body ? '<p class="ibx-why">' + escapeHtml(body) + '</p>' : '') + ibxChangeContent(item);
      }

      function ibxChangeContent(item) {
        const payload = item.payload || {}, kind = String(payload.proposalKind || ""), detail = inboxDetailCache[item.id];
        if (kind === "graph_change") {
          const changes = Array.isArray(payload.changes) ? payload.changes : [];
          return (payload.reason ? '<p class="ibx-why"><span class="ibx-quiet">Why:</span> ' + escapeHtml(payload.reason) + '</p>' : '') +
            (changes.length ? '<div class="ibx-obs"><ul class="ibx-changes">' + changes.map((change) => '<li>' + ibxGraphChangeHtml(change) + '</li>').join("") + '</ul></div>' : '');
        }
        if (kind === "entity_created" && payload.entity && typeof payload.entity === "object") {
          const entity = payload.entity;
          return '<div class="ibx-obs"><div class="ibx-where">' + ibxFamTag("create", "New " + String(entity.kind || "entity").replace(/_/g, " ")) + '<span class="ibx-pill">' + (entity.kind ? graphTypeIcon(graphViewTypeForType(String(entity.kind))) : '') + escapeHtml(String(entity.label || entity.id || "")) + '</span></div>' +
            (entity.description ? '<p class="ibx-body">' + escapeHtml(entity.description) + '</p>' : '') + '</div>';
        }
        if (kind === "relation_created" && payload.relation && typeof payload.relation === "object") {
          const relation = payload.relation;
          return '<div class="ibx-obs"><div class="ibx-where">' + ibxFamTag("link") + ibxPill(relation.source) + '<span class="ibx-quiet">' + escapeHtml(String(relation.type || "related_to").replace(/_/g, " ")) + '</span>' + ibxPill(relation.target) + '</div>' +
            (relation.description ? '<p class="ibx-body">' + escapeHtml(relation.description) + '</p>' : '') + '</div>';
        }
        if (kind === "organization_link_created" && payload.link && typeof payload.link === "object") {
          const link = payload.link;
          return '<div class="ibx-obs"><div class="ibx-where">' + ibxFamTag("link") + '<span class="ibx-pill">' + escapeHtml(String(link.sourceId || "")) + '</span><span class="ibx-quiet">' + escapeHtml(String(link.type || "").replace(/_/g, " ")) + '</span><span class="ibx-pill">' + escapeHtml(String(link.targetId || "")) + '</span></div>' +
            (link.description ? '<p class="ibx-body">' + escapeHtml(link.description) + '</p>' : '') + '</div>';
        }
        if (payload.targetPath || ["markdown_document_review", "wiki_write_review"].includes(kind)) {
          const path = payload.targetPath || payload.reviewPath || "";
          const lines = detail?.diff && Array.isArray(detail.diff.lines) ? detail.diff.lines : undefined;
          const changed = lines ? lines.filter((line) => line.type === "add" || line.type === "remove").length : 0;
          const body = lines
            ? (changed ? ibxDiffHtml(lines) + '<span class="ibx-hint">' + changed + ' ' + (changed === 1 ? 'line' : 'lines') + ' changed · nothing else on the page moves.</span>' : '<span class="ibx-hint">No line changes to show: open the full review to read the page.</span>')
            : inboxDetailRequested.has(item.id) ? '<span class="ibx-hint">Loading the change…</span>' : '';
          return '<div class="ibx-obs">' + (path ? '<div class="ibx-obs-top"><span class="ibx-path">' + escapeHtml(path) + '</span></div>' : '') + body + '</div>';
        }
        return '';
      }

      function ibxGraphChangeHtml(change) {
        if (!change || typeof change !== "object") return "A change the Inbox cannot read";
        if (change.op === "upsert_relation") return ibxPill(metadataEntityRef(change.source)) + ' <span class="ibx-quiet">' + escapeHtml(String(change.relationType || "related_to").replace(/_/g, " ")) + '</span> ' + ibxPill(metadataEntityRef(change.target));
        if (change.op === "create_entity") return ibxFamTag("create") + ' ' + escapeHtml(metadataEntityRef(change.entity));
        if (change.op === "update_entity") return ibxFamTag("update") + ' ' + ibxPill(metadataEntityRef(change.entity));
        return escapeHtml(graphChangeLabel(change));
      }

      function ibxDiffHtml(lines) {
        const keep = new Set();
        lines.forEach((line, index) => { if (line.type === "add" || line.type === "remove") for (let near = index - 1; near <= index + 1; near++) keep.add(near); });
        let html = "", last = -1, shown = 0;
        for (let index = 0; index < lines.length && shown < 80; index++) {
          if (!keep.has(index)) continue;
          if (html && index > last + 1) html += '<div class="ibx-diff-gap">⋯</div>';
          const line = lines[index], type = line.type === "add" || line.type === "remove" ? line.type : "context";
          html += '<div class="ibx-diff ' + type + '"><span>' + (type === "add" ? "+" : type === "remove" ? "−" : " ") + '</span>' + escapeHtml(line.text || "") + '</div>';
          last = index;
          shown += 1;
        }
        return '<div class="ibx-diffs">' + html + '</div>';
      }

      function ibxHelpView(item) {
        const payload = item.payload || {};
        const violations = Array.isArray(payload.violations) ? payload.violations : [];
        const codes = violations.map((violation) => String(violation.code || violation.rule || ""));
        const unclassified = codes.some((code) => /unclassified|primary|subject/.test(code));
        const problems = violations.map((violation) => String(violation.message || violation.code || violation.rule || "")).filter(Boolean);
        const id = escapeAttr(item.id);
        const draft = inboxHelpDraft[item.id] || (inboxHelpDraft[item.id] = { subject: "", text: "" });
        const ask = inboxCorrect["help:" + item.id];
        const subjects = (state.entities || []).filter((entity) => ["product", "project", "team", "domain"].includes(entity.kind))
          .sort((left, right) => (left.kind === "product" ? 0 : 1) - (right.kind === "product" ? 0 : 1) || String(left.label || left.id).localeCompare(String(right.label || right.id)));
        const date = ibxDate(item.createdAt, true);
        const captureId = payload.captureId;
        const status = ask?.sent ? '<span class="ibx-hint" role="status">✓ Sent to the agent: what it learns comes back here, quote by quote.</span>' : ask?.pending ? '<span class="ibx-hint" role="status">Sending…</span>' : '';
        return '<div class="ibx-d-head"><div><div class="ibx-meta"><span class="ibx-pill ibx-doc ibx-help-pill">Needs your help</span>' + (date ? '<span>' + escapeHtml(date) + '</span>' : '') + '</div><h2>' + escapeHtml(item.title || "") + '</h2></div></div>' +
          '<p class="ibx-why">' + (unclassified
            ? 'The agent read the document but could not tell which product or team it is about, so it stopped before proposing what it learned. Tell it the main subject: it then proposes what it learned here, quote by quote.'
            : 'The agent stopped while reading this document. Tell it how to continue: it then proposes what it learned here, quote by quote.') + '</p>' +
          (problems.length ? '<details class="ibx-details"><summary>What the agent reported</summary><ul>' + problems.map((problem) => '<li>' + escapeHtml(problem) + '</li>').join("") + '</ul></details>' : '') +
          (ask?.prompt ? '<div class="ibx-fix"><b class="ibx-fix-l">The chat could not be opened: copy this message into it.</b><textarea readonly rows="6" data-ibx-prompt="help:' + id + '">' + escapeHtml(ask.prompt) + '</textarea><div class="ibx-act"><button type="button" class="vp-button vp-button--small" data-ibx-copy="help:' + id + '">Copy</button></div></div>' :
          '<div class="ibx-fix">' + (unclassified ? '<label class="ibx-fix-l" for="ibxHelpSubject-' + id + '">It is mostly about</label><select id="ibxHelpSubject-' + id + '" data-vp-native class="ibx-select" data-ibx-help-subject="' + id + '"><option value="">Choose…</option>' +
            subjects.map((entity) => '<option value="' + escapeAttr(entity.kind + ":" + entity.id) + '"' + (draft.subject === entity.kind + ":" + entity.id ? ' selected' : '') + '>' + escapeHtml((entity.label || entity.id) + " · " + entity.kind) + '</option>').join("") + '</select>' : '') +
            '<label class="ibx-fix-l" for="ibxHelpText-' + id + '">' + (unclassified ? 'Anything else the agent should know?' : 'How should the agent continue?') + '</label><textarea id="ibxHelpText-' + id + '" rows="3" maxlength="2000" placeholder="' + (unclassified ? 'Optional' : 'For example: the second half is about another product, skip it.') + '" data-ibx-help-text="' + id + '">' + escapeHtml(draft.text) + '</textarea>' +
            '<div class="ibx-act"><button type="button" class="vp-button vp-button--small" data-ibx-help-send="' + id + '">Ask the agent to continue</button>' + status + '</div></div>') +
          '<div class="ibx-links">' + (captureId ? '<button type="button" class="ibx-linkish" data-ibx-notes="' + escapeAttr(inboxPick) + '">▤ Read the notes</button><span class="ibx-quiet">·</span>' : '') +
          '<button type="button" class="ibx-linkish" data-quick-reject="' + id + '">Not worth it: dismiss</button><span class="ibx-quiet">·</span><button type="button" class="ibx-linkish" data-inspect="' + id + '">Review in full ↗</button></div>';
      }

      // Decisions on what was learned.
      function ibxBusy(id, text) {
        const observation = ibxFindObs(id)?.observation;
        inboxObsBusy.set(id, { text, updatedAt: text === "Saving…" ? observation?.updatedAt : undefined });
        if (inboxCurrentObs === id) {
          const open = ibxObservations(ibxFindObs(id)?.detail).filter((candidate) => ibxOpen(candidate) && !inboxObsBusy.has(candidate.id));
          inboxCurrentObs = open[0]?.id;
        }
        window.setTimeout(() => { if (inboxObsBusy.get(id)?.text === text && inboxObsBusy.delete(id)) renderInbox(); }, 20000);
      }
      function ibxInvalid(selector, message) {
        const field = document.querySelector("#inbox " + selector);
        if (!field) return;
        field.focus();
        field.setCustomValidity(message);
        field.reportValidity();
        field.addEventListener("input", () => field.setCustomValidity(""), { once: true });
      }
      function ibxAccept(id) {
        const found = ibxFindObs(id);
        if (!found || !ibxOpen(found.observation) || inboxObsBusy.has(id)) return;
        const link = ibxLinkOverride(found.observation);
        ibxBusy(id, "Accepting…");
        delete inboxCorrect[id];
        vscode?.postMessage(link ? { type: "reviewObservation", id, decision: "accepted", link } : { type: "reviewObservation", id, decision: "accepted" });
        renderInbox();
      }
      function ibxRefuse(id) {
        const found = ibxFindObs(id);
        if (!found || !ibxOpen(found.observation) || inboxObsBusy.has(id)) return;
        ibxBusy(id, "Refusing…");
        delete inboxCorrect[id];
        vscode?.postMessage({ type: "reviewObservation", id, decision: "rejected", reason: "" });
        renderInbox();
      }
      function ibxAcceptRest(packageId) {
        const detail = (state.curationPackages || []).find((entry) => entry.package?.id === packageId);
        if (!detail) return;
        const open = ibxObservations(detail).filter((observation) => ibxOpen(observation) && !inboxObsBusy.has(observation.id));
        const changed = open.filter((observation) => ibxLinkOverride(observation));
        const plain = open.filter((observation) => !ibxLinkOverride(observation)).map((observation) => observation.id);
        changed.forEach((observation) => vscode?.postMessage({ type: "reviewObservation", id: observation.id, decision: "accepted", link: ibxLinkOverride(observation) }));
        if (plain.length) vscode?.postMessage({ type: "reviewCurationPackage", id: packageId, acceptObservationIds: plain });
        open.forEach((observation) => { ibxBusy(observation.id, "Accepting…"); delete inboxCorrect[observation.id]; });
        renderInbox();
      }
      function ibxToggleCorrect(id) {
        if (inboxCorrect[id] && !inboxCorrect[id].sent) delete inboxCorrect[id];
        else inboxCorrect[id] = { mode: ibxLinkOf(ibxFindObs(id)?.observation) ? "self" : "agent", remember: true };
        renderInbox();
        document.querySelector('#inbox [data-ibx-fix-text="' + id + '"], #inbox [data-ibx-edit-title="' + id + '"], #inbox [data-ibx-link-source="' + id + '"]')?.focus();
      }
      function ibxAskAgent(key, text) {
        const requestId = "ibx-" + (++inboxAskSeq);
        inboxAsks[requestId] = key;
        inboxCorrect[key] = { ...(inboxCorrect[key] || {}), pending: true, lastPrompt: text, prompt: undefined, sent: false };
        vscode?.postMessage({ type: "askAgentText", requestId, text });
        // Without an answer from the host, the message is shown to copy.
        window.setTimeout(() => { const fix = inboxCorrect[key]; if (fix?.pending) { fix.pending = false; fix.prompt = text; renderInbox(); } }, 10000);
        renderInbox();
      }
      function ibxSendCorrection(id) {
        const found = ibxFindObs(id), fix = inboxCorrect[id];
        if (!found || !fix) return;
        const text = String(fix.text || "").trim();
        if (!text) { ibxInvalid('[data-ibx-fix-text="' + id + '"]', "Write what is wrong and how it should be."); return; }
        const observation = found.observation, record = found.detail.package || {};
        const prompt = [
          "In the OneAgent Inbox, correct one piece of information you learned from “" + (record.title || found.detail.capture?.title || "the document") + "” (observation " + id + ").",
          "It says: “" + (observation.title || "") + "”",
          observation.excerpt ? "Quote: “" + observation.excerpt + "”" : "",
          "What is wrong, and how it should be: " + text,
          "Read the document again, then rewrite it with review_observation, decision edit (title, body, kind or entity). Leave it proposed: I decide in the Inbox.",
          fix.remember === false ? "" : "Then keep this as a rule for the next documents: save a note titled “Curation rule: …” (the rule in a few words) under oneagent:oneagent, and follow it whenever you curate."
        ].filter(Boolean).join("\\n");
        inboxCorrect[id].remember = fix.remember !== false;
        ibxAskAgent(id, prompt);
      }
      function ibxSaveEdit(id, accept) {
        const found = ibxFindObs(id);
        if (!found) return;
        const link = ibxLinkOf(found.observation);
        if (link) {
          const edit = inboxLinkEdits[id] || (inboxLinkEdits[id] = {});
          for (const [end, field, attr] of [["source", "sourceText", "data-ibx-link-source"], ["target", "targetText", "data-ibx-link-target"]]) {
            if (edit[field] === undefined) continue;
            const ref = ibxResolveEntity(edit[field]);
            if (!ref) { ibxInvalid('[' + attr + '="' + id + '"]', "Pick an entity from the list."); return; }
            edit[end] = ref;
          }
          ibxAccept(id);
          return;
        }
        const edit = ibxEdit(id);
        const title = String(edit.title || "").trim();
        if (!title) { ibxInvalid('[data-ibx-edit-title="' + id + '"]', "Write what it says."); return; }
        const entity = ibxResolveEntity(edit.entityText);
        if (entity === undefined) { ibxInvalid('[data-ibx-edit-entity="' + id + '"]', "Pick an entity from the list, or leave it empty."); return; }
        ibxBusy(id, accept ? "Accepting…" : "Saving…");
        delete inboxCorrect[id];
        delete inboxEdits[id];
        // The details hold the statement: left empty, the statement itself stands for them.
        vscode?.postMessage({ type: "editObservation", id, kind: edit.kind, title, body: String(edit.body || "").trim() || title, subjectEntity: entity, reason: "Corrected in the Inbox", ...(accept ? { accept: true } : {}) });
        renderInbox();
      }
      function ibxSendHelp(id) {
        const item = (state.inbox || []).find((entry) => entry.id === id);
        const draft = inboxHelpDraft[id] || {};
        if (!item) return;
        const unclassified = (Array.isArray(item.payload?.violations) ? item.payload.violations : []).some((violation) => /unclassified|primary|subject/.test(String(violation.code || violation.rule || "")));
        if (unclassified && !draft.subject && !String(draft.text || "").trim()) { ibxInvalid('[data-ibx-help-subject="' + id + '"]', "Choose what the document is mostly about."); return; }
        if (!unclassified && !String(draft.text || "").trim()) { ibxInvalid('[data-ibx-help-text="' + id + '"]', "Tell the agent how to continue."); return; }
        const problems = (Array.isArray(item.payload?.violations) ? item.payload.violations : []).map((violation) => String(violation.message || violation.code || violation.rule || "")).filter(Boolean);
        const captureId = item.payload?.captureId;
        ibxAskAgent("help:" + id, [
          "In the OneAgent Inbox, the curation of “" + (inboxCaptureLabel(item) || item.title) + "” stopped" + (problems.length ? ": " + problems.join("; ") : "") + ".",
          draft.subject ? "It is mostly about " + ibxEntityName(draft.subject) + " (" + draft.subject + "): classify the capture" + (captureId ? " " + captureId : "") + " under it." : "",
          String(draft.text || "").trim(),
          "Then curate it again and propose what you learn with propose_observation: I decide in the Inbox."
        ].filter(Boolean).join("\\n"));
      }

      // Collect: where a collected document comes from, and the panel that asks the agent for what is new.
      function ibxOriginOf(capture) {
        if (!capture) return undefined;
        if (capture.origin) return capture.origin;
        const known = (state.captures || []).find((candidate) => candidate.id === capture.id);
        return known ? known.origin : undefined;
      }
      function ibxNewSubjects(captureId) {
        if (!captureId) return [];
        return (state.inbox || []).filter((item) => item.status === "pending" && item.payload?.proposalKind === "work_item" && item.payload?.proposal?.captureId === captureId);
      }
      function ibxIsoDay(date) { return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0"); }
      function ibxDaysAgo(days) { return ibxIsoDay(new Date(Date.now() - days * 864e5)); }
      function ibxCollectState(subject) { return ((state.collections && state.collections.subjects) || {})[subject] || { lastAt: {}, runs: [] }; }
      function ibxCollectSubject(collect) { return collect.about === "my_work" ? "my_work" : collect.target || ""; }
      function ibxCollectLast(subject) { return Object.values(ibxCollectState(subject).lastAt || {}).filter(Boolean).sort().pop(); }
      function ibxCollectReset(collect) {
        const subject = ibxCollectSubject(collect), saved = ibxCollectState(subject);
        const searched = Object.keys(saved.lastAt || {}).filter((key) => saved.lastAt[key]);
        collect.since = searched.length ? "last" : "7";
        collect.sources = { meetings: true, mail: true, chat: true, drive: false };
        if (searched.length) IBX_COL_SOURCES.forEach(([id]) => { collect.sources[id] = searched.includes(id); });
        collect.lookFor = saved.lookFor || "";
        collect.text = undefined;
        collect.error = "";
      }
      function ibxCollectOpen() {
        const collect = { about: "my_work", target: "", date: ibxDaysAgo(7), message: false };
        ibxCollectReset(collect);
        return collect;
      }
      function ibxCollectStarts(collect) {
        const saved = ibxCollectState(ibxCollectSubject(collect)), mine = collect.about === "my_work";
        return IBX_COL_SOURCES.filter(([id]) => collect.sources[id]).map(([id, , , , long, short]) => {
          const last = saved.lastAt && saved.lastAt[id];
          const start = collect.since === "last" ? (last ? last.slice(0, 10) : ibxDaysAgo(mine ? 7 : 30)) : collect.since === "7" ? ibxDaysAgo(7) : collect.since === "30" ? ibxDaysAgo(30) : collect.date;
          return { id, label: mine ? long : short, start, never: collect.since === "last" && !last };
        });
      }
      function ibxCollectMessage(collect) {
        const subject = ibxCollectSubject(collect), byStart = new Map();
        for (const entry of ibxCollectStarts(collect)) {
          const key = entry.start + (entry.never ? " (never searched before)" : "");
          if (!byStart.has(key)) byStart.set(key, []);
          byStart.get(key).push(entry.label);
        }
        const when = [...byStart.entries()].map(([start, names]) => names.join(", ") + " after " + start).join("; ");
        const look = collect.lookFor.trim() ? "Look for: " + collect.lookFor.trim() + "\\n" : "";
        if (subject === "my_work") {
          return "Collect what’s new for my work in OneAgent (my_work).\\nSearch " + when + ".\\n" + look +
            "Follow the OneAgent Collect rules: start with oneagent_collect_status for my_work, search only after these dates, narrow by yourself without a subject (mail written to me, without lists, newsletters or notifications; chat direct messages and mentions), read titles first and open only what concerns my work, keep every document that brings something new and nothing else, and before importing anything show me two groups, possible new subjects and what adds to the items I follow (with the item), then what you left out by reason. Then import, analyse and record the collection.";
        }
        const what = subject.startsWith("product:") ? "the product" : "the work item";
        return "Collect evidence for " + what + " “" + ibxEntityName(subject) + "” (" + subject + ") in OneAgent.\\nSearch " + when + ".\\n" + look +
          "Follow the OneAgent Collect rules: start with oneagent_collect_status for " + subject + ", search only after these dates and with the people, spaces and words given, read titles first and open only what looks related, keep every document that brings something new about it and nothing else, and show me what you would import (with why) and what you left out (by reason) before importing anything. Then import, analyse and record the collection.";
      }
      function ibxCollectPanel() {
        const collect = inboxCollect, subject = ibxCollectSubject(collect), mine = collect.about === "my_work";
        const saved = subject ? ibxCollectState(subject) : { lastAt: {}, runs: [] }, last = subject ? ibxCollectLast(subject) : undefined;
        const chip = (attrs, pressed, inner) => '<button type="button" class="vp-chip vp-chip--small pm-col-chip" aria-pressed="' + (pressed ? "true" : "false") + '" ' + attrs + '>' + inner + '</button>';
        const byLabel = (left, right) => String(left.label || left.id).localeCompare(String(right.label || right.id));
        const entities = state.entities || [];
        const products = entities.filter((entity) => entity.kind === "product" && entity.status !== "archived").sort(byLabel);
        const items = entities.filter((entity) => IBX_WORK_KINDS.includes(entity.kind) && entity.status !== "archived" && entity.metadata?.pm?.state !== "closed").sort(byLabel);
        const followed = items.filter((entity) => entity.metadata?.pm?.tracked !== false);
        const mineProducts = products.filter((entity) => entity.focusLevel === "primary" || entity.focusLevel === "supporting").map((entity) => entity.label || entity.id);
        const options = collect.about === "product" ? products : collect.about === "item" ? items : [];
        const target = mine ? '' : '<select class="vp-select pm-col-target" data-vp-native data-ibx-col-target aria-label="' + (collect.about === "product" ? "Product" : "Work item") + '"><option value="">' + (collect.about === "product" ? "Choose a product…" : "Choose a work item…") + '</option>' +
          options.map((entity) => { const ref = entity.kind + ":" + entity.id; return '<option value="' + escapeAttr(ref) + '"' + (collect.target === ref ? ' selected' : '') + '>' + escapeHtml(entity.label || entity.id) + '</option>'; }).join("") + '</select>';
        const aboutNote = mine ? 'My work: ' + (mineProducts.length ? mineProducts.slice(0, 4).join(" and ") + ', ' : '') + 'the ' + followed.length + ' item' + (followed.length === 1 ? '' : 's') + ' you follow and the people you work with.'
          : 'From a work item, you can also use Collect evidence on its page.';
        const sinceOptions = (last ? [["last", "Last collection · " + ibxDate(last)]] : []).concat([["7", "7 days"], ["30", "30 days"], ["date", "Pick a date"]]);
        const sinceNote = collect.since === "last" ? "Only what arrived after the last collection is searched." : collect.since === "date" ? "From the date you pick." : "Documents already imported are skipped.";
        const sources = IBX_COL_SOURCES.map(([id, text, glyph, scope]) => {
          const lastAt = saved.lastAt && saved.lastAt[id];
          const sub = mine ? (scope ? " · " + scope : "") : collect.since === "last" && collect.sources[id] ? (lastAt ? " · since " + ibxDate(lastAt) : " · new: 30 days") : "";
          return chip('data-ibx-col-src="' + id + '"', collect.sources[id], '<span class="pm-col-src pm-col-' + id + '">' + (IBX_ICONS[glyph] || "") + '</span>' + escapeHtml(text) + (sub ? '<span class="pm-col-since">' + escapeHtml(sub) + '</span>' : ''));
        }).join("");
        const chosen = IBX_COL_SOURCES.filter(([id]) => collect.sources[id]);
        const ready = chosen.length && (mine || collect.target);
        const starts = ready ? ibxCollectStarts(collect).map((entry) => Date.parse(entry.start)).filter((time) => !Number.isNaN(time)) : [];
        const span = starts.length ? Math.max(1, Math.ceil((Date.now() - Math.min(...starts)) / 864e5)) : 0;
        const text = ready ? (collect.text ?? ibxCollectMessage(collect)) : "";
        return '<div class="pm-col ibx-col" data-ibx-col-panel>' +
          '<div class="pm-col-h"><div><b>' + (IBX_ICONS.sparkles || "✦") + ' Collect what’s new</b><p class="pm-caption">The agent looks through your tools since the last collection, keeps what concerns your work and sorts it: evidence for an item you already follow, or a possible new subject. You see its list in the chat before anything is imported.</p></div>' +
          '<button type="button" class="vp-icon-button vp-icon-button--small vp-icon-button--tertiary pm-col-x" data-ibx-collect aria-label="Close">×</button></div>' +
          '<div class="pm-col-f"><span class="pm-col-lab">About</span><div class="pm-col-opts"><div class="pm-col-chips">' +
          [["my_work", "My work"], ["product", "A product…"], ["item", "A work item…"]].map(([id, label]) => chip('data-ibx-col-about="' + id + '"', collect.about === id, escapeHtml(label))).join("") + target + '</div>' +
          '<span class="pm-caption">' + escapeHtml(aboutNote) + '</span></div></div>' +
          '<div class="pm-col-f"><span class="pm-col-lab">Since</span><div class="pm-col-opts"><div class="pm-col-chips">' +
          sinceOptions.map(([id, label]) => chip('data-ibx-col-since="' + id + '"', collect.since === id, escapeHtml(label))).join("") +
          (collect.since === "date" ? '<input type="date" class="vp-input pm-col-date" data-vp-native data-ibx-col-date value="' + escapeAttr(collect.date) + '" max="' + escapeAttr(ibxIsoDay(new Date())) + '" aria-label="Search from">' : '') + '</div>' +
          '<span class="pm-caption">' + escapeHtml(sinceNote) + '</span></div></div>' +
          '<div class="pm-col-f"><span class="pm-col-lab">Search in</span><div class="pm-col-opts"><div class="pm-col-chips">' + sources + '</div>' +
          '<span class="pm-caption">' + escapeHtml(mine ? "Without a subject, the agent narrows by itself: mail written to you (no lists, no notifications), chats where you are addressed. Name a space or a list below to add it." : "Each source keeps its own date.") + '</span></div></div>' +
          '<div class="pm-col-f"><span class="pm-col-lab">Look for</span><div class="pm-col-opts"><textarea class="vp-textarea pm-col-look" data-vp-native data-ibx-col-look rows="2" maxlength="2000" aria-label="What to look for" placeholder="' + escapeAttr(mine ? "Optional. For example: also the OneFF squad space; skip the all-hands and the newsletters." : "Optional. For example: mails with Julien and Tom; the chat space of the E2E tests (paste its link).") + '">' + escapeHtml(collect.lookFor) + '</textarea>' +
          '<span class="pm-caption">People, a chat space or a mail thread link, words: the agent searches with them first.' + (saved.lookFor ? ' Kept from the last collection.' : '') + '</span></div></div>' +
          (collect.message && ready ? '<div class="pm-col-msg"><span class="pm-caption">The message sent to the agent. You can change it before sending.</span><textarea class="vp-textarea pm-col-text" data-vp-native data-ibx-col-text rows="7" maxlength="8000" aria-label="Message to the agent">' + escapeHtml(text) + '</textarea></div>' : '') +
          (collect.error ? '<p class="pm-error" role="alert">' + escapeHtml(collect.error) + '</p>' : '') +
          '<div class="pm-col-foot"><button type="button" class="vp-button vp-button--small" data-ibx-col-send' + (ready && !collect.busy ? '' : ' disabled') + '>' + (collect.busy ? 'Sending…' : 'Send to the agent') + '</button>' +
          '<button type="button" class="vp-button vp-button--small vp-button--tertiary" data-ibx-col-msg' + (ready ? '' : ' disabled') + '>' + (collect.message ? 'Hide the message' : 'See the message') + '</button>' +
          '<span class="pm-caption pm-push pm-col-budget">' + escapeHtml(!chosen.length ? "Choose at least one source" : !ready ? "Choose what to collect for" : span + " day" + (span > 1 ? "s" : "") + " · " + chosen.length + " source" + (chosen.length > 1 ? "s" : "")) + '</span></div></div>';
      }
      function ibxCollectRunning() {
        const subjects = (state.collections && state.collections.subjects) || {};
        return Object.entries(subjects).filter(([, saved]) => saved.pending && Date.now() - Date.parse(saved.pending.at) < IBX_COLLECT_STALE_MS).map(([subject, saved]) => {
          const time = new Date(saved.pending.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
          return '<div class="pm-col-run"><span class="pm-col-pulse" aria-hidden="true"></span><div><b>' + escapeHtml(subject === "my_work" ? "Collecting what’s new" : "Collecting for " + ibxEntityName(subject)) + ' · follow it in the chat</b>' +
            '<span class="pm-caption">Sent at ' + escapeHtml(time) + '. The date moves only when the agent has finished.</span></div>' +
            '<button type="button" class="vp-button vp-button--small vp-button--tertiary" data-ibx-collect-cancel="' + escapeAttr(subject) + '">Cancel</button></div>';
        }).join("");
      }
      function ibxCollectSend() {
        const collect = inboxCollect;
        if (!collect || collect.busy) return;
        const subject = ibxCollectSubject(collect);
        const sources = IBX_COL_SOURCES.filter(([id]) => collect.sources[id]).map(([id]) => id);
        if (!subject || !sources.length) return;
        const requestId = "collect-" + (++inboxCollectSeq);
        inboxCollectAsks[requestId] = subject;
        collect.busy = true; collect.error = "";
        vscode?.postMessage({ type: "collectAsk", requestId, input: { subject, lookFor: collect.lookFor, sources, text: collect.text ?? ibxCollectMessage(collect) } });
        renderInbox();
      }

      function bindInbox(root) {
        if (root.dataset.ibxBound) return;
        root.dataset.ibxBound = "1";
        root.addEventListener("click", (event) => {
          const card = event.target.closest("[data-ibx-obs]");
          if (card && card.dataset.ibxObs !== inboxCurrentObs) {
            inboxCurrentObs = card.dataset.ibxObs;
            root.querySelectorAll("[data-ibx-obs]").forEach((other) => other.classList.toggle("cur", other === card));
          }
          const mark = event.target.closest("[data-ibx-mark]");
          if (mark) {
            inboxNotesFor = undefined;
            inboxCurrentObs = mark.dataset.ibxMark;
            renderInbox();
            root.querySelector('[data-ibx-obs="' + mark.dataset.ibxMark + '"], [data-ibx-done="' + mark.dataset.ibxMark + '"]')?.scrollIntoView?.({ block: "center" });
            return;
          }
          const button = event.target.closest("button");
          if (!button || !root.contains(button)) {
            const history = event.target.closest("[data-inbox-card]");
            if (history) inspectInboxItem(history.dataset.inboxCard);
            return;
          }
          const data = button.dataset;
          if (data.ibxTab) { inboxTab = data.ibxTab; inboxPick = undefined; renderInbox(); return; }
          if (data.ibxEnglish !== undefined) {
            ibxAskAgent("english", "Put in English what the OneAgent Inbox still shows in French (" + Number(state.inboxFrench?.count || 0) + " entries): oneagent_put_in_english, action list, then apply, batch by batch until remaining is 0. " +
              "Translate only: same meaning, nothing added, removed or summarised; keep the names, and what someone said stays as said. Do not accept, refuse or move anything. Then tell me in one line how many you changed and what is left, with the reason.");
            return;
          }
          if (data.ibxEnglishHide !== undefined) {
            try { localStorage.setItem("oneagent.inboxFrenchHidden", String(state.inboxFrench?.count || 0)); } catch { /* only remembered when possible */ }
            delete inboxCorrect["english"];
            renderInbox();
            return;
          }
          if (data.ibxFopen !== undefined) {
            inboxFilterOpen = !inboxFilterOpen;
            renderInbox();
            // The products of an item you have come with the work list.
            if (inboxFilterOpen) productPage.loadWorkOnce(() => { if (activeCockpitView === "inbox") renderInbox(); });
            return;
          }
          if (data.ibxFclear !== undefined) { const open = inboxFilterOpen && Boolean(button.closest("[data-ibx-fmenu]")); if (open) IBX_FILTERS.forEach(([group]) => { inboxFilters[group] = []; }); else ibxFindReset(); renderInbox(); return; }
          if (data.ibxFremove) { const at = data.ibxFremove.indexOf("|"), group = data.ibxFremove.slice(0, at); inboxFilters[group] = inboxFilters[group].filter((value) => value !== data.ibxFremove.slice(at + 1)); renderInbox(); return; }
          if (data.ibxView) {
            inboxMode = data.ibxView === "documents" ? "documents" : "decide";
            try { localStorage.setItem("oneagent.inboxMode", inboxMode); } catch { /* the mode is only remembered when possible */ }
            inboxPick = undefined; inboxPickExplicit = false; inboxNotesFor = undefined; inboxReadAgain = undefined;
            renderInbox();
            return;
          }
          if (data.ibxDoc) {
            if (inboxPick !== "doc:" + data.ibxDoc) { inboxNotesFor = undefined; inboxCurrentObs = undefined; if (inboxReadAgain && inboxReadAgain.ids.length === 1) inboxReadAgain = undefined; }
            if (inboxReadAgain && inboxReadAgain.ids.length > 1) inboxReadAgain = undefined;
            inboxPick = "doc:" + data.ibxDoc; inboxPickExplicit = true;
            renderInbox();
            return;
          }
          if (data.ibxDocFilter) { inboxDocFilter = data.ibxDocFilter; inboxPick = undefined; renderInbox(); return; }
          if (data.ibxDocSelect !== undefined) { inboxDocSelecting = !inboxDocSelecting; if (!inboxDocSelecting) { inboxDocSelected.clear(); if (inboxReadAgain && inboxReadAgain.ids.length > 1) inboxReadAgain = undefined; } renderInbox(); return; }
          if (data.ibxDocAll !== undefined) {
            const shown = ibxDocShown(), all = shown.length && shown.every((doc) => inboxDocSelected.has(doc.id));
            shown.forEach((doc) => all ? inboxDocSelected.delete(doc.id) : inboxDocSelected.add(doc.id));
            renderInbox();
            return;
          }
          if (data.ibxRereadSel !== undefined) { if (inboxDocSelected.size) { inboxReadAgain = { ids: [...inboxDocSelected], instruction: inboxReadAgain?.instruction || "" }; inboxPickExplicit = true; renderInbox(); root.querySelector("[data-ibx-ra-text]")?.focus(); } return; }
          if (data.ibxReread) {
            const doc = ibxDocsAll().find((entry) => entry.id === data.ibxReread);
            const read = doc && ((doc.readings || []).some((reading) => reading.status === "done") || doc.curationStatus === "curated");
            // A document never read is simply read; one already read asks what to do differently.
            if (!read) { inboxReadAgain = { ids: [data.ibxReread], instruction: "" }; ibxReadAgainSend(); return; }
            inboxReadAgain = { ids: [data.ibxReread], instruction: "" };
            renderInbox();
            root.querySelector("[data-ibx-ra-text]")?.focus();
            return;
          }
          if (data.ibxRaSend !== undefined) { ibxReadAgainSend(); return; }
          if (data.ibxRaCancel !== undefined) { inboxReadAgain = undefined; renderInbox(); return; }
          if (data.ibxDocArchive) { vscode?.postMessage({ type: "archiveDocument", id: data.ibxDocArchive }); return; }
          if (data.ibxDocRestore) { vscode?.postMessage({ type: "restoreDocument", id: data.ibxDocRestore }); return; }
          if (data.ibxDocDelete) { vscode?.postMessage({ type: "deleteCapture", id: data.ibxDocDelete, title: data.ibxDocTitle }); return; }
          if (data.ibxDocGraph) {
            const filterInput = document.querySelector("#filter");
            if (filterInput) filterInput.value = data.ibxDocGraph.split(":").slice(1).join(":");
            setActiveView("map");
            renderGraph();
            return;
          }
          if (data.ibxCollect !== undefined) { inboxCollect = inboxCollect ? undefined : ibxCollectOpen(); inboxCollectNotice = ""; renderInbox(); return; }
          if (data.ibxColAbout && inboxCollect) { inboxCollect.about = data.ibxColAbout; inboxCollect.target = ""; ibxCollectReset(inboxCollect); renderInbox(); return; }
          if (data.ibxColSince && inboxCollect) { inboxCollect.since = data.ibxColSince; inboxCollect.text = undefined; renderInbox(); return; }
          if (data.ibxColSrc && inboxCollect) { inboxCollect.sources[data.ibxColSrc] = !inboxCollect.sources[data.ibxColSrc]; inboxCollect.text = undefined; renderInbox(); return; }
          if (data.ibxColMsg !== undefined && inboxCollect) { inboxCollect.message = !inboxCollect.message; renderInbox(); return; }
          if (data.ibxColSend !== undefined) { ibxCollectSend(); return; }
          if (data.ibxCollectCancel) { const requestId = "collect-" + (++inboxCollectSeq); inboxCollectAsks[requestId] = data.ibxCollectCancel; vscode?.postMessage({ type: "collectAsk", requestId, input: { subject: data.ibxCollectCancel, clear: true } }); return; }
          if (data.ibxExternal) { vscode?.postMessage({ type: "openExternal", url: data.ibxExternal }); return; }
          if (data.ibxHow) { ibxSetHowHidden(data.ibxHow === "hide"); renderInbox(); return; }
          if (data.ibxPick) {
            if (inboxPick !== data.ibxPick) { inboxNotesFor = undefined; inboxCurrentObs = undefined; }
            inboxPick = data.ibxPick;
            inboxPickExplicit = true;
            renderInbox();
            return;
          }
          if (data.ibxBack !== undefined) { inboxPickExplicit = false; if (inboxReadAgain && inboxReadAgain.ids.length > 1) inboxReadAgain = undefined; renderInbox(); return; }
          if (data.ibxSheet !== undefined) { setActiveView("product"); productPage.openSheet(data.ibxSheet); return; }
          if (data.ibxFact) {
            const id = data.ibxFact, key = data.key, item = findInboxItem(id), known = ibxKnownFacts(item?.payload?.proposal || {})[key], edits = { ...((inboxWorkEdits[id] || {}).facts || {}) };
            if (ibxFactsOf(item)[key]) { if (known) edits[key] = false; else delete edits[key]; }
            else if (known) delete edits[key]; else edits[key] = key === "bug" ? true : key === "waitingOn" ? { who: [] } : [];
            ibxWorkEdit(id, { facts: edits }); renderInbox(); return;
          }
          if (data.ibxSteps) { ibxWorkEdit(data.ibxSteps, { stepsOpen: !(inboxWorkEdits[data.ibxSteps] || {}).stepsOpen }); renderInbox(); return; }
          if (data.ibxStep) {
            const steps = ibxStepsOf(findInboxItem(data.ibxStep)), next = steps.includes(data.key) ? steps.filter((key) => key !== data.key) : [...steps, data.key];
            // An item always keeps one step.
            if (next.length) ibxWorkEdit(data.ibxStep, { steps: IBX_STEPS.map(([key]) => key).filter((key) => next.includes(key)) });
            renderInbox(); return;
          }
          if (data.ibxAlready !== undefined) { inboxPointing = data.ibxAlready ? { id: data.ibxAlready, query: "" } : undefined; renderInbox(); if (inboxPointing) root.querySelector("[data-ibx-already-q]")?.focus?.(); return; }
          if (data.ibxInto) { ibxPoint(data.ibxInto, data.ref); return; }
          if (data.ibxAll) { ibxAcceptAll(ibxLines().filter((line) => line.group === data.ibxAll && ibxMatches(line) && !line.item?.sameSubject).map((line) => line.item)); return; }
          if (data.ibxCtx) { if (inboxCtxOpen.has(data.ibxCtx)) inboxCtxOpen.delete(data.ibxCtx); else inboxCtxOpen.add(data.ibxCtx); renderInbox(); return; }
          if (data.ibxAsnew) { ibxPoint(data.ibxAsnew, ""); return; }
          if (data.ibxOpenItem) { setActiveView("product"); productPage.open(data.ibxOpenItem); return; }
          if (data.ibxAuto !== undefined) { inboxAutoOpen = !inboxAutoOpen; renderInbox(); return; }
          if (data.ibxAutoClear !== undefined) { ibxGroups().auto.forEach((item) => quickInboxDecision("acceptInbox", item.id)); return; }
          if (data.ibxNotes) { inboxNotesFor = data.ibxNotes; renderInbox(); if (data.ibxAt) root.querySelector('[data-ibx-mark="' + data.ibxAt + '"]')?.scrollIntoView?.({ block: "center" }); return; }
          if (data.ibxNotesClose !== undefined) { inboxNotesFor = undefined; renderInbox(); return; }
          if (data.ibxOpenFile) { vscode?.postMessage({ type: "openFile", path: data.ibxOpenFile }); return; }
          if (data.ibxAccept) { ibxAccept(data.ibxAccept); return; }
          if (data.ibxRefuse) { ibxRefuse(data.ibxRefuse); return; }
          if (data.ibxAcceptRest) { ibxAcceptRest(data.ibxAcceptRest); return; }
          if (data.ibxUse && data.ibxPkg) { ibxToggleUse(data.ibxPkg, data.ibxUse); return; }
          if (data.ibxUsePick && inboxUse) { inboxUse.entityText = ibxEntityText(data.ibxUsePick); renderInbox(); return; }
          if (data.ibxUseClose !== undefined) { if (inboxUse) delete inboxCorrect["use:" + inboxUse.pkg + ":" + inboxUse.kind]; inboxUse = undefined; renderInbox(); return; }
          if (data.ibxUseSend !== undefined) { ibxUseSend(); return; }
          if (data.ibxDoneHistory) { inboxDoneOpen[data.ibxDoneHistory] = inboxDoneOpen[data.ibxDoneHistory] === "history" ? undefined : "history"; renderInbox(); return; }
          if (data.ibxDoneFix) {
            const id = data.ibxDoneFix, opening = inboxDoneOpen[id] !== "fix";
            inboxDoneOpen[id] = opening ? "fix" : undefined;
            delete inboxEdits[id];
            renderInbox();
            if (opening) document.querySelector('#inbox [data-ibx-edit-title="' + id + '"]')?.focus();
            return;
          }
          if (data.ibxDoneSave) { ibxSaveCorrection(data.ibxDoneSave); return; }
          if (data.ibxRel) {
            const decision = data.ibxRel === "rejected" ? "rejected" : "accepted";
            button.disabled = true;
            button.textContent = "Saving…";
            vscode?.postMessage({ type: "reviewObservationEvidence", sourceObservationId: data.ibxRelFrom, targetObservationId: data.ibxRelTo, relationType: data.ibxRelType, decision,
              reason: decision === "rejected" ? (data.ibxRelType === "contradicts" ? "No conflict, decided in the Inbox." : "Not the same fact, decided in the Inbox.") : "" });
            return;
          }
          if (data.ibxCorrect) { ibxToggleCorrect(data.ibxCorrect); return; }
          if (data.ibxMode && data.ibxFor) { inboxCorrect[data.ibxFor] = { ...(inboxCorrect[data.ibxFor] || {}), mode: data.ibxMode }; renderInbox(); return; }
          if (data.ibxCancel) { delete inboxCorrect[data.ibxCancel]; delete inboxEdits[data.ibxCancel]; delete inboxLinkEdits[data.ibxCancel]; renderInbox(); return; }
          if (data.ibxSend) { ibxSendCorrection(data.ibxSend); return; }
          if (data.ibxSave) { ibxSaveEdit(data.ibxSave, false); return; }
          if (data.ibxSaveAccept) { ibxSaveEdit(data.ibxSaveAccept, true); return; }
          if (data.ibxSwap) {
            const observation = ibxFindObs(data.ibxSwap)?.observation, link = ibxLinkOf(observation);
            if (link) { inboxLinkEdits[data.ibxSwap] = { ...(inboxLinkEdits[data.ibxSwap] || {}), source: link.target, target: link.source, sourceText: undefined, targetText: undefined }; renderInbox(); }
            return;
          }
          if (data.ibxCopy) {
            const field = root.querySelector('[data-ibx-prompt="' + data.ibxCopy + '"]');
            if (field) { field.select(); try { navigator.clipboard?.writeText(field.value); } catch { document.execCommand?.("copy"); } button.textContent = "Copied"; }
            return;
          }
          if (data.ibxHelpSend) { ibxSendHelp(data.ibxHelpSend); return; }
          if (data.inspect) { inspectInboxItem(data.inspect); return; }
          if (data.quickAccept) { quickInboxDecision("acceptInbox", data.quickAccept); return; }
          if (data.quickReject) { quickInboxDecision("rejectInbox", data.quickReject); return; }
        });
        root.addEventListener("input", (event) => {
          const data = event.target.dataset || {}, value = event.target.value;
          if (data.ibxDocQ !== undefined) { inboxDocQuery = value; renderInbox(); return; }
          if (data.ibxQ !== undefined) { inboxQuery = value; renderInbox(); return; }
          if (data.ibxRaText !== undefined && inboxReadAgain) inboxReadAgain.instruction = value;
          if (data.ibxUseEntity !== undefined && inboxUse) inboxUse.entityText = value;
          if (data.ibxUseText !== undefined && inboxUse) inboxUse.text = value;
          if (data.ibxFixText) inboxCorrect[data.ibxFixText] = { ...(inboxCorrect[data.ibxFixText] || { mode: "agent" }), text: value };
          if (data.ibxEditTitle) ibxEdit(data.ibxEditTitle).title = value;
          if (data.ibxWlabel) {
            const line = String(value).replace(/[\\r\\n]+/g, " ");
            if (line !== value) event.target.value = line;
            ibxWorkEdit(data.ibxWlabel, { label: line });
          }
          if (data.ibxFwho) {
            const at = data.ibxFwho.lastIndexOf(":"), id = data.ibxFwho.slice(0, at), key = data.ibxFwho.slice(at + 1), who = String(value).split(",").map((name) => name.trim()).filter(Boolean);
            ibxWorkEdit(id, { facts: { ...((inboxWorkEdits[id] || {}).facts || {}), [key]: key === "waitingOn" ? { who } : who } });
          }
          if (data.ibxAlreadyQ && inboxPointing) { inboxPointing.query = value; renderInbox(); return; }
          if (data.ibxEditBody) ibxEdit(data.ibxEditBody).body = value;
          if (data.ibxEditEntity) ibxEdit(data.ibxEditEntity).entityText = value;
          if (data.ibxLinkSource) inboxLinkEdits[data.ibxLinkSource] = { ...(inboxLinkEdits[data.ibxLinkSource] || {}), sourceText: value };
          if (data.ibxLinkTarget) inboxLinkEdits[data.ibxLinkTarget] = { ...(inboxLinkEdits[data.ibxLinkTarget] || {}), targetText: value };
          if (data.ibxHelpText) (inboxHelpDraft[data.ibxHelpText] || (inboxHelpDraft[data.ibxHelpText] = {})).text = value;
          if (data.ibxColLook !== undefined && inboxCollect) {
            inboxCollect.lookFor = value; inboxCollect.text = undefined;
            const message = root.querySelector("[data-ibx-col-text]");
            if (message) message.value = ibxCollectMessage(inboxCollect);
          }
          if (data.ibxColText !== undefined && inboxCollect) inboxCollect.text = value;
        });
        root.addEventListener("change", (event) => {
          const data = event.target.dataset || {}, value = event.target.value;
          if (data.ibxDocCheck) { if (event.target.checked) inboxDocSelected.add(data.ibxDocCheck); else inboxDocSelected.delete(data.ibxDocCheck); renderInbox(); return; }
          if (data.ibxF) {
            const at = data.ibxF.indexOf("|"), group = data.ibxF.slice(0, at), key = data.ibxF.slice(at + 1);
            inboxFilters[group] = event.target.checked ? [...inboxFilters[group], key] : inboxFilters[group].filter((other) => other !== key);
            renderInbox();
            return;
          }
          if (data.ibxSort !== undefined) {
            inboxSort = value; inboxPick = undefined;
            try { localStorage.setItem("oneagent.inboxSort", inboxSort); } catch { /* the order is only remembered when possible */ }
            renderInbox();
            return;
          }
          if (data.ibxDocBefore !== undefined) { inboxDocBefore = value; inboxPick = undefined; renderInbox(); return; }
          if (data.ibxFixRemember && inboxCorrect[data.ibxFixRemember]) inboxCorrect[data.ibxFixRemember].remember = event.target.checked;
          if (data.ibxEditKind) ibxEdit(data.ibxEditKind).kind = value;
          if (data.ibxFwho) renderInbox();
          if (data.ibxSol) {
            const edit = inboxWorkEdits[data.ibxSol] || {}, off = new Set(edit.solutionsOff || []), index = Number(data.index);
            if (event.target.checked) off.delete(index); else off.add(index);
            ibxWorkEdit(data.ibxSol, { solutionsOff: [...off].sort((left, right) => left - right) });
            renderInbox();
          }
          if (data.ibxLinktype) inboxLinkEdits[data.ibxLinktype] = { ...(inboxLinkEdits[data.ibxLinktype] || {}), type: value };
          if (data.ibxHelpSubject) (inboxHelpDraft[data.ibxHelpSubject] || (inboxHelpDraft[data.ibxHelpSubject] = {})).subject = value;
          if (data.ibxColTarget !== undefined && inboxCollect) { inboxCollect.target = value; ibxCollectReset(inboxCollect); renderInbox(); }
          if (data.ibxColDate !== undefined && inboxCollect) { if (/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) { inboxCollect.date = value; inboxCollect.text = undefined; } renderInbox(); }
        });
      }

      // A, C, R and ↓ / ↑ decide what was learned without the mouse.
      document.addEventListener("keydown", (event) => {
        if (activeCockpitView !== "inbox" || event.metaKey || event.ctrlKey || event.altKey) return;
        const target = event.target;
        if (target && target.closest && target.closest("input, textarea, select, [contenteditable], dialog")) return;
        if (document.querySelector("dialog[open]")) return;
        const cards = [...document.querySelectorAll("#inbox [data-ibx-obs]:not(.busy)")];
        if (!cards.length) return;
        const index = Math.max(0, cards.findIndex((card) => card.dataset.ibxObs === inboxCurrentObs));
        const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
        if (["ArrowDown", "ArrowUp", "j", "k"].includes(key)) {
          // The arrows scroll the page as usual unless a card picked on screen is being reviewed:
          // they never pull the reader back to a card above.
          if (key.startsWith("Arrow")) {
            const current = cards.find((card) => card.dataset.ibxObs === inboxCurrentObs), box = current?.getBoundingClientRect();
            if (!box || box.bottom < 0 || box.top > window.innerHeight) return;
          }
          event.preventDefault();
          const next = cards[Math.min(cards.length - 1, Math.max(0, index + (key === "ArrowDown" || key === "j" ? 1 : -1)))];
          inboxCurrentObs = next.dataset.ibxObs;
          cards.forEach((card) => card.classList.toggle("cur", card === next));
          next.scrollIntoView?.({ block: "nearest" });
          return;
        }
        const id = cards[index].dataset.ibxObs;
        if (key === "a") { event.preventDefault(); ibxAccept(id); }
        else if (key === "r") { event.preventDefault(); ibxRefuse(id); }
        else if (key === "c") { event.preventDefault(); ibxToggleCorrect(id); }
      });

      function relativeTime(iso) {
        const time = Date.parse(iso || "");
        if (!Number.isFinite(time)) return "";
        const minutes = Math.round((Date.now() - time) / 60000);
        if (minutes < 1) return "just now";
        if (minutes < 60) return minutes + " min ago";
        const hours = Math.round(minutes / 60);
        if (hours < 24) return hours + " h ago";
        const days = Math.round(hours / 24);
        if (days < 7) return days + " days ago";
        return new Date(time).toLocaleDateString("en-GB");
      }

      function inboxEntityRefLabel(ref) {
        const resolved = refLabel(ref);
        if (resolved !== ref) return resolved;
        const parsed = parseEntityRefString(ref);
        if (!parsed) return ref;
        const entity = (state.entities || []).find((candidate) => candidate.kind === parsed.kind && candidate.id === parsed.id);
        return entity ? (entity.label || entity.id) + " (" + parsed.kind + ")" : ref;
      }

      // What can be decided from the list without opening the proposal. The
      // extension still confirms publishing a document or applying graph changes.
      function inboxQuickActions(item) {
        const payload = item.payload || {};
        const kind = String(payload.proposalKind || "");
        const violations = Array.isArray(payload.violations) ? payload.violations : [];
        if (kind === "curation_review" && violations.length) return { dismiss: true };
        const document = item.type === "wiki_proposal" && ["markdown_document_review", "wiki_write_review"].includes(kind);
        return {
          accept: !document || item.documentEditable === true,
          reject: true,
          rejectNeedsReason: kind === "graph_change"
        };
      }

      function renderInboxCard(item, historical = false) {
        const kind = inboxProposalKind(item);
        const captureLabel = inboxCaptureLabel(item);
        const body = inboxDisplayBody(item);
        const when = relativeTime(item.createdAt);
        const payload = item.payload || {};
        const target = payload.targetPath || payload.reviewPath;
        const busy = inboxQuickBusy.get(item.id);
        const quick = historical ? {} : inboxQuickActions(item);
        const meta = [
          when ? '<span title="' + escapeAttr(item.createdAt) + '">' + escapeHtml(when) + '</span>' : "",
          historical ? '<span>' + escapeHtml({ accepted: "Validated", rejected: "Refused", applied: "Applied" }[item.status] || item.status || "") + '</span>' : "",
          captureLabel ? '<span>Capture: ' + escapeHtml(captureLabel) + '</span>' : "",
          target ? '<span class="ib-path" title="' + escapeAttr(target) + '">' + escapeHtml(target) + '</span>' : "",
          typeof payload.primaryEntity === "string" && payload.primaryEntity ? '<span>' + escapeHtml(inboxEntityRefLabel(payload.primaryEntity)) + '</span>' : ""
        ].filter(Boolean).join('<span aria-hidden="true">·</span>');
        const actions = busy
          ? '<span class="ib-busy" role="status">' + escapeHtml(busy) + '</span>'
          : (quick.accept ? '<button type="button" class="action primary ib-accept" data-quick-accept="' + escapeAttr(item.id) + '">Validate</button>' : "") +
            (quick.reject ? '<button type="button" class="action ib-reject" data-quick-reject="' + escapeAttr(item.id) + '"' + (quick.rejectNeedsReason ? ' title="A reason is required: the review opens"' : "") + '>Refuse</button>' : "") +
            (quick.dismiss ? '<button type="button" class="action ib-reject" data-quick-reject="' + escapeAttr(item.id) + '" title="Remove this warning from the list">Dismiss</button>' : "") +
            '<button type="button" class="ib-open" data-inspect="' + escapeAttr(item.id) + '">' + (historical ? "View" : "Review") + ' →</button>';
        return '<article class="proposal ib-card' + (historical ? " history" : "") + (item.id === selectedInboxId ? " selected" : "") + (busy ? " busy" : "") + '" data-inbox-card="' + escapeAttr(item.id) + '">' +
          '<div class="ib-main"><div class="ib-top"><span class="badge inbox-kind ' + escapeAttr(kind.className) + '">' + escapeHtml(kind.label) + '</span></div>' +
          '<strong class="ib-title">' + escapeHtml(item.title) + '</strong>' +
          (body ? '<p class="ib-body">' + escapeHtml(body) + '</p>' : "") +
          (meta ? '<div class="ib-meta">' + meta + '</div>' : "") + '</div>' +
          '<div class="proposal-actions ib-actions">' + actions + '</div></article>';
      }

      // Decides straight from the list. Graph changes need a reason: their
      // rejection opens the review, where the reason is written.
      function quickInboxDecision(type, id) {
        const item = findInboxItem(id);
        if (!item) return;
        if (type === "rejectInbox" && item.payload?.proposalKind === "graph_change") { inspectInboxItem(id); document.querySelector("#inboxFeedback")?.focus(); return; }
        if (!documentReview.allowAction(type, item)) { inspectInboxItem(id); return; }
        const set = type === "acceptInbox" ? ibxWorkSet(item) : undefined;
        if (set && set.label !== undefined && !set.label) { ibxInvalid('[data-ibx-wlabel="' + id + '"]', "Give it a title."); return; }
        inboxQuickBusy.set(id, type === "acceptInbox" ? "Applying…" : "Refusing…");
        renderInbox();
        vscode?.postMessage(type === "acceptInbox" ? { type, id, revision: documentReview.revision(item), ...(set ? { set } : {}) } : { type, id, feedback: "" });
        // The refreshed state removes the decided card; a declined confirmation leaves it.
        window.setTimeout(() => { if (inboxQuickBusy.delete(id)) renderInbox(); }, 20000);
      }

      const ibxWorkEdit = (id, change) => { inboxWorkEdits[id] = { ...(inboxWorkEdits[id] || {}), ...change }; };
      /** What the reader changed on a proposed work item: only what differs from the proposal. */
      function ibxWorkSet(item) {
        const proposal = item?.payload?.proposal || {}, edit = inboxWorkEdits[item?.id] || {}, set = {};
        if (item?.payload?.proposalKind !== "work_item" || proposal.existing) return undefined;
        if (Object.keys(edit.facts || {}).length) {
          const facts = ibxFactsOf(item);
          // A name only written on a row stays written: it never becomes a person by itself.
          if ("askedBy" in edit.facts) { if (proposal.requesterText) set.requesterText = null; }
          else if ((proposal.facts?.askedBy || []).length) facts.askedBy = proposal.facts.askedBy; else delete facts.askedBy;
          set.facts = facts;
        }
        if (edit.steps) set.steps = edit.steps.slice();
        if (Array.isArray(edit.solutionsOff) && edit.solutionsOff.length) set.solutionsOff = edit.solutionsOff.slice();
        if (edit.label !== undefined && edit.label.trim() !== String(proposal.label || "")) set.label = edit.label.trim();
        for (const key of IBX_WRITTEN) if (edit.texts && key in edit.texts && edit.texts[key] !== String(proposal[key] || "")) set[key] = edit.texts[key];
        return Object.keys(set).length ? set : undefined;
      }
      /** Makes the proposal about an item you have, or a new item again (""): the engine says what changes on it. */
      function ibxPoint(id, existing) {
        inboxPointing = undefined;
        inboxPointed.set(id, existing);
        inboxQuickBusy.set(id, existing ? "Reading what changes on it…" : "Making it a new work item…");
        delete inboxWorkEdits[id];
        renderInbox();
        vscode?.postMessage({ type: "pointInbox", id, existing });
        window.setTimeout(() => { if (inboxPointed.delete(id)) { inboxQuickBusy.delete(id); renderInbox(); } }, 20000);
      }
      /** Accepts several work items at once, each with what was changed on it here. */
      function ibxAcceptAll(items) {
        const chosen = items.filter((item) => !inboxQuickBusy.has(item.id));
        if (!chosen.length) return;
        chosen.forEach((item) => inboxQuickBusy.set(item.id, "Applying…"));
        renderInbox();
        vscode?.postMessage({ type: "acceptInboxItems", items: chosen.map((item) => { const set = ibxWorkSet(item); return { id: item.id, ...(set && set.label !== "" ? { set } : {}) }; }) });
        window.setTimeout(() => { if (chosen.filter((item) => inboxQuickBusy.delete(item.id)).length) renderInbox(); }, 60000);
      }

      function selectInboxItem(id) { inspectInboxItem(id); }

      function inspectInboxItem(id) {
        if (!inboxReviewWindow.open('item:' + id, { kind: 'item', id })) return;
        selectedInboxId = id;
        reviewWindowItemId = id;
        pendingInboxDetailId = id;
        renderInbox();
        renderInboxDetail();
        vscode?.postMessage({ type: "inspectInbox", id });
      }

      function runInboxAction(type, id) {
        const item = findInboxItem(id);
        if (!documentReview.allowAction(type, item)) return;
        // A work item is created with what the reader changed on it: the title typed here wins.
        let set;
        if (type === "acceptInbox" && item?.payload?.proposalKind === "work_item") {
          const title = String(document.querySelector("#workItemLabel")?.value || "").trim();
          if (title && !item.payload.proposal?.existing && title !== item.payload.proposal?.label) ibxWorkEdit(id, { label: title });
          set = ibxWorkSet(item);
        }
        selectedInboxId = id;
        renderInbox();
        renderInboxDetail();
        vscode?.postMessage({ type, id, revision: documentReview.revision(item), ...(set ? { set } : {}) });
      }

      function rejectInboxItem(id) {
        if (!documentReview.allowAction("rejectInbox", findInboxItem(id))) return;
        selectedInboxId = id;
        renderInbox();
        renderInboxDetail();
        const field = document.querySelector("#inboxFeedback");
        const feedback = String(field?.value || "").trim();
        const item = findInboxItem(id);
        if (item?.payload?.proposalKind === "graph_change" && !feedback) {
          field?.focus();
          field?.setCustomValidity("Explain why this graph change is rejected so the decision remains auditable.");
          field?.reportValidity();
          field?.addEventListener("input", () => field.setCustomValidity(""), { once: true });
          return;
        }
        vscode?.postMessage({ type: "rejectInbox", id, feedback });
      }

      function renderInboxDetail() {
        inboxReviewWindow.render(renderInboxDetailContent);
      }

      function renderInboxDetailContent() {
        const item = findInboxItem(selectedInboxId);
        document.querySelector("#inboxDetailStatus").textContent = item ? inboxProposalKind(item, inboxDetailCache[item.id]).label : "";
        if (!item) {
          document.querySelector("#inboxDetail").innerHTML = '<p class="summary">This proposal is no longer pending. You can close this window to go back to the list.</p>';
          return;
        }
        const payload = item.payload || {};
        const isPending = item.status === "pending";
        const detail = inboxDetailCache[item.id];
        const loading = pendingInboxDetailId === item.id;
        const kind = inboxProposalKind(item, detail);
        const sourceLabel = detail?.source?.title || item.sourceId || "";
        const captureLabel = detail?.capture?.title || payload.captureTitle;
        const reviewPath = payload.targetPath || payload.reviewPath;
        const explainer = inboxKindExplainer(payload);
        const metrics = [];
        if (item.status) metrics.push({ label: "Status", value: { pending: "Pending", accepted: "Validated", rejected: "Refused", applied: "Applied" }[item.status] || item.status });
        if (item.createdAt) metrics.push({ label: "Proposed", value: relativeTime(item.createdAt) || item.createdAt, title: item.createdAt });
        if (item.updatedAt && item.updatedAt !== item.createdAt) metrics.push({ label: "Edited", value: relativeTime(item.updatedAt) || item.updatedAt, title: item.updatedAt });
        if (typeof payload.primaryEntity === "string" && payload.primaryEntity) metrics.push({ label: "Primary entity", value: inboxEntityRefLabel(payload.primaryEntity) });
        if (item.productId) metrics.push({ label: "Product", value: item.productId });
        if (sourceLabel) metrics.push({ label: "Source", value: sourceLabel });
        if (captureLabel) metrics.push({ label: "Capture", value: captureLabel });
        const metricsHtml = metrics.map((metric) =>
          '<div class="metric"' + (metric.title ? ' title="' + escapeAttr(metric.title) + '"' : '') + '><span>' + escapeHtml(metric.label) + '</span><strong>' + escapeHtml(metric.value) + '</strong></div>'
        ).join("");
        document.querySelector("#inboxDetail").innerHTML =
          '<div class="task-detail">' +
          '<div class="detail-title"><b>' + escapeHtml(item.title) + '</b><span class="badge inbox-kind ' + escapeAttr(kind.className) + '">' + escapeHtml(kind.label) + '</span></div>' +
          (explainer ? '<p class="inbox-explainer">' + escapeHtml(explainer) + '</p>' : '') +
          renderInboxProblems(payload) +
          (item.body ? '<p class="summary">' + escapeHtml(item.body) + '</p>' : '') +
          '<div class="metrics">' + metricsHtml + '</div>' +
          (reviewPath ? '<div class="field"><label>' + escapeHtml(payload.targetPath ? "Document path" : "Review path") + '</label><input readonly value="' + escapeAttr(reviewPath) + '"></div>' : '') +
          renderInboxProposedContent(item) +
          renderInboxDecision(item) +
          renderInboxDetailEvidence(detail, loading) +
          '<details class="field"><summary>Technical data</summary><textarea readonly>' + escapeHtml(JSON.stringify(payload, null, 2)) + '</textarea></details>' +
          (isPending ? '<div class="field"><label>Correction instructions for the agent</label><textarea id="inboxFeedback" maxlength="2000" placeholder="What is wrong and what the agent must fix before proposing again (required to refuse a graph change).">' + escapeHtml(payload.rejectionFeedback?.message || "") + '</textarea></div>' : '') +
          '<div class="detail-actions">' + (hasPreviewPatch(item) ? '<button class="action" data-side-preview="' + escapeAttr(item.id) + '">' + escapeHtml(payload.proposalKind === "graph_change" ? "Preview the graph" : "Preview the change") + '</button>' : '') + (isPending ? '<button class="action" data-side-reject="' + escapeAttr(item.id) + '">Refuse with instructions</button><button class="action primary" data-side-accept="' + escapeAttr(item.id) + '">Validate</button>' : '') + '</div>' +
          '</div>';
        document.querySelectorAll("[data-inbox-open]").forEach((button) => button.addEventListener("click", () => vscode?.postMessage({ type: "openFile", path: button.dataset.inboxOpen })));
        document.querySelectorAll("[data-side-inspect]").forEach((button) => button.addEventListener("click", () => inspectInboxItem(button.dataset.sideInspect)));
        document.querySelectorAll("[data-side-preview]").forEach((button) => button.addEventListener("click", () => runInboxAction("previewInbox", button.dataset.sidePreview)));
        document.querySelectorAll("[data-side-accept]").forEach((button) => button.addEventListener("click", () => runInboxAction("acceptInbox", button.dataset.sideAccept)));
        document.querySelectorAll("[data-side-reject]").forEach((button) => button.addEventListener("click", () => rejectInboxItem(button.dataset.sideReject)));
        documentReview.bind(document.querySelector("#inboxDetail"), item);
      }

      function metadataEntityRef(value) {
        if (typeof value === "string") return value;
        if (!value || typeof value !== "object" || Array.isArray(value)) return "";
        if (typeof value.ref === "string") return value.ref;
        if (typeof value.entityRef === "string") return value.entityRef;
        if (value.kind && value.id) return String(value.kind) + ":" + String(value.id);
        return String(value.label || value.name || value.id || "");
      }

      // One plain sentence explaining what this proposal kind IS and what
      // Accept / Reject actually do — review-after-write is not obvious.
      function inboxKindExplainer(payload) {
        const kind = String(payload?.proposalKind || "");
        if (kind === "work_item") {
          return "Something to follow in Product. Check its title, change it if needed, then accept. It moves from step to step on its own, as it is filled in.";
        }
        if (kind === "curation_review") {
          const violations = Array.isArray(payload.violations) ? payload.violations : [];
          if (violations.length > 0) {
            return "This curation run finished but reported problems (below) — the knowledge extracted from this capture may be incomplete or missing. Fix the cause first (see Problems), then Reject with instructions to make the agent redo the curation; Accept only archives this report.";
          }
          return "Recap of a finished curation run: the agent already wrote the entities, relations and wiki updates summarized below. Accept archives this recap; Reject with instructions asks the agent to redo the curation.";
        }
        if (kind === "wiki_write_review" || kind === "markdown_document_review") {
          return "The agent proposes a Markdown document. Review it, edit it if needed, then accept it to publish it in your private memory. No local embedding is needed.";
        }
        if (kind === "graph_change") {
          return "Reviewable graph transaction backed by accepted observations. Nothing changes before Accept; Accept applies every valid change atomically, while Reject requires an auditable reason.";
        }
        if (kind === "entity_created" || kind === "relation_created" || kind === "organization_link_created") {
          return "Legacy review record: this direct graph change was already applied. Accept archives the record; Reject stores feedback but does not roll the change back.";
        }
        if (kind === "wiki_lint") {
          return "Wiki maintenance found by the lint pass. Accept applies the fix; Reject discards it.";
        }
        return "";
      }

      function renderInboxProblems(payload) {
        const violations = Array.isArray(payload?.violations) ? payload.violations : [];
        const repairs = Array.isArray(payload?.repairs) ? payload.repairs : [];
        if (violations.length === 0 && repairs.length === 0) return "";
        return '<div class="inbox-problems">' +
          (violations.length ? '<strong>Problems (' + violations.length + ')</strong>' + violations.map((violation) =>
            '<span>• [' + escapeHtml(String(violation.rule || "violation")) + '] ' + escapeHtml(String(violation.message || "")) + '</span>'
          ).join("") : "") +
          (repairs.length ? '<strong>Auto-repairs (' + repairs.length + ')</strong>' + repairs.map((repair) =>
            '<span class="repair">• ' + escapeHtml(String(repair)) + '</span>'
          ).join("") : "") +
          '</div>';
      }

      function renderInboxProposedContent(item) {
        const documentContent = documentReview.render(item);
        if (documentContent !== null) return documentContent;
        const payload = item?.payload || {};
        if (payload.proposalKind === "work_item") {
          const proposal = payload.proposal || {}, pending = item.status === "pending", known = ibxFactsOf(item);
          const facts = [
            ["Updates", proposal.existing ? inboxEntityRefLabel(proposal.existing) : ""],
            ["Good to know", IBX_FACTS.filter(([key]) => known[key]).map(([key]) => ibxFactText(key, known[key])).join(", ")],
            ["Part of", proposal.partOf ? inboxEntityRefLabel(proposal.partOf) : ""], ["Product", proposal.product ? inboxEntityRefLabel(proposal.product) : ""],
            ["Steps", proposal.existing ? "" : ibxStepsOf(item).map((key) => IBX_STEPS.find(([step]) => step === key)[1]).join(" → ")],
            ["Planned", proposal.quarter], ["Priority", proposal.level ? String(proposal.level).toUpperCase() : ""], ["Severity", proposal.severity], ["Deadline", proposal.due], ["Planned dates", proposal.start && proposal.end ? proposal.start + " → " + proposal.end : ""], ["Value", proposal.value ? ibxLevelName(proposal.value) : ""], ["Effort", proposal.effort ? ibxLevelName(proposal.effort) : ""], ["Spec", proposal.spec],
            ["Evidence", Array.isArray(proposal.evidence) && proposal.evidence.length ? proposal.evidence.map(inboxEntityRefLabel).join(", ") : ""],
            ["From Priorities", proposal.sourceTaskId ? "yes: the row leaves Priorities and stays a task attached to the item" : ""]
          ].filter(([, value]) => value);
          const text = (label, value) => value ? '<div class="field"><label>' + label + '</label><textarea readonly>' + escapeHtml(value) + '</textarea></div>' : '';
          return '<div class="field"><label for="workItemLabel">Title</label><input id="workItemLabel" maxlength="300" value="' + escapeAttr(inboxWorkEdits[item.id]?.label ?? proposal.label ?? "") + '"' + (pending && !proposal.existing ? "" : " readonly") + '></div>' +
            text("As it was said", proposal.verbatim) + text("Problem", proposal.problem) + text("Solution", proposal.solution) +
            text("Solutions", (proposal.solutions || []).map((solution) => solution.label + (solution.description ? ": " + solution.description : "")).join("\\n\\n")) +
            (facts.length ? '<div class="metrics">' + facts.map(([name, value]) => '<div class="metric"><span>' + escapeHtml(name) + '</span><strong>' + escapeHtml(String(value)) + '</strong></div>').join("") + '</div>' : '');
        }
        if (payload.proposalKind === "graph_change") {
          const evidenceIds = Array.isArray(payload.evidenceObservationIds) ? payload.evidenceObservationIds : [];
          const changes = Array.isArray(payload.changes) ? payload.changes : [];
          return '<div class="field"><label>Graph transaction · ' + changes.length + ' change(s)</label><textarea readonly>' + escapeHtml([
            payload.reason ? "Reason: " + payload.reason : "",
            evidenceIds.length ? "Accepted evidence: " + evidenceIds.join(", ") : "",
            ...changes.map((change, index) => (index + 1) + ". " + graphChangeLabel(change))
          ].filter(Boolean).join("\\n\\n")) + '</textarea></div>';
        }
        if (payload.proposalKind === "entity_created" && payload.entity && typeof payload.entity === "object") {
          const entity = payload.entity;
          return '<div class="field"><label>Proposed entity</label><textarea readonly>' + escapeHtml([
            entity.kind && entity.id ? "Entity: " + entity.kind + ":" + entity.id : "",
            entity.label ? "Name: " + entity.label : "",
            entity.status ? "Status: " + entity.status : "",
            entity.focusLevel ? "Focus level: " + entity.focusLevel : "",
            entity.parentId ? "Parent: " + entity.parentId : "",
            entity.description ? "Description:\\n" + entity.description : ""
          ].filter(Boolean).join("\\n\\n")) + '</textarea></div>';
        }
        if (payload.proposalKind === "relation_created" && payload.relation && typeof payload.relation === "object") {
          const relation = payload.relation;
          return '<div class="field"><label>Proposed relation</label><textarea readonly>' + escapeHtml([
            relation.source && relation.type && relation.target ? relation.source + " --" + relation.type + "--> " + relation.target : "",
            relation.description ? "Why:\\n" + relation.description : "",
            payload.captureTitle ? "Source capture: " + payload.captureTitle : ""
          ].filter(Boolean).join("\\n\\n")) + '</textarea></div>';
        }
        if (payload.proposalKind === "organization_link_created" && payload.link && typeof payload.link === "object") {
          const link = payload.link;
          return '<div class="field"><label>Proposed organization link</label><textarea readonly>' + escapeHtml([
            link.sourceId && link.type && link.targetId ? link.sourceId + " --" + link.type + "--> " + link.targetId : "",
            link.description ? "Why:\\n" + link.description : ""
          ].filter(Boolean).join("\\n\\n")) + '</textarea></div>';
        }
        return "";
      }

      function renderInboxDecision(item) {
        if (!item || item.status === "pending") return "";
        const decision = item.payload?.decision || {};
        const parts = [
          "Status: " + String(item.status || decision.status || "reviewed"),
          decision.decidedAt ? "Decided: " + decision.decidedAt : "",
          decision.reason ? "Reason: " + decision.reason : ""
        ].filter(Boolean);
        return '<div class="field"><label>Human decision</label><textarea readonly>' + escapeHtml(parts.join("\\n")) + '</textarea></div>';
      }

      function renderInboxDetailEvidence(detail, loading) {
        if (loading) {
          return '<p class="summary">Loading source, capture and citation context...</p>';
        }
        if (!detail) {
          return '<p class="summary">Use Inspect to load the source document, capture metadata and preview context.</p>';
        }
        let html = "";
        const paths = Array.isArray(detail.paths) ? detail.paths : [];
        if (paths.length) {
          html += '<div class="field"><label>Documents</label><div class="proposal-actions">' + paths.map((entry) =>
            '<button class="action" data-inbox-open="' + escapeAttr(entry.path) + '">' + escapeHtml(entry.label || "Open") + '</button>'
          ).join("") + '</div></div>';
        }
        const source = detail.source || {};
        if (source.id) {
          html += '<div class="metrics">' +
            '<div class="metric"><span>Source title</span><strong>' + escapeHtml(source.title || source.id) + '</strong></div>' +
            '<div class="metric"><span>Status</span><strong>' + escapeHtml(source.status || "-") + '</strong></div>' +
            '<div class="metric"><span>Chunks</span><strong>' + escapeHtml(source.chunkCount ?? "-") + '</strong></div>' +
            '</div>';
        }
        const capture = detail.capture || {};
        if (capture.id) {
          html += '<div class="metrics">' +
            '<div class="metric"><span>Capture</span><strong>' + escapeHtml(capture.title || capture.id) + '</strong></div>' +
            '<div class="metric"><span>Primary</span><strong>' + escapeHtml((capture.primaryEntityKind || "-") + ":" + (capture.primaryEntityId || "-")) + '</strong></div>' +
            '<div class="metric"><span>Curation</span><strong>' + escapeHtml(capture.curationStatus || "-") + '</strong></div>' +
            '</div>';
          if (Array.isArray(capture.relatedEntities) && capture.relatedEntities.length) {
            html += '<div class="field"><label>Related entities</label><textarea readonly>' + escapeHtml(capture.relatedEntities.map((ref) => ref.entityKind + ":" + ref.entityId + " (" + ref.relationType + ")").join("\\n")) + '</textarea></div>';
          }
        }
        const preview = detail.preview || {};
        if (Array.isArray(preview.changes)) {
          html += '<div class="metrics">' +
            '<div class="metric"><span>Decision state</span><strong>' + escapeHtml(preview.status || "-") + '</strong></div>' +
            '<div class="metric"><span>Ready to accept</span><strong>' + escapeHtml(preview.canAccept ? "yes" : "no") + '</strong></div>' +
            '<div class="metric"><span>Changes</span><strong>' + escapeHtml(preview.changes.length) + '</strong></div>' +
            '<div class="metric"><span>Evidence</span><strong>' + escapeHtml(Array.isArray(preview.evidenceObservationIds) ? preview.evidenceObservationIds.length : 0) + '</strong></div>' +
            '</div>';
          if (Array.isArray(preview.conflicts) && preview.conflicts.length) {
            html += '<div class="inbox-problems"><strong>Graph conflicts (' + preview.conflicts.length + ')</strong>' + preview.conflicts.map((conflict) => '<span>• ' + escapeHtml(conflict) + '</span>').join("") + '</div>';
          }
          html += '<div class="field"><label>Transactional preview</label>' + preview.changes.map((change) =>
            '<details><summary>' + escapeHtml((change.index + 1) + ". " + change.action + " · " + change.target) + '</summary><pre class="metadata-json">' + escapeHtml(JSON.stringify({ op: change.op, before: change.before ?? null, after: change.after ?? null, conflicts: change.conflicts || [] }, null, 2)) + '</pre></details>'
          ).join("") + '</div>';
        }
        const graphEvidence = Array.isArray(detail.graphEvidence) ? detail.graphEvidence : [];
        if (graphEvidence.length) {
          html += '<div class="field"><label>Accepted evidence behind this transaction</label>' + graphEvidence.map((entry) => {
            const observation = entry?.observation || {};
            const source = entry?.source || {};
            const secondary = Array.isArray(entry?.evidence) ? entry.evidence : [];
            const citation = 'source:' + (observation.sourceId || source.id || "unknown")
              + (source.revision ? '@' + source.revision : '')
              + (observation.sourceChunkId ? '#' + observation.sourceChunkId : '');
            return '<article class="observation-relation"><strong>' + escapeHtml(observation.title || observation.id || "Evidence") + '</strong>'
              + '<span>' + escapeHtml((observation.validationStatus || "unknown") + ' · ' + (observation.evidenceStatus || "standalone") + ' · confidence ' + Math.round(Number(observation.confidence || 0) * 100) + '%') + '</span>'
              + (observation.body ? '<span>' + escapeHtml(observation.body) + '</span>' : '')
              + (observation.excerpt ? '<blockquote class="observation-quote">“' + escapeHtml(observation.excerpt) + '”</blockquote>' : '')
              + '<span class="observation-citation">' + escapeHtml(citation) + '</span>'
              + (secondary.length ? '<details><summary>' + secondary.length + ' additional evidence citation(s)</summary><pre class="metadata-json">' + escapeHtml(JSON.stringify(secondary, null, 2)) + '</pre></details>' : '')
              + '</article>';
          }).join("") + '</div>';
        }
        if (detail.diff && Array.isArray(detail.diff.lines) && detail.diff.lines.length) {
          html += '<div class="field"><label>Changes · ' + escapeHtml(detail.diff.title || "Diff") + '</label>' + renderDiff(detail.diff) + '</div>';
        }
        const externalReview = detail.externalReview || {};
        if (externalReview.content) {
          const hashText = externalReview.hashMatches === undefined ? "" : (externalReview.hashMatches ? " · hash verified" : " · file changed since proposal");
          html += '<div class="field"><label>Current reviewed file' + escapeHtml(hashText) + '</label><textarea readonly>' + escapeHtml(externalReview.content + (externalReview.truncated ? "\\n\\n[truncated]" : "")) + '</textarea></div>';
        }
        if (preview.content || preview.reason || preview.targetPath) {
          html += '<div class="field"><label>Preview</label><textarea readonly>' + escapeHtml([preview.targetPath ? "Target: " + preview.targetPath : "", preview.reason || "", preview.content || ""].filter(Boolean).join("\\n\\n")) + '</textarea></div>';
        }
        if (source.content) {
          html += '<div class="field"><label>Source excerpt' + (source.truncated ? " (truncated)" : "") + '</label><textarea readonly>' + escapeHtml(source.content) + '</textarea></div>';
        }
        if (Array.isArray(detail.errors) && detail.errors.length) {
          html += '<div class="field"><label>Inspection warnings</label><textarea readonly>' + escapeHtml(detail.errors.join("\\n")) + '</textarea></div>';
        }
        return html;
      }

      function inboxProposalKind(item, detail) {
        const payload = item?.payload || {};
        const proposalKind = String(payload.proposalKind || "");
        const previewAction = String(detail?.preview?.action || item?.previewAction || "");
        if (proposalKind === "graph_change") return { label: "Graph change", className: "link" };
        if (proposalKind === "work_item") return payload.proposal?.existing
          ? { label: "Update of a work item", className: "update" }
          : { label: "New work item", className: "create" };
        if (item?.type === "sheet_review") return { label: "Updates from a shared sheet", className: "update" };
        if (proposalKind === "entity_created") return { label: "Entity creation", className: "create" };
        if (proposalKind === "relation_created") return { label: "Link creation", className: "link" };
        if (proposalKind === "organization_link_created") return { label: "Organization link", className: "link" };
        if (proposalKind === "curation_review") {
          // A run that reported violations did NOT deliver clean knowledge —
          // surface it as a problem, not as a routine memory update.
          const violations = Array.isArray(payload.violations) ? payload.violations : [];
          if (violations.length > 0) return { label: "Curation to fix", className: "attention" };
          return { label: "Memory update", className: "update" };
        }
        if (proposalKind === "wiki_lint") return { label: "Wiki maintenance", className: "update" };
        if (proposalKind === "wiki_write_review") return { label: "Wiki page to validate", className: "update" };
        if (proposalKind === "markdown_document_review") return { label: "Document to validate", className: "update" };
        if (proposalKind === "external_wiki_change") return { label: "External wiki change", className: "update" };
        if (previewAction === "create") return { label: "New page", className: "create" };
        if (previewAction === "replace") return { label: "Page replaced", className: "update" };
        if (previewAction === "append") return { label: "Page completed", className: "update" };
        if (typeof payload.targetPath === "string" && payload.targetPath.length > 0) return { label: "Page proposal", className: "" };
        if (item?.type === "task") return { label: "Proposed task", className: "" };
        if (item?.type === "open_question") return { label: "Proposed question", className: "" };
        if (item?.type === "risk") return { label: "Proposed risk", className: "" };
        if (item?.type === "decision_candidate") return { label: "Proposed decision", className: "" };
        return { label: "Proposition", className: "" };
      }

      function inboxCaptureLabel(item) {
        const payload = item?.payload || {};
        if (typeof payload.captureTitle === "string" && payload.captureTitle.length > 0) return payload.captureTitle;
        if (typeof payload.captureId !== "string" || payload.captureId.length === 0) return "";
        const capture = (state.captures || []).find((candidate) => candidate.id === payload.captureId);
        return capture?.title || "";
      }

      function inboxDisplayBody(item) {
        const body = item?.body || "";
        const payload = item?.payload || {};
        const captureLabel = inboxCaptureLabel(item);
        if (!captureLabel || typeof payload.captureId !== "string" || payload.captureId.length === 0) return body;
        return body.split(payload.captureId).join(captureLabel);
      }

      function renderDiff(diff) {
        return '<div class="diff-view">' + diff.lines.map((line) => {
          const type = line.type === "add" || line.type === "remove" ? line.type : "context";
          const prefix = type === "add" ? "+" : type === "remove" ? "-" : " ";
          return '<div class="diff-line ' + escapeAttr(type) + '"><span class="diff-prefix">' + prefix + '</span><span>' + escapeHtml(line.text || "") + '</span></div>';
        }).join("") + '</div>';
      }

      function hasPreviewPatch(item) {
        return Boolean(item?.payload?.targetPath || item?.payload?.proposalKind === "graph_change");
      }

      function graphChangeLabel(change) {
        if (!change || typeof change !== "object") return "Invalid graph change";
        if (change.op === "create_entity") return "Create " + metadataEntityRef(change.entity);
        if (change.op === "update_entity") return "Update " + metadataEntityRef(change.entity);
        if (change.op === "upsert_relation") {
          return metadataEntityRef(change.source) + " --" + String(change.relationType || "related_to") + "--> " + metadataEntityRef(change.target);
        }
        return String(change.op || "Unknown graph change");
      }

      // Today is drawn by the Product page in "today" mode; it keeps here, at the bottom, one line
      // on the mission (its objectives live in My mission) and, folded, what else waits for a review.
      let todayMounted = false;
      function renderToday() {
        if (!todayMounted) { todayMounted = true; todayPage.mount(); return; }
        todayPage.render();
      }

      function todayExtraHtml(folds) {
        const today = state.today;
        const s = today?.outcomes?.summary || {};
        const notesToRevisit = manualNotes().filter((note) => manualNoteStatus(note) === "active" && (note.contentType === "question" || (note.tags || []).includes(NOTE_ATTENTION_TAG)));
        const noteCard = (note) => '<button type="button" class="note-card" data-today-note="' + escapeAttr(note.id) + '"><strong>' + escapeHtml(note.title || "Untitled note") + '</strong><p>' + escapeHtml(manualNotePreview(note)) + '</p></button>';
        const plainCard = (title, detail) => '<div class="task"><strong>' + escapeHtml(title) + '</strong><span>' + escapeHtml(detail) + '</span></div>';
        const contradictions = today?.contradictions || [], views = today?.contextViewsToReview || [];
        const also = notesToRevisit.length + contradictions.length + views.length;
        const fold = (id, title, caption, body) => '<details class="pm-fold pm-td-fold" data-pm-fold="' + id + '"' + (folds && folds.has(id) ? " open" : "") + '><summary>' + escapeHtml(title) + ' <span class="pm-caption">' + escapeHtml(caption) + '</span></summary><div class="pm-fold-body">' + body + '</div></details>';
        let html = '<div class="pm-td-folds">';
        if (also) html += fold("also", "Also to review", [notesToRevisit.length ? notesToRevisit.length + " notes to revisit" : "", contradictions.length ? contradictions.length + " contradictions" : "", views.length ? views.length + " context views" : ""].filter(Boolean).join(" · "),
          (notesToRevisit.length ? '<p class="pm-group">Notes to revisit</p><div class="pm-td-also">' + notesToRevisit.map(noteCard).join("") + '</div>' : "") +
          (contradictions.length ? '<p class="pm-group">Contradictions to resolve</p><div class="pm-td-also">' + contradictions.map((item) => plainCard(item.title, ["contradicted", item.subject ? item.subject.kind + ":" + item.subject.id : ""].filter(Boolean).join(" · "))).join("") + '</div>' : "") +
          (views.length ? '<p class="pm-group">Context views to review</p><div class="pm-td-also">' + views.map((item) => plainCard(item.name, String(item.proposedNodes || 0) + " proposed node(s) to review")).join("") + '</div>' : ""));
        const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");
        // The same progress as My mission shows: the person's judgement on each objective, apart from measures not taken lately.
        const okrs = [...(today?.outcomes?.missions || []).flatMap((mission) => mission.okrs || []), ...(today?.outcomes?.standaloneOkrs || [])];
        const atRisk = okrs.filter((okr) => ["at_risk", "off_track"].includes(okr.definition?.status)).length;
        const missionCaption = !today?.outcomes ? "Refresh to load" : !s.missions ? "No mission written yet"
          : [atRisk ? plural(atRisk, "objective") + " at risk" : "", s.staleKpis ? plural(s.staleKpis, "KPI") + " not measured lately" : ""].filter(Boolean).join(" · ") || "Objectives on track";
        html += '<div class="pm-td-mission"><b>My mission</b><span class="pm-caption">' + escapeHtml(missionCaption) + '</span><button type="button" class="vp-link vp-link--small" data-today-career>' + (today?.outcomes && !s.missions ? "Write it" : "Open My mission") + '</button></div>';
        return html + '</div>';
      }

      // Today follows the resolved agent context: say which one.
      function todayScopeLabel() {
        return state.contextScope?.scope && state.contextScope.scope.mode !== "disabled" ? "Active agent context" : "Portfolio";
      }

      function bindTodayExtra(root) {
        root.querySelector("[data-today-career]")?.addEventListener("click", () => setActiveView("career"));
        root.querySelectorAll("[data-today-note]").forEach((card) => card.addEventListener("click", () => {
          setActiveView("notes");
          selectManualNote(card.dataset.todayNote);
        }));
      }

      var settingsTab = (() => { try { return localStorage.getItem("oneagent.settingsTab") || "general"; } catch { return "general"; } })();
      function renderSettings() {
        const graph = state.graph || {};
        const diagnostics = state.diagnostics || {};
        const counts = diagnostics.counts || {};
        const version = state.extensionVersion || "unknown";
        // One section at a time: General, Work item steps, Memory types, Agent context, System.
        const tabs = [["general", "General"], ["workflows", "Work item steps"], ["studies", "Study templates"], ["taxonomy", "Memory types"], ["context", "Agent context"], ["system", "System"]];
        if (!tabs.some(([id]) => id === settingsTab)) settingsTab = "general";
        const cards = {
          version: '<article class="settings-card"><strong>Version</strong><span>OneAgent ' + escapeHtml(version) + '</span><span>Installed extension package</span><div class="proposal-actions"><button class="action" data-setting-action="checkForUpdates">Check for updates</button></div></article>',
          help: '<article class="settings-card"><strong>Help & guides</strong><span>Built-in, searchable documentation</span><span>Ingestion, Graph, views, agent context, Context Packs, notes and local search.</span><div class="proposal-actions"><button class="action" data-help-guide="start">Open help</button><button class="action" data-help-guide="local-ai">Local search</button></div></article>',
          runtime: '<article class="settings-card"><strong>Runtime</strong><span>Markdown + SQLite full-text</span><span>Local knowledge and graph index</span></article>',
          storage: '<article class="settings-card"><strong>Storage</strong><span>' + escapeHtml((counts.sources || 0) + " sources · " + (counts.chunks || 0) + " chunks") + '</span><span>' + escapeHtml(diagnostics.databasePath || "No database path") + '</span></article>',
          scope: '<article class="settings-card"><strong>Scope</strong><span>' + escapeHtml(graph.scope || "portfolio") + '</span><span>' + escapeHtml((graph.includedProductIds || []).join(" · ") || "No product configured") + '</span></article>',
          graph: '<article class="settings-card"><strong>Graph</strong><span>' + escapeHtml((graph.nodes || []).length + " nodes · " + (graph.edges || []).length + " edges") + '</span><span>Graphify diagnostics: ' + escapeHtml((graph.diagnostics || []).length) + '</span></article>'
        };
        const quick = '<article class="settings-card"><strong>Quick actions</strong><span>Common actions — use Actions and diagnostics for the complete set</span><div class="proposal-actions"><button class="action" data-setting-action="upsertEntity">Add entity</button><button class="action" data-setting-action="showCaptureForm">Capture memory</button><button class="action" data-setting-action="refresh">Refresh</button></div></article>';
        const intros = {
          general: "Version, backup of your memory and help.",
          workflows: "The steps a work item goes through, and what the agent does at each.",
          studies: "The parts of each study template: the ones you use, in your order, and your own.",
          taxonomy: "The types of what your memory holds, and of the links between them.",
          context: "The part of your memory the agent works with, in every chat.",
          system: "Runtime health, storage and scope."
        };
        let body = "";
        if (settingsTab === "general") body = '<div class="list-grid">' + youCard() + myProductsCard() + cards.version + githubBackupCard() + cards.help + quick + '</div>';
        else if (settingsTab === "taxonomy") body = '<section class="settings-section"><div class="side-head"><h2>Memory types</h2><span class="chip">workspace</span></div><div class="side-body" id="taxonomyBody"></div></section>';
        else if (settingsTab === "context") body = '<section class="settings-section"><div class="side-head"><h2>What the agent sees</h2><span class="chip" id="contextScopeStatus">' + escapeHtml(agentSeesNow().chip) + '</span></div><div class="side-body" id="contextScopeBody"></div></section>';
        else if (settingsTab === "system") body = '<div class="list-grid">' + cards.runtime + cards.storage + cards.scope + cards.graph + indexedFilesCard() + '</div>';
        document.querySelector("#settings").innerHTML =
          '<div class="title-row"><div><h1>Settings</h1><p>' + escapeHtml(intros[settingsTab]) + '</p></div><button class="action" id="openRuntimeActions">Actions and diagnostics</button></div>' +
          '<div class="vp-tabs settings-tabs"><div class="vp-tabs__list" role="tablist">' + tabs.map(([id, text]) => '<button type="button" class="vp-tabs__trigger" role="tab" data-settings-tab="' + id + '"' + (id === settingsTab ? ' data-selected aria-selected="true"' : ' aria-selected="false"') + '>' + escapeHtml(text) + '</button>').join("") + '</div></div>' +
          body;
        const workflowsWrap = document.querySelector("#workflowSettingsWrap");
        // Work item steps and study templates share one page, the Product page reduced to its settings.
        if (workflowsWrap) workflowsWrap.hidden = settingsTab !== "workflows" && settingsTab !== "studies";
        document.querySelectorAll("[data-settings-tab]").forEach((button) => button.addEventListener("click", () => {
          settingsTab = button.dataset.settingsTab;
          try { localStorage.setItem("oneagent.settingsTab", settingsTab); } catch {}
          renderSettings(); renderContextScopePanel();
          if (settingsTab === "workflows" || settingsTab === "studies") { workflowsPage.showSection(settingsTab); workflowsPage.mount(); }
        }));
        bindSettingsActions(document.querySelector("#settings"));
        document.querySelectorAll("#settings [data-my-product]").forEach((input) => input.addEventListener("change", () => {
          vscode?.postMessage({ type: "updateEntityFocus", ref: input.dataset.myProduct, label: input.dataset.label || "", focusLevel: input.checked ? "primary" : "informational" });
        }));
        const youSelect = document.querySelector("#settings [data-you-select]"), youNew = document.querySelector("#settings [data-you-new]"), youName = document.querySelector("#settings [data-you-name]");
        youSelect?.addEventListener("change", () => {
          youNew.hidden = youSelect.value !== "new";
          if (youSelect.value === "new") youName?.focus();
          else if (youSelect.value) vscode?.postMessage({ type: "setMe", ref: youSelect.value });
        });
        const saveYou = () => { const label = youName?.value.trim(); if (label) vscode?.postMessage({ type: "setMe", label }); };
        document.querySelector("#settings [data-you-save]")?.addEventListener("click", saveYou);
        youName?.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); saveYou(); } });
        document.querySelector("#openRuntimeActions")?.addEventListener("click", openSettingsDetail);
        renderTaxonomy();
      }

      /** The files and pages OneAgent indexed for search. The documents themselves live in Inbox → All documents. */
      function indexedFilesCard() {
        const sources = Array.isArray(state.sources) ? state.sources : [];
        return '<article class="settings-card indexed-files-card"><strong>Indexed files</strong><span>' + sources.length + (sources.length === 1 ? ' file' : ' files') + ' indexed for search: your documents, wiki pages and source files. Your documents, with what the agent learned from them, are in Inbox → All documents.</span>' +
          (sources.length ? '<details><summary>' + (sources.length === 1 ? 'See it' : 'See the ' + sources.length + ' files') + '</summary><ul class="indexed-files">' + sources.slice(0, 500).map((source) =>
            '<li><b>' + escapeHtml(source.title || source.id) + '</b><span>' + escapeHtml([source.sourceType || "source", source.status || "", (source.chunkCount || 0) + " chunks"].filter(Boolean).join(" · ")) + '</span><code>' + escapeHtml(source.rawPath || source.originUri || source.id) + '</code></li>').join("") +
            (sources.length > 500 ? '<li>and ' + (sources.length - 500) + ' more</li>' : '') + '</ul></details>' : '') + '</article>';
      }

      /** The person you are in the memory: one of its person cards, or a new one. The agent also sets it when you say who you are. */
      function youCard() {
        const people = (state.entities || []).filter((entity) => entity.kind === "person")
          .sort((left, right) => String(left.label || left.id).localeCompare(String(right.label || right.id)));
        const selfNode = (state.graph?.nodes || []).find((node) => node.meta?.self);
        const self = selfNode ? entityRefForNode(selfNode) : "";
        const options = (self ? "" : '<option value="" selected>Not chosen yet</option>') +
          people.map((person) => '<option value="person:' + escapeAttr(person.id) + '"' + ("person:" + person.id === self ? " selected" : "") + '>' + escapeHtml(person.label || person.id) + '</option>').join("") +
          '<option value="new">Someone new…</option>';
        return '<article class="settings-card you-card"><strong>You</strong><span>The person you are in the memory. Your card stays at the top of the graph, linked to what you carry, and Me in the graph shows your perimeter. The agent also sets it when you tell it who you are.</span>' +
          '<div class="you-field"><select class="control" data-you-select aria-label="You">' + options + '</select></div>' +
          '<div class="you-field" data-you-new hidden><input class="control" data-you-name placeholder="Your name" aria-label="Your name"><button type="button" class="action" data-you-save>Save</button></div></article>';
      }

      /** The products of the memory, with the ones you carry (focus level primary) ticked. */
      function myProductsCard() {
        const products = new Map();
        for (const entity of state.entities || []) if (entity.kind === "product") products.set("product:" + entity.id, { label: entity.label || entity.id, mine: entity.focusLevel === "primary" });
        for (const node of state.graph?.nodes || []) {
          if (node.type !== "product") continue;
          const ref = entityRefForNode(node);
          if (!ref) continue;
          const known = products.get(ref);
          products.set(ref, { label: known?.label || node.label || ref, mine: Boolean(known?.mine || node.meta?.focusLevel === "primary") });
        }
        const rows = [...products.entries()].sort((left, right) => Number(right[1].mine) - Number(left[1].mine) || String(left[1].label).localeCompare(String(right[1].label)))
          .map(([ref, product]) => '<label class="my-product"><input type="checkbox" data-my-product="' + escapeAttr(ref) + '" data-label="' + escapeAttr(product.label) + '"' + (product.mine ? " checked" : "") + '><span>' + escapeHtml(product.label) + '</span></label>').join("");
        return '<article class="settings-card my-products-card"><strong>My products</strong><span>The products you carry. In Product, Tasks and Notes, filters and groups by product show only them; the rest gathers under Other products. The Memory page is for exploring: it keeps every product, and there Me with Products only shows just yours.</span>' +
          (rows ? '<div class="my-products">' + rows + '</div>' : '<span>No product in the memory yet.</span>') + '</article>';
      }

      // Colours offered to custom entity kinds: the extended palette of Vitamin Play,
      // resolved to the value saved with the kind.
      const TAXONOMY_COLOR_POOL = ["cobalt", "green", "turquoise", "purple", "pink", "orange", "red", "yellow", "grey"]
        .map((hue) => window.vitaminPlay.tokenColor("--vp-semantic-color-extended-" + hue));

      function renderTaxonomy() {
        const root = document.querySelector("#taxonomyBody");
        if (!root) return;
        const model = taxonomyModel();
        const entityCount = model.entityKinds.filter((kind) => !kind.aliasOf).length;
        const relationCount = model.relationTypes.filter((type) => !type.aliasOf).length;
        let html = '<div class="tax-tabs">' +
          '<button data-tax="tab" data-tab="entities"' + (taxonomyUi.tab === "entities" ? ' class="active"' : "") + '>Entity types (' + entityCount + ')</button>' +
          '<button data-tax="tab" data-tab="relations"' + (taxonomyUi.tab === "relations" ? ' class="active"' : "") + '>Relation types (' + relationCount + ')</button>' +
          '</div>';
        html += taxonomyUi.tab === "entities" ? taxonomyEntityPaneHtml(model) : taxonomyRelationPaneHtml(model);
        root.innerHTML = html;
        bindTaxonomyActions(root);
      }

      function taxonomyKindLabel(kind) {
        if (!kind.builtin) return kind.label || kind.id;
        return typeLabel(kind.id).replace(/ies$/, "y").replace(/([a-rt-z])s$/, "$1");
      }

      function taxonomyKindRowHtml(kind, model) {
        const isAliased = Boolean(kind.aliasOf);
        const dotColor = kind.builtin ? (colors[kind.id] || colors.capture) : (kind.color || colors.capture);
        const info = kind.builtin ? TAXONOMY_KIND_INFO[kind.id] : undefined;
        const description = kind.description || info?.[1] || "";
        let actions = "";
        if (isAliased) {
          actions = '<span class="tax-usage">alias → ' + escapeHtml(kind.aliasOf) + '</span>' +
            '<div class="tax-actions"><button class="action" data-tax="unaliasKind" data-id="' + escapeAttr(kind.id) + '" title="Stop redirecting this type">Un-alias</button></div>';
        } else if (kind.core) {
          actions = '<span class="tax-lock" title="OneAgent relies on this type: it cannot be merged or deleted.">🔒</span>';
        } else if (kind.builtin) {
          actions = '<div class="tax-actions"><button class="action" data-tax="openMergeKind" data-id="' + escapeAttr(kind.id) + '" title="Move its entities to another type">Merge…</button></div>';
        } else {
          actions = '<div class="tax-actions">' +
            '<button class="action" data-tax="editKind" data-id="' + escapeAttr(kind.id) + '" title="Edit label, color, description">✎</button>' +
            '<button class="action" data-tax="openMergeKind" data-id="' + escapeAttr(kind.id) + '" title="Move its entities to another type">Merge…</button>' +
            '<button class="action danger" data-tax="deleteKind" data-id="' + escapeAttr(kind.id) + '" data-count="' + escapeAttr(String(kind.count || 0)) + '" title="' + (kind.count ? "Entities still use this type — opens merge" : "Delete this type") + '">🗑</button>' +
            '</div>';
        }
        return '<div class="tax-row">' +
          '<span class="tax-dot" style="background:' + escapeAttr(dotColor) + '"></span>' +
          '<div class="tax-main"><div class="tax-title"><b>' + escapeHtml(info?.[0] || taxonomyKindLabel(kind)) + '</b><code>' + escapeHtml(kind.id) + '</code></div>' +
          (description ? '<p class="tax-desc">' + escapeHtml(description) + '</p>' : "") +
          '</div>' +
          '<span class="tax-usage' + (kind.count ? '' : ' none') + '">' + (kind.count ? escapeHtml(String(kind.count)) + ' entit' + (kind.count === 1 ? "y" : "ies") : 'none yet') + '</span>' +
          actions +
          '</div>' +
          (taxonomyUi.mergeKindId === kind.id ? taxonomyMergeKindBoxHtml(kind, model) : "");
      }

      function taxonomyMergeKindBoxHtml(kind, model) {
        // Sensible targets first: custom kinds, then vocabulary built-ins, then core
        // (minus the oneagent fallback, which should never absorb a whole type).
        const candidates = model.entityKinds
          .filter((entry) => !entry.aliasOf && entry.id !== kind.id && entry.id !== "oneagent")
          .sort((left, right) => (Number(left.builtin) - Number(right.builtin)) || (Number(left.core) - Number(right.core)));
        const options = candidates
          .map((entry) => '<option value="' + escapeAttr(entry.id) + '">' + escapeHtml(taxonomyKindLabel(entry) + " (" + (entry.builtin ? "built-in" : "custom") + ")") + '</option>')
          .join("");
        const explanation = kind.builtin
          ? "Its " + (kind.count || 0) + " entities are retyped. The built-in type is not deleted — it becomes an <b>alias</b>: anything still emitting it is converted automatically. Reversible (un-alias)."
          : "Its " + (kind.count || 0) + " entities are retyped and the custom type disappears. Color, graph filters and the curation prompt follow.";
        return '<div class="tax-box">' +
          '<p>Merge <b>' + escapeHtml(kind.label || kind.id) + '</b> into another type. ' + explanation + '</p>' +
          '<div class="tax-box-row"><span>Merge into</span><select id="taxMergeKindTarget">' + options + '</select>' +
          '<button class="action" data-tax="confirmMergeKind" data-id="' + escapeAttr(kind.id) + '" data-builtin="' + (kind.builtin ? "1" : "") + '">Merge type</button>' +
          '<button class="action" data-tax="closeMergeKind">Cancel</button></div>' +
          '</div>';
      }

      function taxonomyKindFormHtml(model) {
        const editing = taxonomyUi.editKindId ? model.entityKinds.find((kind) => kind.id === taxonomyUi.editKindId) : undefined;
        const customCount = model.entityKinds.filter((kind) => !kind.builtin).length;
        const selectedColor = (editing && editing.color) || TAXONOMY_COLOR_POOL[customCount % TAXONOMY_COLOR_POOL.length];
        const swatches = TAXONOMY_COLOR_POOL.map((color) =>
          '<button type="button" class="tax-swatch' + (color.toLowerCase() === String(selectedColor).toLowerCase() ? " sel" : "") + '" data-tax="swatch" data-color="' + escapeAttr(color) + '" style="background:' + escapeAttr(color) + '"></button>'
        ).join("");
        return '<div class="tax-form">' +
          '<div class="entity-edit-grid">' +
          '<div class="field"><label>Label</label><input id="taxKindLabel" maxlength="60" value="' + escapeAttr(editing ? (editing.label || editing.id) : "") + '" placeholder="OKR"></div>' +
          '<div class="field"><label>Id (slug)</label><input value="' + escapeAttr(editing ? editing.id : "auto from label") + '" disabled></div>' +
          '</div>' +
          '<div class="field"><label>Color</label><div class="tax-swatches">' + swatches + '</div></div>' +
          '<div class="field"><label>When to use *</label><textarea id="taxKindDescription" maxlength="600" placeholder="Quarterly personal or team objective with measurable key results. Use when a capture is about a dated objective, not a product feature.">' + escapeHtml(editing ? (editing.description || "") : "") + '</textarea>' +
          '<span class="hint"><b>⚠ Injected into the curation prompt</b> — this text teaches the agent when to classify into this type.</span></div>' +
          '<div class="detail-actions"><button class="action" data-tax="cancelKindForm">Cancel</button>' +
          '<button class="action" data-tax="saveKind"' + (editing ? ' data-id="' + escapeAttr(editing.id) + '"' : "") + '>' + (editing ? "Save type" : "Create type") + '</button></div>' +
          '</div>';
      }

      // Settings → Memory types: the built-in types grouped by what they are for, in plain words.
      const TAXONOMY_KIND_GROUPS = [
        ["Work items", "What you follow in Product. Each moves from step to step on its own, as it is filled in.", ["problem", "feature"]],
        ["Products and organisation", "What your work belongs to, and who you work with.", ["product", "repository", "project", "team", "domain", "subdomain", "person"]],
        ["Objectives and progress", "What you aim for and how it is measured.", ["mission", "okr", "kpi", "practice"]],
        ["Knowledge", "What you learn and keep.", ["discovery", "insight", "oneagent"]]
      ];
      // Older built-ins: reading a document no longer proposes them. Existing entities keep working.
      const TAXONOMY_OLDER_KINDS = ["initiative"];
      const TAXONOMY_KIND_INFO = {
        problem: ["Work item", "Something you follow until it is done: its problem, its solution, and what is good to know, such as who asked or who you wait for."],
        feature: ["Sub-item", "A part of a work item, with its own solution and its own delivery."],
        product: ["Product", "A product you or your teams carry."],
        repository: ["Repository", "A code repository of a product."],
        project: ["Project", "A cross-product effort, often another team's, that products and work items contribute to."],
        team: ["Team", "A team, with its members and what it owns."],
        domain: ["Domain", "A business domain that groups subdomains and products."],
        subdomain: ["Subdomain", "A part of a domain."],
        person: ["Person", "Someone you work with."],
        mission: ["Mission", "Your mission and what you are expected to achieve."],
        okr: ["OKR", "An objective with its key results."],
        kpi: ["KPI", "A measure followed over time."],
        practice: ["Practice", "A way of working you or your team apply."],
        discovery: ["Study", "How you learn on a problem or a solution, from a template."],
        insight: ["Insight", "A learning or a verbatim worth keeping."],
        oneagent: ["General", "What fits no other type yet."],
        initiative: ["Initiative", "A large effort above projects. Reading a document no longer proposes one. Your initiatives keep working; merge them into Project when you are ready."]
      };

      function taxonomyEntityPaneHtml(model) {
        const customs = model.entityKinds.filter((kind) => !kind.builtin);
        const builtins = new Map(model.entityKinds.filter((kind) => kind.builtin).map((kind) => [kind.id, kind]));
        const placed = new Set();
        const section = (title, text, kinds, extra, form) => {
          const rows = kinds.map((kind) => { placed.add(kind.id); return taxonomyKindRowHtml(kind, model); }).join("");
          return '<section class="tax-group"><div class="tax-sec-head"><div><h3>' + escapeHtml(title) + ' <span class="tax-count">' + kinds.length + '</span></h3><p>' + escapeHtml(text) + '</p></div>' + (extra || "") + '</div>' + (form || "") + rows + '</section>';
        };
        let html = '<p class="tax-intro">Each entity of your memory has a type. The agent uses them to sort what it reads. Built-in types come with OneAgent; you can add your own.</p>';
        html += TAXONOMY_KIND_GROUPS.map(([title, text, ids]) => section(title, text, ids.map((id) => builtins.get(id)).filter(Boolean))).join("");
        html += section("Your types", customs.length ? "Types you added. The agent uses their description to know when to use them." : "None yet. Add one when an entity fits none of the types above.", customs,
          '<button class="action" data-tax="newKind">+ New type</button>', taxonomyUi.kindFormOpen || taxonomyUi.editKindId ? taxonomyKindFormHtml(model) : "");
        const older = [...TAXONOMY_OLDER_KINDS.map((id) => builtins.get(id)).filter(Boolean), ...[...builtins.values()].filter((kind) => !placed.has(kind.id) && !TAXONOMY_OLDER_KINDS.includes(kind.id))];
        if (older.length) html += section("Older types", "Kept for the entities that still use them.", older);
        return html;
      }

      function taxonomyRelationPaneHtml(model) {
        const detected = model.detectedCustomRelations;
        const customs = model.relationTypes.filter((type) => !type.builtin);
        const aliases = Object.entries(model.relationTypeAliases);
        let html = '<div class="tax-banner">Custom relations already work with the <b>custom:</b> prefix — here you formalize them: label, category (for the graph filters) and reading direction.</div>';
        if (detected.length) {
          html += '<div class="tax-sec-head"><label>Detected in your data · ' + detected.length + '</label></div>';
          html += detected.map((entry) =>
            '<div class="tax-row"><span class="tax-dot"></span>' +
            '<div class="tax-main"><div class="tax-title"><b>' + escapeHtml(entry.type) + '</b></div><p class="tax-desc">Created on the fly by the agent, never formalized.</p></div>' +
            '<span class="tax-usage">' + escapeHtml(String(entry.count)) + ' relation' + (entry.count === 1 ? "" : "s") + '</span>' +
            '<div class="tax-actions"><button class="action" data-tax="formalize" data-type="' + escapeAttr(entry.type) + '">Formalize</button></div></div>'
          ).join("");
        }
        html += '<div class="tax-sec-head"><label>Custom types · ' + customs.length + '</label><button class="action" data-tax="newRelation">+ New relation type</button></div>';
        if (taxonomyUi.relFormOpen || taxonomyUi.formalizeType) {
          html += taxonomyRelationFormHtml();
        }
        html += customs.map((type) =>
          '<div class="tax-row"><span class="tax-dot" style="background:var(--blue)"></span>' +
          '<div class="tax-main"><div class="tax-title"><b>' + escapeHtml(type.type) + '</b><code>' + escapeHtml(type.category) + '</code></div>' +
          (type.reading ? '<p class="tax-desc">' + escapeHtml(type.reading) + '</p>' : "") + '</div>' +
          '<span class="tax-usage">' + escapeHtml(String(type.count || 0)) + ' relation' + (type.count === 1 ? "" : "s") + '</span>' +
          '<span class="tax-badge custom">custom</span>' +
          '<div class="tax-actions"><button class="action" data-tax="openMergeRel" data-type="' + escapeAttr(type.type) + '">⇄ Merge</button></div></div>' +
          (taxonomyUi.mergeRelType === type.type ? taxonomyMergeRelBoxHtml(type, model) : "")
        ).join("") || (taxonomyUi.relFormOpen || taxonomyUi.formalizeType ? "" : '<p class="summary" style="margin:0">No formalized custom relation types yet.</p>');
        if (aliases.length) {
          html += '<div class="tax-sec-head"><label>Merged types (aliases) · ' + aliases.length + '</label></div>';
          html += aliases.map(([from, alias]) =>
            '<div class="tax-row"><span class="tax-dot"></span>' +
            '<div class="tax-main"><div class="tax-title"><b>' + escapeHtml(from) + '</b><code>→ ' + escapeHtml(alias.into) + (alias.swapDirection ? " (swapped)" : "") + '</code></div></div>' +
            '<div class="tax-actions"><button class="action" data-tax="unaliasRelation" data-type="' + escapeAttr(from) + '">Un-alias</button></div></div>'
          ).join("");
        }
        const vocab = model.relationTypes.filter((type) => type.builtin && !type.aliasOf);
        const categories = [["structural", "Structure"], ["work", "Work"], ["people", "People"], ["practice_mission", "Practice & mission"]];
        html += '<div class="tax-sec-head"><label>Vocabulary · ' + vocab.length + ' built-in</label></div>';
        html += categories.map(([key, label]) =>
          '<p class="tax-relgroup"><b>' + escapeHtml(label) + '</b> · ' + escapeHtml(vocab.filter((type) => type.category === key).map((type) => type.type).join(", ")) + '</p>'
        ).join("");
        return html;
      }

      function taxonomyRelationFormHtml() {
        const prefill = taxonomyUi.formalizeType ? taxonomyUi.formalizeType.replace(/^custom:/, "") : "";
        return '<div class="tax-form">' +
          '<div class="entity-edit-grid">' +
          '<div class="field"><label>Type *</label><input id="taxRelType" maxlength="60" value="' + escapeAttr(prefill) + '" placeholder="informed_by"></div>' +
          '<div class="field"><label>Category</label><select id="taxRelCategory"><option value="structural">Structure</option><option value="work" selected>Work</option><option value="people">People</option><option value="practice_mission">Practice &amp; mission</option></select></div>' +
          '</div>' +
          '<div class="field"><label>Reading direction</label><input id="taxRelReading" maxlength="200" placeholder="A informed_by B reads: A is informed by B">' +
          '<span class="hint">Shown in the relation composer and injected into the curation prompt.</span></div>' +
          (taxonomyUi.formalizeType ? '<p class="hint" style="margin:0">Formalizing <b>' + escapeHtml(taxonomyUi.formalizeType) + '</b>: its existing relations are remapped onto the new type.</p>' : "") +
          '<div class="detail-actions"><button class="action" data-tax="cancelRelForm">Cancel</button>' +
          '<button class="action" data-tax="saveRelation"' + (taxonomyUi.formalizeType ? ' data-absorb="' + escapeAttr(taxonomyUi.formalizeType) + '"' : "") + '>' + (taxonomyUi.formalizeType ? "Formalize type" : "Create type") + '</button></div>' +
          '</div>';
      }

      function taxonomyMergeRelBoxHtml(type, model) {
        const options = model.relationTypes
          .filter((entry) => !entry.aliasOf && entry.type !== type.type)
          .map((entry) => '<option value="' + escapeAttr(entry.type) + '">' + escapeHtml(entry.type + " (" + entry.category + ")") + '</option>')
          .join("");
        return '<div class="tax-box">' +
          '<p>Merge <b>' + escapeHtml(type.type) + '</b> into a vocabulary type: its ' + (type.count || 0) + ' relation(s) are remapped, the type disappears.</p>' +
          '<div class="tax-box-row"><span>Merge into</span><select id="taxMergeRelTarget">' + options + '</select>' +
          '<label><input type="checkbox" id="taxMergeRelSwap"> swap source ↔ target</label></div>' +
          '<div class="tax-box-row"><button class="action" data-tax="confirmMergeRel" data-type="' + escapeAttr(type.type) + '">Merge type</button>' +
          '<button class="action" data-tax="closeMergeRel">Cancel</button></div>' +
          '</div>';
      }

      function bindTaxonomyActions(root) {
        root.querySelectorAll("[data-tax]").forEach((button) => button.addEventListener("click", () => {
          const action = button.dataset.tax;
          if (action === "tab") {
            taxonomyUi.tab = button.dataset.tab;
            renderTaxonomy();
          } else if (action === "newKind") {
            taxonomyUi.kindFormOpen = !taxonomyUi.kindFormOpen;
            taxonomyUi.editKindId = undefined;
            renderTaxonomy();
          } else if (action === "editKind") {
            taxonomyUi.editKindId = button.dataset.id;
            taxonomyUi.kindFormOpen = false;
            renderTaxonomy();
          } else if (action === "cancelKindForm") {
            taxonomyUi.kindFormOpen = false;
            taxonomyUi.editKindId = undefined;
            renderTaxonomy();
          } else if (action === "swatch") {
            root.querySelectorAll(".tax-swatch").forEach((swatch) => swatch.classList.toggle("sel", swatch === button));
          } else if (action === "saveKind") {
            const label = document.querySelector("#taxKindLabel")?.value?.trim() || "";
            const description = document.querySelector("#taxKindDescription")?.value?.trim() || "";
            const color = root.querySelector(".tax-swatch.sel")?.dataset.color || "";
            if (!label || !description) return;
            const editingId = button.dataset.id;
            if (editingId) {
              vscode?.postMessage({ type: "taxonomyAction", action: "updateKind", id: editingId, label, color, description });
            } else {
              vscode?.postMessage({ type: "taxonomyAction", action: "addKind", id: label, label, color, description });
            }
            taxonomyUi.kindFormOpen = false;
            taxonomyUi.editKindId = undefined;
          } else if (action === "openMergeKind") {
            taxonomyUi.mergeKindId = taxonomyUi.mergeKindId === button.dataset.id ? undefined : button.dataset.id;
            renderTaxonomy();
          } else if (action === "closeMergeKind") {
            taxonomyUi.mergeKindId = undefined;
            renderTaxonomy();
          } else if (action === "confirmMergeKind") {
            const target = document.querySelector("#taxMergeKindTarget")?.value || "";
            if (!target) return;
            vscode?.postMessage({ type: "taxonomyAction", action: "mergeKind", from: button.dataset.id, into: target, builtin: Boolean(button.dataset.builtin) });
            taxonomyUi.mergeKindId = undefined;
          } else if (action === "deleteKind") {
            if (Number(button.dataset.count || 0) > 0) {
              taxonomyUi.mergeKindId = button.dataset.id;
              renderTaxonomy();
              return;
            }
            vscode?.postMessage({ type: "taxonomyAction", action: "deleteKind", id: button.dataset.id });
          } else if (action === "unaliasKind") {
            vscode?.postMessage({ type: "taxonomyAction", action: "unaliasKind", id: button.dataset.id });
          } else if (action === "formalize") {
            taxonomyUi.formalizeType = button.dataset.type;
            taxonomyUi.relFormOpen = false;
            renderTaxonomy();
          } else if (action === "newRelation") {
            taxonomyUi.relFormOpen = !taxonomyUi.relFormOpen;
            taxonomyUi.formalizeType = undefined;
            renderTaxonomy();
          } else if (action === "cancelRelForm") {
            taxonomyUi.relFormOpen = false;
            taxonomyUi.formalizeType = undefined;
            renderTaxonomy();
          } else if (action === "saveRelation") {
            const relationType = document.querySelector("#taxRelType")?.value?.trim() || "";
            if (!relationType) return;
            vscode?.postMessage({
              type: "taxonomyAction",
              action: "addRelation",
              relationType,
              category: document.querySelector("#taxRelCategory")?.value || "work",
              reading: document.querySelector("#taxRelReading")?.value?.trim() || "",
              absorb: button.dataset.absorb || ""
            });
            taxonomyUi.relFormOpen = false;
            taxonomyUi.formalizeType = undefined;
          } else if (action === "openMergeRel") {
            taxonomyUi.mergeRelType = taxonomyUi.mergeRelType === button.dataset.type ? undefined : button.dataset.type;
            renderTaxonomy();
          } else if (action === "closeMergeRel") {
            taxonomyUi.mergeRelType = undefined;
            renderTaxonomy();
          } else if (action === "confirmMergeRel") {
            const target = document.querySelector("#taxMergeRelTarget")?.value || "";
            if (!target) return;
            vscode?.postMessage({
              type: "taxonomyAction",
              action: "mergeRelation",
              from: button.dataset.type,
              into: target,
              swap: Boolean(document.querySelector("#taxMergeRelSwap")?.checked)
            });
            taxonomyUi.mergeRelType = undefined;
          } else if (action === "unaliasRelation") {
            vscode?.postMessage({ type: "taxonomyAction", action: "unaliasRelation", from: button.dataset.type });
          }
        }));
      }

      function githubBackupCard() {
        const backup = state.githubBackup || {};
        const when = (iso) => { const date = iso ? new Date(iso) : null; return date && !isNaN(date) ? date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : ""; };
        const frequency = ({ 1: "every hour", 6: "every 6 hours", 12: "every 12 hours", 24: "every day", 72: "every 3 days", 168: "every week" })[backup.everyHours] || (backup.everyHours ? "every " + backup.everyHours + " h" : "");
        const button = (action, label) => '<button class="action" data-setting-action="' + action + '">' + label + '</button>';
        if (!backup.configured) {
          return '<article class="settings-card" id="githubBackupCard"><strong>GitHub backup</strong><span>Not set up</span>' +
            '<span>Sends the memory to a private GitHub repository automatically, so you get it back if this computer breaks down. Nothing is sent when the memory has not changed.</span>' +
            '<div class="proposal-actions">' + button("setupGitHubBackup", "Set up") + button("restoreFromGitHub", "Restore from GitHub") + '</div></article>';
        }
        const status = backup.status || {};
        const last = status.lastResult === "failed"
          ? '<span class="backup-failed" role="status">Failed on ' + escapeHtml(when(status.lastAttemptAt)) + ': ' + escapeHtml(status.lastError || "unknown error") + '</span>'
          : status.lastSuccessAt ? '<span>Last backup: ' + escapeHtml(when(status.lastSuccessAt)) + (status.lastResult === "unchanged" ? " (nothing new)" : "") + '</span>'
          : '<span>No successful backup yet.</span>';
        return '<article class="settings-card" id="githubBackupCard"><strong>GitHub backup</strong>' +
          '<span>' + escapeHtml(backup.repository || "") + ' · ' + (backup.enabled ? escapeHtml(frequency) : "turned off") + '</span>' + last +
          (backup.enabled && backup.nextAt ? '<span>Next: ' + escapeHtml(when(backup.nextAt)) + '</span>' : '') +
          '<div class="proposal-actions">' + button("backupToGitHubNow", "Back up now") + button("setupGitHubBackup", "Edit") +
          button("toggleGitHubBackup", backup.enabled ? "Turn off" : "Turn on again") + button("restoreFromGitHub", "Restore from GitHub") + '</div></article>';
      }

      function renderSettingsDetail() {
        if (document.querySelector("#captureContent")) return;
        detailWindows.render("settings", renderSettingsDetailContent);
      }
      function renderSettingsDetailContent() {
        const version = state.extensionVersion || "unknown";
        const diagnostics = state.diagnostics || {};
        const counts = diagnostics.counts || {};
        document.querySelector("#settingsDetail").innerHTML =
          '<div class="task-detail">' +
          '<div class="metrics"><div class="metric"><span>Extension</span><strong>OneAgent ' + escapeHtml(version) + '</strong></div><div class="metric"><span>Mode</span><strong>local-first</strong></div></div>' +
          '<div class="metrics"><div class="metric"><span>Search</span><strong>SQLite full-text</strong></div><div class="metric"><span>Indexed chunks</span><strong>' + escapeHtml(String(counts.chunks || 0)) + '</strong></div></div>' +
          '<p class="summary">Markdown pages are indexed locally. No model server is required.</p>' +
          '<div class="action-group"><div class="side-head" style="padding:0"><h2>Diagnostics</h2><span class="chip" id="diagCount">0</span></div><div class="diagnostic-list" id="diagnostics"></div></div>' +
          settingsGroup("Knowledge", [
            { action: "upsertEntity", label: "Add or edit entity" },
            { action: "deleteEntity", label: "Delete entity" },
            { action: "upsertEntityLink", label: "Add or edit relation" },
            { action: "deleteEntityLink", label: "Delete relation" }
          ]) +
          settingsGroup("Capture & wiki", [
            { action: "showCaptureForm", label: "Capture memory" },
            { action: "reingestAllCaptures", label: "Reingest all" },
            { action: "reingestFailedCaptures", label: "Reingest failed" },
            { action: "openCapturesFolder", label: "Open captures folder" }
          ]) +
          settingsGroup("Runtime", [
            { action: "diagnoseRuntime", label: "Diagnose" },
            { action: "runIngestionSmokeTest", label: "Smoke test" },
            { action: "refresh", label: "Refresh cockpit" },
            { action: "refreshGraphify", label: "Refresh Graphify" },
            { action: "openOutput", label: "Open output" },
            { action: "resetMemory", label: "Reset test data" }
          ]) +
          settingsGroup("Updates", [
            { action: "checkForUpdates", label: "Check for updates" }
          ]) +
          '</div>';
        bindSettingsActions(document.querySelector("#settingsDetail"));
      }

      function settingsGroup(title, actions) {
        return '<div class="action-group"><label>' + escapeHtml(title) + '</label><div class="proposal-actions">' +
          actions.map((entry) => '<button class="action" data-setting-action="' + escapeAttr(entry.action) + '">' + escapeHtml(entry.label) + '</button>').join("") +
          '</div></div>';
      }

      function bindSettingsActions(root) {
        root.querySelectorAll("[data-setting-action]").forEach((button) => {
          button.addEventListener("click", () => {
            if (button.dataset.settingAction === "showCaptureForm") {
              renderCaptureForm();
              return;
            }
            if (detailWindows.isOpen("settings") && !detailWindows.requestClose()) return;
            vscode?.postMessage({ type: button.dataset.settingAction });
          });
        });
      }

      const CAPTURE_CONTENT_TYPES = ["raw_input", "document", "note", "meeting", "user_interview", "one_to_one", "monthly_update", "mission_review", "feedback", "development_plan", "idea", "feature_idea", "feature_request", "insight", "research", "strategy", "okr", "guide", "best_practice", "decision", "risk", "question", "flow"];
      const CAPTURE_RELATION_TYPES = ["related_to", "scoped_to", "impacts", "informs", "requested_by", "reported_by", "reviewer", "stakeholder_of", "applies_practice", "development_area", "discussed_in", "owned_by", "drives", "supports", "blocks", "implements", "validates"];
      const TASK_RELATION_TYPES = [
        { value: "concerns", label: "concerns" },
        { value: "requested_by", label: "asked by" },
        { value: "needed_for", label: "needed for" },
        { value: "depends_on", label: "depends on" },
        { value: "blocked_by", label: "blocked by" },
        { value: "blocks", label: "blocks" },
        { value: "owned_by", label: "owned by" },
        { value: "reviewer", label: "reviewed by" },
        { value: "stakeholder_of", label: "stakeholder of" },
        { value: "supports", label: "supports" },
        { value: "implements", label: "implements" },
        { value: "validates", label: "validates" },
        { value: "related_to", label: "related to" },
        { value: "follows_up", label: "follows up" }
      ];

      function captureEntities() {
        const entities = (state.entities || []).slice();
        if (!entities.some((entity) => entity.kind === "oneagent" && entity.id === "oneagent")) {
          entities.unshift({ kind: "oneagent", id: "oneagent", label: "OneAgent" });
        }
        return entities;
      }

      function renderCaptureForm(prefillPrimary) {
        if (!detailWindows.open("settings", "capture", "Capture information")) return;
        const entities = captureEntities();
        const related = [];
        const primaryDefault = prefillPrimary || "oneagent:oneagent";
        document.querySelector("#settingsDetail").innerHTML =
          '<div class="task-detail">' +
          '<div class="detail-title"><b>Paste into memory</b><span>generic capture</span></div>' +
          '<p class="summary">Paste any content. OneAgent writes it as Markdown under .work-memory/captures, classifies it on a primary entity plus typed related entities, then ingests it.</p>' +
          customMenuHtml("captureType", "Content type", CAPTURE_CONTENT_TYPES, "raw_input") +
          entityMenuHtml("capturePrimary", "Primary entity — where it lives", entities, primaryDefault) +
          '<div class="field"><label>Related entities — what else it concerns</label></div>' +
          entityMenuHtml("captureRelEntity", "Entity", entities, (entities[0] ? entities[0].kind + ":" + entities[0].id : "oneagent:oneagent")) +
          customMenuHtml("captureRelType", "Relation", CAPTURE_RELATION_TYPES, "related_to") +
          '<div class="detail-actions"><button class="action" id="addRelated">Add related entity</button></div>' +
          '<input type="hidden" id="captureRelated" value="[]"><div class="chips" id="relatedChips"></div>' +
          '<div class="field"><label>Title optional</label><input id="captureTitle" maxlength="180" placeholder="Auto-generated from the pasted content if empty"></div>' +
          '<div class="field"><label>Tags comma-separated</label><input id="captureTags" placeholder="fulfillment, routing"></div>' +
          '<div class="field"><label>Content</label><textarea id="captureContent" maxlength="250000" placeholder="Paste a transcript, Confluence page, Slack thread, flow description, idea, note or research here."></textarea></div>' +
          '<div class="detail-actions"><button class="action" id="cancelCapture">Cancel</button><button class="action" id="saveCapture">Save and ingest</button></div>' +
          '</div>';
        bindMenus(document.querySelector("#settingsDetail"));
        bindSettingsActions(document.querySelector("#settingsDetail"));

        function renderRelatedChips() {
          document.querySelector("#captureRelated").value = JSON.stringify(related);
          document.querySelector("#relatedChips").innerHTML = related.map((item, index) =>
            '<span class="chip">' + escapeHtml(item.ref) + ' · ' + escapeHtml(item.relation) + ' <button type="button" class="chip-x" data-rmrel="' + index + '" aria-label="remove">×</button></span>'
          ).join("");
          document.querySelectorAll("[data-rmrel]").forEach((button) => button.addEventListener("click", () => {
            related.splice(Number(button.dataset.rmrel), 1);
            renderRelatedChips();
          }));
        }

        document.querySelector("#addRelated").addEventListener("click", () => {
          const ref = document.querySelector("#captureRelEntity").value;
          const relation = document.querySelector("#captureRelType").value;
          if (ref && !related.some((item) => item.ref === ref && item.relation === relation)) {
            related.push({ ref, relation });
            renderRelatedChips();
          }
        });

        document.querySelector("#saveCapture").addEventListener("click", () => {
          const content = document.querySelector("#captureContent").value;
          const title = document.querySelector("#captureTitle").value.trim() || deriveCaptureTitle(content);
          if (!content.trim()) {
            document.querySelector("#captureContent").focus();
            return;
          }
          submitDetail({
            type: "captureGeneric",
            contentType: document.querySelector("#captureType").value,
            primary: document.querySelector("#capturePrimary").value,
            related,
            title,
            tags: document.querySelector("#captureTags").value,
            content
          });
        });
        document.querySelector("#cancelCapture").addEventListener("click", () => detailWindows.requestClose());
        detailWindows.markClean("settings");
      }

      function deriveCaptureTitle(content) {
        const heading = content.match(/^#\\s+(.+)$/m);
        const firstLine = heading?.[1] || content.split(/\\r?\\n/).find((line) => line.trim());
        return (firstLine || "Untitled capture").replace(/^[-*#\\s]+/, "").trim().slice(0, 180) || "Untitled capture";
      }

      function normalizeTaskStatus(status) {
        if (status === "blocked" || status === "ready" || status === "open" || status === "in_progress" || status === "done") return status;
        return "pending";
      }

      function taskLinksToText(links) {
        return (links || []).map((link) => {
          return [link.relationType, link.targetKind, link.targetId, link.label].filter(Boolean).join(":");
        }).join("\\n");
      }

      function taskRelationLabel(value) {
        const normalized = String(value || "").trim();
        return TASK_RELATION_TYPES.find((option) => option.value === normalized)?.label || normalized.replace(/_/g, " ");
      }

      function taskLinkEntityPickerHtml(prefix, entities) {
        const options = taskLinkEntityOptions(entities);
        const picker = taskLinkPickerStateFor(prefix, options);
        const selected = options.find((option) => option.ref === picker.selectedRef) || options[0];
        const selectedLabel = selected ? selected.text : "No entity available";
        const visibleGroups = taskLinkEntityGroups(options, picker);
        const totalVisible = visibleGroups.reduce((sum, group) => sum + group.visible.length, 0);
        const sections = visibleGroups.map((group) => {
          const collapsed = picker.collapsedKinds.has(group.kind);
          const body = !collapsed
            ? '<div class="task-link-section-body">' +
              '<input class="filter-search" data-task-link-kind-search="' + escapeAttr(prefix) + ':' + escapeAttr(group.kind) + '" aria-label="Search ' + escapeAttr(taskLinkKindLabel(group.kind)) + '" placeholder="Search ' + escapeAttr(taskLinkKindLabel(group.kind)) + '" value="' + escapeAttr(picker.categorySearches[group.kind] || "") + '">' +
              '<div class="task-link-options">' +
              (group.visible.length ? group.visible.slice(0, 120).map((option) =>
                '<button type="button" class="task-link-option' + (option.ref === picker.selectedRef ? " selected" : "") + '" data-task-link-select="' + escapeAttr(prefix) + '" data-ref="' + escapeAttr(option.ref) + '"><span>' + escapeHtml(option.label) + '</span><small>' + escapeHtml(option.id) + '</small></button>'
              ).join("") : '<div class="task-entity-filter-empty">No matching entity.</div>') +
              '</div>' +
              (group.visible.length > 120 ? '<div class="task-link-picker-summary">Showing 120 of ' + escapeHtml(String(group.visible.length)) + '. Refine the search.</div>' : '') +
              '</div>'
            : "";
          return '<section class="task-link-section">' +
            '<div class="task-link-section-head" data-task-link-toggle-kind="' + escapeAttr(prefix) + ':' + escapeAttr(group.kind) + '">' +
            '<button type="button" class="task-link-section-toggle"><span>' + escapeHtml(taskLinkKindLabel(group.kind)) + '</span><small>' + escapeHtml(String(group.visible.length)) + '/' + escapeHtml(String(group.count)) + '</small></button>' +
            '<span class="filter-section-caret">' + (collapsed ? "▼" : "▲") + '</span>' +
            '</div>' +
            body +
            '</section>';
        }).join("");
        return '<div class="field"><label id="' + escapeAttr(prefix) + 'TaskEntityFieldLabel">Entity</label><div class="task-link-picker' + (picker.open ? " open" : "") + '" data-task-link-picker="' + escapeAttr(prefix) + '">' +
          '<button type="button" class="menu-button" data-task-link-toggle="' + escapeAttr(prefix) + '" aria-labelledby="' + escapeAttr(prefix) + 'TaskEntityFieldLabel ' + escapeAttr(prefix) + 'TaskEntityLabel"><span id="' + escapeAttr(prefix) + 'TaskEntityLabel">' + escapeHtml(selectedLabel) + '</span><span class="menu-chevron">⌄</span></button>' +
          '<input type="hidden" id="' + escapeAttr(prefix) + 'TaskEntity" value="' + escapeAttr(selected?.ref || "") + '">' +
          '<div class="task-link-picker-panel">' +
          '<input class="filter-search" data-task-link-search="' + escapeAttr(prefix) + '" aria-label="Search all entities" placeholder="Search all entities" value="' + escapeAttr(picker.globalSearch) + '">' +
          '<div class="task-link-picker-summary">' + escapeHtml(String(totalVisible)) + '/' + escapeHtml(String(options.length)) + ' entities</div>' +
          (sections || '<div class="task-entity-filter-empty">No entities available.</div>') +
          '</div></div></div>';
      }

      function taskLinkEntityOptions(entities) {
        const seen = new Set();
        return (entities || [])
          .map((entity) => {
            const kind = String(entity.kind || "").trim();
            const id = String(entity.id || "").trim();
            if (!kind || !id) return undefined;
            const ref = kind + ":" + id;
            if (seen.has(ref)) return undefined;
            seen.add(ref);
            const label = String(entity.label || id);
            return {
              ref,
              kind,
              id,
              label,
              text: kind + " · " + label,
              searchText: (kind + " " + id + " " + label + " " + ref).toLowerCase()
            };
          })
          .filter(Boolean)
          .sort((left, right) => {
            const leftKind = typeOrder.indexOf(left.kind);
            const rightKind = typeOrder.indexOf(right.kind);
            const leftOrder = leftKind === -1 ? 999 : leftKind;
            const rightOrder = rightKind === -1 ? 999 : rightKind;
            return leftOrder - rightOrder || left.kind.localeCompare(right.kind) || left.label.localeCompare(right.label);
          });
      }

      function taskLinkPickerStateFor(prefix, options) {
        const picker = taskLinkPickerState[prefix] || {
          selectedRef: "",
          open: false,
          globalSearch: "",
          categorySearches: {},
          collapsedKinds: new Set()
        };
        if (!(picker.collapsedKinds instanceof Set)) {
          picker.collapsedKinds = new Set(Array.isArray(picker.collapsedKinds) ? picker.collapsedKinds : []);
        }
        const refs = new Set(options.map((option) => option.ref));
        if (!picker.selectedRef || !refs.has(picker.selectedRef)) {
          const fallback = options.find((option) => option.ref === "oneagent:oneagent") || options[0];
          picker.selectedRef = fallback?.ref || "";
          const selectedKind = fallback?.kind || "";
          picker.collapsedKinds = new Set(options.map((option) => option.kind).filter((kind) => kind !== selectedKind));
        }
        taskLinkPickerState[prefix] = picker;
        return picker;
      }

      function taskLinkEntityGroups(options, picker) {
        const globalSearch = String(picker.globalSearch || "").trim().toLowerCase();
        const groups = new Map();
        for (const option of options) {
          if (!groups.has(option.kind)) groups.set(option.kind, { kind: option.kind, count: 0, visible: [] });
          const group = groups.get(option.kind);
          group.count += 1;
          const categorySearch = String(picker.categorySearches[option.kind] || "").trim().toLowerCase();
          const matchesGlobal = !globalSearch || option.searchText.includes(globalSearch);
          const matchesCategory = !categorySearch || option.searchText.includes(categorySearch);
          if (matchesGlobal && matchesCategory) group.visible.push(option);
        }
        return Array.from(groups.values()).filter((group) => group.visible.length || !globalSearch);
      }

      function taskLinkKindLabel(kind) {
        return String(kind || "entity").replace(/_/g, " ");
      }

      function renderTaskLinkPicker(prefix) {
        const root = document.querySelector('[data-task-link-picker="' + cssEscape(prefix) + '"]');
        if (!root) return;
        const entities = captureEntities();
        const wrapper = document.createElement("div");
        wrapper.innerHTML = taskLinkEntityPickerHtml(prefix, entities);
        const next = wrapper.querySelector('[data-task-link-picker="' + cssEscape(prefix) + '"]');
        if (next) {
          root.replaceWith(next);
          bindTaskLinkPicker(prefix);
        }
      }

      function renderTaskLinkChips(fieldId, chipsId) {
        const field = document.querySelector("#" + fieldId);
        const chips = document.querySelector("#" + chipsId);
        if (!field || !chips) return;
        const links = parseTaskLinksText(field.value);
        chips.innerHTML = links.length ? links.map((link, index) => {
          const ref = link.targetKind + ":" + link.targetId;
          const relation = link.relationType && link.relationType !== "concerns" ? '<small>' + escapeHtml(taskRelationLabel(link.relationType)) + '</small>' : "";
          return '<span class="td-link">' + relation + taskEntityPill(ref) + '<button type="button" class="chip-x" data-remove-task-link="' + escapeAttr(fieldId) + ':' + index + '" aria-label="' + escapeAttr("Remove the link to " + taskEntityName(ref)) + '">×</button></span>';
        }).join("") : '<span class="td-none">Nothing yet</span>';
        chips.querySelectorAll("[data-remove-task-link]").forEach((button) => {
          button.addEventListener("click", () => {
            const raw = button.dataset.removeTaskLink || "";
            const separator = raw.lastIndexOf(":");
            const targetFieldId = raw.slice(0, separator);
            const index = Number(raw.slice(separator + 1));
            const target = document.querySelector("#" + targetFieldId);
            if (!target || Number.isNaN(index)) return;
            const next = parseTaskLinksText(target.value);
            next.splice(index, 1);
            target.value = taskLinksToText(next);
            renderTaskLinkChips(fieldId, chipsId);
          });
        });
      }

      function bindTaskLinkSelector(prefix) {
        renderTaskLinkChips(prefix + "TaskLinks", prefix + "TaskLinkChips");
        bindTaskLinkPicker(prefix);
        document.querySelector("#" + prefix + "AddTaskLink")?.addEventListener("click", () => {
          const relation = document.querySelector("#" + prefix + "TaskRelation")?.value || "concerns";
          const ref = document.querySelector("#" + prefix + "TaskEntity")?.value || "";
          const [targetKind, ...targetIdParts] = ref.split(":");
          const targetId = targetIdParts.join(":");
          if (!relation || !targetKind || !targetId) return;
          const field = document.querySelector("#" + prefix + "TaskLinks");
          const links = parseTaskLinksText(field?.value || "");
          if (!links.some((link) => link.relationType === relation && link.targetKind === targetKind && link.targetId === targetId)) {
            links.push({ relationType: relation, targetKind, targetId });
          }
          if (field) field.value = taskLinksToText(links);
          renderTaskLinkChips(prefix + "TaskLinks", prefix + "TaskLinkChips");
        });
      }

      function bindTaskLinkPicker(prefix) {
        document.querySelector('[data-task-link-toggle="' + cssEscape(prefix) + '"]')?.addEventListener("click", (event) => {
          event.stopPropagation();
          const picker = taskLinkPickerStateFor(prefix, taskLinkEntityOptions(captureEntities()));
          picker.open = !picker.open;
          renderTaskLinkPicker(prefix);
          if (picker.open) {
            const field = document.querySelector('[data-task-link-search="' + cssEscape(prefix) + '"]');
            field?.focus();
            field?.setSelectionRange(field.value.length, field.value.length);
          }
        });
        document.querySelector('[data-task-link-search="' + cssEscape(prefix) + '"]')?.addEventListener("input", (event) => {
          const picker = taskLinkPickerStateFor(prefix, taskLinkEntityOptions(captureEntities()));
          picker.globalSearch = event.target.value.trim().toLowerCase();
          if (picker.globalSearch) picker.collapsedKinds.clear();
          picker.open = true;
          renderTaskLinkPicker(prefix);
          const field = document.querySelector('[data-task-link-search="' + cssEscape(prefix) + '"]');
          field?.focus();
          field?.setSelectionRange(field.value.length, field.value.length);
        });
        document.querySelectorAll("[data-task-link-kind-search]").forEach((input) => {
          const parsed = parseTaskLinkPickerScopedValue(input.dataset.taskLinkKindSearch || "");
          if (!parsed || parsed.prefix !== prefix) return;
          input.addEventListener("click", (event) => event.stopPropagation());
          input.addEventListener("input", () => {
            const picker = taskLinkPickerStateFor(prefix, taskLinkEntityOptions(captureEntities()));
            picker.categorySearches[parsed.value] = input.value.trim().toLowerCase();
            picker.open = true;
            renderTaskLinkPicker(prefix);
            const field = document.querySelector('[data-task-link-kind-search="' + cssEscape(prefix + ":" + parsed.value) + '"]');
            field?.focus();
            field?.setSelectionRange(field.value.length, field.value.length);
          });
        });
        document.querySelectorAll("[data-task-link-toggle-kind]").forEach((row) => {
          const parsed = parseTaskLinkPickerScopedValue(row.dataset.taskLinkToggleKind || "");
          if (!parsed || parsed.prefix !== prefix) return;
          row.addEventListener("click", () => {
            const picker = taskLinkPickerStateFor(prefix, taskLinkEntityOptions(captureEntities()));
            if (picker.collapsedKinds.has(parsed.value)) {
              picker.collapsedKinds.delete(parsed.value);
            } else {
              picker.collapsedKinds.add(parsed.value);
            }
            picker.open = true;
            renderTaskLinkPicker(prefix);
          });
        });
        document.querySelectorAll('[data-task-link-select="' + cssEscape(prefix) + '"]').forEach((button) => {
          button.addEventListener("click", (event) => {
            event.stopPropagation();
            const picker = taskLinkPickerStateFor(prefix, taskLinkEntityOptions(captureEntities()));
            picker.selectedRef = button.dataset.ref || "";
            picker.open = false;
            const field = document.querySelector("#" + prefix + "TaskEntity");
            if (field) field.value = picker.selectedRef;
            if (prefix === "newNote" || prefix === "editNote") {
              const editor = document.querySelector("#noteDetail");
              if (editor) editor.dataset.manualNoteEditorDirty = "true";
            }
            renderTaskLinkPicker(prefix);
          });
        });
      }

      function parseTaskLinkPickerScopedValue(value) {
        const separator = String(value || "").indexOf(":");
        if (separator < 1) return undefined;
        return { prefix: value.slice(0, separator), value: value.slice(separator + 1) };
      }

      function parseTaskLinksText(value) {
        return String(value || "")
          .split(/\\r?\\n/)
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => {
            const parts = line.split(":").map((part) => part.trim());
            return {
              relationType: parts[0] || "",
              targetKind: parts[1] || "",
              targetId: parts[2] || "",
              label: parts.slice(3).join(":") || undefined
            };
          })
          .filter((link) => link.relationType && link.targetKind && link.targetId);
      }

      function findTask(id) {
        if (!id) return undefined;
        return (state.tasks || []).find((task) => task.id === id);
      }

      function findInboxItem(id) {
        if (!id) return undefined;
        return [...(state.inbox || []), ...(state.graphChangeHistory || [])].find((item) => item.id === id);
      }

      function findCurationPackage(id) {
        if (!id) return undefined;
        const loaded = liveCurationPackageDetails().find((detail) => detail?.package?.id === id);
        if (loaded) return loaded;
        return state.curationPackageHistoryState?.available === false ? curationPackageDetailCache[id] : undefined;
      }

      function liveCurationPackageDetails(value = state) {
        return [...(value?.curationPackages || []), ...(value?.curationPackageHistory || [])];
      }

      function rememberCurationPackages(value) {
        for (const detail of liveCurationPackageDetails(value)) {
          if (detail?.package?.id) curationPackageDetailCache[detail.package.id] = detail;
        }
      }

      function isCurationPackageLoaded(id) {
        if (!id) return false;
        return liveCurationPackageDetails().some((detail) => detail?.package?.id === id);
      }

      function findObservationInCurationState(id) {
        if (!id) return undefined;
        for (const detail of liveCurationPackageDetails()) {
          const observation = (detail.observations || []).find((item) => item.id === id);
          if (observation) return { observation, detail, loaded: true };
        }
        if (state.curationPackageHistoryState?.available === false) {
          for (const detail of Object.values(curationPackageDetailCache)) {
            const observation = (detail.observations || []).find((item) => item.id === id);
            if (observation) return { observation, detail, loaded: false };
          }
        }
        return undefined;
      }

      function customMenuHtml(id, label, values, selected) {
        const options = values.map((value) => typeof value === "object" ? value : { value, label: value });
        const selectedOption = options.find((option) => option.value === selected) || { value: selected, label: selected };
        return '<div class="field"><label id="' + escapeAttr(id) + 'FieldLabel">' + escapeHtml(label) + '</label><div class="menu-control" data-menu-control="' + escapeAttr(id) + '">' +
          '<button type="button" class="menu-button" data-menu-button="' + escapeAttr(id) + '" aria-labelledby="' + escapeAttr(id) + 'FieldLabel ' + escapeAttr(id) + 'ValueLabel"><span id="' + escapeAttr(id) + 'ValueLabel" data-menu-label="' + escapeAttr(id) + '">' + escapeHtml(selectedOption.label) + '</span><span class="menu-chevron">⌄</span></button>' +
          '<input type="hidden" id="' + escapeAttr(id) + '" value="' + escapeAttr(selected) + '">' +
          '<div class="menu-options" role="listbox" data-menu-options="' + escapeAttr(id) + '">' + options.map((option) =>
            '<button type="button" class="menu-option' + (option.value === selected ? " selected" : "") + '" data-menu-option="' + escapeAttr(id) + '" data-value="' + escapeAttr(option.value) + '">' + escapeHtml(option.label) + '</button>'
          ).join("") + '</div></div></div>';
      }

      function entityMenuHtml(id, label, entities, selectedRef) {
        const options = entities.map((entity) => ({ ref: entity.kind + ":" + entity.id, text: entity.kind + " · " + (entity.label || entity.id) }));
        const selected = options.find((option) => option.ref === selectedRef) || options[0] || { ref: selectedRef, text: selectedRef };
        return '<div class="field"><label>' + escapeHtml(label) + '</label><div class="menu-control" data-menu-control="' + escapeAttr(id) + '">' +
          '<button type="button" class="menu-button" data-menu-button="' + escapeAttr(id) + '"><span data-menu-label="' + escapeAttr(id) + '">' + escapeHtml(selected.text) + '</span><span class="menu-chevron">⌄</span></button>' +
          '<input type="hidden" id="' + escapeAttr(id) + '" value="' + escapeAttr(selected.ref) + '">' +
          '<div class="menu-options" role="listbox" data-menu-options="' + escapeAttr(id) + '">' + options.map((option) =>
            '<button type="button" class="menu-option' + (option.ref === selected.ref ? " selected" : "") + '" data-menu-option="' + escapeAttr(id) + '" data-value="' + escapeAttr(option.ref) + '">' + escapeHtml(option.text) + '</button>'
          ).join("") + '</div></div></div>';
      }

      function bindMenus(root) {
        root.querySelectorAll("[data-menu-button]").forEach((button) => {
          button.addEventListener("click", (event) => {
            event.stopPropagation();
            const control = button.closest("[data-menu-control]");
            const wasOpen = control.classList.contains("open");
            closeMenus();
            control.classList.toggle("open", !wasOpen);
          });
        });
        root.querySelectorAll("[data-menu-option]").forEach((option) => {
          option.addEventListener("click", (event) => {
            event.stopPropagation();
            const id = option.dataset.menuOption;
            const value = option.dataset.value || "";
            document.querySelector("#" + id).value = value;
            document.querySelector('[data-menu-label="' + id + '"]').textContent = option.textContent;
            document.querySelectorAll('[data-menu-option="' + id + '"]').forEach((item) => item.classList.toggle("selected", item === option));
            closeMenus();
          });
        });
      }

      function closeMenus() {
        document.querySelectorAll("[data-menu-control].open").forEach((control) => control.classList.remove("open"));
      }

      function closeTaskLinkPickers() {
        let changed = false;
        for (const picker of Object.values(taskLinkPickerState)) {
          if (picker && picker.open) {
            picker.open = false;
            changed = true;
          }
        }
        if (changed) {
          document.querySelectorAll("[data-task-link-picker].open").forEach((control) => control.classList.remove("open"));
        }
      }

      function createSvg(tag, attrs) {
        const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
        for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
        return node;
      }

      function compactLabel(value, limit = 38) {
        return value.length > limit ? value.slice(0, Math.max(0, limit - 3)) + "..." : value;
      }

      function parseCsvList(value) {
        return String(value || "")
          .split(",")
          .map((entry) => entry.trim())
          .filter(Boolean);
      }

      // The memory list reads the graph: the same Filters as the graph, and for each row where it
      // lives, what holds it, its status, its people and its links. Computed once per graph.
      const LIST_LEVELS = [["org", "1 · Organization", ["domain", "subdomain", "team", "person", "oneagent"]], ["prod", "2 · Products", ["product", "repository", "project"]],
        ["work", "3 · Work items", ["problem", "feature"]], ["disc", "4 · Discovery & evidence", ["discovery", "insight"]],
        ["goals", "Goals & steering", ["initiative", "okr", "kpi", "mission", "practice"]], ["docs", "Documents & follow-up", null]];
      const LIST_STATES = { to_qualify: ["Problem", "warn"], qualifying: ["Problem", "warn"], discovery: ["Study", "info"], defined: ["Solution", "info"], planned: ["Plan", "info"], solution_design: ["Spec", "info"], delivery: ["Delivery", "info"], measuring: ["Follow-up", "ok"], closed: ["Closed", "quiet"] };
      const LIST_PHASES = { framing: "Framing", planning: "Planning", collecting: "Collecting", synthesizing: "Synthesizing", concluded: "Concluded" };
      const LIST_LEVELS_PM = { low: "Low", medium: "Medium", high: "High", very_high: "Very high" };
      const LIST_DOC_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 1.5h5.2L12.5 4.8V14.5H4z" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M9 1.8V5h3.2" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>';
      let listCache = { graph: undefined };
      function listIndex() {
        const graph = state.graph || { nodes: [], edges: [] };
        if (listCache.graph === graph) return listCache;
        const byRef = new Map(), byId = new Map(), around = new Map();
        for (const node of graph.nodes || []) { byId.set(node.id, node); const ref = entityRefForNode(node); if (ref) byRef.set(ref, node); }
        for (const edge of graph.edges || []) for (const [from, to] of [[edge.source, edge.target], [edge.target, edge.source]]) {
          if (!around.has(from)) around.set(from, []);
          around.get(from).push({ id: to, predicate: String(edge.predicate || edge.label || "") });
        }
        const okrs = new Map();
        for (const okr of [...(state.today?.outcomes?.standaloneOkrs || []), ...(state.today?.outcomes?.missions || []).flatMap((mission) => mission.okrs || [])]) if (okr?.id) okrs.set(String(okr.id), okr);
        listCache = { graph, byRef, byId, around, okrs, details: new Map() };
        return listCache;
      }
      // A note, capture, document or task is its own row: never the node of the entity it is about (its detailRef).
      const LIST_OWN = ["note", "capture", "document", "source", "task"];
      function listNodeOf(entry) {
        const ix = listIndex();
        if (LIST_OWN.includes(entry.category) || String(entry.id || "").startsWith("capture:")) return (entry.nodeId && ix.byId.get(entry.nodeId)) || ix.byId.get(entry.id);
        return (entry.nodeId && ix.byId.get(entry.nodeId)) || (entry.detailRef && ix.byRef.get(entry.detailRef)) || ix.byId.get(entry.id);
      }
      function listLevelOf(kind) {
        return (LIST_LEVELS.find(([, , kinds]) => kinds && kinds.includes(kind)) || LIST_LEVELS[LIST_LEVELS.length - 1]).slice(0, 2);
      }
      function listDetails(entry) {
        const ix = listIndex();
        if (ix.details.has(entry.id)) return ix.details.get(entry.id);
        const node = listNodeOf(entry), kind = node ? graphViewType(node) : entry.kind;
        const meta = node?.meta || {}, pm = meta.pm && typeof meta.pm === "object" ? meta.pm : {};
        const document = LIST_OWN.includes(entry.category) || ["capture", "source", "task"].includes(node?.type) || (!node && entry.category !== "entity");
        let path = "", belongs = [];
        if (node) {
          const cx = containmentIndex(), chain = graphContainment.chainTo(cx, node.id).filter((id) => id !== node.id && id !== graphContainment.TO_SORT);
          path = chain.map(containmentLabel).join(" › ");
          const holder = [...chain].reverse().find((id) => graphViewType(cx.nodes.get(id)) === "product") || [...chain].reverse().find((id) => graphViewType(cx.nodes.get(id)) === "team");
          if (holder) belongs = [{ label: containmentLabel(holder), kind: graphViewType(cx.nodes.get(holder)) }];
          // A work item, a feature or a document may also concern other products; an organisation entity does not belong to what it owns.
          const others = ["domain", "subdomain", "team", "person", "product", "project", "repository"].includes(kind) ? [] : (ix.around.get(node.id) || []).map((link) => ix.byId.get(link.id)).filter((other) => other && graphViewType(other) === "product" && other.id !== holder);
          for (const other of others) if (!belongs.some((item) => item.label === other.label)) belongs.push({ label: other.label, kind: "product", also: true });
        }
        // Without a holder in the graph, a document or a work item names the products it mentions; an organisation entity names none.
        const organisation = ["domain", "subdomain", "team", "person", "oneagent", "product"].includes(kind);
        if (!belongs.length && !organisation) belongs = (entry.refs || []).map((ref, index) => ref.startsWith("product:") ? { label: entry.labels?.[index] || ref.slice(8), kind: "product" } : undefined).filter(Boolean);
        if (!path && !node) path = (entry.labels || []).slice(0, 2).join(" · ");
        let status;
        if (pm.state && LIST_STATES[pm.state]) status = { value: "pm:" + pm.state, label: LIST_STATES[pm.state][0], tone: LIST_STATES[pm.state][1] };
        else if (meta.discovery?.phase) status = { value: "discovery:" + meta.discovery.phase, label: LIST_PHASES[meta.discovery.phase] || meta.discovery.phase, tone: meta.discovery.phase === "concluded" ? "ok" : "info" };
        else if (kind === "okr" && ix.okrs.has(String(meta.entityId))) { const okr = ix.okrs.get(String(meta.entityId)); status = okr.atRisk ? { value: "okr:at_risk", label: "At risk", tone: "warn" } : { value: "okr:on_track", label: "On track", tone: "ok" }; }
        const neighbours = node ? (ix.around.get(node.id) || []).map((link) => ix.byId.get(link.id)).filter(Boolean) : [];
        const people = [...new Map(neighbours.filter((other) => graphViewType(other) === "person").map((other) => [other.id, other.label])).values()];
        const evidence = new Set(neighbours.filter((other) => ["insight", "capture", "source"].includes(other.type) || ["insight", "capture", "source"].includes(graphViewType(other))).map((other) => other.id)).size;
        const quarter = pm.quarter ? (pm.quarter === "later" ? "Later" : pm.quarter.slice(5) + " " + pm.quarter.slice(0, 4)) + (pm.level ? " · " + String(pm.level).toUpperCase() : "") : pm.level ? String(pm.level).toUpperCase() : "";
        const details = {
          icon: document ? '<span class="memory-doc-icon">' + LIST_DOC_ICON + '</span>' : graphTypeIcon(kind),
          kind, path, belongs, status, people, links: node ? (ix.around.get(node.id) || []).length : (entry.refs || []).length, evidence,
          quarter, due: pm.due || "", valueEffort: pm.value || pm.effort ? (LIST_LEVELS_PM[pm.value] || "?") + " · " + (LIST_LEVELS_PM[pm.effort] || "?") : "",
          level: document ? LIST_LEVELS[LIST_LEVELS.length - 1].slice(0, 2) : listLevelOf(kind)
        };
        ix.details.set(entry.id, details);
        return details;
      }
      // The graph's filters, without its search, focus window or levels: a row shows when its node would.
      // Documents (sources, captures, notes, files) stay listed: the list is where you look for them.
      function graphListAllows(entry) {
        const node = listNodeOf(entry);
        if (!node || ["source", "capture"].includes(node.type) || ["document", "note", "source", "capture", "task"].includes(entry.category)) return true;
        if (graphPinnedNodeIds.has(node.id) || isNodeInContextScope(node)) return true;
        const viewType = graphViewType(node);
        if (viewType === "source") return true;
        if (!activeGraphTypes.has(viewType)) return false;
        if (!matchesGraphValueFilter(node)) return false;
        return matchesGraphFocusFilter(node);
      }
      function showEntriesInGraph(entries) {
        const nodes = entries.map(listNodeOf).filter(Boolean);
        memoryExplorer?.setLayout("graph");
        if (nodes.length === 1 && graphContainmentActive()) { showEntityInLevel(nodes[0].id); return; }
        if (nodes.length === 1) { const ref = entityRefForNode(nodes[0]); if (ref) focusGraphOnEntity(ref); return; }
        for (const node of nodes) graphPinnedNodeIds.add(node.id);
        renderGraph();
      }

      function escapeHtml(value) {
        return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
      }

      function escapeAttr(value) {
        return escapeHtml(value);
      }

      function cssEscape(value) {
        return typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(String(value)) : String(value).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
      }

      memoryExplorer = (${createMemoryExplorer.toString()})({
        state: () => state, typeLabel, entityRef: entityRefForNode, query: (${createMemoryQuery.toString()})(),
        refresh: () => document.querySelector("#refresh").click(),
        reset: resetMemoryView,
        viewLabel: memoryViewLabel,
        createView: ({ name, layout, copy }) => {
          if (memoryViewPending) return;
          const payload = copy ? serializeGraphView() : { perspective: "map", depth: 0, selfLinks: "show", filters: {}, context: normalizeContextScopeDraft({ mode: "guided", selectedEntities: [], sourceAccess: "full" }) };
          payload.memory = { ...(copy ? memoryExplorer.snapshot() : memoryExplorer.defaults()), layout };
          vscode?.postMessage({ type: "saveGraphView", name, payload });
        },
        views: () => ({ views: graphViews, activeId: activeGraphViewId, dirty: graphViewIsDirty() }),
        changed: () => { scheduleGraphFiltersSave(); renderGraph(); renderGraphViewControls(); },
        selectView: (id) => { const select = document.querySelector("#graphViewPreset"); select.value = id; select.dispatchEvent(new Event("change")); },
        restoreView: () => { if (activeGraphView()) applyGraphView(activeGraphView()); scheduleGraphFiltersSave(); },
        graphFilters: () => { graphFilterPanelOpen = true; renderGraphFilterPanel(); renderGraphFilterToggle(); },
        toggleGraphFilters: () => toggleGraphFilterPanel(),
        graphFiltersOpen: () => graphFilterPanelOpen,
        graphFilterCount: () => activeGraphFilterCount(),
        graphAllows: (entry) => graphListAllows(entry),
        details: (entry) => listDetails(entry),
        levels: LIST_LEVELS.map(([id, title]) => [id, title]),
        showInGraph: (entries) => showEntriesInGraph(entries),
        addToContext: (entries) => { addRefsToContextScope(entries.map((entry) => entry.detailRef || (listNodeOf(entry) ? entityRefForNode(listNodeOf(entry)) : "")).filter(Boolean)); renderGraph(); },
        open: (entry, action) => vscode?.postMessage({ type: "openMemoryEntry", id: entry.id, action }),
        inspect: (entry) => {
          // A note or capture opens itself, never the fiche of its main entity (its detailRef).
          const own = /^(note|capture)$/.test(entry.category || "") || String(entry.id || "").startsWith("capture:");
          const node = state.graph.nodes.find(item => item.id === entry.nodeId || (own && item.id === entry.id) || (!own && entry.detailRef && entityRefForNode(item) === entry.detailRef)) || (own ? {
            id: entry.id, type: "capture", label: entry.title, status: entry.status, path: entry.file, meta: { contentType: entry.kind, description: entry.description }
          } : {
            id: entry.id, type: entry.kind, label: entry.title, status: entry.status, meta: entry.detailRef ? { kind: entry.detailRef.split(":")[0], entityId: entry.detailRef.split(":").slice(1).join(":"), description: entry.description } : { description: entry.description }
          });
          selectNode(node, { restore: true });
        },
        task: (id) => { setActiveView("tasks"); openTaskDetail(id); },
        note: (id) => { if (!findManualNote(id)) return false; setActiveView("notes"); selectManualNote(id); return true; }
      }, (api) => (${createMemoryTable.toString()})(api, ${createTableColumns.toString()}));
      memoryExplorer.apply({ ...state.graphFilters?.memory, layout: activeGraphViewId ? state.graphFilters?.memory?.layout || "graph" : "list" });
      const documentationLaunch = state.documentation?.launchState || {};
      const initialView = state.documentationOnly || documentationLaunch.showWelcome || documentationLaunch.isFirstWorkspaceUse
        ? "help"
        : "today";
      render();
      setActiveView(initialView);
    </script>
  </body>
</html>`;
}

function escapeHtmlAttribute(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

module.exports = {
  renderCockpitHtml
};
