/*
 * The sounds of an auction room, made on the spot (no files): a knock of the
 * hammer, a paddle going up, the last seconds, and a voice that reads the bid.
 */
let ctx: AudioContext | null = null;
const audio = (): AudioContext | null => {
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!ctx && Ctor) ctx = new Ctor();
    if (ctx?.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
};

const tone = (from: number, to: number, seconds: number, loud: number, type: OscillatorType = "sine", wait = 0) => {
  const a = audio();
  if (!a) return;
  const start = a.currentTime + wait;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(to, 1), start + seconds);
  gain.gain.setValueAtTime(loud, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(a.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
};

const knock = (wait = 0) => {
  tone(190, 55, 0.16, 0.7, "triangle", wait);
  tone(900, 200, 0.04, 0.25, "square", wait);
};

export const auctionSounds = {
  bid: () => tone(520, 880, 0.12, 0.18, "triangle"),
  sold: () => {
    knock();
    knock(0.22);
    [523, 659, 784].forEach((f, i) => tone(f, f, 0.5, 0.12, "triangle", 0.45 + i * 0.1));
  },
  unsold: () => {
    knock();
    tone(300, 180, 0.4, 0.12, "triangle", 0.25);
  },
  open: () => tone(330, 660, 0.25, 0.12, "sine"),
  tick: () => tone(1200, 1100, 0.05, 0.1, "square"),
};

/** Call from a tap: browsers only allow sound after one. */
export const unlockSound = () => {
  audio();
  if (voiceReady) return;
  voiceReady = true;
  try {
    // iPhones only let a page speak later if it spoke once during a tap.
    const quiet = new SpeechSynthesisUtterance(" ");
    quiet.volume = 0;
    window.speechSynthesis?.speak(quiet);
  } catch {
    // No voice on this device.
  }
};
let voiceReady = false;

/** Reads this aloud, instead of what was being said. "" only stops. */
export const speak = (text: string) => {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    if (!text) return;
    const say = new SpeechSynthesisUtterance(text);
    say.lang = "en-IN";
    say.rate = 1.02;
    synth.speak(say);
  } catch {
    // No voice on this device.
  }
};
