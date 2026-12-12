<script lang="ts">
	import { SmokedSelect } from "$lib/fancy-ui/smoked-select";

	const zones = [
		{ value: "utc", label: "UTC" },
		{ value: "paris", label: "Europe/Paris (UTC+1)" },
		{ value: "tokyo", label: "Asia/Tokyo (UTC+9)" },
		{ value: "sao-paulo", label: "America/Sao_Paulo (UTC−3)" },
	];
</script>

<!-- A list wider than its button follows `align`; `side="top"` opens upward. -->
<div
	class="flex min-h-[22rem] w-full flex-col items-center justify-between gap-10 rounded-3xl bg-[#0b0b10] px-6 py-10 sm:flex-row sm:items-end"
>
	<SmokedSelect class="w-36" options={zones} value="utc" label="Time zone, aligned to the start" />
	<SmokedSelect
		class="w-36"
		options={zones}
		value="paris"
		align="end"
		side="top"
		label="Time zone, opening upward"
		glow="cyan"
	/>
</div>
