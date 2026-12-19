# Peel-off sticker

A red-orange typographic sticker on a cream desk, one corner curled. Drag the
corner: the paper folds back along a straight crease, shows its lighter
backing, casts a shadow and uncovers a dark dithered strip with a short
message. Past the lift-off share it sweeps off, falls aside under gravity and
lands rotated, back side up. "Stick back" lifts it home and smooths it down.

## Technique

- **Flat fold** (`geometry.ts`). The corner C is folded onto the pointer P, so
  the crease is the perpendicular bisector of C and P. The sticker rectangle
  is clipped against that half-plane (one Sutherland–Hodgman pass) into a
  glued part and a peeled part; their area ratio is the peeled share.
- **Face**: the sticker, `clip-path: polygon()` to the glued part, with a
  gradient shade laid along the crease normal (pixel stops) for the shadow the
  lifted paper throws on it.
- **Flap**: a second copy of the sheet, reflected across the crease with one
  `matrix()` (`I − 2nnᵀ`, translation `2(m·n)n`, `transform-origin: 0 0`),
  clipped to the peeled part in its own local space. Its backing is a
  pixel-stop gradient: dark crease line, highlight just past the fold, cooler
  toward the tip. The print shows through mirrored at 7%. Its wrapper carries
  the `drop-shadow()`s, so the shadow follows the clipped, reflected shape.
- **Loose sheet**: a reflection equals a rotation times a horizontal mirror,
  so at full peel the flap's matrix is turned into a rigid pose (centre,
  angle). That pose is then driven by springs (position, angle) and a height
  `z` with gravity and a small bounce; `z` scales the sheet and spreads its
  shadow. No jump at the hand-off.
- **Grain**: a tiling SVG `feTurbulence` data URI under `multiply` on desk,
  face and flap.
- **Hidden strip**: inline SVG; a glow, faint rules and the message are
  turned into luminance, added to a second `feTurbulence`, then thresholded
  with `feComponentTransfer type="discrete"`: a stochastic one-bit dither.
  The filter output is static, so it rasterizes once.

## Tunables

| key         | what                                       | default       |
| ----------- | ------------------------------------------ | ------------- |
| `ink`       | print colour                               | `#e2461d`     |
| `curl`      | resting curl, share of sticker height      | `0.27`        |
| `threshold` | peeled share past which a release lifts it | `0.5`         |
| `spring`    | stiffness of the corner spring             | `260`         |
| `grain`     | paper grain strength                       | `0.6`         |
| `message`   | text on the hidden strip                   | `YOU PEEKED.` |

## Interaction

- Pointer / touch drag from the corner hotspot (pointer capture,
  `touch-action: none`). Hovering lifts the curl a little; the hotspot itself
  stays put so it never slides out from under the pointer.
- Release under the threshold: the corner springs back with the release
  velocity. Over it: sweep to full peel, lift, fall, settle.
- Keyboard: the corner is a button. Arrow keys peel in steps, Enter or Space
  peels it off, Escape smooths it down. Focus moves to "Stick back" and
  returns to the corner afterwards. A polite live region reports each state.
- Reduced motion: the fold still follows the drag (user-driven), releases
  snap, a lift-off fades the sticker out instead of falling, sticking back is
  instant.
- `active = false`: the rAF loop stops. The loop only runs while a spring is
  unsettled; at rest nothing ticks.

## Cost

Measured in headless Chromium at 1440×900 (CDP `Performance.getMetrics`,
per frame): about 1.3 ms task / 0.2 ms script during a drag, about 0.35 ms
task / 0.1 ms script during the fall. Zero at rest.

## Limits

- The fold is flat: no cylindrical bend near the crease, so a deep peel reads
  as folded card stock more than as a soft label.
- Only the bottom-right corner peels.
- The clip polygons ignore the rounded corners, so the crease shading can run
  a pixel into a corner radius.
- The landing spot is below the strip; in very short boxes (index tiles) the
  landed sticker is partly off-screen.
