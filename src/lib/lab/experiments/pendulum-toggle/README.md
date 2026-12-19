# Pendulum Toggle

A quiet/ring switch built as a desk cradle: polished steel balls hang from a
brass rail inside a glass tube on a deep-green enamel panel. Striking one end
sends the far ball out; that impact commits the switch and swings a small cream
needle gauge.

## Technique

- **Materials are CSS only.** Each ball is four stacked radial gradients: a hard
  specular dot, a secondary glint, a warm bounce from below and an elliptical
  "horizon" (light sky above, dark band, the green enamel and cream reflected
  below). The ball element counter-rotates against its hanger so the highlight
  stays pinned to the light. The tube is a back layer (tinted gradient + inset
  shade) behind the balls and a front layer (rim inset shadows, a masked top
  reflection, a low caustic, crescent end glints) over them. The gauge bezel is
  a conic gradient; the side keys are embossed with outset shadows and pressed
  in with inset ones.
- **Physics** (`cradle.ts`): one pendulum per ball, `θ'' = -ω0² sin θ - c θ'`,
  semi-implicit Euler at 1 ms substeps. Contacts are found in x
  (`i·spacing + sin θ`), and resolved by an equal-mass exchange with
  restitution `e`, swept left-to-right then right-to-left until the chain is
  quiet, so a strike leaves the far end in the same frame. A small positional
  correction keeps touching balls from sinking in.
- **Commit at impact.** A press arms a target state; the first contact
  exchange commits it (`aria-checked` flips there). The release starts the
  near ball part-way down its arc with the speed it would have there, so the
  clack lands ~60–90 ms after the press and the far ball is out by ~150 ms.
- **Needle** is a damped spring (k 170, c 8.5: one overshoot and a settle).
  Every clack adds a small random kick, so the gauge shivers on each strike.
- The rAF loop writes `transform` only, and stops writing when the chain and
  the needle are at rest.

## Interaction

- The tube is a `<button role="switch" aria-checked>`. Click, tap, Space or
  Enter: turning "ring" on releases the left ball, turning it off releases the
  right ball.
- Drag an end ball outward and let go: a lifted left ball arms "ring", a
  lifted right ball arms "quiet". The release keeps your throw speed.
- The two round side keys are a softer swing toward their own state (left =
  quiet, right = ring). Pressing the key of the current state just swings
  the cradle again. Each key has a lamp lit for its state.
- Reduced motion: no swing. The state flips at once, the needle moves with a
  360 ms CSS ease, and one inner glow pulses on the gauge glass.

## Tunables

| key           | range   | default   | effect                                          |
| ------------- | ------- | --------- | ----------------------------------------------- |
| `swing`       | 14–42°  | 34        | release angle of a press (keys use 55% of it)   |
| `pace`        | 0.5–1.6 | 1         | scales ω0; 1 = 0.78 s period                    |
| `drag`        | 0–1     | 0.22      | air drag; low values ring on for many seconds   |
| `restitution` | 0.9–1   | 0.985     | below 1 the middle balls start to creep and the |
|               |         |           | whole chain ends up swaying together            |
| `balls`       | 3–7     | 5         | count; diameter shrinks to fit past 5           |
| `enamel`      | colour  | `#134a3e` | panel; key domes and engraving derive from it   |

## Cost

Measured with CDP performance metrics at 1440×900, headless Chromium, during
3 s of swinging: about 0.75 ms per frame across script, style and layout
(mostly style recalc from five to seven transform writes). Idle (at rest)
it does no DOM writes; the rAF stays alive only while `active`.

## Limits

- Side view only, one wire per ball (a real cradle has a V of two).
- The near ball's release starts part-way down its arc, so there is a one-frame
  jump instead of a visible lift.
- Contacts are 1D along x; there is no spin, no sound, and pressing during a
  swing reuses the current chain (the result can look busy).
- Drag is limited to the outer balls, outward only, up to 42°.
