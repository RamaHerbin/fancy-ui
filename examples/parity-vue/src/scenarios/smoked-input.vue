<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-input/BasicUsage.svelte: the field reads the page behind it.
import { ref } from "vue";
import { SmokedInput } from "fancy-ui-vue";

const email = ref("night@shift.dev");
</script>

<template>
	<div
		class="relative isolate flex w-full items-center justify-center overflow-hidden rounded-3xl bg-[#ecebe6] px-6 py-16 sm:px-10 dark:bg-[#0b0b10]"
	>
		<div aria-hidden="true" class="pointer-events-none absolute inset-0 -z-10 select-none">
			<div
				class="absolute top-[10%] left-[8%] size-48 rounded-full bg-[#8b5cf6] opacity-80 blur-3xl"
			></div>
			<div
				class="absolute right-[6%] bottom-[4%] size-56 rounded-full bg-[#22d3ee] opacity-60 blur-3xl"
			></div>
			<p
				class="absolute bottom-4 left-[10%] text-[5rem] leading-none font-semibold tracking-tighter text-[#1b1a17]/80 sm:text-[7rem] dark:text-[#f2f1ec]/70"
			>
				sign in
			</p>
		</div>

		<div class="flex w-full max-w-sm flex-col gap-2">
			<label
				for="smoked-input-email"
				class="text-sm font-medium text-[#1b1a17] dark:text-[#f2f1ec]"
			>
				Email
			</label>
			<SmokedInput
				id="smoked-input-email"
				v-model:value="email"
				type="email"
				autocomplete="email"
				placeholder="you@example.com"
				backdrop="page"
			/>
		</div>
	</div>
</template>
