<script lang="ts">
	import { SmokedTabs } from "$lib/fancy-ui/smoked-tabs";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];

	let value = $state("all");
	let glow = $state("violet");
	let activation = $state<"automatic" | "manual">("automatic");
	let disableThird = $state(false);
	let rtl = $state(false);
	let changes = $state(0);

	const options = $derived([
		{ value: "all", label: "All" },
		{ value: "unread", label: "Unread" },
		{ value: "flagged", label: "Flagged", disabled: disableThird },
		{ value: "archived", label: "Archived" },
	]);
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div class="flex flex-1 flex-col items-center justify-center gap-3 p-8" dir={rtl ? "rtl" : "ltr"}>
		<SmokedTabs
			bind:value
			{options}
			{glow}
			{activation}
			label="Inbox filter"
			onValueChange={() => changes++}
		/>
		<p class="text-muted-foreground text-xs">Selected: {value} · changes: {changes}</p>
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
			<span>Activation</span>
			<select
				bind:value={activation}
				class="border-border bg-background rounded-md border px-2 py-1"
			>
				<option value="automatic">automatic</option>
				<option value="manual">manual</option>
			</select>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={disableThird} />
			<span>Disable “Flagged”</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={rtl} />
			<span>Right to left</span>
		</label>
	</div>
</div>
