import React from "react";
import { Box, Divider, Paper, Typography } from "@mui/material";
import { useLocation } from "react-router-dom";
import AppBar from "./AppBar";
import MetaHelmet from "./MetaHelmet";
import PageTitleWithBack from "./PageTitleWithBack";

const TermsOfUse: React.FC = () => {
  const location = useLocation();

  return (
    <>
      <MetaHelmet
        pageTitle="Terms of Use"
        canonical={location.pathname}
        description="Read the Cricket Score Counter terms of use for local match scoring, user-entered data, acceptable use, support, and third-party services."
        keywords="cricket score counter terms, terms of use, cricket scoring app terms"
      />
      <AppBar showHomeMenuItem />
      <Box
        sx={{
          flex: "1 0 auto",
          width: "100%",
          display: "flex",
          justifyContent: "center",
          background:
            "var(--app-page-gradient, linear-gradient(135deg, #43cea2 0%, #185a9d 100%))",
          pb: 4,
        }}
      >
        <Box sx={{ width: "100%", maxWidth: 940, px: { xs: 1.5, sm: 2.5 }, mt: 2 }}>
          <Paper
            elevation={0}
            sx={{
              borderRadius: 4,
              background: "#f7f5ee",
              border: "1px solid rgba(217, 180, 90, 0.35)",
              boxShadow: "0 18px 44px rgba(10, 31, 26, 0.28)",
              color: "#1d2b26",
              p: { xs: 2, sm: 3 },
            }}
          >
            <PageTitleWithBack
              titleSx={{
                color: "var(--app-accent-text, #185a9d)",
                fontWeight: 900,
                fontSize: { xs: "calc(26px * var(--app-font-scale, 1))", sm: "calc(36px * var(--app-font-scale, 1))" },
              }}
            >
              Terms of Use
            </PageTitleWithBack>
            <Typography sx={{ color: "var(--app-accent-text, #185a9d)", mb: 2 }}>
              Last updated: December 30, 2026.
            </Typography>
            <Typography sx={{ color: "var(--app-accent-text, #185a9d)", lineHeight: 1.7, mb: 2 }}>
              By using Cricket Score Counter, you agree to use the website and app responsibly for cricket scoring, score viewing, match history, and related support purposes.
            </Typography>

            <Divider sx={{ my: 2, background: "var(--app-accent-start, #43cea2)" }} />

            <Typography sx={{ fontWeight: 800, color: "var(--app-accent-text, #185a9d)", mb: 1 }}>
              Acceptable use
            </Typography>
            <Typography sx={{ color: "var(--app-accent-text, #185a9d)", lineHeight: 1.7, mb: 2 }}>
              Do not use the service to publish unlawful, abusive, misleading, or sensitive personal information. For local cricket, initials, first names, or team nicknames are usually enough for useful scorecards.
            </Typography>

            <Typography sx={{ fontWeight: 800, color: "var(--app-accent-text, #185a9d)", mb: 1 }}>
              User-entered match data
            </Typography>
            <Typography sx={{ color: "var(--app-accent-text, #185a9d)", lineHeight: 1.7, mb: 2 }}>
              Team names, player names, scores, wickets, overs, and events are entered by users. The scorer is responsible for checking accuracy during the match and correcting mistakes promptly.
            </Typography>

            <Typography sx={{ fontWeight: 800, color: "var(--app-accent-text, #185a9d)", mb: 1 }}>
              Accounts and player profiles
            </Typography>
            <Typography sx={{ color: "var(--app-accent-text, #185a9d)", lineHeight: 1.7, mb: 2 }}>
              Keep one player profile per person, use your real playing name, and keep your sign-in details to yourself. Do not create a profile pretending to be someone else, and only ask to link records that are really you. You are responsible for activity on your account.
            </Typography>

            <Typography sx={{ fontWeight: 800, color: "var(--app-accent-text, #185a9d)", mb: 1 }}>
              Adding other people
            </Typography>
            <Typography sx={{ color: "var(--app-accent-text, #185a9d)", lineHeight: 1.7, mb: 2 }}>
              When you add players to a team or tournament, only add a phone number or photo with that person's permission. If someone asks you to remove their details, please do so.
            </Typography>

            <Typography sx={{ fontWeight: 800, color: "var(--app-accent-text, #185a9d)", mb: 1 }}>
              Photos, logos and public links
            </Typography>
            <Typography sx={{ color: "var(--app-accent-text, #185a9d)", lineHeight: 1.7, mb: 2 }}>
              Only upload photos and logos you have the right to use. You keep ownership of them; you allow us to store and show them in the app and on the links you share. Public player profiles and Public tournaments can be found by anyone on the Explore page, without logging in or having a link. Link only profiles and tournaments, and the live match links organizers share, can be opened by anyone who has the link.
            </Typography>

            <Typography sx={{ fontWeight: 800, color: "var(--app-accent-text, #185a9d)", mb: 1 }}>
              Tournament visibility
            </Typography>
            <Typography sx={{ color: "var(--app-accent-text, #185a9d)", lineHeight: 1.7, mb: 2 }}>
              Organizers decide who can see their tournaments and are responsible for that choice. New tournaments are Public, which lists every player's name, scores and stats on the Explore page for anyone to see. Set a tournament to Private for junior or school events, or when players have not agreed to be listed. You can change the setting at any time from the tournament page.
            </Typography>

            <Typography sx={{ fontWeight: 800, color: "var(--app-accent-text, #185a9d)", mb: 1 }}>
              The Looking for board
            </Typography>
            <Typography sx={{ color: "var(--app-accent-text, #185a9d)", lineHeight: 1.7, mb: 2 }}>
              The board is for finding cricket players, teams, opponents, umpires and scorers. We have no tolerance for abusive, hateful, threatening or sexual content, harassment, scams, spam or advertising: such posts and replies are removed, and the accounts behind them can be banned. Post only as yourself, and do not put other people's details in a post. You can report any post or reply and block any person there. We do not check who people are, so take care: meet at a ground or another public place, do not send money to people you do not know, and involve a parent or guardian for anyone under 18.
            </Typography>

            <Typography sx={{ fontWeight: 800, color: "var(--app-accent-text, #185a9d)", mb: 1 }}>
              Player auctions
            </Typography>
            <Typography sx={{ color: "var(--app-accent-text, #185a9d)", lineHeight: 1.7, mb: 2 }}>
              Player auctions share out the players of a tournament between its teams. Amounts are only counted: no money moves through Cricket Score Counter, and we are not part of any agreement or payment between organizers, teams and players. Guessing prices is a free game without prizes from us. Do not use auctions for gambling. Organizers are responsible for having the permission of the players they add, and of a parent or guardian for anyone under 18.
            </Typography>

            <Typography sx={{ fontWeight: 800, color: "var(--app-accent-text, #185a9d)", mb: 1 }}>
              Moderation
            </Typography>
            <Typography sx={{ color: "var(--app-accent-text, #185a9d)", lineHeight: 1.7, mb: 2 }}>
              We may suspend a player profile, or remove tournaments, matches, photos or other content, if they break these terms, contain spam or abusive material, or put someone at risk. Where we can, we will tell the account owner why.
            </Typography>

            <Typography sx={{ fontWeight: 800, color: "var(--app-accent-text, #185a9d)", mb: 1 }}>
              Free features and the planned Premium plan
            </Typography>
            <Typography sx={{ color: "var(--app-accent-text, #185a9d)", lineHeight: 1.7, mb: 2 }}>
              Cricket Score Counter is free to use today. We plan to offer an optional paid Premium plan with extras such as no ads, a career profile across all tournaments, form charts, tournament records and advanced stats. Until it launches these features are free for everyone, and they are marked "Premium · free now" in the app. We will announce Premium in the app before any feature becomes paid, nobody will be charged without choosing to subscribe, and your existing matches and basic stats will not be deleted if you don't. See <a href="/premium">what's planned</a>.
            </Typography>

            <Typography sx={{ fontWeight: 800, color: "var(--app-accent-text, #185a9d)", mb: 1 }}>
              Going live on YouTube
            </Typography>
            <Typography sx={{ color: "var(--app-accent-text, #185a9d)", lineHeight: 1.7, mb: 2 }}>
              Going live on YouTube and showing YouTube videos in Cricket Score Counter use YouTube API Services. By using these features you agree to be bound by the <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">YouTube Terms of Service</a>. You are responsible for what you stream, and for having the permission of the people you film, and of a parent or guardian for anyone under 18. Our <a href="/privacy-policy">Privacy Policy</a> explains how the access to your YouTube account is used and how to remove it.
            </Typography>

            <Typography sx={{ fontWeight: 800, color: "var(--app-accent-text, #185a9d)", mb: 1 }}>
              Availability
            </Typography>
            <Typography sx={{ color: "var(--app-accent-text, #185a9d)", lineHeight: 1.7, mb: 2 }}>
              We aim to keep the site simple and reliable, but we cannot guarantee uninterrupted access. Network issues, browser settings, hosting changes, and third-party services may affect live score updates.
            </Typography>

            <Typography sx={{ fontWeight: 800, color: "var(--app-accent-text, #185a9d)", mb: 1 }}>
              Third-party services
            </Typography>
            <Typography sx={{ color: "var(--app-accent-text, #185a9d)", lineHeight: 1.7, mb: 2 }}>
              The site may use third-party tools for analytics, ads, hosting, and app distribution. These services operate under their own terms and privacy policies.
            </Typography>

            <Typography sx={{ fontWeight: 800, color: "var(--app-accent-text, #185a9d)", mb: 1 }}>
              Contact
            </Typography>
            <Typography sx={{ color: "var(--app-accent-text, #185a9d)", lineHeight: 1.7 }}>
              Questions about these terms can be sent to <a href="mailto:gotimonik1@gmail.com">gotimonik1@gmail.com</a> or <a href="tel:+918128313138">+91 8128313138</a>.
            </Typography>
          </Paper>
        </Box>
      </Box>
    </>
  );
};

export default TermsOfUse;
