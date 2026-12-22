/**
 * Visuals inside a text: a journey, an architecture, a before and after, a
 * screen, drawn in HTML and SVG between a ```visual line, which carries its
 * title, and a closing ``` line. The page shows it as a drawing; everywhere a
 * text is read as words, only its title stays.
 */
export interface TextVisual { title: string; html: string; start: number; end: number; indent: string }

const OPEN = /^([ \t]*)(`{3,}|~{3,})[ \t]*([\w+#.-]*)[ \t]*([^`]*)$/;

/** The visuals of a text, in order. A visual shown inside other code is not one. */
export function visualsOf(text: string | null | undefined): TextVisual[] {
  const lines = String(text ?? "").replace(/\r/g, "").split("\n"), found: TextVisual[] = [];
  for (let at = 0; at < lines.length; at += 1) {
    const open = OPEN.exec(lines[at]!);
    if (!open) continue;
    const start = at, mark = open[2]!, closes = (line: string) => { const bare = line.trim(); return bare[0] === mark[0] && bare.length >= mark.length && /^(?:`+|~+)$/.test(bare); };
    for (at += 1; at < lines.length && !closes(lines[at]!); at += 1);
    if (open[3]!.toLowerCase() === "visual") found.push({ title: open[4]!.trim(), html: lines.slice(start + 1, at).join("\n").trim(), start, end: Math.min(at, lines.length - 1), indent: open[1]! });
  }
  return found;
}

const sameTitle = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const cleanTitle = (title: unknown) => String(title ?? "").replace(/[`\s]+/g, " ").trim();

function block(title: string, html: string, indent = ""): string[] {
  const longest = Math.max(2, ...(html.match(/`+/g) ?? []).map((run) => run.length)), fence = "`".repeat(longest + 1);
  return [`${indent}${fence}visual ${title}`.trimEnd(), ...html.split("\n").map((line) => indent + line), `${indent}${fence}`];
}

/**
 * Puts a visual in a text. One with the same title is replaced where it is; a new
 * one goes after what the given title says (after), else at the end.
 * Without html, the one with this title is taken out.
 */
export function placeVisual(text: string | null | undefined, visual: { title: string; html?: string; after?: string }): { text: string; action: "added" | "replaced" | "removed" } {
  const title = cleanTitle(visual.title), html = String(visual.html ?? "").replace(/\r/g, "").replace(/^\n+|\s+$/g, "");
  if (!title || title.length > 120) throw new Error("Give the visual a title of at most 120 characters.");
  const before = String(text ?? "").replace(/\r/g, "").trim(), lines = before ? before.split("\n") : [], known = visualsOf(before), old = known.find((entry) => sameTitle(entry.title, title));
  if (!html) {
    if (!old) throw new Error(`No visual is named “${title}”${known.length ? `: this text has ${known.map((entry) => `“${entry.title}”`).join(", ")}` : " in this text"}.`);
    lines.splice(old.start, old.end - old.start + 1);
    return { text: lines.join("\n").replace(/\n{3,}/g, "\n\n").trim(), action: "removed" };
  }
  if (old) { lines.splice(old.start, old.end - old.start + 1, ...block(title, html, old.indent)); return { text: lines.join("\n"), action: "replaced" }; }
  let at = lines.length;
  if (visual.after?.trim()) {
    const wanted = visual.after.replace(/^#+\s*/, "").trim(), titles: Array<{ line: number; name: string }> = [];
    let fence = "";
    lines.forEach((line, index) => {
      const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
      if (mark) { if (!fence) fence = mark; else if (mark[0] === fence[0] && mark.length >= fence.length) fence = ""; return; }
      const heading = fence ? null : /^\s*(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/.exec(line);
      if (heading) titles.push({ line: index, name: heading[2]! });
    });
    const part = titles.find((entry) => sameTitle(entry.name, wanted));
    if (!part) throw new Error(`No title “${wanted}” in this text${titles.length ? `: it has ${titles.map((entry) => `“${entry.name}”`).join(", ")}` : ""}. Leave after empty to put the visual at the end.`);
    // Right after what this title says, before the next title or the rule that closes it.
    at = titles.find((entry) => entry.line > part.line)?.line ?? lines.length;
    for (let above = at - 1; above > part.line; above -= 1) { if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(lines[above]!)) at = above; else if (lines[above]!.trim()) break; }
  }
  while (at > 0 && !lines[at - 1]!.trim()) { lines.splice(at - 1, 1); at -= 1; }
  lines.splice(at, 0, ...(at ? [""] : []), ...block(title, html), ...(at < lines.length ? [""] : []));
  return { text: lines.join("\n"), action: "added" };
}

/** A text written again keeps its visuals without repeating them: one left empty takes back the drawing it had under this title. */
export function keepVisuals(next: string, before: string | null | undefined): string {
  const empty = visualsOf(next).filter((entry) => !entry.html);
  if (!empty.length) return next;
  const had = visualsOf(before), lines = next.replace(/\r/g, "").split("\n");
  for (const entry of empty.reverse()) {
    const old = had.find((other) => other.html && sameTitle(other.title, entry.title));
    if (!old) throw new Error(`The visual “${entry.title}” is empty, and the text had none with this title${had.length ? ` (it has ${had.map((other) => `“${other.title}”`).join(", ")})` : ""}.`);
    lines.splice(entry.start, entry.end - entry.start + 1, ...block(entry.title, old.html, entry.indent));
  }
  return lines.join("\n");
}

/** What a page never shows of a visual, said to who draws it: it is closed, without programs nor anything from the Internet. */
export function visualLimits(html: string): string[] {
  const has = (test: RegExp) => test.test(html);
  return [
    has(/<script\b|\son[a-z]+\s*=|javascript:/i) ? "programs (scripts and on… attributes) are left out: draw it as it must look" : "",
    has(/<(?:img|image|link|iframe|video|audio|source|object|embed)\b[^>]*(?:src|href|data)\s*=\s*["']?\s*(?!data:|#)[a-z/.]/i) || has(/url\(\s*["']?\s*(?!data:|#)[a-z/.]|@import/i) ? "images, fonts and styles from elsewhere are left out: draw them in SVG, or give them as data:" : "",
    has(/<a\b[^>]*\shref\s*=\s*["']?\s*(?!#)/i) ? "links are shown as words: write them in the text around the visual" : ""
  ].filter(Boolean);
}

/** A text read as words: each visual is its title. */
export function visualsAsWords(text: string): string {
  const lines = text.replace(/\r/g, "").split("\n");
  for (const entry of visualsOf(text).reverse()) lines.splice(entry.start, entry.end - entry.start + 1, `${entry.indent}[Visual${entry.title ? `: ${entry.title}` : ""}]`);
  return lines.join("\n");
}
