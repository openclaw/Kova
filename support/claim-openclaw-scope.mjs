import { lstatSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { markOpenClawScope } from "./openclaw-scope.mjs";

const [envName, ownerId, serviceRoot] = process.argv.slice(2);
const root = process.env.OPENCLAW_HOME;
if (!envName?.startsWith("kova-") || !ownerId || !root || process.env.OCM_ACTIVE_ENV !== envName) {
  throw new Error(`refusing to mark OpenClaw target ${root ?? "<unresolved>"}: expected the newly provisioned Kova OCM env; run Kova with isolated scopes`);
}

const env = { ...process.env };
const state = join(root, ".openclaw");
const supervisedByOcm = env.OPENCLAW_SERVICE_MARKER === "openclaw" &&
  env.OPENCLAW_SUPERVISOR_MODE === "external" &&
  env.OPENCLAW_SERVICE_REPAIR_POLICY === "external" &&
  env.OPENCLAW_NO_RESPAWN === "1" &&
  env.OPENCLAW_LAUNCHD_LABEL === undefined && env.OPENCLAW_WINDOWS_TASK_NAME === undefined;
const matchesLab = serviceRoot === root && env.OCM_ACTIVE_ENV_ROOT === root &&
  isAbsolute(root) && root === join(dirname(root), envName) &&
  env.OPENCLAW_STATE_DIR === state && env.OPENCLAW_CONFIG_PATH === join(state, "openclaw.json");
if (supervisedByOcm && matchesLab && lstatSync(root).isDirectory()) {
  delete env.OPENCLAW_SERVICE_MARKER;
}
markOpenClawScope(root, ownerId, env);
