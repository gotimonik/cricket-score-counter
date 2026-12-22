import React from "react";
import { Alert, Box, CircularProgress, Paper, Typography } from "@mui/material";
import { Helmet } from "react-helmet";
import AppBar from "../AppBar";
import { pavilionPageSx } from "../ui/Pavilion";

/** The one-card page behind a scorer link (move a match, join as a scorer). */
const LinkPage: React.FC<{ title: string; icon: React.ReactNode; loading: boolean; error: string; children: React.ReactNode }> = ({ title, icon, loading, error, children }) => (
  <>
    <Helmet>
      <title>{title}</title>
      <meta name="robots" content="noindex,nofollow" />
    </Helmet>
    <AppBar showHomeMenuItem />
    <Box sx={{ flex: "1 0 auto", px: 1.5, py: { xs: 3, sm: 6 }, background: pavilionPageSx.background }}>
      <Paper elevation={0} sx={{ maxWidth: 440, mx: "auto", p: { xs: 2.5, sm: 3.5 }, borderRadius: 4, textAlign: "center", border: "1px solid rgba(15,46,37,0.12)", boxShadow: "0 12px 34px rgba(6,24,18,0.12)" }}>
        <Box sx={{ width: 64, height: 64, mx: "auto", mb: 1.5, borderRadius: "50%", display: "grid", placeItems: "center", color: "#F1D68A", background: "linear-gradient(150deg, #1d4b3b 0%, #0F2E25 100%)", "& svg": { fontSize: 32 } }}>
          {icon}
        </Box>
        <Typography component="h1" sx={{ fontWeight: 900, fontSize: 23, lineHeight: 1.25, color: "#0F2E25" }}>{title}</Typography>
        {error && <Alert severity="error" sx={{ mt: 2, textAlign: "left" }}>{error}</Alert>}
        {loading ? <CircularProgress sx={{ mt: 3 }} aria-label="Loading" /> : children}
      </Paper>
    </Box>
  </>
);

export default LinkPage;
