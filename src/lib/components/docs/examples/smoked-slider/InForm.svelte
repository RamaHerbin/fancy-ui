<script lang="ts">
	import { SmokedSlider } from "$lib/fancy-ui/smoked-slider";

	let sent = $state<string | null>(null);

	function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		const data = new FormData(event.currentTarget as HTMLFormElement);
		sent = `brightness=${data.get("brightness")}`;
	}
</script>

<form class="flex w-full flex-col items-center gap-4 p-10" {onsubmit}>
	<label for="smoked-slider-brightness" class="text-sm">Brightness</label>
	<SmokedSlider
		id="smoked-slider-brightness"
		name="brightness"
		value={70}
		glow="cyan"
		class="max-w-sm"
	/>
	<button
		type="submit"
		class="border-border hover:bg-muted rounded-md border px-3 py-1.5 text-sm text-current"
	>
		Save
	</button>
	<p class="text-muted-foreground text-xs" aria-live="polite">
		{sent ?? "The range input is a native form field."}
	</p>
</form>
