// Keyboard for one level of SmokedMenu (the root panel or a submenu), shared
// by SmokedMenuContent and SmokedMenuSubContent, plus the open-submenu
// registry each level keeps. Framework-free.

import type { MenuFocusState } from "../_internals/menu.svelte.js";

/**
 * Whether a key event belongs to `panel` itself rather than to a submenu
 * nested inside it. Submenus are rendered inside their parent panel (one
 * piece of glass each, never portalled), so their key events bubble through
 * it: each level only answers for its own items.
 */
export function ownsKey(event: Event, panel: HTMLElement | null): boolean {
	const target = event.target as Element | null;
	return !!panel && target?.closest?.('[role="menu"]') === panel;
}

/** Whether `el` lays out right to left. */
export function isRtl(el: Element | null): boolean {
	if (!el) return false;
	const view = el.ownerDocument.defaultView;
	return view?.getComputedStyle(el).direction === "rtl";
}

/**
 * ArrowUp/Down, Home/End and typeahead move real DOM focus through the
 * level's items; Tab calls `onTab` and is left to the browser.
 */
export function handleMenuKey(
	event: KeyboardEvent,
	focus: MenuFocusState,
	options: { onTab?: () => void } = {}
): void {
	switch (event.key) {
		case "ArrowDown":
			event.preventDefault();
			focus.move(1);
			return;
		case "ArrowUp":
			event.preventDefault();
			focus.move(-1);
			return;
		case "Home":
		case "PageUp":
			event.preventDefault();
			focus.moveToEdge("first");
			return;
		case "End":
		case "PageDown":
			event.preventDefault();
			focus.moveToEdge("last");
			return;
		case "Tab":
			options.onTab?.();
			return;
		default:
			if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
				// Space activates the focused item: never a typeahead character.
				if (event.key === " ") return;
				focus.typeahead(event.key);
			}
	}
}

/** One level's open submenus, keyed by their trigger rows: one open at a time. */
export function createOpenSubs(): {
	registerOpenSub(trigger: HTMLElement, close: () => void): () => void;
	closeSiblingSubs(except: HTMLElement): void;
} {
	const open = new Map<HTMLElement, () => void>();
	return {
		registerOpenSub(trigger, close) {
			open.set(trigger, close);
			return () => {
				if (open.get(trigger) === close) open.delete(trigger);
			};
		},
		closeSiblingSubs(except) {
			for (const [trigger, close] of open) if (trigger !== except) close();
		},
	};
}
