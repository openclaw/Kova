import "./startup-resources.mjs";
import assert from "node:assert/strict";
import childProcess, { spawnSync } from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import test from "node:test";
import { linuxCommandOwnerInvocation } from "../src/collectors/linux-command-owner.mjs";
import { runCommand, quoteShell, runWithCommandEnv } from "../src/commands.mjs";

test("native owner builds retry image downloads but never retry a compiler failure", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "kova-owner-build-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(join(root, "sleep"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
  await writeFile(join(root, "docker"), `#!/bin/sh
echo "$1" >> "$HOME/calls"
case "$1" in
  image) test "$MODE" = cached ;;
  pull) test "$MODE" = transient && test "$(grep -c '^pull$' "$HOME/calls")" -gt 1 ;;
  run) exit 37 ;;
  *) exit 2 ;;
esac
`, { mode: 0o755 });
  for (const [mode, code, calls] of [
    ["transient", 37, ["image", "pull", "pull", "run"]],
    ["offline", 1, ["image", "pull", "pull", "pull"]],
    ["cached", 37, ["image", "run"]]
  ]) {
    const log = join(root, "calls");
    await writeFile(log, "");
    const result = spawnSync("bash", ["scripts/build-resource-command-owners.sh", "--check"], {
      env: { HOME: root, PATH: `${root}:${process.env.PATH}`, MODE: mode }, encoding: "utf8"
    });
    assert.equal(result.status, code, result.stderr);
    assert.deepEqual((await readFile(log, "utf8")).trim().split("\n"), calls);
  }
});

for (const denial of ["EPERM", "EACCES", "ETIMEDOUT", 70]) {
  test(`a ${denial} native owner denial cleans up and caches the direct helper`, async (t) => {
    const root = await mkdtemp(join(tmpdir(), "kova-command-owner-denied-"));
    const architecture = Object.getOwnPropertyDescriptor(process, "arch");
    Object.defineProperty(process, "arch", { ...architecture, value: "x64" });
    const probe = t.mock.method(childProcess, "spawnSync", () => typeof denial === "number"
      ? { status: denial }
      : { error: Object.assign(new Error("execution denied"), { code: denial }) });
    syncBuiltinESMExports();
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        assert.deepEqual(linuxCommandOwnerInvocation("/node", ["helper", "command"], root, {}), {
          file: "/node", args: ["helper", "command"]
        });
      }
      assert.equal(probe.mock.callCount(), 1);
      assert.deepEqual(await readdir(join(root, "libexec")), []);
    } finally {
      probe.mock.restore();
      syncBuiltinESMExports();
      Object.defineProperty(process, "arch", architecture);
      await rm(root, { recursive: true, force: true });
    }
  });
}

test("unexpected native owner probe errors remain fatal and clean up the helper", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "kova-command-owner-error-"));
  const architecture = Object.getOwnPropertyDescriptor(process, "arch");
  Object.defineProperty(process, "arch", { ...architecture, value: "x64" });
  const error = Object.assign(new Error("missing executable"), { code: "ENOENT" });
  const probe = t.mock.method(childProcess, "spawnSync", () => ({ error }));
  syncBuiltinESMExports();
  try {
    assert.throws(() => linuxCommandOwnerInvocation("/node", ["helper"], root, {}), error);
    assert.deepEqual(await readdir(join(root, "libexec")), []);
  } finally {
    probe.mock.restore();
    syncBuiltinESMExports();
    Object.defineProperty(process, "arch", architecture);
    await rm(root, { recursive: true, force: true });
  }
});

test("unsupported Linux architectures retain the direct accounting helper", () => {
  const architecture = Object.getOwnPropertyDescriptor(process, "arch");
  Object.defineProperty(process, "arch", { ...architecture, value: "s390x" });
  try {
    assert.deepEqual(linuxCommandOwnerInvocation("/node", ["helper", "command"], "/unused", {}), {
      file: "/node",
      args: ["helper", "command"]
    });
  } finally {
    Object.defineProperty(process, "arch", architecture);
  }
});

test("the native owner follows the scoped KOVA_HOME", { skip: process.platform !== "linux" }, async () => {
  const root = await mkdtemp(join(tmpdir(), "kova-command-owner-home-"));
  try {
    const result = await runWithCommandEnv({ KOVA_HOME: root }, () =>
      runCommand("true", { resourceSample: {}, timeoutMs: 10000 }));
    assert.equal(result.status, 0, result.stderr);
    const entries = await readdir(join(root, "libexec"));
    assert.equal(entries.length, 1);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("a noexec KOVA_HOME retains the direct accounting helper", { skip: process.platform !== "linux" }, async (t) => {
  const root = await mkdtemp("/dev/shm/kova-command-owner-noexec-").catch(() => null);
  if (!root) {
    t.skip("no writable /dev/shm mount");
    return;
  }
  try {
    const executable = join(root, "probe");
    await writeFile(executable, "#!/bin/sh\nexit 0\n");
    await chmod(executable, 0o700);
    if (spawnSync(executable).error?.code !== "EACCES") {
      t.skip("/dev/shm is executable");
      return;
    }
    assert.deepEqual(linuxCommandOwnerInvocation("/node", ["helper"], root, {}), {
      file: "/node",
      args: ["helper"]
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("the native owner probe excludes ambient Node preloads", { skip: process.platform !== "linux" }, async () => {
  const root = await mkdtemp(join(tmpdir(), "kova-command-owner-node-options-"));
  const marker = join(root, "preload-ran");
  const preload = join(root, "preload.cjs");
  const previous = process.env.NODE_OPTIONS;
  try {
    await writeFile(preload, `require("node:fs").writeFileSync(${JSON.stringify(marker)}, "loaded");`);
    process.env.NODE_OPTIONS = `--require=${preload}`;
    const result = await runWithCommandEnv({ KOVA_HOME: root }, () =>
      runCommand("true", { resourceSample: {}, timeoutMs: 10000 }));
    assert.equal(result.status, 0, result.stderr);
    await assert.rejects(readFile(marker), { code: "ENOENT" });
  } finally {
    if (previous === undefined) {
      delete process.env.NODE_OPTIONS;
    } else {
      process.env.NODE_OPTIONS = previous;
    }
    await rm(root, { recursive: true, force: true });
  }
});

test("a relative scoped KOVA_HOME survives the command cwd change", { skip: process.platform !== "linux" }, async () => {
  const originalCwd = process.cwd();
  const outside = await mkdtemp(join(tmpdir(), "kova-command-owner-cwd-"));
  const home = await mkdtemp(join(tmpdir(), "kova-command-owner-relative-"));
  try {
    process.chdir(outside);
    const result = await runWithCommandEnv({ KOVA_HOME: relative(outside, home) }, () =>
      runCommand("true", { resourceSample: {}, timeoutMs: 10000 }));
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.resourceSamples.cpuCoverageComplete, true, JSON.stringify(result.resourceSamples.errors));
    assert.equal((await readdir(join(home, "libexec"))).length, 1);
  } finally {
    process.chdir(originalCwd);
    await rm(outside, { recursive: true, force: true });
    await rm(home, { recursive: true, force: true });
  }
});

test("an unwritable scoped KOVA_HOME retains the direct accounting helper", { skip: process.platform !== "linux" }, async (t) => {
  const home = await mkdtemp(join(tmpdir(), "kova-command-owner-unwritable-"));
  const writeProbe = join(home, "write-probe");
  try {
    await chmod(home, 0o500);
    try {
      await mkdir(writeProbe);
      t.skip("current user bypasses directory write permissions");
      return;
    } catch (error) {
      assert.equal(error.code, "EACCES");
    }
    const result = await runWithCommandEnv({ KOVA_HOME: home }, () =>
      runCommand("true", { resourceSample: {}, timeoutMs: 10000 }));
    assert.equal(result.status, 0, result.stderr);
  } finally {
    await chmod(home, 0o700);
    await rm(home, { recursive: true, force: true });
  }
});

test("a final sample measures a sub-second command before its wait owner exits", { skip: process.platform !== "linux" }, async () => {
  const result = await runCommand(`sleep 0.2; ${quoteShell(process.execPath)} -e 'const end=Date.now()+200; while(Date.now()<end){}'`, {
    resourceSample: {}, timeoutMs: 10000
  });
  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.resourceSamples.byRole["command-tree"].maxCpuPercent > 20, `sub-second CPU must be measured: ${JSON.stringify(result.resourceSamples)}`);
  assert.equal(result.resourceSamples.cpuCoverageComplete, true, JSON.stringify(result.resourceSamples.errors));
  assert.equal(result.resourceSamples.cpuMeasurementContract, "linux-process-interval-v1");
});

test("a fast command retains its wait owner through the delayed terminal sample", { skip: process.platform !== "linux" }, async () => {
  const command = `${quoteShell(process.execPath)} -e 'const end=Date.now()+50; while(Date.now()<end){}'`;
  const result = await runCommand(command, { resourceSample: {}, timeoutMs: 10000 });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.resourceSamples.cpuCoverageComplete, true, JSON.stringify(result.resourceSamples.errors));
  assert.ok(result.resourceSamples.byRole["command-tree"].maxCpuPercent > 0, JSON.stringify(result.resourceSamples));
});

test("terminal sampling does not time out a command that completed before its deadline", { skip: process.platform !== "linux" }, async () => {
  const result = await runCommand("true", { resourceSample: {}, timeoutMs: 200 });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.timedOut, false);
  assert.ok(result.durationMs < 200, `command completion exceeded its deadline: ${result.durationMs}ms`);
  assert.equal(result.resourceSamples.cpuCoverageComplete, true, JSON.stringify(result.resourceSamples.errors));
});

test("accounted commands retain output, nonzero exits, and timeout cleanup", { skip: process.platform !== "linux" }, async () => {
  const failed = await runCommand("printf output; printf error >&2; exit 7", { resourceSample: {}, timeoutMs: 10000 });
  assert.equal(failed.status, 7);
  assert.equal(failed.stdout, "output");
  assert.equal(failed.stderr, "error");
  const timeout = await runCommand("sleep 30", { resourceSample: {}, timeoutMs: 200 });
  assert.equal(timeout.status, 124);
  assert.equal(timeout.timedOut, true);
});


test("parallel child CPU is measured against the work actually performed", { skip: process.platform !== "linux" }, async (t) => {
  const { execFileSync } = await import("node:child_process");
  const hz = Number(execFileSync("getconf", ["CLK_TCK"], { encoding: "utf8" }).trim());
  assert.ok(Number.isSafeInteger(hz) && hz > 0);
  const worker = 'const end=Date.now()+1200;while(Date.now()<end){};console.log(JSON.stringify(process.cpuUsage()));';
  const script = `const {spawn}=require('node:child_process');Promise.all(Array.from({length:4},()=>new Promise((resolve,reject)=>{const child=spawn(process.execPath,['-e',${JSON.stringify(worker)}],{stdio:['ignore','pipe','inherit']});let text='';child.stdout.on('data',chunk=>text+=chunk);child.on('error',reject);child.on('close',code=>code===0?resolve(JSON.parse(text)):reject(new Error('child failed')));}))).then(rows=>console.log(JSON.stringify(rows))).catch(error=>{console.error(error);process.exitCode=1;});`;
  const result = await runCommand(`${quoteShell(process.execPath)} -e ${quoteShell(script)}`, { resourceSample: { intervalMs: 250 }, timeoutMs: 10000 });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.resourceSamples.cpuCoverageComplete, true, JSON.stringify(result.resourceSamples.errors));
  const workers = JSON.parse(result.stdout);
  assert.equal(workers.length, 4);
  const cpuMicros = workers.reduce((total, row) => total + row.user + row.system, 0);
  // user and system counters each have one kernel tick of quantization per
  // worker. The measured peak must cover the independently reported average
  // work, whether the runner supplies one CPU, a quota, or several CPUs.
  const quantizationMicros = workers.length * 2 * 1_000_000 / hz;
  const referenceAverageLower = Math.max(0, cpuMicros - quantizationMicros) / (result.durationMs * 1000) * 100;
  const measuredPeak = result.resourceSamples.byRole["command-tree"].maxCpuPercent;
  assert.ok(referenceAverageLower > 0);
  assert.ok(measuredPeak >= referenceAverageLower, `${measuredPeak}% does not cover ${referenceAverageLower}% of observed child work`);
  t.diagnostic(JSON.stringify({ case: "parallel-child-cpu", cpuMicros, durationMs: result.durationMs,
    referenceAverageLower, measuredPeak, productionCpuThreshold: 200,
    physicallyObservedAboveThreshold: referenceAverageLower > 200,
    terminalCoverageComplete: result.resourceSamples.cpuCoverageComplete }));
});

test("detached descendants remain owned through terminal CPU settlement", { skip: process.platform !== "linux" }, async () => {
  const { execFileSync } = await import("node:child_process");
  const hz = Number(execFileSync("getconf", ["CLK_TCK"], { encoding: "utf8" }).trim());
  assert.ok(Number.isSafeInteger(hz) && hz > 0);
  const root = await mkdtemp(join(tmpdir(), "kova-subreaper-"));
  const parentRecord = join(root, "parent.json");
  try {
    const worker = `const fs=require('node:fs');const start=Date.now();while(Date.now()-start<650){};fs.writeFileSync(process.env.PARENT_RECORD,JSON.stringify({expected:Number(process.env.EXPECTED_PARENT),actual:process.ppid,elapsedMs:Date.now()-start,cpu:process.cpuUsage()}));`;
    const launcher = `const fs=require('node:fs');const {spawn}=require('node:child_process');const proc=pid=>{const text=fs.readFileSync('/proc/'+pid+'/stat','utf8');return {parent:Number(text.slice(text.lastIndexOf(')')+2).trim().split(/\\s+/)[1]),argv:fs.readFileSync('/proc/'+pid+'/cmdline','utf8').split('\\0').filter(Boolean)};};let owner=process.ppid;while(owner>1){const entry=proc(owner);if(entry.argv.some(arg=>arg.endsWith('/support/resource-command.mjs')))break;owner=entry.parent;}if(owner<=1)throw new Error('resource command owner not found');const child=spawn(process.execPath,['-e',${JSON.stringify(worker)}],{detached:true,stdio:'ignore',env:{...process.env,EXPECTED_PARENT:String(owner),PARENT_RECORD:${JSON.stringify(parentRecord)}}});child.unref();setTimeout(()=>{},300);`;
    const result = await runCommand(`${quoteShell(process.execPath)} -e ${quoteShell(launcher)}`, {
      resourceSample: { intervalMs: 250 },
      timeoutMs: 10000
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.resourceSamples.cpuCoverageComplete, true, JSON.stringify(result.resourceSamples.errors));
    const parent = JSON.parse(await readFile(parentRecord, "utf8"));
    assert.equal(parent.actual, parent.expected, `detached worker escaped accounting owner ${parent.expected} to ${parent.actual}`);
    const cpuMicros = parent.cpu.user + parent.cpu.system;
    const quantizationMicros = 2 * 1_000_000 / hz;
    const referenceAverageLower = Math.max(0, cpuMicros - quantizationMicros) / (parent.elapsedMs * 1000) * 100;
    const measuredPeak = result.resourceSamples.byRole["command-tree"].maxCpuPercent;
    assert.ok(referenceAverageLower > 0);
    assert.ok(measuredPeak >= referenceAverageLower, `${measuredPeak}% does not cover ${referenceAverageLower}% of detached work`);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});


test("terminal sampling failures remain visible and do not strand the command owner", { skip: process.platform !== "linux" }, async () => {
  const result = await runCommand("true", { resourceSample: { artifactPath: "/dev/null/not-a-directory/sample.jsonl" }, timeoutMs: 10000 });
  assert.equal(result.status, 0);
  assert.equal(result.resourceSamples.cpuCoverageComplete, false);
  assert.ok(result.resourceSamples.errors.length > 0);
  const signaled = await runCommand("kill -TERM $$", { resourceSample: {}, timeoutMs: 10000 });
  assert.equal(signaled.signal, "SIGTERM");
  assert.notEqual(signaled.status, 0);
});


test("command Node preloads and coverage run only in the requested command", { skip: process.platform !== "linux" }, async () => {
  const fs = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const root = await fs.mkdtemp(join(tmpdir(), "kova-command-node-env-"));
  try {
    const modules = join(root, "modules");
    const coverage = join(root, "coverage");
    const preload = join(root, "preload.cjs");
    await fs.mkdir(modules);
    await fs.writeFile(join(modules, "package.json"), '{"type":"commonjs"}\n');
    await fs.writeFile(join(modules, "accounting-preload-marker.js"), 'module.exports = "preload\\n";');
    await fs.writeFile(preload, 'process.stdout.write(require("accounting-preload-marker"));');
    const result = await runCommand(`${quoteShell(process.execPath)} -e 'process.stdout.write("target\\n")'`, {
      env: { NODE_OPTIONS: `--require ${JSON.stringify(preload)}`, NODE_PATH: modules, NODE_V8_COVERAGE: coverage },
      resourceSample: {}, timeoutMs: 10000
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, "preload\ntarget\n");
    assert.equal((await fs.readdir(coverage)).filter((entry) => entry.endsWith(".json")).length, 1);
    assert.equal(result.resourceSamples.cpuCoverageComplete, true, JSON.stringify(result.resourceSamples.errors));
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});


test("the command deadline owns inherited output pipes after the shell exits", { skip: process.platform !== "linux" }, async () => {
  const result = await runCommand("sleep 1.5 & exit 0", { resourceSample: {}, timeoutMs: 250 });
  assert.equal(result.status, 124);
  assert.equal(result.timedOut, true);
  assert.ok(result.durationMs >= 250, "timeout duration must include the inherited-pipe lifetime");
});


test("successful output drain includes descendants without consuming the timeout", { skip: process.platform !== "linux" }, async () => {
  const result = await runCommand("(sleep 0.1; printf tail >&2) & printf head; exit 0", { resourceSample: {}, timeoutMs: 2000 });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.timedOut, false);
  assert.equal(result.stdout, "head");
  assert.equal(result.stderr, "tail");
});


test("the watchdog reaps the owned group when inherited writers ignore TERM", { skip: process.platform !== "linux" }, async () => {
  const result = await runCommand("(trap '' TERM; sleep 30) & exit 0", { resourceSample: {}, timeoutMs: 250 });
  assert.equal(result.status, 124);
  assert.equal(result.timedOut, true);
  assert.doesNotMatch(result.stderr, /command timeout cleanup failed/);
});
