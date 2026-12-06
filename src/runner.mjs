import {
  buildAuthPreparePhase,
  buildAuthSetupPhase,
  scenarioAuthPolicy
} from "./auth.mjs";
import { attachEvidenceLedger } from "./evidence-ledger.mjs";
import { executeScenarioPhase } from "./run/scenario-phase.mjs";
import { runWithShutdownScope } from "./commands.mjs";
import { commandFailureRecordStatus } from "./command-results.mjs";
import { measuredProductPhase } from "./measurement-contract.mjs";
import {
  executeStateLifecycleSteps,
  executeStateSetupAfterPhase,
  removeStateTemplate
} from "./run/state-lifecycle.mjs";
import { executeAuthPhase } from "./run/auth-phase.mjs";
import { executeEvidenceSnapshotPhase } from "./run/evidence-snapshots.mjs";
import { appendChannelCapabilityEvidence } from "./run/channel-capability-results.mjs";
import {
  buildScenarioPhase,
  buildTargetSetupPhase,
  buildPlannedPhases,
  phaseSupportsAuthSetup,
} from "./run/phase-plan.mjs";
import { executeTargetSetup } from "./run/target-setup.mjs";
import { envNameFor } from "./run/env-name.mjs";
import { teardownScenario } from "./run/teardown.mjs";
import { collectorArtifactDirs, prepareCollectorArtifactDirs } from "./collectors/artifacts.mjs";
import { metricOptions } from "./run/metric-options.mjs";
import { artifactsDir } from "./paths.mjs";
import { plannedNetworkFrontage } from "./network-frontage.mjs";
import { assertKovaEnvName } from "./safety.mjs";
import { join } from "node:path";
import { recordTargetIdentity } from "./target-identity.mjs";
import { resolveOcmTransport } from "./ocm/transport.mjs";
export { createRunId } from "./run/run-id.mjs";

export function buildDryRunRecord(scenario, context) {
  const envName = envNameFor(scenario.id, context.state?.id, context.runId, context.repeat);
  const artifactDir = join(artifactsDir, context.runId, envName);
  const authPolicy = scenarioAuthPolicy(context, scenario, context.state);

  return attachEvidenceLedger({
    scenario: scenario.id,
    surface: scenario.surface,
    title: scenario.title,
    status: "DRY-RUN",
    target: context.target,
    from: context.from ?? null,
    state: stateSummary(context.state),
    repeat: repeatSummary(context.repeat),
    envName,
    likelyOwner: "OpenClaw",
    objective: scenario.objective,
    thresholds: scenario.thresholds,
    cleanup: context.keepEnv ? "retained" : "planned",
    auth: authPolicy.summary,
    networkFrontage: plannedNetworkFrontage(context, envName),
    profiling: profilingSummary(context),
    collectorArtifactDirs: collectorArtifactDirs(artifactDir),
    phases: buildPlannedPhases(scenario, context, envName, artifactDir, authPolicy)
  });
}

export function buildSkippedRecord(scenario, context, reason) {
  const record = buildDryRunRecord(scenario, context);
  record.status = "SKIPPED";
  record.skipReason = reason;
  record.cleanup = "not-needed";
  record.phases = [];
  return attachEvidenceLedger(record);
}

export async function executeScenario(scenario, context) {
  if (process.platform === "linux" && context.resourceSampling !== false &&
      scenario.phases.some((phase) => phase.settledRssAfterMs)) {
    // Keep the scenario teardown alive if interrupted during the quiet wait.
    // The signal handler exits the process when this scope settles, so the
    // repeat finalizer never runs. Destroy a ready template before returning.
    return runWithShutdownScope(async (signal) => {
      try {
        return await executeScenarioInScope(scenario, context, signal);
      } finally {
        if (signal.aborted) {
          await removeStateTemplate(context.stateTemplate, context, []);
        }
      }
    });
  }
  return executeScenarioInScope(scenario, context);
}

async function executeScenarioInScope(scenario, context, signal) {
  if (resolveOcmTransport({ ...process.env, ...context.commandEnv })) {
    const supportedScenarios = ["fresh-install", "gateway-performance", "bundled-plugin-startup", "agent-cold-warm-message"];
    const supportedStates = ["fresh", "onboarded-user", "many-bundled-plugins", "mock-openai-provider"];
    if (!supportedScenarios.includes(scenario.id) ||
        (context.state && !supportedStates.includes(context.state.id)) ||
        context.state?.fixtureAccounting || context.state?.snapshots?.length) {
      throw new Error("cross-user OCM transport supports only the four performance scenarios and fresh, onboarded-user, many-bundled-plugins, or mock-openai-provider state");
    }
    context = { ...context, ocmDiagnostics: null };
  }
  const envName = envNameFor(scenario.id, context.state?.id, context.runId, context.repeat);
  assertKovaEnvName(envName, "generated env");
  const artifactDir = join(artifactsDir, context.runId, envName);
  const record = buildDryRunRecord(scenario, context);
  const authPolicy = scenarioAuthPolicy(context, scenario, context.state);
  record.status = "PASS";
  record.startedAt = new Date().toISOString();
  record.artifactDir = artifactDir;
  record.collectorArtifactDirs = collectorArtifactDirs(artifactDir);
  record.phases = [];

  let scenarioFailed = false;

  try {
    record.collectorArtifactDirs = await prepareCollectorArtifactDirs(artifactDir, context);
    context.onPhase?.("target setup");
    const setupResults = await executeTargetSetup(context, envName, artifactDir);
    if (setupResults.length > 0) {
      const setupPhase = buildTargetSetupPhase(context, envName);
      record.phases.push({
        ...setupPhase,
        results: setupResults
      });
      if (setupResults.some((result) => result.status !== 0)) {
        record.status = "BLOCKED";
        scenarioFailed = true;
      }
    }

    if (!scenarioFailed) {
      const authPreparePhase = await executeAuthPhase(
        buildAuthPreparePhase(authPolicy, artifactDir),
        context,
        envName,
        artifactDir,
        authPolicy
      );
      if (authPreparePhase) {
        context.onPhase?.("auth prepare");
        record.phases.push(authPreparePhase);
        if (authPreparePhase.results.some((result) => result.status !== 0)) {
          record.status = "BLOCKED";
          scenarioFailed = true;
        }
      }
    }

    if (!scenarioFailed) {
      context.onPhase?.("state prepare");
      const preparePhase = await executeStateLifecycleSteps(context, envName, scenario, "prepare", context.state?.prepare ?? [], artifactDir, null, authPolicy);
      if (preparePhase) {
        record.phases.push(preparePhase);
        if (preparePhase.results.some((result) => result.status !== 0)) {
          scenarioFailed = true;
          record.status = classifyLifecycleFailure(preparePhase.results);
        }
      }
    }

    if (!scenarioFailed) {
      for (const phase of scenario.phases) {
        context.onPhase?.(phase.title ?? phase.id);
        const plannedPhase = buildScenarioPhase(phase, context, envName, artifactDir);
        const completedPhase = await executeScenarioPhase(
          plannedPhase, context, envName, artifactDir, authPolicy,
          (resultStatus) => metricOptions(context, scenario, plannedPhase, artifactDir, {
            kind: "scenario-phase",
            redactValues: authPolicy.redactionValues,
            resultStatus
          }),
          (result, commandIndex) => {
            record.networkFrontage = context.networkFrontageAllocation ?? record.networkFrontage;
            appendChannelCapabilityEvidence(record, result, phase.id, commandIndex);
            if (result.status !== 0) {
              scenarioFailed = true;
              record.status = classifyCommandFailure(result);
            }
          },
          signal
        );
        record.phases.push(completedPhase);
        // A successful service command can precede Gateway admission. Preserve
        // the failed readiness checkpoint and let teardown collect its evidence.
        if (!scenarioFailed && measuredProductPhase(completedPhase) &&
            phase.healthScope === "readiness" && completedPhase.metrics?.readiness?.ready === false) {
          record.status = "FAIL";
          break;
        }

        const authSetupPhase = shouldApplyAuthAfterPhase(phase, authPolicy, record)
          ? await executeAuthPhase(buildAuthSetupPhase(authPolicy, envName, artifactDir), context, envName, artifactDir, authPolicy)
          : null;
        if (authSetupPhase) {
          record.phases.push(authSetupPhase);
          record.auth = authPolicy.summary;
          record.auth.applied = authSetupPhase.results.every((result) => result.status === 0);
          if (authSetupPhase.results.some((result) => result.status !== 0)) {
            scenarioFailed = true;
            record.status = "BLOCKED";
          }
        }
        if (scenarioFailed) {
          break;
        }

        const statePhase = await executeStateSetupAfterPhase(context, envName, phase.id, scenario, artifactDir, authPolicy);
        if (statePhase) {
          record.phases.push(statePhase);
          if (statePhase.results.some((result) => result.status !== 0)) {
            scenarioFailed = true;
            record.status = classifyLifecycleFailure(statePhase.results);
          }
        }

        // A restored env carries the template repeat's auth; point it at this repeat's provider.
        const reauthPhase = !scenarioFailed && statePhase?.restoredFromStateTemplate &&
          record.phases.some((planned) => planned.id === "auth-setup")
          ? await executeAuthPhase(buildAuthSetupPhase(authPolicy, envName, artifactDir), context, envName, artifactDir, authPolicy)
          : null;
        if (reauthPhase) {
          record.phases.push(reauthPhase);
          if (reauthPhase.results.some((result) => result.status !== 0)) {
            scenarioFailed = true;
            record.status = "BLOCKED";
          }
        }

        if (scenarioFailed) {
          break;
        }

        const snapshotPhase = await executeEvidenceSnapshotPhase(context, envName, scenario, phase.id, artifactDir, authPolicy);
        if (snapshotPhase) {
          record.phases.push(snapshotPhase);
          if (snapshotPhase.results.some((result) => result.status !== 0)) {
            scenarioFailed = true;
            record.status = "INCOMPLETE";
          }
        }

        if (scenarioFailed) {
          break;
        }
      }
    }
  } finally {
    const targetIdentity = recordTargetIdentity(record);
    if (targetIdentity) record.targetIdentity = targetIdentity;
    await teardownScenario(record, scenario, context, envName, artifactDir, authPolicy);
  }

  return record;
}

function profilingSummary(context) {
  const affectsPerformanceMeasurements = context.nodeProfile === true ||
    context.heapSnapshot === true ||
    context.diagnosticReport === true;
  const enabled = affectsPerformanceMeasurements || context.profileOnFailure === true;
  return {
    schemaVersion: "kova.profiling.v1",
    enabled,
    deepProfile: context.deepProfile === true,
    nodeProfile: context.nodeProfile === true,
    heapSnapshot: context.heapSnapshot === true,
    diagnosticReport: context.diagnosticReport === true,
    profileOnFailure: context.profileOnFailure === true,
    affectsPerformanceMeasurements,
    affectsResourceMeasurements: affectsPerformanceMeasurements,
    baselineEligible: !enabled,
    interpretation: affectsPerformanceMeasurements
      ? "instrumented diagnostic run; CPU, RSS, and latency can include profiler overhead"
      : context.profileOnFailure === true
        ? "normal user-path resource measurements; failure-only diagnostics enabled"
      : "normal user-path resource measurements"
  };
}

function shouldApplyAuthAfterPhase(phase, authPolicy, record) {
  if (!phaseSupportsAuthSetup(phase, authPolicy)) {
    return false;
  }
  return !record.phases.some((planned) => planned.id === "auth-setup");
}

function repeatSummary(repeat) {
  if (!repeat) {
    return {
      index: 1,
      total: 1
    };
  }
  return {
    index: repeat.index,
    total: repeat.total
  };
}

function stateSummary(state) {
  if (!state) {
    return null;
  }

  return {
    id: state.id,
    title: state.title,
    objective: state.objective,
    traits: state.traits ?? [],
    riskArea: state.riskArea ?? null,
    ownerArea: state.ownerArea ?? null,
    officialPlugins: summarizeOfficialPlugins(state.officialPlugins)
  };
}

function summarizeOfficialPlugins(plugins) {
  if (!Array.isArray(plugins)) {
    return [];
  }
  return plugins.map((plugin) => ({
    id: plugin.id,
    package: plugin.package,
    title: plugin.title,
    required: plugin.required !== false,
    riskArea: plugin.riskArea ?? null
  }));
}

function classifyLifecycleFailure(results) {
  const failed = results.find((result) => result.status !== 0);
  return failed ? classifyCommandFailure(failed) : "FAIL";
}

export function classifyCommandFailure(result) {
  if (result.harnessBlocker) {
    return "BLOCKED";
  }
  const structuredStatus = commandFailureRecordStatus(result);
  if (structuredStatus) {
    return structuredStatus;
  }

  if (result.timedOut) {
    return "FAIL";
  }

  if (result.command.startsWith("ocm start") || result.command.startsWith("ocm runtime build-local")) {
    return "BLOCKED";
  }

  return "FAIL";
}
