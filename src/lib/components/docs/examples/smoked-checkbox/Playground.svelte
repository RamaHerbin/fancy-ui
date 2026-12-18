<script lang="ts">
	import { SmokedCheckbox } from "$lib/fancy-ui/smoked-checkbox";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];

	let checked = $state(false);
	let indeterminate = $state(false);
	let invalid = $state(false);
	let disabled = $state(false);
	let glow = $state("violet");
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div class="flex min-h-48 flex-1 items-center justify-center p-8">
		<SmokedCheckbox bind:checked bind:indeterminate {invalid} {disabled} {glow}>
			Send me the weekly digest
		</SmokedCheckbox>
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
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked />
			<span>Checked</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={indeterminate} />
			<span>Indeterminate</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={invalid} />
			<span>Invalid</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={disabled} />
			<span>Disabled</span>
		</label>
	</div>
</div>
