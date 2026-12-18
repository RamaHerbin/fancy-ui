<script lang="ts">
	import { SmokedButton, type SmokedButtonSize } from "$lib/fancy-ui/smoked-button";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];
	const sizes: SmokedButtonSize[] = ["sm", "md", "lg"];

	let label = $state("Continue");
	let size = $state<SmokedButtonSize>("md");
	let glow = $state("violet");
	let pull = $state(true);
	let loading = $state(false);
	let disabled = $state(false);
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div class="flex min-h-48 flex-1 items-center justify-center p-8">
		<SmokedButton {size} {glow} {pull} {loading} {disabled}>{label}</SmokedButton>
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
			<input type="checkbox" bind:checked={pull} />
			<span>Pull toward the pointer</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={loading} />
			<span>Loading</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={disabled} />
			<span>Disabled</span>
		</label>
	</div>
</div>
