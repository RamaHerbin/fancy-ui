<script lang="ts" module>
	import type { GlassTone } from "../_internals/glass/glass-engine.js";
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";

	export type SmokedBadgeSize = "sm" | "md";

	export interface SmokedBadgeProps {
		/** Colour of the band of light: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
		glow?: string;
		/**
		 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
		 * `"auto"`: picked from what is behind the glass, again when the theme changes.
		 */
		tone?: GlassTone;
		/** Compact (`sm`, 20 px) or regular (`md`, 24 px). */
		size?: SmokedBadgeSize;
		/** Let the band drift through the glass. `false` holds it still, off centre. */
		flow?: boolean;
		/** Drift speed multiplier. `1` is one glide across and back in about 9 s. */
		speed?: number;
		/** Additional CSS classes. */
		class?: string;
		/** The rendered `<span>`. */
		ref?: HTMLSpanElement | null;
		/** The label: one or two words. */
		children?: Snippet;
	}

	/**
	 * `SmokedBadgeProps` plus every native attribute and listener of the `<span>` it
	 * renders. Own props win.
	 */
	export type SmokedBadgeAttributes = SmokedBadgeProps &
		Omit<HTMLAttributes<HTMLSpanElement>, keyof SmokedBadgeProps>;
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import {
		createMediaQuery,
		createReducedMotion,
	} from "../_internals/motion/media-query.svelte.js";
	import {
		attachGlass,
		type GlassShape,
		type GlassView,
	} from "../_internals/glass/glass-engine.js";
	import { BADGE_DRIFT, BADGE_SHADOW, badgeBand, badgeHue } from "./smoked-badge-core.js";

	let {
		glow = "violet",
		tone = "auto",
		size = "md",
		flow = true,
		speed = 1,
		class: className = "",
		ref = $bindable(null),
		children,
		...rest
	}: SmokedBadgeAttributes = $props();

	let canvas: HTMLCanvasElement;
	let inner: HTMLSpanElement;
	let view: GlassView | null = $state.raw(null);
	let shape: GlassShape | null = $state.raw(null);

	const reduced = createReducedMotion();
	$effect(() => reduced.start());
	// Forced colours hide the canvas: a still band, so the loop can sleep.
	const forced = createMediaQuery("(forced-colors: active)");
	$effect(() => forced.start());

	const band = $derived(badgeBand(flow && !forced.current, speed));
	const hue = $derived(badgeHue(glow));
	// The CSS fallback band glides at the same pace as the glass one.
	const period = $derived(`${(1 / (band.drift || BADGE_DRIFT) / 2).toFixed(2)}s`);

	// One view, one still body shape on the badge: no swell, no press, only the
	// band. A still or reduced-motion band draws once; a drifting one keeps the
	// shared loop awake only while the badge is on screen.
	$effect(() => {
		const host = ref;
		if (!host || !canvas || !inner) return;
		const v = untrack(() =>
			attachGlass({
				tone,
				host,
				canvas,
				inner,
				backdrop: "none",
				shadow: BADGE_SHADOW,
				reducedMotion: reduced.current,
			})
		);
		if (!v) return;
		const radius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0;
		const s = untrack(() =>
			v.addShape(host, {
				kind: "body",
				radius,
				glow,
				swell: false,
				pull: false,
				press: false,
				...band,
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
		view?.update({ tone, reducedMotion: reduced.current });
	});

	$effect(() => {
		shape?.update({ glow, ...band });
	});

	const SIZES: Record<SmokedBadgeSize, string> = {
		sm: "h-5 px-2 text-[11px]",
		md: "h-6 px-2.5 text-xs",
	};
</script>

<span
	bind:this={ref}
	{...rest}
	class={cn(
		"fancy-smoked-badge relative isolate inline-flex items-center rounded-full font-medium tracking-tight whitespace-nowrap",
		SIZES[size],
		className
	)}
	data-glass-host=""
	data-glass-tone={tone === "auto" ? undefined : tone}
	data-size={size}
	data-flow={band.drift > 0 ? "" : undefined}
>
	<canvas
		bind:this={canvas}
		class="fancy-smoked-badge-canvas"
		aria-hidden="true"
		data-glass-canvas=""
	></canvas>
	<span
		class="fancy-smoked-badge-band"
		aria-hidden="true"
		style:--fancy-smoked-badge-hue={hue}
		style:--fancy-smoked-badge-period={period}
	></span>
	<span bind:this={inner} class="fancy-smoked-badge-inner">{@render children?.()}</span>
</span>

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-badge {
		--sg-edge-16: light-dark(rgb(23 23 28 / 0.14), rgb(242 241 236 / 0.16));
		--sg-edge-top-22: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.22));
		--sg-ink: light-dark(#17171c, #f2f1ec);
		--sg-shadow-55: light-dark(rgb(22 24 36 / 0.18), rgb(0 0 0 / 0.55));
		--sg-sheen-08: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.08));
		--sg-surface-86: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.86));
	}

	[data-glass-host][data-glass-tone="night"] {
		color-scheme: dark;
	}

	[data-glass-host][data-glass-tone="day"] {
		color-scheme: light;
	}

	.fancy-smoked-badge {
		color: var(--sg-ink);
		line-height: 1;
		vertical-align: middle;
	}

	/* The engine draws into a canvas larger than the badge by the shadow
	   bleed (24 px each side, GLASS_PAD), behind the label. */
	.fancy-smoked-badge-canvas {
		position: absolute;
		inset: -24px;
		width: calc(100% + 48px);
		height: calc(100% + 48px);
		z-index: -1;
		pointer-events: none;
	}

	.fancy-smoked-badge-inner {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0.35em;
	}

	/* The fallback band: a soft hue held inside the CSS glass, behind the label. */
	.fancy-smoked-badge-band {
		position: absolute;
		inset: 0;
		z-index: -1;
		border-radius: inherit;
		overflow: hidden;
		pointer-events: none;
	}

	.fancy-smoked-badge-band::before {
		content: "";
		position: absolute;
		top: -20%;
		bottom: -20%;
		left: 50%;
		width: 70%;
		margin-left: -35%;
		background: radial-gradient(
			closest-side,
			color-mix(in oklab, var(--fancy-smoked-badge-hue) 42%, transparent),
			transparent
		);
		/* Rests left of centre, where the glass band rests. */
		transform: translateX(-28%);
	}

	@media (prefers-reduced-motion: no-preference) {
		[data-flow] > .fancy-smoked-badge-band::before {
			animation: fancy-smoked-badge-drift var(--fancy-smoked-badge-period) ease-in-out infinite
				alternate;
		}
	}

	@keyframes fancy-smoked-badge-drift {
		from {
			transform: translateX(-42%);
		}
		to {
			transform: translateX(42%);
		}
	}

	/* CSS glass: on the server, before the first frame, and without WebGL2. */
	.fancy-smoked-badge:not([data-glass="on"]) {
		background: linear-gradient(180deg, var(--sg-sheen-08), transparent 55%), var(--sg-surface-86);
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-22),
			inset 0 0 0 1px var(--sg-edge-16),
			0 4px 12px -6px var(--sg-shadow-55);
	}

	.fancy-smoked-badge:not([data-glass="on"]) .fancy-smoked-badge-canvas {
		visibility: hidden;
	}

	.fancy-smoked-badge[data-glass="on"] .fancy-smoked-badge-band {
		display: none;
	}

	@media (forced-colors: active) {
		.fancy-smoked-badge-canvas,
		.fancy-smoked-badge-band {
			display: none;
		}

		.fancy-smoked-badge,
		.fancy-smoked-badge:not([data-glass="on"]) {
			background: Canvas;
			color: CanvasText;
			border: 1px solid CanvasText;
			box-shadow: none;
		}
	}
</style>
