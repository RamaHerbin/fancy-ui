<!--
  Test-only rig: a SmokedAccordion with `count` items. Not exported, not
  collected by Vitest (it runs *.test.ts only).
-->
<script lang="ts">
	import SmokedAccordion from "./SmokedAccordion.svelte";
	import SmokedAccordionItem from "./SmokedAccordionItem.svelte";
	import SmokedAccordionTrigger from "./SmokedAccordionTrigger.svelte";
	import SmokedAccordionContent from "./SmokedAccordionContent.svelte";
	import type { SmokedAccordionType, SmokedAccordionValue } from "./smoked-accordion-core.js";
	import type { SmokedAccordionHeadingLevel } from "./types.js";

	interface Props {
		count?: number;
		type?: SmokedAccordionType;
		value?: SmokedAccordionValue;
		collapsible?: boolean;
		disabledIndex?: number;
		headingLevel?: SmokedAccordionHeadingLevel;
		onValueChange?: (value: SmokedAccordionValue) => void;
		tone?: "auto" | "night" | "day";
	}

	let {
		count = 3,
		type = "single",
		value = $bindable(),
		collapsible = false,
		disabledIndex = -1,
		headingLevel,
		onValueChange,
		tone,
	}: Props = $props();
</script>

<SmokedAccordion {type} bind:value {collapsible} {headingLevel} {onValueChange} {tone}>
	{#each Array.from({ length: count }, (_, i) => i) as i (i)}
		<SmokedAccordionItem value={`item-${i}`} disabled={i === disabledIndex}>
			<SmokedAccordionTrigger>Item {i}</SmokedAccordionTrigger>
			<SmokedAccordionContent>Body {i}</SmokedAccordionContent>
		</SmokedAccordionItem>
	{/each}
</SmokedAccordion>
