# SmokedDateReel

Date and time wheels behind a smoked-glass lens. Each wheel is a drum of real rows turning under one glass frame; the selected row sits under a raised lens across the middle that magnifies it and lights it in the `glow` hue.

Flick a wheel and it glides on, slows under friction and seats on a value with a small spring. Drag past either end and it stretches like a rubber band, then springs back when let go. A tap on a row above or below the lens picks that row. Mouse wheels move one row per notch; trackpads scroll the drum freely and it settles when the scroll stops.

Part of the smoked-glass family; see [SmokedGlass](../smoked-glass/README.md).

## Usage

```svelte
<script lang="ts">
	import { SmokedDateReel } from "fancy-ui-svelte";

	let value = $state<Date | string | null>("2026-12-24");
</script>

<SmokedDateReel bind:value aria-label="Delivery date" />
```

Date and time together, a 12-hour clock and five-minute steps:

```svelte
<SmokedDateReel bind:value mode="datetime" hour12 minuteStep={5} locale="en-US" glow="amber" />
```

Inside a range, in a form:

```svelte
<SmokedDateReel name="checkin" required min="2027-01-04" max="2027-03-28" locale="en-GB" />
```

## Props

| Prop            | Type                             | Default    | Description                                                                                                                         |
| --------------- | -------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `value`         | `Date \| string \| null`         | `null`     | Bindable. A `Date` or `YYYY-MM-DD` / `HH:mm` / `YYYY-MM-DDTHH:mm`, read in local time; written back as a `Date`. `null` shows today |
| `onValueChange` | `(value: Date) => void`          | —          | Called when a wheel lands on a new value or a key moves it                                                                          |
| `mode`          | `"date" \| "time" \| "datetime"` | `"date"`   | Which wheels                                                                                                                        |
| `min` / `max`   | `Date \| string \| null`         | —          | Range, same shapes as `value`. In `time` mode only the time of day counts                                                           |
| `minuteStep`    | `number`                         | `1`        | Minutes between rows of the minute wheel, 1–30. A value off the step is moved down onto it and written back                         |
| `locale`        | `string`                         | runtime    | Order of the wheels, month names, wheel labels                                                                                      |
| `hour12`        | `boolean`                        | `false`    | 12-hour wheel plus an AM/PM wheel                                                                                                   |
| `disabled`      | `boolean`                        | `false`    | Blocks every wheel; submits nothing                                                                                                 |
| `name`          | `string`                         | —          | Form field name; submits `YYYY-MM-DD`, `HH:mm` or `YYYY-MM-DDTHH:mm`, as native date, time and datetime-local inputs do             |
| `required`      | `boolean`                        | `false`    | Blocks a submit while `value` is `null`                                                                                             |
| `glow`          | `string`                         | `"violet"` | Lens light: house hue name or `#hex`                                                                                                |
| `tone`          | `"auto" \| "night" \| "day"`     | `"auto"`   | Night or day glass, or picked from what is behind it; as for SmokedGlass                                                            |
| `class`         | `string`                         | —          | Classes on the outer group                                                                                                          |
| `ref`           | `HTMLDivElement \| null`         | `null`     | Bindable outer group element                                                                                                        |

Other attributes (`aria-label`, `aria-labelledby`, `id`…) go to the outer `role="group"` element: name the group there.

## Keyboard and assistive tech

Each wheel is a focusable `role="spinbutton"` named in the locale ("Day", "Month", "Year", "Hours", "Minutes", "AM/PM" in English), with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` (the range `min` and `max` let it reach, given the other wheels) and `aria-valuetext` (the full month name, the period). A 12-hour wheel runs 12, 1 … 11, so it reports 12 as 0 (range 0–11) and its number rises with ArrowUp; `aria-valuetext` gives the hour as it is said.

| Key                 | Action                                                                                                          |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| ArrowUp / ArrowDown | Next / previous value                                                                                           |
| PageUp / PageDown   | A larger step: 7 days, 3 months, 10 years, 6 hours (3 on a 12-hour clock), 15 minutes                           |
| Home / End          | First / last value the range allows                                                                             |
| Digits and letters  | Jump to the first value whose number or name starts with what was typed (typing gathers for 0.9 s on one wheel) |

## Markup and state

```html
<div role="group" class="fancy-smoked-date-reel" data-mode="date" data-held data-disabled>
	<div class="fancy-smoked-date-reel-glass" data-glass-host data-glass="on">
		<canvas aria-hidden="true" data-glass-canvas></canvas>
		<span class="fancy-smoked-date-reel-lens" aria-hidden="true"></span>
		<!-- CSS lens, hidden under the glass -->
		<div class="fancy-smoked-date-reel-inner">
			<div role="spinbutton" data-reel-field="day" style="--fancy-reel-pos: 8">
				<span class="fancy-smoked-date-reel-rows" aria-hidden="true">
					<span class="fancy-smoked-date-reel-row" data-selected style="--fancy-reel-i: 8">9</span>
				</span>
			</div>
		</div>
	</div>
	<input type="text" tabindex="-1" aria-hidden="true" name="…" />
	<!-- with name or required -->
</div>
```

`data-held` is set while a wheel is dragged or scrolled. Rows the range rules out carry `data-out` and fade. The wheels render the rows near the lens only (four either side).

## Fallback, reduced motion, forced colours

- Before the first frame, during SSR and without WebGL2, the frame and the lens are CSS (smoke, blur, an ivory line).
- With `prefers-reduced-motion: reduce` keys, taps and releases jump straight to the value; a drag still follows the finger.
- In forced-colours mode the canvas is hidden; the frame and lens use system colours.

## Implementation notes

- One engine view: a `body` shape for the frame (radius 22) and a `lens` shape across the middle row (radius 12), both anchored on the decorative canvas. The backdrop is a soft band of the glow hue painted under the lens, so the lens bends it and the frame's bevel carries a breath of it. The lens swells while a wheel is held, and lights for 160 ms where a wheel lands.
- The drum is CSS: each row turns by its distance from the lens (`--fancy-reel-i − --fancy-reel-pos`, 20° per row) on a radius computed so neighbouring rows sit one row (36 px) apart at the front, and scales up to 12 % as it reaches the lens. One custom property per wheel changes per frame.
- Physics live in `smoked-date-reel-core.ts`, pure and tested: release velocity is a least-squares slope over the last 100 ms of pointer samples; the landing row is the glide's end under exponential friction (3.2 /s); the glide's friction is then tuned to end exactly on that row; below 120 px/s a 3.6 Hz spring (damping 0.82) seats it. Past an end the shown position is `(1 − 1 / (d · 0.55 / h + 1)) · h`.
- Calendar maths are in the same core (days in month, clamping the day when the month or year changes, min/max at the mode's granularity, reachable bounds per wheel, 12-hour mapping). The date half of the form value goes through `formatISODate` from the shared calendar core, as DatePicker's does. Labels and wheel order come from `Intl.DateTimeFormat` and `Intl.DisplayNames`.
- Years run from 1900 to 2100 unless `min` / `max` (or the value itself) say otherwise.
