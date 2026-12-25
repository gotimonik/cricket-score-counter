import type { AuctionInfo, AuctionPlayer, AuctionTeam } from "../services/AuctionService";
import { amountText } from "./auctionMoney";
import { resolveApiMediaUrl } from "./mediaUrl";

/*
 * The picture to share when a player is sold (1080 x 1350, fits Instagram and
 * WhatsApp): the team's colour, the photo, the price and the sponsors.
 */
const W = 1080;
const H = 1350;
const FONT = `"Archivo", -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif`;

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
const block = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, lines: number, size: number, weight = 850) => {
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

export const drawSoldCard = async (player: AuctionPlayer, team: AuctionTeam, auction: AuctionInfo): Promise<Blob> => {
  const [photo, logo, ...sponsors] = await Promise.all([
    load(player.photoUrl),
    load(team.logoUrl),
    ...auction.sponsors.slice(0, 4).map((s) => load(s.logoUrl)),
    document.fonts?.load(`850 80px "Archivo"`).catch(() => undefined),
  ] as Array<Promise<HTMLImageElement | null>>);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This phone or browser can't make the picture.");
  ctx.textBaseline = "alphabetic";
  if ("fontStretch" in ctx) (ctx as unknown as { fontStretch: string }).fontStretch = "condensed";

  ctx.fillStyle = team.color;
  ctx.fillRect(0, 0, W, H);
  const PHOTO = 760;
  if (photo) cover(ctx, photo, 0, 0, W, PHOTO);
  else {
    ctx.fillStyle = "rgba(0,0,0,.18)";
    ctx.fillRect(0, 0, W, PHOTO);
    // A plain figure in a helmet.
    ctx.save();
    ctx.translate(W / 2 - 385, 0);
    ctx.scale(7.4, 7.4);
    ctx.fillStyle = "rgba(255,255,255,.3)";
    ctx.fill(new Path2D("M12 104c2-20 18-29 38-29s36 9 38 29z"));
    ctx.fill(new Path2D("M31 47c0-15 8-25 20-25 13 0 21 10 21 24v5c0 13-9 23-20 23-12 0-21-10-21-23z"));
    ctx.fillStyle = "rgba(0,0,0,.5)";
    ctx.fill(new Path2D("M24 45c0-18 11-30 27-30 15 0 26 10 27 25l12 4c2 1 2 4 0 4H38l-3 13c-7-2-11-8-11-16z"));
    ctx.strokeStyle = "rgba(0,0,0,.5)";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.stroke(new Path2D("M42 53h36M41 60h34M43 67h27M56 49l-1 20M68 49l-3 20"));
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
  ctx.fillStyle = "#ffb51c";
  ctx.beginPath();
  ctx.roundRect?.(-190, -82, 380, 164, 26);
  ctx.fill();
  ctx.fillStyle = "#2a1025";
  ctx.textAlign = "center";
  ctx.font = `850 124px ${FONT}`;
  ctx.fillText(player.retained ? "Kept" : "Sold", 0, 44);
  ctx.restore();

  ctx.textAlign = "left";
  ctx.fillStyle = "#fff";
  let y = block(ctx, player.name, 64, PHOTO - 90, W - 128, 2, 118);
  ctx.fillStyle = "rgba(255,255,255,.92)";
  if (player.role) y = block(ctx, player.role, 64, y + 4, W - 128, 1, 40, 600);
  const band = Math.max(y + 34, 960);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, band, W, 200);
  if (logo) {
    const scale = Math.min(150 / logo.naturalWidth, 150 / logo.naturalHeight);
    ctx.drawImage(logo, W - 64 - logo.naturalWidth * scale, band + 100 - (logo.naturalHeight * scale) / 2, logo.naturalWidth * scale, logo.naturalHeight * scale);
  }
  const room = W - 128 - (logo ? 180 : 0);
  ctx.fillStyle = "#2a1025";
  const after = block(ctx, player.price || !player.retained ? amountText(player.price, auction.unit) : "Stays with the team", 64, band + 24, room, 1, 92);
  block(ctx, team.name, 64, Math.max(after, band + 116), room, 1, 48, 750);

  const pictures = sponsors.filter((s): s is HTMLImageElement => s instanceof HTMLImageElement);
  ctx.fillStyle = "#fff";
  block(ctx, auction.name, 64, H - 112, pictures.length ? 520 : W - 128, 1, 42, 750);
  ctx.fillStyle = "rgba(255,255,255,.85)";
  block(ctx, "cricket-score-counter.com", 64, H - 62, 520, 1, 28, 500);
  let x = W - 64;
  pictures.forEach((s) => {
    const scale = Math.min(110 / s.naturalWidth, 74 / s.naturalHeight);
    const w = 126;
    x -= w;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.roundRect?.(x, H - 118, w - 10, 84, 12);
    ctx.fill();
    ctx.drawImage(s, x + (w - 10 - s.naturalWidth * scale) / 2, H - 76 - (s.naturalHeight * scale) / 2, s.naturalWidth * scale, s.naturalHeight * scale);
  });
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't make the picture."))), "image/png"));
};
