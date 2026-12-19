<script lang="ts">
	import { MoltenSwitch } from "$lib/fancy-ui/molten-switch";

	let sm = $state(true);
	let md = $state(false);
	let lg = $state(true);
</script>

<div class="flex w-full flex-wrap items-center justify-center gap-10 p-16">
	<MoltenSwitch bind:checked={sm} size="sm" hueChecked={196} label="Small">Small</MoltenSwitch>
	<MoltenSwitch bind:checked={md} size="md" hueChecked={110} label="Medium">Medium</MoltenSwitch>
	<MoltenSwitch bind:checked={lg} size="lg" hueChecked={38} label="Large">Large</MoltenSwitch>
</div>
