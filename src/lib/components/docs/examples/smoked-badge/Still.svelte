<script lang="ts">
	import { SmokedBadge } from "$lib/fancy-ui/smoked-badge";
</script>

<div class="flex w-full flex-wrap items-center justify-center gap-4 p-10">
	<SmokedBadge flow={false}>Still</SmokedBadge>
	<SmokedBadge speed={0.5} glow="blue">Slow</SmokedBadge>
	<SmokedBadge speed={2} glow="magenta">Brisk</SmokedBadge>
</div>
