import fs from "node:fs";
import { sha256, type EntityRef } from "../../shared/src/index.ts";
import { parseWikiMetadata } from "./layout.ts";

/** What a page says about itself, without its text. */
export interface PageFacts { stamp: string; hash: string; subject?: EntityRef; home?: EntityRef }

const known = new Map<string, PageFacts>();

/** Changes whenever the file does, even for an edit that keeps its size and its date. */
export function fileStamp(file: string): string | undefined {
  const stat = fs.statSync(file, { bigint: true, throwIfNoEntry: false });
  return stat ? `${stat.ino}:${stat.size}:${stat.mtimeNs}:${stat.ctimeNs}` : undefined;
}

/** The engine stays open between requests: a page is read again only once its file changed. */
export function pageFacts(file: string): PageFacts | undefined {
  const stamp = fileStamp(file), before = known.get(file);
  if (!stamp) { known.delete(file); return undefined; }
  if (before?.stamp === stamp) return before;
  const markdown = fs.readFileSync(file, "utf8"), metadata = parseWikiMetadata(markdown);
  const facts: PageFacts = { stamp, hash: sha256(markdown), subject: metadata?.subject, home: metadata?.home };
  known.set(file, facts);
  return facts;
}
