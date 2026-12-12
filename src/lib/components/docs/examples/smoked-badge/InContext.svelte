<script lang="ts">
	import { SmokedBadge } from "$lib/fancy-ui/smoked-badge";

	const rows = [
		{ name: "Edge cache", note: "Rolled out to every region", badge: "Live", glow: "green" },
		{ name: "Image pipeline", note: "Behind a flag for now", badge: "Beta", glow: "cyan" },
		{ name: "Audit log export", note: "Reaches you next month", badge: "Soon", glow: "amber" },
	];
</script>

<div class="flex w-full justify-center p-8">
	<ul class="w-full max-w-md divide-y divide-white/10 rounded-2xl bg-[#0c0c10] px-5 text-[#f2f1ec]">
		{#each rows as row (row.name)}
			<li class="flex items-center justify-between gap-4 py-4">
				<div class="min-w-0">
					<p class="text-sm font-medium">{row.name}</p>
					<p class="text-xs text-[#f2f1ec]/60">{row.note}</p>
				</div>
				<SmokedBadge glow={row.glow} size="sm">{row.badge}</SmokedBadge>
			</li>
		{/each}
	</ul>
</div>
