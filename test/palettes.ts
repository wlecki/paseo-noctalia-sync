import { fallbackPalette } from "../client/fallback-palette.ts";
import type { Palette } from "../shared/palette.ts";

export const dark: Palette = {
  appearance: "dark",
  colors: { ...fallbackPalette.colors, accent: "#8bb4ff" },
};

export const light: Palette = {
  appearance: "light",
  colors: {
    background: "#f7f9ff",
    foreground: "#191c20",
    raised: "#e5e8ee",
    control: "#dfe2e8",
    border: "#c2c7cf",
    accent: "#2f6191",
    mutedForeground: "#42474e",
    ring: "#72777f",
    sidebar: "#ffffff",
    sidebarHover: "#ebeef4",
    sidebarSelected: "#e5e8ee",
    surface3: "#dfe2e8",
    surface4: "#c2c7cf",
  },
};
