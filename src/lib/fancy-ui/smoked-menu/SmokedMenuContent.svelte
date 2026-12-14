<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";

	export interface SmokedMenuContentOwnProps {
		/** Items, checkbox and radio items, labels, separators, groups and submenus. */
		children?: Snippet;
		/** Accessible name of the menu. Without it the menu is named by the trigger. */
		label?: string;
		/** Additional CSS classes on the panel (set a width here). */
		class?: string;
		/** Bindable panel element. */
		ref?: HTMLDivElement | null;
	}

	/** Own props plus native `<div>` attributes for the panel; `role`, `id` and `tabindex` stay the component's. */
	export type SmokedMenuContentProps = SmokedMenuContentOwnProps &
		Omit<HTMLAttributes<HTMLDivElement>, keyof SmokedMenuContentOwnProps>;
</script>

<script lang="ts">
	import { getContext, onDestroy, setContext, tick } from "svelte";
	import { cn } from "$lib/utils.js";
	import { dismissable } from "../_internals/dismissable.js";
	import { createMenuFocus } from "../_internals/menu.svelte.js";
	import { createOpenSubs, handleMenuKey, ownsKey } from "./menu-keys.js";
	import {
		SMOKED_MENU_LEVEL_KEY,
		SMOKED_MENU_ROOT_KEY,
		type SmokedMenuLevel,
		type SmokedMenuRootContext,
	} from "./types.js";

	let {
		children,
		label,
		class: className = "",
		ref = $bindable(null),
		onkeydown,
		...rest
	}: SmokedMenuContentProps = $props();

	const root = getContext<SmokedMenuRootContext>(SMOKED_MENU_ROOT_KEY);

	$effect(() => {
		root.setPanel(ref);
		return () => root.setPanel(null);
	});

	const focus = createMenuFocus({
		get loop() {
			return root.loop;
		},
	});
	onDestroy(() => focus.destroy());
	const subs = createOpenSubs();

	const level: SmokedMenuLevel = {
		get focus() {
			return focus;
		},
		get live() {
			return root.open;
		},
		get glow() {
			return root.glow;
		},
		get backdrop() {
			return root.backdrop;
		},
		get tone() {
			return root.tone;
		},
		get panel() {
			return ref;
		},
		closeAll(options) {
			root.close(options);
		},
		setActive(el) {
			root.setActive(el);
		},
		...subs,
	};
	setContext(SMOKED_MENU_LEVEL_KEY, level);

	// Focus the first (or last) item once the items have registered. A menu
	// reopened while it still retracts is the same panel: focus moves in again.
	$effect(() => {
		if (root.open && ref) {
			const edge = root.focusEdge;
			void tick().then(() => {
				if (root.open) focus.moveToEdge(edge);
			});
		}
	});

	function handleKeydown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		if (ownsKey(event, ref)) {
			handleMenuKey(event, focus, { onTab: () => root.close({ returnFocus: false }) });
		}
		(onkeydown as ((e: typeof event) => void) | null | undefined)?.(event);
	}
</script>

{#if root.mounted}
	<div
		{...rest}
		bind:this={ref}
		id={root.contentId}
		role="menu"
		aria-label={label}
		aria-labelledby={label ? undefined : root.triggerId}
		aria-orientation="vertical"
		tabindex="-1"
		class={cn("fancy-smoked-menu-panel w-max max-w-[calc(100vw-32px)] min-w-[12rem]", className)}
		data-state={root.open ? "open" : "closing"}
		data-side={root.side}
		data-placed={root.panelBox ? "" : undefined}
		inert={!root.open}
		style:left={root.panelBox ? `${root.panelBox.x}px` : undefined}
		style:top={root.panelBox ? `${root.panelBox.y}px` : undefined}
		onkeydown={handleKeydown}
		use:dismissable={{
			onDismiss: () => root.close(),
			exclude: () => [root.triggerEl],
			active: () => root.open,
			keepFocus: true,
		}}
	>
		{@render children?.()}
	</div>
{/if}

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	:global(.fancy-smoked-menu-panel) {
		--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
		--sg-edge-top-16: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.16));
		--sg-ink: light-dark(#17171c, #f2f1ec);
		--sg-shadow-50: light-dark(rgb(22 24 36 / 0.16), rgb(0 0 0 / 0.5));
		--sg-sheen-06: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.06));
		--sg-surface-88: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.88));
	}

	/* Shared by the root panel and every submenu panel. */
	:global(.fancy-smoked-menu-panel) {
		position: absolute;
		top: 0;
		left: 0;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		gap: 1px;
		padding: 6px;
		border-radius: 16px;
		color: var(--sg-ink);
		font-size: 0.8125rem;
		line-height: 1.25;
		outline: none;
		opacity: 0;
	}

	:global(.fancy-smoked-menu-panel[data-placed][data-state="open"]) {
		opacity: 1;
	}

	@media (prefers-reduced-motion: no-preference) {
		:global(.fancy-smoked-menu-panel) {
			transition: opacity var(--ft-duration-fast, 150ms)
				var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
		}

		/* Items arrive just behind the glass that pours under them. */
		:global(.fancy-smoked-menu-panel[data-placed][data-state="open"]) {
			animation: fancy-smoked-menu-in var(--ft-duration-base, 300ms)
				var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1)) var(--ft-duration-micro, 80ms) both;
		}

		:global(.fancy-smoked-menu-panel[data-side="top"]) {
			--fancy-smoked-menu-from: 0 6px;
		}

		:global(.fancy-smoked-menu-panel[data-side="left"]) {
			--fancy-smoked-menu-from: 6px 0;
		}

		:global(.fancy-smoked-menu-panel[data-side="right"]) {
			--fancy-smoked-menu-from: -6px 0;
		}
	}

	@keyframes -global-fancy-smoked-menu-in {
		from {
			opacity: 0;
			translate: var(--fancy-smoked-menu-from, 0 -6px);
		}
	}

	/* CSS glass: on the server, before the first frame, and without WebGL2. */
	:global(.fancy-smoked-menu-host:not([data-glass="on"]) > .fancy-smoked-menu-panel) {
		background: linear-gradient(180deg, var(--sg-sheen-06), transparent 45%), var(--sg-surface-88);
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-16),
			inset 0 0 0 1px var(--sg-edge-14),
			0 12px 28px -10px var(--sg-shadow-50);
		-webkit-backdrop-filter: blur(14px) saturate(140%);
		backdrop-filter: blur(14px) saturate(140%);
	}

	@media (forced-colors: active) {
		:global(.fancy-smoked-menu-panel),
		:global(.fancy-smoked-menu-host:not([data-glass="on"]) > .fancy-smoked-menu-panel) {
			background: Canvas;
			color: CanvasText;
			border: 1px solid CanvasText;
			box-shadow: none;
			backdrop-filter: none;
		}
	}
</style>
