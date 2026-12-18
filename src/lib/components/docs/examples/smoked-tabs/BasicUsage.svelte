<script lang="ts">
	import { SmokedTabs } from "$lib/fancy-ui/smoked-tabs";

	let value = $state("week");
</script>

<div class="flex w-full items-center justify-center p-10">
	<SmokedTabs
		bind:value
		label="Range"
		options={[
			{ value: "day", label: "Day" },
			{ value: "week", label: "Week" },
			{ value: "month", label: "Month" },
			{ value: "year", label: "Year" },
		]}
	/>
</div>
