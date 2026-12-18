<script lang="ts">
	import { SmokedButton } from "$lib/fancy-ui/smoked-button";

	let saving = $state(false);

	function save() {
		saving = true;
		setTimeout(() => (saving = false), 1600);
	}
</script>

<div class="flex w-full flex-wrap items-center justify-center gap-6 p-10">
	<SmokedButton glow="green" loading={saving} onclick={save}>
		{saving ? "Saving" : "Save draft"}
	</SmokedButton>
	<SmokedButton href="#states" glow="cyan">Read the guide</SmokedButton>
	<SmokedButton disabled>Unavailable</SmokedButton>
</div>
