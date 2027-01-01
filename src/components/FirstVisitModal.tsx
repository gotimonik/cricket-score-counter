import React from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import CloseRounded from "@mui/icons-material/CloseRounded";
import CampaignRounded from "@mui/icons-material/CampaignRounded";
import NewReleasesRounded from "@mui/icons-material/NewReleasesRounded";
import PersonSearchRounded from "@mui/icons-material/PersonSearchRounded";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import GetAppRounded from "@mui/icons-material/GetAppRounded";
import AppleIcon from "@mui/icons-material/Apple";
import AndroidIcon from "@mui/icons-material/Android";
import { Capacitor } from "@capacitor/core";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { WHATS_NEW_ID } from "./home/HomeWhatsNew";
import { isNewHere } from "../utils/newHere";
import { ANDROID_APP_URL, IOS_APP_URL } from "../utils/constant";

// Bump this whenever a new announcement should be shown again to everyone,
// even people who already dismissed a previous one — it's part of the
// storage key, so an old "seen" flag from a previous announcement simply
// won't match and the modal opens again under the new key.
const ANNOUNCEMENT_ID = "looking-for-board";
const ANNOUNCEMENT_SEEN_KEY = `cricket-score-counter-announcement-${ANNOUNCEMENT_ID}-seen`;
const APP_PROMO_SESSION_KEY = "cricket-score-counter-android-app-promo-seen";

// A short delay before opening, rather than showing instantly on mount, so
// it doesn't flash in before the page underneath has settled.
const OPEN_DELAY_MS = 500;

// Only interrupt people on the home page and the scoring/app screens.
// Reading pages (guides, Learn articles, glossary, calculators, policies)
// must never be covered by a popup: it hurts readers and is the kind of
// interstitial that ad and search reviewers treat as a poor experience.
const POPUP_ALLOWED_PREFIXES = [
  "/create-game",
  "/join-game",
  "/tournaments",
  "/my-teams",
  "/match-history",
];
const isPopupAllowedPath = (pathname: string) =>
  pathname === "/" ||
  POPUP_ALLOWED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

const hasSeenAnnouncement = () => {
  try {
    return window.localStorage.getItem(ANNOUNCEMENT_SEEN_KEY) === "true";
  } catch {
    return false;
  }
};

const markAnnouncementSeen = () => {
  try {
    window.localStorage.setItem(ANNOUNCEMENT_SEEN_KEY, "true");
  } catch {
    // Some privacy modes can block localStorage; the modal can still close.
  }
};

type StoreLink = {
  key: "ios" | "android";
  label: string;
  href: string;
  icon: React.ReactNode;
  gaEvent: string;
};

// Which store buttons to offer: iPhone/iPad visitors only see the App Store,
// Android visitors only see Google Play, and everyone else (desktop, unknown
// devices) sees both.
const getStoreLinksForDevice = (): StoreLink[] => {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const isAppleMobile =
    /iPhone|iPad|iPod/i.test(ua) ||
    // iPadOS 13+ reports itself as a Mac; touch support gives it away.
    (typeof navigator !== "undefined" &&
      navigator.platform === "MacIntel" &&
      navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);

  const ios: StoreLink | null = IOS_APP_URL
    ? {
        key: "ios",
        label: "App Store",
        href: IOS_APP_URL,
        icon: <AppleIcon fontSize="small" />,
        gaEvent: "ios_app_promo_download",
      }
    : null;
  const android: StoreLink | null = ANDROID_APP_URL
    ? {
        key: "android",
        label: "Google Play",
        href: ANDROID_APP_URL,
        icon: <AndroidIcon fontSize="small" />,
        gaEvent: "android_app_promo_download",
      }
    : null;

  const links = isAppleMobile ? [ios] : isAndroid ? [android] : [ios, android];
  return links.filter((link): link is StoreLink => Boolean(link));
};

const hasSeenAppPromoThisSession = () => {
  try {
    return window.sessionStorage.getItem(APP_PROMO_SESSION_KEY) === "true";
  } catch {
    return false;
  }
};

const markAppPromoSeenThisSession = () => {
  try {
    window.sessionStorage.setItem(APP_PROMO_SESSION_KEY, "true");
  } catch {
    // Some privacy modes can block sessionStorage; the modal can still close.
  }
};

// A small self-contained "what's new" item: icon, eyebrow label, headline,
// one line of copy, and its own single action — rather than long shared
// paragraphs plus a crowded row of buttons at the bottom, each item reads
// like one clean card in a short list.
const AnnouncementItem: React.FC<{
  icon: React.ReactNode;
  eyebrow: string;
  headline: string;
  body: string;
  actions: {
    label: string;
    icon: React.ReactNode;
    onClick: () => void;
    href?: string;
    gaEvent?: string;
  }[];
}> = ({ icon, eyebrow, headline, body, actions }) => (
  <Box
    sx={{
      display: "flex",
      gap: 1.4,
      alignItems: "flex-start",
      p: 1.6,
      borderRadius: 3,
      border: "1px solid rgba(24, 90, 157, 0.14)",
      background: "#ffffff",
    }}
  >
    <Box
      sx={{
        width: 40,
        height: 40,
        borderRadius: 2.5,
        display: "grid",
        placeItems: "center",
        color: "#fff",
        flex: "0 0 auto",
        background:
          "linear-gradient(135deg, var(--app-accent-start, #43cea2) 0%, var(--app-accent-end, #185a9d) 100%)",
      }}
    >
      {icon}
    </Box>
    <Box sx={{ minWidth: 0, flex: 1 }}>
      <Typography
        sx={{
          fontSize: "calc(10.5px * var(--app-font-scale, 1))",
          fontWeight: 900,
          letterSpacing: 0.6,
          textTransform: "uppercase",
          color: "var(--app-accent-text, #185a9d)",
          mb: 0.2,
        }}
      >
        {eyebrow}
      </Typography>
      <Typography
        sx={{
          color: "#082846",
          fontWeight: 800,
          lineHeight: 1.25,
          fontSize: "calc(15.5px * var(--app-font-scale, 1))",
        }}
      >
        {headline}
      </Typography>
      <Typography
        sx={{
          mt: 0.4,
          color: "rgba(20, 58, 96, 0.82)",
          fontWeight: 500,
          lineHeight: 1.5,
          fontSize: "calc(13px * var(--app-font-scale, 1))",
        }}
      >
        {body}
      </Typography>
      <Box sx={{ mt: 1, display: "flex", flexWrap: "wrap", gap: 0.8 }}>
      {actions.map((action) => (
      <Button
        key={action.label}
        {...(action.href
          ? { component: "a", href: action.href, target: "_blank", rel: "noopener noreferrer" }
          : {})}
        {...(action.gaEvent ? { "data-ga-click": action.gaEvent } : {})}
        onClick={action.onClick}
        size="small"
        startIcon={action.icon}
        sx={{
          minHeight: 34,
          px: 1.4,
          borderRadius: 999,
          fontWeight: 800,
          textTransform: "none",
          fontSize: "calc(12.5px * var(--app-font-scale, 1))",
          color: "#fff",
          background:
            "linear-gradient(90deg, var(--app-accent-start, #43cea2) 0%, var(--app-accent-end, #185a9d) 100%)",
          "&:hover": {
            background:
              "linear-gradient(90deg, var(--app-accent-end, #185a9d) 0%, var(--app-accent-start, #43cea2) 100%)",
          },
        }}
      >
        {action.label}
      </Button>
      ))}
      </Box>
    </Box>
  </Box>
);

// Combines every first-visit popup (the newest feature
// and the iPhone / Android app promo) into a single Dialog, so a person never has to
// close two separate modals back to back. Each piece only appears if it's
// still applicable (not already seen, app promo only outside the native
// app, etc.) — if neither applies, nothing opens at all.
const FirstVisitModal: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  // A live match was just handed to this phone: nothing may cover the keypad.
  const takingOver = /[?&]handoff=/.test(search);
  const [open, setOpen] = React.useState(false);
  const [showAnnouncement, setShowAnnouncement] = React.useState(false);
  const [showAppPromo, setShowAppPromo] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined" || navigator.userAgent === "ReactSnap") {
      return undefined;
    }
    if (open || takingOver || !isPopupAllowedPath(pathname)) {
      return undefined;
    }

    // In the apps: first a match, news later, and only on the home page (it
    // came over the scorecard of someone's first match).
    const announcementApplicable =
      !hasSeenAnnouncement() && !isNewHere() && (pathname === "/" || !Capacitor.isNativePlatform());
    const appPromoApplicable =
      getStoreLinksForDevice().length > 0 &&
      !Capacitor.isNativePlatform() &&
      !hasSeenAppPromoThisSession();

    if (!announcementApplicable && !appPromoApplicable) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setShowAnnouncement(announcementApplicable);
      setShowAppPromo(appPromoApplicable);
      setOpen(true);
    }, OPEN_DELAY_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const dismissAll = () => {
    if (showAnnouncement) markAnnouncementSeen();
    if (showAppPromo) markAppPromoSeenThisSession();
    setOpen(false);
  };

  const goTo = (path: string) => () => {
    dismissAll();
    navigate(path);
  };

  const storeLinks = React.useMemo(
    () => (showAppPromo ? getStoreLinksForDevice() : []),
    [showAppPromo],
  );
  const onlyIos = storeLinks.length === 1 && storeLinks[0].key === "ios";
  const onlyAndroid = storeLinks.length === 1 && storeLinks[0].key === "android";
  const appPromoTitle = onlyIos
    ? t("Get the iPhone app")
    : onlyAndroid
      ? t("Get the Android app")
      : t("Get the mobile app");
  const appPromoSubtitle = onlyIos
    ? t("Now available on the App Store")
    : onlyAndroid
      ? t("Now available on Google Play")
      : t("Now on the App Store and Google Play");

  const bothShown = showAnnouncement && showAppPromo;
  const title = bothShown
    ? t("What's new")
    : showAnnouncement
      ? t("What's new")
      : appPromoTitle;
  const subtitle = bothShown
    ? t("A couple of quick updates")
    : showAnnouncement
      ? t("Something new to try")
      : appPromoSubtitle;

  return (
    <Dialog
      open={open}
      onClose={dismissAll}
      fullWidth
      maxWidth="xs"
      aria-labelledby="first-visit-title"
      PaperProps={{
        sx: {
          borderRadius: 4,
          overflow: "hidden",
          width: { xs: "calc(100% - 24px)", sm: 420 },
          m: { xs: 1.5, sm: 2 },
          background: "#ffffff",
          boxShadow: "0 22px 70px rgba(4, 26, 58, 0.28)",
        },
      }}
    >
      <Box
        sx={{
          position: "relative",
          px: { xs: 2.2, sm: 3 },
          py: { xs: 2, sm: 2.4 },
          background:
            "linear-gradient(135deg, var(--app-accent-start, #43cea2) 0%, var(--app-accent-end, #185a9d) 100%)",
        }}
      >
        <IconButton
          aria-label={t("Close")}
          onClick={dismissAll}
          size="small"
          sx={{
            position: "absolute",
            top: 10,
            right: 10,
            color: "#fff",
            background: "rgba(255,255,255,0.18)",
            "&:hover": { background: "rgba(255,255,255,0.3)" },
          }}
        >
          <CloseRounded fontSize="small" />
        </IconButton>
        <Stack direction="row" spacing={1.2} alignItems="center" sx={{ pr: 4 }}>
          <CampaignRounded sx={{ color: "#fff", fontSize: 26 }} />
          <Box sx={{ minWidth: 0 }}>
            <Typography
              id="first-visit-title"
              component="h2"
              sx={{
                color: "#fff",
                fontWeight: 900,
                lineHeight: 1.15,
                fontSize: {
                  xs: "calc(18px * var(--app-font-scale, 1))",
                  sm: "calc(20px * var(--app-font-scale, 1))",
                },
              }}
            >
              {title}
            </Typography>
            <Typography
              sx={{
                color: "rgba(255,255,255,0.85)",
                fontWeight: 600,
                fontSize: "calc(12.5px * var(--app-font-scale, 1))",
              }}
            >
              {subtitle}
            </Typography>
          </Box>
        </Stack>
      </Box>
      <DialogContent
        sx={{
          px: { xs: 1.8, sm: 2.2 },
          py: 1.8,
          background: "#f4f8fb",
        }}
      >
        <Stack spacing={1.2}>
          {showAnnouncement && (
            <AnnouncementItem
              icon={<PersonSearchRounded fontSize="small" />}
              eyebrow={t("New")}
              headline={t("Find players, a team or an umpire")}
              body={t(
                "Post what your team needs, or reply to someone near you. It's free."
              )}
              actions={[
                {
                  label: t("Open it"),
                  icon: <PlayArrowRounded fontSize="small" />,
                  onClick: goTo("/looking"),
                  gaEvent: "whats_new_looking",
                },
                {
                  label: t("See all that's new"),
                  icon: <NewReleasesRounded fontSize="small" />,
                  onClick: goTo(`/#${WHATS_NEW_ID}`),
                  gaEvent: "whats_new_all",
                },
              ]}
            />
          )}
          {showAppPromo && (
            <AnnouncementItem
              icon={<GetAppRounded fontSize="small" />}
              eyebrow={
                onlyIos
                  ? t("IPHONE APP")
                  : onlyAndroid
                    ? t("ANDROID APP")
                    : t("MOBILE APP")
              }
              headline={appPromoTitle}
              body={
                onlyIos
                  ? t("Score matches faster with our free iPhone app.")
                  : onlyAndroid
                    ? t("Score matches faster with our free Android app.")
                    : t("Score matches faster with our free app for iPhone and Android.")
              }
              actions={storeLinks.map((link) => ({
                label: link.label,
                icon: link.icon,
                onClick: dismissAll,
                href: link.href,
                gaEvent: link.gaEvent,
              }))}
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: { xs: 1.8, sm: 2.2 }, pb: 2, pt: 0, background: "#f4f8fb" }}>
        <Button
          onClick={dismissAll}
          fullWidth
          sx={{
            color: "rgba(20, 58, 96, 0.65)",
            fontWeight: 700,
            textTransform: "none",
          }}
        >
          {t("Got it")}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default FirstVisitModal;
