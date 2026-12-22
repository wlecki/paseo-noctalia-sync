import type { PluginClientContext } from "@getpaseo/plugin/client";
import { fallbackPalette } from "./client/fallback-palette.ts";
import { tertiaryText } from "./client/tertiary.ts";
import { paletteUpdates, type Palette } from "./shared/palette.ts";

export default function contribute(client: PluginClientContext) {
  function addTheme(palette: Palette) {
    return client.addTheme({
      id: "noctalia",
      name: "Noctalia",
      appearance: palette.appearance,
      colors: { ...palette.colors, foregroundExtraMuted: tertiaryText(palette.colors) },
    });
  }

  let removeTheme = addTheme(fallbackPalette);
  let current = JSON.stringify(fallbackPalette);
  let stopped = false;
  const stop = client.subscribe(paletteUpdates, {}, (palette) => {
    if (stopped) return;
    const next = JSON.stringify(palette);
    if (next === current) return;

    void removeTheme();
    // Removal notifies registry listeners, which can dispose the plugin.
    if (stopped) return;
    removeTheme = addTheme(palette);
    current = next;
  });
  // Releasing a subscription before the daemon accepts it rejects ready.
  void stop.ready.catch((error) => {
    if (!stopped) console.warn("[Noctalia] Could not subscribe to palette updates", error);
  });

  return () => {
    stopped = true;
    stop();
    return removeTheme();
  };
}
