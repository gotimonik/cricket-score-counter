import React from "react";
import { Box, Paper, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import MetaHelmet from "./MetaHelmet";
import AppBar from "./AppBar";
import PageTitleWithBack from "./PageTitleWithBack";

const PrivacyPolicy: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
  return (
    <>
      <MetaHelmet
        pageTitle={t("Privacy Policy")}
        canonical={location.pathname}
        description={t(
          "Read the Cricket Score Counter privacy policy, including cookies, analytics, ads, and data usage details.",
        )}
        keywords="cricket score counter privacy policy, cookies policy, adsense policy, analytics policy"
      />
      <AppBar showHomeMenuItem />
      <Box
        sx={{
          flex: "1 0 auto",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          background:
            "var(--app-page-gradient, linear-gradient(135deg, #43cea2 0%, #185a9d 100%))",
          pb: 4,
        }}
      >
        <Box
          sx={{ width: "100%", maxWidth: 900, px: { xs: 1.5, sm: 2.5 }, mt: 2 }}
        >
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
                fontSize: {
                  xs: "calc(26px * var(--app-font-scale, 1))",
                  sm: "calc(34px * var(--app-font-scale, 1))",
                },
              }}
            >
              {t("Privacy Policy")}
            </PageTitleWithBack>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "This Privacy Policy explains how Cricket Score Counter collects, uses, and protects your information.",
              )}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t("Last updated: December 30, 2026.")}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Information Collection")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "We collect non-personal information such as browser type, device, and usage statistics. We collect personal information only when you or another user provide it, for example when you create an account or player profile, or when an organizer adds you to a team.",
              )}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "When you create or view a match, the app may process match details such as team names, player names, scores, overs, wickets, and scoring events so the scoreboard and match history can work correctly.",
              )}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("How We Use Information")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "We use information to provide live scoring, improve app reliability, understand page usage, prevent abuse, and respond to support requests.",
              )}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Player Profiles")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "If you create a player profile, we store your name, @username and, if you add them, your photo, playing role, city, batting style and bowling style. From the matches you are named in we calculate career statistics, achievements and milestones, records such as your best scores and bowling figures, form and analysis, and head-to-head comparisons with players you have faced.",
              )}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "You choose who can see your profile in your player profile settings, and you can change it at any time. Public (the default): anyone can find your profile and stats on the Explore page and in organizer search, without logging in. Link only: your profile is not listed, but anyone with your link or your exact @username can open it. Hidden: only you can see your profile and stats, and your share link stops working. Your email address and phone number are never shown on your profile.",
              )}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Players Added by Organizers")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "Tournament organizers and scorers can add players to their teams by name, and may add a phone number to reach the player. Organizers should only add someone's phone number with their permission. If you have an account, you can ask to link a record an organizer made for you to your own profile; the organizer who created it approves the request. To have a record about you corrected or removed, contact the organizer or email us.",
              )}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "When you are added to a team, or someone responds to a request you made, we show you a notification in the app. If you follow a player, a tournament or a match, we save what you follow and tell you about it: in the app and, if you allow notifications in our iOS or Android app, on your phone. In the same way we send you a few reminders about your own cricket: your figures after a match, a tournament that starts tomorrow, a match left unfinished, and new posts in the city on your player profile. To do that we store a notification token and the time zone of your phone, so nothing comes at night, and send the message through Apple or Google (Firebase Cloud Messaging). You can unfollow or switch alerts off in Account Settings, turn notifications off in your phone's settings, and signing out removes the token. Deleting your account deletes all of this.",
              )}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Tournament Visibility")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "Organizers choose who can see each tournament, and can change it at any time from the tournament page. Public (the default): the tournament is listed on the Explore page, and anyone can see its points table, results, scorecards, squads and player stats without logging in. This includes the names of players an organizer added who do not have an account. Link only: the tournament is not listed, but anyone with its link can open it. Private: only the organizer and players in its squads can see it.",
              )}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "Matches from a Private tournament only count towards a player's career stats when that player views their own profile; other people do not see them. Tournaments created before visibility settings existed are Public, and their organizers can change this at any time.",
              )}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Location and Maps")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "When you choose a ground on the map you can tap \"My location\". Only then, and only if you allow it, the app asks your device where you are, to move the map there. We do not receive or store that position. If you save a place, we store the spot under the pin with the tournament or post, and anyone who can see it can see that place. If you search for a place, our server passes the words you typed and roughly which part of the world the map shows to a place search (Photon), without your name or IP address. The map comes from OpenFreeMap, which receives your IP address and the area of the map you look at. Your device remembers the last place you chose, to open the map there next time.",
              )}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Shared Match Links")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "Every tournament match has a permanent watch link the organizer can share. Anyone with the link can see the tournament name, team names and logos, the score, the scorecard and the result, without logging in. While a match is being scored, the latest score is saved at the end of every over so the link keeps working if the scorer goes offline. Phone numbers and email addresses are not included.",
              )}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "Organizers can invite people to score their tournament's matches. Invited scorers can see the tournament, its teams, squads and scores, even if it is Private, but not phone numbers. The organizer sees the account name of each scorer and can remove them at any time. A live match can also be handed to another phone with a one-time link. To make sure only one phone scores a match at a time, the scoring phone sends us a random id, which we never show to anyone.",
              )}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Photos and Logos")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "Profile photos, team logos and tournament logos you upload are resized on your device before they are sent. They are stored by our image storage provider (Vercel Blob) and served from a public web address, so anyone with that address can open the image. Do not upload images you do not have the right to share.",
              )}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Live Streaming From the App")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "If you choose to go live from the Android or iPhone app, it uses your camera and microphone while that screen is open. The video and sound go directly from your phone to the streaming service you chose, such as YouTube; we do not receive or store them. For an instant replay, the app keeps the last few seconds of the video on your phone and replaces them all the time. Your stream key stays on your phone and is only saved, encrypted, if you ask the app to remember it. Get permission from the people you film, and from a parent or guardian for children.",
              )}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "In the Android or iPhone app you can connect your Google account to go live on your YouTube channel without a stream key. This uses YouTube API Services. The app uses the access only to create the live stream you ask for, set its thumbnail, send your video to it, and end it; it does not read your other videos, subscribers or messages. Google gives the access directly to your phone, and we do not receive or store it on our servers. Your phone remembers which account you chose. On an iPhone it also keeps the access, encrypted, until you choose Sign out on the camera screen. You can take the access away at any time in your Google security settings: https://security.google.com/settings/security/permissions. The YouTube Terms of Service (https://www.youtube.com/t/terms) and the Google Privacy Policy (https://policies.google.com/privacy) apply.",
              )}
            </Typography>
            {/* Read by Google's reviewers (OAuth verification of the youtube scope): keep it. */}
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "Cricket Score Counter's use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements.",
              )}{" "}
              {t(
                "We use it only for the live stream you start. We do not sell it, use it for ads or to train AI models, or let people read it.",
              )}{" "}
              <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">
                Google API Services User Data Policy
              </a>
              {" · "}
              <a href="https://security.google.com/settings/security/permissions" target="_blank" rel="noopener noreferrer">
                {t("Remove the access")}
              </a>
              {" · "}
              <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">
                Google Privacy Policy
              </a>
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("The Looking For Board")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "If you post on the Looking for board, anyone can see the post, with your name, the city or area, and a link to your player profile if it isn't private. A phone number you add is never shown on the board: only people who reply to you can see it. Your reply, with your phone number if you add one, is shown only to the person who posted. When something is reported, our administrators can read the post, the reported reply and the accounts involved. Posts and their replies are deleted about 60 days after the post ends, when you delete the post, or when you delete your account. People you block are kept in your account until you unblock them.",
              )}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Player Auctions")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "If you put your name in for a player auction, the organizer and the helpers they choose see everything you fill in, including your phone number, your answers and your payment reference. Once the organizer accepts you, anyone who can open the auction sees your name, photo, city or area, playing details and the price you were sold for, also on the big screen and on live video. Your phone number is never shown there. Entry fees are paid directly to the organizer; we do not process or receive the money. If you guess prices while watching, the name you enter is shown on the list of best guessers. The organizer can remove you at any time, and deleting an auction deletes its players and their details. When you delete your account, your phone number, photo and details are removed from auctions you entered while signed in, and only your name and result remain.",
              )}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Cookies and Ads")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "We use cookies to improve your experience. We may serve ads by Google AdSense, which may use cookies to personalize ads.",
              )}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "Google and its partners may use cookies or similar technologies to serve and measure ads. You can manage ad personalization through your Google ad settings and your browser cookie controls.",
              )}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "In the Android and iOS apps, ads are served by Google AdMob. AdMob may also let other ad networks compete to show an ad, currently Unity Ads and Meta Audience Network. These services may use your device's advertising identifier, IP address and information about the device and how ads are viewed, to show, measure and personalize ads and to prevent fraud. You can reset or limit your advertising identifier in your phone's settings.",
              )}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "If you are in the European Economic Area, the United Kingdom or Switzerland, we ask for your consent before personalized ads are shown, and in US states with privacy laws you can opt out of the sale or sharing of your data. You can change your choice at any time with the Privacy settings link at the bottom of the page.",
              )}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Third-Party Services")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "We use third-party services to run the app: hosting for our servers, a database provider, Vercel Blob for images, an email and SMS provider to send sign-in and verification codes, Google and Apple for sign-in if you choose them, Google Analytics, and Google AdSense and AdMob (with Unity Ads and Meta Audience Network through AdMob) for ads. These services process information on our behalf or under their own privacy policies.",
              )}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Administrators and Moderation")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "A small number of Cricket Score Counter administrators can view accounts, player profiles, tournaments and matches, including the email addresses and phone numbers linked to them. They use this only to provide support, prevent spam and abuse, and enforce our Terms of Use. Administrators can suspend a player profile (hiding it from public view), ban an account (it can no longer sign in), hide a tournament from public view, stop a match from showing as live, or delete tournaments and matches that break the Terms. Every such action is logged.",
              )}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Payments (Planned)")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "Cricket Score Counter is free today. If we introduce the optional Premium plan, payments will be handled by the app stores (Apple App Store, Google Play) or a payment provider on the website. We will not see or store your full card details. We will update this policy before any payments start.",
              )}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Data Retention and Control")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "Some match information may be stored locally on your device or handled by our scoring service while a match is active. You can clear browser storage to remove local match history from your device.",
              )}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Accounts and Deleting Your Data")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "If you create an account, we store your name, email address or phone number, a securely hashed password (if you set one), and the matches, tournaments, teams and players you save, so you can access them on any device. If you sign in with Google or Apple, we receive only your name, email address (with Apple, this may be a private relay address) and an account identifier from that provider.",
              )}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "You can permanently delete your account at any time from Account Settings in the app or website. Deletion is immediate: your account and all data linked to it are erased from our servers and cannot be recovered. This includes your player profile and photo, the tournaments, teams and matches you created, images you uploaded, your notifications and requests. If you had linked a record an organizer created, it goes back to being their record, without the details you added. Matches other people scored that include your name stay in their records. If you can't log in, email us and we will delete it for you.",
              )}{" "}
              <a href="/delete-account">{t("How to delete your account")}</a>.
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Children and Local Matches")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t(
                "Cricket Score Counter is a general scoring utility. Accounts and player profiles are intended for people aged 13 and over. When scoring for junior players, use first names, initials or nicknames, and leave phone numbers and photos out. Because tournaments are Public by default, organizers of junior or school tournaments should set them to Private so players' names and stats are not listed for everyone. Avoid entering sensitive personal details for anyone; first names, initials, or team nicknames are usually enough for local scorecards.",
              )}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Your Consent")}
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {t("By using our site, you consent to our privacy policy.")}
            </Typography>
            <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
              {t("Contact")}
            </Typography>
            <Typography variant="body1">
              {t("If you have questions, contact us at")}{" "}
              <a href="mailto:gotimonik1@gmail.com">gotimonik1@gmail.com</a>{" "}
              {t("or")} <a href="tel:+918128313138">+91 8128313138</a>.
            </Typography>
          </Paper>
        </Box>
      </Box>
    </>
  );
};

export default PrivacyPolicy;
