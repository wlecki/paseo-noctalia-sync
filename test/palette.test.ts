import assert from "node:assert/strict";
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { palettePath, readPalette } from "../server/read-palette.ts";
import { paletteSchema, paletteUpdates } from "../shared/palette.ts";
import { dark, light } from "./palettes.ts";

async function tempDir(t: TestContext) {
  const dir = await mkdtemp(join(tmpdir(), "noctalia-theme-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test("only uses absolute XDG state directories", async (t) => {
  const dir = await tempDir(t);
  const old = process.env.XDG_STATE_HOME;
  t.after(() => {
    if (old === undefined) delete process.env.XDG_STATE_HOME;
    else process.env.XDG_STATE_HOME = old;
  });
  process.env.XDG_STATE_HOME = dir;
  assert.equal(palettePath(), join(dir, "noctalia-paseo", "palette.json"));
  process.env.XDG_STATE_HOME = "relative";
  assert.equal(palettePath(), join(homedir(), ".local", "state", "noctalia-paseo", "palette.json"));
});

test("the subscription accepts complete six-digit palettes and strips unknown keys", () => {
  assert.equal(paletteUpdates.event, paletteSchema);
  assert.deepEqual(paletteSchema.parse({ ...light, colors: { ...light.colors, extra: 1 } }), light);
  assert.equal(paletteSchema.safeParse({ ...dark, appearance: "auto" }).success, false);
  for (const accent of [undefined, null, 123, "#abc", "#abcdef00", "#12345g", "red"]) {
    assert.equal(
      paletteSchema.safeParse({ ...dark, colors: { ...dark.colors, accent } }).success,
      false,
    );
  }
});

test("ignores missing, unreadable and partial files and recovers after a complete write", async (t) => {
  const dir = await tempDir(t);
  const path = join(dir, "palette.json");
  assert.equal(await readPalette(path), undefined);
  assert.equal(await readPalette(dir), undefined);
  await writeFile(path, JSON.stringify(dark));
  assert.deepEqual(await readPalette(path), dark);
  if (process.getuid?.() === 0 || process.platform === "win32") {
    // These users can still read a file with mode 000. Force an open error instead.
    assert.equal(await readPalette(join(path, "child")), undefined);
  } else {
    await chmod(path, 0);
    assert.equal(await readPalette(path), undefined);
    await chmod(path, 0o600);
  }
  for (const invalid of [
    "",
    "not json",
    '{"appearance":"dark"}',
    JSON.stringify(light).slice(0, -1),
    JSON.stringify({ ...light, colors: { ...light.colors, foreground: "#xyz" } }),
  ]) {
    await writeFile(path, invalid);
    assert.equal(await readPalette(path), undefined);
  }
  await writeFile(path, JSON.stringify(light));
  assert.deepEqual(await readPalette(path), light);
});

test("rejects files over 4096 bytes even when the first 4096 form valid JSON", async (t) => {
  const path = join(await tempDir(t), "palette.json");
  const limit = JSON.stringify(dark).padEnd(4096);
  await writeFile(path, limit);
  assert.deepEqual(await readPalette(path), dark);
  await writeFile(path, limit + " ");
  assert.equal(await readPalette(path), undefined);
});
