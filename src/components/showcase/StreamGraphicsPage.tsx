import React from "react";
import { Box, Button, Typography } from "@mui/material";
import { DEMO_CARDS, DEMO_MOMENTS, DEMO_TEAMS } from "../../utils/overlayDemo";
import { OVERLAY_DESIGNS } from "../../utils/overlayDesigns";
import { OVERLAY_THEMES } from "../../utils/overlayThemes";
import { PANEL_ACTIONS } from "../../utils/panelKeys";
import { drawThumbnail, THUMBNAIL_DESIGNS, thumbnailBlob, type ThumbnailDesign } from "../../utils/streamThumbnail";
import { A, AuctionFrame, inAuction, LinkButton } from "../auction/kit";
import MetaHelmet from "../MetaHelmet";
import { Drawn, Figures, Hero, More, Playground, Points, Questions, Section, Steps } from "./parts";
import StreamStudio from "./StreamStudio";

const cards = DEMO_CARDS.reduce((n, g) => n + g.cards.length, 0);

const SETUP = [
  ["Score a match with player names", "Sign in, start a match and add the players. The graphics use their names for batters, bowlers and cards."],
  ["Copy your overlay link", "Open the match, tap Share, then \"Show score on your live stream\". The link is private: only you can put your match on a video."],
  ["Add it to your streaming program", "OBS or Streamlabs: add a source, choose Browser, paste the link and set 1920 wide and 1080 high. Put it above your camera."],
  ["Pick a design", "On the scoring screen tap \"Show on stream\" and choose one. It changes on your video at once, and you can change it during the match."],
  ["Go live", "Keep scoring as you always do. Every ball shows on the video by itself."],
] as const;

const EXTRAS = [
  ["One link for every match", "Choose \"Every match I score\" and set the link up once. It always shows the match you are scoring and moves on to your next one."],
  ["Cards that open by themselves", "Match starting soon, innings break and result need no button. In a tournament the next matches take turns with them."],
  ["Your own colours", `${OVERLAY_THEMES.length} colour themes, or your team's exact colour. Every colour works with every shape.`],
  ["Anywhere on the picture", "Drag the bar where you want it, make it bigger or smaller, or put it at the top."],
  ["Wide or upright", "The same link fits a YouTube video, a square one and an upright one for Shorts and Reels."],
  ["Sponsors on the stream", "In a tournament the sponsors' logos take turns next to the score, and one tap shows them all."],
  ["TV view, without streaming", "Put the match on a TV or a projector at the ground: the same graphics, full screen. Anyone watching the match can open it."],
  ["No see-through layer?", "If your app can't show see-through pages, give the overlay a green or blue background and let the app take it out."],
] as const;

const QUESTIONS = [
  ["Is it free?", "Yes. Every design, animation and card on this page is free."],
  ["Which programs does it work with?", "Any program that can show a web page on top of a video: OBS Studio, Streamlabs, vMix and others on a computer, and phone apps with a web overlay, such as Prism Live Studio."],
  ["Do I need two devices?", "One person scores on a phone. The stream runs on a computer or another phone. They only need the internet, not the same network."],
  ["Why don't I see the overlay link?", "The link is for the person who scores the match, or the organizer of the tournament, and only for matches with player names. Sign in with the account you score with."],
  ["Can someone else use my link?", "Only if you give it to them. Anyone who has it can show your score, so keep it private."],
  ["Do the keys of the control panel work while OBS is in front?", "No. They work while the control panel is the active window. In OBS you can add the panel as a dock, and in Chrome or Edge it can stay on top of other windows."],
  ["Can I show the score without a video?", "Yes. Open TV view on a big screen, or give the overlay a solid background."],
] as const;

const thumbnail = (design: ThumbnailDesign, theme: string) => async () =>
  thumbnailBlob(await drawThumbnail({ team1: DEMO_TEAMS[0], team2: DEMO_TEAMS[1], title: "Sunday Premier League", detail: "Final, Sunday 4 pm", design, theme }));
const THUMB_THEMES = ["classic", "royal", "crimson", "violet"];

/** /stream-graphics -- everything that can be put on a live stream, to try out. */
const StreamGraphicsPage: React.FC = () => (
  <>
    <MetaHelmet
      pageTitle="Cricket score overlay for OBS and YouTube: free graphics catalogue"
      description={`Put your live cricket score on YouTube or Facebook. Try ${OVERLAY_DESIGNS.length} free score bar designs, wicket and six animations, player cards and graphs for OBS, Streamlabs, vMix and Prism.`}
      canonical="/stream-graphics"
    />
    <AuctionFrame title="Stream graphics" back="/" wide>
      <Box sx={{ display: "grid", gap: { xs: 2, sm: 2.5 }, gridTemplateColumns: "minmax(0,1fr)" }}>
        <Hero
          title="Your local match, with graphics like on TV"
          text="You score on your phone. The score, the animations and the cards appear on your YouTube or Facebook video by themselves. Try all of them here, on the real thing."
          actions={
            <>
              <Button variant="contained" color="secondary" size="large" href="#try" sx={{ minHeight: { xs: 46, sm: 54 }, fontSize: { xs: 15, sm: 17 } }}>Try the graphics</Button>
              <Button size="large" href="#setup" sx={{ minHeight: { xs: 46, sm: 54 }, fontSize: { xs: 15, sm: 17 }, color: "#fff", border: "1.5px solid rgba(255,255,255,.55)" }}>How to set it up</Button>
            </>
          }
          aside={<Figures items={[[String(OVERLAY_DESIGNS.length), "ready-made score bars"], [String(DEMO_MOMENTS.length), "animations"], [String(cards), "cards and graphs"], ["Free", "for every match"]]} />}
        />

        <Section id="try" title="Try them on a match" text={`${DEMO_TEAMS[0]} against ${DEMO_TEAMS[1]}, two teams we made up. Tap a design, an animation or a card, and see it on the picture the way your viewers would.`} sx={{ overflow: "visible" }}>
          <Playground height={{ xs: 900, md: 700 }}><StreamStudio /></Playground>
        </Section>

        <Section id="setup" title="On your stream in five steps">
          <Steps items={SETUP} />
          <Box sx={{ mt: 2.5, display: "flex", flexWrap: "wrap", gap: 1 }}>
            <LinkButton to="/create-game" variant="contained" color="secondary">Score a match</LinkButton>
            <LinkButton to="/tournaments" variant="outlined">Start a tournament</LinkButton>
          </Box>
        </Section>

        <Section title="And everything around it">
          <Points items={EXTRAS} />
        </Section>

        <Section title="A control panel for whoever runs the stream" text={`${PANEL_ACTIONS.filter((a) => !a.bigScreen).length} buttons put cards on the video from the computer, so the scorer can keep scoring. Each button has a key, and you can change the keys. Open it from Share, next to the overlay link.`}>
          <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", columnGap: 3, gridTemplateColumns: { xs: "repeat(auto-fill, minmax(150px, 1fr))", sm: "repeat(auto-fill, minmax(190px, 1fr))" } }}>
            {PANEL_ACTIONS.map((a) => (
              <Box component="li" key={a.id} sx={{ display: "flex", alignItems: "center", gap: 1.25, py: 0.75, borderTop: `1px solid ${A.line}`, fontSize: 15.5, color: A.ink }}>
                <Box component="kbd" sx={{ flex: "none", minWidth: 32, height: 32, display: "grid", placeItems: "center", borderRadius: "7px", border: "1px solid #c3d2cb", borderBottomWidth: 3, background: "#f3f7f5", fontFamily: "inherit", fontWeight: 800, fontSize: 15 }}>{a.key}</Box>
                {a.label}
              </Box>
            ))}
          </Box>
        </Section>

        <Section title="A picture for YouTube, already made" text="Every stream needs a thumbnail. The app draws one from your match in the right size (1280 x 720), in your colours, with your own photo if you like. Four designs:">
          <Box sx={{ display: "grid", gap: 1.75, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))" } }}>
            {THUMBNAIL_DESIGNS.map((d, i) => <Drawn key={d.id} draw={thumbnail(d.id, THUMB_THEMES[i])} ratio="16 / 9" alt={`Thumbnail "${d.label}": ${DEMO_TEAMS[0]} against ${DEMO_TEAMS[1]}, Sunday Premier League, final`} label={d.label} />)}
          </Box>
        </Section>

        <Section title="Also for a player auction" text="Auctions have their own layer for the video and a full-screen view for the hall, with the player, the price and the bidding teams.">
          <LinkButton to="/player-auction" variant="outlined">See the auction tour</LinkButton>
        </Section>

        <Questions items={QUESTIONS} />
        <Typography sx={{ color: A.text, fontSize: 14 }}>OBS, Streamlabs, vMix, Prism Live Studio, YouTube and Facebook belong to their owners, who have nothing to do with this page.</Typography>
        <More not="/stream-graphics" />
      </Box>
    </AuctionFrame>
  </>
);

export default inAuction(StreamGraphicsPage);
