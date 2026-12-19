# Pixel Ripple Button

A real `<button>` whose face is a grid of square cells. Soft rings ripple out from the pointer on hover. A press sends a strong ring that flips cells to ivory and leaves a few blinking sparkle cells. At rest, random cells breathe gently.

## Technique

- **Canvas 2D, one pixel per cell.** Each frame computes a brightness for every cell and writes a single `Uint32` per cell into a `cols × rows` `ImageData`. That buffer is then blitted to the device-pixel canvas at an integer scale with `imageSmoothingEnabled = false`, so the cells stay hard-edged squares at any DPR. A cached grout overlay, rebuilt only on resize, draws the 1 px seams.
- **Brightness** is the sum of:
  - a vertical base gradient, lighter at the top lip;
  - per-cell hashed grain;
  - idle breathing (a sharp `sin` peak per cell, with a random phase and rate);
  - a small pointer spotlight;
  - up to 4 rings.

  Each ring adds `amp · gauss(|d − r|, w)`. The radius eases out as `r = v·τ·(1 − e^(−age/τ))`, the amplitude decays as `e^(−age/life)`, and the width grows with age.

- **Quantisation**: `floor(v·3 + bayer2x2)` selects one of four tones, from indigo to pale periwinkle. On press rings, a tighter Gaussian goes through the same threshold to pick a fifth tone, ivory.
- **Sparkles**: a press seeds 10–15 random cells. Each one lights when the ring front reaches it and blinks twice as it fades.
- **Glow and press**: a `box-shadow` reads `--prb-glow`, which is driven by a spring towards the summed ring energy. A second spring drives `--prb-scale` for the press-in and release overshoot.
- The label and the pixel arrow are DOM elements placed above the canvas. Both canvases are `aria-hidden`.

## Tunables (`controls`)

| key       | range   | effect                               |
| --------- | ------- | ------------------------------------ |
| `cell`    | 3–10 px | cell size, in CSS px                 |
| `spread`  | 0.4–2   | how fast the ring fronts travel      |
| `decay`   | 0.4–2.5 | how long the rings and sparkles live |
| `shimmer` | 0–1     | strength of the idle breathing       |
| `glow`    | 0–1.5   | gain on the outer halo               |

## Interaction and a11y

- **Pointer**: entering spawns a soft ring. Moving spawns more, at most one every 170 ms and only after the pointer has moved at least 14 px. A primary press fires a strong ring at the pointer.
- **Keyboard**: Enter or Space fires a strong ring from the centre. Key repeat is ignored.
- **Focus**: the `:focus-visible` outline sits 6 px outside the face and stays separate from the effect.
- **Reduced motion**: there is no loop, no rings and no springs. A second, evenly lit canvas fades in on hover or focus, and the glow eases up with it.

## Cost and limits

- Measured on an M-series laptop in headless Chromium at DPR 2 and 360×114 px (about 72×23 cells, roughly 1.7k cells): the frame interval stays at the display rate (8.3 ms on a 120 Hz run), with no dropped frames. Per frame the work is a JS loop over about 1.7k cells × at most 4 rings, plus two `drawImage` calls.
- The loop runs only while `active` is set and reduced motion is off. Idle shimmer keeps it running while the button is on screen.
- Rings are computed in the canvas's CSS px. During the press scale the pointer mapping is corrected, but the 4.5 % shrink can still offset the origin by up to one cell.
- Rings that travel past the rounded corners are clipped by the face. Nothing wraps or reflects at the edges.
