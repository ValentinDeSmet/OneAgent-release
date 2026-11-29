// Automatic backup of the memory to a private GitHub repository.
// The engine and the GitHub connection live in the CLI (`memory github-backup`,
// `memory github-account`). This file schedules the backup and guides the set-up
// with the host's own dialogs: the GitHub Copilot app cockpit first, VS Code too.
const path = require("node:path");

const POLL_MS = 60 * 60 * 1000;
const FIRST_CHECK_DELAY_MS = 2 * 60 * 1000;
const WAIT_ROUNDS = 6; // 6 × 90 s: GitHub's code is valid 15 minutes.
const INTERVALS = [
  { hours: 1, label: "Every hour" },
  { hours: 6, label: "Every 6 hours" },
  { hours: 12, label: "Every 12 hours" },
  { hours: 24, label: "Every day", description: "Recommended" },
  { hours: 72, label: "Every 3 days" },
  { hours: 168, label: "Every week" }
];
const STEP_CREATE = "1. Create the private repository";
const STEP_INSTALL = "2. Install OneAgent Backup";
const STEP_CONNECT = "3. Connect my account";

class GitHubMemoryBackup {
  constructor(context, hostApi, cli, options = {}) {
    this.context = context;
    this.vscode = hostApi;
    this.cli = cli;
    this.onChanged = options.onChanged;
    this.timer = undefined;
    this.firstTimer = undefined;
    this.running = undefined;
  }

  start() {
    if (this.timer) return;
    // Let the cockpit load first; then check every hour. The CLI decides whether a backup is due.
    this.firstTimer = setTimeout(() => this.triggerDueCheck(), FIRST_CHECK_DELAY_MS);
    this.timer = setInterval(() => this.triggerDueCheck(), POLL_MS);
  }

  dispose() {
    if (this.firstTimer) clearTimeout(this.firstTimer);
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    this.firstTimer = undefined;
  }

  triggerDueCheck() {
    void this.run(false).catch((error) => this.cli.output.appendLine(`GitHub backup check failed: ${message(error)}`));
  }

  async status() {
    return this.cli.json(["memory", "github-backup", "status", "--json"]);
  }

  /** One run. force=true backs up now even when not due. Never opens a dialog. */
  async run(force) {
    if (this.running) return this.running;
    this.running = (async () => {
      const report = await this.status().catch(() => null);
      if (!report || !report.configured || !report.enabled) return report;
      if (!force && !report.due) return report;
      const result = await this.cliJson(["memory", "github-backup", "run", ...(force ? ["--force"] : []), "--json"]);
      if (result) this.cli.output.appendLine(`GitHub backup: ${result.result}${result.error ? ` — ${result.error}` : ""}`);
      this.onChanged?.();
      return result;
    })().finally(() => { this.running = undefined; });
    return this.running;
  }

  async backupNow() {
    const report = await this.status().catch(() => null);
    if (!report || !report.configured) return this.setup();
    const result = await this.vscode.window.withProgress(
      { location: this.vscode.ProgressLocation.Notification, title: "Backing up the memory to GitHub" },
      () => this.run(true)
    );
    await this.announce(result);
    return result;
  }

  /** Guided set-up: private repository, OneAgent Backup installed on it only, code sign-in, then pick it from a list. */
  async setup() {
    const vscode = this.vscode;
    const account = await this.ensureConnected();
    if (!account) return undefined;
    const repositories = await this.cliJson(["memory", "github-account", "repos", "--json"]).catch(async (error) => {
      await vscode.window.showErrorMessage(`Cannot list your GitHub repositories: ${message(error)}`);
      return undefined;
    });
    if (!repositories) return undefined;
    if (!repositories.length) {
      const choice = await vscode.window.showInformationMessage(
        `Signed in as @${account.login}, but OneAgent has access to no private repository. Create a private repository dedicated to the backup, install OneAgent Backup on that repository only, then run the set-up again.`,
        { modal: true }, STEP_CREATE, STEP_INSTALL
      );
      if (choice) await this.open(choice === STEP_CREATE ? account.links.newRepository : account.links.install);
      return undefined;
    }
    const current = await this.status().catch(() => null);
    const picked = await vscode.window.showQuickPick(
      repositories.map((repo) => ({
        label: repo.displayName, repository: repo.repository, picked: repo.repository === current?.repository,
        description: repo.hasBackup ? "already holds a backup" : repo.empty ? "empty" : ""
      })),
      { title: "Backup repository", placeHolder: `Private repositories where OneAgent Backup is installed (@${account.login})` }
    );
    if (!picked) return undefined;
    const interval = await vscode.window.showQuickPick(
      INTERVALS.map((item) => ({ ...item, picked: item.hours === (current?.everyHours || 24) })),
      { title: "Backup frequency", placeHolder: "How often to back up? Nothing is sent when the memory has not changed." }
    );
    if (!interval) return undefined;
    const result = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: `First backup to ${picked.label}` },
      () => this.cliJson(["memory", "github-backup", "setup", "--repo", picked.repository, "--every-hours", String(interval.hours), "--json"])
    ).catch(async (error) => {
      await vscode.window.showErrorMessage(`GitHub backup not set up: ${message(error)}`);
      return undefined;
    });
    this.onChanged?.();
    if (result) await this.announce(result, true);
    return result;
  }

  /** Returns the connected account, guiding the three GitHub steps when needed. */
  async ensureConnected() {
    const vscode = this.vscode;
    let account = await this.cliJson(["memory", "github-account", "status", "--json"]);
    if (!account.appConfigured) {
      await vscode.window.showErrorMessage("GitHub backup is not available yet in this version of OneAgent.");
      return undefined;
    }
    if (account.connected) return account;
    while (true) {
      const choice = await vscode.window.showInformationMessage(
        "To back up your memory to GitHub: 1. create a dedicated private repository (OneAgent suggests “oneagent-memory”); 2. install OneAgent Backup on that repository only; 3. connect your account with a code. No key or password to copy.",
        { modal: true }, STEP_CREATE, STEP_INSTALL, STEP_CONNECT
      );
      if (choice === STEP_CREATE) { await this.open(account.links.newRepository); continue; }
      if (choice === STEP_INSTALL) { await this.open(account.links.install); continue; }
      if (choice !== STEP_CONNECT) return undefined;
      break;
    }
    const login = await this.cliJson(["memory", "github-account", "connect", "--json"]).catch(async (error) => {
      await vscode.window.showErrorMessage(`Cannot connect to GitHub: ${message(error)}`);
      return undefined;
    });
    if (!login) return undefined;
    const go = await vscode.window.showInformationMessage(
      `Your code: ${login.userCode}. Open GitHub, sign in to the account that owns the backup repository, type this code, then authorize OneAgent Backup.`,
      { modal: true }, "Open GitHub"
    );
    if (go !== "Open GitHub") return undefined;
    await this.open(login.verificationUri);
    const outcome = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: `Waiting for your authorization on GitHub (code ${login.userCode})` },
      async () => {
        for (let round = 0; round < WAIT_ROUNDS; round++) {
          const result = await this.cliJson(["memory", "github-account", "wait", "--timeout-seconds", "90", "--json"]);
          if (result.status !== "pending") return result;
        }
        return { status: "expired" };
      }
    ).catch((error) => ({ status: "error", error: message(error) }));
    if (outcome.status !== "connected") {
      await vscode.window.showErrorMessage(outcome.status === "denied" ? "Authorization refused on GitHub. Nothing was connected."
        : outcome.status === "error" ? `Cannot connect to GitHub: ${outcome.error}`
        : "The code expired before the authorization. Run the set-up again to get a new one.");
      return undefined;
    }
    account = await this.cliJson(["memory", "github-account", "status", "--json"]);
    return account;
  }

  async toggle() {
    const report = await this.status().catch(() => null);
    if (!report || !report.configured) return this.setup();
    const result = await this.cliJson(["memory", "github-backup", report.enabled ? "disable" : "enable", "--json"]);
    this.onChanged?.();
    await this.vscode.window.showInformationMessage(result.enabled
      ? `GitHub backup turned on again to ${result.repository}.`
      : "GitHub backup turned off. Nothing is deleted from the repository.");
    return result;
  }

  /** VS Code only: restore a backup into a new folder, then switch to it. The Copilot app does this at onboarding. */
  async restore() {
    const vscode = this.vscode;
    const account = await this.ensureConnected();
    if (!account) return undefined;
    const repositories = (await this.cliJson(["memory", "github-account", "repos", "--json"])).filter((repo) => repo.hasBackup);
    if (!repositories.length) {
      await vscode.window.showInformationMessage(`No OneAgent backup is accessible for @${account.login}. Check that OneAgent Backup is installed on the backup repository.`);
      return undefined;
    }
    const picked = await vscode.window.showQuickPick(repositories.map((repo) => ({ label: repo.displayName, repository: repo.repository })), { title: "Backup to restore" });
    if (!picked) return undefined;
    const parent = await vscode.window.showOpenDialog({
      canSelectFiles: false, canSelectFolders: true, canSelectMany: false,
      title: "Folder where the restored memory is created", openLabel: "Choose this folder"
    });
    if (!parent || !parent.length) return undefined;
    const folderName = await vscode.window.showInputBox({
      ignoreFocusOut: true, prompt: "Name of the new memory folder (it must not exist yet)", value: "OneAgentMemory",
      validateInput: (value) => /^[^/\\]+$/.test(value || "") ? undefined : "A plain folder name"
    });
    if (!folderName) return undefined;
    const destination = path.join(parent[0].fsPath, folderName.trim());
    const restored = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: `Restoring from ${picked.label}` },
      () => this.cliJson(["memory", "github-restore", "--repo", picked.repository, "--to", destination, "--json"])
    ).catch(async (error) => {
      await vscode.window.showErrorMessage(`Restauration impossible : ${message(error)}`);
      return undefined;
    });
    if (!restored) return undefined;
    const choice = await vscode.window.showInformationMessage(
      `Memory restored in ${restored.root}. Use it now? Then remember to turn the GitHub backup on again from the settings.`,
      { modal: true }, "Use this memory"
    );
    if (choice === "Use this memory") {
      await vscode.workspace.getConfiguration("workMemory").update("configPath", restored.configPath, vscode.ConfigurationTarget.Global);
      await vscode.commands.executeCommand("workbench.action.reloadWindow");
    }
    return restored;
  }

  async announce(result, setup = false) {
    if (!result) return;
    const vscode = this.vscode;
    if (result.result === "failed") {
      await vscode.window.showErrorMessage(`GitHub backup failed: ${result.error}`);
    } else if (result.result === "published" || result.result === "unchanged") {
      const what = result.result === "published" ? "sent" : "already up to date";
      await vscode.window.showInformationMessage(setup
        ? `Backup turned on to ${result.repository}, ${INTERVALS.find((item) => item.hours === result.everyHours)?.label.toLowerCase() || `every ${result.everyHours} h`}. First backup ${what}.`
        : `Sauvegarde ${what} vers ${result.repository}.`);
    } else if (result.result === "busy") {
      await vscode.window.showInformationMessage("A backup is already running.");
    }
  }

  async open(url) {
    await this.vscode.env.openExternal(this.vscode.Uri.parse(url));
  }

  async cliJson(args) {
    // A separate process: a backup may take a while and must not hold the cockpit command queue.
    const output = await this.cli.runNow(args, { logOutput: false });
    return output ? JSON.parse(output) : null;
  }
}

function message(error) {
  return error instanceof Error ? error.message : String(error);
}

module.exports = { GitHubMemoryBackup, GITHUB_BACKUP_INTERVALS: INTERVALS };
