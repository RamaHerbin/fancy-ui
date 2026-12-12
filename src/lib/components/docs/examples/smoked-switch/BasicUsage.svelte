<script lang="ts">
	import { SmokedSwitch } from "$lib/fancy-ui/smoked-switch";

	let checked = $state(true);
</script>

<div class="flex w-full items-center justify-center p-10">
	<SmokedSwitch bind:checked>Night mode</SmokedSwitch>
</div>
