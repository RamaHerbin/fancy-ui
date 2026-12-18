<script lang="ts">
	import { GiftReveal } from "$lib/fancy-ui/gift-reveal";
</script>

<!-- A festive palette, opened once: the coupon stays out. -->
<div class="flex justify-center py-6">
	<GiftReveal
		once
		color="#8f1d2c"
		ribbonColor="#e6c27a"
		glowColor="#ffcf7a"
		label="Open your surprise"
	>
		<div
			class="bg-card text-card-foreground w-56 rounded-xl border border-dashed p-4 text-center shadow-lg"
		>
			<p class="text-muted-foreground text-[0.65rem] tracking-[0.2em] uppercase">Coupon</p>
			<p class="mt-1 text-2xl font-semibold tracking-tight">20% off</p>
			<p class="mt-2 font-mono text-xs">WINTER-20</p>
		</div>
	</GiftReveal>
</div>
