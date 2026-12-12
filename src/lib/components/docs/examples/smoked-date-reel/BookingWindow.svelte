<script lang="ts">
	import { SmokedDateReel } from "$lib/fancy-ui/smoked-date-reel";

	let date = $state<Date | string | null>("2027-01-10");
	let time = $state<Date | string | null>("09:00");
</script>

<div class="flex w-full flex-wrap items-center justify-center gap-6 p-10">
	<SmokedDateReel
		bind:value={date}
		min="2027-01-04"
		max="2027-03-28"
		locale="en-GB"
		glow="cyan"
		aria-label="Check-in date"
	/>
	<SmokedDateReel
		bind:value={time}
		mode="time"
		min="08:00"
		max="18:30"
		minuteStep={15}
		glow="cyan"
		aria-label="Arrival time"
	/>
</div>
