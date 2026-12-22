import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile, spawn } from "node:child_process";

const PREFIX = "oneagent-window-";
const run = (file, args) => new Promise((resolve, reject) => execFile(file, args, { timeout: 5000 }, (error, stdout) => error ? reject(error) : resolve(stdout.trim())));

/** A Chromium browser opens one address as a window of its own, without tabs or an address bar. */
export function findBrowser({ home = os.homedir(), exists = fs.existsSync } = {}) {
  for (const name of ["Google Chrome", "Microsoft Edge", "Brave Browser", "Chromium"]) for (const root of ["/Applications", path.join(home, "Applications")]) {
    const file = path.join(root, `${name}.app`, "Contents/MacOS", name);
    if (exists(file)) return { name, file };
  }
}
/** The user's own browser, with their sign-ins: the window's browser knows none of them. */
export const openInBrowser = (url) => run("/usr/bin/open", [url]);
/** Brings the window back in front. No macOS permission is needed for a process by its id. */
export const bringToFront = (pid) => run("/usr/bin/osascript", ["-l", "JavaScript", "-e",
  `ObjC.import("AppKit"); const app = $.NSRunningApplication.runningApplicationWithProcessIdentifier(${Number(pid)}); app.isNil() ? false : app.activateWithOptions(3)`]);

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === "EPERM"; } };
const readBounds = (file) => {
  try {
    const value = JSON.parse(fs.readFileSync(file, "utf8"));
    return validBounds(value) ? value : undefined;
  } catch { return undefined; }
};
export const validBounds = (value) => Boolean(value) && ["width", "height", "left", "top"].every((key) => Number.isInteger(value[key]) && Math.abs(value[key]) <= 20000) && value.width >= 300 && value.height >= 300;

/** The cockpit beside Copilot: one window per conversation, with its own server, so that closing the
 * Copilot panel changes nothing for it. It lives as long as the conversation that opened it. */
export function createOwnWindow({ startServer, directory, browser = findBrowser, activate = bringToFront, temporary = os.tmpdir(), notify = () => {}, loadTimeout = 20_000 }) {
  const boundsFile = path.join(directory, "window.json");
  let current, opening;
  const saveBounds = (value) => {
    if (!validBounds(value)) throw new Error("Invalid window size.");
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
    const temp = `${boundsFile}.${process.pid}.tmp`;
    fs.writeFileSync(temp, JSON.stringify({ width: value.width, height: value.height, left: value.left, top: value.top }), { mode: 0o600 });
    fs.renameSync(temp, boundsFile);
  };
  // Browser profiles left behind by a conversation that was stopped before it could remove them.
  const sweep = () => {
    for (const name of fs.readdirSync(temporary)) {
      if (!name.startsWith(PREFIX)) continue;
      const folder = path.join(temporary, name);
      try {
        if (!fs.lstatSync(folder).isDirectory()) continue;
        const owner = Number(fs.readFileSync(path.join(folder, "browser.pid"), "utf8"));
        if (owner > 0 && !alive(owner)) fs.rmSync(folder, { recursive: true, force: true });
      } catch { /* Being created, or not ours to remove. */ }
    }
  };
  const remove = async (entry) => {
    if (entry.child && entry.child.exitCode === null && entry.child.signalCode === null) {
      const ended = new Promise((resolve) => entry.child.once("exit", resolve));
      entry.child.kill();
      let timer; await Promise.race([ended, new Promise((resolve) => { timer = setTimeout(resolve, 2000); })]); clearTimeout(timer);
    }
    if (entry.profile) try { fs.rmSync(entry.profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* The next opening removes it. */ }
  };
  const close = (entry = current, { keepUnsaved = false } = {}) => {
    if (!entry) return Promise.resolve();
    if (current === entry) current = undefined;
    clearTimeout(entry.timer);
    // A text being written stays readable: the page says that it can no longer be saved here.
    const keep = keepUnsaved && entry.connected && entry.server.reload("status").unsaved;
    return entry.closing ??= Promise.allSettled([keep ? undefined : remove(entry), entry.server.close()]).then(() => {});
  };
  const launch = async () => {
    const found = browser();
    if (!found) throw new Error("OneAgent needs Google Chrome or Microsoft Edge on this Mac to open in its own window.");
    sweep();
    const entry = { connected: false };
    entry.server = await startServer({ saveBounds, onConnect: () => { entry.connected = true; clearTimeout(entry.timer); }, onGone: () => { void close(entry); } });
    try {
      entry.profile = fs.mkdtempSync(path.join(temporary, PREFIX));
      const bounds = readBounds(boundsFile);
      entry.child = spawn(found.file, [
        // A one-time address: the process list never shows the cockpit's access token.
        `--app=${entry.server.openingUrl()}`, `--user-data-dir=${entry.profile}`,
        `--window-size=${bounds ? `${bounds.width},${bounds.height}` : "1280,860"}`, ...(bounds ? [`--window-position=${bounds.left},${bounds.top}`] : []),
        "--no-first-run", "--no-default-browser-check", "--disable-component-update", "--disable-sync",
        // This profile holds no password: the browser has no reason to ask for the user's keychain.
        "--use-mock-keychain",
        // Behind another window, the page still answers when an update asks about unsaved drafts.
        "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"
      ], { stdio: "ignore" });
      entry.child.once("exit", () => { void close(entry); });
      await new Promise((resolve, reject) => { entry.child.once("spawn", resolve); entry.child.once("error", reject); });
      fs.writeFileSync(path.join(entry.profile, "browser.pid"), String(entry.child.pid));
    } catch (error) { await close(entry); throw new Error(`${found.name} could not open the OneAgent window: ${error.message}`); }
    entry.child.unref();
    if (entry.closing) throw new Error(`${found.name} closed the OneAgent window right away.`);
    entry.timer = setTimeout(() => entry.connected || notify(`The OneAgent window has not loaded. If ${found.name} asks you something in it, answer there. You can also keep using this panel.`), loadTimeout);
    entry.timer.unref();
    current = entry;
  };
  return {
    isOpen: () => Boolean(current),
    /** Opens the window, or brings the one already open back in front. */
    open() {
      return opening ??= (async () => {
        if (current && (!current.connected || current.server.present())) {
          current.server.focus();
          await Promise.resolve(activate(current.child.pid)).catch(() => {});
          return { opened: false, message: "OneAgent was already open in its own window. It is back in front." };
        }
        await close();
        await launch();
        return { opened: true, message: "OneAgent opens in its own window. You can close its panel in Copilot: the window stays until this conversation ends." };
      })().finally(() => { opening = undefined; });
    },
    close: (options) => close(current, options),
    notifyReload: (status) => current?.server.notifyReload(status),
    // An update restarts OneAgent: the window's drafts count like those of the panels.
    prepare: () => !current?.connected || current.server.reload("prepare").ready,
    resume: () => { current?.server.reload("resume"); }
  };
}

export const windowTool = (ownWindow, updates) => ({
  name: "oneagent_open_window",
  description: "Open the full OneAgent cockpit in a window of its own on this Mac, beside the Copilot app, or bring that window back in front when it is already open. Use it when the user asks for OneAgent in its own window, a separate window, or next to the chat. No canvas needs to be open first. The window lives as long as this conversation: what the user sends to the agent from it arrives here. It needs Google Chrome or Microsoft Edge.",
  parameters: { type: "object", properties: {}, additionalProperties: false },
  handler: (args) => {
    if (args && (typeof args !== "object" || Array.isArray(args) || Object.keys(args).length)) throw new Error("No parameter expected.");
    updates.assertSessionCurrent();
    return ownWindow.open();
  }
});
