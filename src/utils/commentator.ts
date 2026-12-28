/*
 * The commentator's voice and the sounds of the ground, made on the spot: the
 * device's own voice (free, works offline), and a crowd, the bat and the
 * stumps from Web Audio. No files to load.
 */
import type { CommentaryLang } from "./commentaryWords";
import type { Call, CrowdSound, Line, Mood } from "./liveCommentary";

const voiceKey = () => (lang === "en" ? "csc-commentary-voice" : `csc-commentary-voice-${lang}`);
const CROWD_KEY = "csc-commentary-crowd";
const read = (key: string) => {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Only for this visit then.
  }
};

const synth = (): SpeechSynthesis | null => (typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window ? window.speechSynthesis : null);
/** False in Android's app web view and on many TVs. */
export const canSpeak = (): boolean => Boolean(synth());

// ---- Voice -----------------------------------------------------------------------
let lang: CommentaryLang = "en";
export const setCommentaryLang = (next: CommentaryLang) => {
  lang = next;
};
const allVoices = () => synth()?.getVoices() ?? [];
/** The device's voices for the language of the commentary. */
export const voicesNow = (): SpeechSynthesisVoice[] => allVoices().filter((v) => new RegExp(`^${lang}([-_]|$)`, "i").test(v.lang));
/** It has voices, but none for this language: better silent than Hindi read by an English voice. */
export const lacksVoice = (): boolean => allVoices().length > 0 && voicesNow().length === 0;

/** Lifelike voices first, then Indian and British English; the novelty ones last. */
export const rankVoice = (v: Pick<SpeechSynthesisVoice, "name" | "lang">): number => {
  let points = 0;
  if (/natural|neural|premium|enhanced|siri/i.test(v.name)) points += 50;
  if (/google|online/i.test(v.name)) points += 20;
  if (/en[-_]IN/i.test(v.lang)) points += 30;
  else if (/^(?!en)/i.test(v.lang)) points += 1;
  else if (/en[-_](GB|AU)/i.test(v.lang)) points += 15;
  if (/rishi|prabhat|ravi|daniel|ryan|arthur|male/i.test(v.name) && !/female/i.test(v.name)) points += 6;
  if (/compact|eloquence|espeak|albert|bad news|bahh|bells|boing|bubbles|cellos|fred|good news|jester|junior|organ|ralph|superstar|trinoids|whisper|wobble|zarvox|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley/i.test(v.name)) points -= 60;
  return points;
};
export const bestVoice = (): SpeechSynthesisVoice | undefined => {
  const all = voicesNow();
  const chosen = read(voiceKey());
  return all.find((v) => v.voiceURI === chosen) ?? [...all].sort((a, b) => rankVoice(b) - rankVoice(a))[0];
};
/** For the picker: best first, without the joke voices (unless there is nothing else). */
export const voiceChoices = (): SpeechSynthesisVoice[] => {
  const all = voicesNow().sort((a, b) => rankVoice(b) - rankVoice(a));
  const good = all.filter((v) => rankVoice(v) >= 0);
  return good.length ? good : all;
};
export const chooseVoice = (uri: string) => write(voiceKey(), uri);

/** How each mood sounds: faster and higher when something happens. */
const SOUND_OF: Record<Mood, { rate: number; pitch: number; volume: number }> = {
  calm: { rate: 1.02, pitch: 1, volume: 0.9 },
  up: { rate: 1.12, pitch: 1.12, volume: 1 },
  roar: { rate: 1.18, pitch: 1.32, volume: 1 },
  low: { rate: 0.94, pitch: 0.88, volume: 0.9 },
};

let running = false;
let queue: Line[] = [];
let speaking: SpeechSynthesisUtterance | null = null;
let watchdog = 0;

const next = () => {
  window.clearTimeout(watchdog);
  speaking = null;
  const line = running ? queue.shift() : undefined;
  const s = synth();
  if (!line || !s) {
    duck(false);
    return;
  }
  if (lacksVoice()) {
    queue = [];
    duck(false);
    return;
  }
  const say = new SpeechSynthesisUtterance(line.text);
  const voice = bestVoice();
  if (voice) say.voice = voice;
  say.lang = voice?.lang ?? `${lang}-IN`;
  Object.assign(say, SOUND_OF[line.mood]);
  const done = () => {
    if (speaking === say) next();
  };
  say.onend = done;
  say.onerror = done;
  // Kept here: browsers forget to call onend for one that was thrown away.
  speaking = say;
  duck(true);
  s.speak(say);
  // Some browsers never say that they are done.
  watchdog = window.setTimeout(() => {
    s.cancel();
    done();
  }, 5000 + line.text.length * 130);
};

/** Says this after what is being said. Small talk still waiting is dropped, so the voice keeps up with the match. */
export const comment = (call: Call) => {
  if (!running) return;
  (call.sounds ?? []).forEach((sound) => playCrowd(sound));
  queue = [...queue.filter((l) => l.mood !== "calm").slice(-2), ...call.lines.filter((l) => l.text?.trim())];
  if (!speaking) next();
};

/** From a tap: phones only allow sound after one. */
export const startCommentary = (welcome: Call) => {
  running = true;
  queue = [];
  synth()?.cancel();
  speaking = null;
  startCrowd();
  comment(welcome);
};
/** Another language or voice: what was waiting is dropped, and it says hello in the new one. */
export const switchCommentary = (hello: Call) => {
  if (!running) return;
  queue = [];
  window.clearTimeout(watchdog);
  speaking = null;
  synth()?.cancel();
  comment(hello);
};
export const stopCommentary = () => {
  running = false;
  queue = [];
  window.clearTimeout(watchdog);
  speaking = null;
  synth()?.cancel();
  stopCrowd();
};

// ---- The ground ------------------------------------------------------------------
export const isCrowdOn = () => read(CROWD_KEY) !== "off";
export const setCrowdOn = (on: boolean) => {
  write(CROWD_KEY, on ? "on" : "off");
  if (!running) return;
  if (on) startCrowd();
  else stopCrowd();
};

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let murmur: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
const MURMUR = 0.05;

const audio = (): AudioContext | null => {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!ctx && Ctor) ctx = new Ctor();
    if (ctx?.state === "suspended") void ctx.resume().catch(() => undefined);
    return ctx;
  } catch {
    return null;
  }
};

/** Many voices at once: soft noise that swells and falls unevenly. */
const crowdNoise = (a: AudioContext): AudioBuffer => {
  if (noise) return noise;
  const length = Math.floor(a.sampleRate * 6);
  noise = a.createBuffer(1, length, a.sampleRate);
  const data = noise.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    last = last * 0.96 + (Math.random() * 2 - 1) * 0.28;
    // Whole swells in the six seconds, so the loop has no seam to hear.
    const t = (i / length) * Math.PI * 2;
    data[i] = last * (0.75 + 0.16 * Math.sin(t * 5) + 0.09 * Math.sin(t * 13 + 1));
  }
  return noise;
};

const crowdSource = (a: AudioContext, low: number, high: number) => {
  const source = a.createBufferSource();
  source.buffer = crowdNoise(a);
  source.loop = true;
  const from = a.createBiquadFilter();
  from.type = "highpass";
  from.frequency.value = low;
  const to = a.createBiquadFilter();
  to.type = "lowpass";
  to.frequency.value = high;
  const gain = a.createGain();
  gain.gain.value = 0.0001;
  source.connect(from).connect(to).connect(gain).connect(a.destination);
  return { source, gain };
};

const startCrowd = () => {
  const a = audio();
  if (!a || murmur || !isCrowdOn()) return;
  murmur = crowdSource(a, 180, 900);
  murmur.gain.gain.exponentialRampToValueAtTime(MURMUR, a.currentTime + 1.5);
  murmur.source.start();
};
const stopCrowd = () => {
  const a = ctx;
  if (!a || !murmur) return;
  const { source, gain } = murmur;
  murmur = null;
  gain.gain.cancelScheduledValues(a.currentTime);
  gain.gain.setTargetAtTime(0.0001, a.currentTime, 0.15);
  source.stop(a.currentTime + 0.8);
};
/** The crowd is a little quieter under the voice. */
const duck = (down: boolean) => {
  if (ctx && murmur) murmur.gain.gain.setTargetAtTime(down ? MURMUR * 0.55 : MURMUR, ctx.currentTime, 0.3);
};

const swell = (loud: number, seconds: number, high: number, wait: number) => {
  const a = audio();
  if (!a) return;
  const at = a.currentTime + wait;
  const { source, gain } = crowdSource(a, 350, high);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(loud, at + 0.35);
  gain.gain.setValueAtTime(loud, at + seconds * 0.35);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  source.start(at, Math.random() * 5);
  source.stop(at + seconds);
};
const knock = (from: number, to: number, seconds: number, loud: number, wait = 0) => {
  const a = audio();
  if (!a) return;
  const at = a.currentTime + wait;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + seconds);
  gain.gain.setValueAtTime(loud, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  osc.connect(gain).connect(a.destination);
  osc.start(at);
  osc.stop(at + seconds + 0.02);
};

const playCrowd = (sound: CrowdSound) => {
  if (!isCrowdOn()) return;
  if (sound === "bat") {
    knock(1150, 320, 0.07, 0.5);
    knock(420, 160, 0.1, 0.35);
  } else if (sound === "stumps") {
    [0, 0.05, 0.13, 0.24].forEach((wait, i) => knock(1500 - i * 190, 520, 0.09, 0.4 - i * 0.07, wait));
  } else if (sound === "cheer") swell(0.22, 3.6, 2600, 0.15);
  else if (sound === "roar") swell(0.38, 5.5, 3400, 0.15);
  else swell(0.09, 1.6, 700, 0.1);
};
