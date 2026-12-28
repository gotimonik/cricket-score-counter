import React from "react";

/** The value once it has stopped changing for a moment (typing). */
const useDebounced = <T,>(value: T, ms = 350): T => {
  const [settled, setSettled] = React.useState(value);
  React.useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return settled;
};

export default useDebounced;
