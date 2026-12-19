# Liquid OTP caret

A six-slot one-time-code field on graphite. The caret is a warm ivory droplet
that stretches and necks as it travels; filled slots are blobs of the same
liquid and melt into it as it passes. A wrong code makes every slot shed a
small red drop that hangs, wobbles and is pulled back in. The right code
(`418207`) pulls the six slots into one mass that settles into a green
"Verified" pill.

## Technique

- **Goo filter.** One SVG `<g>` holds every liquid shape: six slot rects, the
  caret (head, two bridge beads, tail), and per slot a red foot bead, a tapered
  strand quad and a drop. The filter is `feGaussianBlur` → `feColorMatrix`
  (alpha × 38 − 16, a steep threshold so the edge band stays thin) →
  `feComposite atop` the source, so the shapes keep sharp edges where they
  are solid and only the joins are blurred-and-thresholded.
- **Springs.** Every value is a 1-D spring stepped in `frameLoop` (sub-stepped
  semi-implicit Euler). Caret and slot blobs are critically damped
  (ζ = 1). The caret head is stiffer than its tail, so a move stretches it and
  the two bridge beads thin with distance: that is the neck. The red drops use
  an under-damped spring (ζ ≈ 0.42) so they bounce as they hang.
- **Success morph.** A spring-driven FLIP: each slot rect first gathers a third
  of the way to the centre and swells (the gooey mass), then all six target the
  same pill rect, inner slots first. Fill mixes from ivory to the tint.
- **Crisp text.** Digits, the "Verified" label and the check are HTML above the
  filter. Digits ride their blob (translate, scale, fade) from the same loop.
- **Input.** A real `<input inputmode="numeric" autocomplete="one-time-code">`
  covers the field at opacity 0. Its value is consumed and cleared on every
  `input`; more than one digit (paste or OS autofill) fills slot by slot with
  the caret racing ahead. Tapping a slot moves the caret there. Results are
  announced in an `aria-live` region. The focus halo shows only for keyboard
  focus.
- **Writes.** Attributes are written directly, never through Svelte state. When
  every spring is at rest and the caret is not breathing, writes stop, so the
  filter is not re-rasterised.

## Tunables

| key     | meaning                                                  |
| ------- | -------------------------------------------------------- |
| `goo`   | Viscosity: blur radius of the filter, in slot units      |
| `lag`   | Caret drag: how far the tail trails the head (neck size) |
| `drip`  | Drip length: how far the red drops fall                  |
| `paste` | Paste pace: ms between slots when a code is pasted       |
| `ivory` | Liquid colour (caret and filled slots)                   |
| `tint`  | Verified pill tint                                       |

## Cost

At 1440×900, headless Chromium: the rAF callback (all springs + attribute
writes) measured 0.2 ms median, 0.4 ms max over a wrong code, the drip and a
correct code. No frame went over 10.5 ms at 120 Hz. The blur is limited to a
box around the field, not the whole stage.

## Reduced motion

No SVG and no springs. The caret is an ivory border on the active slot, filled
slots are ivory fills, an error turns the borders red with no drip, and success
crossfades the slots out and the pill in.

## Limits

- The colour inside a goo join is a blend of the shapes meeting there, so the
  rim of a slot shedding a drop goes pink for a moment.
- The filter rounds every corner a little, so slots look softer than their
  `rx` alone.
- The demo code is fixed; there is no server.
- With the caret on an already filled slot it cannot show as liquid (same
  colour), so that slot swells slightly and gets an ink underline instead.
