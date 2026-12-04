import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import {
  isOwnedLegacyMockProviderCommand,
  isOwnedMockProviderSupervisorCommand,
  mockProviderOwnerRecord,
  mockProviderSupervisorArgs,
  readCleanupProcessCommand,
  readProcessCommand,
  stopOwnedMockProvider
} from "../src/process-safety.mjs";

const executeFile = promisify(execFile);
const expected = {
  supervisorPath: "/fixture with spaces/supervisor.mjs",
  legacyExecutablePath: "/fixture with spaces/mock-ai-provider",
  scriptPath: "/fixture with spaces/script.json",
  requestLog: "/fixture with spaces/request.log",
  serverLog: "/fixture with spaces/server.log",
  pidFile: "/fixture with spaces/pid"
};
const linux = { platform: "linux", arch: "x64" };
const nativeArgs = ["/runtime with spaces/node", ...mockProviderSupervisorArgs(expected)];
const response = (value) => async () => ({ stdout: JSON.stringify(value) });

for (const code of ["incomplete", "operation-failed"]) {
  test(`cleanup confirms identity after native ${code}`, () => {
    const failure = Object.assign(new Error("native command unavailable"), { code });
    const readCommand = () => { throw failure; };
    for (const identity of [null, { exited: true }]) {
      assert.equal(readCleanupProcessCommand(123, { readCommand, readIdentity: () => identity }), null);
    }
    for (const identity of [{ exited: false }, {}, undefined]) {
      assert.throws(() => readCleanupProcessCommand(123, { readCommand, readIdentity: () => identity }),
        (error) => error === failure);
    }
    assert.throws(() => readCleanupProcessCommand(123, { readCommand,
      readIdentity: () => { throw new Error("identity unavailable"); }
    }), (error) => error === failure);
  });
}

test("cleanup preserves other native errors without consulting identity", () => {
  for (const code of ["access-denied", "helper-unavailable", "layout-mismatch", "timeout", "unsupported-platform"]) {
    const failure = Object.assign(new Error("native command unavailable"), { code });
    assert.throws(() => readCleanupProcessCommand(123, {
      readCommand: () => { throw failure; },
      readIdentity: () => assert.fail("unrelated native failures are not exit evidence")
    }), (error) => error === failure);
  }
});

test("readable cleanup commands do not need an identity fallback", () => {
  const command = { argv: ["node", "fixture.mjs"] };
  assert.equal(readCleanupProcessCommand(123, {
    readCommand: () => command,
    readIdentity: () => assert.fail("readable command needs no fallback")
  }), command);
});

test("native ownership preserves argument boundaries and whitespace", () => {
  assert.equal(isOwnedMockProviderSupervisorCommand(nativeArgs, expected), true);
  const merged = [...nativeArgs];
  merged.splice(2, 2, `${merged[2]} ${merged[3]}`);
  assert.equal(merged.join(" "), nativeArgs.join(" "));
  assert.equal(isOwnedMockProviderSupervisorCommand(merged, expected), false);
  assert.equal(isOwnedMockProviderSupervisorCommand([...nativeArgs, ""], expected), false);
  assert.equal(isOwnedMockProviderSupervisorCommand(["node\n", ...nativeArgs.slice(1)], expected), false);
  assert.equal(isOwnedMockProviderSupervisorCommand(["untrusted-node", ...nativeArgs.slice(1)], expected), false);
});

test("legacy native ownership accepts only the exact invocation", () => {
  const args = [expected.legacyExecutablePath, "serve", "--providers", "openai",
    "--script", expected.scriptPath, "--port", "0", "--request-log", expected.requestLog];
  assert.equal(isOwnedLegacyMockProviderCommand(args, expected), true);
  assert.equal(isOwnedLegacyMockProviderCommand(["node", ...args], expected), true);
  assert.equal(isOwnedLegacyMockProviderCommand(["node", "unrelated.mjs", ...args], expected), false);
  assert.equal(isOwnedLegacyMockProviderCommand([...args, ""], expected), false);
  const merged = [...args];
  merged.splice(4, 2, `${merged[4]} ${merged[5]}`);
  assert.equal(merged.join(" "), args.join(" "));
  assert.equal(isOwnedLegacyMockProviderCommand(merged, expected), false);
});

test("native reader keeps exact args and bounds the whole helper", async () => {
  const args = ["node", "fixture.mjs", "", "  whitespace  "];
  const result = await readProcessCommand(123, { ...linux, execute: async (file, argv, options) => {
    assert.equal(file, process.execPath);
    assert.match(argv[0], /support[/\\]read-process-command\.mjs$/);
    assert.equal(argv[1], "123");
    assert.equal(options.timeout, 2000);
    assert.equal(options.maxBuffer, 1024 * 1024);
    assert.equal(options.killSignal, "SIGKILL");
    return { stdout: JSON.stringify({ argv: args }) };
  } });
  assert.deepEqual(result, args);
  assert.equal(await readProcessCommand(123, { ...linux, execute: response({ argv: null }) }), null);
});

for (const code of ["access-denied", "helper-unavailable", "layout-mismatch", "incomplete", "timeout", "unsupported-platform"]) {
  test(`native ${code} preserves ownership and does not signal or request stop`, async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "kova-native-owner-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const pidFile = join(dir, "pid");
    const owner = JSON.stringify(mockProviderOwnerRecord(123, "00000000-0000-4000-8000-000000000001"));
    await writeFile(pidFile, owner);
    await assert.rejects(stopOwnedMockProvider({
      ...expected, pidFile,
      inspectProcess: (pid) => readProcessCommand(pid, { ...linux,
        execute: response({ error: { name: "ProcSafeError", code, message: "fixture inspection failure" } }) }),
      requestStop: () => assert.fail("must not request stop"),
      signalProcess: () => assert.fail("must not signal")
    }), { name: "ProcSafeError", code });
    assert.equal(await readFile(pidFile, "utf8"), owner);
  });
}

for (const value of [{}, null, [], { argv: [] }, { argv: [123] }, { argv: ["node\0"] },
  { argv: null, error: { code: "incomplete" } }, { error: {} }]) {
  test(`malformed native envelope ${JSON.stringify(value)} is never absence`, async () => {
    await assert.rejects(readProcessCommand(123, { ...linux, execute: response(value) }), {
      code: "ERR_PROCESS_INSPECTION_INCOMPLETE"
    });
  });
}

test("invalid native JSON and helper launch failures remain errors", async () => {
  await assert.rejects(readProcessCommand(123, { ...linux, execute: async () => ({ stdout: "not JSON" }) }), {
    code: "ERR_PROCESS_INSPECTION_INCOMPLETE"
  });
  const failure = Object.assign(new Error("fixture unavailable"), { code: "ENOENT" });
  await assert.rejects(readProcessCommand(123, { ...linux, execute: async () => { throw failure; } }),
    (error) => error === failure);
});

test("hung inspection helper is killed and reaped within the caller deadline", async () => {
  let child;
  await assert.rejects(readProcessCommand(123, { ...linux, execute: (_file, _args, options) => {
    const result = executeFile(process.execPath, ["-e", "setInterval(() => {}, 1000)"], options);
    child = result.child;
    return result;
  } }), (error) => error.killed && error.signal === "SIGKILL");
  assert.equal(child.signalCode, "SIGKILL");
  assert.throws(() => process.kill(child.pid, 0), { code: "ESRCH" });
});

test("helper output overflow is an error", async () => {
  await assert.rejects(readProcessCommand(123, { ...linux, execute: (_file, _args, options) =>
    executeFile(process.execPath, ["-e", "process.stdout.write('x'.repeat(1048577))"], options)
  }), { code: "ERR_CHILD_PROCESS_STDIO_MAXBUFFER" });
});

test("other platforms and unsupported Linux architectures retain ps", async () => {
  for (const target of [{ platform: "darwin", arch: "arm64" }, { platform: "linux", arch: "riscv64" }]) {
    assert.equal(await readProcessCommand(123, { ...target, execute: async (file, args) => {
      assert.equal(file, "ps");
      assert.deepEqual(args, ["-ww", "-p", "123", "-o", "command="]);
      return { stdout: "node fixture.mjs\n" };
    } }), "node fixture.mjs");
  }
});

test("published native helper reads real Linux argument boundaries and disappearance", {
  skip: process.platform !== "linux" || !["x64", "arm64"].includes(process.arch)
}, async (t) => {
  const args = ["-e", "setInterval(() => {}, 1000)", "space separated", "", "--script=literal"];
  const child = spawn(process.execPath, args, { stdio: "ignore" });
  const exited = once(child, "exit");
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
    await exited;
  });
  await once(child, "spawn");
  assert.deepEqual(await readProcessCommand(child.pid), [process.execPath, ...args]);
  child.kill("SIGKILL");
  await exited;
  assert.equal(await readProcessCommand(child.pid), null);
});

test("native cleanup recognizes an exited process before its parent reaps it", {
  skip: process.platform !== "linux" || !["x64", "arm64"].includes(process.arch),
  timeout: 10000
}, async (t) => {
  const { readProcessIdentity } = await import("@openclaw/proc-safe/identity");
  const parent = spawn(process.execPath, ["-e", `
    const { spawn } = require("node:child_process");
    const child = spawn(process.execPath, ["-e", "process.send('ready'); setInterval(() => {}, 1000)"],
      { stdio: ["ignore", "ignore", "ignore", "ipc"] });
    child.once("message", () => { process.send(child.pid); process.kill(process.pid, "SIGSTOP"); });
  `], { stdio: ["ignore", "ignore", "ignore", "ipc"] });
  const exited = once(parent, "exit");
  let pid;
  t.after(async () => {
    if (pid) {
      try { process.kill(pid, "SIGKILL"); } catch (error) { if (error.code !== "ESRCH") throw error; }
    }
    parent.kill("SIGCONT");
    parent.kill("SIGTERM");
    await exited;
  });
  [pid] = await once(parent, "message");
  const deadline = Date.now() + 3000;
  while (!(await readFile(`/proc/${parent.pid}/stat`, "utf8")).includes(") T ")) {
    assert.ok(Date.now() < deadline, "fixture parent did not stop");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  // The stopped parent cannot reap this exit while command inspection runs.
  process.kill(pid, "SIGTERM");
  while (!readProcessIdentity(pid)?.exited) {
    assert.ok(Date.now() < deadline, "fixture did not become an exited process");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.equal(await readProcessCommand(pid), null);
  const directory = await mkdtemp(join(tmpdir(), "kova-exited-owner-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const pidFile = join(directory, "pid");
  await writeFile(pidFile, JSON.stringify(mockProviderOwnerRecord(pid, "00000000-0000-4000-8000-000000000001")));
  const result = await stopOwnedMockProvider({ ...expected, pidFile,
    requestStop: () => assert.fail("exited processes need no stop request"),
    signalProcess: () => assert.fail("exited processes must not be signaled")
  });
  assert.equal(result.status, "not-running");
  await assert.rejects(readFile(pidFile), { code: "ENOENT" });
});
