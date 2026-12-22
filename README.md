# Noctalia Sync for Paseo

Paseo follows Noctalia's colors and light or dark mode. If Noctalia takes its
colors from your wallpaper, Paseo follows those colors too.

## Setup

Use Noctalia 5.6 and Paseo 0.16 or later. Run Noctalia and the Paseo daemon as the
same user on the same Linux machine, with the same `XDG_STATE_HOME`.

1. Clone or extract this repository and install the plugin from its directory.

   ```sh
   paseo plugin install /absolute/path/to/noctalia-sync
   ```

   If you installed the plugin from the registry, skip the command. Use this
   repository to get the Noctalia files for the next step.

2. From the repository directory, copy the template and its config.

   ```sh
   noctalia_config="${XDG_CONFIG_HOME:-$HOME/.config}/noctalia"
   mkdir -p "$noctalia_config/templates"
   cp noctalia/palette.json.template "$noctalia_config/templates/paseo-palette.json"
   cp noctalia/paseo.toml "$noctalia_config/paseo.toml"
   ```

3. Reapply or change your theme in Noctalia. In Paseo, choose **Noctalia** under
   **Settings → Appearance**.

If you already use the older local setup, copy the new template and replace
your existing `[theme.templates.user.paseo]` block with the contents of
[`noctalia/paseo.toml`](noctalia/paseo.toml). Keep one Paseo template block.
This replaces the old hook that rewrote plugin code and reloaded Paseo.

## How it works

The Noctalia template writes the current appearance and colors to
`${XDG_STATE_HOME:-$HOME/.local/state}/noctalia-paseo/palette.json`. The Paseo
daemon reads the file at startup and when the first client connects. It checks
for changes every second while clients are connected. Paseo updates
the theme as soon as it reads new colors.

Paseo uses the bundled dark palette until the first valid render. While the
plugin is running, it keeps the last valid colors if a later read fails.
If the fallback colors stay in place, check that Noctalia wrote the file and
that the daemon uses the same state directory.

## Development

Use Node.js 24 or later to run the TypeScript tests.

```sh
npm ci
npm run typecheck
npm test
```
