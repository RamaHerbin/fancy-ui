<!--
	Segmented — a small row of toggle buttons for a stage's one setting
	(weather, light pattern, glass finish). A labelled group of real buttons;
	`aria-pressed` marks the current choice.
-->
<script lang="ts" generics="T extends string">
	interface Props {
		/** Accessible name of the group. */
		label: string;
		options: readonly { value: T; label: string }[];
		value: T;
		onchange: (value: T) => void;
	}

	let { label, options, value, onchange }: Props = $props();
</script>

<div class="seg" role="group" aria-label={label}>
	{#each options as option (option.value)}
		<button
			type="button"
			aria-pressed={option.value === value}
			onclick={() => onchange(option.value)}>{option.label}</button
		>
	{/each}
</div>

<style>
	.seg {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 4px;
		padding: 4px;
		border-radius: 999px;
		background: rgb(8 12 22 / 0.72);
		box-shadow: inset 0 0 0 1px var(--fx-hairline);
		backdrop-filter: blur(8px);
	}

	button {
		height: 30px;
		padding: 0 14px;
		border-radius: 999px;
		font-size: 13px;
		color: var(--fx-ink-2);
		cursor: pointer;
		transition:
			color 180ms var(--fx-ease),
			background-color 180ms var(--fx-ease),
			box-shadow 180ms var(--fx-ease);
	}

	button:hover {
		color: var(--fx-ink);
	}

	button[aria-pressed="true"] {
		color: #1a1408;
		background: var(--xm-lamp, #f3d4a0);
		box-shadow: 0 0 18px -4px rgb(255 214 150 / 0.55);
	}
</style>
