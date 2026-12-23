<script lang="ts" module>
	import {
		SUN_HDR_RESTART_MS,
		SUN_HDR_RESTARTS,
		sunHdrAvailable,
	} from "$lib/fancy-ui/sun-switch/sun-switch-hdr.js";

	/** What the supervisor needs from a figure's HDR renderer. */
	export interface Light {
		readonly lost: Promise<void>;
		destroy(): void;
	}

	/** HDR display + WebGPU, unless the address says `?hdr=off` (to compare). */
	export function hdrWanted() {
		return sunHdrAvailable() && new URLSearchParams(location.search).get("hdr") !== "off";
	}
</script>

<!--
	The HDR canvas of a particle figure, and its life: absent from the server
	and from SDR displays, started again a few times after a device loss, then
	dropped. The SDR canvas under it never goes away; the parent shows one or
	the other with `lit`.

	Place it outside any element with a CSS filter: filters clamp to SDR.
-->
<script lang="ts" generics="Layer extends Light">
	import { onMount, untrack } from "svelte";

	let {
		start,
		layer = $bindable(),
		lit,
	}: {
		start: (canvas: HTMLCanvasElement) => Promise<Layer | null>;
		/** The running renderer, while there is one. */
		layer?: Layer;
		/** The renderer has drawn: show it. */
		lit: boolean;
	} = $props();

	let wanted = $state(false);
	let run = $state(0);
	let restarts = 0;
	let canvas: HTMLCanvasElement | undefined = $state();

	onMount(() => {
		// The window can move to another display, in either direction.
		const display = window.matchMedia?.("(dynamic-range: high)");
		const update = () => {
			restarts = 0;
			wanted = hdrWanted();
		};
		update();
		display?.addEventListener?.("change", update);
		return () => display?.removeEventListener?.("change", update);
	});

	$effect(() => {
		void run;
		if (!canvas || !wanted) return;
		const surface = canvas;
		let current: Layer | undefined;
		let over = false;
		let timer: ReturnType<typeof setTimeout> | undefined;

		function release() {
			current?.destroy();
			if (current) layer = undefined;
			current = undefined;
		}

		function retry() {
			if (over) return;
			release();
			if (restarts >= SUN_HDR_RESTARTS) {
				wanted = false;
				return;
			}
			restarts++;
			timer = setTimeout(() => run++, SUN_HDR_RESTART_MS * restarts);
		}

		untrack(() => start(surface))
			.catch(() => null)
			.then((ready) => {
				if (over) {
					ready?.destroy();
				} else if (ready) {
					current = ready;
					layer = ready;
					void ready.lost.then(retry);
				} else if (restarts) {
					retry();
				} else {
					wanted = false;
				}
			});

		return () => {
			over = true;
			clearTimeout(timer);
			release();
		};
	});
</script>

{#if wanted}
	<canvas bind:this={canvas} class:lit data-hdr={lit ? "" : undefined} aria-hidden="true"></canvas>
{/if}

<style>
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		/* The SDR canvas underneath keeps the pointer. */
		pointer-events: none;
		opacity: 0;
	}
	.lit {
		opacity: 1;
	}
</style>
