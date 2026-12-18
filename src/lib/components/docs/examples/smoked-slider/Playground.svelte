<script lang="ts">
	import { SmokedSlider } from "$lib/fancy-ui/smoked-slider";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];

	let value = $state(50);
	let step = $state(1);
	let glow = $state("violet");
	let showValue = $state(true);
	let disabled = $state(false);
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div class="flex min-h-48 flex-1 items-center justify-center p-8">
		<SmokedSlider bind:value {step} {glow} {showValue} {disabled} label="Level" class="max-w-sm" />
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
			<span>Step</span>
			<select bind:value={step} class="border-border bg-background rounded-md border px-2 py-1">
				<option value={1}>1</option>
				<option value={5}>5</option>
				<option value={25}>25</option>
			</select>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={showValue} />
			<span>Show value</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={disabled} />
			<span>Disabled</span>
		</label>
		<p class="text-muted-foreground text-xs">Value: {value}</p>
	</div>
</div>
