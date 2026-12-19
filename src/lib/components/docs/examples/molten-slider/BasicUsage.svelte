<script lang="ts">
	import { MoltenSlider } from "$lib/fancy-ui/molten-slider";

	let value = $state(40);
</script>

<div class="flex w-full flex-col items-center justify-center gap-3 p-16">
	<MoltenSlider bind:value aria-label="Volume" class="w-full max-w-sm" />
	<p class="text-muted-foreground text-xs">Volume: {value}</p>
</div>
