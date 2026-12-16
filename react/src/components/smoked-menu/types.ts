import { createInternalContext } from "../../internals/dom/context.js";
import type { GlassBackdrop, GlassTone } from "../../internals/glass/glass-engine.js";
import type { MenuFocusState } from "../../internals/menu.js";
import type { SmokedPopoverBox, SmokedPopoverSide } from "../smoked-popover/smoked-popover-core.js";
import type { SmokedMenuSubSide } from "./smoked-menu-core.js";

export interface SmokedMenuCloseOptions {
	/** Whether closing returns focus to the trigger. Default true. */
	returnFocus?: boolean;
}

/** The contract between `SmokedMenu` and its `SmokedMenuTrigger` and `SmokedMenuContent`. */
export interface SmokedMenuRootContext {
	readonly open: boolean;
	/** In the DOM: while open, and while the glass retracts after. */
	readonly mounted: boolean;
	readonly contentId: string;
	readonly triggerId: string;
	readonly side: SmokedPopoverSide;
	readonly loop: boolean;
	/** Light colour of the lens and of presses, for every level. */
	readonly glow: string;
	/** What every level's glass shows through. */
	readonly backdrop: GlassBackdrop;
	/** Night, day or auto, for every level's glass. */
	readonly tone: GlassTone;
	/** Which end to focus once the content mounts. */
	readonly focusEdge: "first" | "last";
	readonly triggerBox: SmokedPopoverBox | null;
	readonly panelBox: SmokedPopoverBox | null;
	readonly triggerEl: HTMLElement | null;
	setTrigger(el: HTMLElement | null): void;
	setPanel(el: HTMLElement | null): void;
	/** The active item of the root level, for the lens. */
	setActive(el: HTMLElement | null): void;
	openWithFocus(edge: "first" | "last"): void;
	close(options?: SmokedMenuCloseOptions): void;
}
export const smokedMenuRootContext = createInternalContext<SmokedMenuRootContext>("SmokedMenu");

/** One level of the menu (the root panel, or a submenu), read by its items. */
export interface SmokedMenuLevel {
	readonly focus: MenuFocusState;
	/** Whether this level is a live, open layer (false while it retracts). */
	readonly live: boolean;
	/** Light colour of the lens and of presses. */
	readonly glow: string;
	/** What this level's glass shows through. */
	readonly backdrop: GlassBackdrop;
	/** Night, day or auto, for this level's glass. */
	readonly tone: GlassTone;
	/** The panel element of this level. */
	readonly panel: HTMLElement | null;
	/** Closes the whole menu. */
	closeAll(options?: SmokedMenuCloseOptions): void;
	/** Marks the item the lens sits under. */
	setActive(el: HTMLElement | null): void;
	registerOpenSub(trigger: HTMLElement, close: () => void): () => void;
	closeSiblingSubs(except: HTMLElement): void;
}
export const smokedMenuLevelContext = createInternalContext<SmokedMenuLevel>("SmokedMenuContent");

/** The contract between a `SmokedMenuSub` and its trigger row and content. */
export interface SmokedMenuSubContext {
	readonly open: boolean;
	readonly mounted: boolean;
	readonly contentId: string;
	readonly triggerId: string;
	readonly triggerEl: HTMLElement | null;
	readonly side: SmokedMenuSubSide;
	/** Bumped each time the submenu is asked to take focus (opened by a key or a click). */
	readonly focusRequest: number;
	/** Whether this submenu is a live layer: open, and its parent level too. */
	readonly live: boolean;
	/**
	 * Whether a focus request is still waiting for the panel; reading it clears it, so a
	 * later opening by hover never pulls focus in on an old request.
	 */
	takeFocusRequest(): boolean;
	setTrigger(el: HTMLElement | null): void;
	setSide(side: SmokedMenuSubSide): void;
	openSub(focus: boolean): void;
	closeSub(returnFocus: boolean): void;
	keepOpen(): void;
	scheduleClose(): void;
}
export const smokedMenuSubContext = createInternalContext<SmokedMenuSubContext>("SmokedMenuSub");

/** A radio group inside a menu. */
export interface SmokedMenuRadioContext {
	readonly value: string | undefined;
	select(value: string): void;
}
export const smokedMenuRadioContext =
	createInternalContext<SmokedMenuRadioContext>("SmokedMenuRadioGroup");
