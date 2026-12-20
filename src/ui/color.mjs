const CODES = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  ok: "\x1b[32m",
  err: "\x1b[31m",
  warn: "\x1b[33m",
  block: "\x1b[35m",
  head: "\x1b[36m",
  met: "\x1b[34m",
  gray: "\x1b[90m",
};

const BG = {
  ok: "\x1b[42;30m",
  err: "\x1b[41;97m",
  warn: "\x1b[43;30m",
  block: "\x1b[45;30m",
  neutral: "\x1b[100;97m",
};

export function makeColor(ui) {
  const on = Boolean(ui && ui.color);
  const wrap = (code) => (text) => on ? `${code}${text}${CODES.reset}` : String(text);

  return {
    enabled: on,
    raw: CODES,
    bgRaw: BG,
    bold: wrap(CODES.bold),
    dim: wrap(CODES.dim),
    ok: wrap(CODES.ok),
    err: wrap(CODES.err),
    warn: wrap(CODES.warn),
    block: wrap(CODES.block),
    head: wrap(CODES.head + CODES.bold),
    met: wrap(CODES.met),
    gray: wrap(CODES.gray),
    pos: wrap(CODES.ok),
    neg: wrap(CODES.err),
    bg: {
      ok: wrap(BG.ok),
      err: wrap(BG.err),
      warn: wrap(BG.warn),
      block: wrap(BG.block),
      neutral: wrap(BG.neutral),
    },
  };
}

const ANSI_RE = /\x1b\[[0-9;]*m/g;
export function stripAnsi(text) {
  return String(text).replace(ANSI_RE, "");
}
