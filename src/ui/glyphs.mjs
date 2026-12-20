const UNICODE = {
  check: "✓",
  cross: "✗",
  warn: "⚠",
  pause: "⏸",
  play: "▶",
  arrow: "→",
  bullet: "•",
  sep: "·",
  diamond: "◆",
  up: "↑",
  down: "↓",
  flat: "→",
  hLight: "─",
  vLight: "│",
  tlLight: "╭",
  trLight: "╮",
  blLight: "╰",
  brLight: "╯",
  teeRight: "├",
  teeLeft: "┤",
  hHeavy: "═",
  vHeavy: "║",
  tlHeavy: "╔",
  trHeavy: "╗",
  blHeavy: "╚",
  brHeavy: "╝",
  bar: "█",
  barEmpty: "░",
  shadeMed: "▒",
  block: "▇",
  spark: ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"],
  spinnerKovaPulse: ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█", "▇", "▆", "▅", "▄", "▃", "▂"],
};

const ASCII = {
  check: "[OK]",
  cross: "[X]",
  warn: "[!]",
  pause: "[..]",
  play: ">",
  arrow: "->",
  bullet: "*",
  sep: "-",
  diamond: "*",
  up: "^",
  down: "v",
  flat: "-",
  hLight: "-",
  vLight: "|",
  tlLight: "+",
  trLight: "+",
  blLight: "+",
  brLight: "+",
  teeRight: "+",
  teeLeft: "+",
  hHeavy: "=",
  vHeavy: "|",
  tlHeavy: "+",
  trHeavy: "+",
  blHeavy: "+",
  brHeavy: "+",
  bar: "#",
  barEmpty: "-",
  shadeMed: "#",
  block: "#",
  spark: [".", ".", "-", "-", "=", "=", "#", "#"],
  spinnerKovaPulse: ["|", "/", "-", "\\"],
};

export function makeGlyphs(ui) {
  return ui && ui.ascii ? ASCII : UNICODE;
}

export function severityGlyph(glyphs, level) {
  switch (String(level).toLowerCase()) {
    case "fail":
    case "blocking":
      return glyphs.cross;
    case "warn":
    case "warning":
      return glyphs.warn;
    case "info":
    default:
      return glyphs.up;
  }
}

export function statusGlyph(glyphs, status) {
  switch (String(status).toUpperCase()) {
    case "PASS":
    case "SHIP":
      return glyphs.check;
    case "FAIL":
    case "DO_NOT_SHIP":
      return glyphs.cross;
    case "INCOMPLETE":
    case "PARTIAL":
      return glyphs.warn;
    case "BLOCKED":
      return glyphs.pause;
    case "SKIPPED":
    case "DRY-RUN":
    case "DRY_RUN":
      return glyphs.bullet;
    default:
      return glyphs.bullet;
  }
}
