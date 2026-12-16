<script lang="ts">
	import { SmokedSearch, type SmokedSearchItem } from "$lib/fancy-ui/smoked-search";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];
	const fruit = [
		"Apple",
		"Apricot",
		"Avocado",
		"Banana",
		"Blackberry",
		"Blueberry",
		"Cherry",
		"Coconut",
		"Cranberry",
		"Date",
		"Fig",
		"Grape",
		"Guava",
		"Kiwi",
		"Lemon",
		"Lime",
		"Mango",
		"Melon",
		"Orange",
		"Papaya",
		"Peach",
		"Pear",
		"Plum",
	];

	let query = $state("");
	let value = $state<string>();
	let glow = $state("violet");
	let descriptions = $state(false);
	let disableSome = $state(false);
	let debounceMs = $state(0);
	let picks = $state(0);

	const items = $derived<SmokedSearchItem[]>(
		fruit.map((name, i) => ({
			value: name.toLowerCase(),
			label: name,
			description: descriptions ? `Aisle ${(i % 6) + 1}` : undefined,
			disabled: disableSome && i % 4 === 1,
		}))
	);
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div class="flex min-h-[26rem] w-full flex-1 flex-col gap-3 rounded-3xl bg-[#0b0b10] p-8">
		<SmokedSearch
			{items}
			{glow}
			{debounceMs}
			bind:query
			bind:value
			label="Fruit"
			placeholder="Find a fruit"
			onSelect={() => picks++}
		/>
		<p class="text-xs text-[#f2f1ec]/60">
			Query: {query || "(empty)"} · value: {value ?? "none"} · picks: {picks}
		</p>
	</div>

	<div class="text-foreground flex w-full flex-col gap-4 text-sm md:w-64">
		<label class="flex flex-col gap-1">
			<span>Glow</span>
			<select bind:value={glow} class="border-border bg-background rounded-md border px-2 py-1">
				{#each hues as hue (hue)}
					<option value={hue}>{hue}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Debounce: {debounceMs} ms</span>
			<input type="range" min="0" max="600" step="50" bind:value={debounceMs} />
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={descriptions} />
			<span>Descriptions</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={disableSome} />
			<span>Disable every fourth</span>
		</label>
	</div>
</div>
