import { runMemoryCommand } from "./cli-bridge.ts";

interface Binding { requireConfig(): string }
interface Options { firstDelayMs?: number; everyMs?: number; run?: (configPath: string) => Promise<unknown> }

/**
 * Checks every hour, while a Copilot session is open, whether the automatic GitHub
 * backup is due, and runs it. The CLI decides (frequency, nothing to send, run lock
 * shared with VS Code and other sessions); results are kept in the memory's backup
 * status, so a failure here is never raised into the session.
 */
export function startBackupSchedule(binding: Binding, options: Options = {}): () => void {
  const run = options.run ?? ((configPath: string) => runMemoryCommand(configPath, ["memory", "github-backup", "run"]));
  let running = false;
  const tick = async () => {
    if (running) return;
    let configPath: string;
    try { configPath = binding.requireConfig(); } catch { return; } // No memory yet: nothing to back up.
    running = true;
    try { await run(configPath); } catch { /* recorded in the backup status */ } finally { running = false; }
  };
  const first = setTimeout(() => void tick(), options.firstDelayMs ?? 2 * 60_000);
  const timer = setInterval(() => void tick(), options.everyMs ?? 60 * 60_000);
  first.unref?.(); timer.unref?.();
  return () => { clearTimeout(first); clearInterval(timer); };
}
