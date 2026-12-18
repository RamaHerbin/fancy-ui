import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { HTMLAttributes, KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import { cn } from "../../utils.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useElementRef } from "../../internals/dom/use-element-ref.js";
import { useEventCallback } from "../../internals/dom/use-event-callback.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	attachGlass,
	type GlassBackdrop,
	type GlassShape,
	type GlassView,
	type GlassTone,
} from "../../internals/glass/glass-engine.js";
import {
	memberRects,
	rovingIndex,
	SMOKED_GROUP_MAX_MEMBERS,
	SMOKED_GROUP_TRAVEL_HOLD,
	travelPlan,
	visualOrder,
	type SmokedGroupOrientation,
	type SmokedGroupRect,
} from "./smoked-group-core.js";
import { SmokedGroupCtx, type SmokedGroupContext, type SmokedGroupSize } from "./types.js";
import "./smoked-group.css";

// The dev-only warning gate: `process.env.NODE_ENV` read as that exact literal
// in try/catch, so every React bundler rewrites it. Declared locally so no
// Node typings are needed.
declare const process: { env: { NODE_ENV?: string } };
function isDev(): boolean {
	try {
		return process.env.NODE_ENV !== "production";
	} catch {
		return false;
	}
}

export interface SmokedGroupProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"className" | "role" | "aria-label"
> {
	/** Stacking axis of the members. */
	orientation?: SmokedGroupOrientation;
	/** Accessible name of the group, exposed as `aria-label`. */
	label?: string;
	/**
	 * Toolbar semantics: `role="toolbar"`, one tab stop, arrow keys move between
	 * the enabled items (Home / End jump to the ends). Off by default: every item
	 * is its own tab stop, as in a plain button group.
	 */
	toolbar?: boolean;
	/** Height, padding and type size of every item. */
	size?: SmokedGroupSize;
	/** Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * What the glass shows through: `"none"` (flat smoke), an `<img>` or `<canvas>` on the
	 * page (sampled where it sits), a detached image/canvas/bitmap, or a provider object.
	 */
	backdrop?: GlassBackdrop;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** Additional CSS classes. Set the corner radius here (`rounded-*`). */
	className?: string;
	/** The `SmokedGroupItem`s. */
	children?: ReactNode;
}

interface Member {
	el: HTMLElement;
	disabled: boolean;
}

function domOrder(list: Member[]): Member[] {
	return [...list].sort((a, b) =>
		a.el === b.el
			? 0
			: a.el.compareDocumentPosition(b.el) & 4 /* DOCUMENT_POSITION_FOLLOWING */
				? -1
				: 1
	);
}

/**
 * SmokedGroup - a row or column of buttons fused into one smoked-glass body,
 * drawn by the shared WebGL2 glass engine. Without WebGL2, on the server and
 * before the first frame, a CSS glass shows instead.
 */
export const SmokedGroup = forwardRef<HTMLDivElement, SmokedGroupProps>(function SmokedGroup(
	{
		orientation = "horizontal",
		label,
		toolbar = false,
		size = "md",
		glow = "violet",
		backdrop = "none",
		tone = "auto",
		className = "",
		children,
		onKeyDown,
		...rest
	},
	forwardedRef
) {
	const [host, hostRef] = useElementRef<HTMLDivElement>();
	const setRef = useComposedRefs<HTMLDivElement>(forwardedRef, hostRef);
	const [canvas, canvasRef] = useElementRef<HTMLCanvasElement>();
	const [inner, innerRef] = useElementRef<HTMLDivElement>();
	const [view, setView] = useState<GlassView | null>(null);
	const [members, setMembers] = useState<Member[]>([]);
	const [active, setActive] = useState<HTMLElement | null>(null);
	const reducedMotion = useReducedMotion();

	const ordered = useMemo(() => domOrder(members), [members]);
	const glassMembers = useMemo(() => ordered.slice(0, SMOKED_GROUP_MAX_MEMBERS), [ordered]);
	const overflow = useMemo(
		() => new Set(ordered.slice(SMOKED_GROUP_MAX_MEMBERS).map((m) => m.el)),
		[ordered]
	);
	const tabStop = useMemo(() => {
		if (!toolbar) return null;
		const enabled = ordered.filter((m) => !m.disabled);
		if (active && enabled.some((m) => m.el === active)) return active;
		return enabled[0]?.el ?? null;
	}, [toolbar, ordered, active]);

	// Long-lived closures (listeners, timers, observers) read the latest values here.
	const live = useLiveRef({ glassMembers, orientation, reducedMotion, host, inner });

	const warnedRef = useRef(false);
	useEffect(() => {
		if (isDev() && !warnedRef.current && overflow.size > 0) {
			warnedRef.current = true;
			console.warn(
				`[SmokedGroup] ${ordered.length} items: the glass holds ${SMOKED_GROUP_MAX_MEMBERS}; the rest draw a CSS glass of their own.`
			);
		}
	}, [overflow, ordered]);

	const register = useCallback((el: HTMLElement, disabled: boolean) => {
		const m: Member = { el, disabled };
		setMembers((list) => [...list, m]);
		return () => setMembers((list) => list.filter((x) => x !== m));
	}, []);
	const focused = useCallback((el: HTMLElement) => setActive(el), []);

	const context = useMemo<SmokedGroupContext>(
		() => ({
			orientation,
			size,
			toolbar,
			register,
			// Before any item registers (server render, first client render) every
			// item is a tab stop, so the toolbar is never unreachable.
			isTabStop: (el) => tabStop === null || tabStop === el,
			isOverflow: (el) => overflow.has(el),
			focused,
		}),
		[orientation, size, toolbar, register, tabStop, overflow, focused]
	);

	// ---- glass -----------------------------------------------------------------

	// Shapes of the members that are in the glass, keyed by element.
	const shapesRef = useRef(new Map<HTMLElement, GlassShape>());
	const radiusRef = useRef(0);
	const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

	/** Member boxes in host-local CSS px, from layout offsets (immune to the swell transform). */
	const boxes = (list: Member[]): SmokedGroupRect[] => {
		const innerEl = live.current.inner;
		return list.map(({ el }) => ({
			x: el.offsetLeft + (innerEl?.offsetLeft ?? 0),
			y: el.offsetTop + (innerEl?.offsetTop ?? 0),
			width: el.offsetWidth,
			height: el.offsetHeight,
		}));
	};

	/**
	 * The glass members and their boxes in visual order along the axis. DOM
	 * order is not visual order in a right-to-left row, under CSS `order`, or
	 * after a keyed reorder.
	 */
	const placed = () => {
		const { glassMembers: pool, orientation: axis } = live.current;
		const all = boxes(pool);
		const order = visualOrder(all, axis);
		return { list: order.map((i) => pool[i]!), raw: order.map((i) => all[i]!) };
	};

	/** The corner radius comes from the host's CSS, which follows `orientation` and `className`. */
	const readRadius = () => {
		const root = live.current.host;
		if (root) radiusRef.current = parseFloat(getComputedStyle(root).borderTopLeftRadius) || 0;
		return radiusRef.current;
	};

	const layout = useEventCallback(() => {
		const radius = readRadius();
		const { list, raw } = placed();
		// The overlap covers the corner radius the shader will actually draw.
		const overlap = Math.min(radius, ...raw.map((b) => Math.min(b.width, b.height) / 2));
		const rects = memberRects(raw, live.current.orientation, overlap);
		list.forEach((m, i) => shapesRef.current.get(m.el)?.update({ rect: rects[i], radius }));
	});

	const clearTimers = () => {
		for (const t of timersRef.current) clearTimeout(t);
		timersRef.current = [];
	};

	/** Relay the press light from member `from` across the others. */
	const travel = useEventCallback((from: HTMLElement, clientX?: number, clientY?: number) => {
		const { orientation: axis, reducedMotion: reduced, host: root } = live.current;
		if (reduced || !root) return;
		const { list, raw } = placed();
		const index = list.findIndex((m) => m.el === from);
		if (index < 0 || list[index]!.disabled) return;
		const hr = root.getBoundingClientRect();
		const b = raw[index]!;
		const x = clientX === undefined ? b.x + b.width / 2 : clientX - hr.left;
		const y = clientY === undefined ? b.y + b.height / 2 : clientY - hr.top;
		clearTimers();
		for (const relay of travelPlan(raw, index, x, y, axis)) {
			const member = list[relay.index]!;
			const s = shapesRef.current.get(member.el);
			if (!s) continue;
			timersRef.current.push(
				setTimeout(() => {
					// A disabled member never lights by itself, but light passing
					// through the body still crosses it.
					s.update({ press: true });
					s.press(hr.left + relay.x, hr.top + relay.y);
					s.update({ press: !member.disabled });
					timersRef.current.push(setTimeout(() => s.release(), SMOKED_GROUP_TRAVEL_HOLD));
				}, relay.delay)
			);
		}
	});

	const initRef = useLiveRef({ tone, backdrop, reducedMotion });

	useEffect(() => {
		if (!host || !canvas || !inner) return;
		const init = initRef.current;
		// Members overlap past their corners (memberRects), so a hard union
		// joins them into one slab with straight joints and no swell at a seam.
		const v = attachGlass({
			host,
			canvas,
			inner,
			backdrop: init.backdrop,
			tone: init.tone,
			union: 0,
			reducedMotion: init.reducedMotion,
		});
		if (!v) return;
		const shapes = shapesRef.current;

		const hoverAll = (on: boolean) => {
			for (const s of shapes.values()) s.hover(on);
		};
		const onOver = () => hoverAll(true);
		const onLeave = () => hoverAll(false);
		const memberOf = (t: EventTarget | null) =>
			t instanceof Element
				? live.current.glassMembers.find((m) => m.el === t.closest("[data-smoked-group-item]"))
				: undefined;
		const onDown = (e: PointerEvent) => {
			const m = memberOf(e.target);
			if (m) travel(m.el, e.clientX, e.clientY);
		};
		const onKey = (e: KeyboardEvent) => {
			if ((e.key !== " " && e.key !== "Enter") || e.repeat) return;
			const m = live.current.glassMembers.find((x) => x.el === e.target);
			if (m) travel(m.el);
		};
		host.addEventListener("pointerover", onOver);
		host.addEventListener("pointerleave", onLeave);
		host.addEventListener("pointerdown", onDown);
		host.addEventListener("keydown", onKey);

		const resize =
			typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => layout()) : null;
		resize?.observe(host);

		setView(v);
		return () => {
			host.removeEventListener("pointerover", onOver);
			host.removeEventListener("pointerleave", onLeave);
			host.removeEventListener("pointerdown", onDown);
			host.removeEventListener("keydown", onKey);
			resize?.disconnect();
			clearTimers();
			shapes.clear();
			setView(null);
			v.detach();
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps -- clearTimers only touches a ref
	}, [host, canvas, inner, initRef, live, travel, layout]);

	// Keep one shape per glass member: add the new ones, drop the gone ones.
	useEffect(() => {
		if (!view) return;
		const shapes = shapesRef.current;
		const radius = readRadius();
		const keep = new Set(glassMembers.map((m) => m.el));
		for (const [el, s] of shapes) {
			if (!keep.has(el)) {
				s.remove();
				shapes.delete(el);
			}
		}
		for (const m of glassMembers) {
			const spec = { kind: "body" as const, radius, glow, press: !m.disabled };
			const s = shapes.get(m.el);
			if (s) s.update(spec);
			else shapes.set(m.el, view.addShape(m.el, spec));
		}
		layout();
		// Orientation and className change the corner radius and the joints.
		// eslint-disable-next-line react-hooks/exhaustive-deps -- readRadius reads live refs
	}, [view, glassMembers, glow, orientation, className, layout]);

	// Members resize on their own (a label that changes): follow them.
	useEffect(() => {
		if (!view || typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(() => layout());
		for (const m of glassMembers) ro.observe(m.el);
		return () => ro.disconnect();
	}, [view, glassMembers, layout]);

	// A keyed reorder moves the items without re-registering them: lay out again.
	useEffect(() => {
		if (!view || !inner || typeof MutationObserver === "undefined") return;
		const mo = new MutationObserver(() => layout());
		mo.observe(inner, { childList: true });
		return () => mo.disconnect();
	}, [view, inner, layout]);

	useEffect(() => {
		view?.update({ tone, backdrop, reducedMotion });
	}, [view, tone, backdrop, reducedMotion]);

	// Pending relays die with the group.
	useEffect(() => {
		return () => {
			for (const t of timersRef.current) clearTimeout(t);
			timersRef.current = [];
		};
	}, []);

	// ---- toolbar keys ------------------------------------------------------------

	const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
		if (toolbar && host) {
			const items = Array.from(
				host.querySelectorAll<HTMLElement>("[data-smoked-group-item]:not(:disabled)")
			);
			const current = items.indexOf(event.target as HTMLElement);
			const rtl = getComputedStyle(host).direction === "rtl";
			const next = rovingIndex(event.key, current, items.length, orientation, rtl);
			if (next !== null) {
				event.preventDefault();
				const el = items[next]!;
				setActive(el);
				el.focus();
			}
		}
		onKeyDown?.(event);
	};

	return (
		<SmokedGroupCtx.Provider value={context}>
			<div
				ref={setRef}
				{...rest}
				className={cn(
					"fancy-smoked-group relative isolate inline-flex",
					orientation === "vertical" ? "rounded-[22px]" : "rounded-full",
					className
				)}
				role={toolbar ? "toolbar" : "group"}
				aria-label={label}
				aria-orientation={toolbar ? orientation : undefined}
				data-orientation={orientation}
				data-size={size}
				data-glass-host=""
				data-glass-tone={tone === "auto" ? undefined : tone}
				onKeyDown={handleKeyDown}
			>
				<canvas
					ref={canvasRef}
					className="fancy-smoked-group-canvas"
					aria-hidden="true"
					data-glass-canvas=""
				/>
				<div
					ref={innerRef}
					className={cn(
						"fancy-smoked-group-inner relative flex flex-1 rounded-[inherit]",
						orientation === "vertical" ? "flex-col" : "flex-row"
					)}
				>
					{children}
				</div>
			</div>
		</SmokedGroupCtx.Provider>
	);
});

SmokedGroup.displayName = "SmokedGroup";
