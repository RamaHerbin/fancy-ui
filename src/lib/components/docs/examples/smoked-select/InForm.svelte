<script lang="ts">
	import { SmokedSelect } from "$lib/fancy-ui/smoked-select";
	import { SmokedButton } from "$lib/fancy-ui/smoked-button";

	const sizes = [
		{ value: "s", label: "Small, 8 oz" },
		{ value: "m", label: "Medium, 12 oz" },
		{ value: "l", label: "Large, 16 oz" },
	];

	// One id per copy of this example on the page.
	const id = $props.id();
	let submitted = $state("");

	function submit(event: SubmitEvent) {
		event.preventDefault();
		const data = new FormData(event.currentTarget as HTMLFormElement);
		submitted = String(data.get("size") ?? "");
	}
</script>

<form
	class="flex min-h-[20rem] w-full max-w-md flex-col gap-3 rounded-3xl bg-[#0b0b10] p-8"
	onsubmit={submit}
	onreset={() => (submitted = "")}
>
	<label for="{id}-size" class="text-sm font-medium text-[#f2f1ec]">Cup size</label>
	<SmokedSelect id="{id}-size" name="size" options={sizes} placeholder="Choose a size" required />
	<div class="mt-auto flex gap-3">
		<SmokedButton type="submit" glow="amber">Order</SmokedButton>
		<SmokedButton type="reset">Reset</SmokedButton>
	</div>
	<p class="text-xs text-[#f2f1ec]/60" role="status">
		{submitted ? `Submitted size=${submitted}` : "Required: submitting empty asks for a size."}
	</p>
</form>
