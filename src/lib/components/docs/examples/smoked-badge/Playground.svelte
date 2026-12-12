<script lang="ts">
	import { SmokedBadge, type SmokedBadgeSize } from "$lib/fancy-ui/smoked-badge";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];
	const sizes: SmokedBadgeSize[] = ["sm", "md"];

	let label = $state("Preview");
	let size = $state<SmokedBadgeSize>("md");
	let glow = $state("violet");
	let flow = $state(true);
	let speed = $state(1);
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div class="flex min-h-48 flex-1 items-center justify-center p-8">
		<SmokedBadge {size} {glow} {flow} {speed}>{label}</SmokedBadge>
	</div>

	<div class="text-foreground flex w-full flex-col gap-4 text-sm md:w-64">
		<label class="flex flex-col gap-1">
			<span>Label</span>
			<input bind:value={label} class="border-border bg-background rounded-md border px-2 py-1" />
		</label>
		<label class="flex flex-col gap-1">
			<span>Size</span>
			<select bind:value={size} class="border-border bg-background rounded-md border px-2 py-1">
				{#each sizes as s (s)}
					<option value={s}>{s}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Glow</span>
			<select bind:value={glow} class="border-border bg-background rounded-md border px-2 py-1">
				{#each hues as hue (hue)}
					<option value={hue}>{hue}</option>
				{/each}
			</select>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={flow} />
			<span>Flow</span>
		</label>
		<label class="flex flex-col gap-1">
			<span>Speed: {speed.toFixed(1)}</span>
			<input type="range" min="0.2" max="3" step="0.1" bind:value={speed} />
		</label>
	</div>
</div>
