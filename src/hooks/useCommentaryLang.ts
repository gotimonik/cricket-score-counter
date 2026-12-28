import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { CommentaryLang } from "../utils/commentaryWords";

const KEY = "csc-commentary-lang";
const CHANGED = "csc-commentary-lang";

const saved = (): CommentaryLang | null => {
  try {
    const value = localStorage.getItem(KEY);
    return value === "hi" || value === "en" ? value : null;
  } catch {
    return null;
  }
};

/** English or Hindi commentary, remembered on this device. Until picked: Hindi when the app is in Hindi. */
const useCommentaryLang = (): [CommentaryLang, (lang: CommentaryLang) => void] => {
  const { i18n } = useTranslation();
  const [picked, setPicked] = useState(saved);
  useEffect(() => {
    const onChange = (e: Event) => setPicked((e as CustomEvent<CommentaryLang>).detail);
    window.addEventListener(CHANGED, onChange);
    return () => window.removeEventListener(CHANGED, onChange);
  }, []);
  const choose = useCallback((lang: CommentaryLang) => {
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      // Only for this visit then.
    }
    window.dispatchEvent(new CustomEvent(CHANGED, { detail: lang }));
  }, []);
  return [picked ?? (i18n?.language?.startsWith("hi") ? "hi" : "en"), choose];
};

export default useCommentaryLang;
