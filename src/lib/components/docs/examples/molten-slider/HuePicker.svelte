<script lang="ts">
	import { MoltenSlider } from "$lib/fancy-ui/molten-slider";
	import { MoltenButton } from "$lib/fancy-ui/molten-button";

	let angle = $state(318);
</script>

<div class="flex w-full flex-col items-center justify-center gap-8 p-16">
	<MoltenSlider bind:value={angle} mode="hue" aria-label="Hue" class="w-full max-w-sm" />
	<MoltenButton hue={angle}>{Math.round(angle)} degrees</MoltenButton>
</div>
