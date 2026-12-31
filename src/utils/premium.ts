import AuthService from "../services/AuthService";

/*
 * Premium accounts, and the central list of features planned for them.
 *
 * The server says what an account is (backend utils/userType.ts): `userType`
 * and `premiumUntil` on the signed-in user. Premium has no ads today
 * (utils/adFree.ts). Billing isn't live yet, so the features below are open
 * for everyone; when the subscription ships, turn PREMIUM_STARTED on and
 * every gated screen picks it up.
 */
const PREMIUM_STARTED = false;

/** Signed in with a premium account that isn't over. */
export const isPremiumUser = (): boolean => {
  if (!AuthService.isLoggedIn()) return false;
  const user = AuthService.getUser();
  return user?.userType === "premium" && (!user.premiumUntil || Date.parse(user.premiumUntil) > Date.now());
};

export type PremiumFeature =
  | "playerCareerProfile"
  | "playerCharts"
  | "tournamentRecords"
  | "tournamentAdvancedStats"
  | "playerWagonWheel"
  | "playerProInsights"
  | "appThemes";

export const PREMIUM_FEATURES: Record<PremiumFeature, string> = {
  playerCareerProfile: "Career profile across all tournaments and matches",
  playerCharts: "Form and performance charts",
  tournamentRecords: "Tournament records: best innings, bowling and partnerships",
  tournamentAdvancedStats: "Averages, strike rates, economy and milestones",
  playerWagonWheel: "Career wagon wheel with runs by fielding zone",
  appThemes: "App themes: pick the colours of the app",
  playerProInsights: "Pro insights: phases, chasing vs batting first, matchups, form, strengths and weaknesses",
};

export const isPremiumFeatureUnlocked = (_feature: PremiumFeature): boolean => !PREMIUM_STARTED || isPremiumUser();
