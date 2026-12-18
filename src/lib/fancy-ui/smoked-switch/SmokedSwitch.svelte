<script lang="ts" module>
	import type { GlassTone } from "../_internals/glass/glass-engine.js";
	import type { HTMLInputAttributes } from "svelte/elements";
	import type { Snippet } from "svelte";
	import type { SmokedSwitchSize } from "./smoked-switch-core.js";

	export type { SmokedSwitchSize };

	interface BaseProps {
		/** Whether the switch is on; bindable. */
		checked?: boolean;
		/** Called with the new value whenever the switch is activated. */
		onCheckedChange?: (checked: boolean) => void;
		/** Track and knob size. */
		size?: SmokedSwitchSize;
		/** Light colour of the track while on: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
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
		/** Form value submitted while on. */
		value?: string;
		/**
		 * Accessible name, rendered as `aria-label`. For a switch with no visible
		 * `children` text; skip it when `children` already supplies the label.
		 */
		label?: string;
		/** Visible label text, rendered beside the track. */
		children?: Snippet;
		/** Additional CSS classes, merged onto the wrapping `<label>`. */
		class?: string;
		/** Element reference to the native `<input>`. */
		ref?: HTMLInputElement | null;
	}

	export type SmokedSwitchProps = BaseProps &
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
		SWITCH_SPRING,
		SWITCH_SWELL_UNTIL,
		switchGlowPoint,
		switchKnobRect,
		switchMetrics,
		switchTravel,
	} from "./smoked-switch-core.js";

	let {
		checked = $bindable(false),
		onCheckedChange,
		size = "md",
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
	}: SmokedSwitchProps = $props();

	/** While the knob crosses, the glass lens tracks it this tightly (Hz, critically damped). */
	const TRACK_FREQUENCY = 60;

	// Undefined outside a FormField: every derived below then falls back to
	// this component's own props, exactly as Switch does.
	const field = getField();
	const effectiveId = $derived(field?.controlId ?? id);
	const effectiveDisabled = $derived(field?.disabled ?? disabled);
	const effectiveRequired = $derived(field?.required ?? required);
	const effectiveInvalid = $derived(field?.invalid ?? false);

	const metrics = $derived(switchMetrics(size));
	/** The glow as a colour, for the CSS fallback track. */
	const glowRgb = $derived(
		resolveGlassHue(glow)
			.map((c) => Math.round(c * 255))
			.join(" ")
	);
	const glowColor = $derived(`rgb(${glowRgb})`);

	let host: HTMLSpanElement;
	let canvas: HTMLCanvasElement;
	let view: GlassView | null = $state.raw(null);
	let track: GlassShape | null = null;
	let knob: GlassShape | null = null;

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	const pos: GlassSpring = createSpring(
		untrack(() => (checked ? 1 : 0)),
		...SWITCH_SPRING
	);
	let rtl = false;
	let raf = 0;
	let last = 0;
	/** Where the current crossing started, to know when it is half-way. */
	let from = 0;
	let swelling = false;
	let lit = false;
	/** The geometry the light was placed for. */
	let litAt = "";

	/** Calls `onChange` when a `dir` attribute changes on `el` or an ancestor. */
	function observeDir(el: Element, onChange: () => void): MutationObserver | null {
		if (typeof MutationObserver === "undefined") return null;
		const mo = new MutationObserver((records) => {
			if (records.some((r) => r.target.contains(el))) onChange();
		});
		mo.observe(el.ownerDocument.documentElement, {
			attributes: true,
			attributeFilter: ["dir"],
			subtree: true,
		});
		return mo;
	}

	function trackRect() {
		return { x: 0, y: 0, width: metrics.width, height: metrics.height };
	}

	function knobRect() {
		const speed = pos.velocity * switchTravel(metrics);
		return switchKnobRect(pos.value, metrics, rtl, reduced.current ? 0 : speed);
	}

	function pushKnob(): void {
		knob?.update({ rect: knobRect(), layoutFrequency: TRACK_FREQUENCY, layoutDamping: 1 });
	}

	/**
	 * Light the track and the knob from the knob's on position, or let the
	 * light fade. The light is held for as long as the switch is on.
	 */
	function setLight(on: boolean): void {
		if (!track || !host) return;
		if (on === lit) return;
		lit = on;
		if (!on) {
			track.release();
			knob?.release();
			return;
		}
		litAt = glowKey();
		const r = host.getBoundingClientRect();
		const p = switchGlowPoint(metrics, rtl);
		track.press(r.left + p.x, r.top + p.y);
		knob?.press(r.left + p.x, r.top + p.y);
	}

	function glowKey(): string {
		return `${metrics.width}:${metrics.height}:${rtl}`;
	}

	function settleSwell(): void {
		if (!swelling) return;
		swelling = false;
		knob?.hover(false);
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
		const moving = stepSpring(pos, dt);
		// Half-way across, the knob stops swelling and the track takes the light.
		if (Math.abs(pos.value - from) >= SWITCH_SWELL_UNTIL) {
			settleSwell();
			setLight(pos.target === 1);
		}
		pushKnob();
		if (moving) raf = requestAnimationFrame(frame);
		else {
			last = 0;
			settleSwell();
			setLight(pos.target === 1);
		}
	}

	/** Send the knob to `on`: a spring with a swell on the way, or a jump. */
	function moveTo(on: boolean): void {
		const target = on ? 1 : 0;
		if (pos.target === target && !raf) return;
		pos.target = target;
		from = pos.value;
		if (!on) setLight(false);
		if (reduced.current || !view) {
			stopLoop();
			snapSpring(pos);
			settleSwell();
			pushKnob();
			setLight(on);
			return;
		}
		if (!swelling) {
			swelling = true;
			knob?.hover(true);
		}
		if (!raf) raf = requestAnimationFrame(frame);
	}

	function relayout(): void {
		if (!host) return;
		rtl = getComputedStyle(host).direction === "rtl";
		track?.update({ rect: trackRect(), radius: metrics.height / 2 });
		knob?.update({ radius: metrics.knob / 2 });
		pushKnob();
		if (lit && litAt !== glowKey()) {
			// The light was placed for another geometry: place it again.
			lit = false;
			setLight(true);
		}
	}

	// One view per mount: the track as a body, the knob as a lens. Both are
	// anchored on the decorative canvas, which takes no pointer events, so the
	// engine's own listeners never fire: the wrapper drives the swell and the
	// light from the switch state.
	$effect(() => {
		const h = host;
		if (!h || !canvas) return;
		const v = untrack(() => attachGlass({ tone, host: h, canvas, reducedMotion: reduced.current }));
		if (!v) return;
		untrack(() => {
			rtl = getComputedStyle(h).direction === "rtl";
			snapSpring(pos);
			track = v.addShape(canvas, {
				kind: "body",
				radius: metrics.height / 2,
				glow,
				swell: true,
				press: true,
				rect: trackRect(),
			});
			knob = v.addShape(canvas, {
				kind: "lens",
				radius: metrics.knob / 2,
				glow,
				swell: true,
				press: true,
				rect: knobRect(),
				layoutFrequency: TRACK_FREQUENCY,
				layoutDamping: 1,
			});
			lit = false;
			setLight(pos.target === 1);
		});
		const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(relayout);
		resize?.observe(h);
		const dir = observeDir(h, relayout);
		view = v;
		return () => {
			resize?.disconnect();
			dir?.disconnect();
			stopLoop();
			swelling = false;
			lit = false;
			view = null;
			track = null;
			knob = null;
			v.detach();
		};
	});

	$effect(() => {
		view?.update({ tone, reducedMotion: reduced.current });
	});

	$effect(() => {
		const g = glow;
		if (!view) return;
		untrack(() => {
			track?.update({ glow: g });
			knob?.update({ glow: g });
		});
	});

	// A new size: new rects for the track and the knob.
	$effect(() => {
		void metrics;
		if (!view) return;
		untrack(relayout);
	});

	// The state drives the glass, whoever changed it (a click, a key, a binding).
	$effect(() => {
		const on = checked;
		untrack(() => moveTo(on));
	});

	$effect(() => () => stopLoop());

	/** The state a form reset returns to: the one the switch was created with. */
	const initialChecked = untrack(() => checked);

	// A form reset puts the native box back on its default state and fires no
	// change event. The default is set to the authored state, and once the
	// reset has run the switch returns to it.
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

	function handleChange(event: Event & { currentTarget: HTMLInputElement }) {
		// A synthetic event can walk past the native disabled guard: put the
		// box back so the visible state never drifts from the model.
		if (effectiveDisabled) {
			event.currentTarget.checked = checked;
			return;
		}
		const next = event.currentTarget.checked;
		checked = next;
		onCheckedChange?.(next);
		onchange?.(event);
	}

	// The knob swells a little as it is pressed, before it crosses.
	function anticipate(): void {
		if (effectiveDisabled || reduced.current || swelling) return;
		swelling = true;
		knob?.hover(true);
	}

	function cancelAnticipation(): void {
		if (!raf) settleSwell();
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === " " && !event.repeat) anticipate();
	}

	function handleKeyup(event: KeyboardEvent) {
		if (event.key === " ") queueMicrotask(cancelAnticipation);
	}

	const wrapperClasses = $derived(
		cn(
			"fancy-smoked-switch-wrap inline-flex items-center gap-2.5 text-sm",
			effectiveDisabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
			className
		)
	);
</script>

<label
	class={wrapperClasses}
	style:--fancy-smoked-switch-glow={glowColor}
	data-disabled={effectiveDisabled ? "" : undefined}
	onpointerenter={() => !effectiveDisabled && track?.hover(true)}
	onpointerleave={() => {
		track?.hover(false);
		cancelAnticipation();
	}}
>
	<span
		bind:this={host}
		class="fancy-smoked-switch"
		data-glass-host=""
		data-glass-tone={tone === "auto" ? undefined : tone}
		data-size={size}
		data-state={checked ? "checked" : "unchecked"}
	>
		<canvas
			bind:this={canvas}
			class="fancy-smoked-switch-canvas"
			aria-hidden="true"
			data-glass-canvas=""
		></canvas>
		<span class="fancy-smoked-switch-knob" aria-hidden="true"></span>
		<input
			{...rest}
			bind:this={ref}
			type="checkbox"
			role="switch"
			class="fancy-smoked-switch-input"
			id={effectiveId}
			{name}
			{value}
			{checked}
			disabled={effectiveDisabled}
			required={effectiveRequired}
			aria-checked={checked}
			aria-invalid={effectiveInvalid ? "true" : ariaInvalid}
			aria-describedby={[field?.describedBy, ariaDescribedby].filter(Boolean).join(" ") ||
				undefined}
			aria-label={label ?? ariaLabel}
			onchange={handleChange}
			onpointerdown={(e) => e.button === 0 && anticipate()}
			onpointercancel={cancelAnticipation}
			onkeydown={handleKeydown}
			onkeyup={handleKeyup}
			onblur={cancelAnticipation}
		/>
	</span>
	{#if children}
		<span class="fancy-smoked-switch-label">{@render children()}</span>
	{/if}
</label>

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-switch-wrap {
		--sg-edge-16: light-dark(rgb(23 23 28 / 0.14), rgb(242 241 236 / 0.16));
		--sg-edge-35: light-dark(rgb(23 23 28 / 0.3), rgb(242 241 236 / 0.35));
		--sg-edge-top-18: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.18));
		--sg-halo-55: light-dark(rgb(255 255 255 / 0.72), rgb(16 16 20 / 0.55));
		--sg-ring: light-dark(#17171c, #f2f1ec);
		--sg-shadow-45: light-dark(rgb(22 24 36 / 0.14), rgb(0 0 0 / 0.45));
		--sg-sheen-06: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.06));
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

	.fancy-smoked-switch-wrap {
		-webkit-tap-highlight-color: transparent;
	}

	.fancy-smoked-switch {
		--fancy-smoked-switch-inset: 4px;
		position: relative;
		isolation: isolate;
		display: inline-block;
		flex: none;
		border-radius: 9999px;
		vertical-align: middle;
	}

	/* Geometry per size, mirrored by SMOKED_SWITCH_SIZES in the core. */
	.fancy-smoked-switch[data-size="sm"] {
		--fancy-smoked-switch-knob: 14px;
		width: 40px;
		height: 22px;
	}

	.fancy-smoked-switch[data-size="md"] {
		--fancy-smoked-switch-knob: 20px;
		width: 52px;
		height: 28px;
	}

	.fancy-smoked-switch[data-size="lg"] {
		--fancy-smoked-switch-knob: 26px;
		width: 64px;
		height: 34px;
	}

	/* The engine draws into a canvas larger than the track by the shadow
	   bleed (24 px each side, GLASS_PAD), behind the input. */
	.fancy-smoked-switch-canvas {
		position: absolute;
		inset: -24px;
		width: calc(100% + 48px);
		height: calc(100% + 48px);
		z-index: -1;
		pointer-events: none;
	}

	/* The native switch covers the track: it takes the clicks, the keys, the
	   focus ring and the form value. The glass under it is decoration. */
	.fancy-smoked-switch-input {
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

	.fancy-smoked-switch-input:focus-visible {
		outline: 2px solid var(--sg-ring);
		outline-offset: 3px;
		box-shadow: 0 0 0 6px var(--sg-halo-55);
	}

	/* The CSS knob: drawn before the first frame, without WebGL2 and in forced
	   colours. Under the glass the lens is the knob. */
	.fancy-smoked-switch-knob {
		--fancy-smoked-switch-dir: 1;
		position: absolute;
		top: var(--fancy-smoked-switch-inset);
		inset-inline-start: var(--fancy-smoked-switch-inset);
		width: var(--fancy-smoked-switch-knob);
		height: var(--fancy-smoked-switch-knob);
		border-radius: 9999px;
		pointer-events: none;
		background:
			radial-gradient(circle at 35% 30%, rgb(255 255 255 / 0.32), transparent 60%),
			light-dark(rgb(252 252 250 / 0.98), rgb(52 52 60 / 0.96));
		box-shadow:
			inset 0 0 0 1px var(--sg-edge-35),
			0 2px 6px var(--sg-shadow-45);
	}

	.fancy-smoked-switch-knob:dir(rtl) {
		--fancy-smoked-switch-dir: -1;
	}

	.fancy-smoked-switch[data-state="checked"] .fancy-smoked-switch-knob {
		transform: translateX(calc(var(--fancy-smoked-switch-travel) * var(--fancy-smoked-switch-dir)));
	}

	.fancy-smoked-switch[data-size="sm"] .fancy-smoked-switch-knob {
		--fancy-smoked-switch-travel: 18px;
	}

	.fancy-smoked-switch[data-size="md"] .fancy-smoked-switch-knob {
		--fancy-smoked-switch-travel: 24px;
	}

	.fancy-smoked-switch[data-size="lg"] .fancy-smoked-switch-knob {
		--fancy-smoked-switch-travel: 30px;
	}

	@media (prefers-reduced-motion: no-preference) {
		.fancy-smoked-switch-knob {
			transition: transform var(--ft-duration-fast, 150ms)
				var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
		}
	}

	/* CSS glass: on the server, before the first frame, and without WebGL2. */
	.fancy-smoked-switch:not([data-glass="on"]) {
		background: linear-gradient(180deg, var(--sg-sheen-06), transparent 50%), var(--sg-surface-84);
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-18),
			inset 0 0 0 1px var(--sg-edge-16);
		-webkit-backdrop-filter: blur(12px) saturate(140%);
		backdrop-filter: blur(12px) saturate(140%);
		transition: background-color var(--ft-duration-fast, 150ms)
			var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
	}

	.fancy-smoked-switch:not([data-glass="on"])[data-state="checked"] {
		background:
			linear-gradient(180deg, var(--sg-sheen-08), transparent 50%),
			color-mix(in oklab, var(--fancy-smoked-switch-glow, #8b5cf6) 42%, var(--sg-surface-90));
	}

	.fancy-smoked-switch:not([data-glass="on"]) .fancy-smoked-switch-canvas,
	.fancy-smoked-switch:global([data-glass="on"]) .fancy-smoked-switch-knob {
		visibility: hidden;
	}

	@media (forced-colors: active) {
		.fancy-smoked-switch-canvas {
			display: none;
		}

		.fancy-smoked-switch,
		.fancy-smoked-switch:not([data-glass="on"]) {
			background: Canvas;
			border: 1px solid CanvasText;
			box-shadow: none;
			backdrop-filter: none;
		}

		.fancy-smoked-switch:global([data-glass="on"]) .fancy-smoked-switch-knob,
		.fancy-smoked-switch .fancy-smoked-switch-knob {
			visibility: visible;
			background: CanvasText;
			box-shadow: none;
		}

		.fancy-smoked-switch[data-state="checked"] .fancy-smoked-switch-knob {
			background: Highlight;
		}

		.fancy-smoked-switch-input:focus-visible {
			outline-color: Highlight;
		}
	}

	/* A finger needs a 44 px target. The track keeps its look; an invisible
	   margin around it, under the input, lands on the label, which toggles it. */
	@media (pointer: coarse) {
		.fancy-smoked-switch::after {
			content: "";
			position: absolute;
			inset: min(0px, calc(50% - 22px));
			z-index: -1;
		}
	}
</style>
