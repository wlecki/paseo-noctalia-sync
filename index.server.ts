import type { PluginServerContext } from "@getpaseo/plugin/server";
import { paletteUpdates, type Palette } from "./shared/palette";
import { palettePath, readPalette } from "./server/read-palette";

const POLL_INTERVAL_MS = 1000;

export default function contribute(server: PluginServerContext) {
  const path = palettePath();
  const subscribers = new Set<(palette: Palette) => Promise<void>>();
  let current: Palette | undefined;
  let currentKey: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  async function poll() {
    const palette = await readPalette(path);
    if (stopped) return;

    if (palette) {
      const key = JSON.stringify(palette);
      if (key !== currentKey) {
        current = palette;
        currentKey = key;
        await Promise.allSettled(Array.from(subscribers, (push) => push(palette)));
      }
    }

    if (!stopped) timer = setTimeout(() => void poll(), POLL_INTERVAL_MS);
  }

  server.handle(paletteUpdates, (_input, { push, signal }) => {
    if (signal.aborted) return;

    subscribers.add(push);
    signal.addEventListener("abort", () => subscribers.delete(push), { once: true });
    if (current) void push(current).catch(() => undefined);
  });

  void poll();

  return () => {
    stopped = true;
    clearTimeout(timer);
    subscribers.clear();
  };
}
