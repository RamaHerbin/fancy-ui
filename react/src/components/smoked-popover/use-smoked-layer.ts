// The part SmokedPopover and SmokedMenu share: one glass view over a trigger, a neck and a
// panel, the open -> mounted -> retract sequence, and the placement chosen once per
// opening. Internal: not exported from the package.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";

/**
 * Structural mutable ref: assignable to a JSX `ref` and writable under both
 * @types/react 18 (where `RefObject.current` is readonly) and 19.
 */
type MutableRef<T> = { current: T };
import { useIsomorphicLayoutEffect } from "../../internals/dom/ssr.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import {
	attachGlass,
	type GlassBackdrop,
	type GlassShape,
	type GlassShapeSpec,
	type GlassTone,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import {
	SMOKED_POPOVER_NECK_DAMPING,
	SMOKED_POPOVER_NECK_FREQUENCY,
	SMOKED_POPOVER_NECK_RETRACT_DAMPING,
	SMOKED_POPOVER_NECK_RETRACT_FREQUENCY,
	SMOKED_POPOVER_POUR_DAMPING,
	SMOKED_POPOVER_POUR_FREQUENCY,
	SMOKED_POPOVER_RETRACT_DAMPING,
	SMOKED_POPOVER_RETRACT_FREQUENCY,
	SMOKED_POPOVER_RETRACT_MS,
	smokedPopoverLayout,
	smokedPopoverPlace,
	smokedPopoverUnion,
	type SmokedPopoverAlign,
	type SmokedPopoverBox,
	type SmokedPopoverLayout,
	type SmokedPopoverPlacement,
	type SmokedPopoverSide,
	type SmokedPopoverSize,
} from "./smoked-popover-core.js";

export interface SmokedLayerOptions {
	open: boolean;
	side: SmokedPopoverSide;
	align: SmokedPopoverAlign;
	offset: number;
	glow: string;
	backdrop: GlassBackdrop;
	tone: GlassTone;
	reducedMotion: boolean;
	/** Prefix of the CSS variables the placement is written to on the root. */
	cssPrefix: string;
	/** Corner radius of the panel glass, CSS px. */
	panelRadius: number;
	/** The popover's panel element is the panel shape's element (a press lights it); the menu's is not. */
	panelShapeOnElement: boolean;
	/** Measure the panel with offset sizes, so a submenu inside it does not count. */
	offsetSizes: boolean;
	/** Set by a close that must leave focus where it is; reset here once read. */
	keepFocusRef?: MutableRef<boolean>;
	/** The panel is about to mount (an opening starts). */
	onMount?: () => void;
	/** The layer is closing. */
	onClose?: () => void;
}

export interface SmokedLayer {
	hostRef: MutableRef<HTMLDivElement | null>;
	canvasRef: MutableRef<HTMLCanvasElement | null>;
	triggerEl: HTMLElement | null;
	setTriggerEl: (el: HTMLElement | null) => void;
	panelEl: HTMLElement | null;
	setPanelEl: (el: HTMLElement | null) => void;
	mounted: boolean;
	placement: SmokedPopoverPlacement | null;
	layout: SmokedPopoverLayout | null;
	view: GlassView | null;
	/** The root's inline style: the consumer's, the trigger's size while mounted, the placement variables. */
	rootStyle: (consumer?: CSSProperties) => CSSProperties | undefined;
}

function measure(el: Element): SmokedPopoverBox {
	const r = el.getBoundingClientRect();
	return { x: r.left, y: r.top, width: r.width, height: r.height };
}

export function useSmokedLayer(options: SmokedLayerOptions): SmokedLayer {
	const {
		open,
		side,
		align,
		offset,
		glow,
		backdrop,
		tone,
		reducedMotion,
		cssPrefix,
		panelRadius,
		panelShapeOnElement,
		offsetSizes,
		keepFocusRef,
	} = options;

	const hostRef = useRef<HTMLDivElement | null>(null);
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const [triggerEl, setTriggerEl] = useState<HTMLElement | null>(null);
	const [panelEl, setPanelEl] = useState<HTMLElement | null>(null);
	const [view, setView] = useState<GlassView | null>(null);
	const [mounted, setMountedState] = useState(false);
	const [triggerSize, setTriggerSize] = useState<SmokedPopoverSize | null>(null);
	const [panelSize, setPanelSize] = useState<SmokedPopoverSize | null>(null);
	const [placement, setPlacement] = useState<SmokedPopoverPlacement | null>(null);

	const mountedRef = useRef(false);
	const triggerRect = useRef<SmokedPopoverBox | null>(null);
	const retractTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	const live = useLiveRef({
		triggerEl,
		panelEl,
		view,
		reducedMotion,
		side,
		align,
		offset,
		onMount: options.onMount,
		onClose: options.onClose,
	});

	const setMounted = useCallback((next: boolean) => {
		mountedRef.current = next;
		setMountedState(next);
	}, []);

	// ---- open state ------------------------------------------------------------

	// Layout effect: the trigger is measured before the first frame of the opening.
	useIsomorphicLayoutEffect(() => {
		const l = live.current;
		if (open) {
			clearTimeout(retractTimer.current);
			if (!mountedRef.current) {
				const rect = l.triggerEl ? measure(l.triggerEl) : null;
				triggerRect.current = rect;
				if (rect) setTriggerSize({ width: rect.width, height: rect.height });
				setPlacement(null);
				l.onMount?.();
				setMounted(true);
			}
		} else if (mountedRef.current) {
			// Focus goes back to the trigger when it was inside the panel (or was dropped
			// to the page as the panel went inert), never away from a control the user
			// moved to elsewhere.
			if (!keepFocusRef?.current) {
				const t = l.triggerEl;
				const doc = t?.ownerDocument;
				if (t && doc && t.isConnected) {
					const active = doc.activeElement;
					if (!active || active === doc.body || active === t || l.panelEl?.contains(active)) {
						t.focus();
					}
				}
			}
			if (keepFocusRef) keepFocusRef.current = false;
			l.onClose?.();
			clearTimeout(retractTimer.current);
			const ms = l.view && !l.reducedMotion ? SMOKED_POPOVER_RETRACT_MS : 0;
			const unmount = () => {
				setMounted(false);
				setPlacement(null);
				setPanelSize(null);
			};
			if (ms === 0) unmount();
			else retractTimer.current = setTimeout(unmount, ms);
		}
	}, [open, live, setMounted, keepFocusRef]);

	useEffect(() => () => clearTimeout(retractTimer.current), []);

	// A layer that opened before its trigger was known (open from the first render)
	// takes the trigger's rect once the trigger arrives.
	useIsomorphicLayoutEffect(() => {
		if (!mounted || triggerRect.current || !triggerEl) return;
		const rect = measure(triggerEl);
		triggerRect.current = rect;
		setTriggerSize({ width: rect.width, height: rect.height });
	}, [mounted, triggerEl]);

	// ---- measuring and placing ---------------------------------------------------

	// The trigger's size, kept current while closed (it is in the flow then).
	useEffect(() => {
		const el = triggerEl;
		if (!el) return;
		const read = () => {
			if (mountedRef.current) return;
			const r = measure(el);
			setTriggerSize((prev) =>
				prev && prev.width === r.width && prev.height === r.height
					? prev
					: { width: r.width, height: r.height }
			);
		};
		read();
		if (typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(read);
		ro.observe(el);
		return () => ro.disconnect();
	}, [triggerEl]);

	// The panel's size, and the placement chosen once per opening from it.
	useEffect(() => {
		const el = panelEl;
		if (!el || !mounted) return;
		const read = () => {
			const r = offsetSizes ? { width: el.offsetWidth, height: el.offsetHeight } : measure(el);
			setPanelSize((prev) =>
				prev && prev.width === r.width && prev.height === r.height
					? prev
					: { width: r.width, height: r.height }
			);
		};
		read();
		if (typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(read);
		ro.observe(el);
		return () => ro.disconnect();
	}, [panelEl, mounted, offsetSizes]);

	useEffect(() => {
		const size = panelSize;
		const t = triggerRect.current;
		if (!size || !t) return;
		setPlacement((prev) => {
			const win = live.current.triggerEl?.ownerDocument.defaultView;
			const next = smokedPopoverPlace({
				trigger: t,
				panel: size,
				// The side and alignment are chosen once per opening; later size
				// changes keep them and only re-fit the cross position.
				side: prev?.side ?? side,
				align: prev?.align ?? align,
				offset,
				viewport: win
					? { width: win.innerWidth, height: win.innerHeight }
					: { width: Infinity, height: Infinity },
			});
			return prev &&
				prev.side === next.side &&
				prev.align === next.align &&
				prev.cross === next.cross
				? prev
				: next;
		});
	}, [panelSize, side, align, offset, live]);

	const layout = useMemo(
		() =>
			mounted && placement && panelSize && triggerSize
				? smokedPopoverLayout({
						trigger: triggerSize,
						panel: panelSize,
						side: placement.side,
						cross: placement.cross,
						offset,
						open,
					})
				: null,
		[mounted, placement, panelSize, triggerSize, offset, open]
	);

	const rootStyle = useCallback(
		(consumer?: CSSProperties): CSSProperties | undefined => {
			const style: Record<string, string | number | undefined> = { ...consumer };
			if (mounted && triggerSize) {
				style.width = `${triggerSize.width}px`;
				style.height = `${triggerSize.height}px`;
			}
			if (layout) {
				const h = layout.host;
				style[`--${cssPrefix}-x`] = `${h.x}px`;
				style[`--${cssPrefix}-y`] = `${h.y}px`;
				style[`--${cssPrefix}-w`] = `${h.width}px`;
				style[`--${cssPrefix}-h`] = `${h.height}px`;
			}
			return Object.keys(style).length ? (style as CSSProperties) : undefined;
		},
		[mounted, triggerSize, layout, cssPrefix]
	);

	// ---- glass -----------------------------------------------------------------

	const shapes = useRef<{
		trigger: GlassShape | null;
		triggerAt: string;
		panel: GlassShape | null;
		neck: GlassShape | null;
	}>({ trigger: null, triggerAt: "", panel: null, neck: null });

	const init = useLiveRef({ backdrop, tone, reducedMotion, offset });

	// One view per mount. The engine keeps its context across detach, so Strict
	// Mode's attach, detach, attach ends with exactly one live view.
	useEffect(() => {
		const host = hostRef.current;
		const canvas = canvasRef.current;
		if (!host || !canvas) return;
		const i = init.current;
		const v = attachGlass({
			host,
			canvas,
			backdrop: i.backdrop,
			tone: i.tone,
			reducedMotion: i.reducedMotion,
			union: smokedPopoverUnion(i.offset),
		});
		if (!v) return;
		setView(v);
		return () => {
			setView(null);
			shapes.current = { trigger: null, triggerAt: "", panel: null, neck: null };
			v.detach();
		};
	}, [init]);

	useEffect(() => {
		view?.update({ tone, backdrop, reducedMotion, union: smokedPopoverUnion(offset) });
	}, [view, tone, backdrop, reducedMotion, offset]);

	// Trigger, neck and panel: three bodies; the union rounds the neck into both ends.
	useEffect(() => {
		const v = view;
		const el = triggerEl;
		if (!v || !el) return;
		const s = shapes.current;
		const rect = layout?.trigger ?? (triggerSize ? { x: 0, y: 0, ...triggerSize } : undefined);
		const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
		const spec: GlassShapeSpec = {
			kind: "body",
			rect,
			radius,
			glow,
			swell: true,
			press: true,
		};
		// The trigger never moves on screen, but it moves inside the host when the
		// panel opens above or before it: re-add it there, never animate it.
		const at = rect ? `${rect.x},${rect.y}` : "";
		if (s.trigger && s.triggerAt !== at) {
			s.trigger.remove();
			s.trigger = null;
		}
		if (s.trigger) s.trigger.update(spec);
		else s.trigger = v.addShape(el, spec);
		s.triggerAt = at;

		const l = layout;
		if (l && panelEl && placement) {
			const neckSpec: GlassShapeSpec = {
				kind: "body",
				rect: l.neck,
				radius: Math.min(l.neck.width, l.neck.height) / 2,
				glow,
				swell: false,
				press: false,
				layoutFrequency: open
					? SMOKED_POPOVER_NECK_FREQUENCY
					: SMOKED_POPOVER_NECK_RETRACT_FREQUENCY,
				layoutDamping: open ? SMOKED_POPOVER_NECK_DAMPING : SMOKED_POPOVER_NECK_RETRACT_DAMPING,
			};
			const panelSpec: GlassShapeSpec = {
				kind: "body",
				rect: l.panelGlass,
				radius: panelRadius,
				glow,
				swell: false,
				press: false,
				layoutFrequency: open ? SMOKED_POPOVER_POUR_FREQUENCY : SMOKED_POPOVER_RETRACT_FREQUENCY,
				layoutDamping: open ? SMOKED_POPOVER_POUR_DAMPING : SMOKED_POPOVER_RETRACT_DAMPING,
			};
			if (!s.neck || !s.panel) {
				// Added as threads inside the trigger, then poured out.
				const closed = smokedPopoverLayout({
					trigger: { width: l.trigger.width, height: l.trigger.height },
					panel: { width: l.panel.width, height: l.panel.height },
					side: placement.side,
					cross: placement.cross,
					offset,
					open: false,
				});
				s.neck ??= v.addShape(null, { ...neckSpec, rect: closed.neck });
				s.panel ??= v.addShape(panelShapeOnElement ? panelEl : null, {
					...panelSpec,
					rect: closed.panelGlass,
				});
			}
			s.neck.update(neckSpec);
			s.panel.update(panelSpec);
		} else {
			s.neck?.remove();
			s.panel?.remove();
			s.neck = s.panel = null;
		}
	}, [
		view,
		triggerEl,
		triggerSize,
		layout,
		panelEl,
		placement,
		glow,
		open,
		offset,
		panelRadius,
		panelShapeOnElement,
	]);

	return {
		hostRef,
		canvasRef,
		triggerEl,
		setTriggerEl,
		panelEl,
		setPanelEl,
		mounted,
		placement,
		layout,
		view,
		rootStyle,
	};
}
