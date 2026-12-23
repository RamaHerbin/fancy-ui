<p align="center">
  <img src="https://raw.githubusercontent.com/RamaHerbin/fancy-ui/main/.github/logo.png" alt="FancyUI" width="88" height="88" />
</p>

# fancy-ui-react

Animated UI components for **React 18 and 19**, styled with Tailwind CSS v4 &mdash; the React edition of [fancy-ui](https://github.com/RamaHerbin/fancy-ui#readme), ported component for component from the Svelte 5 reference and kept at parity by CI.

[![npm fancy-ui-react](https://img.shields.io/npm/v/fancy-ui-react?label=fancy-ui-react&color=149ECA)](https://www.npmjs.com/package/fancy-ui-react)
![React](https://img.shields.io/badge/React-18_%7C_19-149ECA?logo=react&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Components](https://img.shields.io/badge/Components-181-8B5CF6)
![MIT License](https://img.shields.io/badge/License-MIT-green)

<p align="center">
  <a href="https://www.anthropic.com/claude-code">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/RamaHerbin/fancy-ui/main/.github/claude-for-open-source-program-dark.svg">
      <img src="https://raw.githubusercontent.com/RamaHerbin/fancy-ui/main/.github/claude-for-open-source-program.svg" alt="Claude for Open Source Program" width="280">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://fancy-ui.rama.app">
    <img src="https://raw.githubusercontent.com/RamaHerbin/fancy-ui/main/.github/fancyui-reel.webp" alt="fancy-ui in motion: an HDR fluid cursor painting over the title, fireworks launched from a gradient button, a datamosh page transition, a before/after slider split by a blade of light and a rainbow-beam button" width="800" />
  </a>
</p>

<p align="center">
  <a href="https://fancy-ui.rama.app"><strong>Live Demo &amp; Docs</strong></a>
  &nbsp;·&nbsp;
  <a href="https://fancy-ui.rama.app/docs/components">Browse components</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/RamaHerbin/fancy-ui#readme">Svelte package</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/RamaHerbin/fancy-ui/tree/main/vue#readme">Vue package</a>
</p>

## Features

- **181 components** &mdash; core primitives (forms, navigation, overlays) alongside buttons, text animations, backgrounds, cursors, AI/chat building blocks and a micro-interactions collection
- **Motion that feels physical** &mdash; beams of light, liquid-metal and neon borders, a physical flip card, a before/after slider with a motion trail, a datamosh page transition; springs and WebGL where they earn their keep
- **Idiomatic React** &mdash; function components and hooks, `forwardRef` wherever the Svelte source exposes a `ref`, `className` instead of `class`, snippets as `ReactNode` or render props; every other prop keeps its Svelte name
- **Server Components ready** &mdash; components ship as client modules, so a Server Component imports the barrel and crosses the boundary without a wrapper; `cn` and the constant tables stay callable on the server
- **Same components, three frameworks** &mdash; All 181 components of `fancy-ui-svelte` are ported, under the same names and with the same visual contract; the [Svelte package](https://github.com/RamaHerbin/fancy-ui#readme) is the reference, [`fancy-ui-vue`](https://github.com/RamaHerbin/fancy-ui/tree/main/vue#readme) the Vue edition, and parity is checked in CI
- **Tailwind CSS v4** &mdash; one CSS import, semantic colour tokens, light and dark themes that follow the OS or a `.dark` class
- **Accessible and SSR-safe** &mdash; keyboard support where it applies, `prefers-reduced-motion` respected, a `seed` prop wherever the source randomises in render so server and client agree, canvas and WebGL work deferred to mount
- **Opt-in sound** &mdash; eleven synthesised interface cues, a `SoundToggle` switch and the `useSound` / `useSoundFeedback` hooks; silent until the user turns it on
- **Own the code if you prefer** &mdash; every component is also a registry item served by the docs site, installable by URL with the ecosystem CLI (see [Copy the source](#copy-the-source-into-your-project))
- **AI-ready docs** &mdash; `llms.txt` with a React section, a Markdown page per component and a JSON registry, so coding agents use the library correctly
- **Tested** &mdash; unit tests with Vitest and Testing Library, a React 18 floor job and an App Router consumer app built in CI

## Quick Start

**Install via npm:**

```bash
npm install fancy-ui-react
```

Peer dependencies: `react` / `react-dom` 18 or 19, `tailwindcss` 4. TypeScript is an optional peer at 5.0 or later.

Add the Tailwind integration to your app's CSS (e.g. `app.css`):

```css
@import "tailwindcss";
@import "fancy-ui-react/tailwind.css";
```

This single import tells Tailwind v4 to scan the library's components so all utility classes are generated automatically, and declares the colour tokens the components use. No manual `@source` path needed.

Then import the stylesheet once and any component:

```tsx
import "fancy-ui-react/styles.css";
import { RainbowButton, BorderBeam } from "fancy-ui-react";

export function Hero() {
	return (
		<div className="relative overflow-hidden rounded-xl border p-8">
			<RainbowButton>Get started</RainbowButton>
			<BorderBeam />
		</div>
	);
}
```

Props keep their Svelte names; `class` becomes `className` and snippets become `ReactNode` (render functions when the snippet takes arguments). Every deliberate difference is listed under [Divergences](#divergences-from-the-svelte-api).

Importing one component from the package root costs the same as importing its own file: the rest tree-shakes away, so there are no per-component subpaths. The four entry points are listed under [Package shape](#package-shape).

**Or copy the source into your project:** see [Copy the source](#copy-the-source-into-your-project) below.

**Or clone the full demo locally:**

```bash
git clone https://github.com/RamaHerbin/fancy-ui.git
cd fancy-ui
pnpm install
pnpm --filter fancy-ui-react build
pnpm --filter fancy-ui-react-demo dev   # http://localhost:3200
```

## Copy the source into your project

The npm package stays the canonical way to use these components. If you would rather own the code, every component is also published as a registry item by the docs site, and the ecosystem CLI installs it by URL:

```bash
npx shadcn@latest add https://fancy-ui.rama.app/r/rainbow-button.json
```

The registry is also listed in the CLI's public directory as `@fancy-ui`, so the short form installs the same item with no configuration (the CLI records the namespace in your `components.json`):

```bash
npx shadcn@latest add @fancy-ui/rainbow-button
```

The index of all items is at <https://fancy-ui.rama.app/r/registry.json>. The CLI writes the component folder and the shared modules it needs under a `fancy/` folder inside your project's `ui` alias (`components/ui` by default), keeping the package's own tree one level deeper so the relative imports stay untouched:

```
components/ui/fancy/utils.ts
components/ui/fancy/internals/…
components/ui/fancy/sound/…
components/ui/fancy/components/<slug>/…
```

Six shared items are pulled in automatically as needed: `utils`, `internals`, `internals-dom`, `internals-motion`, `internals-markdown` and `sound`. Import from the copied folder:

```tsx
import { RainbowButton } from "@/components/ui/fancy/components/rainbow-button";
```

Each component imports its own CSS, so the `fancy-ui-react` imports from [Quick Start](#quick-start) are not needed; the components still expect the semantic colour tokens listed under [Setup](#setup), which a project set up by the same CLI already defines. Dark mode: the components' `light-dark()` colours follow `color-scheme`, which that setup does not declare, so add `:root { color-scheme: light dark } .dark { color-scheme: dark }` to your CSS for them to switch with the `dark` class.

## Setup

### Tailwind and colour tokens

```css
/* app.css */
@import "tailwindcss";
@import "fancy-ui-react/tailwind.css"; /* lets Tailwind scan the shipped sources */
```

```tsx
import "fancy-ui-react/styles.css"; // keyframes + component-scoped CSS
```

Those two imports are the whole setup. `tailwind.css` also declares every semantic colour the components spend, the standard 18-token set that most themed projects already define: `background`, `foreground`, `card`, `card-foreground`, `popover`, `popover-foreground`, `primary`, `primary-foreground`, `secondary`, `secondary-foreground`, `muted`, `muted-foreground`, `accent`, `accent-foreground`, `destructive`, `border`, `input`, `ring`. None of them exist in Tailwind's default palette, and Tailwind v4 emits no rule at all for an undeclared colour name, so without them `bg-primary` and friends compile to nothing. They are wired with `@theme inline`, so the utilities resolve the variables at use time: an app that already defines that token set keeps its own colours automatically. The defaults ship in `@layer base`, which an unlayered `:root` in your app overrides whatever the import order.

### Dark mode

Out of the box the package follows the operating-system preference: `dark:` utilities and the components' `light-dark()` colours both switch with `prefers-color-scheme`, so an app that never touches dark mode already looks right on a dark desktop. To control it yourself, put `dark` or `light` on `<html>` (or on any ancestor of the subtree you want to force) and both halves follow the class instead:

```html
<html class="dark"></html>
```

`tailwind.css` is what makes that work, in three parts: it declares the `.dark` token block, it declares a `dark` variant that matches a `.dark` ancestor OR the media query (unless a `.light` ancestor opts out), and it sets `color-scheme: light dark` on `:root` with `.dark` / `.light` overrides so the components' `light-dark()` colours &mdash; and the browser's own form controls, scrollbars and caret &mdash; resolve the same way. An app that declares its own `@custom-variant dark` after the import keeps its own definition.

### Server Components

Components and hooks are client modules. Import them from a Server Component file and they cross the boundary as client references, which is exactly what you want: no `"use client"` wrapper of your own, and no `useState` running on the server. The `examples/next-app` App Router example in this repo is a Server Component that imports the whole barrel, and it is part of CI.

What a Server Component can **call and read** directly, because these modules ship without the boundary:

| Export                                                                                                                       | From                                           |
| ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `cn`                                                                                                                         | the class-merge helper (clsx + tailwind-merge) |
| `SOUND_CUES`, `SOUND_LIMITS`, `SOUND_MIN_INTERVAL_MS`, `SOUND_STORAGE_KEY`, `SOUND_THEME_NAMES`, `DEFAULT_SOUND_PREFERENCES` | the sound constant tables                      |
| `SOUND_THEMES`, `FANCY_SOUND_THEME`, `getSoundTheme`, `validateSoundTheme`                                                   | the shipped sound themes and their validators  |
| `BOOK_COLOR_MAP`, `BOOK_SIZE_MAP`, `BOOK_RADIUS_MAP`, `BOOK_SHADOW_SIZE_MAP`                                                 | the `Book` lookup tables                       |

Everything else &mdash; every component, every hook, the `sound` controller, `toast` and `dismissToast`, the cameleon skins &mdash; is a client module. Calling one from the server throws "Attempted to call … from the server", which is the right answer: the sound controller and the toast store are browser singletons, and a skin has to arrive at `<FancyProvider>` as a client reference or React refuses to serialize its recipe functions.

### Package shape

Three things about the package's shape, because each of them is a decision rather than an oversight:

- **ESM only.** There is no `require` condition and no CJS build. A TypeScript project on `moduleResolution: node16` that emits CommonJS gets TS1479 on the bare import; the fix is on that side (`"module": "esnext"`, or a dynamic `import()`), not here.
- **Four entry points, no deep imports.** `fancy-ui-react`, `fancy-ui-react/cameleon`, `fancy-ui-react/styles.css` and `fancy-ui-react/tailwind.css`, plus `fancy-ui-react/package.json` for tooling that resolves a manifest by specifier. Everything else is blocked by the exports map on purpose: the build keeps one module per source file, so importing one component from the package root tree-shakes the rest away, and the alternative would freeze `dist/`'s internal folder layout as public API.
- **0.x, so minors can break.** Until 1.0 a minor version may change a component's API; patches never do. Every deliberate difference from the Svelte package is listed under [Divergences](#divergences-from-the-svelte-api).

### Compatibility

- **React 18 and 19.** Both are in the peer range and both are in CI: one job runs the suite on 19, another packs the tarball, installs it next to `@types/react@18`, compiles every emitted declaration with `skipLibCheck` off, and runs the hydration sweep and the `internals` / `sound` suites against React 18.
- **TypeScript 5.0+, `@types/react` 18.3+.** Below either, the package's own declarations fail to parse or resolve and everything from it reads as `any`. The type barrel uses `export type *`, which is 5.0 syntax and is emitted verbatim into `dist/index.d.ts`.
- **Tailwind CSS 4.** `tailwind.css` uses v4 at-rules (`@source`, `@theme inline`, `@custom-variant`) and has no v3 equivalent.
- **The cameleon subpath is barrel-only.** `fancy-ui-react/cameleon` ships the skin engine, the primitives and the five skins. There is no `./cameleon/*` wildcard for a single skin, and the retro-OS component kit that the Svelte package publishes as `fancy-ui-svelte/cameleon/retro-kit` has no React counterpart.

## Using with AI agents (Claude Code, Cursor, Copilot)

The docs site serves documentation built for coding agents, following the [llms.txt](https://llmstxt.org) convention:

- [fancy-ui.rama.app/llms.txt](https://fancy-ui.rama.app/llms.txt) &mdash; setup guide, usage rules, a React section and an index of every component
- [fancy-ui.rama.app/llms-full.txt](https://fancy-ui.rama.app/llms-full.txt) &mdash; full reference: import, props and a working example per component
- `https://fancy-ui.rama.app/docs/components/react/<slug>.md` &mdash; one component as Markdown, written for React: the names the React port takes, its props and its React example when there is one (e.g. [react/compare.md](https://fancy-ui.rama.app/docs/components/react/compare.md)); each docs page also has a **Copy as Markdown** button
- [fancy-ui.rama.app/registry.json](https://fancy-ui.rama.app/registry.json) &mdash; every component as JSON: for each framework (Svelte, React, Vue) the import names, Markdown page, copy-source item and availability, plus props, snippets and links
- [fancy-ui.rama.app/r/registry.json](https://fancy-ui.rama.app/r/registry.json) &mdash; the copy-source registry index: an agent that should give the project its own copy installs an item with `npx shadcn@latest add @fancy-ui/<name>` (see [Copy the source](#copy-the-source-into-your-project))

To make your coding agent use fancy-ui correctly, add this to your project's `CLAUDE.md`, `AGENTS.md`, or `.cursorrules`:

```markdown
## UI components

Use fancy-ui-react (React 18/19 + Tailwind CSS v4) for animated UI components.
Setup and rules: https://fancy-ui.rama.app/llms.txt (see the React section)
One component (props + examples): https://fancy-ui.rama.app/docs/components/<slug>.md
Key rules: import "fancy-ui-react/styles.css" once; `class` is `className`;
overlay/effect components (BorderBeam, GlowBorder, backgrounds, ...) need a
parent with `relative overflow-hidden`; cursor effects (FluidCursor,
SmoothCursor) mount once in the root layout.
```

## Development

Workspace member of the repo's pnpm workspace &mdash; one `pnpm install` at the repo root covers it.

```bash
pnpm install                              # at the repo root
pnpm --filter fancy-ui-react test         # vitest + testing-library
pnpm --filter fancy-ui-react check        # tsc --noEmit
pnpm --filter fancy-ui-react check:matrix # migration matrix held to the Svelte reference
pnpm --filter fancy-ui-react build        # vite lib build + d.ts via tsc, then the dist gates
pnpm --filter fancy-ui-react-demo dev     # the demo site (examples/react-demo) on http://localhost:3200
pnpm check:props                          # at the repo root: every Svelte prop has a React and a Vue counterpart (CI gate)
pnpm check:cores                          # at the repo root: shared framework-free engines are byte-identical in the three packages (CI gate)
```

Two consumer apps live under `examples/`: `next-app`, the App Router census that CI builds as the SSR/hydration gate, and `react-demo`, a one-page demo site built as a static export (`next build` → `examples/react-demo/out/`). Both resolve `fancy-ui-react` to `react/dist`, so run `build` first.

`build` does more than build. After Vite and `tsc` it runs four scripts in `react/scripts/`, each guarding something no other gate can see:

| Script                      | What it stops                                                                                                                                                                |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `strip-dts-css-imports.mjs` | `tsc` copies each component's `import "./x.css"` into its `.d.ts`, naming a file dist does not ship &mdash; one TS2307 per component for any consumer without `skipLibCheck` |
| `check-dist-names.mjs`      | a minified build shipping `AnimatedBeam` as `function ut(...)` in every consumer's DevTools tree and stack traces                                                            |
| `check-dist-shape.mjs`      | the `"use client"` boundary moving in either direction, a test rig reaching the tarball, a declaration pointing at a file that is not there                                  |
| `smoke-dist.mjs`            | the built artifact never being executed: it imports every server module with no DOM, renders the barrel, and holds a gzip budget over the emitted JS and CSS                 |

Two build decisions worth knowing before changing `vite.config.ts`: the output is **not minified** (a library must not &mdash; the consumer's bundler does that over the whole app, and minifying here costs every component its name), and **no source maps are emitted**, which follows from the first. Unminified output plus one dist file per source module already reads like the TSX with the types removed, so a map would roughly double the tarball to point at text the consumer can already read.

## Project Structure

```
react/
├── src/
│   ├── components/        # UI components (one folder per component, same slugs as the Svelte source)
│   │   └── rainbow-button/
│   │       ├── RainbowButton.tsx
│   │       ├── RainbowButton.test.tsx
│   │       ├── rainbow-button.css
│   │       └── index.ts
│   ├── internals/         # Shared framework-free engines and React hooks (dom/, motion/, markdown/)
│   ├── sound/             # Sound engine, themes, SoundToggle and the hooks
│   ├── cameleon/          # Skin engine: FancyProvider, primitives, skins (fancy-ui-react/cameleon)
│   ├── utils.ts           # cn()
│   └── index.ts           # Barrel exports
├── scripts/               # Dist gates, client boundary, migration matrix check
├── tailwind.css           # Tailwind v4 integration shipped to consumers
├── PORTING.md             # The law every port follows
├── internals-api.md       # Contract of the shared internals
└── migration-matrix.json  # Per-component parity record against the Svelte reference

examples/next-app          # App Router consumer built in CI (SSR/hydration gate)
examples/react-demo        # One-page demo site, static export
```

Component tests are colocated with their component; there is no separate unit-test directory. The Svelte reference for every component lives at `src/lib/fancy-ui/<slug>/` at the repo root.

## Contributing

Contributions are welcome. A component exists in this package because it exists in the Svelte reference, so the flow starts there:

1. Implement or change the component in `src/lib/fancy-ui/<slug>/` (Svelte 5), with its tests
2. Port it to `react/src/components/<slug>/` following [`PORTING.md`](./PORTING.md) &mdash; folder shape, rune→hook mapping, the styling rules that break silently, and the hard rules; the Svelte source is always the reference
3. Record any deliberate difference under [Divergences](#divergences-from-the-svelte-api) and update `migration-matrix.json`
4. Run the package gates (`check`, `test`, `build`, `check:matrix`) and the repo gates (`pnpm check:props`, `pnpm check:cores`) &mdash; CI fails on a missing port or a missing prop
5. Add a changeset (`pnpm changeset`)

The full walkthrough is in [CONTRIBUTING.md](https://github.com/RamaHerbin/fancy-ui/blob/main/CONTRIBUTING.md).

## Divergences from the Svelte API

Deliberate, small, and documented — everything else is a faithful transpose:

- **Two-way binding.** Svelte's `bind:value` / `bind:checked` become the
  standard React split: uncontrolled by default (a bare `<Switch />` flips on
  click), controlled once you pass `value`/`checked` — at which point you must
  also handle the change (`onChange`, or `onClick` for `Switch`). Passing a
  value with no handler is idiomatic-React frozen input, and React warns
  loudly; the Svelte side stays typable in that situation.
- **Bare `<Select>` shows the first option** (native uncontrolled behavior).
  The Svelte one renders blank, because `$bindable("")` matches no option —
  that quirk was not imported.
- Compiler-scoped selectors with no root anchor in the source gained one
  (`line-reveal`) so their CSS does not leak into consumer
  pages — see PORTING.md, styling rule 2.

- **agent-plan**: Svelte's `item` prop is a Snippet<[PlanStepData, number]>; ported as a render-prop function `(step, index) => ReactNode` per PORTING.md's Snippet->ReactNode mapping.
- **agent-plan**: Svelte's `ref = $bindable(null)` became a standard forwardRef<HTMLDivElement, AgentPlanProps> on the root div; no functional difference.
- **ai-data-table**: The `cell` snippet prop became a render-function prop `cell?: (value, at) => ReactNode` instead of a ReactNode, since the Svelte Snippet<[unknown,{row,key}]> takes arguments — same call-site shape, a JS function instead of a snippet.
- **animated-beam**: containerRef/fromRef/toRef additionally accept a React ref object ({ current: HTMLElement | null }) alongside a plain HTMLElement, resolved at effect/observer time (exported helper type AnimatedBeamTarget), and are typed nullable since a ref may not be populated yet
- **animated-beam**: the svg root carries a port-added `animated-beam` anchor class (first token of the root cn() call) because the source's styles relied on compiler scoping; every rule in animated-beam.css (fibre glass, packet-core, packet-layer, bloom, reduced-motion) is anchored on it, and the keyframes beam-packet / beam-bloom / beam-ring ship under those exact names instead of compiler-hashed ones
- **animated-tooltip**: The tooltip positioner's lean transform is written imperatively to the active item's node from refs (pointer offset, size, reduced-motion flag) instead of flowing through render state, so a pointer sample rewrites one style attribute without re-rendering the row; writing only to the active item's positioner is what reproduces the source's frozen pose on a leaving tooltip.
- **animated-tooltip**: The exit-only `sink` transition on `.at-card` runs on the shared presence clock (`usePresence`) with a duration-0 enter leg, so the card still enters through the CSS `at-rise` / `at-fade` keyframe and a re-hover mid-exit snaps back to rest; the tooltip node mounts one extra pre-paint render pass after the hover.
- **animated-tooltip**: The colocated stylesheet anchors every rule under `.at-root` (dark theme on `.dark .at-root`) because plain CSS has no compiler scoping; class hooks, custom property names, `@property --at-angle` and the `at-rise` / `at-fade` / `at-sweep` keyframes are identical to the source.
- **apple-card-carousel**: AppleCard's props interface is now exported as AppleCardProps (the Svelte side kept it a local, unexported interface) to satisfy the <Name>Props tooling contract.
- **apple-card-carousel**: AppleCardData.content is a ReactNode instead of a Svelte Snippet (rendered directly rather than invoked).
- **apple-card-carousel**: Svelte's await tick() + inline rAF chain after expand became two effects keyed on overlayVisible: a layout effect that focuses the close button (and commits the reduced-motion still frame), then a passive effect whose double rAF flips fullyExpanded; the rAFs are cancelled on cleanup (Svelte had no cancellation, but the timing/behaviour is identical). The reduced-motion branch is read from a ref so it is decided once per expand, like the source handler.
- **apple-card-carousel**: TRANSITION_MS is exported from AppleCard.tsx (as in the Svelte module script) but, matching the Svelte index, is not re-exported from the folder's index.ts.
- **apple-card-carousel**: The collapse setTimeout is not cleared on unmount, mirroring the Svelte source verbatim (React 18+ makes the late setState a no-op).
- **apple-card-carousel**: AppleCardCarousel reads the reduced-motion preference through the package's useReducedMotion() (useSyncExternalStore over matchMedia) rather than the source's onMount + matchMedia state, so the preference is correct on the first committed render and there is no hydration-mismatch surface.
- **approval-card**: Svelte's bind:state two-way binding becomes a controlled/uncontrolled prop pair: `state` + `onStateChange` (React's counterpart, following the Stepper.tsx precedent), rather than a bindable ref. Consumers driving state from outside now pass both props instead of `bind:state`.
- **approval-card**: children (Snippet) becomes ReactNode children as usual for the detail region.
- **bento-grid**: BentoGridItemProps uses Omit<HTMLAttributes<HTMLDivElement>, 'title'> to avoid a TS conflict between the DOM 'title' attribute and the Svelte 'title' snippet prop (same intersection pattern PORTING.md prescribes for RainbowButton).
- **bento-grid**: BentoGridItemProps and BentoGridCardProps extend HTMLAttributes<HTMLDivElement>, so they accept every div attribute — including a `children` the components render fixed JSX in place of and therefore silently drop. The Svelte parts forward native attributes to the same tile root but type `children` out (it is not a prop there).
- **bento-grid**: BentoFrame's compiler-scoped `.bento-panel`, `.bento-glow` and `.bento-edge` rules are anchored as descendants of `.bento-tile` in bento-frame.css (port-added anchor, since plain CSS is global); cascade outcomes match the Svelte source, including the reduced-motion glow fade.
- **bento-grid**: BentoGrid spreads rest props onto the grid root, as the Svelte and Vue components do; a consumer `style` is merged with the `accent` prop, with `--bento-accent` from `accent` taking precedence, and a consumer `onFocus` is chained after the focus-reveal handler. The reveal `data-state` is managed by the component and cannot be overridden while revealing; with `reveal` off, a consumer `data-state` is passed through.
- **bento-grid**: The focus-in reveal uses React's `onFocus`, which React delivers as a bubbling focusin, in place of the Svelte `onfocusin` attribute.
- **book**: Book, BookHeader, BookTitle and BookDescription spread rest onto their own element (div, div, h1, p); the Svelte and Vue parts forward native attributes to the same elements.
- **bg-falling-stars**: Added optional `seed?: number` (default 1) + mulberry32 PRNG replacing every `Math.random()` (star layout and respawn), per PORTING.md's randomisation rule; consequence: two `<FallingStarsBg />` with no seed show an identical sky, where the Svelte side gave each instance a different one.
- **bg-falling-stars**: `count` re-initialises the starfield in React (it is a dependency of the engine-creation effect, with `seed`); the Svelte side reads `count` only at mount, so a later change there is silently ignored. `color` and the reduced-motion preference reach the running engine through `setOptions`, so neither re-seeds the sky.
- **bg-falling-stars**: The React wrapper now drives the shared framework-free engine (`bg-falling-stars-core.ts`, a byte-identical copy of the Svelte core) instead of re-implementing the canvas loop inline, passing the seeded PRNG as the engine's `random` argument; the core's own test file is copied byte-for-byte as well. A reduced-motion change freezes or resumes the same stars, as on Svelte and Vue, where the component used to re-seed the sky from its initial layout.
- **bg-stars**: Added a `seed` prop (default 1) with a deterministic mulberry32 PRNG replacing the Svelte side's Math.random() star scatter — required by the SSR/hydration rule (PORTING.md, C-7); same seed = same sky.
- **bg-stars**: Port-added root anchor class `fancy-bg-stars` for the colocated CSS (Svelte compiler-scoped .stars-parallax/.star-layer/.star-field). The bare slug `bg-stars` was avoided deliberately: tailwind-merge classifies `bg-*` tokens as background utilities and would drop the anchor against any consumer bg-\* override.
- **bg-stars**: Star box-shadows are derived in render (useMemo on starColor+seed) instead of a client-only effect, so stars appear in server-rendered HTML; the Svelte side renders empty shadows until the effect runs.
- **bg-stars**: The React wrapper now drives the shared framework-free engine (`bg-stars-core.ts`, a byte-identical copy of the Svelte core) instead of re-implementing the spring loop inline; the core's own test file is copied byte-for-byte as well. The pointer is read through the engine's native `mousemove` listener on the root rather than a React `onMouseMove` prop, and a `factor` / `stiffness` / `damping` change is pushed into the running engine, so the spring carries on from its in-flight position.
- **border-beam**: The compiler-scoped `bb-*` rules are anchored under the root class `.border-beam` in plain CSS (for example `.border-beam .bb-ride`), and the dark theme reads `.dark .border-beam`. Specificity keeps the same relative order, so the render is identical.
- **border-beam**: The keyframes `bb-travel` and `bb-ignite` ship under those exact names as global keyframes, where the Svelte compiler hashes them. They are only referenced from inside `.border-beam` rules.
- **border-beam**: The tail and bloom piece lists (`tailSegments(18)` / `tailSegments(8)`) are computed once at module load instead of once per instance. The values are the same and nothing visible changes.
- **box-reveal**: Rest props: BoxRevealProps extends HTMLAttributes<HTMLDivElement> and spreads rest onto the root div, as the Svelte and Vue components do.
- **breadcrumb**: `class` becomes `className` (standard rename).
- **breadcrumb**: `item` snippet prop (`Snippet<[BreadcrumbItem, number]>`) becomes a render-prop function: `item?: (item: BreadcrumbItem, index: number) => ReactNode`.
- **breadcrumb**: `ref` bindable prop becomes `forwardRef<HTMLElement, BreadcrumbProps>` — the nav element arrives through the React ref channel instead of a `ref` prop.
- **button-group**: BUTTON_GROUP_CONTEXT_KEY is a React.Context<ButtonGroupContext | undefined> object rather than a Symbol context key: a nested control reads it with useContext(BUTTON_GROUP_CONTEXT_KEY) instead of getContext(BUTTON_GROUP_CONTEXT_KEY). Same exported name, same optional/degrades-to-undefined contract.
- **button-group**: ButtonGroupContext.orientation is a plain readonly value on an object the root rebuilds whenever orientation changes, not a Svelte getter. Observable behaviour is identical (consumers re-render on change); a consumer cannot destructure-and-hold it across renders, which the getter also did not allow meaningfully.
- **button-group**: The Svelte <style> block's `:global(...)` selectors become plain child/descendant selectors in the colocated button-group.css, every one anchored on the existing `.ft-button-group` root class (no class-string addition needed). Specificity story is unchanged: the rules are unlayered and so still beat Tailwind's layered `rounded-*` / `border` utilities on a child without !important.
- **button-group**: The `class` prop is `className`, per PORTING.md.
- **button-group**: The `ref` prop is gone from ButtonGroupProps: the root <div> arrives through forwardRef's ref channel (Svelte declares `ref = $bindable(null)`).
- **button-group**: `children?: Snippet` becomes `children?: ReactNode`.
- **card-3d**: A `<CardItem>` rendered outside a `<CardContainer>` throws `Card3DContext is missing: this component must be rendered inside its provider.` The Svelte side also throws there (`getMouseEntered is not a function`), so the failure mode is the same; only the message differs.
- **card-3d**: CardItem `as` is typed `ElementType` (React) instead of Svelte's raw `string` — `<svelte:element this={as}>` only accepts tag strings, so the React type is a widening; `as="span"` etc. behave identically.
- **card-3d**: CardItem's Svelte source declares `let ref: HTMLElement` with `bind:this={ref}` but never reads it and does not make it `$bindable`; the React port forwards no ref, matching the Svelte public API surface (PORTING.md forwardRef rule).
- **card-spotlight**: Svelte-side bug ported intentionally: the overlay's inline style sets opacity to gradientOpacity unconditionally, overriding the opacity-0 / group-hover:opacity-100 classes (inline style wins), same as the Svelte source
- **card-spotlight**: class prop becomes className (standard React mapping per PORTING.md)
- **chat-error**: icon/children Snippet props became ReactNode props (icon and children)
- **chat-error**: ref exposed via forwardRef (mirrors Svelte's ref = $bindable(null))
- **colourful-text**: New `seed` prop (default 1): the Svelte side shuffles with Math.random() at init; the React initial shuffle draws from a deterministic mulberry32(seed) stream so server render and hydration match (PORTING.md C-7). Same seed = same initial color order; two instances without a seed start identically.
- **colourful-text**: The 5-second reshuffles draw from a second deterministic stream (mulberry32(seed ^ 0x9e3779b9)) so the first reshuffle is not a visual no-op replay of the initial order; reshuffle sequences are therefore reproducible per seed rather than random.
- **compare**: StarField gains a `seed` prop (default 1) with a deterministic mulberry32 PRNG replacing the Svelte side's render-path Math.random(), per PORTING.md's SSR rule; two StarFields with the same starsCount and seed render identical skies, and stars only reshuffle when starsCount or seed changes.
- **compare**: StarField's root cn() gains the port-added anchor class `fancy-star-field` (PORTING.md styling rule 2 sanctioned addition) so the formerly compiler-scoped `.star` rules don't leak globally; keyframe names `twinkle`/`drift` kept identical.
- **confetti**: Context key stays private. Svelte publishes on the string key `"ConfettiContext"`; React uses `ConfettiReactContext` (via `createInternalContext`) in `context.ts`, not re-exported from `index.ts` — the Svelte `index.ts` exports only the two components, so the key has no public identity on either side. Consumers outside a `Confetti` still get the graceful `undefined` fallback (`useOptional()`), matching `getContext` returning undefined.
- **confetti**: No behavioural divergence in `ConfettiButton`: `type` defaults to `"button"`, `className` and native button attributes are forwarded, and `onClick` runs once after the burst, as in Svelte.
- **confetti**: `Confetti` gains one extra file over the Svelte tree (`context.ts`), mirroring the `button-group` precedent; one file per Svelte file is otherwise preserved.
- **confetti**: `fire()` reaches consumers through the ref channel, not a component instance. Svelte declares `export function fire(opts)` (callable via `bind:this`); React has no instance, so `Confetti` is a `forwardRef<ConfettiHandle, ConfettiProps>` whose ref carries `{ fire }` rather than the DOM node. This is the one forwardRef in the port not backed by a `ref = $bindable` declaration (PORTING.md C-4); the alternative was deleting a public method. `ConfettiHandle` is exported from `Confetti.tsx` but deliberately NOT from `index.ts`, since the mandated export list is exactly Confetti/ConfettiButton + Props types.
- **confetti**: `Confetti` now drives the shared framework-free engine (`confetti-core.ts`, a byte-identical copy of the Svelte core) instead of creating the confetti instance itself; the core's own test file is copied byte-for-byte as well. The ref's `fire()` pushes the current `options` into the engine and then fires, exactly like the Svelte `fire` export.
- **container-scroll**: The first measurement runs in an isomorphic layout effect rather than a passive effect. This matches the Svelte effect, which measures before paint, so a card that is already in view never paints one shut frame.
- **container-scroll**: Scoped selectors from the Svelte `<style>` block are anchored under the component's own `.cs-root` class in `container-scroll.css` (for example `.cs-root .cs-title`). The Svelte `:global(.dark)` and `:global(html:not(.dark))` wrappers become plain `.dark .cs-root` and `html:not(.dark) .cs-root`. Class names, custom property names and values are identical.
- **container-scroll**: Reduced motion is read through `useReducedMotion` (useSyncExternalStore). The server render and the hydration render therefore always report motion allowed (progress 0, no `data-reduced-motion`), and the still frame applies on the next commit. The CSS `@media (prefers-reduced-motion: reduce)` block still shows the open still frame from the first paint.
- **datamosh-transition**: `cover()`, `reveal()` and `play()` reach consumers through the ref channel, not a component instance. Svelte declares them with `export function` (callable via `bind:this`) and also binds the overlay element through `ref = $bindable(null)`; React has no instance, so `DatamoshTransition` is a `forwardRef<DatamoshTransitionHandle, DatamoshTransitionProps>` whose ref carries `{ cover, reveal, play, element }` — the three methods plus the overlay element that the Svelte `ref` published.
- **datamosh-transition**: The read-only bindable `phase` becomes an `onPhaseChange(phase)` callback, called on every change (`covering`, `covered`, `revealing`, `idle`); `data-state` on the overlay carries the same value on both sides.
- **datamosh-transition**: SSR markup: React serialises the overlay's inline style as `style="z-index:9999"` (no space after the colon) where Svelte emits `z-index: 9999`. Same declaration, different byte string.
- **direction-aware-hover**: fade transitions on the overlay and caption are reproduced via usePresence + a local fade300 TransitionSpec (WAAPI mechanism per internals-api §5) instead of a framework transition directive — same 300ms linear opacity curve
- **direction-aware-hover**: isMobile lives in a ref rather than state — it is only read in event handlers and never drives markup, so resize events no longer trigger re-renders (no observable difference)
- **direction-aware-hover**: non-null assertion added on event.touches[0] to satisfy the React tsconfig's indexed-access checking (no runtime change)
- **direction-aware-hover**: overlay class freezes at the last hovered direction during the fade-out (explicit lastDirectionRef) to reproduce the source's inert-outro-branch behavior, since React keeps re-rendering the exiting node
- **direction-aware-hover**: Reduced-motion and <=768px touch-target rules are re-anchored from the source's `:global(*)` and shared `group/card` selectors onto the port-added `.direction-aware-hover` root class, so the aggregated dist/styles.css cannot reach apps that never render the component. The root element carries both classes, so the targeted element is unchanged.
- **displacement-text**: `class` prop is renamed `className` (PORTING.md API contract); every other prop name, default and type is unchanged.
- **displacement-text**: The React wrapper now imports the shared framework-free engine (`displacement-text-core.ts`, a byte-identical copy of the Svelte core) instead of carrying a pasted copy of it inside the component file; the core's own test file is copied byte-for-byte as well.
- **editorial-engine**: Engine re-creation is keyed on pullquote CONTENT (`pullquotes.join("\u0000")`) rather than array identity. A caller passing an inline `pullquotes={[...]}` literal would otherwise tear down and re-measure the whole article on every parent render; identical content now yields identical output, so no rendered difference is observable.
- **editorial-engine**: `class` prop becomes `className` (PORTING.md API contract). Prop set is otherwise identical (headline, body, pullquotes, fontFamily) — no rest-props spread and no ref forwarding, matching the Svelte surface which declares neither.
- **fireworks-hdr**: Dev diagnostics: `import.meta.env.DEV` becomes `isDev()` (`dev.ts`), which reads `process.env.NODE_ENV` — the flag every React toolchain already replaces — and returns `false` when no such global exists. Consumer-visible only in that the `[FireworksHdr] …` console warnings appear in dev builds that set NODE_ENV and stay silent in a plain ESM page that sets nothing.
- **fireworks-hdr**: NO `seed` prop was added, deliberately. Every `Math.random()` on the Svelte side lives inside `onMount` (ambient scheduling, hue jitter, shell pick, poisson intervals) and drives an imperatively-painted canvas — no random value ever reaches the rendered markup, which is a static wrapper + `<canvas>`. PORTING.md's seed-prop rule targets render-path randomisation (the Meteors case); adding a seed here would invent API surface the Svelte component does not expose. `createSim({ rng })` remains the injectable-randomness seam and is what the tests use.
- **fireworks-hdr**: React StrictMode (dev only) double-invokes effects, so the engine boots, tears down and reboots once at mount; a consumer's `onReady` therefore fires twice under dev StrictMode. Production and non-StrictMode behaviour is unchanged (one boot, one `onReady`).
- **fireworks-hdr**: WebGPU types: the Svelte module opens with `/// <reference types="@webgpu/types" />`. `fancy-ui-react` does not declare that package and may not add it, and such a directive would be emitted into the published `.d.ts` and break every consumer that lacks it. The exact GPU surface the renderer touches is therefore declared locally in `webgpu-types.ts` (type-only, module-scoped, no ambient globals), and the three host boundaries (`navigator.gpu`, both `getContext("webgpu")` calls) go through `as unknown as`. No public export mentions a GPU type, so the emitted declarations stay WebGPU-free. Shader source (WGSL + GLSL) is byte-for-byte verbatim.
- **fireworks-hdr**: `class` prop is `className` (standard rename; same verbatim Tailwind literals on the wrapper: `pointer-events-none absolute inset-0 h-full w-full` + merge, and `block h-full w-full` on the canvas).
- **fireworks-hdr**: The React wrapper now drives the shared framework-free engine (`fireworks-hdr-core.ts`, a byte-identical copy of the Svelte core): boot, render loop, ambient scheduler, adaptive downgrade, pointer listener, tab-visibility gate and context-loss recovery all live there, and the core's own test file is copied byte-for-byte as well. The wrapper keeps the markup, the mount-time `prefers-reduced-motion` read and the visibility and resize observers, and pushes `quality` / `interactive` through `setOptions`; it passes no `random` argument, so the engine draws from `Math.random`. As in the engine, a component that activates in a hidden tab or off screen no longer starts its render loop until it becomes visible (the previous React code started it unconditionally).
- **flickering-grid**: Added `seed?: number` (default `1`) — the source's bare `Math.random()` is replaced by mulberry32 for both the initial square opacities and every flicker change, per PORTING.md's seed rule and matching the sibling MatrixRain port. Consumer-visible: two `<FlickeringGrid />` with no seed now flicker in step (the Svelte side gives each an independent stream), and a remount replays the same sequence. Changing `seed` restarts the grid.
- **flickering-grid**: `class` prop is named `className`, per PORTING.md's API contract. Same position in the same `cn("h-full w-full", className)` call.
- **flickering-grid**: The React wrapper now drives the shared framework-free engine (`flickering-grid-core.ts`, a byte-identical copy of the Svelte core) instead of re-implementing the grid loop inline; the core's own test file is copied byte-for-byte as well. Every option is pushed into the running engine, and a reduced-motion change keeps the squares and resumes the loop, as on Svelte and Vue, where the component used to re-seed the grid; only a `seed` change starts a fresh engine.
- **flip-words**: Compiler-scoped `.flip-words-enter` / `.flip-words-exit` rules are anchored under the `.flip-words` root class in the colocated CSS (global keyframe names kept identical)
- **flip-words**: Svelte `class` prop becomes `className` (standard port mapping)
- **flip-words**: Timer scheduling moved inside useEffect closures (refs for timeout ids).
- **flip-words**: The flip cycle is keyed on `words.length`, not on the `words` array identity the Svelte $effect tracks, so a parent handing down a new array reference (or a same-length content swap) no longer clears the pending timer and re-arms a full `duration` wait.
- **flip-words**: The next-index computation guards an empty `words` list: if the array empties while the 600 ms exit is in flight the React component falls back to index 0 and resumes when the list is repopulated, where the Svelte source computes `(index + 1) % 0` = NaN and stays blank forever.
- **fluid-cursor**: Dev-only console diagnostics (singleton warning, WebGPU fallback/tone-mapping/device-lost logs, HDR-level info) are gated on a `typeof`-guarded `process.env.NODE_ENV !== "production"` instead of `import.meta.env.DEV` — the react package's tsconfig does not load Vite client types. In an unbundled browser load where `process` is undefined the diagnostics are silent. No non-diagnostic behavior differs; `hexToRgb`'s invalid-hex `console.warn` is NOT gated on either side (the test asserts it).
- **fluid-cursor**: `FluidCursorAdvancedProps` is a new exported type (empty interface extending `FluidCursorProps`). The Svelte index exports the deprecated `FluidCursorAdvanced` alias with no Props type of its own; PORTING.md's `<Name>Props` tooling contract requires one.
- **fluid-cursor**: The React wrapper now drives the shared framework-free engine (`fluid-cursor-core.ts`, a byte-identical copy of the Svelte core) instead of re-implementing the solver inline. The core's own test file is copied byte-for-byte as well. All six live options (`fluidColor`, `fluidColors`, `contained`, `interactive`, `allowMultiple`, `onReady`) are forwarded through `setOptions`, as in the Svelte wrapper.
- **fluid-cursor**: The wrapper starts the engine with `releaseContext: false`: on teardown every GL object is deleted but the WebGL context itself is kept, where the Svelte and Vue wrappers also drop it through `WEBGL_lose_context`. StrictMode and Fast Refresh re-run the effect against the same `<canvas>` element, and a context lost that way is never handed out again.
- **frosted-glass**: Filter id generator: the Svelte `onMount` mints `fg-dist-${Math.random().toString(36).slice(2,8)}`; the port mints `uid("fg-dist")` from `src/internals/use-id.ts` inside the equivalent mount effect. Consumer-visible ids are now `fg-dist-1`, `fg-dist-2`, ... instead of a random base-36 suffix. Timing is unchanged (still client-only, still after mount, so the filter layer and its <defs> are still absent from the server HTML), and no seed prop was added — the existing `seed` prop stays the feTurbulence seed it is on the Svelte side.
- **glowing-effect**: The React wrapper now drives the shared framework-free engine (`glowing-effect-core.ts`, a byte-identical copy of the Svelte core) instead of re-implementing the pointer tracking and angle tween inline. The core's test file is the Vue package's copy, which adds a local `PointerEvent` polyfill for the older jsdom both ports test against.
- **hyper-text**: HyperText adds a `seed` prop (default 1): the scramble characters come from a deterministic mulberry32 PRNG instead of the source's bare `Math.random()` (PORTING.md seed-prop rule); the distribution and visual effect are unchanged.
- **hyper-text**: When `text` shrinks mid-animation, an already-revealed index past the new length keeps its previous letter (`target[i] ?? l`) instead of rendering the string "undefined" as the Svelte code would — strict-TS guard, practically unobservable since the text-sync effect resets `displayText` on any `text` change.
- **hyper-text**: `displayText` seeds from `text.split("")` instead of `[]`, so the character spans are present in the server render and on the first client commit; the Svelte source fills them only in a post-mount `$effect`. Post-mount DOM is identical.
- **image-trail-cursor**: Root `touch-action: none` is emitted through React's inline-style object instead of Svelte's literal style string. Identical in browsers (style="touch-action: none;"), but jsdom's cssstyle does not implement `touch-action` and silently drops any CSSOM write, so the transposed assertion reads the server markup (renderToStaticMarkup contains style="touch-action:none") rather than the live node's style attribute. Same fact, jsdom-observable form.
- **image-trail-cursor**: `ImageItem.defaultStyle` is `private` here where the Svelte class declares it `public`: a public TweenVars member emits a bare animation-library namespace reference into the shipped .d.ts that a deep-importing consumer cannot resolve. The member is read only by `initEvents()`, and `ImageItem` is not re-exported from index.ts on either side.
- **interactive-grid-pattern**: Root SVG carries an extra class token `interactive-grid-pattern` that the Svelte source does not emit: the Svelte <style> rule `.interactive-grid-square:not(:hover){transition-duration:1000ms}` was compiler-scoped, so the port adds the slug as an anchor per PORTING.md styling rule 2. This was already present in the ported component before this fix and is commented as port-added in interactive-grid-pattern.css.
- **line-reveal**: Port-added root anchor class `line-reveal` (first token of the root `cn()`), so the compiler-scoped `.line-mask` / `.line` / `.revealed` rules do not leak globally; README's 'Compiler-scoped selectors ... gained one' bullet lists `line-reveal` too.
- **line-reveal**: `class` -> `className` (standard PORTING.md rename); no ref/forwardRef and no rest-prop spread, matching the Svelte source which declares neither.
- **line-reveal**: LineReveal creates one ResizeObserver per mounted instance where the Svelte `bind:clientWidth` routes through the framework's process-wide observer singleton; each disconnects on unmount and nothing leaks.
- **link**: Link, LineHoverLink, NavbarLink, NavigationMenuLink and InlineCitation forward native attributes and listeners to their anchor in Svelte, React and Vue.
- **liquid-glass**: Filter id: minted with the internals' `uid("lg")` inside the mount effect instead of `Math.random().toString(36).slice(2, 8)`. Same client-only timing as `onMount` (no filter and no `backdrop-filter` in the server HTML, exactly as Svelte SSR) and the same per-instance uniqueness, but the ids read `lg-1`, `lg-2`, … per page load instead of random 6-char suffixes. No `seed` prop was added: a shared default seed would give every instance on a page the same SVG filter id, which is the one thing the Svelte randomisation exists to prevent, and `uid()` is the sanctioned generator for an id minted in an effect (internals-api §C-6 / use-id.ts).
- **liquid-glass**: Inline style is a React style object rather than the Svelte raw style-attribute string, so a declaration the CSSOM does not recognise is dropped instead of surviving verbatim in the `style` attribute. Only observable where `backdrop-filter` is unsupported (jsdom drops it from the serialised attribute; the four CSS custom properties and `border-radius` are unaffected). No browser effect: engines that ignore `backdrop-filter` ignore it in the Svelte string form too, and Safari is served by the `@supports (background: -webkit-named-image(i))` fallback block regardless.
- **liquid-glass**: No rest-props spread and no `forwardRef` — the Svelte source declares neither `$restProps` nor `ref = $bindable`, so the API surface stays exactly the Svelte one.
- **liquid-glass**: Prop rename: the Svelte `class` prop (applied to the inner slot) becomes `className`, per PORTING.md. `containerClass` keeps its Svelte name — it is not `class`, and the transposed test drives it by that name.
- **liquid-text**: Test-only: `LiquidText.test.tsx` adds one throwaway `render(...).unmount()` before the listener-balance spies are installed. react-dom attaches its delegated `selectionchange` listener to the owner document the first time any root is created and never removes it; without the warm-up the transposed balance assertion fails when the test is run in isolation (`-t`). No production-code effect.
- **liquid-text**: `class` prop is `className` (PORTING.md API contract). Every other prop name, default and type is identical to the Svelte surface; no ref is exposed (the Svelte source declares no `$bindable` ref) and no rest props are spread (the Svelte root has none).
- **liquid-text**: `liquid-text.css`: the `.liquid-text-fallback` rule is anchored as `.liquid-text .liquid-text-fallback` (PORTING.md styling rule 2 — Svelte scoped it at compile time; as flat CSS the bare class would leak). Class names and the `.liquid-text` root rule are unchanged, and the fallback span is always a child of the root, so the computed styling is identical.
- **liquid-text**: The React wrapper now drives the shared framework-free engine (`liquid-text-core.ts`, a byte-identical copy of the Svelte core) instead of carrying the WebGL pipeline inline; the core's own test file is copied byte-for-byte as well. Every simulation prop is pushed into the running engine through `setOptions`, and the fitted font metrics come back through the engine's `onMetrics` callback into React state. The wrapper keeps the layout effects (no flash at the unfitted size), the theme observer, the single resize observer on the root, the mount-time `staticBelow` check and the reduced-motion handling, read through `useReducedMotion()` after a direct `matchMedia` read at mount.
- **liquid-text**: The wrapper starts the engine with `releaseContext: false`: on a normal unmount every GL object is deleted but the WebGL context itself is kept, where the Svelte and Vue wrappers also drop it through `WEBGL_lose_context`. React re-runs the mount effect on the same `<canvas>` under StrictMode and Fast Refresh, and a context lost that way is never handed out again. A failed start still drops the context.
- **logo-cloud**: Svelte compiler-scoped .logo-cloud-scroll/.logo-cloud-mask/keyframes are unscoped in plain CSS; both classes already existed as public identifiers in the Svelte markup/JS API so no anchor class was added (rule 4 exception doesn't apply — these already had public identity).
- **logo-cloud**: `class` prop renamed to `className` per PORTING.md contract (Svelte source used `class`) — purely mechanical, no behavior change.
- **matrix-rain**: New prop `seed?: number` (default 1), absent on the Svelte side: both `Math.random()` call sites (column initialisation in `init()` and glyph picking in `randomGlyph()`) are driven by a seeded mulberry32 stream, per PORTING.md's seed-prop rule. Same uniform distribution, so no visual change; two `<MatrixRain />` with no seed now start out alike where two Svelte instances did not.
- **mosaic-glow**: SSR markup: React serialises the host's inline style as `style="background-color:#0a0a0a"` (no space after the colon) where Svelte emits `background-color: #0a0a0a`. Same declaration, different byte string — the SSR test asserts the React form and carries a comment saying so.
- **mosaic-glow**: The Svelte `ref = $bindable(null)` prop becomes a React forwarded ref (`forwardRef`), per PORTING.md: `<MosaicGlow ref={r} />` publishes the host div, and `ref` is no longer a member of `MosaicGlowProps`.
- **mosaic-glow**: `MosaicGlowProps` extends `Omit<HTMLAttributes<HTMLDivElement>, "color" | "children">` rather than omitting every `keyof BaseProps` — those two are the only names that actually collide in `@types/react`, so the surviving attribute surface is one entry wider than the Svelte type (e.g. `title`, `role` were never omitted on either side anyway). No runtime effect.
- **navbar**: NavbarLink's onclick prop is renamed onClick (React event-prop casing convention, consistent with other ports)
- **navbar**: Svelte source had two <style> blocks (one per .svelte file); ported as two colocated CSS files, navbar.css and navbar-link.css, each imported by its own component
- **neon-border**: NeonBorderProps extends HTMLAttributes<HTMLDivElement> and spreads rest onto the root, like the Svelte and Vue components. A consumer `style` is merged; the component's own `--neon-*` custom properties win over a consumer declaration of the same property.
- **noise-reveal**: `class` prop renamed to `className` (package-wide PORTING.md convention); every other prop name, type and default is identical.
- **noise-reveal**: The viewport-trigger effect lists `delay` in its dependency array, which the Svelte `$effect` does not track, so changing `delay` after the element has intersected cancels a reveal already waiting out its delay and re-observes; `delay` is a mount-time setting.
- **noise-reveal**: The React wrapper now drives the shared framework-free engine (`noise-reveal-core.ts`, a byte-identical copy of the Svelte core) instead of re-implementing the scene inline; the core's own test file is copied byte-for-byte as well. The wrapper keeps one React-specific piece: an in-view observer on the host that forwards on-screen changes to the engine as its `visible` option, so the render loop stops while the canvas is scrolled out of view (the Svelte and Vue wrappers do not observe the host; the background-tab pause is the engine's own). A resumed loop paints on its next animation frame rather than synchronously.
- **pagination**: Pagination: Svelte's `bind:page` becomes the standard controlled/uncontrolled split — uncontrolled by default (internal page state starting at 1), controlled when the `page` prop is passed; `onPageChange` fires with the same value either way.
- **pagination**: Pagination: `previousLabel`/`nextLabel` snippets become `ReactNode` props; the nav element is exposed via `forwardRef` instead of `bind:ref`.
- **pagination**: Svelte's `animate:flip` + `in:fade` on the page items become a hand-rolled FLIP in a layout effect (Web Animations API, 300ms with the library's out curve; new items fade in over 150ms after a 60ms delay; skipped on first commit, under reduced motion, or where `Element.animate` is missing). An interrupted glide continues from the item's live position.
- **pagination**: Arming the slide and placing the pill run in one isomorphic layout effect (not an `$effect` plus `tick()`); same visible behaviour.
- **pixel-scene**: `class` → `className` (PORTING.md).
- **pixel-scene**: The Svelte `ref = $bindable(null)` becomes a forwarded ref; the engine, the four scenes and the HDR layer live in the shared `pixel-scene-core.ts`, `pixel-scene-scenes.ts` and `pixel-scene-hdr.ts`, byte-identical to the Svelte copies.
- **prompt-suggestions**: Svelte $effect.pre (pre-flush) mapped to useLayoutEffect (closest React equivalent for pre-paint DOM updates); no functional difference observed in tests.
- **prompt-suggestions**: Svelte 'item' prop was a Snippet<[string,number]>; ported as item?: (suggestion, index) => ReactNode, per PORTING.md snippet->ReactNode rule.
- **prompt-suggestions**: class prop renamed to className per PORTING.md convention.
- **sidebar**: No rest-prop spread and no DOM-attribute extension on any Props interface — the Svelte source reads a closed prop list off $props() and spreads nothing.
- **sidebar**: SIDEBAR_KEY is a React context object (createContext<SidebarContext|undefined>(undefined), displayName "SidebarContext") instead of the Svelte `unique symbol` context key — the ButtonGroup precedent. Consumers read it with useContext(SIDEBAR_KEY); Sidebar renders SIDEBAR_KEY.Provider around its <nav>.
- **sidebar**: SidebarHarness.test.svelte becomes a `Harness()` component declared at the top of Sidebar.test.tsx; the `await tick()` after each toggle is dropped (fireEvent flushes React synchronously). All other assertions transposed 1:1 — 36 tests, same count as the Svelte suite.
- **sidebar**: Snippet props become ReactNode: SidebarItem.icon, SidebarFooter.avatar, and `children` on Sidebar/SidebarGroup/SidebarItem/SidebarFooter.
- **sidebar**: The context value's `get collapsed()` getter becomes a plain object rebuilt via useMemo keyed on `collapsed`; the rebuild is what re-renders nested consumers. Same observable behaviour.
- **sidebar**: `class` becomes `className` on all five components; SidebarItem's `onclick` becomes `onClick`, typed (event: React.MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => void.
- **sidebar**: `ref` props become forwardRef on Sidebar, SidebarItem, SidebarSeparator and SidebarFooter (the four declaring `ref = $bindable(null)`); SidebarGroup declares none and gets none. The `ref` field is therefore absent from every Props interface.
- **smooth-cursor**: `class` prop becomes `className` (standard mapping).
- **smooth-cursor**: `cursor` prop is a ReactNode instead of a Svelte Snippet (standard snippet->ReactNode mapping); truthiness check preserved, so a falsy node falls back to the default arrow exactly like the Svelte {#if}.
- **smooth-cursor**: the wrapper now drives the shared framework-free engine (`smooth-cursor-core.ts`, a byte-identical copy of the Svelte core) instead of re-implementing the spring loop inline; the core's own test file is copied byte-for-byte as well.
- **smooth-cursor**: the Svelte scoped `<style>` block ships as the colocated `smooth-cursor.css`, with every rule anchored under the existing root class `.smooth-cursor`. Class names (`sc-pointer`, `sc-pointer--rotate`, `sc-arrow`, `sc-arrow-rim`, `sc-stop-*`, `sc-label`, `sc-label-text`, `is-idle`) and custom properties (`--_sc-color`, `--smooth-cursor-color`, `--smooth-cursor-label-color`) are identical to the Svelte source.
- **smooth-cursor**: the arrow's gradient id comes from React's `useId()` with every character outside `[A-Za-z0-9_-]` stripped (the counterpart of `$props.id()`), keeping the `url(#smooth-cursor-fill-…)` paint reference ASCII-clean while staying SSR-stable.
- **smooth-cursor**: reduced motion is read with the shared `useReducedMotion()` hook rather than a raw `matchMedia` call; the mount value is passed to the engine as a creation option, and only a later change is pushed through `setOptions({ reducedMotion })`. The hook reports `false` during the hydration render, so on a machine that asks for reduced motion the preference reaches a hydrated cursor as a change right after hydration — one snap to the origin while the cursor is still hidden.
- **smooth-cursor**: the name pill is handed to the engine through a callback ref (`setLabel(node)` on mount, `setLabel(null)` on unmount), replacing the Svelte `bind:this` + `$effect`; the hotspot `translate` is set as a single React style key, so re-renders never touch the engine-written `transform`.
- **sound**: Svelte's `use:soundFeedback` action has no React counterpart: it ships as `attachSoundFeedback(element, options)` (the imperative attach/detach core, callable from a ref callback) plus the `useSoundFeedback(options)` hook that returns a ref callback for the common case. The action name `soundFeedback` is therefore absent from the package root.
- **sound**: The React engine clamps a custom theme's layer duration to `SOUND_LIMITS.MAX_LAYER_MS` before scheduling; the Svelte engine schedules the declared duration. Only `validateSoundTheme()` enforces the limit on the Svelte side, so a theme passed straight to `engine.setTheme()` with a layer longer than 400 ms plays in full under Svelte and truncated under React.
- **sound**: The sound family adds `useSound`, `useSoundCue`, `useSoundEnabled` and `useSoundStatus` — the React counterpart of reading the `sound` controller's runes directly.
- **sparkles**: Adds a `seed?: number` prop (default `1`) and generates the particle field with a seeded mulberry32 PRNG instead of `Math.random()`, per PORTING.md's determinism rule - consequence: two `<Sparkles />` with no `seed` render the identical field, whereas the Svelte version gives every instance and every remount a different one. Pass distinct `seed` values to differentiate.
- **sparkles**: No `.css` file is emitted - the Svelte source has no `<style>` block, so there is no port-added root anchor class and no new Tailwind literal. Root and canvas class strings are byte-identical to the Svelte source.
- **sparkles**: The mount effect re-inits (regenerates the particle field) when `minSize`, `maxSize`, `speed`, `particleDensity` or `seed` change. The Svelte side reads those five inside `generateParticles()` called from `onMount`, so changing them after mount is a no-op there until a remount. Same precedent as the FallingStarsBg port keying on `count`. `particleColor` is pushed into the running engine (repaints next frame, no re-init) and `background` is a plain inline style, so both behave identically to Svelte.
- **sparkles**: `class` prop becomes `className` (PORTING.md API contract). No `forwardRef` and no rest-prop spread: the Svelte source declares neither a `$bindable` ref nor `...restProps`, and its API surface is the contract.
- **sparkles**: The React wrapper now drives the shared framework-free engine (`sparkles-core.ts`, a byte-identical copy of the Svelte core) instead of re-implementing the particle loop inline, feeding it the seeded mulberry32 stream through the engine's `random` argument; the core's own test file is copied byte-for-byte as well. `particleColor` and the reduced-motion preference are pushed into the running engine: a reduced-motion change repaints a still frame of the same particles or resumes their drift, as on Svelte and Vue, where the component used to regenerate the field.
- **sparkles-text**: Adds a `seed` prop (default 1) with a deterministic mulberry32 PRNG replacing the source's Math.random() — required for identical server render and hydration; same seed yields the same initial field.
- **sparkles-text**: Post-mount star regeneration draws from a second seeded stream (mulberry32(seed+1)) instead of Math.random(), so the animation timeline is also deterministic per seed.
- **sparkles-text**: Sparkle ids drop the source's Date.now()+Math.random() composition in favor of an extra PRNG draw (`${x}-${y}-${random()}`) — ids stay unique per field but are deterministic.
- **stepper**: Step.svelte's scoped `<style>` block ships as colocated `step.css` imported by `Step.tsx`, copied verbatim. That includes the lit-rail layers, the halo, the glyph flip and check draw, every `ft-step-*` keyframe and the `prefers-reduced-motion: no-preference` gate. Every rule is already anchored on a class the component owns (`.ft-step`, `.ft-step-bullet*`, `.ft-step-connector*`, `.ft-step-glyph`, `.ft-step-check`, `.ft-step-trigger`, `.ft-step-animate`), so the port adds no anchor class.
- **stepper**: The Svelte `createReducedMotion()` + `reduced.start()` + `asked = true` sequence becomes `useReducedMotion()` (useSyncExternalStore, `false` on the server and during hydration) plus an `asked` state flag set in a mount `useEffect`. `animate = asked && !reduced`, so neither the server render nor the hydration pass ever carries `ft-step-animate`, and `data-motion` reads `reduced` until mount, as on the Svelte side.
- **stepper**: The Svelte `$effect.pre` that writes `origin` (the active index before the latest change) becomes React's adjust-state-while-rendering pattern: a `{ settled, origin }` state pair that is updated during render whenever the active index differs from `settled`. React re-renders before committing, so no committed frame pairs the new index with a stale origin. `origin` starts at 0, so the first paint plays the arrival run.
- **stepper**: The Svelte `style:--ft-step-order` / `style:--ft-step-arrival` directives become inline `style` objects cast to `CSSProperties`. An `undefined` arrival passes `style={undefined}`, so the bullet carries no style attribute, as the directive omits it.
- **stepper**: The Svelte `untrack` guard around register/unregister becomes two React rules: `register` is `useCallback(..., [])` over a ref-held registry (identity never changes), and a Step's registration effect depends on `[register, id]`, never on the context object — depending on the context (rebuilt whenever the registry changes) would re-run the effect from its own call and loop forever, the same bug in React shape.
- **stepper**: `STEPPER_KEY` is a `React.Context<StepperContext | undefined>` object, not a `Symbol` context key — read with `useContext(STEPPER_KEY)`. Same exported name, same optional-outside-the-root semantics (button-group's `BUTTON_GROUP_CONTEXT_KEY` precedent).
- **stepper**: `Step`'s custom-bullet branch is `children ?? default` (null/undefined only) rather than Svelte's snippet-existence test, so a falsy-but-present child such as `0` or `false` overrides the glyph where Svelte would have rendered the default.
- **stepper**: `StepperHarness.test.svelte` becomes an inline `Harness` component at the top of `Stepper.test.tsx` (a Svelte harness needs its own file only because Svelte components do); `bind:current` becomes the controlled pair and `bind:ref` a callback ref held in state.
- **stepper**: `current` is a controlled/uncontrolled pair instead of `bind:current`: pass `current` + `onCurrentChange` for two-way behaviour, omit `current` and the component owns the index itself, starting at the same 0 the Svelte `$bindable(0)` default uses.
- **sun-switch**: `checked` is no longer `bind:checked`: it is the controlled/uncontrolled pair `checked` + `defaultChecked` (default `true`) + `onCheckedChange`, the same split as Switch. The uncontrolled update is committed with `flushSync` inside the view transition callback so the new snapshot already shows the new state.
- **sun-switch**: `class` → `className` (PORTING.md).
- **sun-switch**: Rendering, the lens and the wave live in the shared `sun-switch-core.ts` and `pixel-wave-core.ts`, byte-identical to the Svelte copies; the component creates the painter in an effect and forwards props, reduced motion and visibility to it.
- **terminal-text**: Root class gains a port-added `terminal-text` anchor token (sanctioned by PORTING.md styling rule 2: the Svelte <style> was compiler-scoped with no root class; `.cursor-blink` is anchored under it, keyframe name `blink` kept identical).
- **terminal-text**: The stream restarts on `lines` CONTENT change, not on array identity: a re-allocated equal-content array keeps the current stream running, where the Svelte side restarts it.
- **text-generate-effect**: Trailing `&nbsp;` after each word is rendered as the JSX string literal `" "` — identical character in the DOM.
- **text-generate-effect**: `class` prop becomes `className` (standard React rename per PORTING.md).
- **text-reveal-card**: Port-added CSS anchor class `text-reveal-stars` on the stars root div: the Svelte compiler scoped `.star-animate { animation: star-drift ... }` and the source has no root class, so the rule is anchored as `.text-reveal-stars .star-animate` to avoid leaking the generic name; keyframe name `star-drift` unchanged.
- **text-reveal-card**: TextRevealCard takes a `starsSeed?: number` prop forwarded to the star field so card consumers can vary the layout (the Svelte side reshuffles randomly per mount).
- **text-reveal-card**: TextRevealStars takes a `seed?: number` prop (default 1) with a deterministic mulberry32 PRNG in place of Math.random() in the render path (SSR/hydration safety, per PORTING.md seed rule); same seed = same star field, call order matches the Svelte generator.
- **text-reveal-card**: touchmove is attached natively via useEffect with { passive: false } instead of React's onTouchMove: the handler calls preventDefault() and React registers its touchmove root listener as passive. Same listener semantics as the Svelte attribute; behavior identical.
- **tick-nav**: `value` is no longer `bind:value`: it is the controlled/uncontrolled pair `value?: string` + `onValueChange` (already a Svelte prop). The component keeps its own copy and re-syncs it in the render path when the prop changes, the same shape as Slider.
- **tick-nav**: `preview` is a render prop `(item: TickNavItem) => ReactNode` instead of a `Snippet<[TickNavItem]>`.
- **tick-nav**: `class` → `className` (PORTING.md).
- **tick-nav**: All motion, pointer listeners and the per-frame CSS variables live in the shared `tick-nav-core.ts`, byte-identical to the Svelte copy; the component only creates it in an effect, forwards `reach`, the current index and reduced motion through `update()`, and keeps the hovered row index in React state (it changes per row, not per frame).
- **timeline**: `class` prop becomes `className` (standard port convention)
- **timeline**: `content` snippet becomes a `content?: (item: TimelineItem) => ReactNode` render prop
- **timeline**: The Svelte `<style>` block ships as the colocated `timeline.css`. Every selector is anchored under the source's own root class `.tl-root`, so no anchor class was added, and `:global(.dark) .tl-root` becomes `.dark .tl-root`. The custom property names, the `tl-ignite` keyframes, the `prefers-reduced-motion` block and the reduced-motion trail are all copied verbatim.
- **timeline**: The head position is not React state. `place()` writes `--tl-progress` straight to the root node each rAF frame, and the render repeats the latest value from a ref, so scrolling re-renders nothing until the head crosses a dot. `activeIndex` is state that updates only on a crossing, and `ready` and the measured track height are state too.
- **timeline**: Row content renders through a memoised `TimelineContent` keyed on (`content`, `item`). When a dot lights, the rows re-render to flip `data-state` and `data-lit`, but the consumer's `content` render prop is not called again for the whole list.
- **timeline**: The first measurement and placement run in a layout effect (`useIsomorphicLayoutEffect`) instead of `onMount`, so the rail height and head position are written before the first paint.
- **timeline**: Reduced motion reads `useReducedMotion()` (useSyncExternalStore) in place of `createReducedMotion()`. On the server and during hydration it reports full motion, so the head is rendered and `data-motion="full"` until the client snapshot resolves.
- **toggle**: ToggleHarness.test.svelte (Svelte bind: rig) became ToggleHarness.tsx (not .test.tsx, so vitest's src/\*_/_.test.{ts,tsx} include does not collect it as its own empty suite); its assertions live in Toggle.test.tsx as before.
- **toggle**: pressed is React state seeded once from the `pressed` prop (mirrors Svelte's pressed = $bindable(false)), not a controlled/uncontrolled toggle via `pressed ?? state` — re-passing a different `pressed` value after mount does not resync it, matching the Svelte bindable-prop semantics exactly.
- **toggle-group**: Test transposition: the two `bind:value` round-trip tests become "round-trips a single/multiple selection through the value channel", asserting the same values via the harness's `onValueChange`; "binds the root element" becomes "exposes the root element through the ref" using `createRef` + `forwardRef`. `ToggleGroupHarness.test.svelte` is now an inline `Harness` component inside `ToggleGroup.test.tsx`. Every `await tick()` flush is dropped as Svelte-scheduler mechanics (RTL's `fireEvent` already acts).
- **toggle-group**: The two Svelte `<style>` blocks split into two colocated stylesheets, `toggle-group.css` and `toggle-group-item.css` (one per Svelte file, per the sidebar precedent). Both are already anchored on the sources' own root classes `.ft-toggle-group` / `.ft-toggle-group-item`, so no port-added anchor class was needed; the `prefers-reduced-motion: no-preference` block and the `light-dark()` accent fallback are carried over verbatim.
- **toggle-group**: `TOGGLE_GROUP_KEY` is a `React.Context<ToggleGroupContext | undefined>` (displayName "ToggleGroupContext") rather than the Svelte `unique symbol` context key — read it with `useContext(TOGGLE_GROUP_KEY)`. Same exported name, same optional-read contract (an item outside a group gets `undefined`, never a throw). Mirrors the BUTTON_GROUP_CONTEXT_KEY precedent.
- **toggle-group**: `ToggleGroupContext.focusedValue`, `.value`, `.type`, `.disabled`, `.size` and `.orientation` are plain readonly values, not Svelte getters; the root rebuilds the context object every render and that rebuild is what re-renders the items. `register`/`unregister` are the only identity-stable members — they appear in each item's effect dependency list, the React counterpart of the Svelte `untrack` guard against the register/unregister loop.
- **toggle-group**: `class` becomes `className` on both parts. Neither part spreads rest props, matching the Svelte sources which read no `...restProps`.
- **toggle-group**: `value` is a controlled prop instead of a Svelte `$bindable`: pass `value` + `onValueChange` to control the selection; omit `value` entirely and the group keeps its own internal copy (seeded to "") and still reports every change through `onValueChange`. No `defaultValue` prop was added.
- **tool-call**: Snippet props become render props: `input`/`output` are `(value: unknown) => ReactNode` receiving `call.input`/`call.output`; `icon` (parameterless snippet) is a plain `ReactNode`.
- **tool-call**: `bind:open` becomes the standard controlled/uncontrolled split: `open` is uncontrolled by default (auto-open on failure still applies) and controlled when the prop is passed — pair it with `onToggle`; when controlled, a header click reports through `onToggle` but the parent owns the value.

- **alert-dialog**: Inherits every divergence recorded in `react/src/components/dialog/README.md`, since this renders through the same imported `DialogSurface`: portal target is `document.body` via `createPortal` (panel/scrim absent from server HTML), `data-state` is an ordinary attribute with the two anchored values, no portal-before-focus-trap ordering ceremony.
- **alert-dialog**: No behavioural divergence: `escape={true}` / `outsideClick={false}` stay literals, Escape still routes through the same `handleCancel` the Cancel button calls, Cancel still renders first in DOM order so it is the focus trap's default target, and `onCancel` still fires before `setOpen`'s no-op guard exactly as the source orders it.
- **alert-dialog**: `class` -> `className` and `trigger: Snippet` -> `trigger: ReactNode` (PORTING.md API contract). Every other member of `AlertDialogProps` keeps its source name, type and default.
- **alert-dialog**: `open = $bindable(false)` -> an internal `useState` copy re-synced during render whenever the caller changes the prop (identical to the already-ported `Dialog`). Consumer-visible effect: `open` is a plain controlled prop plus `onOpenChange`, and a caller passing only `onOpenChange` (or neither, letting `trigger` drive it) still works.
- **alert-dialog**: `ref = $bindable(null)` -> `forwardRef<HTMLDivElement, AlertDialogProps>`, so `AlertDialogProps` has no `ref` field; the panel element arrives through the component's ref channel, forwarded straight through `DialogSurface`.
- **artifact-card**: `actions?: Snippet` becomes `actions?: ReactNode` — pass JSX instead of a snippet; it is still rendered inside `.ft-artifact-actions` and still guarded from the card-wide open click.
- **artifact-card**: `class` prop is `className` (standard React rename); every Tailwind literal is copied verbatim.
- **artifact-card**: `ref` is not a prop: the Svelte `ref = $bindable(null)` becomes `forwardRef<HTMLDivElement, ArtifactCardProps>`, so the root element arrives through the ref channel.
- **autocomplete**: D-12: `useElementRef` costs one extra render at mount for both the input and the panel; lands before paint, not visible.
- **autocomplete**: D-1: `createPortal` renders into `document.body` instead of relocating a rendered node, so the panel is absent from server HTML (inert in practice — `open` starts false).
- **autocomplete**: D-2: `markSurfaceState` is not ported; `data-state` is an ordinary React attribute fed by `presence.surfaceState`. Same two emitted values, "open" and "closing".
- **autocomplete**: D-6: `dismissable`'s `active` is the plain boolean `ctx.open`; `exclude` keeps its getter form. `useAnchorPosition`'s return value replaces the source's `onPlacement` closure over two `$state` variables, seeded with the requested `bottom` / `start` exactly as the source seeds its own.
- **autocomplete**: Faithfully ported source bug: `data-align` is written as the static literal "start" on the panel even though the resolved align moves — the resolved value feeds only `transform-origin`.
- **autocomplete**: The `{#if open}` gate moves one level down: `AutocompletePanel` is rendered unconditionally and owns its own `usePresence(ctx.open)` clock. Hoisting the gate would put the panel's `Portal` in the same commit as the surface and silently skip the entrance animation (same reason `DialogSurface` hoists its Portal). A `Portal` with no children renders no DOM, so a closed autocomplete still costs nothing.
- **autocomplete**: The exiting panel holds an explicit snapshot of `suggestions` / `query` / `activeIndex`, refreshed on every open render and frozen while closing. Svelte gets this free by marking the closing `{#if}` branch inert (its scheduler skips inert effects); React re-renders an exiting subtree normally, and without the snapshot the most common close here — a keystroke whose query stops matching — would empty the list to a bare box mid-fade. Covered by the one PORT ADDITION test.
- **autocomplete**: `AUTOCOMPLETE_KEY` is a React context object (`createInternalContext`) rather than a `unique symbol`. Same public name and identity role; read by the panel with `.useRequired()`.
- **autocomplete**: `class` prop is `className` (PORTING.md API contract).
- **autocomplete**: `ref = $bindable` becomes `forwardRef<HTMLInputElement>`; `AutocompleteProps` carries no `ref` field. The forwarded ref is composed with a `useElementRef` because the panel needs the input NODE for its anchor and outside-click exclusion (convention C-1).
- **autocomplete**: `value = $bindable("")` becomes an internal copy that the `value` prop SEEDS and re-seeds during render whenever the consumer actually changes it. This keeps all three source-tested call shapes working off one implementation (consumer-owned value, `onValueChange` only, and a plain `value` the consumer never updates) — a strict controlled/uncontrolled split fails the third, which the source suite tests explicitly.
- **chat-message**: CHAT_MESSAGE_CONTEXT_KEY is a React context object (createContext<ChatMessageContext | undefined>(undefined)) instead of the Svelte Symbol context key; parts read it with useContext(CHAT_MESSAGE_CONTEXT_KEY) rather than getContext(KEY). Same exported name, same optional-read degradation outside a root. Follows the already-ported sources/ precedent.
- **chat-message**: ChatMessageAction's `onclick` prop is `onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void` — React naming and a synthetic event, so handlers receive the native event as `event.nativeEvent` (PORTING.md / NavbarLink precedent).
- **chat-message**: Relative timestamps are blank in server-rendered HTML and fill in during hydration, before the first paint. Svelte's `createNow` seeds itself with `Date.now()`, so its server HTML carries real labels; React's client has no way to reproduce the server's timestamp, so `useNow()` returns a not-started sentinel until the clock is retained in the layout phase and `formatRelativeTime` renders that as an empty string rather than a wrong label. Inherited from `useNow`; shared with `ThreadList` and `ToolTimeline`.
- **chat-message**: The snippet props (`avatar`, `actions`, `footer`, `children`) are ReactNode and are rendered on truthiness, so a deliberately falsy node (0, "", false) renders nothing where Svelte's `{#if snippet}` could never receive one.
- **chat-message**: Timestamp clock: the Svelte root builds a private createNow() and only starts it inside $effect while a valid timestamp is shown. React calls useNow() unconditionally (a hook cannot be conditional), so a ChatMessage rendered without a `timestamp` also joins the shared clock. Net cost is lower, not higher — useNow is one page-wide interval shared by every consumer, where the Svelte side paid one interval per message — and it still stops when the last consumer unmounts (asserted by the 'stops ticking once unmounted' test).
- **chat-message**: `class` is `className` on all four parts, and the Svelte `ref = $bindable(null)` on ChatMessage becomes forwardRef<HTMLElement, ChatMessageProps> (no `ref` prop). The three parts expose no ref, matching the Svelte API surface.
- **checkbox**: `bind:checked` becomes the standard controlled/uncontrolled split: uncontrolled by default (new `defaultChecked` prop seeds the initial state), controlled when `checked` is passed together with `onCheckedChange`.
- **checkbox**: `bind:indeterminate` becomes a prop that seeds local state and resyncs whenever the prop changes; any interaction that changes `checked` clears it locally — a controlled caller learns the cleared state through `onCheckedChange` and simply stops re-passing `true`.
- **checkbox**: `class` becomes `className` (merged onto the wrapping `<label>` via `cn()`, same literals and argument order).
- **checkbox**: `ref = $bindable(null)` becomes `forwardRef`, delivering the native `<input>` element through the standard React ref channel.
- **code-diff**: Root class `fancy-code-diff` is a PORT-ADDED anchor (PORTING.md styling rule 2): the Svelte <style> block had no root class, so all .ft-\* rules are anchored under it in code-diff.css.
- **code-diff**: Test transposition: `body().inert` property assertions became `hasAttribute("inert")` (jsdom has no inert IDL; matches sources/dialog tests), the user-select rule regex now matches the anchored selectors in code-diff.css, and the `await tick()` after rerender is unnecessary (RTL flushes effects).
- **code-diff**: `collapsed` bindable prop becomes `collapsed?: boolean` (master-switch seed, re-seeds on prop change) + `onCollapsedChange?: (collapsed: boolean) => void` reporting the aggregate a header click produces — the established pattern for bindable booleans in this package.
- **combobox**: React portals bubble SYNTHETIC events through the React tree where a Svelte-moved node's native events stop at `<body>` (inherited contract divergence D-1; inert in practice — `useDismissable` listens natively on `document`).
- **combobox**: The panel freezes `options`/`query`/`activeIndex` for the length of the exit, refreshed only while `ctx.open` is true. Svelte gets this free by marking the closing `{#if}` branch inert (its scheduler skips inert effects); React re-renders an exiting subtree normally. Load-bearing here because `close()` resolves the query back to the selected option's label in the same turn it flips `open`, which un-filters the list.
- **combobox**: The panel is rendered UNCONDITIONALLY where the source writes `{#if open}<ComboboxPanel />{/if}`; `ComboboxPanel` keeps its `<Portal>` mounted and gates only the panel `<div>` on `presence.mounted`. A Portal first mounting in the same commit as the surface resolves its container a layout effect too late and silently skips the entrance leg (same divergence the Dialog port records).
- **combobox**: `COMBOBOX_KEY` is a React context object built with the shared `createInternalContext` helper, not a Svelte `Symbol`. Read with `COMBOBOX_KEY.useRequired()`, provided with `<COMBOBOX_KEY.Provider>`. Same shape as SELECT_KEY / AUTOCOMPLETE_KEY / TIME_PICKER_KEY.
- **combobox**: `class` -> `className`; the Svelte `ref = $bindable(null)` becomes `forwardRef`, so `<Combobox ref={...} />` yields the `<input>` element.
- **combobox**: `data-state` is an ordinary React attribute carrying `presence.surfaceState`'s two values (contract divergence D-2); `markSurfaceState` / `onoutrostart` are not ported. `inert` is set by `usePresence` on the registered node rather than by Svelte's transition machinery.
- **combobox**: `value`: React has no `$bindable` channel, so the prop SEEDS an internal copy and re-seeds it whenever the caller actually changes it (the Select/TimePicker/Autocomplete house spelling). A caller that writes `value` back from `onValueChange` is fully controlled; one that never updates it still selects, submits and resolves-on-blur against the option actually picked, as in Svelte.
- **command-menu**: The portal-before-focus-trap ordering ceremony is gone: `createPortal` commits children before any effect runs, so the detached-`.focus()` hazard cannot recur (contract D-10).
- **command-menu**: `class` -> `className` (house rule for every port).
- **command-menu**: `data-state` is an ordinary React attribute carrying `presence.surfaceState` ("open" | "closing") instead of the Svelte static literal mutated by `markSurfaceState` — same DOM values, never "opening" (contract C-5 / D-2).
- **command-menu**: `empty: Snippet` -> `empty?: ReactNode` (no-argument snippet is just a node).
- **command-menu**: `icon: Snippet<[CommandItem]>` -> `icon?: (item: CommandItem) => ReactNode` (parameterised snippet becomes a render function).
- **command-menu**: `open` / `query` bindable -> controlled-or-uncontrolled props: an internal copy seeded from the prop and re-synced during render when the caller changes it; `onOpenChange` / `onQueryChange` are the only way a value gets back out (no two-way binding channel in React).
- **command-menu**: `ref = $bindable(null)` -> `forwardRef<HTMLDivElement, CommandMenuProps>`; the panel element is what the forwarded ref receives.
- **command-menu**: Filter/display/group pipeline and per-row match ranges recompute on every render, including the arrow-key re-renders the source caches through `$derived`/`{@const}`; identical output, no memoisation.
- **composer**: COMPOSER_CONTEXT_KEY is a `React.Context` object read with `useContext(...)`, not a `Symbol` passed to `getContext(...)`. The exported name and the `ComposerContext` shape are unchanged.
- **composer**: Composer: Svelte's `value = $bindable("")` becomes `value` + `onValueChange`; controlled when `value` is passed, internal copy when it is not. Same split for `attachments = $bindable([])` -> `attachments` + `onAttachmentsChange`.
- **composer**: Composer: passing `value` WITHOUT `onValueChange` freezes the draft outright (React cannot write a controlled value it was not handed back). The Svelte side keeps writing its local copy for an unbound `value`. `onValueChange` is effectively required whenever `value` is passed.
- **composer**: ComposerModelPicker: `value = $bindable()` becomes `value` + a new `onValueChange` prop (fires on every pick, changed or not). `onChange` keeps its Svelte semantics exactly — silent when the pick changes nothing.
- **composer**: Snippet props are ReactNode: Composer `children`/`accessory`, ComposerSubmit/ComposerToolbar/ComposerAttachments `children`, ComposerCommandMenu `empty`.
- **composer**: The context object is rebuilt on every root render (that rebuild is what re-renders the parts reading the draft), where Svelte published one object with live getters. A consumer that captures the handle and reads `value.current`/`attachments.current` later sees a snapshot; every command (`submit`, `stop`, `setValue`, `insertText`, `addFiles`, `removeAttachment`) and `textareaRef` are identity-stable and always reach the latest state.
- **composer**: `class` is `className` on every part (repo-wide convention).
- **composer**: ref: Composer / ComposerInput / ComposerCommandMenu declare `ref = $bindable(null)` on the Svelte side, so they are `forwardRef` here (form element / textarea / menu div respectively) — there is no `ref` prop. ComposerSubmit, ComposerToolbar, ComposerModelPicker, ComposerAttachments and ComposerAttachment expose no ref, matching the source.
- **context-menu**: ContextMenuRootContext.close() is typed with the shared MenuCloseOptions ({ returnFocus?, silent? }) instead of the Svelte side's narrower { returnFocus?: boolean }. `silent` is ignored (this family plays no sound), so behaviour is identical; the widening is what lets MenuContext.closeAll forward its options object unchanged, exactly as the Svelte source does at runtime.
- **context-menu**: ContextMenuTrigger is forwardRef<HTMLDivElement> and ContextMenuContent forwardRef<HTMLDivElement> (both Svelte sides declare `ref = $bindable(null)`); ContextMenu itself takes no ref, as in the source. Neither trigger nor content spreads rest props — the Svelte sources declare none.
- **context-menu**: Post-open focus is moved in a passive effect where the source moves it in a `tick()` microtask, so the panel paints one frame before the focus ring lands on the first or last item; the anchored entrance is still animating at that point.
- **copy-button**: StatusMorph's inline `style` string becomes a module-scope `CSSProperties` object (React accepts no style strings). The serialized attribute is equivalent — `width: 1rem; height: 1rem; font-size: calc(1rem - 1px); --ft-statusmorph-error: var(--ft-status-error, light-dark(...))` — and both assertions on that attribute pass unchanged.
- **copy-button**: The Svelte `<style>` block's two `:global()` wrappers are dropped in copy-button.css: plain CSS is already global, and both selectors (`.ft-copybtn--copied`, `.ft-copybtn--failed`) are root-class modifiers, so no port-added anchor class was needed.
- **copy-button**: `bind:state={morphState}` on StatusMorph becomes `state={morphState}` + `onStateChange={setMorphState}` — the two-way-binding stand-in the already-ported StatusMorph declares. Behaviour is identical: the morph's own `resetAfter` timer still writes "idle" back into CopyButton's state.
- **copy-button**: `children?: Snippet` becomes `children?: ReactNode`. The Svelte `{#if children}` / `children ? … : …` truthiness tests are kept verbatim as `Boolean(children)`, so a React children value of `0`, empty string or `false` reads as "no custom content" — the same reading the Svelte side gives a falsy snippet slot.
- **copy-button**: `class` prop becomes `className` (package-wide convention).
- **copy-button**: `ref = $bindable(null)` becomes `forwardRef<HTMLButtonElement | HTMLAnchorElement, CopyButtonProps>`, forwarded to the inner Button exactly as the Svelte source does.
- **copy-button**: `untrack(() => resetMs)` becomes `useConstant(() => resetMs)` (internals/dom/ssr.js), and `createCopy(resetWindow)` + `$effect(() => copyState.destroy)` becomes `useCopy(resetWindow)` (internals/use-copy.js), which owns arm/destroy. Same observable contract: the window is fixed at mount, a later `resetMs` change is ignored by both skin and glyph, and unmount cancels the pending timer (both asserted).
- **date-picker**: `bind:value` becomes the standard React controlled/uncontrolled split: `value` is controlled when the prop is passed (caller writes it back from `onValueChange`), uncontrolled with an internal copy when omitted
- **date-picker**: `data-state` on the panel is an ordinary React attribute carrying `presence.surfaceState` ("open" | "closing") instead of the source's imperative `markSurfaceState` transition handlers (register-wide divergence D-2); `inert` during exit is set by `usePresence`, not written by hand
- **date-picker**: `ref = $bindable` on the trigger button becomes `forwardRef` exposing the `<button>` element
- **date-picker**: `viewDate`/`focusedDate` start as `null` and are seeded on first open rather than with `dayOnly(new Date())` at construction (C-7: no `new Date()` in a render path); not observable — nothing reads either before `openPanel` seeds them and the live region is empty while closed on both sides
- **dock**: Context key: Svelte's `DOCK_CONTEXT_KEY = Symbol("dock-context")` becomes a React context object of the same name in types.ts. Neither barrel exports it, so the public API surface is unchanged.
- **dock**: Media queries go through `useMediaQuery`/`useReducedMotion` (useSyncExternalStore) instead of `createMediaQuery().start()` in an `$effect` — internals-contract divergence D-4. SSR and the hydration render still answer `false`/`false` (identical to the Svelte fallback), but on a client-only first render `magnify` is already correct instead of settling one effect pass later.
- **dock**: `DockContext.mouseX`/`mouseY` keep the exact `{ current: number }` shape, but the box is REBUILT by Dock on every pointer frame instead of being mutated in place — a mutated object is invisible to React and the new identity is what re-renders the icons.
- **dock**: index.ts re-exports the three components plus their Props types AND the `DataOrientation`, `Direction`, `DockContext` types, mirroring the Svelte index.ts exactly (a superset of the three components + Props types requested in the brief; DockProps references `Direction`/`DataOrientation`, so consumers need them).
- **dock**: One frame writes the pointer, the shelf-local spot (`--dock-x`/`--dock-y`) and the hover flag as a single state object, because an updater must stay pure. The shelf rect is read in the rAF callback before the state update, not inside it, so there is still one `getBoundingClientRect()` per frame and the output is identical.
- **dock**: The shelf's decorative CSS lives in colocated `dock.css`, with every rule anchored on the source's own `.dock-shelf` root class (`.dock-shelf .dock-spot`, `.dark .dock-shelf .dock-frame`, …). The icon rules live in `dock-icon.css`, anchored on `.dock-icon`. `:global(.dark)` becomes a plain `.dark` ancestor selector. The class names, custom property names and media blocks are verbatim.
- **dock**: `dockIconSize` and `DOCK_BASE_SIZE` are exported from DockIcon.tsx, the counterpart of the Svelte `<script module>`. Like the Svelte side, they are not re-exported from the folder index.ts.
- **drawer**: No portal-before-focus-trap ordering ceremony (contract divergence D-10): createPortal commits before effects, so the trap always focuses a connected node
- **drawer**: Per-frame drag offset lives in a ref with direct element.style writes instead of reactive state (group guidance); the spring-back class is applied via flushSync so the CSS transition and the transform reset land in the same frame, matching Svelte's batched flush
- **drawer**: Scroll lock is `useScrollLock(presence.mounted)` rather than an outro-delayed action destroy — identical release timing (page unlocks when the slide-out finishes)
- **drawer**: `bind:open` becomes the standard controlled shape: `open` prop + `onOpenChange`, with an internal copy re-synced during render (same pattern as Dialog) — a caller closing the drawer must do it via the prop, not a two-way binding
- **drawer**: `bind:ref` becomes `forwardRef` to the panel div; `class` becomes `className`; `children`/`footer` snippets become ReactNode props
- **drawer**: `data-state` is an ordinary attribute carrying `surfaceState`'s two values instead of a static literal mutated by `markSurfaceState` (contract divergence D-2); `inert` during the exit is set by `usePresence`, not the framework
- **drawer**: React adds an `ariaLabel` prop (no Svelte counterpart yet) so a title-less panel can carry an accessible name; the Svelte side is tracked to mirror it.
- **form-field**: Generated ids come from `useFancyId()` (React `useId()`) rather than `$props.id()`, so the seed's literal shape differs (`fui-«r0»-control` / `fui-:r0:-control` instead of Svelte's). Suffix contract is identical (`<base>-label` / `-description` / `-error`), and an explicit `id` prop produces byte-identical ids on both sides. Consequence, per C-6: a generated id must never be used as an unescaped CSS selector.
- **form-field**: `children` is `ReactNode` instead of a `Snippet`; `class` becomes `className`; the Svelte `ref = $bindable(null)` becomes `forwardRef<HTMLDivElement>` (all three per PORTING.md).
- **hover-card**: Resolved side/align come from `useAnchorPosition`'s return value (seeded with the requested values) instead of the `onPlacement` + `$state` pair, per the internals contract §3.1.
- **hover-card**: `markSurfaceState` is not ported (contract D-2): `data-state` is an ordinary attribute rendering `presence.surfaceState`'s two values, and `inert` during the exit is written by `usePresence` rather than by Svelte's outro machinery — observable DOM is identical.
- **hover-card**: `open = $bindable(false)` becomes the controlled/uncontrolled pattern used by Popover: internal state seeded from the prop, re-synced during render when the caller changes it, plus `onOpenChange`.
- **hover-card**: `ref = $bindable(null)` (trigger wrapper element) arrives via `forwardRef` instead of a bindable prop.
- **hover-card**: `trigger` snippet (Snippet<[descriptionId]>) becomes a render-prop function `(descriptionId: string | undefined) => ReactNode`, per the house precedent for parameterized snippets (Breadcrumb.item, ThreadList.item).
- **icon-button**: `children?: Snippet` becomes `children?: ReactNode`, still forwarded as Button's `iconStart` (not as Button's children), so the loading spinner replaces the icon exactly as in Svelte.
- **icon-button**: `class` prop is `className` (PORTING.md rename); Tailwind literals, SIZE_CLASSES/VARIANT_EXTRA_CLASSES tables and the `cn()` argument order are copied verbatim.
- **icon-button**: `onclick` is renamed `onClick` and typed `(event: React.MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => void` instead of the DOM `MouseEvent` — the same rename and typing the ported `Button` carries.
- **icon-button**: `ref = $bindable(null)` becomes `forwardRef<HTMLButtonElement | HTMLAnchorElement, IconButtonProps>` and is therefore not a member of `IconButtonProps` (the Svelte interface listed it).
- **image-generation**: Port addition, not consumer-visible in production: the mount effect carries a once-guard ref so React's development StrictMode double-invoke of mount effects cannot fire `onLoad` twice for an image that was already `complete` at mount. Production behaviour is identical to the Svelte `onMount`.
- **image-generation**: The Svelte `ref = $bindable(null)` prop becomes `forwardRef<HTMLDivElement>` — the root element ref is obtained with a React ref rather than a bound prop, so `ref` is absent from `ImageGenerationProps`.
- **image-generation**: `class` prop becomes `className` (standard PORTING.md rename; every other prop name, default and type is unchanged).
- **inline-citation**: Port-internal only, no consumer-visible effect: `open` is mirrored into a synchronous `openRef` alongside `setOpen`, because the Svelte handlers read a live `$state` while React handlers close over their render's value — the `onOpen`-once-per-appearance and grace-window branches depend on a fresh read.
- **inline-citation**: Test-only: the Svelte `InlineCitationHarness.test.svelte` becomes `InlineCitationHarness.tsx` (plain `.tsx`, so vitest does not collect it as its own suite — the same shape `SourcesHarness.tsx` already uses). It is not exported from `index.ts`.
- **inline-citation**: `class` -> `className` (package-wide convention).
- **inline-citation**: `preview` was `Snippet<[SourceData]>`; in React it is a render prop `preview?: (source: SourceData) => ReactNode` — a parameterised snippet cannot collapse to a bare `ReactNode`. Same call site (`preview(source)`), same truthiness test for the `border p-3` chrome.
- **inline-citation**: `ref = $bindable(null)` (typed `HTMLElement | null`) -> `forwardRef<HTMLElement, InlineCitationProps>`; the `ref` entry is therefore gone from the props interface. The forwarded ref is composed with the internal `useElementRef` marker ref, since the float anchor needs the same node.
- **input**: The Svelte `oninput` handler becomes React `onChange` (fires per keystroke, identical observable behaviour); while disabled, a synthetic input event additionally has the DOM value restored to the model value, mirroring the Checkbox port's guard.
- **input**: `bind:ref` becomes `forwardRef`, pointing at the native `<input>`.
- **input**: `bind:value` becomes the standard React controlled/uncontrolled split: `value` + `onValueChange` when controlled, new `defaultValue` prop (default "") for the uncontrolled initial value — a `value` prop passed alone now pins the input instead of seeding it.
- **input**: `class` becomes `className`; the `autocomplete` prop is typed as React's `HTMLInputAutoCompleteAttribute` instead of Svelte's `FullAutoFill` (same DOM token set).
- **input**: Input, Textarea, PasswordInput, SearchInput and NumberInput forward native attributes to the inner <input>/<textarea>; React onChange from rest runs after internal handling and onValueChange; readOnly/autoComplete/maxLength are accepted next to the lowercase props.
- **label**: Label: the Svelte `for` prop is `htmlFor` in React (JSX reserved-word convention); rendered DOM still carries the `for` attribute.
- **magnetic**: reduced motion is read via useReducedMotion() (useSyncExternalStore); the Svelte createReducedMotion().start() lifecycle has no counterpart (internals contract D-4) — observable behavior identical, including runtime flips tearing the field down
- **magnetic**: style merging: the inline --ft-magnetic-radius var merges into React's style object (a consumer-passed `style` prop is spread first, the var wins), instead of Svelte's style-attribute + style: directive merge
- **magnetic**: The halo `::before` rule is plain CSS at specificity (0,1,1) where the Svelte compiler emitted a scoped selector at (0,2,1), so a consumer rule of equal specificity can now win on source order and override `pointer-events: none` on the halo.
- **magnetic-field**: `class` → `className` (PORTING.md).
- **magnetic-field**: `MagnetPuck`'s `bind:position` is the controlled/uncontrolled pair `position` + `defaultPosition` + `onPositionChange` (already a Svelte prop); `MagneticField`'s `position` is a plain read-only prop in both.
- **magnetic-field**: `children` is a `ReactNode` on `MagneticField`, `MagneticItem` and `MagnetPuck` instead of a `Snippet`; the puck's custom face is its `children`.
- **magnetic-field**: `MAGNETIC_FIELD_KEY` is a React context object (`createContext`) instead of a Svelte context symbol; its value is the same framework-free hub, created once per field and never rebuilt.
- **magnetic-field**: All motion, measurement, spring stepping and the per-frame CSS variables live in the shared `magnetic-field-core.ts`, and the pointer and layout listeners in `magnetic-field-source.ts`, byte-identical to the Svelte copies; the components only create the core in an effect and forward props through `update()` and `updateItem()`.
- **magnetic-field**: `MagnetPuck` calls a consumer's `onPointerDown`, `onPointerMove`, `onPointerUp`, `onPointerCancel`, `onLostPointerCapture`, `onKeyDown` and `onBlur` and then runs its own handling (PORTING.md "Native attributes"); in Svelte the puck's own handlers replace a consumer's.
- **snowfall**: `class` → `className` (PORTING.md).
- **snowfall**: The engine is created with `releaseContext: false`: Strict Mode and Fast Refresh run the mount effect twice on the same `<canvas>`, and a lost WebGL context cannot be restored. Svelte and Vue keep the default and lose the context on unmount.
- **snowfall**: The stand-in background is rendered conditionally from a `ready` state instead of reading the engine reference in the template, since a ref change does not re-render.
- **string-lights**: `class` → `className` (PORTING.md).
- **string-lights**: The styles live in a sibling `string-lights.css` imported by the component, with the Svelte scoped rules anchored under the root class; the bulb and wire geometry comes from the shared `string-lights-core.ts`, byte-identical to the Svelte copy.
- **frost-glass**: `class` → `className` (PORTING.md).
- **frost-glass**: The engine is created with `releaseContext: false`: Strict Mode and Fast Refresh run the mount effect twice on the same `<canvas>`, and a lost WebGL context cannot be restored. Svelte and Vue keep the default and lose the context on unmount.
- **frost-glass**: The stand-in frost is rendered conditionally from a `ready` state instead of reading the engine reference in the template, since a ref change does not re-render.
- **frost-glass**: The blur layer's declarations are converted to a React style object (`-webkit-mask-image` becomes `WebkitMaskImage`) before they are applied.
- **ornament**: `class` → `className` (PORTING.md).
- **ornament**: The engine is created with `releaseContext: false`: Strict Mode and Fast Refresh run the mount effect twice on the same `<canvas>`, and a lost WebGL context cannot be restored. Svelte and Vue keep the default and lose the context on unmount.
- **ornament**: The stand-in sphere is rendered conditionally from a `ready` state instead of reading the engine reference in the template, since a ref change does not re-render.
- **gift-reveal**: `open` is no longer `bind:open`: it is the controlled/uncontrolled pair `open` + `defaultOpen` (default `false`) + `onOpenChange`, the same split as Switch.
- **gift-reveal**: `onopen` and `onclose` are named `onOpen` and `onClose`, following the package-wide camelCase convention for callbacks; they fire when the box starts to open or close, whoever changed the state.
- **gift-reveal**: `class` → `className` (PORTING.md).
- **gift-reveal**: The component forwards a ref to its root element, which the Svelte source does not expose; the styles live in a sibling `gift-reveal.css` imported by the component, with the Svelte scoped rules anchored under the root class.
- **smoked-glass**: `class` → `className` (PORTING.md).
- **smoked-glass**: The bindable `ref` becomes a forwarded ref to the root element, composed with the internal host ref.
- **smoked-glass**: `children` is a `ReactNode` instead of a `Snippet`; the styles live in a sibling `smoked-glass.css` imported by the component, with the Svelte scoped rules anchored under the root class.
- **smoked-glass**: The engine view and shape are held in state rather than in raw runes, so the update effects run again once the glass is attached; the engine and its shader are byte-identical to the Svelte copies.
- **smoked-date-reel**: `class` → `className` (PORTING.md).
- **smoked-date-reel**: The bindable `value` becomes a controlled `value`, an uncontrolled `defaultValue` and `onValueChange`; a controlled `null` shows today and submits nothing, as in Svelte.
- **smoked-date-reel**: The forwarded `ref` is the outer `role="group"` div, which is also where `className` lands; the glass host is the inner div, as in Svelte.
- **smoked-date-reel**: The wheel positions are React state, so the component re-renders on every animation frame while a wheel moves; the engine state lives in refs. The hidden form input has a no-op `onChange` so it stays validatable, and a form reset writes its value directly.
- **smoked-date-reel**: The styles live in a sibling `smoked-date-reel.css` imported by the component, with the Svelte scoped rules anchored under the root class; the forced-colors lens rule uses `!important` to beat the anchored glass-on rule.
- **smoked-sweep**: The bindable `phase` becomes an `onPhaseChange` callback.
- **smoked-sweep**: `sweep(onCovered?)` and `cancel()` are exposed through `useImperativeHandle` on a forwarded ref (`SmokedSweepHandle`); the component renders nothing, reads its options when `sweep()` is called, and aborts every pending sweep on unmount.
- **smoked-button**: `class` → `className` and `onclick` → `onClick` (PORTING.md).
- **smoked-button**: The bindable `ref` becomes a forwarded ref composed with the internal ref; its type is `HTMLButtonElement | HTMLAnchorElement`.
- **smoked-button**: The host element is tracked as state, so the glass re-attaches when the button becomes a link through `href`.
- **smoked-button**: A disabled or loading click calls `preventDefault` and `stopPropagation` on the synthetic event, which stops React ancestors' `onClick` but not other native listeners on the same node.
- **smoked-button**: The styles live in a sibling `smoked-button.css` imported by the component, with the Svelte scoped rules anchored under the root class.
- **smoked-group**: `class` → `className` and `tabindex` → `tabIndex` (PORTING.md).
- **smoked-group**: The bindable `ref` becomes a forwarded ref composed with the internal ref, on the group and on the item.
- **smoked-group**: The item re-registers with the group whenever its `disabled` prop changes, since a getter cannot be read reactively; the group keys shapes by element, so no shape is rebuilt.
- **smoked-group**: The group reads its members, orientation and reduced motion through a live ref, so the glass view is not rebuilt when props change.
- **smoked-group**: The group context is an internal React context; an item outside a group renders as a plain button.
- **smoked-group**: The development overflow warning (more than eight items) fires once, using the same local `process.env.NODE_ENV` check as Tooltip.
- **smoked-group**: The styles live in a sibling `smoked-group.css` imported by the group and the item, with the Svelte scoped rules anchored under the root classes.
- **navigation-menu**: D-12: `useElementRef` costs one extra render when the panel mounts (pre-paint, not visible).
- **navigation-menu**: D-1: `createPortal` renders the panel into `document.body` instead of relocating an already-rendered node; synthetic events still bubble through the React tree, which nothing here relies on.
- **navigation-menu**: D-2: `markSurfaceState` is not ported — `data-state` is an ordinary React attribute fed by `presence.surfaceState`, same two values (`"open"` / `"closing"`).
- **navigation-menu**: D-6: `useDismissable`'s `active` is the plain boolean `isOpen`; `exclude` keeps its getter form.
- **navigation-menu**: The panel's focus effect checks the node BEFORE consuming the request, where the source checks it after — `useElementRef` publishes the panel one commit after the branch mounts, so consuming on the null pass would spend the request on nothing. Same observable behaviour, one guard reordered.
- **navigation-menu**: `Portal` is hoisted above the `presence.mounted` gate, and `useAnchorPosition`'s return value replaces the source's `resolvedSide`/`resolvedAlign` state pair plus its `onPlacement` callback (DialogSurface's two contract divergences in shape).
- **navigation-menu**: `consumeFocusRequest`'s identity changes with the pending focus value (Svelte's implicit `$state` subscription has no React equivalent); `requestFocus`, `registerTrigger` and `setListRef` stay identity-stable. Observable behaviour is identical.
- **navigation-menu**: `onfocusout` becomes React's `onBlur` (which is `focusout` under React 17+ and still bubbles from a link inside the panel).
- **navigation-menu**: `value = $bindable("")` becomes a controlled-when-passed internal copy plus a live `valueRef` written eagerly by `setValue`, reproducing a `$state` assignment being visible to the very next statement.
- **number-input**: `bind:ref` becomes `forwardRef`, pointing at the native `<input>`.
- **number-input**: `bind:value` becomes the standard controlled/uncontrolled split: controlled via `value` + `onValueChange` when the `value` prop is passed (`null` counts as a value meaning empty), uncontrolled via `defaultValue` (default `null`) otherwise — matching the convention Input established.
- **number-input**: `class` becomes `className`.
- **number-input**: Input, Textarea, PasswordInput, SearchInput and NumberInput forward native attributes to the inner <input>/<textarea>; React onChange from rest runs after internal handling and onValueChange; readOnly/autoComplete/maxLength are accepted next to the lowercase props.
- **password-input**: Svelte's `await tick()` selection restore becomes a layout effect keyed on `revealed`: selection captured in the click handler, restored after the new `type` commits — same setSelectionRange(start, end, direction) call
- **password-input**: The closing icon layer gets `inert` set by usePresence's default during its 80ms exit (mirrors Svelte 5's own outro inert behaviour; both glyphs are aria-hidden so it is observable only as an attribute)
- **password-input**: The icon cross-fade's bidirectional `transition:` pair is reproduced with two `usePresence` clocks feeding the same `preset("fade")` through the WAAPI sampler — same 80ms micro duration, same reduced-motion duration-0 instant-swap path, both layers animate during the swap
- **password-input**: `bind:ref` becomes `forwardRef`, pointing at the native <input>
- **password-input**: `bind:value` becomes the controlled/uncontrolled split: `value` + `onValueChange` when controlled, new `defaultValue` prop when uncontrolled (same pattern as the Input port)
- **password-input**: `class` prop becomes `className` (standard port rename)
- **password-input**: handleInput's disabled guard additionally writes the model value back into the DOM (Input-port pattern) so a synthetic input on a disabled control cannot leave the visible text diverged from React's controlled value
- **password-input**: During the 80 ms icon cross-fade the two layers share one grid cell with no z-index, so paint order follows DOM order: the React layers sit in a fixed order (eye-off first, eye second) where the Svelte `{#if}`/`{:else}` always inserts the entering branch after the outgoing one, so the entering glyph paints on top in both directions there and in only one direction here. Both glyphs are aria-hidden and the overlap lasts 80 ms.
- **popover**: Inherited internals-contract divergences apply unchanged: D-1 (createPortal), D-2 (`data-state` is an ordinary attribute; `markSurfaceState` not ported), D-3 (focus-trap `onActivate` becomes the hook's return value), D-6 (`dismissable.active` is a plain boolean, not a getter), D-10 (no portal-before-focus-trap ordering), D-12 (`useElementRef` costs one extra pre-paint render at the panel's mount).
- **popover**: Ported as-is, not fixed: `data-align` publishes the REQUESTED alignment while `transform-origin` follows the RESOLVED one, exactly as the Svelte panel does.
- **popover**: `POPOVER_KEY` is a React context object (`React.Context<PopoverContext | undefined>`) where the Svelte side exports a `unique symbol` — same name, same role, read with `useContext(POPOVER_KEY)`. Matches the `MENU_KEY`/`SUB_KEY`/`DROPDOWN_MENU_KEY` precedent in the dropdown-menu port.
- **popover**: `Popover` renders `<PopoverContent>` unconditionally where the Svelte root wraps it in `{#if open}`. The panel owns its own mount clock (`usePresence`), which keeps it on screen for the exit, and hoisting it also lets its `Portal` resolve a container before the commit that opens the panel — mounting the portal in that same commit would leave `usePresence` with no attached node and silently skip the entrance. Same shape as the Dialog/DialogSurface port. No consumer-visible DOM difference: a closed popover still emits nothing.
- **popover**: `class` -> `className`, and the panel `ref` is the component's `forwardRef` channel rather than a `ref` prop (both `Popover` and `PopoverContent` declare `ref = $bindable(null)` on the Svelte side, so both get `forwardRef<HTMLDivElement>`).
- **popover**: `open` is an internal copy seeded from the prop and re-synced during render when the caller changes it (the React shape of `open = $bindable(false)`), not a strict controlled prop. Required for the source's own `open={false} + onOpenChange` call shape to still open itself.
- **pressable**: Svelte's suppressed `onfocusout` consumer prop becomes React's `onBlur` (both are the native bubbling focusout listener); the omitted handler props are the React camelCase names (onPointerDown/onPointerUp/onPointerCancel/onPointerLeave/onBlur/onKeyDown/onKeyUp).
- **radio-group**: Outside a RadioGroup, RadioGroupItem renders its input UNCONTROLLED (`defaultChecked={false}` instead of `checked={isChecked}`). React restores a controlled `checked={false}` immediately after the click and would undo the browser's own local check, which the Svelte source leaves standing. Observable behaviour matches Svelte; the prop shape does not.
- **radio-group**: RadioGroupItem's content fallback is `children != null ? children : (label ?? value)` where Svelte uses `{#if children}` truthiness — an explicitly falsy-but-present child (empty string, `false`) renders as-is instead of falling back to `label ?? value`.
- **radio-group**: Sound: `useSoundCue` forwards its optional `options` argument, so the singleton is called as `sound.play("select", undefined)` where the Svelte call site passes one argument. No behavioural difference; the transposed spy assertions record two args.
- **radio-group**: The generated `name` is `${useFancyId()}-name` (e.g. `fui-«r0»-name`) rather than `${$props.id()}-name`, so the literal string differs between packages. Same per-instance, SSR-stable guarantee.
- **radio-group**: `RADIO_GROUP_KEY` is a `React.Context` object rather than a `Symbol` context key — `useContext(RADIO_GROUP_KEY)` replaces `getContext(RADIO_GROUP_KEY)`. The exported name is unchanged (same convention as TOGGLE_GROUP_KEY).
- **radio-group**: `class` becomes `className` on both RadioGroup and RadioGroupItem.
- **radio-group**: `ref` is the forwardRef channel on both components, not a prop (Svelte declares `ref = $bindable(null)` on each: root `<div>` for RadioGroup, native `<input>` for RadioGroupItem).
- **radio-group**: `value` is controlled-when-supplied with internal state as the fallback (React has no `bind:`). A Svelte caller passing a plain, non-bound `value="a"` got a group that then updated itself; the React equivalent needs `onValueChange`. No `defaultValue` prop was added — this mirrors the ToggleGroup port exactly.
- **reasoning-panel**: Root anchor class `fancy-reasoning-panel` added as the first cn() token (PORTING.md styling rule 2 sanctioned addition) to scope the formerly compiler-scoped .ft-body/.ft-chevron/.ft-shimmer rules.
- **reasoning-panel**: `open` is not bindable in React: a changed `open` prop is adopted as the new state during render and announced through `onToggle` — same observable behaviour as a consumer writing to `bind:open`, but the component cannot push its automatic open/collapse back into a parent-held variable; a consumer holding `open` in state should update it from `onToggle`.
- **recommendation-card**: Svelte's `children` Snippet becomes React `children: ReactNode`; the `.ft-rec-detail` wrapper is still rendered only when children are present.
- **recommendation-card**: Svelte's post-decision `tick().then(() => resolvedRef?.focus())` becomes a `shouldFocusResolved` ref read by a no-deps `useEffect`, so focus still lands on `.ft-rec-resolved` after the footer swap (same observable behaviour, same ApprovalCard pattern).
- **recommendation-card**: `ref = $bindable(null)` becomes `forwardRef<HTMLDivElement, RecommendationCardProps>` (no `ref` entry in the Props interface), per PORTING.md.
- **recommendation-card**: `state` is `$bindable("open")` in Svelte; React exposes it as a controlled/uncontrolled pair — supply `state` + the new `onStateChange?: (state: RecommendationState) => void` prop to own the value, omit both and the card keeps it internally starting at "open". Same shape as the already-ported ApprovalCard.
- **scroll-anchor**: `class` prop is `className`; the `ref = $bindable` root ref is exposed via forwardRef (standard port mapping, no behavioral change).
- **scroll-anchor**: The initial pin-geometry read runs in a passive `useEffect` rather than Svelte's pre-paint `$effect`, so a region that mounts already overflowing shows the return pill one frame later; no behavioural difference.
- **search-input**: Focus returns to the input synchronously inside `clearValue()` before React commits the button's removal (Svelte removes the button in the same update); observable ordering is identical.
- **search-input**: The Svelte `in:pop` directive is reproduced with the motion contract's sampler: `runTransition` started from the clear button's ref callback at attach time (same pre-paint moment, same preset("scale") keyframes, same reduced-motion duration-0 fast path); no intro on the initial render, matching Svelte's local-transition rule. No `usePresence` — the source deliberately has no outro, and the button must leave the DOM in the same tick as the focus handoff.
- **search-input**: `bind:value` becomes the standard controlled/uncontrolled split: `value` (controlled) + `defaultValue` (uncontrolled initial) + `onValueChange` — same pattern as PasswordInput.
- **search-input**: `ref = $bindable(null)` becomes `forwardRef<HTMLInputElement>`; `class` becomes `className`.
- **select**: D-1 — `Portal` uses `createPortal` (renders into the target) instead of moving an already-rendered node, so the panel is absent from server HTML and React synthetic events still bubble through the React tree. Nil in practice: the panel is gated on an `open` that starts false, and no ancestor renders handlers over it.
- **select**: D-12 — `useElementRef` (convention C-1) costs one extra pre-paint render at mount for the trigger and for the panel.
- **select**: D-2 — `markSurfaceState` is not ported. `data-state` is an ordinary attribute carrying `presence.surfaceState` (`"open" | "closing"`, never `"opening"`, per C-5). Same emitted DOM as the source's imperative writes.
- **select**: D-6 — the dismiss layer's `active` is a plain boolean (`ctx.open`) where the source needed a getter. Semantics unchanged: the layer stays on the stack for its whole exit and stops being top of it the instant `open` flips.
- **select**: The `{#if open}` gate moves down one level: `Select` renders `<SelectPanel>` unconditionally and the mount gate is `presence.mounted` inside the panel, above which `Portal` is hoisted so its container is resolved before the commit that opens the surface. `open` still travels through the context exactly as in the source.
- **select**: `SelectPanel` is not exported from the folder's `index.ts` (matching the source barrel), and the context is exposed only internally as `SelectReactContext` / `useSelectContext` in `types.ts` — the source does not export `SELECT_KEY` from its `index.ts` either.
- **select**: `class` prop becomes `className` (PORTING.md API contract); `ref = $bindable(null)` on the trigger becomes `forwardRef<HTMLButtonElement>`, so `ref` is no longer a member of `SelectProps`.
- **select**: `value = $bindable("")` becomes the two-way prop pattern: an internal copy seeded from `value` and re-synced during render whenever the caller changes the prop. All three source call shapes (caller-owned value, `onValueChange`-only, plain value + callback) work off the one implementation, but there is no `bind:value` write-back — a caller that wants the value must read `onValueChange`.
- **sheet**: `bind:open` becomes controlled `open` + write-back via `onOpenChange` (internal copy re-synced in render, Drawer pattern)
- **sheet**: `bind:ref` becomes `forwardRef<HTMLDivElement>`
- **sheet**: `children`/`footer` snippets become ReactNode props
- **sheet**: `class` prop becomes `className`
- **sheet**: `data-state` is an ordinary reactive attribute carrying surfaceState's two values (contract D-2/C-5) instead of the source's static literal rewritten by markSurfaceState
- **sheet**: no portal-before-focus-trap ordering ceremony (contract D-10): createPortal commits before effects run
- **sheet**: scroll lock keyed on `presence.mounted` via useScrollLock instead of the action's outro-delayed destroy — same observable release timing
- **sheet**: React adds an `ariaLabel` prop (no Svelte counterpart yet) so a title-less panel can carry an accessible name; the Svelte side is tracked to mirror it.
- **skeleton**: Reveal fade is driven by usePresence with a duration-0 enter leg standing in for the Svelte exit-only transition — visually identical (overlay mounts at rest, fades 200ms JS_EASINGS.in, instant under reduced motion), but the overlay briefly carries the presence clock's inert handling during the fade, matching Svelte's native inert-while-outroing behaviour
- **skeleton**: style is a React CSSProperties object; the internal --ft-skeleton-phase custom property is merged into it (caller keys preserved, phase wins on collision) rather than written as a style: directive — same rendered style attribute
- **slider**: SliderHarness.tsx and SliderFieldHarness.tsx replace the .test.svelte harnesses (React components instead of Svelte rigs); not exported from index.ts, matching the Svelte originals' non-export.
- **slider**: value is not a true two-way bindable prop (React has no bind:); mirrors the Input.tsx pattern instead — value prop seeds internal state, resynced on prop identity change, corrected via onValueChange. Observable behavior is unchanged.
- **slider**: Slider: React's `onChange` (the native input event, forwarded after the internal update) fires on every input event, the React idiom. Svelte's `onchange` and Vue's `@change` fire once per committed value. Use `onValueChange` for the per-input value in all three.
- **sources**: Snippet props become ReactNode: `SourceCard.icon` is `ReactNode`, `SourcesList.item` is `(source: SourceData, index: number) => ReactNode`, and `Sources.children` is React `children`.
- **sources**: `SOURCES_CONTEXT_KEY` is exported as a `React.Context<SourcesContext | undefined>` object (read with `useContext`), not a Svelte `Symbol` context key. Name kept per the barrel contract.
- **sources**: `SourcesContext.open` keeps its `{ current: boolean }` box shape from the Svelte getter contract, but it is a snapshot on a context value rebuilt when `open`/`sources`/`listId`/`onToggle` change — not a live getter.
- **sources**: `class` is `className` on all four parts, per the package-wide rule.
- **sources**: `open` is controlled/uncontrolled rather than Svelte's `bind:open`: passing `open` makes the component controlled, so a consumer who passes `open` without acting on `onToggle` gets a list that no longer toggles on click (the Svelte bindable prop still flips its local copy).
- **status-morph**: No two-way binding in React: Svelte's `state = $bindable("idle")` becomes a plain `state` prop plus a new `onStateChange?: (state) => void` callback that fires when StatusMorph itself writes back to "idle" via the resetAfter timer. Callers who want the auto-reset to actually change what they render must wire onStateChange into their own state, unlike the Svelte bind:state contract which mutates the caller's variable automatically.
- **status-morph**: The Svelte StatusMorphHarness.test.svelte is not a separate file in the port — its role is filled by an inline Harness function component defined at the top of StatusMorph.test.tsx (React has no equivalent of importing a `.test.svelte` rig from a `.test.ts` file), so the matrix's two listed test files collapse into one .test.tsx, as instructed.
- **status-morph**: `ref = $bindable(null)` on the Svelte side is a forwardRef in React per PORTING.md C-4; no other ref-related behavior differs.
- **sticky-scroll**: Exiting frames are marked `inert` by usePresence's default, matching Svelte's own outroing-block inert marking.
- **sticky-scroll**: The `{#key panelIndex}` crossfade is rebuilt on usePresence + preset("fade") (per internals-api.md §5.1 row 1); an exiting frame freezes the panel content from the render BEFORE the index changed (the counterpart of Svelte freezing the outgoing keyed block's DOM), so during the one render where the swap is detected the still-live frame briefly shows the new index's content — invisible in practice (same commit, pre-paint swap).
- **sticky-scroll**: `children` is omitted from the rest-prop attribute surface: the Svelte source renders no children snippet, and a React children spread onto the root div would render where Svelte rendered nothing.
- **sticky-scroll**: `item`/`panel` snippets become render-prop functions `(item, index, active) => ReactNode` / `(item, index) => ReactNode`, per PORTING.md snippet mapping.
- **sticky-scroll**: activeIndex is controlled-when-passed (tabs precedent for `$bindable`): omit it for uncontrolled use; when passed, the parent must echo `onChange` back for internal activations (IO/focus) to take effect — Svelte's unbound-prop local-override semantics have no React counterpart.
- **sticky-scroll**: A panel frame interrupted mid-entrance reverses from its current opacity over a proportionally shortened duration rather than snapping back to full and restarting the fade, because `usePresence` owns one bidirectional leg per node where the Svelte source used a split `in:`/`out:` pair.
- **sticky-scroll**: `StickyScroll`'s exported type is restored by assertion, because forwardRef erases a render function's type parameter and ref-as-prop is React-19-only while the peer range includes 18; the same idiom restores the type parameter on the memoised internal row.
- **story-thread**: `class` → `className` (PORTING.md).
- **story-thread**: The thread's geometry, scroll handling and drawing live in the shared `story-thread-core.ts`, byte-identical to the Svelte copy; the component only creates it in an effect once the four refs exist, and forwards props and reduced motion through `update()`. `onReach` and `sound` are read through a live ref so a new callback never recreates the core.
- **story-thread**: `segments` defaults to a module-level empty array so the core re-measures only when the caller passes a new array.
- **streaming-text**: onComplete edge-detection runs in a useEffect (post-commit) rather than Svelte's untracked $effect body — observably equivalent (fires once on the true→false edge, never on mount), but React fires it after paint instead of synchronously during the reactive flush.
- **switch**: Switch: Svelte `bind:checked` becomes the standard controlled/uncontrolled split — uncontrolled by default with a new `defaultChecked` prop, controlled when `checked` is passed (pair with `onCheckedChange`).
- **tabs**: TabsTrigger: the `document.activeElement` sample is kept continuously by `handleFocus`/`handleBlur` (plus an activeElement read in the layout effect) because React has no pre-mutation phase equivalent to `$effect.pre`. Pre-existing in the port; unchanged by this fix.
- **tabs**: TabsTrigger: the focus reclaim waits for `focusedValue` to stop naming this trigger before acting, because React lands the unregister state update one render after the commit that disabled the button, where Svelte's cleanup has already completed by the time its effect body runs. Same observable behaviour; the flag is now consumed on the empty-registry answer too, so no reclaim can survive into a later re-enable.
- **tabs**: `TABS_KEY` is a `React.Context<TabsContext | undefined>` object (displayName "TabsContext") rather than the Svelte `unique symbol` context key — read it with `useContext(TABS_KEY)`. `TabsContext`'s `value`, `orientation`, `activation`, `variant` and `focusedValue` are plain readonly fields on an object the root rebuilds every render, not Svelte getters.
- **terminal-block**: No consumer-visible divergence: header snippet becomes ReactNode; ref becomes forwardRef per PORTING.md; autoscroll uses react/src/internals/use-autoscroll.js's useAutoscroll(node, options) hook (already implemented for this repo) instead of the Svelte `use:autoscroll` action, targeting the log div via useElementRef.
- **terminal-block**: TerminalBlockProps extends HTMLAttributes<HTMLDivElement> minus className and spreads ...rest onto the root div; the Svelte and Vue components forward native attributes to the same outer element, not to the inner log region.
- **text-roll**: Mid-roll DOM order inside the aria-hidden cell layer: exiting cells are appended after the current cells instead of holding their original sibling position (explicit grid-column/grid-row placement makes the painted result identical; only DOM inspection during the roll window can tell)
- **text-roll**: On a length-changing update the generation bump lands in a post-commit effect (mirroring the source's after-DOM-update $effect), so one committed frame may briefly reuse a positionally-matching node before the full re-roll — same two-phase behavior as Svelte, but the intermediate frame is a real React commit
- **text-roll**: rollIn/rollOut return the package's local TransitionSpec (delay always present) instead of svelte/transition's TransitionConfig — visible only to direct importers of roll-transitions.ts, which neither package exports from its index
- **text-roll**: On a `direction="auto"` reversal both legs of the same roll travel the same way, because the port resolves the direction before the leg orchestrator runs; the reference starts the outro with the previous direction, so its two glyphs cross.
- **text-roll**: A grapheme whose key returns while its old cell is still rolling out eases back from wherever the exit leg had got to, because the shared transition sampler hands the in-flight run to the reversing leg as its counterpart; the reference replays the whole entrance from fully hidden.
- **textarea**: The Svelte source's autoResize `$effect` runs as `useIsomorphicLayoutEffect` keyed [autoResize, value, rows], so the height write lands before paint exactly as Svelte's pre-paint effect does.
- **textarea**: `bind:value` becomes the standard controlled/uncontrolled split: uncontrolled by default (`defaultValue` seeds it), controlled the moment a `value` prop is passed with `onValueChange`.
- **textarea**: `class` becomes `className` (house-wide rename).
- **thinking-indicator**: `class` prop becomes `className`.
- **thinking-indicator**: `done` snippet becomes a `done?: ReactNode` prop.
- **thinking-indicator**: `ref = $bindable(null)` becomes `forwardRef<HTMLDivElement>`.
- **thinking-indicator**: `useElapsed`'s server snapshot is a deterministic `0`, so a server-rendered ThinkingIndicator shows "0s"; Svelte's `createElapsed({ since })` seeds from the server's wall clock, which no hydration render can reproduce. The live duration arrives in the layout phase, before the first paint.
- **thread-list**: A Svelte consumer passing a non-bound initial `activeId` and expecting clicks to still move the highlight must instead omit the prop (uncontrolled) or update it from `onSelect` — there is no defaultActiveId, matching the Tabs precedent.
- **thread-list**: Timestamps read `useNow()`'s shared module clock instead of a per-instance `createNow` — one interval per page, none under SSR. Relative timestamps are blank in server-rendered HTML and fill in during hydration, before the first paint. Svelte's `createNow` seeds itself with `Date.now()`, so its server HTML carries real labels; React's client has no way to reproduce the server's timestamp, so `useNow()` returns a not-started sentinel until the clock is retained in the layout phase and `formatRelativeTime` renders that as an empty string rather than a wrong label.
- **thread-list**: `bind:activeId` becomes the standard controlled/uncontrolled split: `activeId` is controlled when passed (pair it with `onSelect` to move the highlight); omit it and the list owns its own selection, reporting every pick through `onSelect`.
- **time-picker**: Apart from the active-slot reconciliation recorded below, behaviourally unchanged elsewhere: reduced-motion fast path, the `anchored` transition, `data-side`/`data-align` and `transform-origin` — `data-align` stays the statically requested "start" while `data-side` is the resolved one, the same asymmetry the source ships.
- **time-picker**: D-1: the panel is rendered into `document.body` with `createPortal` instead of a node moved by `use:portal`. Same resulting DOM, but synthetic React events from the panel still bubble through the React tree (inert here — dismissal listens natively on `document`).
- **time-picker**: D-2: `data-state` on the panel is an ordinary React attribute; `markSurfaceState` and the `onintrostart`/`onoutrostart` handlers are not ported. Same DOM output ("open" then "closing").
- **time-picker**: Open-time scroll: `tick().then(() => scrollActiveIntoView(index))` becomes a parked pending-index ref paid out by an effect keyed on `[panelNode, open]` (the panel mounts a commit later under presence, and a reopen can reuse the same node).
- **time-picker**: The Svelte `{#if open}` around `<TimePickerPanel>` moves INSIDE the panel as a `usePresence` mount gate: `TimePicker` renders `<TimePickerPanel>` unconditionally so the portal target is resolved before the opening commit and the panel survives its own exit.
- **time-picker**: `TIME_PICKER_KEY` (a `unique symbol`) becomes `TimePickerReactContext` + `useTimePickerContext` in `types.ts`; like the Svelte barrel, `index.ts` does not export it.
- **time-picker**: `TimePickerPanel`'s `class`/`ref` props survive as `className` + `forwardRef`, but the component is not exported from `index.ts` (matching the Svelte barrel).
- **time-picker**: `class` prop is spelled `className` (PORTING.md API contract).
- **time-picker**: `ref = $bindable(null)` on the trigger becomes `forwardRef<HTMLButtonElement, TimePickerProps>`; the exposed element is still the `<button>`.
- **time-picker**: `value` (`$bindable(null)`) becomes a controlled `value` prop plus `onValueChange`; the component keeps an internal copy re-synced during render when the caller changes the prop, so controlled and uncontrolled use both work off one implementation — there is no two-way binding.
- **time-picker**: React re-resolves the highlighted slot onto the same TIME when `step`, `min` or `max` change the grid (and therefore scrolls an open panel); the Svelte source keeps the raw numeric index, which can leave `aria-activedescendant` citing a removed row.
- **time-picker**: TimePicker formats its trigger and slot labels with Intl.DateTimeFormat and the runtime's default locale when `locale` is omitted, so a server render and its hydration can produce different text; pass an explicit `locale` for SSR-stable output.
- **tool-timeline**: Svelte source has no rest-prop spread on the root div, so the React port matches it exactly (no ...rest) rather than adding one speculatively.
- **tool-timeline**: Svelte's `item` Snippet<[ToolTimelineItemData, number]> prop becomes a render-prop function `(item, index) => ReactNode` per PORTING.md snippet-to-ReactNode mapping.
- **tool-timeline**: Relative timestamps are blank in server-rendered HTML and fill in during hydration, before the first paint. Svelte's `createNow` seeds itself with `Date.now()`, so its server HTML carries real labels; React's client has no way to reproduce the server's timestamp, so `useNow()` returns a not-started sentinel until the clock is retained in the layout phase and `formatRelativeTime` renders that as an empty string rather than a wrong label.
- **tool-timeline**: The root `cn()` argument order differs from the Svelte class/class: emission order (compact class before className, where Svelte emits className then class:); class order affects neither specificity nor matching.
- **tooltip**: The bubble is rendered through the `Portal` component (createPortal) instead of the node-moving `use:portal` action — same resulting DOM under document.body (contract divergence D-1, inert here).
- **tooltip**: The dev-only focusable-trigger warning gates on `process.env.NODE_ENV !== "production"` instead of `import.meta.env.DEV` (same pattern as fluid-cursor/fireworks-hdr).
- **tooltip**: The in-only entrance is a bare `runTransition` in a layout effect (no `usePresence`): the source uses `in:anchored` with no outro, so close/unmount stays instant.
- **tooltip**: Trigger and bubble hover/focus listeners are attached natively via addEventListener (mirroring the source's imperative wiring and real pointerenter/pointerleave events) rather than React synthetic props — React's enter/leave plugin synthesises those from pointerover/out.
- **tooltip**: `class` prop becomes `className`; the bindable `ref` (trigger wrapper span) arrives via forwardRef per PORTING.md.
- **voice-input**: No `mounted` state: a React effect never runs on the server, and the canvas node arrives through `useElementRef`, which together give exactly the guarantee the Svelte flag existed for. Not consumer-visible.
- **voice-input**: No `untrack()` around the reduced-motion still frame and the ResizeObserver repaint — there is no reactivity graph to escape. The same guarantee (incoming `samples`/`demo` cannot restart the loop) comes from reading them through `useLiveRef` instead of effect dependencies. Effect deps are `[active, canvasEl, barHeight, color]`, matching the Svelte effect's tracked set exactly.
- **voice-input**: The `ref = $bindable(null)` prop is gone; the root `HTMLDivElement` arrives through `forwardRef` (PORTING.md / C-4).
- **voice-input**: `active` is no longer `bind:active`: it is the controlled/uncontrolled pair `active?: boolean` + `onActiveChange?: (active: boolean) => void` (added prop). The component keeps its own copy either way and re-syncs it in the render path when the prop changes, so every observable behaviour the Svelte tests assert is preserved — a supplied `active` opens/closes the panel, a button-driven change closes it even when `active` was passed and no callback is wired, and an externally driven change still fires no callback. Mirrors the Dialog/ApprovalCard convention already in the package.
- **voice-input**: `class` → `className` (PORTING.md).
- **voice-input**: `samples` is a prop in React, so a consumer bridging a 60 Hz audio pipeline re-renders the component and reconciles the panel subtree once per frame; the Svelte source reads `samples` inside the untracked rAF callback and re-renders nothing. The rAF loop itself is unaffected — `samples` is read through a live ref, so the canvas effect never restarts.

- **approval-card**: onApprove/onDeny receive the committed decision as an argument — React batches the onStateChange parent update, so the argument is the only synchronously-committed signal (Svelte writes through bind:state and needs none).
- **code-diff**: inert is written to the collapsed views imperatively via internals/dom/use-inert-attribute (React 18 drops the boolean JSX prop); absent from server HTML where Svelte SSRs it. A local DiffBody sub-component hosts the hook — markup unchanged.
- **compare**: `label` (default "Comparison slider") is the accessible name, as on the Svelte side; the older React-only `ariaLabel` prop still works as a deprecated alias, and `label` wins when both are given.
- **compare**: A burst of pointer moves within one frame commits once (and a pending move frame is dropped on unmount); the Svelte side schedules and commits each move.
- **compare**: The autoplay loop is started once: the Svelte source starts it twice (onMount plus the $effect tracking hover and drag), so two rAF loops run there and `onpercentagechange` fires twice per frame. The divider position is identical on both sides, but a consumer counting or debouncing that callback sees half the invocations here.
- **dock**: While the pointer is inside the dock every animation frame produces a new context value, so the Dock root and every DockSeparator re-render and re-run their `cn()` calls where Svelte mutates two `{ current }` boxes and re-renders neither; visual output is identical.
- **dropdown-menu**: Tab/Shift+Tab return focus to the trigger before the browser continues traversal; the source passes returnFocus: false and leaves focus in a portalled panel, wrapping traversal to the body.
- **dropdown-menu**: Post-open focus is moved in a passive effect where the source moves it in a `tick()` microtask, so the panel paints one frame before the focus ring lands on the first or last item; the anchored entrance is still animating at that point.
- **file-upload**: The native file input is reset on picker-open (not on change) so `name`/`required` see a real FileList; `removeFile` clears it again when a removal invalidates it. A cancelled picker leaves the input empty while the row list keeps the earlier pick; dropped files never feed the native input, as in the Svelte source.
- **glow-border**: the style custom properties, including the --gb-metal-_ and --gb-glint-_ gradients, are built as a React style object during render, so they are in the server HTML. The Svelte source emits one raw CSS string, so the byte order differs but the rendered result is the same. `:global(.dark) .glow-border` becomes `.dark .glow-border`, and the compiler-scoped `.animate-glow` rule and its reduced-motion override are anchored as `.glow-border.animate-glow`.
- **inline-citation**: a scheme-less host like docs.example.dev/guide is promoted to https:// before sanitizing, matching SourceCard and WebSearch; genuine relative paths pass through.
- **link**: The new-tab announcement and the safe-`rel` tokens are gated on the RESOLVED target, not on the bare `external` flag, so an `external` link whose `target` is overridden to `_self`/`_parent`/`_top` stays silent and keeps the caller's own `rel`; the Svelte source announces a new tab whenever `external` is set.
- **logo-cloud**: the four cloned marquee tracks carry aria-hidden and empty alt, so assistive tech hears the brand list once; the Svelte source announces all five copies.
- **matrix-rain**: column pitch is glyphSize / density where the Svelte source uses glyphSize \* density; the source README documents "higher = more, narrower columns" and contradicts it in code — the port honors the documented contract.
- **matrix-rain**: The React wrapper now drives the shared framework-free engine (`matrix-rain-core.ts`, a byte-identical copy of the Svelte core) instead of re-implementing the rain inline; the core's own test file is copied byte-for-byte as well. A `glyphSize`, `density`, `seed` or reduced-motion change starts a fresh engine with a freshly seeded stream (the Svelte wrapper relayouts in place and keeps drawing from the same stream), while `color`, `speed` and `fadeOpacity` are pushed into the running engine. The wrapper also observes the canvas and forwards on-screen changes as the engine's `visible` option, so the loop stops while the rain is scrolled out of view.
- **matrix-rain**: `density` keeps its documented meaning here (higher = more, narrower columns; column pitch `glyphSize / density`): the wrapper hands the shared engine the reciprocal, since the engine multiplies (`glyphSize * density`) as the Svelte and Vue packages do. One edge follows from the engine's own floor on that value: above `density = 10` the column count is capped, where the component used to keep adding columns less than two pixels apart.
- **reasoning-panel**: inert applied imperatively via use-inert-attribute (React 18 compatibility); absent from server HTML where Svelte SSRs it.
- **scroll-progress**: an element target is observed with ResizeObserver + MutationObserver; the source listens for a resize event elements never fire, so async content growth left the bar stale.
- **sources**: collapsed source lists get inert imperatively via use-inert-attribute (React 18 compatibility); absent from server HTML where Svelte SSRs it.
- **sources**: `SourcesList` applies `inert` to a collapsed list imperatively through internals/dom/use-inert-attribute rather than as a JSX attribute (React 18 drops `inert={true}`, React 19 rejects `inert=""`); it is absent from server HTML where Svelte SSRs it, and the transposed assertion checks `hasAttribute("inert")` instead of the Svelte test's `.inert` IDL property, which jsdom does not implement.
- **tooltip**: aria-describedby appends the tooltip id to the trigger&#39;s existing list and removes only its own id on close; the source overwrote and then deleted the whole attribute.
- **anchor-position**: The anchor-position core sizes the floating element from `offsetWidth`/`offsetHeight`, falling back to `getBoundingClientRect()` when those read zero; the Svelte core reads the rect unconditionally. React needs the layout box because the presence clock pins the entrance transform one commit before the position hook receives the node, and a painted measurement would place every anchored panel 8% of its own size off its anchor and leave it there.
- **anchor-position**: The anchor-position core clears the inline position it wrote when the handle is destroyed, so a `useAnchorPosition` surface with `enabled: false` returns to normal flow rather than staying pinned at its last computed coordinates; the Svelte action leaves the styles in place.
- **focus-trap**: The React focus trap treats a control under a `display: none` ancestor as non-focusable, where the Svelte trap checks the control's own computed style only — so initial focus and Tab cycling can select different elements in the two packages.
- **listbox**: `setActive` additionally rejects an index outside `0..count()-1`, so an out-of-range index is silently refused where the Svelte core commits it and leaves `aria-activedescendant` naming a row that does not exist.
- **useComposedRefs**: `useComposedRefs` never returns a ref cleanup. Detach happens on the `null` call, which is the one channel both React 18 and React 19 support; a returned function is a dev-console error on React 18.
- **useFloat**: `attachFloat().destroy()` strips `position`, `top`, `left`, `width`, `visibility` and `data-placement` from the node, where the Svelte `float` action leaves all of them in place.
- **useElapsed**: `useElapsed`'s server snapshot is a deterministic `0`; Svelte's `createElapsed({ since })` seeds from the server's wall clock, which no hydration render can reproduce. The live duration arrives in the layout phase, before the first paint.
- **canvas components**: MosaicGlow, MatrixRain, FlickeringGrid, Sparkles and LiquidText set up their canvas and paint the first frame in a passive effect, so the host can show one frame of the flat background before the artwork appears — including under `prefers-reduced-motion`, where that first paint is the only paint. Svelte's `onMount` runs before the browser paints. A package-wide phase choice, with no functional loss.
- **cameleon**: The retro-OS component kit that the Svelte package publishes on its own `cameleon/retro-kit` subpath (18 components, the accent vocabulary, and the `--r-*` token layer in `kit.css`) has no React equivalent and none is planned. `fancy-ui-react` declares the `./cameleon` subpath and nothing beneath it, and there is no `./cameleon/*` wildcard for reaching a single skin; `retroOsSkin` itself ships and skins the cameleon primitives normally.
- **cameleon**: `setSkinContext` is not exported. `<FancyProvider>` is the setter. For a subtree that must be skinned without the provider's wrapper `<div>`, the barrel exports `SkinReactContext` instead, per the `FooReactContext` naming rule. A caller taking that path supplies the token variables, `data-skin`, `.dark` and the webfont links itself, since those live on the element it is skipping.
- **registry**: The Svelte barrel's registry family (`registry`, `categories`, `categoryLabels`, `categoryDescriptions`, `getAllComponents`, `getComponent`, `getComponentsByStatus`, `getComponentsByCategory`, `getComponentsGroupedByCategory`, `getComponentsGroupedByStatus`, `searchComponents`, `getStats`, `hasComponent`, `getComponentCategory`) is docs-site tooling and is not ported; there is no `react/src/registry.ts`.
- **subpaths**: No per-component subpaths: import from the package root. The build preserves modules, so a bundler shakes out what you do not use; a wildcard would freeze `dist/`'s folder layout as public API.
- **cn**: `cn` (clsx + tailwind-merge) is a root export of `fancy-ui-react`; the Svelte package keeps it internal.
- **animated-testimonials**: The pending 300 ms navigation clamps to index 0 when the collection empties mid-flight, and the wrap reads the live length rather than the one captured when the button was pressed; the Svelte source computes `% 0` = NaN and stays broken once items come back.
- **animated-testimonials**: Autoplay pauses on keyboard focus inside the region as well as on pointer hover, and does not start at all under `prefers-reduced-motion` — temporarily ahead of the Svelte source, which mirrors it next.
- **button**: `onclick` is renamed `onClick` and typed with React's synthetic MouseEvent, matching the event-prop casing NavbarLink, Sidebar, ChatMessageAction, Toggle and ToggleGroupItem already use.
- **chat-panel**: ChatEmptyState's `icon` fallback uses `??`, so a nullish `icon` falls back to the default sparkle but a falsy-but-defined node such as `icon={false}` or `icon={""}` renders an empty decorative span where the Svelte `{#if icon}` branch still draws the sparkle; pass `undefined` to get the default mark.
- **compare**: The beam/autoplay/glide loops read live values from refs that mirror the state; the observable behaviour is the same as the reference's closures reading $state.
- **compare**: compare.css anchors every component rule under the root `.compare` class, because plain CSS is global where the reference's rules were compiler-scoped. Class names, keyframes (cmp-pulse, cmp-spin), @property --cmp-angle and custom properties are unchanged.
- **compare**: Compare no longer renders StarField, matching the reference. StarField is still exported on its own, as the Svelte index does.
- **container-text-flip**: ContainerTextFlipProps extends HTMLAttributes<HTMLParagraphElement> and spreads rest onto the root `<p>`, like the Svelte and Vue components; the inherited `children` is type-accepted and dropped.
- **flip-card**: `bind:flipped` becomes a seed-and-resync prop: `flipped` sets the starting face on mount, and a later change to it turns the card the rest of the way, calling `onFlip` as Svelte does; internal flips report only through `onFlip` (pass both for two-way behaviour).
- **flip-card**: Svelte's `onflip` callback is named `onFlip`, following the package-wide camelCase convention for callbacks; same signature, fires at the same times.
- **flip-card**: The `inert` attribute on the hidden face is written by `useInertAttribute` at commit, not rendered inline, because no JSX spelling works on both React 18 and 19; it is therefore missing from server HTML until hydration.
- **flip-card**: React's onBlur bubbles (it listens to focusout), so the handler ignores blurs whose target is not the card root. This keeps the Svelte behaviour, where the non-bubbling root blur listener does not fire when focus leaves from a control inside a face, so the card stays on its back in that case.
- **gradient-button**: GradientButton forwards a ref to the underlying `<button>` even though the Svelte source declares no bindable ref; additive only, recorded rather than removed.
- **interactive-hover-button**: forwardRef to the <button> kept although the Svelte source exposes no bindable ref (pre-existing React API, same as the other button ports).
- **interactive-hover-button**: The React tests keep four sound tests (press cue on click, silent by default, silent while disabled, silent on hover) that the Svelte test file does not have; the sound behaviour is identical.
- **letter-pullup**: LetterPullupProps extends HTMLAttributes<HTMLDivElement> and spreads rest onto the root div, like the Svelte and Vue components (`class` still styles each letter).
- **marquee**: `ReviewCardProps` is exported as a named type from the folder barrel; the Svelte README states the prop shape is deliberately not re-exported, so a consumer writing their own card need not match it.
- **marquee**: The per-instance conveyor state (engaged flag, eased factor, live animations, rAF id, resume point) lives in one lazily created ref object instead of loose component-scoped variables. `speed` and `pauseOnHover` are mirrored into it from effects, so an enter or leave event reads the value from the last commit. The easing maths are unchanged: time constant 140 ms, settle epsilon 0.002, dt capped at 64 ms.
- **marquee**: The Svelte `onfocusin`/`onfocusout` handlers map to React `onFocus`/`onBlur`, which React attaches as focusin/focusout. The relatedTarget containment check is kept as-is.
- **marquee**: The compiler-scoped rules are anchored on the source's own root class `.marquee`, as `.marquee > .animate-marquee` and `.marquee.marquee-fade`, and the ReviewCard rules on `.review-card`. The `.marquee.marquee-upgraded > …` override is kept more specific than the base keyframe rule, so the cascade result matches the Svelte scoped output.
- **marquee**: ReviewCard's style block ships as its own colocated `review-card.css`, imported by ReviewCard.tsx, so the card is styled even when it is used without a Marquee. `:global(.dark) .review-card` becomes `.dark .review-card`.
- **number-ticker**: Duration and delay are captured when the animation starts; the Svelte source re-reads both props each frame, so a mid-animation duration change re-times the count there and not here.
- **number-ticker**: The re-animate effect depends on the animation target only; the Svelte $effect also re-runs on displayValue and on delay, so a delay-only change restarts the count in Svelte and not in React.
- **pixel-loader**: PixelLoaderProps extends HTMLAttributes<HTMLDivElement> and spreads rest onto the root, like the Svelte and Vue components. `role="status"` and `aria-live` stay managed. A consumer `style` is merged after the component's own, so it can override the `--ft-pixel-*` custom properties.
- **ripple-button**: Port-added `ref`: RippleButton is a forwardRef publishing the root `<button>`, which the Svelte source does not expose; the consumer's ref is composed through `useComposedRefs`, so it attaches once and is never churned by the ripple state.
- **ripple-button**: inner `.ripple-hover` / `.ripple-animation` rules are anchored under the source's root class `.ripple-button`, since plain CSS is global.
- **shimmer-button**: React keeps forwardRef<HTMLButtonElement> (pre-existing public API); the Svelte source exposes no bindable ref.
- **toast**: The per-toast entrance and exit are owned by `<Toaster>`'s per-item presence clock rather than by `<Toast>` itself, so a `<Toast>` rendered directly outside a `<Toaster>` is static where the Svelte one still plays its 300 ms rise in and 200 ms sink out.
- **toast**: A dismissed toast is `inert` for the length of its exit (the presence clock's default), so its Retry and Dismiss buttons stop answering clicks and focus inside it is released; the Svelte toast root carries no `inert` and stays interactive until the outro destroys it.
- **tracing-beam**: Per-frame spring values are written straight to the root as --tb-progress from the rAF loop instead of round-tripping through state, so the component and its children never re-render while the lamp moves; marker lit flags are re-derived per frame and committed only when one actually flips.
- **tracing-beam**: A markers, readingLine or reduced-motion change after mount re-measures synchronously in the layout effect; the Svelte $effect defers the same re-measure with queueMicrotask. Same result, one tick earlier.
- **typing-indicator**: TypingIndicatorProps extends HTMLAttributes<HTMLDivElement> and spreads ...rest onto the root div, like the Svelte and Vue components. `role="status"` and `aria-live="polite"` are no longer overridable, and the component's own `--ft-typing-*` styles win over a consumer `style`.
- **smoked-tabs**: `class` → `className` (PORTING.md).
- **smoked-tabs**: The bindable `value` becomes a controlled `value`, an uncontrolled `defaultValue` and `onValueChange`.
- **smoked-tabs**: The forwarded `ref` is the root `div`; a consumer `onKeyDown` runs before the internal handler, where the Svelte component's own handler overrides a consumer `onkeydown`.
- **smoked-tabs**: The styles live in a sibling `smoked-tabs.css` imported by the component, with the Svelte scoped rules anchored under the root class.
- **smoked-switch**: `class` → `className` (PORTING.md).
- **smoked-switch**: `bind:checked` becomes `checked`, `defaultChecked` and `onCheckedChange`, controlled or uncontrolled.
- **smoked-switch**: The bindable `ref` becomes a forwarded ref to the native input.
- **smoked-switch**: A consumer `onKeyDown`, `onKeyUp`, `onBlur` and `onPointerDown` run alongside the internal handlers; the Svelte component's own handlers override them.
- **smoked-switch**: The springs, the frame loop and the shape handles live in one mount effect that exposes an API ref to the prop effects; the styles live in a sibling `smoked-switch.css` imported by the component.
- **smoked-checkbox**: `class` → `className` (PORTING.md).
- **smoked-checkbox**: `bind:checked` becomes `checked`, `defaultChecked` and `onCheckedChange`; `indeterminate` seeds local state, a prop change resyncs it and any interaction clears it.
- **smoked-checkbox**: The bindable `ref` becomes a forwarded ref to the native input.
- **smoked-checkbox**: A consumer `onKeyDown`, `onKeyUp`, `onBlur` and `onPointerDown` run alongside the internal handlers; the Svelte component's own handlers override them.
- **smoked-checkbox**: The styles live in a sibling `smoked-checkbox.css` imported by the component.
- **smoked-slider**: `class` → `className` (PORTING.md).
- **smoked-slider**: `value` seeds local state and a new prop value resyncs it, as in the React Slider; there is no `defaultValue`.
- **smoked-slider**: The bindable `ref` becomes a forwarded ref to the native range input.
- **smoked-slider**: The thumb position is written to `--fancy-smoked-slider-at` straight from the frame loop instead of through state; the server markup carries the initial value.
- **smoked-slider**: The styles live in a sibling `smoked-slider.css` imported by the component.
- **smoked-accordion**: `class` → `className` (PORTING.md).
- **smoked-accordion**: The bindable `value` becomes `value`, an uncontrolled `defaultValue` and `onValueChange`; the bindable `ref` becomes a forwarded ref on the root, item, trigger and content.
- **smoked-accordion**: React renders `hidden="until-found"` as a plain `hidden`, so the closed region carries the plain attribute in the server markup and a layout effect sets `until-found` before paint; the `beforematch` listener is attached natively.
- **smoked-accordion**: Items register in an effect, and a change to an item's disabled state registers it again; the context is memoised.
- **smoked-accordion**: The styles live in a sibling `smoked-accordion.css` imported by the component, with the Svelte scoped rules anchored under the root class.
- **smoked-toast**: `class` → `className` (PORTING.md).
- **smoked-toast**: The rune store becomes a module-level store in `smoked-toast.ts` read through `useSyncExternalStore`, with empty server snapshots; `smokedToast` returns an empty string without a `window`.
- **smoked-toast**: The forwarded `ref` is the fixed toaster host, which exists only while that toaster is the active one; the toaster renders through the library's `Portal`, so the server markup is empty.
- **smoked-toast**: Springs, motions and timers live in one constant bag of refs, and the toast list is kept in state and mirrored in a ref updated at the same moment; the pointer and focus handlers use `onPointerOver`, `onPointerOut`, `onFocus` and `onBlur`.
- **smoked-toast**: The styles live in a sibling `smoked-toast.css` imported by the component, with the Svelte scoped rules anchored under the toaster class.
- **slide-to-confirm**: `class` → `className` (PORTING.md).
- **slide-to-confirm**: The bindable `ref` becomes a `SlideToConfirmHandle` (`reset()` and a read-only `element`) exposed through `useImperativeHandle`; the type is exported.
- **slide-to-confirm**: The styles live in a sibling `slide-to-confirm.css` imported by the component, with the Svelte scoped rules anchored under the root class.
- **slide-to-confirm**: `requestSubmit` runs from an effect once the hidden input has committed, where Svelte awaits `tick()`; the drag phase is kept in a ref for the synchronous state machine and mirrored in state for rendering.
- **smoked-input**: `class` → `className` (PORTING.md); `autocomplete` and `readonly` also accept their React spellings `autoComplete` and `readOnly`.
- **smoked-input**: The bindable `value` becomes a controlled `value`, an uncontrolled `defaultValue` and `onValueChange`; the bindable `ref` is a forwarded ref to the native input.
- **smoked-input**: The styles live in a sibling `smoked-input.css` imported by the component, with the Svelte scoped rules anchored under the root class.
- **smoked-input**: The pointer listeners that keep the rim lit while the field is focused are registered after the shape is added, as the engine drops the hover on `pointerleave`; the invalid shake is armed by a ref so a mount never shakes, Strict Mode included.
- **smoked-search**: `class` → `className` (PORTING.md).
- **smoked-search**: The bindable `query` and `value` become controlled props, uncontrolled `defaultQuery` and `defaultValue`, and `onQueryChange` and `onValueChange`; the bindable `ref` is a forwarded ref to the input.
- **smoked-search**: The styles live in a sibling `smoked-search.css` imported by the component, with the Svelte scoped rules anchored under the root class.
- **smoked-search**: The debounced query is derived instead of synced by an effect, and the active row resets when the list of result values changes rather than when the `items` array identity changes.
- **smoked-search**: The glass layout is measured inside the effects (field, panel and active row) and re-run on width, panel height, side and scroll changes, where Svelte derives it from live DOM measurements; `inert` is written on the listbox through `useInertAttribute`.
- **smoked-badge**: `class` → `className` (PORTING.md).
- **smoked-badge**: The forwarded `ref` is the root `span`, through `forwardRef`, where Svelte binds `ref`.
- **smoked-badge**: The styles live in a sibling `smoked-badge.css` imported by the component, with the Svelte scoped rules anchored under the root class; the fallback band's hue and period go through `style` on the band span, never on the host.
- **smoked-popover**: `class` becomes `className`, and the bindable `open` becomes `open`, `defaultOpen` and `onOpenChange`, controlled or uncontrolled.
- **smoked-popover**: `ref` is a forwarded ref on the root, the trigger and the panel; children are `ReactNode`.
- **smoked-popover**: The open, mounted and retract sequence, the placement and the trigger, neck and panel shapes live in one internal hook, `use-smoked-layer`, shared with the menu.
- **smoked-popover**: A panel mounted before its trigger element is known (`defaultOpen`, or `open` from the first render) is placed once the trigger arrives; the Svelte copy leaves it unplaced.
- **smoked-popover**: The panel hooks live in an inner component rendered only while the panel is mounted; focus trap, dismissal and inert come from the existing hooks.
- **smoked-popover**: The styles live in a sibling `smoked-popover.css` imported by the component, with the Svelte scoped rules anchored under the component classes; the default width and padding stay in the class list so a `className` can override them.
- **smoked-menu**: `class` becomes `className`; the bindable `open`, `checked` and `value` become `open`/`defaultOpen`/`onOpenChange`, `checked`/`defaultChecked`/`onCheckedChange` and `value`/`defaultValue`/`onValueChange`, controlled or uncontrolled.
- **smoked-menu**: `ref` is a forwarded ref on the root, trigger, panel and item rows; `children` and `icon` are `ReactNode`.
- **smoked-menu**: An item's `onSelect` is a `() => void` callback, so it is omitted from the native button attributes.
- **smoked-menu**: The open, mounted and retract sequence, the placement and the trigger, neck and panel shapes use the same internal hook as the popover; the menu measures panels with offset sizes so a nested submenu does not count.
- **smoked-menu**: Hooks that only exist while a panel is mounted live in an inner component, since React cannot call them conditionally.
- **smoked-menu**: `menu-keys.ts` is a copy that imports the React menu helpers, so it is not a shared core; the key events pass the native event to the shared ownership check.
- **smoked-menu**: The styles live in a sibling `smoked-menu.css`, with the Svelte scoped and global rules anchored under the component classes.
- **smoked-action-button**: `class` → `className` and `onclick` → `onClick` (PORTING.md); `icon` is a `ReactNode` instead of a snippet.
- **smoked-action-button**: The forwarded `ref` is the `button`, through `forwardRef`, where Svelte binds `ref`.
- **smoked-action-button**: The styles live in a sibling `smoked-action-button.css` imported by the component, with the Svelte scoped rules anchored under the root class.
- **smoked-action-button**: The state snapshot lives in `useState` and is mirrored in a ref so click handlers, timers and promise callbacks read the latest state; the droplet runtime is one mutable ref object, and `alive` is set again on every effect setup so Strict Mode's simulated unmount does not leave the button dead.
- **smoked-select**: `class` → `className` (PORTING.md).
- **smoked-select**: The bindable `value` becomes a controlled `value`, an uncontrolled `defaultValue` and `onValueChange`; the bindable `ref` is a forwarded ref to the button.
- **smoked-select**: The styles live in a sibling `smoked-select.css` imported by the component, with the Svelte scoped rules anchored under the root class.
- **smoked-select**: The synchronous state writes of the Svelte source are mirrored by refs (open, mounted, value), so a key that opens the list and moves the active row in the same event does not commit the row it lands on; the timeline helpers read props through refs, so frames never see stale values.
- **smoked-select**: `inert` on the closing list goes through `useInertAttribute`, so the server markup carries no `inert` attribute.
- **smoked-dialog**: `class` → `className` (PORTING.md).
- **smoked-dialog**: The bindable `open` becomes a controlled `open`, an uncontrolled `defaultOpen` and `onOpenChange`; the bindable `ref` is a forwarded ref to the dialog element (Content) or the button (Trigger and Close).
- **smoked-dialog**: `initialFocus` also accepts a ref object (`{ current }`) in addition to an element.
- **smoked-dialog**: Context is a React context instead of `setContext`; Title and Description register through identity-stable callbacks, so registering cannot re-trigger itself.
- **smoked-dialog**: The scrim and the panel are portalled through the internal `Portal`, so on the client they appear one render after mount; the rise effect is keyed on the panel node, so the entrance still runs.
- **smoked-dialog**: The styles live in a sibling `smoked-dialog.css` imported by the component: the Svelte rules copied unchanged, since their class names are already unique.
- **bg-sea**: `class` → `className` (PORTING.md).
- **bg-sea**: The engine is created with `releaseContext: false`: Strict Mode mounts, tears down and mounts again on the same canvas, and a context released on the first teardown would leave the second mount without a usable one.
- **bg-sea**: The engine is created once per mount from a ref of the latest props; a second effect forwards prop changes through `setOptions`, and `colors` is compared by value so a new object with the same values forwards nothing.

## Tech Stack

| Technology                                   | Version | Purpose             |
| -------------------------------------------- | ------- | ------------------- |
| [React](https://react.dev)                   | 18 / 19 | UI framework        |
| [Tailwind CSS](https://tailwindcss.com)      | 4       | Styling             |
| [TypeScript](https://www.typescriptlang.org) | 5       | Type safety         |
| [Vite](https://vite.dev)                     | 7       | Library build       |
| [Vitest](https://vitest.dev)                 | 4       | Testing             |
| [GSAP](https://gsap.com)                     | 3       | Advanced animations |

## Credits

Inspired by [Inspira UI](https://inspira-ui.com), [Aceternity UI](https://ui.aceternity.com) and [Magic UI](https://magicui.design). The Svelte 5 implementation at the root of this repo is the reference every port follows.

## License

MIT
