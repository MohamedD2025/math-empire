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
    outerBorder: "#F4D47A",
    innerBorder: "#B99AFA",
    heading: "#FFE7A3",
    body: "#E8E4FF",
    name: "#FFFFFF",
    bar: "#F4D47A",
    meta: "#C9C1ED",
    brand: "#FFE08A",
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

function drawHard(g: CanvasRenderingContext2D, W: number, H: number) {
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#030716");
  bg.addColorStop(0.38, "#17113C");
  bg.addColorStop(0.72, "#090D2B");
  bg.addColorStop(1, "#020511");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  const aura = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.72);
  aura.addColorStop(0, "rgba(130,92,220,0.32)");
  aura.addColorStop(0.48, "rgba(47,43,117,0.16)");
  aura.addColorStop(1, "rgba(2,6,22,0.92)");
  g.fillStyle = aura;
  g.fillRect(0, 0, W, H);

  // Subtle orbital rings give the highest-level award a celestial atmosphere.
  g.save();
  g.strokeStyle = "rgba(193,166,255,0.12)";
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(W / 2, H / 2, W * 0.46, H * 0.39, 0, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = "rgba(244,212,122,0.13)";
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(W / 2, H / 2, W * 0.43, H * 0.36, 0, 0, Math.PI * 2);
  g.stroke();
  g.restore();

  g.save();
  g.translate(W / 2, H / 2);
  for (let i = 0; i < 128; i++) {
    g.rotate((Math.PI * 2) / 128);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(W * 0.78, -9);
    g.lineTo(W * 0.78, 9);
    g.closePath();
    g.fillStyle = i % 2 ? "rgba(235,202,119,0.035)" : "rgba(164,139,255,0.035)";
    g.fill();
  }
  g.restore();

  // A deterministic field of gold and violet stars keeps every PDF consistent.
  const rnd = rng(5305);
  for (let i = 0; i < 280; i++) {
    const x = 135 + rnd() * (W - 270);
    const y = 120 + rnd() * (H - 240);
    const radius = rnd() * 2.8 + 0.65;
    const alpha = 0.16 + rnd() * 0.52;
    g.beginPath();
    g.arc(x, y, radius, 0, Math.PI * 2);
    g.fillStyle =
      i % 4 === 0
        ? "rgba(194,167,255," + alpha.toFixed(3) + ")"
        : "rgba(255,225,160," + alpha.toFixed(3) + ")";
    g.fill();
    if (i % 31 === 0) {
      g.strokeStyle = "rgba(255,231,163,0.62)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x - 12, y);
      g.lineTo(x + 12, y);
      g.moveTo(x, y - 12);
      g.lineTo(x, y + 12);
      g.stroke();
    }
  }

  drawLaurel(g, W / 2, H / 2 + 26, 1110, 650);

  // A radiant medal beneath the logo distinguishes the legendary award.
  g.save();
  g.translate(W / 2, 510);
  g.shadowColor = "rgba(244,212,122,0.78)";
  g.shadowBlur = 34;
  g.beginPath();
  for (let i = 0; i < 24; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 12;
    const radius = i % 2 === 0 ? 58 : 41;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  const medal = g.createLinearGradient(0, -58, 0, 58);
  medal.addColorStop(0, "#FFF4C6");
  medal.addColorStop(0.42, "#F4D47A");
  medal.addColorStop(1, "#A87922");
  g.fillStyle = medal;
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = "#FFF0BA";
  g.lineWidth = 4;
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 30, 0, Math.PI * 2);
  g.fillStyle = "#211744";
  g.fill();
  g.strokeStyle = "#C7A9FF";
  g.lineWidth = 3;
  g.stroke();
  g.beginPath();
  g.moveTo(0, -21);
  g.lineTo(7, -7);
  g.lineTo(22, 0);
  g.lineTo(7, 7);
  g.lineTo(0, 22);
  g.lineTo(-7, 7);
  g.lineTo(-22, 0);
  g.lineTo(-7, -7);
  g.closePath();
  g.fillStyle = "#FFF0BA";
  g.fill();
  g.restore();

  // Ornate double corner flourishes.
  for (const [x, y, sx, sy] of [
    [145, 145, 1, 1],
    [W - 145, 145, -1, 1],
    [145, H - 145, 1, -1],
    [W - 145, H - 145, -1, -1],
  ] as const) {
    g.save();
    g.translate(x, y);
    g.scale(sx, sy);
    g.strokeStyle = "rgba(244,212,122,0.96)";
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(0, 128);
    g.lineTo(0, 30);
    g.quadraticCurveTo(0, 0, 30, 0);
    g.lineTo(128, 0);
    g.stroke();
    g.strokeStyle = "rgba(185,154,250,0.9)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(20, 96);
    g.lineTo(20, 40);
    g.quadraticCurveTo(20, 20, 40, 20);
    g.lineTo(96, 20);
    g.stroke();
    g.fillStyle = "#F4D47A";
    g.beginPath();
    g.moveTo(64, 34);
    g.lineTo(84, 54);
    g.lineTo(64, 74);
    g.lineTo(44, 54);
    g.closePath();
    g.fill();
    g.restore();
  }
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

/** Wrap a certificate line without dropping any words. */
export function wrapCertificateText(
  text: string,
  maxWidth: number,
  measure: (line: string) => number,
): string[] {
  const normalized = text.trim().replace(/\\s+/g, " ");
  if (!normalized) return [];
  if (!Number.isFinite(maxWidth) || maxWidth <= 0) return [normalized];

  const words = normalized.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? current + " " + word : word;
    if (!current || measure(candidate) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }

  if (current) lines.push(current);
  return lines;
}

function drawCenteredWrappedText(
  g: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  maxWidth: number,
  lineHeight: number,
) {
  const lines = wrapCertificateText(text, maxWidth, (line) => g.measureText(line).width);
  const firstBaseline = centerY - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, index) => {
    g.fillText(line, centerX, firstBaseline + index * lineHeight);
  });
  return lines.length;
}

function fittedFontSize(
  g: CanvasRenderingContext2D,
  text: string,
  weight: number,
  family: string,
  initialSize: number,
  minSize: number,
  maxWidth: number,
) {
  for (let size = initialSize; size >= minSize; size -= 2) {
    g.font = `${weight} ${size}px ${family}`;
    if (g.measureText(text).width <= maxWidth) return size;
  }
  return minSize;
}

function drawDivider(g: CanvasRenderingContext2D, centerX: number, y: number, color: string) {
  g.save();
  g.strokeStyle = color;
  g.fillStyle = color;
  g.globalAlpha = 0.8;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(centerX - 310, y);
  g.lineTo(centerX - 24, y);
  g.moveTo(centerX + 24, y);
  g.lineTo(centerX + 310, y);
  g.stroke();
  g.beginPath();
  g.moveTo(centerX, y - 13);
  g.lineTo(centerX + 13, y);
  g.lineTo(centerX, y + 13);
  g.lineTo(centerX - 13, y);
  g.closePath();
  g.fill();
  g.restore();
}

/** Paints the whole certificate (background, frame, logo and readable Arabic text). */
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

  g.clearRect(0, 0, W, H);
  g.fillStyle = theme === "medium" ? "#C9A227" : "#0B1220";
  g.fillRect(0, 0, W, H);
  BACKDROPS[theme]?.(g, W, H);

  // A balanced double frame keeps the artwork elegant when printed.
  g.strokeStyle = pal.outerBorder;
  g.lineWidth = 18;
  g.strokeRect(60, 60, W - 120, H - 120);
  g.strokeStyle = pal.innerBorder;
  g.lineWidth = 4;
  g.strokeRect(100, 100, W - 200, H - 200);

  if (theme === "hard") {
    g.save();
    g.strokeStyle = "rgba(244,212,122,0.92)";
    g.lineWidth = 5;
    g.strokeRect(128, 128, W - 256, H - 256);
    g.strokeStyle = "rgba(185,154,250,0.72)";
    g.lineWidth = 3;
    g.strokeRect(148, 148, W - 296, H - 296);
    g.restore();
  }

  if (opts.logo) g.drawImage(opts.logo, W / 2 - 145, 135, 290, 290);

  g.direction = "rtl";
  g.textAlign = "center";
  g.textBaseline = "alphabetic";

  const heading = custom?.heading ?? "شهادة تقدير";
  const headingSize = fittedFontSize(g, heading, 700, FONT, custom ? 112 : 126, 82, W - 440);
  g.fillStyle = pal.heading;
  g.font = `700 ${headingSize}px ${FONT}`;
  drawCenteredWrappedText(g, heading, W / 2, 590, W - 440, headingSize + 14);

  drawDivider(g, W / 2, 700, pal.bar);

  g.fillStyle = pal.body;
  g.font = `400 54px ${FONT}`;
  drawCenteredWrappedText(
    g,
    "تتشرف منصة Math Empire بمنح هذه الشهادة إلى",
    W / 2,
    805,
    W - 500,
    68,
  );

  const student = opts.name.trim() || "طالب متميز";
  const nameSize = fittedFontSize(g, student, 700, FONT, 116, 64, W - 520);
  g.fillStyle = pal.name;
  g.font = `700 ${nameSize}px ${FONT}`;
  g.fillText(student, W / 2, 980);

  g.fillStyle = pal.bar;
  g.fillRect(W / 2 - 420, 1025, 840, 5);
  g.beginPath();
  g.arc(W / 2, 1027, 10, 0, Math.PI * 2);
  g.fill();

  const reason = custom
    ? `تقديرًا ${custom.reason}`
    : `تقديرًا لتفوقه في «${title}» بنسبة ${score}%`;
  g.fillStyle = pal.body;
  g.font = `400 56px ${FONT}`;
  drawCenteredWrappedText(g, reason, W / 2, 1190, W - 480, 82);

  g.fillStyle = pal.meta;
  g.font = `400 42px ${FONT}`;
  g.direction = "rtl";
  const date = new Intl.DateTimeFormat("ar-EG", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
  g.fillText(`تاريخ الإصدار: ${date}`, W / 2, 1480);

  drawDivider(g, W / 2, 1535, pal.bar);
  g.direction = "ltr";
  g.fillStyle = pal.brand;
  g.font = `700 58px ${FONT}`;
  g.fillText("Math Empire", W / 2, 1620);
  g.direction = "rtl";
}
