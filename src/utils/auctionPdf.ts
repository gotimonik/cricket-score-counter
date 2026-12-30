import type { AuctionState } from "../services/AuctionService";
import { amountText, figure } from "./auctionMoney";
import { APP_URL } from "./constant";
import { PdfDoc } from "./pdfDoc";

/** Every squad with its prices, for printing and for the group chat. */
export const auctionPdf = async (state: AuctionState): Promise<Blob> => {
  const { auction, teams, players } = state;
  const doc = await PdfDoc.create(`${auction.name}: squads`, `${APP_URL}/auction/${auction.code}`);
  const sold = players.filter((p) => p.status === "sold");
  doc.text(auction.name, { size: 26, weight: 800, color: "#0F2E25" });
  doc.text([auction.city, auction.startsAt ? new Date(auction.startsAt).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : "", `${teams.length} teams`, `${sold.length} players in squads`].filter(Boolean).join(", "));
  doc.space(16);
  for (const team of teams) {
    const squad = sold.filter((p) => p.teamId === team.id).sort((a, b) => Number(Boolean(b.isIcon)) - Number(Boolean(a.isIcon)) || Number(b.retained) - Number(a.retained) || b.price - a.price);
    doc.heading(team.name, `${amountText(team.left, auction.unit)} left`);
    if (squad.length) {
      doc.table(team.owner ? `Player (owner: ${team.owner})` : "Player", [{ label: `Price (${auction.unit})`, width: 130, bold: true }], [
        ...squad.map((p) => ({ name: p.name, detail: [p.isIcon ? "Icon player" : "", p.role, p.retained ? "kept" : ""].filter(Boolean).join(", "), cells: [figure(p.price)] })),
        { name: `${squad.length} ${squad.length === 1 ? "player" : "players"}`, cells: [figure(team.spent)], strong: true, marked: true },
      ]);
    } else {
      doc.text("No players.");
      doc.space(14);
    }
  }
  const unsold = players.filter((p) => p.status !== "sold");
  if (unsold.length) {
    doc.heading("Not in a team");
    doc.text(unsold.map((p) => p.name).join(", "));
  }
  return doc.toBlob();
};
