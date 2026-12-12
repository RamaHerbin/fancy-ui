import { createInternalContext } from "../../internals/dom/context.js";
import type { SmokedGroupOrientation } from "./smoked-group-core.js";

export type SmokedGroupSize = "sm" | "md" | "lg";

/** What a SmokedGroup publishes to its items. */
export interface SmokedGroupContext {
	readonly orientation: SmokedGroupOrientation;
	readonly size: SmokedGroupSize;
	readonly toolbar: boolean;
	/**
	 * Join the glass body. `disabled` is read reactively. Returns the function
	 * that leaves it.
	 */
	register(el: HTMLElement, disabled: () => boolean): () => void;
	/**
	 * In toolbar mode, whether this item holds the single tab stop. True for
	 * every item (and for a not-yet-mounted `null`) while no item has
	 * registered, so the server markup keeps the toolbar reachable.
	 */
	isTabStop(el: HTMLElement | null): boolean;
	/** Past the shape cap: this item draws its own CSS glass. */
	isOverflow(el: HTMLElement): boolean;
	/** An item took focus (moves the roving tab stop in toolbar mode). */
	focused(el: HTMLElement): void;
}

export const SMOKED_GROUP_KEY = createInternalContext<SmokedGroupContext>("SmokedGroup");
