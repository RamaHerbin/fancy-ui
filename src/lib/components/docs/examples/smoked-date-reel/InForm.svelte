<script lang="ts">
	import { SmokedDateReel } from "$lib/fancy-ui/smoked-date-reel";

	let sent = $state<string | null>(null);

	function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		const data = new FormData(event.currentTarget as HTMLFormElement);
		sent = `birthday=${data.get("birthday")}`;
	}
</script>

<form class="flex w-full flex-col items-center gap-4 p-10" {onsubmit} onreset={() => (sent = null)}>
	<span id="birthday-label" class="text-sm font-medium">Birthday</span>
	<SmokedDateReel
		name="birthday"
		value="1990-06-15"
		required
		max={new Date()}
		locale="en-GB"
		aria-labelledby="birthday-label"
	/>
	<div class="flex gap-2">
		<button
			type="submit"
			class="border-border hover:bg-muted rounded-md border px-3 py-1.5 text-sm text-current"
		>
			Save
		</button>
		<button
			type="reset"
			class="border-border hover:bg-muted rounded-md border px-3 py-1.5 text-sm text-current"
		>
			Reset
		</button>
	</div>
	<p class="text-muted-foreground text-xs" aria-live="polite">
		{sent ? `Form sent with ${sent}` : ""}
	</p>
</form>
