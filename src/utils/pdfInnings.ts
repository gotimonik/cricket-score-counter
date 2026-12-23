import type { PdfInnings } from "./cricketPdfs";
import { extractInnings, type SnapshotLike } from "./matchStats";

/** Both innings of a finished match, then those of its super overs. */
export const pdfInnings = (match: SnapshotLike, superOvers: readonly SnapshotLike[] = []): PdfInnings[] => [
  ...extractInnings(match),
  ...superOvers.flatMap((phase, i) =>
    extractInnings(phase).map((inn) => ({ ...inn, label: superOvers.length > 1 ? `Super Over ${i + 1}` : "Super Over" })),
  ),
];
