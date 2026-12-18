<script lang="ts" module>
	import type { GlassTone } from "../_internals/glass/glass-engine.js";
	import type { HTMLAttributes } from "svelte/elements";
	import type { GlassBackdrop } from "../_internals/glass/glass-engine.js";
	import type { SlideToConfirmState } from "./slide-to-confirm-core.js";

	export type { SlideToConfirmState };

	export interface SlideToConfirmProps extends Omit<
		HTMLAttributes<HTMLDivElement>,
		"class" | "role" | "children"
	> {
		/** What the control does, shown on the track and used as its accessible name. */
		label?: string;
		/** Shown and announced once confirmed. */
		confirmLabel?: string;
		/** Shown and announced after a first press of the thumb, until the second one. */
		armedLabel?: string;
		/** Called once, when the control confirms. */
		onConfirm?: () => void;
		/** Fraction of the travel past which a released drag confirms, 0.5..1. */
		threshold?: number;
		/** Form field name. A hidden input is rendered only once confirmed. */
		name?: string;
		/** Value of the hidden input. */
		value?: string;
		/**
		 * Submit the enclosing form once confirmed (with `requestSubmit`). While the form is
		 * invalid the control does not confirm: it returns to the start and the browser shows why.
		 */
		submitOnConfirm?: boolean;
		disabled?: boolean;
		/** Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
		glow?: string;
		/**
		 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
		 * `"auto"`: picked from what is behind the glass, again when the theme changes.
		 */
		tone?: GlassTone;
		/**
		 * What the glass shows through: `"none"` (flat smoke), an `<img>` or `<canvas>` on the
		 * page (sampled where it sits), a detached image/canvas/bitmap, or a provider object.
		 */
		backdrop?: GlassBackdrop;
		/** Additional CSS classes on the track. Set the width and corner radius here. */
		class?: string;
		/** The track element (the labelled group). */
		ref?: HTMLDivElement | null;
	}
</script>

<script lang="ts">
	import { tick, untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		attachGlass,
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
		SLIDE_ARM_NUDGE,
		SLIDE_ARM_TIMEOUT,
		SLIDE_DRAG_SLOP,
		SLIDE_INSET,
		SLIDE_RETURN_SPRING,
		SLIDE_SEND_SPRING,
		slideDragOffset,
		slideLabelEdge,
		slideProgress,
		slideReduce,
		slideRelease,
		slideThreshold,
		slideThumbRect,
		slideTravel,
		type SlideToConfirmEvent,
	} from "./slide-to-confirm-core.js";

	let {
		label = "Slide to confirm",
		confirmLabel = "Confirmed",
		armedLabel = "Press again to confirm",
		onConfirm,
		threshold = 0.9,
		name,
		value = "on",
		submitOnConfirm = false,
		disabled = false,
		glow = "violet",
		tone = "auto",
		backdrop = "none",
		class: className = "",
		ref = $bindable(null),
		...rest
	}: SlideToConfirmProps = $props();

	/** While dragging, the glass thumb tracks the DOM thumb this tightly (Hz, critically damped). */
	const TRACK_FREQUENCY = 60;
	/** How long the confirm flash stays lit before it fades, ms. */
	const CONFIRM_LIGHT_MS = 260;

	/** A touch more smoke than a card: the labels sit on it edge to edge. */
	const GLASS_SMOKE = 0.66;
	const GLASS_FROST = 0.5;

	let canvas: HTMLCanvasElement;
	let thumb: HTMLButtonElement;
	let labelEl: HTMLSpanElement;
	let view: GlassView | null = $state.raw(null);
	let lens: GlassShape | null = null;
	let phase = $state<SlideToConfirmState>("idle");

	const pos: GlassSpring = createSpring(0, ...SLIDE_RETURN_SPRING);
	let travel = 0;
	let rtl = false;
	let raf = 0;
	let last = 0;
	let armTimer: ReturnType<typeof setTimeout> | undefined;
	let lightTimer: ReturnType<typeof setTimeout> | undefined;

	// Pointer bookkeeping. A press becomes a drag after SLIDE_DRAG_SLOP px.
	let pointerId: number | null = null;
	let startX = 0;
	let startOffset = 0;
	let lastMove = { t: 0, x: 0 };
	let swallowClick = false;

	const confirmed = $derived(phase === "confirmed");
	const shown = $derived(
		phase === "confirmed" ? confirmLabel : phase === "armed" ? armedLabel : label
	);
	const status = $derived(
		phase === "confirmed" ? confirmLabel : phase === "armed" ? armedLabel : ""
	);

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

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

	function measure(): void {
		if (!ref || !thumb) return;
		travel = slideTravel(ref.offsetWidth, thumb.offsetWidth);
		rtl = getComputedStyle(ref).direction === "rtl";
	}

	/**
	 * Re-read the track after its layout moved (a resize, a change of writing
	 * direction) and put the thumb and the lens back on it at once.
	 */
	function relayout(): void {
		measure();
		if (phase === "confirmed") pos.target = travel;
		pos.value = Math.min(pos.value, travel);
		snapSpring(pos);
		paint();
		lens?.update({ rect: thumbRect(pos.value) });
	}

	function thumbRect(offset: number) {
		return slideThumbRect(
			offset,
			{ width: ref?.offsetWidth ?? 0, height: ref?.offsetHeight ?? 0 },
			{ width: thumb?.offsetWidth ?? 0, height: thumb?.offsetHeight ?? 0 },
			rtl
		);
	}

	/** Write the DOM thumb and the label mask for the current offset. */
	function paint(): void {
		if (!thumb || !labelEl) return;
		const x = pos.value;
		thumb.style.transform = Math.abs(x) > 0.01 ? `translate3d(${rtl ? -x : x}px, 0, 0)` : "";
		const dir = rtl ? "left" : "right";
		if (phase === "confirmed") {
			// The confirmation sits behind the thumb at the end: it is revealed
			// as the thumb passes, never drawn over the glass.
			const lead = SLIDE_INSET + x;
			labelEl.style.maskImage = `linear-gradient(to ${dir}, #000 ${lead - 20}px, transparent ${lead + 4}px)`;
			labelEl.style.opacity = "";
		} else if (x > 0.5) {
			// The label is hidden under and behind the thumb, so it never shows
			// through the glass, and fades as the thumb nears the end.
			const edge = slideLabelEdge(x, thumb.offsetWidth);
			labelEl.style.maskImage = `linear-gradient(to ${dir}, transparent ${edge - 4}px, #000 ${edge + 20}px)`;
			labelEl.style.opacity = String(1 - 0.55 * slideProgress(x, travel));
		} else {
			labelEl.style.maskImage = "";
			labelEl.style.opacity = "";
		}
	}

	function stopLoop(): void {
		if (raf) cancelAnimationFrame(raf);
		raf = 0;
		last = 0;
	}

	function loop(now: number): void {
		raf = 0;
		const dt = last ? (now - last) / 1000 : 1 / 60;
		last = now;
		const moving = stepSpring(pos, dt);
		paint();
		if (moving) raf = requestAnimationFrame(loop);
		else last = 0;
	}

	/**
	 * Send the thumb to `offset` with a spring. The glass lens gets the same
	 * target and spring, so it moves with the DOM thumb; with reduced motion
	 * both jump.
	 */
	function moveTo(
		offset: number,
		spring: readonly [number, number],
		velocity: number | undefined = undefined
	): void {
		measure();
		const target = Math.min(Math.max(offset, 0), travel);
		pos.target = target;
		pos.frequency = spring[0];
		pos.damping = spring[1];
		if (velocity !== undefined) pos.velocity = velocity;
		lens?.update({ rect: thumbRect(target), layoutFrequency: spring[0], layoutDamping: spring[1] });
		if (reduced.current) {
			stopLoop();
			snapSpring(pos);
			paint();
			return;
		}
		if (!raf) raf = requestAnimationFrame(loop);
	}

	/** Light the thumb lens from its centre at `offset` (where it is headed). */
	function lightAt(offset: number, hold: boolean): void {
		if (!lens || !ref) return;
		const host = ref.getBoundingClientRect();
		const r = thumbRect(offset);
		lens.press(host.left + r.x + r.width / 2, host.top + r.y + r.height / 2);
		clearTimeout(lightTimer);
		if (!hold) lightTimer = setTimeout(() => lens?.release(), CONFIRM_LIGHT_MS);
	}

	function send(event: SlideToConfirmEvent): SlideToConfirmState {
		const before = phase;
		phase = slideReduce(phase, event);
		if (phase !== "armed") clearTimeout(armTimer);
		if (before === "armed" && phase !== "armed") {
			clearTimeout(lightTimer);
			lens?.release();
		}
		return phase;
	}

	async function confirm(velocity: number | undefined = undefined): Promise<void> {
		measure();
		moveTo(travel, SLIDE_SEND_SPRING, velocity);
		lightAt(travel, false);
		onConfirm?.();
		if (submitOnConfirm) {
			// Let the hidden input render before the form reads its fields.
			await tick();
			ref?.closest("form")?.requestSubmit();
		}
	}

	function disarm(): void {
		moveTo(0, SLIDE_RETURN_SPRING);
	}

	/**
	 * An armed thumb waits as long as it has focus, so a keyboard or screen
	 * reader user is never timed out; the timer runs only once focus is elsewhere.
	 */
	function startArmTimer(): void {
		clearTimeout(armTimer);
		if (phase !== "armed" || (thumb && document.activeElement === thumb)) return;
		armTimer = setTimeout(() => {
			if (send({ type: "timeout" }) === "idle") disarm();
		}, SLIDE_ARM_TIMEOUT);
	}

	/**
	 * With `submitOnConfirm`, an invalid form blocks the confirmation: nothing
	 * would be submitted, so nothing may say it was. The browser shows why.
	 */
	function blockedByForm(): boolean {
		if (!submitOnConfirm) return false;
		const form = ref?.closest("form");
		if (!form || form.checkValidity()) return false;
		form.reportValidity();
		return true;
	}

	function activate(): void {
		if (disabled || phase === "confirmed" || phase === "dragging") return;
		if (phase === "armed" && blockedByForm()) {
			send({ type: "escape" });
			disarm();
			return;
		}
		const next = send({ type: "activate" });
		if (next === "armed") {
			measure();
			moveTo(travel * SLIDE_ARM_NUDGE, SLIDE_SEND_SPRING);
			lightAt(travel * SLIDE_ARM_NUDGE, true);
			startArmTimer();
		} else if (next === "confirmed") {
			void confirm();
		}
	}

	/** Return to the start: clears the confirmation (and its hidden input). */
	export function reset(): void {
		endPointer();
		send({ type: "reset" });
		clearTimeout(lightTimer);
		lens?.release();
		moveTo(0, SLIDE_RETURN_SPRING);
	}

	function endPointer(): void {
		if (pointerId !== null && thumb?.hasPointerCapture?.(pointerId)) {
			thumb.releasePointerCapture(pointerId);
		}
		pointerId = null;
	}

	function handlePointerDown(event: PointerEvent): void {
		swallowClick = false;
		if (disabled || confirmed || event.button !== 0 || pointerId !== null) return;
		measure();
		pointerId = event.pointerId;
		startX = event.clientX;
		startOffset = pos.value;
		lastMove = { t: event.timeStamp, x: pos.value };
		thumb.setPointerCapture?.(event.pointerId);
		lens?.press(event.clientX, event.clientY);
	}

	function handlePointerMove(event: PointerEvent): void {
		if (event.pointerId !== pointerId) return;
		const dx = event.clientX - startX;
		if (phase !== "dragging") {
			if (Math.abs(dx) < SLIDE_DRAG_SLOP) return;
			send({ type: "drag-start" });
			stopLoop();
			// The press light stays where it was lit; let it fade rather than
			// leave it behind the moving thumb.
			clearTimeout(lightTimer);
			lens?.release();
			lens?.hover(true);
		}
		const offset = slideDragOffset(startOffset, dx, travel, rtl);
		const dt = (event.timeStamp - lastMove.t) / 1000;
		pos.velocity = dt > 0 ? (offset - lastMove.x) / dt : pos.velocity;
		lastMove = { t: event.timeStamp, x: offset };
		pos.value = pos.target = offset;
		paint();
		lens?.update({
			rect: thumbRect(offset),
			layoutFrequency: TRACK_FREQUENCY,
			layoutDamping: 1,
		});
	}

	function handlePointerUp(event: PointerEvent): void {
		if (event.pointerId !== pointerId) return;
		endPointer();
		if (phase !== "dragging") {
			// A press without a drag: the click that follows arms or confirms.
			if (phase !== "armed") lens?.release();
			return;
		}
		swallowClick = true;
		lens?.release();
		const v = event.type === "pointercancel" ? 0 : pos.velocity;
		let decision =
			event.type === "pointercancel"
				? "return"
				: slideRelease(slideProgress(pos.value, travel), slideThreshold(threshold));
		if (decision === "confirm" && blockedByForm()) decision = "return";
		const next = send({ type: "drag-end", confirm: decision === "confirm" });
		if (next === "confirmed") void confirm(v);
		else moveTo(0, SLIDE_RETURN_SPRING, v);
	}

	function handleClick(event: MouseEvent): void {
		// A double click is one gesture: its second click must not confirm what
		// the first one armed.
		if (event.detail > 1) return;
		// The click a drag ends with is not an activation; one from the
		// keyboard (detail 0) always is.
		if (swallowClick && event.detail !== 0) {
			swallowClick = false;
			return;
		}
		swallowClick = false;
		activate();
	}

	function handleKeydown(event: KeyboardEvent): void {
		// A held Enter repeats its click: only a fresh press may confirm.
		if (event.key === "Enter" && event.repeat) {
			event.preventDefault();
			return;
		}
		if (event.key !== "Escape") return;
		if (phase === "dragging") {
			event.preventDefault();
			endPointer();
			swallowClick = true;
			lens?.release();
			send({ type: "escape" });
			moveTo(0, SLIDE_RETURN_SPRING);
		} else if (phase === "armed") {
			event.preventDefault();
			send({ type: "escape" });
			disarm();
		}
	}

	// One view per mount: the track body and the thumb lens. The lens is
	// anchored on the decorative canvas, which takes no pointer events, so the
	// engine's own listeners never fire for it: the wrapper lights it itself
	// and an armed thumb stays lit until it disarms.
	$effect(() => {
		const host = ref;
		if (!host || !canvas || !thumb) return;
		const v = untrack(() =>
			attachGlass({
				tone,
				host,
				canvas,
				backdrop,
				reducedMotion: reduced.current,
				smoke: GLASS_SMOKE,
				frost: GLASS_FROST,
			})
		);
		if (!v) return;
		measure();
		const radius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0;
		const thumbRadius = parseFloat(getComputedStyle(thumb).borderTopLeftRadius) || 0;
		untrack(() => {
			v.addShape(null, { kind: "body", radius, swell: true, press: false, glow });
			lens = v.addShape(canvas, {
				kind: "lens",
				radius: thumbRadius,
				glow,
				swell: true,
				press: true,
				rect: thumbRect(pos.value),
				layoutFrequency: SLIDE_RETURN_SPRING[0],
				layoutDamping: SLIDE_RETURN_SPRING[1],
			});
		});
		// A resize moves the end of the track: keep a confirmed thumb there.
		const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(relayout);
		resize?.observe(host);
		// A change of writing direction flips the track without resizing it.
		const dir = observeDir(host, relayout);
		view = v;
		return () => {
			resize?.disconnect();
			dir?.disconnect();
			view = null;
			lens = null;
			v.detach();
		};
	});

	$effect(() => {
		view?.update({ tone, backdrop, reducedMotion: reduced.current });
	});

	// A native form reset clears the confirmation and its hidden input with
	// the rest of the form.
	$effect(() => {
		const form = ref?.closest("form");
		if (!form) return;
		const onReset = () => untrack(reset);
		form.addEventListener("reset", onReset);
		return () => form.removeEventListener("reset", onReset);
	});

	$effect(() => {
		const g = glow;
		untrack(() => lens?.update({ glow: g }));
	});

	// Disabling mid-arm or mid-drag returns the thumb.
	$effect(() => {
		if (!disabled) return;
		untrack(() => {
			if (phase === "armed" || phase === "dragging") {
				endPointer();
				send({ type: "escape" });
				lens?.release();
				moveTo(0, SLIDE_RETURN_SPRING);
			}
		});
	});

	$effect(() => () => {
		stopLoop();
		clearTimeout(armTimer);
		clearTimeout(lightTimer);
	});
</script>

<div
	bind:this={ref}
	{...rest}
	role="group"
	aria-label={label}
	aria-disabled={confirmed || disabled ? "true" : undefined}
	class={cn(
		"fancy-slide-to-confirm relative isolate flex h-14 w-full max-w-80 items-center rounded-full",
		className
	)}
	data-glass-host=""
	data-glass-tone={tone === "auto" ? undefined : tone}
	data-state={phase}
	data-disabled={disabled ? "" : undefined}
>
	<canvas
		bind:this={canvas}
		class="fancy-slide-to-confirm-canvas"
		aria-hidden="true"
		data-glass-canvas=""
	></canvas>
	<span
		bind:this={labelEl}
		class={cn(
			"fancy-slide-to-confirm-label pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-medium tracking-wide whitespace-nowrap select-none",
			confirmed ? "ps-6 pe-16" : "ps-16 pe-6"
		)}
		aria-hidden="true">{shown}</span
	>
	<button
		bind:this={thumb}
		type="button"
		class="fancy-slide-to-confirm-thumb absolute start-1 top-1 inline-flex size-12 items-center justify-center rounded-full"
		aria-label={shown}
		aria-disabled={confirmed ? "true" : undefined}
		{disabled}
		data-state={phase}
		onclick={handleClick}
		onkeydown={handleKeydown}
		onfocus={() => clearTimeout(armTimer)}
		onblur={startArmTimer}
		onpointerdown={handlePointerDown}
		onpointermove={handlePointerMove}
		onpointerup={handlePointerUp}
		onpointercancel={handlePointerUp}
		onpointerenter={() => lens?.hover(true)}
		onpointerleave={() => {
			if (phase !== "dragging") lens?.hover(false);
		}}
		onlostpointercapture={() => lens?.hover(false)}
	>
		{#if confirmed}
			<svg
				class="fancy-slide-to-confirm-icon"
				viewBox="0 0 24 24"
				width="20"
				height="20"
				aria-hidden="true"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg
			>
		{:else}
			<svg
				class="fancy-slide-to-confirm-icon fancy-slide-to-confirm-arrow"
				viewBox="0 0 24 24"
				width="20"
				height="20"
				aria-hidden="true"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"><path d="M5 12h13M13 6l6 6-6 6" /></svg
			>
		{/if}
	</button>
	<span class="sr-only" role="status">{status}</span>
	{#if confirmed && name}
		<input type="hidden" {name} {value} />
	{/if}
</div>

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-slide-to-confirm {
		--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
		--sg-edge-22: light-dark(rgb(23 23 28 / 0.19), rgb(242 241 236 / 0.22));
		--sg-edge-top-16: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.16));
		--sg-edge-top-26: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.26));
		--sg-ink: light-dark(#17171c, #f2f1ec);
		--sg-ink-40: light-dark(rgb(23 23 28 / 0.6), rgb(242 241 236 / 0.4));
		--sg-ink-78: light-dark(rgb(23 23 28 / 0.89), rgb(242 241 236 / 0.78));
		--sg-ring: light-dark(#17171c, #f2f1ec);
		--sg-shadow-45: light-dark(rgb(22 24 36 / 0.14), rgb(0 0 0 / 0.45));
		--sg-shadow-50: light-dark(rgb(22 24 36 / 0.16), rgb(0 0 0 / 0.5));
		--sg-sheen-06: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.06));
		--sg-sheen-10: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.1));
		--sg-surface-82: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.82));
	}

	[data-glass-host][data-glass-tone="night"] {
		color-scheme: dark;
	}

	[data-glass-host][data-glass-tone="day"] {
		color-scheme: light;
	}

	.fancy-slide-to-confirm {
		color: var(--sg-ink);
	}

	/* The engine draws into a canvas larger than the host by the shadow bleed
	   (24 px each side), behind the label and the thumb. */
	.fancy-slide-to-confirm-canvas {
		position: absolute;
		inset: -24px;
		width: calc(100% + 48px);
		height: calc(100% + 48px);
		z-index: -1;
		pointer-events: none;
	}

	.fancy-slide-to-confirm-label {
		color: var(--sg-ink-78);
		transition: color var(--ft-duration-exit, 200ms) cubic-bezier(0.2, 0, 0, 1); /* off-token: the curve matches the thumb spring, not a token curve */
	}

	.fancy-slide-to-confirm[data-state="armed"] .fancy-slide-to-confirm-label,
	.fancy-slide-to-confirm[data-state="confirmed"] .fancy-slide-to-confirm-label {
		color: var(--sg-ink);
	}

	.fancy-slide-to-confirm-thumb {
		color: var(--sg-ink);
		cursor: grab;
		touch-action: pan-y;
		-webkit-tap-highlight-color: transparent;
		user-select: none;
	}

	.fancy-slide-to-confirm[data-state="dragging"] .fancy-slide-to-confirm-thumb {
		cursor: grabbing;
	}

	.fancy-slide-to-confirm-thumb[aria-disabled="true"],
	.fancy-slide-to-confirm-thumb:disabled {
		cursor: default;
	}

	.fancy-slide-to-confirm-thumb:disabled {
		color: var(--sg-ink-40);
	}

	.fancy-slide-to-confirm-thumb:focus-visible {
		outline: 2px solid var(--sg-ring);
		outline-offset: 3px;
	}

	.fancy-slide-to-confirm-arrow:dir(rtl) {
		transform: scaleX(-1);
	}

	.fancy-slide-to-confirm[data-disabled] .fancy-slide-to-confirm-label {
		color: var(--sg-ink-40);
	}

	/* CSS glass: on the server, before the first frame, and without WebGL2. */
	.fancy-slide-to-confirm:not([data-glass="on"]) {
		background: linear-gradient(180deg, var(--sg-sheen-06), transparent 38%), var(--sg-surface-82);
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-16),
			inset 0 0 0 1px var(--sg-edge-14),
			0 8px 24px -8px var(--sg-shadow-45);
		-webkit-backdrop-filter: blur(12px) saturate(140%);
		backdrop-filter: blur(12px) saturate(140%);
	}

	.fancy-slide-to-confirm:not([data-glass="on"]) .fancy-slide-to-confirm-thumb {
		background:
			linear-gradient(180deg, var(--sg-sheen-10), transparent 60%),
			light-dark(rgb(252 252 250 / 0.98), rgb(36 36 42 / 0.96));
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-26),
			inset 0 0 0 1px var(--sg-edge-22),
			0 4px 12px -4px var(--sg-shadow-50);
	}

	.fancy-slide-to-confirm:not([data-glass="on"]) .fancy-slide-to-confirm-canvas {
		visibility: hidden;
	}

	@media (forced-colors: active) {
		.fancy-slide-to-confirm-canvas {
			display: none;
		}

		.fancy-slide-to-confirm,
		.fancy-slide-to-confirm:not([data-glass="on"]) {
			background: Canvas;
			color: CanvasText;
			border: 1px solid CanvasText;
			box-shadow: none;
			backdrop-filter: none;
		}

		.fancy-slide-to-confirm-label {
			color: CanvasText;
		}

		.fancy-slide-to-confirm-thumb,
		.fancy-slide-to-confirm:not([data-glass="on"]) .fancy-slide-to-confirm-thumb {
			background: ButtonFace;
			color: ButtonText;
			border: 1px solid ButtonText;
			box-shadow: none;
		}
	}
</style>
