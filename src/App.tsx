import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";
import { Box, CssBaseline, ThemeProvider } from "@mui/material";
import React, { Suspense } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import AdBannerController from "./components/AdBannerController";
import AdFreePageGate from "./components/AdFreePageGate";
import WebSideRailAds from "./components/WebSideRailAds";
import { useAdSenseAnchorInset } from "./hooks/useAdSenseAnchorInset";
import { useAdFreeRouteGuard } from "./hooks/useAdFreeRouteGuard";
import { useKeepAdIntentsOutOfControls } from "./hooks/useKeepAdIntentsOutOfControls";
import AppLoader from "./components/AppLoader";
import AppUpdatePrompt from "./components/AppUpdatePrompt";
import DeepLinkHandler from "./components/DeepLinkHandler";
import PushHandler from "./components/follow/PushHandler";
import PushWelcome from "./components/follow/PushWelcome";
import FirstVisitModal from "./components/FirstVisitModal";
import BottomTabBar from "./components/BottomTabBar";
import Footer from "./components/Footer";
import { savedPageIsReady, useHasAds } from "./hooks/useHasAds";
import AuthService from "./services/AuthService";
import { hasAds, isAuctionRoom } from "./utils/adRules";
import AdFreeDialog from "./components/AdFreeDialog";
import VideoPassDialog from "./components/VideoPassDialog";
import PageBottomAd from "./components/PageBottomAd";
import GetAppRedirect from "./components/GetAppRedirect";
import ScrollToTop from "./components/ScrollToTop";
import "./css/global.css";
import { useAppAnalyticsTracking } from "./hooks/useAppAnalyticsTracking";
import { useGAClickTracking } from "./hooks/useGAClickTracking";
import { useGAPageTracking } from "./hooks/useGAPageTracking";
import "./i18n"; // Initialize i18n
import { theme } from "./theme";
import {
  applyAppPreferences,
  getStoredAppPreferences,
} from "./utils/appPreferences";
import { fetchPage, loadPagesQuietly, page } from "./utils/pageLoading";
import { IS_IOS_APP } from "./utils/platform";
import { isTextField } from "./utils/textField";

const loadHome = () => import("./components/Home");
const loadCricketScorer = () => import("./components/CricketScorer");
const loadJoinGame = () => import("./components/JoinGame");
const loadViewCricketScorer = () => import("./components/ViewCricketScorer");
const loadViewSavedMatch = () => import("./components/ViewSavedMatch");
const loadPrivacyPolicy = () => import("./components/PrivacyPolicy");
const loadDisclaimer = () => import("./components/Disclaimer");
const loadHowItWorks = () => import("./components/HowItWorks");
const loadAbout = () => import("./components/About");
const loadDownloadAppPage = () => import("./components/DownloadAppPage");
const loadAppPreferencesPage = () => import("./components/AppPreferencesPage");
const loadMatchHistoryPage = () => import("./components/MatchHistoryPage");
const loadTournamentManager = () => import("./components/TournamentManager");
const loadTournamentDetail = () => import("./components/TournamentDetail");
const loadTeamLibraryManager = () => import("./components/TeamLibraryManager");
const loadPlayerProfilePage = () => import("./components/PlayerProfilePage");
const loadMePage = () => import("./components/MePage");
const loadPublicPlayerPage = () => import("./components/PublicPlayerPage");
const loadExplorePage = () => import("./components/ExplorePage");
const loadPublicTournamentPage = () => import("./components/PublicTournamentPage");
const loadSiteMapPage = () => import("./components/SiteMapPage");
const loadSupportPage = () => import("./components/SupportPage");
const loadCricketScoringGuide = () =>
  import("./components/CricketScoringGuide");
const loadFaqPage = () => import("./components/FaqPage");
const loadContactPage = () => import("./components/ContactPage");
const loadTermsOfUse = () => import("./components/TermsOfUse");
const loadPremiumInfoPage = () => import("./components/PremiumInfoPage");
const loadSpeedGunPage = () => import("./components/speed/SpeedGunPage");
const loadStreamGraphicsPage = () => import("./components/showcase/StreamGraphicsPage");
const loadAuctionTourPage = () => import("./components/showcase/AuctionTourPage");
const loadWhatsNewPage = () => import("./components/showcase/WhatsNewPage");
const loadScorekeepingTips = () => import("./components/ScorekeepingTips");
const loadCricketRulesGuide = () => import("./components/CricketRulesGuide");
const loadCricketMatchFormats = () =>
  import("./components/CricketMatchFormats");
const loadCricketStatisticsGuide = () =>
  import("./components/CricketStatisticsGuide");
const loadCricketResources = () => import("./components/CricketResources");
const loadCricketTournamentGuide = () =>
  import("./components/CricketTournamentGuide");
const loadNotFound = () => import("./components/NotFound");
const loadLearnHub = () => import("./components/LearnHub");
const loadArticlePage = () => import("./components/ArticlePage");
const loadCricketGlossary = () => import("./components/CricketGlossary");
const loadCricketCalculators = () => import("./components/CricketCalculators");
const loadCricketGroundsPage = () => import("./components/CricketGroundsPage");
const loadCricketRules3DPage = () => import("./components/CricketRules3DPage");
const loadAuthPages = () => import("./components/AuthPages");
const loadDeleteAccountInfoPage = () =>
  import("./components/DeleteAccountInfoPage");
const loadAccountSettingsPage = () =>
  import("./components/AccountSettingsPage");
const loadAnalyticsDashboardPage = () =>
  import("./components/AnalyticsDashboardPage");
const loadPromoBannerAdminPage = () =>
  import("./components/PromoBannerAdminPage");

const loadLeaderboardsPage = () => import("./components/LeaderboardsPage");
const loadAuctionHome = () => import("./components/auction/AuctionHome");
const loadSearchPage = () => import("./components/search/SearchPage");
const loadLookingPage = () => import("./components/looking/LookingPage");
const loadPlayerComparePage = () => import("./components/PlayerComparePage");
const loadAuctionPage = () => import("./components/auction/AuctionPage");

const Home = page(loadHome);
const CricketScorer = page(loadCricketScorer);
const JoinGame = page(loadJoinGame);
const ViewCricketScorer = page(loadViewCricketScorer);
// Live-stream scorebug (OBS / Streamlabs browser source). Not preloaded:
// it opens a socket on mount and is only ever loaded by streaming software.
const StreamOverlay = page(() => import("./components/StreamOverlay"));
const StreamPanel = page(() => import("./components/StreamPanel"));
const BigScreenPage = page(() => import("./components/BigScreenPage"));
const OverlayChannel = page(() => import("./components/OverlayChannel"));
const CameraPage = page(() => import("./components/CameraPage"));
const ScoreHerePage = page(() => import("./components/scorer/ScoreHerePage"));
const ScorerInvitePage = page(() => import("./components/scorer/ScorerInvitePage"));
const ViewSavedMatch = page(loadViewSavedMatch);
const PrivacyPolicy = page(loadPrivacyPolicy);
const Disclaimer = page(loadDisclaimer);
const HowItWorks = page(loadHowItWorks);
const About = page(loadAbout);
const DownloadAppPage = page(loadDownloadAppPage);
const AppPreferencesPage = page(loadAppPreferencesPage);
const MatchHistoryPage = page(loadMatchHistoryPage);
const TournamentManager = page(loadTournamentManager);
const TournamentDetail = page(loadTournamentDetail);
const TeamLibraryManager = page(loadTeamLibraryManager);
const PlayerProfilePage = page(loadPlayerProfilePage);
const MePage = page(loadMePage);
const PublicPlayerPage = page(loadPublicPlayerPage);
const ExplorePage = page(loadExplorePage);
const LeaderboardsPage = page(loadLeaderboardsPage);
// Player auctions: their own look and their own bar on top (components/auction/kit.tsx).
const AuctionHome = page(loadAuctionHome);
const NewAuctionPage = page(() => import("./components/auction/NewAuctionPage"));
const AuctionPage = page(loadAuctionPage);
const AuctionDeskPage = page(() => import("./components/auction/DeskPage"));
const AuctionTeamPage = page(() => import("./components/auction/TeamPage"));
const AuctionRegisterPage = page(() => import("./components/auction/RegisterPage"));
const AuctionScreenPage = page(() => import("./components/auction/ScreenPage"));
const SearchPage = page(loadSearchPage);
const LookingPage = page(loadLookingPage);
const PlayerComparePage = page(loadPlayerComparePage);
const PublicTournamentPage = page(loadPublicTournamentPage);
const SiteMapPage = page(loadSiteMapPage);
const SupportPage = page(loadSupportPage);
const CricketScoringGuide = page(loadCricketScoringGuide);
const FaqPage = page(loadFaqPage);
const ContactPage = page(loadContactPage);
const TermsOfUse = page(loadTermsOfUse);
const PremiumInfoPage = page(loadPremiumInfoPage);
const SpeedGunPage = page(loadSpeedGunPage);
const StreamGraphicsPage = page(loadStreamGraphicsPage);
const AuctionTourPage = page(loadAuctionTourPage);
const WhatsNewPage = page(loadWhatsNewPage);
const OverlayTrialPage = page(() => import("./components/streamOverlay/OverlayTrialPage"));
const OverlayDemoPage = page(() => import("./components/showcase/OverlayDemoPage"));
const ScorekeepingTips = page(loadScorekeepingTips);
const CricketRulesGuide = page(loadCricketRulesGuide);
const CricketMatchFormats = page(loadCricketMatchFormats);
const CricketStatisticsGuide = page(loadCricketStatisticsGuide);
const CricketResources = page(loadCricketResources);
const CricketTournamentGuide = page(loadCricketTournamentGuide);
const NotFound = page(loadNotFound);
const LearnHub = page(loadLearnHub);
const ArticlePage = page(loadArticlePage);
const CricketGlossary = page(loadCricketGlossary);
const CricketCalculatorsPage = page(loadCricketCalculators);
const CricketGroundsPage = page(loadCricketGroundsPage);
const CricketRules3DPage = page(loadCricketRules3DPage);
const LoginPage = page(() =>
  loadAuthPages().then((module) => ({ default: module.LoginPage })),
);
const SignupPage = page(() =>
  loadAuthPages().then((module) => ({ default: module.SignupPage })),
);
const ResetPasswordPage = page(() =>
  loadAuthPages().then((module) => ({ default: module.ResetPasswordPage })),
);
const AccountSettingsPage = page(loadAccountSettingsPage);
const DeleteAccountInfoPage = page(loadDeleteAccountInfoPage);
const AnalyticsDashboardPage = page(loadAnalyticsDashboardPage);
const PromoBannerAdminPage = page(loadPromoBannerAdminPage);
const AdminDataPage = page(() => import("./components/AdminDataPage"));
const DummyMatchPage = page(() => import("./components/scorer/DummyMatchPage"));

// In this order, one at a time (utils/pageLoading.ts): the most used first.
const routePreloaders = [
  loadHome,
  loadCricketScorer,
  loadJoinGame,
  loadViewCricketScorer,
  loadMatchHistoryPage,
  loadViewSavedMatch,
  loadTournamentManager,
  loadTournamentDetail,
  loadTeamLibraryManager,
  loadAuthPages,
  loadLearnHub,
  loadArticlePage,
  loadPrivacyPolicy,
  loadDisclaimer,
  loadHowItWorks,
  loadAbout,
  loadDownloadAppPage,
  loadAppPreferencesPage,
  loadSiteMapPage,
  loadSupportPage,
  loadCricketScoringGuide,
  loadFaqPage,
  loadContactPage,
  loadTermsOfUse,
  loadStreamGraphicsPage,
  loadAuctionTourPage,
  loadWhatsNewPage,
  loadScorekeepingTips,
  loadCricketRulesGuide,
  loadCricketMatchFormats,
  loadCricketStatisticsGuide,
  loadCricketResources,
  loadCricketTournamentGuide,
  loadNotFound,
  loadCricketGlossary,
  loadCricketCalculators,
  loadCricketGroundsPage,
  loadCricketRules3DPage,
  loadAccountSettingsPage,
  loadDeleteAccountInfoPage,
  loadPromoBannerAdminPage,
];

/** The code of the page at this address. */
const loaderFor = (pathname: string): (() => Promise<unknown>) => {
  if (pathname === "/") return loadHome;
  if (pathname === "/create-game") return loadCricketScorer;
  if (pathname === "/join-game") return loadJoinGame;
  if (pathname.startsWith("/join-game/")) return loadViewCricketScorer;
  if (pathname === "/match-history") return loadMatchHistoryPage;
  if (pathname.startsWith("/match-history/")) return loadViewSavedMatch;
  if (pathname === "/privacy-policy") return loadPrivacyPolicy;
  if (pathname === "/disclaimer") return loadDisclaimer;
  if (pathname === "/premium") return loadPremiumInfoPage;
  if (pathname === "/stream-graphics") return loadStreamGraphicsPage;
  if (pathname === "/player-auction") return loadAuctionTourPage;
  if (pathname === "/whats-new") return loadWhatsNewPage;
  if (pathname === "/how-it-works") return loadHowItWorks;
  if (pathname === "/about") return loadAbout;
  if (pathname === "/download-app") return loadDownloadAppPage;
  if (pathname === "/app-preferences") return loadAppPreferencesPage;
  if (pathname === "/tournaments") return loadTournamentManager;
  if (pathname.startsWith("/tournaments/")) return loadTournamentDetail;
  if (pathname === "/my-teams") return loadTeamLibraryManager;
  if (pathname === "/site-map") return loadSiteMapPage;
  if (pathname === "/support") return loadSupportPage;
  if (pathname === "/cricket-scoring-guide") return loadCricketScoringGuide;
  if (pathname === "/faq") return loadFaqPage;
  if (pathname === "/contact") return loadContactPage;
  if (pathname === "/terms") return loadTermsOfUse;
  if (pathname === "/scorekeeping-tips") return loadScorekeepingTips;
  if (pathname === "/cricket-rules-guide") return loadCricketRulesGuide;
  if (pathname === "/cricket-match-formats") return loadCricketMatchFormats;
  if (pathname === "/cricket-statistics-guide")
    return loadCricketStatisticsGuide;
  if (pathname === "/cricket-resources") return loadCricketResources;
  if (pathname === "/cricket-tournament-guide")
    return loadCricketTournamentGuide;
  if (pathname === "/learn") return loadLearnHub;
  if (pathname.startsWith("/learn/")) return loadArticlePage;
  if (pathname === "/cricket-glossary") return loadCricketGlossary;
  if (
    pathname === "/cricket-calculators" ||
    pathname.startsWith("/cricket-calculators/")
  )
    return loadCricketCalculators;
  if (pathname === "/cricket-grounds" || pathname.startsWith("/cricket-grounds/"))
    return loadCricketGroundsPage;
  if (pathname === "/cricket-rules-3d" || pathname.startsWith("/cricket-rules-3d/"))
    return loadCricketRules3DPage;
  if (
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/reset-password"
  ) {
    return loadAuthPages;
  }
  if (pathname === "/account") return loadAccountSettingsPage;
  if (pathname === "/delete-account") return loadDeleteAccountInfoPage;
  if (pathname === "/admin/analytics") return loadAnalyticsDashboardPage;
  if (pathname === "/admin/promo-banner") return loadPromoBannerAdminPage;
  if (pathname === "/explore/leaderboards") return loadLeaderboardsPage;
  if (/^\/explore(\/|$)/.test(pathname)) return loadExplorePage;
  if (pathname === "/me") return loadMePage;
  if (pathname === "/search") return loadSearchPage;
  if (pathname === "/looking") return loadLookingPage;
  if (pathname === "/auction") return loadAuctionHome;
  if (/^\/auction\/[^/]+$/.test(pathname) && pathname !== "/auction/new") return loadAuctionPage;
  if (pathname === "/players/compare") return loadPlayerComparePage;
  if (pathname.startsWith("/players/")) return loadPlayerProfilePage;
  if (pathname.startsWith("/u/")) return loadPublicPlayerPage;
  if (pathname.startsWith("/t/")) return loadPublicTournamentPage;
  return loadNotFound;
};

export const preloadRouteModule = (pathname: string): Promise<unknown> =>
  fetchPage(loaderFor(pathname));

// Renders nothing. It sits inside the route <Suspense> boundary, so its
// effect runs only once that boundary has finished hydrating (or rendering).
// App waits for it before loading AdSense: see the loader effect below.
const RouteContentReady = ({ onReady }: { onReady: () => void }) => {
  React.useEffect(() => {
    onReady();
  }, [onReady]);
  return null;
};

const RouteLoadingFallback = () => {
  const shouldSuppressInitialFallback =
    typeof window !== "undefined" &&
    window.__APP_SUPPRESS_INITIAL_ROUTE_FALLBACK__ === true;

  if (shouldSuppressInitialFallback) {
    return null;
  }

  return <AppLoader variant="page" />;
};

const App = () => {
  const navigate = useNavigate();
  const location = useLocation();
  // Initialize Google Analytics page view tracking hook
  useGAPageTracking();
  // Initialize Google Analytics click tracking hook
  useGAClickTracking();
  // Initialize our own self-hosted daily-tracking page view hook
  useAppAnalyticsTracking();

  if (Capacitor.getPlatform() === "ios") {
    document.documentElement.classList.add("ios");
  }

  const isPrerenderUserAgent =
    typeof navigator !== "undefined" && navigator.userAgent === "ReactSnap";
  React.useEffect(() => {
    applyAppPreferences(getStoredAppPreferences());
  }, []);
  React.useEffect(() => {
    // Offline: what this phone knows still counts.
    AuthService.syncUserType().catch(() => undefined);
  }, []);
  useAdSenseAnchorInset();
  useAdFreeRouteGuard(location.pathname);
  useKeepAdIntentsOutOfControls();
  React.useEffect(() => {
    if (typeof window !== "undefined") {
      window.__APP_SUPPRESS_INITIAL_ROUTE_FALLBACK__ = false;
    }
  }, []);
  // Loads Google's AdSense script only after this component has actually
  // mounted -- i.e. only after the initial hydration pass has already
  // committed successfully. AdSense's script actively scans the DOM once
  // it loads (that's how "Auto ads" / page-level ads work) and can mutate
  // ins.adsbygoogle nodes -- including the one AdSenseBanner already
  // renders into the prerendered HTML -- for a real user, independently of
  // and racing against React's own hydration. Loading it from a
  // synchronous <head> script (as this used to do, in public/index.html)
  // gave it every chance to win that race on a real visit, which is what
  // was producing hydration errors #418/#423 in production regardless of
  // login state -- every page load hit it, not just AuthService-dependent
  // ones. A useEffect can't run until after commit, so this ordering is
  // guaranteed rather than a matter of network timing.
  // True once the route content (inside the lazy route <Suspense>) has
  // hydrated. The app shell hydrates first and the route boundary a moment
  // later. AdSense Auto ads edit the page content as soon as the script runs
  // (e.g. "related topics" goog-rentry links), and on a repeat visit the
  // script is cached and google_ama_config is in localStorage, so it ran
  // inside that gap and changed the route's DOM before React hydrated it:
  // errors #418 + #422 on every refresh, and the route re-drawn from scratch.
  const [routeContentReady, setRouteContentReady] = React.useState(false);
  // Loaded on the first page that has ads, whichever page people start on.
  const adsHere = useHasAds(location.pathname);
  const handleRouteContentReady = React.useCallback(() => {
    setRouteContentReady(true);
    savedPageIsReady();
  }, []);
  React.useEffect(() => {
    if (isPrerenderUserAgent || typeof document === "undefined") {
      return;
    }
    if (!routeContentReady) {
      return;
    }
    // Native app: ads come from AdMob, never AdSense.
    if (Capacitor.isNativePlatform()) {
      return;
    }
    // Stream overlay (drawn on top of someone's live video), TV view, scoring...
    if (!adsHere || !hasAds(window.location.pathname)) {
      return;
    }
    if (document.getElementById("adsbygoogle-loader")) {
      return;
    }
    const adsenseScript = document.createElement("script");
    adsenseScript.id = "adsbygoogle-loader";
    adsenseScript.async = true;
    adsenseScript.src =
      "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6031242056409187";
    document.head.appendChild(adsenseScript);
  }, [isPrerenderUserAgent, routeContentReady, adsHere]);
  React.useEffect(() => {
    // A double tap must not zoom the page. Fields keep it: there it selects a
    // word. Copy, cut and selecting are never blocked here: that also broke
    // them in every field. What can be selected is up to css/global.css.
    const noZoom = (event: Event) => {
      if (!isTextField(event.target)) event.preventDefault();
    };
    document.addEventListener("dblclick", noZoom, { passive: false });
    return () => document.removeEventListener("dblclick", noZoom);
  }, []);
  React.useEffect(() => {
    if (isPrerenderUserAgent) {
      return undefined;
    }

    return loadPagesQuietly(routePreloaders);
  }, [isPrerenderUserAgent]);

  const { pathname } = location;
  const routeSection = pathname.split("/")[1] || "home";
  React.useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      return undefined;
    }

    let listener:
      | {
          remove: () => Promise<void>;
        }
      | undefined;
    let isActive = true;

    void CapacitorApp.addListener("backButton", () => {
      const currentPath = window.location.pathname || "/";

      // Something on top of the page that closes first (the map picker).
      if (!window.dispatchEvent(new Event("app:back", { cancelable: true }))) {
        return;
      }

      if (currentPath === "/") {
        void CapacitorApp.exitApp();
        return;
      }

      // A match being scored: let the scorer screen confirm first (it
      // cancels this event and shows its "leave game?" dialog).
      if (currentPath.startsWith("/create-game")) {
        const leaveRequest = new Event("app:request-leave-game", {
          cancelable: true,
        });
        if (!window.dispatchEvent(leaveRequest)) {
          return;
        }
      }

      if (window.history.length > 1) {
        navigate(-1);
        return;
      }

      navigate("/", { replace: true });
    }).then((handle) => {
      if (!isActive) {
        void handle.remove();
        return;
      }
      listener = handle;
    });

    return () => {
      isActive = false;
      void listener?.remove();
    };
  }, [navigate]);

  React.useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    const timer = window.setTimeout(() => {
      SplashScreen.hide();
    }, 300);

    return () => window.clearTimeout(timer);
  }, []);

  // Phones: pop-ups slide up from the bottom, except while scoring (global.css).
  const scoring = pathname.startsWith("/create-game");
  React.useEffect(() => {
    const root = document.documentElement;
    if (scoring) root.removeAttribute("data-sheets");
    else root.setAttribute("data-sheets", "on");
  }, [scoring]);

  const hideFooter =
    pathname.startsWith("/create-game") || pathname.startsWith("/join-game") || isAuctionRoom(pathname);

  /** The footer, or the ad on the "Join a match" page. The live match and the keypad end with the page. */
  const somethingFollows = !hideFooter || pathname === "/join-game";

  // Stream overlay: a transparent scorebug that OBS/Streamlabs layers over
  // the camera video, so none of the app shell (background, ads, modals,
  // footer) may render around it.
  // TV view (/tv/:code) is the same broadcast look on its own full-screen
  // stage, for anyone watching: no app shell and no ads either. The camera
  // page (/camera/:code) is what the phone that films opens.
  // An auction has the same two: a big screen for the hall and a layer for a video.
  if (/^\/auction\/[^/]+\/(screen|overlay)\/?$/.test(pathname)) {
    return (
      <Suspense fallback={null}>
        <AdBannerController />
        <Routes>
          <Route path="/auction/:code/screen" element={<AuctionScreenPage />} />
          <Route path="/auction/:code/overlay" element={<AuctionScreenPage overlay />} />
        </Routes>
      </Suspense>
    );
  }
  if (/^\/(overlay|tv|camera|panel|screen)\//.test(pathname)) {
    return (
      <Suspense fallback={null}>
        {/* Removes the apps' AdMob banner on these routes. */}
        <AdBannerController />
        <Routes>
          <Route path="/overlay/demo" element={<OverlayDemoPage />} />
          <Route path="/overlay/my" element={<OverlayChannel />} />
          <Route path="/overlay/try/:gameId" element={<OverlayTrialPage />} />
          <Route path="/overlay/:gameId" element={<StreamOverlay />} />
          <Route path="/tv/:gameId" element={<StreamOverlay tv />} />
          <Route path="/screen/:token" element={<BigScreenPage />} />
          <Route path="/panel/:gameId" element={<StreamPanel />} />
          <Route path="/camera/:gameId" element={<CameraPage />} />
        </Routes>
      </Suspense>
    );
  }
  return (
    <>
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "stretch",
          justifyContent: "flex-start",
          background:
            "var(--app-page-gradient, linear-gradient(135deg, #43cea2 0%, #185a9d 100%))",
          position: "relative",
          // Exactly one screen tall (minus the iOS status-bar padding on
          // #root), so short screens never get a stray scrollbar.
          minHeight: "calc(100dvh - var(--app-root-offset, 0px))",
          // Native app: the AdMob banner floats over the bottom of the web
          // view. Reserve its height (published by useAdMob, 0px when no
          // banner is showing) so the end of every page, footer included,
          // can be scrolled clear of it instead of hiding underneath.
          // The bottom menu on phones covers the banner's room as well.
          paddingBottom: "max(var(--app-ad-banner-height, 0px), var(--app-tabbar-space, 0px))",
          overflowX: "hidden",
          // "hidden" makes this box scroll by itself, which stops the phone header from staying on top.
          "@supports (overflow: clip)": { overflowX: "clip" },
          width: "100%",
        }}
      >
        <AdBannerController />
        <WebSideRailAds />
        <ThemeProvider theme={theme}>
          <CssBaseline />
          <FirstVisitModal />
          <DeepLinkHandler />
          <PushHandler />
          {Capacitor.isNativePlatform() && <PushWelcome />}
          <AppUpdatePrompt />
          {Capacitor.isNativePlatform() && <AdFreeDialog />}
          {Capacitor.isNativePlatform() && <VideoPassDialog />}
          <Box
            component="main"
            sx={{
              flex: 1,
              width: "100%",
              display: "flex",
              flexDirection: "column",
              // The page itself is never shorter than the screen, so what
              // comes after it (ad, footer) starts below the screen. Else it
              // stood near the top while a page loads and was pushed down
              // when the page came: most of the layout shift (CLS) that
              // Search Console reported on computers.
              ...(somethingFollows ? { minHeight: "calc(100dvh - var(--app-root-offset, 0px))" } : {}),
            }}
          >
            <ScrollToTop />
            {/* Each section of the app (home, join-game, explore, ...) gets its
                own container, keyed by the first part of the path. Google Auto
                ads insert in-page units (e.g. "Discover more") into whatever
                element holds the page. Before this, that was <main>, which
                every screen shares, so a unit placed on Home stayed behind
                after a client-side navigation and showed above the next
                screen's header. With the keyed container, leaving a section
                removes its ads along with its content, as a real page load
                would. Sub-pages of one section (/explore and
                /explore/tournaments) keep the same container. */}
            <Box
              key={routeSection}
              sx={{ flex: 1, width: "100%", display: "flex", flexDirection: "column" }}
            >
            <Suspense fallback={<RouteLoadingFallback />}>
              <RouteContentReady onReady={handleRouteContentReady} />
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/create-game" element={<CricketScorer />} />
                <Route path="/join-game" element={<JoinGame />} />
                <Route path="/match-history" element={<MatchHistoryPage />} />
                <Route
                  path="/join-game/:gameId"
                  element={<ViewCricketScorer />}
                />
                <Route
                  path="/match-history/:historyId"
                  element={<ViewSavedMatch />}
                />
                <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                <Route path="/disclaimer" element={<Disclaimer />} />
                <Route path="/how-it-works" element={<HowItWorks />} />
                <Route path="/about" element={<About />} />
                <Route path="/get-app" element={<GetAppRedirect />} />
                <Route
                  path="/download-app"
                  element={
                    IS_IOS_APP ? <Navigate to="/" replace /> : <DownloadAppPage />
                  }
                />
                <Route
                  path="/app-preferences"
                  element={<AppPreferencesPage />}
                />
                <Route path="/tournaments" element={<TournamentManager />} />
                <Route
                  path="/tournaments/:tournamentId"
                  element={<TournamentDetail />}
                />
                <Route path="/my-teams" element={<TeamLibraryManager />} />
                <Route path="/players/compare" element={<PlayerComparePage />} />
                <Route path="/players/:playerId" element={<PlayerProfilePage />} />
                <Route path="/me" element={<MePage />} />
                <Route path="/u/:username" element={<PublicPlayerPage />} />
                <Route path="/explore" element={<ExplorePage />} />
                <Route path="/explore/tournaments" element={<ExplorePage />} />
                <Route path="/explore/live" element={<ExplorePage />} />
                <Route path="/explore/leaderboards" element={<LeaderboardsPage />} />
                <Route path="/search" element={<SearchPage />} />
                <Route path="/looking" element={<LookingPage />} />
                <Route path="/auction" element={<AuctionHome />} />
                <Route path="/auction/new" element={<NewAuctionPage />} />
                <Route path="/auction/:code" element={<AuctionPage />} />
                <Route path="/auction/:code/desk" element={<AuctionDeskPage />} />
                <Route path="/auction/:code/team" element={<AuctionTeamPage />} />
                <Route path="/auction/:code/join" element={<AuctionRegisterPage />} />
                <Route path="/t/:tournamentId" element={<PublicTournamentPage />} />
                <Route path="/site-map" element={<SiteMapPage />} />
                <Route path="/support" element={<SupportPage />} />
                <Route
                  path="/cricket-scoring-guide"
                  element={<CricketScoringGuide />}
                />
                <Route path="/faq" element={<FaqPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/terms" element={<TermsOfUse />} />
                <Route path="/premium" element={<PremiumInfoPage />} />
                {/* Being tried out: not linked from anywhere yet. */}
                <Route path="/speed-gun" element={<SpeedGunPage />} />
                <Route path="/stream-graphics" element={<StreamGraphicsPage />} />
                <Route path="/player-auction" element={<AuctionTourPage />} />
                <Route path="/whats-new" element={<WhatsNewPage />} />
                <Route
                  path="/scorekeeping-tips"
                  element={<ScorekeepingTips />}
                />
                <Route
                  path="/cricket-rules-guide"
                  element={<CricketRulesGuide />}
                />
                <Route
                  path="/cricket-match-formats"
                  element={<CricketMatchFormats />}
                />
                <Route
                  path="/cricket-statistics-guide"
                  element={<CricketStatisticsGuide />}
                />
                <Route
                  path="/cricket-resources"
                  element={<CricketResources />}
                />
                <Route
                  path="/cricket-tournament-guide"
                  element={<CricketTournamentGuide />}
                />
                <Route path="/learn" element={<LearnHub />} />
                <Route path="/learn/:slug" element={<ArticlePage />} />
                <Route path="/cricket-glossary" element={<CricketGlossary />} />
                <Route
                  path="/cricket-calculators"
                  element={<CricketCalculatorsPage />}
                />
                <Route
                  path="/cricket-calculators/:slug"
                  element={<CricketCalculatorsPage />}
                />
                <Route path="/cricket-grounds" element={<CricketGroundsPage />} />
                <Route
                  path="/cricket-grounds/:slug"
                  element={<CricketGroundsPage />}
                />
                <Route path="/cricket-rules-3d" element={<CricketRules3DPage />} />
                <Route
                  path="/cricket-rules-3d/:slug"
                  element={<CricketRules3DPage />}
                />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/account" element={<AccountSettingsPage />} />
                <Route path="/score-here/:gameId" element={<ScoreHerePage />} />
                <Route path="/scorer-invite/:tournamentId" element={<ScorerInvitePage />} />
                <Route
                  path="/delete-account"
                  element={<DeleteAccountInfoPage />}
                />
                <Route
                  path="/admin/analytics"
                  element={<AnalyticsDashboardPage />}
                />
                <Route
                  path="/admin/promo-banner"
                  element={<PromoBannerAdminPage />}
                />
                <Route path="/admin/data" element={<AdminDataPage />} />
                <Route path="/admin/dummy-match" element={<DummyMatchPage />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
            </Box>
          </Box>
          <PageBottomAd pathname={pathname} />
          {/* Footer for compliance */}
          {!hideFooter && <Footer />}
          <BottomTabBar />
        </ThemeProvider>
      </Box>
    </>
  );
};

const AppWithRouter = () => (
  <BrowserRouter>
    <AdFreePageGate>
      <App />
    </AdFreePageGate>
  </BrowserRouter>
);

export default AppWithRouter;
