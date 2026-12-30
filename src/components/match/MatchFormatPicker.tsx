import React from "react";
import { Box, Button, ButtonBase, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { ExpandMoreRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { BOARD } from "../../utils/brand";
import { followOnLead, MAX_TEST_DAYS } from "../../utils/testMatch";
import { BALLS_STEP, DEFAULT_TEST_DAYS, TEST_MATCHES_OPEN, MATCH_FORMATS, MAX_BALLS, MAX_OVERS, MIN_BALLS, formatOf, lengthProblem, withFormat, type MatchLength } from "../../utils/matchFormats";

const px = (n: number) => `calc(${n}px * var(--app-font-scale, 1))`;

/** T10, T20, One-day, The Hundred and the rest in one tap; anything else under "Own length". */
const MatchFormatPicker: React.FC<{
  value: MatchLength;
  onChange: (next: MatchLength) => void;
  /** The screen has its own way to type a length (starting a match). */
  hideOwn?: boolean;
  /** Offer Test matches (tournaments). */
  allowTest?: boolean;
}> = ({ value, onChange, hideOwn, allowTest }) => {
  const { t } = useTranslation();
  const chosen = formatOf(value);
  const isTest = Boolean(value.testDays);
  // A tournament that is a Test already keeps its choice.
  const [testOpen] = React.useState(TEST_MATCHES_OPEN || isTest);
  const [more, setMore] = React.useState(Boolean(chosen && !chosen.common));
  const [own, setOwn] = React.useState(!chosen && !isTest);
  const showOwn = !hideOwn && !isTest && (own || !chosen);
  const problem = lengthProblem(value);
  const tile = (on: boolean) => ({
    minHeight: 52,
    px: 0.75,
    py: 0.5,
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    borderRadius: 2.5,
    fontFamily: "inherit",
    textAlign: "center",
    color: on ? "#fff" : BOARD.green,
    background: on ? BOARD.green : "#fff",
    border: `1.5px solid ${on ? BOARD.green : "rgba(15,46,37,0.18)"}`,
    "&:hover": { borderColor: BOARD.green },
    "&.Mui-focusVisible": { outline: `3px solid ${BOARD.gold}`, outlineOffset: 1 },
  });
  const words = (on: boolean, name: string, detail: string) => (
    <>
      <Box component="span" sx={{ fontWeight: 900, fontSize: px(14.5), lineHeight: 1.2 }}>{name}</Box>
      <Box component="span" sx={{ fontWeight: 600, fontSize: px(12), lineHeight: 1.25, color: on ? "rgba(255,255,255,0.85)" : "#55665f" }}>{detail}</Box>
    </>
  );
  return (
    <Box>
      <Box role="group" aria-label={t("Match format")} sx={{ display: "grid", gap: 0.75, gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))" }}>
        {MATCH_FORMATS.filter((f) => f.common || more).map((format) => {
          const on = !showOwn && chosen?.id === format.id;
          return (
            <ButtonBase
              key={format.id}
              type="button"
              aria-pressed={on}
              data-ga-click={`match_format_${format.id}`}
              onClick={() => {
                setOwn(false);
                onChange(withFormat(value, format));
              }}
              sx={tile(on)}
            >
              {words(on, t(format.name), t(format.detail))}
            </ButtonBase>
          );
        })}
        {allowTest && (
          <ButtonBase
            type="button"
            aria-pressed={isTest}
            disabled={!testOpen}
            data-ga-click="match_format_test"
            onClick={() => {
              setOwn(false);
              onChange({ ...value, testDays: value.testDays || DEFAULT_TEST_DAYS });
            }}
            sx={testOpen ? tile(isTest) : { ...tile(false), color: "#5b6b64", background: "#eef2f0", borderStyle: "dashed" }}
          >
            {words(isTest, t("Test match"), testOpen ? t("2 innings each") : t("Coming soon"))}
          </ButtonBase>
        )}
        {!hideOwn && (
          <ButtonBase type="button" aria-pressed={showOwn} data-ga-click="match_format_own" onClick={() => { setOwn(true); if (isTest) onChange({ ...value, testDays: undefined }); }} sx={tile(showOwn)}>
            {words(showOwn, t("Own length"), t("overs or balls"))}
          </ButtonBase>
        )}
      </Box>
      {!more && (
        <Button type="button" onClick={() => setMore(true)} endIcon={<ExpandMoreRounded />} data-ga-click="match_format_more" sx={{ mt: 0.5, minHeight: { xs: 38, sm: 44 }, textTransform: "none", fontWeight: 800, color: BOARD.green }}>
          {t("More formats")}
        </Button>
      )}
      {isTest && (
        <Box sx={{ mt: 1.25 }}>
          <Typography id="test-days-label" sx={{ mb: 0.75, fontWeight: 800, fontSize: px(14), color: BOARD.green }}>{t("How many days is a match?")}</Typography>
          <ToggleButtonGroup exclusive size="small" value={value.testDays} aria-labelledby="test-days-label" onChange={(_event, testDays) => testDays && onChange({ ...value, testDays })}>
            {Array.from({ length: MAX_TEST_DAYS }, (_, i) => i + 1).map((n) => (
              <ToggleButton key={n} value={n} data-ga-click={`test_days_${n}`} sx={{ width: 52, minHeight: { xs: 38, sm: 44 }, fontWeight: 800 }}>{n}</ToggleButton>
            ))}
          </ToggleButtonGroup>
          <Typography sx={{ mt: 0.75, fontSize: px(13), lineHeight: 1.45, color: "#55665f" }}>
            {t("Two innings each, no limit on overs. A lead of {{runs}} runs or more allows the follow-on.", { runs: followOnLead(value.testDays ?? DEFAULT_TEST_DAYS) })}
          </Typography>
        </Box>
      )}
      {showOwn && (
        <Box sx={{ mt: 1, display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 1 }}>
          <ToggleButtonGroup exclusive size="small" value={value.mode} aria-label={t("Count by")} onChange={(_event, mode) => mode && onChange({ ...value, mode })}>
            <ToggleButton value="overs" sx={{ px: 2, minHeight: { xs: 38, sm: 44 }, fontWeight: 800, textTransform: "none" }}>{t("Overs")}</ToggleButton>
            <ToggleButton value="balls" sx={{ px: 2, minHeight: { xs: 38, sm: 44 }, fontWeight: 800, textTransform: "none" }}>{t("Balls")}</ToggleButton>
          </ToggleButtonGroup>
          <TextField
            type="number"
            size="small"
            value={(value.mode === "balls" ? value.balls : value.overs) || ""}
            onChange={(event) => onChange({ ...value, [value.mode]: Number(event.target.value) })}
            error={Boolean(problem)}
            helperText={problem ? t(problem) : value.mode === "balls" ? t("5 balls in an over") : undefined}
            inputProps={{
              "aria-label": t(value.mode === "balls" ? "Balls each side" : "Overs each side"),
              inputMode: "numeric",
              min: value.mode === "balls" ? MIN_BALLS : 1,
              max: value.mode === "balls" ? MAX_BALLS : MAX_OVERS,
              step: value.mode === "balls" ? BALLS_STEP : 1,
            }}
            sx={{ flex: "1 1 160px", maxWidth: 280, "& .MuiOutlinedInput-root": { minHeight: 44, background: "#fff" } }}
          />
        </Box>
      )}
    </Box>
  );
};

export default MatchFormatPicker;
