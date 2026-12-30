import React from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, ButtonBase, Chip, IconButton, Menu, MenuItem, Stack, Typography } from "@mui/material";
import { CallRounded, EventRounded, MoreVertRounded, OpenInNewRounded, PlaceRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import type { LookingPerson, LookingPost } from "../../services/LookingService";
import PlayerAvatar from "../player/PlayerAvatar";
import { shirtBackground } from "../home/sporty";
import { INK, SOFT, softCardSx, softChipSx } from "../tournament/softCard";
import { isGoogleMapsUrl } from "../../utils/maps";
import { agoText, dayText, headline, KINDS } from "./labels";

export const darkButtonSx = {
  borderRadius: 99,
  px: 2.25,
  minHeight: { xs: 36, sm: 42 },
  fontWeight: 800,
  textTransform: "none",
  color: "#fff",
  background: "#0F2E25",
  "&:hover": { background: "#1a4638" },
  "&.Mui-disabled": { color: "#fff", background: "#7d8f88" },
} as const;
export const quietButtonSx = { borderRadius: 99, px: 1.75, minHeight: { xs: 36, sm: 40 }, fontWeight: 800, textTransform: "none", color: INK } as const;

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
export const ReportMenu: React.FC<{ onShirt?: boolean; name: string; onReport: () => void; onBlock: () => void }> = ({ onShirt, name, onReport, onBlock }) => {
  const { t } = useTranslation();
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null);
  const pick = (action: () => void) => () => {
    setAnchor(null);
    action();
  };
  return (
    <>
      <IconButton aria-label={t("Report or block {{name}}", { name })} aria-haspopup="menu" onClick={(e) => setAnchor(e.currentTarget)} sx={{ color: onShirt ? "#fff" : SOFT, flex: "none", my: -0.5, mr: -0.75 }}>
        <MoreVertRounded />
      </IconButton>
      <Menu open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)}>
        <MenuItem onClick={pick(onReport)}>{t("Report")}</MenuItem>
        <MenuItem onClick={pick(onBlock)}>{t("Block {{name}}", { name })}</MenuItem>
      </Menu>
    </>
  );
};

/** What the post says, the headline on a team shirt: the same on the board and under "My posts". For a card with padding 2. */
export const PostBody: React.FC<{ post: LookingPost; corner?: React.ReactNode }> = ({ post, corner }) => {
  const { t } = useTranslation();
  const kind = KINDS[post.kind];
  const place = { display: "flex", alignItems: "center", gap: 0.5, fontWeight: 700, fontSize: 14.5, color: "#fff !important", overflowWrap: "anywhere", "& svg": { fontSize: 18, flex: "none" } } as const;
  const chips = [...post.roles, ...(post.ball === "any" ? [] : [post.ball === "tennis" ? "Tennis ball" : "Leather ball"])];
  return (
    <>
      <Stack direction="row" spacing={1.25} alignItems="flex-start" sx={{ position: "relative", overflow: "hidden", mx: -2, mt: -2, mb: 0.25, p: 1.75, borderRadius: "16px 16px 0 0", background: shirtBackground(kind.shirt) }}>
        <Box aria-hidden sx={{ width: 42, height: 42, flex: "none", borderRadius: "50%", display: "grid", placeItems: "center", color: INK, background: "#fff" }}>
          {kind.icon}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h3" sx={{ fontWeight: 900, fontStyle: "italic", fontSize: 18, lineHeight: 1.25, overflowWrap: "anywhere", color: "#fff !important", textShadow: "0 1px 3px rgba(0,0,0,0.35)" }}>{headline(post)}</Typography>
          <Stack direction="row" columnGap={1.5} rowGap={0.25} flexWrap="wrap" useFlexGap sx={{ mt: 0.4 }}>
            {post.mapUrl && isGoogleMapsUrl(post.mapUrl) ? (
              <Typography component="a" href={post.mapUrl} target="_blank" rel="noopener noreferrer" data-ga-click="looking_open_map" aria-label={t("{{place}}, open in Google Maps", { place: post.city })} sx={{ ...place, minHeight: 32, textDecoration: "underline", textUnderlineOffset: "3px" }}>
                <PlaceRounded /> {post.city} <OpenInNewRounded sx={{ fontSize: "15px !important" }} />
              </Typography>
            ) : (
              <Typography sx={place}><PlaceRounded /> {post.city}</Typography>
            )}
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
      <PostBody post={post} corner={post.mine ? <Chip label={t("Your post")} sx={{ ...softChipSx, flex: "none" }} /> : <ReportMenu onShirt name={post.by.name} onReport={onReport} onBlock={onBlock} />} />
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1.25} flexWrap="wrap" useFlexGap sx={{ mt: "auto", pt: 1.75 }}>
        <PersonLine person={post.by} detail={agoText(post.createdAt)} />
        {post.mine ? null : post.replied ? (
          post.contact ? <PhoneLink number={post.contact} /> : <Typography sx={{ fontWeight: 700, fontSize: 14, color: `${SOFT} !important` }}>{t("You replied")}</Typography>
        ) : (
          <Button data-ga-click="looking_reply" onClick={onReply} sx={{ ...darkButtonSx, ml: "auto" }}>{t("Reply")}</Button>
        )}
      </Stack>
    </Box>
  );
};

export default PostCard;
