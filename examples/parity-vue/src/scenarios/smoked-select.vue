<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-select/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import { ref } from "vue";
import { SmokedSelect } from "fancy-ui-vue";

const roasts = [
	{ value: "light", label: "Light roast" },
	{ value: "medium", label: "Medium roast" },
	{ value: "dark", label: "Dark roast" },
	{ value: "espresso", label: "Espresso" },
	{ value: "decaf", label: "Decaf", disabled: true },
];

const value = ref("");
</script>

<template>
	<div class="flex min-h-[24rem] w-full justify-center px-6 pt-12 pb-6">
		<div class="flex w-full max-w-[16rem] flex-col gap-3">
			<SmokedSelect
				v-model:value="value"
				:options="roasts"
				label="Roast"
				placeholder="Pick a roast"
				backdrop="none"
			/>
			<p class="text-xs opacity-70">Value: {{ value || "nothing yet" }}</p>
		</div>
	</div>
</template>
