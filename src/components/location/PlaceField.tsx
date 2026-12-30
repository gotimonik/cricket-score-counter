import React from "react";
import { Box, Button, IconButton, TextField, Typography, type SxProps, type Theme } from "@mui/material";
import { AddLinkRounded, CheckCircleRounded, CloseRounded, MapRounded, OpenInNewRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import MapLinkService from "../../services/MapLinkService";
import { BOARD } from "../../utils/brand";
import { findMapsLink, isGoogleMapsUrl, mapsPinUrl, mapsSearchUrl, pinIn, placeNameIn } from "../../utils/maps";
import AppSpinner from "../AppSpinner";
import LocationAutocomplete from "../tournament/LocationAutocomplete";
import MapPicker from "./MapPicker";

export interface Place {
  /** What people read: "Shivaji Park, Mumbai". */
  name: string;
  /** Google Maps link to the exact spot, or "". */
  mapUrl: string;
}

const MUTED = "#55665f";
const size = (px: number) => `calc(${px}px * var(--app-font-scale, 1))`;
const linkSx = { minHeight: { xs: 38, sm: 44 }, px: 1, textTransform: "none", fontWeight: 800, color: BOARD.green } as const;

/**
 * Every place the app asks "where?": type it, choose it on a map, or paste a
 * Google Maps link, into the box itself or under "Add map link". The link's own name fills an
 * empty box and never replaces what someone typed.
 */
const PlaceField: React.FC<{
  value: Place;
  onChange: (next: Place) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
  /** Suggestions from Google while typing (tournaments, when the app has a Google key). */
  suggest?: boolean;
  /** For a label drawn outside this field. */
  id?: string;
  sx?: SxProps<Theme>;
  inputSx?: SxProps<Theme>;
}> = ({ value, onChange, label, placeholder, required, maxLength = 120, suggest = false, id, sx, inputSx }) => {
  const { t } = useTranslation();
  const [adding, setAdding] = React.useState(false);
  const [mapOpen, setMapOpen] = React.useState(false);
  const closeMap = React.useCallback(() => setMapOpen(false), []);
  const [draft, setDraft] = React.useState("");
  const [reading, setReading] = React.useState(false);
  // The newest value: reading a short link takes a moment, and typing goes on.
  const latest = React.useRef(value);
  latest.current = value;
  const alive = React.useRef(true);
  React.useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  // A pin picked from Google's suggestions belongs to that text only.
  const suggested = React.useRef("");
  const push = (change: Partial<Place>) => {
    const next = { ...latest.current, ...change };
    latest.current = next;
    onChange(next);
  };

  const takeLink = async (found: { mapUrl: string; words: string }) => {
    setAdding(false);
    setDraft("");
    suggested.current = "";
    const nameFor = (link: string) => latest.current.name.trim() || (found.words || placeNameIn(link)).slice(0, maxLength);
    push({ mapUrl: found.mapUrl, name: nameFor(found.mapUrl) });
    if (!/(^|\/\/)(maps\.app\.goo\.gl|goo\.gl)\//.test(found.mapUrl)) return;
    setReading(true);
    try {
      const { mapUrl } = await MapLinkService.full(found.mapUrl);
      // Taken out or replaced in the meantime.
      if (!alive.current || latest.current.mapUrl !== found.mapUrl || !isGoogleMapsUrl(mapUrl)) return;
      push({ mapUrl, name: nameFor(mapUrl) });
    } catch {
      // The short link works too; only the name has to be typed.
    } finally {
      if (alive.current) setReading(false);
    }
  };

  const type = (text: string) => {
    const found = findMapsLink(text);
    if (found) {
      void takeLink(found);
      return;
    }
    const dropPin = suggested.current && value.mapUrl === suggested.current;
    if (dropPin) suggested.current = "";
    push({ name: /https?:/i.test(text) ? text : text.slice(0, maxLength), ...(dropPin ? { mapUrl: "" } : {}) });
  };
  const paste = (event: React.ClipboardEvent) => {
    const found = findMapsLink(event.clipboardData.getData("text"));
    if (!found) return;
    event.preventDefault();
    void takeLink(found);
  };

  const wrongDraft = Boolean(draft.trim()) && !findMapsLink(draft);
  const box = { fullWidth: true, placeholder, required } as const;

  return (
    <Box sx={sx}>
      <Box onPaste={paste}>
        {suggest ? (
          <LocationAutocomplete
            label={label}
            placeholder={placeholder}
            required={required}
            value={value.name}
            onChange={type}
            onPlaceSelected={({ location, mapUrl }) => {
              suggested.current = mapUrl;
              push({ name: location, mapUrl });
            }}
            sx={{ width: "100%", ...(inputSx as object) }}
          />
        ) : (
          <TextField {...box} id={id} label={label} value={value.name} onChange={(event) => type(event.target.value)} sx={inputSx} />
        )}
      </Box>

      {value.mapUrl ? (
        <Box role="status" sx={{ mt: 0.75, pl: 1.25, display: "flex", alignItems: "center", gap: 0.75, borderRadius: 2.5, background: "rgba(27,138,90,0.1)", color: "#126b45", fontWeight: 700, fontSize: size(13.5) }}>
          {reading ? <AppSpinner size={18} /> : <CheckCircleRounded sx={{ fontSize: 20 }} />}
          <Box component="span" sx={{ flex: 1, minWidth: 0, py: 0.5 }}>{t(reading ? "Reading the link…" : "Exact place added")}</Box>
          <Button component="a" href={value.mapUrl} target="_blank" rel="noopener noreferrer" endIcon={<OpenInNewRounded />} sx={{ ...linkSx, color: "#126b45", flexShrink: 0 }}>
            {t("Check")}
          </Button>
          <IconButton aria-label={t("Remove exact place")} onClick={() => push({ mapUrl: "" })} sx={{ width: 44, height: 44, color: "inherit" }}>
            <CloseRounded fontSize="small" />
          </IconButton>
        </Box>
      ) : adding ? (
        <Box sx={{ mt: 1, p: 1.5, borderRadius: 3, border: "1px solid rgba(15,46,37,0.16)", background: "rgba(15,46,37,0.04)" }}>
          <Typography component="ol" sx={{ m: 0, mb: 1.25, pl: 2.5, color: MUTED, fontWeight: 600, fontSize: size(13.5), lineHeight: 1.6 }}>
            <li>
              <Box component="a" href={mapsSearchUrl(value.name.trim() || "cricket ground")} target="_blank" rel="noopener noreferrer" sx={{ fontWeight: 800, color: BOARD.green }}>
                {t("Open Google Maps")}
              </Box>{" "}
              {t("and find the ground.")}
            </li>
            <li>{t("Tap Share, then Copy link.")}</li>
            <li>{t("Come back and paste it here.")}</li>
          </Typography>
          <TextField
            fullWidth
            autoFocus
            value={draft}
            onPaste={paste}
            onChange={(event) => {
              const found = findMapsLink(event.target.value);
              if (found) void takeLink(found);
              else setDraft(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
            placeholder="https://maps.app.goo.gl/…"
            inputProps={{ "aria-label": t("Google Maps link"), inputMode: "url", autoCapitalize: "off", autoCorrect: "off" }}
            error={wrongDraft}
            helperText={wrongDraft ? t("That isn't a Google Maps link yet.") : undefined}
            sx={{ "& .MuiOutlinedInput-root": { background: "#fff" } }}
          />
          <Button
            type="button"
            onClick={() => {
              setAdding(false);
              setDraft("");
            }}
            sx={linkSx}
          >
            {t("Cancel")}
          </Button>
        </Box>
      ) : (
        <Box sx={{ display: "flex", flexWrap: "wrap", columnGap: 1 }}>
          <Button type="button" startIcon={<MapRounded />} onClick={() => setMapOpen(true)} data-ga-click="place_choose_on_map" sx={linkSx}>
            {t("Choose on map")}
          </Button>
          <Button type="button" startIcon={<AddLinkRounded />} onClick={() => setAdding(true)} data-ga-click="place_add_map_link" sx={linkSx}>
            {t("Add map link")}
          </Button>
        </Box>
      )}
      <MapPicker
        open={mapOpen}
        pin={pinIn(value.mapUrl)}
        onClose={closeMap}
        onLink={(link) => {
          setMapOpen(false);
          void takeLink(link);
        }}
        onPick={({ name, ...spot }) => {
          setMapOpen(false);
          suggested.current = "";
          push({ mapUrl: mapsPinUrl(spot), name: latest.current.name.trim() || name.slice(0, maxLength) });
        }}
      />
    </Box>
  );
};

export default PlaceField;
