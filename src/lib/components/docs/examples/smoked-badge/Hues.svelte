<script lang="ts">
	import { SmokedBadge } from "$lib/fancy-ui/smoked-badge";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];
</script>

<div class="flex w-full flex-wrap items-center justify-center gap-3 p-10">
	{#each hues as hue (hue)}
		<SmokedBadge glow={hue}>{hue}</SmokedBadge>
	{/each}
</div>
