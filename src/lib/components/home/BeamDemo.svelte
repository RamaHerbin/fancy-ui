<script lang="ts">
	import Box from "@lucide/svelte/icons/box";
	import Layers from "@lucide/svelte/icons/layers";
	import CodeXml from "@lucide/svelte/icons/code-xml";
	import PenTool from "@lucide/svelte/icons/pen-tool";
	import Logo from "$lib/components/Logo.svelte";
	import { AnimatedBeam } from "$lib/fancy-ui/animated-beam/index.js";

	let container = $state<HTMLDivElement>();
	let center = $state<HTMLDivElement>();
	let nodes = $state<HTMLDivElement[]>([]);
	const ends = [PenTool, CodeXml, Layers, Box];
</script>

<div class="network" bind:this={container} data-decorative aria-hidden="true">
	{#each ends as Icon, i (Icon)}
		<div class="node" bind:this={nodes[i]}>
			<Icon size={18} strokeWidth={1.6} />
		</div>
		{#if container && center && nodes[i]}
			<AnimatedBeam
				containerRef={container}
				fromRef={nodes[i]}
				toRef={center}
				reverse={i % 2 === 1}
				curvature={i < 2 ? 6 : -6}
				duration={2.8}
				delay={-i * 0.7}
				pathWidth={1.6}
				tail={0.7}
				gradientStartColor={i % 2 ? "#87dfff" : "#c89aff"}
				gradientStopColor="#8453ff"
				glow={0.95}
			/>
		{/if}
	{/each}
	<div class="node center" bind:this={center}><Logo size={36} /></div>
</div>

<style>
	.network {
		position: relative;
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		justify-content: space-between;
		align-content: space-between;
		width: 100%;
		height: 100%;
		padding: 10% 16%;
	}
	.node {
		position: relative;
		z-index: 1;
		width: 38px;
		height: 38px;
		border-radius: 12px;
		display: grid;
		place-items: center;
		background: linear-gradient(#24242d, #141419);
		color: #dbdbea;
		box-shadow:
			inset 0 0 0 1px #ffffff20,
			inset 0 2px 3px #ffffff0f,
			0 2px 8px #0005;
	}
	.node:nth-of-type(even) {
		justify-self: end;
	}
	.center {
		position: absolute;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		width: 56px;
		height: 56px;
		border-radius: 18px;
		background: linear-gradient(140deg, #393245, #15141c 74%);
		box-shadow:
			inset 0 0 0 1px #d9c7ff4a,
			inset 0 2px 3px #ffffff15,
			0 0 30px #a273ff29;
	}
</style>
