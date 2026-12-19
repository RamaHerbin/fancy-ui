# Thermal trail ticket

A die-cut event ticket seen through a heat camera. The pointer leaves heat on
the face of the ticket. Heat diffuses, cools from white-hot through yellow to a
lingering blue, and the printed type stays readable on top.

## Technique

- **Heat field** (`heat-engine.ts`): WebGL2 ping-pong between two `RGBA16F`
  textures, with heat in the red channel. Each frame:
  1. a 5-tap diffusion step, with its mix made independent of frame rate;
  2. cooling as `dh/dt = -(a·h + b·h²)`. The quadratic term drops hot spots
     quickly and the linear term keeps the cold blue tail for a while;
  3. a gaussian capsule along the pointer segment of that frame, so fast
     strokes stay continuous, plus the idle blob and the Space pulse.
- **Deposit**: a stroke deposits `rate · dt · (1 + speed / 220)`. Without the
  speed boost, a fast stroke would leave only a pale streak. `rate` grows with
  dwell, which charges in about 0.9 s once the pointer slows below 110 px/s,
  so lingering goes white-hot faster.
- **Display pass**: maps heat through a 5-stop ramp (ticket body, cold, cool,
  warm, white-hot), adds 3-px sensor scanlines where it is warm and a dither
  against banding.
- **Shape** (`shape.ts`): an SVG path built from the measured box and used as
  `mask-image`. It has concave corners, two tear notches and punched
  perforation holes (even-odd). The canvas sits inside the masked element, so
  heat can never show outside the outline. The drop shadow is a `filter` on the
  unmasked wrapper, so it follows the die cut.
- **Type**: in `mix-blend-mode: difference` over the field. It is off-white on
  the cold body, amber on blue and black on white-hot, so it stays legible on
  every stop. The ramp legend sits outside the blend so it shows true colours.
- **Motion**: the ticket leans toward whatever warms it, using an underdamped
  spring of about 7–9°, and sinks 1.8 % on press. The press spring also widens
  the brush by up to 65 %.

## Tunables

| key       | range   | what it does                                           |
| --------- | ------- | ------------------------------------------------------ |
| `palette` | select  | `thermal` (blue → yellow → white), `ironbow`, `arctic` |
| `cooling` | 0.3 – 3 | scales both cooling terms                              |
| `spread`  | 0 – 1   | diffusion rate (sharp trail ↔ wide glow)               |
| `brush`   | 0.5 – 2 | splat radius                                           |
| `dwell`   | 0 – 4   | extra deposit while lingering                          |
| `idle`    | boolean | the drifting body-heat blob when nobody is around      |

## Interaction

- Pointer or touch moves paint heat. Pressing widens the brush.
- The ticket is focusable (Tab). Hold Space (or Enter) to release a throbbing
  pulse from the centre that grows while held.
- About 1.6 s after the pointer leaves the ticket, a soft body-heat blob
  drifts in on a slow Lissajous path, so the ticket is never blank.
- Reduced motion: no loop and no tilt. The ticket shows a composed still pose
  (a pre-simulated stroke ending white-hot). Each click (or Space) adds one heat
  spot that fades over 1.5 s on a short rAF that stops by itself.
- `active = false` stops the loop. The field keeps its last frame.

## Cost

- The sim runs at about 2.4 CSS px per texel, capped at 420 texels on the long
  side, which is about 375 × 179 at 1440 × 900. That is one sim pass plus one
  display pass per frame, a fullscreen triangle with no vertex buffers.
- JS plus GL submission measured about 0.1 ms median and 0.2 ms p95 per frame.
  This was in headless Chromium on Apple silicon, during a pointer stroke, at
  1440 × 900 @2x and 390 × 844 @3x. GPU time was not isolated.
- The page held 120 fps.

## Limits

- On a browser without `EXT_color_buffer_float`, the field falls back to
  RGBA8. A per-frame floor stops 8-bit residue from sticking, but the faintest
  blue halo is coarser there. This path was not exercised in testing.
- Without WebGL2, a static CSS gradient pose replaces the canvas.
- Pointer mapping uses the transformed bounding box. Under the small tilt that
  is off by a pixel or two, which a soft brush hides.
- After a context loss the field is recreated empty and re-seeded with the
  opening pose.
