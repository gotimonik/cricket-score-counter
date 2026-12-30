import { act } from "@testing-library/react";

// The plugin as its native code behaves: showing resolves before the ad is there.
const mockOn: Record<string, (data?: unknown) => void> = {};
const mockAds = {
  initialize: () => Promise.resolve(),
  addListener: (name: string, cb: () => void) => {
    mockOn[name] = cb;
    return Promise.resolve({ remove: () => undefined });
  },
  requestConsentInfo: () => Promise.resolve({ status: "OBTAINED", canRequestAds: true }),
  showBanner: jest.fn(),
  removeBanner: jest.fn(),
  prepareRewardVideoAd: jest.fn(),
  showRewardVideoAd: jest.fn(),
};
jest.mock("@capacitor-community/admob", () => ({
  AdMob: mockAds,
  BannerAdPosition: {},
  BannerAdSize: {},
  BannerAdPluginEvents: { Loaded: "loaded", FailedToLoad: "failed", SizeChanged: "size" },
  InterstitialAdPluginEvents: {},
  RewardAdPluginEvents: { Rewarded: "rewarded", Dismissed: "dismissed", FailedToShow: "notshown" },
  MaxAdContentRating: {},
  AdmobConsentStatus: { REQUIRED: "REQUIRED" },
}));
jest.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => true, getPlatform: () => "ios" }, registerPlugin: () => ({}) }));
jest.mock("../../utils/constant", () => ({ ADMOB_BANNER_AD_ID: "b", ADMOB_INTERSTITIAL_AD_ID: undefined, ADMOB_REWARDED_AD_ID: "r", ADMOB_UNLOCK_AD_ID: "u" }));

const settle = () => act(async () => { for (let i = 0; i < 20; i += 1) await Promise.resolve(); });
const height = () => document.documentElement.style.getPropertyValue("--app-ad-banner-height");

test("one banner for the whole app: taken away, also when it arrives late, and asked for again after a failure", async () => {
  jest.useFakeTimers();
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { setBannerWanted } = require("../useAdMob") as typeof import("../useAdMob");
  setBannerWanted(true);
  await settle();
  expect(mockAds.showBanner).toHaveBeenCalledTimes(1);
  mockOn.size({ height: 56 });
  mockOn.loaded();
  expect(height()).toBe("56px");

  setBannerWanted(false);
  expect(height()).toBe("0px");
  await settle();
  expect(mockAds.removeBanner).toHaveBeenCalledTimes(1);
  // iPhone: it was still loading and appears now.
  mockOn.size({ height: 56 });
  mockOn.loaded();
  await settle();
  expect(mockAds.removeBanner).toHaveBeenCalledTimes(2);
  expect(height()).toBe("0px");

  setBannerWanted(true);
  await settle();
  expect(mockAds.showBanner).toHaveBeenCalledTimes(2);
  mockOn.failed({ code: 0 });
  await settle();
  expect(mockAds.showBanner).toHaveBeenCalledTimes(2);
  act(() => { jest.advanceTimersByTime(30_000); });
  await settle();
  expect(mockAds.showBanner).toHaveBeenCalledTimes(3);
  jest.useRealTimers();
});

test("no ads for 24 hours: only for a video watched to the end", async () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { watchVideo } = require("../useAdMob") as typeof import("../useAdMob");
  const reward = jest.fn();
  mockAds.prepareRewardVideoAd.mockResolvedValue({});
  mockAds.showRewardVideoAd.mockReturnValue(new Promise(() => undefined));
  let result = watchVideo(reward);
  await settle();
  mockOn.dismissed();
  expect(await result).toBe("closed");
  expect(reward).not.toHaveBeenCalled();

  result = watchVideo(reward);
  await settle();
  mockOn.rewarded({ amount: 1 });
  mockOn.dismissed();
  expect(await result).toBe("rewarded");
  expect(reward).toHaveBeenCalledTimes(1);
  expect(mockAds.prepareRewardVideoAd).toHaveBeenLastCalledWith({ adId: "r" });

  // A video that never loads doesn't keep anyone waiting.
  jest.useFakeTimers();
  mockAds.prepareRewardVideoAd.mockReturnValue(new Promise(() => undefined));
  result = watchVideo(reward, "u");
  await settle();
  expect(mockAds.prepareRewardVideoAd).toHaveBeenLastCalledWith({ adId: "u" });
  act(() => { jest.advanceTimersByTime(20_000); });
  expect(await result).toBe("none");
  jest.useRealTimers();

  mockAds.prepareRewardVideoAd.mockRejectedValue(new Error("no fill"));
  expect(await watchVideo(reward)).toBe("none");
});
