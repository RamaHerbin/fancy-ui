# Design principles

What a FancyUI component must feel like. The how-to is in [CONTRIBUTING.md](../CONTRIBUTING.md)
and in the porting guides ([React](../react/PORTING.md), [Vue](../vue/PORTING.md)).

## Motion

- **One vocabulary.** Durations, curves and stagger steps come from
  [`tokens.ts`](../src/lib/fancy-ui/_internals/motion/tokens.ts). A component's CSS repeats
  the same value as the fallback of its `--ft-*` variable. `pnpm check:motion-tokens` counts
  the values that stray, and that count never goes up.
- **Leaving is faster than arriving**: 200 ms to exit, 300 ms to enter, 600 ms for a
  deliberate reveal, 150 ms for a press.
- **Reduced motion is a design, not an off switch.** `transform`, `opacity` and `filter`
  move only inside `@media (prefers-reduced-motion: no-preference)`, and the resting state is
  complete without them. Colour changes are not motion and stay.

## Colour and theme

- Use the semantic names (`bg-background`, `text-muted-foreground`, `ring-ring`), which
  work in light and dark. A component that needs its own colours declares them locally, with
  a fallback, so it never depends on the host app.
- Check both themes. A demo that only looks right in the dark is not finished.

## Interaction

- Everything the pointer can do, the keyboard can do, with a visible focus.
- An overlay traps focus while open and gives it back when it closes.
- A narrow phone is a first-class size: no sideways scroll.
- Canvas and WebGL are decoration. The content stays readable without a GPU.

## The library

- **Three packages, one component.** Svelte, React and Vue share props, class names and
  behaviour. A deliberate gap is written down with its reason.
- **No setup for the consumer.** A component works with its package's Tailwind entry and
  nothing else.
- **No new runtime dependency** when CSS or SVG can do it.
