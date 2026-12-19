<script lang="ts" module>
	import type { HTMLInputAttributes } from "svelte/elements";
	import type { MoltenSliderMode, MoltenSliderThemePreference } from "./molten-slider-core.js";

	interface BaseProps {
		/** Current value; bindable. In hue mode, the hue angle in degrees. */
		value?: number;
		/** Lower bound. Ignored in hue mode (0). */
		min?: number;
		/** Upper bound. Ignored in hue mode (360). */
		max?: number;
		/** Increment size, fractional steps included. */
		step?: number;
		/** Called with the new value on every change: drag, key, assistive tech. */
		onValueChange?: (value: number) => void;
		/** Called with the final value when a drag ends or a key or assistive tech sets it. */
		onValueCommit?: (value: number) => void;
		/**
		 * `"value"`: a plain range in one liquid hue. `"hue"`: a 0..360 hue picker,
		 * the bar painted with the hue wheel and the liquid tinted with the angle.
		 */
		mode?: MoltenSliderMode;
		/** Liquid hue in degrees (value mode). Unset: magenta on dark pages, yellow on light ones. */
		hue?: number;
		/** The page under the slider. `"auto"` follows the root's `dark`/`light` class, then the system. */
		theme?: MoltenSliderThemePreference;
		/** A faint blurred reflection under the slider. It overflows the box downward. */
		reflection?: boolean;
		/** Blocks dragging and keyboard interaction. */
		disabled?: boolean;
		/** Element id of the native range input. */
		id?: string;
		/** Native `name`, read on form submission. */
		name?: string;
		/** Accessible name, when no visible label points at the slider. */
		"aria-label"?: string;
		/** Id of the element that labels the slider. */
		"aria-labelledby"?: string;
		/** Text read out for a value (`aria-valuetext`). Hue mode defaults to "N degrees". */
		formatValue?: (value: number) => string;
		/** Additional CSS classes on the outer wrapper. Set the width here. */
		class?: string;
		/** Reference to the native `<input type="range">`. */
		ref?: HTMLInputElement | null;
	}

	export type MoltenSliderProps = BaseProps &
		Omit<HTMLInputAttributes, keyof BaseProps | "type" | "role">;
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import {
		createMediaQuery,
		createReducedMotion,
	} from "../_internals/motion/media-query.svelte.js";
	import { attachMolten, type MoltenView } from "../_internals/molten/molten-engine.js";
	import {
		MOLTEN_SLIDER_HEIGHT,
		moltenSliderFraction,
		moltenSliderFractionAt,
		moltenSliderGrabOffset,
		moltenSliderKey,
		moltenSliderRange,
		moltenSliderRootDark,
		moltenSliderRtl,
		moltenSliderScene,
		moltenSliderSnap,
		moltenSliderTheme,
		moltenSliderThumbCentre,
		moltenSliderTint,
		moltenSliderValueText,
	} from "./molten-slider-core.js";

	let {
		value = $bindable(0),
		min = 0,
		max = 100,
		step = 1,
		onValueChange,
		onValueCommit,
		mode = "value",
		hue,
		theme = "auto",
		reflection = false,
		disabled = false,
		id,
		name,
		"aria-label": ariaLabel,
		"aria-labelledby": ariaLabelledby,
		formatValue,
		class: className,
		ref = $bindable(null),
		oninput,
		onchange,
		onkeydown,
		...rest
	}: MoltenSliderProps = $props();

	const range = $derived(moltenSliderRange(mode, min, max, step));
	// On the step grid, as a native input rounds it: the thumb, aria-valuenow
	// and the form value agree.
	const snapped = $derived(moltenSliderSnap(value, range));
	const fraction = $derived(moltenSliderFraction(snapped, range));
	const valueText = $derived(moltenSliderValueText(snapped, mode, formatValue));

	// A bound value out of range or off the grid (or a range that moved under it)
	// is corrected once, and the correction reported.
	$effect(() => {
		const current = untrack(() => value);
		const next = moltenSliderSnap(current, range);
		if (next !== current) {
			value = next;
			onValueChange?.(next);
		}
	});

	const reduced = createReducedMotion();
	$effect(() => reduced.start());
	const prefersDark = createMediaQuery("(prefers-color-scheme: dark)", false);
	$effect(() => prefersDark.start());

	/** The root element's theme claim, followed while `theme` is `"auto"`. */
	let rootDark: boolean | null = $state(null);
	$effect(() => {
		if (theme !== "auto" || typeof document === "undefined") return;
		const root = document.documentElement;
		const read = () => {
			rootDark = moltenSliderRootDark(root.className, root.getAttribute("data-theme"));
		};
		read();
		if (typeof MutationObserver === "undefined") return;
		const watch = new MutationObserver(read);
		watch.observe(root, { attributes: true, attributeFilter: ["class", "data-theme"] });
		return () => watch.disconnect();
	});
	const resolvedTheme = $derived(moltenSliderTheme(theme, rootDark, prefersDark.current));
	const tint = $derived(moltenSliderTint(mode, snapped, hue, resolvedTheme));

	let direction = $state("ltr");
	const rtl = $derived(moltenSliderRtl(mode, direction));

	/** Is the thumb held by a pointer? */
	let held = $state(false);
	let grab = 0;

	const scene = $derived(
		moltenSliderScene({
			fraction,
			held: held && !disabled,
			mode,
			value: snapped,
			hue,
			theme: resolvedTheme,
			reflection,
			reducedMotion: reduced.current,
			rtl,
		})
	);

	let host: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let inner: HTMLSpanElement;
	let view: MoltenView | null = $state.raw(null);

	function readDirection(): void {
		if (host && typeof getComputedStyle === "function") {
			direction = getComputedStyle(host).direction === "rtl" ? "rtl" : "ltr";
		}
	}

	// One view per mount, attached with the first scene so the first frame is
	// already right. The canvas takes no pointer events: the host takes them.
	$effect(() => {
		const h = host;
		const c = canvas;
		const i = inner;
		if (!h || !c) return;
		const v = untrack(() => {
			readDirection();
			return attachMolten({ host: h, canvas: c, inner: i, scene });
		});
		if (!v) return;
		view = v;
		return () => {
			view = null;
			v.detach();
		};
	});

	// Every prop or state change reaches the engine, which diffs it.
	$effect(() => {
		view?.setScene(scene);
	});

	// A form reset puts the native input back on its default value and fires no
	// input event: the default is the authored value, read back after the reset.
	const initialValue = untrack(() => moltenSliderSnap(value, range));
	$effect(() => {
		const input = ref;
		if (!input) return;
		untrack(() => {
			input.defaultValue = String(initialValue);
		});
		const form = input.form;
		if (!form) return;
		let timer = 0;
		const onReset = () => {
			clearTimeout(timer);
			timer = window.setTimeout(() => setValue(Number(input.value)), 0);
		};
		form.addEventListener("reset", onReset);
		return () => {
			clearTimeout(timer);
			form.removeEventListener("reset", onReset);
		};
	});

	function setValue(raw: number): number {
		const next = moltenSliderSnap(raw, range);
		if (next !== snapped) {
			value = next;
			onValueChange?.(next);
		}
		return next;
	}

	function thumbSize(rect: DOMRect): number {
		return rect.height > 0 ? rect.height : MOLTEN_SLIDER_HEIGHT;
	}

	function moveTo(clientX: number): void {
		const rect = host.getBoundingClientRect();
		const f = moltenSliderFractionAt(clientX - grab, rect.left, rect.width, thumbSize(rect), rtl);
		setValue(range.min + f * (range.max - range.min));
	}

	function handlePointerDown(event: PointerEvent) {
		if (disabled || event.button !== 0) return;
		readDirection();
		const rect = host.getBoundingClientRect();
		const t = thumbSize(rect);
		const centre = moltenSliderThumbCentre(scene.thumb, rect.left, rect.width, t);
		grab = moltenSliderGrabOffset(event.clientX, centre, t);
		held = true;
		host.setPointerCapture?.(event.pointerId);
		event.preventDefault();
		ref?.focus({ preventScroll: true });
		moveTo(event.clientX);
	}

	function handlePointerMove(event: PointerEvent) {
		if (held) moveTo(event.clientX);
	}

	function end(event: PointerEvent) {
		if (!held) return;
		held = false;
		grab = 0;
		if (host.hasPointerCapture?.(event.pointerId)) host.releasePointerCapture(event.pointerId);
		onValueCommit?.(snapped);
	}

	function handleKeydown(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		onkeydown?.(event);
		if (disabled || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey)
			return;
		readDirection();
		const next = moltenSliderKey(event.key, snapped, range, rtl);
		if (next === null) return;
		// The keys are handled here, so every browser moves the same way.
		event.preventDefault();
		const before = snapped;
		setValue(next);
		if (next !== before) onValueCommit?.(next);
	}

	// Assistive tech that sets the value through the native input.
	function handleInput(event: Event & { currentTarget: HTMLInputElement }) {
		if (disabled) return;
		setValue(Number(event.currentTarget.value));
		oninput?.(event);
	}

	function handleChange(event: Event & { currentTarget: HTMLInputElement }) {
		if (disabled) return;
		onValueCommit?.(snapped);
		onchange?.(event);
	}
</script>

<div
	class={cn("fancy-molten-slider-wrap relative w-full", disabled && "opacity-50", className)}
	style:--fancy-molten-slider-hue={tint}
	style:--fancy-molten-slider-at={scene.thumb}
	data-molten-theme={resolvedTheme}
	data-mode={mode}
	data-disabled={disabled ? "" : undefined}
	data-held={held ? "" : undefined}
>
	<!-- svelte-ignore a11y_no_static_element_interactions -- the pointer drag is a shortcut
	     onto the native range input inside, which carries the role, the focus and the keys. -->
	<div
		bind:this={host}
		class="fancy-molten-slider"
		dir={mode === "hue" ? "ltr" : undefined}
		onpointerdown={handlePointerDown}
		onpointermove={handlePointerMove}
		onpointerup={end}
		onpointercancel={end}
		onlostpointercapture={() => {
			held = false;
			grab = 0;
		}}
	>
		<canvas bind:this={canvas} class="fancy-molten-slider-canvas" aria-hidden="true"></canvas>
		<span class="fancy-molten-slider-rail" aria-hidden="true"></span>
		<span bind:this={inner} class="fancy-molten-slider-inner" aria-hidden="true">
			<span class="fancy-molten-slider-thumb">
				<svg viewBox="0 0 20 12" width="18" height="11" fill="none" focusable="false">
					<path
						d="M6 1.5 1.5 6 6 10.5M14 1.5 18.5 6 14 10.5"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
			</span>
		</span>
		<input
			{...rest}
			bind:this={ref}
			type="range"
			class="fancy-molten-slider-input"
			{id}
			{name}
			min={range.min}
			max={range.max}
			step={range.step}
			value={snapped}
			{disabled}
			aria-label={ariaLabel}
			aria-labelledby={ariaLabelledby}
			aria-valuemin={range.min}
			aria-valuemax={range.max}
			aria-valuenow={snapped}
			aria-valuetext={valueText}
			oninput={handleInput}
			onchange={handleChange}
			onkeydown={handleKeydown}
		/>
	</div>
</div>

<style>
	.fancy-molten-slider-wrap {
		--fancy-molten-slider-h: 36px;
		/* Bar thickness: MOLTEN_SLIDER_BAR of the height, as the shader draws it. */
		--fancy-molten-slider-bar: calc(var(--fancy-molten-slider-h) * 0.53);
		--fancy-molten-slider-deg: calc(var(--fancy-molten-slider-hue, 324) * 1deg);
		--fancy-molten-slider-ink: #1b1a2b;
		--fancy-molten-slider-ring: #f4f2ee;
		--fancy-molten-slider-halo: rgb(16 14 30 / 0.65);
		color-scheme: dark;
	}

	.fancy-molten-slider-wrap[data-molten-theme="light"] {
		--fancy-molten-slider-ring: #17161f;
		--fancy-molten-slider-halo: rgb(255 255 255 / 0.75);
		color-scheme: light;
	}

	.fancy-molten-slider {
		position: relative;
		isolation: isolate;
		height: var(--fancy-molten-slider-h);
		cursor: pointer;
		touch-action: pan-y;
		user-select: none;
		-webkit-user-select: none;
		-webkit-tap-highlight-color: transparent;
	}

	.fancy-molten-slider-wrap[data-held] .fancy-molten-slider {
		cursor: grabbing;
	}

	.fancy-molten-slider-wrap[data-disabled] .fancy-molten-slider {
		cursor: not-allowed;
	}

	/* The engine sizes and places the canvas: it overflows the slider so the
	   bulge and the glow have room. */
	.fancy-molten-slider-canvas {
		position: absolute;
		z-index: -1;
		pointer-events: none;
	}

	/* The CSS bar: before the first frame, without WebGL2, under forced colours. */
	.fancy-molten-slider-rail {
		position: absolute;
		inset-inline: calc(var(--fancy-molten-slider-h) * 0.12);
		top: 50%;
		height: var(--fancy-molten-slider-bar);
		translate: 0 -50%;
		border-radius: 9999px;
		pointer-events: none;
		background:
			linear-gradient(
				180deg,
				rgb(255 255 255 / 0.75) 0%,
				rgb(255 255 255 / 0.18) 26%,
				transparent 48%,
				rgb(0 0 0 / 0.22) 100%
			),
			linear-gradient(
				90deg,
				hsl(calc(var(--fancy-molten-slider-deg) - 24deg) 92% 52%),
				hsl(var(--fancy-molten-slider-deg) 96% 56%) 50%,
				hsl(calc(var(--fancy-molten-slider-deg) + 24deg) 92% 48%)
			);
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.35),
			inset 0 -2px 4px rgb(0 0 0 / 0.2),
			0 0 14px hsl(var(--fancy-molten-slider-deg) 95% 60% / 0.4);
	}

	.fancy-molten-slider-wrap[data-mode="hue"] .fancy-molten-slider-rail {
		background:
			linear-gradient(
				180deg,
				rgb(255 255 255 / 0.75) 0%,
				rgb(255 255 255 / 0.18) 26%,
				transparent 48%,
				rgb(0 0 0 / 0.22) 100%
			),
			linear-gradient(
				90deg,
				hsl(0 92% 60%),
				hsl(60 92% 58%),
				hsl(120 88% 50%),
				hsl(180 90% 52%),
				hsl(240 92% 62%),
				hsl(300 92% 60%),
				hsl(360 92% 60%)
			);
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.35),
			inset 0 -2px 4px rgb(0 0 0 / 0.2),
			0 0 14px hsl(var(--fancy-molten-slider-deg) 95% 60% / 0.35);
	}

	/* The thumb rides on --molten-thumb-x once the engine runs; until then it
	   sits where the value puts it. */
	.fancy-molten-slider-inner {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.fancy-molten-slider-thumb {
		position: absolute;
		top: 50%;
		left: var(
			--molten-thumb-x,
			calc(
				var(--fancy-molten-slider-h) / 2 + var(--fancy-molten-slider-at, 0) *
					(100% - var(--fancy-molten-slider-h))
			)
		);
		display: grid;
		place-items: center;
		width: var(--fancy-molten-slider-h);
		height: var(--fancy-molten-slider-h);
		translate: -50% -50%;
		border-radius: 9999px;
		color: var(--fancy-molten-slider-ink);
		border: 2px solid transparent;
		background:
			radial-gradient(circle at 38% 30%, #ffffff 0%, #f1f2f8 42%, #d9dbe8 78%, #c7c9dc 100%)
				padding-box,
			conic-gradient(from 210deg, #ffd3f1, #c9efff, #e4ffd1, #ffe6bf, #e7d6ff, #ffd3f1) border-box;
		box-shadow:
			inset 0 1px 1px rgb(255 255 255 / 0.9),
			inset 0 -2px 4px rgb(40 36 70 / 0.18),
			0 3px 8px rgb(10 8 30 / 0.3);
	}

	/* The chevrons: dark ink on the pale glass, with a light halo so they hold
	   against the liquid seen through the lens. */
	.fancy-molten-slider-thumb svg {
		filter: drop-shadow(0 0 1.5px rgb(255 255 255 / 0.85));
	}

	.fancy-molten-slider:global([data-molten="on"]) .fancy-molten-slider-rail {
		visibility: hidden;
	}

	.fancy-molten-slider:global([data-molten="on"]) .fancy-molten-slider-thumb {
		border-color: transparent;
		background: none;
		box-shadow: none;
	}

	.fancy-molten-slider:not([data-molten="on"]) .fancy-molten-slider-canvas {
		visibility: hidden;
	}

	/* The real control: a native range input, transparent. It keeps the
	   focus, the keys, the form value and the semantics. */
	.fancy-molten-slider-input {
		/* Laid over the whole control so a screen reader's touch exploration finds
		   it where the bar is drawn; invisible and never hit-tested, so the host's
		   own pointer handling is untouched. */
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		padding: 0;
		border: 0;
		opacity: 0;
		pointer-events: none;
		appearance: none;
	}

	/* The focus ring is drawn around the thumb. */
	.fancy-molten-slider:has(.fancy-molten-slider-input:focus-visible) .fancy-molten-slider-thumb {
		box-shadow:
			0 0 0 3px var(--fancy-molten-slider-halo),
			0 0 0 5px var(--fancy-molten-slider-ring);
	}

	.fancy-molten-slider:not([data-molten="on"]):has(.fancy-molten-slider-input:focus-visible)
		.fancy-molten-slider-thumb {
		box-shadow:
			inset 0 1px 1px rgb(255 255 255 / 0.9),
			0 0 0 3px var(--fancy-molten-slider-halo),
			0 0 0 5px var(--fancy-molten-slider-ring);
	}

	@media (forced-colors: active) {
		.fancy-molten-slider-canvas {
			display: none;
		}

		.fancy-molten-slider:global([data-molten="on"]) .fancy-molten-slider-rail,
		.fancy-molten-slider-wrap[data-mode="hue"] .fancy-molten-slider-rail,
		.fancy-molten-slider-rail {
			visibility: visible;
			background: Canvas;
			border: 1px solid CanvasText;
			box-shadow: none;
		}

		.fancy-molten-slider:global([data-molten="on"]) .fancy-molten-slider-thumb,
		.fancy-molten-slider-thumb {
			background: ButtonFace;
			border: 2px solid ButtonText;
			color: ButtonText;
			box-shadow: none;
		}

		.fancy-molten-slider-thumb svg {
			filter: none;
		}

		.fancy-molten-slider:has(.fancy-molten-slider-input:focus-visible) .fancy-molten-slider-thumb {
			outline: 2px solid Highlight;
			outline-offset: 2px;
		}
	}

	/* A finger needs a 44 px target: the slider's hit box reaches above and below. */
	@media (pointer: coarse) {
		.fancy-molten-slider::before {
			content: "";
			position: absolute;
			inset: -4px 0;
		}
	}
</style>
