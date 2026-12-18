#!/usr/bin/env bash
# fancy-ui-svelte in a SvelteKit 3 app shaped like the current `npx sv create`
# output (`#lib` from package.json `imports`, no `$lib`, the stylesheet in
# src/routes/layout.css), set up by the README steps and installed from the
# packed tarball in a copy outside the repo. The `sveltekit` consumer keeps the
# SvelteKit 2 shape (`$lib`, src/app.css). See examples/consumers/README.md.
source "$(dirname "${BASH_SOURCE[0]}")/_lib.sh"

consumer_init sveltekit3
consumer_pack fancy-ui-svelte . pnpm package
consumer_copy
consumer_install fancy-ui-svelte
(cd "$APP" && npm run check)
(cd "$APP" && npm run build)
consumer_smoke
