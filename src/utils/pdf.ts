import { Capacitor } from "@capacitor/core";
import { shareNative } from "./share";

/** One page: a JPEG picture that fills it. */
export type PdfPage = { jpeg: Uint8Array; width: number; height: number };

/** A4 in points. */
const PAGE_W = 595;
const PAGE_H = 842;

const ascii = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));

/**
 * Puts page pictures into a PDF file. Pages are drawn on a canvas (pdfDoc.ts)
 * so every name shows in any language without shipping fonts for them.
 */
export const pagesToPdf = (pages: readonly PdfPage[], title: string): Blob => {
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const put = (chunk: string | Uint8Array) => {
    const bytes = typeof chunk === "string" ? ascii(chunk) : chunk;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, dict: string, stream?: string | Uint8Array) => {
    offsets[id] = length;
    if (stream === undefined) return put(`${id} 0 obj\n${dict}\nendobj\n`);
    const bytes = typeof stream === "string" ? ascii(stream) : stream;
    put(`${id} 0 obj\n${dict.replace(">>", `/Length ${bytes.length} >>`)}\nstream\n`);
    put(bytes);
    put("\nendstream\nendobj\n");
    return undefined;
  };
  // UTF-16 with a byte order mark: any language in the document title.
  const hex = `\uFEFF${title}`
    .split("")
    .map((c) => c.charCodeAt(0).toString(16).padStart(4, "0"))
    .join("");

  put("%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n");
  const pageId = (i: number) => 4 + i * 3;
  object(1, "<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>");
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageId(i)} 0 R`).join(" ")}] >>`);
  object(3, `<< /Title <${hex}> /Producer (Cricket Score Counter) >>`);
  pages.forEach((page, i) => {
    const id = pageId(i);
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /XObject << /P ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
    object(id + 1, "<< >>", `q ${PAGE_W} 0 0 ${PAGE_H} 0 0 cm /P Do Q`);
    object(
      id + 2,
      `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode >>`,
      page.jpeg,
    );
  });
  const count = 4 + pages.length * 3;
  const start = length;
  put(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let id = 1; id < count; id += 1) put(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  put(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  return new Blob(parts as BlobPart[], { type: "application/pdf" });
};

/** "Milan XII vs Monik XII" → "Milan XII vs Monik XII scorecard.pdf", safe on every phone and computer. */
export const pdfFileName = (...words: string[]): string =>
  `${words.join(" ").replace(/[\\/:*?"<>|#%&{}$!'@+`=]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 90).trim() || "cricket"}.pdf`;

/** Apps: the share sheet (WhatsApp, Files, print…). Browsers: a download. */
export const savePdf = async (file: Blob, fileName: string, url: string): Promise<void> => {
  if (Capacitor.isNativePlatform()) {
    const outcome = await shareNative({ title: fileName.replace(/\.pdf$/, ""), url, image: file, fileName });
    if (outcome === "unsupported") throw new Error("Couldn't open the share menu for the PDF.");
    return;
  }
  const href = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = href;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 60000);
};
