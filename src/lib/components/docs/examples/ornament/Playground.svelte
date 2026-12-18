<script lang="ts">
	import { Ornament } from "$lib/fancy-ui/ornament";

	let color = $state("#9b1c2c");
	let finish = $state<"gloss" | "matte" | "glitter">("gloss");
	let band = $state<"none" | "stripe" | "dots">("stripe");
	let size = $state(120);
	let threadLength = $state(96);
	let swing = $state(0.2);
	let glow = $state(0.5);
	let interactive = $state(true);
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div
		class="flex min-h-80 flex-1 items-start justify-center overflow-hidden rounded-xl border bg-neutral-100 dark:bg-neutral-950"
	>
		<Ornament {color} {finish} {band} {size} {threadLength} {swing} {glow} {interactive} />
	</div>

	<div class="text-foreground flex w-full flex-col gap-4 text-sm md:w-64">
		<label class="flex items-center justify-between gap-2">
			<span>Colour</span>
			<input type="color" bind:value={color} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Finish</span>
			<select bind:value={finish} class="bg-background rounded border px-2 py-1">
				<option value="gloss">Gloss</option>
				<option value="matte">Matte</option>
				<option value="glitter">Glitter</option>
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Band</span>
			<select bind:value={band} class="bg-background rounded border px-2 py-1">
				<option value="none">None</option>
				<option value="stripe">Stripe</option>
				<option value="dots">Dots</option>
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Size: {size}px</span>
			<input type="range" min="48" max="180" step="4" bind:value={size} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Thread: {threadLength}px</span>
			<input type="range" min="0" max="200" step="4" bind:value={threadLength} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Idle sway: {swing.toFixed(2)}</span>
			<input type="range" min="0" max="1" step="0.05" bind:value={swing} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Glow: {glow.toFixed(2)}</span>
			<input type="range" min="0" max="1" step="0.05" bind:value={glow} />
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={interactive} />
			<span>Hover, drag and keys</span>
		</label>
	</div>
</div>
