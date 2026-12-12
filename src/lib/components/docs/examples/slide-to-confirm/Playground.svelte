<script lang="ts">
	import { SlideToConfirm } from "$lib/fancy-ui/slide-to-confirm";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];

	let slider: ReturnType<typeof SlideToConfirm> | undefined = $state();
	let glow = $state("violet");
	let threshold = $state(0.9);
	let disabled = $state(false);
	let confirms = $state(0);
	let photo: HTMLImageElement | undefined = $state();
	let overPhoto = $state(false);
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div class="relative flex flex-1 flex-col items-center justify-center gap-3 p-8">
		<img
			bind:this={photo}
			src="/landing/trail/02.webp"
			alt=""
			class="absolute inset-0 h-full w-full rounded-3xl object-cover"
			class:opacity-0={!overPhoto}
		/>
		<SlideToConfirm
			bind:this={slider}
			{glow}
			{threshold}
			{disabled}
			backdrop={overPhoto && photo ? photo : "none"}
			label="Slide to launch"
			armedLabel="Press again to launch"
			confirmLabel="Launched"
			onConfirm={() => confirms++}
		/>
		<p class="text-muted-foreground relative text-xs">Confirmed {confirms} times</p>
	</div>

	<div class="text-foreground flex w-full flex-col gap-4 text-sm md:w-64">
		<label class="flex flex-col gap-1">
			<span>Glow</span>
			<select bind:value={glow} class="border-border bg-background rounded-md border px-2 py-1">
				{#each hues as hue (hue)}
					<option value={hue}>{hue}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Threshold: {threshold.toFixed(2)}</span>
			<input type="range" min="0.5" max="1" step="0.05" bind:value={threshold} />
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={disabled} />
			<span>Disabled</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={overPhoto} />
			<span>Over a photo</span>
		</label>
		<button
			type="button"
			class="border-border hover:bg-muted rounded-md border px-3 py-1.5"
			onclick={() => slider?.reset()}
		>
			Reset
		</button>
	</div>
</div>
