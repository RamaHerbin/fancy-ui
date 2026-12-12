<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-accordion/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import { ref } from "vue";
import {
	SmokedAccordion,
	SmokedAccordionContent,
	SmokedAccordionItem,
	SmokedAccordionTrigger,
} from "fancy-ui-vue";

const value = ref("part");
const items = [
	{
		value: "light",
		title: "Where does the light come from?",
		body: "From inside the glass. A press lights the tile from the point you touched, and the light spreads through the thickness before it fades.",
	},
	{
		value: "slab",
		title: "Why do the closed tiles look like one piece?",
		body: "They are drawn as one slab: closed neighbours are joined with no seam, and only a hairline marks where one item ends.",
	},
	{
		value: "part",
		title: "What happens when one opens?",
		body: "The slab parts around it. The open tile stands alone with a gap on both sides, reaches a little past its height, then settles.",
	},
	{
		value: "keys",
		title: "Can I use the keyboard?",
		body: "Tab reaches each trigger; the up and down arrows move between them, Home and End jump to the ends, Enter or Space opens.",
	},
];
</script>

<template>
	<div
		class="relative isolate flex w-full justify-center overflow-hidden rounded-3xl bg-[#ecebe6] px-4 py-12 sm:px-10 dark:bg-[#0b0b10]"
	>
		<div aria-hidden="true" class="pointer-events-none absolute inset-0 -z-10 select-none">
			<div
				class="absolute top-[10%] left-[8%] size-56 rounded-full bg-[#8b5cf6] opacity-70 blur-3xl"
			></div>
			<div
				class="absolute right-[6%] bottom-[6%] size-64 rounded-full bg-[#22d3ee] opacity-50 blur-3xl"
			></div>
			<p
				class="absolute bottom-4 left-[6%] text-[6rem] leading-none font-semibold tracking-tighter text-[#1b1a17]/70 sm:text-[9rem] dark:text-[#f2f1ec]/60"
			>
				faq
			</p>
		</div>
		<SmokedAccordion
			v-model:value="value"
			type="single"
			collapsible
			backdrop="none"
			class="max-w-md"
		>
			<SmokedAccordionItem v-for="item in items" :key="item.value" :value="item.value">
				<SmokedAccordionTrigger>{{ item.title }}</SmokedAccordionTrigger>
				<SmokedAccordionContent>{{ item.body }}</SmokedAccordionContent>
			</SmokedAccordionItem>
		</SmokedAccordion>
	</div>
</template>
