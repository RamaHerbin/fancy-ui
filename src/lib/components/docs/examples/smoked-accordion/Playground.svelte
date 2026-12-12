<script lang="ts">
	import {
		SmokedAccordion,
		SmokedAccordionContent,
		SmokedAccordionItem,
		SmokedAccordionTrigger,
		type SmokedAccordionValue,
	} from "$lib/fancy-ui/smoked-accordion";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];

	let type = $state<"single" | "multiple">("single");
	let collapsible = $state(true);
	let glow = $state("violet");
	let count = $state(4);
	let disableSecond = $state(false);
	let value = $state<SmokedAccordionValue>("item-1");
	let changes = $state(0);

	const items = $derived(
		Array.from({ length: count }, (_, i) => ({
			value: `item-${i + 1}`,
			title: `Section ${i + 1}`,
			body:
				i % 2
					? "A short answer."
					: "A longer answer that wraps over a few lines, so the tile has some height to grow into when it opens.",
		}))
	);
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div class="flex w-full flex-1 flex-col items-center gap-3 p-6">
		{#key type}
			<SmokedAccordion
				{type}
				bind:value
				{collapsible}
				{glow}
				class="max-w-md"
				onValueChange={() => changes++}
			>
				{#each items as item, i (item.value)}
					<SmokedAccordionItem value={item.value} disabled={disableSecond && i === 1}>
						<SmokedAccordionTrigger>{item.title}</SmokedAccordionTrigger>
						<SmokedAccordionContent>{item.body}</SmokedAccordionContent>
					</SmokedAccordionItem>
				{/each}
			</SmokedAccordion>
		{/key}
		<p class="text-muted-foreground text-xs">
			Open: {Array.isArray(value) ? value.join(", ") || "none" : value || "none"} · changes: {changes}
		</p>
	</div>

	<div class="text-foreground flex w-full flex-col gap-4 text-sm md:w-64">
		<label class="flex flex-col gap-1">
			<span>Type</span>
			<select
				bind:value={type}
				onchange={() => (value = type === "multiple" ? [] : "")}
				class="border-border bg-background rounded-md border px-2 py-1"
			>
				<option value="single">single</option>
				<option value="multiple">multiple</option>
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Glow</span>
			<select bind:value={glow} class="border-border bg-background rounded-md border px-2 py-1">
				{#each hues as hue (hue)}
					<option value={hue}>{hue}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Items: {count}</span>
			<input type="range" min="1" max="10" bind:value={count} />
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={collapsible} />
			<span>Collapsible (single)</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={disableSecond} />
			<span>Disable section 2</span>
		</label>
	</div>
</div>
