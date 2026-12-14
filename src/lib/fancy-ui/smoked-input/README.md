# SmokedInput

A text field in smoked night glass around a real `<input>`. Focus (and hover) brightens the ivory rim. While the field holds something to clear, a clear droplet buds from its trailing end: a small raised glass lens that grows out of the edge and settles with a slight overshoot; clearing flattens it back into the field. A value that turns invalid shakes the field once.

It is part of the smoked-glass family (see [SmokedGlass](../smoked-glass/README.md)) and draws through the same shared WebGL2 engine. Inspired by the text fields of a glass UI kit (credited in the registry).

## Usage

```svelte
<script lang="ts">
	import { SmokedInput } from "fancy-ui-svelte";

	let email = $state("");
</script>

<label for="email">Email</label>
<SmokedInput id="email" type="email" name="email" autocomplete="email" bind:value={email} />
```

Inside a `FormField` the field takes its id, `aria-describedby`, `invalid`, `required` and `disabled` from it, like `Input`.

## Props

| Prop                         | Type                                                                        | Default    | Description                                                                     |
| ---------------------------- | --------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------- |
| `value`                      | `string`                                                                    | `""`       | Bindable                                                                        |
| `onValueChange`              | `(value: string) => void`                                                   | —          | Every input event, and `""` when cleared                                        |
| `type`                       | `"text" \| "email" \| "url" \| "tel" \| "password" \| "search" \| "number"` | `"text"`   | Native type                                                                     |
| `placeholder`                | `string`                                                                    | —          | Shown while empty                                                               |
| `clearable`                  | `boolean`                                                                   | `true`     | Shows the clear droplet (a real button) while there is something to clear       |
| `clearLabel`                 | `string`                                                                    | `"Clear"`  | Accessible name of the clear button                                             |
| `invalid`                    | `boolean`                                                                   | `false`    | `aria-invalid`, a rose line inside the rim; turning it on shakes the field once |
| `disabled`                   | `boolean`                                                                   | `false`    | Native disabled                                                                 |
| `readonly`                   | `boolean`                                                                   | `false`    | Native readonly; no clear droplet                                               |
| `required`                   | `boolean`                                                                   | `false`    | Native required                                                                 |
| `id`, `name`, `autocomplete` | `string`                                                                    | —          | Native attributes of the input                                                  |
| `label`                      | `string`                                                                    | —          | `aria-label`, for a field with no visible label                                 |
| `glow`                       | `string`                                                                    | `"violet"` | Light of the clear droplet: a house hue or `#rgb` / `#rrggbb`                   |
| `backdrop`                   | `GlassBackdrop`                                                             | `"none"`   | What the glass shows through, as for SmokedGlass                                |
| `tone`                       | `"auto" \| "night" \| "day"`                                                | `"auto"`   | Night or day glass, or picked from what is behind it; as for SmokedGlass        |
| `class`                      | `string`                                                                    | `""`       | Classes on the glass field (default `h-11 w-full rounded-full`)                 |
| `ref`                        | `HTMLInputElement`                                                          | —          | Bindable native input                                                           |

Every other attribute and listener goes to the `<input>`.

## Markup and state

```html
<div data-glass-host data-clearable data-invalid data-shake data-glass="on">
	<canvas aria-hidden="true" data-glass-canvas></canvas>
	<span aria-hidden="true"><span>.</span><span>.</span></span>
	<input aria-invalid="true" />
	<span>
		<button type="button" aria-label="Clear" aria-controls="…">…</button>
	</span>
</div>
```

- `data-clearable`, `data-invalid`, `data-disabled` mirror the props; `data-shake` is present while the one-off shake plays.
- The two transparent marks at the ends of the text area exist for the engine: it keeps its contrast floor (ivory text at 4.5:1) under text, and a native input has no text node it can measure.
- The clear button is `hidden` while there is nothing to clear, so it is out of the tab order and the accessibility tree. Clearing returns focus to the input.

## Keyboard and forms

- The input is native: typing, selection, autofill and form submission are the browser's.
- Tab reaches the clear button after the input while it is shown; Enter or Space clears and lights the droplet.
- A form that refuses to submit (native `invalid` event) shakes the field once. `aria-invalid` follows the `invalid` prop only, not the native validity.

## Fallback, reduced motion, forced colours

- Before the first frame, during SSR and without WebGL2, the field is a CSS glass and the clear button a CSS disc.
- With `prefers-reduced-motion: reduce` the droplet appears and leaves without motion and the field does not shake; `aria-invalid` and the rose line still mark the error.
- In forced-colours mode the canvas is hidden and the field uses `Field` / `FieldText`.

## Implementation notes

- One view per field, no `inner` element (nothing is scaled): a `body` shape on the host (`swell` drives the rim; the wrapper holds the hover on while the input has focus) and, while shown or melting, a `lens` shape on the clear button.
- The droplet box comes from `smokedInputDropRect` (`smoked-input-core.ts`, pure and unit-tested). Hidden, it is a seed with a negative height on the trailing edge: the engine draws nothing for an inside-out box, so the spring grows the droplet from nothing and flattens it back. The shape is removed 360 ms after it melts.
- The field's corner radius is read once on mount from the host's computed style.
