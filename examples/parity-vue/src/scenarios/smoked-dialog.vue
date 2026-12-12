<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-dialog/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import { ref } from "vue";
import {
	SmokedDialog,
	SmokedDialogClose,
	SmokedDialogContent,
	SmokedDialogDescription,
	SmokedDialogTitle,
	SmokedDialogTrigger,
} from "fancy-ui-vue";

const open = ref(false);
</script>

<template>
	<div class="flex min-h-[20rem] w-full items-center justify-center p-8">
		<SmokedDialog v-model:open="open">
			<SmokedDialogTrigger>Share the board</SmokedDialogTrigger>
			<SmokedDialogContent backdrop="none">
				<SmokedDialogTitle>Share “Night shift”</SmokedDialogTitle>
				<SmokedDialogDescription>
					Anyone with the link can view the board. Editors can move cards and leave notes.
				</SmokedDialogDescription>
				<div class="mt-3 flex justify-end gap-2">
					<SmokedDialogClose size="sm">Not now</SmokedDialogClose>
					<SmokedDialogClose size="sm" glow="cyan">Copy link</SmokedDialogClose>
				</div>
			</SmokedDialogContent>
		</SmokedDialog>
	</div>
</template>
