import React from "react";
import { sponsorTitle, SPONSOR_ROLES, type Sponsor, type SponsorCue } from "../../utils/sponsors";
import { playSponsorSound, playVideo, readyFile } from "../../utils/sponsorSound";
import SponsorLogo from "../tournament/SponsorLogo";
import Fit from "./Fit";
import { ACCENT, cutRight, HI, HI_BAR, HI_INK, ON_HI } from "./look";

/**
 * A sponsor plays: on a four, six, wicket or drinks break by itself, or when
 * whoever runs the screen presses its button. First the big word, then the
 * sponsor's video, photo or logo with its sound. Nothing here covers the score.
 */

const WORDS: Record<SponsorCue, string> = { four: "FOUR", six: "SIX", wicket: "WICKET", drinks: "DRINKS BREAK" };
/** The word alone, before the sponsor. */
const WORD_MS = 1500;
/** On screen at least this long, also without a video or sound. */
export const SPONSOR_MIN_MS = 6000;
/** Uploads are up to 30 seconds; a clip that hangs must not stay over the match. */
export const SPONSOR_MAX_MS = 34_000;

const KEYFRAMES = `
@keyframes cscAdTurn{to{transform:translate(-50%,-50%) rotate(360deg)}}
@keyframes cscAdWord{0%{opacity:0;transform:scale(.3) rotate(-6deg)}45%{opacity:1;transform:scale(1.12) rotate(1deg)}62%{transform:scale(.97)}80%{opacity:1;transform:none}100%{opacity:0;transform:scale(1.5)}}
@keyframes cscAdRing{0%{opacity:.9;transform:translate(-50%,-50%) scale(.1)}100%{opacity:0;transform:translate(-50%,-50%) scale(1)}}
@keyframes cscAdIn{from{opacity:0;transform:scale(.92)}to{opacity:1;transform:none}}
@keyframes cscAdUp{from{opacity:0;transform:translateY(40%)}to{opacity:1;transform:none}}
`;

interface Props {
  sponsor: Sponsor;
  /** What happened; none when it was started by hand. */
  cue?: SponsorCue;
  /** "Rohit 45* (30)". */
  detail?: string;
  width: number;
  height: number;
  /** Video and sound files play; off: a still picture (live streams). */
  moving: boolean;
  sound: boolean;
  onDone: () => void;
}

const SponsorBreak: React.FC<Props> = ({ sponsor, cue, detail = "", width, height, moving, sound, onDone }) => {
  const [word, setWord] = React.useState(Boolean(cue));
  const [videoFailed, setVideoFailed] = React.useState(false);
  const [photoFailed, setPhotoFailed] = React.useState(false);
  const videoUrl = moving && !videoFailed ? sponsor.videoUrl ?? "" : "";
  const photoUrl = photoFailed ? "" : sponsor.photoUrl ?? "";
  const soundUrl = moving && sound ? sponsor.audioUrl ?? "" : "";

  const [minOver, setMinOver] = React.useState(false);
  const [soundOver, setSoundOver] = React.useState(!soundUrl);
  const [videoOver, setVideoOver] = React.useState(false);
  const doneRef = React.useRef(onDone);
  doneRef.current = onDone;

  React.useEffect(() => {
    const timers = [
      window.setTimeout(() => setWord(false), WORD_MS),
      window.setTimeout(() => setMinOver(true), SPONSOR_MIN_MS),
      window.setTimeout(() => doneRef.current(), SPONSOR_MAX_MS),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);
  // What it starts with counts: turning the sound on or off doesn't start it again.
  React.useEffect(() => (soundUrl ? playSponsorSound(soundUrl, () => setSoundOver(true)) : undefined), [soundUrl]);
  React.useEffect(() => {
    if (minOver && soundOver && (videoOver || !videoUrl)) doneRef.current();
  }, [minOver, soundOver, videoOver, videoUrl]);

  const videoRef = React.useRef<HTMLVideoElement>(null);
  React.useEffect(() => {
    const video = videoRef.current;
    if (word || !video) return undefined;
    let gone = false;
    void playVideo(video).then((ok) => !ok && !gone && setVideoFailed(true));
    return () => {
      gone = true;
      video.pause();
    };
  }, [word, videoUrl]);

  // Everything is sized by the box, so it looks the same on a phone and a wall.
  const u = Math.min(width / 16, height / 8);
  const wicket = cue === "wicket";
  const background = wicket ? "linear-gradient(120deg, #b71c1c 0%, #3d0a0a 100%)" : ACCENT;
  const title = (cue && SPONSOR_ROLES.find((r) => r.id === cue)?.label) || sponsorTitle(sponsor) || "Sponsor";
  const bar = u * 1.5;
  const head = u * 0.95;
  const showsLogoOnly = !videoUrl && !photoUrl;
  const caps: React.CSSProperties = { fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase" };

  return (
    <div data-testid="sponsor-break" data-cue={cue ?? ""} style={{ position: "relative", width, height, overflow: "hidden", background, color: "#fff" }}>
      <style>{KEYFRAMES}</style>
      <div
        aria-hidden
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: (width + height) * 1.1,
          height: (width + height) * 1.1,
          transform: "translate(-50%,-50%)",
          background: `repeating-conic-gradient(${HI} 0deg 7deg, transparent 7deg 20deg)`,
          opacity: 0.16,
          animation: "cscAdTurn 40s linear infinite",
        }}
      />
      {word && cue ? (
        <>
          {[0, 0.18, 0.36].map((wait) => (
            <span
              key={wait}
              aria-hidden
              style={{ position: "absolute", left: "50%", top: "50%", width: width * 1.2, height: width * 1.2, borderRadius: "50%", border: `${u * 0.18}px solid ${HI}`, boxSizing: "border-box", opacity: 0, animation: `cscAdRing 1100ms ${wait}s ease-out both` }}
            />
          ))}
          <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", padding: `0 ${u}px`, animation: `cscAdWord ${WORD_MS}ms ease-in-out both` }}>
            <Fit style={{ width: "100%", textAlign: "center", fontSize: u * (cue === "drinks" ? 2.1 : 4.2), lineHeight: 1.05, fontWeight: 900, letterSpacing: "0.02em", color: "#fff", textShadow: `0 ${u * 0.1}px 0 rgba(0,0,0,0.45)` }}>{WORDS[cue]}</Fit>
          </div>
        </>
      ) : (
        <>
          <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: head, display: "flex", alignItems: "center", background: "rgba(0,0,0,0.42)" }}>
            <Fit style={{ ...caps, flex: "0 1 auto", maxWidth: "62%", boxSizing: "border-box", height: head, lineHeight: `${head}px`, padding: `0 ${u * 0.9}px 0 ${u * 0.5}px`, background: HI_BAR, color: ON_HI, fontSize: u * 0.5, clipPath: cutRight(u * 0.4) }}>
              {cue ? WORDS[cue] : title}
            </Fit>
            {detail && <Fit style={{ flex: 1, padding: `0 ${u * 0.4}px`, textAlign: "right", fontSize: u * 0.42, fontWeight: 800 }}>{detail}</Fit>}
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, top: head, bottom: bar, display: "grid", placeItems: "center", animation: "cscAdIn 420ms cubic-bezier(.2,.8,.2,1) both" }}>
            {videoUrl ? (
              <video
                ref={videoRef}
                data-testid="sponsor-video"
                src={readyFile(videoUrl)}
                poster={photoUrl || undefined}
                muted={!sound || Boolean(soundUrl)}
                playsInline
                preload="auto"
                onError={() => setVideoFailed(true)}
                onEnded={(e) => {
                  setVideoOver(true);
                  // The sound is longer: once more, so the picture keeps moving.
                  if (!soundOver) void playVideo(e.currentTarget);
                }}
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }}
              />
            ) : photoUrl ? (
              <img src={readyFile(photoUrl)} alt={sponsor.name} onError={() => setPhotoFailed(true)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }} />
            ) : (
              <SponsorLogo
                sponsor={sponsor}
                height={(height - head - bar) * 0.82}
                width={Math.min(width * 0.8, (height - head - bar) * 1.8)}
                pad={u * 0.3}
                style={{ borderRadius: u * 0.2, boxShadow: "0 12px 40px rgba(0,0,0,0.45)" }}
                name={<Fit lines={2} style={{ width: "100%", textAlign: "center", fontSize: u * 1.4, fontWeight: 900, color: "#0F2E25" }}>{sponsor.name}</Fit>}
              />
            )}
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: bar, boxSizing: "border-box", padding: `0 ${u * 0.5}px`, display: "flex", alignItems: "center", justifyContent: showsLogoOnly ? "center" : "flex-start", gap: u * 0.4, background: "rgba(0,0,0,0.62)", borderTop: `${Math.max(u * 0.05, 2)}px solid ${HI}`, animation: "cscAdUp 420ms 120ms cubic-bezier(.2,.8,.2,1) both" }}>
            {!showsLogoOnly && sponsor.logoUrl && <SponsorLogo sponsor={sponsor} height={bar * 0.76} width={bar * 1.5} pad={u * 0.1} style={{ flex: "none", borderRadius: u * 0.12 }} />}
            <div style={{ minWidth: 0, flex: showsLogoOnly ? "0 1 auto" : 1, textAlign: showsLogoOnly ? "center" : "left" }}>
              {/* Started by hand, the title is at the top already. */}
              {cue && <Fit as="div" style={{ ...caps, fontSize: u * 0.3, lineHeight: 1.3, color: HI_INK }}>{title}</Fit>}
              <Fit as="div" style={{ fontSize: u * 0.66, lineHeight: 1.15, fontWeight: 900 }}>{sponsor.name}</Fit>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default SponsorBreak;
