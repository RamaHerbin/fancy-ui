<script lang="ts">
	import { BgSea } from "$lib/fancy-ui/bg-sea";

	const presets = ["dusk", "moon", "noon"] as const;
</script>

<div class="grid w-full gap-4 md:grid-cols-3">
	{#each presets as preset (preset)}
		<div class="relative h-56 overflow-hidden rounded-xl">
			<BgSea {preset} quality="medium">
				<!-- A local scrim, so the label reads whatever band passes behind it. -->
				<p
					class="m-4 inline-block rounded-md bg-black/80 px-2 py-1 text-sm font-medium text-white capitalize"
				>
					{preset}
				</p>
			</BgSea>
		</div>
	{/each}
</div>
