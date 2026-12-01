import type { PluginClientContext } from "@getpaseo/plugin/client";
import { fallbackPalette } from "./client/fallback-palette";
import { paletteUpdates, type Palette } from "./shared/palette";

export default function contribute(client: PluginClientContext) {
  function addTheme(palette: Palette) {
    return client.addTheme({
      id: "noctalia",
      name: "Noctalia",
      appearance: palette.appearance,
      colors: { ...palette.colors, foregroundExtraMuted: palette.colors.mutedForeground },
    });
  }

  let removeTheme = addTheme(fallbackPalette);
  let current = JSON.stringify(fallbackPalette);
  const stop = client.subscribe(paletteUpdates, {}, (palette) => {
    const next = JSON.stringify(palette);
    if (next === current) return;

    void removeTheme();
    removeTheme = addTheme(palette);
    current = next;
  });

  return () => {
    stop();
    return removeTheme();
  };
}
