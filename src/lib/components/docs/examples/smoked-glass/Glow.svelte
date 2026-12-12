<script lang="ts">
	import { SmokedGlass } from "$lib/fancy-ui/smoked-glass";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];
</script>

<div class="flex w-full flex-wrap items-center justify-center gap-4 p-8">
	{#each hues as hue (hue)}
		<!-- Focusable, so Space / Enter light the chip from its centre too. -->
		<SmokedGlass
			interactive
			glow={hue}
			role="button"
			tabindex={0}
			class="focus-visible:outline-ring rounded-full px-6 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-4"
		>
			{hue}
		</SmokedGlass>
	{/each}
</div>
