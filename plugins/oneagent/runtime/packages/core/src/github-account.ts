import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

/*
 * GitHub sign-in for the memory backup, without SSH keys, tokens to copy or gh.
 *
 * OneAgent is a GitHub App ("OneAgent Backup") that the user installs on the one
 * private repository holding the backup, and only there. The device flow shows a
 * short code the user types on github.com; the resulting token can only reach the
 * repositories where the app is installed, never the user's code or releases.
 * The token stays on this computer (macOS Keychain, or a private file elsewhere),
 * outside the memory folder, so it is never part of a backup.
 */

/** Public identifiers of the registered GitHub App (not secrets). Environment values override them. */
const REGISTERED_APP = { clientId: "Iv23liyXHCr1JWu9MrI2", slug: "oneagent-backup" };
export const BACKUP_REPOSITORY_NAME = "oneagent-memory";

export interface GitHubApp { clientId: string; slug: string }
export interface StoredAccount { token: string; login: string; createdAt: string; expiresAt?: string }
interface PendingLogin { deviceCode: string; userCode: string; verificationUri: string; interval: number; expiresAt: string }
export interface AccountOptions { fetch?: typeof fetch; directory?: string; now?: () => Date; app?: GitHubApp; keychain?: boolean; sleep?: (ms: number) => Promise<void> }
export interface GitHubAccountStatus {
  appConfigured: boolean;
  connected: boolean;
  via: "app" | "none";
  login?: string;
  links: { newRepository: string; install: string; authorizations: string };
}
export interface BackupRepositoryCandidate { repository: string; displayName: string; hasBackup: boolean; empty: boolean }

export function githubBackupApp(options: AccountOptions = {}): GitHubApp {
  return options.app ?? {
    clientId: process.env.ONEAGENT_GITHUB_APP_CLIENT_ID?.trim() || REGISTERED_APP.clientId,
    slug: process.env.ONEAGENT_GITHUB_APP_SLUG?.trim() || REGISTERED_APP.slug
  };
}

export function githubAccountStatus(options: AccountOptions = {}): GitHubAccountStatus {
  const app = githubBackupApp(options);
  const account = readAccount(options);
  return {
    appConfigured: Boolean(app.clientId), connected: Boolean(account), via: account ? "app" : "none", login: account?.login,
    links: {
      newRepository: `https://github.com/new?name=${BACKUP_REPOSITORY_NAME}&visibility=private&description=${encodeURIComponent("Private backup of my OneAgent memory")}`,
      install: `https://github.com/apps/${app.slug}/installations/new`,
      authorizations: "https://github.com/settings/apps/authorizations"
    }
  };
}

/** Step 1: ask GitHub for a code the user types on github.com/login/device. */
export async function startGitHubLogin(options: AccountOptions = {}): Promise<{ userCode: string; verificationUri: string; expiresAt: string }> {
  const app = requireApp(options);
  const body = await postForm(options, "https://github.com/login/device/code", { client_id: app.clientId });
  if (typeof body.device_code !== "string" || typeof body.user_code !== "string") throw new Error("GitHub provided no sign-in code. Try again in a moment.");
  const now = clock(options);
  const pending: PendingLogin = {
    deviceCode: body.device_code, userCode: body.user_code,
    verificationUri: typeof body.verification_uri === "string" ? body.verification_uri : "https://github.com/login/device",
    interval: Math.max(5, Number(body.interval) || 5),
    expiresAt: new Date(now.getTime() + (Number(body.expires_in) || 900) * 1000).toISOString()
  };
  writePrivateJson(pendingFile(options), pending);
  return { userCode: pending.userCode, verificationUri: pending.verificationUri, expiresAt: pending.expiresAt };
}

/** Step 2: wait (up to timeoutMs) until the user typed the code and authorized OneAgent. */
export async function waitGitHubLogin(options: AccountOptions & { timeoutMs?: number } = {}): Promise<{ status: "connected"; login: string } | { status: "pending"; userCode: string; verificationUri: string } | { status: "expired" | "denied" | "none" }> {
  const app = requireApp(options);
  const pending = readJson(pendingFile(options)) as PendingLogin | undefined;
  if (!pending) return { status: "none" };
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const deadline = clock(options).getTime() + (options.timeoutMs ?? 90_000);
  let interval = pending.interval;
  while (true) {
    if (clock(options).getTime() >= Date.parse(pending.expiresAt)) { fs.rmSync(pendingFile(options), { force: true }); return { status: "expired" }; }
    const body = await postForm(options, "https://github.com/login/oauth/access_token", {
      client_id: app.clientId, device_code: pending.deviceCode, grant_type: "urn:ietf:params:oauth:grant-type:device_code"
    });
    if (typeof body.access_token === "string" && body.access_token) {
      const login = await currentLogin(options, body.access_token);
      const now = clock(options);
      writeAccount(options, {
        token: body.access_token, login, createdAt: now.toISOString(),
        ...(Number(body.expires_in) > 0 ? { expiresAt: new Date(now.getTime() + Number(body.expires_in) * 1000).toISOString() } : {})
      });
      fs.rmSync(pendingFile(options), { force: true });
      return { status: "connected", login };
    }
    if (body.error === "access_denied") { fs.rmSync(pendingFile(options), { force: true }); return { status: "denied" }; }
    if (body.error === "expired_token") { fs.rmSync(pendingFile(options), { force: true }); return { status: "expired" }; }
    if (body.error === "slow_down") interval += 5;
    else if (body.error !== "authorization_pending") throw new Error(`GitHub connection refused (${String(body.error_description || body.error || "unexpected answer")}).`);
    if (clock(options).getTime() + interval * 1000 > deadline) return { status: "pending", userCode: pending.userCode, verificationUri: pending.verificationUri };
    await sleep(interval * 1000);
  }
}

export function disconnectGitHub(options: AccountOptions = {}): GitHubAccountStatus {
  clearAccount(options);
  fs.rmSync(pendingFile(options), { force: true });
  return githubAccountStatus(options);
}

/** The token OneAgent uses for the backup: the one handed by a host, else the connected account. */
export function githubBackupToken(options: AccountOptions = {}): string | undefined {
  const handed = process.env.ONEAGENT_GITHUB_TOKEN?.trim();
  if (handed && !/\s/.test(handed)) return handed;
  const account = readAccount(options);
  if (!account) return undefined;
  if (account.expiresAt && Date.parse(account.expiresAt) <= clock(options).getTime()) return undefined;
  return account.token;
}

/**
 * The private repositories the connected account let OneAgent reach (where the app
 * is installed), with whether each already holds a OneAgent backup. Nothing to type.
 */
export async function listBackupRepositories(options: AccountOptions = {}): Promise<BackupRepositoryCandidate[]> {
  const token = githubBackupToken(options);
  if (!token) throw new Error("Connect your GitHub account first (sign-in with a code).");
  const installations = await api(options, token, "/user/installations?per_page=100") as { installations?: Array<{ id: number }> };
  const repositories = new Map<string, { full_name: string; private: boolean; size?: number }>();
  for (const installation of installations.installations ?? []) {
    for (let page = 1; page <= 10; page++) {
      const result = await api(options, token, `/user/installations/${installation.id}/repositories?per_page=100&page=${page}`) as { repositories?: Array<{ full_name: string; private: boolean; size?: number }> };
      for (const repository of result.repositories ?? []) repositories.set(repository.full_name.toLowerCase(), repository);
      if ((result.repositories ?? []).length < 100) break;
    }
  }
  const candidates: BackupRepositoryCandidate[] = [];
  for (const [repository, metadata] of [...repositories].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (!metadata.private) continue; // A backup never goes to a public repository.
    const hasBackup = await exists(options, token, `/repos/${repository}/contents/oneagent-memory/manifest.json`);
    candidates.push({ repository, displayName: metadata.full_name, hasBackup, empty: !hasBackup && metadata.size === 0 });
  }
  return candidates;
}

async function currentLogin(options: AccountOptions, token: string): Promise<string> {
  const user = await api(options, token, "/user") as { login?: string };
  if (typeof user.login !== "string") throw new Error("GitHub did not confirm the connected account.");
  return user.login;
}
async function exists(options: AccountOptions, token: string, route: string): Promise<boolean> {
  const response = await request(options, `https://api.github.com${route}`, { headers: apiHeaders(token) });
  if (response.status === 404) return false;
  if (!response.ok) throw new Error(`GitHub answered ${response.status}.`);
  return true;
}
async function api(options: AccountOptions, token: string, route: string): Promise<unknown> {
  const response = await request(options, `https://api.github.com${route}`, { headers: apiHeaders(token) });
  if (response.status === 401) throw new Error("The GitHub connection is no longer valid. Connect your account again (sign-in with a code).");
  if (!response.ok) throw new Error(`GitHub answered ${response.status}.`);
  return response.json();
}
async function postForm(options: AccountOptions, url: string, fields: Record<string, string>): Promise<Record<string, unknown>> {
  const response = await request(options, url, {
    method: "POST", headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields).toString()
  });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}. Check the internet connection and try again.`);
  return await response.json() as Record<string, unknown>;
}
function request(options: AccountOptions, url: string, init: RequestInit): Promise<Response> {
  return (options.fetch ?? fetch)(url, { ...init, redirect: "error", signal: AbortSignal.timeout(20_000) });
}
function apiHeaders(token: string): Record<string, string> {
  return { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "X-GitHub-Api-Version": "2022-11-28" };
}
function requireApp(options: AccountOptions): GitHubApp {
  const app = githubBackupApp(options);
  if (!app.clientId) throw new Error("OneAgent's GitHub connection is not available yet in this version (GitHub app not registered).");
  return app;
}
function clock(options: AccountOptions): Date { return (options.now ?? (() => new Date()))(); }

// Storage: the macOS Keychain when available, else a private file. Never inside the memory.
const KEYCHAIN_SERVICE = "OneAgent GitHub backup";
const KEYCHAIN_ACCOUNT = "github";
function directory(options: AccountOptions): string {
  return options.directory ?? process.env.ONEAGENT_GITHUB_ACCOUNT_DIR ?? path.join(os.homedir(), ".config", "oneagent");
}
function pendingFile(options: AccountOptions): string { return path.join(directory(options), "github-login.json"); }
function accountFile(options: AccountOptions): string { return path.join(directory(options), "github-account.json"); }
function useKeychain(options: AccountOptions): boolean {
  return options.keychain ?? (process.platform === "darwin" && !options.directory && !process.env.ONEAGENT_GITHUB_ACCOUNT_DIR);
}
function readAccount(options: AccountOptions): StoredAccount | undefined {
  let value: unknown;
  if (useKeychain(options)) {
    const result = spawnSync("security", ["find-generic-password", "-s", KEYCHAIN_SERVICE, "-a", KEYCHAIN_ACCOUNT, "-w"], { encoding: "utf8", timeout: 10_000 });
    if (result.status !== 0 || !result.stdout.trim()) return undefined;
    try { value = JSON.parse(Buffer.from(result.stdout.trim(), "base64").toString("utf8")); } catch { return undefined; }
  } else value = readJson(accountFile(options));
  const account = value as StoredAccount | undefined;
  return account && typeof account.token === "string" && typeof account.login === "string" ? account : undefined;
}
function writeAccount(options: AccountOptions, account: StoredAccount): void {
  if (useKeychain(options)) {
    // Through stdin, never argv: the token must not appear in the process list.
    const secret = Buffer.from(JSON.stringify(account)).toString("base64");
    const result = spawnSync("security", ["-i"], { input: `add-generic-password -U -s "${KEYCHAIN_SERVICE}" -a "${KEYCHAIN_ACCOUNT}" -l "${KEYCHAIN_SERVICE}" -w "${secret}"\n`, encoding: "utf8", timeout: 10_000 });
    if (result.status === 0 && readAccount(options)?.token === account.token) return;
    throw new Error("Cannot save the GitHub connection in the macOS keychain.");
  }
  writePrivateJson(accountFile(options), account);
}
function clearAccount(options: AccountOptions): void {
  if (useKeychain(options)) spawnSync("security", ["delete-generic-password", "-s", KEYCHAIN_SERVICE, "-a", KEYCHAIN_ACCOUNT], { encoding: "utf8", timeout: 10_000 });
  fs.rmSync(accountFile(options), { force: true });
}
function readJson(file: string): unknown {
  if (!fs.existsSync(file)) return undefined;
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return undefined; }
}
function writePrivateJson(file: string, value: unknown): void {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(value, null, 2) + "\n", { mode: 0o600 });
  fs.renameSync(temporary, file);
}
