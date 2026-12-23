/** Standard short dismissal text: "b Bumrah", "c Gill b Bumrah", "lbw b Bumrah". */
export const dismissalText = (b: { out?: boolean; wicketType?: string; fielder?: string; bowler?: string }) => {
  if (!b.out) return "not out";
  const type = (b.wicketType ?? "").toLowerCase();
  if (type === "bowled") return b.bowler ? `b ${b.bowler}` : "bowled";
  if (type === "caught") {
    if (b.fielder && b.bowler && b.fielder === b.bowler) return `c & b ${b.bowler}`;
    return [b.fielder && `c ${b.fielder}`, b.bowler && `b ${b.bowler}`].filter(Boolean).join(" ") || "caught";
  }
  if (type === "lbw") return b.bowler ? `lbw b ${b.bowler}` : "lbw";
  if (type === "stumped") return [b.fielder ? `st ${b.fielder}` : "stumped", b.bowler && `b ${b.bowler}`].filter(Boolean).join(" ");
  if (type === "hit-wicket") return ["hit wicket", b.bowler && `b ${b.bowler}`].filter(Boolean).join(" ");
  if (type === "run-out" || type === "run out") return b.fielder ? `run out (${b.fielder})` : "run out";
  if (type.startsWith("retired")) return "retired hurt";
  return [type.replace(/-/g, " "), b.fielder && `c ${b.fielder}`, b.bowler && `b ${b.bowler}`].filter(Boolean).join(" ") || "out";
};
