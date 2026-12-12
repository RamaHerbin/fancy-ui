<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLButtonAttributes } from "svelte/elements";

	/** Internal: the row every SmokedMenu item kind renders. */
	export interface SmokedMenuItemShellProps extends Omit<
		HTMLButtonAttributes,
		"role" | "disabled" | "children"
	> {
		role: "menuitem" | "menuitemcheckbox" | "menuitemradio";
		/** `aria-checked` for checkbox and radio items. */
		checked?: boolean;
		/** Leading mark drawn while checked. */
		indicator?: "check" | "dot";
		disabled?: boolean;
		variant?: "default" | "destructive";
		shortcut?: string;
		closeOnSelect?: boolean;
		onActivate?: () => void;
		icon?: Snippet;
		trailing?: Snippet;
		children?: Snippet;
		class?: string;
		ref?: HTMLButtonElement | null;
	}
</script>

<script lang="ts">
	import { getContext } from "svelte";
	import { cn } from "$lib/utils.js";
	import { SMOKED_MENU_LEVEL_KEY, type SmokedMenuLevel } from "./types.js";

	let {
		role,
		checked,
		indicator,
		disabled = false,
		variant = "default",
		shortcut,
		closeOnSelect = true,
		onActivate,
		icon,
		trailing,
		children,
		class: className = "",
		ref = $bindable(null),
		onclick,
		onmouseenter,
		onfocus,
		...rest
	}: SmokedMenuItemShellProps = $props();

	const level = getContext<SmokedMenuLevel>(SMOKED_MENU_LEVEL_KEY);

	$effect(() => {
		if (!ref) return;
		return level.focus.register(ref);
	});

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		if (disabled) return;
		if (ref) level.focus.focusItem(ref);
		onActivate?.();
		if (closeOnSelect) level.closeAll();
		(onclick as ((e: typeof event) => void) | null | undefined)?.(event);
	}

	// Real DOM focus is the highlight in a menu: hovering a row moves focus
	// onto it, so the pointer and the keys always agree on the active row.
	function handleMouseEnter(
		event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }
	) {
		if (!disabled && ref) level.focus.focusItem(ref);
		(onmouseenter as ((e: typeof event) => void) | null | undefined)?.(event);
	}

	function handleFocus(event: FocusEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		level.setActive(ref);
		(onfocus as ((e: typeof event) => void) | null | undefined)?.(event);
	}
</script>

<button
	{...rest}
	bind:this={ref}
	type="button"
	{role}
	tabindex="-1"
	{disabled}
	aria-disabled={disabled ? "true" : undefined}
	aria-checked={role === "menuitem" ? undefined : !!checked}
	data-variant={variant}
	data-state={role === "menuitem" ? undefined : checked ? "checked" : "unchecked"}
	class={cn("fancy-smoked-menu-item", className)}
	onclick={handleClick}
	onmouseenter={handleMouseEnter}
	onfocus={handleFocus}
>
	{#if indicator}
		<span class="fancy-smoked-menu-item-mark" aria-hidden="true">
			{#if checked && indicator === "check"}
				<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8">
					<path d="M3.5 8.4 6.6 11.4 12.5 4.8" stroke-linecap="round" stroke-linejoin="round" />
				</svg>
			{:else if checked}
				<i></i>
			{/if}
		</span>
	{:else if icon}
		<span class="fancy-smoked-menu-item-mark" aria-hidden="true">{@render icon()}</span>
	{/if}
	<span class="fancy-smoked-menu-item-label">{@render children?.()}</span>
	{#if shortcut}
		<kbd class="fancy-smoked-menu-item-shortcut" dir="ltr" aria-hidden="true">{shortcut}</kbd>
	{/if}
	{@render trailing?.()}
</button>

<style>
	.fancy-smoked-menu-item {
		position: relative;
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		height: 34px;
		margin: 0;
		padding-inline: 10px;
		border: 0;
		border-radius: 10px;
		background: transparent;
		color: rgb(242 241 236 / 0.82);
		font: inherit;
		text-align: start;
		white-space: nowrap;
		cursor: pointer;
		user-select: none;
		outline: none;
		-webkit-tap-highlight-color: transparent;
	}

	.fancy-smoked-menu-item:focus {
		color: #f2f1ec;
	}

	.fancy-smoked-menu-item[data-variant="destructive"] {
		color: rgb(253 164 175 / 0.86);
	}

	.fancy-smoked-menu-item[data-variant="destructive"]:focus {
		color: #fecdd3;
	}

	.fancy-smoked-menu-item:disabled {
		color: rgb(242 241 236 / 0.32);
		cursor: default;
	}

	.fancy-smoked-menu-item-mark {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex: none;
		width: 16px;
		height: 16px;
		color: rgb(242 241 236 / 0.7);
	}

	.fancy-smoked-menu-item-mark :global(svg) {
		width: 16px;
		height: 16px;
	}

	.fancy-smoked-menu-item-mark i {
		width: 6px;
		height: 6px;
		border-radius: 9999px;
		background: #f2f1ec;
		box-shadow: 0 0 6px rgb(242 241 236 / 0.6);
	}

	.fancy-smoked-menu-item[aria-checked="true"] .fancy-smoked-menu-item-mark {
		color: #f2f1ec;
	}

	.fancy-smoked-menu-item-label {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.fancy-smoked-menu-item-shortcut {
		margin-inline-start: 18px;
		font: inherit;
		font-size: 11px;
		letter-spacing: 0.04em;
		color: rgb(242 241 236 / 0.46);
		font-variant-numeric: tabular-nums;
	}

	/* CSS glass: the active row is a soft pill of light instead of the lens. */
	:global(.fancy-smoked-menu-host:not([data-glass="on"])) .fancy-smoked-menu-item:focus,
	:global(.fancy-smoked-menu-sub-host:not([data-glass="on"])) .fancy-smoked-menu-item:focus {
		background:
			radial-gradient(120% 140% at 50% 50%, rgb(139 92 246 / 0.28), rgb(139 92 246 / 0.06) 70%),
			rgb(242 241 236 / 0.06);
		box-shadow: inset 0 0 0 1px rgb(242 241 236 / 0.14);
	}

	@media (forced-colors: active) {
		.fancy-smoked-menu-item,
		.fancy-smoked-menu-item-shortcut,
		.fancy-smoked-menu-item-mark {
			color: CanvasText;
		}

		.fancy-smoked-menu-item:focus,
		:global(.fancy-smoked-menu-host:not([data-glass="on"])) .fancy-smoked-menu-item:focus,
		:global(.fancy-smoked-menu-sub-host:not([data-glass="on"])) .fancy-smoked-menu-item:focus {
			background: Highlight;
			color: HighlightText;
			box-shadow: none;
		}

		.fancy-smoked-menu-item:disabled {
			color: GrayText;
		}

		.fancy-smoked-menu-item-mark i {
			background: CanvasText;
			box-shadow: none;
		}
	}
</style>
