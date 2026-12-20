import { statusGlyph } from "./glyphs.mjs";
import { repeat, wrap } from "./text.mjs";

export function provesBlock({ claims, compare = false, ui, indent = 0 } = {}) {
  if (!claims || claims.length === 0) return "";
  const c = ui.c;
  const g = ui.g;
  const width = Math.max(1, (ui.width ?? 80) - indent);

  const lines = [];
  for (const cl of claims) {
    if (!compare) {
      const sev = String(cl.status ?? "SKIPPED").toUpperCase();
      const glyph = colorize(c, sev, statusGlyph(g, sev));
      const prefix = `  ${glyph} `;
      const prefixW = 2 + 1 + 1;
      const wrapped = wrap(cl.claim ?? "", Math.max(1, width - prefixW));
      wrapped.forEach((line, i) => {
        lines.push((i === 0 ? prefix : repeat(" ", prefixW)) + line);
      });
    } else {
      const b = String(cl.baselineStatus ?? "—").toUpperCase();
      const cur = String(cl.currentStatus ?? "—").toUpperCase();
      const bg = colorize(c, b, statusGlyph(g, b));
      const cg = colorize(c, cur, statusGlyph(g, cur));
      const transition = b === cur ? cg : `${bg}${c.dim("→")}${cg}`;
      const transitionW = b === cur ? 1 : 3;
      const note = cl.change === "regressed" ? c.neg("  (regressed)")
        : cl.change === "improved" ? c.pos("  (improved)")
        : "";
      const noteW = cl.change === "regressed" ? "  (regressed)".length
        : cl.change === "improved" ? "  (improved)".length : 0;
      const prefix = `  ${transition} `;
      const prefixW = 2 + transitionW + 1;
      const wrapped = wrap(cl.claim ?? "", Math.max(1, width - prefixW - noteW));
      wrapped.forEach((line, i) => {
        const isLast = i === wrapped.length - 1;
        const tail = isLast ? note : "";
        lines.push((i === 0 ? prefix : repeat(" ", prefixW)) + line + tail);
      });
    }
  }
  return lines.join("\n");
}

function colorize(c, status, text) {
  if (status === "PASS" || status === "OK") return c.ok(text);
  if (status === "FAIL") return c.err(text);
  if (status === "INCOMPLETE" || status === "WARN") return c.warn(text);
  if (status === "BLOCKED") return c.block(text);
  return c.dim(text);
}
