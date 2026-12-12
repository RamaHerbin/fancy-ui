<script lang="ts">
	import { smokedSweep, type SmokedSweepDirection } from "$lib/fancy-ui/smoked-sweep";

	const looks: { direction: SmokedSweepDirection; colors: string[]; label: string }[] = [
		{ direction: "right", colors: ["violet", "blue"], label: "Right" },
		{ direction: "left", colors: ["amber", "magenta", "violet"], label: "Left" },
		{ direction: "up", colors: ["cyan", "green"], label: "Up" },
		{ direction: "down", colors: ["#ff6b6b", "#ffd166", "#06d6a0", "#118ab2"], label: "Down" },
	];

	let shade = $state(0);
	let busy = $state(false);

	async function play(direction: SmokedSweepDirection, colors: string[]) {
		// aria-disabled rather than disabled: the button keeps keyboard focus.
		if (busy) return;
		busy = true;
		await smokedSweep({ direction, colors, onCovered: () => void (shade = (shade + 1) % 4) });
		busy = false;
	}
</script>

<div
	class="flex h-72 w-full flex-col items-center justify-center gap-5 rounded-2xl border border-white/10 p-6 text-[#f2f1ec] transition-colors"
	style:background={["#121018", "#0f1a1c", "#1c1410", "#14121c"][shade]}
>
	<p class="text-sm text-[#f2f1ec]/60">Page {shade + 1} of 4</p>
	<div class="flex flex-wrap justify-center gap-2">
		{#each looks as look (look.direction)}
			<button
				class="rounded-full border border-white/20 px-4 py-1.5 text-sm hover:bg-white/10 aria-disabled:opacity-50"
				aria-disabled={busy}
				onclick={() => play(look.direction, look.colors)}
			>
				{look.label}
			</button>
		{/each}
	</div>
</div>
