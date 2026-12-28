import React from "react";
import { Alert, Box, Button, Chip, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import LookingService, { type MyLooking } from "../../services/LookingService";
import ConfirmDialog from "../ConfirmDialog";
import { INK, SOFT, softCardSx, softChipSx } from "../tournament/softCard";
import { agoText, STATE_TEXT } from "./labels";
import type { About } from "./LookingDialogs";
import { PersonLine, PhoneLink, PostBody, quietButtonSx, ReportMenu } from "./PostCard";

const heading = { mb: 1.25, fontWeight: 900, fontStyle: "italic", fontSize: 21, color: "#fff !important" } as const;
const note = { fontWeight: 500, fontSize: 14.5, lineHeight: 1.5, color: `${SOFT} !important` } as const;
/** On the page itself, not in a card. */
const onGround = { fontWeight: 500, fontSize: 15, color: "rgba(255,255,255,0.88) !important" } as const;
const messageSx = { mt: 0.75, fontWeight: 500, fontSize: 15, lineHeight: 1.45, overflowWrap: "anywhere", color: `${INK} !important` } as const;

/** My posts with the replies to them, my replies to others, and the people I blocked. */
const MyLookingPanel: React.FC<{ data: MyLooking; onChanged: (message: string) => void; onReport: (about: About) => void; onBlock: (about: About) => void }> = ({ data, onChanged, onReport, onBlock }) => {
  const { t } = useTranslation();
  const [busy, setBusy] = React.useState("");
  const [problem, setProblem] = React.useState("");
  const [removing, setRemoving] = React.useState("");
  const run = async (id: string, action: () => Promise<unknown>, message: string) => {
    setBusy(id);
    setProblem("");
    try {
      await action();
      onChanged(message);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : t("Something went wrong. Please try again."));
    } finally {
      setBusy("");
    }
  };
  return (
    <Stack spacing={3}>
      {problem && <Alert severity="error">{problem}</Alert>}
      <Box component="section" aria-label={t("My posts")}>
        <Typography component="h2" sx={heading}>{t("My posts")}</Typography>
        {data.posts.length === 0 && <Typography sx={onGround}>{t("You haven't posted anything yet.")}</Typography>}
        <Stack spacing={1.5}>
          {data.posts.map((post) => (
            <Box key={post.id} component="article" sx={{ ...softCardSx, p: 2 }}>
              <PostBody post={post} corner={<Chip label={t(STATE_TEXT[post.state])} sx={{ ...softChipSx, flex: "none", ...(post.state === "open" ? { background: "#dcf5e7", color: "#0d5c36" } : {}) }} />} />
              {post.state === "hidden" && <Typography sx={{ ...note, mt: 1 }}>{t("Several people reported this post. We'll look at it and put it back if it's fine.")}</Typography>}
              <Box sx={{ mt: 1.75, pt: 1.5, borderTop: "1px solid #e6eeea" }}>
                <Typography sx={{ fontWeight: 800, fontSize: 14.5, color: `${INK} !important` }}>
                  {post.replies.length === 0 ? t("No replies yet") : post.replies.length === 1 ? t("1 reply") : t("{{n}} replies", { n: post.replies.length })}
                </Typography>
                {post.replies.map((reply) => {
                  const about: About = { postId: post.id, replyId: reply.id, name: reply.by.name };
                  return (
                    <Box key={reply.id} sx={{ mt: 1.5 }}>
                      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                        <PersonLine person={reply.by} detail={agoText(reply.createdAt)} />
                        <ReportMenu name={reply.by.name} onReport={() => onReport(about)} onBlock={() => onBlock(about)} />
                      </Stack>
                      <Typography sx={messageSx}>{reply.message}</Typography>
                      {reply.contact && <Box sx={{ mt: 1 }}><PhoneLink number={reply.contact} /></Box>}
                    </Box>
                  );
                })}
              </Box>
              <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap sx={{ mt: 1.75 }}>
                {post.state === "open" && (
                  <Button disabled={busy === post.id} data-ga-click="looking_close" onClick={() => run(post.id, () => LookingService.close(post.id), t("Your post is off the board."))} sx={{ ...quietButtonSx, background: "#eff5f2" }}>
                    {t("Found it, close the post")}
                  </Button>
                )}
                <Button disabled={busy === post.id} data-ga-click="looking_delete" onClick={() => setRemoving(post.id)} sx={{ ...quietButtonSx, color: "#b3261e" }}>{t("Delete")}</Button>
              </Stack>
            </Box>
          ))}
        </Stack>
      </Box>

      <Box component="section" aria-label={t("My replies")}>
        <Typography component="h2" sx={heading}>{t("My replies")}</Typography>
        {data.sent.length === 0 && <Typography sx={onGround}>{t("You haven't replied to anyone yet.")}</Typography>}
        <Stack spacing={1.5}>
          {data.sent.map(({ post, message, createdAt }) => (
            <Box key={post.id} component="article" sx={{ ...softCardSx, p: 2 }}>
              <PostBody post={post} corner={post.state === "open" ? undefined : <Chip label={t(STATE_TEXT[post.state])} sx={{ ...softChipSx, flex: "none" }} />} />
              <Box sx={{ mt: 1.5, pt: 1.5, borderTop: "1px solid #e6eeea" }}>
                <Typography sx={note}>{t("You wrote")} · {agoText(createdAt)}</Typography>
                <Typography sx={messageSx}>{message}</Typography>
              </Box>
              <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1.25} flexWrap="wrap" useFlexGap sx={{ mt: 1.5 }}>
                <PersonLine person={post.by} detail={t("Posted this")} />
                {post.contact && <PhoneLink number={post.contact} />}
              </Stack>
            </Box>
          ))}
        </Stack>
      </Box>

      {data.blocked.length > 0 && (
        <Box component="section" aria-label={t("Blocked people")}>
          <Typography component="h2" sx={heading}>{t("Blocked people")}</Typography>
          <Box sx={{ ...softCardSx, px: 2, py: 0.5 }}>
            {data.blocked.map((person) => (
              <Stack key={person.id} direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ py: 0.75 }}>
                <Typography sx={{ fontWeight: 700, fontSize: 15, overflowWrap: "anywhere", color: `${INK} !important` }}>{person.name}</Typography>
                <Button disabled={busy === person.id} onClick={() => run(person.id, () => LookingService.unblock(person.id), t("{{name}} is no longer blocked.", { name: person.name }))} sx={{ ...quietButtonSx, flex: "none" }}>{t("Unblock")}</Button>
              </Stack>
            ))}
          </Box>
        </Box>
      )}

      <ConfirmDialog
        open={Boolean(removing)}
        title="Delete this post?"
        content="The post and all replies to it are deleted. This can't be undone."
        confirmText="Delete"
        onClose={() => setRemoving("")}
        onConfirm={async () => {
          const id = removing;
          await run(id, () => LookingService.remove(id), t("Your post is deleted."));
          setRemoving("");
        }}
      />
    </Stack>
  );
};

export default MyLookingPanel;
