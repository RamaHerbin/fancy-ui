<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-sweep/BasicUsage.svelte (the sweep draws only while it runs, so the capture is the page at rest).
import { ref } from "vue";
import { smokedSweep } from "fancy-ui-vue";

const pages = [
	{ title: "Chapter one", body: "Turn the page: the glass covers the screen while it changes." },
	{ title: "Chapter two", body: "The page changed under the glass, then the glass moved on." },
];

const current = ref(0);
const busy = ref(false);

async function next() {
	busy.value = true;
	try {
		await smokedSweep({
			onCovered: () => {
				current.value = (current.value + 1) % pages.length;
			},
		});
	} finally {
		busy.value = false;
	}
}
</script>

<template>
	<div
		class="flex h-80 w-full flex-col items-center justify-center gap-4 rounded-2xl border border-white/10 bg-[#121018] p-6 text-center text-[#f2f1ec]"
	>
		<h3 class="text-3xl font-semibold tracking-tight">{{ pages[current]!.title }}</h3>
		<p class="max-w-sm text-sm text-[#f2f1ec]/60">{{ pages[current]!.body }}</p>
		<button
			type="button"
			class="rounded-full bg-[#f2f1ec] px-4 py-2 text-sm font-medium text-[#121018] disabled:opacity-60"
			:disabled="busy"
			@click="next"
		>
			Next page
		</button>
	</div>
</template>
