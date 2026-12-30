import { LOGO_ACCEPTED_TYPES } from "./imageResize";

/** What a sponsor plays: checked on the device, before anything is uploaded. */
export const MAX_CLIP_SECONDS = 30;
const MB = 1024 * 1024;
/** Same limits as the server (utils/mediaFile.ts). */
const LIMITS = { video: 25 * MB, audio: 10 * MB };
/** The biggest side of a photo: sharp on a full HD screen. */
const PHOTO_SIDE = 1920;

/** The photo as it goes up: turned the right way, not bigger than the screen. */
export const prepareSponsorPhoto = async (file: File): Promise<Blob> => {
  if (!LOGO_ACCEPTED_TYPES.includes(file.type)) throw new Error("Please choose a PNG, JPG or WebP photo.");
  if (file.size > 25 * MB) throw new Error("That photo is over 25 MB. Please choose a smaller one.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Couldn't read that photo. Try a JPG or PNG."));
      el.src = url;
    });
    const scale = Math.min(1, PHOTO_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Couldn't use that photo.");
    // A see-through picture keeps white behind it, like on paper.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    if (!blob) throw new Error("Couldn't use that photo.");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
};

/** Throws with a plain reason when the clip is too big, too long, or this browser can't play it. */
export const checkClip = async (file: File, kind: "video" | "audio"): Promise<void> => {
  const what = kind === "video" ? "video" : "sound";
  if (file.size > LIMITS[kind]) throw new Error(`That ${what} is over ${LIMITS[kind] / MB} MB. Please choose a smaller one.`);
  const url = URL.createObjectURL(file);
  const el = document.createElement(kind);
  try {
    const seconds = await new Promise<number>((resolve, reject) => {
      const bad = () => reject(new Error(kind === "video" ? "This video can't be played here. Use an MP4 (H.264) video." : "This sound can't be played here. Use an MP3 or M4A file."));
      const timer = window.setTimeout(bad, 15_000);
      el.onloadedmetadata = () => {
        window.clearTimeout(timer);
        // Sound only: a video the browser has no decoder for.
        if (kind === "video" && !(el as HTMLVideoElement).videoWidth) bad();
        else resolve(el.duration);
      };
      el.onerror = () => {
        window.clearTimeout(timer);
        bad();
      };
      el.preload = "metadata";
      el.src = url;
    });
    // Some recordings don't say how long they are: the screen stops them in time.
    if (Number.isFinite(seconds) && seconds > MAX_CLIP_SECONDS + 0.9) {
      throw new Error(`That ${what} is ${Math.round(seconds)} seconds long. The most is ${MAX_CLIP_SECONDS} seconds, so the match can go on.`);
    }
  } finally {
    el.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
};
