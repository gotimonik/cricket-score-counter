import React from "react";

const DURATION = 1800;

const canCount = () =>
  typeof window !== "undefined" &&
  "IntersectionObserver" in window &&
  !window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

/**
 * A number that counts up from 0 the first time it is on the screen, fast at
 * first and slowly at the end. People who asked for less movement see it at once.
 */
const CountUp: React.FC<{ value: number }> = ({ value }) => {
  const [shown, setShown] = React.useState(() => (canCount() ? 0 : value));
  const box = React.useRef<HTMLSpanElement>(null);
  const current = React.useRef(shown);

  React.useEffect(() => {
    const show = (n: number) => {
      current.current = n;
      setShown(n);
    };
    const from = current.current;
    if (from === value) return undefined;
    if (!box.current || !canCount()) {
      show(value);
      return undefined;
    }
    let frame = 0;
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      seen.disconnect();
      let start = 0;
      const step = (now: number) => {
        start = start || now;
        const part = Math.min((now - start) / DURATION, 1);
        show(Math.round(from + (value - from) * (1 - (1 - part) ** 4)));
        if (part < 1) frame = window.requestAnimationFrame(step);
      };
      frame = window.requestAnimationFrame(step);
    }, { threshold: 0.5 });
    seen.observe(box.current);
    return () => {
      seen.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [value]);

  return <span ref={box}>{shown.toLocaleString()}</span>;
};

export default CountUp;
