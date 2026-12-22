import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { setImmediate } from "node:timers/promises";
import type { PluginServerContext } from "@getpaseo/plugin/server";
import contribute from "../index.server.ts";
import { paletteUpdates, type Palette } from "../shared/palette.ts";
import { dark, light } from "./palettes.ts";

type Push = (palette: Palette) => Promise<void>;
type Handler = (input: {}, context: { push: Push; signal: AbortSignal }) => void;

function start(t: TestContext, read: () => Promise<Palette | undefined>) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let handle: Handler;
  const reads = t.mock.fn(read);
  const dispose = contribute(
    {
      handle(contract: unknown, handler: Handler) {
        assert.equal(contract, paletteUpdates);
        handle = handler;
      },
    } as PluginServerContext,
    reads,
  );
  t.after(dispose);

  function subscribe(signal = new AbortController().signal, push?: Push) {
    const received: Palette[] = [];
    const collect: Push = async (palette) => {
      received.push(palette);
    };
    handle({}, { signal, push: push ?? collect });
    return received;
  }

  async function tick(ms = 1000) {
    t.mock.timers.tick(ms);
    await setImmediate();
  }
  return { dispose, subscribe, tick, count: () => reads.mock.callCount() };
}

test("waits for a valid palette, deduplicates reads and keeps the last good value", async (t) => {
  let file: Palette | undefined;
  const server = start(t, async () => file);
  const first = server.subscribe();
  await server.tick(0);
  assert.deepEqual(first, []);
  file = light;
  await server.tick();
  file = structuredClone(light);
  await server.tick();
  file = undefined;
  await server.tick();
  const late = server.subscribe();
  assert.deepEqual(first, [light]);
  assert.deepEqual(late, [light]);
  file = dark;
  await server.tick();
  assert.deepEqual(first, [light, dark]);
  assert.deepEqual(late, [light, dark]);
});

test("shares one clock, stops when idle and refreshes before replaying on reconnect", async (t) => {
  let file: Palette | undefined = dark;
  const server = start(t, async () => file);
  await server.tick(0);
  assert.deepEqual(server.subscribe(AbortSignal.abort()), []);
  await server.tick(5000);
  assert.equal(server.count(), 1);
  file = undefined;
  const a = new AbortController();
  const b = new AbortController();
  const first = server.subscribe(a.signal);
  const second = server.subscribe(b.signal);
  await server.tick(0);
  assert.deepEqual(first, [dark]);
  a.abort();
  file = light;
  await server.tick();
  assert.equal(server.count(), 3);
  assert.deepEqual(first, [dark]);
  assert.deepEqual(second, [dark, light]);
  b.abort();
  await server.tick(5000);
  assert.equal(server.count(), 3);
  file = dark;
  const third = server.subscribe();
  await server.tick(0);
  assert.deepEqual(third, [dark]);
  server.dispose();
  await server.tick(5000);
  assert.equal(server.count(), 4);
});

test("disposal during a read prevents delivery and rescheduling", async (t) => {
  let finish!: (palette: Palette) => void;
  const server = start(
    t,
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const received = server.subscribe();
  server.dispose();
  finish(light);
  await server.tick(0);
  await server.tick(5000);
  assert.deepEqual(received, []);
  assert.equal(server.count(), 1);
});

test("a slow push never overlaps the next poll and a failed push does not block peers", async (t) => {
  let file = light;
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const server = start(t, async () => file);
  server.subscribe(undefined, () => pending);
  server.subscribe(undefined, async () => {
    throw new Error("disconnected");
  });
  const received = server.subscribe();
  await server.tick(0);
  file = dark;
  await server.tick(5000);
  assert.equal(server.count(), 1);
  finish();
  await server.tick(0);
  await server.tick();
  assert.deepEqual(received, [light, dark]);
});

test("reconnects during a push and stops if disposed during the next one", async (t) => {
  let finish!: () => void;
  const slow = () =>
    new Promise<void>((resolve) => {
      finish = resolve;
    });
  let file = dark;
  const server = start(t, async () => file);
  const first = new AbortController();
  server.subscribe(first.signal, slow);
  await server.tick(0);
  first.abort();
  file = light;
  const received = server.subscribe();
  server.subscribe(undefined, slow);
  finish();
  await server.tick(0);
  assert.deepEqual(received, [light]);
  server.dispose();
  finish();
  await server.tick(0);
  await server.tick(5000);
  assert.equal(server.count(), 2);
});
