import React from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import { ScienceRounded } from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import AuthService from "../../services/AuthService";
import { ADMIN_ANALYTICS_EMAIL } from "../../utils/constant";
import { DUMMY_KINDS, type DummyKind } from "../../utils/dummyMatch";
import LinkPage from "./LinkPage";

/** /admin/dummy-match: opens the scoring screen with a long match already played (admins only, English only). */
const DummyMatchPage: React.FC = () => {
  const navigate = useNavigate();
  const allowed = AuthService.isLoggedIn() && AuthService.getUser()?.email?.trim().toLowerCase() === ADMIN_ANALYTICS_EMAIL;
  const open = (kind: DummyKind) => {
    const code = Math.random().toString(36).substring(2, 8).toUpperCase().padEnd(6, "X");
    navigate(`/create-game?handoff=${code}&dummy=${kind}`);
  };
  return (
    <LinkPage title="Dummy match" icon={<ScienceRounded />} loading={false} error={allowed ? "" : "Only an admin can open this page. Log in with the admin account."}>
      {allowed && (
        <>
          <Typography sx={{ mt: 1.5, color: "#40505e" }}>
            Opens the scoring screen with a long match already played, to try it on this phone. Nothing is saved, and it isn't shown in any list. People you send its link to can watch it.
          </Typography>
          <Box sx={{ mt: 2, display: "grid", gap: 1 }}>
            {DUMMY_KINDS.map(({ kind, title, detail }) => (
              <ButtonBase
                key={kind}
                type="button"
                onClick={() => open(kind)}
                sx={{ p: 1.5, display: "block", textAlign: "left", borderRadius: 3, border: "1.5px solid rgba(15,46,37,0.18)", background: "#fff", fontFamily: "inherit", "&:hover": { borderColor: "#0F2E25" } }}
              >
                <Typography sx={{ fontWeight: 900, color: "#0F2E25" }}>{title}</Typography>
                <Typography sx={{ fontSize: 14, color: "#40505e" }}>{detail}</Typography>
              </ButtonBase>
            ))}
          </Box>
        </>
      )}
    </LinkPage>
  );
};

export default DummyMatchPage;
