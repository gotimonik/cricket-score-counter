import React from "react";
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { AddRounded, ChevronRightRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import LookingService, {
  LOOKING_KINDS,
  LOOKING_ROLES,
  type LookingBall,
  type LookingKind,
  type LookingPost,
  type NewLookingPost,
  type ReportReason,
} from "../../services/LookingService";
import { SHIRTS } from "../home/sporty";
import { INK, SOFT } from "../tournament/softCard";
import { headline, KINDS, todayText } from "./labels";
import PlaceField from "../location/PlaceField";
import { darkButtonSx, PhoneLink, quietButtonSx } from "./PostCard";

const paper = { sx: { borderRadius: 4 } };
const labelSx = { mb: 0.75, fontWeight: 800, fontSize: 14, color: `${INK} !important` } as const;
const hintSx = { fontWeight: 500, fontSize: 13.5, lineHeight: 1.45, color: `${SOFT} !important` } as const;
const problemOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Please try again.");

const EMPTY: NewLookingPost = { kind: "players", city: "", date: "", roles: [], ball: "any", teamName: "", details: "", contact: "" };

type DayChoice = "any" | "today" | "tomorrow" | "pick";

/** A question in plain words, its field right under it, and a short note if needed. */
const Question: React.FC<{ id: string; label: string; note?: string; children: React.ReactNode }> = ({ id, label, note, children }) => (
  <Box>
    <Typography component="label" htmlFor={id} sx={{ ...labelSx, display: "block", fontSize: 16 }}>{label}</Typography>
    {children}
    {note && <Typography id={`${id}-note`} sx={{ ...hintSx, mt: 0.75 }}>{note}</Typography>}
  </Box>
);

/** Buttons of which one is on, or (`many`) any number. */
const Choices: React.FC<{ label: string; many?: boolean; options: Array<{ value: string; text: string }>; chosen: string[]; onPick: (value: string) => void }> = ({ label, many, options, chosen, onPick }) => (
  <Box role={many ? "group" : "radiogroup"} aria-label={label}>
    <Typography sx={{ ...labelSx, fontSize: 16 }}>{label}</Typography>
    <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap>
      {options.map(({ value, text }) => {
        const on = chosen.includes(value);
        return (
          <ButtonBase
            key={value}
            {...(many ? { "aria-pressed": on } : { role: "radio", "aria-checked": on })}
            onClick={() => onPick(value)}
            sx={{
              px: 2,
              minHeight: 46,
              borderRadius: 99,
              border: `1.5px solid ${on ? "#0F2E25" : "#b9cbc3"}`,
              background: on ? "#0F2E25" : "#fff",
              color: on ? "#fff" : INK,
              fontFamily: "inherit",
              fontWeight: 700,
              fontSize: 15.5,
              "&.Mui-focusVisible": { outline: "3px solid #D9B45A", outlineOffset: 2 },
            }}
          >
            {text}
          </ButtonBase>
        );
      })}
    </Stack>
  </Box>
);

/** Write a post: first what you need, then a few questions; only the city must be filled in. */
export const PostDialog: React.FC<{ open: boolean; kind?: LookingKind | ""; city?: string; onClose: () => void; onPosted: () => void }> = ({ open, kind, city, onClose, onPosted }) => {
  const { t } = useTranslation();
  const [post, setPost] = React.useState<NewLookingPost>(EMPTY);
  const [step, setStep] = React.useState<"kind" | "details">("kind");
  const [day, setDay] = React.useState<DayChoice>("any");
  const [more, setMore] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState("");
  React.useEffect(() => {
    if (!open) return;
    setPost({ ...EMPTY, kind: kind || "players", city: city ?? "" });
    // Already looking at one kind on the board: no need to ask again.
    setStep(kind ? "details" : "kind");
    setDay("any");
    setMore(false);
    setProblem("");
    // Only when it opens: typing must not be thrown away.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  // The city comes from the player profile, which may load a moment later.
  React.useEffect(() => {
    if (open && city) setPost((p) => (p.city ? p : { ...p, city }));
  }, [open, city]);
  const set = (change: Partial<NewLookingPost>) => setPost((p) => ({ ...p, ...change }));
  const hasRoles = post.kind === "players" || post.kind === "team";
  const pickDay = (choice: DayChoice) => {
    setDay(choice);
    const now = new Date();
    if (choice === "tomorrow") now.setDate(now.getDate() + 1);
    set({ date: choice === "today" || choice === "tomorrow" ? todayText(now) : "" });
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (post.city.trim().length < 2) {
      setProblem(t("Enter your city or area."));
      return;
    }
    if (day === "pick" && !post.date) {
      setProblem(t("Pick the day, or choose Any day."));
      return;
    }
    setBusy(true);
    setProblem("");
    try {
      await LookingService.create({ ...post, roles: hasRoles ? post.roles : [], teamName: post.kind === "team" ? "" : post.teamName });
      onPosted();
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setBusy(false);
    }
  };
  const field = { fullWidth: true, sx: { "& .MuiInputBase-input": { fontSize: 16 }, "& .MuiOutlinedInput-root": { background: "#fff" } } } as const;
  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="xs" PaperProps={paper}>
      <DialogTitle sx={{ fontWeight: 900, color: INK }}>{t(step === "kind" ? "What do you need?" : KINDS[post.kind].choice)}</DialogTitle>
      {step === "kind" ? (
        <>
          <DialogContent>
            <Stack spacing={1.25} sx={{ pt: 1.5 }}>
              {LOOKING_KINDS.map((k) => (
                <ButtonBase
                  key={k}
                  onClick={() => {
                    set({ kind: k });
                    setStep("details");
                  }}
                  sx={{
                    justifyContent: "flex-start",
                    gap: 1.5,
                    p: 1.5,
                    minHeight: 64,
                    borderRadius: 3,
                    border: "1.5px solid #cfdcd6",
                    background: "#fff",
                    fontFamily: "inherit",
                    textAlign: "left",
                    "&:hover": { borderColor: "#0F2E25" },
                    "&.Mui-focusVisible": { outline: "3px solid #D9B45A", outlineOffset: 2 },
                  }}
                >
                  <Box aria-hidden sx={{ width: 42, height: 42, flex: "none", borderRadius: "50%", display: "grid", placeItems: "center", color: "#fff", background: SHIRTS[KINDS[k].shirt][0] }}>{KINDS[k].icon}</Box>
                  <Typography component="span" sx={{ flex: 1, fontWeight: 800, fontSize: 16.5, lineHeight: 1.3, color: `${INK} !important` }}>{t(KINDS[k].choice)}</Typography>
                  <ChevronRightRounded aria-hidden sx={{ color: SOFT, flex: "none" }} />
                </ButtonBase>
              ))}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={onClose} sx={quietButtonSx}>{t("Cancel")}</Button>
          </DialogActions>
        </>
      ) : (
        <Box component="form" onSubmit={submit} noValidate sx={{ display: "flex", flexDirection: "column", minHeight: 0 }}>
          <DialogContent>
            <Stack spacing={2.75} sx={{ pt: 1.5 }}>
              <Question id="looking-city" label={t("Which city or area?")}>
                <PlaceField id="looking-city" required maxLength={60} value={{ name: post.city, mapUrl: post.mapUrl ?? "" }} onChange={({ name, mapUrl }) => set({ city: name, mapUrl })} inputSx={field.sx} />
              </Question>
              <Box>
                <Choices
                  label={t("Which day?")}
                  options={[{ value: "any", text: t("Any day") }, { value: "today", text: t("Today") }, { value: "tomorrow", text: t("Tomorrow") }, { value: "pick", text: t("Pick a day") }]}
                  chosen={[day]}
                  onPick={(value) => pickDay(value as DayChoice)}
                />
                {day === "pick" && (
                  <TextField {...field} type="date" value={post.date} onChange={(e) => set({ date: e.target.value })} inputProps={{ min: todayText(), "aria-label": t("Day") }} sx={{ ...field.sx, mt: 1.25 }} />
                )}
              </Box>
              <Question id="looking-details" label={t("Your message (optional)")}>
                <TextField {...field} id="looking-details" placeholder={t(KINDS[post.kind].hint)} value={post.details} onChange={(e) => set({ details: e.target.value })} inputProps={{ maxLength: 300 }} multiline minRows={3} />
              </Question>
              <Question id="looking-phone" label={t("Your phone number (optional)")} note={t("Hidden. Only people who reply to you can see it.")}>
                <TextField {...field} id="looking-phone" type="tel" value={post.contact} onChange={(e) => set({ contact: e.target.value })} inputProps={{ maxLength: 24, autoComplete: "tel", "aria-describedby": "looking-phone-note" }} />
              </Question>
              {more ? (
                <>
                  {post.kind !== "team" && (
                    <Question id="looking-team" label={t("Team name")}>
                      <TextField {...field} id="looking-team" value={post.teamName} onChange={(e) => set({ teamName: e.target.value })} inputProps={{ maxLength: 60 }} />
                    </Question>
                  )}
                  {hasRoles && (
                    <Choices
                      many
                      label={t(post.kind === "team" ? "I play as" : "Who do you need?")}
                      options={LOOKING_ROLES.map((role) => ({ value: role, text: t(role) }))}
                      chosen={post.roles}
                      onPick={(role) => set({ roles: post.roles.includes(role) ? post.roles.filter((r) => r !== role) : [...post.roles, role] })}
                    />
                  )}
                  <Choices
                    label={t("Which ball?")}
                    options={[{ value: "any", text: t("Any") }, { value: "tennis", text: t("Tennis ball") }, { value: "leather", text: t("Leather ball") }]}
                    chosen={[post.ball]}
                    onPick={(ball) => set({ ball: ball as LookingBall })}
                  />
                </>
              ) : (
                <Button startIcon={<AddRounded />} onClick={() => setMore(true)} sx={{ ...quietButtonSx, alignSelf: "flex-start", minHeight: { xs: 40, sm: 46 }, border: "1.5px dashed #b9cbc3" }}>
                  {t(post.kind === "players" ? "Add team name, player type or ball" : post.kind === "team" ? "Add how you play or ball type" : "Add team name or ball type")}
                </Button>
              )}
              <Typography sx={hintSx}>
                {t("Everyone can see your post, with your name.")} {t("By posting you agree to the")} <a href="/terms" target="_blank" rel="noopener noreferrer">{t("Terms of Use")}</a>. {t("No abuse, spam or scams.")}
              </Typography>
            </Stack>
          </DialogContent>
          {problem && <Alert severity="error" sx={{ mx: 3, my: 1, flexShrink: 0 }}>{problem}</Alert>}
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button
              onClick={() => {
                setProblem("");
                setStep("kind");
              }}
              disabled={busy}
              sx={{ ...quietButtonSx, minHeight: { xs: 44, sm: 50 } }}
            >
              {t("Back")}
            </Button>
            <Button type="submit" disabled={busy} data-ga-click="looking_post" sx={{ ...darkButtonSx, flex: 1, minHeight: { xs: 44, sm: 50 }, fontSize: { xs: 14, sm: 16 } }}>{t(busy ? "Posting…" : "Post")}</Button>
          </DialogActions>
        </Box>
      )}
    </Dialog>
  );
};

/** Reply to a post; afterwards shows the poster's number, if they gave one. */
export const ReplyDialog: React.FC<{ post: LookingPost | null; onClose: () => void; onReplied: (id: string, contact: string) => void }> = ({ post, onClose, onReplied }) => {
  const { t } = useTranslation();
  const [message, setMessage] = React.useState("");
  const [contact, setContact] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState("");
  const [done, setDone] = React.useState<{ contact: string } | null>(null);
  const id = post?.id;
  React.useEffect(() => {
    if (!id) return;
    setMessage("");
    setProblem("");
    setDone(null);
  }, [id]);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!post) return;
    if (message.trim().length < 2) {
      setProblem(t("Write a short message."));
      return;
    }
    setBusy(true);
    setProblem("");
    try {
      const sent = await LookingService.reply(post.id, message, contact);
      setDone(sent);
      onReplied(post.id, sent.contact);
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={Boolean(post)} onClose={busy ? undefined : onClose} fullWidth maxWidth="xs" PaperProps={paper}>
      <DialogTitle sx={{ fontWeight: 900, color: INK, overflowWrap: "anywhere" }}>{done ? t("Reply sent") : post ? headline(post) : ""}</DialogTitle>
      {done ? (
        <>
          <DialogContent>
            <Stack spacing={1.5} alignItems="flex-start">
              <Typography sx={{ ...hintSx, fontSize: 15 }}>
                {done.contact
                  ? t("{{name}} left a phone number for people who reply:", { name: post?.by.name })
                  : t("{{name}} can see your reply now, with your phone number if you gave one.", { name: post?.by.name })}
              </Typography>
              {done.contact && <PhoneLink number={done.contact} />}
              <Typography sx={hintSx}>{t("Stay safe: meet at the ground, and don't send money to people you don't know.")}</Typography>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={onClose} sx={darkButtonSx}>{t("Done")}</Button>
          </DialogActions>
        </>
      ) : (
        <Box component="form" onSubmit={submit} noValidate>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1.5 }}>
              <TextField label={t("Your message")} value={message} onChange={(e) => setMessage(e.target.value)} inputProps={{ maxLength: 300 }} multiline minRows={3} fullWidth autoFocus />
              <TextField
                label={t("Your phone number (optional)")}
                type="tel"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                inputProps={{ maxLength: 24, autoComplete: "tel" }}
                helperText={t("Only {{name}} sees your message and number.", { name: post?.by.name })}
                fullWidth
              />
              {problem && <Alert severity="error">{problem}</Alert>}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={onClose} disabled={busy} sx={quietButtonSx}>{t("Cancel")}</Button>
            <Button type="submit" disabled={busy} data-ga-click="looking_send_reply" sx={darkButtonSx}>{t(busy ? "Sending…" : "Send reply")}</Button>
          </DialogActions>
        </Box>
      )}
    </Dialog>
  );
};

const REASONS: Array<[ReportReason, string]> = [
  ["spam", "Spam or advertising"],
  ["abuse", "Rude, hateful or threatening"],
  ["scam", "Looks like a scam"],
  ["other", "Something else"],
];

/** Who the report or block is about: the poster, or (`replyId`) someone who replied to my post. */
export type About = { postId: string; name: string; replyId?: string };

export const ReportDialog: React.FC<{ about: About | null; onClose: () => void; onDone: (message: string) => void }> = ({ about, onClose, onDone }) => {
  const { t } = useTranslation();
  const [reason, setReason] = React.useState<ReportReason>("spam");
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState("");
  React.useEffect(() => {
    if (!about) return;
    setReason("spam");
    setProblem("");
  }, [about]);
  const report = async () => {
    if (!about) return;
    setBusy(true);
    try {
      await LookingService.report(about.postId, reason, about.replyId);
      onDone(t("Thank you. We'll look at it."));
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={Boolean(about)} onClose={busy ? undefined : onClose} fullWidth maxWidth="xs" PaperProps={paper}>
      <DialogTitle sx={{ fontWeight: 900, color: INK, overflowWrap: "anywhere" }}>
        {t(about?.replyId ? "Report the reply from {{name}}" : "Report the post from {{name}}", { name: about?.name })}
      </DialogTitle>
      <DialogContent>
        <RadioGroup aria-label={t("Reason")} value={reason} onChange={(e) => setReason(e.target.value as ReportReason)}>
          {REASONS.map(([value, label]) => <FormControlLabel key={value} value={value} control={<Radio />} label={t(label)} />)}
        </RadioGroup>
        {problem && <Alert severity="error">{problem}</Alert>}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} disabled={busy} sx={quietButtonSx}>{t("Cancel")}</Button>
        <Button onClick={report} disabled={busy} data-ga-click="looking_report" sx={darkButtonSx}>{t("Send report")}</Button>
      </DialogActions>
    </Dialog>
  );
};
