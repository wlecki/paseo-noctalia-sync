import type { PluginServerContext } from "@getpaseo/plugin/server";
import { paletteUpdates, type Palette } from "./shared/palette.ts";
import { palettePath, readPalette } from "./server/read-palette.ts";

const POLL_INTERVAL_MS = 1000;

export default function contribute(server: PluginServerContext, read = readPalette) {
  const path = palettePath();
  const subscribers = new Set<(palette: Palette) => Promise<void>>();
  let current: Palette | undefined;
  let sentKey: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let polling = false;
  const lifetime = new AbortController();

  async function poll() {
    polling = true;
    const next = (await read(path)) ?? current;
    if (lifetime.signal.aborted) return;

    current = next;
    if (next && subscribers.size) {
      const key = JSON.stringify(next);
      if (key !== sentKey) {
        sentKey = key;
        await Promise.allSettled(Array.from(subscribers, (push) => push(next)));
      }
    }

    polling = false;
    if (lifetime.signal.aborted || !subscribers.size) return;
    // The last client can leave and another join while a push is pending.
    if (current && !sentKey) void poll();
    else timer = setTimeout(poll, POLL_INTERVAL_MS);
  }

  server.handle(paletteUpdates, (_input, { push, signal }) => {
    if (lifetime.signal.aborted || signal.aborted) return;

    subscribers.add(push);
    signal.addEventListener(
      "abort",
      () => {
        subscribers.delete(push);
        if (!subscribers.size) {
          clearTimeout(timer);
          // Refresh before replaying the cache after an idle period.
          sentKey = undefined;
        }
      },
      { once: true, signal: lifetime.signal },
    );

    if (current && sentKey) void push(current).catch(() => undefined);
    if (subscribers.size === 1 && !polling) void poll();
  });

  void poll();

  return () => {
    lifetime.abort();
    clearTimeout(timer);
    subscribers.clear();
  };
}
