/**
 * TV view with a live YouTube video: where the video, the score bar and a
 * card go. Nothing may cover the player (YouTube's embed rules, and viewers
 * need its controls), so the three never overlap:
 *
 *   wide screens     video on top, score bar under it; a card opens beside
 *                    the video, which moves over (and shrinks if it has to)
 *   upright screens  video, then the score bar, then the card under that
 *
 * Pure numbers in screen px, so it can be tested without a browser.
 */
export type Box = { left: number; top: number; width: number; height: number };

export type TvVideoLayout = {
  video: Box;
  /** Scale of the bar, and its top edge. */
  bar: { scale: number; top: number };
  /** Area for the card (it's centred in it), when one is showing. */
  card: Box | null;
};

const GAP = 12;
const EDGE = 14;
const RATIO = 16 / 9;

export function tvVideoLayout({
  width,
  height,
  top,
  bottom,
  stacked,
  barWidth,
  barHeight,
  hasCard,
}: {
  width: number;
  height: number;
  /** Room taken by the buttons at the top, and by the phone's home indicator. */
  top: number;
  bottom: number;
  stacked: boolean;
  /** The bar's design size, before scaling. */
  barWidth: number;
  barHeight: number;
  hasCard: boolean;
}): TvVideoLayout {
  const floor = height - bottom - EDGE;

  if (stacked) {
    const videoH = Math.min(width / RATIO, (floor - top) * 0.5);
    const videoW = videoH * RATIO;
    const barTop = top + videoH + GAP;
    const scale = Math.min((width * 0.94) / barWidth, (floor - barTop) / barHeight);
    const cardTop = barTop + barHeight * scale + GAP;
    return {
      video: { left: (width - videoW) / 2, top, width: videoW, height: videoH },
      bar: { scale, top: barTop },
      card: hasCard ? { left: width * 0.03, top: cardTop, width: width * 0.94, height: Math.max(floor - cardTop, 0) } : null,
    };
  }

  const inner = width - 2 * EDGE;
  // 1:1 on a 1920px screen, but never so small that names can't be read.
  const scale = Math.min(Math.max(width / 1920, 760 / barWidth), inner / barWidth);
  const barTop = floor - barHeight * scale;
  const roomH = Math.max(barTop - GAP - top, 0);
  const fullW = Math.min(inner, roomH * RATIO);
  if (!hasCard) {
    return {
      video: { left: (width - fullW) / 2, top: top + (roomH - fullW / RATIO) / 2, width: fullW, height: fullW / RATIO },
      bar: { scale, top: barTop },
      card: null,
    };
  }
  // The card gets the space beside the video, at least a third of the screen.
  const cardW = Math.min(Math.max(inner - GAP - fullW, inner * 0.34, 300), 620);
  const videoW = Math.min(inner - GAP - cardW, fullW);
  const videoH = videoW / RATIO;
  const left = (width - videoW - GAP - cardW) / 2;
  return {
    video: { left, top: top + (roomH - videoH) / 2, width: videoW, height: videoH },
    bar: { scale, top: barTop },
    card: { left: left + videoW + GAP, top, width: cardW, height: roomH },
  };
}
