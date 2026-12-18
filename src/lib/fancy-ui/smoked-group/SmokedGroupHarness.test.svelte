<!--
  Test-only rig: a SmokedGroup with a given number of items, one of which can
  be disabled. Not exported, not collected by Vitest (it runs *.test.ts only).
-->
<script lang="ts">
	import SmokedGroup from "./SmokedGroup.svelte";
	import SmokedGroupItem from "./SmokedGroupItem.svelte";
	import type { SmokedGroupOrientation } from "./smoked-group-core.js";

	interface Props {
		count?: number;
		disabledIndex?: number;
		toolbar?: boolean;
		orientation?: SmokedGroupOrientation;
		glow?: string;
		tone?: "auto" | "night" | "day";
	}

	let { count = 3, disabledIndex = -1, toolbar = false, orientation, glow, tone }: Props = $props();
</script>

<SmokedGroup label="Transport" {toolbar} {orientation} {glow} {tone}>
	{#each Array.from({ length: count }, (_, i) => i) as i (i)}
		<SmokedGroupItem disabled={i === disabledIndex}>Item {i}</SmokedGroupItem>
	{/each}
</SmokedGroup>
