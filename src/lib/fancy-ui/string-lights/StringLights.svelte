<script lang="ts" module>
	import type { StringLightsPattern } from "./string-lights-core.js";

	export type { StringLightsPattern };

	export interface StringLightsProps {
		/** Number of bulbs on the whole string. */
		count?: number;
		/** Number of drapes across the width. 2 adds one anchor in the middle. */
		swags?: number;
		/** Depth of each drape below its two anchors, in px. */
		sag?: number;
		/** Bulb colours, given out in turn along the string. */
		colors?: string[];
		/** How the bulbs light up over time. */
		pattern?: StringLightsPattern;
		/** Speed multiplier for the pattern. 0 holds every bulb lit. */
		speed?: number;
		/** Diameter of the glass, in px. */
		size?: number;
		/** Strength and reach of the light around each bulb, 0 to 1. */
		glow?: number;
		/** Seed for the twinkle pattern. Same seed, same flicker. */
		seed?: number;
		/** Additional CSS classes */
		class?: string;
	}
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		bulbStyle,
		createStringLights,
		effectivePattern,
		FALLBACK_WIDTH,
		haloStyle,
		STRING_LIGHTS_DEFAULTS,
		stringLightsLayout,
		styleText,
	} from "./string-lights-core.js";

	let {
		count = STRING_LIGHTS_DEFAULTS.count,
		swags = STRING_LIGHTS_DEFAULTS.swags,
		sag = STRING_LIGHTS_DEFAULTS.sag,
		colors = [...STRING_LIGHTS_DEFAULTS.colors],
		pattern = STRING_LIGHTS_DEFAULTS.pattern,
		speed = STRING_LIGHTS_DEFAULTS.speed,
		size = STRING_LIGHTS_DEFAULTS.size,
		glow = STRING_LIGHTS_DEFAULTS.glow,
		seed = STRING_LIGHTS_DEFAULTS.seed,
		class: className = "",
	}: StringLightsProps = $props();

	let root: HTMLDivElement;
	// Measured width; the server and the first paint use FALLBACK_WIDTH. Only
	// the tilt and the spacing change when it arrives: the height does not.
	let width = $state(FALLBACK_WIDTH);

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	const active = $derived(effectivePattern(pattern, speed, reduced.current));
	const layout = $derived(
		stringLightsLayout(width, {
			count,
			swags,
			sag,
			colors,
			pattern: active,
			speed,
			size,
			glow,
			seed,
		})
	);
	const glowC = $derived(Math.max(0, Math.min(1, Number.isFinite(glow) ? glow : 0)));
	const sizeC = $derived(Math.max(2, Number.isFinite(size) ? size : STRING_LIGHTS_DEFAULTS.size));

	// One observer per mount; it only reports the width, so nothing is tracked.
	$effect(() => {
		if (!root) return;
		const instance = untrack(() => createStringLights({ root }, { onResize: (w) => (width = w) }));
		if (!instance) return;
		return () => instance.destroy();
	});
</script>

<div
	bind:this={root}
	class={cn("fancy-string-lights", className)}
	style:height="{layout.height}px"
	style:--sl-size="{sizeC}px"
	style:--sl-glow={glowC}
	data-pattern={active}
	aria-hidden="true"
>
	<svg
		class="fancy-string-lights-wire"
		viewBox="0 0 {layout.width} {layout.height}"
		preserveAspectRatio="none"
	>
		<path d={layout.wire} />
	</svg>
	{#each layout.bulbs as bulb, i (i)}
		<span class="fancy-string-lights-halo" style={styleText(haloStyle(bulb))}></span>
	{/each}
	{#each layout.bulbs as bulb, i (i)}
		<span class="fancy-string-lights-bulb" style={styleText(bulbStyle(bulb))}>
			<span class="fancy-string-lights-glass"><span class="fancy-string-lights-lit"></span></span>
			<span class="fancy-string-lights-socket"></span>
		</span>
	{/each}
</div>

<style>
	.fancy-string-lights {
		--sl-size: 12px;
		--sl-glow: 0.7;
		position: relative;
		width: 100%;
		pointer-events: none;
		user-select: none;
	}

	.fancy-string-lights-wire {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.fancy-string-lights-wire path {
		fill: none;
		stroke: var(--string-lights-wire, color-mix(in oklab, currentColor 42%, transparent));
		stroke-width: 1.25;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}

	/* Light around a bulb. The anchor itself paints nothing and creates no
	   stacking context, so each pseudo-element blends with the page behind it:
	   ::before screens light over the page (adds light on dark, almost nothing on
	   white), ::after multiplies a tint (colours a white page, vanishes on black). Together they read as light on
	   any background without knowing the theme. */
	.fancy-string-lights-halo {
		position: absolute;
		width: 0;
		height: 0;
	}

	.fancy-string-lights-halo::before,
	.fancy-string-lights-halo::after {
		content: "";
		position: absolute;
		--_d: calc(var(--sl-size) * (2.5 + 9 * var(--sl-glow)));
		left: calc(var(--_d) / -2);
		top: calc(var(--_d) / -2);
		width: var(--_d);
		height: var(--_d);
		border-radius: 50%;
	}

	.fancy-string-lights-halo::before {
		background: radial-gradient(
			closest-side,
			color-mix(in oklab, var(--sl-color) calc(var(--sl-glow) * 80%), transparent) 0%,
			color-mix(in oklab, var(--sl-color) calc(var(--sl-glow) * 42%), transparent) 12%,
			color-mix(in oklab, var(--sl-color) calc(var(--sl-glow) * 20%), transparent) 26%,
			color-mix(in oklab, var(--sl-color) calc(var(--sl-glow) * 9%), transparent) 44%,
			color-mix(in oklab, var(--sl-color) calc(var(--sl-glow) * 3.5%), transparent) 66%,
			color-mix(in oklab, var(--sl-color) calc(var(--sl-glow) * 1%), transparent) 84%,
			transparent 100%
		);
		mix-blend-mode: screen;
	}

	.fancy-string-lights-halo::after {
		--_d: calc(var(--sl-size) * (2 + 6 * var(--sl-glow)));
		background: radial-gradient(
			closest-side,
			color-mix(in oklab, var(--sl-color) calc(var(--sl-glow) * 70%), transparent) 0%,
			color-mix(in oklab, var(--sl-color) calc(var(--sl-glow) * 32%), transparent) 30%,
			color-mix(in oklab, var(--sl-color) calc(var(--sl-glow) * 10%), transparent) 62%,
			transparent 100%
		);
		mix-blend-mode: multiply;
	}

	/* The bulb hangs from its socket's top centre, which sits on the wire. */
	.fancy-string-lights-bulb {
		position: absolute;
		width: var(--sl-size);
		height: calc(var(--sl-size) * 1.63);
		margin-left: calc(var(--sl-size) / -2);
		transform: rotate(var(--sl-angle, 0deg));
		transform-origin: 50% 0;
	}

	.fancy-string-lights-socket {
		position: absolute;
		left: 25%;
		top: 0;
		width: 50%;
		height: calc(var(--sl-size) * 0.75);
		border-radius: 1.5px 1.5px 2px 2px;
		background: linear-gradient(
			90deg,
			color-mix(in oklab, currentColor 22%, #0b0b0c),
			color-mix(in oklab, currentColor 48%, #1a1a1c) 40%,
			color-mix(in oklab, currentColor 20%, #0b0b0c)
		);
	}

	/* Unlit glass: a faint tint, a darker rim and a fixed highlight, so a dim
	   bulb still reads as a bulb on any background. */
	.fancy-string-lights-glass {
		position: absolute;
		left: 0;
		top: calc(var(--sl-size) * 0.63);
		width: var(--sl-size);
		height: var(--sl-size);
		border-radius: 50%;
		background: radial-gradient(
			circle at 50% 58%,
			color-mix(in oklab, var(--sl-color) 30%, transparent),
			color-mix(in oklab, var(--sl-color) 16%, transparent) 62%,
			color-mix(in oklab, var(--sl-color) 34%, transparent) 100%
		);
		box-shadow: inset 0 0 0 0.75px color-mix(in oklab, var(--sl-color) 45%, rgb(0 0 0 / 0.35));
	}

	.fancy-string-lights-glass::after {
		content: "";
		position: absolute;
		left: 22%;
		top: 16%;
		width: 30%;
		height: 22%;
		border-radius: 50%;
		background: radial-gradient(closest-side, rgb(255 255 255 / 0.7), transparent);
		transform: rotate(-30deg);
	}

	/* The filament's light: a white-hot centre fading to the bulb colour at the
	   glass, plus a tight bloom just outside it. This is the layer that pulses. */
	.fancy-string-lights-lit {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: radial-gradient(
			circle at 50% 56%,
			#fff 0%,
			color-mix(in oklab, var(--sl-color) 35%, #fff) 26%,
			var(--sl-color) 62%,
			color-mix(in oklab, var(--sl-color) 82%, #000) 100%
		);
		box-shadow: 0 0 calc(var(--sl-size) * 0.45) calc(var(--sl-size) * 0.05)
			color-mix(in oklab, var(--sl-color) 65%, transparent);
	}

	.fancy-string-lights-lit,
	.fancy-string-lights-halo::before,
	.fancy-string-lights-halo::after {
		animation-duration: var(--sl-duration, 0s);
		animation-delay: var(--sl-delay, 0s);
		animation-timing-function: ease-in-out;
		animation-iteration-count: infinite;
	}

	.fancy-string-lights[data-pattern="wave"] .fancy-string-lights-lit,
	.fancy-string-lights[data-pattern="wave"] .fancy-string-lights-halo::before,
	.fancy-string-lights[data-pattern="wave"] .fancy-string-lights-halo::after {
		animation-name: string-lights-wave;
	}

	.fancy-string-lights[data-pattern="alternate"] .fancy-string-lights-lit,
	.fancy-string-lights[data-pattern="alternate"] .fancy-string-lights-halo::before,
	.fancy-string-lights[data-pattern="alternate"] .fancy-string-lights-halo::after {
		animation-name: string-lights-alternate;
	}

	.fancy-string-lights[data-pattern="breathe"] .fancy-string-lights-lit,
	.fancy-string-lights[data-pattern="breathe"] .fancy-string-lights-halo::before,
	.fancy-string-lights[data-pattern="breathe"] .fancy-string-lights-halo::after {
		animation-name: string-lights-breathe;
	}

	.fancy-string-lights[data-pattern="twinkle"] .fancy-string-lights-lit,
	.fancy-string-lights[data-pattern="twinkle"] .fancy-string-lights-halo::before,
	.fancy-string-lights[data-pattern="twinkle"] .fancy-string-lights-halo::after {
		animation-name: string-lights-twinkle;
	}

	/* A pulse of full brightness over a string held at half. */
	@keyframes string-lights-wave {
		0%,
		100% {
			opacity: 1;
		}
		22%,
		78% {
			opacity: 0.38;
		}
	}

	@keyframes string-lights-alternate {
		0%,
		38% {
			opacity: 1;
		}
		50%,
		88% {
			opacity: 0.12;
		}
		100% {
			opacity: 1;
		}
	}

	@keyframes string-lights-breathe {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.3;
		}
	}

	/* Mostly lit, with a quick double flicker once per cycle. */
	@keyframes string-lights-twinkle {
		0%,
		52% {
			opacity: 1;
		}
		56% {
			opacity: 0.15;
		}
		60% {
			opacity: 0.85;
		}
		64% {
			opacity: 0.25;
		}
		74%,
		100% {
			opacity: 1;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.fancy-string-lights .fancy-string-lights-lit,
		.fancy-string-lights .fancy-string-lights-halo::before,
		.fancy-string-lights .fancy-string-lights-halo::after {
			animation: none;
		}
	}
</style>
