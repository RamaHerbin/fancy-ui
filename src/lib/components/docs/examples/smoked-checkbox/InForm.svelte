<script lang="ts">
	import { SmokedCheckbox } from "$lib/fancy-ui/smoked-checkbox";

	let accepted = $state(false);
	let tried = $state(false);
	let sent = $state<string | null>(null);

	function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		if (!accepted) return;
		const data = new FormData(event.currentTarget as HTMLFormElement);
		sent = `terms=${data.get("terms")}`;
	}
</script>

<form class="flex w-full flex-col items-center gap-4 p-10" novalidate {onsubmit}>
	<SmokedCheckbox
		name="terms"
		value="accepted"
		bind:checked={accepted}
		invalid={tried && !accepted}
	>
		I accept the terms
	</SmokedCheckbox>
	<button
		type="submit"
		class="border-border hover:bg-muted rounded-md border px-3 py-1.5 text-sm text-current"
	>
		Continue
	</button>
	<p class="text-muted-foreground text-xs" aria-live="polite">
		{sent ? `Form sent with ${sent}` : tried && !accepted ? "Accept the terms to continue." : ""}
	</p>
</form>
