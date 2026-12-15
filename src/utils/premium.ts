// Central list of features planned for the Premium plan.
//
// Billing isn't live yet, so every feature is unlocked for now. When the
// subscription ships, make `isPremiumFeatureUnlocked` check the user's
// entitlement and every gated screen picks it up automatically.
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

export const isPremiumFeatureUnlocked = (_feature: PremiumFeature): boolean => true;
