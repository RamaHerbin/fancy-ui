# Fluted Glass Refractor

A pane of reeded glass laid over two soft blobs in a sunset-to-violet family.
Every flute re-slices the shape behind it with its own offset, splits the
shape's edges into colour at the seams and carries a bright glare line. Drag
across the pane to steer the light; the glare lines slide across the ribs.

## Technique

One raw WebGL2 fragment shader (`glass-gl.ts`), one full-screen triangle, no
library and no offscreen texture.

1. **Flute frame.** The pixel position (css px from the centre) is rotated by
   the flute angle. The across-rib coordinate `u` is optionally bent by a sine
   along the rib (`frosted wave`), and the across-rib direction is the gradient
   of that bent `u`, so refraction and glare follow the curve.
2. **Profile.** `x = fract(u / width) * 2 - 1` is the position inside one
   flute. The profile is the convex `h = sqrt(1 - x²)`; its slope
   `x / sqrt(1 - x²)` (softened near the seam) times refraction times width is
   the sampling offset along the across-rib direction. Each flute therefore
   shows a squeezed, shifted slice of the backdrop.
3. **Dispersion.** Red, green and blue sample at `offset × (1 + d)`, `offset`,
   `offset × (1 − d)`, with `d` growing with the square of refraction, so
   colour fringes appear at the rib borders and bloom at full refraction.
4. **Backdrop.** Two circle SDFs, smooth-unioned, coloured by distance: lilac
   haze ground, violet/rose rim, magenta/coral body, amber core. Evaluated
   analytically at every sample, so it never pixelates under the glass.
5. **Frost.** 9 taps on a golden-angle spiral whose radius scales with frost,
   rotated per pixel by a hash so undersampling reads as sandblasted grain
   instead of ghost copies. Frost also thickens a milky veil and widens the
   glare.
6. **Glare.** Blinn specular from the profile normal against the steered
   light. The half vector is projected across the rib (a rib is a cylinder),
   so every rib keeps its line wherever the light sits along the axis.
7. **Motion.** Every value the shader sees goes through a damped spring
   (`spring.ts`): presets swing the ribs round with a slight overshoot, the
   width flows, the glare lags a touch behind the finger.

## Tunables

| control      | range    | default  | note                                                 |
| ------------ | -------- | -------- | ---------------------------------------------------- |
| `preset`     | 3 cuts   | `reeded` | `reeded` vertical, `ribbed diagonal`, `frosted wave` |
| `width`      | 14–96 px | 34       | capped so at least 14 ribs always cross the pane     |
| `refraction` | 0–1.5    | 0.7      | offset gain; dispersion grows with its square        |
| `frost`      | 0–1      | 0.06     | blur radius + veil; `frosted wave` adds 0.62 on top  |
| `glare`      | 0–1.5    | 0.75     | specular strength                                    |
| `drift`      | 0–2      | 0.6      | blob drift speed (stage panel only)                  |

The smoked-glass dock edits preset, width, refraction, frost and glare
locally (native radios and range inputs, full keyboard). A change from the
stage panel or the URL re-seeds the dock. The dock and hint hide when the box
is shorter than 340 px (index tiles); under 520 px wide the dock goes full
width in two columns.

## Cost

Per pixel: up to 27 backdrop evaluations (9 taps × 3 channels), each two
circle SDFs and a handful of mixes; 3 evaluations when frost is zero. DPR is
capped at 1.75. Measured in headless Chromium on Apple silicon (Metal) at
1440×900: the animation held display cadence (mean rAF interval 8.3 ms, p95
10.1 ms on a 120 Hz output). Software GL will be far slower.

## States

- `active` false: the rAF loop stops; nothing is drawn.
- Reduced motion: the drift clock is pinned to a composed pose (`STILL_TIME`),
  springs snap, and the pane repaints only when a slider, preset or the light
  changes. Dragging still steers the light (direct manipulation, no drift).
- No WebGL2: a one-line notice over a flat lilac surface.

## Limits

- The backdrop is procedural: the glass cannot refract real DOM content.
- The seam is a hard discontinuity, as in real reeded glass; at very small
  widths on a 1× screen it can shimmer.
- Frost is a stochastic 9-tap blur, so at high values it reads as grain, not
  as a smooth Gaussian.
