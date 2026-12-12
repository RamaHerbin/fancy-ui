<script lang="ts">
	import { SmokedActionButton } from "$lib/fancy-ui/smoked-action-button";

	const publish = () => new Promise((resolve) => setTimeout(resolve, 1800));
</script>

<div class="flex w-full items-center justify-center p-10">
	<SmokedActionButton onAction={publish} pendingLabel="Publishing" successLabel="Published">
		Publish
	</SmokedActionButton>
</div>
