import { pagesToPdf, type PdfPage } from "./pdf";

/*
 * A small page writer for the PDFs: headings, lines of text and tables, top
 * to bottom, with a new page when one is full. Sizes are in points-like units
 * on an A4 page of 794 x 1123; pictures are 2.25 times that, sharp in print.
 */
const W = 794;
const H = 1123;
const SCALE = 2.25;
const MARGIN = 48;
const BOTTOM = H - 62;
const INK = "#0F2E25";
const SOFT = "#56665f";
const LINE = "#dfe8e4";
const GOLD = "#D9B45A";
const FONT = `Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif`;

export type Column = { label: string; width: number; bold?: boolean };
/** The first column is text (with an optional second, smaller line); the rest are figures on the right. */
export type Row = { name: string; detail?: string; cells: string[]; marked?: boolean; strong?: boolean };

const loadLogo = () =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = "/images/brand/badge-512.png";
  });

/** Breaks text into lines that fit; a word that is too long by itself is broken too. Nothing is cut off. */
export const wrapText = (measure: (text: string) => number, text: string, max: number): string[] => {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (measure(next) <= max) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const letter of Array.from(word)) {
      if (line && measure(line + letter) > max) {
        lines.push(line);
        line = letter;
      } else line += letter;
    }
  }
  if (line) lines.push(line);
  return lines;
};

export class PdfDoc {
  private pages: HTMLCanvasElement[] = [];
  private ctx!: CanvasRenderingContext2D;
  private y = 0;

  private constructor(private title: string, private link: string, private logo: HTMLImageElement | null) {
    this.newPage();
  }

  static async create(title: string, link: string): Promise<PdfDoc> {
    const [logo] = await Promise.all([loadLogo(), document.fonts?.ready]);
    return new PdfDoc(title, link, logo);
  }

  private newPage() {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(W * SCALE);
    canvas.height = Math.round(H * SCALE);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This phone or browser can't make the PDF.");
    ctx.scale(SCALE, SCALE);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, H);
    this.pages.push(canvas);
    this.ctx = ctx;
    // Slim brand band; the full title is only on the first page.
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, W, 34);
    ctx.fillStyle = GOLD;
    ctx.fillRect(0, 34, W, 3);
    if (this.logo) ctx.drawImage(this.logo, MARGIN, 5, 24, 24);
    this.font(12, 700);
    ctx.fillStyle = "#fff";
    ctx.fillText("Cricket Score Counter", MARGIN + (this.logo ? 32 : 0), 22);
    this.y = 66;
  }

  private font(size: number, weight = 400) {
    this.ctx.font = `${weight} ${size}px ${FONT}`;
  }

  private width = (text: string) => this.ctx.measureText(text).width;

  /** Starts a new page unless this much still fits. */
  room(height: number) {
    if (this.y + height > BOTTOM) this.newPage();
  }

  space(height: number) {
    this.y += height;
  }

  text(text: string, { size = 13, weight = 400, color = SOFT }: { size?: number; weight?: number; color?: string } = {}) {
    if (!text) return;
    this.font(size, weight);
    for (const line of wrapText(this.width, text, W - MARGIN * 2)) {
      this.room(size * 1.4);
      this.font(size, weight);
      this.ctx.fillStyle = color;
      this.ctx.textAlign = "left";
      this.ctx.fillText(line, MARGIN, this.y + size);
      this.y += size * 1.4;
    }
  }

  heading(text: string, right = "") {
    this.room(110); // Never alone at the foot of a page.
    this.font(17, 800);
    const rightWidth = right ? this.width(right) + 16 : 0;
    const lines = wrapText(this.width, text, W - MARGIN * 2 - rightWidth);
    this.ctx.fillStyle = INK;
    if (right) {
      this.ctx.textAlign = "right";
      this.ctx.fillText(right, W - MARGIN, this.y + 17);
    }
    this.ctx.textAlign = "left";
    lines.forEach((line, i) => this.ctx.fillText(line, MARGIN, this.y + 17 + i * 23));
    this.y += lines.length * 23 + 6;
  }

  table(first: string, columns: Column[], rows: Row[]) {
    const nameWidth = W - MARGIN * 2 - columns.reduce((n, c) => n + c.width, 0) - 20;
    const rights = columns.map((_, i) => W - MARGIN - 8 - columns.slice(i + 1).reduce((n, c) => n + c.width, 0));
    const head = () => {
      this.ctx.fillStyle = "#eef4f1";
      this.ctx.fillRect(MARGIN, this.y, W - MARGIN * 2, 24);
      this.font(11.5, 600);
      this.ctx.fillStyle = SOFT;
      this.ctx.textAlign = "left";
      this.ctx.fillText(first, MARGIN + 8, this.y + 16);
      this.ctx.textAlign = "right";
      columns.forEach((c, i) => this.ctx.fillText(c.label, rights[i], this.y + 16));
      this.y += 24;
    };
    this.room(80);
    head();
    for (const row of rows) {
      this.font(13, row.strong ? 800 : 600);
      const names = wrapText(this.width, row.name, nameWidth);
      this.font(11.5);
      const details = row.detail ? wrapText(this.width, row.detail, nameWidth) : [];
      const height = names.length * 17 + details.length * 15 + 11;
      if (this.y + height > BOTTOM) {
        this.newPage();
        head();
      }
      const { ctx, y } = this;
      if (row.marked) {
        ctx.fillStyle = "#f0f8f4";
        ctx.fillRect(MARGIN, y, W - MARGIN * 2, height);
        ctx.fillStyle = "#2f8a68";
        ctx.fillRect(MARGIN, y, 3, height);
      }
      ctx.textAlign = "left";
      ctx.fillStyle = INK;
      this.font(13, row.strong ? 800 : 600);
      names.forEach((line, i) => ctx.fillText(line, MARGIN + 8, y + 18 + i * 17));
      ctx.fillStyle = SOFT;
      this.font(11.5);
      details.forEach((line, i) => ctx.fillText(line, MARGIN + 8, y + 17 + names.length * 17 + i * 15));
      ctx.textAlign = "right";
      ctx.fillStyle = INK;
      row.cells.forEach((cell, i) => {
        this.font(13, row.strong || columns[i].bold ? 800 : 400);
        ctx.fillText(cell, rights[i], y + 18);
      });
      this.y += height;
      ctx.fillStyle = LINE;
      ctx.fillRect(MARGIN, this.y - 0.5, W - MARGIN * 2, 1);
    }
    this.y += 14;
  }

  async toBlob(): Promise<Blob> {
    const pages: PdfPage[] = [];
    for (let i = 0; i < this.pages.length; i += 1) {
      const canvas = this.pages[i];
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = SOFT;
      ctx.font = `400 11px ${FONT}`;
      ctx.textAlign = "left";
      ctx.fillText(this.link.replace(/^https?:\/\/(www\.)?/, ""), MARGIN, H - 28);
      ctx.textAlign = "right";
      ctx.fillText(`Page ${i + 1} of ${this.pages.length}`, W - MARGIN, H - 28);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't make the PDF."))), "image/jpeg", 0.92),
      );
      const jpeg = new Uint8Array(await new Response(blob).arrayBuffer());
      pages.push({ jpeg, width: canvas.width, height: canvas.height });
      // Phones have little memory for pictures: let go of each page at once.
      canvas.width = 0;
      canvas.height = 0;
    }
    return pagesToPdf(pages, this.title);
  }
}
