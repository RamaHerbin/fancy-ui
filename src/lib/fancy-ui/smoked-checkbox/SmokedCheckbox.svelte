<script lang="ts" module>
	import type { GlassTone } from "../_internals/glass/glass-engine.js";
	import type { HTMLInputAttributes } from "svelte/elements";
	import type { Snippet } from "svelte";

	interface BaseProps {
		/**
		 * Whether the box is checked; bindable. The real state underneath even
		 * while `indeterminate` is true: a click always resolves to a boolean.
		 */
		checked?: boolean;
		/**
		 * Mixed state, drawn as a dash; bindable. A DOM property with no HTML
		 * attribute, assigned to the element whenever it changes. Any
		 * interaction that changes `checked` clears it.
		 */
		indeterminate?: boolean;
		/** Called with the new checked value whenever the box is activated. */
		onCheckedChange?: (checked: boolean) => void;
		/** `aria-invalid` and a destructive ring outside the cap. Overridden by a surrounding FormField. */
		invalid?: boolean;
		/** Light colour of the cap while checked: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
		glow?: string;
		/**
		 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
		 * `"auto"`: picked from what is behind the glass, again when the theme changes.
		 */
		tone?: GlassTone;
		/** Blocks interaction; excluded from form submission. Overridden by a surrounding FormField. */
		disabled?: boolean;
		/** Native `required`. Overridden by a surrounding FormField. */
		required?: boolean;
		/** Element id. Overridden by a surrounding FormField's own `controlId`. */
		id?: string;
		/** Native `name`, read on form submission. */
		name?: string;
		/** Form value submitted while checked. */
		value?: string;
		/**
		 * Accessible name, rendered as `aria-label`. For a box with no visible
		 * `children` text; skip it when `children` already supplies the label.
		 */
		label?: string;
		/** Visible label text, rendered beside the box. */
		children?: Snippet;
		/** Additional CSS classes, merged onto the wrapping `<label>`. */
		class?: string;
		/** Element reference to the native `<input>`. */
		ref?: HTMLInputElement | null;
	}

	export type SmokedCheckboxProps = BaseProps & Omit<HTMLInputAttributes, keyof BaseProps | "type">;
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { getField } from "../_internals/field.svelte.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		attachGlass,
		resolveGlassHue,
		type GlassShape,
		type GlassView,
	} from "../_internals/glass/glass-engine.js";

	let {
		checked = $bindable(false),
		indeterminate = $bindable(false),
		onCheckedChange,
		invalid = false,
		glow = "violet",
		tone = "auto",
		disabled = false,
		required = false,
		id,
		name,
		value,
		label,
		children,
		class: className,
		ref = $bindable(null),
		onchange,
		"aria-label": ariaLabel,
		"aria-describedby": ariaDescribedby,
		"aria-invalid": ariaInvalid,
		...rest
	}: SmokedCheckboxProps = $props();

	/** The cap, CSS px. Mirrored by the stylesheet below. */
	const CAP = 22;
	const CAP_RADIUS = 7;

	const field = getField();
	const effectiveId = $derived(field?.controlId ?? id);
	const effectiveDisabled = $derived(field?.disabled ?? disabled);
	const effectiveRequired = $derived(field?.required ?? required);
	const effectiveInvalid = $derived(field?.invalid ?? invalid);

	/** The glow as a colour, for the CSS fallback cap and the mark's halo. */
	const glowRgb = $derived(
		resolveGlassHue(glow)
			.map((c) => Math.round(c * 255))
			.join(" ")
	);
	const glowColor = $derived(`rgb(${glowRgb})`);

	const visual = $derived(indeterminate ? "indeterminate" : checked ? "checked" : "unchecked");

	let host: HTMLSpanElement;
	let canvas: HTMLCanvasElement;
	let view: GlassView | null = $state.raw(null);
	let cap: GlassShape | null = $state.raw(null);
	let pressed = false;

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	// No HTML attribute reflects `indeterminate`: assign the property on every change.
	$effect(() => {
		if (ref) ref.indeterminate = indeterminate;
	});

	/** The state a form reset returns to: the one the box was created with. */
	const initialChecked = untrack(() => checked);
	const initialIndeterminate = untrack(() => indeterminate);

	// A form reset puts the native box back on its default state and fires no
	// change event. The default is set to the authored state, and once the
	// reset has run the box returns to it, mixed state included.
	$effect(() => {
		const input = ref;
		if (!input) return;
		input.defaultChecked = initialChecked;
		const form = input.form;
		if (!form) return;
		let timer = 0;
		const onReset = () => {
			clearTimeout(timer);
			timer = window.setTimeout(() => {
				indeterminate = initialIndeterminate;
				if (untrack(() => checked) === initialChecked) return;
				checked = initialChecked;
				onCheckedChange?.(initialChecked);
			}, 0);
		};
		form.addEventListener("reset", onReset);
		return () => {
			clearTimeout(timer);
			form.removeEventListener("reset", onReset);
		};
	});

	// One view, one body shape: the cap. It is anchored on the decorative
	// canvas, which takes no pointer events, so the engine's own listeners
	// never fire: the wrapper swells it on press and lights it from the state.
	$effect(() => {
		const h = host;
		if (!h || !canvas) return;
		const v = untrack(() => attachGlass({ tone, host: h, canvas, reducedMotion: reduced.current }));
		if (!v) return;
		const s = untrack(() =>
			v.addShape(canvas, {
				kind: "body",
				radius: CAP_RADIUS,
				glow,
				swell: true,
				press: true,
				rect: { x: 0, y: 0, width: CAP, height: CAP },
			})
		);
		view = v;
		cap = s;
		return () => {
			view = null;
			cap = null;
			pressed = false;
			v.detach();
		};
	});

	$effect(() => {
		view?.update({ tone, reducedMotion: reduced.current });
	});

	$effect(() => {
		const g = glow;
		untrack(() => cap?.update({ glow: g }));
	});

	// Checked or mixed: the cap is lit from inside. Cleared: the light fades.
	$effect(() => {
		const s = cap;
		if (!s) return;
		if (visual === "unchecked") s.release();
		else s.press();
	});

	function press(): void {
		if (effectiveDisabled || pressed) return;
		pressed = true;
		cap?.hover(true);
	}

	function unpress(): void {
		if (!pressed) return;
		pressed = false;
		cap?.hover(false);
	}

	function handleChange(event: Event & { currentTarget: HTMLInputElement }) {
		// A synthetic event can walk past the native disabled guard: put the
		// box back so the visible state never drifts from the model.
		if (effectiveDisabled) {
			event.currentTarget.checked = checked;
			return;
		}
		const next = event.currentTarget.checked;
		checked = next;
		indeterminate = false;
		onCheckedChange?.(next);
		onchange?.(event);
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === " " && !event.repeat) press();
	}

	function handleKeyup(event: KeyboardEvent) {
		if (event.key === " ") unpress();
	}

	const wrapperClasses = $derived(
		cn(
			"fancy-smoked-checkbox-wrap inline-flex items-center gap-2.5 text-sm",
			effectiveDisabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
			className
		)
	);
</script>

<label
	class={wrapperClasses}
	style:--fancy-smoked-checkbox-glow={glowColor}
	data-disabled={effectiveDisabled ? "" : undefined}
	onpointerdown={(e) => e.button === 0 && press()}
	onpointerup={unpress}
	onpointercancel={unpress}
	onpointerleave={unpress}
>
	<span
		bind:this={host}
		class="fancy-smoked-checkbox"
		data-glass-host=""
		data-glass-tone={tone === "auto" ? undefined : tone}
		data-state={visual}
		data-invalid={effectiveInvalid ? "" : undefined}
	>
		<canvas
			bind:this={canvas}
			class="fancy-smoked-checkbox-canvas"
			aria-hidden="true"
			data-glass-canvas=""
		></canvas>
		<input
			{...rest}
			bind:this={ref}
			type="checkbox"
			class="fancy-smoked-checkbox-input"
			id={effectiveId}
			{name}
			{value}
			{checked}
			disabled={effectiveDisabled}
			required={effectiveRequired}
			aria-checked={indeterminate ? "mixed" : checked}
			aria-invalid={effectiveInvalid ? "true" : ariaInvalid}
			aria-describedby={[field?.describedBy, ariaDescribedby].filter(Boolean).join(" ") ||
				undefined}
			aria-label={label ?? ariaLabel}
			onchange={handleChange}
			onkeydown={handleKeydown}
			onkeyup={handleKeyup}
			onblur={unpress}
		/>
		<svg
			class="fancy-smoked-checkbox-mark"
			viewBox="0 0 22 22"
			aria-hidden="true"
			focusable="false"
		>
			<path class="fancy-smoked-checkbox-check" d="M6.2 11.4 9.6 14.6 15.8 7.8" pathLength="1" />
			<path class="fancy-smoked-checkbox-dash" d="M7 11h8" pathLength="1" />
		</svg>
	</span>
	{#if children}
		<span class="fancy-smoked-checkbox-label">{@render children()}</span>
	{/if}
</label>

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-checkbox-wrap {
		--sg-edge-18: light-dark(rgb(23 23 28 / 0.15), rgb(242 241 236 / 0.18));
		--sg-edge-top-20: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.2));
		--sg-halo-55: light-dark(rgb(255 255 255 / 0.72), rgb(16 16 20 / 0.55));
		--sg-ink: light-dark(#17171c, #f2f1ec);
		--sg-ring: light-dark(#17171c, #f2f1ec);
		--sg-shadow-50: light-dark(rgb(22 24 36 / 0.16), rgb(0 0 0 / 0.5));
		--sg-sheen-07: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.07));
		--sg-sheen-08: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.08));
		--sg-surface-84: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.84));
		--sg-surface-90: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.9));
	}

	[data-glass-host][data-glass-tone="night"] {
		color-scheme: dark;
	}

	[data-glass-host][data-glass-tone="day"] {
		color-scheme: light;
	}

	.fancy-smoked-checkbox-wrap {
		-webkit-tap-highlight-color: transparent;
	}

	.fancy-smoked-checkbox {
		position: relative;
		isolation: isolate;
		display: inline-block;
		flex: none;
		width: 22px;
		height: 22px;
		border-radius: 7px;
		vertical-align: middle;
	}

	/* The engine draws into a canvas larger than the cap by the shadow bleed
	   (24 px each side, GLASS_PAD), behind the input and the mark. */
	.fancy-smoked-checkbox-canvas {
		position: absolute;
		inset: -24px;
		width: calc(100% + 48px);
		height: calc(100% + 48px);
		z-index: -1;
		pointer-events: none;
	}

	/* The native checkbox covers the cap: clicks, keys, focus ring and form
	   value are its own. The glass under it is decoration. */
	.fancy-smoked-checkbox-input {
		appearance: none;
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		border: 0;
		border-radius: inherit;
		background: transparent;
		cursor: inherit;
	}

	.fancy-smoked-checkbox-input:focus-visible {
		outline: 2px solid var(--sg-ring);
		outline-offset: 3px;
		box-shadow: 0 0 0 6px var(--sg-halo-55);
	}

	/* Invalid: a destructive ring outside the cap, kept whether checked or
	   not; offset past the focus ring so the two never merge. */
	.fancy-smoked-checkbox[data-invalid] .fancy-smoked-checkbox-input {
		box-shadow:
			0 0 0 3px var(--sg-halo-55),
			0 0 0 4.5px var(--color-destructive, oklch(0.63 0.24 25));
	}

	.fancy-smoked-checkbox[data-invalid] .fancy-smoked-checkbox-input:focus-visible {
		outline-offset: 7px;
	}

	/* The mark: real strokes, drawn with the pathLength-normalised dash, lit
	   in the glow's hue as if seen through the cap. */
	.fancy-smoked-checkbox-mark {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
		color: var(--sg-ink);
		filter: drop-shadow(
			0 0 3px color-mix(in oklab, var(--fancy-smoked-checkbox-glow, #8b5cf6) 85%, transparent)
		);
	}

	.fancy-smoked-checkbox-mark path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
	}

	.fancy-smoked-checkbox[data-state="checked"] .fancy-smoked-checkbox-check,
	.fancy-smoked-checkbox[data-state="indeterminate"] .fancy-smoked-checkbox-dash {
		stroke-dashoffset: 0;
	}

	/* Only the draw is gated: without motion the mark is simply there. */
	@media (prefers-reduced-motion: no-preference) {
		.fancy-smoked-checkbox-mark path {
			transition: stroke-dashoffset var(--ft-duration-base, 300ms)
				var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1));
		}

		/* The tick waits for the cap to swell, then draws under it. */
		.fancy-smoked-checkbox[data-state="checked"] .fancy-smoked-checkbox-check {
			transition-delay: var(--ft-duration-micro, 80ms);
		}
	}

	/* CSS glass: on the server, before the first frame, and without WebGL2. */
	.fancy-smoked-checkbox:not([data-glass="on"]) {
		background: linear-gradient(180deg, var(--sg-sheen-07), transparent 55%), var(--sg-surface-84);
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-20),
			inset 0 0 0 1px var(--sg-edge-18),
			0 4px 10px -4px var(--sg-shadow-50);
		-webkit-backdrop-filter: blur(10px) saturate(140%);
		backdrop-filter: blur(10px) saturate(140%);
		transition: background-color var(--ft-duration-fast, 150ms)
			var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
	}

	.fancy-smoked-checkbox:not([data-glass="on"]):not([data-state="unchecked"]) {
		background:
			linear-gradient(180deg, var(--sg-sheen-08), transparent 55%),
			color-mix(in oklab, var(--fancy-smoked-checkbox-glow, #8b5cf6) 45%, var(--sg-surface-90));
	}

	.fancy-smoked-checkbox:not([data-glass="on"]) .fancy-smoked-checkbox-canvas {
		visibility: hidden;
	}

	@media (forced-colors: active) {
		.fancy-smoked-checkbox-canvas {
			display: none;
		}

		.fancy-smoked-checkbox,
		.fancy-smoked-checkbox:not([data-glass="on"]),
		.fancy-smoked-checkbox:not([data-glass="on"]):not([data-state="unchecked"]) {
			background: Canvas;
			border: 1px solid CanvasText;
			box-shadow: none;
			backdrop-filter: none;
		}

		.fancy-smoked-checkbox-mark {
			color: CanvasText;
			filter: none;
		}

		.fancy-smoked-checkbox-input:focus-visible {
			outline-color: Highlight;
		}
	}

	/* A finger needs a 44 px target. The box keeps its 22 px look; an invisible
	   margin around it, under the input, lands on the label, which toggles it. */
	@media (pointer: coarse) {
		.fancy-smoked-checkbox::after {
			content: "";
			position: absolute;
			inset: min(0px, calc(50% - 22px));
			z-index: -1;
		}
	}
</style>
