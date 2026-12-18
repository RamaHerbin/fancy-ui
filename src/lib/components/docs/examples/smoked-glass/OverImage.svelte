<script lang="ts">
	import { SmokedGlass } from "$lib/fancy-ui/smoked-glass";

	let photo: HTMLImageElement | undefined = $state();
</script>

<div class="flex w-full items-center justify-center p-6">
	<div class="relative w-full max-w-lg">
		<img
			bind:this={photo}
			src="/landing/trail/03.webp"
			alt=""
			class="aspect-[4/3] w-full rounded-3xl object-cover"
		/>
		<SmokedGlass
			backdrop={photo ?? "none"}
			interactive
			glow="amber"
			class="absolute inset-x-5 bottom-5 rounded-2xl px-5 py-4"
		>
			<p class="text-base font-semibold tracking-tight">Evening tide</p>
			<p class="text-sm opacity-80">The glass reads the photo behind it and bends it at the rim.</p>
		</SmokedGlass>
	</div>
</div>
