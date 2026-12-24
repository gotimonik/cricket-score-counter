import React from "react";
import { Tab } from "@mui/material";
import { useTranslation } from "react-i18next";
import SlideTabs from "../ui/SlideTabs";

/** A Test match: the first innings of both teams, or the second. */
const TestHalfTabs: React.FC<{ value: number; onChange: (half: number) => void; tone?: "accent" | "board" }> = ({ value, onChange, tone = "accent" }) => {
  const { t } = useTranslation();
  return (
    <SlideTabs value={value} onChange={(_event, half: number) => onChange(half)} tone={tone} fill aria-label={t("Innings")}>
      <Tab value={0} label={t("1st innings")} data-ga-click="test_first_innings" />
      <Tab value={1} label={t("2nd innings")} data-ga-click="test_second_innings" />
    </SlideTabs>
  );
};

export default TestHalfTabs;
