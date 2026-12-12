<script lang="ts">
	import { SmokedCheckbox } from "$lib/fancy-ui/smoked-checkbox";

	let items = $state([
		{ id: "photos", label: "Photos", checked: true },
		{ id: "videos", label: "Videos", checked: false },
		{ id: "notes", label: "Notes", checked: true },
	]);

	const all = $derived(items.every((i) => i.checked));
	const some = $derived(items.some((i) => i.checked) && !all);
</script>

<div class="flex w-full items-center justify-center p-10">
	<div class="flex flex-col gap-3">
		<SmokedCheckbox
			checked={all}
			indeterminate={some}
			glow="cyan"
			onCheckedChange={(next) => items.forEach((i) => (i.checked = next))}
		>
			Back up everything
		</SmokedCheckbox>
		<div class="flex flex-col gap-3 ps-8">
			{#each items as item (item.id)}
				<SmokedCheckbox bind:checked={item.checked} glow="cyan">{item.label}</SmokedCheckbox>
			{/each}
		</div>
	</div>
</div>
