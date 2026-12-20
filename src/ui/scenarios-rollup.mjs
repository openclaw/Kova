import { renderTable } from "./tables.mjs";
import { badge } from "./badges.mjs";
import { visualWidth, truncate } from "./text.mjs";
import { METRIC_LABELS } from "../reporting/scenario-aggregate.mjs";

export function scenariosRollup({ rows, matrix = false, compare = false, ui } = {}) {
  if (!rows || rows.length === 0) return "";
  const c = ui.c;
  const termWidth = ui?.width ?? 100;

  const shaped = rows.map((r) => {
    const passed = r.passed ?? 0;
    const total = r.total ?? passed;
    const worst = formatWorstCell(r.worst, c, termWidth);
    return {
      id:      c.bold(r.id),
      target:  r.target ? c.dim(r.target) : "—",
      samples: total > 0 ? `${passed}/${total}` : "—",
      verdict: r.verdict ? badge(r.verdict, r.verdict, ui) : c.dim("—"),
      worst:   worst.cell,
      delta:   r.delta ? colorDelta(r.delta, c) : c.dim("—"),
      __after: worst.after,
    };
  });

  const cols = [
    { key: "id",      header: c.dim("scenario"), align: "left",  minWidth: 20 },
  ];
  if (matrix) cols.push({ key: "target", header: c.dim("target"), align: "left", minWidth: 8 });
  cols.push(
    { key: "samples", header: c.dim("samples"), align: "right", minWidth: 7 },
    { key: "verdict", header: c.dim("verdict"), align: "left",  minWidth: 9 },
  );
  if (compare) cols.push({ key: "delta", header: c.dim("Δ"), align: "right", minWidth: 7 });
  cols.push({ key: "worst", header: c.dim("worst metric"), align: "left", minWidth: 0 });

  return renderTable({ columns: cols, rows: shaped, gap: 2, maxWidth: termWidth });
}

function formatWorstCell(worst, c, termWidth) {
  if (!worst) return { cell: c.dim("—"), after: null };
  if (typeof worst === "string") return { cell: worst, after: null };

  const { label: rawLabel, note, tone } = worst;
  const label = shortenMetricLabel(rawLabel);
  const color = tone === "err" ? c.err
    : tone === "warn" ? c.warn
    : tone === "ok" ? c.ok
    : c.dim;

  if (!note) return { cell: color(label), after: null };

  if (isCompactThreshold(note)) {
    return { cell: color(`${label} ${note}`), after: null };
  }

  const indent = "    ↳ ";
  const budget = Math.max(1, termWidth - visualWidth(indent));
  const fit = visualWidth(note) > budget ? truncate(note, budget) : note;
  return { cell: color(label), after: c.dim(indent + fit) };
}

function isCompactThreshold(note) {
  return /^[\d.,+\-]+\S* (?:>|<|≥|≤|>=|<=) [\d.,+\-]+\S*$/.test(note);
}

function shortenMetricLabel(label) {
  if (typeof label !== "string") return label;
  const m = label.match(/^resourceByRole\.([^.]+)\.([^.]+)$/);
  if (!m) return label;
  const [, role, metricKey] = m;
  const friendly = METRIC_LABELS[metricKey] ?? metricKey;
  return `${role} ${friendly}`;
}

function colorDelta(text, c) {
  if (text.startsWith("+")) return c.neg(text);
  if (text.startsWith("-") || text.startsWith("−")) return c.pos(text);
  return c.dim(text);
}
