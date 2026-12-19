# Smudge mesh gradient

A full-bleed mesh gradient made of up to eight colour pins. Drag a pin and
its colour is dragged across the field like wet paint; drag empty space to
smear without moving a pin. The smear relaxes back to the clean mesh over
about three seconds. Four palette chips re-tint the pins with a staggered
crossfade.

## Technique

WebGL2, three full-screen passes per frame (`field.ts`):

1. **Velocity** (RG16F, 128 px on the long side). Last frame's velocity times
   `exp(-dt / 0.24 s)`, then up to four drag segments splatted in with a
   gaussian capsule falloff (`mix` toward the drag velocity, so a held pointer
   never builds up). Pins splat their own spring motion; empty-space drags
   splat the smoothed pointer velocity.
2. **Paint** (RGBA16F, about 1/2.5 of the canvas, at most 560 px). The paint
   stores OKLab. Each frame it is advected semi-Lagrangian style
   (`paint(uv - v * dt * smudge)`) and relaxed toward the analytic base field
   with `1 - exp(-dt / (relax / 4))`, which is about 98 % back after `relax`
   seconds.
3. **Display.** OKLab to sRGB, plus triangular grain dither (always at least
   1.2/255, so the 8-bit output does not band).

The **base field** is an inverse-distance-weighted blend in OKLab,
`w = 1 / d^falloff`, using aspect-corrected distances. The blended chroma is
then rescaled to the weighted mean chroma of the pins (capped at 3x). That
keeps the blend between distant hues from sagging toward the grey axis, the
way plain RGB or OKLab averages do.

**Pins** are DOM buttons placed with `cqw`/`cqh` transforms. They follow their
target with a damped spring (k 340 with damping ratio 0.72 when free; k 900
with ratio 0.9 while held), integrated at 240 Hz substeps. Palette changes
interpolate each pin through OKLCh along the shortest hue arc
(`easeInOutCubic`, 900 ms, 60 ms stagger per pin). While a crossfade runs, the
paint relaxes faster, so the field keeps up with the handles.

When nothing moves, the loop stops issuing GL work, starting `relax * 1.25 + 0.4` s
after the last change. The canvas keeps its last frame.

## Tunables (`controls`)

| key       | range                     | default | effect                                                    |
| --------- | ------------------------- | ------- | --------------------------------------------------------- |
| `palette` | sea, dusk, citrus, orchid | sea     | starting palette (the chips override it until it changes) |
| `pins`    | 3–8                       | 6       | number of colour pins                                     |
| `falloff` | 1.2–6                     | 2.6     | IDW exponent: low = broad washes, high = cellular blobs   |
| `smudge`  | 0–2.5                     | 1       | advection gain; 0 turns the smear off                     |
| `relax`   | 0.8–8 s                   | 3       | how long a smear takes to ease back                       |
| `grain`   | 0–2                       | 0.6     | visible film grain on top of the anti-banding dither      |

## Interaction and accessibility

- Pointer and touch use pointer capture, and several pointers work at once.
- Every pin is a focusable button. Arrow keys move it by 2 % of the box, and
  Shift+arrow moves it by 9 %. The key event stops at the pin, so the stage's
  arrow-key navigation does not fire.
- The palette chips are `aria-pressed` buttons. Under 340 px wide, the chips
  show swatches only and keep their accessible names.
- **Reduced motion:** there is no loop and no smudge. Pins jump to their
  target, the palette switches at once, and the base field is drawn directly,
  once per change.
- **Inactive:** the loop is torn down and no GL work is issued.

## Cost

Per frame: one 128 px pass, one pass of about 560×350 px running the 8-pin
blend, and one full-resolution pass (DPR capped at 2). The full-resolution
pass is only a texture fetch, the colour conversion and two hashes. The base
blend never runs at full resolution in motion mode. Headless Chromium on
SwiftShader (software GL, 1440×900) kept the rAF interval at a median of
about 18–25 ms. A hardware GPU should hold 60 fps with room to spare.

## Limits

- It needs `EXT_color_buffer_float` for the half-float render targets. Without
  it, pins, springs and crossfades still work, but the smudge is off and the
  display evaluates the base field directly.
- The smear is advection only, without pressure projection: it is a
  convincing wet-paint drag, not an incompressible fluid. Very fast circular
  scrubbing can fold colours into thin bands, which relax away.
- Chroma rescaling can push mixed colours slightly outside sRGB, where they
  are clipped per channel. Pins exactly opposite in hue still meet at a
  low-chroma seam.
- WebGL context loss is handled (prevent default, rebuild on restore). The
  current smear is lost when that happens.
