import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, type ChildProcess } from "node:child_process";
import { resolveWorkerNode, workerDiagnostic } from "./node-runtime.ts";

const CLI = path.resolve(import.meta.dirname, "../../cli/src/index.ts");
const MAX_OUTPUT = 16 * 1024 * 1024;

/** A host must bind an existing memory explicitly; never discover one in a product cwd. */
export function requireMemoryConfig(value: string | undefined): string {
  if (!value || !path.isAbsolute(value) || !fs.statSync(value, { throwIfNoEntry: false })?.isFile()) {
    throw new Error("The OneAgent configuration file must be an existing file with an absolute path.");
  }
  return path.normalize(value);
}

/** Internal bridge only. The public MCP surface cannot supply CLI commands or flags. */
export async function runMemoryCommand(configPath: string, args: string[], input?: string): Promise<unknown> {
  return JSON.parse(await runMemoryTextCommand(configPath, [...args, "--json"], input));
}

let toolEngine: ReturnType<typeof createMemoryEngine> | undefined;
/** The agent's tool calls: one engine per MCP server process (a curation makes dozens of calls).
 * Long, rare operations such as a GitHub backup keep runMemoryCommand and their own worker. */
export async function runMemoryToolCommand(configPath: string, args: string[], input?: string): Promise<unknown> {
  toolEngine ??= createMemoryEngine();
  return JSON.parse(await toolEngine.run(configPath, [...args, "--json"], input));
}

/** Host controller bridge, never exposed as an agent-callable arbitrary CLI tool. */
export async function runMemoryTextCommand(configPath: string, args: string[], input?: string): Promise<string> {
  requireMemoryConfig(configPath);
  return runCliRequest(path.dirname(configPath), [...args, "--config", configPath], input);
}

type EngineRequest = { cwd: string; args: string[]; input?: string; resolve: (value: string) => void; reject: (error: Error) => void };
type EngineWorker = {
  child?: ChildProcess; cwd: string; ready: Promise<void>; exited: boolean; stderr: string;
  nextId: number; pending?: { id: number; resolve: (value: string) => void; reject: (error: Error) => void };
  idleTimer?: NodeJS.Timeout;
};

/** A host that sends many commands in a row (the Copilot cockpit: about ten for one Inbox
 * refresh) keeps one engine process instead of starting Node and loading the CLI for each
 * command, which costs ~0.2 s per command on a quiet Mac and much more under endpoint security
 * scanning. Each request still takes and releases the shared memory lock and closes its
 * database (CLI main()), so the agent's tools and VS Code write between requests, and an idle
 * engine owns no database or lock. Requests go one at a time: only the request in flight can be
 * uncertain when the engine stops, it is never replayed, and the next request starts a new
 * engine. Unused for `idleMs`, the engine ends; it never keeps its host process alive. */
export function createMemoryEngine(options: { idleMs?: number } = {}) {
  const idleMs = options.idleMs ?? 3 * 60 * 1000;
  const queue: EngineRequest[] = [];
  let worker: EngineWorker | undefined, inflight: Promise<unknown> | undefined, closed = false;
  const hold = (child: ChildProcess, held: boolean) => {
    for (const handle of [child, child.stdin, child.stdout, child.stderr] as unknown as Array<{ ref?(): void; unref?(): void } | null>) {
      if (held) handle?.ref?.(); else handle?.unref?.();
    }
  };
  const stop = (target: EngineWorker) => {
    clearTimeout(target.idleTimer);
    if (worker === target) worker = undefined;
    // EOF drains the daemon after its current request; never kill a worker that may be writing.
    void target.ready.then(() => { if (!target.exited) target.child?.stdin?.end(); }, () => {});
  };
  const start = (cwd: string): EngineWorker => {
    const target: EngineWorker = { cwd, exited: false, stderr: "", nextId: 0, ready: Promise.resolve() };
    target.ready = (async () => {
      const node = await resolveWorkerNode();
      const child = spawn(node, ["--disable-warning=ExperimentalWarning", CLI, "daemon"], { cwd, stdio: ["pipe", "pipe", "pipe"], shell: false });
      target.child = child;
      let buffer = "", oversized = false;
      await new Promise<void>((resolve, reject) => {
        const startupTimer = setTimeout(() => { reject(engineFailure(false, "The engine did not confirm its start within 15 seconds.")); child.kill(); }, 15000);
        const answer = (line: string) => {
          let message;
          try { message = JSON.parse(line); } catch { return; }
          if (message?.ready === true) { clearTimeout(startupTimer); resolve(); return; }
          const pending = target.pending;
          if (!pending || message?.id !== pending.id) return;
          target.pending = undefined;
          if (message.ok) pending.resolve(String(message.stdout ?? ""));
          else pending.reject(new Error(String(message.error ?? "OneAgent operation failed.")));
        };
        child.on("error", (error: NodeJS.ErrnoException) => { clearTimeout(startupTimer); reject(engineFailure(false, workerDiagnostic("", error.code))); });
        child.stdin.on("error", () => {});
        child.stdout.setEncoding("utf8");
        child.stdout.on("data", (chunk: string) => {
          buffer += chunk;
          let end;
          while ((end = buffer.indexOf("\n")) !== -1) {
            const line = buffer.slice(0, end); buffer = buffer.slice(end + 1);
            if (!oversized) { answer(line); continue; }
            // The request finished; only its answer is unusable.
            oversized = false;
            const pending = target.pending; target.pending = undefined;
            pending?.reject(new Error("OneAgent response exceeds 16 MiB. Narrow the requested entity or search."));
          }
          if (buffer.length > MAX_OUTPUT) { oversized = true; buffer = ""; }
        });
        child.stderr.setEncoding("utf8");
        child.stderr.on("data", (chunk: string) => { target.stderr = (target.stderr + chunk).slice(-16384); });
        child.on("close", (code, signal) => {
          clearTimeout(startupTimer);
          target.exited = true;
          if (worker === target) worker = undefined;
          const detail = `Stopped ${signal ?? code}. ${workerDiagnostic(target.stderr)}`;
          reject(engineFailure(false, detail));
          const pending = target.pending; target.pending = undefined;
          pending?.reject(engineFailure(true, detail));
        });
      });
    })();
    target.ready.catch(() => { if (worker === target) worker = undefined; });
    return target;
  };
  const send = async (request: EngineRequest, retried = false): Promise<string> => {
    if (worker && worker.cwd !== request.cwd) stop(worker);
    const target = worker ?? (worker = start(request.cwd));
    clearTimeout(target.idleTimer);
    await target.ready;
    if (target.exited || !target.child) {
      // It stopped while idle: nothing was sent to it, so one fresh engine may take the request.
      if (retried) throw engineFailure(false, "The engine stopped before the request was sent.");
      return send(request, true);
    }
    hold(target.child, true);
    const child = target.child;
    return new Promise<string>((resolve, reject) => {
      const id = ++target.nextId;
      target.pending = { id, resolve, reject };
      child.stdin!.write(JSON.stringify({ id, args: request.args, input: request.input }) + "\n");
    });
  };
  const drain = () => {
    if (inflight) return;
    const request = queue.shift();
    if (!request) {
      const idle = worker;
      if (idle?.child && !idle.exited) {
        hold(idle.child, false);
        idle.idleTimer = setTimeout(() => stop(idle), idleMs); idle.idleTimer.unref();
      }
      return;
    }
    inflight = send(request).then(request.resolve, (error) => request.reject(error instanceof Error ? error : new Error(String(error))))
      .finally(() => { inflight = undefined; drain(); });
  };
  return {
    /** The running engine's process id, for diagnostics; undefined while none runs. */
    get pid(): number | undefined { return worker && !worker.exited ? worker.child?.pid : undefined; },
    run(configPath: string, args: string[], input?: string): Promise<string> {
      requireMemoryConfig(configPath);
      if (closed) return Promise.reject(new Error("The OneAgent engine was closed."));
      return new Promise<string>((resolve, reject) => {
        queue.push({ cwd: path.dirname(configPath), args: [...args, "--config", configPath], input, resolve, reject });
        drain();
      });
    },
    /** Ends the engine after the request in flight; requests never sent are refused. */
    async close(): Promise<void> {
      closed = true;
      for (const request of queue.splice(0)) request.reject(new Error("The OneAgent engine was closed before this request was sent."));
      await inflight;
      const target = worker;
      if (!target) return;
      stop(target);
      try { await target.ready; } catch { return; }
      const child = target.child;
      if (!child || target.exited) return;
      hold(child, true); // Wait for the engine to end, even while its host is otherwise idle.
      await new Promise<void>((resolve) => child.once("close", () => resolve()));
    }
  };
}

function engineFailure(sent: boolean, detail: string): Error {
  return new Error(sent
    ? `The OneAgent engine stopped after the request was sent. ${detail} Check its result before running a write again; nothing is repeated automatically.`
    : `OneAgent could not start before any memory request. ${detail}`);
}

/** The computer's GitHub connection for backups; needs no memory (a new Mac restoring one). */
export async function runGitHubAccountCommand(args: string[]): Promise<unknown> {
  return JSON.parse(await runCliRequest(os.homedir(), ["memory", "github-account", ...args, "--json"]));
}

/** Restore a GitHub backup into a new folder reserved by the onboarding service. */
export async function restoreMemoryFromGitHub(repository: string, destination: string): Promise<{ configPath: string; root: string; revision: string }> {
  return JSON.parse(await runCliRequest(path.dirname(destination), ["memory", "github-restore", "--repo", repository, "--to", destination, "--json"]));
}

/** Restore a local copy (the one made before a conversion) into a new folder; the memory in use is not touched. */
export async function restoreMemoryFromCopy(copy: string, destination: string): Promise<{ configPath: string; root: string }> {
  return JSON.parse(await runCliRequest(path.dirname(destination), ["memory", "restore", "--from", copy, "--to", destination, "--json"]));
}

/** Initialize only a directory reserved by the onboarding service, using the shared CLI. */
export async function initializeMemory(directory: string): Promise<void> {
  await runCliRequest(directory, ["init"]);
}

async function runCliRequest(cwd: string, args: string[], input?: string): Promise<string> {
  const node = await resolveWorkerNode();
  return new Promise((resolve, reject) => {
    // One short-lived worker per operation reuses the same CLI as VS Code. CLI main()
    // acquires/releases the shared lock. An idle MCP connection owns no DB or lock.
    const child = spawn(node, ["--disable-warning=ExperimentalWarning", CLI, "daemon"], {
      cwd, stdio: ["pipe", "pipe", "pipe"], shell: false
    });
    let stdout = "", stderr = "", lineBuffer = "";
    let bytes = 0;
    let failed = false;
    let sent = false, aborted = false;
    const failure = (detail: string): Error => new Error(sent
      ? `The OneAgent engine stopped after the request was sent. ${detail} Check its result before running a write again; nothing is repeated automatically.`
      : `OneAgent could not start before any memory request. ${detail}`);
    const startupTimer = setTimeout(() => { if (!sent) { aborted = true; child.kill(); reject(failure("The engine did not confirm its start within 15 seconds.")); } }, 15000);
    child.on("error", (error: NodeJS.ErrnoException) => { clearTimeout(startupTimer); reject(failure(workerDiagnostic("", error.code))); });
    // An EPIPE is followed by close; keep its exit diagnostic instead of leaking
    // a raw system error or retrying a possibly delivered write.
    child.stdin.on("error", () => {});
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      bytes += Buffer.byteLength(chunk);
      if (bytes > MAX_OUTPUT) failed = true;
      else {
        stdout += chunk;
        if (!sent && !aborted) {
          lineBuffer += chunk;
          let end;
          while (!sent && (end = lineBuffer.indexOf("\n")) !== -1) {
            const line = lineBuffer.slice(0, end); lineBuffer = lineBuffer.slice(end + 1);
            let message;
            try { message = JSON.parse(line); } catch { continue; }
            if (message?.ready === true) {
              clearTimeout(startupTimer); sent = true;
              // EOF drains the daemon. Never send a request to an unready worker.
              child.stdin.end(JSON.stringify({ id: 1, args, input }) + "\n");
            }
          }
        }
      }
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => { stderr = (stderr + chunk).slice(-16384); });
    child.on("close", (code, signal) => {
      clearTimeout(startupTimer);
      try {
        if (code !== 0) throw failure(`Stopped ${signal ?? code}. ${workerDiagnostic(stderr)}`);
        if (failed) throw new Error("OneAgent response exceeds 16 MiB. Narrow the requested entity or search.");
        let messages;
        try { messages = stdout.trim().split("\n").filter(Boolean).map((line) => JSON.parse(line)); }
        catch { throw failure("Invalid engine answer."); }
        const response = messages.find((message) => message?.id === 1);
        if (!response) throw failure("The engine returned no usable answer.");
        if (!response.ok) throw new Error(String(response.error ?? "OneAgent operation failed."));
        resolve(response.stdout);
      } catch (error) { reject(error); }
    });
    // Do not kill or retry a worker after sending a request: it may have committed.
  });
}
