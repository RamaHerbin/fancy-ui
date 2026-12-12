<script lang="ts">
	import { SmokedGlass } from "$lib/fancy-ui/smoked-glass";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];

	let smoke = $state(0.62);
	let frost = $state(0.5);
	let glow = $state("violet");
	let interactive = $state(true);
	let source = $state<"page" | "photo" | "none">("page");
	let refresh = $state<"settle" | "live" | "manual">("settle");
	let photo: HTMLImageElement | undefined = $state();
	let glass: ReturnType<typeof SmokedGlass> | undefined = $state();
	const backdrop = $derived(
		source === "page" ? "page" : source === "photo" && photo ? photo : "none"
	);
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div class="relative flex flex-1 items-center justify-center p-4">
		<div class="relative w-full max-w-md">
			<img
				bind:this={photo}
				src="/landing/trail/05.webp"
				alt=""
				class="aspect-[4/3] w-full rounded-3xl object-cover"
				class:opacity-0={source === "none"}
			/>
			<SmokedGlass
				bind:this={glass}
				{smoke}
				{frost}
				{glow}
				{interactive}
				{backdrop}
				{refresh}
				class="absolute inset-8 rounded-3xl p-6"
			>
				<p class="text-lg font-semibold tracking-tight">Press the glass</p>
				<p class="mt-1 text-sm opacity-80">Hover to swell it; press it to light it up.</p>
			</SmokedGlass>
		</div>
	</div>

	<div class="text-foreground flex w-full flex-col gap-4 text-sm md:w-64">
		<label class="flex flex-col gap-1">
			<span>Smoke: {smoke.toFixed(2)}</span>
			<input type="range" min="0" max="1" step="0.01" bind:value={smoke} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Frost: {frost.toFixed(2)}</span>
			<input type="range" min="0" max="1" step="0.05" bind:value={frost} />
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
			<input type="checkbox" bind:checked={interactive} />
			<span>Interactive</span>
		</label>
		<label class="flex flex-col gap-1">
			<span>Backdrop</span>
			<select bind:value={source} class="border-border bg-background rounded-md border px-2 py-1">
				<option value="page">page</option>
				<option value="photo">the photo element</option>
				<option value="none">none</option>
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Refresh (page backdrop)</span>
			<select
				bind:value={refresh}
				disabled={source !== "page"}
				class="border-border bg-background rounded-md border px-2 py-1"
			>
				<option value="settle">settle</option>
				<option value="live">live</option>
				<option value="manual">manual</option>
			</select>
		</label>
		{#if source === "page" && refresh === "manual"}
			<button
				type="button"
				class="border-border hover:bg-muted rounded-md border px-3 py-1.5"
				onclick={() => glass?.refreshBackdrop()}
			>
				Refresh the backdrop
			</button>
		{/if}
	</div>
</div>
