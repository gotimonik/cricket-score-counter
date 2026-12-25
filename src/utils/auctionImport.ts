import type { PlayerDraft } from "../services/AuctionService";
import { readAmount } from "./auctionMoney";

/*
 * Players from a spreadsheet: an Excel file, a CSV file, or cells copied out of
 * one. The first row may name the columns; without names the first is the
 * player's name, and the rest is recognised by what is in it.
 */

/** Rows of a CSV or of pasted cells; quotes and line breaks inside quotes are kept together. */
export const parseTable = (text: string): string[][] => {
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.slice(0, clean.search(/\r|\n|$/));
  const mark = firstLine.includes("\t") ? "\t" : (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i += 1) {
    const c = clean[i];
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === mark) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && clean[i + 1] === "\n") i += 1;
      rows.push([...row, cell]);
      row = [];
      cell = "";
    } else cell += c;
  }
  rows.push([...row, cell]);
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
};

type Field = "name" | "role" | "category" | "basePrice" | "phone" | "city" | "batting" | "bowling" | "about";
const HEADINGS: Array<[Field, RegExp]> = [
  ["phone", /phone|mobile|contact|whats/i],
  ["basePrice", /base|price|points/i],
  ["batting", /batting|bat(ting)? ?(style|hand)/i],
  ["bowling", /bowling|bowl(ing)? ?style/i],
  ["role", /role|skill|speciality|specialty|playing|type/i],
  ["category", /categor|grade|group|set|pool/i],
  ["city", /city|village|town|place|area|location/i],
  ["about", /about|note|record|stats|remark/i],
  ["name", /name|player/i],
];
const ROLE = /^(bat|batter|batsman|batsmen|bowl|bowler|all.?rounder|ar|wk|wicket.?keeper|keeper|wk.?bat\w*)\b/i;

const guess = (value: string): Field | null => {
  if (/^\+?[\d\s()-]{10,16}$/.test(value) && value.replace(/\D/g, "").length >= 10) return "phone";
  if (ROLE.test(value)) return "role";
  if (/\d/.test(value) && !Number.isNaN(readAmount(value))) return "basePrice";
  return null;
};

/** The players in these rows. */
export const playersFromRows = (rows: string[][]): PlayerDraft[] => {
  if (!rows.length) return [];
  const named = rows[0].map((h) => HEADINGS.find(([, r]) => r.test(h))?.[0] ?? null);
  // "Name" has to be there, and a real player row has a phone, a role or a price in it.
  const hasHead = named.includes("name") && !rows[0].some((c) => guess(c) && !/^(batting|bowling)/i.test(c));
  const body = hasHead ? rows.slice(1) : rows;
  return body.flatMap((cells) => {
    const p: Partial<Record<Field, string>> = {};
    cells.forEach((value, i) => {
      if (!value) return;
      let field: Field | null = hasHead ? named[i] : guess(value) ?? (p.name ? null : "name");
      if (!hasHead && !field && !p.category) field = "category";
      if (field && !p[field]) p[field] = value;
    });
    // "1. Rohan" or a column with only numbers in front.
    const name = (p.name ?? "").replace(/^\d+[.)]\s*/, "").trim();
    if (!name || /^\d+$/.test(name)) return [];
    const base = p.basePrice ? readAmount(p.basePrice) : NaN;
    return [{ ...p, name, basePrice: Number.isNaN(base) || base <= 0 ? undefined : base }];
  });
};

// ---- Excel files ---------------------------------------------------------------------
// An .xlsx is a zip with XML files in it. Browsers can unpack it themselves.

const unpack = async (buffer: ArrayBuffer, wanted: (name: string) => boolean): Promise<Map<string, string>> => {
  const view = new DataView(buffer);
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error("This isn't an Excel file.");
  const files = new Map<string, string>();
  let at = view.getUint32(end + 16, true);
  for (let n = view.getUint16(end + 10, true); n > 0; n -= 1) {
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const extra = view.getUint16(at + 30, true);
    const comment = view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buffer, at + 46, nameLength));
    if (wanted(name)) {
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const packed = new Blob([new Uint8Array(buffer, start, size)]);
      if (method !== 0 && typeof DecompressionStream === "undefined") throw new Error("This phone can't open Excel files. Save the sheet as CSV, or copy and paste the cells.");
      const stream = method === 0 ? packed.stream() : packed.stream().pipeThrough(new DecompressionStream("deflate-raw" as CompressionFormat));
      files.set(name, await new Response(stream).text());
    }
    at += 46 + nameLength + extra + comment;
  }
  return files;
};

const columnOf = (ref: string) => Array.from(ref.replace(/\d/g, "")).reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

export const rowsFromExcel = async (buffer: ArrayBuffer): Promise<string[][]> => {
  const files = await unpack(buffer, (n) => n === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  const xml = (text: string) => new DOMParser().parseFromString(text, "application/xml");
  const textOf = (el: Element) => Array.from(el.getElementsByTagName("t")).map((t) => t.textContent ?? "").join("");
  const shared = files.has("xl/sharedStrings.xml") ? Array.from(xml(files.get("xl/sharedStrings.xml")!).getElementsByTagName("si")).map(textOf) : [];
  const sheet = Array.from(files.keys()).filter((n) => n.includes("worksheets")).sort((a, b) => a.length - b.length || a.localeCompare(b))[0];
  if (!sheet) throw new Error("There is no sheet in this file.");
  return Array.from(xml(files.get(sheet)!).getElementsByTagName("row"))
    .map((row) => {
      const cells: string[] = [];
      Array.from(row.getElementsByTagName("c")).forEach((c, i) => {
        const value = c.getElementsByTagName("v")[0]?.textContent ?? "";
        const type = c.getAttribute("t");
        const ref = c.getAttribute("r");
        cells[ref ? columnOf(ref) : i] = (type === "s" ? shared[Number(value)] ?? "" : type === "inlineStr" ? textOf(c) : /^\d+(\.\d+)?E\+\d+$/i.test(value) ? String(Number(value)) : value).trim();
      });
      return Array.from(cells, (c) => c ?? "");
    })
    .filter((r) => r.some(Boolean));
};

export const rowsFromFile = async (file: File): Promise<string[][]> => {
  if (/\.xls$/i.test(file.name)) throw new Error("This is an old Excel file. Save it as .xlsx or CSV and try again.");
  return /\.xlsx$/i.test(file.name) ? rowsFromExcel(await file.arrayBuffer()) : parseTable(await file.text());
};

// ---- Out again --------------------------------------------------------------------------

/** A CSV that Excel opens with the right letters. Cells that look like formulas stay text. */
export const toCsv = (rows: Array<Array<string | number>>): string =>
  `\uFEFF${rows.map((r) => r.map((c) => {
    const text = typeof c === "string" && /^[=+\-@\t]/.test(c) ? `'${c}` : String(c);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }).join(",")).join("\r\n")}`;
