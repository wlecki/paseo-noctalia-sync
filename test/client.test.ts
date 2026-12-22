import assert from "node:assert/strict";
import { test } from "node:test";
import type { PluginThemeContribution } from "@getpaseo/plugin";
import type { PluginClientContext } from "@getpaseo/plugin/client";
import { fallbackPalette } from "../client/fallback-palette.ts";
import contribute from "../index.client.ts";
import { paletteUpdates, type Palette } from "../shared/palette.ts";
import { dark, light } from "./palettes.ts";

function start(onRemove?: () => void, ready = Promise.resolve()) {
  const themes: PluginThemeContribution[] = [];
  let active: PluginThemeContribution | undefined;
  let stopped = false;
  let emit!: (palette: Palette) => void;

  const dispose = contribute({
    addTheme(theme: PluginThemeContribution) {
      assert.equal(active, undefined, "duplicate theme ID");
      assert.equal(theme.id, "noctalia");
      themes.push(theme);
      active = theme;
      return () => {
        if (active !== theme) return;
        active = undefined;
        onRemove?.();
      };
    },
    subscribe(contract: unknown, _input: unknown, listener: typeof emit) {
      assert.equal(contract, paletteUpdates);
      emit = listener;
      const stop = () => {
        stopped = true;
      };
      return Object.assign(stop, { ready, release: async () => stop() });
    },
  } as PluginClientContext);

  return { emit, dispose, themes, active: () => active, stopped: () => stopped };
}

test("starts with the fallback and applies only changed palettes in order", () => {
  const client = start();
  client.emit(structuredClone(fallbackPalette));
  client.emit(light);
  client.emit(structuredClone(light));
  client.emit(dark);
  assert.deepEqual(
    client.themes.map((theme) => theme.appearance),
    ["dark", "light", "dark"],
  );
  for (const [i, palette] of [fallbackPalette, light, dark].entries()) {
    const { foregroundExtraMuted, ...colors } = client.themes[i].colors;
    assert.deepEqual(colors, palette.colors);
    assert.equal(foregroundExtraMuted, palette.appearance === "light" ? "#5d6269" : "#7a8189");
  }
  assert.equal(client.active(), client.themes[2]);
  client.dispose();
  client.emit(light);
  assert.equal(client.stopped(), true);
  assert.equal(client.active(), undefined);
  assert.equal(client.themes.length, 3);
});

test("keeps muted text when fading would lose contrast on selected rows", () => {
  const client = start();
  for (const surface of ["sidebarSelected", "surface3"]) {
    client.emit({ ...light, colors: { ...light.colors, [surface]: "#ababab" } });
    assert.equal(
      client.active()?.colors.foregroundExtraMuted,
      light.colors.mutedForeground,
      surface,
    );
  }
  client.dispose();
});

test("disposal from a removal notification prevents the replacement", () => {
  const client = start(() => client.dispose());
  client.emit(light);
  assert.equal(client.stopped(), true);
  assert.equal(client.active(), undefined);
  assert.equal(client.themes.length, 1);
});

test("disposal before subscription acknowledgment handles the rejected ready promise", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  let reject!: (error: Error) => void;
  const ready = new Promise<void>((_, fail) => {
    reject = fail;
  });
  const client = start(undefined, ready);
  client.dispose();
  reject(new Error("Subscription released"));
  await Promise.resolve();
  assert.equal(warn.mock.callCount(), 0);
  assert.equal(client.active(), undefined);
});

test("warns on subscription failure and keeps the fallback registered", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const error = new Error("Subscription refused");
  const client = start(undefined, Promise.reject(error));
  await Promise.resolve();
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(warn.mock.calls[0].arguments[1], error);
  assert.equal(client.active(), client.themes[0]);
  client.dispose();
});
