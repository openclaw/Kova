import { renderTable } from "./tables.mjs";
import { formatNumber, formatPercent } from "./format.mjs";

const MANY_SAMPLES = 20;

export function metricsTable({ rows, sampleCount = 1, compare = false, ui, gap = 3, indent = 0 } = {}) {
  if (!rows || rows.length === 0) return "";
  const c = ui.c;
  const cols = compare
    ? compareColumns(c)
    : sampleCount >= MANY_SAMPLES
      ? manySampleColumns(c)
      : sampleCount > 1
        ? fewSampleColumns(c)
        : singleSampleColumns(c);
  const shaped = rows.map((r) => compare ? shapeCompareRow(r, ui) : shapeRow(r, sampleCount, ui));
  const maxWidth = ui.width ? Math.max(1, ui.width - indent) : null;
  return renderTable({ columns: cols, rows: shaped, gap, maxWidth });
}

export { MANY_SAMPLES };

function singleSampleColumns(c) {
  return [
    { key: "label",     header: c.dim("metric"),    align: "left",  minWidth: 16 },
    { key: "value",     header: c.dim("value"),     align: "right", minWidth: 8 },
    { key: "threshold", header: c.dim("threshold"), align: "right", minWidth: 9 },
    { key: "status",    header: c.dim("status"),    align: "left",  minWidth: 6 },
  ];
}

function fewSampleColumns(c) {
  return [
    { key: "label",     header: c.dim("metric"),    align: "left",  minWidth: 16 },
    { key: "median",    header: c.dim("median"),    align: "right", minWidth: 8 },
    { key: "stdev",     header: c.dim("±σ"),        align: "right", minWidth: 6 },
    { key: "max",       header: c.dim("max"),       align: "right", minWidth: 8 },
    { key: "threshold", header: c.dim("threshold"), align: "right", minWidth: 9 },
    { key: "status",    header: c.dim("status"),    align: "left",  minWidth: 6 },
  ];
}

function manySampleColumns(c) {
  return [
    { key: "label",     header: c.dim("metric"),    align: "left",  minWidth: 16 },
    { key: "median",    header: c.dim("median"),    align: "right", minWidth: 8 },
    { key: "stdev",     header: c.dim("±σ"),        align: "right", minWidth: 6 },
    { key: "p95",       header: c.dim("p95"),       align: "right", minWidth: 8 },
    { key: "max",       header: c.dim("max"),       align: "right", minWidth: 8 },
    { key: "threshold", header: c.dim("threshold"), align: "right", minWidth: 9 },
    { key: "status",    header: c.dim("status"),    align: "left",  minWidth: 6 },
  ];
}

function compareColumns(c) {
  return [
    { key: "label",     header: c.dim("metric"),    align: "left",  minWidth: 14 },
    { key: "baseline",  header: c.dim("baseline"),  align: "right", minWidth: 9 },
    { key: "current",   header: c.dim("current"),   align: "right", minWidth: 9 },
    { key: "delta",     header: c.dim("Δ"),         align: "right", minWidth: 7 },
    { key: "threshold", header: c.dim("tolerance"), align: "right", minWidth: 9 },
    { key: "status",    header: c.dim("status"),    align: "left",  minWidth: 6 },
  ];
}

function shapeRow(r, sampleCount, ui) {
  const c = ui.c;
  const unit = r.unit ? ` ${r.unit}` : "";
  const fmt = (v) => v == null ? "—" : formatNumber(v) + unit;
  const status = colorStatus(c, r.status);
  const labelFmt = r.isChild ? c.dim : c.bold;
  if (sampleCount === 1) {
    return {
      label:     labelFmt(r.label),
      value:     fmt(r.value),
      threshold: fmt(r.threshold),
      status,
    };
  }
  const s = r.stats ?? {};
  return {
    label:     labelFmt(r.label),
    median:    r.isChild ? fmt(r.value) : fmt(s.median),
    stdev:     r.isChild ? "—" : (s.stdev == null ? "—" : "±" + formatNumber(s.stdev) + unit),
    p95:       r.isChild ? "—" : fmt(s.p95),
    max:       r.isChild ? "—" : fmt(s.max),
    threshold: fmt(r.threshold),
    status,
  };
}

function shapeCompareRow(r, ui) {
  const c = ui.c;
  const unit = r.unit ? ` ${r.unit}` : "";
  const fmt = (v) => v == null ? "—" : formatNumber(v) + unit;
  return {
    label:     c.bold(r.label),
    baseline:  fmt(r.baseline),
    current:   fmt(r.current),
    delta:     formatDelta(r.delta, r.direction, c, r.absoluteDelta, unit),
    threshold: fmt(r.threshold),
    status:    colorStatus(c, r.status),
  };
}

function formatDelta(delta, direction = "lower-better", c, absoluteDelta = null, unit = "") {
  const displayDelta = delta ?? absoluteDelta;
  if (displayDelta == null) return c.dim("—");
  const text = delta == null
    ? `${displayDelta > 0 ? "+" : ""}${formatNumber(displayDelta)}${unit}`
    : formatPercent(delta, { withSign: true });
  const better = direction === "lower-better" ? displayDelta < 0 : displayDelta > 0;
  const worse  = direction === "lower-better" ? displayDelta > 0 : displayDelta < 0;
  if (better) return c.pos(text);
  if (worse) return c.neg(text);
  return c.dim(text);
}

function colorStatus(c, status) {
  if (!status) return c.dim("—");
  const upper = String(status).toUpperCase();
  if (upper === "PASS" || upper === "OK") return c.ok(upper);
  if (upper === "FAIL" || upper === "OVER") return c.err(upper);
  if (upper === "WARN" || upper === "WATCH") return c.warn(upper);
  return c.dim(upper);
}
