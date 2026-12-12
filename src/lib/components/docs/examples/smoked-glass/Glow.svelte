<script lang="ts">
	import { SmokedGlass } from "$lib/fancy-ui/smoked-glass";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];
</script>

<div class="flex w-full flex-wrap items-center justify-center gap-4 p-8">
	{#each hues as hue (hue)}
		<SmokedGlass interactive glow={hue} class="rounded-full px-6 py-3 text-sm font-medium">
			{hue}
		</SmokedGlass>
	{/each}
</div>
