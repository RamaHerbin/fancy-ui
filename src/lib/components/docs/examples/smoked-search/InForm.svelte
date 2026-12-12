<script lang="ts">
	import { SmokedSearch } from "$lib/fancy-ui/smoked-search";
	import { SmokedButton } from "$lib/fancy-ui/smoked-button";

	const topics = [
		{ value: "glass", label: "Glass" },
		{ value: "grain", label: "Grain" },
		{ value: "gradients", label: "Gradients" },
		{ value: "glow", label: "Glow" },
		{ value: "grid", label: "Grid" },
	];

	let submitted = $state("");

	function submit(event: SubmitEvent) {
		event.preventDefault();
		const data = new FormData(event.currentTarget as HTMLFormElement);
		submitted = String(data.get("q") ?? "");
	}
</script>

<form
	class="flex min-h-[22rem] w-full max-w-md flex-col gap-3 rounded-3xl bg-[#0b0b10] p-8"
	role="search"
	onsubmit={submit}
>
	<label for="smoked-search-topic" class="text-sm font-medium text-[#f2f1ec]">Topic</label>
	<div class="flex items-start gap-3">
		<SmokedSearch id="smoked-search-topic" name="q" items={topics} placeholder="Try “g”" />
		<SmokedButton type="submit" glow="amber">Search</SmokedButton>
	</div>
	<p class="text-xs text-[#f2f1ec]/60" role="status">
		{submitted ? `Submitted q=${submitted}` : "Enter on a row picks it; Enter otherwise submits."}
	</p>
</form>
