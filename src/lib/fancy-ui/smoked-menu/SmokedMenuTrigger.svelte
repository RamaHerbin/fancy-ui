<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLButtonAttributes } from "svelte/elements";

	export interface SmokedMenuTriggerOwnProps {
		/** The menu cannot be opened. */
		disabled?: boolean;
		/** The trigger's content: text and icons. */
		children?: Snippet;
		/** Additional CSS classes on the button. */
		class?: string;
		/** Bindable button element. */
		ref?: HTMLButtonElement | null;
	}

	/** Native `<button>` attributes and listeners go to the button; its ARIA, `id` and `type` stay the component's. */
	export type SmokedMenuTriggerProps = SmokedMenuTriggerOwnProps &
		Omit<HTMLButtonAttributes, keyof SmokedMenuTriggerOwnProps>;
</script>

<script lang="ts">
	import { getContext } from "svelte";
	import { cn } from "$lib/utils.js";
	import { SMOKED_MENU_ROOT_KEY, type SmokedMenuRootContext } from "./types.js";

	let {
		disabled = false,
		children,
		class: className = "",
		ref = $bindable(null),
		onclick,
		onkeydown,
		...rest
	}: SmokedMenuTriggerProps = $props();

	const ctx = getContext<SmokedMenuRootContext>(SMOKED_MENU_ROOT_KEY);

	$effect(() => {
		ctx.setTrigger(ref);
		return () => ctx.setTrigger(null);
	});

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		if (disabled) return;
		if (ctx.open) ctx.close();
		else ctx.openWithFocus("first");
		(onclick as ((e: typeof event) => void) | null | undefined)?.(event);
	}

	function handleKeydown(
		event: KeyboardEvent & { currentTarget: EventTarget & HTMLButtonElement }
	) {
		if (!disabled) {
			switch (event.key) {
				case "Enter":
				case " ":
				case "ArrowDown":
					event.preventDefault();
					ctx.openWithFocus("first");
					break;
				case "ArrowUp":
					event.preventDefault();
					ctx.openWithFocus("last");
					break;
			}
		}
		(onkeydown as ((e: typeof event) => void) | null | undefined)?.(event);
	}
</script>

<button
	{...rest}
	bind:this={ref}
	id={ctx.triggerId}
	type="button"
	{disabled}
	class={cn("fancy-smoked-menu-trigger", className)}
	aria-haspopup="menu"
	aria-expanded={ctx.open}
	aria-controls={ctx.mounted ? ctx.contentId : undefined}
	data-state={ctx.open ? "open" : "closed"}
	style:left={ctx.triggerBox ? `${ctx.triggerBox.x}px` : undefined}
	style:top={ctx.triggerBox ? `${ctx.triggerBox.y}px` : undefined}
	onclick={handleClick}
	onkeydown={handleKeydown}
>
	{@render children?.()}
</button>

<style>
	.fancy-smoked-menu-trigger {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.5em;
		height: 2.75rem;
		padding-inline: 1.25rem;
		margin: 0;
		border: 0;
		border-radius: 9999px;
		background: transparent;
		color: #f2f1ec;
		font: inherit;
		font-size: 0.875rem;
		font-weight: 500;
		letter-spacing: -0.01em;
		white-space: nowrap;
		cursor: pointer;
		user-select: none;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	:global(.fancy-smoked-menu-host[data-mounted]) > .fancy-smoked-menu-trigger {
		position: absolute;
	}

	.fancy-smoked-menu-trigger:disabled {
		cursor: not-allowed;
		opacity: 0.45;
	}

	/* The focus ring sits on the real element: an ivory line with a dark halo
	   either side, so it reads over light and dark pages alike. */
	.fancy-smoked-menu-trigger:focus-visible {
		outline: 2px solid #f2f1ec;
		outline-offset: 3px;
		box-shadow: 0 0 0 6px rgb(16 16 20 / 0.55);
	}

	/* CSS glass: on the server, before the first frame, and without WebGL2. */
	:global(.fancy-smoked-menu-host:not([data-glass="on"])) > .fancy-smoked-menu-trigger {
		background:
			linear-gradient(180deg, rgb(255 255 255 / 0.07), transparent 45%), rgb(16 16 20 / 0.84);
		box-shadow:
			inset 0 1px 0 rgb(242 241 236 / 0.2),
			inset 0 0 0 1px rgb(242 241 236 / 0.16),
			0 8px 20px -8px rgb(0 0 0 / 0.5);
		-webkit-backdrop-filter: blur(12px) saturate(140%);
		backdrop-filter: blur(12px) saturate(140%);
	}

	@media (hover: hover) and (pointer: fine) {
		:global(.fancy-smoked-menu-host:not([data-glass="on"]))
			> .fancy-smoked-menu-trigger:not(:disabled):hover {
			background:
				linear-gradient(180deg, rgb(255 255 255 / 0.1), transparent 45%), rgb(22 22 27 / 0.86);
		}
	}

	:global(.fancy-smoked-menu-host:not([data-glass="on"]))
		> .fancy-smoked-menu-trigger:focus-visible {
		box-shadow:
			inset 0 1px 0 rgb(242 241 236 / 0.2),
			inset 0 0 0 1px rgb(242 241 236 / 0.16),
			0 0 0 6px rgb(16 16 20 / 0.55);
	}

	@media (forced-colors: active) {
		.fancy-smoked-menu-trigger,
		:global(.fancy-smoked-menu-host:not([data-glass="on"])) > .fancy-smoked-menu-trigger {
			background: ButtonFace;
			color: ButtonText;
			border: 1px solid ButtonText;
			box-shadow: none;
			backdrop-filter: none;
		}

		.fancy-smoked-menu-trigger:focus-visible {
			outline-color: Highlight;
		}
	}
</style>
