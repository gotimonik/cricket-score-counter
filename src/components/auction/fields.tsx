import React from "react";
import { Box, Button, FormControlLabel, Switch, TextField, Typography, type TextFieldProps } from "@mui/material";
import { CheckRounded, ContentCopyRounded, IosShareRounded, QrCode2Rounded } from "@mui/icons-material";
import MediaService from "../../services/MediaService";
import { APP_URL } from "../../utils/constant";
import { copyText, shareNative } from "../../utils/share";
import { figure, readAmount } from "../../utils/auctionMoney";
import { resizeImageToDataUrl, resizeLogoToDataUrl } from "../../utils/imageResize";
import QrCode from "../share/QrCode";
import { resolveApiMediaUrl } from "../../utils/mediaUrl";
import { A, Note } from "./kit";

/** An amount: "1,20,000", "1.2 lakh" and "50k" all work. `null` while it isn't a number. */
export const AmountField: React.FC<Omit<TextFieldProps, "value" | "onChange"> & { value: number | null; onChange: (value: number | null) => void; optional?: boolean }> = ({ value, onChange, optional, helperText, ...rest }) => {
  const [text, setText] = React.useState(value ? figure(value) : "");
  const own = React.useRef(value);
  React.useEffect(() => {
    if (value === own.current) return;
    own.current = value;
    setText(value ? figure(value) : "");
  }, [value]);
  const wrong = Boolean(text.trim()) && Number.isNaN(readAmount(text));
  return (
    <TextField
      {...rest}
      value={text}
      error={wrong}
      helperText={wrong ? "Enter a number, like 5000 or 2 lakh" : helperText}
      inputProps={{ inputMode: "text", autoComplete: "off", ...rest.inputProps }}
      onChange={(e) => {
        setText(e.target.value);
        const n = readAmount(e.target.value);
        own.current = Number.isNaN(n) ? (optional && !e.target.value.trim() ? 0 : null) : n;
        onChange(own.current);
      }}
      onBlur={() => own.current && setText(figure(own.current))}
    />
  );
};

export const Choice = <T extends string | number>({ label, options, value, onPick }: { label: string; options: ReadonlyArray<readonly [T, string]>; value: T; onPick: (value: T) => void }) => (
  <Box role="group" aria-label={label}>
    <Typography sx={{ fontWeight: 700, fontSize: 14.5, mb: 0.75 }}>{label}</Typography>
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
      {options.map(([v, text]) => (
        <Button key={v} aria-pressed={v === value} onClick={() => onPick(v)} sx={{ minHeight: { xs: 38, sm: 44 }, px: 1.75, color: v === value ? "#fff" : A.ink, background: v === value ? A.board : "#fff", border: `1.5px solid ${v === value ? A.board : "#c3d2cb"}`, "&:hover": { background: v === value ? A.boardLight : "#f3f7f5" } }}>{text}</Button>
      ))}
    </Box>
  </Box>
);

export const Toggle: React.FC<{ label: string; hint?: string; checked: boolean; onChange: (on: boolean) => void }> = ({ label, hint, checked, onChange }) => (
  <Box>
    <FormControlLabel sx={{ m: 0, width: "100%", justifyContent: "space-between", gap: 2, "& .MuiFormControlLabel-label": { fontWeight: 700, fontSize: 15.5, color: A.ink } }} labelPlacement="start" control={<Switch checked={checked} onChange={(e) => onChange(e.target.checked)} />} label={label} />
    {hint && <Note sx={{ pr: 7 }}>{hint}</Note>}
  </Box>
);

/** A picture that is uploaded as soon as it is chosen (`square`: cropped, for faces) or handed back as data. */
export const PictureField: React.FC<{ label: string; url: string; onChange: (url: string) => void; square?: boolean; raw?: boolean; onProblem: (text: string) => void }> = ({ label, url, onChange, square, raw, onProblem }) => {
  const input = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const data = square ? await resizeImageToDataUrl(file, 640, 0.84) : await resizeLogoToDataUrl(file);
      onChange(raw ? data : await MediaService.uploadImage(data, "logo"));
    } catch (e) {
      onProblem(e instanceof Error ? e.message : "Couldn't use that picture.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
      <Box sx={{ width: 68, height: 68, flex: "none", borderRadius: "10px", border: `1px solid ${A.line}`, background: url ? "#fff" : "#eaf1ee", backgroundImage: url ? `url("${resolveApiMediaUrl(url)}")` : "none", backgroundSize: square ? "cover" : "contain", backgroundPosition: "center", backgroundRepeat: "no-repeat" }} />
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
        <Button variant="outlined" disabled={busy} onClick={() => input.current?.click()}>{busy ? "Uploading" : url ? "Change picture" : label}</Button>
        {url && <Button onClick={() => onChange("")}>Remove</Button>}
      </Box>
      <input ref={input} hidden type="file" accept="image/*" onChange={(e) => void pick(e.target.files?.[0])} />
    </Box>
  );
};

/** A link to give to someone: copy, share and a QR code. */
export const ShareLink: React.FC<{ title: string; text: string; path: string; message: string; secret?: boolean; children?: React.ReactNode }> = ({ title, text, path, message, secret, children }) => {
  const [copied, setCopied] = React.useState(false);
  const [qr, setQr] = React.useState(false);
  const url = `${APP_URL}${path}`;
  const share = async () => {
    if ((await shareNative({ title, text: message, url })) === "unsupported") window.open(`https://wa.me/?text=${encodeURIComponent(`${message}\n${url}`)}`, "_blank", "noopener");
  };
  return (
    <Box sx={{ py: 1.75, borderTop: `1px solid ${A.line}`, "&:first-of-type": { borderTop: 0, pt: 0 } }}>
      <Typography sx={{ fontWeight: 800, fontSize: 16.5, overflowWrap: "anywhere" }}>{title}</Typography>
      <Note sx={{ mb: 1.25 }}>{text}{secret ? " Keep it private: whoever has it can use it." : ""}</Note>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
        <Button variant="contained" startIcon={<IosShareRounded />} onClick={share}>Send</Button>
        <Button variant="outlined" startIcon={copied ? <CheckRounded /> : <ContentCopyRounded />} onClick={async () => { setCopied(await copyText(url)); window.setTimeout(() => setCopied(false), 2500); }}>{copied ? "Copied" : "Copy link"}</Button>
        <Button variant="outlined" startIcon={<QrCode2Rounded />} aria-expanded={qr} onClick={() => setQr((x) => !x)}>QR code</Button>
        {children}
      </Box>
      {qr && <Box sx={{ mt: 1.5 }}><QrCode value={url} size={190} label={`QR code: ${title}`} /></Box>}
    </Box>
  );
};
