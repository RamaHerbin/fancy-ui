<script lang="ts">
	import { SmokedSlider } from "$lib/fancy-ui/smoked-slider";

	let value = $state(2.5);
</script>

<div class="flex w-full flex-col items-center justify-center gap-2 p-10">
	<SmokedSlider
		bind:value
		min={0}
		max={5}
		step={0.5}
		showValue
		glow="amber"
		label="Rating"
		class="max-w-sm"
	/>
</div>
