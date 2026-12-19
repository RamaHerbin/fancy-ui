<script lang="ts">
	import { MoltenButton } from "$lib/fancy-ui/molten-button";

	let loading = $state(false);

	function save() {
		loading = true;
		setTimeout(() => (loading = false), 1600);
	}
</script>

<div class="flex w-full flex-wrap items-center justify-center gap-10 p-16">
	<MoltenButton {loading} onclick={save}>{loading ? "Saving" : "Save"}</MoltenButton>
	<MoltenButton disabled>Disabled</MoltenButton>
	<MoltenButton href="#states" ribbons={false}>Calm link</MoltenButton>
	<MoltenButton reflection>With reflection</MoltenButton>
</div>
