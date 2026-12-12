<script lang="ts">
	import { smokedSweep } from "$lib/fancy-ui/smoked-sweep";

	let article = $state(1);
	let busy = $state(false);
	let controller: AbortController | null = null;

	/** Stands in for a fetch that takes a while. */
	function loadArticle(n: number): Promise<number> {
		return new Promise((resolve) => setTimeout(() => resolve(n), 900));
	}

	async function next() {
		busy = true;
		controller = new AbortController();
		try {
			await smokedSweep({
				direction: "left",
				colors: ["cyan", "blue"],
				signal: controller.signal,
				onCovered: async () => {
					article = await loadArticle(article + 1);
				},
			});
		} catch {
			// Cancelled: the band is gone and the page is as it was.
		} finally {
			busy = false;
			controller = null;
		}
	}
</script>

<div
	class="flex h-72 w-full flex-col items-center justify-center gap-4 rounded-2xl border border-white/10 bg-[#101318] p-6 text-center text-[#f2f1ec]"
>
	<h3 class="text-2xl font-semibold tracking-tight">Article {article}</h3>
	<p class="max-w-sm text-sm text-[#f2f1ec]/60">
		The next article takes about a second to load. The glass holds until it is ready.
	</p>
	<div class="flex gap-2">
		<button
			class="rounded-full bg-[#f2f1ec] px-4 py-2 text-sm font-medium text-[#101318] disabled:opacity-60"
			onclick={next}
			disabled={busy}
		>
			Next article
		</button>
		{#if busy}
			<button
				class="rounded-full border border-white/20 px-4 py-2 text-sm"
				onclick={() => controller?.abort()}
			>
				Cancel
			</button>
		{/if}
	</div>
</div>
