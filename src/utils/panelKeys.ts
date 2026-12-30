import type { OverlaySceneKind } from "./streamOverlay";

/** Buttons of the stream control panel (StreamPanel.tsx) and the keys that press them. */
export type PanelAction = {
  id: string;
  label: string;
  key: string;
  kind: OverlaySceneKind;
  group: "main" | "players" | "innings" | "graphs" | "tournament";
  /** Filled in from the live score. */
  who?: "striker" | "nonStriker" | "bowler" | "batters" | "team1" | "team2";
  message?: string;
  /** The sponsor of the drinks break plays first. */
  cue?: "drinks";
  /** Only with the big screen (utils/bigScreenAccess.ts). */
  bigScreen?: boolean;
};

export const PANEL_ACTIONS: PanelAction[] = [
  { id: "hide", label: "Back to score bar", key: "H", kind: "hide", group: "main" },
  { id: "replay", label: "Replay", key: "R", kind: "replay", group: "main" },
  { id: "summary", label: "Match summary", key: "M", kind: "summary", group: "main" },
  { id: "equation", label: "Runs needed", key: "E", kind: "equation", group: "main" },
  { id: "crease", label: "At the crease", key: "I", kind: "crease", group: "players", bigScreen: true },
  { id: "striker", label: "Striker", key: "S", kind: "player", who: "striker", group: "players" },
  { id: "nonStriker", label: "Non-striker", key: "N", kind: "player", who: "nonStriker", group: "players" },
  { id: "bowler", label: "Bowler", key: "B", kind: "player", who: "bowler", group: "players" },
  { id: "compare", label: "Batter v bowler", key: "C", kind: "compare", who: "batters", group: "players" },
  { id: "squads", label: "Both teams", key: "Q", kind: "squads", group: "players" },
  { id: "mvp", label: "Top performers", key: "V", kind: "mvp", group: "players" },
  { id: "innings1", label: "1st innings", key: "1", kind: "batting", who: "team1", group: "innings" },
  { id: "innings2", label: "2nd innings", key: "2", kind: "batting", who: "team2", group: "innings" },
  { id: "bowling", label: "Bowling card", key: "3", kind: "bowling", group: "innings" },
  { id: "partnership", label: "Partnerships", key: "A", kind: "partnership", group: "innings" },
  { id: "fow", label: "Fall of wickets", key: "F", kind: "fow", group: "innings" },
  { id: "overs", label: "Last 5 overs", key: "O", kind: "overs", group: "innings" },
  { id: "manhattan", label: "Manhattan", key: "4", kind: "manhattan", group: "graphs" },
  { id: "worm", label: "Worm", key: "5", kind: "worm", group: "graphs" },
  { id: "runrate", label: "Run rate", key: "6", kind: "runrate", group: "graphs" },
  { id: "points", label: "Points table", key: "P", kind: "points", group: "tournament" },
  { id: "fixtures", label: "Next matches", key: "U", kind: "fixtures", group: "tournament" },
  { id: "topRuns", label: "Most runs", key: "7", kind: "topRuns", group: "tournament" },
  { id: "topWickets", label: "Most wickets", key: "8", kind: "topWickets", group: "tournament" },
  { id: "sponsors", label: "Sponsors", key: "9", kind: "sponsors", group: "tournament" },
  { id: "drinks", label: "Drinks break", key: "D", kind: "message", message: "Drinks break", cue: "drinks", group: "main" },
];

type KeyPress = Pick<KeyboardEvent, "code" | "key" | "ctrlKey" | "altKey" | "shiftKey" | "metaKey">;

/** "S", "Ctrl+Shift+S", "F5"; "" for a modifier on its own. By the key's place, so Shift+1 is not "!". */
export const keyName = (e: KeyPress): string => {
  if (/^(Control|Shift|Alt|Meta|AltGraph|CapsLock|Dead|Unidentified)$/.test(e.key)) return "";
  const code = /^Key([A-Z])$/.exec(e.code)?.[1] ?? /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1];
  // Letters by what they type (other keyboard layouts), digits by their place.
  const plain = /^[a-z]$/i.test(e.key) ? e.key.toUpperCase() : (code ?? (e.key === " " ? "Space" : e.key));
  return [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", e.metaKey && "Cmd", plain].filter(Boolean).join("+");
};

const STORAGE_KEY = "csc-panel-keys";
export type PanelKeys = Record<string, string>;
export const defaultPanelKeys = (): PanelKeys => Object.fromEntries(PANEL_ACTIONS.map((a) => [a.id, a.key]));

export const loadPanelKeys = (): PanelKeys => {
  const keys = defaultPanelKeys();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as PanelKeys | null;
    PANEL_ACTIONS.forEach((a) => {
      if (typeof saved?.[a.id] === "string") keys[a.id] = saved[a.id];
    });
  } catch {
    // blocked or broken storage: the ready-made keys
  }
  return keys;
};
export const savePanelKeys = (keys: PanelKeys): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  } catch {
    // only until the panel is closed
  }
};

/** Gives a button a key; the button that had it loses it. */
export const assignPanelKey = (keys: PanelKeys, id: string, key: string): PanelKeys => ({
  ...Object.fromEntries(Object.entries(keys).map(([k, v]) => [k, key && v === key ? "" : v])),
  [id]: key,
});
