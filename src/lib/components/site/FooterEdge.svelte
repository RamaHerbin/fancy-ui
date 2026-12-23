<!--
	FooterEdge — the light on the footer's top edge. It rests above the brand
	mark and glides along the line to whatever the pointer or the keyboard is on.
	CSS draws it; on an HDR display a canvas of the same size adds the part above
	white (see `footer-edge-hdr.ts`). One loop moves both, and only while the
	light travels: at rest nothing runs.

	Place it first in a positioned footer whose brand mark is `[data-brand-mark]`.
	The strip lies over that mark; text must sit above the strip.
-->
<script lang="ts">
	import { onMount } from "svelte";
	import { createMotionState } from "$lib/stores/motion.svelte.js";
	import { inView } from "$lib/fancy-ui/_internals/motion/in-view.js";
	import HdrLayer from "../home/HdrLayer.svelte";
	import type { EdgeHdr } from "./footer-edge-hdr.js";

	const motion = createMotionState();
	let edge: HTMLDivElement;
	let near = $state(false);
	let hdr = $state.raw<EdgeHdr>();
	/** The HDR renderer whose picture is on screen. */
	let shown = $state.raw<EdgeHdr>();
	const lit = $derived(!!hdr && shown === hdr);

	let mark = { x: 0, y: 0, r: 0 };
	let x = 0;
	/** Where the light is asked to be; undefined over the mark, its rest. */
	let target: number | undefined;
	let frame = 0;
	let last = 0;

	function draw(now: number) {
		frame = 0;
		const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
		last = now;
		const goal = target ?? mark.x;
		x += (goal - x) * (motion.paused ? 1 : 1 - Math.exp(-dt * 9));
		if (Math.abs(goal - x) < 0.3) x = goal;
		edge.style.setProperty("--x", `${x.toFixed(1)}px`);
		if (hdr) {
			const drawn = hdr.draw({
				width: edge.clientWidth,
				height: edge.clientHeight,
				x,
				mark,
				filter: getComputedStyle(edge).filter,
			});
			shown = drawn ? hdr : undefined;
		}
		if (x !== goal || hdr?.rising) schedule();
		else last = 0;
	}

	function schedule() {
		if (!frame) frame = requestAnimationFrame(draw);
	}

	onMount(() => {
		const footer = edge.parentElement!;
		let measured = false;

		function measure() {
			const box = footer.querySelector("[data-brand-mark]")?.getBoundingClientRect();
			if (!box) return;
			const from = edge.getBoundingClientRect();
			mark = {
				x: box.left - from.left + box.width / 2,
				y: box.top - from.top + box.height / 2,
				r: box.width / 2,
			};
			if (!measured || target === undefined) x = mark.x;
			measured = true;
			schedule();
		}
		function follow(clientX?: number) {
			if (motion.paused || !measured) return;
			target = clientX === undefined ? undefined : clientX - edge.getBoundingClientRect().left;
			schedule();
		}
		const onmove = (event: PointerEvent) => {
			if (event.pointerType === "mouse") follow(event.clientX);
		};
		const onleave = () => follow();
		const onfocus = ({ target: node }: FocusEvent) => {
			if (!(node instanceof Element) || !node.matches(":focus-visible")) return;
			const box = node.getBoundingClientRect();
			follow(box.left + box.width / 2);
		};

		const size = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
		size?.observe(footer);
		measure();
		footer.addEventListener("pointermove", onmove);
		footer.addEventListener("pointerleave", onleave);
		footer.addEventListener("focusin", onfocus);
		footer.addEventListener("focusout", onleave);
		return () => {
			cancelAnimationFrame(frame);
			size?.disconnect();
			footer.removeEventListener("pointermove", onmove);
			footer.removeEventListener("pointerleave", onleave);
			footer.removeEventListener("focusin", onfocus);
			footer.removeEventListener("focusout", onleave);
		};
	});

	// A new renderer has nothing on it yet, and a palette change recolours the
	// CSS light by itself but not the canvas.
	$effect(() => {
		if (!hdr) return;
		schedule();
		const themed = edge.closest("[data-palette]");
		if (!themed || typeof MutationObserver === "undefined") return;
		const palette = new MutationObserver(schedule);
		palette.observe(themed, { attributeFilter: ["data-palette"] });
		return () => palette.disconnect();
	});

	$effect(() => {
		if (!motion.paused) return;
		target = undefined;
		schedule();
	});

	async function startHdr(surface: HTMLCanvasElement) {
		const { startEdgeHdr } = await import("./footer-edge-hdr.js");
		return startEdgeHdr(surface);
	}
</script>

<div
	bind:this={edge}
	class="edge"
	data-decorative
	aria-hidden="true"
	use:inView={{ once: false, threshold: 0, onChange: (inside) => (near = inside) }}
>
	<span></span>
</div>
{#if near && !motion.paused}
	<!-- Beside the CSS light, not in it: the palette filter would clamp it to SDR. -->
	<div class="hdr" data-decorative aria-hidden="true">
		<HdrLayer start={startHdr} bind:layer={hdr} {lit} />
	</div>
{/if}

<style>
	.edge,
	.hdr {
		position: absolute;
		inset: 0 0 auto;
		height: 132px;
		pointer-events: none;
	}
	.hdr {
		z-index: 1;
	}
	.edge {
		overflow: hidden;
		box-shadow: inset 0 1px 0 var(--fx-hairline, rgba(242, 241, 236, 0.1));
		filter: var(--palette-filter);
	}
	span {
		position: absolute;
		top: 0;
		/* Over the brand mark until the first measure. */
		transform: translateX(var(--x, calc(var(--sf-pad, 40px) + 13px)));
	}
	span::before,
	span::after {
		content: "";
		position: absolute;
	}
	span::before {
		left: -230px;
		width: 640px;
		height: 1px;
		background: linear-gradient(
			90deg,
			transparent,
			#ff9bd8b0 24%,
			#fff 36%,
			#b98cff 47%,
			#6fb2ff80 68%,
			transparent
		);
	}
	span::after {
		left: -300px;
		top: -88px;
		width: 600px;
		height: 176px;
		background: radial-gradient(closest-side, #a873ff3d, #7a5cff17 45%, transparent);
	}
</style>
