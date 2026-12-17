import { useCallback, useEffect, useRef } from "react";
import {
  AdMob,
  BannerAdPosition,
  BannerAdPluginEvents,
  BannerAdSize,
  InterstitialAdPluginEvents,
  MaxAdContentRating,
  AdmobConsentStatus,
  type AdMobError,
} from "@capacitor-community/admob";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import {
  ADMOB_BANNER_AD_ID,
  ADMOB_INTERSTITIAL_AD_ID,
} from "../utils/constant";

// Play Store's Families ad-format review flagged this app for "ad walls" /
// interstitials that "interfere with normal app use" -- every one of
// TournamentManager, MatchHistoryPage, TeamLibraryManager, and JoinGame
// fires its own interstitial on mount with no awareness of any other
// interstitial that may have just shown, so quickly navigating between
// those pages (exactly what an automated policy reviewer does) could stack
// full-screen interstitials back to back. This module-level (shared across
// every useAdMob() instance, since the module itself is a singleton)
// cooldown makes "was one shown recently?" a real, app-wide question
// instead of each page only ever knowing about itself.
const MIN_INTERSTITIAL_INTERVAL_MS = 90_000;

// Publishes the native banner's current height as a CSS variable so any
// fixed/sticky bottom UI (e.g. the App Preferences save bar) can sit above
// it instead of being covered by it. 0px whenever no banner is on screen.
const setBannerHeightVar = (height: number) => {
  if (typeof document === "undefined") return;
  document.documentElement.style.setProperty(
    "--app-ad-banner-height",
    `${Math.max(0, Math.round(height || 0))}px`,
  );
};
let lastInterstitialShownAt = 0;

// ---- User consent (Google UMP) -----------------------------------------
// The consent messages are set up in AdMob > Privacy & messaging (European
// regulations + US states). On every launch we ask Google whether this user
// needs to answer one, show it if so, and only then request ads. Until the
// user has answered (or if they can't be asked), no ads are requested.
let consentFlow: Promise<boolean> | null = null;
let privacyOptionsRequired = false;
const privacyListeners = new Set<(required: boolean) => void>();

const setPrivacyOptionsRequired = (required: boolean) => {
  privacyOptionsRequired = required;
  privacyListeners.forEach((listener) => listener(required));
};

/** Asks for consent once per launch; true when ads may be requested. */
const ensureConsent = (): Promise<boolean> => {
  if (!consentFlow) {
    consentFlow = (async () => {
      try {
        let info = await AdMob.requestConsentInfo();
        if (info.status === AdmobConsentStatus.REQUIRED && info.isConsentFormAvailable) {
          info = await AdMob.showConsentForm();
        }
        setPrivacyOptionsRequired(
          // String, not the enum: this plugin version doesn't export it.
          String(info.privacyOptionsRequirementStatus) === "REQUIRED",
        );
        return info.canRequestAds;
      } catch (error) {
        // Offline or the form failed to load: Google may still allow ads
        // based on an earlier answer; it decides that from canRequestAds.
        console.log("Consent check failed", error);
        try {
          const info = await AdMob.requestConsentInfo();
          return info.canRequestAds;
        } catch {
          return false;
        }
      }
    })();
  }
  return consentFlow;
};

/** Whether the "Privacy settings" option must be offered (EU/UK users). */
export const isPrivacyOptionsRequired = () => privacyOptionsRequired;

export const subscribePrivacyOptionsRequired = (listener: (required: boolean) => void) => {
  privacyListeners.add(listener);
  return () => {
    privacyListeners.delete(listener);
  };
};

/** Re-opens the consent choices so the user can change them. */
export const showPrivacyOptions = async (): Promise<void> => {
  if (!Capacitor.isNativePlatform()) return;
  await ensureConsent();
  await AdMob.showPrivacyOptionsForm();
};

// ---- Interstitial preloading ------------------------------------------
// It used to be requested at the moment it should show (prepare, then show),
// so it appeared seconds late -- or not at all when the ad was slow --
// which wasted most opportunities and could pop up mid-tap. Now one is
// loaded ahead of time and shown instantly; if none is ready, that moment
// is skipped and the next one is loaded in the background.
type InterstitialState = "idle" | "loading" | "ready";
let interstitialState: InterstitialState = "idle";
let interstitialLoadedAt = 0;
let interstitialListenersAdded = false;
let interstitialRetryTimer: ReturnType<typeof setTimeout> | null = null;
// Google: a loaded interstitial expires after an hour. Reload before that.
const INTERSTITIAL_MAX_AGE_MS = 50 * 60 * 1000;
const INTERSTITIAL_RETRY_MS = 60_000;

const preloadInterstitial = async (): Promise<void> => {
  if (!ADMOB_INTERSTITIAL_AD_ID || interstitialState !== "idle") return;
  interstitialState = "loading";
  try {
    await AdMob.prepareInterstitial({ adId: ADMOB_INTERSTITIAL_AD_ID });
    interstitialState = "ready";
    interstitialLoadedAt = Date.now();
  } catch (error) {
    interstitialState = "idle";
    // No fill / offline: try again later, never in a tight loop.
    if (!interstitialRetryTimer) {
      interstitialRetryTimer = setTimeout(() => {
        interstitialRetryTimer = null;
        void preloadInterstitial();
      }, INTERSTITIAL_RETRY_MS);
    }
    console.log("Interstitial not loaded", error);
  }
};

const addInterstitialListeners = async () => {
  if (interstitialListenersAdded) return;
  interstitialListenersAdded = true;
  const next = () => {
    interstitialState = "idle";
    void preloadInterstitial();
  };
  // Load the next one once this one is closed (or couldn't be shown).
  await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, next);
  await AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, next);
};

export const useAdMob = () => {
  const initialized = useRef(false);
  const listenersRegistered = useRef(false);
  const bannerLoadedListener = useRef<PluginListenerHandle | null>(null);
  const bannerFailedListener = useRef<PluginListenerHandle | null>(null);
  const bannerSizeListener = useRef<PluginListenerHandle | null>(null);

  const isNative = Capacitor.isNativePlatform();

  const initialize = useCallback(async () => {
    if (!isNative || initialized.current) return;

    try {
      // Cap ad content to general audiences so mediated/programmatic
      // inventory (e.g. dating or other mature-audience ads) is excluded.
      // Without this, AdMob defaults to serving the full content range,
      // which is what triggered the Play Store "Ad Content" rejection.
      await AdMob.initialize({
        maxAdContentRating: MaxAdContentRating.General,
        tagForChildDirectedTreatment: false,
        tagForUnderAgeOfConsent: false,
      });

      if (!listenersRegistered.current) {
        bannerLoadedListener.current = await AdMob.addListener(
          BannerAdPluginEvents.Loaded,
          () => {
            console.log("Banner loaded");
          },
        );

        bannerFailedListener.current = await AdMob.addListener(
          BannerAdPluginEvents.FailedToLoad,
          (error: AdMobError) => {
            console.log("Banner failed", JSON.stringify(error));
            setBannerHeightVar(0);
          },
        );

        bannerSizeListener.current = await AdMob.addListener(
          BannerAdPluginEvents.SizeChanged,
          (size) => {
            setBannerHeightVar(size?.height ?? 0);
          },
        );

        listenersRegistered.current = true;
      }

      initialized.current = true;
      // No ads (and no ad preloading) until the user has been asked.
      if (!(await ensureConsent())) return;
      if (ADMOB_INTERSTITIAL_AD_ID) {
        await addInterstitialListeners();
        void preloadInterstitial();
      }
    } catch (error) {
      console.error("AdMob initialization failed", error);
    }
  }, [isNative]);

  useEffect(() => {
    return () => {
      clearHideTimer();

      if (!isNative || !listenersRegistered.current) return;

      void bannerLoadedListener.current?.remove();
      void bannerFailedListener.current?.remove();
      void bannerSizeListener.current?.remove();

      bannerLoadedListener.current = null;
      bannerFailedListener.current = null;
      bannerSizeListener.current = null;

      listenersRegistered.current = false;
    };
  }, [isNative]);

  const bannerVisible = useRef(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bannerOperation = useRef(Promise.resolve());

  const runBannerOperation = async (operation: () => Promise<void>) => {
    bannerOperation.current = bannerOperation.current
      .then(operation)
      .catch((err) => console.error("Banner operation error", err));

    return bannerOperation.current;
  };

  const clearHideTimer = () => {
    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  };

  const hideBanner = useCallback(async () => {
    if (!isNative) return;

    clearHideTimer();

    await runBannerOperation(async () => {
      if (!bannerVisible.current) return;

      try {
        await AdMob.hideBanner();
        bannerVisible.current = false;
        setBannerHeightVar(0);
      } catch (error) {
        console.error("Hide banner error", error);
      }
    });
  }, [isNative]);

  const removeBanner = useCallback(async () => {
    if (!isNative) return;

    clearHideTimer();

    await runBannerOperation(async () => {
      if (!bannerVisible.current) return;

      try {
        await AdMob.removeBanner();
      } catch (error) {
        console.error("Remove banner error", error);
      } finally {
        bannerVisible.current = false;
        setBannerHeightVar(0);
      }
    });
  }, [isNative]);

  const showBanner = useCallback(
    async (durationMs = 60000) => {
      if (!isNative) return;

      clearHideTimer();

      await runBannerOperation(async () => {
        try {
          await initialize();
          if (!(await ensureConsent())) return;

          // Already showing
          if (bannerVisible.current) {
            return;
          }

          if (!ADMOB_BANNER_AD_ID) {
            return;
          }

          await AdMob.showBanner({
            adId: ADMOB_BANNER_AD_ID,
            // Adaptive: full screen width with a height Google picks for
            // the device. Earns more than the fixed 320x50 BANNER, which
            // left empty space on either side on most phones.
            adSize: BannerAdSize.ADAPTIVE_BANNER,
            position: BannerAdPosition.BOTTOM_CENTER,
          });

          bannerVisible.current = true;

          if (durationMs > 0) {
            hideTimer.current = setTimeout(() => {
              void hideBanner();
            }, durationMs);
          }
        } catch (error) {
          console.error("Banner error", error);
        }
      });
    },
    [initialize, hideBanner, isNative],
  );

  const showInterstitial = async () => {
    if (!isNative) return;

    const now = Date.now();
    if (now - lastInterstitialShownAt < MIN_INTERSTITIAL_INTERVAL_MS) {
      return;
    }

    // No interstitial unit configured for this platform: show nothing.
    if (!ADMOB_INTERSTITIAL_AD_ID) return;

    await initialize();
    if (!(await ensureConsent())) return;

    // Nothing loaded yet (or it's too old): skip this moment, load the next.
    if (interstitialState === "ready" && now - interstitialLoadedAt > INTERSTITIAL_MAX_AGE_MS) {
      interstitialState = "idle";
    }
    if (interstitialState !== "ready") {
      void preloadInterstitial();
      return;
    }

    try {
      interstitialState = "loading"; // the Dismissed listener loads the next one
      await AdMob.showInterstitial();
      // Only start the cooldown once an interstitial has actually shown.
      lastInterstitialShownAt = now;
    } catch (error) {
      interstitialState = "idle";
      void preloadInterstitial();
      console.error("Interstitial error", error);
    }
  };

  return {
    initialize,
    showBanner,
    hideBanner,
    removeBanner,
    showInterstitial,
  };
};
