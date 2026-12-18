<script lang="ts">
	import { SmokedInput } from "$lib/fancy-ui/smoked-input";
	import { SmokedButton } from "$lib/fancy-ui/smoked-button";

	let handle = $state("");
	let invalid = $state(false);
	let sent = $state("");

	function submit(event: SubmitEvent) {
		event.preventDefault();
		invalid = !/^[a-z0-9_]{3,15}$/.test(handle);
		if (!invalid) sent = handle;
	}
</script>

<form
	class="flex w-full max-w-sm flex-col gap-3 rounded-3xl bg-[#0b0b10] p-8"
	novalidate
	onsubmit={submit}
>
	<label for="smoked-input-handle" class="text-sm font-medium text-[#f2f1ec]">Handle</label>
	<SmokedInput
		id="smoked-input-handle"
		name="handle"
		placeholder="3 to 15 letters, digits or _"
		bind:value={handle}
		{invalid}
		aria-describedby="smoked-input-handle-hint"
		onValueChange={() => (invalid = false)}
	/>
	<p id="smoked-input-handle-hint" class="text-xs text-[#f2f1ec]/60">
		{invalid ? "Use 3 to 15 lowercase letters, digits or underscores." : "Lowercase only."}
	</p>
	<SmokedButton type="submit" glow="green" class="self-start">Claim handle</SmokedButton>
	<p class="text-xs text-[#f2f1ec]/60" role="status">{sent ? `Claimed @${sent}` : ""}</p>
</form>
