import { runCareerDraft } from './agent.mjs';
import fs from "node:fs";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { createDocumentStore } from "./documents.mjs";

const require = createRequire(import.meta.url);
export const pluginRoot = path.resolve(import.meta.dirname, "../../..");
export const cockpitRoot = path.join(pluginRoot, "cockpit");
const { createCockpitRuntime } = require(path.join(cockpitRoot, "src/extension.js"));
const { createCopilotTools } = require(path.join(cockpitRoot, "src/copilot-tools.js"));
const { readMemoryLocations } = require(path.join(cockpitRoot, "src/memory-location.js"));
const { GitHubMemoryBackup } = require(path.join(cockpitRoot, "src/github-backup.js"));
const { runMemoryTextCommand, createMemoryEngine } = await import(pathToFileURL(path.join(pluginRoot, "runtime/packages/mcp-server/src/cli-bridge.ts")));
const digest = (value) => createHash("sha256").update(value).digest("hex");

/** One UI instance, one injected host. No VS Code module or real workspace activation. */
export function createCockpitHost({ connection, updates, emit, runAgentLoop, openFile, manageUpdate, askAgent, openUrl, draftCareer = runCareerDraft, runCommand }) {
  // One engine process serves this cockpit's commands (an Inbox refresh is about ten of them);
  // a GitHub backup, long and rare, keeps its own worker so it never holds the cockpit's queue.
  const engine = runCommand ? undefined : createMemoryEngine();
  const runEngine = runCommand ?? ((config, args, input) => engine.run(config, args, input));
  const runOnce = runCommand ?? runMemoryTextCommand;
  const tracked = (operation) => updates.run ? updates.run(operation) : operation();
  const pending = new Map(), tools = new Map(), draftRequests = new Set();
  let closed = false, cli, controller;
  let operationQueue = Promise.resolve();
  const log = [];
  const stateFile = path.join(path.dirname(connection.settingsPath), "copilot-cockpit.json");
  let state = {};
  if (fs.existsSync(stateFile)) {
    const stat = fs.lstatSync(stateFile);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 1024 * 1024) throw new Error("Invalid cockpit settings file.");
    state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
    if (!state || typeof state !== "object" || Array.isArray(state)) throw new Error("Invalid cockpit settings.");
  }
  const saveState = (key, value) => {
    // Read-merge-write preserves changes made by another open canvas.
    const latest = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, "utf8")) : {};
    state = { ...latest, [key]: value };
    fs.mkdirSync(path.dirname(stateFile), { recursive: true });
    const temp = `${stateFile}.${randomUUID()}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(state), { mode: 0o600, flag: "wx" });
    fs.renameSync(temp, stateFile);
  };
  const emitHost = (message) => emit({ type: "host", ...message });
  const output = {
    appendLine: (line) => { log.push(String(line)); if (log.length > 500) log.shift(); },
    show: () => emitHost({ kind: "document", title: "OneAgent · Journal", content: log.join("\n") })
  };
  const ask = (question) => {
    if (closed) return Promise.resolve(undefined);
    const id = randomUUID();
    return new Promise((resolve) => {
      const timer = setTimeout(() => { pending.delete(id); resolve(undefined); emitHost({ kind: "dismiss", id }); }, 10 * 60 * 1000);
      timer.unref();
      pending.set(id, { question, resolve: (value) => { clearTimeout(timer); resolve(value); } });
      emitHost({ kind: "dialog", id, ...question });
    });
  };
  const notify = async (level, message, ...rest) => {
    const options = typeof rest[0] === "object" && !Array.isArray(rest[0]) ? rest.shift() : {};
    if (!rest.length && !options.modal) { emitHost({ kind: "notice", level, message }); return undefined; }
    const answer = await ask({ mode: "confirm", level, title: message, detail: options.detail, choices: rest.map((choice) => typeof choice === "string" ? choice : choice.title) });
    return Number.isInteger(answer) ? rest[answer] : undefined;
  };
  const input = async (options = {}) => {
    let error;
    for (;;) {
      const value = await ask({ mode: "input", title: options.title || options.prompt || "OneAgent", detail: options.prompt, value: options.value || "", placeholder: options.placeHolder, password: options.password, error });
      if (value === undefined) return undefined;
      if (typeof value !== "string") throw new Error("Invalid input response.");
      error = await options.validateInput?.(value);
      if (!error) return value;
      error = typeof error === "string" ? error : error.message;
      options = { ...options, value };
    }
  };
  const uri = (file) => ({ fsPath: file, scheme: "file", toString: () => pathToFileURL(file).href });
  const documents = createDocumentStore({ connection, updates, assetsRoot: cockpitRoot });
  const allowedPath = documents.allowedPath;
  const openDocument = async (target) => {
    if (target.content !== undefined) return { content: String(target.content), title: "OneAgent", language: target.language };
    return documents.read(target.fsPath || target);
  };
  const showDocument = async (document) => {
    if (document.markdown && document.file && openFile) await openFile(document.file);
    else emitHost({ kind: "document", ...document });
    return { document };
  };
  const host = {
    TreeItem: class {}, ThemeIcon: class {}, ProgressLocation: { Notification: 1 }, ViewColumn: { One: 1, Beside: 2 }, ConfigurationTarget: { Workspace: 1 },
    Uri: { file: uri, joinPath: (base, ...parts) => uri(path.join(base.fsPath, ...parts)), parse: (value) => { const url = new URL(value); return { scheme: url.protocol.slice(0, -1), toString: () => url.href }; } },
    window: {
      showInformationMessage: (...args) => notify("info", ...args), showWarningMessage: (...args) => notify("warning", ...args), showErrorMessage: (...args) => notify("error", ...args),
      showInputBox: input,
      showQuickPick: async (items, options = {}) => {
        items = await items;
        const value = await ask({ mode: options.canPickMany ? "multiple" : "choice", title: options.title || options.placeHolder || "Choose", choices: items.map((item) => typeof item === "string" ? item : [item.label, item.description, item.detail].filter(Boolean).join(" · ")), picked: items.map((item, index) => item.picked ? index : -1).filter((index) => index >= 0) });
        return Array.isArray(value) ? value.map((i) => items[i]) : Number.isInteger(value) ? items[value] : undefined;
      },
      showOpenDialog: async (options) => {
        const value = await input({ title: options.title || options.openLabel, prompt: options.canSelectFolders ? "Folder path on this Mac" : "File path on this Mac", value: options.defaultUri?.fsPath, validateInput: (p) => !path.isAbsolute(p) || !fs.existsSync(p) ? "Give an existing absolute path." : options.canSelectFolders && !fs.statSync(p).isDirectory() ? "Choose a folder." : undefined });
        return value ? [uri(value)] : undefined;
      },
      showTextDocument: showDocument,
      withProgress: async (options, work) => { emitHost({ kind: "progress", message: options.title }); try { return await work({ report: (value) => emitHost({ kind: "progress", message: value.message || options.title }) }, {}); } finally { emitHost({ kind: "progress", message: "" }); } },
      createWebviewPanel: (_id, title) => ({ webview: { set html(value) { emitHost({ kind: "document", title, html: value }); } } }),
      createTerminal: () => ({ show() {}, sendText: (content) => emitHost({ kind: "document", title: "Command to run in Terminal", content }) })
    },
    workspace: {
      get workspaceFolders() { try { return [{ uri: uri(readMemoryLocations(connection.requireConfig()).workspaceRoot) }]; } catch { return []; } },
      getConfiguration: () => ({ get: (name, fallback) => name === "configPath" ? connection.requireConfig() : state[`setting.${name}`] ?? fallback, update: (name, value) => saveState(`setting.${name}`, value) }),
      openTextDocument: openDocument
    },
    env: { openExternal: async (target) => { const url = new URL(target.toString()); if (!["http:", "https:"].includes(url.protocol)) throw new Error("HTTP(S) link required."); if (openUrl) { await openUrl(url.href); return true; } emitHost({ kind: "link", url: url.href }); return true; } },
    commands: { executeCommand: async (command, target) => {
      if (["workMemory.openCockpit", "workMemory.cockpit.focus", "workMemory.refresh"].includes(command)) return emitHost({ kind: "focus" });
      if (command === "revealFileInOS") return showDocument(await openDocument(target));
      const backupAction = { "workMemory.setupGitHubBackup": "setup", "workMemory.backupToGitHubNow": "backupNow", "workMemory.toggleGitHubBackup": "toggle" }[command];
      if (backupAction) {
        // Guided set-up with the canvas dialogs; GitHub access is OneAgent's code sign-in on this Mac.
        const local = ensureCli();
        const backup = new GitHubMemoryBackup({}, host, { output, json: (args) => local.json(args), runNow: (args) => tracked(() => runOnce(connection.requireConfig(), args)) });
        return backup[backupAction]();
      }
      if (command === "workMemory.restoreFromGitHub") {
        return notify("info", "In the Copilot app, a backup is restored on a new computer, before connecting a memory: ask the agent “Restore my OneAgent memory from GitHub”. Here, a memory is already connected.");
      }
      if (command === "workMemory.checkForUpdates") {
        if (manageUpdate) return manageUpdate();
        let result;
        try { result = await updates.check(); }
        catch (error) {
          if (error.canUpdateWithCopilot !== true) throw error;
          if (await notify("info", error.message, { modal: true }, "Update through Copilot") !== "Update through Copilot") return;
          const status = updates.status();
          if (!status.officialSourceConfigured) updates.configure(false);
          return notify("info", (await updates.update()).message);
        }
        if (!result.updateAvailable) return notify("info", `OneAgent ${result.currentVersion} is up to date.`);
        if (await notify("info", `OneAgent ${result.latestVersion} is available.`, { modal: true }, "Update") !== "Update") return;
        if (!result.officialSourceConfigured) updates.configure(false);
        const installed = await updates.update();
        return notify("info", installed.message);
      }
      throw new Error(`Unsupported OneAgent host command: ${command}`);
    } },
    lm: {
      selectChatModels: async () => [{ id: "copilot", name: "GitHub Copilot" }],
      registerTool: (name, tool) => { tools.set(name, tool); return { dispose: () => tools.delete(name) }; },
      get tools() { return manifest.contributes.languageModelTools.map((tool) => ({ name: tool.name, description: tool.modelDescription, inputSchema: tool.inputSchema })); }
    },
    LanguageModelTextPart: class { constructor(value) { this.value = value; } },
    LanguageModelToolResult: class { constructor(content) { this.content = content; } },
    MarkdownString: class { constructor(value) { this.value = value; } },
    oneagentCareerDraft: prompt => draftCareer(prompt, state["setting.agentModel"]),
    // Sends a request to the conversation the plugin runs in (the chat the user
    // sees), so its agent can do what this host cannot run on its own.
    ...(askAgent ? { oneagentAskAgent: (prompt) => { updates.assertSessionCurrent(); return askAgent(prompt); } } : {}),
    oneagentAgentLoop: (request) => runAgentLoop({ ...request, model: state["setting.agentModel"], invoke: async (name, args) => {
      updates.assertSessionCurrent(); connection.requireConfig();
      const registered = tools.get(name);
      if (!registered) throw new Error(`Unknown curation tool: ${name}`);
      return registered.invoke({ input: { ...args, __oneAgentInternalPass: "bounded_agent_loop" } }, {});
    } })
  };
  const manifest = JSON.parse(fs.readFileSync(path.join(cockpitRoot, "package.json"), "utf8"));
  controller = createCockpitRuntime(host);
  class CopilotCli extends controller.WorkMemoryCli {
    configuredConfigPath() { return connection.requireConfig(); }
    projectRoot() { return path.join(pluginRoot, "runtime"); }
    extensionVersion() { return updates.currentVersion; }
    ensureDefaultConfig() { connection.requireConfig(); }
    stateLoaded(startedAt, page = "*") { loadedAt.set(page, Math.max(loadedAt.get(page) ?? 0, startedAt)); }
    run(args, options = {}) {
      return this.enqueueCommand(() => tracked(async () => {
        if (closed) throw new Error("The cockpit was closed.");
        updates.assertSessionCurrent();
        const value = await runEngine(connection.requireConfig(), args, options.input);
        if (options.logOutput !== false && value.trim()) output.appendLine(value.trim());
        return value;
      }));
    }
  }
  const ensureCli = () => {
    if (!cli) {
      cli = new CopilotCli({ extensionPath: cockpitRoot, globalStorageUri: uri(path.dirname(stateFile)), globalState: { get: (name, fallback) => state[name] ?? fallback, update: saveState }, workspaceState: { get: (name, fallback) => state[`workspace.${digest(connection.requireConfig())}.${name}`] ?? fallback, update: (name, value) => saveState(`workspace.${digest(connection.requireConfig())}.${name}`, value) } }, output);
      cli.broadcastDocumentationState = (payload) => emit({ type: "documentationState", payload });
      createCopilotTools(host).registerLanguageModelTools(cli);
    }
    return cli;
  };
  const webview = { postMessage: async (value) => { emit(value); return true; } };
  // What the agent writes with the OneAgent tools (another process) shows without a manual
  // refresh, as in VS Code: the storage touches last-write.json on every real write, and the
  // open page reloads what it shows. The cockpit's own writes are already followed by their
  // own page load: a load that started after the write shows it, so it is not loaded twice.
  let hostApi, watchedSentinel, refreshTimer, lastWrite = 0, currentPage;
  const loadedAt = new Map();
  const shown = (written) => written <= Math.max(loadedAt.get("*") ?? 0, currentPage ? loadedAt.get(currentPage) ?? 0 : 0);
  const watchMemory = () => {
    if (watchedSentinel || closed) return;
    let sentinel;
    try { sentinel = path.join(path.dirname(ensureCli().memoryDatabasePath()), "last-write.json"); } catch { return; }
    try { lastWrite = fs.statSync(sentinel).mtimeMs; } catch { lastWrite = 0; }
    watchedSentinel = sentinel;
    fs.watchFile(sentinel, { interval: 1000, persistent: false }, (current) => {
      if (closed || !current.mtimeMs || current.mtimeMs <= lastWrite) return;
      lastWrite = current.mtimeMs;
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        const written = lastWrite;
        if (!closed && !shown(written)) hostApi?.dispatch({ type: "refresh" }, () => !shown(written))?.catch?.(() => {});
      }, 600);
    });
  };
  hostApi = {
    async state() { return tracked(async () => { updates.assertSessionCurrent(); connection.requireConfig(); const loaded = await controller.loadCockpitState(ensureCli(), { silent: true, includeDocumentation: true }); watchMemory(); return loaded; }); },
    fallback(error) { output.appendLine(`Cockpit: ${error.message}`); const local = ensureCli(); return Promise.all([local.documentationPayload(), local.documentationState()]).then(([documentation]) => controller.createDocumentationOnlyCockpitState({ documentation, extensionVersion: updates.currentVersion })); },
    dispatch(message, stillNeeded) {
      if (typeof message.cockpitPage === "string") currentPage = message.cockpitPage;
      // Drafting releases the command queue after its read-only evidence query.
      // Keep writes responsive while the isolated model pass is running.
      if (message.type === "careerAi") {
        const work = tracked(async () => {if (closed) throw new Error("Cockpit closed.");updates.assertSessionCurrent();connection.requireConfig();await controller.handleCockpitMessage(ensureCli(),webview,message);});
        draftRequests.add(work);work.then(()=>draftRequests.delete(work),()=>draftRequests.delete(work));return work;
      }
      const next = operationQueue.then(() => tracked(async () => { if (closed) throw new Error("Cockpit closed."); if (stillNeeded && !stillNeeded()) return; updates.assertSessionCurrent(); connection.requireConfig(); await controller.handleCockpitMessage(ensureCli(), webview, message); }));
      operationQueue = next.catch((error) => emitHost({ kind: "notice", level: "error", message: error.message }));
      return next;
    },
    answer(id, value) {
      const entry = pending.get(id);
      if (!entry) throw new Error("This request expired.");
      const question = entry.question;
      if (value !== null && value !== undefined) {
        const validIndex = (i) => Number.isInteger(i) && i >= 0 && i < (question.choices?.length || 0);
        if (question.mode === "input" ? typeof value !== "string" : question.mode === "multiple" ? !Array.isArray(value) || !value.every(validIndex) : !validIndex(value)) throw new Error("Invalid answer.");
      }
      pending.delete(id); entry.resolve(value ?? undefined);
    },
    replayDialogs() { for (const [id, entry] of pending) emitHost({ kind: "dialog", id, ...entry.question }); },
    async saveDocument({ file, revision, content }) {
      return documents.save({ file, revision, content });
    },
    async close() { closed = true; clearTimeout(refreshTimer); if (watchedSentinel) fs.unwatchFile(watchedSentinel); for (const entry of pending.values()) entry.resolve(undefined); pending.clear(); await operationQueue; await Promise.allSettled([...draftRequests]); if (cli) await cli.commandQueue; await engine?.close(); }
  };
  return hostApi;
}
