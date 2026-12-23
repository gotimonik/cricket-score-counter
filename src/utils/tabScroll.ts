/**
 * After a tab change on a phone: when the tabs are stuck under the top bar,
 * go back to where the new tab starts instead of somewhere in its middle.
 */
export const showTabStart = (tabs: HTMLElement | null) => {
  if (!tabs || typeof window === "undefined" || getComputedStyle(tabs).position !== "sticky") return;
  const stuckAt = parseFloat(getComputedStyle(tabs).top) || 0;
  const now = tabs.getBoundingClientRect().top;
  // Where the tabs are without sticking.
  tabs.style.position = "static";
  const natural = tabs.getBoundingClientRect().top;
  tabs.style.position = "";
  if (natural < now - 1) window.scrollBy({ top: natural - stuckAt, behavior: "instant" as ScrollBehavior });
};
