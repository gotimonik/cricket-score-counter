import React from "react";
import { Autocomplete, Box, Paper, Stack, TextField, Typography, type SxProps, type Theme } from "@mui/material";
import { PlaceRounded } from "@mui/icons-material";
import { BOARD } from "../../utils/brand";
import { googleMapsAuthFailed, hasGoogleMapsKey, loadPlacesLibrary } from "../../utils/googleMapsLoader";

type Suggestion = {
  id: string;
  main: string;
  secondary: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  prediction: any;
};

export type PickedPlace = {
  /** Short display name, e.g. "DY Patil Stadium, Navi Mumbai". */
  location: string;
  /** Google Maps link pinned to the place (coordinates + place id). */
  mapUrl: string;
};

interface Props {
  value: string;
  onChange: (text: string) => void;
  /** Called when a Google suggestion is picked. */
  onPlaceSelected: (place: PickedPlace) => void;
  label?: string;
  required?: boolean;
  placeholder?: string;
  helperText?: React.ReactNode;
  sx?: SxProps<Theme>;
}

/** Name plus the first part of the address ("Navi Mumbai, Maharashtra, India" → "Navi Mumbai"). */
const shortName = (main: string, secondary: string) => {
  const area = secondary.split(",")[0]?.trim();
  return area && area.toLowerCase() !== main.toLowerCase() ? `${main}, ${area}` : main;
};

// Google requires its attribution when Places results are shown without a map.
const PoweredByGooglePaper = (props: React.HTMLAttributes<HTMLElement>) => (
  <Paper {...props}>
    {props.children}
    <Typography sx={{ px: 1.5, py: 0.75, fontSize: 11, color: "#6b7a74", textAlign: "right", borderTop: "1px solid rgba(15,46,37,0.08)" }}>
      powered by Google
    </Typography>
  </Paper>
);

/**
 * Location field with Google Places suggestions. Picking one fills the
 * location name and a Google Maps link to the exact place. Typing anything
 * else still works as plain text. Without REACT_APP_GOOGLE_MAPS_API_KEY (or
 * if Google rejects the key) it's just a normal text field.
 */
export default function LocationAutocomplete({ value, onChange, onPlaceSelected, label = "Location", required, placeholder = "Search a ground or area", helperText, sx }: Props) {
  const [options, setOptions] = React.useState<Suggestion[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [unavailable, setUnavailable] = React.useState(!hasGoogleMapsKey);
  // One session token per search-then-pick, so Google bills it as one session.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sessionTokenRef = React.useRef<any>(null);
  const requestIdRef = React.useRef(0);
  const debounceRef = React.useRef<number | undefined>(undefined);

  React.useEffect(() => () => window.clearTimeout(debounceRef.current), []);

  const fetchSuggestions = (input: string) => {
    window.clearTimeout(debounceRef.current);
    if (unavailable || input.trim().length < 2 || /https?:/i.test(input)) {
      setOptions([]);
      return;
    }
    debounceRef.current = window.setTimeout(async () => {
      const requestId = ++requestIdRef.current;
      setLoading(true);
      try {
        const places = await loadPlacesLibrary();
        sessionTokenRef.current ??= new places.AutocompleteSessionToken();
        const { suggestions } = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: input.trim(),
          sessionToken: sessionTokenRef.current,
        });
        if (requestId !== requestIdRef.current) return;
        setOptions(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (suggestions ?? []).flatMap((s: any) => {
            const p = s.placePrediction;
            if (!p) return [];
            return [{
              id: p.placeId,
              main: p.mainText?.text ?? p.text?.text ?? "",
              secondary: p.secondaryText?.text ?? "",
              prediction: p,
            }];
          }),
        );
      } catch {
        if (requestId === requestIdRef.current) setOptions([]);
        if (googleMapsAuthFailed()) setUnavailable(true);
      } finally {
        if (requestId === requestIdRef.current) setLoading(false);
      }
    }, 250);
  };

  const pick = async (s: Suggestion) => {
    const location = shortName(s.main, s.secondary);
    onChange(location);
    setOptions([]);
    try {
      const place = s.prediction.toPlace();
      await place.fetchFields({ fields: ["location"] });
      sessionTokenRef.current = null;
      const lat = place.location?.lat?.();
      const lng = place.location?.lng?.();
      const mapUrl =
        typeof lat === "number" && typeof lng === "number"
          ? `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}&query_place_id=${encodeURIComponent(s.id)}`
          : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}&query_place_id=${encodeURIComponent(s.id)}`;
      onPlaceSelected({ location, mapUrl });
    } catch {
      sessionTokenRef.current = null;
      onPlaceSelected({
        location,
        mapUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}&query_place_id=${encodeURIComponent(s.id)}`,
      });
    }
  };

  if (unavailable) {
    return <TextField label={label} value={value} onChange={(e) => onChange(e.target.value)} required={required} placeholder={placeholder} helperText={helperText} sx={sx} />;
  }

  return (
    <Autocomplete<Suggestion, false, false, true>
      freeSolo
      options={options}
      loading={loading}
      filterOptions={(x) => x}
      getOptionLabel={(o) => (typeof o === "string" ? o : shortName(o.main, o.secondary))}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      inputValue={value}
      onInputChange={(_e, text, reason) => {
        if (reason === "input") {
          onChange(text);
          fetchSuggestions(text);
        } else if (reason === "clear") {
          onChange("");
          setOptions([]);
        }
      }}
      onChange={(_e, picked) => {
        if (picked && typeof picked !== "string") void pick(picked);
      }}
      PaperComponent={PoweredByGooglePaper}
      noOptionsText="Keep typing to see places"
      loadingText="Finding places…"
      renderOption={(props, o) => (
        <Box component="li" {...props} key={o.id}>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
            <PlaceRounded sx={{ color: BOARD.gold, flex: "none" }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 850, color: BOARD.green, fontSize: 14.5 }}>
                {o.main}
              </Typography>
              {o.secondary && (
                <Typography sx={{ color: "#6b7a74", fontSize: 12.5, fontWeight: 600 }}>
                  {o.secondary}
                </Typography>
              )}
            </Box>
          </Stack>
        </Box>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          required={required}
          placeholder={placeholder}
          helperText={helperText ?? "Pick a suggestion to pin the exact ground on Google Maps"}
        />
      )}
      sx={sx}
    />
  );
}
