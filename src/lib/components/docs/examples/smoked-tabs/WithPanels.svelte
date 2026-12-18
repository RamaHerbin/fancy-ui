<script lang="ts">
	import { SmokedTabs } from "$lib/fancy-ui/smoked-tabs";

	// SmokedTabs is a selector only. Give each option the ids that tie it to its
	// panel: `id` names the tab, `controls` names the panel it shows.
	const sections = [
		{ value: "overview", label: "Overview", text: "Three nights at the lake house." },
		{ value: "route", label: "Route", text: "Leave at dusk; the coast road is quieter." },
		{ value: "packing", label: "Packing", text: "Wool, a torch, and the good kettle." },
	];
	const options = sections.map((s) => ({
		value: s.value,
		label: s.label,
		id: `trip-tab-${s.value}`,
		controls: `trip-panel-${s.value}`,
	}));

	let value = $state("overview");
</script>

<div class="flex w-full flex-col items-center gap-6 p-10">
	<SmokedTabs bind:value {options} label="Trip" glow="amber" />
	{#each sections as section (section.value)}
		<div
			id={`trip-panel-${section.value}`}
			role="tabpanel"
			aria-labelledby={`trip-tab-${section.value}`}
			tabindex="0"
			hidden={value !== section.value}
			class="text-muted-foreground max-w-sm text-center text-sm"
		>
			{section.text}
		</div>
	{/each}
</div>
