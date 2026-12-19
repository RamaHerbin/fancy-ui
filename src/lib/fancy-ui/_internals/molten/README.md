# Molten engine

One WebGL2 context per document draws every Molten control (button, switch, slider) in one liquid-chrome material. The wrappers stay thin. They render real DOM (a native `<button>`, a `role="switch"` button, a native range input) plus an `aria-hidden` canvas, describe the control as plain data, and leave all motion to the engine. Because the springs, ribbon phase and droplet flight all live here, the Svelte, React and Vue wrappers behave the same.

## Files

All files are flat and byte-identical in the three trees. They import only from this folder.

| File               | Role                                                      |
| ------------------ | --------------------------------------------------------- |
| `molten-engine.ts` | Shared context, views, loop, layout, lifecycle.           |
| `molten-shader.ts` | GLSL ES 3.00 sources, look constants, uniform list. Pure. |
| `molten-spring.ts` | Closed-form damped spring. Pure.                          |

## Contract

```ts
attachMolten({ host, canvas, inner?, scene? }): MoltenView | null

view.setScene(spec: MoltenSceneSpec): void   // partial, diffed
view.pointer(clientX, clientY, inside): void // ribbons lean toward the pointer
view.refresh(): void                          // re-read layout
view.detach(): void                           // idempotent
```

`MoltenSceneSpec` is plain data. Every number in it is a target, and the engine springs toward it.

| Field           | Type                               | Default                                       | Used by                                         |
| --------------- | ---------------------------------- | --------------------------------------------- | ----------------------------------------------- |
| `kind`          | `"button" \| "switch" \| "slider"` | `"button"`                                    | all                                             |
| `thumb`         | 0..1                               | 0                                             | switch (0 off, 1 on), slider (value fraction)   |
| `ribbons`       | 0..1                               | 0                                             | button: hover or focus-visible                  |
| `press`         | 0..1                               | 0                                             | button: squash                                  |
| `drag`          | 0..1                               | 0                                             | slider: thumb held                              |
| `droplets`      | boolean                            | true                                          | switch: a toggle sheds two droplets             |
| `hue`           | degrees or null                    | null, which means 324 on dark and 56 on light | all                                             |
| `huePaint`      | boolean                            | false                                         | slider: the bar shows the full hue wheel        |
| `reflection`    | boolean                            | false                                         | all: a faint blurred mirror under the control   |
| `theme`         | `"dark" \| "light"`                | `"dark"`                                      | all: the switch's off track and the default hue |
| `reducedMotion` | boolean                            | false                                         | all                                             |

What the engine does to the DOM:

- **Canvas.** It sets the canvas's `width`, `height` and its `style.left`, `top`, `width` and `height`. The canvas overflows the host by `MOLTEN_PAD[kind]` scene units, where a scene unit is half the host's height: button 1.25 × 2, switch 0.95 × 1.5, slider 0.55 × 0.55. With `reflection` it grows downward by 1.18 × the host height. The wrapper provides `position: absolute`, `pointer-events: none` and a z-index below the content.
- **`inner`.** If the wrapper passes an `inner` element, the engine writes `--molten-thumb-x` on it: the thumb centre in CSS px from the host's left edge, following the spring. DOM icons ride on the thumb with it.
- **Host.** The only thing the engine writes on the host is `data-molten="on"`, set after the first good frame. It is removed on context loss and on detach. The wrapper's CSS fallback keys on `:not([data-molten="on"])`. The engine never writes host style.

## Laws held

- **Lifecycle.**
  - Nothing runs at import time, so the module is SSR-safe. `attachMolten` returns null during SSR, without WebGL2, under `forced-colors: active`, or when the canvas has no 2D context.
  - The context is created on the first attach and kept for the life of the document, which makes a React Strict Mode double mount cheap.
  - Every view is raymarched into a slot of the shared buffer and copied with `drawImage`.
- **Loop.**
  - Zero rAF at rest. The loop runs only while a spring moves, a droplet flies, or a button's ribbons are out.
  - Off screen (IntersectionObserver) or on a hidden tab, nothing draws and motion settles.
  - Document listeners (visibility, device pixel ratio) are installed on the first attach and removed on the last detach. Each view owns one ResizeObserver and one IntersectionObserver.
- **Context loss.** A lost context drops every host to the CSS fallback, and the restore rebuilds and redraws. A failed shader build is remembered per document, and its context is given back.
- **Device pixel ratio.** Capped at 2, and lower still if a slot would overflow the GL limits.
- **Reduced motion.** Springs snap, there are no ribbons, no droplets and no lean, and each change draws one static frame.

## What the wrappers still own

- Real semantics:
  - Button: a native `<button>`.
  - Switch: `role="switch"` and `aria-checked`.
  - Slider: a native `<input type="range">`, for arrows, Home/End and PageUp/PageDown.
- The `:focus-visible` ring on the DOM element, and labels and icons drawn in the DOM above the canvas, with contrast checked against the fallback colours too.
- Mapping events to the scene:
  - Button: `pointerenter`/`pointerleave` and focus-visible set `ribbons`; `pointerdown`/`pointerup`/`pointercancel` and Space/Enter set `press`.
  - Switch: a toggle sets `thumb`.
  - Slider: `input` sets `thumb`, and pointer down/up sets `drag`.
  - `pointermove` calls `pointer()`.
- Reading `prefers-reduced-motion` and the theme (each control reads `theme: "auto"` its own way: the button from `color-scheme`, the switch from the background behind it, the slider from the root class; see each README for when they can disagree), and a CSS fallback that looks finished. The fallback also needs an `@media (forced-colors: active)` rule, because forced colours can switch on after attach.

## Measured cost

Measured on an Apple M4 Pro in headless Chromium with ANGLE Metal at DPR 2:

- Six views (one button, switch and slider on each theme) cost about 5.3 ms of GPU per frame, all animating. Three controls cost about 2.1–2.8 ms per frame.
- The loop holds 120 fps, with a frame interval of 8.3 ms while all six move.
- The program compiles and links in 73–97 ms. The first attach of six views took about 110 ms, mostly that compile.
- At rest, 0 requestAnimationFrame callbacks ran in 1.5 s.

## Not verified

- Mobile GPUs: the 56-step march may be too heavy on low-end tilers.
- Safari or Firefox: only Chromium on ANGLE Metal was tested.
- Windows ANGLE D3D11.
- Context loss on real hardware: it is tested only with a fake context.
- The lens shows a hue sampled along the refracted ray, not what is really behind the thumb.
