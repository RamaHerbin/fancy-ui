<script lang="ts">
	import { SmokedDateReel } from "$lib/fancy-ui/smoked-date-reel";

	let value = $state<Date | string | null>("2026-12-31T21:30");
</script>

<div class="flex w-full items-center justify-center p-10">
	<SmokedDateReel
		bind:value
		mode="datetime"
		hour12
		minuteStep={5}
		locale="en-US"
		glow="amber"
		aria-label="Departure"
	/>
</div>
