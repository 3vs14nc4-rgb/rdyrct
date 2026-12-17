// WCAG 2.2 + APCA-W3 contrast for rdyrct's tokens.
const hex = (h: string): [number, number, number] => {
  const n = parseInt(h.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const srgb = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

const lum = (rgb: number[]) =>
  0.2126 * srgb(rgb[0]) + 0.7152 * srgb(rgb[1]) + 0.0722 * srgb(rgb[2]);

const wcag = (fg: string, bg: string) => {
  const a = lum(hex(fg)),
    b = lum(hex(bg));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

const over = (fg: string, bg: string, alpha: number) => {
  const f = hex(fg),
    b = hex(bg);
  const m = f.map((c, i) => Math.round(c * alpha + b[i] * (1 - alpha)));
  return "#" + m.map((c) => c.toString(16).padStart(2, "0")).join("");
};

// APCA-W3 0.1.9
const apcaY = (rgb: number[]) =>
  0.2126729 * (rgb[0] / 255) ** 2.4 +
  0.7151522 * (rgb[1] / 255) ** 2.4 +
  0.072175 * (rgb[2] / 255) ** 2.4;

function apca(fgHex: string, bgHex: string) {
  const clamp = (y: number) => (y > 0.022 ? y : y + (0.022 - y) ** 1.414);
  let Ytxt = clamp(apcaY(hex(fgHex)));
  let Ybg = clamp(apcaY(hex(bgHex)));
  let out: number;
  if (Ybg > Ytxt) out = (Ybg ** 0.56 - Ytxt ** 0.57) * 1.14;
  else out = (Ybg ** 0.65 - Ytxt ** 0.62) * 1.14;
  if (Math.abs(out) < 0.1) return 0;
  out = out > 0 ? out - 0.027 : out + 0.027;
  return out * 100;
}

const themes = {
  light: {
    bg: "#eef2ec",
    surface: "#ffffff",
    "surface-2": "#e2eae0",
    border: "#c9d4c6",
    text: "#1a2b22",
    muted: "#43584b",
    accent: "#a63d22",
    "accent-2": "#2f6b45",
    danger: "#b4233a",
    butter: "#8a5a00",
    sky: "#256d8f",
  },
  dark: {
    bg: "#0f1713",
    surface: "#17211b",
    "surface-2": "#1f2c23",
    border: "#33463a",
    text: "#edf4ee",
    muted: "#bccabd",
    accent: "#f0916a",
    "accent-2": "#8fd0a4",
    danger: "#ff9db0",
    butter: "#f0c66d",
    sky: "#8fc7e8",
  },
} as const;

const grounds = ["bg", "surface", "surface-2"] as const;
const fgs = ["text", "muted", "accent", "accent-2", "danger", "butter", "sky"] as const;
const alphas = [1, 0.8, 0.7, 0.6, 0.5, 0.4];

type Row = {
  theme: string;
  fg: string;
  alpha: number;
  ground: string;
  wcag: number;
  apca: number;
};
const rows: Row[] = [];

for (const [name, t] of Object.entries(themes)) {
  for (const f of fgs) {
    for (const a of alphas) {
      for (const g of grounds) {
        const eff = a === 1 ? t[f] : over(t[f], t[g], a);
        rows.push({
          theme: name,
          fg: `${f}${a === 1 ? "" : `/${a * 100}`}`,
          alpha: a,
          ground: g,
          wcag: +wcag(eff, t[g]).toFixed(2),
          apca: +Math.abs(apca(eff, t[g])).toFixed(0),
        });
      }
    }
  }
}

const used = new Set([20, 40, 50, 60, 70, 80, 85, 100]);
const fails = rows.filter((r) => used.has(r.alpha * 100) && r.wcag < 4.5);

console.log("=== BODY-TEXT FAILURES (WCAG < 4.5, APCA < 75) ===");
for (const r of fails.sort((a, b) => a.wcag - b.wcag)) {
  const verdict = r.wcag < 3 ? "FAIL-HARD" : "fail-AA";
  console.log(
    `${verdict.padEnd(10)} ${r.theme.padEnd(5)} text-${r.fg.padEnd(12)} on ${r.ground.padEnd(9)} wcag ${String(r.wcag).padStart(5)}  apca ${String(r.apca).padStart(3)}`,
  );
}

console.log("\n=== FULL-OPACITY TOKENS (the baseline everything rests on) ===");
for (const r of rows.filter((r) => r.alpha === 1)) {
  const ok = r.wcag >= 4.5 ? "ok  " : r.wcag >= 3 ? "warn" : "FAIL";
  console.log(
    `${ok} ${r.theme.padEnd(5)} ${r.fg.padEnd(9)} on ${r.ground.padEnd(9)} wcag ${String(r.wcag).padStart(5)}  apca ${String(r.apca).padStart(3)}`,
  );
}
