import React from "react";
import { channels, SponsorLookContext } from "../../utils/sponsorLooks";
import { readyFile } from "../../utils/sponsorSound";
import { sponsorTitle, type Sponsor } from "../../utils/sponsors";
import SponsorLogo from "../tournament/SponsorLogo";
import Fit from "./Fit";
import { startSponsorStage, type SponsorStage, type StageName } from "./sponsorStage";
import { useIdle } from "./TvBackdrop";

/**
 * A sponsor on the whole of the ground's big screen, or on all of it above the
 * score: its name in solid gold letters on a stage (sponsorStage.ts), its
 * logo, photo or video on a thick gold panel that turns in space. One sponsor
 * at a time. A video plays without sound here; the sound is for when a sponsor
 * plays (SponsorBreak).
 */

const KEYFRAMES = `
@keyframes cscStageIn{0%{opacity:0;transform:translateZ(-2200px) rotateY(-420deg)}25%{opacity:1}78%{transform:translateZ(70px) rotateY(14deg)}100%{opacity:1;transform:none}}
@keyframes cscStageSway{0%,100%{transform:rotateY(-15deg) rotateX(3deg)}50%{transform:rotateY(15deg) rotateX(-2deg)}}
@keyframes cscStageShine{0%,45%{transform:translateX(-160%) skewX(-18deg)}80%,100%{transform:translateX(620%) skewX(-18deg)}}
@keyframes cscStageLabel{from{opacity:0;letter-spacing:.9em}to{opacity:1}}
@keyframes cscStageFade{from{opacity:0}to{opacity:1}}
`;
const FONT = "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const dim = (c: readonly number[], part: number) => `rgb(${c.map((v) => Math.round(v * 255 * part)).join(",")})`;
const hostOf = (link: string): string => {
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

interface Props {
  sponsor: Sponsor;
  width: number;
  height: number;
  /** Height at the top where the screen's buttons are; free while somebody moves the mouse. */
  buttons: number;
  /** Photos and videos; off: the logo only ("only animation"). */
  files: boolean;
  /** It ends above the score: a soft edge there. */
  softEdge?: boolean;
  /** Inside something else (a sponsor that plays) instead of on the page itself. */
  inside?: boolean;
  /** A live stream: a picture that hardly moves, without the 3D stage. */
  calm?: boolean;
}

const SponsorBoard: React.FC<Props> = ({ sponsor, width, height, buttons, files, softEdge = false, inside = false, calm = false }) => {
  const look = React.useContext(SponsorLookContext);
  const idle = useIdle(true);
  const [broken, setBroken] = React.useState<string[]>([]);
  const works = (url?: string) => (files && url && !broken.includes(url) ? url : "");
  const video = works(sponsor.videoUrl);
  const photo = works(sponsor.photoUrl);
  const fail = (url: string) => () => setBroken((b) => [...b, url]);
  const media = Boolean(video || photo);
  const panel = media || Boolean(sponsor.logoUrl);

  // Everything is sized by the screen, so it looks the same on a TV and a wall.
  const u = Math.min(width / 16, height / 9);
  const upright = width < height;
  const beside = media && !upright;
  const panelH = beside ? Math.min(height * 0.62, (width * 0.52 * 9) / 16) : media ? Math.min(height * 0.36, (width * 0.86 * 9) / 16) : Math.min(height * (upright ? 0.3 : 0.42), width * 0.5);
  const panelW = media ? (panelH * 16) / 9 : Math.min(panelH * 1.5, width * 0.8);
  const panelX = beside ? width * 0.05 + panelW / 2 : width / 2;
  const panelY = beside ? height * 0.47 : height * (upright ? 0.36 : 0.385);
  const name: StageName = beside
    ? { text: sponsor.name, x: (panelX + panelW / 2 + width) / 2, y: height * 0.5, width: (width - panelX - panelW / 2) * 0.82, height: height * 0.36 }
    : panel
      ? { text: sponsor.name, x: width / 2, y: height * (upright ? 0.64 : 0.725), width: width * 0.78, height: height * (upright ? 0.16 : 0.15) }
      : { text: sponsor.name, x: width / 2, y: height * 0.47, width: width * (upright ? 0.84 : 0.76), height: height * (upright ? 0.4 : 0.46) };
  const labelY = beside ? height * 0.22 : panel ? Math.max(panelY - panelH / 2 - u * 0.85, u * 0.6) : height * (upright ? 0.17 : 0.125);
  const labelW = beside ? name.width : width * 0.86;

  const canvas = React.useRef<HTMLCanvasElement | null>(null);
  const stage = React.useRef<SponsorStage | null>(null);
  const [flat, setFlat] = React.useState(calm);
  const nameRef = React.useRef(name);
  nameRef.current = name;
  const lookRef = React.useRef(look);
  lookRef.current = look;
  const sizeRef = React.useRef({ width, height });
  sizeRef.current = { width, height };
  React.useEffect(() => {
    if (flat || !canvas.current) return undefined;
    const made = startSponsorStage(canvas.current, sizeRef.current.width, sizeRef.current.height, nameRef.current, lookRef.current, () => setFlat(true));
    stage.current = made;
    if (!made) setFlat(true);
    return () => {
      made?.stop();
      stage.current = null;
    };
  }, [flat]);
  React.useEffect(() => stage.current?.show(nameRef.current), [sponsor.id, sponsor.name]);
  React.useEffect(() => stage.current?.colour(look), [look]);
  React.useEffect(() => stage.current?.resize(width, height, nameRef.current), [width, height, panel, beside]);

  const title = sponsorTitle(sponsor) || "Our sponsor";
  const site = hostOf(sponsor.link);
  const edge = u * 0.16;
  const deep = u * 0.36;
  const fill: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" };
  const at = (x: number, y: number, w: number): React.CSSProperties => ({ position: "absolute", left: x - w / 2, top: y, width: w, transform: "translateY(-50%)", textAlign: "center" });

  return (
    <div className="cscFx" data-testid="sponsor-board" style={{ position: inside ? "absolute" : "fixed", left: 0, top: 0, width, height, overflow: "hidden", pointerEvents: "none", background: `radial-gradient(ellipse 70% 60% at 50% 45%, ${dim(look.glow, 0.2)} 0%, ${dim(look.hall, 0.1)} 55%, ${dim(look.hall, 0.03)} 100%)`, color: "#fff", fontFamily: FONT, clipPath: idle || inside ? "inset(0)" : `inset(${buttons}px 0 0 0)`, transition: "clip-path 400ms ease", ...(softEdge ? { maskImage: "linear-gradient(#000 88%, transparent)", WebkitMaskImage: "linear-gradient(#000 88%, transparent)" } : {}) }}>
      <style>{KEYFRAMES}</style>
      {flat && <div aria-hidden style={{ position: "absolute", left: "50%", top: 0, width: Math.max(width, height) * 1.6, height: Math.max(width, height) * 1.6, transform: "translateX(-50%)", background: `repeating-conic-gradient(from 90deg at 50% 0%, rgba(${channels(look.ink)},0.16) 0deg 6deg, transparent 6deg 17deg)`, maskImage: "radial-gradient(circle at 50% 0%, #000 0%, transparent 60%)", WebkitMaskImage: "radial-gradient(circle at 50% 0%, #000 0%, transparent 60%)" }} />}
      {!flat && <canvas ref={canvas} aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", animation: "cscStageFade 500ms ease both" }} />}
      <div key={sponsor.id} style={{ position: "absolute", inset: 0 }}>
        <div style={at(beside ? name.x : width / 2, labelY, labelW)}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: u * 0.3, animation: "cscStageFade 900ms 900ms ease both" }}>
            <span aria-hidden style={{ flex: `0 1 ${u * 1.6}px`, height: Math.max(u * 0.025, 1), background: `linear-gradient(90deg, transparent, ${look.ink})` }} />
            <Fit as="div" style={{ flex: "0 1 auto", color: look.ink, fontSize: u * 0.44, lineHeight: 1.3, fontWeight: 800, letterSpacing: "0.26em", textIndent: "0.26em", textTransform: "uppercase" }}>{title}</Fit>
            <span aria-hidden style={{ flex: `0 1 ${u * 1.6}px`, height: Math.max(u * 0.025, 1), background: `linear-gradient(270deg, transparent, ${look.ink})` }} />
          </div>
        </div>
        {panel && (
          <div style={{ position: "absolute", left: panelX - panelW / 2, top: panelY - panelH / 2, width: panelW, height: panelH, perspective: Math.max(height, width * 0.6) * 1.5 }}>
            <div style={{ width: "100%", height: "100%", transformStyle: "preserve-3d", animation: "cscStageIn 1500ms 450ms cubic-bezier(.2,.75,.25,1) both" }}>
              <div style={{ position: "relative", width: "100%", height: "100%", transformStyle: "preserve-3d", animation: "cscStageSway 9s ease-in-out infinite" }}>
                {/* The thickness of the panel: gold plates one behind the other. */}
                {Array.from({ length: 12 }, (_, i) => (
                  <div key={i} aria-hidden style={{ position: "absolute", inset: 0, borderRadius: u * 0.28, background: i === 0 ? look.shades.dark : `linear-gradient(100deg, ${look.shades.dark}, ${look.shades.mid} ${20 + i * 4}%, ${look.shades.low} 70%, ${look.shades.light})`, transform: `translateZ(${(-deep * (11 - i)) / 11}px)`, ...(i === 0 ? { boxShadow: `0 0 ${u * 1.4}px rgba(${channels(look.shades.mid)},0.45)` } : {}) }} />
                ))}
                <div style={{ position: "absolute", inset: 0, borderRadius: u * 0.28, background: look.metal, transform: "translateZ(0.6px)" }}>
                  <div style={{ position: "absolute", inset: edge, borderRadius: u * 0.16, overflow: "hidden", background: media ? "#071310" : "#fff", boxShadow: `inset 0 0 ${u * 0.12}px rgba(0,0,0,0.5)` }}>
                    {media ? (
                      <>
                        {/* The same photo, out of focus, where the picture has another shape. */}
                        {photo && <div aria-hidden style={{ position: "absolute", inset: 0, backgroundImage: `url("${readyFile(photo)}")`, backgroundSize: "cover", backgroundPosition: "center", filter: `blur(${Math.round(u * 0.35)}px) brightness(0.6)`, transform: "scale(1.25)" }} />}
                        {video ? <video data-testid="board-video" src={readyFile(video)} poster={photo || undefined} muted loop autoPlay playsInline onError={fail(video)} style={fill} /> : <img src={readyFile(photo)} alt={sponsor.name} onError={fail(photo)} style={fill} />}
                      </>
                    ) : (
                      <SponsorLogo sponsor={sponsor} height={panelH - 2 * edge} width="100%" pad={u * 0.3} nameSize={u} style={{ borderRadius: 0 }} />
                    )}
                    <div aria-hidden style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: "16%", background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,250,230,0.55), rgba(255,255,255,0))", animation: "cscStageShine 6s 1800ms ease-in-out infinite both" }} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        {flat ? (
          <div style={at(name.x, name.y, name.width)}>
            <Fit as="div" lines={3} style={{ width: "100%", fontSize: Math.min(name.height / 2.3, u * 1.7), lineHeight: 1.1, fontWeight: 900, textTransform: "uppercase", color: look.ink, textShadow: `0 ${u * 0.03}px 0 ${look.shades.low}, 0 ${u * 0.06}px 0 ${look.shades.dark}, 0 ${u * 0.1}px ${u * 0.2}px rgba(0,0,0,0.7)` }}>{sponsor.name}</Fit>
          </div>
        ) : (
          <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)" }}>{sponsor.name}</span>
        )}
        {site && (
          <div style={at(beside ? name.x : width / 2, height * (beside ? 0.76 : softEdge ? 0.87 : 0.935), labelW)}>
            <Fit as="div" style={{ width: "100%", textAlign: "center", fontSize: u * 0.4, fontWeight: 700, letterSpacing: "0.04em", color: "#fff", textShadow: "0 2px 10px rgba(0,0,0,0.9)", animation: "cscStageFade 900ms 1500ms ease both" }}>{site}</Fit>
          </div>
        )}
      </div>
    </div>
  );
};

export default SponsorBoard;
