<script lang="ts">
	import { SmokedTabs } from "$lib/fancy-ui/smoked-tabs";

	let photo: HTMLImageElement | undefined = $state();
	let value = $state("photos");
</script>

<div class="flex w-full items-center justify-center p-6">
	<div class="relative w-full max-w-lg">
		<img
			bind:this={photo}
			src="/landing/trail/04.webp"
			alt=""
			class="aspect-[4/3] w-full rounded-3xl object-cover"
		/>
		<div class="absolute inset-x-0 bottom-6 flex justify-center">
			<SmokedTabs
				bind:value
				backdrop={photo ?? "none"}
				glow="cyan"
				label="Library"
				options={[
					{ value: "photos", label: "Photos" },
					{ value: "albums", label: "Albums" },
					{ value: "people", label: "People" },
				]}
			/>
		</div>
	</div>
</div>
