/**
 * Visuals in a text: what the agent draws in HTML and SVG (a journey, an architecture, the mockup of a screen),
 * shown where it is written. Each one lives in its own closed tree: its styles never reach the page, and it is
 * cleaned first, from a list of what a drawing needs. No program, no address, no image from elsewhere goes
 * through; the page's own policy (no inline script, no outside source) stands behind it.
 * It takes the page's font and colors, light or dark, through the variables of its kit.
 * Stringified into the cockpit webview: keep it self-contained (no imports, no closures).
 */
function createVisualView({ document, esc }) {
  const win = document.defaultView, SVG = 'http://www.w3.org/2000/svg';
  const words = (text) => new Set(text.split(' '));
  const HTML_TAGS = words('abbr article aside b blockquote br button caption center cite code col colgroup dd del dfn div dl dt em figcaption figure footer h1 h2 h3 h4 h5 h6 header hr i img input ins kbd label li main mark nav ol optgroup option p pre q s samp section select small span strong sub summary sup table tbody td textarea tfoot th thead time tr u ul var wbr');
  const SVG_TAGS = words('svg g path rect circle ellipse line polyline polygon text tspan textpath defs marker lineargradient radialgradient stop clippath mask pattern symbol use title desc foreignobject filter fegaussianblur feoffset feblend fecolormatrix fecomposite feflood femerge femergenode fedropshadow');
  // Nothing of these stays, not even what is written in them.
  const GONE = words('script iframe object embed link meta base template noscript audio video source track canvas animate animatemotion animatetransform set mpath title');
  const ATTRIBUTES = /^(?:class|id|style|title|role|lang|dir|hidden|width|height|colspan|rowspan|span|scope|align|valign|start|reversed|type|value|placeholder|checked|disabled|selected|rows|cols|alt|label|datetime|aria-[a-z]+)$/;
  /** Styles without anything to fetch. */
  const safeCss = (css) => css.replace(/@import\b[^;]*;?/gi, '').replace(/url\(\s*(["']?)\s*(?!#|data:image\/|data:font\/)[^)]*\)/gi, 'none');

  const KIT = `
    :host { display: block; container-type: inline-size; }
    *, *::before, *::after { box-sizing: border-box; }
    .visual { --text: var(--vp-semantic-color-content-neutral, #101010); --muted: var(--vp-semantic-color-content-quiet, #616161); --line: var(--vp-semantic-color-border-quiet, #d9dde1);
      --surface: var(--vp-semantic-color-background-main, #fff); --soft: var(--vp-semantic-color-background-alternative, #f3f3f3); --accent: var(--vp-semantic-color-content-brand, #3643ba); --on-accent: var(--surface);
      --good: var(--vp-semantic-color-status-positive, #007d57); --warn: var(--vp-semantic-color-status-warning, #cc4900); --bad: var(--vp-semantic-color-status-negative, #e3262f);
      --accent-soft: color-mix(in srgb, var(--accent) 12%, var(--surface)); --good-soft: color-mix(in srgb, var(--good) 13%, var(--surface)); --warn-soft: color-mix(in srgb, var(--warn) 13%, var(--surface)); --bad-soft: color-mix(in srgb, var(--bad) 12%, var(--surface));
      padding: 16px; color: var(--text); font-size: 13px; line-height: 1.4; overflow-wrap: break-word; }
    :where(h1, h2, h3, h4, h5, h6) { margin: 0 0 .5em; font-size: 1.1em; line-height: 1.3; }
    :where(p, ul, ol, table, figure) { margin: 0 0 .6em; } :where(ul, ol) { padding-left: 1.3em; } :where(p, ul, ol, table, figure):last-child { margin-bottom: 0; }
    :where(svg) { max-width: 100%; height: auto; } :where(svg:not([fill])) { fill: currentColor; } :where(img) { max-width: 100%; }
    :where(table) { width: 100%; border-collapse: collapse; } :where(th, td) { padding: 6px 10px; border: 1px solid var(--line); text-align: start; vertical-align: top; } :where(th) { background: var(--soft); font-weight: 600; }
    .row { display: flex; flex-wrap: wrap; gap: 12px; } .row > * { flex: 1 1 140px; min-width: 0; }
    .col { display: flex; flex-direction: column; gap: 10px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(170px, 100%), 1fr)); gap: 12px; }
    .flow { display: flex; align-items: stretch; gap: 8px; } .flow > * { flex: 1 1 0; min-width: 0; }
    .arrow { flex: 0 0 auto; align-self: center; max-width: 110px; color: var(--muted); font-size: 11px; text-align: center; } .arrow::after { content: "\\2192"; display: block; font-size: 18px; line-height: 1.1; } .col > .arrow::after { content: "\\2193"; }
    @container (max-width: 620px) { .flow { flex-direction: column; } .flow > * { flex: 0 0 auto; } .flow > .arrow { max-width: none; } .flow > .arrow::after { content: "\\2193"; } }
    .box { padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface); } .box > b:first-child { display: block; margin-bottom: 2px; }
    .box.soft { border-color: transparent; background: var(--soft); } .box.dashed { border-style: dashed; }
    .box.accent { border-color: var(--accent); background: var(--accent-soft); } .box.good { border-color: var(--good); background: var(--good-soft); } .box.warn { border-color: var(--warn); background: var(--warn-soft); } .box.bad { border-color: var(--bad); background: var(--bad-soft); }
    .tag { display: inline-block; padding: 1px 8px; border-radius: 999px; background: var(--soft); font-size: 11px; font-weight: 600; }
    .tag.accent { background: var(--accent-soft); color: var(--accent); } .tag.good { background: var(--good-soft); color: var(--good); } .tag.warn { background: var(--warn-soft); color: var(--warn); } .tag.bad { background: var(--bad-soft); color: var(--bad); }
    .note { color: var(--muted); font-size: 12px; }
    .screen, .phone { border: 1px solid var(--line); border-radius: 12px; background: var(--surface); overflow: hidden; } .phone { flex: 0 1 240px; width: 240px; max-width: 100%; border-width: 5px; border-radius: 26px; }
    :is(.screen, .phone) > * { margin: 12px; } :is(.screen, .phone) > .bar { margin: 0; padding: 8px 14px; border-bottom: 1px solid var(--line); background: var(--soft); font-weight: 600; }
    .btn, button { display: inline-block; padding: 7px 14px; border: 1px solid var(--accent); border-radius: 8px; background: var(--accent); color: var(--on-accent); font: inherit; font-weight: 600; text-align: center; } .btn.quiet, button.quiet { background: transparent; color: var(--accent); }
    .field, input:not([type=checkbox], [type=radio]), select, textarea { display: block; width: 100%; padding: 7px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); color: var(--muted); font: inherit; }
    .line { height: 8px; margin: 7px 0; border-radius: 4px; background: var(--line); }
    button, input, select, textarea { pointer-events: none; }`;

  function cleanAttributes(el) {
    const svg = el.namespaceURI === SVG;
    for (const { name, value } of [...el.attributes]) {
      const key = name.toLowerCase();
      let kept;
      if (key === 'href' || key === 'xlink:href') kept = svg && /^\s*#/.test(value) ? value : undefined;
      else if (key === 'src') kept = el.localName === 'img' && /^\s*data:image\//i.test(value) ? value : undefined;
      else if (ATTRIBUTES.test(key) || (svg && /^[a-z][a-z0-9-]*$/.test(key) && !/^(?:on|data)/.test(key))) kept = key === 'style' || /url\(/i.test(value) ? safeCss(value) : value;
      if (kept === undefined) el.removeAttribute(name); else if (kept !== value) el.setAttribute(name, kept);
    }
    if (!svg && /^(?:button|input|select|textarea)$/.test(el.localName)) el.setAttribute('tabindex', '-1');
  }
  /** Leaves in a tree only what draws; its styles are put aside. */
  function clean(node, styles) {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) continue;
      if (child.nodeType !== 1) { child.remove(); continue; }
      const name = child.localName.toLowerCase(), svg = child.namespaceURI === SVG;
      if (name === 'style') { styles.push(child.textContent); child.remove(); continue; }
      if (GONE.has(name) && !(svg && name === 'title')) { child.remove(); continue; }
      clean(child, styles);
      if ((svg ? SVG_TAGS : HTML_TAGS).has(name)) cleanAttributes(child);
      else child.replaceWith(...child.childNodes);
    }
  }
  /** The drawing, ready to be shown: { css, body }. */
  function read(source) {
    const page = new win.DOMParser().parseFromString(String(source || ''), 'text/html'), styles = [], body = document.createElement('div');
    clean(page.head, styles);
    clean(page.body, styles);
    cleanAttributes(page.body);
    for (const { name, value } of page.body.attributes) body.setAttribute(name, value);
    body.classList.add('visual');
    body.append(...[...page.body.childNodes].map((node) => document.importNode(node, true)));
    // A whole page speaks of its body: here, that is the drawing.
    const css = safeCss(styles.join('\n')).replace(/(^|[\s,{}>])(?:html|body|:root)(?=[\s,.{:>[])/gi, '$1.visual');
    return { css, body };
  }
  function draw(el) {
    if (el.shadowRoot) return;
    const root = el.attachShadow({ mode: 'open' }), { css, body } = read(el.getAttribute('source'));
    for (const text of [KIT, css]) { if (!text) continue; const style = document.createElement('style'); style.textContent = text; root.append(style); }
    root.append(body);
  }
  // Drawn wherever a text is put on the page, without anyone calling it.
  if (win?.customElements && !win.customElements.get('oa-visual')) win.customElements.define('oa-visual', class extends win.HTMLElement { connectedCallback() { draw(this); } });

  const frame = (source) => `<div class="pm-md-vis-b"><oa-visual source="${esc(source)}"></oa-visual></div>`;
  /** A visual in a text. Written in, it is one block: it stays as it is, or goes away whole. */
  function html(title, source, { writes = false, ask = '' } = {}) {
    const name = title || 'Visual';
    if (!String(source || '').trim()) return `<div class="pm-md-vis" data-visual="${esc(title)}" contenteditable="false"><span class="pm-caption">${esc(name)}: nothing drawn yet</span></div>`;
    return `<div class="pm-md-vis" role="figure" aria-label="${esc(name)}" data-visual="${esc(title)}"${writes ? ' contenteditable="false"' : ''}><div class="pm-md-vis-h"><b>${esc(name)}</b>${writes ? '' : `<span class="pm-md-vis-a">${ask}<button type="button" class="vp-link vp-link--small" data-visual-full>Full size</button></span>`}</div>${frame(source)}</div>`;
  }
  /** What a visual on the page was drawn from. */
  const sourceOf = (box) => box.querySelector('oa-visual')?.getAttribute('source') || '';
  function open(box) {
    const dialog = document.createElement('dialog'), name = box.dataset.visual || 'Visual';
    dialog.className = 'pm-vis-full';
    dialog.setAttribute('aria-label', name);
    dialog.innerHTML = `<div class="pm-md-vis-h"><b>${esc(name)}</b><span class="pm-md-vis-a"><button type="button" class="vp-link vp-link--small" data-visual-close>Close</button></span></div>${frame(sourceOf(box))}`;
    dialog.addEventListener('click', (event) => { if (event.target === dialog || event.target.closest('[data-visual-close]')) dialog.close(); });
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
  }
  /** A click on a visual that is read, or on its “Full size”, opens it in large. */
  function click(event) {
    const box = event.target.closest?.('.pm-md-vis');
    if (!box || box.getAttribute('contenteditable') === 'false' || !box.querySelector('oa-visual')) return;
    if (!event.target.closest('[data-visual-full], .pm-md-vis-b')) return;
    // Selecting its words to copy them is not opening it.
    const selection = event.target.shadowRoot?.getSelection?.();
    if (selection && !selection.isCollapsed) return;
    open(box);
  }
  return { html, sourceOf, click, read };
}
if (typeof module !== 'undefined') module.exports = { createVisualView };
