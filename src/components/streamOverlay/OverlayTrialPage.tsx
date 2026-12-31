import React from "react";
import { useLocation, useParams } from "react-router-dom";
import { requestOverlayLink } from "../../utils/overlayLink";
import StreamOverlay from "../StreamOverlay";

/**
 * /overlay/try/:gameId -- the frame of the preview in "Show on stream"
 * (share/StreamPreview.tsx). Only what that page sends is drawn; nothing here
 * goes to viewers.
 */
const OverlayTrialPage: React.FC = () => {
  const { gameId = "" } = useParams();
  // From the control panel, which has it already.
  const asked = new URLSearchParams(useLocation().search);
  const given = asked.get("key") ?? "";
  const [key, setKey] = React.useState(given);
  // Points table, leaders and next matches of a private tournament need the key.
  const tournament = /^T[A-Z0-9]{6}$/.test(gameId);
  React.useEffect(() => {
    if (!tournament || given) return undefined;
    let cancelled = false;
    void requestOverlayLink(gameId).then((link) => {
      if (!cancelled && link.status === "ready") setKey(new URL(link.url).searchParams.get("key") ?? "");
    });
    return () => {
      cancelled = true;
    };
  }, [gameId, tournament, given]);
  const match = React.useMemo(() => ({ code: gameId, key }), [gameId, key]);
  return <StreamOverlay trial match={match} trialSponsorLook={asked.get("sponsors") ?? ""} />;
};

export default OverlayTrialPage;
