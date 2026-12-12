<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-tabs/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import { ref } from "vue";
import { SmokedTabs } from "fancy-ui-vue";

const value = ref("week");
const options = [
	{ value: "day", label: "Day" },
	{ value: "week", label: "Week" },
	{ value: "month", label: "Month" },
	{ value: "year", label: "Year" },
];
</script>

<template>
	<div class="flex w-full items-center justify-center p-10">
		<SmokedTabs v-model:value="value" label="Range" backdrop="none" :options="options" />
	</div>
</template>
