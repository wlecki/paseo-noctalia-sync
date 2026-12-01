import { defineSubscription } from "@getpaseo/plugin";
import { z } from "zod";

const hexColor = z.string().regex(/^#[0-9a-f]{6}$/i);

export const paletteSchema = z.object({
  appearance: z.enum(["light", "dark"]),
  colors: z.object({
    background: hexColor,
    foreground: hexColor,
    raised: hexColor,
    control: hexColor,
    border: hexColor,
    accent: hexColor,
    mutedForeground: hexColor,
    ring: hexColor,
    sidebar: hexColor,
    sidebarHover: hexColor,
    sidebarSelected: hexColor,
    surface3: hexColor,
    surface4: hexColor,
  }),
});

export type Palette = z.infer<typeof paletteSchema>;

export const paletteUpdates = defineSubscription({
  name: "noctalia.palette",
  input: z.object({}),
  event: paletteSchema,
});
