<script lang="ts">
	import { MoltenSwitch } from "$lib/fancy-ui/molten-switch";

	let checked = $state(false);
</script>

<div class="flex w-full items-center justify-center p-16">
	<MoltenSwitch bind:checked label="Notifications" />
</div>
