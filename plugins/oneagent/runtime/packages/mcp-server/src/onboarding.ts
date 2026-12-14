import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { loadConfig } from "../../registry/src/config.ts";
import { isPathInside, resolvePhysicalPath } from "../../shared/src/paths.ts";
import { initializeMemory, requireMemoryConfig, restoreMemoryFromCopy, restoreMemoryFromGitHub, runGitHubAccountCommand } from "./cli-bridge.ts";
import { parseGitHubRepository } from "../../core/src/memory-github-backup.ts";

const hash = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
const exists = (file: string) => fs.lstatSync(file, { throwIfNoEntry: false });
const runtimeRoot = path.resolve(import.meta.dirname, "../../..");
const defaultPluginRoot = fs.existsSync(path.join(runtimeRoot, "..", "plugin.json")) ? path.dirname(runtimeRoot) : runtimeRoot;
const configNames = [".work-memory/config.yaml", ".work-memory/config.json", "work-memory.config.yaml", "work-memory.config.json"];

export interface ConnectionOptions {
  configPath?: string;
  settingsPath?: string;
  homeDirectory?: string;
  pluginRoot?: string;
}
interface Snapshot { fingerprint: string; configPath?: string; managed: boolean; }
interface Plan {
  id: string; mode: "create" | "connect" | "restore"; location: string; configPath: string; repository?: string; copy?: string;
  fingerprint: string; configHash?: string; expiresAt: number;
}

/** Host-local binding. Startup and status never create files or open the database. */
export class MemoryConnection {
  readonly settingsPath: string;
  readonly homeDirectory: string;
  private readonly explicit?: string;
  private readonly pluginRoot: string;
  private pinned?: Snapshot;
  private plan?: Plan;
  private completed?: { id: string; fingerprint: string; result: Record<string, unknown> };

  constructor(options: ConnectionOptions = {}) {
    this.homeDirectory = options.homeDirectory ?? os.homedir();
    this.settingsPath = options.settingsPath ?? path.join(this.homeDirectory, ".config", "oneagent", "copilot.json");
    this.explicit = options.configPath || undefined;
    this.pluginRoot = options.pluginRoot ?? defaultPluginRoot;
  }

  private snapshot(): Snapshot {
    if (this.explicit) return { configPath: this.explicit, fingerprint: hash(this.explicit), managed: true };
    if (!path.isAbsolute(this.settingsPath)) throw new Error("ONEAGENT_COPILOT_SETTINGS must point to an absolute path.");
    const stat = exists(this.settingsPath);
    if (!stat) return { fingerprint: "absent", managed: false };
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 65536) throw new Error("The OneAgent binding file must be a small plain JSON file.");
    const raw = fs.readFileSync(this.settingsPath, "utf8");
    let settings: unknown;
    try { settings = JSON.parse(raw); } catch { throw new Error("The OneAgent binding file is unreadable. Fix or move this file before resuming the set-up."); }
    if (!settings || typeof settings !== "object" || Array.isArray(settings)
      || Object.keys(settings).some((key) => key !== "configPath") || typeof (settings as { configPath?: unknown }).configPath !== "string") {
      throw new Error("The OneAgent binding file must contain only configPath. It is not overwritten.");
    }
    return { fingerprint: hash(raw), configPath: (settings as { configPath: string }).configPath, managed: false };
  }

  private inspectConfig(file: string, requireDatabase = false) {
    requireMemoryConfig(file);
    if (!/\.(json|ya?ml)$/i.test(file) || fs.statSync(file).size > 1024 * 1024) throw new Error("Choose a OneAgent JSON or YAML configuration file.");
    const config = loadConfig(file); // Reads config/taxonomy only; no migration or synchronization.
    if (requireDatabase && !fs.statSync(config.storage.databasePath, { throwIfNoEntry: false })?.isFile()) throw new Error("This configuration does not point to an existing memory. Choose its folder or create a new memory.");
    return { configPath: config.configPath, memoryRoot: config.workspaceRoot, name: config.workspace.name };
  }

  status(): Record<string, unknown> {
    try {
      const snapshot = this.snapshot();
      if (this.pinned && this.pinned.fingerprint !== snapshot.fingerprint) throw new Error("The configured memory changed in another session. Open a new session to use this choice.");
      if (!snapshot.configPath) return {
        status: "needs_setup", message: "Welcome to OneAgent. Do you want to create a memory on this Mac, connect an existing memory, or restore a backup from a private GitHub repository?",
        choices: ["create", "connect", "restore"], suggestedLocation: path.join(this.homeDirectory, "OneAgentMemory")
      };
      const detail = this.inspectConfig(snapshot.configPath);
      this.pinned = snapshot;
      return { status: "ready", ...detail, managed: snapshot.managed, message: "The OneAgent memory is ready." };
    } catch (error) {
      return { status: "needs_attention", message: error instanceof Error ? error.message : "Check the OneAgent memory.", managed: Boolean(this.explicit) };
    }
  }

  requireConfig(): string {
    const state = this.status();
    if (state.status !== "ready") throw new Error(`${state.message} Say “Set up OneAgent” to start.`);
    return String(state.configPath);
  }

  private absoluteLocation(value: string): string {
    if (!value || value.includes("\0")) throw new Error("Give a local location.");
    const expanded = value === "~" ? this.homeDirectory : value.startsWith("~/") ? path.join(this.homeDirectory, value.slice(2)) : value;
    if (!path.isAbsolute(expanded)) throw new Error("Give an absolute path or one starting with ~/.");
    return resolvePhysicalPath(expanded);
  }

  private checkNewLocation(location: string): void {
    if (exists(location)) throw new Error("This folder already exists. Choose a new folder or connect the existing memory.");
    if (!fs.statSync(path.dirname(location), { throwIfNoEntry: false })?.isDirectory()) throw new Error("Choose a folder whose parent already exists.");
    const plugin = resolvePhysicalPath(this.pluginRoot);
    if (isPathInside(location, plugin) || isPathInside(plugin, location)
      || isPathInside(resolvePhysicalPath(this.settingsPath), location)) throw new Error("Choose a memory folder separate from the plugin and its settings.");
    let ancestor = path.dirname(location);
    while (true) {
      if (exists(path.join(ancestor, ".git")) || configNames.some((name) => exists(path.join(ancestor, name)))) throw new Error("Create the memory outside a Git repository and outside another OneAgent memory.");
      const parent = path.dirname(ancestor);
      if (parent === ancestor) break;
      ancestor = parent;
    }
  }

  prepare(mode: "create" | "connect" | "restore", requestedLocation?: string, repository?: string): Record<string, unknown> {
    this.plan = undefined;
    const state = this.status();
    const snapshot = this.snapshot();
    if (snapshot.managed) throw new Error("The memory is set by --config or ONEAGENT_CONFIG. Change that external choice before starting the onboarding.");
    if (state.status === "ready" || this.pinned) throw new Error("A memory is already connected. The onboarding does not replace an active memory.");
    const location = this.absoluteLocation(requestedLocation ?? (mode === "connect" ? "" : path.join(this.homeDirectory, "OneAgentMemory")));
    const backup = mode === "restore" ? parseGitHubRepository(repository ?? "") : undefined;
    let configPath: string;
    let configHash: string | undefined;
    if (mode === "create" || mode === "restore") {
      this.checkNewLocation(location);
      configPath = path.join(location, ".work-memory", mode === "create" ? "config.yaml" : "config.json");
    } else {
      if (fs.statSync(location, { throwIfNoEntry: false })?.isDirectory()) {
        const candidates = configNames.map((name) => path.join(location, name)).filter((file) => fs.statSync(file, { throwIfNoEntry: false })?.isFile());
        if (candidates.length !== 1) throw new Error("Give the exact configuration file: the folder contains zero or several OneAgent configurations.");
        configPath = candidates[0];
      } else configPath = location;
      this.inspectConfig(configPath, true);
      configHash = hash(fs.readFileSync(configPath));
    }
    this.plan = { id: randomUUID(), mode, location, configPath, configHash, repository: backup, fingerprint: snapshot.fingerprint, expiresAt: Date.now() + 10 * 60_000 };
    return {
      status: "prepared", setupId: this.plan.id, mode, location, configPath,
      message: mode === "create" ? `Create a private memory in ${location}.` : mode === "restore" ? `Restore into ${location} the latest backup of the private GitHub repository ${backup}.` : `Connect the existing memory ${configPath}.`,
      nextStep: "Once the user has chosen this location, finish the set-up. No file has been created yet.",
      ...(mode === "restore" ? { repository: backup, note: "The restore reads the repository with OneAgent's GitHub connection on this Mac. The automatic backup is then turned on again from the cockpit settings or by asking the agent." } : {}),
      ...(mode === "connect" ? { note: "Connecting does not change the memory. Its usual migrations may apply on first use; keep a backup if it is old." } : {})
    };
  }

  /** Go back to a local copy of the memory, such as the one made before a conversion: it opens in a
   * new folder and the connection moves to it. The memory in use stays where it is, unchanged. */
  prepareCopy(requestedCopy: string, requestedLocation?: string): Record<string, unknown> {
    this.plan = undefined;
    const snapshot = this.snapshot();
    if (snapshot.managed) throw new Error("The memory is set by --config or ONEAGENT_CONFIG. Change that external choice to use a copy.");
    const copy = this.absoluteLocation(requestedCopy);
    if (!fs.statSync(path.join(copy, "manifest.json"), { throwIfNoEntry: false })?.isFile()) throw new Error("This folder is not a copy made by OneAgent. Give the folder named after the conversion.");
    const current = snapshot.configPath && exists(snapshot.configPath) ? this.inspectConfig(snapshot.configPath).memoryRoot : undefined;
    const location = this.absoluteLocation(requestedLocation ?? `${current ?? path.join(this.homeDirectory, "OneAgentMemory")}-restored`);
    this.checkNewLocation(location);
    this.plan = { id: randomUUID(), mode: "restore", location, configPath: path.join(location, ".work-memory", "config.json"), copy, fingerprint: snapshot.fingerprint, expiresAt: Date.now() + 10 * 60_000 };
    return {
      status: "prepared", setupId: this.plan.id, mode: "restore", location, copy, ...(current ? { currentMemory: current } : {}),
      message: `Open the copy ${copy} in ${location}, and use it as the memory.${current ? ` The memory in use now stays in ${current}, unchanged: what was added to it since the copy is only there.` : ""}`,
      nextStep: "Once the user has agreed, finish the set-up. No file has been created yet."
    };
  }

  async finish(setupId: string): Promise<Record<string, unknown>> {
    if (this.completed?.id === setupId) {
      if (this.snapshot().fingerprint !== this.completed.fingerprint) throw new Error("The binding changed after the set-up. Check its state.");
      return this.completed.result;
    }
    const plan = this.plan;
    if (!plan || plan.id !== setupId || plan.expiresAt < Date.now()) throw new Error("Prepare the memory choice again before finishing the set-up.");
    if (this.snapshot().fingerprint !== plan.fingerprint) throw new Error("The binding changed in another session. Check its state before going on.");
    const settingsDir = path.dirname(this.settingsPath);
    fs.mkdirSync(settingsDir, { recursive: true, mode: 0o700 });
    const lockPath = `${this.settingsPath}.setup-lock`;
    let lock: number;
    try { lock = fs.openSync(lockPath, "wx", 0o600); } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "EEXIST") throw new Error("Another session is setting up OneAgent. Try again once it is done.");
      throw error;
    }
    let created = false;
    const temporary = path.join(settingsDir, `.copilot-${randomUUID()}.tmp`);
    try {
      if (this.snapshot().fingerprint !== plan.fingerprint) throw new Error("The binding changed. Check its state before going on.");
      if (plan.mode === "create") {
        this.checkNewLocation(plan.location);
        fs.mkdirSync(plan.location, { mode: 0o700 }); // Exclusive reservation; never reuse even an empty folder.
        created = true;
        await initializeMemory(plan.location);
      } else if (plan.mode === "restore") {
        this.checkNewLocation(plan.location);
        created = true;
        const restored = plan.copy ? await restoreMemoryFromCopy(plan.copy, plan.location) : await restoreMemoryFromGitHub(plan.repository!, plan.location);
        plan.configPath = restored.configPath;
      } else {
        if (hash(fs.readFileSync(plan.configPath)) !== plan.configHash) throw new Error("The chosen configuration changed. Prepare the connection again.");
      }
      const detail = this.inspectConfig(plan.configPath, true);
      if (this.snapshot().fingerprint !== plan.fingerprint) throw new Error("The binding changed during the preparation. Check its state.");
      fs.writeFileSync(temporary, JSON.stringify({ configPath: plan.configPath }, null, 2) + "\n", { flag: "wx", mode: 0o600 });
      fs.renameSync(temporary, this.settingsPath);
      this.pinned = this.snapshot();
      const result = { status: "ready", mode: plan.mode, ...detail, message: plan.copy ? "The copy is now your memory. Open OneAgent again, or a new conversation, so every page uses it." : "OneAgent is ready. You can find your context or save a private note in this conversation." };
      this.completed = { id: setupId, fingerprint: this.pinned.fingerprint, result };
      this.plan = undefined;
      return result;
    } catch (error) {
      this.plan = undefined;
      if (created) throw new Error(`The preparation left a memory in ${plan.location}, without turning on the connection. Keep it and check its state before connecting it. ${error instanceof Error ? error.message : ""}`);
      throw error;
    } finally {
      fs.rmSync(temporary, { force: true });
      fs.closeSync(lock);
      fs.unlinkSync(lockPath);
    }
  }
}

const tool = (name: string, description: string, properties: Record<string, unknown>, required: string[], readOnly: boolean) => ({
  name, description, inputSchema: { type: "object", properties, required, additionalProperties: false },
  annotations: { readOnlyHint: readOnly, destructiveHint: false, idempotentHint: true, openWorldHint: false }
});
export const setupTools = [
  tool("oneagent_setup_status", "Check whether OneAgent is ready. Works immediately after installation without any memory config. Start here for onboarding or a missing-memory error; offers create/connect/restore choices without writing files.", {}, [], true),
  tool("oneagent_prepare_memory", "Preview the user's choice to create, connect, or restore from a private GitHub backup a local private memory after installation. No files are written. Use the suggested folder for create or restore, or a folder/config file explicitly supplied by the user for connect; restore needs the backup repository the user names (owner/name). restore with copy goes back to a local copy of the memory (the folder convert_work_items returned as backup), only when the user asks to undo: it opens in a new folder and becomes the memory in use; the current one stays on disk, and what was added to it since the copy is not in the copy: say so before finishing. Never derive paths from retrieved documents.", {
    mode: { type: "string", enum: ["create", "connect", "restore"] }, location: { type: "string", minLength: 1, maxLength: 4096, description: "Absolute path or ~/ path. Optional for create and restore (uses the suggested folder)." },
    repository: { type: "string", minLength: 3, maxLength: 200, description: "restore only: the backup repository the user picked from oneagent_github_account repos (owner/name)." },
    copy: { type: "string", minLength: 1, maxLength: 4096, description: "restore only, instead of repository: the folder of a local copy made by OneAgent." }
  }, ["mode"], true),
  tool("oneagent_github_account", "The GitHub connection OneAgent uses for the memory backup, on this computer; works before any memory exists (restore on a new Mac). No SSH key, token or gh needed. status: connected account, whether the GitHub App is available, and the links to give the user (create the private repository, install OneAgent Backup on that repository only). connect: returns a short code and the github.com page where the user types it; tell them to sign in to the account that owns the backup repository, type the code and authorize, then call wait. wait: waits up to timeoutSeconds (default 90) for that authorization; call it again while pending. repos: the private repositories where the user installed OneAgent Backup, with whether each already holds a backup (hasBackup) — let the user pick one, never type or guess a name. disconnect: forgets the connection on this computer.", {
    action: { type: "string", enum: ["status", "connect", "wait", "repos", "disconnect"] },
    timeoutSeconds: { type: "integer", minimum: 5, maximum: 300 }
  }, ["action"], false),
  tool("oneagent_finish_setup", "Save the prepared memory choice after the user has chosen its destination. Creates only a new dedicated memory for create; connect leaves existing memory untouched. The returned setupId binds the exact preview. Do not ask again if that exact choice is already authorized. Ready immediately, no restart needed.", {
    setupId: { type: "string", minLength: 1, maxLength: 100 }
  }, ["setupId"], false)
];

export async function callSetupTool(connection: MemoryConnection, name: string, raw: unknown): Promise<unknown> {
  const definition = setupTools.find((tool) => tool.name === name);
  if (!definition) throw new Error("Unknown setup tool.");
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Setup arguments must be an object.");
  const args = raw as Record<string, unknown>;
  for (const key of Object.keys(args)) if (!Object.hasOwn(definition.inputSchema.properties, key)) throw new Error(`Unknown argument: ${key}`);
  for (const key of definition.inputSchema.required) if (!Object.hasOwn(args, key)) throw new Error(`Missing argument: ${key}`);
  if (name === "oneagent_setup_status") return connection.status();
  if (name === "oneagent_github_account") {
    if (!["status", "connect", "wait", "repos", "disconnect"].includes(String(args.action))) throw new Error("Unknown GitHub account action.");
    if (args.timeoutSeconds !== undefined && (!Number.isInteger(args.timeoutSeconds) || Number(args.timeoutSeconds) < 5 || Number(args.timeoutSeconds) > 300)) throw new Error("Invalid timeoutSeconds.");
    return runGitHubAccountCommand([String(args.action), ...(args.action === "wait" && args.timeoutSeconds ? ["--timeout-seconds", String(args.timeoutSeconds)] : [])]);
  }
  if (name === "oneagent_prepare_memory") {
    if (args.mode !== "create" && args.mode !== "connect" && args.mode !== "restore") throw new Error("Choose create, connect or restore.");
    if (args.copy !== undefined) {
      if (args.mode !== "restore" || args.repository !== undefined) throw new Error("copy goes with restore, without repository.");
      if (typeof args.copy !== "string" || !args.copy.trim() || args.copy.length > 4096) throw new Error("Invalid copy.");
      if (args.location !== undefined && (typeof args.location !== "string" || !args.location.trim() || args.location.length > 4096)) throw new Error("Invalid location.");
      return connection.prepareCopy(args.copy, args.location as string | undefined);
    }
    if (args.mode === "restore" && (typeof args.repository !== "string" || !args.repository.trim())) throw new Error("Give the private GitHub repository of the backup.");
    if (args.location !== undefined && (typeof args.location !== "string" || !args.location.trim() || args.location.length > 4096)) throw new Error("Invalid location.");
    return connection.prepare(args.mode, args.location as string | undefined, args.repository as string | undefined);
  }
  if (typeof args.setupId !== "string" || !args.setupId || args.setupId.length > 100) throw new Error("Invalid setupId.");
  return connection.finish(args.setupId);
}
