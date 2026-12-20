import { formatDuration } from "./format.mjs";

export function buildVerdictHeadline({ scope, samples, confidence, elapsedMs, sep = "·" } = {}) {
  const parts = [
    scope,
    samples,
    confidence,
    elapsedMs != null ? formatDuration(elapsedMs) : null,
  ].filter(Boolean);
  return parts.join(` ${sep} `);
}
