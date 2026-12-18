<script lang="ts">
	import { Ornament } from "$lib/fancy-ui/ornament";

	const row = [
		{
			color: "#9b1c2c",
			finish: "gloss",
			band: "stripe",
			threadLength: 40,
			label: "Red glass ornament",
		},
		{
			color: "#1f5d3f",
			finish: "matte",
			band: "none",
			threadLength: 96,
			label: "Green velvet ornament",
		},
		{
			color: "#1d3f8f",
			finish: "glitter",
			band: "dots",
			threadLength: 64,
			label: "Blue glitter ornament",
		},
		{
			color: "#c9a24a",
			finish: "gloss",
			band: "dots",
			threadLength: 120,
			label: "Gold glass ornament",
		},
		{
			color: "#b9c0cc",
			finish: "glitter",
			band: "none",
			threadLength: 24,
			label: "Silver glitter ornament",
		},
	] as const;
</script>

<div
	class="flex w-full flex-wrap items-start justify-center overflow-hidden rounded-xl border bg-neutral-100 dark:bg-neutral-950"
>
	{#each row as item, i (item.label)}
		<Ornament
			color={item.color}
			finish={item.finish}
			band={item.band}
			threadLength={item.threadLength}
			label={item.label}
			size={88}
			swing={0.35}
			seed={i + 1}
			class="-mx-4"
		/>
	{/each}
</div>
