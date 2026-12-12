<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-input/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import { ref } from "vue";
import { SmokedInput } from "fancy-ui-vue";

const email = ref("night@shift.dev");
</script>

<template>
	<div class="flex w-full items-center justify-center p-10">
		<div class="flex w-full max-w-sm flex-col gap-2">
			<label for="smoked-input-email" class="text-sm font-medium">Email</label>
			<SmokedInput
				id="smoked-input-email"
				v-model:value="email"
				type="email"
				autocomplete="email"
				placeholder="you@example.com"
				backdrop="none"
			/>
		</div>
	</div>
</template>
