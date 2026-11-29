import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig, writeConfig } from "../../registry/src/index.ts";
import { isPathInside, resolvePhysicalPath } from "../../shared/src/index.ts";
import { exportPrivateMemory, restorePrivateMemoryExport, verifyPrivateMemoryExport } from "./memory-private-export.ts";
import {
  canonicalGitHubUrl, createGitHubTransport, githubIdentity, previewPrivatePublication, publishPrivateMemory,
  verifyPrivateRepository, type PrivatePublicationTransport
} from "./memory-private-git.ts";

/*
 * Automatic backup of the private memory to a private GitHub repository.
 *
 * It reuses the reviewed export/publication path: every run exports a verified
 * archive, checks that the repository is still the same private, writable one,
 * and publishes only on top of the exact remote head. Turning it on is the
 * user's standing authorization for this repository (bound by its numeric id),
 * replacing the per-publication review digest. A renamed, recreated, public or
 * transferred repository stops the backup instead of following it.
 */

const SETTINGS_FILE = "github-backup.json";
const STATUS_FILE = "github-backup-status.json";
const LOCK_FILE = "github-backup.lock";
const ARCHIVE_PREFIX = "oneagent-memory";
const BACKUP_ID = "oneagent-memory-backup";
const LOCK_STALE_MS = 30 * 60 * 1000;
const RETRY_AFTER_FAILURE_MS = 60 * 60 * 1000;
export const GITHUB_BACKUP_INTERVALS = [1, 6, 12, 24, 72, 168] as const;

export interface GitHubBackupSettings {
  version: 1;
  enabled: boolean;
  repository: string;
  repositoryId: number;
  branch: string;
  everyHours: number;
  clonePath: string;
  enabledAt: string;
}
export interface GitHubBackupStatus {
  lastAttemptAt?: string;
  lastSuccessAt?: string;
  lastResult?: "published" | "unchanged" | "failed";
  lastRevision?: string;
  lastError?: string;
}
export interface GitHubBackupReport {
  configured: boolean;
  enabled: boolean;
  repository?: string;
  branch?: string;
  everyHours?: number;
  clonePath?: string;
  status: GitHubBackupStatus;
  due: boolean;
  nextAt?: string;
}
export type GitHubBackupRunResult = GitHubBackupReport & {
  result: "published" | "unchanged" | "failed" | "not-due" | "disabled" | "busy";
  error?: string;
};
interface Options { transport?: PrivatePublicationTransport; now?: () => Date; home?: string }

/** Accepts owner/name or a github.com URL; returns the lower-case owner/name identity. */
export function parseGitHubRepository(value: string): string {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) throw new Error("Give the private GitHub repository, for example my-account/oneagent-memory.");
  return githubIdentity(/github\.com[/:]/i.test(trimmed) ? trimmed : `https://github.com/${trimmed.replace(/^\/+|\/+$/g, "")}`);
}

export function githubBackupReport(configPath: string, options: Options = {}): GitHubBackupReport {
  const root = memoryRoot(configPath);
  const settings = readSettings(root);
  const status = readStatus(root);
  const now = (options.now ?? (() => new Date()))();
  if (!settings) return { configured: false, enabled: false, status, due: false };
  const next = nextRun(settings, status);
  return {
    configured: true, enabled: settings.enabled, repository: settings.repository, branch: settings.branch,
    everyHours: settings.everyHours, clonePath: settings.clonePath, status,
    due: settings.enabled && (!next || next.getTime() <= now.getTime()),
    nextAt: settings.enabled && next ? next.toISOString() : undefined
  };
}

/**
 * Binds the memory to a private GitHub repository and turns on automatic backups.
 * Creates a dedicated clone (and the first commit of an empty repository); never
 * touches another folder. The caller runs the first backup right after.
 */
export async function setupGitHubBackup(configPath: string, input: { repository: string; branch?: string; everyHours?: number; clonePath?: string }, options: Options = {}): Promise<GitHubBackupReport> {
  const io = options.transport ?? createGitHubTransport();
  const name = parseGitHubRepository(input.repository);
  const branch = (input.branch ?? "main").trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]{0,99}$/.test(branch) || branch.includes("..") || branch.endsWith("/") || branch.endsWith(".lock")) throw new Error("Invalid branch name.");
  const everyHours = Number(input.everyHours ?? 24);
  if (!(GITHUB_BACKUP_INTERVALS as readonly number[]).includes(everyHours)) throw new Error(`Invalid frequency. Choose among: ${GITHUB_BACKUP_INTERVALS.join(", ")} hours.`);
  const config = loadConfig(configPath);
  const productRemotes = config.products.flatMap((product) => product.repositories.map((repo) => repo.gitRemote)).filter((remote): remote is string => Boolean(remote));
  if (productRemotes.some((remote) => { try { return githubIdentity(remote) === name; } catch { return false; } })) {
    throw new Error("This repository is already declared as a product repository. Choose a private repository dedicated to the backup.");
  }
  const { id } = await verifyPrivateRepository(io, name).catch((error: unknown) => {
    throw new Error(`The repository ${name} could not be confirmed as private and writable. Check that it exists, that it is private and that the OneAgent Backup app is installed on it. (${error instanceof Error ? error.message : String(error)})`);
  });
  const home = options.home ?? os.homedir();
  const clonePath = path.resolve(input.clonePath ?? path.join(home, ".oneagent", "backups", name.replace("/", "__")));
  const root = memoryRoot(configPath);
  for (const forbidden of [config.workspaceRoot, root, ...config.products.flatMap((product) => product.repositories.map((repo) => repo.path))]) {
    if (isPathInside(clonePath, forbidden) || isPathInside(forbidden, clonePath)) throw new Error("The backup clone must be a folder separate from the memory and the product repositories.");
  }
  prepareClone(io, clonePath, name, branch);
  const physical = resolvePhysicalPath(clonePath);
  const latest = loadConfig(configPath);
  latest.privateBackup = { id: BACKUP_ID, purpose: "private-backup", path: physical };
  writeConfig(latest);
  const previous = readSettings(root);
  writeJson(path.join(root, SETTINGS_FILE), {
    version: 1, enabled: true, repository: name, repositoryId: id, branch, everyHours, clonePath: physical,
    enabledAt: (options.now ?? (() => new Date()))().toISOString()
  } satisfies GitHubBackupSettings);
  // A new destination starts a new history of results.
  if (!previous || previous.repository !== name || previous.branch !== branch) writeJson(path.join(root, STATUS_FILE), {});
  return githubBackupReport(configPath, options);
}

export function setGitHubBackupEnabled(configPath: string, enabled: boolean, everyHours?: number): GitHubBackupReport {
  const root = memoryRoot(configPath);
  const settings = readSettings(root);
  if (!settings) throw new Error("No GitHub backup is set up.");
  if (everyHours !== undefined && !(GITHUB_BACKUP_INTERVALS as readonly number[]).includes(everyHours)) throw new Error("Invalid frequency.");
  writeJson(path.join(root, SETTINGS_FILE), { ...settings, enabled, everyHours: everyHours ?? settings.everyHours });
  return githubBackupReport(configPath);
}

/** Runs one backup when it is due (or always with force). Never throws for a failed backup: the result says why. */
export async function runGitHubBackup(configPath: string, options: Options & { force?: boolean } = {}): Promise<GitHubBackupRunResult> {
  const now = options.now ?? (() => new Date());
  const root = memoryRoot(configPath);
  const settings = readSettings(root);
  if (!settings || !settings.enabled) return { ...githubBackupReport(configPath, options), result: "disabled" };
  const before = githubBackupReport(configPath, options);
  if (!options.force && !before.due) return { ...before, result: "not-due" };
  const release = acquireRunLock(root, now());
  if (!release) return { ...before, result: "busy" };
  const attemptAt = now().toISOString();
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "oneagent-github-backup-"));
  let status: GitHubBackupStatus;
  try {
    const io = options.transport ?? createGitHubTransport();
    const config = loadConfig(configPath);
    if (!config.privateBackup || resolvePhysicalPath(config.privateBackup.path) !== settings.clonePath) {
      throw new Error("The backup destination changed in the configuration. Set up the GitHub backup again.");
    }
    const repository = await verifyPrivateRepository(io, settings.repository);
    if (repository.id !== settings.repositoryId) throw new Error("The GitHub repository is no longer the same (renamed, recreated or transferred). The backup is stopped: set it up again.");
    syncClone(io, settings);
    const archive = path.join(temporary, "archive");
    exportPrivateMemory(configPath, archive, { externalEvidence: "retain-cited", contextPacks: "retain" });
    const review = await previewPrivatePublication(configPath, archive, settings.branch, io);
    if (review.repository.id !== settings.repositoryId) throw new Error("The GitHub repository is no longer the same. The backup is stopped: set it up again.");
    // The manifest carries the export time: alone, it is not a change of the memory.
    if (!review.changes.some((change) => change.path !== `${ARCHIVE_PREFIX}/manifest.json`)) {
      status = { ...before.status, lastAttemptAt: attemptAt, lastSuccessAt: attemptAt, lastResult: "unchanged", lastError: undefined };
    } else {
      const published = await publishPrivateMemory(configPath, archive, settings.branch, review.review, io);
      syncClone(io, settings);
      status = { lastAttemptAt: attemptAt, lastSuccessAt: attemptAt, lastResult: published.status, lastRevision: published.revision };
    }
  } catch (error) {
    status = { ...before.status, lastAttemptAt: attemptAt, lastResult: "failed", lastError: error instanceof Error ? error.message : String(error) };
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
  try { writeJson(path.join(root, STATUS_FILE), status); } finally { release(); }
  const report = githubBackupReport(configPath, options);
  return { ...report, result: status.lastResult!, ...(status.lastResult === "failed" ? { error: status.lastError } : {}) };
}

/**
 * Restores the last backup of a repository into a new folder (a new install or a
 * new computer). Reads only; the restored memory does not back up until set up.
 */
export async function restoreGitHubBackup(input: { repository: string; branch?: string; destination: string }, options: Options = {}): Promise<{ root: string; configPath: string; repository: string; revision: string; externalIndexNeedsRebuild: boolean }> {
  const io = options.transport ?? createGitHubTransport();
  const name = parseGitHubRepository(input.repository);
  const branch = (input.branch ?? "main").trim();
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "oneagent-github-restore-"));
  try {
    const gitRoot = path.join(temporary, "git");
    fs.mkdirSync(gitRoot, { mode: 0o700 });
    io.git({ cwd: gitRoot, args: ["init", "--bare", "--template="], isolated: true });
    const revision = remoteBranchHead(io, gitRoot, name, branch);
    if (!revision) throw new Error(`The branch ${branch} is not found in ${name}.`);
    git(io, gitRoot, ["fetch", "--no-tags", "--no-write-fetch-head", canonicalGitHubUrl(name), `+refs/heads/${branch}:refs/heads/${branch}`], true);
    const archive = path.join(temporary, "archive");
    fs.mkdirSync(archive, { mode: 0o700 });
    const listing = io.git({ cwd: gitRoot, args: ["ls-tree", "-rz", revision, "--", ARCHIVE_PREFIX] }).toString("utf8").split("\0").filter(Boolean);
    if (!listing.length) throw new Error("This repository holds no OneAgent backup yet.");
    for (const line of listing) {
      const split = line.indexOf("\t");
      const [mode, type, oid] = line.slice(0, split).split(" ");
      const relative = line.slice(split + 1).slice(ARCHIVE_PREFIX.length + 1);
      if (mode !== "100644" || type !== "blob" || !relative || relative.split("/").some((part) => !part || part === "." || part === "..") || relative.includes("\\")) {
        throw new Error("The repository's backup contains an unexpected path; restore refused.");
      }
      const target = path.join(archive, relative);
      fs.mkdirSync(path.dirname(target), { recursive: true, mode: 0o700 });
      fs.writeFileSync(target, io.git({ cwd: gitRoot, args: ["cat-file", "blob", oid] }), { mode: 0o600 });
    }
    verifyPrivateMemoryExport(archive);
    const restored = restorePrivateMemoryExport(archive, input.destination);
    return { ...restored, repository: name, revision };
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}

function prepareClone(io: PrivatePublicationTransport, clonePath: string, name: string, branch: string): void {
  if (fs.existsSync(clonePath)) {
    if (!fs.statSync(clonePath).isDirectory()) throw new Error(`${clonePath} exists and is not a folder.`);
    if (fs.readdirSync(clonePath).length) {
      let identity: string | undefined;
      try {
        if (resolvePhysicalPath(git(io, clonePath, ["rev-parse", "--show-toplevel"])) !== resolvePhysicalPath(clonePath)) throw new Error();
        identity = githubIdentity(git(io, clonePath, ["remote", "get-url", "origin"]));
      } catch { /* reported below */ }
      if (identity !== name) throw new Error(`The folder ${clonePath} already exists and is not a clone of ${name}. Choose another folder.`);
      syncClone(io, { clonePath: resolvePhysicalPath(clonePath), repository: name, branch });
      assertDedicated(io, clonePath, name, branch);
      return;
    }
  }
  fs.mkdirSync(clonePath, { recursive: true, mode: 0o700 });
  try {
    git(io, clonePath, ["init", `--initial-branch=${branch}`]);
    git(io, clonePath, ["remote", "add", "origin", canonicalGitHubUrl(name)]);
    if (remoteBranchHead(io, clonePath, name, branch)) {
      git(io, clonePath, ["fetch", "--no-tags", canonicalGitHubUrl(name), `+refs/heads/${branch}:refs/remotes/origin/${branch}`], true);
      assertDedicated(io, clonePath, name, branch);
      git(io, clonePath, ["checkout", "-B", branch, `refs/remotes/origin/${branch}`]);
      return;
    }
    // An empty repository: the backup needs an existing branch to build on.
    fs.writeFileSync(path.join(clonePath, "README.md"), [
      "# Sauvegarde OneAgent",
      "",
      "This private repository holds the automatic backups of a OneAgent memory, in `oneagent-memory/`.",
      "Do not edit this folder by hand: OneAgent refuses to publish over content it does not recognize.",
      "",
      "To restore the memory on a new computer: OneAgent › Restore a memory from GitHub.",
      ""
    ].join("\n"), { mode: 0o600 });
    git(io, clonePath, ["add", "README.md"]);
    git(io, clonePath, ["-c", "user.name=OneAgent Backup", "-c", "user.email=oneagent@localhost", "commit", "-m", "Initialize the OneAgent backup"]);
    git(io, clonePath, ["push", "--porcelain", "--no-verify", canonicalGitHubUrl(name), `HEAD:refs/heads/${branch}`], true);
    git(io, clonePath, ["fetch", "--no-tags", canonicalGitHubUrl(name), `+refs/heads/${branch}:refs/remotes/origin/${branch}`], true);
  } catch (error) {
    fs.rmSync(clonePath, { recursive: true, force: true });
    throw error;
  }
}

/**
 * A backup repository holds nothing but a README, a licence, git settings and
 * OneAgent's own backups. This refuses a code repository (such as the private
 * OneAgent sources) even when it is private and writable.
 */
const DEDICATED_FILE = /^(?:readme|license|licence|copying)(?:\.[a-z0-9]+)?$|^\.git(?:ignore|attributes)$/i;
function assertDedicated(io: PrivatePublicationTransport, root: string, name: string, branch: string): void {
  const files = git(io, root, ["ls-tree", "-r", "--name-only", `refs/remotes/origin/${branch}`]).split("\n").filter(Boolean);
  const foreign = files.filter((file) => !file.startsWith(`${ARCHIVE_PREFIX}/`) && !DEDICATED_FILE.test(file));
  if (foreign.length) throw new Error(`The repository ${name} already contains other files (${foreign.slice(0, 3).join(", ")}${foreign.length > 3 ? "…" : ""}). A backup goes into a dedicated private repository, empty or holding only a README.`);
}

/** Fast-forwards the dedicated clone to the remote branch. Never merges or resets. */
function syncClone(io: PrivatePublicationTransport, settings: Pick<GitHubBackupSettings, "clonePath" | "repository" | "branch">): void {
  const root = settings.clonePath;
  if (!fs.existsSync(root)) throw new Error(`The backup clone disappeared (${root}). Set up the GitHub backup again.`);
  if (git(io, root, ["symbolic-ref", "--quiet", "HEAD"]) !== `refs/heads/${settings.branch}`) throw new Error(`The backup clone is no longer on the branch ${settings.branch}.`);
  if (git(io, root, ["status", "--porcelain=v1", "--untracked-files=all", "--ignored"])) throw new Error(`The backup clone (${root}) contains changed files. It must stay untouched.`);
  git(io, root, ["fetch", "--no-tags", canonicalGitHubUrl(settings.repository), `+refs/heads/${settings.branch}:refs/remotes/origin/${settings.branch}`], true);
  const local = git(io, root, ["rev-parse", "--verify", "HEAD^{commit}"]);
  const remote = git(io, root, ["rev-parse", "--verify", `refs/remotes/origin/${settings.branch}^{commit}`]);
  if (local === remote) return;
  try { git(io, root, ["merge-base", "--is-ancestor", local, remote]); }
  catch { throw new Error("The backup clone and the GitHub repository diverged. No automatic merge: check the repository."); }
  git(io, root, ["merge", "--ff-only", "--no-edit", `refs/remotes/origin/${settings.branch}`]);
}

function remoteBranchHead(io: PrivatePublicationTransport, cwd: string, name: string, branch: string): string | undefined {
  const output = git(io, cwd, ["ls-remote", "--refs", canonicalGitHubUrl(name), `refs/heads/${branch}`], true);
  if (!output) return undefined;
  const [revision, ref] = output.split("\n")[0].split("\t");
  if (ref !== `refs/heads/${branch}` || !/^[a-f0-9]{40}$/.test(revision)) throw new Error("Ambiguous remote branch.");
  return revision;
}

function nextRun(settings: GitHubBackupSettings, status: GitHubBackupStatus): Date | undefined {
  const candidates: number[] = [];
  if (status.lastSuccessAt) candidates.push(Date.parse(status.lastSuccessAt) + settings.everyHours * 3600_000);
  if (status.lastResult === "failed" && status.lastAttemptAt) candidates.push(Date.parse(status.lastAttemptAt) + RETRY_AFTER_FAILURE_MS);
  const valid = candidates.filter(Number.isFinite);
  if (!valid.length) return undefined;
  // After a failure, retry within the hour even if the regular interval is longer.
  return new Date(status.lastResult === "failed" ? Math.min(...valid) : Math.max(...valid));
}

function acquireRunLock(root: string, now: Date): (() => void) | undefined {
  const file = path.join(root, LOCK_FILE);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const descriptor = fs.openSync(file, "wx", 0o600);
      fs.writeFileSync(descriptor, JSON.stringify({ pid: process.pid, at: now.toISOString() }));
      fs.closeSync(descriptor);
      return () => fs.rmSync(file, { force: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      const age = now.getTime() - fs.statSync(file).mtimeMs;
      if (age < LOCK_STALE_MS) return undefined;
      fs.rmSync(file, { force: true });
    }
  }
  return undefined;
}

function memoryRoot(configPath: string): string {
  const config = loadConfig(configPath);
  return path.resolve(config.workspaceRoot, config.workspace.memoryRoot);
}
function readSettings(root: string): GitHubBackupSettings | undefined {
  const value = readJson(path.join(root, SETTINGS_FILE)) as GitHubBackupSettings | undefined;
  if (!value) return undefined;
  if (value.version !== 1 || typeof value.repository !== "string" || !Number.isSafeInteger(value.repositoryId) || typeof value.clonePath !== "string" || typeof value.branch !== "string") {
    throw new Error(`Unreadable GitHub backup settings: ${path.join(root, SETTINGS_FILE)}.`);
  }
  return value;
}
function readStatus(root: string): GitHubBackupStatus {
  return (readJson(path.join(root, STATUS_FILE)) as GitHubBackupStatus | undefined) ?? {};
}
function readJson(file: string): unknown {
  if (!fs.existsSync(file)) return undefined;
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { throw new Error(`Fichier illisible : ${file}.`); }
}
function writeJson(file: string, value: unknown): void {
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(value, null, 2) + "\n", { mode: 0o600 });
  fs.renameSync(temporary, file);
}
function git(io: PrivatePublicationTransport, cwd: string, args: string[], network = false): string {
  return io.git({ cwd, args, network }).toString("utf8").trim();
}
