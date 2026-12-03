<script lang="ts">
	import { StringLights, type StringLightsPattern } from "$lib/fancy-ui/string-lights";

	const patterns: { value: StringLightsPattern; label: string }[] = [
		{ value: "wave", label: "Wave: a pulse runs along the string" },
		{ value: "alternate", label: "Alternate: odd and even bulbs take turns" },
		{ value: "breathe", label: "Breathe: every bulb dims and brightens together" },
		{ value: "twinkle", label: "Twinkle: each bulb flickers on its own" },
		{ value: "steady", label: "Steady: always on" },
	];
</script>

<div class="flex w-full flex-col gap-6 rounded-xl bg-neutral-950 px-6 py-6 text-neutral-200">
	{#each patterns as p (p.value)}
		<div>
			<p class="mb-1 text-xs text-neutral-400">{p.label}</p>
			<StringLights pattern={p.value} count={12} sag={24} size={10} />
		</div>
	{/each}
</div>
