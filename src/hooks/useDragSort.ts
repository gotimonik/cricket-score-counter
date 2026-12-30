import React from "react";

/** Where a row lands: past every row whose middle its leading edge has crossed. */
export const dropIndex = (tops: readonly number[], heights: readonly number[], from: number, delta: number): number => {
  const top = tops[from] + delta;
  const bottom = top + heights[from];
  const mid = (i: number) => tops[i] + heights[i] / 2;
  let to = from;
  while (to + 1 < tops.length && bottom > mid(to + 1)) to += 1;
  if (to === from) while (to > 0 && top < mid(to - 1)) to -= 1;
  return to;
};

export const moveItem = <T,>(list: readonly T[], from: number, to: number): T[] => {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};

/** This close to the top or bottom of the screen the page scrolls along (headers and tab bars lie there). */
const EDGE = { top: 170, bottom: 130 };
const MAX_STEP = 14;

type Drag = { from: number; to: number; delta: number };

/**
 * Reorder a list by dragging a handle, with a mouse, pen or finger, and with
 * the arrow keys. The rows are the children of `listRef` with `data-sort-item`.
 */
export const useDragSort = ({ disabled = false, onMove }: { disabled?: boolean; onMove: (from: number, to: number) => void }) => {
  const listRef = React.useRef<HTMLDivElement>(null);
  const [drag, setDrag] = React.useState<Drag | null>(null);
  const live = React.useRef<{ from: number; to: number; pointer: number; startAt: number; y: number; tops: number[]; heights: number[]; gap: number; frame: number } | null>(null);

  const update = () => {
    const d = live.current;
    const list = listRef.current;
    if (!d || !list) return;
    // Measured from the list itself, so scrolling counts as moving too.
    const last = d.tops.length - 1;
    const delta = Math.min(Math.max(d.y - list.getBoundingClientRect().top - d.startAt, d.tops[0] - d.tops[d.from]), d.tops[last] + d.heights[last] - d.tops[d.from] - d.heights[d.from]);
    d.to = dropIndex(d.tops, d.heights, d.from, delta);
    setDrag({ from: d.from, to: d.to, delta });
  };
  const stop = (drop: boolean) => {
    const d = live.current;
    live.current = null;
    setDrag(null);
    if (!d) return;
    window.cancelAnimationFrame(d.frame);
    if (drop && d.to !== d.from) onMove(d.from, d.to);
  };
  const stopRef = React.useRef(stop);
  stopRef.current = stop;
  const dragging = Boolean(drag);
  React.useEffect(() => {
    if (!dragging) return undefined;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && stopRef.current(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dragging]);
  React.useEffect(() => () => window.cancelAnimationFrame(live.current?.frame ?? 0), []);

  const scrollAlong = () => {
    const d = live.current;
    if (!d) return;
    const above = EDGE.top - d.y;
    const below = d.y - (window.innerHeight - EDGE.bottom);
    const step = above > 0 ? -Math.min(MAX_STEP, above / 6) : below > 0 ? Math.min(MAX_STEP, below / 6) : 0;
    if (step) {
      window.scrollBy(0, step);
      update();
    }
    d.frame = window.requestAnimationFrame(scrollAlong);
  };

  const handleProps = (index: number, count: number) => ({
    // The page's own swipe between tabs keeps off.
    "data-no-swipe": "",
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      const list = listRef.current;
      if (disabled || e.button !== 0 || live.current || !list) return;
      const top = list.getBoundingClientRect().top;
      const boxes = Array.from(list.querySelectorAll<HTMLElement>("[data-sort-item]")).map((el) => el.getBoundingClientRect());
      if (!boxes[index]) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      live.current = {
        from: index,
        to: index,
        pointer: e.pointerId,
        startAt: e.clientY - top,
        y: e.clientY,
        tops: boxes.map((b) => b.top - top),
        heights: boxes.map((b) => b.height),
        gap: boxes.length > 1 ? boxes[1].top - boxes[0].bottom : 0,
        frame: 0,
      };
      setDrag({ from: index, to: index, delta: 0 });
      live.current.frame = window.requestAnimationFrame(scrollAlong);
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (live.current?.pointer !== e.pointerId) return;
      live.current.y = e.clientY;
      update();
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => live.current?.pointer === e.pointerId && stop(true),
    onPointerCancel: () => stop(false),
    onKeyDown: (e: React.KeyboardEvent) => {
      const to = index + (e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0);
      if (disabled || live.current || to === index) return;
      e.preventDefault();
      if (to >= 0 && to < count) onMove(index, to);
    },
  });

  const itemStyle = (index: number): React.CSSProperties => {
    if (!drag) return {};
    if (index === drag.from) return { transform: `translateY(${drag.delta}px) scale(1.015)`, zIndex: 2, position: "relative", boxShadow: "0 14px 34px rgba(6,24,18,0.28)", cursor: "grabbing" };
    const d = live.current;
    const room = d ? d.heights[drag.from] + d.gap : 0;
    const shift = index > drag.from && index <= drag.to ? -room : index < drag.from && index >= drag.to ? room : 0;
    return { transform: shift ? `translateY(${shift}px)` : "none", transition: "transform 160ms ease" };
  };

  return { listRef, dragging, dragFrom: drag?.from ?? -1, dragTo: drag?.to ?? -1, handleProps, itemStyle };
};
