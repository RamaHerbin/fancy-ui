<script lang="ts">
	import { StringLights } from "$lib/fancy-ui/string-lights";

	const colors = ["#ff5a4f", "#ffc552", "#4fd18b", "#5aa8ff", "#ff9ad5"];
</script>

<div class="w-full rounded-xl bg-neutral-950 px-6 pt-4 pb-10 text-neutral-200">
	<StringLights {colors} pattern="twinkle" swags={2} count={22} sag={34} />
	<p class="mt-8 text-center text-sm text-neutral-400">
		Five colours in turn, each bulb flickering on its own.
	</p>
</div>
