# Consumer apps

Nine minimal apps that install a fancy-ui package the way someone outside the repo does: from the packed tarball, with `npm install`, with nothing but the setup the package README documents. They test the published artifact, not the monorepo source, and catch what the in-repo examples cannot:

- a dependency the package imports but does not declare,
- a file missing from the `files` allow-list, or a broken `exports` entry,
- a Tailwind utility (`bg-primary`, …) that is not generated in the consumer's own CSS build,
- a component that only works with the docs site's CSS, aliases or framework.

None of them is a workspace member (`pnpm-workspace.yaml` globs `examples/*`, not `examples/consumers/*`), and the repo never installs them.

A tenth consumer, `sv-addon`, has no app of its own: it creates apps with the Svelte CLI and sets them up with the `fancy-ui-sv` add-on (see [The Svelte CLI add-on](#the-svelte-cli-add-on)).

| App           | Package           | Framework                                            |
| ------------- | ----------------- | ---------------------------------------------------- |
| `sveltekit`   | `fancy-ui-svelte` | SvelteKit 2 project shape (`$lib`, `src/app.css`), server-rendered then hydrated |
| `sveltekit3`  | `fancy-ui-svelte` | SvelteKit 3 as `npx sv create` makes it today (`#lib`, `src/routes/layout.css`, no `svelte.config.js`) |
| `svelte-vite` | `fancy-ui-svelte` | Svelte 5 + Vite, no SvelteKit                        |
| `react-vite`  | `fancy-ui-react`  | React 19 + Vite, strict `tsc`, `skipLibCheck: false` |
| `next`        | `fancy-ui-react`  | Next.js App Router, server-rendered then hydrated    |
| `vue-vite`    | `fancy-ui-vue`    | Vue 3 + Vite                                         |
| `nuxt`        | `fancy-ui-vue`    | Nuxt, server-rendered then hydrated                  |
| `nuxt-module` | `fancy-ui-nuxt`   | Nuxt via the module, no imports, `nuxt typecheck`    |
| `astro`       | `fancy-ui-svelte` | Astro static build, Svelte islands, `ClientRouter`   |
| `sv-addon`    | `fancy-ui-sv`     | SvelteKit apps made by `sv create` + `sv add`        |

## Running them

```bash
pnpm consumers                   # all of them, one after the other, then a summary table
pnpm consumers next nuxt         # only these
pnpm consumers --shard 2/3       # every third app starting at the second (what a CI shard runs)
pnpm consumers --shard 2/3 --list   # print that selection, run nothing
scripts/consumers/next.sh        # one app, directly
KEEP_CONSUMER=1 scripts/consumers/next.sh   # keep the scratch copy for debugging
```

`pnpm consumers` (`scripts/consumers/run-all.mjs`) runs every `scripts/consumers/<name>.sh` and exits non-zero if any of them fails. `astro.sh` exits 77 on a Node older than 22.23.4, the floor Astro 7 enforces at launch; locally it is listed as `skip`, but with `CI` set (and for any other script) exit 77 is a failure. The Consumers shards use `check-latest: true` on Node 22 so the runner always has a recent enough 22.x. It builds and packs each package once per run and shares the tarball between the apps that use it. CI runs it as three **Consumers** shards on three runners; `--shard` deals the sorted app list round-robin, so a new `<name>.sh` here joins a shard with nothing to add in `ci.yml`.

Prerequisites: the repo installed (`pnpm install`), Playwright's Chromium (`pnpm exec playwright install chromium`), network access for `npm install`, and `rsync`.

## What each script does

Every `scripts/consumers/<name>.sh` sources `scripts/consumers/_lib.sh` and runs the same steps:

1. **Build and pack the package** (`pnpm package` for Svelte, `pnpm --filter fancy-ui-react|fancy-ui-vue|fancy-ui-nuxt run build` for the others; `nuxt-module` packs both `fancy-ui-vue` and `fancy-ui-nuxt`), then `pnpm pack` into an empty folder. The script checks it holds exactly one tarball, so an old tarball from an earlier run can never be picked up.
2. **Copy the app outside the repo**, into a `mktemp -d` folder under `$TMPDIR`. Inside the repo, a dependency missing from the app's own `node_modules` would silently resolve from the monorepo's `node_modules` (Node and Vite walk up parent folders), and the tarball's declared dependencies would go untested. The script refuses to run if the scratch folder ends up inside the repo. Build output, tests and the Playwright config are not copied.
3. **Install the tarball** by rewriting the copy's dependency to `file:<tarball>`, then `npm install` and check the package landed in the copy's `node_modules`. The `file:.tarball/<package>.tgz` value committed in each `package.json` is a placeholder; the repo copy is never modified.
4. **Build** with the app's own `npm run build`.
5. **Run the Playwright smoke**: the runner, the config and the specs stay in the repo (`@playwright/test` is not a dependency of any app), and the server runs from the scratch copy on a free port (`CONSUMER_APP_DIR`, `CONSUMER_PORT`, see `playwright.shared.ts`). Chromium runs with software GL so the WebGL effect can start headless.

The scratch folder is deleted on exit, pass or fail, unless `KEEP_CONSUMER=1` is set; its path is printed either way.

## What the smoke proves

Each app mounts `Button`, `Input`, `Select`, `Dialog`, `RainbowButton`, `BorderBeam` and a contained `FluidCursor`, with its CSS limited to what the package README documents:

```css
@import "tailwindcss";
@import "fancy-ui-<svelte|react|vue>/tailwind.css";
```

plus `fancy-ui-react/styles.css` (imported from the entry) or `fancy-ui-vue/styles.css` for the React and Vue apps. The shared assertions live in `smoke-helpers.ts`:

- **No errors**: no console error and no uncaught exception for the whole run, the WebGL effect included.
- **Interactive**: clicking `RainbowButton` runs the consumer's own handler, observed in the DOM. The three server-rendered apps (`sveltekit`, `next`, `nuxt`) set `data-hydrated="true"` from their mount hook and the smoke waits for it before clicking, so a click cannot land on server markup that is not interactive yet.
- **Tailwind output**: a `Button`'s computed background equals what `var(--primary)` resolves to, and neither is transparent, so `bg-primary` and the tokens exist in the consumer's build.
- **BorderBeam**: the `.border-beam` root renders its `.bb-head` element, the component's stylesheet applies to it (`position: absolute`), it runs a CSS animation with a non-zero duration, and the root carries `--border-beam-duration`. Counting child elements alone would pass with the stylesheet missing.
- **GPU effect**: `FluidCursor`'s canvas refuses a `2d` context, which happens only when WebGL or WebGPU already owns it. The canvas element is always rendered, so its presence alone proves nothing.
- **Dialog**: opens from a focused trigger with Enter and closes with Escape.

`react-vite` also type-checks the app with strict `tsc` and `skipLibCheck: false`, so every declaration file the package publishes is compiled.

`nuxt-module` is the `nuxt` app with the module instead of imports: `modules: ["fancy-ui-nuxt"]`, `<FancyButton>`, `<FancyDialog>`… with no `import`, and only the two Tailwind lines in its CSS (the module adds `fancy-ui-vue/styles.css`). It runs `nuxt typecheck` (vue-tsc) before building, checks the packed `fancy-ui-nuxt` manifest carries no `workspace:` range, and the smoke adds that every `Fancy*` tag rendered as a component on the server.

### Negative control

The `bg-primary` assertion has been checked against a broken setup, once, by hand (not committed, since it is meant to fail):

```bash
KEEP_CONSUMER=1 scripts/consumers/next.sh       # passes, prints the scratch path
cd <scratch>/app
# remove `@import "fancy-ui-react/tailwind.css";` from app/globals.css
npm run build                                    # the build still succeeds
cd <repo>
CONSUMER_APP_DIR=<scratch>/app CONSUMER_PORT=4391 \
  pnpm exec playwright test -c examples/consumers/next/playwright.config.ts
```

The smoke then fails in `expectPrimaryBackground`: `var(--primary)` resolves to `rgba(0, 0, 0, 0)` because the token is never defined. A build that drops the package's Tailwind entry is caught even though it compiles.

## Svelte apps: what they add

`sveltekit`, `sveltekit3` and `svelte-vite` run the shared assertions above plus the ones in `svelte-helpers.ts`:

- **Dark theme**: a toggle adds `.dark` to a wrapper element (no OS preference involved) and a `Button`'s background must follow the flipped `--primary`, then return when the class is removed.
- **Events**: the consumer's `onclick` on `Button` and `onOpenChange` on `Dialog` run, with the `true` then `false` the component reports when opened with Enter and closed with Escape.
- **Install snippets**: the stylesheet, first-component and usage snippets from `src/lib/docs/install-snippets.ts` live in each app (`src/app.css`, or `src/routes/layout.css` in `sveltekit3`; `src/snippets/`) and render in the page. The types snippet (`src/snippets/types.ts`) renders nothing, so the `sveltekit` and `sveltekit3` apps type-check it with strict `svelte-check` before building: a removed `BorderBeamProps` export or a wrong prop name fails the run. `src/lib/docs/consumer-snippets.test.ts` fails when they drift from the docs.
- **SvelteKit 3** (`sveltekit3` only): the app keeps the current scaffold shape (`package.json` `imports` for `#lib`, the root layout importing `./layout.css`, the SvelteKit options passed to the Vite plugin), so a setup step that only works on the older shape fails here. Dark mode is checked with `.dark` on `<html>`. A `.dark` class on a wrapper below `<html>` does not flip the tokens in this app's production build (Vite 8 minifies CSS with lightningcss, which lowers `light-dark()` to variables resolved at `:root`); that test is marked as an expected failure (`test.fail`), so it turns red once the tokens follow again.
- **Cameleon** (`svelte-vite` only): `FancyProvider` from `fancy-ui-svelte/cameleon` with a skin builds and mounts in a plain Vite app, so a build failure is a defect, not a known gap.

## Astro: what it adds

`astro` builds a static site with `astro build` and serves it with `astro preview` (`--ignore-lock` keeps the server in the foreground; Astro 7 otherwise detaches it when it detects a coding agent). The app is also the playground for the Astro section of the Installation page: `src/styles/global.css`, `astro.config.mjs`, `src/components/Hero.astro` and `src/islands/Counter.svelte` carry that page's snippets verbatim (`src/lib/docs/consumer-snippets.test.ts`). The smoke checks:

- **Static by default**: a page whose components have no `client:*` directive downloads no script at all, and BorderBeam, Meteors and Marquee still animate from CSS.
- **Islands**: `client:load` islands hydrate (the `astro-island` loses its `ssr` attribute), a `client:visible` one below the fold waits until scrolled to, the default slot reaches the island as `children` and a named slot as a snippet of the same name, and handlers, a Dialog `trigger` snippet and `onOpenChange` written in the island wrapper run.
- **No library-wide chunk**: every island loads its own wrapper module, never the package root, the page's scripts stay under 250 KB, and none contains three.js or GSAP.
- **Island cost**: the build is measured from disk against the figures on the Installation page (`ASTRO_ISLAND_COST` in `src/lib/docs/astro-snippets.ts`, within 15 %): a page with one `RainbowButton` island through a local wrapper, and, in a second build (`dist-barrel`, adding `variants/barrel.astro`), the same button hydrated from the package root, which must weigh over 1 MB with three.js and GSAP and also inflate the wrapper page of that build.
- **Multiple instances**: two counters keep separate state, two FluidCursor islands own a WebGL canvas each, and the canvas follows a 1280 → 390 → 1280 px resize.
- **Reduced motion**: BorderBeam and Meteors stop animating, and FluidCursor hydrates without binding a GPU context.
- **ClientRouter**: three A → B → A round trips mount and destroy each island once per visit, leave one live WebGL context, keep the `requestAnimationFrame` rate flat, and a `transition:persist` island is mounted once and keeps its state.

## The Svelte CLI add-on

`scripts/consumers/sv-addon.sh` tests `sv-addon/` (the `fancy-ui-sv` package) with the real CLI, outside the repo. `examples/consumers/sv-addon/` holds only its Playwright config and spec: the apps are generated.

1. Packs `fancy-ui-svelte` (shared with the other Svelte consumers) and the add-on, unpacks the add-on (`sv add file:` takes a folder) next to a private `npm install sv@<version>`, the version pinned in `sv-addon/package.json`. The repo's own `sv` is never used: sv links a `file:` add-on into its own `node_modules`, which would be the pnpm store.
2. Creates two SvelteKit apps with `sv create --template minimal --types ts`, each in a fresh git repository, and runs `sv add file:<add-on>="demo:yes"` with stdin closed, every option given and an explicit `--cwd`:
   - `notw`, created with `--no-add-ons`: no Tailwind, so sv runs its official `tailwindcss` add-on first (passed `tailwindcss="plugins:none"` only to avoid its prompt);
   - `tw`, created with `--add prettier tailwindcss`: the stylesheet is rewritten by hand first (comment, double quotes, a `@custom-variant dark`) and must come out as that file plus one line; this `sv add` installs with npm, so sv formats the result with the project's prettier.
3. Commits, runs the same `sv add` again and fails unless `git status --porcelain` is empty and a hash of every file is unchanged.
4. Then points `fancy-ui-svelte` at the local tarball (`consumer_install`: the add-on declares the registry range, the test wants the local build), runs `npm run check` (svelte-check), `npm run build`, and the smoke on `/demo/fancy-ui`: the server HTML holds the components, a click reaches the page's handler once hydrated, `bg-primary` and the tokens resolve, `BorderBeam` animates, the demo menu links the route, and the console stays clean.

The registry path (`npx sv add fancy-ui-sv`, which downloads from npm and checks sv's block list) can only be tested once the package is published.

## Adding a consumer

1. Create `examples/consumers/<name>/` with its own `package.json` (the package dependency set to `file:.tarball/<package>.tgz`), the documented CSS setup, a `tests/smoke.spec.ts` built on `smoke-helpers.ts`, and a `playwright.config.ts` built on `playwright.shared.ts`.
2. Add `scripts/consumers/<name>.sh` following an existing one. `run-all.mjs` picks up every `.sh` in that folder whose name does not start with `_`.
