# Changelog

All notable changes to Kova are documented in this file.

## Unreleased

- Development: use the tiny AWS Crabbox class and automatic root disk sizing for routine checks.

- Wait seven days before resolving routine npm dependency updates for the CLI and website.

- Refresh the bundled OCM operator guidance from its canonical source; replace personal defaults and preserve credential, service, and task-owned cleanup boundaries.

- Use the shared Crabbox skill for maintainer proof instead of a vendored workflow copy; document installation and preserve repository approval rules.

### Added

- Add an opt-in Linux Gateway cold-turn calibration scenario and JSON measurement receipt.

### Changed

- Update the website to Astro 7.5.1 and refresh archive dependencies, Node.js validation runtimes and OCM without changing the Node.js 22 CLI minimum.

- Refresh the CLI process-inspection and archive dependencies and compatible website dependencies while preserving the Node.js 22 CLI floor.

- Prepare the 80-plugin pressure state once per run: later repeats clone the prepared env and re-verify it instead of reinstalling every plugin.

- Discover plugin installer capabilities once per many-plugin setup while retaining each installation's deadline and result.

- Update Astro to address dynamic-tag attribute injection and image-endpoint path validation advisories, and refresh compatible CLI and website dependencies.

- Let the Gateway session benchmark record the first streamed answer delta when requested.

- Report total Gateway process-tree RSS 120 seconds after cold-start readiness on Linux.

- Remove the always-empty `commandReceiptLocks` field from repeated-work inventory output.

- Batch main CodeQL security scans every six hours while retaining pull request and manual analysis.

### Fixed

- Update the website's SVG optimizer dependency chain to use patched DOM utilities when processing complex documents.

- Keep the installed launcher working with relative paths, literal shell characters and a shared bin directory. Show the command overview for `kova --help` and `kova -h`.

- Let service-on scenarios reach their post-start checks when OCM marks the disposable Gateway as running. Thanks @SebTardif. (#294)

- List skipped-only stored reports as `SKIPPED` instead of `UNKNOWN`, keeping mixed-run verdicts unchanged. Thanks @SebTardif. (#293)
- Refresh CLI Unicode/width and website dependencies, including patched CSS selector parsing, while preserving the Node.js 22 CLI floor.

- Keep dry-run reports marked as dry runs when platform-specific scenarios are skipped, instead of claiming OpenClaw validation passed. Thanks @SebTardif. (#292)

- Report skipped-only runs as skipped instead of passing validation without executing OpenClaw. Thanks @SebTardif. (#284)
- Finish mock-provider cleanup when a Linux process exits during inspection or awaits reaping, while preserving errors for unreadable live processes.

- Match Linux mock-provider ownership using exact process arguments, including paths with spaces, while retaining bounded inspection and UUID-based shutdown.

- Retain claimed mock-provider ownership records for recovery when cleanup cannot read or restore them.

- Preserve mock-provider ownership records when process command inspection is empty or unavailable until disappearance is confirmed.

- Retry cleanup when OCM detects that the environment's processes changed during inspection.

- Stop dependent scenario phases after a Gateway readiness deadline and preserve the failing checkpoint in the report.

- Keep skipped required proof incomplete across evidence ledgers and JSON or terminal reports while preserving optional skips. Thanks @llbohacll. (#268)

- Preserve the scoped OCM executable during Gateway resource lookup so login-shell PATH changes cannot hide a running Gateway or mark startup coverage incomplete.

- Keep official plugin install proof incomplete when required-plugin or failed-required counts are missing or malformed, instead of defaulting missing failures to zero.

- Verify official plugin presence by exact ID in the JSON plugin inventory; similar names, diagnostic mentions, and malformed listing output no longer count as installation proof.

- Require complete, valid measurements for configured soak gates instead of passing absent evidence or treating missing failure counts as zero.

- Return a failing soak-loop exit status when Gateway health probes fail, while preserving the complete command and health receipts.

- Wait for Gateway admission readiness in the service-start helper before plugin and channel scenario traffic.

- Wait for the Gateway's `/readyz` JSON readiness signal before running scenario traffic; HTTP liveness alone no longer admits connections during startup.

- Refresh Zod, Vite, Undici, and fast-uri to patched versions in the CLI and website dependency locks.

- Enable the chat-completions endpoint before starting either HTTP scenario's Gateway so live auth reaches the user API instead of HTTP 404.

- Let MCP tool-call probes test the selected bridge without an unrelated CLI-status precheck; keep protocol failures visible and describe the actual safe-tool coverage.

- Resolve stored Gateway token SecretRefs for HTTP and MCP probes through the selected OpenClaw runtime, preserving each transport's credential precedence.

- Preserve split UTF-8 output in support commands and record missing-OCM failures as artifacts for adapter installation and Gateway readiness.

- Keep the missing-auth local agent scenario free of a competing Gateway so it reaches credential resolution; verify env status and process cleanup without claiming Gateway health coverage.

- Require observed missing-credential errors before passing missing-auth checks; use the model's default thinking level so unsupported CLI options cannot masquerade as auth proof.

- Stop treating Gateway background Git work under OpenClaw plugin paths as leaked plugin CLI processes; retain real plugin command and Gateway resource attribution.

- Resolve direct Gateway RPC token SecretRefs through the selected OpenClaw runtime before opening the connection, including transported OCM environments.

- Generate supported model-scoped runtime policy for live auth, keeping standard provider/model refs and replacing stale CLI pins when switching to API-key auth.

- Keep unavailable provider timing as missing evidence instead of malformed harness data; measured latency and resource failures still fail.

- Remove the unimplemented standalone OAuth auth choice and report existing OAuth entries as unavailable, with a setup command to reconfigure them.

- Reject custom-provider auth setup without a preconfigured endpoint before writing invalid OpenClaw config; explain the supported cloned-source path.

- Make selected live credentials available to disposable Gateway services through a private env file while preserving cloned settings and SecretRefs.

- Supply the selected custom credential variable to OpenClaw's native OpenAI and Anthropic onboarding instead of failing with a missing API key.

- Keep channel capability verdicts failed or incomplete when another selected flow passes; include missing selected flow results instead of dropping them.

- Prevent self-check from writing an inherited production OpenClaw config or `.env`: isolate child environments and require Kova-owned scopes in fixture writers, rejecting production service targets.

- Let normal agent turn scenarios use OpenClaw's model-specific thinking defaults instead of forcing `off`, which some live models reject before sending a request.

- Move macOS CI to the Apple Silicon Xcode 27 runner and add a guarded release dry run on current main without publishing.
- Refresh compatible CLI/website dependencies and pnpm hydration tooling, including fixes for the http-cache-semantics and source-map-js advisories, while retaining the Node.js 22 CLI floor.
- Render an empty matrix instead of crashing when the catalog has no stable releases, including beta-only catalogs. Thanks @SebTardif. (#166)
- Preserve direct Linux command accounting when execution policy denies the native owner with EPERM, cleaning up and caching the fallback. Thanks @SebTardif. (#167)
- Generate fresh mock-auth configs that pass current OpenClaw admission while preserving existing model settings, legacy restrictions, explicit policies, and agent ownership.
- Prepare the 80-plugin pressure state through OpenClaw's supported installer instead of the retired JSON install index, preserving canonical registry and startup checks.
- Run long-session local agent turns without a competing Gateway, so scope setup and native CLI admission can succeed.

- Claim isolated persona state before mock setup and use the scoped environment and config for foreground Gateway launch and authentication.
- Keep persona workspace Git operations inside their intended repository when the parent environment selects an unrelated repository or index.

- Recognize the channel probe’s bindings method when validating plugin loading.

## 0.2.2 - 2026-09-30

**Highlights:** Bounded resource probes, resilient Gateway RPC handling, and more accurate Linux CPU evidence.

- Bound process census, gateway lookup, and Linux clock probes even when they ignore SIGTERM, preventing resource sampling from hanging command deadlines. Thanks @SebTardif. (#153)
- Reject pending Gateway RPCs on malformed frames without crashing support processes, and allow subsequent valid requests to complete. Thanks @SebTardif. (#152)
- Preserve terminal CPU discovery uncertainty and lifetime upper bounds, including wait-owner transfers, without inventing proven threshold breaches. Thanks @SebTardif. (#151)
- Reap Telegram conformance shims when startup fails, including stalled health responses, and close their log descriptors. Thanks @SebTardif. (#150)
- Raise the gateway-performance gateway CPU cap from 310 % to 340 % and the gateway-tree CPU cap from 325 % to 360 % for OpenClaw 2026.9.7, approved by Peter. CPU peaks in this lane are noisy: strict release runs on OpenClaw main measured gateway-tree intervals of 272-300.3 % (openclaw/openclaw Actions run 36455844495) and 308.8-330.1 % (run 36459454760), and gateway intervals up to 308.8-314.1 %, a run-to-run spread of about 30 points. Cause: startup provider-catalog acquisition (openclaw/openclaw#145190); follow-up openclaw/openclaw#160501.
- Raise the gateway-performance gateway-tree CPU cap from 300 % to 325 % for OpenClaw 2026.9.7, approved by Peter: the strict release gate on OpenClaw main measured a 272-300.3 % interval at the old cap (openclaw/openclaw Actions run 36455844495; earlier 281.5-300.2 % in run 36377446146), from the same startup provider-catalog acquisition (openclaw/openclaw#145190).
- Raise five OpenClaw release-profile budgets that current OpenClaw main exceeds by design, approved by Peter for 2026.9.7: gateway-performance gateway-tree RSS 1200→1440 MB and gateway CPU 250→310 %, bundled-plugin-startup gateway CPU 250→360 %, fresh-install onboarded-user gateway CPU 300→345 % (shared with fresh), and the embedded agent CLI RSS cap 1000→1150 MB. Causes: startup provider-catalog acquisition (openclaw/openclaw#145190) and SQLite state-worker growth (openclaw/openclaw#152840); follow-up openclaw/openclaw#160501. Evidence: openclaw/openclaw Actions runs 36446664937, 36407939377, 36377446146.
- Stabilize terminal Linux CPU accounting without hiding proven excess, retain wait-owner counters through settlement, and attribute the settled sample to the final channel workflow. Thanks @RomneyDa. (#144)
- Treat Linux processes that disappear before their first counter read like other work completed between censuses, while retaining fail-closed coverage for previously tracked processes.
- Preserve complete Linux CPU coverage when a product process starts after a census begins but first appears in the next process snapshot.
- Update the website image-processing dependency Sharp to 0.35.5.
- Refresh compatible CLI/website dependencies, checksum-pinned OCM validation to 0.2.48, and the pnpm hydration tool to 12.8.1 while retaining the Node.js 22 CLI floor.

## 0.2.1 - 2026-09-23

**Highlights:** Reliable memory attribution, complete artifact cleanup, and lossless inline CLI option values.

- Attribute Linux RSS to current process roles without discarding CPU history, preventing agent title changes from falsely exceeding CLI wrapper memory limits.
- Clean up stale artifacts with current run IDs as well as legacy IDs, and return a failing exit status when any directory removal fails while continuing the remaining attempts.
- Preserve equals signs in inline CLI option values and reject malformed boolean values instead of accepting a truncated prefix.
- Give the slow-growing diagnostic heap self-check enough discovery and stabilization time on loaded hosts while retaining the dedicated deadline checks.

## 0.2.0 - 2026-09-13

**Highlights:** Cross-user OCM transport for the performance scenarios, faster CLI startup, and offline documentation in release archives.

- Support cross-user OCM transport for the four performance scenarios, keeping candidate execution and diagnostic staging separate from Kova's mock provider, evaluator, and retained reports.
- Reduce CLI startup work by loading command handlers and the self-check suite only when requested.
- Include tracked documentation, README images, and release notes in archives so installed documentation links work offline.
- Report actual command-output assertion attempts and reject malformed numeric options instead of silently truncating them.
- Clarify contributor PR descriptions around the problem, user impact, risks, and evidence. Thanks @hannesrudolph.
- Refresh Zod to 4.6.4 and the checksum-verified OCM validation runtime to 0.2.46.
- Refresh compatible CLI/website dependencies and pinned validation tools; add Node.js 22/26 and website CI coverage while retaining macOS/Linux release-install checks.

## 0.1.5 - 2026-09-07

**Highlights:** Linux CPU validation now measures process lifetimes without mistaking serial work for parallel load or qualifying incomplete interval evidence.

### Fixed

- Measure Linux CPU over common intervals so serial parent/child work is not reported as concurrent CPU, short commands retain final CPU evidence, and incomplete measurements cannot qualify a release. (#110)
- Keep late-discovered process CPU as conservative interval evidence and block qualification when earlier intervals are missing, instead of allowing lifetime averages to hide CPU bursts. Thanks @RomneyDa. (#112)
- Support Node executable paths containing spaces in the CPU-accounting regression workload. Thanks @vincentkoc. (#111)

### Internal

- Refresh the checksum-verified OCM CI runtime to 0.2.41 and website Node.js types to 26.5.0.

## [0.1.4] - 2026-09-05

**Highlights:** Setup now recovers from an unresponsive OCM version probe, and fresh validation machines provision and hydrate reliably.

### Fixed

- Bound setup's OCM version probe to 30 seconds, forcibly stop unresponsive probes, and report timeouts as failed prerequisites. Thanks @SebTardif. (#107)

### Internal

- Restore AWS validation provisioning by sizing the root volume for the current 400 GB base image.
- Update Crabbox hydration to pnpm 12.3.4 with a portable install step supported by local Actions hydration.
- Refresh the transitive bare-path and bare-url patch releases used by archive dependencies.
- Refresh compatible CLI and website dependencies, including Zod 4.5.4 and Astro 7.3.1, and update the pinned OCM CI runtime, pnpm hydration toolchain, and release action.

## [0.1.3] - 2026-08-30

### Fixed

- Bound mock-provider process inspection to two seconds so a stuck `ps` cannot indefinitely block mock-auth runs or cleanup. Thanks @SebTardif. (#103)

## [0.1.2] - 2026-08-28

### Highlights

- Reports and receipts can no longer claim an unrelated runtime's digest after failed provisioning: capture exact npm target identity only from successful runtime bindings, before rollback or cleanup. Thanks @pdurlej. (#98)
- Refresh CLI and website dependencies, including Astro 7.2.9, and clear all three Dependabot alerts. (#97)

### Fixed

- Avoid false blocked runtime-identity checks by using supported Gateway RPC options while still verifying the reported PID and port against OCM.
- Keep profiled performance evidence diagnostic, exclude instrumented runs from normal baselines and release approval, and scope deep profiles to product commands. Thanks @vincentkoc. (#82, #89)
- Allow local runtime packaging and dependency installation up to ten minutes instead of failing at the two-minute scenario timeout. Thanks @vincentkoc. (#88)
- Recover local-agent startup attribution from timeline spans and isolate process-cold startup from warmup in agent cold/warm scenarios. Thanks @vincentkoc. (#86, #91)
- Attribute agent CLI, agent runtime, and mock-provider memory to distinct process roles so RSS gates count each process once. Thanks @vincentkoc. (#80)
- Calibrate fresh-install, gateway pressure, bundled-plugin restart, and agent cold/warm memory budgets against repeated release-shaped runs, using the gateway's Node major while retaining scenario-specific regression caps. Thanks @vincentkoc and @RomneyDa. (#73, #74, #75, #77, #93)
- Use canonical OpenClaw plugin install records and prepare many-plugin pressure fixtures before cold startup while preserving older-release compatibility. Thanks @vincentkoc. (#79, #87)
- Stop requiring retired runtime dependency staging spans, and add mock-provider alias coverage. Thanks @vincentkoc. (#81, #90)
- Handle proxy log stream errors without crashing the network frontage process. Thanks @SebTardif. (#92)

### Internal

- Route version bumps through pull requests, require passing CI for the exact main commit before signing tags, and select a repository-authorized SSH signing key automatically.
- Keep the full release gate on the version-bump CI path and avoid repeating it during tag builds; retain packaged-install self-checks.
- Restrict command-output assertions to literal markers, keep CI tokens read-only, and skip ClawSweeper token creation for ordinary comments.
- Refresh pinned GitHub Actions off deprecated Node 20 runtimes and update the checksum-verified OCM CI runtime to 0.2.33.
- Refresh the README and align the pull request template. Thanks @hannesrudolph. (#72, #83)

## [0.1.1] - 2026-07-12

### Fixed

- Fetch the annotated release tag object before signature verification in the tag-triggered build workflow.
- Calibrate the channel workflow provider window for its intentionally batched multi-request and asynchronous completion phases.
- Validate asynchronous threaded completion handoffs by their preserved thread route without requiring a stale reply to the original inbound message.
- Accept complete no-service final evidence without fabricated health samples, and recognize explicit local runtime bindings without a release track.
- Migrate credential stores written by older Kova builds by removing the retired provider fallback policy instead of rejecting every run.
- Preserve the original scenario failure when `--retain-on-failure` runs before an OCM environment exists.
- Wait for asynchronous channel-probe and provider evidence to go quiet before resetting the next case's mock script.
- Give every channel-probe invocation a unique synthetic conversation target so stale records and late async completions cannot satisfy or consume a later rerun.
- Isolate channel-probe observations by inbound event and target, and preserve every media item when fallback delivery receives a batch.
- Stage channel-probe media fixtures inside the selected OCM environment so packaged message-tool delivery tests exercise sendable files instead of the runner checkout.
- Use OpenClaw's canonical inbound dispatch API in the packaged channel probe after the deprecated channel turn aliases were removed.
- Remove the stale channel-recovery reference that caused every packaged channel workflow probe to fail before evaluating OpenClaw behavior.
- Run installed self-checks from the packaged Kova root and smoke them outside the source checkout so releases cannot borrow missing files from a developer tree.
- Collect final post-ready health samples when readiness has no wait budget so successful executed scenarios retain complete pre-cleanup evidence.
- Made terminal reports width-safe for Unicode, narrow layouts, wrapped shell hints, duration rollover, and strict numeric samples.
- Hardened command execution with bounded streaming redaction, POSIX process-group cleanup, strict optional-log matching, and direct scenario command validation.
- Hardened artifact confidentiality by redacting credential-bearing logs before persistence and containing OpenClaw state collection against symlink escapes and hostile filesystem inputs.
- Hardened mock-provider and diagnostic process handling to reject non-decimal PID state, migrate active legacy providers safely, reject stale startup metadata, avoid signaling unrelated processes, retain retryable PID state, and preserve colliding diagnostic artifacts.
- Fixed OpenClaw inventory discovery to recognize canonical JSON5 plugin manifests consistently across platforms while deterministically bounding scans.
- Isolated concurrent self-check OCM identities, child environments, runtime names, and temp cleanup ownership.
- Escape runtime-derived Markdown and paste fields without changing JSON report data.
- Keep RSS and CPU role peaks independently attributed to their actual scenarios.
- Hardened performance baseline persistence, unstable-group detection, and repeated-work audit isolation.
- Fixed web reports to reset matrix deltas across missing samples, preserve scenario breach status, render blocked OG verdicts safely, revalidate mutable OG images, and normalize rounded minute durations.
- Made matrix gates honor scenario-wide policies and validate all seven coverage dimensions only from records that actually executed.
- Stopped parallel matrix workers from scheduling new scenarios after a rejection, drained active workers before rethrowing, and made lifecycle command indexes phase-wide to prevent artifact overwrites.
- Fixed web release projections to select same-day priors numerically, match headline deltas by scenario, metric, and unit, label comparisons with the measured metric, and median-aggregate repeated turn measurements.
- Fixed report status precedence, repeated-sample diagnostics, finding identity, worst-case metrics, confidence labels, blocked outcomes, and rendered CLI guidance.
- Hardened release validation against missing, malformed, misplaced, partial, or incomplete provider, health, snapshot, plugin-security, command-timing, and measurement evidence.
- Hardened release publishing and run evidence contracts so invalid payloads are rejected and missing final metrics cannot be reported as healthy.
- Hardened runtime teardown with collision-resistant local-build names, exact OCM missing-resource matching, awaited proxy shutdown, and independent cleanup stages.
- Centralized disposable environment cleanup in Kova's lifecycle and removed stale scenario cleanup commands and unused raw selector substitutions.
- Hardened registry and evaluation integrity for capability catalogs, workflow derivation, thresholds, and malformed harness evidence.
- Fixed credential setup to validate provider/CLI pairings and recover concurrent or interrupted updates through a durable transaction journal and cross-process lock.
- Replaced external CLI credential-file guessing with native Codex and Claude authentication status checks.
- Hardened interactive setup with no-echo secret input, JSON-clean stdout, terminal-state restoration, and real directory write probes.
- Hardened CLI option and error contracts, release versioning and provenance checks, release archive packaging, pinned CI dependencies, and Crabbox hydration state.
- Hardened collector evidence integrity across profiles, provider attribution, process sampling, diagnostics, timelines, state fixtures, redaction, and artifact retention.
- Made report, portable USTAR bundle, retained-artifact, and baseline publication concurrency-safe, rollback-aware, crash-cleaning, and fail-closed on incomplete evidence.
- Kept installed release self-checks independent of source-only test fixtures.
- Made cleanup skip active, retained, recent, and unknown-state environments by default, finalized local runtimes after failures, and made failed comparisons exit non-zero in every output format.
