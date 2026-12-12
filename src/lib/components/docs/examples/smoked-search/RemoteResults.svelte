<script lang="ts">
	import { SmokedSearch, type SmokedSearchItem } from "$lib/fancy-ui/smoked-search";

	const catalog: SmokedSearchItem[] = [
		"Aurora",
		"Borealis",
		"Cassiopeia",
		"Draco",
		"Eridanus",
		"Lyra",
		"Orion",
		"Pegasus",
		"Perseus",
		"Sagittarius",
		"Scorpius",
		"Ursa Major",
	].map((name) => ({ value: name.toLowerCase(), label: name, description: "Constellation" }));

	let query = $state("");
	let items = $state<SmokedSearchItem[]>([]);
	let loading = $state(false);
	let request = 0;

	// Stands in for a fetch: the results arrive 400 ms after the query settles.
	$effect(() => {
		const q = query.trim().toLowerCase();
		const id = ++request;
		if (!q) {
			items = [];
			loading = false;
			return;
		}
		loading = true;
		const timer = setTimeout(() => {
			if (id !== request) return;
			items = catalog.filter((c) => c.label.toLowerCase().includes(q));
			loading = false;
		}, 400);
		return () => clearTimeout(timer);
	});
</script>

<div class="flex min-h-[24rem] w-full justify-center rounded-3xl bg-[#0b0b10] px-6 pt-12">
	<div class="w-full max-w-sm">
		<SmokedSearch
			{items}
			{loading}
			bind:query
			filter={() => true}
			debounceMs={200}
			glow="cyan"
			label="Search the sky"
			placeholder="Search the sky"
			emptyText="Nothing up there"
		/>
	</div>
</div>
