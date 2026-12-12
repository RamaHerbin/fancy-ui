<script lang="ts">
	import { SmokedDateReel } from "$lib/fancy-ui/smoked-date-reel";

	let value = $state<Date | string | null>("2026-12-24");
</script>

<div class="flex w-full flex-col items-center justify-center gap-4 p-10">
	<SmokedDateReel bind:value aria-label="Delivery date" />
	<p class="text-muted-foreground text-xs" aria-live="polite">
		{value instanceof Date ? value.toDateString() : value}
	</p>
</div>
