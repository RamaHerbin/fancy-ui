<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from "svelte/elements";
	import type {
		MoltenButtonSize as CoreSize,
		MoltenButtonThemeInput,
	} from "./molten-button-core.js";

	export type MoltenButtonSize = CoreSize;

	type BaseProps = {
		/** Height, padding and type size. */
		size?: MoltenButtonSize;
		/**
		 * Liquid hue in degrees (the thin-film colour shifts around it). `null` lets the
		 * theme pick: magenta on dark pages, yellow on light ones.
		 */
		hue?: number | null;
		/** Ribbons of liquid erupt and orbit the body on hover and keyboard focus. */
		ribbons?: boolean;
		/** A faint blurred reflection under the button. */
		reflection?: boolean;
		/** The page the button sits on: `"auto"` reads it from the page and follows changes. */
		theme?: MoltenButtonThemeInput;
		/** Render an `<a>` instead of a `<button>`. */
		href?: string;
		/** Busy: `aria-busy`, a spinner over the label, and no activation until it clears. */
		loading?: boolean;
		/** Disabled: no activation, no liquid motion. */
		disabled?: boolean;
		/** Additional CSS classes. */
		class?: string;
		/** The rendered `<button>` or `<a>`. */
		ref?: HTMLButtonElement | HTMLAnchorElement | null;
		/** The label. */
		children?: Snippet;
	};

	export type MoltenButtonProps = BaseProps &
		Omit<HTMLButtonAttributes, keyof BaseProps> &
		Omit<HTMLAnchorAttributes, keyof BaseProps>;
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import { attachMolten, type MoltenView } from "../_internals/molten/molten-engine.js";
	import {
		MOLTEN_BUTTON_HUE,
		buttonScene,
		isPressKey,
		labelInk,
		normaliseButtonHue,
		normaliseSize,
		paintedHue,
		resolveTheme,
		type MoltenButtonTheme,
	} from "./molten-button-core.js";

	let {
		size = "md",
		hue = MOLTEN_BUTTON_HUE,
		ribbons = true,
		reflection = false,
		theme = "auto",
		href = undefined,
		loading = false,
		disabled = false,
		class: className = "",
		ref = $bindable(null),
		children,
		type = "button",
		target = undefined,
		style = undefined,
		onclick,
		onpointerenter,
		onpointerleave,
		onpointermove,
		onpointerdown,
		onpointerup,
		onpointercancel,
		onkeydown,
		onkeyup,
		onfocus,
		onblur,
		...rest
	}: MoltenButtonProps = $props();

	let canvas: HTMLCanvasElement;
	let view: MoltenView | null = $state.raw(null);

	let hovered = $state(false);
	let focusVisible = $state(false);
	let pressed = $state(false);
	let pageTheme: MoltenButtonTheme = $state("dark");
	let pageKnown = $state(false);

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	const inert = $derived(disabled || loading);
	const sizeKey = $derived(normaliseSize(size));
	const hueDeg = $derived(normaliseButtonHue(hue));
	const fixedTheme = $derived(theme === "dark" || theme === "light" ? theme : null);
	const resolvedTheme: MoltenButtonTheme = $derived(fixedTheme ?? pageTheme);
	const painted = $derived(paintedHue(hueDeg, resolvedTheme));
	const ink = $derived(labelInk(painted));

	const scene = $derived(
		buttonScene({
			hovered,
			focusVisible,
			pressed,
			inert,
			ribbons,
			hue: hueDeg,
			theme: resolvedTheme,
			reflection,
			reducedMotion: reduced.current,
		})
	);

	// Follow the page theme while `theme` is "auto": the computed colour scheme,
	// a `dark` class on the root, then the system preference.
	$effect(() => {
		const host = ref;
		if (!host || theme !== "auto") return;
		const doc = host.ownerDocument;
		const w = doc.defaultView;
		if (!w) return;
		const mq =
			typeof w.matchMedia === "function" ? w.matchMedia("(prefers-color-scheme: dark)") : null;
		const read = () => {
			// Read the parent: the host sets its own color-scheme from the result.
			const page = host.parentElement ?? doc.documentElement;
			pageTheme = resolveTheme("auto", {
				colorScheme: w.getComputedStyle(page).getPropertyValue("color-scheme"),
				rootDark: doc.documentElement.classList.contains("dark"),
				prefersDark: mq?.matches === true,
			});
			pageKnown = true;
		};
		read();
		let mo: MutationObserver | null = null;
		if (typeof w.MutationObserver !== "undefined") {
			mo = new w.MutationObserver(read);
			mo.observe(doc.documentElement, {
				attributes: true,
				attributeFilter: ["class", "style", "data-theme"],
			});
		}
		mq?.addEventListener?.("change", read);
		return () => {
			mo?.disconnect();
			mq?.removeEventListener?.("change", read);
		};
	});

	// Attach once per element; only the element refs are tracked. The first scene
	// goes in with the attach so the first frame is already right.
	$effect(() => {
		const host = ref;
		if (!host || !canvas) return;
		const v = untrack(() => attachMolten({ host, canvas, scene }));
		if (!v) return;
		view = v;
		return () => {
			view = null;
			v.detach();
		};
	});

	// Props and interaction state go through the diffed setScene.
	$effect(() => {
		const s = scene;
		view?.setScene(s);
	});

	// Going inert mid-hover or mid-press settles everything.
	$effect(() => {
		if (inert) pressed = false;
	});

	function call<E extends Event>(handler: unknown, event: E): void {
		(handler as ((e: E) => void) | null | undefined)?.(event);
	}

	function handlePointerEnter(event: PointerEvent) {
		// A tap leaves hover stuck on touch screens: touch only presses.
		if (event.pointerType !== "touch") hovered = true;
		call(onpointerenter, event);
	}

	function handlePointerLeave(event: PointerEvent) {
		hovered = false;
		pressed = false;
		view?.pointer(0, 0, false);
		call(onpointerleave, event);
	}

	function handlePointerMove(event: PointerEvent) {
		if (!inert) view?.pointer(event.clientX, event.clientY, true);
		call(onpointermove, event);
	}

	function handlePointerDown(event: PointerEvent) {
		if (!inert && event.button === 0) pressed = true;
		call(onpointerdown, event);
	}

	function handlePointerUp(event: PointerEvent) {
		pressed = false;
		call(onpointerup, event);
	}

	function handlePointerCancel(event: PointerEvent) {
		pressed = false;
		call(onpointercancel, event);
	}

	function handleKeyDown(event: KeyboardEvent) {
		// A key on the focused element means keyboard focus: raise the ribbons.
		focusVisible = true;
		if (!inert && isPressKey(event.key, !!href, event.repeat)) pressed = true;
		call(onkeydown, event);
	}

	function handleKeyUp(event: KeyboardEvent) {
		if (isPressKey(event.key, !!href)) pressed = false;
		call(onkeyup, event);
	}

	function handleFocus(event: FocusEvent) {
		const el = event.currentTarget as HTMLElement;
		try {
			focusVisible = el.matches(":focus-visible");
		} catch {
			focusVisible = false;
		}
		call(onfocus, event);
	}

	function handleBlur(event: FocusEvent) {
		focusVisible = false;
		pressed = false;
		call(onblur, event);
	}

	// Loading keeps the button focusable (focus is not thrown away mid-task)
	// but refuses activation; an anchor has no native disabled state at all.
	function handleClick(event: MouseEvent) {
		if (inert) {
			event.preventDefault();
			event.stopImmediatePropagation();
			return;
		}
		call(onclick, event);
	}

	const SIZES: Record<MoltenButtonSize, string> = {
		sm: "h-9 px-5 text-[13px]",
		md: "h-11 px-7 text-sm",
		lg: "h-14 px-9 text-base",
	};

	const classes = $derived(
		cn(
			"fancy-molten-button relative isolate inline-flex cursor-pointer items-center justify-center rounded-full font-semibold tracking-tight whitespace-nowrap select-none",
			SIZES[sizeKey],
			inert && "cursor-default",
			className
		)
	);

	const hostStyle = $derived(
		[`--molten-hue: ${Math.round(painted * 10) / 10}`, typeof style === "string" ? style : ""]
			.filter(Boolean)
			.join("; ")
	);

	const handlers = {
		onclick: handleClick,
		onpointerenter: handlePointerEnter,
		onpointerleave: handlePointerLeave,
		onpointermove: handlePointerMove,
		onpointerdown: handlePointerDown,
		onpointerup: handlePointerUp,
		onpointercancel: handlePointerCancel,
		onkeydown: handleKeyDown,
		onkeyup: handleKeyUp,
		onfocus: handleFocus,
		onblur: handleBlur,
	};
</script>

{#snippet body()}
	<canvas
		bind:this={canvas}
		class="fancy-molten-button-canvas"
		aria-hidden="true"
		data-molten-canvas=""
		width="0"
		height="0"
	></canvas>
	<span class="fancy-molten-button-inner">
		<span class="fancy-molten-button-label">{@render children?.()}</span>
		{#if loading}
			<span class="fancy-molten-button-spinner" aria-hidden="true"></span>
		{/if}
	</span>
{/snippet}

{#if href}
	<a
		bind:this={ref}
		{...rest as HTMLAnchorAttributes}
		{...handlers}
		class={classes}
		style={hostStyle}
		href={disabled ? undefined : href}
		target={disabled ? undefined : target}
		role={disabled ? "link" : (rest as HTMLAnchorAttributes).role}
		tabindex={disabled ? -1 : (rest as HTMLAnchorAttributes).tabindex}
		aria-disabled={inert ? "true" : (rest as HTMLAnchorAttributes)["aria-disabled"]}
		aria-busy={loading ? "true" : undefined}
		data-molten-host=""
		data-molten-theme={fixedTheme ?? (pageKnown ? pageTheme : undefined)}
		data-ink={ink}
		data-size={sizeKey}
		data-pressed={pressed && !inert ? "" : undefined}
		data-loading={loading ? "" : undefined}
		data-disabled={disabled ? "" : undefined}
	>
		{@render body()}
	</a>
{:else}
	<button
		bind:this={ref}
		{type}
		{...rest as HTMLButtonAttributes}
		{...handlers}
		class={classes}
		style={hostStyle}
		{disabled}
		aria-disabled={loading ? "true" : (rest as HTMLButtonAttributes)["aria-disabled"]}
		aria-busy={loading ? "true" : undefined}
		data-molten-host=""
		data-molten-theme={fixedTheme ?? (pageKnown ? pageTheme : undefined)}
		data-ink={ink}
		data-size={sizeKey}
		data-pressed={pressed && !inert ? "" : undefined}
		data-loading={loading ? "" : undefined}
		data-disabled={disabled ? "" : undefined}
	>
		{@render body()}
	</button>
{/if}

<style>
	/* --molten-hue is set on the host (degrees, unitless); every fallback colour
	   derives from it so the CSS pill matches the liquid the engine paints. */
	.fancy-molten-button {
		--mb-ink-light: #fff;
		--mb-ink-dark: #2a1606;
		--mb-ink: var(--mb-ink-light);
		--mb-ink-shadow: 0 1px 2px rgb(40 0 40 / 0.45);
		--mb-ring: light-dark(#17171c, #f2f1ec);
		--mb-halo: light-dark(rgb(255 255 255 / 0.75), rgb(16 16 20 / 0.6));
		color: var(--mb-ink);
		border: 0;
		background: transparent;
		text-decoration: none;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	[data-molten-theme="dark"] {
		color-scheme: dark;
	}

	[data-molten-theme="light"] {
		color-scheme: light;
	}

	.fancy-molten-button[data-ink="dark"] {
		--mb-ink: var(--mb-ink-dark);
		--mb-ink-shadow: 0 1px 1px rgb(255 240 200 / 0.4);
	}

	/* The engine sizes and places the canvas (it overflows the button so the
	   ribbons, glow and reflection have room); this only layers it. */
	.fancy-molten-button-canvas {
		position: absolute;
		z-index: -1;
		pointer-events: none;
	}

	.fancy-molten-button-inner {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.5em;
		transform-origin: center;
		transition: transform 260ms var(--ft-ease-overshoot, cubic-bezier(0.34, 1.56, 0.64, 1)); /* off-token: release spring paced to the liquid rebound */
	}

	/* The label rides the squash, a little less than the liquid. */
	[data-pressed] .fancy-molten-button-inner {
		transform: scale(0.96, 0.92);
		transition-duration: 90ms; /* off-token: the press squash lands under the micro token */
		transition-timing-function: cubic-bezier(
			0.2,
			0,
			0,
			1
		); /* off-token: hard-in curve for the squash */
	}

	.fancy-molten-button-label {
		display: inline-flex;
		align-items: center;
		gap: 0.5em;
		text-shadow: var(--mb-ink-shadow);
		transition: opacity var(--ft-duration-fast, 150ms)
			var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
	}

	[data-loading] .fancy-molten-button-label {
		opacity: 0;
	}

	.fancy-molten-button-spinner {
		position: absolute;
		inset: 0;
		margin: auto;
		width: 1.15em;
		height: 1.15em;
		border-radius: 9999px;
		border: 1.5px solid color-mix(in srgb, currentColor 28%, transparent);
		border-top-color: currentColor;
		animation: fancy-molten-button-spin 0.9s linear infinite;
	}

	@keyframes fancy-molten-button-spin {
		to {
			transform: rotate(1turn);
		}
	}

	[data-disabled] {
		opacity: 0.45;
	}

	/* The focus ring sits on the real element, with a halo so it reads on light
	   and dark pages alike; the ribbons rise behind it. */
	.fancy-molten-button:focus-visible {
		outline: 2px solid var(--mb-ring);
		outline-offset: 3px;
		box-shadow: 0 0 0 6px var(--mb-halo);
	}

	/* CSS liquid: on the server, before the first frame and without WebGL2. A
	   saturated capsule with a specular band, a bright rim and a soft glow. */
	.fancy-molten-button:not([data-molten="on"]) {
		background:
			radial-gradient(
				80% 34% at 50% 22%,
				hsl(var(--molten-hue) 100% 92% / 0.75),
				hsl(var(--molten-hue) 100% 80% / 0) 70%
			),
			linear-gradient(
				180deg,
				hsl(var(--molten-hue) 100% 64%) 0%,
				hsl(var(--molten-hue) 92% 42%) 48%,
				hsl(var(--molten-hue) 88% 36%) 70%,
				hsl(calc(var(--molten-hue) - 18) 100% 58%) 100%
			);
		box-shadow:
			inset 0 0 0 1.5px hsl(var(--molten-hue) 100% 82% / 0.7),
			inset 0 -3px 6px hsl(calc(var(--molten-hue) + 24) 100% 70% / 0.45),
			0 6px 22px -6px hsl(var(--molten-hue) 100% 55% / 0.55);
	}

	/* The CSS pill keeps the body's mid-tone behind the label: dark ink hues sit
	   lighter, so lift the mid-stops for them. */
	.fancy-molten-button[data-ink="dark"]:not([data-molten="on"]) {
		background:
			radial-gradient(
				80% 34% at 50% 22%,
				hsl(var(--molten-hue) 100% 94% / 0.8),
				hsl(var(--molten-hue) 100% 80% / 0) 70%
			),
			linear-gradient(
				180deg,
				hsl(var(--molten-hue) 100% 70%) 0%,
				hsl(var(--molten-hue) 95% 52%) 48%,
				hsl(calc(var(--molten-hue) - 14) 95% 46%) 70%,
				hsl(var(--molten-hue) 100% 62%) 100%
			);
	}

	@media (hover: hover) and (pointer: fine) {
		.fancy-molten-button:not([data-molten="on"]):not([data-disabled]):not([data-loading]):hover {
			filter: saturate(1.15) brightness(1.06);
		}
	}

	.fancy-molten-button:not([data-molten="on"]):focus-visible {
		box-shadow:
			inset 0 0 0 1.5px hsl(var(--molten-hue) 100% 82% / 0.7),
			0 0 0 6px var(--mb-halo);
	}

	.fancy-molten-button:not([data-molten="on"]) .fancy-molten-button-canvas {
		visibility: hidden;
	}

	@media (prefers-reduced-motion: reduce) {
		.fancy-molten-button-inner,
		[data-pressed] .fancy-molten-button-inner {
			transition: none;
		}

		.fancy-molten-button-spinner {
			animation: none;
		}
	}

	@media (forced-colors: active) {
		.fancy-molten-button-canvas {
			display: none;
		}

		.fancy-molten-button,
		.fancy-molten-button:not([data-molten="on"]) {
			background: ButtonFace;
			color: ButtonText;
			border: 1px solid ButtonText;
			box-shadow: none;
			filter: none;
		}

		.fancy-molten-button-label {
			text-shadow: none;
		}

		.fancy-molten-button:focus-visible {
			outline-color: Highlight;
		}

		.fancy-molten-button-spinner {
			border-color: ButtonText;
			border-top-color: Highlight;
		}
	}
</style>
