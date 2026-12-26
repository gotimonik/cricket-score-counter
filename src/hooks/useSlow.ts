import React from "react";

/** True once `busy` has lasted a moment: a quick answer doesn't make the page flicker. */
const useSlow = (busy: boolean, ms = 120): boolean => {
  const [slow, setSlow] = React.useState(false);
  React.useEffect(() => {
    if (!busy) {
      setSlow(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setSlow(true), ms);
    return () => window.clearTimeout(timer);
  }, [busy, ms]);
  return busy && slow;
};

export default useSlow;
