import React, { useCallback, useEffect, useLayoutEffect, useRef } from "react";

interface Props extends React.HTMLAttributes<HTMLElement> {
  as?: "span" | "div";
  /** The content is a row of boxes (figures, a legend): only ever made smaller, never wrapped. */
  row?: boolean;
  /** How many lines tall the text may grow before it is made smaller. */
  lines?: number;
  "data-testid"?: string;
}

/** Below this size, one line is broken into two: easier to read than tiny text. */
const WRAP_BELOW = 0.58;

/**
 * Text on a stream graphic that is always shown in full. The graphics have
 * fixed sizes, but names don't, and fonts differ in width from phone to
 * phone: text that is wider than its place is made smaller (and broken over
 * two lines when it's very long) instead of being cut off with "…".
 *
 * Sizes are read with offsetWidth/clientWidth, which ignore the scaling of
 * the whole graphic, and only the inner element is changed.
 */
const Fit: React.FC<Props> = ({ as = "span", row = false, lines = 1, style, children, ...rest }) => {
  const outer = useRef<HTMLElement | null>(null);
  const inner = useRef<HTMLSpanElement | null>(null);

  const fit = useCallback(() => {
    const box = outer.current;
    const el = inner.current;
    if (!box || !el) return;
    Object.assign(el.style, { width: "max-content", whiteSpace: "nowrap", lineHeight: "", marginBottom: "", transform: "" });
    const css = window.getComputedStyle(box);
    const room = box.clientWidth - (parseFloat(css.paddingLeft) || 0) - (parseFloat(css.paddingRight) || 0);
    const natural = el.offsetWidth;
    if (room <= 0 || natural <= room) return;
    const lineHeight = el.offsetHeight;
    let scale = room / natural;
    if (!row && (lines > 1 || scale < WRAP_BELOW) && /\s/.test((el.textContent ?? "").trim())) {
      let width = Math.max(room, Math.ceil(natural * (lines > 1 ? 1.12 / lines : 0.56)));
      Object.assign(el.style, { width: `${width}px`, whiteSpace: "normal", lineHeight: "1.15" });
      // A place for one line takes two small ones, not three: where the words
      // don't break evenly, a little wider and smaller.
      const twoLines = 2.4 * 1.15 * (parseFloat(css.fontSize) || 16);
      for (let i = 0; lines === 1 && i < 6 && el.offsetHeight > twoLines; i += 1) {
        width = Math.ceil(width * 1.08);
        el.style.width = `${width}px`;
      }
      // One word alone can be wider than that.
      const widest = Math.max(width, el.scrollWidth);
      if (widest > width) el.style.width = `${widest}px`;
      const height = el.offsetHeight;
      const wrapped = Math.min(1, room / widest, (lineHeight * lines) / height);
      if (wrapped > scale) {
        const taken = Math.max(lineHeight, height * wrapped);
        el.style.marginBottom = `${taken - height}px`;
        // Made smaller for its height, it is narrower than its place: the rest goes where the alignment says.
        const spare = Math.max(room - Math.max(width, widest) * wrapped, 0);
        const left = css.textAlign === "center" ? spare / 2 : css.textAlign === "right" || css.textAlign === "end" ? spare : 0;
        el.style.transform = `translate(${left}px, ${(taken - height * wrapped) / 2}px) scale(${wrapped})`;
        return;
      }
      Object.assign(el.style, { width: "max-content", whiteSpace: "nowrap", lineHeight: "" });
    }
    scale = Math.floor(scale * 1000) / 1000;
    el.style.transform = `translateY(${(lineHeight * (1 - scale)) / 2}px) scale(${scale})`;
  }, [row, lines]);

  // After every render: the text may have changed.
  useLayoutEffect(fit);

  useEffect(() => {
    let live = true;
    // The web font can arrive after the first draw, and is wider.
    document.fonts?.ready?.then(() => live && fit());
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    if (outer.current) watch?.observe(outer.current);
    return () => {
      live = false;
      watch?.disconnect();
    };
  }, [fit]);

  const Tag = as as "div";
  return (
    <Tag {...rest} ref={outer as React.RefObject<HTMLDivElement>} style={{ display: "block", minWidth: 0, whiteSpace: "nowrap", ...style }}>
      <span ref={inner} style={{ display: row ? "inline-flex" : "inline-block", alignItems: row ? "center" : undefined, verticalAlign: "top", transformOrigin: "0 0" }}>
        {children}
      </span>
    </Tag>
  );
};

export default Fit;
