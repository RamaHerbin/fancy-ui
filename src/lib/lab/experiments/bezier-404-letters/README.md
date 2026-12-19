# Bezier 404 Letters

A not-found page whose "404" is live vector outlines, shown the way a vector
editor shows a selected path: square anchors, round handles on thin arms, a
baseline / x-height / cap grid and the dashed construction ellipses the arcs
come from. Drag anything; let go and it springs home.

## Technique

- **Letter construction** (`glyphs.ts`): original geometry on a 600-unit cap
  height, stroke 90. The 4 is a quarter-ellipse ring joined to a straight stem
  and an overshooting bar, with a quarter-sector counter; the 0 is a stadium
  (two half-circles + straight sides) with a concentric counter. Arcs are
  cubic quarter approximations (kappa 0.5523). Straight segments of 180 units
  or more get handles at their thirds so they can be bent; shorter ones keep
  collapsed handles, like an editor.
- **Model**: one flat point array (anchors + handles). Each point stores a
  displacement from rest; a handle's position is rest + its own displacement +
  its anchor's, so dragging an anchor carries its handles. Every frame the
  `d` strings (one per glyph, even-odd, plus one per segment for hit-testing
  and highlight) are rebuilt from the array.
- **Drag**: pointer capture on the `<svg>`, coordinates through
  `getScreenCTM().inverse()`. Anchors move with their handles; handles on a
  smooth node mirror their twin (hold Alt to break the tangent); grabbing a
  curve moves both of its controls by 4/3 of the pointer delta so the curve's
  midpoint follows the finger; grabbing a short straight edge moves its two
  anchors.
- **Spring**: semi-implicit Euler at 240 Hz substeps, mass 1, damping ratio
  `1 - overshoot`. The release velocity of the pointer is carried into the
  spring, so a flick throws the point. Optional plastic memory keeps a
  fraction of the deformation as the new target until Reset.
- **Loop**: rAF runs only while a point is moving and stops when `active`
  turns false; it resumes on the next activation.
- **Guides**: minor/major grid as nested SVG `pattern`s, faded by a radial
  mask so the page has no hard grid edge at any aspect ratio.
- **Responsive**: a wide viewBox for landscape boxes, a tight one for
  portrait; anchors, labels and hit areas are sized in screen pixels (units
  per pixel computed from the box), so they stay grabbable when the type
  scales down.

## Tunables (`meta.ts`)

| key         | what                                                      |
| ----------- | --------------------------------------------------------- |
| `accent`    | colour of handles, arms, hover/drag highlight, rest ghost |
| `stiffness` | spring constant (40 to 600); higher snaps back faster     |
| `bounce`    | overshoot (0 = critically damped, 0.8 = very wobbly)      |
| `memory`    | fraction of a deformation kept after release (0 = none)   |
| `guides`    | grid, guide lines, labels and construction ellipses       |
| `fill`      | start in ink-fill mode (the Fill button toggles it live)  |

## Interaction and accessibility

- Pointer / touch drag on anchors, handles and curve segments.
  `touch-action: none` only on the draggable parts.
- Hover lights the segment (or a point's adjacent segments) in the accent.
- Keyboard: Tab walks the 40 anchors, arrows nudge 10 units (Shift: 40) and
  hold the point, Escape or blur lets it spring back. Arrow keys are stopped
  there so they don't page the lab stage.
- The heading reads "404, Page not found" (the digits are visually hidden in
  text, the outlines are `aria-hidden`). Fill is a toggle button with
  `aria-pressed`; Reset is a button.
- Reduced motion: released points return with a 150 ms ease-out, no
  overshoot, no fling; the fill change is instant.

## Cost

About 130 SVG nodes. While springing: one `d` rebuild per glyph and per
segment (43 short strings) and attribute updates for ~100 points per frame.
Measured in headless Chromium at 1440x900 during a fling and settle: about
0.25 ms of script per frame, frames at display rate. Idle: zero work.

## Limits

- Fill is even-odd, so a contour dragged across another punches a hole
  instead of merging (true to an editor, sometimes surprising).
- Handles that sit on straight edges overlap the outline, so their arms tint
  the edge with the accent at rest.
- In 4:3 tiles around 300 px wide, the 40 anchors and handles are crowded.
