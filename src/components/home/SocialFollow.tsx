import React from "react";
import { Box, Button, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import AuthService from "../../services/AuthService";
import { trackGAEvent } from "../../hooks/useGAClickTracking";
import { BOARD } from "../../utils/brand";
import { pushState } from "../../utils/push";
import { mayOffer } from "../../utils/pushOffer";
import { socialLinks } from "../../utils/socialLinks";
import { maySocialOffer, socialLater, socialOpened } from "../../utils/socialOffer";

/** YouTube's own "Subscribe?" question opens with the channel. */
const hrefFor = (label: string, href: string) => (label === "YouTube" ? `${href}?sub_confirmation=1` : href);

/**
 * Home: asks people who came back to follow us (when: utils/socialOffer).
 * Waits while the notifications card (PushOffer) is there: one question at a time.
 */
const SocialFollow: React.FC = () => {
  const { t } = useTranslation();
  const [show, setShow] = React.useState(false);

  React.useEffect(() => {
    let gone = false;
    if (!maySocialOffer()) return undefined;
    const pushCardFirst = AuthService.isLoggedIn() && mayOffer() ? pushState().then((s) => s === "prompt") : Promise.resolve(false);
    pushCardFirst.then((wait) => {
      if (gone || wait) return;
      setShow(true);
      trackGAEvent("social_card_view", "home_social_card");
    });
    return () => {
      gone = true;
    };
  }, []);

  if (!show) return null;

  return (
    <Box
      component="section"
      aria-labelledby="social-follow-title"
      sx={{ width: "100%", maxWidth: 1080, mx: "auto", mb: 2, p: { xs: 2, sm: 2.5 }, boxSizing: "border-box", borderRadius: "14px", textAlign: "left", color: BOARD.chalk, background: `linear-gradient(135deg, #1d4a3c 0%, ${BOARD.greenDeep} 100%)`, border: `1px solid ${BOARD.gold}` }}
    >
      <Typography id="social-follow-title" component="h2" sx={{ fontWeight: 800, fontSize: 17, lineHeight: 1.3, color: "#fff" }}>
        {t("Enjoying Cricket Score Counter?")}
      </Typography>
      <Typography sx={{ mt: 0.5, fontSize: 14.5, lineHeight: 1.5, color: "rgba(255,255,255,0.88)" }}>
        {t("Subscribe on YouTube for videos and tutorials, and follow us for new features and updates. It helps us grow.")}
      </Typography>
      <Box sx={{ mt: 1.75, display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center" }}>
        {socialLinks.map(({ href, label, Icon }) => {
          const main = label === "YouTube";
          return (
            <Button
              key={label}
              component="a"
              href={hrefFor(label, href)}
              target="_blank"
              rel="noopener"
              data-ga-click={`home_social_${label.toLowerCase()}`}
              onClick={socialOpened}
              startIcon={<Icon aria-hidden />}
              sx={{
                minHeight: { xs: 38, sm: 44 },
                px: 2,
                borderRadius: 99,
                textTransform: "none",
                fontWeight: 800,
                fontSize: 15,
                // YouTube first: the full first row on phones.
                width: { xs: main ? "100%" : "auto", sm: "auto" },
                color: main ? "#2A1F05" : "#fff",
                background: main ? `linear-gradient(180deg, #F8E3A6 0%, ${BOARD.gold} 100%)` : "rgba(255,255,255,0.08)",
                border: main ? "none" : "1px solid rgba(255,255,255,0.35)",
                "&:hover": { color: main ? "#2A1F05" : "#fff", background: main ? BOARD.gold : "rgba(255,255,255,0.16)" },
              }}
            >
              {main ? t("Subscribe on YouTube") : label}
            </Button>
          );
        })}
        <Button
          data-ga-click="home_social_later"
          onClick={() => {
            socialLater();
            setShow(false);
          }}
          sx={{ minHeight: { xs: 38, sm: 44 }, px: 2, borderRadius: 99, textTransform: "none", fontWeight: 700, fontSize: 15, color: "#fff", "&:hover": { color: "#fff", background: "rgba(255,255,255,0.1)" } }}
        >
          {t("Not now")}
        </Button>
      </Box>
    </Box>
  );
};

export default SocialFollow;
