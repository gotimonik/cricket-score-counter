import {
  AdMob,
  BannerAdPosition,
  BannerAdPluginEvents,
  BannerAdSize,
  InterstitialAdPluginEvents,
  RewardAdPluginEvents,
  MaxAdContentRating,
  AdmobConsentStatus,
  type AdMobError,
} from "@capacitor-community/admob";
import { Capacitor } from "@capacitor/core";
import {
  ADMOB_BANNER_AD_ID,
  ADMOB_INTERSTITIAL_AD_ID,
  ADMOB_REWARDED_AD_ID,
  ADMOB_UNLOCK_AD_ID,
} from "../utils/constant";
import { hasAds } from "../utils/adRules";
import { introPlaying } from "../utils/introPlaying";
import { isRatingPending } from "../utils/askForRating";
import { refreshScreenEdges } from "../utils/screenEdges";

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
      // Nothing of Google's over the opening animation.
      const intro = introPlaying();
      if (intro) await intro;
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

/** On window, when someone has closed a full-screen ad. */
export const INTERSTITIAL_CLOSED = "app:interstitial-closed";

const addInterstitialListeners = async () => {
  if (interstitialListenersAdded) return;
  interstitialListenersAdded = true;
  const next = () => {
    interstitialState = "idle";
    void preloadInterstitial();
  };
  // Load the next one once this one is closed (or couldn't be shown).
  await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
    next();
    window.dispatchEvent(new Event(INTERSTITIAL_CLOSED));
  });
  await AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, next);
};

// ---- Banner ------------------------------------------------------------
// There is one banner in the app, so what is known about it lives here and
// not in a component: a page that starts later must still be able to remove
// a banner an earlier page put up. (TV view couldn't, and the ad stayed on
// top of the score.)
let bannerWanted = false;
let bannerRequested = false;
let bannerFailures = 0;
let bannerRetryTimer: ReturnType<typeof setTimeout> | null = null;
let bannerQueue: Promise<void> = Promise.resolve();
const BANNER_RETRY_MS = 30_000;
const BANNER_RETRY_MAX_MS = 5 * 60_000;

const updateBanner = (): Promise<void> => {
  bannerQueue = bannerQueue
    .then(async () => {
      if (!bannerWanted) {
        setBannerHeightVar(0);
        if (!bannerRequested) return;
        bannerRequested = false;
        await AdMob.removeBanner();
        return;
      }
      if (bannerRequested || !ADMOB_BANNER_AD_ID) return;
      await initializeAds();
      // Asked again after each wait: people move on while this runs.
      if (!(await ensureConsent()) || !bannerWanted) return;
      bannerRequested = true;
      await AdMob.showBanner({
        adId: ADMOB_BANNER_AD_ID,
        // Adaptive: full screen width with a height Google picks for
        // the device. Earns more than the fixed 320x50 BANNER, which
        // left empty space on either side on most phones.
        adSize: BannerAdSize.ADAPTIVE_BANNER,
        position: BannerAdPosition.BOTTOM_CENTER,
      });
    })
    .catch((error) => {
      console.error("Banner error", error);
      retryBannerLater();
    });
  return bannerQueue;
};

/** The apps take a banner away when it can't load or refresh; without this it never came back. */
const retryBannerLater = () => {
  bannerRequested = false;
  if (bannerRetryTimer || !bannerWanted) return;
  const wait = Math.min(BANNER_RETRY_MS * 2 ** bannerFailures, BANNER_RETRY_MAX_MS);
  bannerFailures += 1;
  bannerRetryTimer = setTimeout(() => {
    bannerRetryTimer = null;
    void updateBanner();
  }, wait);
};

/** Whether the page now on screen has the banner. */
export const setBannerWanted = (wanted: boolean): void => {
  if (!Capacitor.isNativePlatform()) return;
  bannerWanted = wanted;
  if (!wanted && bannerRetryTimer) {
    clearTimeout(bannerRetryTimer);
    bannerRetryTimer = null;
  }
  // No waiting for the queue: the page may use the whole screen at once.
  if (!wanted) setBannerHeightVar(0);
  void updateBanner();
};

const addBannerListeners = async () => {
  await AdMob.addListener(BannerAdPluginEvents.Loaded, () => {
    bannerFailures = 0;
    refreshScreenEdges();
    // On iPhone a banner that was still loading appears after it was removed.
    if (!bannerWanted) {
      bannerRequested = true;
      void updateBanner();
    }
  });
  await AdMob.addListener(BannerAdPluginEvents.FailedToLoad, (error: AdMobError) => {
    console.log("Banner failed", JSON.stringify(error));
    setBannerHeightVar(0);
    retryBannerLater();
  });
  await AdMob.addListener(BannerAdPluginEvents.SizeChanged, (size) => {
    setBannerHeightVar(bannerWanted ? size?.height ?? 0 : 0);
  });
  // Turned sideways the banner has another width: ask for one that fits.
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    window.matchMedia("(orientation: portrait)").addEventListener?.("change", () => {
      bannerQueue = bannerQueue
        .then(async () => {
          if (!bannerRequested) return;
          bannerRequested = false;
          setBannerHeightVar(0);
          await AdMob.removeBanner();
        })
        .catch(() => undefined);
      void updateBanner();
    });
  }
};

let initializing: Promise<void> | null = null;
const initializeAds = (): Promise<void> => {
  if (!initializing) {
    initializing = (async () => {
      // Cap ad content to general audiences so mediated/programmatic
      // inventory (e.g. dating or other mature-audience ads) is excluded.
      // Without this, AdMob defaults to serving the full content range,
      // which is what triggered the Play Store "Ad Content" rejection.
      await AdMob.initialize({
        maxAdContentRating: MaxAdContentRating.General,
        tagForChildDirectedTreatment: false,
        tagForUnderAgeOfConsent: false,
      });
      await addBannerListeners();
      // No ads (and no ad preloading) until the user has been asked.
      if (!(await ensureConsent())) return;
      if (ADMOB_INTERSTITIAL_AD_ID) {
        await addInterstitialListeners();
        void preloadInterstitial();
      }
    })().catch((error) => {
      initializing = null;
      console.error("AdMob initialization failed", error);
      throw error;
    });
  }
  return initializing;
};

const showInterstitial = async (): Promise<void> => {
  if (!Capacitor.isNativePlatform() || !hasAds(window.location.pathname)) return;
  // Google's rating pop-up is about to come: one thing at a time.
  if (isRatingPending()) return;

  const now = Date.now();
  if (now - lastInterstitialShownAt < MIN_INTERSTITIAL_INTERVAL_MS) {
    return;
  }

  // No interstitial unit configured for this platform: show nothing.
  if (!ADMOB_INTERSTITIAL_AD_ID) return;

  try {
    await initializeAds();
  } catch {
    return;
  }
  if (!(await ensureConsent())) return;

  // Nothing loaded yet (or it's too old): skip this moment, load the next.
  if (interstitialState === "ready" && now - interstitialLoadedAt > INTERSTITIAL_MAX_AGE_MS) {
    interstitialState = "idle";
  }
  if (interstitialState !== "ready") {
    void preloadInterstitial();
    return;
  }

  // Moved on to scoring or a live match while waiting above.
  if (!hasAds(window.location.pathname)) return;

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

// ---- Rewarded video ----------------------------------------------------
export const canEarnAdFree = (): boolean => Capacitor.isNativePlatform() && Boolean(ADMOB_REWARDED_AD_ID);
export const canUnlockWithVideo = (): boolean => Capacitor.isNativePlatform() && Boolean(ADMOB_UNLOCK_AD_ID);

/** On a bad connection: don't keep someone waiting for a video longer than this. */
const VIDEO_WAIT_MS = 20_000;

/**
 * Loads and shows one video, only when someone asked for it. `onReward` runs
 * when it was watched to the end.
 */
export const watchVideo = async (onReward: () => void, adId = ADMOB_REWARDED_AD_ID): Promise<"rewarded" | "closed" | "none"> => {
  if (!Capacitor.isNativePlatform() || !adId) return "none";
  let tooLong: ReturnType<typeof setTimeout> | undefined;
  const listeners: Array<{ remove: () => Promise<void> }> = [];
  try {
    await initializeAds();
    if (!(await ensureConsent())) return "none";
    let rewarded = false;
    let over: (result: "rewarded" | "closed" | "none") => void = () => undefined;
    const end = new Promise<"rewarded" | "closed" | "none">((resolve) => {
      over = resolve;
    });
    listeners.push(
      await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
        if (!rewarded) onReward();
        rewarded = true;
      }),
      await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => over(rewarded ? "rewarded" : "closed")),
      await AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => over("none")),
    );
    await Promise.race([
      AdMob.prepareRewardVideoAd({ adId }),
      new Promise((_, reject) => {
        tooLong = setTimeout(() => reject(new Error("The video took too long to load")), VIDEO_WAIT_MS);
      }),
    ]);
    // Answers with the reward, or never when the video is closed early.
    AdMob.showRewardVideoAd().catch(() => over("none"));
    return await end;
  } catch (error) {
    console.log("Rewarded video not shown", error);
    return "none";
  } finally {
    clearTimeout(tooLong);
    listeners.forEach((listener) => void listener.remove());
  }
};

export const useAdMob = () => ({ showInterstitial });
