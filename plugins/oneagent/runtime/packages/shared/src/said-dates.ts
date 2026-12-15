/**
 * The dates a work item's own texts give. A quarter named once is its plan when
 * nobody filled it in; the other dates are told to the agent, which knows
 * whether one is a deadline. The user corrects what is wrong.
 */
const ORDINALS: Record<string, string> = { first: "1", second: "2", third: "3", fourth: "4", last: "4", "1st": "1", "2nd": "2", "3rd": "3", "4th": "4" };
const YEAR = "(20\\d{2}|['’]\\d{2})";
const QUARTERS = new RegExp(`\\b(20\\d{2})[- ]?[QT]([1-4])\\b|\\b[QT]([1-4])[ -]?(?:of )?${YEAR}(?!\\d)|\\b(first|second|third|fourth|last|1st|2nd|3rd|4th) quarter (?:of )?${YEAR}(?!\\d)`, "gi");
const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const DATES = new RegExp(`\\b20\\d{2}-\\d{2}-\\d{2}\\b|\\b\\d{1,2}(?:st|nd|rd|th)? (?:of )?${MONTH} 20\\d{2}\\b|\\b${MONTH} \\d{1,2}(?:st|nd|rd|th)?,? 20\\d{2}\\b|\\b(?:(?:early|mid|late|end of|beginning of|start of)[ -])?${MONTH} 20\\d{2}\\b`, "gi");
const year = (text: string) => text.length === 4 ? text : `20${text.slice(1)}`;

/** The words around a date, to tell what it is about. */
function around(text: string, at: number, length: number): string {
  const before = text.slice(0, at).split(/\n|\. /).at(-1)!, after = text.slice(at + length).split(/\n|\.(?: |$)/)[0]!;
  const short = (words: string[], most: number) => { const kept: string[] = []; for (const word of words) { if (kept.join(" ").length + word.length > most) break; kept.push(word); } return kept; };
  return `${short(before.split(" ").reverse(), 70).reverse().join(" ")}${text.slice(at, at + length)}${short(after.split(" "), 40).join(" ")}`.trim();
}

/** Every quarter the texts name, with the words around it. */
export function saidQuarters(texts: Array<string | undefined>): Array<{ quarter: string; words: string }> {
  return texts.flatMap((text) => [...(text ?? "").matchAll(QUARTERS)].map((found) => ({
    quarter: found[1] ? `${found[1]}-Q${found[2]}` : found[3] ? `${year(found[4]!)}-Q${found[3]}` : `${year(found[6]!)}-Q${ORDINALS[found[5]!.toLowerCase()]}`,
    words: around(text!, found.index!, found[0].length)
  })));
}

/** The quarter an item is planned in by its own texts: the only one they name, unless it is over. */
export function saidQuarter(texts: Array<string | undefined>, currentQuarter: string): { quarter: string; words: string } | undefined {
  const said = saidQuarters(texts);
  return new Set(said.map((entry) => entry.quarter)).size === 1 && said[0]!.quarter >= currentQuarter ? said[0] : undefined;
}

/** The days and months the texts name, each with the words around it. */
export function saidDates(texts: Array<string | undefined>): string[] {
  return [...new Set(texts.flatMap((text) => [...(text ?? "").matchAll(DATES)].map((found) => around(text!, found.index!, found[0].length))))];
}
