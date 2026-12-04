import { readCleanupProcessCommand } from "../src/process-safety.mjs";

try {
  const { readProcessCommand } = await import("@openclaw/proc-safe/inspect");
  const { readProcessIdentity } = await import("@openclaw/proc-safe/identity");
  const pid = Number(process.argv[2]);
  const command = readCleanupProcessCommand(pid, {
    readCommand: readProcessCommand,
    readIdentity: readProcessIdentity
  });
  // Ownership needs exact arguments only. Never copy the inspected environment.
  process.stdout.write(JSON.stringify({ argv: command === null ? null : command.argv }));
} catch (error) {
  process.stdout.write(JSON.stringify({ error: {
    name: error.name,
    code: error.code ?? "ERR_PROCESS_INSPECTION_FAILED",
    message: error.message
  } }));
}
