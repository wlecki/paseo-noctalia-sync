import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { paletteSchema, type Palette } from "../shared/palette.ts";

const MAX_PALETTE_BYTES = 4096;

export function palettePath(): string {
  const xdgStateHome = process.env.XDG_STATE_HOME;
  const stateHome = xdgStateHome && isAbsolute(xdgStateHome)
    ? xdgStateHome
    : join(homedir(), ".local", "state");

  return join(stateHome, "noctalia-paseo", "palette.json");
}

export async function readPalette(path: string): Promise<Palette | undefined> {
  try {
    const file = await open(path, constants.O_RDONLY | constants.O_NONBLOCK);
    try {
      if (!(await file.stat()).isFile()) return;

      const buffer = Buffer.alloc(MAX_PALETTE_BYTES + 1);
      const { bytesRead } = await file.read(buffer);
      if (bytesRead > MAX_PALETTE_BYTES) return;

      const result = paletteSchema.safeParse(JSON.parse(buffer.toString("utf8", 0, bytesRead)));
      return result.success ? result.data : undefined;
    } finally {
      await file.close();
    }
  } catch {
    return undefined;
  }
}
