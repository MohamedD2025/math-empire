// Certificate artwork: backgrounds, palettes and text layout, kept free of any
// backend imports so the same code can be rendered in a plain canvas or a test.
import type { CertKind } from "@/lib/achievements";

const GOLD = "#C9A227";
const FONT = "'Cairo','Tajawal','Segoe UI',Arial,sans-serif";

export type CertTheme = CertKind | "classic";

type Palette = {
  outerBorder: string;
  innerBorder: string;
  heading: string;
  body: string;
  name: string;
  bar: string;
  meta: string;
  brand: string;
};

export const PALETTES: Record<CertTheme, Palette> = {
  classic: {
    outerBorder: GOLD,
    innerBorder: GOLD,
    heading: GOLD,
    body: "#E5E7EB",
    name: "#FFFFFF",
    bar: GOLD,
    meta: "#9CA3AF",
    brand: GOLD,
  },
  easy: {
    outerBorder: "#E8C766",
    innerBorder: "#7FB2FF",
    heading: "#FCE9A8",
    body: "#D6E6FF",
    name: "#FFFFFF",
    bar: "#E8C766",
    meta: "#9FC0F0",
    brand: "#E8C766",
  },
  medium: {
    outerBorder: "#7A5710",
    innerBorder: "#FFF0BE",
    heading: "#4A3208",
    body: "#5B4415",
    name: "#332304",
    bar: "#8A6410",
    meta: "#6B5419",
    brand: "#5C430B",
  },
  hard: {
    outerBorder: "#FF6BC7",
    innerBorder: "#C77DFF",
    heading: "#FF8AD8",
    body: "#F0DBFF",
    name: "#FFFFFF",
    bar: "#FF4FA3",
    meta: "#C9A6E8",
    brand: "#FFB86B",
  },
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Laurel wreath: two mirrored branches of leaves ringing the certificate. */
function drawLaurel(g: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) {
  const stem = "rgba(212,175,55,0.85)";
  const leaf = "rgba(232,199,102,0.95)";
  const berry = "rgba(255,224,150,0.95)";
  const leafLen = 40,
    leafWid = 15;

  function leafAt(x: number, y: number, rot: number) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.beginPath();
    g.ellipse(0, 0, leafLen / 2, leafWid / 2, 0, 0, Math.PI * 2);
    g.fillStyle = leaf;
    g.fill();
    g.restore();
  }

  for (const side of [1, -1]) {
    g.beginPath();
    for (let i = 0; i <= 64; i++) {
      const th = ((62 - 124 * (i / 64)) * Math.PI) / 180;
      const x = cx + side * rx * Math.cos(th);
      const y = cy + ry * Math.sin(th);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.strokeStyle = stem;
    g.lineWidth = 8;
    g.lineCap = "round";
    g.stroke();

    const N = 22;
    for (let i = 0; i < N; i++) {
      const th = ((62 - 124 * (i / (N - 1))) * Math.PI) / 180;
      const px = cx + side * rx * Math.cos(th);
      const py = cy + ry * Math.sin(th);
      const nx = side * Math.cos(th);
      const ny = Math.sin(th);
      const rot = Math.atan2(ry * Math.cos(th), -side * rx * Math.sin(th));
      leafAt(px + nx * 26, py + ny * 26, rot);
      leafAt(px - nx * 20, py - ny * 20, rot);
      if (i % 5 === 2) {
        g.beginPath();
        g.arc(px + nx * 6, py + ny * 6, 7, 0, Math.PI * 2);
        g.fillStyle = berry;
        g.fill();
      }
    }
  }
}

function drawEasy(g: CanvasRenderingContext2D, W: number, H: number) {
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#0A2A66");
  bg.addColorStop(0.5, "#0C3A8C");
  bg.addColorStop(1, "#06214F");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  const glow = g.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, W * 0.62);
  glow.addColorStop(0, "rgba(90,160,255,0.38)");
  glow.addColorStop(0.6, "rgba(30,80,190,0.16)");
  glow.addColorStop(1, "rgba(2,10,30,0.55)");
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  const rnd = rng(11);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * W,
      y = rnd() * H;
    g.beginPath();
    g.arc(x, y, rnd() * 2.4 + 0.6, 0, Math.PI * 2);
    g.fillStyle = `rgba(200,225,255,${0.15 + rnd() * 0.5})`;
    g.fill();
  }

  // wide wreath so the leaves never cross the printed text
  drawLaurel(g, W / 2, H / 2 + 30, 1010, 560);
}

function drawMedium(g: CanvasRenderingContext2D, W: number, H: number) {
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#FBEDB8");
  bg.addColorStop(0.16, "#E7C76C");
  bg.addColorStop(0.34, "#C9A227");
  bg.addColorStop(0.5, "#F6E3A4");
  bg.addColorStop(0.68, "#D9B348");
  bg.addColorStop(0.86, "#BE9422");
  bg.addColorStop(1, "#A87F18");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // engraved wavy guilloché lines
  g.strokeStyle = "rgba(110,80,10,0.16)";
  g.lineWidth = 2;
  for (let y = 40; y < H; y += 26) {
    g.beginPath();
    for (let x = 0; x <= W; x += 12) {
      const yy = y + Math.sin((x / W) * Math.PI * 14 + y / 90) * 9;
      if (x === 0) g.moveTo(x, yy);
      else g.lineTo(x, yy);
    }
    g.stroke();
  }

  // soft sunburst rays from the centre
  g.save();
  g.translate(W / 2, H / 2);
  for (let i = 0; i < 48; i++) {
    g.rotate((Math.PI * 2) / 48);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(1900, -46);
    g.lineTo(1900, 46);
    g.closePath();
    g.fillStyle = i % 2 ? "rgba(255,247,214,0.10)" : "rgba(120,86,10,0.08)";
    g.fill();
  }
  g.restore();

  const shine = g.createRadialGradient(W / 2, H * 0.42, 60, W / 2, H * 0.42, W * 0.55);
  shine.addColorStop(0, "rgba(255,250,225,0.55)");
  shine.addColorStop(1, "rgba(255,250,225,0)");
  g.fillStyle = shine;
  g.fillRect(0, 0, W, H);

  // corner flourishes
  for (const [cx, cy, sx, sy] of [
    [90, 90, 1, 1],
    [W - 90, 90, -1, 1],
    [90, H - 90, 1, -1],
    [W - 90, H - 90, -1, -1],
  ] as const) {
    g.save();
    g.translate(cx, cy);
    g.scale(sx, sy);
    g.strokeStyle = "rgba(90,62,6,0.75)";
    g.lineWidth = 7;
    g.beginPath();
    g.arc(0, 0, 130, 0, Math.PI / 2);
    g.stroke();
    g.lineWidth = 4;
    g.beginPath();
    g.arc(0, 0, 92, 0, Math.PI / 2);
    g.stroke();
    g.beginPath();
    g.arc(46, 46, 16, 0, Math.PI * 2);
    g.fillStyle = "rgba(90,62,6,0.7)";
    g.fill();
    g.restore();
  }
}

function flame(
  g: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  w: number,
  h: number,
  top: string,
  bottom: string,
) {
  const grd = g.createLinearGradient(0, baseY - h, 0, baseY);
  grd.addColorStop(0, top);
  grd.addColorStop(1, bottom);
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(x - w / 2, baseY);
  g.bezierCurveTo(
    x - w / 2,
    baseY - h * 0.45,
    x - w * 0.16,
    baseY - h * 0.72,
    x - w * 0.04,
    baseY - h,
  );
  g.bezierCurveTo(x + w * 0.14, baseY - h * 0.68, x + w / 2, baseY - h * 0.4, x + w / 2, baseY);
  g.closePath();
  g.fill();
}

function drawHard(g: CanvasRenderingContext2D, W: number, H: number) {
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#17042B");
  bg.addColorStop(0.45, "#2B0745");
  bg.addColorStop(1, "#4A0A34");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  const core = g.createRadialGradient(W / 2, H * 0.6, 60, W / 2, H * 0.6, W * 0.6);
  core.addColorStop(0, "rgba(168,70,255,0.5)");
  core.addColorStop(0.55, "rgba(110,20,160,0.28)");
  core.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = core;
  g.fillRect(0, 0, W, H);

  const rnd = rng(23);
  const sideBoost = (x: number) => 0.45 + 0.85 * Math.pow(Math.abs(x - W / 2) / (W / 2), 1.15);

  const layers: [number, number, number, string, string][] = [
    [26, 620, 300, "rgba(124,32,200,0.75)", "rgba(60,8,90,0.9)"],
    [34, 430, 210, "rgba(232,58,170,0.8)", "rgba(120,16,120,0.9)"],
    [46, 260, 130, "rgba(255,110,90,0.85)", "rgba(200,40,120,0.9)"],
    [60, 130, 70, "rgba(255,214,140,0.9)", "rgba(255,120,60,0.9)"],
  ];
  for (const [count, maxH, minH, top, bottom] of layers) {
    for (let i = 0; i < count; i++) {
      const x = ((i + rnd() * 0.9) / count) * W;
      const h = (minH + rnd() * (maxH - minH)) * sideBoost(x);
      flame(g, x, H + 20, 90 + rnd() * 150, h, top, bottom);
    }
  }

  // burning rim along the top edge
  for (let i = 0; i < 40; i++) {
    const x = ((i + rnd()) / 40) * W;
    g.save();
    g.translate(x, -10);
    g.rotate(Math.PI);
    flame(
      g,
      0,
      0,
      70 + rnd() * 90,
      90 + rnd() * 190 * sideBoost(x),
      "rgba(190,80,255,0.55)",
      "rgba(90,10,120,0.6)",
    );
    g.restore();
  }

  // embers
  for (let i = 0; i < 140; i++) {
    const x = rnd() * W;
    const y = H - rnd() * rnd() * H * 0.85;
    const r = rnd() * 5 + 1;
    const e = g.createRadialGradient(x, y, 0, x, y, r * 4);
    e.addColorStop(0, "rgba(255,190,120,0.9)");
    e.addColorStop(0.4, "rgba(255,90,160,0.5)");
    e.addColorStop(1, "rgba(255,90,160,0)");
    g.fillStyle = e;
    g.beginPath();
    g.arc(x, y, r * 4, 0, Math.PI * 2);
    g.fill();
  }

  // keep the printed text readable over the fire
  const veil = g.createRadialGradient(W / 2, H * 0.5, 120, W / 2, H * 0.5, W * 0.5);
  veil.addColorStop(0, "rgba(14,2,26,0.62)");
  veil.addColorStop(0.72, "rgba(14,2,26,0.4)");
  veil.addColorStop(1, "rgba(14,2,26,0)");
  g.fillStyle = veil;
  g.fillRect(0, 0, W, H);
}

const BACKDROPS: Record<
  CertTheme,
  ((g: CanvasRenderingContext2D, W: number, H: number) => void) | null
> = {
  classic: null,
  easy: drawEasy,
  medium: drawMedium,
  hard: drawHard,
};

export type CertificateContent = {
  name: string;
  title?: string;
  score?: number;
  custom?: { heading: string; reason: string };
  theme?: CertTheme;
  logo?: HTMLImageElement | null;
};

/** Paints the whole certificate (background, frame, logo and Arabic text). */
export function renderCertificate(
  g: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: CertificateContent,
) {
  const theme: CertTheme = opts.theme ?? "classic";
  const pal = PALETTES[theme];
  const custom = opts.custom;
  const title = opts.title ?? "";
  const score = opts.score ?? 0;

  g.fillStyle = theme === "medium" ? "#C9A227" : "#0B1220";
  g.fillRect(0, 0, W, H);
  BACKDROPS[theme]?.(g, W, H);

  g.strokeStyle = pal.outerBorder;
  g.lineWidth = 18;
  g.strokeRect(60, 60, W - 120, H - 120);
  g.lineWidth = 4;
  g.strokeRect(100, 100, W - 200, H - 200);

  if (opts.logo) g.drawImage(opts.logo, W / 2 - 150, 160, 300, 300);

  g.direction = "rtl";
  g.textAlign = "center";
  g.fillStyle = pal.heading;
  g.font = `700 ${custom ? 110 : 130}px ${FONT}`;
  g.fillText(custom?.heading ?? "شهادة تقدير", W / 2, 620);
  g.fillStyle = pal.body;
  g.font = `400 60px ${FONT}`;
  g.fillText("تتشرف منصة Math Empire بمنح هذه الشهادة إلى", W / 2, 780);
  g.fillStyle = pal.name;
  g.font = `700 120px ${FONT}`;
  g.fillText(opts.name || "طالب متميز", W / 2, 950);
  g.fillStyle = pal.bar;
  g.fillRect(W / 2 - 500, 1000, 1000, 6);
  g.fillStyle = pal.body;
  g.font = `400 60px ${FONT}`;
  if (custom) {
    g.fillText(`تقديرًا ${custom.reason}`, W / 2, 1180);
  } else {
    g.fillText(`تقديرًا لتفوقه في «${title}»`, W / 2, 1130);
    g.fillText(`بنسبة ${score}%`, W / 2, 1230);
  }
  g.font = `400 46px ${FONT}`;
  g.fillStyle = pal.meta;
  g.direction = "ltr";
  g.fillText(new Date().toLocaleDateString("en-GB"), W / 2, 1450);
  g.fillStyle = pal.brand;
  g.font = `700 54px ${FONT}`;
  g.fillText("Math Empire", W / 2, 1550);
  g.direction = "rtl";
}
