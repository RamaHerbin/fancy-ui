<script lang="ts">
	import { FrostGlass } from "$lib/fancy-ui/frost-glass";

	let coverage = $state(0.45);
	let growth = $state(2.4);
	let refreeze = $state(4);
	let sparkle = $state(0.5);
	let blur = $state(3);
	let tint = $state("#cfe6ff");
	let melt = $state(true);
	let seed = $state(7);
	// The growth plays on mount and the seed is read on mount: remount to see them.
	let mount = $state(0);
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div class="flex flex-1 items-center justify-center p-4">
		{#key mount}
			<FrostGlass
				{coverage}
				{growth}
				{refreeze}
				{sparkle}
				{blur}
				{tint}
				{melt}
				{seed}
				class="w-full max-w-md rounded-2xl"
			>
				<div
					class="flex aspect-[4/3] flex-col items-center justify-center gap-1 bg-neutral-900 px-16 text-center text-white"
				>
					<p class="text-lg font-medium">Move the pointer over the glass</p>
					<p class="text-sm text-white/60">Your warmth melts a path; it freezes over again.</p>
				</div>
			</FrostGlass>
		{/key}
	</div>

	<div class="text-foreground flex w-full flex-col gap-4 text-sm md:w-64">
		<label class="flex flex-col gap-1">
			<span>Coverage: {coverage.toFixed(2)}</span>
			<input type="range" min="0" max="1" step="0.01" bind:value={coverage} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Growth: {growth.toFixed(1)} s</span>
			<input type="range" min="0" max="8" step="0.1" bind:value={growth} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Refreeze: {refreeze.toFixed(1)} s</span>
			<input type="range" min="0.5" max="12" step="0.5" bind:value={refreeze} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Sparkle: {sparkle.toFixed(2)}</span>
			<input type="range" min="0" max="1" step="0.05" bind:value={sparkle} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Blur: {blur} px</span>
			<input type="range" min="0" max="12" step="1" bind:value={blur} />
		</label>
		<label class="flex items-center justify-between gap-2">
			<span>Tint</span>
			<input type="color" bind:value={tint} />
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={melt} />
			<span>Melt under the pointer</span>
		</label>
		<label class="flex flex-col gap-1">
			<span>Seed: {seed}</span>
			<input type="range" min="1" max="99" step="1" bind:value={seed} />
		</label>
		<button
			type="button"
			class="border-border hover:bg-muted rounded-md border px-3 py-1.5 focus-visible:ring-2 focus-visible:outline-none"
			onclick={() => (mount += 1)}
		>
			Grow again
		</button>
	</div>
</div>
