import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { CacheProvider } from "@emotion/react";
import AppWithRouter, { preloadRouteModule } from "./App";
import { savedPageStarts } from "./hooks/useHasAds";
import AuthService from "./services/AuthService";
import { createAppStyleCache } from "./utils/phoneText";
import { followScreenEdges } from "./utils/screenEdges";
import { startAppIntro } from "./utils/appIntro";

declare global {
  interface Window {
    __APP_SUPPRESS_INITIAL_ROUTE_FALLBACK__?: boolean;
  }
}

const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
const isAndroid = /Android/i.test(ua);
const isNativeWebView =
  /\bwv\b/.test(ua) ||
  /; wv\)/i.test(ua) ||
  ((window as any).Capacitor?.isNativePlatform?.() ?? false) ||
  window.location.protocol === "capacitor:";

if (isAndroid && isNativeWebView) {
  document.documentElement.setAttribute("data-native-android", "true");
  void followScreenEdges();
}

startAppIntro();

const rootElement = document.getElementById("root") as HTMLElement;

// Stream graphics are drawn for a fixed picture size: their text stays as it is.
if (/^\/(overlay|tv)\//.test(window.location.pathname)) {
  document.documentElement.setAttribute("data-fixed-text", "true");
}

const appContent = (
  <CacheProvider value={createAppStyleCache()}>
    <AppWithRouter />
  </CacheProvider>
);

const app =
  process.env.NODE_ENV === "development" ? (
    <React.StrictMode>{appContent}</React.StrictMode>
  ) : (
    appContent
  );

// The iOS app renders some screens differently from the website (see
// utils/platform.ts), so it must not hydrate the prerendered web markup:
// start from an empty root and render fresh. The splash screen covers this.
const isIosApp =
  ((window as any).Capacitor?.getPlatform?.() ?? "web") === "ios";
if (isIosApp) {
  rootElement.innerHTML = "";
}

const hasPrerenderedMarkup = rootElement.hasChildNodes();

if (process.env.NODE_ENV === "production" && hasPrerenderedMarkup) {
  window.__APP_SUPPRESS_INITIAL_ROUTE_FALLBACK__ = true;

  document
    .querySelectorAll(".MuiModal-root, .MuiPopover-root")
    .forEach((node) => node.parentElement?.removeChild(node));
}

const currentPath = window.location.pathname || "/";

/**
 * Pages whose first drawing can't be the saved one: the keypad (it starts with
 * what this phone knows), and these for someone signed in (saved signed out).
 * React would try, fail a few times and then draw them fresh. Draw them fresh
 * right away; the saved page stays in view until then.
 */
const drawFresh =
  hasPrerenderedMarkup &&
  (currentPath === "/create-game" ||
  (/^\/(my-teams|login|signup|auction)\/?$/.test(currentPath) && AuthService.isLoggedIn()));

if (hasPrerenderedMarkup && !drawFresh) savedPageStarts();

const mountApp = () => {
  if (hasPrerenderedMarkup && !drawFresh) {
    hydrateRoot(rootElement, app);
  } else if (drawFresh) {
    // In small steps, so a tap in between is answered; the saved page stays in
    // view until all of it is there.
    React.startTransition(() => createRoot(rootElement).render(app));
  } else {
    createRoot(rootElement).render(app);
  }
};

if (hasPrerenderedMarkup) {
  // The prerendered HTML is already visible to the user the instant the
  // browser parses it, well before this script runs — so waiting here for
  // the current route's JS chunk does NOT delay first paint. It does,
  // however, avoid a serious layout-shift bug: every route is wrapped in a
  // single `<Suspense>` around a `React.lazy()` component, and if that
  // chunk hasn't been fetched yet when `hydrateRoot` first tries to render
  // it, React discards the prerendered content for that boundary and mounts
  // the (empty/invisible) fallback while the chunk loads over the network,
  // then swaps the real content back in once it arrives. That collapse of
  // the whole page body followed by it popping back to full height is a
  // large, measurable Cumulative Layout Shift on every single page load.
  // Preloading (and awaiting) the chunk before calling hydrateRoot means
  // it's already cached by the time React renders it, so hydration
  // resolves on the first pass without ever discarding the prerendered DOM.
  preloadRouteModule(currentPath)
    .catch(() => {
      // Ignore preload failures — hydration will still fall back to
      // fetching the chunk itself if needed.
    })
    .finally(mountApp);
} else {
  // No prerendered markup to protect from a layout shift — mount right
  // away and let the lazy chunk load in the background as before.
  mountApp();
  void preloadRouteModule(currentPath).catch(() => {
    // Ignore preload failures.
  });
}
