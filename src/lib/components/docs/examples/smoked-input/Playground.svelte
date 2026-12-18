<script lang="ts">
	import { SmokedInput } from "$lib/fancy-ui/smoked-input";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];

	let value = $state("Smoked glass");
	let glow = $state("violet");
	let type = $state<"text" | "email" | "password">("text");
	let clearable = $state(true);
	let invalid = $state(false);
	let disabled = $state(false);
	let rtl = $state(false);
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div
		class="flex w-full flex-1 flex-col gap-3 rounded-3xl bg-[#0b0b10] p-8"
		dir={rtl ? "rtl" : "ltr"}
	>
		<SmokedInput
			label="Playground field"
			placeholder="Type something"
			bind:value
			{glow}
			{type}
			{clearable}
			{invalid}
			{disabled}
		/>
		<p class="text-xs text-[#f2f1ec]/60">Value: {value || "(empty)"}</p>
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
			<span>Type</span>
			<select bind:value={type} class="border-border bg-background rounded-md border px-2 py-1">
				<option value="text">text</option>
				<option value="email">email</option>
				<option value="password">password</option>
			</select>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={clearable} />
			<span>Clearable</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={invalid} />
			<span>Invalid (shakes once)</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={disabled} />
			<span>Disabled</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={rtl} />
			<span>Right to left</span>
		</label>
	</div>
</div>
