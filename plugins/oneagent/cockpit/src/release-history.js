"use strict";
// Which OneAgent version read a document, and what changed in OneAgent since: given to the agent when the
// user asks it to read a document again. A reading records its version since 0.1.187; for an older reading,
// the version is the one released last before it, from the release dates below (they no longer change).
const RELEASE_DATES = Object.freeze({
  "0.1.53": "2026-07-06T11:33:34+02:00",
  "0.1.54": "2026-07-06T12:34:13+02:00",
  "0.1.55": "2026-07-06T14:31:09+02:00",
  "0.1.56": "2026-07-06T16:28:35+02:00",
  "0.1.57": "2026-07-06T17:54:41+02:00",
  "0.1.58": "2026-07-07T10:30:05+02:00",
  "0.1.59": "2026-07-07T11:07:20+02:00",
  "0.1.60": "2026-07-07T11:23:19+02:00",
  "0.1.61": "2026-07-07T21:14:09+02:00",
  "0.1.62": "2026-07-07T21:57:00+02:00",
  "0.1.63": "2026-07-07T22:26:52+02:00",
  "0.1.64": "2026-07-07T22:48:54+02:00",
  "0.1.65": "2026-07-07T22:58:08+02:00",
  "0.1.66": "2026-07-07T23:07:47+02:00",
  "0.1.67": "2026-07-08T00:00:20+02:00",
  "0.1.79": "2026-07-09T23:20:37+02:00",
  "0.1.80": "2026-07-10T00:09:34+02:00",
  "0.1.82": "2026-07-10T10:27:28+02:00",
  "0.1.112": "2026-07-28T11:57:21+02:00",
  "0.1.113": "2026-07-28T12:02:39+02:00",
  "0.1.114": "2026-07-28T12:17:07+02:00",
  "0.1.115": "2026-07-28T14:08:08+02:00",
  "0.1.116": "2026-07-29T15:22:51+02:00",
  "0.1.117": "2026-07-29T16:20:34+02:00",
  "0.1.118": "2026-09-23T11:52:15+02:00",
  "0.1.119": "2026-09-23T19:29:08+02:00",
  "0.1.120": "2026-09-24T09:19:31+02:00",
  "0.1.121": "2026-09-25T13:23:40+02:00",
  "0.1.122": "2026-09-28T11:08:41+02:00",
  "0.1.123": "2026-09-28T11:29:29+02:00",
  "0.1.124": "2026-09-28T11:53:44+02:00",
  "0.1.125": "2026-10-02T00:07:42+02:00",
  "0.1.126": "2026-10-02T18:09:14+02:00",
  "0.1.127": "2026-10-02T20:54:14+02:00",
  "0.1.128": "2026-10-04T21:54:46+02:00",
  "0.1.129": "2026-10-05T14:48:01+02:00",
  "0.1.130": "2026-10-05T16:59:55+02:00",
  "0.1.131": "2026-10-05T22:19:54+02:00",
  "0.1.132": "2026-10-05T23:08:09+02:00",
  "0.1.133": "2026-10-06T13:41:18+02:00",
  "0.1.134": "2026-10-06T14:46:29+02:00",
  "0.1.135": "2026-10-07T16:16:41+02:00",
  "0.1.136": "2026-10-07T22:13:47+02:00",
  "0.1.137": "2026-10-07T22:54:05+02:00",
  "0.1.138": "2026-10-07T23:19:58+02:00",
  "0.1.139": "2026-10-08T20:45:41+02:00",
  "0.1.140": "2026-10-09T08:34:35+02:00",
  "0.1.141": "2026-10-09T15:39:17+02:00",
  "0.1.142": "2026-10-09T22:53:06+02:00",
  "0.1.143": "2026-10-11T18:21:47+02:00",
  "0.1.144": "2026-10-12T13:58:36+02:00",
  "0.1.145": "2026-10-13T07:31:25+02:00",
  "0.1.146": "2026-10-14T08:39:43+02:00",
  "0.1.147": "2026-10-14T16:23:01+02:00",
  "0.1.148": "2026-10-14T17:15:06+02:00",
  "0.1.149": "2026-11-24T14:56:06+01:00",
  "0.1.150": "2026-11-24T15:21:48+01:00",
  "0.1.152": "2026-11-24T16:39:18+01:00",
  "0.1.153": "2026-11-24T16:52:50+01:00",
  "0.1.154": "2026-11-24T19:17:09+01:00",
  "0.1.155": "2026-11-24T19:30:24+01:00",
  "0.1.156": "2026-11-24T20:22:05+01:00",
  "0.1.157": "2026-11-25T10:55:13+01:00",
  "0.1.158": "2026-11-25T13:38:55+01:00",
  "0.1.159": "2026-11-25T14:37:25+01:00",
  "0.1.160": "2026-11-25T15:56:31+01:00",
  "0.1.161": "2026-11-27T14:07:44+01:00",
  "0.1.162": "2026-11-29T15:48:28+01:00",
  "0.1.163": "2026-11-29T19:54:20+01:00",
  "0.1.164": "2026-11-29T21:03:18+01:00",
  "0.1.165": "2026-11-29T22:14:14+01:00",
  "0.1.166": "2026-11-30T02:31:28+01:00",
  "0.1.167": "2026-11-30T08:52:18+01:00",
  "0.1.168": "2026-11-30T11:51:05+01:00",
  "0.1.169": "2026-11-30T12:43:40+01:00",
  "0.1.170": "2026-11-30T16:04:31+01:00",
  "0.1.171": "2026-12-01T09:17:29+01:00",
  "0.1.172": "2026-12-01T16:19:26+01:00",
  "0.1.173": "2026-12-01T17:17:32+01:00",
  "0.1.174": "2026-12-01T18:30:47+01:00",
  "0.1.175": "2026-12-02T14:04:32+01:00",
  "0.1.176": "2026-12-02T15:42:54+01:00",
  "0.1.177": "2026-12-02T21:36:20+01:00",
  "0.1.178": "2026-12-02T23:28:36+01:00",
  "0.1.179": "2026-12-03T11:40:50+01:00",
  "0.1.180": "2026-12-03T15:30:45+01:00",
  "0.1.181": "2026-12-03T16:24:55+01:00",
  "0.1.182": "2026-12-03T20:27:34+01:00",
  "0.1.183": "2026-12-03T21:42:00+01:00",
  "0.1.184": "2026-12-03T22:16:21+01:00",
  "0.1.185": "2026-12-03T23:34:03+01:00",
  "0.1.186": "2026-12-08T07:32:45+01:00",
});

function compareVersions(left, right) {
  const parts = (value) => String(value || "").replace(/^v/, "").split(".").map((part) => Number.parseInt(part, 10) || 0);
  const a = parts(left), b = parts(right);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (a[index] || 0) - (b[index] || 0);
    if (difference) return difference;
  }
  return 0;
}

/** The version that ran at a date: the last one released, or first seen on this computer, before it. */
function versionAt(date, seen = {}) {
  const at = Date.parse(date || "");
  if (!Number.isFinite(at)) return undefined;
  let found;
  for (const [version, since] of [...Object.entries(RELEASE_DATES), ...Object.entries(seen || {})]) {
    const from = Date.parse(since);
    if (Number.isFinite(from) && from <= at && (!found || compareVersions(version, found) > 0)) found = version;
  }
  return found;
}

/** The changelog's sections, newest first: { version, body }. */
function parseChangelog(text) {
  const sections = [];
  const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
  let current;
  for (const line of lines) {
    const heading = /^##\s+v?(\d+\.\d+\.\d+)\s*$/.exec(line);
    if (heading) { current = { version: heading[1], body: "" }; sections.push(current); continue; }
    if (current) current.body += line + "\n";
  }
  return sections.map((section) => ({ ...section, body: section.body.trim() }));
}

/** What changed in OneAgent after a version, up to the running one: the headline of each change, oldest first. */
function whatsNewSince(changelog, sinceVersion, currentVersion) {
  if (!sinceVersion) return "";
  return parseChangelog(changelog)
    .filter((section) => compareVersions(section.version, sinceVersion) > 0 && (!currentVersion || compareVersions(section.version, currentVersion) <= 0))
    .reverse()
    .map((section) => {
      // Each change opens on its headline in bold; a change without one gives its first sentence.
      const headlines = section.body.split("\n").filter((line) => line.startsWith("- ")).map((line) => {
        const text = line.replace(/^-\s*/, "").replace(/^Copilot [\d.]+ and VS Code [\d.]+:\s*/, "");
        const bold = /^\*\*([^*]+)\*\*/.exec(text);
        const headline = (bold ? bold[1] : (/^[^.!?]*[.!?]/.exec(text) || [text])[0]).replace(/\*\*/g, "").trim();
        return headline && !/[.!?:]$/.test(headline) ? headline + "." : headline;
      }).filter(Boolean);
      return section.version + ": " + headlines.join(" ");
    })
    .join("\n");
}

module.exports = { RELEASE_DATES, compareVersions, versionAt, parseChangelog, whatsNewSince };
