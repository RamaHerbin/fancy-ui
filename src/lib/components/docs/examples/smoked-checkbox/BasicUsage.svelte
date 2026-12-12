<script lang="ts">
	import { SmokedCheckbox } from "$lib/fancy-ui/smoked-checkbox";

	let checked = $state(true);
</script>

<div class="flex w-full items-center justify-center p-10">
	<SmokedCheckbox bind:checked>Remember this device</SmokedCheckbox>
</div>
