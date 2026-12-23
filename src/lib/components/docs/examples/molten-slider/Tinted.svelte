<script lang="ts">
	import { MoltenSlider } from "$lib/fancy-ui/molten-slider";

	let warm = $state(65);
	let cool = $state(30);
</script>

<div class="flex w-full flex-col items-center justify-center gap-10 p-16">
	<MoltenSlider bind:value={warm} hue={38} aria-label="Warmth" class="w-full max-w-sm" />
	<MoltenSlider
		bind:value={cool}
		hue={196}
		step={10}
		reflection
		aria-label="Coolness"
		class="w-full max-w-sm"
	/>
</div>
