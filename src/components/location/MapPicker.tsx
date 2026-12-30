import React from "react";
import { Alert, Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputBase, Typography } from "@mui/material";
import { CloseRounded, MyLocationRounded, OpenInNewRounded, PlaceRounded, SearchRounded, StadiumRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import MapLinkService, { type FoundPlace } from "../../services/MapLinkService";
import { BOARD } from "../../utils/brand";
import { loadMapLibre, MAP_STYLE_URL, type LibreMap, type LngLat, type MapFeature } from "../../utils/mapLibre";
import { findMapsLink, mapsSearchUrl, nameNear } from "../../utils/maps";
import AppSpinner from "../AppSpinner";
import { usePhone } from "../ui/FilterBar";

const LAST_VIEW_KEY = "csc-map-view";
/** Further out than this a pin means a town, not a ground. */
const CLOSE_ENOUGH = 14;
const GIVE_UP_MS = 20000;

type View = LngLat & { zoom: number };

const firstView = (pin: { lat: number; lng: number } | null): View => {
  if (pin) return { ...pin, zoom: 16 };
  try {
    const last = JSON.parse(localStorage.getItem(LAST_VIEW_KEY) || "null") as View | null;
    if (last && [last.lat, last.lng, last.zoom].every(Number.isFinite)) return last;
  } catch {
    // nothing remembered
  }
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zone === "Asia/Kolkata" || zone === "Asia/Calcutta" ? { lat: 22.5, lng: 79, zoom: 4 } : { lat: 25, lng: 30, zoom: 1.5 };
};

/**
 * Pick a spot by moving the map under a fixed pin: works with one thumb, and
 * the same on the website, Android and iPhone.
 */
const MapPicker: React.FC<{
  open: boolean;
  /** Where the pin is now, if it is somewhere. */
  pin: { lat: number; lng: number } | null;
  onClose: () => void;
  onPick: (spot: { lat: number; lng: number; name: string }) => void;
  /** A Google Maps link pasted into the search: it is the exact place already. */
  onLink: (link: { mapUrl: string; words: string }) => void;
}> = ({ open, pin, onClose, onPick, onLink }) => {
  const { t } = useTranslation();
  const phone = usePhone();
  const [box, setBox] = React.useState<HTMLDivElement | null>(null);
  const map = React.useRef<LibreMap | null>(null);
  const [ready, setReady] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [near, setNear] = React.useState("");
  const [close, setClose] = React.useState(false);
  const [locating, setLocating] = React.useState(false);
  const [notice, setNotice] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [searching, setSearching] = React.useState(false);
  const [found, setFound] = React.useState<FoundPlace[] | null>(null);
  /** The search whose ground wasn't known; its area was found instead. */
  const [missing, setMissing] = React.useState("");
  /** That search, and the area chosen for it: the spot keeps the typed name. */
  const typed = React.useRef("");
  const chosen = React.useRef<FoundPlace | null>(null);
  const [turn, setTurn] = React.useState(0);
  const start = React.useRef(pin);
  start.current = pin;

  React.useEffect(() => {
    if (!open || !box) return undefined;
    let gone = false;
    let made: LibreMap | null = null;
    let sizes: ResizeObserver | undefined;
    setReady(false);
    setFailed(false);
    setNotice("");
    setNear("");
    setFound(null);
    setQuery("");
    chosen.current = null;
    typed.current = "";
    const fail = () => {
      if (!gone) setFailed(true);
    };
    const timer = window.setTimeout(fail, GIVE_UP_MS);
    loadMapLibre()
      .then((lib) => {
        if (gone) return;
        const view = firstView(start.current);
        made = new lib.Map({
          container: box,
          style: MAP_STYLE_URL,
          center: [view.lng, view.lat],
          zoom: view.zoom,
          maxPitch: 0,
          dragRotate: false,
          pitchWithRotate: false,
          attributionControl: { compact: false },
        });
        map.current = made;
        made.touchZoomRotate.disableRotation();
        made.addControl(new lib.NavigationControl({ showCompass: false }), "bottom-right");
        // Towns are only in the tiles of the wider view: keep the ones passed on the way in.
        const places = new Map<string, MapFeature>();
        const look = () => {
          if (gone || !made) return;
          setClose(made.getZoom() >= CLOSE_ENOUGH);
          made.querySourceFeatures("openmaptiles", { sourceLayer: "place" }).forEach((place) => {
            places.set(`${place.properties.name}|${place.properties.class}`, place);
          });
          const centre = made.getCenter();
          const place = chosen.current;
          // A ground the map doesn't know, somewhere in the area chosen for it.
          if (place && typed.current && Math.hypot(centre.lat - place.lat, centre.lng - place.lng) < (place.size === "town" ? 0.3 : 0.06)) {
            setNear(typed.current);
            return;
          }
          // Still on what was searched for: that is its name.
          if (place && place.size !== "town" && Math.hypot(centre.lat - place.lat, centre.lng - place.lng) < 0.002) {
            setNear([place.name, place.town].filter(Boolean).join(", "));
            return;
          }
          setNear(
            nameNear(
              centre,
              made.querySourceFeatures("openmaptiles", { sourceLayer: "poi" }),
              Array.from(places.values()),
            ),
          );
        };
        let shown = false;
        made.on("load", () => {
          shown = true;
          window.clearTimeout(timer);
          if (!gone) {
            setFailed(false);
            setReady(true);
          }
        });
        // Names are read once the map stands still and its tiles are in.
        made.on("idle", look);
        made.on("zoomend", () => !gone && made && setClose(made.getZoom() >= CLOSE_ENOUGH));
        // Single tiles may fail; without the style there is no map at all.
        made.on("error", (event) => {
          if (!shown && /style|fetch|load failed|network/i.test(event.error?.message ?? "")) fail();
        });
        // The pop-up slides in, and phones turn.
        sizes = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => made?.resize());
        sizes?.observe(box);
      })
      .catch(fail);
    return () => {
      gone = true;
      window.clearTimeout(timer);
      sizes?.disconnect();
      map.current = null;
      made?.remove();
    };
  }, [open, box, turn]);

  // Android's back button closes the map, not the page with the form (App.tsx).
  React.useEffect(() => {
    if (!open) return undefined;
    const back = (event: Event) => {
      event.preventDefault();
      onClose();
    };
    window.addEventListener("app:back", back);
    return () => window.removeEventListener("app:back", back);
  }, [open, onClose]);

  const type = (text: string) => {
    const link = findMapsLink(text);
    if (link) {
      onLink(link);
      return;
    }
    setQuery(text);
    setFound(null);
  };
  const search = async () => {
    const text = query.trim().slice(0, 80);
    if (text.length < 2 || searching) return;
    setNotice("");
    setSearching(true);
    try {
      const now = map.current;
      // From further out than one big country "near" means nothing.
      const { places, partial } = await MapLinkService.search(text, now && now.getZoom() >= 4 ? now.getCenter() : undefined);
      setMissing(partial ? text : "");
      setFound(places);
    } catch (error) {
      setFound(null);
      setNotice(error instanceof Error && error.message ? error.message : t("Search isn't available right now. Move the map instead."));
    } finally {
      setSearching(false);
    }
  };
  const show = (place: FoundPlace) => {
    chosen.current = place;
    typed.current = missing;
    setFound(null);
    setNotice("");
    map.current?.flyTo({ center: [place.lng, place.lat], zoom: place.size === "town" ? 12 : place.size === "area" ? 15 : 16.5, duration: 900 });
  };

  const locate = () => {
    setNotice("");
    setFound(null);
    if (!navigator.geolocation) {
      setNotice(t("This device can't tell where you are. Move the map instead."));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        map.current?.flyTo({ center: [coords.longitude, coords.latitude], zoom: 16, duration: 900 });
      },
      (error) => {
        setLocating(false);
        setNotice(
          t(
            error.code === error.PERMISSION_DENIED
              ? "Location isn't allowed. You can turn it on in your phone or browser settings, or just move the map."
              : "Couldn't find where you are. Move the map instead.",
          ),
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };

  const pick = () => {
    const now = map.current;
    if (!now) return;
    const { lat, lng } = now.getCenter();
    // Past the edge of the world map the longitude goes on counting.
    const spot = { lat, lng: ((((lng + 180) % 360) + 360) % 360) - 180 };
    try {
      localStorage.setItem(LAST_VIEW_KEY, JSON.stringify({ ...spot, zoom: Math.min(now.getZoom(), 15) }));
    } catch {
      // not remembered
    }
    onPick({ ...spot, name: near });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={phone}
      fullWidth
      maxWidth="sm"
      // Phones: edge to edge, but still above the app's ad banner.
      sx={phone ? { "& .MuiDialog-container": { pt: "0 !important", pb: "var(--app-ad-banner-height, 0px) !important" },
        // The title's green goes on behind the clock and the island, the white behind the home bar.
        "& .MuiDialog-paper": { pt: "var(--app-top-inset, 0px) !important", pb: "var(--app-bottom-inset, 0px) !important", background: `linear-gradient(180deg, ${BOARD.green} 50%, #f7f5ee 50%) !important` },
        "& .MuiDialogActions-root": { background: "#f7f5ee" },
      } : undefined}
    >
      <DialogTitle>
        {t("Choose on map")}
        <Box component="span" className="modal-subtitle" sx={{ display: "block" }}>
          {t("Search, or move the map until the pin is on the ground")}
        </Box>
        <IconButton aria-label={t("Close map")} onClick={onClose} sx={{ position: "absolute", top: "calc(50% - 20px)", right: 12 }}>
          <CloseRounded fontSize="small" />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ position: "relative", p: "0 !important", height: { xs: "auto", sm: 460 }, minHeight: { xs: 150, sm: 240 }, flex: { xs: "1 1 auto", sm: "0 1 auto" }, overflow: "hidden", background: "#e8ece6" }}>
        {failed ? (
          <Box sx={{ height: "100%", p: 3, display: "grid", placeContent: "center", justifyItems: "center", gap: 1.5, textAlign: "center" }}>
            <Typography sx={{ maxWidth: 320, fontWeight: 700, color: BOARD.green }}>
              {t("The map can't be shown right now. You can paste a Google Maps link or type the place instead.")}
            </Typography>
            <Button variant="contained" onClick={() => setTurn((n) => n + 1)} sx={{ minHeight: { xs: 40, sm: 46 }, borderRadius: 2.5, fontWeight: 900 }}>{t("Try again")}</Button>
          </Box>
        ) : (
          <>
            {/* Two boxes: MapLibre's stylesheet makes its own one "relative". */}
            <Box data-no-swipe sx={{ position: "absolute", inset: 0, "& .maplibregl-ctrl-group button": { width: 44, height: 44 } }}>
              <Box ref={setBox} sx={{ width: "100%", height: "100%" }} />
            </Box>
            {!ready && <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}><AppSpinner size={32} /></Box>}
            {ready && (
              <>
                <Box sx={{ position: "absolute", zIndex: 2, left: 10, right: 10, top: 10, borderRadius: 3, overflow: "hidden", background: "#fff", boxShadow: "0 2px 10px rgba(0,0,0,0.3)" }}>
                  <Box role="search" sx={{ display: "flex", alignItems: "center", gap: 0.5, pl: 1.75, pr: 0.5 }}>
                    <InputBase
                      value={query}
                      onChange={(event) => type(event.target.value)}
                      onPaste={(event) => {
                        const link = findMapsLink(event.clipboardData.getData("text"));
                        if (!link) return;
                        event.preventDefault();
                        onLink(link);
                      }}
                      onKeyDown={(event) => {
                        if (event.key !== "Enter") return;
                        // Not the form this map was opened from.
                        event.preventDefault();
                        event.stopPropagation();
                        event.currentTarget.querySelector("input")?.blur();
                        void search();
                      }}
                      placeholder={t("Search any place")}
                      inputProps={{ "aria-label": t("Search any place"), enterKeyHint: "search", autoCorrect: "off" }}
                      sx={{ flex: 1, minWidth: 0, minHeight: 50, fontWeight: 600, fontSize: 16, color: "#1d2b26" }}
                    />
                    {query && !searching && (
                      <IconButton
                        aria-label={t("Clear search")}
                        onClick={() => {
                          setQuery("");
                          setFound(null);
                        }}
                        sx={{ width: 40, height: 44 }}
                      >
                        <CloseRounded fontSize="small" />
                      </IconButton>
                    )}
                    <Button
                      variant="contained"
                      aria-label={t("Search")}
                      disabled={searching || query.trim().length < 2}
                      onClick={() => void search()}
                      data-ga-click="map_search"
                      sx={{ minWidth: 48, minHeight: { xs: 36, sm: 42 }, px: 1, borderRadius: 2.5 }}
                    >
                      {searching ? <AppSpinner size={18} color="inherit" /> : <SearchRounded />}
                    </Button>
                  </Box>
                  {found && (found.length === 0 || missing) && (
                    <Typography role="status" sx={{ px: 1.5, py: 1, borderTop: "1px solid rgba(15,46,37,0.12)", background: "#fff6df", color: "#5c4300", fontWeight: 700, fontSize: 13.5, lineHeight: 1.35 }}>
                      {t(found.length ? "This place isn't on our map. Choose its area below and move the pin, or get it from Google Maps." : "This place isn't on our map. Try the area or city, or get it from Google Maps.")}
                    </Typography>
                  )}
                  {found && found.length > 0 && (
                    <Box component="ul" aria-label={t("Places found")} sx={{ m: 0, p: 0, listStyle: "none", maxHeight: { xs: "26dvh", sm: 210 }, overflowY: "auto", borderTop: "1px solid rgba(15,46,37,0.12)" }}>
                      {found.map((place) => (
                        <Box component="li" key={`${place.name}-${place.lat}-${place.lng}`} sx={{ "& + li": { borderTop: "1px solid rgba(15,46,37,0.08)" } }}>
                          <ButtonBase onClick={() => show(place)} sx={{ width: "100%", minHeight: 52, px: 1.5, py: 0.75, gap: 1.25, justifyContent: "flex-start", textAlign: "left", fontFamily: "inherit" }}>
                            {place.size === "ground" ? <StadiumRounded sx={{ color: BOARD.green }} /> : <PlaceRounded sx={{ color: "#8a6200" }} />}
                            <Box component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                              <Box component="span" sx={{ display: "block", fontWeight: 800, fontSize: 15, lineHeight: 1.25, color: BOARD.green }}>{place.name}</Box>
                              {place.detail && <Box component="span" sx={{ display: "block", fontWeight: 600, fontSize: 13, lineHeight: 1.3, color: "#55665f" }}>{place.detail}</Box>}
                            </Box>
                          </ButtonBase>
                        </Box>
                      ))}
                    </Box>
                  )}
                  {found && (
                    <ButtonBase
                      component="a"
                      href={mapsSearchUrl(query)}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-ga-click="map_search_google"
                      sx={{ width: "100%", px: 1.5, py: 1, gap: 1.25, justifyContent: "flex-start", textAlign: "left", fontFamily: "inherit", borderTop: "1px solid rgba(15,46,37,0.12)", background: "rgba(27,138,90,0.1)" }}
                    >
                      <OpenInNewRounded sx={{ color: BOARD.green }} />
                      <Box component="span" sx={{ minWidth: 0 }}>
                        <Box component="span" sx={{ display: "block", fontWeight: 800, fontSize: 15, lineHeight: 1.25, color: BOARD.green }}>{t("Find it on Google Maps")}</Box>
                        <Box component="span" sx={{ display: "block", fontWeight: 600, fontSize: 13, lineHeight: 1.3, color: "#41524b" }}>{t("There tap Share, Copy link, then paste it in this search box")}</Box>
                      </Box>
                    </ButtonBase>
                  )}
                </Box>
                {/* Its point is exactly the middle of the map. */}
                <Box aria-hidden sx={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -92%)", pointerEvents: "none", lineHeight: 0, color: "#c62828", filter: "drop-shadow(0 3px 3px rgba(0,0,0,0.45))", "& svg": { fontSize: 54 } }}>
                  <PlaceRounded />
                </Box>
                <Button
                  onClick={locate}
                  disabled={locating}
                  startIcon={locating ? <AppSpinner size={18} /> : <MyLocationRounded />}
                  data-ga-click="map_my_location"
                  sx={{ position: "absolute", left: 10, bottom: { xs: 44, sm: 36 }, minHeight: { xs: 40, sm: 46 }, px: 2, borderRadius: 99, textTransform: "none", fontWeight: 800, color: BOARD.green, background: "#fff", boxShadow: "0 2px 8px rgba(0,0,0,0.3)", "&:hover": { background: "#fff" }, "&.Mui-disabled": { color: BOARD.green } }}
                >
                  {t(locating ? "Finding you…" : "My location")}
                </Button>
              </>
            )}
          </>
        )}
      </DialogContent>
      {!failed && (
        <DialogActions sx={{ flexDirection: "column", alignItems: "stretch" }}>
          {notice && <Alert severity="info" onClose={() => setNotice("")} sx={{ fontWeight: 700 }}>{notice}</Alert>}
          <Typography role="status" sx={{ minHeight: 22, textAlign: "center", fontWeight: 700, fontSize: "calc(14px * var(--app-font-scale, 1))", color: BOARD.green, overflowWrap: "anywhere" }}>
            {!ready ? "" : !close ? t("Zoom in closer to the ground") : near}
          </Typography>
          <Button variant="contained" disabled={!ready || !close} onClick={pick} data-ga-click="map_use_place" sx={{ minHeight: { xs: 42, sm: 48 }, borderRadius: 2.5, fontWeight: 900 }}>
            {t("Use this place")}
          </Button>
        </DialogActions>
      )}
    </Dialog>
  );
};

export default MapPicker;
