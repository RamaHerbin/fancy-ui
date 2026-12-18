<script lang="ts">
	import { SmokedActionButton } from "$lib/fancy-ui/smoked-action-button";

	const send = () => new Promise((resolve) => setTimeout(resolve, 2200));
</script>

<div class="flex w-full flex-wrap items-center justify-center gap-x-14 gap-y-6 p-10">
	<SmokedActionButton
		onAction={send}
		size="lg"
		glow="blue"
		pendingLabel="Sending"
		successLabel="Sent"
	>
		Send invite
		{#snippet icon()}
			<svg
				viewBox="0 0 16 16"
				fill="none"
				stroke="currentColor"
				stroke-width="1.5"
				stroke-linecap="round"
				stroke-linejoin="round"
			>
				<path d="M14 2 7 9M14 2l-4.5 12L7 9 2 6.5 14 2Z" />
			</svg>
		{/snippet}
	</SmokedActionButton>
	<SmokedActionButton onAction={send} size="sm" glow="amber" successLabel="Copied">
		Copy link
	</SmokedActionButton>
</div>
