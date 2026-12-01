Choose **Noctalia** in Paseo's **Settings → Appearance** to follow Noctalia's
colors and light or dark mode. If Noctalia takes its colors from your wallpaper,
Paseo follows those colors too.

Live sync needs Noctalia 5.6 and Paseo 0.16 or later. Run Noctalia and the Paseo
daemon under the same Linux account. The README shows how to enable the included
Noctalia template.

Noctalia writes colors and appearance to
`$XDG_STATE_HOME/noctalia-paseo/palette.json`. The plugin reads that file and
sends the palette to connected Paseo clients. It uses a bundled dark palette
until the first valid render and keeps the last valid colors if a later read
fails. It needs no tokens or accounts.
