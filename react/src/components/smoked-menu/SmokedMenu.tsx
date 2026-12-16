import { forwardRef, useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { cn } from "../../utils.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useEventCallback } from "../../internals/dom/use-event-callback.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import { useFancyId } from "../../internals/use-id.js";
import type {
	GlassBackdrop,
	GlassShape,
	GlassShapeSpec,
	GlassTone,
} from "../../internals/glass/glass-engine.js";
import type {
	SmokedPopoverAlign,
	SmokedPopoverSide,
} from "../smoked-popover/smoked-popover-core.js";
import { useControllable } from "../smoked-popover/use-controllable.js";
import { useSmokedLayer } from "../smoked-popover/use-smoked-layer.js";
import {
	SMOKED_MENU_DESTRUCTIVE_HUE,
	SMOKED_MENU_LENS_DAMPING,
	SMOKED_MENU_LENS_FREQUENCY,
	SMOKED_MENU_LENS_LIGHT,
	SMOKED_MENU_LENS_RADIUS,
	SMOKED_MENU_RADIUS,
	smokedMenuLensRect,
} from "./smoked-menu-core.js";
import {
	smokedMenuRootContext,
	type SmokedMenuCloseOptions,
	type SmokedMenuRootContext,
} from "./types.js";
import "./smoked-menu.css";

export type SmokedMenuBackdrop = GlassBackdrop;

export interface SmokedMenuProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"className" | "children"
> {
	/** Whether the menu is open (controlled). */
	open?: boolean;
	/** Whether the menu starts open (uncontrolled). */
	defaultOpen?: boolean;
	/** Called with the new value whenever the menu opens or closes, however it happened. */
	onOpenChange?: (open: boolean) => void;
	/** Side of the trigger the menu grows on. Flips when only the opposite side has room. */
	side?: SmokedPopoverSide;
	/** Alignment along the trigger's cross axis. Changes when the menu would leave the viewport. */
	align?: SmokedPopoverAlign;
	/** Gap between the trigger and the menu, CSS px. The glass neck crosses it. */
	offset?: number;
	/** Whether arrow keys wrap at the ends. */
	loop?: boolean;
	/** Colour of the light under the active item and of a press: a house hue name or a `#hex`. */
	glow?: string;
	/** What the glass shows through, as for SmokedGlass. */
	backdrop?: SmokedMenuBackdrop;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** A `SmokedMenuTrigger` and a `SmokedMenuContent`. */
	children?: ReactNode;
	/** Additional CSS classes on the root (raise its `z-index` here if a later sibling paints over the menu). */
	className?: string;
}

/**
 * SmokedMenu - a menu of smoked glass that grows from its trigger, with submenus that
 * pour out of their rows.
 *
 * The root owns one glass view over the trigger, a neck and the panel, plus a lens that
 * slides under the active item. It is not portalled: it paints in the root's stacking
 * context. Without WebGL2, on the server and before the first frame, a CSS glass shows.
 */
export const SmokedMenu = forwardRef<HTMLDivElement, SmokedMenuProps>(function SmokedMenu(
	{
		open: openProp,
		defaultOpen = false,
		onOpenChange,
		side = "bottom",
		align = "start",
		offset = 8,
		loop = true,
		glow = "violet",
		backdrop = "none",
		tone = "auto",
		children,
		className = "",
		style,
		...rest
	},
	forwardedRef
) {
	const uid = useFancyId();
	const contentId = `${uid}-content`;
	const triggerId = `${uid}-trigger`;
	const reducedMotion = useReducedMotion();

	const [open, setOpenValue] = useControllable(openProp, defaultOpen, onOpenChange);

	// Which end to focus once the content mounts, and a close that must leave focus
	// where it is (Tab moves on by itself).
	const focusEdge = useRef<"first" | "last">("first");
	const keepFocus = useRef(false);

	const setOpen = useCallback(
		(next: boolean, options: SmokedMenuCloseOptions = {}) => {
			const before = keepFocus.current;
			keepFocus.current = !next && options.returnFocus === false;
			// A close that changes nothing leaves the flag as it was.
			if (!setOpenValue(next)) keepFocus.current = before;
		},
		[setOpenValue]
	);

	const [activeEl, setActiveEl] = useState<HTMLElement | null>(null);
	const activeRef = useRef<HTMLElement | null>(null);
	const [lensTick, setLensTick] = useState(0);

	const resetActive = useCallback(() => {
		activeRef.current = null;
		setActiveEl(null);
	}, []);

	const layer = useSmokedLayer({
		open,
		side,
		align,
		offset,
		glow,
		backdrop,
		tone,
		reducedMotion,
		cssPrefix: "fancy-smoked-menu",
		panelRadius: SMOKED_MENU_RADIUS,
		panelShapeOnElement: false,
		offsetSizes: true,
		keepFocusRef: keepFocus,
		onMount: resetActive,
		onClose: resetActive,
	});
	const { view, layout, panelEl } = layer;

	// The active item: a lens holding a soft light, sliding between rows.
	const lens = useRef<GlassShape | null>(null);
	useEffect(() => {
		if (!view) {
			lens.current = null;
			return;
		}
		const el = activeEl;
		const rect =
			layout && open && el && panelEl?.contains(el)
				? smokedMenuLensRect(
						{ x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight },
						layout.panel
					)
				: null;
		if (!rect || !panelEl) {
			lens.current?.remove();
			lens.current = null;
			return;
		}
		const spec: GlassShapeSpec = {
			kind: "lens",
			rect,
			radius: SMOKED_MENU_LENS_RADIUS,
			glow: el?.dataset.variant === "destructive" ? SMOKED_MENU_DESTRUCTIVE_HUE : glow,
			light: SMOKED_MENU_LENS_LIGHT,
			swell: false,
			press: true,
			layoutFrequency: SMOKED_MENU_LENS_FREQUENCY,
			layoutDamping: SMOKED_MENU_LENS_DAMPING,
		};
		if (lens.current) lens.current.update(spec);
		// On the panel: a press in the menu lights the lens from the press point.
		else lens.current = view.addShape(panelEl, spec);
	}, [view, layout, open, activeEl, panelEl, glow, lensTick]);

	// A view that detaches takes the lens with it.
	useEffect(
		() => () => {
			lens.current = null;
		},
		[view]
	);

	const setActive = useEventCallback((el: HTMLElement | null) => {
		if (activeRef.current === el) setLensTick((t) => t + 1);
		else {
			activeRef.current = el;
			setActiveEl(el);
		}
	});
	const openWithFocus = useEventCallback((edge: "first" | "last") => {
		focusEdge.current = edge;
		setOpen(true);
	});
	const close = useEventCallback((options?: SmokedMenuCloseOptions) => setOpen(false, options));
	const setRef = useComposedRefs<HTMLDivElement>(forwardedRef);

	const context: SmokedMenuRootContext = {
		open,
		mounted: layer.mounted,
		contentId,
		triggerId,
		side: layer.placement?.side ?? side,
		loop,
		glow,
		backdrop,
		tone,
		focusEdge: focusEdge.current,
		triggerBox: layout?.trigger ?? null,
		panelBox: layout?.panel ?? null,
		triggerEl: layer.triggerEl,
		setTrigger: layer.setTriggerEl,
		setPanel: layer.setPanelEl,
		setActive: setActive as SmokedMenuRootContext["setActive"],
		openWithFocus: openWithFocus as SmokedMenuRootContext["openWithFocus"],
		close: close as SmokedMenuRootContext["close"],
	};

	return (
		<div
			{...rest}
			ref={setRef}
			className={cn("fancy-smoked-menu", className)}
			style={layer.rootStyle(style as CSSProperties | undefined)}
			data-state={open ? "open" : "closed"}
		>
			<div
				ref={layer.hostRef}
				className="fancy-smoked-menu-host"
				data-glass-host=""
				data-glass-tone={tone === "auto" ? undefined : tone}
				data-side={layer.placement?.side ?? side}
				data-mounted={layer.mounted ? "" : undefined}
				data-placed={layer.layout ? "" : undefined}
			>
				<canvas
					ref={layer.canvasRef}
					className="fancy-smoked-menu-canvas"
					aria-hidden="true"
					data-glass-canvas=""
				/>
				<smokedMenuRootContext.Provider value={context}>{children}</smokedMenuRootContext.Provider>
			</div>
		</div>
	);
});

SmokedMenu.displayName = "SmokedMenu";
