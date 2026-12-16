<script lang="ts">
	import { SmokedSlider } from "$lib/fancy-ui/smoked-slider";

	let value = $state(40);
</script>

<div class="flex w-full items-center justify-center p-10">
	<SmokedSlider bind:value label="Volume" class="max-w-sm" />
</div>
