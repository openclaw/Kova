import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { link, readFile, rename, rm, writeFile } from "node:fs/promises";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const mockProviderOwnerSchema = "kova.mock-provider-owner.v1";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function positiveProcessId(value, label = "pid") {
  const text = typeof value === "string" ? value.trim() : null;
  if (text !== null && !/^[1-9][0-9]*$/.test(text)) {
    throw new Error(`${label} must be a positive integer, got ${JSON.stringify(value)}`);
  }
  const pid = typeof value === "number" ? value : text === null ? Number.NaN : Number(text);
  if (!Number.isSafeInteger(pid) || pid <= 0) {
    throw new Error(`${label} must be a positive integer, got ${JSON.stringify(value)}`);
  }
  return pid;
}

export function isOwnedMockProviderSupervisorCommand(command, expected) {
  if (Array.isArray(command)) {
    return isNodeExecutable(command[0]) && sameArguments(command.slice(1), mockProviderSupervisorArgs(expected));
  }
  const text = String(command ?? "").trim();
  const args = mockProviderSupervisorArgs(expected).map(escapeRegExp).join("\\s+");
  const invocation = new RegExp(
    `^(?:node|\\S*[\\\\/]node)\\s+${args}\\s*$`
  );
  return invocation.test(text);
}

export function isOwnedLegacyMockProviderCommand(command, expected) {
  if (Array.isArray(command)) {
    const args = [expected.legacyExecutablePath, "serve", "--providers", "openai",
      "--script", expected.scriptPath, "--port", "0", "--request-log", expected.requestLog];
    return sameArguments(isNodeExecutable(command[0]) ? command.slice(1) : command, args);
  }
  const text = String(command ?? "").trim();
  const executable = escapeRegExp(expected.legacyExecutablePath);
  const script = escapeRegExp(expected.scriptPath);
  const requestLog = escapeRegExp(expected.requestLog);
  const invocation = new RegExp(
    `^(?:(?:node|\\S*[\\\\/]node)\\s+)?${executable}\\s+serve\\s+--providers\\s+openai\\s+--script\\s+${script}\\s+--port\\s+0\\s+--request-log\\s+${requestLog}\\s*$`
  );
  return invocation.test(text);
}

export function mockProviderSupervisorArgs(expected) {
  return [
    expected.supervisorPath,
    "--script", expected.scriptPath,
    "--request-log", expected.requestLog,
    "--server-log", expected.serverLog,
    "--pid-file", expected.pidFile
  ];
}

export function mockProviderOwnerRecord(pid, token) {
  return {
    schemaVersion: mockProviderOwnerSchema,
    pid: positiveProcessId(pid, "mock provider pid"),
    token: validOwnerToken(token)
  };
}

export async function resolveOwnedMockProviderPid(options) {
  const {
    pidFile,
    supervisorPath,
    scriptPath,
    requestLog,
    serverLog,
    inspectProcess = readProcessCommand
  } = options;
  let rawOwner;
  try {
    rawOwner = await readFile(pidFile, "utf8");
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "EISDIR") {
      return null;
    }
    throw error;
  }

  let owner;
  try {
    owner = parseMockProviderOwner(rawOwner);
  } catch {
    return null;
  }
  const command = await inspectProcess(owner.pid);
  if (command === null || !isOwnedMockProviderSupervisorCommand(command, {
    pidFile,
    supervisorPath,
    scriptPath,
    requestLog,
    serverLog
  })) {
    return null;
  }
  return owner.pid;
}

export function mockProviderStopFile(pidFile, owner) {
  const pid = positiveProcessId(owner.pid, "mock provider pid");
  return `${pidFile}.stop.${pid}.${validOwnerToken(owner.token)}`;
}

export async function stopOwnedMockProvider(options) {
  const {
    pidFile,
    supervisorPath,
    legacyExecutablePath,
    scriptPath,
    requestLog,
    serverLog,
    inspectProcess = readProcessCommand,
    requestStop = writeStopRequest,
    signalProcess = process.kill,
    stopTimeoutMs = 5000,
    pollIntervalMs = 50,
    wait = sleep
  } = options;
  const expectedCommand = {
    supervisorPath,
    legacyExecutablePath,
    scriptPath,
    requestLog,
    serverLog,
    pidFile
  };
  let rawOwner;
  try {
    rawOwner = await readFile(pidFile, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") {
      return { status: "already-absent", pid: null };
    }
    throw error;
  }

  let result;
  let owner;
  let pid;
  let legacy = false;
  try {
    owner = parseMockProviderOwner(rawOwner);
    pid = owner.pid;
  } catch {
    try {
      pid = positiveProcessId(rawOwner, "legacy mock provider pid");
      legacy = true;
    } catch {
      result = { status: "invalid-pid", pid: null };
    }
  }

  if (!result) {
    const command = await inspectProcess(pid);
    if (command === null) {
      result = { status: legacy ? "legacy-not-running" : "not-running", pid };
    } else if (legacy) {
      if (!isOwnedLegacyMockProviderCommand(command, expectedCommand)) {
        throw new Error(`legacy mock provider pid ${pid} does not match the expected command; retaining ${pidFile}`);
      }
      try {
        signalProcess(pid, "SIGTERM");
      } catch (error) {
        if (error.code === "ESRCH") {
          result = { status: "legacy-not-running", pid };
        } else {
          throw error;
        }
      }
      if (!result) {
        const stopped = await waitForProcessExit({
          pid,
          isExpectedCommand: (currentCommand) => isOwnedLegacyMockProviderCommand(currentCommand, expectedCommand),
          inspectProcess,
          stopTimeoutMs,
          pollIntervalMs,
          wait
        });
        if (!stopped) {
          throw new Error(`legacy mock provider ${pid} did not stop within ${stopTimeoutMs}ms`);
        }
        result = { status: "legacy-stopped", pid };
      }
    } else if (!isOwnedMockProviderSupervisorCommand(command, expectedCommand)) {
      result = { status: "identity-mismatch", pid };
    } else {
      const stopFile = mockProviderStopFile(pidFile, owner);
      await requestStop(stopFile);
      const stopped = await waitForProcessExit({
        pid,
        isExpectedCommand: (currentCommand) => isOwnedMockProviderSupervisorCommand(currentCommand, expectedCommand),
        inspectProcess,
        stopTimeoutMs,
        pollIntervalMs,
        wait
      });
      if (!stopped) {
        throw new Error(`mock provider supervisor ${pid} did not stop within ${stopTimeoutMs}ms`);
      }
      result = { status: "stopped", pid };
    }
  }

  await removeOwnedControlFiles({
    pidFile,
    rawOwner,
    stopFile: owner ? mockProviderStopFile(pidFile, owner) : null
  });
  return result;
}

function parseMockProviderOwner(rawOwner) {
  const parsed = JSON.parse(rawOwner);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("mock provider owner must be an object");
  }
  if (parsed.schemaVersion !== mockProviderOwnerSchema) {
    throw new Error(`unsupported mock provider owner schema: ${String(parsed.schemaVersion)}`);
  }
  return mockProviderOwnerRecord(parsed.pid, parsed.token);
}

async function removeOwnedControlFiles({ pidFile, rawOwner, stopFile }) {
  if (stopFile) {
    await rm(stopFile, { force: true });
  }
  await removeMockProviderOwnerFile(pidFile, rawOwner);
}

export async function removeMockProviderOwnerFile(pidFile, expectedOwner) {
  let currentOwner;
  try {
    currentOwner = await readFile(pidFile, "utf8");
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "EISDIR") {
      return;
    }
    throw error;
  }
  if (currentOwner !== expectedOwner) {
    return;
  }

  // Claim the path atomically, then verify the claimed generation. If a
  // replacement won the race, restore its record without overwriting a newer one.
  const claimedFile = `${pidFile}.cleanup.${randomUUID()}`;
  try {
    await rename(pidFile, claimedFile);
  } catch (error) {
    if (error.code === "ENOENT") {
      return;
    }
    throw error;
  }
  // Retain the claim for recovery if it cannot be read or restored. It may be
  // the only remaining copy of a replacement owner's record.
  const claimedOwner = await readFile(claimedFile, "utf8");
  if (claimedOwner !== expectedOwner) {
    try {
      await link(claimedFile, pidFile);
    } catch (error) {
      if (error.code !== "EEXIST") {
        throw error;
      }
    }
  }
  await rm(claimedFile, { force: true });
}

async function waitForProcessExit(options) {
  const {
    pid,
    isExpectedCommand,
    inspectProcess,
    stopTimeoutMs,
    pollIntervalMs,
    wait
  } = options;
  const deadline = Date.now() + Math.max(0, stopTimeoutMs);

  while (true) {
    const command = await inspectProcess(pid);
    if (command === null || !isExpectedCommand(command)) {
      return true;
    }
    if (Date.now() >= deadline) {
      return false;
    }
    await wait(Math.min(Math.max(1, pollIntervalMs), deadline - Date.now()));
  }
}

export function readCleanupProcessCommand(pid, { readCommand, readIdentity }) {
  try {
    return readCommand(pid);
  } catch (error) {
    if (error.code !== "incomplete" && error.code !== "operation-failed") throw error;
    // Command files can vanish during exit or stay unreadable until reaping.
    // Only independent identity evidence can turn that error into completion.
    let identity;
    try {
      identity = readIdentity(pid);
    } catch {
      throw error;
    }
    if (identity === null || identity?.exited === true) return null;
    throw error;
  }
}

export async function readProcessCommand(pid, {
  platform = process.platform,
  arch = process.arch,
  execute = execFileAsync
} = {}) {
  positiveProcessId(pid);
  if (platform === "linux" && ["x64", "arm64"].includes(arch)) {
    // Keep synchronous native inspection in an owned, killable process. Its
    // startup and output stay inside the same limits as the other readers.
    const { stdout } = await execute(process.execPath, [
      fileURLToPath(new URL("../support/read-process-command.mjs", import.meta.url)), String(pid)
    ], { encoding: "utf8", maxBuffer: 1024 * 1024, timeout: 2000, killSignal: "SIGKILL" });
    let result;
    try {
      result = JSON.parse(stdout);
    } catch (cause) {
      throw incompleteCommand(cause);
    }
    if (!result || typeof result !== "object" || Array.isArray(result) || Object.keys(result).length !== 1) {
      throw incompleteCommand();
    }
    if (result.error && typeof result.error.code === "string" && result.error.code &&
        typeof result.error.message === "string" && typeof result.error.name === "string") {
      const error = new Error(result.error.message);
      error.name = result.error.name;
      error.code = result.error.code;
      throw error;
    }
    if (Object.hasOwn(result, "argv") && result.argv === null) return null;
    if (Array.isArray(result.argv) && result.argv.length > 0 &&
        result.argv.every((arg) => typeof arg === "string" && !arg.includes("\0"))) {
      return result.argv;
    }
    throw incompleteCommand();
  }
  return readPsProcessCommand(pid, execute);
}

async function readPsProcessCommand(pid, execute) {
  let inspectionError;
  try {
    const result = await execute("ps", ["-ww", "-p", String(pid), "-o", "command="], {
      encoding: "utf8",
      maxBuffer: 1024 * 1024,
      timeout: 2000
    });
    const command = result.stdout.trim();
    if (command) {
      return command;
    }
  } catch (error) {
    if (typeof error.code !== "number" || error.code !== 1) {
      throw error;
    }
    inspectionError = error;
  }

  // An empty ps observation can also mean an unreadable or replaced process.
  // Keep owner records unless the signal namespace confirms disappearance.
  try {
    process.kill(pid, 0);
  } catch (error) {
    if (error.code === "ESRCH") {
      return null;
    }
    throw error;
  }
  const error = new Error(`process ${pid} exists but its command could not be read`, {
    cause: inspectionError
  });
  error.code = "ERR_PROCESS_INSPECTION_INCOMPLETE";
  throw error;
}

function incompleteCommand(cause) {
  const error = new Error("native process command inspection returned incomplete output", { cause });
  error.code = "ERR_PROCESS_INSPECTION_INCOMPLETE";
  return error;
}

function isNodeExecutable(value) {
  return typeof value === "string" && value.split(/[\\/]/).at(-1) === "node";
}

function sameArguments(actual, expected) {
  return actual.length === expected.length && actual.every((arg, index) => arg === expected[index]);
}

async function writeStopRequest(stopFile) {
  await writeFile(stopFile, `${Date.now()}\n`, "utf8");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function validOwnerToken(value) {
  if (typeof value !== "string" || !uuidPattern.test(value)) {
    throw new Error(`mock provider owner token must be a UUID, got ${JSON.stringify(value)}`);
  }
  return value;
}
