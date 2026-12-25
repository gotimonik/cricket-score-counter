import React, { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { useOverlayChannel } from "../utils/overlayChannel";
import StreamOverlay from "./StreamOverlay";

/**
 * /overlay/my?key=… — one overlay link for every match: shows the match its
 * owner is scoring now and moves on to the next one by itself, so the link is
 * set up once in OBS or Prism. All other link options (?theme=, ?bar=, ?x= …)
 * work as on /overlay/<code>.
 */
/** Seen while setting the link up, then gone: nothing may stay on a stream. */
const HINT_MS = 20_000;

const OverlayChannel: React.FC = () => {
  const { search } = useLocation();
  const token = useMemo(() => new URLSearchParams(search).get("key") ?? "", [search]);
  const { valid, match } = useOverlayChannel(token);
  const [hint, setHint] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setHint(false), HINT_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const waiting = !match;
  // No match yet: see-through, and the app's camera screen is told so.
  useEffect(() => {
    if (!waiting) return undefined;
    const els = [document.documentElement, document.body, document.getElementById("root")];
    const before = els.map((el) => el?.style.background ?? "");
    els.forEach((el) => el && (el.style.background = "transparent"));
    const w = window as unknown as { __cscOverlay?: unknown };
    w.__cscOverlay = { valid, status: "not_found", score: "", overs: "" };
    return () => {
      els.forEach((el, i) => el && (el.style.background = before[i]));
      delete w.__cscOverlay;
    };
  }, [waiting, valid]);

  if (match) return <StreamOverlay key={match.code} match={match} />;
  if (valid && !hint) return null;
  return (
    <div style={{ position: "fixed", left: 0, right: 0, bottom: "4%", display: "flex", justifyContent: "center", padding: "0 16px" }}>
      <div style={{ background: "#0F2E25", color: "#fff", borderRadius: 12, padding: "14px 22px", fontSize: 20, fontWeight: 700, textAlign: "center", fontFamily: "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" }}>
        {valid ? "Your stream link works. The score shows here when you start scoring a match." : "This overlay link isn't valid. Copy it again from Share."}
      </div>
    </div>
  );
};

export default OverlayChannel;
