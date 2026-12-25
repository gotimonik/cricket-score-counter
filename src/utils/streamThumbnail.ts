import { API_ROOT_URL } from "../services/AuthService";
import { overlayLook, type OverlayLook } from "./overlayThemes";

/**
 * The picture of a match for YouTube (1280 x 720), drawn on a canvas in the
 * stream theme's colours: from the share sheet, and by the app's camera screen
 * when it creates the live stream (StreamOverlay's __cscMakeThumbnail).
 */
export type ThumbnailDesign = "versus" | "split" | "poster" | "photo";

export const THUMBNAIL_DESIGNS: { id: ThumbnailDesign; label: string }[] = [
  { id: "versus", label: "Face to face" },
  { id: "split", label: "Two halves" },
  { id: "poster", label: "Poster" },
  { id: "photo", label: "Photo" },
];

export type ThumbnailInfo = {
  team1: string;
  team2: string;
  /** Path or address of the team logos. */
  logo1?: string;
  logo2?: string;
  /** Tournament or series. */
  title?: string;
  /** "Semi-final · 25 December". */
  detail?: string;
  design?: ThumbnailDesign;
  theme?: string;
  /** Own picture behind it (a data: or blob: address). */
  photo?: string;
};

const W = 1280;
const H = 720;
const FONT = `"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`;
const RED = "#d32f2f";

const loadImage = (src?: string): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    if (!src) return resolve(null);
    const url = /^(https?:|data:|blob:)/.test(src) ? src : `${API_ROOT_URL}${src}`;
    const img = new Image();
    // Without the server's permission the canvas couldn't be saved: no logo then.
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });

const colours = (css: string) => css.match(/#[0-9a-f]{6}/gi) ?? ["#0F2E25"];
type Ctx = CanvasRenderingContext2D;
const gradient = (ctx: Ctx, css: string, x0: number, y0: number, x1: number, y1: number) => {
  const c = colours(css);
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, c[0]);
  g.addColorStop(1, c[c.length - 1]);
  return g;
};

/** Breaks a text into at most `max` lines that fit; null when it can't. */
export const breakLines = (words: string[], fits: (line: string) => boolean, max: number): string[] | null => {
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (fits(next)) line = next;
    else {
      if (!line || !fits(word)) return null;
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length <= max ? lines : null;
};

/** The whole text, always: smaller and on more lines until it fits its box, centred on y. */
const textBox = (
  ctx: Ctx,
  text: string,
  box: { x: number; y: number; w: number; h: number; size: number; lines?: number; align?: CanvasTextAlign; color: string; shadow?: boolean },
) => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return;
  let size = box.size;
  let lines: string[] | null = null;
  for (; size > 14; size -= 2) {
    ctx.font = `900 ${size}px ${FONT}`;
    lines = breakLines(words, (l) => ctx.measureText(l).width <= box.w, box.lines ?? 1);
    if (lines && lines.length * size * 1.08 <= box.h) break;
  }
  // One endless word: squeezed into the width (below).
  const shown = lines ?? [words.join(" ")];
  ctx.textAlign = box.align ?? "center";
  ctx.textBaseline = "middle";
  shown.forEach((l, i) => {
    const y = box.y + (i - (shown.length - 1) / 2) * size * 1.08;
    if (box.shadow) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillText(l, box.x + size * 0.04, y + size * 0.06, box.w);
    }
    ctx.fillStyle = box.color;
    ctx.fillText(l, box.x, y, box.w);
  });
};

const shape = (ctx: Ctx, points: [number, number][], fill: string | CanvasGradient) => {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
};

/** Fills the box with the picture, cutting off what sticks out. */
const cover = (ctx: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number) => {
  const k = Math.max(w / img.width, h / img.height);
  const [sw, sh] = [w / k, h / k];
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
};

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => Array.from(w)[0]?.toUpperCase()).join("") || "?";

const badge = (ctx: Ctx, look: OverlayLook, img: HTMLImageElement | null, name: string, x: number, y: number, r: number) => {
  ctx.beginPath();
  ctx.arc(x, y, r + 9, 0, Math.PI * 2);
  ctx.fillStyle = gradient(ctx, look.hiBar, x, y - r, x, y + r);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  if (img) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    cover(ctx, img, x - r, y - r, r * 2, r * 2);
  } else {
    ctx.fillStyle = gradient(ctx, look.accent, x - r, y - r, x + r, y + r);
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    textBox(ctx, initials(name), { x, y: y + 4, w: r * 1.6, h: r * 2, size: r, color: "#ffffff" });
  }
  ctx.restore();
};

const live = (ctx: Ctx, x: number, y: number) => {
  shape(ctx, [[x + 14, y], [x + 190, y], [x + 176, y + 66], [x, y + 66]], RED);
  ctx.beginPath();
  ctx.arc(x + 42, y + 33, 11, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();
  textBox(ctx, "LIVE", { x: x + 112, y: y + 35, w: 110, h: 60, size: 44, color: "#ffffff" });
};

/** A floodlit ground: light from above, an oval and a pitch. */
const ground = (ctx: Ctx, look: OverlayLook, photo: HTMLImageElement | null) => {
  // Dark in every theme, so white names always read.
  const back = look.light ? look.accent : look.panel;
  ctx.fillStyle = gradient(ctx, back, 0, 0, 0, H);
  ctx.fillRect(0, 0, W, H);
  if (photo) {
    cover(ctx, photo, 0, 0, W, H);
    const shade = ctx.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, "rgba(0,0,0,0.45)");
    shade.addColorStop(0.45, "rgba(0,0,0,0.35)");
    shade.addColorStop(1, "rgba(0,0,0,0.8)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);
    return;
  }
  [0.12, 0.88].forEach((at) => {
    const g = ctx.createRadialGradient(W * at, -40, 10, W * at, -40, 620);
    g.addColorStop(0, "rgba(255,255,255,0.5)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  });
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(W / 2, H + 60, 760, 330, 0, 0, Math.PI * 2);
  ctx.stroke();
  shape(ctx, [[W / 2 - 60, H - 210], [W / 2 + 60, H - 210], [W / 2 + 150, H], [W / 2 - 150, H]], "rgba(233,205,150,0.22)");
};

export const drawThumbnail = async (info: ThumbnailInfo): Promise<HTMLCanvasElement> => {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  const look = overlayLook(info.theme);
  const [a, b] = [info.team1.trim() || "Team A", info.team2.trim() || "Team B"].map((n) => n.toUpperCase());
  const [logoA, logoB, photo] = await Promise.all([loadImage(info.logo1), loadImage(info.logo2), loadImage(info.photo)]);
  // The photo design is only a dark picture without a photo.
  const design = info.design ?? "versus";
  const title = (info.title ?? "").trim();
  const detail = (info.detail ?? "").trim();
  const bar = gradient(ctx, look.hiBar, 0, 0, 0, H);

  if (design === "split") {
    ctx.fillStyle = gradient(ctx, look.accent, 0, 0, W, H);
    ctx.fillRect(0, 0, W, H);
    if (photo) {
      ctx.globalAlpha = 0.35;
      cover(ctx, photo, 0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    shape(ctx, [[0, 0], [W / 2 + 90, 0], [W / 2 - 90, H], [0, H]], bar);
    shape(ctx, [[W / 2 + 90, 0], [W / 2 + 106, 0], [W / 2 - 74, H], [W / 2 - 90, H]], "#ffffff");
    badge(ctx, look, logoA, a, 300, 250, 128);
    badge(ctx, look, logoB, b, W - 270, 250, 128);
    textBox(ctx, a, { x: 270, y: 490, w: 460, h: 170, size: 78, lines: 2, color: look.onHi });
    textBox(ctx, b, { x: W - 270, y: 490, w: 460, h: 170, size: 78, lines: 2, color: "#ffffff", shadow: true });
    ctx.beginPath();
    ctx.arc(W / 2, 330, 74, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    textBox(ctx, "VS", { x: W / 2, y: 335, w: 120, h: 100, size: 66, color: "#111418" });
    const foot = [title, detail].filter(Boolean).join(" · ");
    if (foot) {
      ctx.fillStyle = "rgba(0,0,0,0.78)";
      ctx.fillRect(0, H - 104, W, 104);
      textBox(ctx, foot, { x: W / 2, y: H - 50, w: W - 100, h: 92, size: 46, lines: 2, color: "#ffffff" });
    }
    live(ctx, 34, 30);
    return canvas;
  }

  ground(ctx, look, photo);
  if (design === "poster" || design === "photo") {
    const left = 64;
    live(ctx, left, 48);
    if (title) textBox(ctx, title.toUpperCase(), { x: left + 220, y: 82, w: W - left * 2 - 220, h: 80, size: 46, lines: 2, align: "left", color: "#ffffff", shadow: true });
    const top = design === "photo" ? 400 : 250;
    if (design === "poster") {
      badge(ctx, look, logoA, a, W - 190, top + 15, 96);
      badge(ctx, look, logoB, b, W - 190, top + 255, 96);
    }
    const w = design === "poster" ? W - left - 370 : W - left * 2;
    const gap = design === "photo" ? 120 : 240;
    const size = design === "photo" ? 96 : 118;
    textBox(ctx, a, { x: left, y: top + 5, w, h: gap - 34, size, lines: design === "photo" ? 1 : 2, align: "left", color: "#ffffff", shadow: true });
    textBox(ctx, b, { x: left, y: top + gap + 15, w, h: gap - 34, size, lines: design === "photo" ? 1 : 2, align: "left", color: "#ffffff", shadow: true });
    if (design === "poster") {
      shape(ctx, [[left, top + 120], [left + 110, top + 120], [left + 104, top + 130], [left, top + 130]], bar);
      textBox(ctx, "VS", { x: left + 130, y: top + 128, w: 90, h: 50, size: 40, align: "left", color: colours(look.hiBar)[0] });
    }
    shape(ctx, [[0, H - 92], [W, H - 92], [W, H], [0, H]], bar);
    textBox(ctx, detail || "Live cricket", { x: left, y: H - 44, w: W - left * 2, h: 84, size: 46, lines: 2, align: "left", color: look.onHi });
    return canvas;
  }

  // Face to face.
  live(ctx, W / 2 - 95, 34);
  if (title) textBox(ctx, title.toUpperCase(), { x: W / 2, y: 152, w: W - 160, h: 84, size: 54, lines: 2, color: "#ffffff", shadow: true });
  badge(ctx, look, logoA, a, 290, 340, 122);
  badge(ctx, look, logoB, b, W - 290, 340, 122);
  shape(ctx, [[W / 2 - 72, 268], [W / 2 + 96, 268], [W / 2 + 72, 412], [W / 2 - 96, 412]], bar);
  textBox(ctx, "VS", { x: W / 2, y: 344, w: 140, h: 120, size: 96, color: look.onHi });
  textBox(ctx, a, { x: 290, y: 548, w: 500, h: 140, size: 70, lines: 2, color: "#ffffff", shadow: true });
  textBox(ctx, b, { x: W - 290, y: 548, w: 500, h: 140, size: 70, lines: 2, color: "#ffffff", shadow: true });
  shape(ctx, [[0, H - 84], [W, H - 84], [W, H], [0, H]], bar);
  textBox(ctx, detail || "Watch live, ball by ball", { x: W / 2, y: H - 40, w: W - 100, h: 78, size: 44, lines: 2, color: look.onHi });
  return canvas;
};

/** Under YouTube's 2 MB. */
export const thumbnailBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't create the image"))), "image/jpeg", 0.92),
  );
