<script lang="ts">
	import { StringLights, type StringLightsPattern } from "$lib/fancy-ui/string-lights";

	const palettes: Record<string, string[]> = {
		"Warm white": ["#ffd59a"],
		"Cool white": ["#e6f0ff"],
		Amber: ["#ffb347", "#ffd59a"],
		Festive: ["#ff5a4f", "#ffc552", "#4fd18b", "#5aa8ff", "#ff9ad5"],
	};

	let count = $state(14);
	let swags = $state(1);
	let sag = $state(40);
	let size = $state(12);
	let glow = $state(0.7);
	let speed = $state(1);
	let pattern = $state<StringLightsPattern>("wave");
	let palette = $state("Warm white");
	let light = $state(false);
</script>

<div class="flex w-full flex-col gap-6">
	<div
		class="rounded-xl px-6 pt-4 pb-10 {light
			? 'bg-stone-100 text-neutral-900'
			: 'bg-neutral-950 text-neutral-200'}"
	>
		<StringLights
			{count}
			{swags}
			{sag}
			{size}
			{glow}
			{speed}
			{pattern}
			colors={palettes[palette]}
		/>
	</div>

	<div class="text-foreground grid gap-4 text-sm sm:grid-cols-2">
		<label class="flex flex-col gap-1">
			<span>Bulbs: {count}</span>
			<input type="range" min="2" max="40" step="1" bind:value={count} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Drapes: {swags}</span>
			<input type="range" min="1" max="4" step="1" bind:value={swags} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Sag: {sag}px</span>
			<input type="range" min="0" max="120" step="2" bind:value={sag} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Bulb size: {size}px</span>
			<input type="range" min="6" max="28" step="1" bind:value={size} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Glow: {glow.toFixed(2)}</span>
			<input type="range" min="0" max="1" step="0.05" bind:value={glow} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Speed: {speed.toFixed(1)}×</span>
			<input type="range" min="0" max="3" step="0.1" bind:value={speed} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Pattern</span>
			<select bind:value={pattern} class="bg-background rounded border px-2 py-1">
				<option value="wave">Wave</option>
				<option value="alternate">Alternate</option>
				<option value="breathe">Breathe</option>
				<option value="twinkle">Twinkle</option>
				<option value="steady">Steady</option>
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Colours</span>
			<select bind:value={palette} class="bg-background rounded border px-2 py-1">
				{#each Object.keys(palettes) as name (name)}
					<option value={name}>{name}</option>
				{/each}
			</select>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={light} />
			<span>Light background</span>
		</label>
	</div>
</div>
