import { BOARD } from "../../utils/brand";

/**
 * Phones: turns a wide stats table into a list of cards, so nothing has to be
 * swiped sideways. The name comes first, the number that matters most stands
 * large on the right, and the rest follow with their labels underneath. Wider
 * screens keep the table. Pure CSS: put it after the table's own styles,
 * `sx={[tableSx, statCardsSx(["M", "Runs"], 2)]}`.
 *
 * @param labels the columns after the name, in order
 * @param main   which column stands large (2 = the first after the name)
 * @param hide   columns left out on phones, to keep long lists short
 */
export const statCardsSx = (labels: string[], main: number, { ranked = false, hide = [] }: { ranked?: boolean; hide?: number[] } = {}) =>
  ({
    "@media (max-width: 599.95px)": {
      display: "block",
      border: 0,
      boxShadow: "none",
      background: "transparent",
      "& thead": { display: "none" },
      "& tbody": { display: "grid", gap: "8px", counterReset: "stat-rank" },
      "& tbody tr": {
        display: "grid",
        gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
        columnGap: "6px",
        rowGap: "10px",
        padding: "12px",
        borderRadius: "14px",
        background: "#fff",
        border: "1px solid rgba(15,46,37,0.09)",
        counterIncrement: "stat-rank",
      },
      "& tbody tr td, & tbody tr:nth-of-type(even) td, & tbody tr:hover td": { background: "transparent" },
      "& tbody tr td": {
        display: "flex",
        flexDirection: "column-reverse",
        justifyContent: "flex-end",
        alignItems: "flex-start",
        gap: "1px",
        minWidth: 0,
        padding: "0 !important",
        border: "0 !important",
        textAlign: "left",
        fontSize: 15,
        fontWeight: 700,
        lineHeight: 1.25,
        color: BOARD.green,
      },
      "& tbody tr td::before": { fontSize: 12, fontWeight: 500, fontStyle: "normal", color: "#56665f", order: 1 },
      ...Object.fromEntries(labels.map((label, i) => [`& tbody tr td:nth-of-type(${i + 2})::before`, { content: JSON.stringify(label) }])),
      "& tbody tr td:first-of-type": {
        gridColumn: "1 / 4",
        gridRow: 1,
        position: "relative",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "stretch",
        maxWidth: "none",
        minWidth: 0,
        boxShadow: "none",
        overflowWrap: "anywhere",
        fontSize: 16,
        fontWeight: 800,
        ...(ranked ? { pl: "36px !important" } : {}),
        "&::before": ranked
          ? { content: "counter(stat-rank)", position: "absolute", left: 0, top: "50%", transform: "translateY(-50%)", width: 26, height: 26, borderRadius: "50%", display: "grid", placeItems: "center", fontSize: 13, fontWeight: 900, color: BOARD.green, background: "#eff5f2" }
          : { content: "none" },
      },
      ...(ranked
        ? Object.fromEntries(["#D9B45A", "#cfd7dd", "#dba57a"].map((color, i) => [`& tbody tr:nth-of-type(${i + 1}) td:first-of-type::before`, { background: color }]))
        : {}),
      ...Object.fromEntries(hide.map((column) => [`& tbody tr td:nth-of-type(${column})`, { display: "none" }])),
      [`& tbody tr td:nth-of-type(${main})`]: {
        gridColumn: "4",
        gridRow: 1,
        alignItems: "flex-end",
        fontSize: 22,
        fontWeight: 900,
        fontStyle: "italic",
        lineHeight: 1.1,
      },
    },
  }) as const;
