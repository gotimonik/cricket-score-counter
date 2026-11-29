import React from "react";
import { Box, Button, Collapse, Stack, Typography } from "@mui/material";
import { DirectionsRounded, MapRounded, OpenInNewRounded, PlaceRounded } from "@mui/icons-material";
import { BOARD } from "../../utils/brand";
import { mapsDirectionsUrlFor, mapsEmbedUrlFor, mapsLinkFor } from "../../utils/maps";
import { ghostButtonSx, pavilionSectionSx } from "../ui/Pavilion";

interface Props {
  location: string;
  mapUrl?: string | null;
  /** Render without its own card (when placed inside another section). */
  bare?: boolean;
}

const smallButtonSx = { ...ghostButtonSx, minHeight: 36, px: 1.5, fontSize: 13.5 } as const;

/**
 * Tournament venue with Google Maps: directions, open in Maps, and a map
 * preview that only loads when asked for (keeps Google out of the page until
 * someone wants the map).
 */
export default function VenueMapCard({ location, mapUrl, bare }: Props) {
  const [showMap, setShowMap] = React.useState(false);
  const venue = { location, mapUrl };
  const openUrl = mapsLinkFor(venue);
  const directionsUrl = mapsDirectionsUrlFor(venue);
  const embedUrl = mapsEmbedUrlFor(venue);
  if (!location.trim() && !mapUrl) return null;

  const content = (
    <>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} alignItems={{ xs: "stretch", sm: "center" }}>
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
          <Box
            sx={{
              width: 40,
              height: 40,
              flex: "none",
              borderRadius: 2.5,
              display: "grid",
              placeItems: "center",
              color: BOARD.goldLight,
              border: "1px solid rgba(217,180,90,0.45)",
              background: `linear-gradient(150deg, #1d4b3b 0%, ${BOARD.green} 60%, ${BOARD.greenDeep} 100%)`,
            }}
          >
            <PlaceRounded />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 11, fontWeight: 850, letterSpacing: 0.6, textTransform: "uppercase", color: "#6b7a74" }}>
              Venue
            </Typography>
            <Typography sx={{ fontWeight: 900, color: BOARD.green, fontSize: 15.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {location || "On Google Maps"}
            </Typography>
          </Box>
        </Stack>
        <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ flex: "none" }}>
          <Button
            component="a"
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            startIcon={<DirectionsRounded />}
            sx={smallButtonSx}
          >
            Directions
          </Button>
          <Button
            component="a"
            href={openUrl}
            target="_blank"
            rel="noopener noreferrer"
            startIcon={<OpenInNewRounded />}
            sx={smallButtonSx}
          >
            Open in Maps
          </Button>
          {embedUrl && (
            <Button startIcon={<MapRounded />} onClick={() => setShowMap((v) => !v)} sx={smallButtonSx}>
              {showMap ? "Hide map" : "Show map"}
            </Button>
          )}
        </Stack>
      </Stack>
      <Collapse in={showMap} unmountOnExit>
        <Box
          sx={{
            mt: 1.25,
            borderRadius: 3,
            overflow: "hidden",
            border: "1px solid rgba(217,180,90,0.45)",
            height: { xs: 220, sm: 280 },
            background: "#eef2ef",
          }}
        >
          <Box
            component="iframe"
            title={`Map of ${location}`}
            src={embedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            sx={{ width: "100%", height: "100%", border: 0, display: "block" }}
          />
        </Box>
      </Collapse>
    </>
  );

  return bare ? content : <Box sx={{ ...pavilionSectionSx, p: { xs: 1.5, sm: 1.75 } }}>{content}</Box>;
}
