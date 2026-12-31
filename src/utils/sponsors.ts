import { Capacitor } from "@capacitor/core";
import { resolveApiMediaUrl } from "./mediaUrl";

/** What a sponsor is called. The last four also play by themselves on the big screen. Same list in the backend. */
export const SPONSOR_ROLES = [
  { id: "title", label: "Title sponsor" },
  { id: "coTitle", label: "Co-title sponsor" },
  { id: "poweredBy", label: "Powered by" },
  { id: "associate", label: "Associate sponsor" },
  { id: "ball", label: "Ball sponsor" },
  { id: "four", label: "Four sponsor" },
  { id: "six", label: "Six sponsor" },
  { id: "wicket", label: "Wicket sponsor" },
  { id: "drinks", label: "Drinks break sponsor" },
] as const;
export type SponsorRole = (typeof SPONSOR_ROLES)[number]["id"];
/** What makes a sponsor play by itself. */
export const SPONSOR_CUES = ["four", "six", "wicket", "drinks"] as const;
export type SponsorCue = (typeof SPONSOR_CUES)[number];

/** A tournament sponsor. They show in the organizer's order. */
export interface Sponsor {
  id: string;
  name: string;
  /** Uploaded picture; empty shows the name. */
  logoUrl: string;
  /** Website, or "". */
  link: string;
  /** A light logo: shown on a dark tile instead of a white one. */
  dark: boolean;
  /** These are missing on older servers and in auctions. */
  roles?: SponsorRole[];
  /** The organizer's own words, e.g. "Trophy sponsor". */
  roleText?: string;
  /** Shown big when the sponsor plays: the video, else the photo, else the logo. */
  photoUrl?: string;
  videoUrl?: string;
  /** Plays instead of the video's own sound. */
  audioUrl?: string;
}
export const MAX_SPONSORS = 12;

/** Sponsors from the server (missing on older servers), with logo links that load from anywhere. */
export const readSponsors = (value: unknown): Sponsor[] => {
  // Not in the phone apps yet (utils/bigScreenAccess.ts): there a sponsor is a logo, as before.
  const plays = !Capacitor.isNativePlatform();
  return (Array.isArray(value) ? value : [])
    .filter((s): s is Partial<Sponsor> & { name: string } => Boolean(s) && typeof s.name === "string" && Boolean(s.name.trim()))
    .map((s) => ({
      id: String(s.id ?? s.name),
      name: s.name,
      logoUrl: resolveApiMediaUrl(typeof s.logoUrl === "string" ? s.logoUrl : ""),
      link: typeof s.link === "string" && /^https?:\/\//i.test(s.link) ? s.link : "",
      dark: s.dark === true,
      ...(plays
        ? {
            ...(Array.isArray(s.roles) ? { roles: SPONSOR_ROLES.map((r) => r.id).filter((id) => s.roles!.includes(id)) } : {}),
            ...(typeof s.roleText === "string" ? { roleText: s.roleText } : {}),
            ...(typeof s.photoUrl === "string" ? { photoUrl: resolveApiMediaUrl(s.photoUrl) } : {}),
            ...(typeof s.videoUrl === "string" ? { videoUrl: resolveApiMediaUrl(s.videoUrl) } : {}),
            ...(typeof s.audioUrl === "string" ? { audioUrl: resolveApiMediaUrl(s.audioUrl) } : {}),
          }
        : {}),
    }));
};

/** The organizer's own kinds are kept as one text: "Trophy sponsor · Food partner". */
const OWN_BETWEEN = " · ";
export const MAX_OWN_KINDS = 3;
export const MAX_OWN_KIND = 40;
export const ownKinds = (s: Pick<Sponsor, "roleText">): string[] => (s.roleText ?? "").split("·").map((k) => k.trim()).filter(Boolean);
/** With one more: not twice, not one of the ready-made kinds' names, and not more than fit. */
export const addOwnKind = (roleText: string | undefined, typed: string): string => {
  const kinds = ownKinds({ roleText });
  const kind = typed.replace(/·/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_OWN_KIND).trim();
  const known = [...kinds, ...SPONSOR_ROLES.map((r) => r.label)].some((k) => k.toLowerCase() === kind.toLowerCase());
  return (kind && !known && kinds.length < MAX_OWN_KINDS ? [...kinds, kind] : kinds).join(OWN_BETWEEN);
};
export const removeOwnKind = (roleText: string | undefined, kind: string): string => ownKinds({ roleText }).filter((k) => k !== kind).join(OWN_BETWEEN);

/** "Title sponsor · Six sponsor", the organizer's own words first; "" without a role. */
export const sponsorTitles = (s: Sponsor): string[] => [
  ...ownKinds(s),
  ...SPONSOR_ROLES.filter((r) => s.roles?.includes(r.id)).map((r) => r.label),
];
/** The one title that fits next to a logo. */
export const sponsorTitle = (s: Sponsor): string => sponsorTitles(s)[0] ?? "";
/**
 * Shown bigger, on top: the title sponsors. Without one all are the same, and
 * nobody is called main sponsor. Where no sponsor has a kind (most organizers
 * can't choose one yet) the first is bigger, as the order is all they can set.
 */
export const bigSponsors = (list: Sponsor[]): Sponsor[] => {
  const title = list.filter((s) => s.roles?.includes("title"));
  return title.length || (list.length > 1 && list.some((s) => sponsorTitle(s))) ? title : list.slice(0, 1);
};
export const sponsorsOf = (list: Sponsor[], cue: SponsorCue): Sponsor[] => list.filter((s) => s.roles?.includes(cue));
/** With "only sound" a sponsor without one has nothing to play; otherwise there is always its logo or name. */
export const canPlaySponsor = (s: Sponsor, plays: "all" | "sound" | "video" | "animation" = "all"): boolean => plays !== "sound" || Boolean(s.audioUrl || s.videoUrl);
export const hasSponsorSound = (list: Sponsor[]): boolean => list.some((s) => s.audioUrl || s.videoUrl);

/** Mostly white or very light, where it isn't see-through: it would vanish on a white tile. */
export const isLightPicture = (pixels: ArrayLike<number>): boolean => {
  let seen = 0;
  let light = 0;
  let clear = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3] < 100) {
      clear += 1;
      continue;
    }
    seen += 1;
    if (0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2] > 205) light += 1;
  }
  // Without see-through parts the picture brings its own background.
  return seen > 0 && clear > seen * 0.05 && light / seen > 0.7;
};

export const isLightLogo = (dataUrl: string): Promise<boolean> =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(false);
        ctx.drawImage(img, 0, 0, 64, 64);
        resolve(isLightPicture(ctx.getImageData(0, 0, 64, 64).data));
      } catch {
        resolve(false);
      }
    };
    img.onerror = () => resolve(false);
    img.src = dataUrl;
  });
