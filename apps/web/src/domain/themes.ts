export type ThemeColorScheme = "system" | "dark" | "light";

export type PopularThemeId =
  | "default"
  | "tokyo-night"
  | "rose-pine"
  | "rose-pine-dawn"
  | "catppuccin-mocha"
  | "nord"
  | "dracula"
  | "gruvbox-dark"
  | "solarized-light";

export type LegacyAccentThemeId = "blue" | "yellow" | "green";

export type ThemePreference = PopularThemeId | LegacyAccentThemeId;

export type ThemeDefinition = {
  id: PopularThemeId;
  label: string;
  description: string;
  colorScheme: ThemeColorScheme;
  swatches: {
    background: string;
    surface: string;
    foreground: string;
    accent: string;
  };
};

export const DEFAULT_THEME_PREFERENCE: ThemePreference = "default";

export const THEME_OPTIONS: readonly ThemeDefinition[] = [
  {
    id: "default",
    label: "Default",
    description: "Follows your system light or dark appearance",
    colorScheme: "system",
    swatches: {
      background: "#ffffff",
      surface: "#f3f4f6",
      foreground: "#171717",
      accent: "#2563eb",
    },
  },
  {
    id: "tokyo-night",
    label: "Tokyo Night",
    description: "Deep indigo night sky with electric blue accents",
    colorScheme: "dark",
    swatches: {
      background: "#1a1b26",
      surface: "#24283b",
      foreground: "#c0caf5",
      accent: "#7aa2f7",
    },
  },
  {
    id: "rose-pine",
    label: "Rosé Pine",
    description: "Soho vibes with muted pine, rose, and soft iris",
    colorScheme: "dark",
    swatches: {
      background: "#191724",
      surface: "#26233a",
      foreground: "#e0def4",
      accent: "#ebbcba",
    },
  },
  {
    id: "rose-pine-dawn",
    label: "Rosé Pine Dawn",
    description: "Warm parchment light theme with dusty rose and pine",
    colorScheme: "light",
    swatches: {
      background: "#faf4ed",
      surface: "#f2e9e1",
      foreground: "#575279",
      accent: "#286983",
    },
  },
  {
    id: "catppuccin-mocha",
    label: "Catppuccin Mocha",
    description: "Soothing pastel dark theme with lavender accents",
    colorScheme: "dark",
    swatches: {
      background: "#1e1e2e",
      surface: "#313244",
      foreground: "#cdd6f4",
      accent: "#89b4fa",
    },
  },
  {
    id: "nord",
    label: "Nord",
    description: "Arctic north-bluish palette with crisp frost highlights",
    colorScheme: "dark",
    swatches: {
      background: "#2e3440",
      surface: "#3b4252",
      foreground: "#eceff4",
      accent: "#88c0d0",
    },
  },
  {
    id: "dracula",
    label: "Dracula",
    description: "High-contrast dark theme with vibrant purple accents",
    colorScheme: "dark",
    swatches: {
      background: "#282a36",
      surface: "#44475a",
      foreground: "#f8f8f2",
      accent: "#bd93f9",
    },
  },
  {
    id: "gruvbox-dark",
    label: "Gruvbox Dark",
    description: "Warm retro groove with earthy amber and aqua tones",
    colorScheme: "dark",
    swatches: {
      background: "#282828",
      surface: "#3c3836",
      foreground: "#ebdbb2",
      accent: "#fabd2f",
    },
  },
  {
    id: "solarized-light",
    label: "Solarized Light",
    description: "Precision low-glare cream background with crisp contrast",
    colorScheme: "light",
    swatches: {
      background: "#fdf6e3",
      surface: "#eee8d5",
      foreground: "#586e75",
      accent: "#268bd2",
    },
  },
] as const;

const VALID_THEMES = new Set<string>([
  ...THEME_OPTIONS.map((t) => t.id),
  "blue",
  "yellow",
  "green",
]);

const THEME_SCHEME_MAP = new Map<string, ThemeColorScheme>(
  THEME_OPTIONS.map((t) => [t.id, t.colorScheme]),
);

export function parseThemePreference(
  raw: string | null | undefined,
): ThemePreference {
  if (raw && VALID_THEMES.has(raw)) {
    return raw as ThemePreference;
  }
  return DEFAULT_THEME_PREFERENCE;
}

export function getThemeColorScheme(
  theme: ThemePreference,
): ThemeColorScheme {
  return THEME_SCHEME_MAP.get(theme) ?? "system";
}
