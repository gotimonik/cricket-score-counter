import React from "react";
import { Box, Typography, Link } from "@mui/material";
import FacebookIcon from "@mui/icons-material/Facebook";
import InstagramIcon from "@mui/icons-material/Instagram";
import XIcon from "@mui/icons-material/X";
import YouTubeIcon from "@mui/icons-material/YouTube";
import { useTranslation } from "react-i18next";
import { openAdFreeDialog } from "./AdFreeDialog";
import {
  canEarnAdFree,
  isPrivacyOptionsRequired,
  showPrivacyOptions,
  subscribePrivacyOptionsRequired,
} from "../hooks/useAdMob";

type TcfWindow = Window & {
  __tcfapi?: (command: string, version: number, cb: (data: { gdprApplies?: boolean } | null, ok: boolean) => void) => void;
  googlefc?: { callbackQueue?: Array<() => void>; showRevocationMessage?: () => void };
};

/**
 * "Privacy settings": lets people change their ad-consent choice, which
 * Google requires wherever consent was asked (EEA, UK, Switzerland).
 * App: Google's UMP privacy options form. Website: the Google CMP message.
 */
const usePrivacySettingsLink = (isNative: boolean) => {
  const [show, setShow] = React.useState(false);
  React.useEffect(() => {
    if (isNative) {
      setShow(isPrivacyOptionsRequired());
      return subscribePrivacyOptionsRequired(setShow);
    }
    const w = window as TcfWindow;
    let cancelled = false;
    // The CMP loads with AdSense, after hydration: check for a few seconds.
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      if (w.__tcfapi) {
        window.clearInterval(timer);
        try {
          w.__tcfapi("getTCData", 2, (data, ok) => {
            if (!cancelled && ok && data?.gdprApplies) setShow(true);
          });
        } catch {
          // no CMP answer: leave the link hidden
        }
      } else if (tries >= 15) {
        window.clearInterval(timer);
      }
    }, 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isNative]);

  const open = React.useCallback(() => {
    if (isNative) {
      void showPrivacyOptions().catch((error) => console.error("Privacy options failed", error));
      return;
    }
    const w = window as TcfWindow;
    w.googlefc = w.googlefc || {};
    w.googlefc.callbackQueue = w.googlefc.callbackQueue || [];
    w.googlefc.callbackQueue.push(() => w.googlefc?.showRevocationMessage?.());
  }, [isNative]);

  return { show, open };
};

const footerGroups: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Play",
    links: [
      { href: "/create-game", label: "Start a Match" },
      { href: "/join-game", label: "Join a Match" },
      { href: "/tournaments", label: "Tournaments" },
      { href: "/explore", label: "Explore players & tournaments" },
      { href: "/auction", label: "Player auction" },
      { href: "/player-auction", label: "Player auction tour" },
      { href: "/stream-graphics", label: "Stream graphics" },
      { href: "/looking", label: "Find players, teams & umpires" },
      { href: "/me", label: "Player Profile" },
      { href: "/download-app", label: "Download App" },
    ],
  },
  {
    title: "Learn",
    links: [
      { href: "/learn", label: "Learn Cricket" },
      { href: "/cricket-rules-guide", label: "Cricket Rules" },
      { href: "/cricket-scoring-guide", label: "Scoring Guide" },
      { href: "/cricket-glossary", label: "Cricket Glossary" },
      { href: "/cricket-calculators", label: "Cricket Calculators" },
      { href: "/cricket-grounds", label: "Cricket Grounds 3D" },
      { href: "/cricket-rules-3d", label: "Cricket Rules in 3D" },
      { href: "/cricket-resources", label: "All Resources" },
    ],
  },
  {
    title: "Help",
    links: [
      { href: "/whats-new", label: "What's new" },
      { href: "/how-it-works", label: "How It Works" },
      { href: "/faq", label: "FAQ" },
      { href: "/premium", label: "Premium (coming soon)" },
      { href: "/support", label: "Support" },
      { href: "/contact", label: "Contact" },
      { href: "/about", label: "About" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy-policy", label: "Privacy Policy" },
      { href: "/terms", label: "Terms" },
      { href: "/delete-account", label: "Delete Account" },
      { href: "/disclaimer", label: "Disclaimer" },
      { href: "/site-map", label: "Site Map" },
    ],
  },
];

/** Our own pages elsewhere. */
const socialLinks = [
  { href: "https://www.youtube.com/@cricketscorecounter", label: "YouTube", Icon: YouTubeIcon },
  { href: "https://www.facebook.com/cricketscorecounter", label: "Facebook", Icon: FacebookIcon },
  { href: "https://www.instagram.com/cricket_score_counter", label: "Instagram", Icon: InstagramIcon },
  { href: "https://x.com/csc_play", label: "X", Icon: XIcon },
];

const Footer: React.FC = () => {
  const { t } = useTranslation();
  const isNativeWebView = React.useMemo(() => {
    if (typeof window === "undefined" || typeof navigator === "undefined") {
      return false;
    }
    const ua = navigator.userAgent || navigator.vendor || (window as any).opera || "";
    return (
      /wv|WebView|; wv\)|capacitor/i.test(ua) ||
      "ReactNativeWebView" in window ||
      "cordova" in window ||
      window.location.protocol === "capacitor:" ||
      ((window as any).Capacitor?.isNativePlatform?.() ?? false)
    );
  }, []);
  const privacySettings = usePrivacySettingsLink(isNativeWebView);
  /** Phones: the long list of links opens on request. */
  const [allLinks, setAllLinks] = React.useState(false);

  return (
    <Box
      component="footer"
      className="app-footer"
      sx={{
        width: "100%",
        textAlign: "center",
        mt: "auto",
        pt: 2,
        pb: { xs: 3, sm: 12 },
        minHeight: { xs: 0, sm: 104 },
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        background:
          "linear-gradient(90deg, var(--app-accent-start, #43cea2) 0%, var(--app-accent-end, #185a9d) 100%)",
        borderTop:
          "2px solid color-mix(in srgb, var(--app-accent-start, #43cea2) 22%, #e0eafc 78%)",
        position: "static",
        boxShadow:
          "0 -2px 10px color-mix(in srgb, var(--app-accent-end, #185a9d) 18%, transparent 82%)",
        fontFamily: "inherit", // same font as the rest of the app
        color: '#fff',
        fontWeight: 400,
        letterSpacing: 0.5,
      }}
    >
      <Box component="nav" aria-label={t("Short footer")} sx={{ display: { xs: "flex", sm: "none" }, flexWrap: "wrap", justifyContent: "center", px: 1 }}>
        {[["/privacy-policy", "Privacy"], ["/terms", "Terms"], ["/support", "Help"]].map(([href, label]) => (
          <Link key={href} href={href} underline="hover" sx={{ px: 1.5, py: 1.25, color: "#fff", fontWeight: 600, fontSize: 14 }}>{t(label)}</Link>
        ))}
        {canEarnAdFree() && (
          <Link component="button" type="button" underline="hover" onClick={openAdFreeDialog} data-ga-click="open_ad_free_from_footer" sx={{ px: 1.5, py: 1.25, color: "#fff", fontWeight: 800, fontSize: 14, fontFamily: "inherit" }}>
            {t("No ads for 24 hours")}
          </Link>
        )}
        <Link component="button" type="button" underline="hover" aria-expanded={allLinks} aria-controls="footer-links" onClick={() => setAllLinks((open) => !open)} sx={{ px: 1.5, py: 1.25, color: "#fff", fontWeight: 800, fontSize: 14, fontFamily: "inherit" }}>
          {t(allLinks ? "Fewer links" : "All links")}
        </Link>
      </Box>
      <Box
        component="nav"
        id="footer-links"
        aria-label={t("Footer")}
        sx={{
          width: "100%",
          maxWidth: 1000,
          mx: "auto",
          px: 2,
          py: 1,
          display: { xs: allLinks ? "grid" : "none", sm: "grid" },
          gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" },
          gap: { xs: 2, sm: 3 },
          textAlign: "left",
        }}
      >
        {footerGroups
          .map((group) => ({
            ...group,
            links: group.links.filter(
              (link) => !(isNativeWebView && link.href === "/download-app"),
            ),
          }))
          .map((group) => (
            <Box key={group.title}>
              <Typography
                component="h2"
                sx={{
                  fontFamily: "inherit",
                  color: "#fff",
                  fontWeight: 800,
                  fontSize: 14,
                  letterSpacing: 1,
                  textTransform: "uppercase",
                  mb: 0.75,
                }}
              >
                {t(group.title)}
              </Typography>
              <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
                {group.links.map((link) => (
                  <Box component="li" key={link.href} sx={{ mb: 0.5 }}>
                    <Link
                      href={link.href}
                      underline="hover"
                      sx={{
                        color: "#fff",
                        fontWeight: 500,
                        fontSize: 14,
                        opacity: 0.95,
                        "&:hover": { opacity: 1 },
                      }}
                    >
                      {t(link.label)}
                    </Link>
                  </Box>
                ))}
                {group.title === "Legal" && privacySettings.show && (
                  <Box component="li" sx={{ mb: 0.5 }}>
                    <Link
                      component="button"
                      type="button"
                      underline="hover"
                      onClick={privacySettings.open}
                      sx={{
                        color: "#fff",
                        fontWeight: 500,
                        fontSize: 14,
                        opacity: 0.95,
                        textAlign: "left",
                        fontFamily: "inherit",
                        "&:hover": { opacity: 1 },
                      }}
                    >
                      {t("Privacy settings")}
                    </Link>
                  </Box>
                )}
              </Box>
            </Box>
          ))}
      </Box>
      <Box component="nav" aria-label={t("Follow us")} sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: { xs: 0, sm: 2 }, px: { xs: 0.5, sm: 1 }, mt: { xs: 0, sm: 1.5 } }}>
        {socialLinks.map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            target="_blank"
            rel="noopener"
            underline="hover"
            data-ga-click={`footer_social_${label.toLowerCase()}`}
            sx={{ display: "inline-flex", alignItems: "center", gap: { xs: 0.5, sm: 0.75 }, minHeight: 44, px: { xs: 0.5, sm: 1 }, color: "#fff", fontWeight: 600, fontSize: { xs: 13, sm: 14 } }}
          >
            <Icon aria-hidden sx={{ fontSize: label === "X" ? 17 : 21 }} />
            {label}
          </Link>
        ))}
      </Box>
      <Typography variant="body2" sx={{ mt: 1.5, fontFamily: 'inherit', color: '#fff', fontWeight: 500 }}>
        © {new Date().getFullYear()} {t("Cricket Score Counter. All rights reserved.")}
      </Typography>
      <Typography variant="caption" sx={{ mt: 1, display: 'block', fontFamily: 'inherit', color: '#fff', fontWeight: 300 }}>
        {t("This site uses cookies and may serve ads by Google AdSense. By using this site, you agree to our policies.")}
      </Typography>
    </Box>
  );
};

export default Footer;
