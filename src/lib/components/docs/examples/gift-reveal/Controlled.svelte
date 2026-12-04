<script lang="ts">
	import { GiftReveal } from "$lib/fancy-ui/gift-reveal";

	let open = $state(false);
</script>

<!-- Driven from outside: trigger="manual" leaves the box itself inert to presses. -->
<div class="flex flex-col items-center gap-4 py-6">
	<GiftReveal bind:open trigger="manual" color="#f1ede4" ribbonColor="#b0213a" size={130}>
		<div class="bg-card text-card-foreground w-48 rounded-xl border p-3 text-center shadow-lg">
			<p class="text-sm font-semibold">Unwrapped</p>
			<p class="text-muted-foreground mt-1 text-xs">Opened from the button below.</p>
		</div>
	</GiftReveal>
	<button
		type="button"
		class="bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm font-medium"
		onclick={() => (open = !open)}
	>
		{open ? "Wrap it again" : "Open the gift"}
	</button>
</div>
