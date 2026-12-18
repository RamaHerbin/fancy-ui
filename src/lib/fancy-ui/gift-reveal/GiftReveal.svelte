<script lang="ts" module>
	import type { Snippet } from "svelte";

	export type GiftRevealTrigger = "click" | "manual";

	export interface GiftRevealProps {
		/** Whether the box is open. Bindable. */
		open?: boolean;
		/**
		 * What opens the box. `click` (default): the box is a button (click, tap,
		 * Enter or Space). `manual`: only the `open` prop does.
		 */
		trigger?: GiftRevealTrigger;
		/** Once opened, a press cannot close it again (the `open` prop still can). */
		once?: boolean;
		/** Wrapping paper colour, `#rgb` or `#rrggbb` */
		color?: string;
		/** Ribbon and bow colour, `#rgb` or `#rrggbb` */
		ribbonColor?: string;
		/** Colour of the light that rises out of the box, `#rgb` or `#rrggbb` */
		glowColor?: string;
		/** Box width in pixels. The component is 1.8 × this wide and 2.1 × tall. */
		size?: number;
		/** Playback speed multiplier: 2 plays twice as fast */
		speed?: number;
		/** Accessible name of the box button */
		label?: string;
		/** Called when the box starts to open, whatever opened it */
		onopen?: () => void;
		/** Called when the box starts to close, whatever closed it */
		onclose?: () => void;
		/** Additional CSS classes on the root */
		class?: string;
		/** The revealed content */
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		GIFT_REVEAL_DEFAULTS as D,
		giftRevealStyle,
		nextOpenOnPress,
	} from "./gift-reveal-core.js";

	let {
		open = $bindable(false),
		trigger = D.trigger,
		once = D.once,
		color = D.color,
		ribbonColor = D.ribbonColor,
		glowColor = D.glowColor,
		size = D.size,
		speed = D.speed,
		label = D.label,
		onopen,
		onclose,
		class: className = "",
		children,
	}: GiftRevealProps = $props();

	const uid = $props.id();
	const contentId = `gift-reveal-${uid}`;

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	const style = $derived(
		giftRevealStyle({ color, ribbonColor, glowColor, size, speed, reducedMotion: reduced.current })
	);

	/** Set on the first change after mount: a box that mounts open does not replay its opening. */
	let animate = $state(false);
	let shown = $state(untrack(() => open));

	// Follow `open`, whoever changed it, and tell the callbacks.
	$effect(() => {
		const want = open;
		untrack(() => {
			if (want === shown) return;
			shown = want;
			animate = true;
			if (want) onopen?.();
			else onclose?.();
		});
	});

	function press() {
		const next = nextOpenOnPress(open, { trigger, once });
		if (next !== null) open = next;
	}

	const locked = $derived(trigger === "manual" || (once && shown));
</script>

<!--
	Focus: the box button stays in place and keeps focus after it opens, so a
	keyboard user is never moved. The revealed content follows it in tab order.
-->
<div
	class={cn("ft-gift-reveal", className)}
	data-open={shown ? "" : undefined}
	data-animate={animate ? "" : undefined}
	data-motion={reduced.current ? "reduced" : undefined}
	data-trigger={trigger}
	{style}
>
	<span class="gr-spill" aria-hidden="true"></span>
	<button
		type="button"
		class="gr-button"
		aria-expanded={shown}
		aria-controls={contentId}
		aria-label={label}
		aria-disabled={locked ? "true" : undefined}
		onclick={press}
	>
		<span class="gr-groundglow"></span>
		<span class="gr-shadow"></span>
		<span class="gr-box">
			<span class="gr-camera">
				<span class="gr-sinker">
					<span class="gr-wiggle">
						<span class="gr-body">
							{#each ["back", "left", "floor", "right", "front"] as side (side)}
								{#if side === "floor"}
									<span class="gr-face gr-floor"><span class="gr-inlight"></span></span>
								{:else}
									<span class="gr-wall gr-wall--{side}">
										<span class="gr-face gr-face--out">
											<span class="gr-band gr-band--v"></span>
											<span class="gr-shade"></span>
											<span class="gr-sheen"></span>
										</span>
										<span class="gr-face gr-face--in">
											<span class="gr-shade"></span>
											<span class="gr-inlight"></span>
										</span>
									</span>
								{/if}
							{/each}
						</span>
						<span class="gr-lid-hint">
							<span class="gr-lid-lift">
								<span class="gr-lid">
									<span class="gr-face gr-lid-under"></span>
									{#each ["back", "left", "right", "front"] as side (side)}
										<span class="gr-face gr-face--out gr-lid-side gr-lid-side--{side}">
											<span class="gr-band gr-band--v"></span>
											<span class="gr-shade"></span>
											<span class="gr-sheen"></span>
										</span>
									{/each}
									<span class="gr-face gr-face--out gr-lid-top">
										{#each ["n", "s", "w", "e"] as arm (arm)}
											<span class="gr-band gr-band--{arm}"></span>
										{/each}
										<span class="gr-sheen"></span>
									</span>
								</span>
							</span>
						</span>
					</span>
				</span>
			</span>
		</span>
		<span class="gr-bow">
			<span class="gr-bow-wiggle">
				<span class="gr-bow-hint">
					<span class="gr-bow-shadow"></span>
					<span class="gr-tail gr-tail--l"></span>
					<span class="gr-tail gr-tail--r"></span>
					<span class="gr-loop gr-loop--l"></span>
					<span class="gr-loop gr-loop--r"></span>
					<span class="gr-knot"></span>
				</span>
			</span>
		</span>
	</button>
	<span class="gr-burst" aria-hidden="true">
		<span class="gr-column"></span>
		<span class="gr-bloom"></span>
		<span class="gr-flash"></span>
		<span class="gr-motes">
			{#each [0, 1, 2, 3, 4, 5, 6, 7] as i (i)}
				<span class="gr-mote"></span>
			{/each}
		</span>
	</span>
	<!-- the content rises out of the box: .gr-emerge hides whatever is below its mouth -->
	<div class="gr-emerge">
		<div id={contentId} class="gr-content" aria-hidden={shown ? undefined : "true"} inert={!shown}>
			{#if children}
				{@render children()}
			{/if}
		</div>
	</div>
</div>

<style>
	/*
	 * GiftReveal: a wrapped box built from real 3D faces, opened by CSS alone.
	 *
	 * The root carries every number as a custom property (see gift-reveal-core):
	 * colours, the box width (--gr-size) and the timing of each phase in both
	 * directions (--gr-o-* when opening, --gr-c-* when closing). A transition
	 * takes its timing from the state it is heading to, so the [data-open] rules
	 * read the -o- set and the resting rules read the -c- set.
	 *
	 * Attributes on the root:
	 *   data-open      the box is open (or opening)
	 *   data-animate   the state has changed at least once since mount; the
	 *                  one-shot keyframes (wiggle, flare, motes) only run under
	 *                  it, so a box that mounts open does not replay its opening
	 *   data-motion    "reduced": no travel, a cross-fade only
	 *
	 * Two kinds of layer:
	 *   - the box itself (walls, floor, lid, ribbon) is real 3D under one fixed
	 *     camera;
	 *   - the bow, the light and the content are flat layers placed over the
	 *     box at the points where the camera puts its lid and its mouth
	 *     (--gr-top-*, --gr-mouth-*). Flat layers keep crisp, smooth curves,
	 *     which a 3D scene does not give rounded shapes.
	 *
	 * Nothing that holds 3D children gets `opacity` or `filter`: either one
	 * flattens the 3D context. Fades land on leaf faces or on the 2D wrapper.
	 */

	.ft-gift-reveal {
		--gr-s: var(--gr-size, 160px);
		/* body: width, height, depth; lid: overhang and height */
		--gr-w: var(--gr-s);
		--gr-h: calc(var(--gr-s) * 0.72);
		--gr-d: var(--gr-s);
		--gr-lw: calc(var(--gr-s) * 1.06);
		--gr-ld: calc(var(--gr-s) * 1.06);
		--gr-lh: calc(var(--gr-s) * 0.2);
		--gr-band: calc(var(--gr-s) * 0.14);

		/* Where the camera puts the box, in box widths from the bottom centre of
		   the root. Measured once for the fixed camera below; everything scales
		   with --gr-s, so they hold at every size. */
		--gr-top-x: 0;
		--gr-top-y: 0.98;
		--gr-mouth-y: 0.945;
		--gr-mouth-open-y: 0.8;
		--gr-rim-open-y: 1.03;
		--gr-base-y: 0.29;

		/* light from the upper left: the top is lightest, the front (left on
		   screen) is mid, the right side darkest */
		--gr-paper-top: color-mix(in oklab, var(--gr-color) 68%, white);
		--gr-paper-hi: color-mix(in oklab, var(--gr-color) 90%, white);
		--gr-paper-lo: color-mix(in oklab, var(--gr-color) 80%, black);
		--gr-paper-deep: color-mix(in oklab, var(--gr-color) 32%, black);
		--gr-ribbon-hi: color-mix(in oklab, var(--gr-ribbon) 40%, white);
		--gr-ribbon-lo: color-mix(in oklab, var(--gr-ribbon) 64%, black);
		--gr-ribbon-fold: color-mix(in oklab, var(--gr-ribbon) 42%, black);
		--gr-glow-hot: color-mix(in oklab, var(--gr-glow) 40%, white);
		--gr-glow-soft: color-mix(in oklab, var(--gr-glow) 55%, transparent);
		--gr-glow-faint: color-mix(in oklab, var(--gr-glow) 18%, transparent);

		position: relative;
		display: inline-block;
		width: calc(var(--gr-s) * 1.8);
		height: calc(var(--gr-s) * 2.1);
		vertical-align: middle;
		isolation: isolate;
	}

	/* ---- stage layers ------------------------------------------------------------ */

	/* The light the open box throws on whatever is around it. */
	.gr-spill {
		position: absolute;
		left: 50%;
		bottom: calc(var(--gr-s) * 0.25);
		width: calc(var(--gr-s) * 2.6);
		height: calc(var(--gr-s) * 2.1);
		margin-left: calc(var(--gr-s) * -1.3);
		border-radius: 50%;
		background: radial-gradient(
			closest-side,
			var(--gr-glow-soft),
			var(--gr-glow-faint) 45%,
			transparent
		);
		opacity: 0;
		pointer-events: none;
		z-index: 0;
	}

	.gr-button {
		all: unset;
		position: absolute;
		left: 50%;
		bottom: 0;
		width: calc(var(--gr-s) * 1.6);
		height: calc(var(--gr-s) * 1.45);
		margin-left: calc(var(--gr-s) * -0.8);
		border-radius: calc(var(--gr-s) * 0.12);
		cursor: pointer;
		z-index: 1;
		-webkit-tap-highlight-color: transparent;
	}

	.gr-button:focus-visible {
		outline: 2px solid var(--color-ring, #888);
		outline-offset: 4px;
	}

	.ft-gift-reveal[data-open] .gr-button[aria-disabled="true"],
	.ft-gift-reveal[data-trigger="manual"] .gr-button {
		cursor: default;
	}

	/* Warm light pooled on the floor around an open box. */
	.gr-groundglow {
		position: absolute;
		left: 50%;
		bottom: calc(var(--gr-s) * (var(--gr-base-y) - 0.2));
		width: calc(var(--gr-s) * 2);
		height: calc(var(--gr-s) * 0.6);
		margin-left: calc(var(--gr-s) * -1);
		border-radius: 50%;
		background: radial-gradient(
			closest-side,
			var(--gr-glow-soft),
			var(--gr-glow-faint) 55%,
			transparent
		);
		opacity: 0;
		pointer-events: none;
	}

	/* The soft contact shadow on the table. */
	.gr-shadow {
		position: absolute;
		left: 50%;
		bottom: calc(var(--gr-s) * (var(--gr-base-y) - 0.1));
		width: calc(var(--gr-s) * 1.5);
		height: calc(var(--gr-s) * 0.34);
		margin-left: calc(var(--gr-s) * -0.75);
		border-radius: 50%;
		background: radial-gradient(closest-side, rgb(0 0 0 / 0.55), rgb(0 0 0 / 0.2) 55%, transparent);
		pointer-events: none;
	}

	/* The perspective holder: the one 2D element the whole box can fade on. */
	.gr-box {
		position: absolute;
		inset: 0;
		perspective: calc(var(--gr-s) * 4.2);
		perspective-origin: 50% 40%;
		pointer-events: none;
	}

	/* Every 3D container. */
	.gr-camera,
	.gr-sinker,
	.gr-wiggle,
	.gr-body,
	.gr-wall,
	.gr-lid-hint,
	.gr-lid-lift,
	.gr-lid {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		transform-style: preserve-3d;
	}

	/* One fixed camera: a little above the box, turned to show its right side. */
	.gr-camera {
		top: 58%;
		transform: rotateX(-22deg) rotateY(-32deg);
	}

	.gr-wiggle {
		/* squash from the table, not the middle */
		transform-origin: 0 calc(var(--gr-h) / 2);
	}

	/* ---- faces -------------------------------------------------------------------- */

	.gr-face {
		position: absolute;
		left: 0;
		top: 0;
		backface-visibility: hidden;
		overflow: hidden;
	}

	/* the body's walls: front, right, back, left, each with an outer and an inner face */
	.gr-wall > .gr-face {
		width: var(--gr-w);
		height: var(--gr-h);
		margin-left: calc(var(--gr-w) / -2);
		margin-top: calc(var(--gr-h) / -2);
	}
	.gr-wall--right > .gr-face,
	.gr-wall--left > .gr-face {
		width: var(--gr-d);
		margin-left: calc(var(--gr-d) / -2);
	}

	/* the paper's thickness: a thin lit edge along the top of each wall, seen once the lid is off */
	.gr-wall > .gr-face--out {
		box-shadow: inset 0 calc(var(--gr-s) * 0.012) 0 var(--gr-paper-top);
	}

	/* the two walls that meet at the front corner each reach a pixel into it,
	   so no light from inside shows through the seam */
	.gr-wall--front > .gr-face--out {
		width: calc(var(--gr-w) + 1px);
	}
	.gr-wall--right > .gr-face--out {
		width: calc(var(--gr-d) + 1px);
		margin-left: calc(var(--gr-d) / -2 - 1px);
	}

	.gr-wall--front {
		transform: translateZ(calc(var(--gr-d) / 2));
	}
	.gr-wall--back {
		transform: rotateY(180deg) translateZ(calc(var(--gr-d) / 2));
	}
	.gr-wall--right {
		transform: rotateY(90deg) translateZ(calc(var(--gr-w) / 2));
	}
	.gr-wall--left {
		transform: rotateY(-90deg) translateZ(calc(var(--gr-w) / 2));
	}
	.gr-face--in {
		/* a hair inside the wall, so its light never leaks through a corner seam */
		transform: rotateY(180deg) translateZ(1px);
	}

	/* the paper: flat colour, a little brighter at the top of each face */
	.gr-face--out {
		background: linear-gradient(
			180deg,
			var(--gr-paper-hi),
			var(--gr-color) 60%,
			var(--gr-paper-lo)
		);
	}
	.gr-face--in {
		background: linear-gradient(180deg, var(--gr-paper-deep), var(--gr-paper-lo));
	}

	/* the shade each face takes from where it turns relative to the light */
	.gr-shade {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.gr-wall--right .gr-shade,
	.gr-lid-side--right .gr-shade {
		background: linear-gradient(180deg, rgb(0 0 0 / 0.3), rgb(0 0 0 / 0.42));
	}
	.gr-wall--front .gr-face--out .gr-shade {
		/* the lid's overhang shades the top of the wall a touch */
		background: linear-gradient(180deg, rgb(0 0 0 / 0.22), rgb(0 0 0 / 0) 12%, rgb(0 0 0 / 0.1));
	}
	.gr-wall--right .gr-face--out .gr-shade {
		background:
			linear-gradient(180deg, rgb(0 0 0 / 0.2), rgb(0 0 0 / 0) 12%),
			linear-gradient(180deg, rgb(0 0 0 / 0.32), rgb(0 0 0 / 0.44));
	}
	.gr-face--in .gr-shade {
		background: linear-gradient(180deg, rgb(0 0 0 / 0.55), rgb(0 0 0 / 0.15) 60%, rgb(0 0 0 / 0));
	}
	/* the two far walls seen from inside meet at a corner: one a step darker, so the corner reads */
	.gr-wall--back .gr-face--in .gr-shade {
		background: linear-gradient(180deg, rgb(0 0 0 / 0.65), rgb(0 0 0 / 0.3) 60%, rgb(0 0 0 / 0.12));
	}

	/* A satin sheen that sweeps once across the paper on hover. */
	.gr-sheen {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: linear-gradient(
			105deg,
			transparent 42%,
			rgb(255 255 255 / 0.16) 50%,
			transparent 58%
		);
		background-size: 300% 100%;
		background-position: 0% 0;
	}

	/* the inside of the box, lit from below by what is in it once the lid is off */
	.gr-inlight {
		position: absolute;
		inset: 0;
		/* brightest at the floor, gone well before the rim */
		background: linear-gradient(
			0deg,
			var(--gr-glow-hot),
			var(--gr-glow) 14%,
			var(--gr-glow-soft) 36%,
			transparent 72%
		);
		opacity: 0;
		pointer-events: none;
	}
	.gr-floor .gr-inlight {
		background: radial-gradient(closest-side, white, var(--gr-glow-hot) 45%, var(--gr-glow));
	}

	.gr-floor {
		width: var(--gr-w);
		height: var(--gr-d);
		margin-left: calc(var(--gr-w) / -2);
		margin-top: calc(var(--gr-d) / -2);
		transform: rotateX(90deg) translateZ(calc(var(--gr-h) / -2));
		background: var(--gr-paper-deep);
	}

	/* ---- ribbon ---------------------------------------------------------------------- */

	/* A satin band: rounded across its width, with one bright specular streak. */
	.gr-band {
		position: absolute;
		background:
			linear-gradient(
				90deg,
				transparent 36%,
				rgb(255 255 255 / 0.5) 45%,
				rgb(255 255 255 / 0.08) 52%,
				transparent 60%
			),
			linear-gradient(
				90deg,
				var(--gr-ribbon-lo),
				var(--gr-ribbon) 22%,
				var(--gr-ribbon-hi) 46%,
				var(--gr-ribbon) 70%,
				var(--gr-ribbon-lo)
			);
	}

	/* the vertical band down the middle of each wall and lid side */
	.gr-band--v {
		left: 50%;
		top: 0;
		width: var(--gr-band);
		height: 100%;
		margin-left: calc(var(--gr-band) / -2);
		box-shadow: 0 0 2px rgb(0 0 0 / 0.25);
	}

	/* the cross on the lid top: four arms out from the knot, each anchored at its
	   outer end so it can be pulled out from under the knot */
	.gr-band--n,
	.gr-band--s {
		left: 50%;
		width: var(--gr-band);
		height: 50%;
		margin-left: calc(var(--gr-band) / -2);
	}
	.gr-band--n {
		top: 0;
		transform-origin: 50% 0;
	}
	.gr-band--s {
		top: 50%;
		transform-origin: 50% 100%;
	}
	.gr-band--w,
	.gr-band--e {
		top: 50%;
		width: 50%;
		height: var(--gr-band);
		margin-top: calc(var(--gr-band) / -2);
		background:
			linear-gradient(
				180deg,
				transparent 36%,
				rgb(255 255 255 / 0.5) 45%,
				rgb(255 255 255 / 0.08) 52%,
				transparent 60%
			),
			linear-gradient(
				180deg,
				var(--gr-ribbon-lo),
				var(--gr-ribbon) 22%,
				var(--gr-ribbon-hi) 46%,
				var(--gr-ribbon) 70%,
				var(--gr-ribbon-lo)
			);
	}
	.gr-band--w {
		left: 0;
		transform-origin: 0 50%;
	}
	.gr-band--e {
		left: 50%;
		transform-origin: 100% 50%;
	}

	/* ---- lid ---------------------------------------------------------------------------- */

	.gr-lid-hint {
		/* the lid sits over the top of the walls, overlapping them by most of its height */
		top: calc(50% - var(--gr-h) / 2 + var(--gr-lh) * 0.32);
	}

	.gr-lid-top {
		width: var(--gr-lw);
		height: var(--gr-ld);
		margin-left: calc(var(--gr-lw) / -2);
		margin-top: calc(var(--gr-ld) / -2);
		transform: rotateX(90deg) translateZ(calc(var(--gr-lh) / 2));
		background:
			radial-gradient(130% 100% at 15% 10%, rgb(255 255 255 / 0.16), transparent 60%),
			linear-gradient(135deg, var(--gr-paper-top), color-mix(in oklab, var(--gr-color) 86%, white));
		/* a soft highlight along the rim */
		box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.14);
	}
	.gr-lid-under {
		width: var(--gr-lw);
		height: var(--gr-ld);
		margin-left: calc(var(--gr-lw) / -2);
		margin-top: calc(var(--gr-ld) / -2);
		transform: rotateX(-90deg) translateZ(calc(var(--gr-lh) / -2));
		background: var(--gr-paper-deep);
	}

	.gr-lid-side {
		width: var(--gr-lw);
		height: var(--gr-lh);
		margin-left: calc(var(--gr-lw) / -2);
		margin-top: calc(var(--gr-lh) / -2);
	}
	.gr-lid-side--front {
		transform: translateZ(calc(var(--gr-ld) / 2));
	}
	.gr-lid-side--back {
		transform: rotateY(180deg) translateZ(calc(var(--gr-ld) / 2));
	}
	.gr-lid-side--right,
	.gr-lid-side--left {
		width: var(--gr-ld);
		margin-left: calc(var(--gr-ld) / -2);
	}
	.gr-lid-side--right {
		transform: rotateY(90deg) translateZ(calc(var(--gr-lw) / 2));
	}
	.gr-lid-side--left {
		transform: rotateY(-90deg) translateZ(calc(var(--gr-lw) / 2));
	}
	/* the lip of the lid catches the light along its top edge and shades its own underside */
	.gr-lid-side.gr-face--out {
		background: linear-gradient(180deg, var(--gr-paper-hi), var(--gr-color));
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.35),
			inset 0 -1px 0 rgb(0 0 0 / 0.3);
	}

	/* ---- bow (flat layer over the lid) ------------------------------------------------- */

	.gr-bow {
		position: absolute;
		left: calc(50% + var(--gr-s) * var(--gr-top-x));
		bottom: calc(var(--gr-s) * (var(--gr-top-y) - 0.08));
		width: calc(var(--gr-s) * 0.56);
		height: calc(var(--gr-s) * 0.32);
		margin-left: calc(var(--gr-s) * -0.28);
		transform-origin: 50% 75%;
		pointer-events: none;
	}

	.gr-bow-hint > span {
		position: absolute;
		display: block;
	}

	/* the bow's soft shadow on the lid */
	.gr-bow-shadow {
		left: 8%;
		right: 8%;
		bottom: 4%;
		height: 34%;
		border-radius: 50%;
		background: radial-gradient(closest-side, rgb(0 0 0 / 0.35), transparent);
	}

	/* Each loop: a bright ridge along its top, darkening into the fold at the knot. */
	.gr-loop {
		top: 4%;
		width: 48%;
		height: 64%;
		border-radius: 58% 42% 48% 52% / 62% 58% 42% 38%;
		box-shadow:
			inset 0 calc(var(--gr-s) * 0.012) calc(var(--gr-s) * 0.006) rgb(255 255 255 / 0.45),
			inset 0 calc(var(--gr-s) * -0.03) calc(var(--gr-s) * 0.04) rgb(0 0 0 / 0.25),
			0 calc(var(--gr-s) * 0.008) calc(var(--gr-s) * 0.02) rgb(0 0 0 / 0.3);
	}
	.gr-loop--l {
		left: 3%;
		transform-origin: 96% 70%;
		transform: rotate(-14deg);
		background:
			/* the fold: the loop turns under itself where it meets the knot */
			radial-gradient(70% 55% at 100% 62%, var(--gr-ribbon-fold), transparent 70%),
			/* the ridge: a bright line along the top of the loop */
			radial-gradient(80% 40% at 42% 18%, rgb(255 255 255 / 0.45), transparent 70%),
			linear-gradient(165deg, var(--gr-ribbon-hi), var(--gr-ribbon) 40%, var(--gr-ribbon-lo) 90%);
	}
	.gr-loop--r {
		right: 3%;
		border-radius: 42% 58% 52% 48% / 58% 62% 38% 42%;
		transform-origin: 4% 70%;
		transform: rotate(14deg);
		/* the light comes from the left, so this loop sits a step darker */
		background:
			radial-gradient(70% 55% at 0% 62%, var(--gr-ribbon-fold), transparent 70%),
			radial-gradient(80% 40% at 58% 18%, rgb(255 255 255 / 0.3), transparent 70%),
			linear-gradient(
				195deg,
				var(--gr-ribbon),
				color-mix(in oklab, var(--gr-ribbon) 84%, black) 40%,
				var(--gr-ribbon-lo) 90%
			);
	}

	.gr-knot {
		left: 50%;
		top: 30%;
		width: 19%;
		height: 42%;
		margin-left: -9.5%;
		border-radius: 34%;
		background: linear-gradient(
			95deg,
			var(--gr-ribbon-lo),
			var(--gr-ribbon-hi) 38%,
			var(--gr-ribbon) 62%,
			var(--gr-ribbon-lo)
		);
		box-shadow:
			0 calc(var(--gr-s) * 0.006) calc(var(--gr-s) * 0.015) rgb(0 0 0 / 0.35),
			inset 0 calc(var(--gr-s) * 0.008) calc(var(--gr-s) * 0.004) rgb(255 255 255 / 0.35);
	}

	.gr-tail {
		top: 56%;
		width: 13%;
		height: 52%;
		/* a notched end */
		clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%);
		transform-origin: 50% 0;
	}
	.gr-tail--l {
		left: 38%;
		transform: rotate(28deg);
		background: linear-gradient(
			90deg,
			var(--gr-ribbon-lo),
			var(--gr-ribbon-hi) 45%,
			var(--gr-ribbon-lo)
		);
	}
	.gr-tail--r {
		left: 49%;
		transform: rotate(-24deg);
		background: linear-gradient(
			90deg,
			var(--gr-ribbon-lo),
			var(--gr-ribbon) 45%,
			var(--gr-ribbon-fold)
		);
	}

	/* ---- light (flat layers at the mouth of the box) ----------------------------------- */

	.gr-burst {
		position: absolute;
		left: 50%;
		bottom: calc(var(--gr-s) * var(--gr-mouth-y));
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 2;
	}

	.gr-burst > span {
		position: absolute;
		display: block;
		opacity: 0;
	}

	/* a brief sliver of light at the seam the moment the lid cracks open */
	.gr-flash {
		left: calc(var(--gr-s) * -0.55);
		top: calc(var(--gr-s) * -0.06);
		width: calc(var(--gr-s) * 1.1);
		height: calc(var(--gr-s) * 0.12);
		border-radius: 50%;
		/* light leaking out of the gap as the lid separates */
		background: radial-gradient(
			closest-side,
			var(--gr-glow-hot),
			var(--gr-glow-soft) 55%,
			transparent
		);
		filter: blur(calc(var(--gr-s) * 0.015));
	}

	/* a column of light rising out of the box */
	.gr-column {
		left: calc(var(--gr-s) * -0.34);
		bottom: 0;
		width: calc(var(--gr-s) * 0.68);
		height: calc(var(--gr-s) * 1.1);
		border-radius: 50% 50% 40% 40%;
		background: linear-gradient(0deg, var(--gr-glow-soft), var(--gr-glow-faint) 55%, transparent);
		filter: blur(calc(var(--gr-s) * 0.05));
	}

	/* the wide, soft bloom around everything */
	.gr-bloom {
		left: calc(var(--gr-s) * -0.85);
		bottom: calc(var(--gr-s) * -0.45);
		width: calc(var(--gr-s) * 1.7);
		height: calc(var(--gr-s) * 1.5);
		border-radius: 50%;
		background: radial-gradient(
			closest-side,
			var(--gr-glow-soft),
			var(--gr-glow-faint) 50%,
			transparent
		);
	}

	/* a handful of specks riding the light up */
	.gr-burst > .gr-motes {
		left: 0;
		bottom: 0;
		opacity: 1;
	}
	.gr-mote {
		position: absolute;
		display: block;
		left: calc(var(--gr-s) * var(--gr-mx));
		bottom: 0;
		width: calc(var(--gr-s) * var(--gr-mr));
		height: calc(var(--gr-s) * var(--gr-mr));
		margin-left: calc(var(--gr-s) * var(--gr-mr) / -2);
		border-radius: 50%;
		background: radial-gradient(
			closest-side,
			white,
			var(--gr-glow-hot) 35%,
			var(--gr-glow-soft) 65%,
			transparent
		);
		opacity: 0;
	}
	.gr-mote:nth-child(1) {
		--gr-mx: -0.22;
		--gr-mr: 0.07;
		--gr-md: 0;
		--gr-my: 0.95;
		--gr-mdx: -0.08;
		--gr-mo: 0.9;
	}
	.gr-mote:nth-child(2) {
		--gr-mx: 0.12;
		--gr-mr: 0.045;
		--gr-md: 0.08;
		--gr-my: 1.2;
		--gr-mdx: 0.1;
		--gr-mo: 0.75;
	}
	.gr-mote:nth-child(3) {
		--gr-mx: -0.04;
		--gr-mr: 0.085;
		--gr-md: 0.15;
		--gr-my: 0.8;
		--gr-mdx: 0.03;
		--gr-mo: 1;
	}
	.gr-mote:nth-child(4) {
		--gr-mx: 0.26;
		--gr-mr: 0.055;
		--gr-md: 0.2;
		--gr-my: 1.05;
		--gr-mdx: 0.12;
		--gr-mo: 0.6;
	}
	.gr-mote:nth-child(5) {
		--gr-mx: -0.3;
		--gr-mr: 0.035;
		--gr-md: 0.27;
		--gr-my: 1.3;
		--gr-mdx: -0.14;
		--gr-mo: 0.55;
	}
	.gr-mote:nth-child(6) {
		--gr-mx: 0.06;
		--gr-mr: 0.04;
		--gr-md: 0.34;
		--gr-my: 1.4;
		--gr-mdx: -0.05;
		--gr-mo: 0.85;
	}
	.gr-mote:nth-child(7) {
		--gr-mx: -0.14;
		--gr-mr: 0.042;
		--gr-md: 0.42;
		--gr-my: 1.1;
		--gr-mdx: -0.02;
		--gr-mo: 0.7;
	}
	.gr-mote:nth-child(8) {
		--gr-mx: 0.2;
		--gr-mr: 0.06;
		--gr-md: 0.5;
		--gr-my: 0.9;
		--gr-mdx: 0.06;
		--gr-mo: 0.8;
	}

	/* ---- content ------------------------------------------------------------------------ */

	/* A line at the mouth of the open box: below it, the content is hidden, so
	   it seems to rise from inside. clip-path does not change layout. */
	.gr-emerge {
		position: absolute;
		left: 50%;
		bottom: calc(var(--gr-s) * var(--gr-mouth-open-y));
		width: 0;
		height: 0;
		z-index: 3;
		clip-path: inset(-100vh -100vw 0 -100vw);
	}

	.gr-content {
		position: absolute;
		left: 0;
		/* settles with a small gap above the back of the rim */
		bottom: calc(var(--gr-s) * (var(--gr-rim-open-y) - var(--gr-mouth-open-y) + 0.08));
		opacity: 0;
		transform: translateX(-50%)
			translateY(calc(100% + var(--gr-s) * (var(--gr-rim-open-y) - var(--gr-mouth-open-y) + 0.1)))
			scale(0.82);
		transform-origin: 50% 100%;
		pointer-events: none;
	}

	/* ---- open state ------------------------------------------------------------------- */

	.ft-gift-reveal[data-open] .gr-content {
		opacity: 1;
		transform: translateX(-50%);
		pointer-events: auto;
	}
	.ft-gift-reveal[data-open] .gr-spill {
		opacity: 0.7;
	}
	.ft-gift-reveal[data-open] .gr-groundglow {
		opacity: 0.8;
	}
	.ft-gift-reveal[data-open] .gr-column {
		opacity: 0.55;
	}
	.ft-gift-reveal[data-open] .gr-bloom {
		opacity: 0.6;
	}
	.ft-gift-reveal[data-open] .gr-inlight {
		opacity: 1;
	}
	.ft-gift-reveal[data-open] .gr-box {
		opacity: 1;
	}
	.ft-gift-reveal[data-open] .gr-shadow {
		opacity: 0.7;
	}
	.ft-gift-reveal[data-open]:not([data-motion="reduced"]) .gr-burst {
		transform: translateY(calc(var(--gr-s) * (var(--gr-mouth-y) - var(--gr-mouth-open-y))));
	}
	.ft-gift-reveal[data-open]:not([data-motion="reduced"]) .gr-sinker {
		transform: translateY(calc(var(--gr-s) * 0.1)) scale(0.86);
	}
	/* the ribbon peels away: the arms on the lid pull out from under the knot,
	   then the bands down the sides drop off */
	.ft-gift-reveal[data-open]:not([data-motion="reduced"]) .gr-band--n,
	.ft-gift-reveal[data-open]:not([data-motion="reduced"]) .gr-band--s {
		transform: scaleY(0);
	}
	.ft-gift-reveal[data-open]:not([data-motion="reduced"]) .gr-band--w,
	.ft-gift-reveal[data-open]:not([data-motion="reduced"]) .gr-band--e {
		transform: scaleX(0);
	}
	.ft-gift-reveal[data-open]:not([data-motion="reduced"]) .gr-band--v {
		transform: translateY(105%);
	}
	.ft-gift-reveal[data-open]:not([data-motion="reduced"]) .gr-bow {
		transform: translateY(calc(var(--gr-s) * -0.1)) scale(0.8);
		opacity: 0;
	}
	.ft-gift-reveal[data-open]:not([data-motion="reduced"]) .gr-loop--l {
		transform: rotate(-58deg) scale(0.75, 0.6);
	}
	.ft-gift-reveal[data-open]:not([data-motion="reduced"]) .gr-loop--r {
		transform: rotate(58deg) scale(0.75, 0.6);
	}
	.ft-gift-reveal[data-open]:not([data-motion="reduced"]) .gr-tail--l {
		transform: rotate(6deg) scaleY(1.25);
	}
	.ft-gift-reveal[data-open]:not([data-motion="reduced"]) .gr-tail--r {
		transform: rotate(-4deg) scaleY(1.25);
	}
	.ft-gift-reveal[data-open]:not([data-motion="reduced"]) .gr-knot {
		transform: scale(0.6);
	}
	/* the lid comes straight up and tips back... */
	.ft-gift-reveal[data-open]:not([data-motion="reduced"]) .gr-lid-lift {
		transform: translateY(calc(var(--gr-s) * -0.32)) rotateX(22deg);
	}
	/* ...then sails off up and to the right along an arc, fading as it goes */
	.ft-gift-reveal[data-open]:not([data-motion="reduced"]) .gr-lid {
		transform: translate3d(
				calc(var(--gr-s) * 0.85),
				calc(var(--gr-s) * -0.55),
				calc(var(--gr-s) * -0.9)
			)
			rotateX(40deg) rotateZ(-16deg) scale(0.9);
	}
	.ft-gift-reveal[data-open]:not([data-motion="reduced"]) .gr-lid > .gr-face {
		opacity: 0;
	}

	/* ---- motion ------------------------------------------------------------------------- */

	/* Every transition below reads its timing from the root (gift-reveal-core).
	   Resting rules carry the closing timeline; [data-open] rules the opening one. */

	.gr-content {
		transition:
			opacity var(--gr-c-reveal-dur) var(--ft-ease-in, cubic-bezier(0.7, 0, 0.84, 0))
				var(--gr-c-reveal-delay),
			transform var(--gr-c-reveal-dur) var(--ft-ease-in, cubic-bezier(0.7, 0, 0.84, 0))
				var(--gr-c-reveal-delay);
	}
	.gr-burst {
		transition: transform var(--gr-c-reveal-dur) var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1))
			var(--gr-c-reveal-delay);
	}
	.gr-spill,
	.gr-groundglow,
	.gr-column,
	.gr-bloom,
	.gr-inlight,
	.gr-box,
	.gr-shadow {
		transition: opacity var(--gr-c-burst-dur) var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1))
			var(--gr-c-burst-delay);
	}
	.gr-sinker {
		transition: transform var(--gr-c-lid-dur) var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1))
			var(--gr-c-reveal-delay);
	}
	/* closing ties the ribbon back on: sides first, then the arms, then the bow */
	.gr-band--v {
		transition: transform calc(var(--gr-c-untie-dur) * 0.5)
			var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1)) var(--gr-c-untie-delay);
	}
	.gr-band--n,
	.gr-band--s,
	.gr-band--w,
	.gr-band--e {
		transition: transform calc(var(--gr-c-untie-dur) * 0.5)
			var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1))
			calc(var(--gr-c-untie-delay) + var(--gr-c-untie-dur) * 0.25);
	}
	.gr-bow,
	.gr-loop,
	.gr-tail,
	.gr-knot {
		transition:
			transform calc(var(--gr-c-untie-dur) * 0.5) var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1))
				calc(var(--gr-c-untie-delay) + var(--gr-c-untie-dur) * 0.5),
			opacity calc(var(--gr-c-untie-dur) * 0.5) var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1))
				calc(var(--gr-c-untie-delay) + var(--gr-c-untie-dur) * 0.5);
	}
	.gr-lid-lift,
	.gr-lid {
		transition: transform var(--gr-c-lid-dur) var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1))
			var(--gr-c-lid-delay);
	}
	.gr-lid > .gr-face {
		transition: opacity calc(var(--gr-c-lid-dur) * 0.5)
			var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1)) var(--gr-c-lid-delay);
	}

	.ft-gift-reveal[data-open] .gr-content {
		transition:
			opacity calc(var(--gr-o-reveal-dur) * 0.3) var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1))
				var(--gr-o-reveal-delay),
			transform var(--gr-o-reveal-dur) var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1))
				var(--gr-o-reveal-delay);
	}
	.ft-gift-reveal[data-open] .gr-burst {
		transition: transform var(--gr-o-reveal-dur) var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1))
			var(--gr-o-reveal-delay);
	}
	.ft-gift-reveal[data-open] .gr-spill,
	.ft-gift-reveal[data-open] .gr-groundglow,
	.ft-gift-reveal[data-open] .gr-column,
	.ft-gift-reveal[data-open] .gr-bloom,
	.ft-gift-reveal[data-open] .gr-inlight {
		transition: opacity calc(var(--gr-o-burst-dur) * 0.6)
			var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1)) var(--gr-o-burst-delay);
	}
	.ft-gift-reveal[data-open] .gr-box,
	.ft-gift-reveal[data-open] .gr-shadow {
		transition: opacity var(--gr-o-reveal-dur) var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1))
			var(--gr-o-reveal-delay);
	}
	.ft-gift-reveal[data-open] .gr-sinker {
		transition: transform var(--gr-o-reveal-dur) var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1))
			var(--gr-o-reveal-delay);
	}
	/* opening: the bow gives first, the arms pull out, the sides drop */
	.ft-gift-reveal[data-open] .gr-bow,
	.ft-gift-reveal[data-open] .gr-loop,
	.ft-gift-reveal[data-open] .gr-tail,
	.ft-gift-reveal[data-open] .gr-knot {
		transition:
			transform calc(var(--gr-o-untie-dur) * 0.45) var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1))
				var(--gr-o-untie-delay),
			opacity calc(var(--gr-o-untie-dur) * 0.45) var(--ft-ease-in, cubic-bezier(0.7, 0, 0.84, 0))
				var(--gr-o-untie-delay);
	}
	.ft-gift-reveal[data-open] .gr-band--n,
	.ft-gift-reveal[data-open] .gr-band--s,
	.ft-gift-reveal[data-open] .gr-band--w,
	.ft-gift-reveal[data-open] .gr-band--e {
		transition: transform calc(var(--gr-o-untie-dur) * 0.45)
			var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1))
			calc(var(--gr-o-untie-delay) + var(--gr-o-untie-dur) * 0.15);
	}
	.ft-gift-reveal[data-open] .gr-band--v {
		transition: transform calc(var(--gr-o-untie-dur) * 0.55)
			var(--ft-ease-in, cubic-bezier(0.7, 0, 0.84, 0))
			calc(var(--gr-o-untie-delay) + var(--gr-o-untie-dur) * 0.4);
	}
	/* the lid comes straight up and tips back... */
	.ft-gift-reveal[data-open] .gr-lid-lift {
		transition: transform calc(var(--gr-o-lid-dur) * 0.45)
			var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1)) var(--gr-o-lid-delay);
	}
	/* ...then sails off along an arc and fades out over the second half */
	.ft-gift-reveal[data-open] .gr-lid {
		transition: transform calc(var(--gr-o-lid-dur) * 0.8)
			var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1))
			calc(var(--gr-o-lid-delay) + var(--gr-o-lid-dur) * 0.2);
	}
	.ft-gift-reveal[data-open] .gr-lid > .gr-face {
		transition: opacity calc(var(--gr-o-lid-dur) * 0.55)
			var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1))
			calc(var(--gr-o-lid-delay) + var(--gr-o-lid-dur) * 0.45);
	}

	/* One-shot keyframes: only after a real change, never on mount. */
	.ft-gift-reveal[data-animate][data-open]:not([data-motion="reduced"]) .gr-wiggle {
		animation: gr-anticipate var(--gr-o-anticipate-dur)
			var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1)) var(--gr-o-anticipate-delay) both;
	}
	.ft-gift-reveal[data-animate][data-open]:not([data-motion="reduced"]) .gr-bow-wiggle {
		animation: gr-anticipate-flat var(--gr-o-anticipate-dur)
			var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1)) var(--gr-o-anticipate-delay) both;
	}
	.ft-gift-reveal[data-animate][data-open]:not([data-motion="reduced"]) .gr-flash {
		animation: gr-flash calc(var(--gr-o-lid-dur) * 0.35)
			var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1))
			calc(var(--gr-o-lid-delay) + var(--gr-o-lid-dur) * 0.08) both;
	}
	.ft-gift-reveal[data-animate][data-open]:not([data-motion="reduced"]) .gr-bloom {
		animation: gr-flare var(--gr-o-burst-dur) var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1))
			var(--gr-o-burst-delay) both;
	}
	.ft-gift-reveal[data-animate][data-open]:not([data-motion="reduced"]) .gr-mote {
		animation: gr-rise calc(var(--gr-o-burst-dur) * 0.9)
			var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1))
			calc(var(--gr-o-burst-delay) + var(--gr-o-burst-dur) * var(--gr-md)) both;
	}

	/* Idle hint while closed: the lid gives a small hop and a sheen crosses the paper. */
	.ft-gift-reveal:not([data-open], [data-motion="reduced"]) .gr-button:hover .gr-lid-hint,
	.ft-gift-reveal:not([data-open], [data-motion="reduced"]) .gr-button:focus-visible .gr-lid-hint,
	.ft-gift-reveal:not([data-open], [data-motion="reduced"]) .gr-button:hover .gr-bow-hint,
	.ft-gift-reveal:not([data-open], [data-motion="reduced"]) .gr-button:focus-visible .gr-bow-hint {
		animation: gr-hint var(--ft-duration-entrance, 600ms)
			var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1)) both;
	}
	.ft-gift-reveal:not([data-open], [data-motion="reduced"]) .gr-button:hover .gr-sheen,
	.ft-gift-reveal:not([data-open], [data-motion="reduced"]) .gr-button:focus-visible .gr-sheen {
		animation: gr-sweep var(--ft-duration-entrance, 600ms)
			var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1)) both;
	}

	/* the flat bow follows the box's squash and hop through its own wrappers */
	.gr-bow-wiggle,
	.gr-bow-hint {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.gr-bow-wiggle {
		/* pivots at the base of the box, like the box itself */
		transform-origin: 50% calc(100% - var(--gr-s) * var(--gr-base-y));
	}

	@keyframes gr-anticipate {
		0% {
			transform: none;
		}
		25% {
			transform: scale(1.05, 0.9);
		}
		45% {
			transform: scale(0.98, 1.04) rotateZ(-3deg);
		}
		62% {
			transform: rotateZ(2.5deg);
		}
		80% {
			transform: rotateZ(-1.2deg);
		}
		100% {
			transform: none;
		}
	}

	/* the same beat for the flat bow: squash reads as a drop, sway as a sway */
	@keyframes gr-anticipate-flat {
		0% {
			transform: none;
		}
		25% {
			transform: translateY(calc(var(--gr-s) * 0.07)) scale(1.04, 0.96);
		}
		45% {
			transform: translateY(calc(var(--gr-s) * -0.03)) rotate(-3deg);
		}
		62% {
			transform: rotate(2.5deg);
		}
		80% {
			transform: rotate(-1.2deg);
		}
		100% {
			transform: none;
		}
	}

	@keyframes gr-flash {
		0% {
			opacity: 0;
			transform: scale(0.96);
		}
		30% {
			opacity: 0.9;
		}
		100% {
			opacity: 0;
			transform: scale(1.04);
		}
	}

	@keyframes gr-flare {
		0% {
			opacity: 0;
			transform: scale(0.6);
		}
		30% {
			opacity: 1;
			transform: scale(1.12);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes gr-rise {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.5);
		}
		18% {
			opacity: var(--gr-mo);
		}
		70% {
			opacity: calc(var(--gr-mo) * 0.7);
		}
		100% {
			opacity: 0;
			transform: translate(calc(var(--gr-s) * var(--gr-mdx)), calc(var(--gr-s) * var(--gr-my) * -1))
				scale(1);
		}
	}

	@keyframes gr-hint {
		0%,
		100% {
			transform: none;
		}
		30% {
			transform: translateY(calc(var(--gr-s) * -0.05)) rotateZ(-1.5deg);
		}
		55% {
			transform: none;
		}
		72% {
			transform: translateY(calc(var(--gr-s) * -0.015));
		}
	}

	@keyframes gr-sweep {
		from {
			background-position: 0% 0;
		}
		to {
			background-position: 100% 0;
		}
	}

	/* ---- reduced motion: nothing travels, the box and the content cross-fade ---------------- */

	/* The travel rules and the one-shot keyframes above already skip this mode; what is
	   left is opacity. */
	.ft-gift-reveal[data-motion="reduced"] .gr-content {
		transform: translateX(-50%);
	}
	.ft-gift-reveal[data-motion="reduced"][data-open] .gr-box,
	.ft-gift-reveal[data-motion="reduced"][data-open] .gr-shadow,
	.ft-gift-reveal[data-motion="reduced"][data-open] .gr-bow {
		opacity: 0;
	}
</style>
