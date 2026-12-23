<script lang="ts">
	import { MoltenButton } from "$lib/fancy-ui/molten-button";

	const hues = [
		{ label: "Magenta", hue: 318 },
		{ label: "Amber", hue: 38 },
		{ label: "Lime", hue: 110 },
		{ label: "Cyan", hue: 196 },
		{ label: "Indigo", hue: 262 },
	];
</script>

<div class="flex w-full flex-wrap items-center justify-center gap-10 p-16">
	{#each hues as { label, hue } (hue)}
		<MoltenButton {hue}>{label}</MoltenButton>
	{/each}
</div>
