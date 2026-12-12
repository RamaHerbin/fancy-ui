<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-search/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import { ref } from "vue";
import { SmokedSearch } from "fancy-ui-vue";

const cities = [
	{ value: "lisbon", label: "Lisbon", description: "Portugal" },
	{ value: "marseille", label: "Marseille", description: "France" },
	{ value: "montreal", label: "Montréal", description: "Canada" },
	{ value: "melbourne", label: "Melbourne", description: "Australia" },
	{ value: "mexico", label: "Mexico City", description: "Mexico" },
	{ value: "milan", label: "Milan", description: "Italy" },
	{ value: "oslo", label: "Oslo", description: "Norway" },
	{ value: "osaka", label: "Osaka", description: "Japan" },
	{ value: "seoul", label: "Seoul", description: "South Korea" },
	{ value: "santiago", label: "Santiago", description: "Chile" },
];

const query = ref("");
const value = ref<string>();
</script>

<template>
	<div class="flex min-h-[26rem] w-full justify-center px-6 pt-12 pb-6">
		<div class="flex w-full max-w-sm flex-col gap-3">
			<SmokedSearch
				v-model:query="query"
				v-model:value="value"
				:items="cities"
				label="Find a city"
				placeholder="Find a city: try “m” or “os”"
				backdrop="none"
			/>
			<p class="text-xs opacity-70">Picked: {{ value ?? "nothing yet" }}</p>
		</div>
	</div>
</template>
