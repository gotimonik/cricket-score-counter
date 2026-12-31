import React from "react";
import { Helmet } from "react-helmet";
import { useParams } from "react-router-dom";
import { saveScreenSettings, useOverlayChannel } from "../utils/overlayChannel";
import { overlayLook } from "../utils/overlayThemes";
import { sponsorLook, SponsorLookContext } from "../utils/sponsorLooks";
import { sponsorTitle } from "../utils/sponsors";
import { loadSponsorFiles, unlockSponsorSound } from "../utils/sponsorSound";
import SponsorLogo from "./tournament/SponsorLogo";
import StreamOverlay from "./StreamOverlay";
import { TV_BASE } from "./streamOverlay/TvBackdrop";

/**
 * /screen/<token> — the big screen of a tournament, for a projector or LED
 * wall at the ground: the match that is on, and the next one by itself. The
 * same picture as TV view, plus the sponsors' sounds and videos. The token is
 * private (GET /tournaments/:id/screen-link). It starts with a tap, because
 * browsers only play sound and go full screen after one.
 */

/** The computer must not fall asleep in the middle of a match. */
const useStayAwake = (on: boolean) => {
  React.useEffect(() => {
    if (!on) return undefined;
    type Lock = { release: () => Promise<void> };
    const wake = (navigator as unknown as { wakeLock?: { request: (kind: "screen") => Promise<Lock> } }).wakeLock;
    let lock: Lock | null = null;
    let ended = false;
    const hold = () => {
      if (!wake || document.visibilityState !== "visible") return;
      wake
        .request("screen")
        .then((l) => {
          if (ended) void l.release().catch(() => undefined);
          else lock = l;
        })
        .catch(() => undefined);
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      ended = true;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release().catch(() => undefined);
    };
  }, [on]);
};

const BigScreenPage: React.FC = () => {
  const { token = "" } = useParams();
  const { valid, match, info } = useOverlayChannel(token, "tournament");
  const [started, setStarted] = React.useState(false);
  const look = React.useMemo(() => sponsorLook(info?.screen?.sponsorLook, overlayLook(info?.screen?.theme)), [info?.screen?.sponsorLook, info?.screen?.theme]);
  useStayAwake(started);
  const sponsors = info?.sponsors;
  // Again with every answer: only what is new is loaded.
  React.useEffect(() => {
    if (sponsors) void loadSponsorFiles(sponsors);
  }, [sponsors]);

  const start = () => {
    unlockSponsorSound();
    void document.documentElement.requestFullscreen?.()?.catch(() => undefined);
    setStarted(true);
  };

  if (started && match) return <StreamOverlay key={match.code} tv bigScreen match={match} commentaryOff={info?.commentaryOff} screen={info?.screen} onScreenChange={(change) => saveScreenSettings(token, change)} />;
  const text = !valid
    ? "This big screen link isn't valid. Copy it again from the tournament's page."
    : started
      ? "The score shows here when the first match starts."
      : "Tap to start. The screen goes full size and the sponsors' sound is on.";
  return (
    <div style={{ minHeight: "100vh", boxSizing: "border-box", padding: "5vmin", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3vmin", textAlign: "center", background: `radial-gradient(ellipse at 50% 30%, #1f5443 0%, ${TV_BASE} 75%)`, color: "#fff", fontFamily: "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" }}>
      <Helmet>
        <title>{info?.name ? `${info.name} · Big screen` : "Big screen"}</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      {info?.logoUrl && <img src={info.logoUrl} alt="" style={{ width: "18vmin", height: "18vmin", borderRadius: "50%", objectFit: "cover", background: "#fff" }} />}
      {info?.name && <div style={{ fontSize: "clamp(26px, 7vmin, 84px)", lineHeight: 1.1, fontWeight: 900, overflowWrap: "anywhere" }}>{info.name}</div>}
      <div role="status" style={{ fontSize: "clamp(16px, 2.6vmin, 32px)", fontWeight: 700, color: "rgba(255,255,255,0.8)" }}>{text}</div>
      {valid && !started && (
        <button type="button" onClick={start} data-ga-click="big_screen_start" style={{ border: 0, borderRadius: 99, padding: "0.8em 1.8em", font: "inherit", fontSize: "clamp(18px, 3vmin, 36px)", fontWeight: 900, cursor: "pointer", background: "linear-gradient(180deg, #F6E1A2 0%, #D9B45A 100%)", color: "#0F2E25" }}>
          Start big screen
        </button>
      )}
      {started && sponsors && sponsors.length > 0 && (
        <SponsorLookContext.Provider value={look}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "2.5vmin" }}>
          {sponsors.map((s) => (
            <div key={s.id} style={{ width: "34vmin" }}>
              <SponsorLogo sponsor={s} height={128} pad={10} frame={5} nameSize={26} />
              <div style={{ marginTop: 10, fontSize: 16, fontWeight: 800, overflowWrap: "anywhere", color: look.ink }}>{sponsorTitle(s)}</div>
            </div>
          ))}
        </div>
        </SponsorLookContext.Provider>
      )}
    </div>
  );
};

export default BigScreenPage;
