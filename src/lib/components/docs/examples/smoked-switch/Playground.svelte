<script lang="ts">
	import { SmokedSwitch, type SmokedSwitchSize } from "$lib/fancy-ui/smoked-switch";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];
	const sizes: SmokedSwitchSize[] = ["sm", "md", "lg"];

	let checked = $state(false);
	let size = $state<SmokedSwitchSize>("md");
	let glow = $state("violet");
	let disabled = $state(false);
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div class="flex min-h-48 flex-1 flex-col items-center justify-center gap-3 p-8">
		<SmokedSwitch bind:checked {size} {glow} {disabled}>Notifications</SmokedSwitch>
		<p class="text-muted-foreground text-xs">{checked ? "On" : "Off"}</p>
	</div>

	<div class="text-foreground flex w-full flex-col gap-4 text-sm md:w-64">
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
			<input type="checkbox" bind:checked />
			<span>Checked (bound)</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={disabled} />
			<span>Disabled</span>
		</label>
	</div>
</div>
