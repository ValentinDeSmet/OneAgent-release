/** The part of JSON Schema the tools use, and one check for all of them. */
export type Property = {
  type: "string" | "integer" | "boolean" | "array" | "object"; description?: string;
  enum?: readonly string[]; minLength?: number; maxLength?: number; pattern?: string; minimum?: number; maximum?: number;
  items?: Property; properties?: Record<string, Property>; required?: string[]; additionalProperties?: false | Property;
};
export type ToolSchema = { type: "object"; properties: Record<string, Property>; required: string[]; additionalProperties: false };

/** What a value should have been, in words an agent can act on. */
function expected(rule: Property): string {
  if (rule.enum) return `one of ${rule.enum.join(", ")}`;
  if (rule.type === "integer") return `a whole number${rule.minimum !== undefined && rule.maximum !== undefined && rule.maximum < Number.MAX_SAFE_INTEGER ? ` from ${rule.minimum} to ${rule.maximum}` : ""}`;
  if (rule.type === "boolean") return "true or false";
  if (rule.type === "array") return `a list of ${rule.items ? rule.items.properties ? `{${Object.keys(rule.items.properties).join(", ")}}` : expected(rule.items) : "values"}`;
  if (rule.type === "object") return rule.properties ? `an object {${Object.keys(rule.properties).join(", ")}}` : "an object";
  const length = rule.maxLength ? `a text of 1 to ${rule.maxLength} characters` : "a text";
  // Most texts only have to be told from an option of the command line.
  if (rule.pattern === "^(?!--)") return `${length}, not starting with --`;
  return rule.pattern ? rule.description ?? `${length} that matches ${rule.pattern}` : length;
}
const shown = (value: unknown) => { const text = typeof value === "string" ? `"${value}"` : JSON.stringify(value) ?? String(value); return text.length > 80 ? `${text.slice(0, 77)}…` : text; };

/** The same value in the form the tool takes: a list or an object written as JSON text, a number or yes/no written as text. */
function inForm(rule: Property, value: unknown): unknown {
  if ((rule.type === "array" || rule.type === "object") && typeof value === "string") {
    const text = value.trim();
    if (/^[[{]/.test(text)) { try { return inForm(rule, JSON.parse(text)); } catch { return value; } }
    if (rule.type === "array" && rule.items?.type === "string" && text) return text.split(/[\n,]/).map((entry) => entry.trim()).filter(Boolean);
    return value;
  }
  if (rule.type === "boolean" && (value === "true" || value === "false")) return value === "true";
  if (rule.type === "integer" && typeof value === "string" && /^\d{1,15}$/.test(value)) return Number(value);
  if (rule.type === "string" && (typeof value === "number" || typeof value === "boolean")) return String(value);
  return value;
}

function check(rule: Property, given: unknown, at: string, problems: string[]): unknown {
  const value = inForm(rule, given), wrong = () => { problems.push(`Invalid ${at}: ${shown(given)}. Expected: ${expected(rule)}`); return value; };
  if (rule.type === "array") {
    if (!Array.isArray(value)) return wrong();
    return rule.items ? value.map((entry, index) => check(rule.items!, entry, `${at}[${index}]`, problems)) : value;
  }
  if (rule.type === "object") {
    if (!value || typeof value !== "object" || Array.isArray(value)) return wrong();
    return checkObject(rule, value as Record<string, unknown>, `${at}.`, problems);
  }
  if (rule.type === "boolean") return typeof value === "boolean" ? value : wrong();
  if (rule.type === "integer") return typeof value === "number" && Number.isInteger(value) && value >= (rule.minimum ?? -Infinity) && value <= (rule.maximum ?? Infinity) ? value : wrong();
  return typeof value === "string" && value.trim() && !value.includes("\0") && value.length >= (rule.minLength ?? 0) && value.length <= (rule.maxLength ?? Infinity)
    && (!rule.enum || rule.enum.includes(value)) && (!rule.pattern || new RegExp(rule.pattern).test(value)) ? value : wrong();
}

function checkObject(rule: Pick<Property, "properties" | "required" | "additionalProperties">, value: Record<string, unknown>, at: string, problems: string[]): Record<string, unknown> {
  const properties = rule.properties ?? {}, out: Record<string, unknown> = {};
  for (const key of rule.required ?? []) if (!Object.hasOwn(value, key)) problems.push(`Missing argument: ${at}${key}${properties[key]?.description ? ` (${properties[key].description})` : ""}`);
  for (const [key, entry] of Object.entries(value)) {
    const known = Object.hasOwn(properties, key) ? properties[key] : rule.additionalProperties || undefined;
    if (known) out[key] = check(known, entry, `${at}${key}`, problems);
    else if (rule.properties) problems.push(`Unknown argument: ${at}${key}. Known here: ${Object.keys(properties).join(", ")}`);
    else out[key] = entry;
  }
  return out;
}

/** Everything to correct is said at once: one more call is then enough. */
export function refusal(problems: string[]): Error {
  return new Error(problems.length === 1 ? `${problems[0].replace(/\.?$/, ".")} Nothing was done: correct it and call again.`
    : `${problems.length} things to correct. Nothing was done: correct them all and call again.\n${problems.map((problem) => `- ${problem}`).join("\n")}`);
}

export function validate(schema: ToolSchema, value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Tool arguments must be an object.");
  const problems: string[] = [], out = checkObject(schema, value as Record<string, unknown>, "", problems);
  if (problems.length) throw refusal(problems);
  return out;
}
