<script lang="ts">
	import { SmokedButton } from "$lib/fancy-ui/smoked-button";
	import { SmokedToaster, smokedToast } from "$lib/fancy-ui/smoked-toast";

	let count = 0;

	function notify() {
		count += 1;
		smokedToast(`Draft ${count} saved`, {
			description: "Your changes are safe; you can close this tab.",
		});
	}
</script>

<div class="flex w-full flex-wrap items-center justify-center gap-3 px-4 py-12">
	<SmokedButton onclick={notify}>Save draft</SmokedButton>
	<SmokedButton
		onclick={() => smokedToast.success("Published", { description: "Live at /blog/night-glass" })}
	>
		Publish
	</SmokedButton>
	<SmokedButton
		onclick={() =>
			smokedToast.error("Could not sync", { description: "Check your connection and try again." })}
	>
		Fail
	</SmokedButton>
</div>

<SmokedToaster />
