<script lang="ts">
	import { SmokedButton } from "$lib/fancy-ui/smoked-button";
	import { SmokedToaster, smokedToast } from "$lib/fancy-ui/smoked-toast";

	let archived = $state(0);

	function archive() {
		archived += 1;
		const id = smokedToast("Conversation archived", {
			duration: 8000,
			action: {
				label: "Undo",
				onClick: () => {
					archived -= 1;
					smokedToast.dismiss(id);
				},
			},
		});
	}
</script>

<div class="flex w-full flex-col items-center justify-center gap-3 px-4 py-12">
	<SmokedButton onclick={archive}>Archive</SmokedButton>
	<p class="text-muted-foreground text-xs">Archived: {archived}</p>
</div>

<SmokedToaster />
