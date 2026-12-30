import { serializeStyles } from "@emotion/serialize";
import { createAppStyleCache, fitFontSize, fitSize } from "../phoneText";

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

test("pictures, buttons and spacing are fitted; hairlines, big stages and calc() stay", () => {
  expect(fitSize("padding", "16px")).toBe("calc(16px * var(--app-size-fit, 1))");
  expect(fitSize("margin", "0 auto -8px")).toBe("0 auto calc(-8px * var(--app-size-fit, 1))");
  expect(fitSize("width", "28px")).toBe("calc(28px * var(--app-size-fit, 1))");
  // Still easy to tap.
  expect(fitSize("min-height", "44px")).toBe("max(36px, calc(44px * var(--app-size-fit, 1)))");
  // A field's label moves with the field's padding.
  expect(fitSize("transform", "translate(14px, 16px) scale(1)")).toBe("translate(calc(14px * var(--app-size-fit, 1)), calc(16px * var(--app-size-fit, 1))) scale(1)");
  ([["height", "480px"], ["width", "100%"], ["padding", "2px"], ["height", "max(42px, 0px)"], ["border-width", "8px"], ["transform", "translate(-50%, -50%)"], ["max-width", "120px"]] as const).forEach(([property, value]) => expect(fitSize(property, value)).toBe(value));
});
