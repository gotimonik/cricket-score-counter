import React from "react";
import { sponsorTitle, SPONSOR_ROLES, type Sponsor, type SponsorCue } from "../../utils/sponsors";
import { playSponsorSound, playVideo, readyFile } from "../../utils/sponsorSound";
import type { SponsorPlays } from "../../utils/screenSettings";
import SponsorLogo from "../tournament/SponsorLogo";
import Fit from "./Fit";
import BigMoment, { Beams, Burst, cueWord, SCENE_KEYFRAMES, SCENE_MS, Specks } from "./BigMoment";
import { ACCENT, cutRight, HI, HI_BAR, HI_INK, ON_HI } from "./look";

/**
 * A sponsor plays: on a four, six, wicket or drinks break by itself, or when
 * whoever runs the screen presses its button. First the scene of what happened
 * (BigMoment), then the sponsor's video, photo or logo with its sound. Without
 * a sponsor the scene plays alone. Nothing here covers the score.
 */

/** The scene alone, before the sponsor. */
export const WORD_MS = SCENE_MS;
/** On screen at least this long, also without a video or sound. */
export const SPONSOR_MIN_MS = 8000;
/** It fades away. */
export const SPONSOR_OUT_MS = 350;
/** Uploads are up to 30 seconds; a clip that hangs must not stay over the match. */
export const SPONSOR_MAX_MS = 36_000;

const KEYFRAMES = `${SCENE_KEYFRAMES}
@keyframes cscAdTurn{to{transform:translate(-50%,-50%) rotate(360deg)}}
@keyframes cscAdWipe{0%{transform:translateX(-125%)}45%,55%{transform:translateX(0)}100%{transform:translateX(125%)}}
@keyframes cscAdFlip{0%{opacity:0;transform:perspective(1200px) rotateY(-95deg) scale(.7)}60%{opacity:1;transform:perspective(1200px) rotateY(14deg) scale(1.05)}80%{transform:perspective(1200px) rotateY(-6deg)}100%{opacity:1;transform:perspective(1200px) rotateY(0) scale(1)}}
@keyframes cscAdFloat{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-2.5%) scale(1.02)}}
@keyframes cscAdIn{0%{opacity:0;transform:scale(1.12)}100%{opacity:1;transform:none}}
@keyframes cscAdZoom{from{transform:scale(1)}to{transform:scale(1.07)}}
@keyframes cscAdDrift{from{transform:scale(1.25) translateX(-3%)}to{transform:scale(1.25) translateX(3%)}}
@keyframes cscAdDown{from{transform:translateY(-105%)}to{transform:none}}
@keyframes cscAdUp{from{transform:translateY(105%)}to{transform:none}}
@keyframes cscAdLine{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes cscAdName{from{opacity:0;transform:translateX(-7%);clip-path:inset(0 100% 0 0)}to{opacity:1;transform:none;clip-path:inset(0)}}
@keyframes cscAdGlint{0%,70%{transform:translateX(-160%) skewX(-20deg)}100%{transform:translateX(520%) skewX(-20deg)}}
`;

interface Props {
  /** Missing: only the scene, when nobody sponsors it. */
  sponsor?: Sponsor;
  /** What happened; none when it was started by hand. */
  cue?: SponsorCue;
  /** "Rohit 45* (30)". */
  detail?: string;
  width: number;
  height: number;
  /** Video and sound files play; off: a still picture (live streams). */
  moving: boolean;
  sound: boolean;
  /** "video": the video on its own, without the scene and frames (its photo or logo when there is none).
   *  "animation": the scene and the logo, without files. "sound" is SponsorSound. */
  plays?: SponsorPlays;
  onDone: () => void;
}

/** Only the sound of a sponsor (its video's when it has no other): nothing on the picture changes. */
export const SponsorSound: React.FC<{ sponsor: Sponsor; sound: boolean; onDone: () => void }> = ({ sponsor, sound, onDone }) => {
  const doneRef = React.useRef(onDone);
  doneRef.current = onDone;
  const url = sponsor.audioUrl || sponsor.videoUrl || "";
  React.useEffect(() => {
    if (!sound || !url) {
      doneRef.current();
      return undefined;
    }
    const stop = playSponsorSound(url, () => doneRef.current());
    const timer = window.setTimeout(() => doneRef.current(), SPONSOR_MAX_MS);
    return () => {
      window.clearTimeout(timer);
      stop();
    };
  }, [url, sound]);
  return null;
};

/** Three bands race across and leave the next picture behind them. */
const Wipe: React.FC<{ wait: number; colors: string[] }> = ({ wait, colors }) => (
  <div aria-hidden className="cscFx" style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}>
    {colors.map((color, i) => (
      <div key={color} style={{ position: "absolute", top: 0, bottom: 0, left: "-14%", width: "128%", background: color, clipPath: "polygon(8% 0, 100% 0, 92% 100%, 0 100%)", transform: "translateX(-125%)", animation: `cscAdWipe ${WIPE_MS}ms ${wait + i * 70}ms cubic-bezier(.65,.05,.35,.95) both` }} />
    ))}
  </div>
);
const WIPE_MS = 820;

const SponsorBreak: React.FC<Props> = ({ sponsor, cue, detail = "", width, height, moving, sound, plays = "all", onDone }) => {
  const plain = plays === "video";
  const files = plays !== "animation";
  const [word, setWord] = React.useState(Boolean(cue) && !plain);
  const [videoFailed, setVideoFailed] = React.useState(false);
  const [photoFailed, setPhotoFailed] = React.useState(false);
  const videoUrl = moving && files && !videoFailed ? sponsor?.videoUrl ?? "" : "";
  const photoUrl = photoFailed || !files ? "" : sponsor?.photoUrl ?? "";
  const soundUrl = moving && sound && plays === "all" ? sponsor?.audioUrl ?? "" : "";
  const alone = !sponsor;

  const [minOver, setMinOver] = React.useState(false);
  const [soundOver, setSoundOver] = React.useState(!soundUrl);
  const [videoOver, setVideoOver] = React.useState(false);
  const doneRef = React.useRef(onDone);
  doneRef.current = onDone;
  const [leaving, setLeaving] = React.useState(false);
  React.useEffect(() => {
    if (!leaving) return undefined;
    const timer = window.setTimeout(() => doneRef.current(), SPONSOR_OUT_MS);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  React.useEffect(() => {
    const timers = [
      window.setTimeout(() => (alone ? setLeaving(true) : setWord(false)), WORD_MS),
      window.setTimeout(() => setMinOver(true), SPONSOR_MIN_MS),
      window.setTimeout(() => setLeaving(true), SPONSOR_MAX_MS),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [alone]);
  // What it starts with counts: turning the sound on or off doesn't start it again.
  React.useEffect(() => (soundUrl ? playSponsorSound(soundUrl, () => setSoundOver(true)) : undefined), [soundUrl]);
  React.useEffect(() => {
    // On its own a video is over when it ends, also a short one.
    if ((minOver || (plain && videoOver)) && soundOver && (videoOver || !videoUrl)) setLeaving(true);
  }, [minOver, soundOver, videoOver, videoUrl, plain]);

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
  const background = cue === "wicket" ? "linear-gradient(120deg, #b71c1c 0%, #3d0a0a 100%)" : ACCENT;
  const title = (cue && SPONSOR_ROLES.find((r) => r.id === cue)?.label) || (sponsor && sponsorTitle(sponsor)) || "Sponsor";
  const bar = u * 1.5;
  const head = u * 0.95;
  const showsLogoOnly = !videoUrl && !photoUrl;
  const caps: React.CSSProperties = { fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase" };
  const picture: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" };
  // The bands are over the picture when it changes, so the change itself is never seen.
  const wipeAt = cue ? WORD_MS - WIPE_MS / 2 - 70 : 0;
  const shown = cue ? 0 : WIPE_MS / 2;

  if (plain && sponsor)
    return (
      <div data-testid="sponsor-break" data-cue={cue ?? ""} data-plays="video" style={{ position: "relative", width, height, overflow: "hidden", display: "grid", placeItems: "center", background: "#000", animation: leaving ? `fxOut ${SPONSOR_OUT_MS}ms ease-in both` : undefined }}>
        {videoUrl ? (
          <video ref={videoRef} data-testid="sponsor-video" src={readyFile(videoUrl)} poster={photoUrl || undefined} muted={!sound} playsInline preload="auto" onError={() => setVideoFailed(true)} onEnded={() => setVideoOver(true)} style={picture} />
        ) : photoUrl ? (
          <img src={readyFile(photoUrl)} alt={sponsor.name} onError={() => setPhotoFailed(true)} style={picture} />
        ) : (
          <SponsorLogo sponsor={sponsor} height={height * 0.6} width={Math.min(width * 0.76, height * 1.05)} pad={u * 0.35} style={{ borderRadius: u * 0.3 }} name={<Fit lines={2} style={{ width: "100%", textAlign: "center", fontSize: u * 1.4, fontWeight: 900, color: "#0F2E25" }}>{sponsor.name}</Fit>} />
        )}
      </div>
    );

  return (
    <div className="cscFx" data-testid="sponsor-break" data-cue={cue ?? ""} style={{ position: "relative", width, height, overflow: "hidden", background, color: "#fff", animation: leaving ? `fxOut ${SPONSOR_OUT_MS}ms ease-in both` : undefined }}>
      <style>{KEYFRAMES}</style>
      {word && cue ? (
        <BigMoment cue={cue} word={cueWord(cue)} detail={detail} width={width} height={height} />
      ) : sponsor && (
        <>
          <div aria-hidden style={{ position: "absolute", left: "50%", top: "46%", width: (width + height) * 1.1, height: (width + height) * 1.1, transform: "translate(-50%,-50%)", background: `repeating-conic-gradient(${HI} 0deg 7deg, transparent 7deg 20deg)`, opacity: 0.13 }} />
          <Beams strength={0.2} />
          <Specks size={u * 0.22} count={14} />
          <div style={{ position: "absolute", left: 0, right: 0, top: head, bottom: bar, display: "grid", placeItems: "center" }}>
            {!showsLogoOnly ? (
              <div style={{ position: "absolute", inset: `${u * 0.32}px ${u * 0.5}px`, borderRadius: u * 0.28, overflow: "hidden", boxShadow: "0 18px 60px rgba(0,0,0,0.55)", animation: `cscAdIn 700ms ${shown}ms cubic-bezier(.2,.8,.2,1) both` }}>
                {/* A light running around the frame. */}
                <div aria-hidden style={{ position: "absolute", left: "50%", top: "50%", width: width * 1.3, height: width * 1.3, transform: "translate(-50%,-50%)", background: `conic-gradient(${HI} 0deg, #fff 30deg, ${HI} 60deg, rgba(255,255,255,0.18) 120deg, rgba(255,255,255,0.18) 180deg, ${HI} 180deg, #fff 210deg, ${HI} 240deg, rgba(255,255,255,0.18) 300deg)`, animation: "cscAdTurn 5s linear infinite" }} />
                <div style={{ position: "absolute", inset: Math.max(u * 0.08, 3), borderRadius: u * 0.21, overflow: "hidden", background: "radial-gradient(circle at 50% 45%, #1b4a3a 0%, #071810 75%)" }}>
                  {/* The same photo, out of focus, where the picture has another shape than the screen. */}
                  {photoUrl && <div aria-hidden style={{ position: "absolute", inset: 0, backgroundImage: `url("${readyFile(photoUrl)}")`, backgroundSize: "cover", backgroundPosition: "center", filter: `blur(${Math.round(u * 0.35)}px) brightness(0.55)`, animation: moving ? "cscAdDrift 14s ease-in-out infinite alternate" : undefined, transform: "scale(1.25)" }} />}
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
                      style={picture}
                    />
                  ) : (
                    <img src={readyFile(photoUrl)} alt={sponsor.name} onError={() => setPhotoFailed(true)} style={{ ...picture, animation: moving ? "cscAdZoom 9s ease-out both" : undefined }} />
                  )}
                  {!videoUrl && <div aria-hidden style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: "16%", background: "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.4) 50%, rgba(255,255,255,0) 100%)", transform: "translateX(-160%)", animation: "cscAdGlint 4.2s 500ms ease-in-out infinite" }} />}
                </div>
              </div>
            ) : (
              <>
                {[0, 900, 1800].map((wait) => <span key={wait} aria-hidden style={{ position: "absolute", left: "50%", top: "50%", width: height * 1.5, height: height * 1.5, boxSizing: "border-box", borderRadius: "50%", border: `${u * 0.05}px solid ${HI}`, opacity: 0, animation: `fxRing 2700ms ${shown + wait}ms ease-out infinite` }} />)}
                <Burst x={50} y={50} size={u * 6} wait={shown + 260} count={28} colors={["#ffffff", "#F6E1A2", "#D9B45A"]} salt={5} />
                <div style={{ animation: `cscAdFlip 1000ms ${shown}ms cubic-bezier(.2,.75,.3,1) both` }}>
                  <div style={{ position: "relative", overflow: "hidden", borderRadius: u * 0.3, boxShadow: `0 0 0 ${u * 0.07}px ${HI}, 0 20px 70px rgba(0,0,0,0.55)`, animation: "cscAdFloat 4s 1000ms ease-in-out infinite" }}>
                    <SponsorLogo
                      sponsor={sponsor}
                      height={(height - head - bar) * 0.76}
                      width={Math.min(width * 0.76, (height - head - bar) * 1.75)}
                      pad={u * 0.35}
                      style={{ borderRadius: u * 0.3 }}
                      name={<Fit lines={2} style={{ width: "100%", textAlign: "center", fontSize: u * 1.4, fontWeight: 900, color: "#0F2E25" }}>{sponsor.name}</Fit>}
                    />
                    <div aria-hidden style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: "18%", background: "linear-gradient(90deg, rgba(255,226,150,0) 0%, rgba(255,226,150,0.75) 50%, rgba(255,226,150,0) 100%)", transform: "translateX(-160%)", animation: "cscAdGlint 3.4s 700ms ease-in-out infinite" }} />
                  </div>
                </div>
              </>
            )}
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: head, display: "flex", alignItems: "center", background: "rgba(0,0,0,0.5)", animation: `cscAdDown 480ms ${shown + 160}ms cubic-bezier(.2,.8,.2,1) both` }}>
            <Fit style={{ ...caps, flex: "0 1 auto", maxWidth: "62%", boxSizing: "border-box", height: head, lineHeight: `${head}px`, padding: `0 ${u * 0.9}px 0 ${u * 0.5}px`, background: HI_BAR, color: ON_HI, fontSize: u * 0.5, clipPath: cutRight(u * 0.4) }}>
              {cue ? cueWord(cue) : title}
            </Fit>
            {detail && <Fit style={{ flex: 1, padding: `0 ${u * 0.4}px`, textAlign: "right", fontSize: u * 0.42, fontWeight: 800 }}>{detail}</Fit>}
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: bar, animation: `cscAdUp 520ms ${shown + 240}ms cubic-bezier(.2,.8,.2,1) both` }}>
            <div style={{ height: "100%", boxSizing: "border-box", padding: `0 ${u * 0.5}px`, display: "flex", alignItems: "center", justifyContent: showsLogoOnly ? "center" : "flex-start", gap: u * 0.4, background: "linear-gradient(180deg, rgba(5,16,11,0.82) 0%, rgba(5,16,11,0.95) 100%)" }}>
              {!showsLogoOnly && sponsor.logoUrl && <SponsorLogo sponsor={sponsor} height={bar * 0.76} width={bar * 1.5} pad={u * 0.1} style={{ flex: "none", borderRadius: u * 0.12, animation: `fxGrow 520ms ${shown + 620}ms both` }} />}
              <div style={{ minWidth: 0, flex: showsLogoOnly ? "0 1 auto" : 1, textAlign: showsLogoOnly ? "center" : "left", animation: `cscAdName 700ms ${shown + 560}ms cubic-bezier(.2,.8,.2,1) both` }}>
                {/* Started by hand, the title is at the top already. */}
                {cue && <Fit as="div" style={{ ...caps, fontSize: u * 0.3, lineHeight: 1.3, color: HI_INK }}>{title}</Fit>}
                <Fit as="div" style={{ fontSize: u * 0.66, lineHeight: 1.15, fontWeight: 900 }}>{sponsor.name}</Fit>
              </div>
            </div>
            <div aria-hidden style={{ position: "absolute", left: 0, right: 0, top: 0, height: Math.max(u * 0.07, 3), background: HI_BAR, transformOrigin: "0 50%", animation: `cscAdLine 800ms ${shown + 500}ms cubic-bezier(.2,.8,.2,1) both` }} />
          </div>
        </>
      )}
      {sponsor && <Wipe wait={wipeAt} colors={cue === "wicket" ? ["#ffffff", "#7a0f0f", "#2b0505"] : ["#ffffff", "#D9B45A", "#0F2E25"]} />}
    </div>
  );
};

export default SponsorBreak;
