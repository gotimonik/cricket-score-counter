import React from "react";
import { createPortal } from "react-dom";
import { Helmet } from "react-helmet";
import { useTranslation } from "react-i18next";
import { useLocation, useParams } from "react-router-dom";
import { API_ROOT_URL } from "../services/AuthService";
import WebSocketService from "../services/WebSocketService";
import type { ScoreState } from "../types/cricket";
import { SocketIOClientEvents, SocketIOServerEvents } from "../utils/constant";
import { normalizeGameId } from "../utils/gameId";
import { createInningsKeeper } from "../utils/keptInnings";
import { canManageBigScreen, showsSponsorPlays } from "../utils/bigScreenAccess";
import { saveCommentaryOff, saveScreenSettings, useOverlayChannel } from "../utils/overlayChannel";
import { assignPanelKey, defaultPanelKeys, keyName, loadPanelKeys, PANEL_ACTIONS, savePanelKeys, type PanelAction } from "../utils/panelKeys";
import { readSponsors, sponsorTitle, type Sponsor } from "../utils/sponsors";
import { decodeScoreStateWire, encodeScoreStateForWire, type ScoreStateWirePayload } from "../utils/scoreStateWire";
import type { ScreenSettings } from "../utils/screenSettings";
import { loadPhotosOff, loadStreamDirect, savePhotosOff, saveStreamDirect, withPhotoChoice, type OverlayPlayerPick, type OverlaySceneExtra, type OverlaySceneKind } from "../utils/streamOverlay";
import { upcomingMatches, type LiveFixturesResponse } from "../utils/tournamentFixtures";
import StreamPreview from "./share/StreamPreview";
import TournamentControls from "./TournamentControls";

/**
 * /panel/<code>?key=… and /panel/my?key=… — a small control panel for the
 * computer that streams: buttons and single keys that put cards on the stream.
 * /panel/tournament?key=… follows the tournament's big screen (/screen).
 * Fits a small window or an OBS dock (Docks → Custom browser docks), and
 * "Keep on top" floats it over other programs where the browser can.
 * "Preview first": a press shows the card only here, a second press (or "Show
 * now") sends it. The same choice as in "Show on stream".
 *
 * The match's private overlay key is what allows it (OVERLAY_SCENE_SET). Plain
 * styles instead of MUI: the floating window is a separate document, where
 * MUI's styles don't arrive.
 */
const DURATIONS = [
  { seconds: 10, label: "10s" },
  { seconds: 20, label: "20s" },
  { seconds: 30, label: "30s" },
  { seconds: 3600, label: "Stay" },
];
const GROUPS: { id: PanelAction["group"]; label: string }[] = [
  { id: "main", label: "Match" },
  { id: "players", label: "Players" },
  { id: "innings", label: "Innings" },
  { id: "graphs", label: "Graphs" },
  { id: "tournament", label: "Tournament" },
];

type PipApi = { requestWindow: (size: { width: number; height: number }) => Promise<Window> };
const pipApi = (): PipApi | undefined => (window as unknown as { documentPictureInPicture?: PipApi }).documentPictureInPicture;

/** What a button needs from the score, or null when there is nothing to show yet. */
export const panelExtra = (action: PanelAction, state: ScoreState | null): OverlaySceneExtra | null => {
  const [first = "", second = ""] = state?.teams ?? [];
  const batting = state?.targetScore ? second : first;
  const bowling = state?.targetScore ? first : second;
  const on = state?.activePlayers;
  const pick = (name: string | undefined, team: string): OverlayPlayerPick | null => (name ? { name, team } : null);
  const striker = pick(on?.striker, batting);
  const bowler = pick(on?.bowler, bowling);
  switch (action.who) {
    case "striker":
      return striker && { player: striker };
    case "nonStriker": {
      const player = pick(on?.nonStriker, batting);
      return player && { player };
    }
    case "bowler":
      return bowler && { player: bowler };
    case "batters":
      return striker && bowler && { players: [striker, bowler] };
    case "team1":
      return first ? { team: first } : null;
    case "team2":
      return second && state?.targetScore ? { team: second } : null;
    default:
      return action.message ? { message: { title: action.message, detail: "", ...(action.cue ? { cue: action.cue } : {}) } } : {};
  }
};

/** For the whole tournament: the line above the score and the voice, on the big screen, TV view and the match page. */
const CommentarySwitch: React.FC<{ off: boolean; onChange: (off: boolean) => Promise<void> }> = ({ off, onChange }) => {
  const { t } = useTranslation();
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const press = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await onChange(!off);
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };
  return (
    <div style={{ marginTop: 8 }}>
      <button
        type="button"
        role="switch"
        aria-checked={!off}
        aria-label={t("Commentary")}
        disabled={busy}
        onClick={() => void press()}
        style={{ width: "100%", minHeight: 46, display: "flex", alignItems: "center", gap: 10, padding: "6px 12px", border: "1px solid rgba(255,255,255,0.16)", borderRadius: 9, font: "inherit", textAlign: "left", cursor: "pointer", color: "#fff", background: "#163a2f", opacity: busy ? 0.6 : 1 }}
      >
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 13.5, fontWeight: 800 }}>{off ? t("Commentary is off") : t("Commentary is on")}</span>
          <span style={{ display: "block", marginTop: 2, fontSize: 11.5, fontWeight: 600, color: "rgba(255,255,255,0.75)" }}>{t("Text and voice, in every match")}</span>
        </span>
        <span aria-hidden style={{ flex: "none", width: 42, height: 24, borderRadius: 99, padding: 3, boxSizing: "border-box", background: off ? "rgba(255,255,255,0.25)" : "#D9B45A", transition: "background 150ms" }}>
          <span style={{ display: "block", width: 18, height: 18, borderRadius: 99, background: "#fff", transform: off ? "none" : "translateX(18px)", transition: "transform 150ms" }} />
        </span>
      </button>
      {failed && <div role="alert" style={{ marginTop: 4, fontSize: 12.5, fontWeight: 700, color: "#ffb199" }}>{t("Couldn't save this. Try again in a moment.")}</div>}
    </div>
  );
};

/** Of the tournament's own panel (/panel/tournament). */
type TournamentPart = {
  commentary: React.ReactNode;
  settings?: ScreenSettings;
  onSettings: (change: Partial<ScreenSettings>) => Promise<void>;
};

const Panel: React.FC<{ code: string; matchKey: string; bigScreen: boolean; tournament?: TournamentPart }> = ({ code, matchKey, bigScreen, tournament }) => {
  const { t } = useTranslation();
  const [state, setState] = React.useState<ScoreState | null>(null);
  const [online, setOnline] = React.useState(false);
  const [seconds, setSeconds] = React.useState(20);
  const [keys, setKeys] = React.useState(loadPanelKeys);
  /** "Change keys": the button waiting for its new key ("" = none yet), or null. */
  const [editing, setEditing] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState("");
  const [direct, setDirect] = React.useState(loadStreamDirect);
  const [photosOff, setPhotosOff] = React.useState(loadPhotosOff);
  /** In the preview, not on the stream yet. */
  const [draft, setDraft] = React.useState<{ action: PanelAction; extra: OverlaySceneExtra } | null>(null);
  const [floating, setFloating] = React.useState<Window | null>(null);
  const socket = React.useMemo(() => new WebSocketService(), []);
  React.useEffect(() => () => socket.close(), [socket]);

  React.useEffect(() => {
    const keeper = createInningsKeeper();
    const onScore = (data: unknown) => {
      try {
        const payload = keeper.fill((typeof data === "string" ? JSON.parse(data) : data) as ScoreStateWirePayload);
        if (!payload) {
          socket.send(SocketIOClientEvents.GAME_JOIN, code);
          return;
        }
        setState(decodeScoreStateWire(payload) as ScoreState);
        setOnline(true);
      } catch {
        // keep the last good score
      }
    };
    const onStatus = (data: unknown) => {
      try {
        const p = (typeof data === "string" ? JSON.parse(data) : data) as { gameId?: string; status?: string };
        if (p?.status && (!p.gameId || p.gameId === code)) setOnline(p.status === "live");
      } catch {
        // ignore
      }
    };
    socket.startListening(SocketIOServerEvents.GAME_SCORE_UPDATED, onScore);
    socket.startListening(SocketIOServerEvents.GAME_STATUS, onStatus);
    socket.sendOnEveryConnect(SocketIOClientEvents.KEEPS_INNINGS, code);
    socket.sendOnEveryConnect(SocketIOClientEvents.GAME_JOIN, code);
    return () => {
      socket.stopListening(SocketIOServerEvents.GAME_SCORE_UPDATED, onScore);
      socket.stopListening(SocketIOServerEvents.GAME_STATUS, onStatus);
    };
  }, [code, socket]);

  React.useEffect(() => {
    if (!sent) return undefined;
    const timer = window.setTimeout(() => setSent(""), 2500);
    return () => window.clearTimeout(timer);
  }, [sent]);

  const isTournament = /^T[A-Z0-9]{6}$/.test(code);
  const actions = PANEL_ACTIONS.filter((a) => (a.group !== "tournament" || isTournament) && (!a.bigScreen || bigScreen));

  // Its sponsors, one button each; the organizer may add one during the match.
  const [sponsors, setSponsors] = React.useState<Sponsor[]>([]);
  React.useEffect(() => {
    if (!isTournament || !bigScreen) return undefined;
    let cancelled = false;
    const load = () =>
      fetch(`${API_ROOT_URL}/api/v1/live/${encodeURIComponent(code)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((body: { match?: { sponsors?: unknown } } | null) => !cancelled && body?.match && setSponsors(readSponsors(body.match.sponsors)))
        .catch(() => undefined);
    void load();
    const timer = window.setInterval(load, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [code, isTournament, bigScreen]);
  // Of the tournament's own panel: what is still to be played, asked again when a match ends.
  const [fixtures, setFixtures] = React.useState<LiveFixturesResponse | null>(null);
  const wantsFixtures = Boolean(tournament) && isTournament;
  const finished = Boolean(state?.winningTeam);
  React.useEffect(() => {
    if (!wantsFixtures) return undefined;
    let cancelled = false;
    const load = () =>
      fetch(`${API_ROOT_URL}/api/v1/live/${encodeURIComponent(code)}/fixtures?key=${encodeURIComponent(matchKey)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((body: LiveFixturesResponse | null) => !cancelled && Array.isArray(body?.teams) && setFixtures(body))
        .catch(() => undefined);
    void load();
    const timer = window.setInterval(load, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [wantsFixtures, code, matchKey, finished]);
  const upcoming = React.useMemo(() => upcomingMatches(fixtures), [fixtures]);
  const playSponsor = (s: Sponsor) => {
    if (!socket.isConnected()) {
      setSent(t("No connection. Try again in a moment."));
      return;
    }
    socket.send(SocketIOClientEvents.OVERLAY_SCENE_SET, { gameId: code, key: matchKey, kind: "sponsor", seconds: 30, sponsor: s.id });
    setSent(t("Playing {{sponsor}}", { sponsor: s.name }));
  };

  // Without a score there is nothing to draw the preview from.
  const previewing = !direct && !tournament && Boolean(state);
  const previewPayload = React.useMemo(() => (previewing && state ? encodeScoreStateForWire(state) : null), [previewing, state]);
  const previewScene = React.useMemo(() => (draft ? { kind: draft.action.kind, ...withPhotoChoice(draft.action.kind, draft.extra, photosOff) } : null), [draft, photosOff]);
  const press = (action: PanelAction) => {
    const extra = panelExtra(action, state);
    if (!extra) {
      setSent(t("{{card}}: nothing to show yet", { card: t(action.label) }));
      return;
    }
    // Taking a card away and the replay never wait.
    if (previewing && action.kind !== "hide" && action.kind !== "replay" && draft?.action.id !== action.id) {
      setSent("");
      setDraft({ action, extra });
      return;
    }
    show(action, extra);
  };
  const show = (action: PanelAction, extra: OverlaySceneExtra) => {
    if (!socket.isConnected()) {
      setSent(t("No connection. Try again in a moment."));
      return;
    }
    socket.send(SocketIOClientEvents.OVERLAY_SCENE_SET, { gameId: code, key: matchKey, kind: action.kind, seconds, ...withPhotoChoice(action.kind, extra, photosOff) });
    setDraft(null);
    setSent(action.kind === "hide" ? t("Back to the score bar") : t("Showing \"{{card}}\" on screen", { card: t(action.label) }));
  };

  // One listener, always with the latest state.
  const onKeyRef = React.useRef<(e: KeyboardEvent) => void>(() => undefined);
  onKeyRef.current = (e) => {
    // The tournament's panel has fields to type in, and no keys.
    if (e.repeat || tournament) return;
    const name = keyName(e);
    if (!name) return;
    if (editing !== null) {
      // Tab and Enter still move around and press buttons.
      if (!editing || name === "Tab") return;
      e.preventDefault();
      if (name !== "Escape") {
        const next = assignPanelKey(keys, editing, name === "Backspace" || name === "Delete" ? "" : name);
        setKeys(next);
        savePanelKeys(next);
      }
      setEditing("");
      return;
    }
    const action = actions.find((a) => keys[a.id] === name);
    if (!action) {
      if (name === "Escape" && draft) setDraft(null);
      return;
    }
    e.preventDefault();
    press(action);
  };
  React.useEffect(() => {
    const listener = (e: KeyboardEvent) => onKeyRef.current(e);
    const targets = [window, floating].filter((w): w is Window => Boolean(w));
    targets.forEach((w) => w.addEventListener("keydown", listener));
    return () => targets.forEach((w) => w.removeEventListener("keydown", listener));
  }, [floating]);

  const float = async () => {
    const api = pipApi();
    if (!api) return;
    try {
      const win = await api.requestWindow({ width: 340, height: 560 });
      win.document.title = t("Stream control panel");
      win.document.body.style.margin = "0";
      win.addEventListener("pagehide", () => setFloating(null));
      setFloating(win);
    } catch {
      setSent(t("Couldn't open the floating panel."));
    }
  };
  React.useEffect(() => () => floating?.close(), [floating]);

  const chip = (on: boolean): React.CSSProperties => ({
    border: "1px solid rgba(255,255,255,0.25)",
    borderRadius: 99,
    padding: "5px 11px",
    font: "inherit",
    fontSize: 12.5,
    fontWeight: 800,
    cursor: "pointer",
    background: on ? "#D9B45A" : "transparent",
    color: on ? "#0F2E25" : "#fff",
  });
  const score = state ? `${state.score ?? 0}/${state.wickets ?? 0} (${state.currentOver ?? 0}.${state.currentBallOfOver ?? 0})` : "";

  const content = (
    <div style={{ minHeight: "100vh", boxSizing: "border-box", padding: 10, background: "#0b1f19", color: "#fff", fontFamily: "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ width: 9, height: 9, flex: "none", borderRadius: 9, background: online ? "#43e08a" : "#ff8a65" }} />
        <span style={{ flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: 800, overflowWrap: "anywhere" }}>
          {state ? `${state.teams?.[0]} v ${state.teams?.[1]} · ${score}` : t("Waiting for match {{code}}", { code })}
        </span>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
        {DURATIONS.map((x) => (
          <button key={x.seconds} type="button" aria-pressed={seconds === x.seconds} onClick={() => setSeconds(x.seconds)} style={chip(seconds === x.seconds)}>
            {t(x.label)}
          </button>
        ))}
        {pipApi() && !floating && (
          <button type="button" onClick={float} style={chip(false)}>
            {t("Keep on top")}
          </button>
        )}
        <button
          type="button"
          aria-pressed={!direct}
          onClick={() => {
            setDirect(!direct);
            saveStreamDirect(!direct);
            setDraft(null);
          }}
          style={chip(!direct)}
        >
          {t("Preview first")}
        </button>
        <button
          type="button"
          aria-pressed={!photosOff}
          onClick={() => {
            setPhotosOff(!photosOff);
            savePhotosOff(!photosOff);
          }}
          style={chip(!photosOff)}
        >
          {t("Player photos")}
        </button>
        <button type="button" aria-pressed={editing !== null} onClick={() => setEditing((e) => (e === null ? "" : null))} style={chip(editing !== null)}>
          {editing === null ? t("Change keys") : t("Done")}
        </button>
        {editing !== null && (
          <button
            type="button"
            onClick={() => {
              setKeys(defaultPanelKeys());
              savePanelKeys(defaultPanelKeys());
              setEditing("");
            }}
            style={chip(false)}
          >
            {t("Reset keys")}
          </button>
        )}
      </div>
      {previewing && previewPayload && editing === null && (
        // Stays in sight while the buttons below are scrolled.
        <div role="group" aria-label={t("Preview")} style={{ position: "sticky", top: 0, zIndex: 1, margin: "8px -10px 0", padding: "4px 10px 8px", background: "#0b1f19" }}>
          <StreamPreview code={code} overlayKey={matchKey} payload={previewPayload} scene={previewScene} />
          <div style={{ display: "flex", alignItems: "center", gap: 6, minHeight: 36, marginTop: 6 }}>
            <span aria-live="polite" style={{ flex: 1, minWidth: 0, fontSize: 12.5, lineHeight: 1.3, fontWeight: 700, overflowWrap: "anywhere" }}>
              {draft ? t("{{card}}: only you see it", { card: t(draft.action.label) }) : t("Press a card to see it here first.")}
            </span>
            {draft && (
              <>
                <button type="button" onClick={() => setDraft(null)} style={{ ...chip(false), minHeight: 34 }}>
                  {t("Cancel")}
                </button>
                <button type="button" onClick={() => show(draft.action, draft.extra)} style={{ ...chip(true), minHeight: 34 }}>
                  {t("Show now")}
                </button>
              </>
            )}
          </div>
        </div>
      )}
      <div role="status" style={{ minHeight: 18, margin: "7px 0 2px", fontSize: 12.5, fontWeight: 700, color: "#F1D68A" }}>
        {editing ? t("Press the new key. Backspace removes it, Esc cancels.") : editing === "" ? t("Click a button, then press its new key.") : sent}
      </div>
      {sponsors.length > 0 && (
        <div role="group" aria-label={t("Play a sponsor")} style={{ marginTop: 6 }}>
          <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase", color: "rgba(255,255,255,0.72)", marginBottom: 4 }}>{t("Play a sponsor")}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 6 }}>
            {sponsors.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={editing !== null}
                onClick={() => playSponsor(s)}
                style={{ minHeight: 46, padding: "5px 6px", border: "1px solid rgba(241,214,138,0.5)", borderRadius: 9, font: "inherit", fontSize: 12.5, lineHeight: 1.15, fontWeight: 800, cursor: "pointer", color: "#fff", background: "#4a3a12", overflowWrap: "anywhere" }}
              >
                {s.name}
                {sponsorTitle(s) && <span style={{ display: "block", marginTop: 3, fontSize: 11, fontWeight: 700, color: "#F1D68A" }}>{t(sponsorTitle(s))}</span>}
              </button>
            ))}
          </div>
        </div>
      )}
      {GROUPS.map((g) => {
        const own = actions.filter((a) => a.group === g.id);
        return own.length ? (
          <div key={g.id} role="group" aria-label={t(g.label)} style={{ marginTop: 6 }}>
            <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase", color: "rgba(255,255,255,0.72)", marginBottom: 4 }}>{t(g.label)}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 6 }}>
              {own.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={previewing ? draft?.action.id === a.id : undefined}
                  onClick={() => (editing === null ? press(a) : setEditing(a.id))}
                  style={{
                    minHeight: 46,
                    padding: "5px 6px",
                    border: editing === a.id || draft?.action.id === a.id ? "2px solid #F1D68A" : "1px solid rgba(255,255,255,0.16)",
                    borderRadius: 9,
                    font: "inherit",
                    fontSize: 12.5,
                    lineHeight: 1.15,
                    fontWeight: 800,
                    cursor: "pointer",
                    color: "#fff",
                    background: a.id === "replay" ? "#b71c1c" : a.id === "hide" ? "#24584a" : "#163a2f",
                  }}
                >
                  {t(a.label)}
                  <span style={{ display: "block", marginTop: 3, fontSize: 11, fontWeight: 700, color: "#F1D68A" }}>{editing === a.id ? "…" : keys[a.id] || "–"}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null;
      })}
      <div style={{ marginTop: 10, fontSize: 11.5, fontWeight: 600, lineHeight: 1.35, color: "rgba(255,255,255,0.75)" }}>
        {previewing && `${t("With the preview on, press the same key or button again to show the card. Esc cancels.")} `}
        {t("The keys work while this panel is the active window. In OBS: Docks → Custom browser docks, and paste this page's address.")}
      </div>
    </div>
  );

  // The tournament's own panel: everything of "Show on stream".
  if (tournament)
    return (
      <TournamentControls
        code={code}
        matchKey={matchKey}
        state={state}
        online={online}
        title={state ? `${state.teams?.[0]} v ${state.teams?.[1]} · ${score}` : t("Waiting for match {{code}}", { code })}
        sponsors={sponsors}
        upcoming={upcoming}
        bigScreen={bigScreen}
        commentary={tournament.commentary}
        settings={tournament.settings}
        onSettings={(change) => {
          tournament.onSettings(change).catch(() => setSent(t("Couldn't save this. Try again in a moment.")));
        }}
        problem={sent}
        onSend={(scene: { kind: OverlaySceneKind; seconds: number } & OverlaySceneExtra) => {
          if (!socket.isConnected()) {
            setSent(t("No connection. Try again in a moment."));
            return false;
          }
          setSent("");
          socket.send(SocketIOClientEvents.OVERLAY_SCENE_SET, { gameId: code, key: matchKey, ...scene });
          return true;
        }}
      />
    );
  if (!floating) return content;
  return (
    <>
      {createPortal(content, floating.document.body)}
      <PanelNote>
        {t("The control panel is floating on top.")}
        <br />
        <button type="button" onClick={() => floating.close()} style={{ ...chip(true), marginTop: 12 }}>
          {t("Bring it back")}
        </button>
      </PanelNote>
    </>
  );
};

const PanelNote: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ minHeight: "100vh", boxSizing: "border-box", padding: 20, display: "grid", placeItems: "center", textAlign: "center", background: "#0b1f19", color: "#fff", fontSize: 15, fontWeight: 700, fontFamily: "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" }}>
    <div>{children}</div>
  </div>
);

const StreamPanel: React.FC = () => {
  const { t } = useTranslation();
  const { gameId: raw = "" } = useParams();
  const key = new URLSearchParams(useLocation().search).get("key") ?? "";
  const ofTournament = raw.toLowerCase() === "tournament";
  const every = ofTournament || raw.toLowerCase() === "my";
  const channel = useOverlayChannel(every ? key : "", ofTournament ? "tournament" : "account");
  const code = every ? "" : normalizeGameId(raw);
  const [valid, setValid] = React.useState<boolean | null>(null);
  React.useEffect(() => {
    if (every) return undefined;
    let cancelled = false;
    fetch(`${API_ROOT_URL}/api/v1/live/${encodeURIComponent(code)}/overlay-key/check?key=${encodeURIComponent(key)}`)
      .then((res) => res.json())
      .then((data: { valid?: boolean }) => !cancelled && setValid(Boolean(data.valid)))
      // Offline: show the panel, the server checks every press anyway.
      .catch(() => !cancelled && setValid(true));
    return () => {
      cancelled = true;
    };
  }, [every, code, key]);

  // The tournament's own answer counts again with the next one after a change here.
  const [justSet, setJustSet] = React.useState<boolean | null>(null);
  const answered = channel.info;
  const [changed, setChanged] = React.useState<Partial<ScreenSettings>>({});
  const changedAtRef = React.useRef(0);
  React.useEffect(() => {
    // An answer asked for before the change was saved doesn't know it yet.
    if (Date.now() - changedAtRef.current < 5000) return;
    setJustSet(null);
    setChanged({});
  }, [answered]);
  const settings = answered?.screen && { ...answered.screen, ...changed };
  const onSettings = async (change: Partial<ScreenSettings>) => {
    // Shown at once; put back when it couldn't be saved.
    changedAtRef.current = Date.now();
    const before = changed;
    setChanged((c) => ({ ...c, ...change }));
    try {
      await saveScreenSettings(key, change);
    } catch (e) {
      setChanged(before);
      throw e;
    }
  };
  const commentaryOff = justSet ?? answered?.commentaryOff;
  const commentary = ofTournament && commentaryOff !== undefined && (
    <CommentarySwitch
      off={commentaryOff}
      onChange={async (off) => {
        await saveCommentaryOff(key, off);
        changedAtRef.current = Date.now();
        setJustSet(off);
      }}
    />
  );

  const match = every ? channel.match : valid ? { code, key } : null;
  const wrong = every ? !channel.valid : valid === false;
  return (
    <>
      <Helmet>
        <title>{t("Stream control panel")}</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      {match ? (
        <Panel key={match.code} code={match.code} matchKey={match.key} bigScreen={ofTournament ? showsSponsorPlays() : canManageBigScreen()} tournament={ofTournament ? { commentary, settings, onSettings } : undefined} />
      ) : (
        <PanelNote>
          {wrong
            ? ofTournament
              ? t("This link isn't valid. Copy it again from the tournament's page.")
              : t("This link isn't valid. Copy it again from Share → \"Show score on your live stream\".")
            : every
              ? t("The panel opens when you start scoring a match.")
              : t("Loading…")}
          {!wrong && commentary}
        </PanelNote>
      )}
    </>
  );
};

export default StreamPanel;
