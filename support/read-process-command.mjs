try {
  const { readProcessCommand } = await import("@openclaw/proc-safe/inspect");
  const pid = Number(process.argv[2]);
  let command;
  try {
    command = readProcessCommand(pid);
  } catch (error) {
    if (error.code !== "incomplete") throw error;
    // Linux retains zombies until their parent reaps them, but they no longer
    // have a command image or any running work for cleanup to stop.
    const { readProcessIdentity } = await import("@openclaw/proc-safe/identity");
    const identity = readProcessIdentity(pid);
    if (identity !== null && !identity.exited) throw error;
    command = null;
  }
  // Ownership needs exact arguments only. Never copy the inspected environment.
  process.stdout.write(JSON.stringify({ argv: command === null ? null : command.argv }));
} catch (error) {
  process.stdout.write(JSON.stringify({ error: {
    name: error.name,
    code: error.code ?? "ERR_PROCESS_INSPECTION_FAILED",
    message: error.message
  } }));
}
