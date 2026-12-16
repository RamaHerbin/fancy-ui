<script lang="ts">
	import { SmokedGlass } from "$lib/fancy-ui/smoked-glass";
</script>

<!-- One page, half night and half day. Both cards are on the default tone,
     "auto": each reads what is behind it and takes the tone that fits. -->
<div class="relative isolate grid w-full overflow-hidden rounded-3xl sm:grid-cols-2">
	{#each [{ side: "night", stage: "bg-[#0b0b10] text-[#f2f1ec]/55" }, { side: "day", stage: "bg-[#ecebe6] text-[#1b1a17]/60" }] as half (half.side)}
		<div class="relative isolate flex items-center justify-center px-6 py-14 {half.stage}">
			<div aria-hidden="true" class="pointer-events-none absolute inset-0 -z-10 select-none">
				<div
					class="absolute top-[12%] left-[10%] size-40 rounded-full bg-[#8b5cf6] opacity-70 blur-3xl"
				></div>
				<div
					class="absolute right-[8%] bottom-[6%] size-44 rounded-full bg-[#22d3ee] opacity-55 blur-3xl"
				></div>
				<p
					class="absolute bottom-4 left-6 text-[4.5rem] leading-none font-semibold tracking-tighter"
				>
					{half.side}
				</p>
			</div>
			<SmokedGlass
				backdrop="page"
				interactive
				glow="violet"
				class="w-full max-w-[16rem] rounded-2xl p-5"
			>
				<p class="font-mono text-[11px] tracking-[0.2em] uppercase opacity-70">Tone: auto</p>
				<p class="mt-2 text-sm leading-relaxed">
					Over the {half.side === "night" ? "dark" : "light"} half this glass is {half.side} glass.
				</p>
			</SmokedGlass>
		</div>
	{/each}
</div>
