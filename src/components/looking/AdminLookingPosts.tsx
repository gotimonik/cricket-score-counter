import React from "react";
import useSWR from "swr";
import { Alert, Box, Button, Chip, Stack, TextField, Typography } from "@mui/material";
import AdminService, { type AdminContact, type AdminLookingPost } from "../../services/AdminService";
import AppSpinner from "../AppSpinner";
import ConfirmDialog from "../ConfirmDialog";
import { dayText, KINDS } from "./labels";

const NAVY = "#0c3558";
const MUTED = "#526274";
const REASON: Record<string, string> = { spam: "Spam", abuse: "Abuse", scam: "Scam", other: "Other" };
const FILTERS = [["reported", "Reported"], ["hidden", "Hidden"], ["all", "All"]] as const;
const who = (c: AdminContact) => (c ? [c.name, c.email, c.phone, c.banned ? "banned" : ""].filter(Boolean).join(" · ") : "Account deleted");

/** Admin page: the "Looking for" board. Reported posts first. */
const AdminLookingPosts: React.FC<{ onChanged: () => void }> = ({ onChanged }) => {
  const [status, setStatus] = React.useState<string>("reported");
  const [search, setSearch] = React.useState("");
  const [q, setQ] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [working, setWorking] = React.useState("");
  const [problem, setProblem] = React.useState("");
  const [banning, setBanning] = React.useState<{ postId: string; account: NonNullable<AdminContact> } | null>(null);
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  const { data, error, isLoading, mutate } = useSWR(["admin-looking", status, q, page], () => AdminService.lookingPosts({ status, q, page }));
  const change = async (id: string, action: () => Promise<unknown>) => {
    setWorking(id);
    setProblem("");
    try {
      await action();
      await mutate();
      onChanged();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setWorking("");
    }
  };
  const button = { fontWeight: 800, textTransform: "none", borderRadius: 2, color: "#185a9d" } as const;
  const danger = { ...button, color: "#c0352c" } as const;
  /** The poster and everyone whose reply was reported, once each: who can be banned (or unbanned) from here. */
  const bannable = (p: AdminLookingPost) => {
    const accounts = new Map<string, NonNullable<AdminContact>>();
    [p.account, ...p.reports.map((r) => r.replyBy)].forEach((a) => a && !a.isAdmin && accounts.set(a.id, a));
    return Array.from(accounts.values());
  };
  const row = (p: AdminLookingPost) => (
    <Box key={p.id} sx={{ p: 1.75, borderRadius: 2.5, border: "1px solid rgba(12,53,88,0.1)", background: p.reports.length ? "#fbf3f2" : "#fff" }}>
      <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap" useFlexGap>
        <Typography sx={{ fontWeight: 900, color: NAVY, overflowWrap: "anywhere" }}>{KINDS[p.kind].choice}: {[p.teamName, p.city, p.date && dayText(p.date)].filter(Boolean).join(", ")}</Typography>
        <Chip size="small" label={p.hiddenBy ? (p.hiddenBy === "reports" ? "Hidden after reports" : "Hidden by admin") : p.status === "open" ? "On the board" : p.status === "closed" ? "Closed" : "Ended"} sx={{ fontWeight: 800 }} />
      </Stack>
      {p.details && <Typography sx={{ mt: 0.5, fontSize: 14.5, color: NAVY, overflowWrap: "anywhere" }}>{p.details}</Typography>}
      <Typography sx={{ mt: 0.5, fontSize: 13, fontWeight: 600, color: MUTED, overflowWrap: "anywhere" }}>Posted by {who(p.account)} · {new Date(p.createdAt).toLocaleString()}</Typography>
      {p.reports.map((r, i) => (
        <Typography key={`${r.at}-${i}`} sx={{ mt: 0.5, fontSize: 13.5, fontWeight: 700, color: "#a02a22", overflowWrap: "anywhere" }}>
          {r.replyText === null ? `Post reported: ${REASON[r.reason] ?? r.reason}` : `Reply reported: ${REASON[r.reason] ?? r.reason}. “${r.replyText}” by ${who(r.replyBy)}`}
        </Typography>
      ))}
      <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
        {p.hiddenBy ? (
          <Button disabled={working === p.id} sx={button} onClick={() => change(p.id, () => AdminService.setLookingPostHidden(p.id, false))}>Put back on the board</Button>
        ) : (
          <>
            {p.reports.length > 0 && <Button disabled={working === p.id} sx={button} onClick={() => change(p.id, () => AdminService.setLookingPostHidden(p.id, false))}>It's fine, clear the reports</Button>}
            <Button disabled={working === p.id} sx={danger} onClick={() => change(p.id, () => AdminService.setLookingPostHidden(p.id, true))}>Hide</Button>
          </>
        )}
        {bannable(p).map((account) => (
          <Button key={account.id} disabled={working === p.id} sx={account.banned ? button : danger} onClick={() => (account.banned ? change(p.id, () => AdminService.setUserBanned(account.id, false)) : setBanning({ postId: p.id, account }))}>
            {account.banned ? "Unban" : "Ban"} {account.name || account.email || account.phone}
          </Button>
        ))}
      </Stack>
    </Box>
  );
  return (
    <Stack spacing={1.5}>
      <Typography sx={{ fontSize: 13.5, fontWeight: 600, color: MUTED }}>
        A post hides itself when 3 different people report it. Banning someone also takes their posts and replies off the board.
      </Typography>
      <TextField size="small" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search city, team or text" sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2, background: "#fff" } }} />
      <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap>
        {FILTERS.map(([id, label]) => (
          <Chip key={id} label={label} onClick={() => { setStatus(id); setPage(1); }} sx={{ fontWeight: 800, bgcolor: status === id ? NAVY : "rgba(12,53,88,0.07)", color: status === id ? "#fff" : NAVY, "&:hover": { bgcolor: status === id ? NAVY : "rgba(12,53,88,0.14)" } }} />
        ))}
      </Stack>
      {problem && <Alert severity="error">{problem}</Alert>}
      {isLoading ? (
        <Stack alignItems="center" sx={{ py: 4 }}><AppSpinner /></Stack>
      ) : error ? (
        <Alert severity="error">{(error as Error).message}</Alert>
      ) : !data?.posts.length ? (
        <Alert severity="info">{status === "reported" ? "No reports to look at." : "No posts found."}</Alert>
      ) : (
        <>
          {data.posts.map(row)}
          {data.pagination.totalPages > 1 && (
            <Stack direction="row" alignItems="center" justifyContent="center" gap={1}>
              <Button disabled={page <= 1} sx={button} onClick={() => setPage(page - 1)}>Back</Button>
              <Typography sx={{ fontSize: 13.5, fontWeight: 700, color: MUTED }}>{page} of {data.pagination.totalPages}</Typography>
              <Button disabled={!data.pagination.hasMore} sx={button} onClick={() => setPage(page + 1)}>Next</Button>
            </Stack>
          )}
        </>
      )}
      <ConfirmDialog
        open={Boolean(banning)}
        title={`Ban ${banning?.account.name || "this account"}?`}
        content="They are signed out everywhere and can't sign in, and their posts and replies leave the board. You can unban them later: choose All here and look for one of their posts."
        confirmText="Ban account"
        onClose={() => setBanning(null)}
        onConfirm={async () => {
          const target = banning;
          if (target) await change(target.postId, () => AdminService.setUserBanned(target.account.id, true));
          setBanning(null);
        }}
      />
    </Stack>
  );
};

export default AdminLookingPosts;
