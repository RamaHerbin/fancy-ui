<script lang="ts">
	import {
		SmokedGroup,
		SmokedGroupItem,
		type SmokedGroupOrientation,
		type SmokedGroupSize,
	} from "$lib/fancy-ui/smoked-group";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];
	const sizes: SmokedGroupSize[] = ["sm", "md", "lg"];
	const names = ["Day", "Week", "Month", "Year", "Decade", "Century", "Era", "Age", "Eon"];

	let count = $state(3);
	let orientation = $state<SmokedGroupOrientation>("horizontal");
	let size = $state<SmokedGroupSize>("md");
	let glow = $state("violet");
	let toolbar = $state(false);
	let overPhoto = $state(true);
	let photo: HTMLImageElement | undefined = $state();
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div
		class="relative flex min-h-80 flex-1 items-center justify-center overflow-hidden rounded-3xl p-8"
	>
		<img
			bind:this={photo}
			src="/landing/trail/05.webp"
			alt=""
			class="absolute inset-0 h-full w-full object-cover"
			class:opacity-0={!overPhoto}
		/>
		<SmokedGroup
			{orientation}
			{size}
			{glow}
			{toolbar}
			backdrop={overPhoto && photo ? photo : "none"}
			label="Range"
		>
			{#each names.slice(0, count) as name (name)}
				<SmokedGroupItem>{name}</SmokedGroupItem>
			{/each}
		</SmokedGroup>
	</div>

	<div class="text-foreground flex w-full flex-col gap-4 text-sm md:w-64">
		<label class="flex flex-col gap-1">
			<span>Items: {count}</span>
			<input type="range" min="1" max="9" step="1" bind:value={count} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Orientation</span>
			<select
				bind:value={orientation}
				class="border-border bg-background rounded-md border px-2 py-1"
			>
				<option value="horizontal">horizontal</option>
				<option value="vertical">vertical</option>
			</select>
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
			<input type="checkbox" bind:checked={toolbar} />
			<span>Toolbar (one tab stop, arrow keys)</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={overPhoto} />
			<span>Read the photo behind</span>
		</label>
	</div>
</div>
