import { isPremiumFeatureUnlocked } from "./premium";

export type AppTheme =
  | "pavilion"
  | "ocean"
  | "forest"
  | "sky"
  | "midnight"
  | "rose"
  | "aurora"
  | "sand"
  | "cricketbuzz";
export type AppFontSize = "small" | "medium" | "large";

export interface AppPreferences {
  theme: AppTheme;
  fontSize: AppFontSize;
  reducedMotion: boolean;
  compactMode: boolean;
  singlePlayerModeEnabled: boolean;
  predefinedPlayersEnabled: boolean;
  predefinedPlayersCode: string;
}

export const APP_PREFERENCES_KEY = "app-preferences";

/** Themes Premium members can pick (Pavilion is everyone's default). The
 *  header, back button and page titles keep the Pavilion look in all of
 *  them; the theme colours the page background and accents. */
export const PRO_THEMES: ReadonlyArray<{ value: AppTheme; label: string }> = [
  { value: "pavilion", label: "Pavilion" },
  { value: "forest", label: "Forest" },
  { value: "midnight", label: "Midnight" },
  { value: "ocean", label: "Ocean" },
  { value: "sky", label: "Sky" },
  { value: "aurora", label: "Aurora" },
  { value: "rose", label: "Rose" },
  { value: "sand", label: "Sand" },
];

const isProTheme = (value: unknown): value is AppTheme =>
  PRO_THEMES.some((t) => t.value === value);

// Kept apart from the old `theme` field on purpose: themes saved before the
// app moved to one theme must not come back on their own.
export const PRO_THEME_KEY = "app-pro-theme";

/** The Premium theme the user picked, or Pavilion. */
export const getStoredProTheme = (): AppTheme => {
  if (!isPremiumFeatureUnlocked("appThemes")) return "pavilion";
  try {
    const value = localStorage.getItem(PRO_THEME_KEY);
    return isProTheme(value) ? value : "pavilion";
  } catch {
    return "pavilion";
  }
};

export const setStoredProTheme = (theme: AppTheme): void => {
  try {
    if (theme === "pavilion") localStorage.removeItem(PRO_THEME_KEY);
    else localStorage.setItem(PRO_THEME_KEY, theme);
  } catch {
    // ignore storage failures
  }
};
export const PREDEFINED_PLAYERS_UNLOCK_CODE = "LOAD_MONIKS_PLAYERS";

export const defaultAppPreferences: AppPreferences = {
  theme: "pavilion",
  fontSize: "medium",
  reducedMotion: false,
  compactMode: false,
  singlePlayerModeEnabled: false,
  predefinedPlayersEnabled: false,
  predefinedPlayersCode: "",
};

export const themeGradients: Record<
  AppTheme,
  {
    page: string;
    appBar: string;
    accentStart: string;
    accentEnd: string;
    accentText: string;
    /** Theme-specific CSS variables (header buttons, borders). Themes
     *  without them fall back to the defaults written in each component. */
    extras?: Record<string, string>;
  }
> = {
  // Default: a pavilion honours board, deep board green with gold-leaf
  // accents. Matches the player card (components/profile/ProfileHero.tsx).
  pavilion: {
    page: "radial-gradient(120% 90% at 20% 0%, #1d4a3c 0%, #0F2E25 50%, #0A1F1A 100%)",
    appBar: "linear-gradient(90deg, #0A1F1A 0%, #0F2E25 55%, #1a4638 100%)",
    accentStart: "#2f7a62",
    accentEnd: "#0F2E25",
    accentText: "#1b5443",
    extras: {
      "--app-appbar-border": "1px solid rgba(217, 180, 90, 0.35)",
      "--app-chip-bg": "linear-gradient(180deg, #fffdf6 0%, #f3ead0 100%)",
      // A gradient like --app-chip-bg (not a flat colour), so hovering swaps
      // one image for another instead of fading the button in from transparent.
      "--app-chip-bg-hover": "linear-gradient(180deg, #ffffff 0%, #f7efd8 100%)",
      "--app-chip-border": "1px solid rgba(217, 180, 90, 0.55)",
      "--app-chip-text": "#0F2E25",
      "--app-cta-bg": "linear-gradient(180deg, #F1D68A 0%, #D9B45A 100%)",
      "--app-cta-bg-hover": "linear-gradient(180deg, #f6e2a6 0%, #e0bf6a 100%)",
      "--app-cta-shadow": "0 8px 20px rgba(217, 180, 90, 0.35)",
      "--app-cta-shadow-hover": "0 10px 24px rgba(217, 180, 90, 0.45)",
      "--app-cta-text": "#2a1f05",
      "--app-header-icon-bg": "linear-gradient(180deg, #1f5443 0%, #0F2E25 100%)",
      "--app-header-icon-border": "1px solid rgba(217, 180, 90, 0.5)",
      "--app-header-icon-color": "#F1D68A",
    },
  },
  ocean: {
    page: "linear-gradient(135deg, #43cea2 0%, #185a9d 100%)",
    appBar: "linear-gradient(90deg, #185a9d 0%, #43cea2 100%)",
    accentStart: "#43cea2",
    accentEnd: "#185a9d",
    accentText: "#185a9d",
  },
  forest: {
    page: "linear-gradient(135deg, #5ba96b 0%, #1e5631 100%)",
    appBar: "linear-gradient(90deg, #1e5631 0%, #5ba96b 100%)",
    accentStart: "#5ba96b",
    accentEnd: "#1e5631",
    accentText: "#1e5631",
  },
  sky: {
    page: "linear-gradient(135deg, #56ccf2 0%, #2f80ed 100%)",
    appBar: "linear-gradient(90deg, #2f80ed 0%, #56ccf2 100%)",
    accentStart: "#56ccf2",
    accentEnd: "#2f80ed",
    accentText: "#1f5fb3",
  },
  midnight: {
    page: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)",
    appBar: "linear-gradient(90deg, #1e293b 0%, #334155 100%)",
    accentStart: "#38bdf8",
    accentEnd: "#6366f1",
    accentText: "#2563eb",
  },
  // Rose and Sand used very light page backgrounds, but the app draws white
  // text straight onto the page background (home cards, footer, loaders),
  // which made them almost unreadable. Both now use deeper shades of the
  // same colour so white text meets WCAG AA contrast (4.5:1+).
  rose: {
    page: "linear-gradient(135deg, #e11d48 0%, #881337 100%)",
    appBar: "linear-gradient(90deg, #9f1239 0%, #e11d48 100%)",
    accentStart: "#fb7185",
    accentEnd: "#e11d48",
    accentText: "#be123c",
  },
  aurora: {
    page: "linear-gradient(135deg, #0f172a 0%, #1f2937 45%, #2dd4bf 100%)",
    appBar: "linear-gradient(90deg, #2dd4bf 0%, #0ea5e9 100%)",
    accentStart: "#2dd4bf",
    accentEnd: "#0ea5e9",
    accentText: "#0f766e",
  },
  sand: {
    page: "linear-gradient(135deg, #b45309 0%, #92400e 55%, #78350f 100%)",
    appBar: "linear-gradient(90deg, #92400e 0%, #d97706 100%)",
    accentStart: "#f59e0b",
    accentEnd: "#b45309",
    accentText: "#92400e",
  },
  cricketbuzz: {
    page: "linear-gradient(135deg, #0f2d2c 0%, #1b4f4a 45%, #2aa66a 100%)",
    appBar: "linear-gradient(90deg, #1b5e20 0%, #2aa66a 100%)",
    accentStart: "#2aa66a",
    accentEnd: "#f5b301",
    accentText: "#0f5132",
  },
};

const hexToRgb = (hex: string): [number, number, number] | null => {
  const normalized = hex.trim().replace("#", "");
  if (!/^[\da-fA-F]{3}([\da-fA-F]{3})?$/.test(normalized)) return null;
  const full =
    normalized.length === 3
      ? normalized
          .split("")
          .map((char) => char + char)
          .join("")
      : normalized;
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ];
};

const toRelativeLuminance = (channel: number): number => {
  const normalized = channel / 255;
  return normalized <= 0.03928
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4;
};

const getLuminance = (hex: string): number => {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb;
  return (
    0.2126 * toRelativeLuminance(r) +
    0.7152 * toRelativeLuminance(g) +
    0.0722 * toRelativeLuminance(b)
  );
};

const contrastRatio = (hexA: string, hexB: string): number => {
  const l1 = getLuminance(hexA);
  const l2 = getLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
};

const pickAccessibleAccentText = (accentStart: string, accentEnd: string): string => {
  const white = "#ffffff";
  const dark = "#0f172a";
  const whiteMinContrast = Math.min(
    contrastRatio(white, accentStart),
    contrastRatio(white, accentEnd)
  );
  const darkMinContrast = Math.min(
    contrastRatio(dark, accentStart),
    contrastRatio(dark, accentEnd)
  );
  return darkMinContrast > whiteMinContrast ? dark : white;
};

const fontPxMap: Record<AppFontSize, number> = {
  small: 14,
  medium: 16,
  large: 18,
};

export const getStoredAppPreferences = (): AppPreferences => {
  try {
    const raw = localStorage.getItem(APP_PREFERENCES_KEY);
    if (!raw) return { ...defaultAppPreferences, theme: getStoredProTheme() };
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    return {
      // Pavilion for everyone; Premium members can pick another theme
      // (stored under PRO_THEME_KEY, not here).
      theme: getStoredProTheme(),
      fontSize:
        parsed.fontSize && parsed.fontSize in fontPxMap
          ? parsed.fontSize
          : defaultAppPreferences.fontSize,
      reducedMotion: Boolean(parsed.reducedMotion),
      compactMode: Boolean(parsed.compactMode),
      singlePlayerModeEnabled: Boolean(parsed.singlePlayerModeEnabled),
      predefinedPlayersEnabled: Boolean(parsed.predefinedPlayersEnabled),
      predefinedPlayersCode:
        typeof parsed.predefinedPlayersCode === "string"
          ? parsed.predefinedPlayersCode
          : defaultAppPreferences.predefinedPlayersCode,
    };
  } catch {
    return defaultAppPreferences;
  }
};

export const setStoredAppPreferences = (preferences: AppPreferences): void => {
  try {
    localStorage.setItem(APP_PREFERENCES_KEY, JSON.stringify(preferences));
  } catch {
    // ignore storage failures
  }
};

export const applyAppPreferences = (preferences: AppPreferences): void => {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const theme = themeGradients[preferences.theme] ?? themeGradients.pavilion;
  const accentContrastText = pickAccessibleAccentText(
    theme.accentStart,
    theme.accentEnd
  );
  root.style.setProperty("--app-page-gradient", theme.page);
  // The header, back button and page titles always use the Pavilion look
  // (the app's brand), whatever theme is picked; themes colour the rest.
  root.style.setProperty("--app-appbar-gradient", themeGradients.pavilion.appBar);
  root.style.setProperty("--app-accent-start", theme.accentStart);
  root.style.setProperty("--app-accent-end", theme.accentEnd);
  root.style.setProperty("--app-accent-text", theme.accentText);
  root.style.setProperty("--app-accent-contrast-text", accentContrastText);
  Object.entries(themeGradients.pavilion.extras ?? {}).forEach(([key, value]) =>
    root.style.setProperty(key, value),
  );
  root.style.setProperty("--app-space-scale", preferences.compactMode ? "0.94" : "1");
  root.style.setProperty("--app-font-size", `${fontPxMap[preferences.fontSize]}px`);
  root.style.setProperty(
    "--app-font-scale",
    preferences.fontSize === "small" ? "0.92" : preferences.fontSize === "large" ? "1.1" : "1"
  );
  root.setAttribute("data-app-font-size", preferences.fontSize);
  root.setAttribute("data-reduced-motion", String(preferences.reducedMotion));
  root.setAttribute("data-compact-mode", String(preferences.compactMode));
};
