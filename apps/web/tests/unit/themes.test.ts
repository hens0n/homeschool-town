import { describe, expect, it } from "vitest";
import { parseColorTheme, shellAppearanceClasses } from "@/domain/settings";
import {
  DEFAULT_THEME_PREFERENCE,
  getThemeColorScheme,
  parseThemePreference,
  THEME_OPTIONS,
} from "@/domain/themes";

describe("user theme preferences", () => {
  it("keeps default as the default theme following system appearance", () => {
    expect(DEFAULT_THEME_PREFERENCE).toBe("default");
    expect(parseThemePreference(null)).toBe("default");
    expect(parseThemePreference(undefined)).toBe("default");
    expect(parseThemePreference("unknown-theme")).toBe("default");
    expect(getThemeColorScheme("default")).toBe("system");
  });

  it("includes popular themes including Tokyo Night and Rosé Pine", () => {
    const ids = THEME_OPTIONS.map((t) => t.id);
    expect(ids).toContain("default");
    expect(ids).toContain("tokyo-night");
    expect(ids).toContain("rose-pine");
    expect(ids).toContain("rose-pine-dawn");
    expect(ids).toContain("catppuccin-mocha");
    expect(ids).toContain("nord");
    expect(ids).toContain("dracula");
    expect(ids).toContain("gruvbox-dark");
    expect(ids).toContain("solarized-light");

    for (const theme of THEME_OPTIONS) {
      expect(parseThemePreference(theme.id)).toBe(theme.id);
      expect(parseColorTheme(theme.id)).toBe(theme.id);
    }
  });

  it("maps dark and light themes to their explicit color schemes", () => {
    expect(getThemeColorScheme("tokyo-night")).toBe("dark");
    expect(getThemeColorScheme("rose-pine")).toBe("dark");
    expect(getThemeColorScheme("catppuccin-mocha")).toBe("dark");
    expect(getThemeColorScheme("nord")).toBe("dark");
    expect(getThemeColorScheme("dracula")).toBe("dark");
    expect(getThemeColorScheme("gruvbox-dark")).toBe("dark");
    expect(getThemeColorScheme("rose-pine-dawn")).toBe("light");
    expect(getThemeColorScheme("solarized-light")).toBe("light");
  });

  it("preserves legacy accent themes for backward compatibility", () => {
    expect(parseThemePreference("blue")).toBe("blue");
    expect(parseThemePreference("yellow")).toBe("yellow");
    expect(parseThemePreference("green")).toBe("green");
    expect(getThemeColorScheme("blue")).toBe("system");
  });

  it("exposes dataThemeScheme in shellAppearanceClasses", () => {
    const tokyo = shellAppearanceClasses({
      fontSize: "medium",
      colorTheme: "tokyo-night",
    });
    expect(tokyo.dataTheme).toBe("tokyo-night");
    expect(tokyo.dataThemeScheme).toBe("dark");

    const dawn = shellAppearanceClasses({
      fontSize: "small",
      colorTheme: "rose-pine-dawn",
    });
    expect(dawn.dataTheme).toBe("rose-pine-dawn");
    expect(dawn.dataThemeScheme).toBe("light");
    expect(dawn.className).toContain("text-[13px]");
  });
});
