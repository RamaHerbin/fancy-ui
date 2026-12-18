<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";

	export interface SmokedPopoverContentOwnProps {
		/** The panel's content. */
		children?: Snippet;
		/**
		 * Accessible name of the dialog. Without it the dialog is named by the
		 * trigger's text (`aria-labelledby`).
		 */
		label?: string;
		/** Additional CSS classes on the panel (set its width here). */
		class?: string;
		/** Bindable panel element. */
		ref?: HTMLDivElement | null;
	}

	/** Own props plus native `<div>` attributes for the panel; `role`, `id` and `tabindex` stay the component's. */
	export type SmokedPopoverContentProps = SmokedPopoverContentOwnProps &
		Omit<HTMLAttributes<HTMLDivElement>, keyof SmokedPopoverContentOwnProps>;
</script>

<script lang="ts">
	import { getContext } from "svelte";
	import { cn } from "$lib/utils.js";
	import { focusTrap } from "../_internals/focus-trap.js";
	import { dismissable } from "../_internals/dismissable.js";
	import { SMOKED_POPOVER_KEY, type SmokedPopoverContext } from "./types.js";

	let {
		children,
		label,
		class: className = "",
		ref = $bindable(null),
		...rest
	}: SmokedPopoverContentProps = $props();

	const ctx = getContext<SmokedPopoverContext>(SMOKED_POPOVER_KEY);

	$effect(() => {
		ctx.setPanel(ref);
		return () => ctx.setPanel(null);
	});

	// The trap moves focus in when the panel mounts. A panel reopened while it
	// is still retracting is the same element: `rearm` moves focus in again.
	// Focus going back to the trigger is the root's job (it knows whether
	// focus was in the panel when it closed).
	let rearm: (() => void) | null = null;
	let wasOpen = false;
	$effect(() => {
		const isOpen = ctx.open;
		if (isOpen && !wasOpen && ref) rearm?.();
		wasOpen = isOpen;
	});
</script>

{#if ctx.mounted}
	<div
		{...rest}
		bind:this={ref}
		id={ctx.contentId}
		role="dialog"
		aria-label={label}
		aria-labelledby={label ? undefined : ctx.triggerId}
		tabindex="-1"
		class={cn(
			"fancy-smoked-popover-panel w-max max-w-[min(20rem,calc(100vw-32px))] px-[18px] py-4",
			className
		)}
		data-state={ctx.open ? "open" : "closing"}
		data-side={ctx.side}
		data-placed={ctx.panelBox ? "" : undefined}
		inert={!ctx.open}
		style:left={ctx.panelBox ? `${ctx.panelBox.x}px` : undefined}
		style:top={ctx.panelBox ? `${ctx.panelBox.y}px` : undefined}
		use:focusTrap={{
			returnFocus: false,
			onActivate: (_returnNow, rearmTrap) => {
				rearm = rearmTrap;
			},
		}}
		use:dismissable={{
			onDismiss: ctx.close,
			escape: ctx.dismissible,
			outsideClick: ctx.dismissible,
			exclude: () => [ctx.triggerEl],
			active: () => ctx.open,
			keepFocus: ctx.dismissible,
		}}
	>
		{@render children?.()}
	</div>
{/if}

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-popover-panel {
		--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
		--sg-edge-top-16: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.16));
		--sg-ink: light-dark(#17171c, #f2f1ec);
		--sg-line-70: light-dark(rgb(23 23 28 / 0.7), rgb(242 241 236 / 0.7));
		--sg-shadow-50: light-dark(rgb(22 24 36 / 0.16), rgb(0 0 0 / 0.5));
		--sg-sheen-06: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.06));
		--sg-surface-88: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.88));
	}

	.fancy-smoked-popover-panel {
		position: absolute;
		top: 0;
		left: 0;
		box-sizing: border-box;
		border-radius: 18px;
		color: var(--sg-ink);
		font-size: 0.8125rem;
		line-height: 1.5;
		outline: none;
		opacity: 0;
	}

	.fancy-smoked-popover-panel[data-placed][data-state="open"] {
		opacity: 1;
	}

	.fancy-smoked-popover-panel:focus-visible {
		outline: 1.5px solid var(--sg-line-70);
		outline-offset: -5px;
	}

	@media (prefers-reduced-motion: no-preference) {
		/* The content arrives just behind the glass that pours under it, and
		   leaves at once as the glass draws back. */
		.fancy-smoked-popover-panel {
			transition: opacity var(--ft-duration-fast, 150ms)
				var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
		}

		.fancy-smoked-popover-panel[data-placed][data-state="open"] {
			animation: fancy-smoked-popover-in var(--ft-duration-base, 300ms)
				var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1)) var(--ft-duration-micro, 80ms) both;
		}

		.fancy-smoked-popover-panel[data-side="top"] {
			--fancy-smoked-popover-from: 0 6px;
		}

		.fancy-smoked-popover-panel[data-side="left"] {
			--fancy-smoked-popover-from: 6px 0;
		}

		.fancy-smoked-popover-panel[data-side="right"] {
			--fancy-smoked-popover-from: -6px 0;
		}
	}

	@keyframes fancy-smoked-popover-in {
		from {
			opacity: 0;
			translate: var(--fancy-smoked-popover-from, 0 -6px);
		}
	}

	/* CSS glass: on the server, before the first frame, and without WebGL2. */
	:global(.fancy-smoked-popover-host:not([data-glass="on"])) > .fancy-smoked-popover-panel {
		background: linear-gradient(180deg, var(--sg-sheen-06), transparent 45%), var(--sg-surface-88);
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-16),
			inset 0 0 0 1px var(--sg-edge-14),
			0 12px 28px -10px var(--sg-shadow-50);
		-webkit-backdrop-filter: blur(14px) saturate(140%);
		backdrop-filter: blur(14px) saturate(140%);
	}

	@media (forced-colors: active) {
		.fancy-smoked-popover-panel,
		:global(.fancy-smoked-popover-host:not([data-glass="on"])) > .fancy-smoked-popover-panel {
			background: Canvas;
			color: CanvasText;
			border: 1px solid CanvasText;
			box-shadow: none;
			backdrop-filter: none;
		}
	}
</style>
