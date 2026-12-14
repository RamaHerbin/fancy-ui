<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLButtonAttributes } from "svelte/elements";

	export interface SmokedMenuSubTriggerOwnProps {
		/** Skipped by the keys and typeahead; the submenu cannot open. */
		disabled?: boolean;
		/** Leading icon. */
		icon?: Snippet;
		/** The row's label. */
		children?: Snippet;
		/** Additional CSS classes on the row. */
		class?: string;
	}

	/** Native `<button>` attributes and listeners go to the row; its ARIA, `id` and `role` stay the component's. */
	export type SmokedMenuSubTriggerProps = SmokedMenuSubTriggerOwnProps &
		Omit<HTMLButtonAttributes, keyof SmokedMenuSubTriggerOwnProps | "role">;
</script>

<script lang="ts">
	import { getContext, onDestroy } from "svelte";
	import ItemShell from "./SmokedMenuItemShell.svelte";
	import { isRtl } from "./menu-keys.js";
	import { SMOKED_MENU_OPEN_INTENT_MS } from "./smoked-menu-core.js";
	import { SMOKED_MENU_SUB_KEY, type SmokedMenuSubContext } from "./types.js";

	let {
		disabled = false,
		icon,
		children,
		class: className = "",
		onmouseenter,
		onmouseleave,
		onkeydown,
		...rest
	}: SmokedMenuSubTriggerProps = $props();

	const sub = getContext<SmokedMenuSubContext>(SMOKED_MENU_SUB_KEY);
	let ref: HTMLButtonElement | null = $state(null);
	let intent: ReturnType<typeof setTimeout> | undefined;

	$effect(() => {
		sub.setTrigger(ref);
		return () => sub.setTrigger(null);
	});
	onDestroy(() => clearTimeout(intent));

	function handleEnter(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		if (!disabled) {
			sub.keepOpen();
			clearTimeout(intent);
			intent = setTimeout(() => sub.openSub(false), SMOKED_MENU_OPEN_INTENT_MS);
		}
		(onmouseenter as ((e: typeof event) => void) | null | undefined)?.(event);
	}

	function handleLeave(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		clearTimeout(intent);
		if (sub.open) sub.scheduleClose();
		(onmouseleave as ((e: typeof event) => void) | null | undefined)?.(event);
	}

	// The key toward the submenu opens it: Right, or Left in a right-to-left menu.
	function handleKeydown(
		event: KeyboardEvent & { currentTarget: EventTarget & HTMLButtonElement }
	) {
		if (!disabled && event.key === (isRtl(ref) ? "ArrowLeft" : "ArrowRight")) {
			event.preventDefault();
			sub.openSub(true);
		}
		(onkeydown as ((e: typeof event) => void) | null | undefined)?.(event);
	}
</script>

<ItemShell
	{...rest}
	bind:ref
	id={sub.triggerId}
	role="menuitem"
	{disabled}
	{icon}
	closeOnSelect={false}
	class={className}
	aria-haspopup="menu"
	aria-expanded={sub.open}
	aria-controls={sub.mounted ? sub.contentId : undefined}
	data-open={sub.open ? "" : undefined}
	onActivate={() => sub.openSub(true)}
	onmouseenter={handleEnter}
	onmouseleave={handleLeave}
	onkeydown={handleKeydown}
>
	{@render children?.()}
	{#snippet trailing()}
		<svg
			class="fancy-smoked-menu-caret"
			data-side={sub.mounted ? sub.side : undefined}
			viewBox="0 0 16 16"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			aria-hidden="true"
		>
			<path d="M6 3.5 10.5 8 6 12.5" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
	{/snippet}
</ItemShell>

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-menu-caret {
		--sg-ink-50: light-dark(rgb(23 23 28 / 0.68), rgb(242 241 236 / 0.5));
	}

	.fancy-smoked-menu-caret {
		flex: none;
		width: 14px;
		height: 14px;
		margin-inline-start: 12px;
		color: var(--sg-ink-50);
	}

	/* Points where the submenu opens: toward the reading end until it has
	   been placed, then toward the side it was placed on. */
	.fancy-smoked-menu-caret[data-side="left"],
	.fancy-smoked-menu-caret:not([data-side]):dir(rtl) {
		transform: scaleX(-1);
	}
</style>
