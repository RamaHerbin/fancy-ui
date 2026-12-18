import { createContext, useContext } from "react";

/** What a SmokedDialog shares with its parts. */
export interface SmokedDialogContextValue {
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
	/** Identity-stable. */
	setTrigger(el: HTMLElement | null): void;
	/** Identity-stable; each returns its unregister function. */
	registerTitle(): () => void;
	registerDescription(): () => void;
	/** Identity-stable. */
	setOpen(next: boolean): void;
}

export const SmokedDialogContext = createContext<SmokedDialogContextValue | undefined>(undefined);

export function useSmokedDialogContext(part: string): SmokedDialogContextValue {
	const ctx = useContext(SmokedDialogContext);
	if (!ctx) throw new Error(`${part} must be placed inside a SmokedDialog`);
	return ctx;
}
