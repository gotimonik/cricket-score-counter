// The sounds of the coin toss, made on the spot (no sound files to load).
const MUTED_KEY = "csc-toss-muted";

export const isTossMuted = (): boolean => {
  try {
    return localStorage.getItem(MUTED_KEY) === "true";
  } catch {
    return false;
  }
};

export const setTossMuted = (muted: boolean): void => {
  try {
    localStorage.setItem(MUTED_KEY, String(muted));
  } catch {
    // ignore storage failures
  }
};

let context: AudioContext | null = null;

/** Must first be called from a tap: phones only allow sound after one. */
const audio = (): AudioContext | null => {
  if (isTossMuted()) return null;
  try {
    if (!context) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    }
    if (context.state === "suspended") void context.resume().catch(() => undefined);
    return context;
  } catch {
    return null;
  }
};

const tone = (
  ctx: AudioContext,
  { from, to = from, volume, seconds, delay = 0 }: { from: number; to?: number; volume: number; seconds: number; delay?: number },
) => {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + seconds * 0.6);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds);
};

/** A piece of noise that dies away (`fade` 0 = steady), through a filter and a volume. */
const noise = (ctx: AudioContext, seconds: number, fade: number) => {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** fade;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  source.connect(filter).connect(gain).connect(ctx.destination);
  return { source, filter, gain };
};

export type TossMaterial = "metal" | "wood" | "stone";

/** The thumb hitting the coin (or the bat, or the stone), then air rushing by. */
export const playFlick = (material: TossMaterial = "metal"): void => {
  const ctx = audio();
  if (!ctx) return;
  if (material === "metal") {
    tone(ctx, { from: 2350, volume: 0.16, seconds: 0.9 });
    tone(ctx, { from: 3720, volume: 0.09, seconds: 0.7 });
  } else {
    tone(ctx, { from: material === "wood" ? 520 : 780, to: 260, volume: 0.3, seconds: 0.14 });
  }
  const start = ctx.currentTime + 0.1;
  const { source, filter, gain } = noise(ctx, 1.65, 0);
  filter.type = "bandpass";
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(300, start);
  filter.frequency.exponentialRampToValueAtTime(1500, start + 0.75);
  filter.frequency.exponentialRampToValueAtTime(350, start + 1.6);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.16, start + 0.5);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.6);
  source.start(start);
};

/** One foot coming down. */
export const playStep = (): void => {
  const ctx = audio();
  if (!ctx) return;
  tone(ctx, { from: 150, to: 70, volume: 0.45, seconds: 0.16 });
  const { source, filter, gain } = noise(ctx, 0.08, 2);
  filter.type = "lowpass";
  filter.frequency.value = 1400;
  gain.gain.value = 0.2;
  source.start();
};

/** The landing: a deep thump, a burst of noise, and the thing itself ringing or knocking. */
export const playBoom = (material: TossMaterial = "metal"): void => {
  const ctx = audio();
  if (!ctx) return;
  tone(ctx, { from: 170, to: 36, volume: 0.9, seconds: 0.9 });
  const { source, filter, gain } = noise(ctx, 0.35, 3);
  filter.type = "lowpass";
  filter.frequency.value = 900;
  gain.gain.value = 0.6;
  source.start();
  if (material === "metal") {
    tone(ctx, { from: 1980, volume: 0.08, seconds: 1.3, delay: 0.04 });
    tone(ctx, { from: 2970, volume: 0.05, seconds: 1.1, delay: 0.04 });
  } else if (material === "wood") {
    tone(ctx, { from: 440, to: 300, volume: 0.4, seconds: 0.2 });
    tone(ctx, { from: 390, to: 280, volume: 0.2, seconds: 0.16, delay: 0.24 });
  } else {
    tone(ctx, { from: 900, to: 500, volume: 0.22, seconds: 0.1 });
  }
};

/** Android browsers only; iPhones have no vibration for web pages. */
export const buzz = (pattern: number | number[]): void => {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // ignore
  }
};
