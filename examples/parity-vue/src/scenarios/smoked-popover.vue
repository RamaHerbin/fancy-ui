<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-popover/BasicUsage.svelte: the panel reads the page behind it.
import { ref } from "vue";
import { SmokedPopover, SmokedPopoverTrigger, SmokedPopoverContent } from "fancy-ui-vue";

const open = ref(false);
const copied = ref(false);
</script>

<template>
	<div
		class="relative isolate flex min-h-[24rem] w-full justify-center overflow-hidden rounded-3xl bg-[#ecebe6] px-6 pt-14 pb-6 sm:px-10 dark:bg-[#0b0b10]"
	>
		<div aria-hidden="true" class="pointer-events-none absolute inset-0 -z-10 select-none">
			<div
				class="absolute top-[8%] left-[12%] size-56 rounded-full bg-[#22d3ee] opacity-60 blur-3xl"
			></div>
			<div
				class="absolute right-[6%] bottom-[4%] size-64 rounded-full bg-[#8b5cf6] opacity-70 blur-3xl"
			></div>
			<p
				class="absolute bottom-4 left-[6%] text-[5rem] leading-none font-semibold tracking-tighter text-[#1b1a17]/80 sm:text-[7rem] dark:text-[#f2f1ec]/70"
			>
				share
			</p>
		</div>

		<SmokedPopover v-model:open="open" backdrop="page" :on-open-change="() => (copied = false)">
			<SmokedPopoverTrigger>Share</SmokedPopoverTrigger>
			<SmokedPopoverContent class="w-72">
				<p class="font-medium text-[#f2f1ec]">Share this board</p>
				<p class="mt-1 text-[#f2f1ec]/70">
					Anyone with the link can view it. Editing stays with you.
				</p>
				<div class="mt-4 flex items-center gap-2">
					<input
						readonly
						value="fancy.ui/b/night-glass"
						aria-label="Board link"
						class="h-9 min-w-0 flex-1 rounded-full border border-[#f2f1ec]/15 bg-black/25 px-3 text-xs text-[#f2f1ec]/85 outline-none focus-visible:border-[#f2f1ec]/60"
					/>
					<button
						type="button"
						class="h-9 rounded-full bg-[#f2f1ec] px-4 text-xs font-medium text-[#101014] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2f1ec]"
						@click="copied = true"
					>
						{{ copied ? "Copied" : "Copy" }}
					</button>
				</div>
			</SmokedPopoverContent>
		</SmokedPopover>
	</div>
</template>
