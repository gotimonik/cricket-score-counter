import { BallFinder, readSpeed, type BallKind, type SpeedReading } from "./ballSpeed";

/** Pictures a second the video was filmed at. */
export type FilmedAt = 240 | 120 | 60;
export type VideoSpeed = { reading: SpeedReading | null; pictures: number; shot: string };

type FrameVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number };

/** The picture is made this wide at most: enough to measure a ball, quick enough for a phone. */
const WIDTH = 960;
export const MAX_SECONDS = 20;

export const canReadVideo = (): boolean => typeof HTMLVideoElement !== "undefined" && "requestVideoFrameCallback" in HTMLVideoElement.prototype;

/**
 * Real seconds per second of video. Slow motion is saved in two ways: with all
 * its pictures at full speed, or stretched out so that it plays slowly.
 */
export const timeScale = (filePictures: number, filmedAt: number): number => (filePictures > filmedAt * 0.75 ? 1 : filePictures / filmedAt);

/** Plays the video slowly, unseen, and looks at every picture. Nothing leaves the phone. */
export const measureVideo = (file: File, filmedAt: FilmedAt, ball: BallKind, onProgress: (part: number) => void): Promise<VideoSpeed> =>
  new Promise((resolve, reject) => {
    const video = document.createElement("video") as FrameVideo;
    const url = URL.createObjectURL(file);
    const canvas = document.createElement("canvas");
    const times: number[] = [];
    let finder: BallFinder | null = null;
    let over = false;
    // In the page but out of sight: iPhones don't play a video that isn't in it.
    Object.assign(video.style, { position: "fixed", left: "0", top: "0", width: "2px", height: "2px", opacity: "0.01", pointerEvents: "none" });
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    document.body.appendChild(video);

    const end = (done: () => void) => {
      if (over) return;
      over = true;
      video.pause();
      video.removeAttribute("src");
      video.remove();
      URL.revokeObjectURL(url);
      done();
    };
    const fail = (why: string) => end(() => reject(new Error(why)));

    const finish = () => {
      if (!finder || times.length < 2) return fail("unreadable");
      const gaps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b);
      const scale = timeScale(1 / gaps[gaps.length >> 1], filmedAt);
      const reading = readSpeed(finder.blobs.map((b) => ({ ...b, t: b.t * scale })), ball);
      const shot = reading ? drawPath(canvas, reading) : "";
      return end(() => resolve({ reading, pictures: times.length, shot }));
    };

    video.onerror = () => fail("unreadable");
    video.onended = finish;
    video.onloadedmetadata = () => {
      if (video.duration > MAX_SECONDS) return fail("long");
      const small = Math.min(1, WIDTH / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * small);
      canvas.height = Math.round(video.videoHeight * small);
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx || !canvas.width) return fail("unreadable");
      finder = new BallFinder(canvas.width, canvas.height);
      const look = (_: number, { mediaTime }: { mediaTime: number }) => {
        if (over) return;
        if (!times.length || mediaTime > times[times.length - 1]) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          finder?.push(ctx.getImageData(0, 0, canvas.width, canvas.height).data, mediaTime);
          times.push(mediaTime);
          onProgress(Math.min(1, mediaTime / video.duration));
          // About 15 pictures a second, whatever the video has, so none is skipped.
          if (times.length === 12) {
            const rate = 11 / (times[11] - times[0]);
            video.playbackRate = Math.max(0.0625, Math.min(1, 15 / rate));
          }
        }
        video.requestVideoFrameCallback?.(look);
      };
      video.requestVideoFrameCallback?.(look);
      video.playbackRate = 0.0625;
      video.play().catch(() => fail("unreadable"));
      return undefined;
    };
    video.src = url;
  });

/** The last picture with the places where the ball was found, to check it by eye. */
const drawPath = (canvas: HTMLCanvasElement, { path }: SpeedReading): string => {
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.lineWidth = 2;
  path.forEach(({ x, y, d }) => {
    ctx.beginPath();
    ctx.arc(x, y, d / 2 + 2, 0, Math.PI * 2);
    ctx.strokeStyle = "#F1D68A";
    ctx.stroke();
  });
  return canvas.toDataURL("image/jpeg", 0.8);
};
