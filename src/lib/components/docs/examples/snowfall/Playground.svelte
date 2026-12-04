<script lang="ts">
	import { Snowfall } from "$lib/fancy-ui/snowfall";

	let density = $state(45);
	let speed = $state(1);
	let wind = $state(0.15);
	let depth = $state(0.8);
	let size = $state(1);
	let glow = $state(0.5);
	let seed = $state(1);
	let paused = $state(false);
</script>

<div class="flex w-full flex-col items-stretch gap-6 md:flex-row md:items-start">
	<div class="relative h-80 flex-1 overflow-hidden rounded-xl bg-slate-950">
		<Snowfall {density} {speed} {wind} {depth} {size} {glow} {seed} {paused} />
	</div>

	<div class="text-foreground flex w-full flex-col gap-4 text-sm md:w-64">
		<label class="flex flex-col gap-1">
			<span>Density: {density}</span>
			<input type="range" min="0" max="200" step="1" bind:value={density} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Speed: {speed.toFixed(1)}</span>
			<input type="range" min="0" max="3" step="0.1" bind:value={speed} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Wind: {wind.toFixed(2)}</span>
			<input type="range" min="-1" max="1" step="0.05" bind:value={wind} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Depth: {depth.toFixed(2)}</span>
			<input type="range" min="0" max="1" step="0.05" bind:value={depth} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Size: {size.toFixed(1)}</span>
			<input type="range" min="0.3" max="2.5" step="0.1" bind:value={size} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Glow: {glow.toFixed(2)}</span>
			<input type="range" min="0" max="1" step="0.05" bind:value={glow} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Seed: {seed}</span>
			<input type="range" min="1" max="20" step="1" bind:value={seed} />
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={paused} />
			<span>Paused</span>
		</label>
	</div>
</div>
