<script lang="ts">
	import { SmokedSelect } from "$lib/fancy-ui/smoked-select";

	const roasts = [
		{ value: "light", label: "Light roast" },
		{ value: "medium", label: "Medium roast" },
		{ value: "dark", label: "Dark roast" },
		{ value: "espresso", label: "Espresso" },
		{ value: "decaf", label: "Decaf", disabled: true },
	];

	let value = $state("");
</script>

<!-- The list is not portalled: leave room under the button for it. -->
<div
	class="relative isolate flex min-h-[24rem] w-full justify-center overflow-hidden rounded-3xl bg-[#ecebe6] px-6 pt-12 pb-6 sm:px-10 dark:bg-[#0b0b10]"
>
	<div aria-hidden="true" class="pointer-events-none absolute inset-0 -z-10 select-none">
		<div
			class="absolute top-[8%] right-[12%] size-56 rounded-full bg-[#22d3ee] opacity-60 blur-3xl"
		></div>
		<div
			class="absolute bottom-[4%] left-[6%] size-64 rounded-full bg-[#f5b544] opacity-70 blur-3xl"
		></div>
		<p
			class="absolute right-[6%] bottom-4 text-[5rem] leading-none font-semibold tracking-tighter text-[#1b1a17]/80 sm:text-[7rem] dark:text-[#f2f1ec]/70"
		>
			brew
		</p>
	</div>

	<div class="flex w-full max-w-[16rem] flex-col gap-3">
		<SmokedSelect
			options={roasts}
			bind:value
			label="Roast"
			placeholder="Pick a roast"
			backdrop="page"
		/>
		<p class="text-xs text-[#1b1a17]/70 dark:text-[#f2f1ec]/60">
			Value: {value || "nothing yet"}
		</p>
	</div>
</div>
