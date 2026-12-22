import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

for (const [name, prefix, bin] of [
  ["relative prefix", "local kova", "commands"],
  ["literal shell characters", "Kova $HOME", "commands"],
  ["shared bin directory", "local", "local/bin/."]
]) {
  test(`installed launcher works from another directory with ${name}`, (t) => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), "kova-install-")));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    mkdirSync(join(root, "fixture/bin"), { recursive: true });
    writeFileSync(join(root, "fixture/bin/kova.mjs"), 'console.log(process.env.KOVA_HOME);\n');
    execFileSync("tar", ["-czf", "kova.tar.gz", "fixture"], { cwd: root });
    execFileSync("bash", [
      resolve("install.sh"), "--archive", "kova.tar.gz", "--skip-ocm", "--prefix", prefix, "--bin-dir", bin
    ], { cwd: root, env: { HOME: root, PATH: process.env.PATH } });
    const home = execFileSync(join(root, bin, "kova"), ["version"], { cwd: tmpdir(), encoding: "utf8" });
    assert.equal(home.trim(), join(root, prefix));
  });
}
