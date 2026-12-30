import AuthService from "./AuthService";
import { resolveApiMediaUrl } from "../utils/mediaUrl";

export const MediaService = {
  /** Uploads a prepared image (data: URL) and returns a link that can be saved as a logo. */
  uploadImage: async (dataUrl: string, kind = "logo"): Promise<string> => {
    const res = await AuthService.request<{ url: string }>("/media/images", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dataUrl, kind }),
    });
    return resolveApiMediaUrl(res.url);
  },

  /** Uploads a sponsor's photo, short video or sound as it is and returns a link that can be saved. */
  uploadFile: async (file: Blob): Promise<string> => {
    // Up to 25 MB from a phone at the ground: much longer than other requests get.
    const patience = new AbortController();
    const timer = window.setTimeout(() => patience.abort(), 10 * 60_000);
    try {
      const res = await AuthService.request<{ url: string }>("/media/files", {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: file,
        signal: patience.signal,
      });
      return resolveApiMediaUrl(res.url);
    } catch (e) {
      if (patience.signal.aborted) throw new Error("The upload took too long. Try again with better internet or a smaller file.");
      throw e;
    } finally {
      window.clearTimeout(timer);
    }
  },
};

export default MediaService;
