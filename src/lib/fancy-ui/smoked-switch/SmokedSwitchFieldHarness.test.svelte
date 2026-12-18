<!--
  Test-only rig: publishes a hand-built field context, as a FormField would,
  to prove SmokedSwitch reads it. Not exported, not collected by Vitest.
-->
<script lang="ts">
	import { setContext } from "svelte";
	import SmokedSwitch from "./SmokedSwitch.svelte";
	import { FIELD_KEY, type FieldContext } from "../_internals/field.svelte.js";

	interface Props {
		context: FieldContext;
	}

	let { context }: Props = $props();

	// svelte-ignore state_referenced_locally
	setContext(FIELD_KEY, context);
</script>

<!-- Own props that disagree with the context: the context must win. -->
<SmokedSwitch id="own-id" disabled={false} label="Field" />
