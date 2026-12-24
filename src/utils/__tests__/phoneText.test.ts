import { serializeStyles } from "@emotion/serialize";
import { createAppStyleCache, fitFontSize } from "../phoneText";

test("sizes in px and rem are fitted, the rest stays", () => {
  expect(fitFontSize("15px")).toBe("max(min(15px, 11px), calc(15px * var(--app-text-fit, 1)))");
  expect(fitFontSize("0.8125rem !important")).toMatch(/^max\(.*\) !important$/);
  ["inherit", "0", "0px", "1.2em", "90%"].forEach((same) => expect(fitFontSize(same)).toBe(same));
});

test("the app's styles go through it, but not the fields people type in", () => {
  const cache = createAppStyleCache();
  const styles = serializeStyles([{ fontSize: 14, userSelect: "none", "& .MuiChip-label": { fontSize: 12 }, "& input": { fontSize: 16 } }]);
  const rules: string[] = [];
  const sheet = { insert: (rule: string) => rules.push(rule) } as unknown as typeof cache.sheet;
  cache.insert(".t", styles, sheet, false);
  const css = rules.join("");
  expect(css).toContain("calc(14px * var(--app-text-fit, 1))");
  expect(css).toContain("calc(12px * var(--app-text-fit, 1))");
  expect(css).toContain(".t input{font-size:16px;}");
  expect(css).toContain("-webkit-user-select:none");
});
