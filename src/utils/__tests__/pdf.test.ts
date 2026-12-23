import { pagesToPdf, pdfFileName } from "../pdf";
import { wrapText } from "../pdfDoc";
import { pdfInnings } from "../pdfInnings";

const read = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsBinaryString(blob);
  });

test("every object in the file is where its index says", async () => {
  const jpeg = new Uint8Array([255, 216, 0, 128, 255, 217]);
  const text = await read(pagesToPdf([{ jpeg, width: 10, height: 20 }, { jpeg, width: 10, height: 20 }], "કપ final"));
  expect(text.startsWith("%PDF-1.4")).toBe(true);
  expect(text).toContain("/Count 2");
  const start = Number(/startxref\n(\d+)/.exec(text)![1]);
  expect(text.slice(start, start + 4)).toBe("xref");
  const offsets = text.slice(start).match(/^\d{10} 00000 n /gm)!.map((line) => Number(line.slice(0, 10)));
  expect(offsets).toHaveLength(9);
  offsets.forEach((offset, i) => expect(text.slice(offset).startsWith(`${i + 1} 0 obj`)).toBe(true));
  expect(text).toContain(`/Length ${jpeg.length} >>\nstream\n`);
});

test("file names are safe", () => {
  expect(pdfFileName("A/B: Club", "vs", "Milan's XII", "scorecard")).toBe("A B Club vs Milan s XII scorecard.pdf");
  expect(pdfFileName("ગુજરાત ટીમ")).toBe("ગુજરાત ટીમ.pdf");
  expect(pdfFileName("???")).toBe("cricket.pdf");
});

test("long names wrap and lose nothing", () => {
  const lines = wrapText((s) => s.length, "Shree Swaminarayan Cricket", 10);
  expect(lines.join("").replace(/ /g, "")).toBe("ShreeSwaminarayanCricket");
  expect(lines.every((l) => l.length <= 10)).toBe(true);
});

test("super overs come after the match, with their own label", () => {
  const phase = (runs: number) => ({ teams: ["A", "B"], recentEventsByTeams: { A: { 0: [{ type: "run", value: runs, striker: "x", bowler: "y" }] } } });
  expect(pdfInnings(phase(4), [phase(6)]).map((i) => [i.label, i.runs])).toEqual([[undefined, 4], ["Super Over", 6]]);
  expect(pdfInnings(phase(4), [phase(6), phase(1)]).map((i) => i.label)).toEqual([undefined, "Super Over 1", "Super Over 2"]);
});
