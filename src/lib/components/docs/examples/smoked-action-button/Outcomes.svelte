<script lang="ts">
	import { SmokedActionButton } from "$lib/fancy-ui/smoked-action-button";

	const succeed = () => new Promise((resolve) => setTimeout(resolve, 1500));
	const fail = () =>
		new Promise((_, reject) => setTimeout(() => reject(new Error("offline")), 1500));
</script>

<div class="flex w-full flex-wrap items-center justify-center gap-x-14 gap-y-6 p-10">
	<SmokedActionButton onAction={succeed} glow="green" pendingLabel="Saving" successLabel="Saved">
		Save
	</SmokedActionButton>
	<SmokedActionButton onAction={fail} glow="cyan" pendingLabel="Syncing" errorLabel="Offline">
		Sync now
	</SmokedActionButton>
</div>
