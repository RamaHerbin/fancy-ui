<script lang="ts">
	import Globe from "@lucide/svelte/icons/globe";
	import Orbit from "@lucide/svelte/icons/orbit";
	import Sparkle from "@lucide/svelte/icons/sparkle";
	import Waves from "@lucide/svelte/icons/waves";
	import { inView } from "$lib/fancy-ui/_internals/motion/in-view.js";
	import HdrLayer from "./HdrLayer.svelte";
	import { createParticles } from "./particles.js";
	import type { ParticlesHdr } from "./particles-hdr.js";

	let { paused = false, palette = $bindable(0) }: { paused?: boolean; palette?: number } = $props();

	const forms = [
		{ name: "Spark", icon: Sparkle },
		{ name: "Knot", icon: Orbit },
		{ name: "Wave", icon: Waves },
		{ name: "Orb", icon: Globe },
	];
	const palettes = ["Prism", "Lagoon", "Sunset", "Silver"];
	let shape = $state(0);
	let entered = $state(false);
	let visible = $state(false);
	let ready = $state(false);
	let unavailable = $state(false);
	/** The WebGL context is gone; the browser may still give it back. */
	let broken = $state(false);
	let hdr = $state.raw<ParticlesHdr>();
	/** The HDR renderer whose picture is on screen. */
	let shown = $state.raw<ParticlesHdr>();
	const lit = $derived(!!hdr && shown === hdr);
	const width = 1200;
	const height = 800;
	let field: HTMLDivElement;
	let canvas: HTMLCanvasElement | undefined = $state();
	const target = { x: 0, y: 0, strength: 0 };

	function point(event: PointerEvent) {
		const rect = (event.currentTarget as HTMLCanvasElement).getBoundingClientRect();
		target.x = ((event.clientX - rect.left) / rect.width) * 3 - 1.5;
		target.y = 1 - ((event.clientY - rect.top) / rect.height) * 2;
		target.strength = 1;
	}

	function leave() {
		target.strength = 0;
	}

	async function startHdr(surface: HTMLCanvasElement) {
		const { startParticlesHdr } = await import("./particles-hdr.js");
		return startParticlesHdr(surface, width, height);
	}

	// A still of the same shader is already present on the server. Keep it
	// when WebGL is unavailable or decorative motion has been switched off.
	$effect(() => {
		if (!canvas) return;
		const surface = canvas;
		let particles = createParticles(surface);
		if (!particles) {
			unavailable = true;
			return;
		}

		const onLost = (event: Event) => {
			// Without this the context is never restored.
			event.preventDefault();
			broken = true;
		};
		const onRestored = () => {
			particles = createParticles(surface);
			if (particles) broken = false;
			else unavailable = true;
		};
		surface.addEventListener("webglcontextlost", onLost);
		surface.addEventListener("webglcontextrestored", onRestored);
		let frame = 0;
		let last = 0;
		let elapsed = 0;
		let x = 0,
			y = 0,
			strength = 0;
		let start = 0;
		let current = -1;
		const mix = new Float32Array(forms.length);
		const from = new Float32Array(forms.length);

		function draw(now: number) {
			frame = requestAnimationFrame(draw);
			// Limit ambient rendering to 30 fps. Keep the pointer responsive.
			if (
				last &&
				now - last < (strength > 0.01 || target.strength || elapsed - start < 1 ? 15 : 32)
			)
				return;
			const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
			last = now;
			elapsed += dt;
			if (shape !== current) {
				if (current === -1) mix[shape] = 1;
				from.set(mix);
				current = shape;
				start = elapsed;
			}
			const progress = Math.min(1, (elapsed - start) / 0.95);
			const ease = progress * progress * (3 - 2 * progress);
			for (let i = 0; i < mix.length; i++) {
				mix[i] = from[i] * (1 - ease) + (i === current ? ease : 0);
			}
			const follow = 1 - Math.exp(-dt * 12);
			x += (target.x - x) * follow;
			y += (target.y - y) * follow;
			strength += (target.strength - strength) * follow;
			// One clock, one morph and one pointer drive whichever surface is lit.
			if (hdr?.draw(elapsed, mix, x, y, strength, getComputedStyle(field).filter)) {
				shown = hdr;
			} else if (broken) {
				return;
			} else {
				shown = undefined;
				particles?.draw(elapsed, mix, x, y, strength);
			}
			ready = true;
		}
		$effect(() => {
			if (!visible || (broken && !hdr)) return;
			last = 0;
			frame = requestAnimationFrame(draw);
			return () => cancelAnimationFrame(frame);
		});
		return () => {
			surface.removeEventListener("webglcontextlost", onLost);
			surface.removeEventListener("webglcontextrestored", onRestored);
			particles?.destroy();
			ready = broken = false;
			leave();
		};
	});
</script>

<div
	class="playground"
	use:inView={{
		once: false,
		threshold: 0,
		onChange: (inside) => {
			visible = inside;
			if (inside) entered = true;
		},
	}}
>
	<div class="field" bind:this={field} data-decorative aria-hidden="true">
		{#if !ready || (broken && !lit)}
			<img
				src="/landing/{forms[shape].name.toLowerCase()}.webp"
				width="960"
				height="640"
				alt=""
				fetchpriority="high"
			/>
		{/if}
		{#if entered && !paused && !unavailable}
			<canvas
				bind:this={canvas}
				class:unlit={lit}
				{width}
				{height}
				onpointermove={point}
				onpointerdown={point}
				onpointerleave={leave}
				onpointercancel={leave}
			></canvas>
		{/if}
	</div>
	{#if entered && !paused && !unavailable}
		<!-- Beside the field, not in it: the palette filter would clamp it to SDR. -->
		<div class="light" data-decorative aria-hidden="true">
			<HdrLayer start={startHdr} bind:layer={hdr} {lit} />
		</div>
	{/if}
	<div
		class="controls"
		style:--shape={shape}
		class:paused
		role="group"
		aria-label="Particle playground"
	>
		{#each forms as form, i (form.name)}
			<button
				type="button"
				aria-label={form.name}
				aria-pressed={i === shape}
				onclick={() => (shape = i)}
			>
				<form.icon size={17} strokeWidth={1.6} aria-hidden="true" />
				<span class="hint" aria-hidden="true">{form.name}</span>
			</button>
		{/each}
		<span class="divider"></span>
		<button
			type="button"
			aria-label="Change colors"
			onclick={() => (palette = (palette + 1) % palettes.length)}
		>
			<span class="wheel"></span>
			<span class="hint" aria-hidden="true">Change colors</span>
		</button>
		<span class="sr-only" aria-live="polite">{palettes[palette]} palette</span>
	</div>
</div>

<style>
	.playground {
		width: min(100%, 590px);
		justify-self: center;
		position: relative;
		display: grid;
		justify-items: center;
		min-width: 0;
	}

	.field,
	.light {
		--drift: calc(var(--depart, 0) * var(--depart, 0));
		transform: translateY(calc(10% * var(--drift))) rotate(calc(24deg * var(--drift)))
			scale(calc(1 - 0.28 * var(--drift)));
		transform-origin: 50% 70%;
		opacity: calc(1 - 0.9 * var(--drift));
		width: 100%;
		aspect-ratio: 3 / 2;
	}
	.light {
		position: absolute;
		inset: 0 0 auto;
		pointer-events: none;
	}
	.field {
		position: relative;
		mix-blend-mode: screen;
		background:
			radial-gradient(closest-side at 38% 43%, #f551a114, transparent),
			radial-gradient(closest-side at 66% 56%, #3882ff1f, transparent),
			radial-gradient(closest-side, #681bfd17, transparent);
	}

	img,
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		mix-blend-mode: screen;
	}

	/* Still the pointer target while the HDR canvas shows the figure. */
	.unlit {
		opacity: 0;
	}

	.field,
	.wheel {
		filter: var(--palette-filter);
		transition: filter 450ms var(--fx-ease);
	}

	.controls {
		--width: 36px;
		position: relative;
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 4px;
		margin-top: 6px;
		border-radius: 15px;
		background: linear-gradient(172deg, #1a1a1fee, #101014f0);
		box-shadow:
			inset 0 0 0 1px #ffffff20,
			inset 0 2px 2px #ffffff07,
			0 8px 18px #0003;
	}

	button {
		position: relative;
		display: grid;
		width: var(--width);
		height: 34px;
		place-items: center;
		border-radius: 11px;
		cursor: pointer;
		color: var(--fx-ink-2);
		transition:
			color 160ms,
			background 160ms;
	}
	button:hover,
	button[aria-pressed="true"] {
		color: white;
	}
	button:hover {
		background: #ffffff08;
	}
	.controls::before {
		position: absolute;
		content: "";
		width: var(--width);
		inset-block: 4px;
		border-radius: 11px;
		transform: translateX(calc(var(--shape) * (var(--width) + 4px)));
		background: linear-gradient(#393940, #292931);
		box-shadow:
			inset 0 1px #ffffff26,
			0 1px 3px #0006;
	}
	.controls:not(.paused)::before {
		transition: transform 390ms cubic-bezier(0.22, 1.35, 0.38, 1);
	}
	.divider {
		width: 1px;
		height: 18px;
		margin-inline: 3px;
		background: var(--fx-hairline-strong);
	}
	.wheel {
		width: 16px;
		height: 16px;
		border-radius: 50%;
		background:
			radial-gradient(closest-side, #ffffffb3, transparent),
			conic-gradient(#ff89d8, #9771ff, #70b5ff, #60ffd0, #ffe08d, #ff89d8);
		box-shadow: inset 0 0 0 1px #ffffff33;
	}
	.hint {
		position: absolute;
		bottom: calc(100% + 12px);
		pointer-events: none;
		white-space: nowrap;
		font-size: 12px;
		padding: 4px 8px;
		border-radius: 7px;
		box-shadow: inset 0 0 0 1px var(--fx-hairline-strong);
		background: var(--fx-card-raised);
		color: var(--fx-ink);
		opacity: 0;
		transition: opacity 160ms;
	}
	button:is(:hover, :focus-visible) .hint {
		opacity: 1;
		transition-delay: 240ms;
	}

	@media (max-width: 800px) {
		.playground {
			width: min(100%, 440px);
		}
	}
	@media (pointer: coarse) {
		.controls {
			--width: 40px;
		}
		button {
			height: 40px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.field,
		.wheel {
			transition: none;
		}
	}
</style>
