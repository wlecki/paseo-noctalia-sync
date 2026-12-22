import type { Palette } from "../shared/palette.ts";

function rgb(hex: string) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Paseo also uses this color for timestamps on hovered and selected rows.
// Fade less than its default and keep the original if the result falls below 3:1.
export function tertiaryText(colors: Palette["colors"]): string {
  const { background, mutedForeground } = colors;
  const base = rgb(background);
  const faded = rgb(mutedForeground).map((channel, i) =>
    Math.round(channel * 0.85 + base[i] * 0.15)
      .toString(16)
      .padStart(2, "0"),
  );
  const candidate = "#" + faded.join("");
  const text = luminance(candidate) + 0.05;
  for (const surface of [
    background,
    colors.raised,
    colors.control,
    colors.surface3,
    colors.sidebar,
    colors.sidebarHover,
    colors.sidebarSelected,
  ]) {
    const fill = luminance(surface) + 0.05;
    if (Math.max(text, fill) / Math.min(text, fill) < 3) return mutedForeground;
  }
  return candidate;
}
