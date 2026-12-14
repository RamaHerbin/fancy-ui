<script lang="ts" module>
	import type { GlassTone } from "../_internals/glass/glass-engine.js";
	import type { GlassBackdrop } from "../_internals/glass/glass-engine.js";
	import type { Snippet } from "svelte";
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from "svelte/elements";

	export type SmokedButtonSize = "sm" | "md" | "lg";

	type BaseProps = {
		/** Height, padding and type size. */
		size?: SmokedButtonSize;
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
		/** Lean a little toward the pointer while hovered. */
		pull?: boolean;
		/** Render an `<a>` instead of a `<button>`. */
		href?: string;
		/** Busy: `aria-busy`, a spinner over the label, and no activation until it clears. */
		loading?: boolean;
		/** Disabled: no activation, no glass motion. */
		disabled?: boolean;
		/** Additional CSS classes. Set the corner radius here (`rounded-*`), read once on mount. */
		class?: string;
		/** The rendered `<button>` or `<a>`. */
		ref?: HTMLButtonElement | HTMLAnchorElement | null;
		/** The label. */
		children?: Snippet;
	};

	export type SmokedButtonProps = BaseProps &
		Omit<HTMLButtonAttributes, keyof BaseProps> &
		Omit<HTMLAnchorAttributes, keyof BaseProps>;
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		attachGlass,
		type GlassShape,
		type GlassView,
	} from "../_internals/glass/glass-engine.js";

	let {
		size = "md",
		glow = "violet",
		tone = "auto",
		backdrop = "none",
		pull = true,
		href = undefined,
		loading = false,
		disabled = false,
		class: className = "",
		ref = $bindable(null),
		children,
		type = "button",
		target = undefined,
		onclick,
		...rest
	}: SmokedButtonProps = $props();

	let canvas: HTMLCanvasElement;
	let inner: HTMLSpanElement;
	let shape: GlassShape | null = $state.raw(null);
	let view: GlassView | null = $state.raw(null);

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	const inert = $derived(disabled || loading);

	const SIZES: Record<SmokedButtonSize, string> = {
		sm: "h-9 px-4 text-[13px]",
		md: "h-11 px-6 text-sm",
		lg: "h-14 px-8 text-base",
	};

	// One view, one body shape on the button itself. Props are applied by the
	// two effects below; only the element ref is tracked here.
	$effect(() => {
		const host = ref;
		if (!host || !canvas || !inner) return;
		const v = untrack(() =>
			attachGlass({ tone, host, canvas, inner, backdrop, reducedMotion: reduced.current })
		);
		if (!v) return;
		const radius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0;
		const s = untrack(() =>
			v.addShape(host, {
				kind: "body",
				radius,
				glow,
				swell: !inert,
				pull: pull && !inert,
				press: !inert,
			})
		);
		view = v;
		shape = s;
		return () => {
			view = null;
			shape = null;
			v.detach();
		};
	});

	$effect(() => {
		view?.update({ tone, backdrop, reducedMotion: reduced.current });
	});

	$effect(() => {
		const s = shape;
		if (!s) return;
		s.update({ glow, swell: !inert, pull: pull && !inert, press: !inert });
		// Going inert mid-hover or mid-press settles the glass.
		if (inert) {
			s.hover(false);
			s.release();
		}
	});

	// Loading keeps the button focusable (focus is not thrown away mid-task)
	// but refuses activation; an anchor has no native disabled state at all.
	function handleClick(event: MouseEvent) {
		if (inert) {
			event.preventDefault();
			event.stopImmediatePropagation();
			return;
		}
		(onclick as ((e: MouseEvent) => void) | null | undefined)?.(event);
	}

	const classes = $derived(
		cn(
			"fancy-smoked-button relative isolate inline-flex cursor-pointer items-center justify-center rounded-full font-medium tracking-tight whitespace-nowrap select-none",
			SIZES[size],
			inert && "cursor-default",
			className
		)
	);
</script>

{#snippet body()}
	<canvas
		bind:this={canvas}
		class="fancy-smoked-button-canvas"
		aria-hidden="true"
		data-glass-canvas=""
	></canvas>
	<span bind:this={inner} class="fancy-smoked-button-inner">
		<span class="fancy-smoked-button-label">{@render children?.()}</span>
		{#if loading}
			<span class="fancy-smoked-button-spinner" aria-hidden="true"></span>
		{/if}
	</span>
{/snippet}

{#if href}
	<a
		bind:this={ref}
		{...rest as HTMLAnchorAttributes}
		class={classes}
		href={disabled ? undefined : href}
		target={disabled ? undefined : target}
		role={disabled ? "link" : (rest as HTMLAnchorAttributes).role}
		tabindex={disabled ? -1 : (rest as HTMLAnchorAttributes).tabindex}
		aria-disabled={inert ? "true" : (rest as HTMLAnchorAttributes)["aria-disabled"]}
		aria-busy={loading ? "true" : undefined}
		data-glass-host=""
		data-glass-tone={tone === "auto" ? undefined : tone}
		data-size={size}
		data-loading={loading ? "" : undefined}
		data-disabled={disabled ? "" : undefined}
		onclick={handleClick}
	>
		{@render body()}
	</a>
{:else}
	<button
		bind:this={ref}
		{type}
		{...rest as HTMLButtonAttributes}
		class={classes}
		{disabled}
		aria-disabled={loading ? "true" : (rest as HTMLButtonAttributes)["aria-disabled"]}
		aria-busy={loading ? "true" : undefined}
		data-glass-host=""
		data-glass-tone={tone === "auto" ? undefined : tone}
		data-size={size}
		data-loading={loading ? "" : undefined}
		data-disabled={disabled ? "" : undefined}
		onclick={handleClick}
	>
		{@render body()}
	</button>
{/if}

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-button {
		--sg-edge-16: light-dark(rgb(23 23 28 / 0.14), rgb(242 241 236 / 0.16));
		--sg-edge-top-20: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.2));
		--sg-halo-55: light-dark(rgb(255 255 255 / 0.72), rgb(16 16 20 / 0.55));
		--sg-ink: light-dark(#17171c, #f2f1ec);
		--sg-line-18: light-dark(rgb(23 23 28 / 0.18), rgb(242 241 236 / 0.18));
		--sg-ring: light-dark(#17171c, #f2f1ec);
		--sg-shadow-50: light-dark(rgb(22 24 36 / 0.16), rgb(0 0 0 / 0.5));
		--sg-sheen-07: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.07));
		--sg-sheen-10: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.1));
		--sg-surface-84: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.84));
		--sg-surface-hover-86: light-dark(rgb(255 255 255 / 0.84), rgb(22 22 27 / 0.86));
	}

	[data-glass-host][data-glass-tone="night"] {
		color-scheme: dark;
	}

	[data-glass-host][data-glass-tone="day"] {
		color-scheme: light;
	}

	.fancy-smoked-button {
		color: var(--sg-ink);
		border: 0;
		background: transparent;
		text-decoration: none;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	/* The engine draws into a canvas larger than the button by the shadow
	   bleed (24 px each side, GLASS_PAD), behind the label. */
	.fancy-smoked-button-canvas {
		position: absolute;
		inset: -24px;
		width: calc(100% + 48px);
		height: calc(100% + 48px);
		z-index: -1;
		pointer-events: none;
	}

	.fancy-smoked-button-inner {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.5em;
		transform-origin: center;
	}

	.fancy-smoked-button-label {
		display: inline-flex;
		align-items: center;
		gap: 0.5em;
		transition: opacity var(--ft-duration-fast, 150ms)
			var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
	}

	[data-loading] .fancy-smoked-button-label {
		opacity: 0;
	}

	/* A thin ivory arc, centred over the hidden label (which keeps the width). */
	.fancy-smoked-button-spinner {
		position: absolute;
		inset: 0;
		margin: auto;
		width: 1.15em;
		height: 1.15em;
		border-radius: 9999px;
		border: 1.5px solid var(--sg-line-18);
		border-top-color: var(--sg-ink);
		animation: fancy-smoked-button-spin 0.9s linear infinite;
	}

	@keyframes fancy-smoked-button-spin {
		to {
			transform: rotate(1turn);
		}
	}

	[data-disabled] {
		opacity: 0.45;
	}

	/* The focus ring sits on the real element: an ivory line with a dark
	   halo either side, so it reads over light and dark pages alike. */
	.fancy-smoked-button:focus-visible {
		outline: 2px solid var(--sg-ring);
		outline-offset: 3px;
		box-shadow: 0 0 0 6px var(--sg-halo-55);
	}

	/* CSS glass: on the server, before the first frame, and without WebGL2. */
	.fancy-smoked-button:not([data-glass="on"]) {
		background: linear-gradient(180deg, var(--sg-sheen-07), transparent 45%), var(--sg-surface-84);
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-20),
			inset 0 0 0 1px var(--sg-edge-16),
			0 8px 20px -8px var(--sg-shadow-50);
		-webkit-backdrop-filter: blur(12px) saturate(140%);
		backdrop-filter: blur(12px) saturate(140%);
	}

	/* Pointer hover only: a tap leaves :hover stuck on touch screens. */
	@media (hover: hover) and (pointer: fine) {
		.fancy-smoked-button:not([data-glass="on"]):not([data-disabled]):not([data-loading]):hover {
			background:
				linear-gradient(180deg, var(--sg-sheen-10), transparent 45%), var(--sg-surface-hover-86);
		}
	}

	.fancy-smoked-button:not([data-glass="on"]):focus-visible {
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-20),
			inset 0 0 0 1px var(--sg-edge-16),
			0 0 0 6px var(--sg-halo-55);
	}

	.fancy-smoked-button:not([data-glass="on"]) .fancy-smoked-button-canvas {
		visibility: hidden;
	}

	@media (prefers-reduced-motion: reduce) {
		/* A still arc: aria-busy carries the state, the arc only shows it. */
		.fancy-smoked-button-spinner {
			animation: none;
		}
	}

	@media (forced-colors: active) {
		.fancy-smoked-button-canvas {
			display: none;
		}

		.fancy-smoked-button,
		.fancy-smoked-button:not([data-glass="on"]) {
			background: ButtonFace;
			color: ButtonText;
			border: 1px solid ButtonText;
			box-shadow: none;
			backdrop-filter: none;
		}

		.fancy-smoked-button:focus-visible {
			outline-color: Highlight;
		}

		.fancy-smoked-button-spinner {
			border-color: ButtonText;
			border-top-color: Highlight;
		}
	}
</style>
