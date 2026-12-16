/**
 * The contracts between SmokedAccordion, its items, their triggers and regions.
 *
 * The root owns which values are open and the glass; each item registers its
 * element so the root can give it a tile, and republishes its own state to
 * its trigger and region.
 */

import { createInternalContext } from "../../internals/dom/context.js";
import type { SmokedAccordionType } from "./smoked-accordion-core.js";

export type SmokedAccordionHeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export interface SmokedAccordionContext {
	readonly type: SmokedAccordionType;
	readonly headingLevel: SmokedAccordionHeadingLevel;
	/** Every item disabled. */
	readonly disabled: boolean;
	isOpen(value: string): boolean;
	/** The open item of a single accordion that may not collapse. */
	isLocked(value: string): boolean;
	toggle(value: string): void;
	/** Opens `value` if it is closed (find-in-page reached its hidden content). */
	reveal(value: string): void;
	triggerId(value: string): string;
	contentId(value: string): string;
	/** Moves focus for a navigation key pressed on `origin`. Returns whether it was handled. */
	navigate(origin: HTMLElement, key: string): boolean;
	/** Registers an item element; returns the unregister function. */
	register(el: HTMLElement, disabled: () => boolean): () => void;
	/** Whether the item is past the glass cap and draws a CSS tile of its own. */
	isOverflow(el: HTMLElement | null): boolean;
}

export interface SmokedAccordionItemContext {
	readonly value: string;
	readonly open: boolean;
	readonly disabled: boolean;
	readonly locked: boolean;
	readonly triggerId: string;
	readonly contentId: string;
	toggle(): void;
}

export const SMOKED_ACCORDION_KEY =
	createInternalContext<SmokedAccordionContext>("SmokedAccordion");
export const SMOKED_ACCORDION_ITEM_KEY =
	createInternalContext<SmokedAccordionItemContext>("SmokedAccordionItem");
