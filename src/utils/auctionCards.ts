import type { AuctionInfo, AuctionPlayer, AuctionTeam } from "../services/AuctionService";
import type { Highlight } from "./auctionHighlights";
import { inkOn, letters } from "./auctionLook";
import { amountText } from "./auctionMoney";
import { resolveApiMediaUrl } from "./mediaUrl";

/*
 * Pictures to share, 1080 wide for WhatsApp and Instagram: a sold player, a
 * team's squad, and the highlights of the auction.
 */
const W = 1080;
const H = 1350;
const FONT = `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif`;

const load = (src: string): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = resolveApiMediaUrl(src);
    return undefined;
  });

/** Text in as many lines as it needs, made smaller until it fits. Returns where it ended. */
const block = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, lines: number, size: number, weight = 900) => {
  let s = size;
  let rows: string[] = [];
  for (; s > 22; s -= 4) {
    ctx.font = `${weight} ${s}px ${FONT}`;
    rows = [];
    let row = "";
    for (const word of text.split(/\s+/)) {
      const next = row ? `${row} ${word}` : word;
      if (row && ctx.measureText(next).width > width) {
        rows.push(row);
        row = word;
      } else row = next;
    }
    rows.push(row);
    const widest = Math.max(...rows.map((r) => ctx.measureText(r).width));
    if (rows.length <= lines && widest <= width) break;
  }
  rows.forEach((r, i) => ctx.fillText(r, x, y + s * 0.8 + i * s * 1.02));
  return y + rows.length * s * 1.02;
};

const cover = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) => {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const [sw, sh] = [w / scale, h / scale];
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) * 0.2, sw, sh, x, y, w, h);
};

const canvasOf = (height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This phone or browser can't make the picture.");
  ctx.textBaseline = "alphabetic";
  return { canvas, ctx };
};
const png = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't make the picture."))), "image/png"));

const box = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number) => {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, radius);
  else ctx.rect(x, y, w, h);
};

/** The board behind squads and highlights: the app's green with its stripes. */
const board = (ctx: CanvasRenderingContext2D, height: number) => {
  const green = ctx.createLinearGradient(0, 0, W, height);
  green.addColorStop(0, "#1d4b3b");
  green.addColorStop(0.55, "#0F2E25");
  green.addColorStop(1, "#0A1F1A");
  ctx.fillStyle = green;
  ctx.fillRect(0, 0, W, height);
  ctx.fillStyle = "rgba(255,255,255,.025)";
  for (let x = -height; x < W; x += 150) {
    ctx.beginPath();
    ctx.moveTo(x, height);
    ctx.lineTo(x + 70, height);
    ctx.lineTo(x + 70 + height * 0.35, 0);
    ctx.lineTo(x + height * 0.35, 0);
    ctx.fill();
  }
};

/** A photo or first letters in a rounded square. */
const face = (ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, name: string, x: number, y: number, size: number, fill: string, ink: string) => {
  ctx.save();
  box(ctx, x, y, size, size, size * 0.22);
  ctx.clip();
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, size, size);
  if (img) cover(ctx, img, x, y, size, size);
  else {
    ctx.fillStyle = ink;
    ctx.textAlign = "center";
    ctx.font = `900 ${size * 0.42}px ${FONT}`;
    ctx.fillText(letters(name).slice(0, 2), x + size / 2, y + size * 0.65);
  }
  ctx.restore();
};

/** The auction's name and our address at the bottom, with the sponsors. */
const foot = (ctx: CanvasRenderingContext2D, name: string, pictures: HTMLImageElement[], height: number, ink: string) => {
  ctx.textAlign = "left";
  ctx.fillStyle = ink;
  block(ctx, name, 64, height - 112, pictures.length ? 520 : W - 128, 1, 42, 750);
  ctx.globalAlpha = 0.85;
  block(ctx, "cricket-score-counter.com", 64, height - 62, 520, 1, 28, 500);
  ctx.globalAlpha = 1;
  let x = W - 64;
  pictures.forEach((s) => {
    const scale = Math.min(110 / s.naturalWidth, 74 / s.naturalHeight);
    const w = 126;
    x -= w;
    ctx.fillStyle = "#fff";
    box(ctx, x, height - 118, w - 10, 84, 12);
    ctx.fill();
    ctx.drawImage(s, x + (w - 10 - s.naturalWidth * scale) / 2, height - 76 - (s.naturalHeight * scale) / 2, s.naturalWidth * scale, s.naturalHeight * scale);
  });
};
const sponsorPictures = async (auction: AuctionInfo) => (await Promise.all(auction.sponsors.slice(0, 4).map((s) => load(s.logoUrl)))).filter((s): s is HTMLImageElement => s instanceof HTMLImageElement);

export const drawSoldCard = async (player: AuctionPlayer, team: AuctionTeam, auction: AuctionInfo): Promise<Blob> => {
  const [photo, logo, sponsors] = await Promise.all([load(player.photoUrl), load(team.logoUrl), sponsorPictures(auction)]);
  const { canvas, ctx } = canvasOf(H);
  const ink = inkOn(team.color);

  ctx.fillStyle = team.color;
  ctx.fillRect(0, 0, W, H);
  const PHOTO = 760;
  if (photo) cover(ctx, photo, 0, 0, W, PHOTO);
  else {
    ctx.fillStyle = "rgba(0,0,0,.18)";
    ctx.fillRect(0, 0, W, PHOTO);
    // No photo: big first letters, like the number on a shirt.
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = ink;
    ctx.textAlign = "center";
    ctx.font = `900 460px ${FONT}`;
    ctx.fillText(letters(player.name).slice(0, 2), W / 2, 560);
    ctx.restore();
  }
  const shade = ctx.createLinearGradient(0, PHOTO - 260, 0, PHOTO);
  shade.addColorStop(0, `${team.color}00`);
  shade.addColorStop(1, team.color);
  ctx.fillStyle = shade;
  ctx.fillRect(0, PHOTO - 260, W, 261);

  // The stamp, over the corner of the photo.
  ctx.save();
  ctx.translate(W - 240, 130);
  ctx.rotate(0.1);
  ctx.fillStyle = "#F1D68A";
  ctx.beginPath();
  ctx.roundRect?.(-190, -82, 380, 164, 26);
  ctx.fill();
  ctx.fillStyle = "#0F2E25";
  ctx.textAlign = "center";
  ctx.font = `900 124px ${FONT}`;
  ctx.fillText(player.retained ? "Kept" : "Sold", 0, 44);
  ctx.restore();

  ctx.textAlign = "left";
  ctx.fillStyle = ink;
  let y = block(ctx, player.name, 64, PHOTO - 90, W - 128, 2, 118);
  const under = [player.isIcon ? "★ Icon player" : "", player.role].filter(Boolean).join(", ");
  if (under) y = block(ctx, under, 64, y + 4, W - 128, 1, 40, 600);
  const band = Math.max(y + 34, 960);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, band, W, 200);
  if (logo) {
    const scale = Math.min(150 / logo.naturalWidth, 150 / logo.naturalHeight);
    ctx.drawImage(logo, W - 64 - logo.naturalWidth * scale, band + 100 - (logo.naturalHeight * scale) / 2, logo.naturalWidth * scale, logo.naturalHeight * scale);
  }
  const room = W - 128 - (logo ? 180 : 0);
  ctx.fillStyle = "#0F2E25";
  const after = block(ctx, player.price || !player.retained ? amountText(player.price, auction.unit) : "Stays with the team", 64, band + 24, room, 1, 92);
  block(ctx, team.name, 64, Math.max(after, band + 116), room, 1, 48, 750);

  foot(ctx, auction.name, sponsors, H, ink);
  return png(canvas);
};

/** A whole squad with every price: one column, or two for a big squad. */
export const drawSquadCard = async (team: AuctionTeam, squad: AuctionPlayer[], auction: AuctionInfo): Promise<Blob> => {
  const [logo, sponsors, photos] = await Promise.all([load(team.logoUrl), sponsorPictures(auction), Promise.all(squad.map((p) => load(p.photoUrl)))]);
  const HEAD = 300;
  const columns = squad.length > 8 ? 2 : 1;
  const rows = Math.ceil(squad.length / columns);
  const top = HEAD + 116;
  // A small squad gets bigger rows, and then a shorter picture.
  const least = columns === 1 ? 104 : 116;
  const ROW = Math.max(least, Math.min(Math.floor((H - top - 170) / rows), 168));
  const k = ROW / least;
  const height = Math.max(1080, top + rows * ROW + 170);
  const { canvas, ctx } = canvasOf(height);
  board(ctx, height);
  const ink = inkOn(team.color);
  ctx.fillStyle = team.color;
  ctx.fillRect(0, 0, W, HEAD);
  if (logo) {
    ctx.fillStyle = "#fff";
    box(ctx, 64, 66, 168, 168, 34);
    ctx.fill();
    const scale = Math.min(140 / logo.naturalWidth, 140 / logo.naturalHeight);
    ctx.drawImage(logo, 148 - (logo.naturalWidth * scale) / 2, 150 - (logo.naturalHeight * scale) / 2, logo.naturalWidth * scale, logo.naturalHeight * scale);
  } else face(ctx, null, team.name, 64, 66, 168, ink === "#ffffff" ? "rgba(0,0,0,.22)" : "rgba(255,255,255,.45)", ink);
  ctx.textAlign = "left";
  ctx.fillStyle = ink;
  const y = block(ctx, team.name, 268, team.owner ? 74 : 104, W - 332, 2, 78);
  if (team.owner) block(ctx, team.owner, 268, Math.min(y + 10, HEAD - 50), W - 332, 1, 34, 600);
  ctx.fillStyle = "#F1D68A";
  block(ctx, `${squad.length} ${squad.length === 1 ? "player" : "players"} for ${amountText(team.spent, auction.unit)}`, 64, HEAD + 34, W - 128, 1, 46, 850);
  const width = columns === 1 ? W - 128 : (W - 128 - 44) / 2;
  squad.forEach((p, i) => {
    const x = 64 + Math.floor(i / rows) * (width + 44);
    const at = top + (i % rows) * ROW;
    ctx.fillStyle = "rgba(255,255,255,.14)";
    if (i % rows) ctx.fillRect(x, at - 1, width, 1.5);
    const size = 78 * k;
    face(ctx, photos[i], p.name, x, at + (ROW - size) / 2, size, "#1d4b3b", "#F1D68A");
    const price = p.price || !p.retained ? amountText(p.price, auction.unit) : "";
    const next = x + size + 20;
    ctx.textAlign = "left";
    if (columns === 1) {
      const detail = [p.isIcon ? "★ Icon" : "", p.role, p.retained ? "kept" : ""].filter(Boolean).join(", ");
      ctx.font = `850 ${36 * Math.min(k, 1.3)}px ${FONT}`;
      const wide = price ? ctx.measureText(price).width : 0;
      ctx.fillStyle = "#F1D68A";
      ctx.fillText(price, x + width - wide, at + ROW / 2 + 13);
      const room = x + width - next - (wide ? wide + 24 : 0);
      ctx.fillStyle = "#fff";
      const under = block(ctx, p.name, next, at + ROW / 2 - (detail ? 36 : 20) * k, room, 1, 38 * k, 800);
      ctx.fillStyle = "rgba(255,255,255,.8)";
      if (detail) block(ctx, detail, next, under + 4, room, 1, 28 * k, 500);
    } else {
      ctx.fillStyle = "#fff";
      const under = block(ctx, p.name, next, at + ROW / 2 - 37 * k, x + width - next, 1, 34 * k, 800);
      ctx.fillStyle = "#F1D68A";
      block(ctx, [p.isIcon ? "★ Icon" : "", price, p.retained ? "kept" : p.isIcon ? "" : p.role].filter(Boolean).join(", "), next, under + 5, x + width - next, 1, 28 * k, 650);
    }
  });
  foot(ctx, auction.name, sponsors, height, "#fff");
  return png(canvas);
};

/** What people talk about afterwards, on one picture. */
export const drawHighlightsCard = async (highlights: Highlight[], line: string, auction: AuctionInfo): Promise<Blob> => {
  const [sponsors, photos, logo] = await Promise.all([sponsorPictures(auction), Promise.all(highlights.map((h) => load(h.player?.photoUrl ?? h.team?.logoUrl ?? ""))), load(auction.logoUrl)]);
  const height = highlights.length > 3 ? H : 1080;
  const { canvas, ctx } = canvasOf(height);
  board(ctx, height);
  ctx.textAlign = "left";
  ctx.fillStyle = "#fff";
  let y = block(ctx, auction.name, 64, 64, W - 128 - (logo ? 170 : 0), 2, 76);
  if (logo) {
    const scale = Math.min(140 / logo.naturalWidth, 140 / logo.naturalHeight);
    ctx.fillStyle = "#fff";
    box(ctx, W - 214, 60, 150, 150, 28);
    ctx.fill();
    ctx.drawImage(logo, W - 139 - (logo.naturalWidth * scale) / 2, 135 - (logo.naturalHeight * scale) / 2, logo.naturalWidth * scale, logo.naturalHeight * scale);
    y = Math.max(y, 220);
  }
  ctx.fillStyle = "rgba(255,255,255,.85)";
  y = block(ctx, line, 64, y + 12, W - 128, 2, 34, 550) + 34;
  const ROW = Math.min((height - 150 - y) / highlights.length, 240);
  highlights.forEach((h, i) => {
    const at = y + i * ROW;
    const size = Math.min(ROW - 40, 170);
    ctx.fillStyle = "rgba(255,255,255,.14)";
    ctx.fillRect(64, at, W - 128, 1.5);
    const color = h.team?.color ?? "#1d4b3b";
    face(ctx, photos[i], h.name, 64, at + (ROW - size) / 2, size, color, h.team ? inkOn(color) : "#F1D68A");
    const x = 64 + size + 32;
    ctx.textAlign = "left";
    ctx.fillStyle = "#F1D68A";
    let row = block(ctx, h.title, x, at + (ROW - 134) / 2 + 4, W - 64 - x, 1, 30, 750);
    ctx.fillStyle = "#fff";
    row = block(ctx, h.name, x, row + 3, W - 64 - x, 1, 50, 900);
    ctx.fillStyle = "rgba(255,255,255,.85)";
    block(ctx, h.text, x, row + 5, W - 64 - x, 1, 30, 550);
  });
  foot(ctx, auction.name, sponsors, height, "#fff");
  return png(canvas);
};
