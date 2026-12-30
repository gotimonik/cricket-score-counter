import React from "react";
import { useParams } from "react-router-dom";
import { Box, Button, TextField, Typography } from "@mui/material";
import { CheckCircleRounded } from "@mui/icons-material";
import useSWR from "swr";
import AuctionService, { AUCTION_ROLES } from "../../services/AuctionService";
import AuthService from "../../services/AuthService";
import PlayerAccountService from "../../services/PlayerAccountService";
import { readAmount } from "../../utils/auctionMoney";
import AppSpinner from "../AppSpinner";
import MetaHelmet from "../MetaHelmet";
import QrCode from "../share/QrCode";
import { Choice, PictureField } from "./fields";
import { A, AuctionFrame, Empty, LinkButton, Note, Panel, poster, useDo, whenText, inAuction } from "./kit";

/** /auction/:code/join -- a player puts their own name in. No account needed. */
const RegisterPage: React.FC = () => {
  const code = String(useParams().code ?? "").toUpperCase();
  const { run, busy, say, toast } = useDo();
  const { data, error } = useSWR(["auction-join", code], () => AuctionService.get(code), { revalidateOnFocus: false });
  const [d, setD] = React.useState({ name: "", phone: "", city: "", about: "", payRef: "" });
  const [role, setRole] = React.useState("");
  const [batting, setBatting] = React.useState("");
  const [bowling, setBowling] = React.useState("");
  const [photo, setPhoto] = React.useState("");
  const [answers, setAnswers] = React.useState<string[]>([]);
  const [done, setDone] = React.useState(false);
  const set = (key: keyof typeof d) => (e: React.ChangeEvent<HTMLInputElement>) => setD((x) => ({ ...x, [key]: e.target.value }));

  // People with a player profile don't type it all again.
  React.useEffect(() => {
    if (!AuthService.isLoggedIn()) return;
    PlayerAccountService.getMyPlayer().then((r) => {
      const p = r.player;
      if (!p) return;
      setD((x) => ({ ...x, name: x.name || p.name, city: x.city || (p.city ?? "") }));
      setRole((x) => x || ((AUCTION_ROLES as readonly string[]).includes(p.role ?? "") ? p.role ?? "" : ""));
    }).catch(() => undefined);
  }, []);

  const auction = data?.auction;
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (d.name.trim().length < 2) return say("Enter your name.", true);
    if (d.phone.replace(/\D/g, "").length < 7) return say("Enter your phone number.", true);
    if (!role) return say("Choose what you play as.", true);
    if (await run(() => AuctionService.register(code, { ...d, role, batting, bowling, photo, answers }))) {
      setDone(true);
      window.scrollTo?.(0, 0);
    }
    return undefined;
  };
  const fee = auction ? readAmount(auction.fee) : NaN;
  const pay = auction?.upiId ? `upi://pay?pa=${encodeURIComponent(auction.upiId)}&pn=${encodeURIComponent(auction.organizerName || auction.name)}${Number.isNaN(fee) ? "" : `&am=${fee}`}&cu=INR&tn=${encodeURIComponent(auction.name)}` : "";

  return (
    <>
      <MetaHelmet pageTitle={auction ? `Register as a player for ${auction.name}` : "Player registration"} canonical={`/auction/${code}/join`} robots="noindex,follow" />
      <AuctionFrame title={auction?.name ?? "Player registration"} back={`/auction/${code}`}>
        <Box sx={{ maxWidth: 560, mx: "auto" }}>
          {error ? <Empty title="This page didn't open" text={error instanceof Error ? error.message : "Check your connection and try again."} /> : !data || !auction ? <Box sx={{ display: "grid", placeItems: "center", py: 8 }}><AppSpinner size={34} /></Box> : done ? (
            <Panel sx={{ textAlign: "center", py: 4 }}>
              <CheckCircleRounded sx={{ fontSize: 58, color: A.sold }} />
              <Typography component="h2" sx={{ ...poster, fontSize: 30, mt: 1 }}>You're in, {d.name.trim().split(" ")[0]}</Typography>
              <Note sx={{ mt: 1, mb: 2 }}>The organizer looks at your entry and puts you on the list. {auction.startsAt ? `The auction starts ${whenText(auction.startsAt)}.` : ""}</Note>
              <LinkButton to={`/auction/${code}`} variant="contained">See the auction</LinkButton>
            </Panel>
          ) : !auction.registration || data.status === "done" ? (
            <Empty title="No names are taken right now" text="Ask the organizer if you still want to join."><LinkButton to={`/auction/${code}`} variant="contained">See the auction</LinkButton></Empty>
          ) : (
            <Box component="form" onSubmit={send} sx={{ display: "grid", gap: 2.25 }}>
              <Box>
                <Typography component="h2" sx={{ ...poster, fontSize: 34 }}>Put your name in</Typography>
                <Note sx={{ mt: 0.75 }}>Teams will bid for you. It takes a minute, and you don't need an account.</Note>
              </Box>
              <PictureField label="Add your photo" square raw url={photo} onChange={setPhoto} onProblem={(t) => say(t, true)} />
              <TextField label="Your name" value={d.name} onChange={set("name")} inputProps={{ maxLength: 60, autoComplete: "name" }} />
              <TextField label="Phone number" value={d.phone} onChange={set("phone")} inputProps={{ inputMode: "tel", maxLength: 20, autoComplete: "tel" }} helperText="Only the organizer sees it." />
              <Choice label="You play as" options={AUCTION_ROLES.map((r) => [r, r] as const)} value={role as "Batter"} onPick={setRole} />
              <Choice label="Batting" options={[["Right-hand bat", "Right hand"], ["Left-hand bat", "Left hand"]]} value={batting as "Right-hand bat"} onPick={setBatting} />
              {(role === "Bowler" || role === "All-rounder") && <Choice label="Bowling" options={["Right-arm fast", "Right-arm medium", "Left-arm fast", "Left-arm medium", "Off spin", "Leg spin", "Left-arm spin"].map((x) => [x, x] as const)} value={bowling} onPick={setBowling} />}
              <TextField label="City or area" value={d.city} onChange={set("city")} inputProps={{ maxLength: 60 }} />
              <TextField label="Best performance (if you like)" placeholder="68 off 31 in the final" value={d.about} onChange={set("about")} inputProps={{ maxLength: 140 }} helperText="Shown on the big screen when you are called." />
              {auction.questions.map((q, i) => <TextField key={q} label={q} value={answers[i] ?? ""} onChange={(e) => setAnswers((all) => Object.assign([...all], { [i]: e.target.value }))} inputProps={{ maxLength: 200 }} />)}
              {auction.fee && (
                <Panel title={`Entry fee: ${auction.fee}`}>
                  {auction.upiId ? (
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center" }}>
                      <QrCode value={pay} size={132} label={`UPI code to pay ${auction.upiId}`} />
                      <Box sx={{ flex: 1, minWidth: 180 }}><Note>Scan with any UPI app, or pay to <b style={{ overflowWrap: "anywhere" }}>{auction.upiId}</b>. The money goes straight to the organizer.</Note><Button href={pay} variant="outlined" sx={{ mt: 1, display: { sm: "none" } }}>Open my UPI app</Button></Box>
                    </Box>
                  ) : <Note>Pay the organizer directly.</Note>}
                  <TextField sx={{ mt: 1.75 }} size="small" label="Payment reference (if you have paid)" value={d.payRef} onChange={set("payRef")} inputProps={{ maxLength: 60 }} />
                </Panel>
              )}
              <Note>Your name, photo and playing details are shown to everyone in this auction once the organizer accepts you. Are you under 18? Ask a parent first.</Note>
              <Button type="submit" variant="contained" color="secondary" disabled={busy} sx={{ minHeight: { xs: 48, sm: 56 }, fontSize: { xs: 16, sm: 18 } }}>{busy ? "Sending" : "Put my name in"}</Button>
            </Box>
          )}
        </Box>
      </AuctionFrame>
      {toast}
    </>
  );
};

export default inAuction(RegisterPage);
