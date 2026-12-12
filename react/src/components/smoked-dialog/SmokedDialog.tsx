import { useCallback, useId, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useIsomorphicLayoutEffect } from "../../internals/dom/ssr.js";
import { SmokedDialogContext, type SmokedDialogContextValue } from "./context.js";

export interface SmokedDialogProps {
	/** Whether the dialog is open. Pass it (with `onOpenChange`) to control it. */
	open?: boolean;
	/** Initial state of an uncontrolled dialog. */
	defaultOpen?: boolean;
	/** Called whenever `open` changes: the trigger, a Close, Escape or an outside press. */
	onOpenChange?: (open: boolean) => void;
	/**
	 * An alert dialog (`role="alertdialog"`) for a decision that interrupts: an outside
	 * press never closes it, Escape does (as the safe choice), and focus starts on the
	 * least destructive action.
	 */
	alert?: boolean;
	/** Escape and an outside press close the dialog. Ignored with `alert`. */
	dismissible?: boolean;
	/** The trigger and the content. */
	children?: ReactNode;
}

/**
 * SmokedDialog - the root of a dialog made of a trigger and a frosted pane that
 * rises over the dimmed page. It renders nothing itself; its parts are
 * `SmokedDialogTrigger`, `SmokedDialogContent`, `SmokedDialogTitle`,
 * `SmokedDialogDescription` and `SmokedDialogClose`.
 */
export function SmokedDialog({
	open: openProp,
	defaultOpen = false,
	onOpenChange,
	alert = false,
	dismissible = true,
	children,
}: SmokedDialogProps) {
	// `open` is `$bindable` in Svelte: a controlled/uncontrolled pair here.
	const controlled = openProp !== undefined;
	const [openState, setOpenState] = useState(defaultOpen);
	const open = controlled ? openProp : openState;
	// The value as of this tick, so a change that changes nothing fires nothing.
	const openRef = useRef(open);
	useIsomorphicLayoutEffect(() => {
		openRef.current = open;
	}, [open]);
	const latest = useRef({ controlled, onOpenChange });
	latest.current = { controlled, onOpenChange };

	const uid = useId();
	const [trigger, setTrigger] = useState<HTMLElement | null>(null);
	const [titles, setTitles] = useState(0);
	const [descriptions, setDescriptions] = useState(0);

	const setOpen = useCallback((next: boolean) => {
		if (openRef.current === next) return;
		// Controlled: the parent may refuse the change, so the mirror follows
		// the `open` it passes back rather than the request.
		if (!latest.current.controlled) {
			openRef.current = next;
			setOpenState(next);
		}
		latest.current.onOpenChange?.(next);
	}, []);

	// Registering only bumps a counter; the parts' effects never read it back.
	const registerTitle = useCallback(() => {
		setTitles((n) => n + 1);
		return () => setTitles((n) => n - 1);
	}, []);
	const registerDescription = useCallback(() => {
		setDescriptions((n) => n + 1);
		return () => setDescriptions((n) => n - 1);
	}, []);

	const value = useMemo<SmokedDialogContextValue>(
		() => ({
			open,
			alert,
			dismissible,
			contentId: `${uid}-content`,
			titleId: `${uid}-title`,
			descriptionId: `${uid}-description`,
			titled: titles > 0,
			described: descriptions > 0,
			trigger,
			setTrigger,
			registerTitle,
			registerDescription,
			setOpen,
		}),
		[
			open,
			alert,
			dismissible,
			uid,
			titles,
			descriptions,
			trigger,
			registerTitle,
			registerDescription,
			setOpen,
		]
	);

	return <SmokedDialogContext.Provider value={value}>{children}</SmokedDialogContext.Provider>;
}
