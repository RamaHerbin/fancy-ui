<script lang="ts">
	import { FrostGlass } from "$lib/fancy-ui/frost-glass";
</script>

<!-- A seasonal preset: less reach, brighter glints, a bluer ice. -->
<div class="flex w-full items-center justify-center p-6">
	<FrostGlass
		coverage={0.36}
		sparkle={0.9}
		tint="#a9d1ff"
		class="w-full max-w-sm rounded-3xl border border-black/10 bg-white text-neutral-900 shadow-lg dark:border-white/10 dark:bg-neutral-950 dark:text-white"
	>
		<div class="flex flex-col items-center gap-4 px-12 py-16 text-center">
			<p class="text-xs font-medium tracking-[0.2em] text-sky-600 uppercase dark:text-sky-300">
				Winter plan
			</p>
			<p class="text-5xl font-semibold tracking-tight">
				$96<span class="text-base font-normal text-neutral-500">/year</span>
			</p>
			<p class="max-w-[24ch] text-sm text-neutral-600 dark:text-neutral-400">
				Everything in Pro, two months free when you pay for the year.
			</p>
			<button
				type="button"
				class="mt-2 rounded-full bg-neutral-900 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-neutral-700 focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:outline-none dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
			>
				Switch to yearly
			</button>
		</div>
	</FrostGlass>
</div>
