import { getContext, setContext } from "svelte";

/** What a SmokedDialog shares with its parts. */
export interface SmokedDialogContext {
	readonly open: boolean;
	/** `role="alertdialog"`: no outside dismiss, focus starts on the least destructive action. */
	readonly alert: boolean;
	/** Escape and an outside press close the dialog (Escape always closes an alert). */
	readonly dismissible: boolean;
	readonly contentId: string;
	readonly titleId: string;
	readonly descriptionId: string;
	/** A Title / Description is mounted, so the content may point at it. */
	readonly titled: boolean;
	readonly described: boolean;
	/** The trigger button, where focus goes back if what had it is gone. */
	readonly trigger: HTMLElement | null;
	setTrigger(el: HTMLElement | null): void;
	/** Each returns its unregister function. */
	registerTitle(): () => void;
	registerDescription(): () => void;
	setOpen(next: boolean): void;
}

const KEY = Symbol("smoked-dialog");

export function setSmokedDialogContext(ctx: SmokedDialogContext): void {
	setContext(KEY, ctx);
}

export function getSmokedDialogContext(part: string): SmokedDialogContext {
	const ctx = getContext<SmokedDialogContext | undefined>(KEY);
	if (!ctx) throw new Error(`${part} must be placed inside a SmokedDialog`);
	return ctx;
}
