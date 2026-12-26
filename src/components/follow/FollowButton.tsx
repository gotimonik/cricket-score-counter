import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button, Snackbar, type SxProps, type Theme } from "@mui/material";
import { NotificationsActiveRounded, NotificationAddRounded } from "@mui/icons-material";
import { goldGlow, LIVE_BOARD } from "../../utils/brand";
import AuthService from "../../services/AuthService";
import FollowService, { type FollowKind } from "../../services/FollowService";
import { enablePush } from "../../utils/push";

const GETS: Record<FollowKind, string> = {
  player: "We'll tell you when they play, and about fifties, hundreds and wicket hauls.",
  tournament: "We'll tell you when matches start and who wins.",
  auction: "We'll remind you before it starts, and tell you when it is live and when the squads are ready.",
  match: "We'll tell you about wickets, fifties, the innings break and the result.",
};

/**
 * Follow a player, a tournament, an auction or one match, and get its alerts. Made for
 * dark board-green surfaces. Asks to sign in first when needed.
 */
const FollowButton: React.FC<{ kind: FollowKind; id: string; fullWidth?: boolean; sx?: SxProps<Theme> }> = ({ kind, id, fullWidth, sx }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [following, setFollowing] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState("");

  React.useEffect(() => {
    setFollowing(false);
    if (!id || !AuthService.isLoggedIn()) return undefined;
    let cancelled = false;
    FollowService.isFollowing(kind, id)
      .then((r) => !cancelled && setFollowing(r.following))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [kind, id]);

  const toggle = async () => {
    if (!AuthService.isLoggedIn()) {
      navigate("/login", { state: { next_redirect: location.pathname } });
      return;
    }
    setBusy(true);
    try {
      const { following: now } = following ? await FollowService.unfollow(kind, id) : await FollowService.follow(kind, id);
      setFollowing(now);
      if (!now) setNotice("You won't get alerts for this any more.");
      else {
        const push = await enablePush();
        setNotice(
          push === "denied"
            ? `${GETS[kind]} Alerts are in the bell; to get them on your phone, allow notifications for this app in your phone's settings.`
            : GETS[kind],
        );
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        data-ga-click={`${following ? "unfollow" : "follow"}_${kind}`}
        aria-pressed={following}
        disabled={busy}
        fullWidth={fullWidth}
        onClick={toggle}
        startIcon={following ? <NotificationsActiveRounded /> : <NotificationAddRounded />}
        sx={[
          {
            textTransform: "none",
            fontWeight: 900,
            fontSize: "calc(14px * var(--app-font-scale, 1))",
            borderRadius: 99,
            minHeight: 38,
            px: 2,
            color: following ? LIVE_BOARD.goldLight : "#fff",
            background: following ? goldGlow(16) : "rgba(255,255,255,0.07)",
            border: `1px solid ${following ? LIVE_BOARD.gold : "rgba(255,255,255,0.35)"}`,
            "&:hover": { background: "rgba(255,255,255,0.14)", borderColor: LIVE_BOARD.goldLight },
            "&:focus-visible": { outline: `2px solid ${LIVE_BOARD.goldLight}`, outlineOffset: 3 },
            "&.Mui-disabled": { color: "rgba(255,255,255,0.75)" },
          },
          ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
        ]}
      >
        {kind === "auction" ? (following ? "Reminder is on" : "Remind me") : following ? "Following" : kind === "match" ? "Get match alerts" : "Follow"}
      </Button>
      <Snackbar open={Boolean(notice)} autoHideDuration={6000} onClose={() => setNotice("")} message={notice} />
    </>
  );
};

export default FollowButton;
