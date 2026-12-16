import React from "react";
import { Box, ButtonBase, Chip, Typography } from "@mui/material";
import { BOARD } from "../../utils/brand";
import { GROUND_COUNTRIES, GROUNDS } from "../../content/grounds";

interface GroundPickerProps {
  selectedSlug: string;
  onSelect: (slug: string) => void;
}

/** Country filter chips + horizontally scrolling ground cards. */
const GroundPicker: React.FC<GroundPickerProps> = ({ selectedSlug, onSelect }) => {
  const selected = GROUNDS.find((g) => g.slug === selectedSlug);
  const [country, setCountry] = React.useState<string>(selected?.country || "All");
  const listRef = React.useRef<HTMLDivElement | null>(null);

  // Keep the selected ground's card in view in the horizontal list.
  React.useEffect(() => {
    const list = listRef.current;
    const card = list?.querySelector<HTMLElement>(`[data-slug="${selectedSlug}"]`);
    if (!list || !card) return;
    list.scrollTo({
      left: card.offsetLeft - list.clientWidth / 2 + card.clientWidth / 2,
      behavior: "smooth",
    });
  }, [selectedSlug, country]);

  const visible = country === "All" ? GROUNDS : GROUNDS.filter((g) => g.country === country);

  return (
    <>
      <Box
        sx={{
          display: "flex",
          gap: 0.75,
          overflowX: "auto",
          pb: 1,
          mb: 1,
          scrollbarWidth: "none",
          "&::-webkit-scrollbar": { display: "none" },
        }}
      >
        {["All", ...GROUND_COUNTRIES].map((c) => {
          const active = c === country;
          const flag = GROUNDS.find((g) => g.country === c)?.flag;
          return (
            <Chip
              key={c}
              label={c === "All" ? `All (${GROUNDS.length})` : `${flag ?? ""} ${c}`}
              clickable
              onClick={() => setCountry(c)}
              sx={{
                flexShrink: 0,
                fontWeight: 800,
                height: { xs: 28, sm: 32 },
                fontSize: { xs: 12.5, sm: 13 },
                color: active ? "#ffffff" : "#0F2E25",
                background: active ? BOARD.green : "rgba(47,122,98,0.12)",
                "&:hover": { background: active ? BOARD.green : "rgba(47,122,98,0.2)" },
              }}
            />
          );
        })}
      </Box>

      <Box
        ref={listRef}
        role="listbox"
        aria-label="Cricket grounds"
        sx={{
          position: "relative",
          display: "flex",
          gap: 1,
          overflowX: "auto",
          pb: 1.25,
          mb: 1.5,
          scrollSnapType: "x proximity",
        }}
      >
        {visible.map((g) => {
          const active = g.slug === selectedSlug;
          return (
            <ButtonBase
              key={g.slug}
              data-slug={g.slug}
              role="option"
              aria-selected={active}
              onClick={() => onSelect(g.slug)}
              sx={{
                flexShrink: 0,
                width: { xs: 148, sm: 168 },
                p: { xs: 1, sm: 1.25 },
                borderRadius: 2.5,
                textAlign: "left",
                display: "block",
                scrollSnapAlign: "start",
                background: active
                  ? `linear-gradient(140deg, ${BOARD.green} 0%, #1d4a3c 100%)`
                  : "rgba(255,255,255,0.9)",
                border: `1.5px solid ${active ? BOARD.gold : "rgba(47,122,98,0.25)"}`,
                boxShadow: active ? "0 8px 18px rgba(10,31,26,0.25)" : "none",
                transition: "transform 0.15s ease",
                "&:hover": { transform: "translateY(-1px)" },
              }}
            >
              <Typography sx={{ fontSize: 12, fontWeight: 700, color: active ? BOARD.goldLight : "#3b6f5f" }}>
                {g.flag} {g.country}
              </Typography>
              <Typography
                sx={{ fontWeight: 900, fontSize: { xs: 14, sm: 15 }, lineHeight: 1.25, color: active ? "#ffffff" : "#0F2E25", mt: 0.25 }}
              >
                {g.shortName}
              </Typography>
              <Typography sx={{ fontSize: 12, color: active ? "rgba(255,255,255,0.8)" : "#4c6a60" }}>
                {g.city}
              </Typography>
            </ButtonBase>
          );
        })}
      </Box>
    </>
  );
};

export default GroundPicker;
