<script lang="ts">
	import { SmokedDateReel, type SmokedDateReelMode } from "$lib/fancy-ui/smoked-date-reel";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];
	const locales = ["en-US", "en-GB", "fr-FR", "de-DE", "ja-JP"];

	let value = $state<Date | string | null>("2026-07-14T18:45");
	let mode = $state<SmokedDateReelMode>("date");
	let locale = $state("en-GB");
	let glow = $state("violet");
	let hour12 = $state(false);
	let minuteStep = $state(1);
	let disabled = $state(false);
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div class="flex min-h-64 flex-1 items-center justify-center p-8">
		<SmokedDateReel
			bind:value
			{mode}
			{locale}
			{glow}
			{hour12}
			{minuteStep}
			{disabled}
			aria-label="Pick a moment"
		/>
	</div>

	<div class="text-foreground flex w-full flex-col gap-4 text-sm md:w-64">
		<label class="flex flex-col gap-1">
			<span>Mode</span>
			<select bind:value={mode} class="border-border bg-background rounded-md border px-2 py-1">
				<option value="date">date</option>
				<option value="time">time</option>
				<option value="datetime">datetime</option>
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Locale</span>
			<select bind:value={locale} class="border-border bg-background rounded-md border px-2 py-1">
				{#each locales as l (l)}
					<option value={l}>{l}</option>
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
		<label class="flex flex-col gap-1">
			<span>Minute step</span>
			<select
				bind:value={minuteStep}
				class="border-border bg-background rounded-md border px-2 py-1"
			>
				<option value={1}>1</option>
				<option value={5}>5</option>
				<option value={15}>15</option>
			</select>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={hour12} />
			<span>12-hour clock</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={disabled} />
			<span>Disabled</span>
		</label>
		<p class="text-muted-foreground text-xs">
			Value: {value instanceof Date ? value.toString() : value}
		</p>
	</div>
</div>
