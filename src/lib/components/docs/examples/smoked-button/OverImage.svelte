<script lang="ts">
	import { SmokedButton } from "$lib/fancy-ui/smoked-button";

	let photo: HTMLImageElement | undefined = $state();
</script>

<div class="relative w-full max-w-lg overflow-hidden rounded-3xl">
	<img
		bind:this={photo}
		src="/landing/trail/05.webp"
		alt=""
		class="aspect-[16/10] w-full object-cover"
	/>
	<div class="absolute inset-x-0 bottom-0 flex items-center justify-center p-8">
		<SmokedButton size="lg" glow="amber" backdrop={photo ?? "none"}>Book a table</SmokedButton>
	</div>
</div>
