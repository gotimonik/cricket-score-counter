import React from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, ButtonBase, Chip, IconButton, Menu, MenuItem, Stack, Typography } from "@mui/material";
import { CallRounded, EventRounded, MoreVertRounded, PlaceRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import type { LookingPerson, LookingPost } from "../../services/LookingService";
import PlayerAvatar from "../player/PlayerAvatar";
import { INK, SOFT, softCardSx, softChipSx } from "../tournament/softCard";
import { agoText, dayText, headline, KINDS } from "./labels";

export const darkButtonSx = {
  borderRadius: 99,
  px: 2.25,
  minHeight: 42,
  fontWeight: 800,
  textTransform: "none",
  color: "#fff",
  background: "#0F2E25",
  "&:hover": { background: "#1a4638" },
  "&.Mui-disabled": { color: "#fff", background: "#7d8f88" },
} as const;
export const quietButtonSx = { borderRadius: 99, px: 1.75, minHeight: 40, fontWeight: 800, textTransform: "none", color: INK } as const;

/** A phone number to tap. */
export const PhoneLink: React.FC<{ number: string }> = ({ number }) => (
  <Button component="a" href={`tel:${number}`} startIcon={<CallRounded />} data-ga-click="looking_call" sx={{ ...quietButtonSx, background: "#e4f3ec", "&:hover": { background: "#d3eadf" } }}>
    {number}
  </Button>
);

/** Photo and name; opens the player profile when there is one. */
export const PersonLine: React.FC<{ person: LookingPerson; detail: string }> = ({ person, detail }) => {
  const navigate = useNavigate();
  const { player } = person;
  const body = (
    <>
      <PlayerAvatar name={person.name} avatarUrl={player?.avatarUrl} size={34} />
      <Box sx={{ minWidth: 0, textAlign: "left" }}>
        <Typography sx={{ fontWeight: 800, fontSize: 14, lineHeight: 1.25, overflowWrap: "anywhere", color: `${INK} !important` }}>{person.name}</Typography>
        <Typography sx={{ fontWeight: 500, fontSize: 13, lineHeight: 1.3, color: `${SOFT} !important` }}>{detail}</Typography>
      </Box>
    </>
  );
  const sx = { display: "flex", alignItems: "center", gap: 1, minWidth: 0, borderRadius: 2 } as const;
  return player ? (
    <ButtonBase data-ga-click="looking_open_profile" onClick={() => navigate(`/players/${player.id}`)} sx={sx}>
      {body}
    </ButtonBase>
  ) : (
    <Box sx={sx}>{body}</Box>
  );
};

/** "Report" and "Block" behind the three dots. */
export const ReportMenu: React.FC<{ name: string; onReport: () => void; onBlock: () => void }> = ({ name, onReport, onBlock }) => {
  const { t } = useTranslation();
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null);
  const pick = (action: () => void) => () => {
    setAnchor(null);
    action();
  };
  return (
    <>
      <IconButton aria-label={t("Report or block {{name}}", { name })} aria-haspopup="menu" onClick={(e) => setAnchor(e.currentTarget)} sx={{ color: SOFT, flex: "none" }}>
        <MoreVertRounded />
      </IconButton>
      <Menu open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)}>
        <MenuItem onClick={pick(onReport)}>{t("Report")}</MenuItem>
        <MenuItem onClick={pick(onBlock)}>{t("Block {{name}}", { name })}</MenuItem>
      </Menu>
    </>
  );
};

/** What the post says: the same on the board and under "My posts". */
export const PostBody: React.FC<{ post: LookingPost; corner?: React.ReactNode }> = ({ post, corner }) => {
  const { t } = useTranslation();
  const kind = KINDS[post.kind];
  const place = { display: "flex", alignItems: "center", gap: 0.5, fontWeight: 600, fontSize: 14, color: `${SOFT} !important`, overflowWrap: "anywhere", "& svg": { fontSize: 18, flex: "none" } } as const;
  const chips = [...post.roles, ...(post.ball === "any" ? [] : [post.ball === "tennis" ? "Tennis ball" : "Leather ball"])];
  return (
    <>
      <Stack direction="row" spacing={1.25} alignItems="flex-start">
        <Box aria-hidden sx={{ width: 42, height: 42, flex: "none", borderRadius: "50%", display: "grid", placeItems: "center", color: "#fff", background: kind.color }}>
          {kind.icon}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h3" sx={{ fontWeight: 800, fontSize: 16.5, lineHeight: 1.3, overflowWrap: "anywhere", color: `${INK} !important` }}>{headline(post)}</Typography>
          <Stack direction="row" columnGap={1.5} rowGap={0.25} flexWrap="wrap" useFlexGap sx={{ mt: 0.4 }}>
            <Typography sx={place}><PlaceRounded /> {post.city}</Typography>
            {post.date && <Typography sx={place}><EventRounded /> {dayText(post.date)}</Typography>}
          </Stack>
        </Box>
        {corner}
      </Stack>
      {chips.length > 0 && (
        <Stack direction="row" gap={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1.25 }}>
          {chips.map((label) => <Chip key={label} label={t(label)} sx={softChipSx} />)}
        </Stack>
      )}
      {post.details && <Typography sx={{ mt: 1.25, fontWeight: 500, fontSize: 15, lineHeight: 1.5, overflowWrap: "anywhere", color: `${INK} !important` }}>{post.details}</Typography>}
    </>
  );
};

/** A post on the board. */
const PostCard: React.FC<{ post: LookingPost; onReply: () => void; onReport: () => void; onBlock: () => void }> = ({ post, onReply, onReport, onBlock }) => {
  const { t } = useTranslation();
  return (
    <Box component="article" aria-label={headline(post)} sx={{ ...softCardSx, p: 2, display: "flex", flexDirection: "column" }}>
      <PostBody post={post} corner={post.mine ? <Chip label={t("Your post")} sx={{ ...softChipSx, flex: "none" }} /> : <ReportMenu name={post.by.name} onReport={onReport} onBlock={onBlock} />} />
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1.25} flexWrap="wrap" useFlexGap sx={{ mt: "auto", pt: 1.75 }}>
        <PersonLine person={post.by} detail={agoText(post.createdAt)} />
        {post.mine ? null : post.replied ? (
          post.contact ? <PhoneLink number={post.contact} /> : <Typography sx={{ fontWeight: 700, fontSize: 14, color: `${SOFT} !important` }}>{t("You replied")}</Typography>
        ) : (
          <Button data-ga-click="looking_reply" onClick={onReply} sx={darkButtonSx}>{t("Reply")}</Button>
        )}
      </Stack>
    </Box>
  );
};

export default PostCard;
