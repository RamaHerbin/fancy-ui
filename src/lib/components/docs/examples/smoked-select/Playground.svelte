<script lang="ts">
	import { SmokedSelect, type SmokedSelectOption } from "$lib/fancy-ui/smoked-select";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];
	const notes = ["Citrus", "Cocoa", "Berry", "Caramel", "Floral", "Nutty", "Spice", "Stone fruit"];

	let value = $state("");
	let glow = $state("violet");
	let count = $state(5);
	let side = $state<"bottom" | "top">("bottom");
	let align = $state<"start" | "center" | "end">("start");
	let disabled = $state(false);
	let disableSome = $state(false);
	let changes = $state(0);

	const options = $derived<SmokedSelectOption[]>(
		notes.slice(0, count).map((n, i) => ({
			value: n.toLowerCase(),
			label: n,
			disabled: disableSome && i % 3 === 1,
		}))
	);
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div
		class="flex min-h-[26rem] w-full flex-1 flex-col items-center justify-center gap-3 rounded-3xl bg-[#0b0b10] p-8"
	>
		<SmokedSelect
			class="w-56"
			{options}
			{glow}
			{side}
			{align}
			{disabled}
			bind:value
			label="Tasting note"
			placeholder="Pick a note"
			onValueChange={() => changes++}
		/>
		<p class="text-xs text-[#f2f1ec]/60">value: {value || "none"} · changes: {changes}</p>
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
			<span>Options: {count}</span>
			<input type="range" min="1" max={notes.length} bind:value={count} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Side</span>
			<select bind:value={side} class="border-border bg-background rounded-md border px-2 py-1">
				<option value="bottom">bottom</option>
				<option value="top">top</option>
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Align</span>
			<select bind:value={align} class="border-border bg-background rounded-md border px-2 py-1">
				<option value="start">start</option>
				<option value="center">center</option>
				<option value="end">end</option>
			</select>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={disableSome} />
			<span>Disable some options</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={disabled} />
			<span>Disabled</span>
		</label>
	</div>
</div>
