<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { GlassBackdrop, GlassRefresh } from "../_internals/glass/glass-engine.js";

	export type SmokedGlassBackdrop = GlassBackdrop;
	export type SmokedGlassRefresh = GlassRefresh;

	export interface SmokedGlassProps extends Omit<HTMLAttributes<HTMLDivElement>, "class"> {
		/** Smoke over what is behind the glass, 0..1. Ivory text keeps 4.5:1 whatever you set. */
		smoke?: number;
		/** How much the backdrop is frosted (blurred), 0..1. */
		frost?: number;
		/** Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
		glow?: string;
		/**
		 * What the glass shows through: `"none"` (flat smoke), `"page"` (the live page behind it),
		 * an `<img>` or `<canvas>` element on the page (sampled where it sits), a detached
		 * image/canvas/bitmap (covers the glass), or a provider object `{ paint, subscribe? }` that
		 * paints the backdrop itself.
		 */
		backdrop?: SmokedGlassBackdrop;
		/**
		 * With `backdrop="page"`: repaint once the page settles (`"settle"`), follow it live at most
		 * 8 times a second (`"live"`), or only when you call `refreshBackdrop()` (`"manual"`).
		 */
		refresh?: SmokedGlassRefresh;
		/**
		 * Swell on hover and light up on press. Space / Enter light it only while the root itself
		 * has focus: give it a `role` and `tabindex` when it acts as a control.
		 */
		interactive?: boolean;
		/** Additional CSS classes. Set the corner radius here (`rounded-*`). */
		class?: string;
		/** The surface element. */
		ref?: HTMLDivElement | null;
		/** The content of the surface. */
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		attachGlass,
		GLASS_DEFAULT_FROST,
		GLASS_DEFAULT_SMOKE,
		type GlassShape,
		type GlassView,
	} from "../_internals/glass/glass-engine.js";

	let {
		smoke = GLASS_DEFAULT_SMOKE,
		frost = GLASS_DEFAULT_FROST,
		glow = "violet",
		backdrop = "none",
		refresh = "settle",
		interactive = false,
		class: className = "",
		ref = $bindable(null),
		children,
		...rest
	}: SmokedGlassProps = $props();

	let canvas: HTMLCanvasElement;
	let inner: HTMLDivElement;
	let view: GlassView | null = $state.raw(null);
	let shape: GlassShape | null = $state.raw(null);

	// Started before the engine effect so the first frame already knows.
	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	// One view per mount. Props are applied by the two effects below, so
	// nothing read here is tracked except the element ref.
	$effect(() => {
		const host = ref;
		if (!host || !canvas || !inner) return;
		const v = untrack(() =>
			attachGlass({
				host,
				canvas,
				inner,
				backdrop,
				refresh,
				smoke,
				frost,
				reducedMotion: reduced.current,
			})
		);
		if (!v) return;
		// The corner radius comes from the consumer's class, read once.
		const radius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0;
		const s = untrack(() =>
			v.addShape(host, { radius, glow, swell: interactive, press: interactive })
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
		view?.update({ backdrop, refresh, smoke, frost, reducedMotion: reduced.current });
	});

	/**
	 * Re-read the layout and repaint the backdrop. With `backdrop="page"` the page is captured
	 * again first if it changed: the way to update a `refresh="manual"` glass.
	 */
	export function refreshBackdrop(): void {
		view?.refresh();
	}

	$effect(() => {
		shape?.update({ glow, swell: interactive, press: interactive });
	});
</script>

<div
	bind:this={ref}
	{...rest}
	class={cn("fancy-smoked-glass relative isolate rounded-[20px]", className)}
	data-glass-host=""
>
	<canvas
		bind:this={canvas}
		class="fancy-smoked-glass-canvas"
		aria-hidden="true"
		data-glass-canvas=""
	></canvas>
	<div bind:this={inner} class="fancy-smoked-glass-inner relative h-full rounded-[inherit]">
		{@render children?.()}
	</div>
</div>

<style>
	.fancy-smoked-glass {
		color: #f2f1ec;
	}

	/* The engine draws into a canvas larger than the host by the shadow bleed
	   (24 px each side, GLASS_PAD), behind the content. */
	.fancy-smoked-glass-canvas {
		position: absolute;
		inset: -24px;
		width: calc(100% + 48px);
		height: calc(100% + 48px);
		z-index: -1;
		pointer-events: none;
	}

	.fancy-smoked-glass-inner {
		transform-origin: center;
	}

	/* CSS glass: on the server, before the first frame, and without WebGL2. */
	.fancy-smoked-glass:not([data-glass="on"]) {
		background:
			linear-gradient(180deg, rgb(255 255 255 / 0.06), transparent 38%), rgb(16 16 20 / 0.82);
		box-shadow:
			inset 0 1px 0 rgb(242 241 236 / 0.16),
			inset 0 0 0 1px rgb(242 241 236 / 0.14),
			0 8px 24px -8px rgb(0 0 0 / 0.45);
		-webkit-backdrop-filter: blur(12px) saturate(140%);
		backdrop-filter: blur(12px) saturate(140%);
	}

	.fancy-smoked-glass:not([data-glass="on"]) .fancy-smoked-glass-canvas {
		visibility: hidden;
	}

	@media (forced-colors: active) {
		.fancy-smoked-glass-canvas {
			display: none;
		}

		.fancy-smoked-glass,
		.fancy-smoked-glass:not([data-glass="on"]) {
			background: Canvas;
			color: CanvasText;
			border: 1px solid CanvasText;
			box-shadow: none;
			backdrop-filter: none;
		}
	}
</style>
