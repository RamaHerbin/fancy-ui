import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import { useFancyId } from "../../internals/use-id.js";
import {
	SMOKED_MENU_CLOSE_INTENT_MS,
	SMOKED_MENU_SUB_RETRACT_MS,
	type SmokedMenuSubSide,
} from "./smoked-menu-core.js";
import {
	smokedMenuLevelContext,
	smokedMenuSubContext,
	type SmokedMenuSubContext,
} from "./types.js";

export interface SmokedMenuSubProps {
	/** A `SmokedMenuSubTrigger` and a `SmokedMenuSubContent`. */
	children?: ReactNode;
}

/** A submenu: owns its open state and ties a trigger row to the panel it pours out. */
export function SmokedMenuSub({ children }: SmokedMenuSubProps) {
	// The level this submenu's row belongs to.
	const parent = smokedMenuLevelContext.useRequired();
	const uid = useFancyId();
	const reducedMotion = useReducedMotion();

	const [open, setOpen] = useState(false);
	const [mounted, setMounted] = useState(false);
	const [focusRequest, setFocusRequest] = useState(0);
	const [side, setSide] = useState<SmokedMenuSubSide>("right");
	const [triggerEl, setTriggerEl] = useState<HTMLElement | null>(null);

	const openRef = useRef(false);
	const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const retractTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const unregister = useRef<(() => void) | null>(null);
	// A focus request the panel has not taken yet; a hover opening never sets it.
	const focusPending = useRef(false);
	const live = useRef({ parent, triggerEl, reducedMotion });
	live.current = { parent, triggerEl, reducedMotion };

	// Whether focus sits in this submenu's panel (or one nested in it), so a close that
	// the keyboard did not ask for still hands focus back to the row instead of <body>.
	const focusInside = useCallback((): boolean => {
		const doc = live.current.triggerEl?.ownerDocument;
		const panel = doc?.getElementById(`${uid}-content`);
		return !!panel && panel.contains(doc!.activeElement);
	}, [uid]);

	const closeSub = useCallback((returnFocus: boolean) => {
		clearTimeout(closeTimer.current);
		if (!openRef.current) return;
		openRef.current = false;
		focusPending.current = false;
		setOpen(false);
		unregister.current?.();
		unregister.current = null;
		if (returnFocus) live.current.triggerEl?.focus();
		clearTimeout(retractTimer.current);
		if (live.current.reducedMotion) setMounted(false);
		else retractTimer.current = setTimeout(() => setMounted(false), SMOKED_MENU_SUB_RETRACT_MS);
	}, []);

	const openSub = useCallback(
		(focus: boolean) => {
			clearTimeout(closeTimer.current);
			clearTimeout(retractTimer.current);
			if (focus) {
				focusPending.current = true;
				setFocusRequest((n) => n + 1);
			} else if (!openRef.current) focusPending.current = false;
			if (openRef.current) return;
			const { parent: p, triggerEl: row } = live.current;
			if (row) {
				p.closeSiblingSubs(row);
				unregister.current = p.registerOpenSub(row, () => closeSub(focusInside()));
			}
			openRef.current = true;
			setOpen(true);
			setMounted(true);
		},
		[closeSub, focusInside]
	);

	// A parent level that closes takes its open submenu with it.
	useEffect(() => {
		if (!parent.live && open) closeSub(false);
	}, [parent.live, open, closeSub]);

	useEffect(
		() => () => {
			clearTimeout(closeTimer.current);
			clearTimeout(retractTimer.current);
			unregister.current?.();
		},
		[]
	);

	const keepOpen = useCallback(() => clearTimeout(closeTimer.current), []);
	const scheduleClose = useCallback(() => {
		clearTimeout(closeTimer.current);
		closeTimer.current = setTimeout(() => closeSub(focusInside()), SMOKED_MENU_CLOSE_INTENT_MS);
	}, [closeSub, focusInside]);
	const takeFocusRequest = useCallback(() => {
		const pending = focusPending.current;
		focusPending.current = false;
		return pending;
	}, []);

	const context = useMemo<SmokedMenuSubContext>(
		() => ({
			open,
			mounted,
			contentId: `${uid}-content`,
			triggerId: `${uid}-trigger`,
			triggerEl,
			side,
			focusRequest,
			live: open && parent.live,
			takeFocusRequest,
			setTrigger: setTriggerEl,
			setSide,
			openSub,
			closeSub,
			keepOpen,
			scheduleClose,
		}),
		[
			open,
			mounted,
			uid,
			triggerEl,
			side,
			focusRequest,
			parent.live,
			openSub,
			closeSub,
			keepOpen,
			scheduleClose,
			takeFocusRequest,
		]
	);

	return <smokedMenuSubContext.Provider value={context}>{children}</smokedMenuSubContext.Provider>;
}

SmokedMenuSub.displayName = "SmokedMenuSub";
