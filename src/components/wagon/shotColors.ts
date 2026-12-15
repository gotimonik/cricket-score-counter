// Line colours for a wagon wheel, by runs off the shot.
export const shotColor = (runs: number) => {
  if (runs >= 6) return "#ff4f7b";
  if (runs >= 4) return "#4fb3ff";
  if (runs >= 2) return "#ffd34f";
  return "#f4f7f2";
};

export const SHOT_LEGEND: ReadonlyArray<{ label: string; color: string }> = [
  { label: "1s", color: shotColor(1) },
  { label: "2s & 3s", color: shotColor(2) },
  { label: "4s", color: shotColor(4) },
  { label: "6s", color: shotColor(6) },
];
