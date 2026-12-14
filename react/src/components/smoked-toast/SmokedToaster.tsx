import {
	forwardRef,
	useCallback,
	useEffect,
	useRef,
	useState,
	useSyncExternalStore,
	type FocusEvent as ReactFocusEvent,
	type KeyboardEvent as ReactKeyboardEvent,
	type PointerEvent as ReactPointerEvent,
} from "react";
import { cn } from "../../utils.js";
import { Portal } from "../../internals/Portal.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useConstant } from "../../internals/dom/ssr.js";
import { useEventCallback } from "../../internals/dom/use-event-callback.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	attachGlass,
	type GlassBackdrop,
	type GlassShape,
	type GlassView,
	type GlassTone,
} from "../../internals/glass/glass-engine.js";
import { createSpring, stepSpring, type GlassSpring } from "../../internals/glass/glass-spring.js";
import {
	SMOKED_TOAST_DAMPING,
	SMOKED_TOAST_FREQUENCY,
	SMOKED_TOAST_INSET,
	SMOKED_TOAST_PEEK,
	SMOKED_TOAST_RIPPLE_HOLD,
	smokedToastAnnouncement,
	smokedToastBox,
	smokedToastDrag,
	smokedToastEnterSlot,
	smokedToastExtent,
	smokedToastFromBottom,
	smokedToastRipple,
	smokedToastStack,
	smokedToastSwipeDismisses,
	smokedToastSwipeSide,
	type SmokedToastItem,
	type SmokedToastPosition,
	type SmokedToastSlot,
	type SmokedToastVariant,
} from "./smoked-toast-core.js";
import {
	activeSmokedToaster,
	claimSmokedToaster,
	smokedToastAnnouncer,
	smokedToastStore,
	subscribeSmokedToasters,
} from "./smoked-toast.js";
import "./smoked-toast.css";

export interface SmokedToasterProps {
	/** Corner (or edge centre) the stack anchors to. */
	position?: SmokedToastPosition;
	/** Default time on screen, ms, for toasts that do not set their own. */
	duration?: number;
	/** Toasts kept at once (1 to 5); a new one past it pushes out the oldest. */
	max?: number;
	/** Accessible name of the list of toasts. */
	label?: string;
	/** Accessible name of each close button. */
	closeLabel?: string;
	/**
	 * What the glass shows through: `"none"` (flat smoke), `"page"` (the live page behind
	 * it), an `<img>` or `<canvas>` on the page, a detached image/canvas/bitmap, or a provider.
	 */
	backdrop?: GlassBackdrop;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** Glow hue per variant, merged over the defaults. */
	glows?: Partial<Record<SmokedToastVariant, string>>;
	/** Additional CSS classes on the toaster box. */
	className?: string;
}

/** Hues the light takes per variant: house names or `#hex`. */
export const SMOKED_TOAST_GLOWS: Readonly<Record<SmokedToastVariant, string>> = Object.freeze({
	default: "violet",
	info: "blue",
	success: "green",
	error: "#f0525f",
	loading: "violet",
});

/** The glass view holds 8 shapes. */
const SHAPE_CAP = 8;
/** A drag follows the pointer on a stiff spring (glass and text alike). */
const DRAG_SPRING = [16, 1] as const;
/** Leaving: quick, no overshoot. */
const EXIT_SPRING = [3.6, 1] as const;
/** How long a leaving toast stays (its glass has shrunk away by then), ms. */
const EXIT_MS = 380;
/** When the arrival light starts, ms after the toast appears. */
const RIPPLE_DELAY = 90;
/**
 * Smooth-union radius, CSS px: fillets the steps where older toasts peek out
 * behind the front one, and stays below half the gap, so expanded toasts
 * never bridge.
 */
const UNION = 8;
/** Pointer travel before a press becomes a drag, CSS px. */
const DRAG_SLOP = 4;
/** Corner radius of a toast, CSS px: the same as `.fancy-smoked-toast` in the CSS file. */
const RADIUS = 18;

const NO_ITEMS: readonly SmokedToastItem[] = [];

const POSITIONS: Record<SmokedToastPosition, string> = {
	"top-left": "top-0 left-0",
	"top-center": "top-0 inset-x-0 mx-auto",
	"top-right": "top-0 right-0",
	"bottom-left": "bottom-0 left-0",
	"bottom-center": "bottom-0 inset-x-0 mx-auto",
	"bottom-right": "bottom-0 right-0",
};

type Leaving = false | "dismiss" | "swipe";

interface Entry {
	id: string;
	item: SmokedToastItem;
	leaving: Leaving;
	/** Swipe direction when leaving by swipe. */
	dir: number;
}

interface Motion {
	el: HTMLElement | null;
	body: HTMLElement | null;
	x: GlassSpring;
	y: GlassSpring;
	s: GlassSpring;
	/** Height the box is held at, CSS px (a collapsed older toast takes the front one's). */
	height: number;
	shape: GlassShape | null;
	/** Pointer drag offset, CSS px. */
	drag: number;
	dragging: boolean;
	entered: boolean;
	version: number;
	timers: ReturnType<typeof setTimeout>[];
}

interface Press {
	id: string;
	pointer: number;
	x0: number;
	t: number;
	vx: number;
	moved: boolean;
}

/** Focus a pointer put on a button is not `:focus-visible`; keyboard focus is. */
function focusVisible(el: EventTarget | null): boolean {
	if (!(el instanceof Element)) return false;
	try {
		return el.matches(":focus-visible");
	} catch {
		return true;
	}
}

function subscribeItems(fn: () => void): () => void {
	return smokedToastStore.subscribe(fn);
}
const getItems = () => smokedToastStore.items;
const getServerItems = () => NO_ITEMS;
const getServerToaster = () => null;

/**
 * SmokedToaster - frosted glass toasts, drawn by the shared WebGL2 glass
 * engine. Mount one anywhere and call `smokedToast()` from anywhere; with
 * several mounted, only the one mounted last shows the stack.
 *
 * Without WebGL2, on the server and before the first frame, a CSS glass shows.
 */
export const SmokedToaster = forwardRef<HTMLDivElement, SmokedToasterProps>(function SmokedToaster(
	{
		position = "bottom-right",
		duration = 5000,
		max = 3,
		label = "Notifications",
		closeLabel = "Dismiss",
		backdrop = "page",
		tone = "auto",
		glows,
		className = "",
	},
	forwardedRef
) {
	const [host, setHost] = useState<HTMLDivElement | null>(null);
	const setRef = useComposedRefs<HTMLDivElement>(forwardedRef, setHost);
	const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
	const [view, setView] = useState<GlassView | null>(null);
	const reduced = useReducedMotion();

	// Only the toaster mounted last shows the stack (see claimSmokedToaster).
	const [claim, setClaim] = useState<ReturnType<typeof claimSmokedToaster> | null>(null);
	const lastToaster = useSyncExternalStore(
		subscribeSmokedToasters,
		activeSmokedToaster,
		getServerToaster
	);
	const active = claim !== null && claim.token === lastToaster;
	const items = useSyncExternalStore(subscribeItems, getItems, getServerItems);
	const shown = active ? items : NO_ITEMS;

	const [hovered, setHovered] = useState(false);
	const [focusWithin, setFocusWithin] = useState(false);
	const [pinned, setPinned] = useState(false);
	const [hidden, setHidden] = useState(false);
	const expanded = hovered || focusWithin || pinned;
	const fromBottom = smokedToastFromBottom(position);

	const [entries, setEntries] = useState<Entry[]>([]);
	const [extent, setExtent] = useState<{ top: number; bottom: number } | null>(null);
	// Each announcement is a new node (keyed by `n`), so the same text twice is read twice.
	const [politeAnnouncement, setPolite] = useState({ text: "", n: 0 });
	const [assertiveAnnouncement, setAssertive] = useState({ text: "", n: 0 });

	const st = useConstant(() => ({
		entries: [] as Entry[],
		motions: new Map<string, Motion>(),
		refs: new Map<string, (el: HTMLLIElement | null) => void>(),
		exits: new Map<string, ReturnType<typeof setTimeout>>(),
		/** Ids that left by swipe, with their direction, until their entry notices. */
		swiped: new Map<string, number>(),
		said: 0,
		/** The live view, read by `layout` in the same commit that attaches it. */
		view: null as GlassView | null,
		/** Where focus was before it entered the stack: it goes back there when the last toast closes. */
		focusOrigin: null as HTMLElement | null,
		press: null as Press | null,
		frame: 0,
		last: 0,
	}));

	// Long-lived closures (timers, document listeners) read the latest values here.
	const live = useLiveRef({ expanded, fromBottom, reduced, host, pinned, glows });
	const initRef = useLiveRef({ tone, backdrop, reduced });

	// ---- live regions (same contract as Toaster) ---------------------------------

	useEffect(() => {
		if (!active) return;
		// The announcer is shared, so a toaster that takes over skips what was read already.
		for (const item of smokedToastAnnouncer.fresh(shown)) {
			const next = { text: smokedToastAnnouncement(item), n: ++st.said };
			if (item.variant === "error") setAssertive(next);
			else setPolite(next);
		}
	}, [active, shown, st]);

	// ---- entries: the store's toasts plus the ones on their way out ------------

	function commitEntries(next: Entry[]) {
		st.entries = next;
		setEntries(next);
	}

	function motionOf(id: string): Motion {
		let m = st.motions.get(id);
		if (!m) {
			m = {
				el: null,
				body: null,
				x: createSpring(0, SMOKED_TOAST_FREQUENCY, SMOKED_TOAST_DAMPING),
				y: createSpring(0, SMOKED_TOAST_FREQUENCY, SMOKED_TOAST_DAMPING),
				s: createSpring(1, SMOKED_TOAST_FREQUENCY, SMOKED_TOAST_DAMPING),
				height: 0,
				shape: null,
				drag: 0,
				dragging: false,
				entered: false,
				version: -1,
				timers: [],
			};
			st.motions.set(id, m);
		}
		return m;
	}

	function drop(id: string) {
		const m = st.motions.get(id);
		if (m) {
			for (const t of m.timers) clearTimeout(t);
			m.shape?.remove();
		}
		st.motions.delete(id);
		st.swiped.delete(id);
		st.refs.delete(id);
		commitEntries(st.entries.filter((e) => e.id !== id));
	}

	useEffect(() => {
		const current = shown;
		const ids = new Set(current.map((i) => i.id));
		const next: Entry[] = [];
		for (const e of st.entries) {
			const item = current.find((i) => i.id === e.id);
			if (item) next.push({ ...e, item });
			else if (e.leaving) next.push(e);
			else next.push({ ...e, leaving: st.swiped.has(e.id) ? "swipe" : "dismiss" });
		}
		for (const item of current) {
			if (!next.some((e) => e.id === item.id)) {
				next.push({ id: item.id, item, leaving: false, dir: 0 });
			}
		}
		for (const e of next) {
			if (e.leaving && !ids.has(e.id) && !st.exits.has(e.id)) {
				st.exits.set(
					e.id,
					setTimeout(() => {
						st.exits.delete(e.id);
						drop(e.id);
					}, EXIT_MS)
				);
			}
		}
		commitEntries(next);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [shown]);

	// ---- stack state -------------------------------------------------------------

	useEffect(() => {
		if (active) smokedToastStore.configure({ duration, max });
	}, [active, duration, max]);

	// Timers stop while the stack is looked at or the tab is hidden.
	useEffect(() => {
		if (!active) return;
		if (hovered || focusWithin || pinned || hidden) smokedToastStore.pause();
		else smokedToastStore.resume();
	}, [active, hovered, focusWithin, pinned, hidden]);

	useEffect(() => {
		const c = claimSmokedToaster();
		setClaim(c);
		const onVisibility = () => setHidden(document.hidden);
		onVisibility();
		document.addEventListener("visibilitychange", onVisibility);
		// A tap outside lets a touch-opened stack collapse again.
		const onDown = (e: PointerEvent) => {
			const el = live.current.host;
			if (live.current.pinned && el && !(e.target instanceof Node && el.contains(e.target))) {
				setPinned(false);
			}
		};
		document.addEventListener("pointerdown", onDown, true);
		return () => {
			document.removeEventListener("visibilitychange", onVisibility);
			document.removeEventListener("pointerdown", onDown, true);
			const wasActive = c.active;
			c.release();
			setClaim(null);
			if (wasActive) {
				smokedToastStore.resume();
				smokedToastStore.suspend();
			}
		};
	}, [live]);

	// ---- motion ------------------------------------------------------------------

	function glowOf(variant: SmokedToastVariant): string {
		return live.current.glows?.[variant] ?? SMOKED_TOAST_GLOWS[variant];
	}

	function width(): number {
		return Math.max((live.current.host?.clientWidth ?? 0) - 2 * SMOKED_TOAST_INSET, 0);
	}

	function box(m: Motion) {
		return {
			x: m.x.value + m.drag,
			slot: {
				y: m.y.value,
				height: m.height,
				scale: m.s.value,
				opacity: 1,
				depth: 0,
			} satisfies SmokedToastSlot,
			w: width(),
		};
	}

	function writeEl(m: Motion) {
		if (!m.el) return;
		const { x, slot } = box(m);
		m.el.style.transform = `translate3d(${x.toFixed(2)}px, ${slot.y.toFixed(2)}px, 0) scale(${slot.scale.toFixed(4)})`;
		m.el.style.height = `${m.height}px`;
	}

	function step(now: number) {
		st.frame = 0;
		const dt = st.last ? (now - st.last) / 1000 : 1 / 60;
		st.last = now;
		let moving = false;
		for (const m of st.motions.values()) {
			for (const sp of [m.x, m.y, m.s]) if (stepSpring(sp, dt)) moving = true;
			writeEl(m);
		}
		if (moving) st.frame = requestAnimationFrame(step);
		else st.last = 0;
	}

	function run() {
		if (st.frame || typeof requestAnimationFrame === "undefined") return;
		st.frame = requestAnimationFrame(step);
	}

	function retune(m: Motion, [f, z]: readonly [number, number]) {
		for (const sp of [m.x, m.y, m.s]) {
			sp.frequency = f;
			sp.damping = z;
		}
		m.shape?.update({ layoutFrequency: f, layoutDamping: z });
	}

	const glassRect = smokedToastBox;

	function shapeCount(): number {
		let n = 0;
		for (const m of st.motions.values()) if (m.shape) n++;
		return n;
	}

	function shapeSpec(variant: SmokedToastVariant, rect: ReturnType<typeof smokedToastBox>) {
		return {
			kind: "body" as const,
			radius: RADIUS,
			glow: glowOf(variant),
			swell: false,
			press: true,
			layoutFrequency: SMOKED_TOAST_FREQUENCY,
			layoutDamping: SMOKED_TOAST_DAMPING,
			rect,
		};
	}

	/** Light one toast: from its visible strip while collapsed, its centre otherwise. */
	function light(m: Motion, delay: number) {
		if (!m.shape || !live.current.host || live.current.reduced) return;
		const shape = m.shape;
		m.timers.push(
			setTimeout(() => {
				const lv = live.current;
				if (!lv.host || !m.el) return;
				const hr = lv.host.getBoundingClientRect();
				const { x, slot, w } = box(m);
				const b = smokedToastBox({ ...slot, y: m.y.target, scale: m.s.target }, x, w);
				const depth = Number(m.el.dataset.depth ?? 0);
				let y = b.y + b.height / 2;
				if (!lv.expanded && depth > 0) {
					y = lv.fromBottom ? b.y + SMOKED_TOAST_PEEK / 2 : b.y + b.height - SMOKED_TOAST_PEEK / 2;
				}
				shape.press(hr.left + b.x + b.width / 2, hr.top + y);
				m.timers.push(setTimeout(() => shape.release(), SMOKED_TOAST_RIPPLE_HOLD));
			}, delay)
		);
	}

	/** The arrival signal: one pass of light from the newest toast back through the stack. */
	function ripple(count: number) {
		const liveEntries = st.entries.filter((e) => !e.leaving).reverse();
		for (const { depth, delay } of smokedToastRipple(count)) {
			const e = liveEntries[depth];
			const m = e && st.motions.get(e.id);
			if (m) light(m, RIPPLE_DELAY + delay);
		}
	}

	/** Lay the stack out and send text and glass to it with the same springs. */
	const layout = useEventCallback(() => {
		if (!host) return;
		const view = st.view;
		const H = host.clientHeight;
		const w = width();
		const x0 = SMOKED_TOAST_INSET;
		const snap = reduced;
		const liveEntries = st.entries.filter((e) => !e.leaving).reverse();
		const heights = liveEntries.map((e) => st.motions.get(e.id)?.body?.offsetHeight ?? 0);
		const slots = smokedToastStack(heights, { expanded, position, hostHeight: H });
		const nextExtent = smokedToastExtent(slots);
		setExtent((prev) =>
			prev === nextExtent ||
			(prev && nextExtent && prev.top === nextExtent.top && prev.bottom === nextExtent.bottom)
				? prev
				: nextExtent
		);
		const arrived: string[] = [];

		liveEntries.forEach((e, k) => {
			const m = motionOf(e.id);
			const slot = slots[k]!;
			if (!m.el) return;
			m.el.dataset.depth = String(k);
			// Past the glass cap a toast draws a CSS glass of its own.
			m.el.toggleAttribute("data-glass-overflow", !!view && m.entered && !m.shape);
			m.el.dataset.visible = slot.opacity > 0 ? "true" : "false";
			m.height = slot.height;
			if (m.entered && !m.shape && view && shapeCount() < SHAPE_CAP) {
				// Entered before the view was there (or across a re-attach): glass it where it stands.
				m.shape = view.addShape(m.el, shapeSpec(e.item.variant, glassRect(slot, x0 + m.drag, w)));
				m.el.removeAttribute("data-glass-overflow");
			}
			if (!m.entered) {
				m.entered = true;
				const from = smokedToastEnterSlot(slot, position, H);
				m.x.value = m.x.target = x0;
				m.y.value = snap ? slot.y : from.y;
				m.s.value = snap ? slot.scale : from.scale;
				if (view && st.motions.size <= SHAPE_CAP) {
					m.shape = view.addShape(
						m.el,
						shapeSpec(e.item.variant, glassRect(snap ? slot : from, x0, w))
					);
				}
				m.version = e.item.version;
				arrived.push(e.id);
			}
			if (m.version !== e.item.version) {
				m.version = e.item.version;
				m.shape?.update({ glow: glowOf(e.item.variant) });
				light(m, 0);
			}
			m.x.target = x0;
			m.y.target = slot.y;
			m.s.target = slot.scale;
			if (snap) for (const sp of [m.x, m.y, m.s]) sp.value = sp.target;
			if (!m.dragging) m.shape?.update({ rect: glassRect(slot, x0 + m.drag, w) });
			writeEl(m);
		});

		for (const e of st.entries) {
			if (!e.leaving) continue;
			const m = st.motions.get(e.id);
			if (!m || m.el?.dataset.leaving) continue;
			if (m.el) {
				m.el.dataset.leaving = e.leaving;
				m.el.dataset.visible = "false";
			}
			m.dragging = false;
			retune(m, EXIT_SPRING);
			if (e.leaving === "swipe") {
				const dir = st.swiped.get(e.id) || 1;
				m.x.value += m.drag;
				m.drag = 0;
				m.x.target = x0 + dir * (w + 2 * SMOKED_TOAST_INSET);
				m.shape?.update({
					rect: glassRect({ ...box(m).slot, y: m.y.target, scale: m.s.target }, m.x.target, w),
				});
			} else {
				// Shrinks into itself: the glass draws in to its centre line.
				const slot = { ...box(m).slot, y: m.y.target, scale: m.s.target };
				const b = glassRect(slot, m.x.target, w);
				m.s.target = Math.max(m.s.target - 0.06, 0.5);
				m.shape?.update({
					rect: { x: b.x + b.width / 2, y: b.y + b.height / 2, width: 0, height: 0 },
				});
			}
			if (snap) {
				for (const sp of [m.x, m.y, m.s]) sp.value = sp.target;
			}
		}

		run();
		if (!snap && arrived.length) ripple(liveEntries.length);
	});

	// One view per mount of the box. The engine keeps its context across detach,
	// so Strict Mode's attach, detach, attach ends with exactly one live view.
	useEffect(() => {
		if (!host || !canvas) return;
		const init = initRef.current;
		const v = attachGlass({
			host,
			canvas,
			backdrop: init.backdrop,
			tone: init.tone,
			union: UNION,
			reducedMotion: init.reduced,
		});
		if (!v) return;
		st.view = v;
		setView(v);
		return () => {
			for (const m of st.motions.values()) m.shape = null;
			st.view = null;
			setView(null);
			v.detach();
		};
	}, [host, canvas, initRef, st]);

	useEffect(() => {
		view?.update({ tone, backdrop, reducedMotion: reduced });
	}, [view, tone, backdrop, reduced]);

	// Re-lay out on any change of the list, the expansion or the anchor.
	useEffect(() => {
		layout();
	}, [entries, expanded, position, view, reduced, host, layout]);

	// Toasts that change size (a promise toast's new text, a font) move the stack.
	useEffect(() => {
		if (!host || typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(() => layout());
		ro.observe(host);
		for (const m of st.motions.values()) if (m.body) ro.observe(m.body);
		return () => ro.disconnect();
	}, [host, entries, layout, st]);

	useEffect(
		() => () => {
			if (st.frame) cancelAnimationFrame(st.frame);
			st.frame = 0;
			for (const t of st.exits.values()) clearTimeout(t);
			st.exits.clear();
			for (const m of st.motions.values()) for (const t of m.timers) clearTimeout(t);
		},
		[st]
	);

	// ---- per toast -----------------------------------------------------------------

	/** One stable ref callback per toast id, so React does not detach and reattach it each render. */
	const refFor = useCallback(
		(id: string) => {
			let cb = st.refs.get(id);
			if (!cb) {
				cb = (el) => {
					if (el) {
						const m = motionOf(id);
						m.el = el;
						m.body = el.querySelector<HTMLElement>("[data-smoked-toast-body]");
					} else {
						const m = st.motions.get(id);
						if (m) {
							m.el = null;
							m.body = null;
						}
					}
				};
				st.refs.set(id, cb);
			}
			return cb;
		},
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[st]
	);

	const swipeSide = () =>
		smokedToastSwipeSide(position, !!host && getComputedStyle(host).direction === "rtl");

	function onPointerDown(e: ReactPointerEvent<HTMLLIElement>, id: string) {
		if (e.pointerType === "touch") setPinned(true);
		if (e.button !== 0 || (e.target as Element).closest("button, a, input")) return;
		st.press = { id, pointer: e.pointerId, x0: e.clientX, t: e.timeStamp, vx: 0, moved: false };
		e.currentTarget.setPointerCapture?.(e.pointerId);
	}

	function onPointerMove(e: ReactPointerEvent<HTMLLIElement>) {
		const press = st.press;
		if (!press || e.pointerId !== press.pointer) return;
		const m = st.motions.get(press.id);
		if (!m) return;
		const dx = e.clientX - press.x0;
		if (!press.moved && Math.abs(dx) < DRAG_SLOP) return;
		if (!press.moved) {
			press.moved = true;
			m.dragging = true;
			retune(m, DRAG_SPRING);
		}
		const dt = Math.max(e.timeStamp - press.t, 1);
		const next = smokedToastDrag(dx, swipeSide());
		press.vx = (next - m.drag) / dt;
		press.t = e.timeStamp;
		m.drag = next;
		const { slot, w } = box(m);
		m.shape?.update({
			rect: glassRect({ ...slot, y: m.y.target, scale: m.s.target }, m.x.target + m.drag, w),
		});
		writeEl(m);
	}

	function onPointerUp(e: ReactPointerEvent<HTMLLIElement>) {
		const press = st.press;
		if (!press || e.pointerId !== press.pointer) return;
		const { id, moved, vx } = press;
		st.press = null;
		const m = st.motions.get(id);
		if (!m || !moved) return;
		if (smokedToastSwipeDismisses(m.drag, vx, swipeSide())) {
			st.swiped.set(id, Math.sign(m.drag));
			smokedToastStore.dismiss(id, "swipe");
			return;
		}
		// Back to its place: the offset moves into the spring, which carries it home.
		m.x.value += m.drag;
		m.drag = 0;
		m.dragging = false;
		retune(m, [SMOKED_TOAST_FREQUENCY, SMOKED_TOAST_DAMPING]);
		layout();
	}

	/** `keyboard`: the toast was closed from the keyboard, so focus moves on with it. */
	function dismiss(id: string, keyboard: boolean) {
		if (keyboard && host) {
			const rest = st.entries.filter((e) => !e.leaving && e.id !== id);
			const nextId = rest[rest.length - 1]?.id;
			const el = nextId ? st.motions.get(nextId)?.el : null;
			const next = el?.querySelector<HTMLElement>("[data-smoked-toast-close]");
			if (next) next.focus();
			else if (st.focusOrigin?.isConnected) st.focusOrigin.focus();
			else if (
				document.activeElement instanceof HTMLElement &&
				host.contains(document.activeElement)
			) {
				document.activeElement.blur();
				setFocusWithin(false);
			}
		}
		smokedToastStore.dismiss(id);
	}

	function onFocus(e: ReactFocusEvent<HTMLDivElement>) {
		const from = e.relatedTarget;
		if (!(from instanceof Node && host?.contains(from))) {
			st.focusOrigin = from instanceof HTMLElement ? from : null;
		}
		// Focus a pointer put on a button does not hold the stack open; keyboard focus does.
		setFocusWithin(focusVisible(e.target));
	}

	function onKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
		if (e.key !== "Escape") return;
		const li = (e.target as Element).closest<HTMLElement>("[data-smoked-toast]");
		const id = li?.dataset.id;
		if (!id) return;
		e.preventDefault();
		dismiss(id, true);
	}

	function onAction(item: SmokedToastItem) {
		smokedToastStore.settleAction(item.id);
		item.action?.onClick();
	}

	return (
		<Portal>
			<div className="contents">
				{/* Only the toaster mounted last shows the stack (and owns the live regions). */}
				{active && (
					<>
						<div aria-live="polite" aria-atomic="true" className="sr-only">
							<span key={politeAnnouncement.n}>{politeAnnouncement.text}</span>
						</div>
						<div aria-live="assertive" aria-atomic="true" className="sr-only">
							<span key={assertiveAnnouncement.n}>{assertiveAnnouncement.text}</span>
						</div>

						<div
							ref={setRef}
							className={cn(
								"fancy-smoked-toaster fixed isolate z-50",
								POSITIONS[position],
								className
							)}
							data-glass-host=""
							data-glass-tone={tone === "auto" ? undefined : tone}
							data-position={position}
							data-expanded={expanded ? "true" : "false"}
							onPointerOver={() => setHovered(true)}
							onPointerOut={(e) => {
								const to = e.relatedTarget;
								if (to instanceof Node && host?.contains(to)) return;
								setHovered(false);
							}}
							onFocus={onFocus}
							onBlur={(e) => {
								const to = e.relatedTarget;
								if (to instanceof Node && host?.contains(to)) return;
								setFocusWithin(false);
							}}
							onKeyDown={onKeyDown}
						>
							<canvas
								ref={setCanvas}
								className="fancy-smoked-toaster-canvas"
								aria-hidden="true"
								data-glass-canvas=""
							/>
							{extent && (
								<div
									className="fancy-smoked-toaster-hit"
									aria-hidden="true"
									style={{ top: extent.top - 8, height: extent.bottom - extent.top + 16 }}
								/>
							)}
							<ol className="fancy-smoked-toaster-list" aria-label={label}>
								{entries.map((entry) => {
									const item = entry.item;
									return (
										<li
											key={entry.id}
											ref={refFor(entry.id)}
											className="fancy-smoked-toast"
											data-smoked-toast=""
											data-id={entry.id}
											data-variant={item.variant}
											data-visible="false"
											onPointerDown={(e) => onPointerDown(e, entry.id)}
											onPointerMove={onPointerMove}
											onPointerUp={onPointerUp}
											onPointerCancel={onPointerUp}
										>
											<div className="fancy-smoked-toast-body" data-smoked-toast-body="">
												{item.variant !== "default" && (
													<span className="fancy-smoked-toast-icon" aria-hidden="true">
														{item.variant === "loading" ? (
															<span className="fancy-smoked-toast-spinner" />
														) : (
															<svg
																viewBox="0 0 16 16"
																fill="none"
																stroke="currentColor"
																strokeWidth="1.6"
																strokeLinecap="round"
																strokeLinejoin="round"
															>
																{item.variant === "success" ? (
																	<path d="m4 8.4 2.6 2.6L12 5.4" />
																) : item.variant === "error" ? (
																	<path d="M8 4.6v4.2M8 11.2v.2" />
																) : (
																	<path d="M8 7.2v4.2M8 4.6v.2" />
																)}
															</svg>
														)}
													</span>
												)}
												<div className="fancy-smoked-toast-text">
													<p className="fancy-smoked-toast-title">{item.title}</p>
													{item.description && (
														<p className="fancy-smoked-toast-description">{item.description}</p>
													)}
												</div>
												{item.action && (
													<button
														type="button"
														className="fancy-smoked-toast-action"
														onClick={() => onAction(item)}
													>
														{item.action.label}
													</button>
												)}
												<button
													type="button"
													className="fancy-smoked-toast-close"
													aria-label={closeLabel}
													data-smoked-toast-close=""
													onClick={(e) => dismiss(entry.id, e.detail === 0)}
												>
													<svg
														viewBox="0 0 16 16"
														fill="none"
														stroke="currentColor"
														strokeWidth="1.6"
														strokeLinecap="round"
														aria-hidden="true"
													>
														<path d="m4.5 4.5 7 7m0-7-7 7" />
													</svg>
												</button>
											</div>
										</li>
									);
								})}
							</ol>
						</div>
					</>
				)}
			</div>
		</Portal>
	);
});

SmokedToaster.displayName = "SmokedToaster";
