import { resolveApiMediaUrl } from "./mediaUrl";

/** A tournament sponsor. The first in the list is the main sponsor. */
export interface Sponsor {
  id: string;
  name: string;
  /** Uploaded picture; empty shows the name. */
  logoUrl: string;
  /** Website, or "". */
  link: string;
  /** A light logo: shown on a dark tile instead of a white one. */
  dark: boolean;
}
export const MAX_SPONSORS = 12;

/** Sponsors from the server (missing on older servers), with logo links that load from anywhere. */
export const readSponsors = (value: unknown): Sponsor[] =>
  (Array.isArray(value) ? value : [])
    .filter((s): s is Partial<Sponsor> & { name: string } => Boolean(s) && typeof s.name === "string" && Boolean(s.name.trim()))
    .map((s) => ({
      id: String(s.id ?? s.name),
      name: s.name,
      logoUrl: resolveApiMediaUrl(typeof s.logoUrl === "string" ? s.logoUrl : ""),
      link: typeof s.link === "string" && /^https?:\/\//i.test(s.link) ? s.link : "",
      dark: s.dark === true,
    }));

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
