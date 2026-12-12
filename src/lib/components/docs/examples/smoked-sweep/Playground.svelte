<script lang="ts">
	import {
		SmokedSweep,
		type SmokedSweepDirection,
		type SmokedSweepPhase,
	} from "$lib/fancy-ui/smoked-sweep";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];

	let sweeper: ReturnType<typeof SmokedSweep>;
	let direction = $state<SmokedSweepDirection>("right");
	let duration = $state(1200);
	let layers = $state(2);
	let first = $state("violet");
	let phase = $state<SmokedSweepPhase>("idle");
	let page = $state(1);

	const colors = $derived(
		Array.from({ length: layers }, (_, i) => hues[(hues.indexOf(first) + i) % hues.length])
	);
</script>

<SmokedSweep bind:this={sweeper} bind:phase {direction} {duration} {colors} />

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div
		class="flex min-h-64 flex-1 flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-[#121018] p-8 text-[#f2f1ec]"
	>
		<p class="text-4xl font-semibold tabular-nums">Page {page}</p>
		<p class="text-xs text-[#f2f1ec]/60">Phase: {phase}</p>
		<button
			class="rounded-full bg-[#f2f1ec] px-4 py-2 text-sm font-medium text-[#121018] aria-disabled:opacity-60"
			aria-disabled={phase !== "idle"}
			onclick={() => {
				// aria-disabled rather than disabled: the button keeps keyboard focus.
				if (phase !== "idle") return;
				// Unmounting mid-sweep cancels it, which rejects with an AbortError.
				sweeper.sweep(() => void page++).catch(() => {});
			}}
		>
			Sweep
		</button>
	</div>

	<div class="text-foreground flex w-full flex-col gap-4 text-sm md:w-64">
		<label class="flex flex-col gap-1">
			<span>Direction</span>
			<select
				bind:value={direction}
				class="border-border bg-background rounded-md border px-2 py-1"
			>
				<option value="right">right</option>
				<option value="left">left</option>
				<option value="up">up</option>
				<option value="down">down</option>
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>First colour</span>
			<select bind:value={first} class="border-border bg-background rounded-md border px-2 py-1">
				{#each hues as hue (hue)}
					<option value={hue}>{hue}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Light layers: {layers}</span>
			<input type="range" min="1" max="4" bind:value={layers} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Duration: {duration} ms</span>
			<input type="range" min="400" max="3000" step="100" bind:value={duration} />
		</label>
	</div>
</div>
