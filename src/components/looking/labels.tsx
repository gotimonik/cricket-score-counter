import React from "react";
import { EditNoteRounded, GavelRounded, GroupsRounded, PersonSearchRounded, SportsCricketRounded } from "@mui/icons-material";
import type { Shirt } from "../home/sporty";
import type { LookingKind, LookingPost, LookingState } from "../../services/LookingService";

/** What each kind of post is called: on the filter, in the form, and as a sentence on the card. */
export const KINDS: Record<LookingKind, { filter: string; choice: string; hint: string; says: (who: string) => string; icon: React.ReactNode; shirt: Shirt }> = {
  players: {
    filter: "Players",
    choice: "Players for my team",
    hint: "e.g. We need two bowlers for Sunday. 20 overs, nets from 9 am.",
    says: (who) => `${who} needs players`,
    icon: <PersonSearchRounded />,
    shirt: "blue",
  },
  team: {
    filter: "A team",
    choice: "A team to play for",
    hint: "e.g. Opening batter, new in town, free at weekends.",
    says: (who) => `${who} is looking for a team`,
    icon: <GroupsRounded />,
    shirt: "teal",
  },
  opponent: {
    filter: "An opponent",
    choice: "An opponent for a match",
    hint: "e.g. Friendly 20-over match, we have the ground.",
    says: (who) => `${who} is looking for an opponent`,
    icon: <SportsCricketRounded />,
    shirt: "amber",
  },
  umpire: {
    filter: "An umpire",
    choice: "An umpire",
    hint: "e.g. One umpire for a 20-over match, match fee paid.",
    says: (who) => `${who} needs an umpire`,
    icon: <GavelRounded />,
    shirt: "purple",
  },
  scorer: {
    filter: "A scorer",
    choice: "A scorer",
    hint: "e.g. Someone to score our league match in this app.",
    says: (who) => `${who} needs a scorer`,
    icon: <EditNoteRounded />,
    shirt: "pink",
  },
};

export const headline = (post: Pick<LookingPost, "kind" | "teamName" | "by">): string =>
  KINDS[post.kind].says((post.kind !== "team" && post.teamName) || post.by.name);

export const STATE_TEXT: Record<LookingState, string> = {
  open: "On the board",
  closed: "Closed",
  ended: "Ended",
  hidden: "Hidden after reports",
};

/** "Sat 9 Jan" for a day without a time ("2027-01-09"), whatever the time zone. */
export const dayText = (date: string): string => {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return "";
  const day = new Date(y, m - 1, d);
  return day.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(y === new Date().getFullYear() ? {} : { year: "numeric" }),
  });
};

export const agoText = (iso: string): string => {
  const mins = Math.max(Math.round((Date.now() - new Date(iso).getTime()) / 60000), 0);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
};

/** Today as "2027-01-09" on this phone. */
export const todayText = (now = new Date()): string =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
