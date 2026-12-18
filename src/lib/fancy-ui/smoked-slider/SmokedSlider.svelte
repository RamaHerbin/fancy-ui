<script lang="ts" module>
	import type { GlassTone } from "../_internals/glass/glass-engine.js";
	import type { HTMLInputAttributes } from "svelte/elements";

	interface BaseProps {
		/** Current value; bindable. */
		value?: number;
		/** Called with the new value on every input event. */
		onValueChange?: (value: number) => void;
		/** Lower bound. */
		min?: number;
		/** Upper bound. */
		max?: number;
		/** Increment size, including fractional steps. */
		step?: number;
		/** Shows the current value above the thumb, following it. */
		showValue?: boolean;
		/** Colour of the fill under the glass: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
		glow?: string;
		/**
		 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
		 * `"auto"`: picked from what is behind the glass, again when the theme changes.
		 */
		tone?: GlassTone;
		/** Blocks dragging and keyboard interaction. Overridden by a surrounding FormField. */
		disabled?: boolean;
		/** Element id. Overridden by a surrounding FormField's own `controlId`. */
		id?: string;
		/** Native `name`, read on form submission. */
		name?: string;
		/** Accessible name, for a slider with no visible label next to it. */
		label?: string;
		/** Additional CSS classes on the outer wrapper. Set the width here. */
		class?: string;
		/** Reference to the native `<input type="range">`. */
		ref?: HTMLInputElement | null;
	}

	export type SmokedSliderProps = BaseProps &
		Omit<HTMLInputAttributes, keyof BaseProps | "type" | "role">;
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { getField } from "../_internals/field.svelte.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		attachGlass,
		resolveGlassHue,
		type GlassBackdropProvider,
		type GlassShape,
		type GlassView,
	} from "../_internals/glass/glass-engine.js";
	import {
		createSpring,
		snapSpring,
		stepSpring,
		type GlassSpring,
	} from "../_internals/glass/glass-spring.js";
	import {
		SLIDER_HEIGHT,
		SLIDER_MOVE_SPRING,
		SLIDER_OPEN_SPRING,
		SLIDER_THUMB,
		sliderFillRect,
		sliderFraction,
		sliderPhysicalX,
		sliderSnap,
		sliderThumbOffset,
		sliderThumbRect,
		sliderTrackRect,
	} from "./smoked-slider-core.js";

	let {
		value = $bindable(0),
		onValueChange,
		min = 0,
		max = 100,
		step = 1,
		showValue = false,
		glow = "violet",
		tone = "auto",
		disabled = false,
		id,
		name,
		label,
		class: className,
		ref = $bindable(null),
		oninput,
		onchange,
		onkeydown,
		onkeyup,
		onpointerdown,
		"aria-label": ariaLabel,
		"aria-describedby": ariaDescribedby,
		"aria-invalid": ariaInvalid,
		...rest
	}: SmokedSliderProps = $props();

	/** The glass lens follows the thumb this tightly (Hz, critically damped). */
	const TRACK_FREQUENCY = 60;
	/** While held, the thumb follows the pointer this tightly: fast, never past it. */
	const HELD_SPRING = [16, 1] as const;
	/** Where the track is empty the fill is a touch lighter than flat smoke (by day, darker than frost). */
	const GROOVE = { night: "rgb(242 241 236 / 0.09)", day: "rgb(23 23 28 / 0.08)" } as const;
	/** How far above and below the track the fill is painted, CSS px. */
	const FILL_BLEED = 18;

	const field = getField();
	const effectiveId = $derived(field?.controlId ?? id);
	const effectiveDisabled = $derived(field?.disabled ?? disabled);
	const effectiveInvalid = $derived(field?.invalid ?? false);

	// On the step grid, as the native input rounds it: the thumb, aria-valuenow
	// and the label then agree with the value a form submits.
	const snappedValue = $derived(sliderSnap(value, min, max, step));
	const fraction = $derived(sliderFraction(snappedValue, min, max));
	const glowRgb = $derived(
		resolveGlassHue(glow)
			.map((c) => Math.round(c * 255))
			.join(" ")
	);
	const glowColor = $derived(`rgb(${glowRgb})`);

	// Corrects a bound value left out of range (or by a shrinking max), as Slider
	// does, or off the step grid (or by a changed step).
	$effect(() => {
		const current = untrack(() => value);
		const snapped = sliderSnap(current, min, max, step);
		if (snapped !== current) {
			value = snapped;
			onValueChange?.(snapped);
		}
	});

	/** The value a form reset returns to: the one the slider was created with. */
	const initialValue = untrack(() => sliderSnap(value, min, max, step));

	// A form reset puts the native input back on its default value and fires no
	// input event. The default is set to the authored value (the browser's own
	// is the midpoint), and the reset value is read back once the reset has run.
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
			timer = window.setTimeout(() => {
				const next = sliderSnap(Number(input.value), min, max, step);
				if (next === untrack(() => value)) return;
				value = next;
				onValueChange?.(next);
			}, 0);
		};
		form.addEventListener("reset", onReset);
		return () => {
			clearTimeout(timer);
			form.removeEventListener("reset", onReset);
		};
	});

	let host: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let view: GlassView | null = $state.raw(null);
	let track: GlassShape | null = null;
	let lens: GlassShape | null = null;
	let invalidate: (() => void) | null = null;

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	/** Where the thumb is drawn, as a fraction: follows the springs, not only the value. */
	let shown = $state(untrack(() => fraction));
	/** Is the thumb held by a pointer? */
	let held = $state(false);

	let width = 0;
	let rtl = false;
	const cx: GlassSpring = createSpring(0, ...SLIDER_MOVE_SPRING);
	const open: GlassSpring = createSpring(0, ...SLIDER_OPEN_SPRING);
	let raf = 0;
	let last = 0;

	function size() {
		return { width, height: SLIDER_HEIGHT };
	}

	/** The physical x of the thumb centre for a fraction of the range. */
	function centreOf(f: number): number {
		return sliderPhysicalX(sliderThumbOffset(f, width, SLIDER_THUMB.width), width, rtl);
	}

	/** Back from a physical x to a fraction, for the fill and the value label. */
	function fractionOf(x: number): number {
		const room = width - SLIDER_THUMB.width;
		if (room <= 0) return 0;
		const offset = rtl ? width - x : x;
		return Math.min(1, Math.max(0, (offset - SLIDER_THUMB.width / 2) / room));
	}

	// The fill, painted where it sits under the glass so the lens bends it.
	const fill: GlassBackdropProvider = {
		paint(target, rect, scale, view) {
			const x = target.getContext("2d");
			if (!x || !host || width <= 0) return false;
			const groove = GROOVE[view?.tone ?? "night"];
			const hr = host.getBoundingClientRect();
			const ox = hr.left + window.scrollX - rect.x;
			const oy = hr.top + window.scrollY - rect.y;
			x.setTransform(scale, 0, 0, scale, ox * scale, oy * scale);
			// Away from the thumb the track and its fill are painted taller than
			// the track: the bevel refracts from up to a bevel's width away and
			// must still land on them. Under the lens they are painted at their
			// true height, so the lens shows the track itself, magnified and bent.
			const t = sliderTrackRect(size());
			const under = sliderThumbRect(cx.value, open.value, size());
			const f = sliderFillRect(cx.value, size(), rtl);
			const g = x.createLinearGradient(rtl ? f.x + f.width : f.x, 0, rtl ? f.x : f.x + f.width, 0);
			g.addColorStop(0, `rgb(${glowRgb} / 0.6)`);
			g.addColorStop(1, glowColor);
			const band = (top: number, height: number) => {
				x.fillStyle = groove;
				x.fillRect(t.x - FILL_BLEED, top, t.width + 2 * FILL_BLEED, height);
				if (f.width <= 0.5) return;
				x.fillStyle = g;
				// From beyond the start edge (the rounded end refracts too) to the thumb centre.
				x.fillRect(rtl ? f.x : f.x - FILL_BLEED, top, f.width + FILL_BLEED, height);
			};
			x.save();
			x.beginPath();
			x.rect(
				t.x - FILL_BLEED,
				-FILL_BLEED,
				t.width + 2 * FILL_BLEED,
				SLIDER_HEIGHT + 2 * FILL_BLEED
			);
			x.rect(under.x, -FILL_BLEED, under.width, SLIDER_HEIGHT + 2 * FILL_BLEED);
			x.clip("evenodd");
			band(t.y - FILL_BLEED, t.height + 2 * FILL_BLEED);
			x.restore();
			x.save();
			x.beginPath();
			x.rect(under.x, -FILL_BLEED, under.width, SLIDER_HEIGHT + 2 * FILL_BLEED);
			x.clip();
			band(t.y, t.height);
			x.restore();
			return true;
		},
		subscribe(fn) {
			invalidate = fn;
			return () => {
				if (invalidate === fn) invalidate = null;
			};
		},
	};

	function push(): void {
		lens?.update({
			rect: sliderThumbRect(cx.value, open.value, size()),
			layoutFrequency: TRACK_FREQUENCY,
			layoutDamping: 1,
		});
		shown = fractionOf(cx.value);
		invalidate?.();
	}

	function stopLoop(): void {
		if (raf) cancelAnimationFrame(raf);
		raf = 0;
		last = 0;
	}

	function frame(now: number): void {
		raf = 0;
		const dt = last ? (now - last) / 1000 : 1 / 60;
		last = now;
		const a = stepSpring(cx, dt);
		const b = stepSpring(open, dt);
		push();
		if (a || b) raf = requestAnimationFrame(frame);
		else last = 0;
	}

	function kick(): void {
		if (reduced.current || !view) {
			stopLoop();
			snapSpring(cx);
			snapSpring(open);
			push();
			return;
		}
		if (!raf) raf = requestAnimationFrame(frame);
	}

	function measure(): void {
		if (!host) return;
		width = host.offsetWidth;
		rtl = getComputedStyle(host).direction === "rtl";
	}

	function relayout(): void {
		measure();
		track?.update({ rect: sliderTrackRect(size()) });
		cx.target = centreOf(fraction);
		snapSpring(cx);
		push();
	}

	// One view per mount: the track as a body, the thumb as a lens, and the
	// fill painted as the glass backdrop. Both shapes are anchored on the
	// decorative canvas, which takes no pointer events: the native range
	// input over them takes every pointer and key, the wrapper moves the glass.
	$effect(() => {
		const h = host;
		if (!h || !canvas) return;
		const v = untrack(() => {
			measure();
			cx.target = centreOf(fraction);
			snapSpring(cx);
			return attachGlass({
				tone,
				toneFrom: "page",
				host: h,
				canvas,
				backdrop: fill,
				frost: 0,
				reducedMotion: reduced.current,
			});
		});
		if (!v) return;
		untrack(() => {
			const t = sliderTrackRect(size());
			track = v.addShape(canvas, {
				kind: "body",
				radius: t.height / 2,
				glow,
				swell: false,
				press: false,
				rect: t,
			});
			lens = v.addShape(canvas, {
				kind: "lens",
				radius: SLIDER_HEIGHT,
				glow,
				swell: true,
				press: true,
				rect: sliderThumbRect(cx.value, open.value, size()),
				layoutFrequency: TRACK_FREQUENCY,
				layoutDamping: 1,
			});
		});
		const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(relayout);
		resize?.observe(h);
		view = v;
		return () => {
			resize?.disconnect();
			stopLoop();
			view = null;
			track = null;
			lens = null;
			v.detach();
		};
	});

	$effect(() => {
		view?.update({ tone, reducedMotion: reduced.current });
	});

	$effect(() => {
		const g = glow;
		void glowColor;
		untrack(() => {
			lens?.update({ glow: g });
			invalidate?.();
		});
	});

	// The value drives the thumb, whoever changed it: a drag, a key, a binding.
	$effect(() => {
		const f = fraction;
		if (!view) {
			shown = f;
			return;
		}
		untrack(() => {
			measure();
			const [hz, z] = held ? HELD_SPRING : SLIDER_MOVE_SPRING;
			cx.frequency = hz;
			cx.damping = z;
			cx.target = centreOf(f);
			kick();
		});
	});

	// Held by a pointer: the pill opens into a lens until it is let go.
	$effect(() => {
		const on = held;
		if (!view) return;
		untrack(() => {
			open.target = on ? 1 : 0;
			lens?.hover(on);
			kick();
		});
	});

	$effect(() => () => stopLoop());

	function release(): void {
		held = false;
	}

	$effect(() => {
		if (!held) return;
		window.addEventListener("pointerup", release);
		window.addEventListener("pointercancel", release);
		return () => {
			window.removeEventListener("pointerup", release);
			window.removeEventListener("pointercancel", release);
		};
	});

	function handlePointerDown(event: PointerEvent & { currentTarget: HTMLInputElement }) {
		if (!effectiveDisabled && event.button === 0) held = true;
		onpointerdown?.(event);
	}

	// A synthetic event can walk past the native disabled guard: repeat it.
	function handleInput(event: Event & { currentTarget: HTMLInputElement }) {
		if (effectiveDisabled) return;
		const next = Number(event.currentTarget.value);
		value = next;
		onValueChange?.(next);
		oninput?.(event);
	}

	function handleChange(event: Event & { currentTarget: HTMLInputElement }) {
		if (effectiveDisabled) return;
		onchange?.(event);
	}

	/** Keys that move the value: the lens swells while one is held. */
	const MOVE_KEYS = new Set([
		"ArrowLeft",
		"ArrowRight",
		"ArrowUp",
		"ArrowDown",
		"Home",
		"End",
		"PageUp",
		"PageDown",
	]);

	function handleKeydown(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		if (!effectiveDisabled && MOVE_KEYS.has(event.key) && !event.repeat) lens?.hover(true);
		onkeydown?.(event);
	}

	function handleKeyup(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		if (MOVE_KEYS.has(event.key) && !held) lens?.hover(false);
		onkeyup?.(event);
	}
</script>

<div
	class={cn(
		"fancy-smoked-slider-wrap relative w-full",
		showValue && "pt-7",
		effectiveDisabled && "opacity-50",
		className
	)}
	style:--fancy-smoked-slider-glow={glowColor}
	style:--fancy-smoked-slider-at={shown}
	data-disabled={effectiveDisabled ? "" : undefined}
	data-held={held ? "" : undefined}
>
	{#if showValue}
		<!-- Decorative: the input's own aria-valuenow carries the number. -->
		<span class="fancy-smoked-slider-value" aria-hidden="true">{snappedValue}</span>
	{/if}
	<div
		bind:this={host}
		class="fancy-smoked-slider"
		data-glass-host=""
		data-glass-tone={tone === "auto" ? undefined : tone}
		onpointerenter={() => !effectiveDisabled && lens?.hover(true)}
		onpointerleave={() => !held && lens?.hover(false)}
	>
		<canvas
			bind:this={canvas}
			class="fancy-smoked-slider-canvas"
			aria-hidden="true"
			data-glass-canvas=""
		></canvas>
		<span class="fancy-smoked-slider-rail" aria-hidden="true">
			<span class="fancy-smoked-slider-fill"></span>
		</span>
		<input
			{...rest}
			bind:this={ref}
			type="range"
			class="fancy-smoked-slider-input"
			id={effectiveId}
			{name}
			{min}
			{max}
			{step}
			value={snappedValue}
			disabled={effectiveDisabled}
			aria-describedby={[field?.describedBy, ariaDescribedby].filter(Boolean).join(" ") ||
				undefined}
			aria-invalid={effectiveInvalid ? "true" : ariaInvalid}
			aria-valuemin={min}
			aria-valuemax={max}
			aria-valuenow={snappedValue}
			aria-label={label ?? ariaLabel}
			oninput={handleInput}
			onchange={handleChange}
			onpointerdown={handlePointerDown}
			onkeydown={handleKeydown}
			onkeyup={handleKeyup}
			onblur={() => !held && lens?.hover(false)}
		/>
	</div>
</div>

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-slider-wrap {
		--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
		--sg-edge-16: light-dark(rgb(23 23 28 / 0.14), rgb(242 241 236 / 0.16));
		--sg-edge-35: light-dark(rgb(23 23 28 / 0.3), rgb(242 241 236 / 0.35));
		--sg-edge-top-16: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.16));
		--sg-halo-60: light-dark(rgb(255 255 255 / 0.72), rgb(16 16 20 / 0.6));
		--sg-ink: light-dark(#17171c, #f2f1ec);
		--sg-ring: light-dark(#17171c, #f2f1ec);
		--sg-shadow-45: light-dark(rgb(22 24 36 / 0.14), rgb(0 0 0 / 0.45));
		--sg-sheen-06: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.06));
		--sg-surface-78: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.78));
		--sg-surface-84: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.84));
	}

	[data-glass-host][data-glass-tone="night"] {
		color-scheme: dark;
	}

	[data-glass-host][data-glass-tone="day"] {
		color-scheme: light;
	}

	/* Thumb and track geometry, mirrored by the constants in the core. */
	.fancy-smoked-slider-wrap {
		--fancy-smoked-slider-thumb-w: 30px;
		--fancy-smoked-slider-thumb-h: 20px;
		--fancy-smoked-slider-track-h: 12px;
		/* Where the thumb centre sits from the start edge, as the browser places it. */
		--fancy-smoked-slider-centre: calc(
			var(--fancy-smoked-slider-thumb-w) / 2 + var(--fancy-smoked-slider-at, 0) *
				(100% - var(--fancy-smoked-slider-thumb-w))
		);
	}

	.fancy-smoked-slider {
		position: relative;
		isolation: isolate;
		height: 32px;
		border-radius: 9999px;
	}

	/* The engine draws into a canvas larger than the slider by the shadow
	   bleed (24 px each side, GLASS_PAD), behind the input. */
	.fancy-smoked-slider-canvas {
		position: absolute;
		inset: -24px;
		width: calc(100% + 48px);
		height: calc(100% + 48px);
		z-index: -1;
		pointer-events: none;
	}

	/* The CSS track and fill: drawn before the first frame and without WebGL2.
	   Under the glass the same fill is painted into the glass backdrop. */
	.fancy-smoked-slider-rail {
		position: absolute;
		inset-inline: 0;
		top: 50%;
		height: var(--fancy-smoked-slider-track-h);
		translate: 0 -50%;
		border-radius: 9999px;
		pointer-events: none;
		background: linear-gradient(180deg, var(--sg-sheen-06), transparent 60%), var(--sg-surface-84);
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-16),
			inset 0 0 0 1px var(--sg-edge-14);
		-webkit-backdrop-filter: blur(10px) saturate(140%);
		backdrop-filter: blur(10px) saturate(140%);
	}

	.fancy-smoked-slider-fill {
		position: absolute;
		inset-block: 2px;
		inset-inline-start: 2px;
		width: calc(var(--fancy-smoked-slider-centre) - 2px);
		border-radius: inherit;
		background: linear-gradient(
			to right,
			color-mix(in oklab, var(--fancy-smoked-slider-glow, #8b5cf6) 50%, transparent),
			var(--fancy-smoked-slider-glow, #8b5cf6)
		);
	}

	.fancy-smoked-slider-fill:dir(rtl) {
		background: linear-gradient(
			to left,
			color-mix(in oklab, var(--fancy-smoked-slider-glow, #8b5cf6) 50%, transparent),
			var(--fancy-smoked-slider-glow, #8b5cf6)
		);
	}

	.fancy-smoked-slider:global([data-glass="on"]) .fancy-smoked-slider-rail {
		visibility: hidden;
	}

	.fancy-smoked-slider:not([data-glass="on"]) .fancy-smoked-slider-canvas {
		visibility: hidden;
	}

	/* The native range input covers the slider: it takes the pointer, the
	   keys, the focus ring and the form value. Its thumb is the glass pill's
	   size, so a press lands where the glass is drawn. */
	.fancy-smoked-slider-input {
		appearance: none;
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		background: transparent;
		cursor: pointer;
		touch-action: pan-y;
		-webkit-tap-highlight-color: transparent;
	}

	.fancy-smoked-slider-input:disabled {
		cursor: not-allowed;
	}

	.fancy-smoked-slider-input:focus-visible {
		outline: none;
	}

	.fancy-smoked-slider-input::-webkit-slider-runnable-track {
		height: 100%;
		background: transparent;
	}

	.fancy-smoked-slider-input::-moz-range-track {
		height: 100%;
		background: transparent;
	}

	.fancy-smoked-slider-input::-webkit-slider-thumb {
		appearance: none;
		width: var(--fancy-smoked-slider-thumb-w);
		height: var(--fancy-smoked-slider-thumb-h);
		margin-top: calc((32px - var(--fancy-smoked-slider-thumb-h)) / 2);
		border: 0;
		border-radius: 9999px;
		background: transparent;
	}

	.fancy-smoked-slider-input::-moz-range-thumb {
		width: var(--fancy-smoked-slider-thumb-w);
		height: var(--fancy-smoked-slider-thumb-h);
		border: 0;
		border-radius: 9999px;
		background: transparent;
	}

	/* The focus ring is the native thumb's own: an ivory line around the pill. */
	.fancy-smoked-slider-input:focus-visible::-webkit-slider-thumb {
		box-shadow:
			0 0 0 3px var(--sg-halo-60),
			0 0 0 5px var(--sg-ring);
	}

	.fancy-smoked-slider-input:focus-visible::-moz-range-thumb {
		box-shadow:
			0 0 0 3px var(--sg-halo-60),
			0 0 0 5px var(--sg-ring);
	}

	/* CSS thumb: the pill, without WebGL2 and before the first frame. */
	.fancy-smoked-slider:not([data-glass="on"]) .fancy-smoked-slider-input::-webkit-slider-thumb {
		background:
			radial-gradient(ellipse at 40% 30%, rgb(255 255 255 / 0.3), transparent 65%),
			light-dark(rgb(252 252 250 / 0.98), rgb(44 44 52 / 0.96));
		box-shadow:
			inset 0 0 0 1px var(--sg-edge-35),
			0 2px 6px var(--sg-shadow-45);
	}

	.fancy-smoked-slider:not([data-glass="on"]) .fancy-smoked-slider-input::-moz-range-thumb {
		background:
			radial-gradient(ellipse at 40% 30%, rgb(255 255 255 / 0.3), transparent 65%),
			light-dark(rgb(252 252 250 / 0.98), rgb(44 44 52 / 0.96));
		box-shadow:
			inset 0 0 0 1px var(--sg-edge-35),
			0 2px 6px var(--sg-shadow-45);
	}

	.fancy-smoked-slider:not([data-glass="on"])
		.fancy-smoked-slider-input:focus-visible::-webkit-slider-thumb {
		box-shadow:
			0 0 0 3px var(--sg-halo-60),
			0 0 0 5px var(--sg-ring);
	}

	.fancy-smoked-slider:not([data-glass="on"])
		.fancy-smoked-slider-input:focus-visible::-moz-range-thumb {
		box-shadow:
			0 0 0 3px var(--sg-halo-60),
			0 0 0 5px var(--sg-ring);
	}

	.fancy-smoked-slider-value {
		position: absolute;
		top: 0;
		inset-inline-start: var(--fancy-smoked-slider-centre);
		translate: -50% 0;
		padding: 1px 8px;
		border-radius: 9999px;
		font-size: 12px;
		font-variant-numeric: tabular-nums;
		line-height: 18px;
		white-space: nowrap;
		pointer-events: none;
		color: var(--sg-ink);
		background: var(--sg-surface-78);
		box-shadow: inset 0 0 0 1px var(--sg-edge-16);
	}

	.fancy-smoked-slider-value:dir(rtl) {
		translate: 50% 0;
	}

	@media (forced-colors: active) {
		.fancy-smoked-slider-canvas {
			display: none;
		}

		.fancy-smoked-slider:global([data-glass="on"]) .fancy-smoked-slider-rail,
		.fancy-smoked-slider-rail {
			visibility: visible;
			background: Canvas;
			border: 1px solid CanvasText;
			box-shadow: none;
			backdrop-filter: none;
		}

		.fancy-smoked-slider-fill {
			background: Highlight;
		}

		.fancy-smoked-slider-input::-webkit-slider-thumb {
			background: ButtonText;
		}

		.fancy-smoked-slider-input::-moz-range-thumb {
			background: ButtonText;
		}

		.fancy-smoked-slider-value {
			background: Canvas;
			color: CanvasText;
			border: 1px solid CanvasText;
		}
	}

	/* A finger needs a 44 px target: the native input reaches 6 px above and
	   below the 32 px slider, its invisible thumb still centred on the glass. */
	@media (pointer: coarse) {
		.fancy-smoked-slider-input {
			inset: -6px 0;
			height: calc(100% + 12px);
		}

		.fancy-smoked-slider-input::-webkit-slider-thumb {
			margin-top: calc((44px - var(--fancy-smoked-slider-thumb-h)) / 2);
		}
	}
</style>
