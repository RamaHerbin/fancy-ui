import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import type {
	CSSProperties,
	ForwardedRef,
	HTMLAttributes,
	KeyboardEvent,
	MouseEvent,
	ReactNode,
} from "react";
import { cn } from "../../utils.js";
import { useConstant } from "../../internals/dom/ssr.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useElementRef } from "../../internals/dom/use-element-ref.js";
import { useInertAttribute } from "../../internals/dom/use-inert-attribute.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useDismissable } from "../../internals/dismissable.js";
import { useMenuFocus } from "../../internals/menu.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	attachGlass,
	type GlassShape,
	type GlassShapeSpec,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import type { SmokedPopoverSize } from "../smoked-popover/smoked-popover-core.js";
import { createOpenSubs, handleMenuKey, isRtl, ownsKey } from "./menu-keys.js";
import {
	SMOKED_MENU_DESTRUCTIVE_HUE,
	SMOKED_MENU_LENS_DAMPING,
	SMOKED_MENU_LENS_FREQUENCY,
	SMOKED_MENU_LENS_LIGHT,
	SMOKED_MENU_LENS_RADIUS,
	SMOKED_MENU_RADIUS,
	SMOKED_MENU_SUB_DAMPING,
	SMOKED_MENU_SUB_FREQUENCY,
	smokedMenuLensRect,
	smokedMenuSubGlass,
	smokedMenuSubPlace,
	type SmokedMenuSubPlacement,
} from "./smoked-menu-core.js";
import {
	smokedMenuLevelContext,
	smokedMenuSubContext,
	type SmokedMenuLevel,
	type SmokedMenuSubContext,
} from "./types.js";
import "./smoked-menu.css";

export interface SmokedMenuSubContentProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"className" | "children" | "role" | "id" | "tabIndex"
> {
	/** Items, labels, separators, groups and nested submenus. */
	children?: ReactNode;
	/** Additional CSS classes on the panel. */
	className?: string;
}

/**
 * The panel a submenu pours out of its row. It is its own glass view, placed beside its
 * parent panel and inside it in the DOM (never portalled).
 */
export const SmokedMenuSubContent = forwardRef<HTMLDivElement, SmokedMenuSubContentProps>(
	function SmokedMenuSubContent(props, forwardedRef) {
		const sub = smokedMenuSubContext.useRequired();
		const parent = smokedMenuLevelContext.useRequired();
		if (!sub.mounted) return null;
		return <Layer sub={sub} parent={parent} forwardedRef={forwardedRef} {...props} />;
	}
);

SmokedMenuSubContent.displayName = "SmokedMenuSubContent";

// Split out so the hooks run only while the submenu is mounted, as the Svelte panel's
// actions and effects do.
function Layer({
	sub,
	parent,
	forwardedRef,
	children,
	className = "",
	onKeyDown,
	onMouseEnter,
	onMouseLeave,
	style,
	...rest
}: SmokedMenuSubContentProps & {
	sub: SmokedMenuSubContext;
	parent: SmokedMenuLevel;
	forwardedRef: ForwardedRef<HTMLDivElement>;
}) {
	const reducedMotion = useReducedMotion();
	const [panel, setPanelNode] = useElementRef<HTMLDivElement>();
	const inertRef = useInertAttribute<HTMLDivElement>(!sub.open);
	const setRef = useComposedRefs<HTMLDivElement>(forwardedRef, setPanelNode, inertRef);

	const focus = useMenuFocus();
	const subs = useConstant(createOpenSubs);
	const [activeEl, setActiveEl] = useState<HTMLElement | null>(null);
	const activeRef = useRef<HTMLElement | null>(null);
	const [lensTick, setLensTick] = useState(0);

	const level = useMemo<SmokedMenuLevel>(
		() => ({
			focus,
			live: sub.live,
			glow: parent.glow,
			backdrop: parent.backdrop,
			tone: parent.tone,
			panel,
			closeAll: parent.closeAll,
			setActive(el) {
				if (activeRef.current === el) setLensTick((t) => t + 1);
				else {
					activeRef.current = el;
					setActiveEl(el);
				}
			},
			...subs,
		}),
		[focus, sub.live, parent.glow, parent.backdrop, parent.tone, parent.closeAll, panel, subs]
	);

	// ---- placement ---------------------------------------------------------------

	const [size, setSize] = useState<SmokedPopoverSize | null>(null);
	const [placement, setPlacement] = useState<SmokedMenuSubPlacement | null>(null);
	const { setSide } = sub;

	useEffect(() => {
		const el = panel;
		if (!el) return;
		const read = () => {
			const next = { width: el.offsetWidth, height: el.offsetHeight };
			setSize((prev) =>
				prev && prev.width === next.width && prev.height === next.height ? prev : next
			);
		};
		read();
		if (typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(read);
		ro.observe(el);
		return () => ro.disconnect();
	}, [panel]);

	const parentPanel = parent.panel;
	const row = sub.triggerEl;
	useEffect(() => {
		if (!size || !row || !parentPanel) return;
		const pr = parentPanel.getBoundingClientRect();
		const rr = row.getBoundingClientRect();
		const win = parentPanel.ownerDocument.defaultView;
		const next = smokedMenuSubPlace({
			panel: {
				x: pr.left,
				y: pr.top,
				width: parentPanel.offsetWidth,
				height: parentPanel.offsetHeight,
			},
			row: { x: rr.left, y: rr.top, width: rr.width, height: rr.height },
			rowTop: row.offsetTop,
			size,
			rtl: isRtl(parentPanel),
			viewport: win
				? { width: win.innerWidth, height: win.innerHeight }
				: { width: Infinity, height: Infinity },
		});
		setPlacement(next);
		setSide(next.side);
	}, [size, row, parentPanel, setSide]);

	// Focus moves in when the submenu was opened by a key or a click, once per request.
	const { focusRequest, open: subOpen, takeFocusRequest } = sub;
	useEffect(() => {
		if (!(focusRequest > 0 && subOpen && panel)) return;
		let cancelled = false;
		void Promise.resolve().then(() => {
			if (!cancelled && takeFocusRequest()) focus.moveToEdge("first");
		});
		return () => {
			cancelled = true;
		};
	}, [focusRequest, subOpen, panel, focus, takeFocusRequest]);

	const frameStyle = placement
		? ({
				"--fancy-smoked-menu-sub-x": `${placement.box.x}px`,
				"--fancy-smoked-menu-sub-y": `${placement.box.y}px`,
				"--fancy-smoked-menu-sub-w": `${placement.box.width}px`,
				"--fancy-smoked-menu-sub-h": `${placement.box.height}px`,
			} as CSSProperties)
		: undefined;

	// ---- glass -----------------------------------------------------------------

	const [host, setHost] = useElementRef<HTMLDivElement>();
	const [canvas, setCanvas] = useElementRef<HTMLCanvasElement>();
	const [view, setView] = useState<GlassView | null>(null);
	const shapes = useRef<{ panel: GlassShape | null; lens: GlassShape | null }>({
		panel: null,
		lens: null,
	});
	const init = useLiveRef({ backdrop: parent.backdrop, tone: parent.tone, reducedMotion });

	useEffect(() => {
		if (!host || !canvas) return;
		const i = init.current;
		const v = attachGlass({
			host,
			canvas,
			backdrop: i.backdrop,
			tone: i.tone,
			reducedMotion: i.reducedMotion,
		});
		if (!v) return;
		setView(v);
		return () => {
			setView(null);
			shapes.current = { panel: null, lens: null };
			v.detach();
		};
	}, [host, canvas, init]);

	useEffect(() => {
		view?.update({ tone: parent.tone, backdrop: parent.backdrop, reducedMotion });
	}, [view, parent.tone, parent.backdrop, reducedMotion]);

	// The panel pours out of the row that opened it and draws back into it.
	useEffect(() => {
		const v = view;
		const p = placement;
		if (!v || !p || !row) return;
		const glass = (open: boolean) =>
			smokedMenuSubGlass({
				side: p.side,
				size: p.box,
				rowMiddle: row.offsetTop + row.offsetHeight / 2 - p.box.y,
				rowHeight: row.offsetHeight,
				open,
			});
		const spec: GlassShapeSpec = {
			kind: "body",
			rect: glass(sub.open),
			radius: SMOKED_MENU_RADIUS,
			swell: false,
			press: false,
			layoutFrequency: SMOKED_MENU_SUB_FREQUENCY,
			layoutDamping: SMOKED_MENU_SUB_DAMPING,
		};
		const s = shapes.current;
		if (!s.panel) s.panel = v.addShape(null, { ...spec, rect: glass(false) });
		s.panel.update(spec);
	}, [view, placement, sub.open, row]);

	useEffect(() => {
		const v = view;
		if (!v) return;
		const el = activeEl;
		const s = shapes.current;
		const rect =
			sub.open && el && panel?.contains(el)
				? smokedMenuLensRect(
						{ x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight },
						{ x: 0, y: 0 }
					)
				: null;
		if (!rect || !panel) {
			s.lens?.remove();
			s.lens = null;
			return;
		}
		const spec: GlassShapeSpec = {
			kind: "lens",
			rect,
			radius: SMOKED_MENU_LENS_RADIUS,
			glow: el?.dataset.variant === "destructive" ? SMOKED_MENU_DESTRUCTIVE_HUE : parent.glow,
			light: SMOKED_MENU_LENS_LIGHT,
			swell: false,
			press: true,
			layoutFrequency: SMOKED_MENU_LENS_FREQUENCY,
			layoutDamping: SMOKED_MENU_LENS_DAMPING,
		};
		if (s.lens) s.lens.update(spec);
		else s.lens = v.addShape(panel, spec);
	}, [view, activeEl, sub.open, panel, parent.glow, lensTick, placement]);

	useDismissable(panel, {
		onDismiss: () => sub.closeSub(true),
		exclude: () => [sub.triggerEl],
		active: sub.live,
	});

	// ---- keys and pointer ------------------------------------------------------

	function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
		if (ownsKey(event.nativeEvent, panel)) {
			// The key back toward the parent closes this level: Left, or Right in RTL.
			if (event.key === (isRtl(panel) ? "ArrowRight" : "ArrowLeft")) {
				event.preventDefault();
				sub.closeSub(true);
			} else {
				handleMenuKey(event.nativeEvent, focus, {
					onTab: () => parent.closeAll({ returnFocus: false }),
				});
			}
		}
		onKeyDown?.(event);
	}

	function handleMouseEnter(event: MouseEvent<HTMLDivElement>) {
		sub.keepOpen();
		onMouseEnter?.(event);
	}

	function handleMouseLeave(event: MouseEvent<HTMLDivElement>) {
		sub.scheduleClose();
		onMouseLeave?.(event);
	}

	return (
		<smokedMenuLevelContext.Provider value={level}>
			<div className="fancy-smoked-menu-sub-frame" style={frameStyle}>
				<div
					ref={setHost}
					className="fancy-smoked-menu-sub-host"
					data-glass-host=""
					data-glass-tone={parent.tone === "auto" ? undefined : parent.tone}
					data-side={sub.side}
					data-placed={placement ? "" : undefined}
				>
					<canvas
						ref={setCanvas}
						className="fancy-smoked-menu-sub-canvas"
						aria-hidden="true"
						data-glass-canvas=""
					/>
					<div
						{...rest}
						ref={setRef}
						id={sub.contentId}
						role="menu"
						aria-labelledby={sub.triggerId}
						aria-orientation="vertical"
						tabIndex={-1}
						className={cn(
							"fancy-smoked-menu-panel w-max max-w-[calc(100vw-32px)] min-w-[10rem]",
							className
						)}
						style={style}
						data-state={sub.open ? "open" : "closing"}
						data-side={sub.side}
						data-placed={placement ? "" : undefined}
						onKeyDown={handleKeyDown}
						onMouseEnter={handleMouseEnter}
						onMouseLeave={handleMouseLeave}
					>
						{children}
					</div>
				</div>
			</div>
		</smokedMenuLevelContext.Provider>
	);
}
