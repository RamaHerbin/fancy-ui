# Holo foil card

A member card on holographic foil. It tilts toward the pointer on a spring, a
pastel rainbow band and a glare spot follow the angle, and an engraved
guilloche rosette catches the light. A chip switches to a brushed-silver foil.
Click or Enter flips it to its back.

## Technique

Pure CSS layers. The only script is a small spring integrator that writes five
custom properties on the card: `--rx`/`--ry` (tilt, deg), `--mx`/`--my`
(pointer over the card, %), `--flip` (deg), plus `--pd` (distance from centre,
0..1). Everything else reads those values.

Layers on each side, bottom to top:

1. `base`: pearl gradient (or grey metal in silver mode).
2. `iris`: repeating pastel spectrum, `multiply`, slides opposite to the
   pointer.
3. `band`: a single saturated rainbow stripe at `200%` size, so its centre
   always lands on the card and crosses it as the pointer moves.
4. `etch-lo` / `etch-hi` / `etch-ink`: three fills under the same guilloche
   `mask-image`, offset by a fraction of a pixel in opposite directions keyed
   to the tilt: shadow, light rim and spectral ink. That reads as embossing.
5. `grain`: a conic spectrum centred on the pointer, `color-dodge`.
6. `shade`: darkens away from the pointer (`multiply`), so the glare has
   contrast on a pale foil.
7. Card face (type, star glyph, contact plate).
8. `glare` (`soft-light`), `halo` (spectral ring, `multiply`) and `spot`
   (white hotspot), all radial gradients at `--mx`/`--my`.

The guilloche is generated in `guilloche.ts`: phase-shifted sinusoidal polar
rings that weave a rosette, plus an interlaced wave border, serialised to an
SVG data URL (cached per lobe count and side).

Brushed silver swaps the spectrum for fine vertical repeating stripes
(`overlay`) and a vertical highlight that only moves horizontally: the
anisotropic streak of brushed metal.

## Tunables

| key      | range        | what                                                 |
| -------- | ------------ | ---------------------------------------------------- |
| `foil`   | holo, silver | foil material (the chip overrides it locally)        |
| `tilt`   | 0..28 deg    | max tilt at the card edge                            |
| `sheen`  | 0..1         | strength of the spectrum, band and engraved ink      |
| `glare`  | 0..1         | glare spot and falloff shading                       |
| `lobes`  | 5..17        | petals of the guilloche rosette                      |
| `bounce` | 0..0.9       | spring damping (0 = critically damped, no overshoot) |

## Interaction

- Pointer or touch over the card: tilt, band, glare. Leaving springs it flat.
- Click / tap / Enter / Space: flip. A drag that ends on the card does not flip.
- Arrow keys: tilt in quarter steps (they do not reach the lab's prev/next).
  Escape or `0` resets.
- Reduced motion: no tilt, no spring; sheen parked at a fixed upper-left angle
  with a static highlight. Flip is instant.

## Cost

No continuous loop. The spring runs on rAF only while something is moving and
stops once every value has settled; it is cancelled when `active` turns false.
Measured in headless Chromium (software rendering, 1440x900) while sweeping the
pointer: median frame interval 16.7 ms, p95 about 25 ms. A GPU-backed browser
should do better; the heavy part is the stacked blend modes over a
~520x330 px card.

## Limits

- The focus ring is a box-shadow on a 3D-transformed element, so its edges
  alias while tilted.
- Blend modes on a near-white base are subtle: the spectrum is most visible at
  rest and near the pointer, quieter in the far corners.
- No gyroscope input; tilt is pointer, touch and keyboard only.
