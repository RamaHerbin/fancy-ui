<script lang="ts">
	import { MoltenSwitch } from "$lib/fancy-ui/molten-switch";

	let light = $state(false);
	const theme = $derived(light ? "light" : "dark");
</script>

<div class="flex w-full items-center justify-center p-8">
	<div
		class="flex w-full max-w-md flex-col items-center gap-6 rounded-2xl border p-10 transition-colors duration-500"
		style:background={light ? "#f4f1ea" : "#0d0b14"}
		style:color={light ? "#1c1830" : "#ece8f6"}
		style:border-color={light ? "#d9d3c6" : "#262238"}
	>
		<p class="text-sm">{light ? "Light page" : "Dark page"}</p>
		<MoltenSwitch bind:checked={light} {theme} label="Light theme">
			{#snippet iconOff()}
				<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
					<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
				</svg>
			{/snippet}
			{#snippet iconOn()}
				<svg
					viewBox="0 0 24 24"
					width="14"
					height="14"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					aria-hidden="true"
				>
					<circle cx="12" cy="12" r="4" />
					<path
						d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5"
					/>
				</svg>
			{/snippet}
		</MoltenSwitch>
	</div>
</div>
