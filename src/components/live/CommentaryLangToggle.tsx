import React from "react";
import { ToggleButton, ToggleButtonGroup } from "@mui/material";
import { useTranslation } from "react-i18next";
import useCommentaryLang from "../../hooks/useCommentaryLang";
import type { CommentaryLang } from "../../utils/commentaryWords";

/** English / हिन्दी, for the written and the spoken commentary. */
const CommentaryLangToggle: React.FC = () => {
  const { t } = useTranslation();
  const [lang, choose] = useCommentaryLang();
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={lang}
      onChange={(_e, value: CommentaryLang | null) => value && choose(value)}
      aria-label={t("Commentary language")}
      sx={{
        background: "#fff",
        borderRadius: 99,
        "& .MuiToggleButton-root": { minHeight: 40, px: 1.5, textTransform: "none", fontWeight: 800, fontSize: "calc(14px * var(--app-font-scale, 1))", color: "#26343f", borderRadius: 99 },
        "& .MuiToggleButton-root.Mui-selected, & .MuiToggleButton-root.Mui-selected:hover": { background: "#14543f", color: "#fff" },
      }}
    >
      <ToggleButton value="en" data-ga-click="commentary_lang_en">English</ToggleButton>
      <ToggleButton value="hi" lang="hi" data-ga-click="commentary_lang_hi">हिन्दी</ToggleButton>
    </ToggleButtonGroup>
  );
};

export default CommentaryLangToggle;
