# Isometric keyboard ripple

A line-drawn isometric key deck. Keys sink under the pointer or under your
typing, and each press sends a sprung wave through the neighbouring keys.
There are two themes: blueprint paper (light) and graphite (dark).

## Technique

- **SVG only.** The geometry is authored in key units on the deck plane and
  projected with a 2:1 isometric matrix (`deck.ts`: `iso` / `unIso`). The
  layout is an original five-row, 13-unit-wide deck with 53 keys. Most caps
  are blank, and a few modifiers carry mono legends.
- **Each key** is a `<g>` that holds three shapes:
  - a side silhouette: the convex hull of the projected footprint and top outlines;
  - a shaded right (+x) face;
  - a top face with its optional legend, drawn in the plane through a `matrix(1 .5 -1 .5 …)` transform.
- **Pressing a key** moves the top group down the iso z axis by
  `depth × travel`. The silhouette and the right face are rebuilt from the
  moved top, so the sides get shorter. The top fill blends toward a "down"
  tone in proportion to the depth.
- **Motion.** Every key has its own damped spring (k = 430, semi-implicit
  Euler at 240 Hz substeps). The target is `max(hold, hover 0.24)`. A press
  gives the source key a velocity kick. It also schedules kicks for every key
  within reach, delayed by `distance / speed`. The distance runs from the
  source key's cell, so wide keys ripple from their edge. The strength falls
  off as `(1 − d/reach)^1.35`. The result is a ring that travels outward, deep
  near the centre and shallow at the rim. The spring overshoot gives a small
  lift after the wave passes.
- **Hit testing** is done analytically. The pointer is mapped into SVG space
  and un-projected onto the plane at 60 % of the cap height. No per-key
  listeners are used.
- **Per-frame writes** go only to keys that are still moving: one transform,
  two `points` attributes and one CSS variable per key. When nothing is
  moving, a frame only checks the queue.

## Interaction

- **Hover** presses a key lightly. **Pointer down** presses it hard and
  starts a ripple. **Dragging** across keys strums them with smaller
  ripples.
- **Physical keys** press the matching key and send a ripple: letters,
  digits, space, `,` `.`, esc, enter, backspace and shift. Tab is left to
  focus navigation. Keystrokes with modifiers, and keys typed while a form
  control has focus, are ignored.
- **Idle autotype.** About a second after load, and about 5 s after your last input, the deck slowly types an
  original phrase with soft presses. It stops as soon as you touch it.
- **In-piece bar.** It holds a labelled intensity range and a theme toggle
  button, so the piece also works with `?bare=1`. The deck itself is
  `aria-hidden`.

## Tunables (`controls`)

| key         | range                | effect                                                    |
| ----------- | -------------------- | --------------------------------------------------------- |
| `intensity` | 0.3 – 1.6 (1)        | press depth (capped by the cap height) and ripple reach   |
| `speed`     | 4 – 30 keys/s (12)   | how fast the ring travels                                 |
| `damping`   | 0.15 – 1 (0.4)       | spring damping ratio: low = wobbly rebound, 1 = dead stop |
| `theme`     | blueprint / graphite | starting palette (the toggle in the piece flips it)       |
| `autotype`  | boolean (true)       | idle self-typing                                          |

The in-piece intensity slider and theme button start from the panel values.
When a panel value changes, the piece takes it again.

## Reduced motion

Springs and waves are off. Only the pressed or hovered key moves, and it
snaps to its depth. Neighbours never move. Autotype is off, and theme
transitions are instant.

## Cost

In headless Chromium at 1440×900, with a new press every 20 frames for 3 s
(so ripples overlap all the time), the frame interval was p50 8.3 ms and
p95 10.3 ms on a 120 Hz rAF, with no dropped-frame spikes. At rest the loop
does no DOM work. The loop stops completely when `active` is false or when
reduced motion is on.

## Limits

- The deck is wide, so in tall portrait boxes (390×844) it fills the width
  but only about a third of the height.
- Painter order is fixed (row by row, back to front). This is correct for
  this layout and these depths, but it would need sorting if keys could rise
  well above their neighbours.
- The legends are SVG text in the system monospace font, so their exact
  shapes vary by platform.
