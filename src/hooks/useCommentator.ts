import { useCallback, useEffect, useRef, useState } from "react";
import type { ScoreState } from "../types/cricket";
import type { CommentaryLang } from "../utils/commentaryWords";
import { breakCall, callFor, liveItems, resultCall, resultLine, signatureOf, speechOf, tossCall, waitsForShot, welcomeCall } from "../utils/liveCommentary";
import { canSpeak, comment, setCommentaryLang, startCommentary, stopCommentary, switchCommentary } from "../utils/commentator";

/** Room for the scorer's undo, and for the picks after a ball. */
const SETTLE_MS = 900;
/** The scorer taps where the ball went just after scoring it. */
const SHOT_MS = 5000;

/**
 * Speaks the match while it is on. What happened before somebody started to
 * listen isn't read out, an undone ball is forgotten, and after a gap (no
 * signal) it goes on with the last ball only.
 */
const useCommentator = (state: ScoreState | null, resultText = "", lang: CommentaryLang = "en") => {
  const [on, setOn] = useState(false);
  const available = canSpeak();
  const stateRef = useRef(state);
  stateRef.current = state;
  const resultRef = useRef(resultText);
  resultRef.current = resultText;
  // The page's result text is in English.
  if (lang !== "en") resultRef.current = "";
  const langRef = useRef(lang);
  const heard = useRef(new Map<string, string>());
  /** Toss, target and result already said. */
  const said = useRef({ toss: "", target: 0, result: "" });
  const waitingSince = useRef(0);

  /** Everything up to now counts as heard. */
  const catchUp = (s: ScoreState | null) => {
    heard.current = new Map(s ? liveItems(s).map((i) => [i.key, signatureOf(i)]) : []);
    said.current = { toss: (s && tossCall(s)?.key) || "", target: s?.targetScore ?? 0, result: s?.winningTeam ?? "" };
    waitingSince.current = 0;
  };

  const start = useCallback(() => {
    const s = stateRef.current;
    catchUp(s);
    setCommentaryLang(langRef.current);
    startCommentary(welcomeCall(s, resultRef.current, langRef.current));
    setOn(true);
  }, []);
  const stop = useCallback(() => {
    stopCommentary();
    setOn(false);
  }, []);
  useEffect(() => () => stopCommentary(), []);
  useEffect(() => {
    if (langRef.current === lang) return;
    langRef.current = lang;
    setCommentaryLang(lang);
    switchCommentary({ lines: [{ text: speechOf(lang).sample, mood: "up" }] });
  }, [lang]);

  useEffect(() => {
    if (!on || !state) return undefined;
    const items = liveItems(state, lang);
    const keys = new Set(items.map((i) => i.key));
    // Undone, or another innings.
    Array.from(heard.current.keys()).forEach((key) => !keys.has(key) && heard.current.delete(key));
    const toss = tossCall(state, lang);
    const newToss = Boolean(toss && toss.key !== said.current.toss);
    if (newToss && toss) {
      said.current.toss = toss.key;
      if (!items.length) comment(toss.call);
    }
    const fresh = items.filter((i, at) => {
      const before = heard.current.get(i.key);
      return before === undefined || (before !== signatureOf(i) && at >= items.length - 2);
    });
    const newTarget = state.targetScore > 0 && said.current.target === 0;
    const over = Boolean(state.winningTeam) && said.current.result !== state.winningTeam;
    if (!state.targetScore) said.current.target = 0;
    if (!state.winningTeam) said.current.result = "";
    if (!fresh.length && !newTarget && !over) {
      waitingSince.current = 0;
      return undefined;
    }

    if (!waitingSince.current) waitingSince.current = Date.now();
    const patience = fresh.length && waitsForShot(state, items) ? SHOT_MS : SETTLE_MS;
    const timer = window.setTimeout(
      () => {
        waitingSince.current = 0;
        const team = state.targetScore > 0 ? state.teams[1] : state.teams[0];
        const balls = fresh.filter((i) => i.kind === "ball");
        const behind = balls.length > 2;
        const corrected = balls.length === 1 && heard.current.has(balls[0].key);
        if (corrected) comment({ lines: [{ text: speechOf(lang).correction, mood: "calm" }] });
        // One call for all of it: the lines of one ball belong together.
        const calls = (behind ? fresh.slice(fresh.indexOf(balls[balls.length - 1])) : fresh).map((i) => callFor(i, team, lang));
        if (newTarget) {
          said.current.target = state.targetScore;
          calls.push(breakCall(state, lang));
        }
        if (over) {
          said.current.result = state.winningTeam;
          calls.push(resultCall(resultRef.current || resultLine(state, lang), lang));
        }
        items.forEach((i) => heard.current.set(i.key, signatureOf(i)));
        comment({ lines: calls.flatMap((c) => c.lines), sounds: calls.flatMap((c) => c.sounds ?? []) });
      },
      Math.max(patience - (Date.now() - waitingSince.current), 0),
    );
    return () => window.clearTimeout(timer);
  }, [on, state, lang]);

  // The screen stays on while listening: a locked phone stops the voice.
  useEffect(() => {
    if (!on) return undefined;
    type Lock = { release: () => Promise<void> };
    const wake = (navigator as unknown as { wakeLock?: { request: (kind: "screen") => Promise<Lock> } }).wakeLock;
    let lock: Lock | null = null;
    let ended = false;
    const hold = () => {
      if (document.visibilityState !== "visible" || !wake) return;
      wake
        .request("screen")
        .then((l) => {
          if (ended) void l.release().catch(() => undefined);
          else lock = l;
        })
        .catch(() => undefined);
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      ended = true;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release().catch(() => undefined);
    };
  }, [on]);

  return { available, on, start, stop };
};

export default useCommentator;
