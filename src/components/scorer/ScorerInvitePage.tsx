import React from "react";
import { Avatar, Button, Typography } from "@mui/material";
import { SportsCricketRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import AuthService from "../../services/AuthService";
import ScorerService from "../../services/ScorerService";
import { resolveApiMediaUrl } from "../../utils/mediaUrl";
import { goldButtonSx } from "../ui/Pavilion";
import LinkPage from "./LinkPage";

/** /scorer-invite/:tournamentId?k=… : join a tournament as a scorer. */
const ScorerInvitePage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { tournamentId = "" } = useParams();
  const token = new URLSearchParams(location.search).get("k") ?? "";
  const [invite, setInvite] = React.useState<{ name: string; organizerName: string; logoUrl: string } | null>(null);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    ScorerService.previewInvite(tournamentId, token)
      .then((r) => !cancelled && setInvite(r))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Something went wrong."));
    return () => {
      cancelled = true;
    };
  }, [tournamentId, token]);

  const join = async () => {
    if (!AuthService.isLoggedIn()) {
      navigate("/login", { state: { next_redirect: `${location.pathname}${location.search}` } });
      return;
    }
    setBusy(true);
    setError("");
    try {
      await ScorerService.join(tournamentId, token);
      navigate(`/tournaments/${encodeURIComponent(tournamentId)}?tab=matches`, { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Something went wrong."));
      setBusy(false);
    }
  };

  return (
    <LinkPage title={t("You're invited to score")} icon={<SportsCricketRounded />} loading={!invite && !error} error={error}>
      {invite && (
        <>
          {invite.logoUrl && <Avatar src={resolveApiMediaUrl(invite.logoUrl)} alt="" variant="rounded" sx={{ width: 72, height: 72, mx: "auto", mt: 2 }} />}
          <Typography sx={{ mt: 1.5, fontWeight: 900, fontSize: 18, color: "#0F2E25", overflowWrap: "anywhere" }}>{invite.name}</Typography>
          <Typography sx={{ color: "#526274", fontSize: 14, overflowWrap: "anywhere" }}>{t("Organized by {{name}}", { name: invite.organizerName })}</Typography>
          <Typography sx={{ my: 2, fontSize: 14.5, color: "#40505e" }}>
            {t("You'll be able to start and score this tournament's matches. Teams, fixtures and settings stay with the organizer, who can see your name.")}
          </Typography>
          <Button data-ga-click="scorer_join" fullWidth variant="contained" disabled={busy} onClick={join} sx={goldButtonSx}>
            {AuthService.isLoggedIn() ? t("Join as a scorer") : t("Sign in to join")}
          </Button>
        </>
      )}
    </LinkPage>
  );
};

export default ScorerInvitePage;
