<script lang="ts">
	import { SlideToConfirm } from "$lib/fancy-ui/slide-to-confirm";

	let submitted = $state<string | null>(null);

	function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		const data = new FormData(event.currentTarget as HTMLFormElement);
		submitted = String(data.get("delete") ?? "nothing");
	}
</script>

<form class="flex w-full flex-col items-center gap-4 p-10" {onsubmit}>
	<SlideToConfirm
		name="delete"
		value="project-42"
		submitOnConfirm
		glow="magenta"
		label="Slide to delete project"
		armedLabel="Press again to delete"
		confirmLabel="Deleted"
	/>
	<p class="text-muted-foreground text-xs" aria-live="polite">
		{submitted
			? `Form sent with delete=${submitted}`
			: "The hidden input appears only once confirmed."}
	</p>
</form>
