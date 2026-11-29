import React from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Tab state kept in the page URL (?tab=matches) instead of component state,
 * so going to another page and pressing Back returns to the same tab.
 *
 * Changing the tab replaces the current history entry rather than adding one,
 * so Back still leaves the page instead of stepping back through tabs. The
 * default tab is left out of the URL to keep links clean. Unknown values fall
 * back to the default.
 */
export default function useUrlTab<T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T,
): [T, (next: T) => void] {
  const [params, setParams] = useSearchParams();
  const raw = params.get(key);
  const value = raw && (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback;

  // React Router's setSearchParams changes identity whenever the URL does;
  // read it through a ref so this setter stays stable and effects that list
  // it as a dependency don't re-run on every tab change.
  const setParamsRef = React.useRef(setParams);
  setParamsRef.current = setParams;
  const setValue = React.useCallback(
    (next: T) => {
      setParamsRef.current(
        (prev) => {
          const updated = new URLSearchParams(prev);
          if (next === fallback) updated.delete(key);
          else updated.set(key, next);
          return updated;
        },
        { replace: true, preventScrollReset: true },
      );
    },
    [fallback, key],
  );

  return [value, setValue];
}

/** Whether the URL named a tab when the page first opened (e.g. after Back). */
export const useInitialUrlHas = (key: string) => {
  const [params] = useSearchParams();
  return React.useRef(params.has(key)).current;
};
