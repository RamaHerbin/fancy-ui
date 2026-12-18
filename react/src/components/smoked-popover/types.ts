import { createInternalContext } from "../../internals/dom/context.js";
import type { SmokedPopoverBox, SmokedPopoverSide } from "./smoked-popover-core.js";

/**
 * The contract between `SmokedPopover` (which owns the glass view, the open
 * state and the geometry) and its `SmokedPopoverTrigger` and
 * `SmokedPopoverContent`, which render inside the view's host.
 */
export interface SmokedPopoverContext {
	/** Whether the popover is open. */
	readonly open: boolean;
	/** Whether the panel is in the DOM: while open, and while the glass retracts after. */
	readonly mounted: boolean;
	/** Ids wired between the trigger and the panel. */
	readonly contentId: string;
	readonly triggerId: string;
	/** The side the panel opened on (after a flip), or the requested side before it is placed. */
	readonly side: SmokedPopoverSide;
	/** Whether Escape and an outside press close the panel. */
	readonly dismissible: boolean;
	/** Host-local boxes of the trigger and the panel once placed; null while closed or not measured. */
	readonly triggerBox: SmokedPopoverBox | null;
	readonly panelBox: SmokedPopoverBox | null;
	/** The trigger element, once mounted. */
	readonly triggerEl: HTMLElement | null;
	setTrigger(el: HTMLElement | null): void;
	setPanel(el: HTMLElement | null): void;
	toggle(): void;
	close(): void;
}

export const smokedPopoverContext = createInternalContext<SmokedPopoverContext>("SmokedPopover");
