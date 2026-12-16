import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../../utils.js";
import { useFancyId } from "../../internals/use-id.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useConstant } from "../../internals/dom/ssr.js";
import { useEventCallback } from "../../internals/dom/use-event-callback.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	attachGlass,
	type GlassBackdrop,
	type GlassShape,
	type GlassShapeSpec,
	type GlassView,
	type GlassTone,
} from "../../internals/glass/glass-engine.js";
import { createSpring, stepSpring, type GlassSpring } from "../../internals/glass/glass-spring.js";
import {
	SMOKED_ACCORDION_DAMPING,
	SMOKED_ACCORDION_FREQUENCY,
	SMOKED_ACCORDION_MAX_TILES,
	SMOKED_ACCORDION_OVERSHOOT_HOLD,
	smokedAccordionCanClose,
	smokedAccordionIdPart,
	smokedAccordionMove,
	smokedAccordionOpen,
	smokedAccordionOvershoot,
	smokedAccordionShift,
	smokedAccordionStretch,
	smokedAccordionTiles,
	smokedAccordionToggle,
	smokedAccordionValueFor,
	type SmokedAccordionBox,
	type SmokedAccordionType,
	type SmokedAccordionValue,
} from "./smoked-accordion-core.js";
import { SmokedAccordionCtx, type SmokedAccordionContext } from "./types.js";
import type { SmokedAccordionHeadingLevel } from "./types.js";
import "./smoked-accordion.css";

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

export interface SmokedAccordionProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"className" | "children" | "defaultValue"
> {
	/** `"single"` keeps one item open at a time, `"multiple"` lets any number be. */
	type?: SmokedAccordionType;
	/**
	 * The open item, controlled: a string for `type="single"` (`""` when none is open), a
	 * string array for `type="multiple"`.
	 */
	value?: SmokedAccordionValue;
	/** The open item at mount when uncontrolled. */
	defaultValue?: SmokedAccordionValue;
	/** Called with the new value each time an item opens or closes. */
	onValueChange?: (value: SmokedAccordionValue) => void;
	/** With `type="single"`, lets the open item close again. Ignored for `"multiple"`. */
	collapsible?: boolean;
	/** Disables every item. */
	disabled?: boolean;
	/** Level of the heading that wraps each trigger, 1 to 6. */
	headingLevel?: SmokedAccordionHeadingLevel;
	/** Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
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
	/** Additional CSS classes. Set the tile corner radius here (`rounded-*`). */
	className?: string;
	/** The `SmokedAccordionItem`s. */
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

function triggerOf(el: HTMLElement): HTMLElement | null {
	return el.querySelector<HTMLElement>("[data-smoked-accordion-trigger]");
}

function boxOf(el: HTMLElement): SmokedAccordionBox {
	return { x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight };
}

function writeSlide(el: HTMLElement, sp: GlassSpring) {
	const y = sp.value;
	el.style.transform = Math.abs(y) < 0.05 ? "" : `translate3d(0, ${y.toFixed(2)}px, 0)`;
}

/**
 * SmokedAccordion - dark glass tiles that part to open one, drawn by the shared
 * WebGL2 glass engine. Closed neighbours draw as one slab; the open item
 * parts from it with a gap.
 *
 * Without WebGL2, on the server and before the first frame, a CSS glass shows.
 */
export const SmokedAccordion = forwardRef<HTMLDivElement, SmokedAccordionProps>(
	function SmokedAccordion(
		{
			type = "single",
			value: valueProp,
			defaultValue,
			onValueChange,
			collapsible = false,
			disabled = false,
			headingLevel = 3,
			glow = "violet",
			backdrop = "none",
			tone = "auto",
			className = "",
			children,
			...rest
		},
		forwardedRef
	) {
		const hostRef = useRef<HTMLDivElement | null>(null);
		const setRef = useComposedRefs<HTMLDivElement>(forwardedRef, hostRef);
		const canvasRef = useRef<HTMLCanvasElement>(null);
		const [view, setView] = useState<GlassView | null>(null);
		const reduced = useReducedMotion();

		// SSR-stable ids: trigger and region must agree before hydration.
		const uid = useFancyId("smoked-accordion");

		const isControlled = valueProp !== undefined;
		const [uncontrolled, setUncontrolled] = useState<SmokedAccordionValue | undefined>(
			defaultValue
		);
		const value = isControlled ? valueProp : uncontrolled;
		const emit = useEventCallback(onValueChange);

		const openList = smokedAccordionOpen(type, value);
		const openKey = openList.join("\u0000");
		// The key is the identity of the list: an inline array does not re-run the effects.
		const open = useMemo(() => openList, [openKey]); // eslint-disable-line react-hooks/exhaustive-deps

		const [members, setMembers] = useState<Member[]>([]);
		const ordered = useMemo(() => domOrder(members), [members]);
		const glassMembers = useMemo(() => ordered.slice(0, SMOKED_ACCORDION_MAX_TILES), [ordered]);
		const overflow = useMemo(
			() => new Set(ordered.slice(SMOKED_ACCORDION_MAX_TILES).map((m) => m.el)),
			[ordered]
		);

		const warnedRef = useRef(false);
		useEffect(() => {
			if (isDev() && !warnedRef.current && overflow.size > 0) {
				warnedRef.current = true;
				console.warn(
					`[SmokedAccordion] ${ordered.length} items: the glass holds ${SMOKED_ACCORDION_MAX_TILES}; the rest draw a CSS tile of their own.`
				);
			}
		}, [overflow, ordered]);

		// Mount-time values are read through a ref, so no prop can rebuild the engine.
		const initRef = useLiveRef({ tone, backdrop, reduced });

		// ---- context ------------------------------------------------------------

		const toggle = useEventCallback((item: string) => {
			const next = smokedAccordionToggle(type, collapsible, open, item);
			if (next === null) return;
			const emitted = smokedAccordionValueFor(type, next);
			if (!isControlled) setUncontrolled(emitted);
			emit(emitted);
		});

		const navigate = useCallback((origin: HTMLElement, key: string) => {
			const host = hostRef.current;
			if (!host) return false;
			const all = Array.from(
				host.querySelectorAll<HTMLButtonElement>("[data-smoked-accordion-trigger]:not(:disabled)")
			).filter((b) => b.closest("[data-smoked-accordion]") === host);
			const to = smokedAccordionMove(all.length, all.indexOf(origin as HTMLButtonElement), key);
			if (to < 0) return false;
			all[to]?.focus();
			return true;
		}, []);

		const register = useCallback((el: HTMLElement, isDisabled: boolean) => {
			const m: Member = { el, disabled: isDisabled };
			setMembers((list) => [...list, m]);
			return () => setMembers((list) => list.filter((x) => x !== m));
		}, []);

		const context = useMemo<SmokedAccordionContext>(
			() => ({
				type,
				headingLevel,
				disabled,
				isOpen: (item) => open.includes(item),
				isLocked: (item) => open.includes(item) && !smokedAccordionCanClose(type, collapsible),
				toggle,
				triggerId: (item) => `${uid}-trigger-${smokedAccordionIdPart(item)}`,
				contentId: (item) => `${uid}-content-${smokedAccordionIdPart(item)}`,
				navigate,
				register,
				isOverflow: (el) => !!el && overflow.has(el),
			}),
			[type, headingLevel, disabled, open, collapsible, toggle, uid, navigate, register, overflow]
		);

		// ---- motion -------------------------------------------------------------
		//
		// The layout is the browser's: an item opens or closes at once in the DOM.
		// What moves is what the eye follows. Each item's content slides from where
		// it was to where it now is (a transform on the item, never on the host),
		// and its glass tile moves with the same spring, so text and glass stay
		// together. An opening tile reaches a little past its height, then settles.

		const st = useConstant(() => ({
			shapes: new Map<HTMLElement, GlassShape>(),
			/** Layout top of each item at the last pass (offsetTop: transforms never feed back). */
			tops: new Map<HTMLElement, number>(),
			slides: new Map<HTMLElement, GlassSpring>(),
			tileHeights: new Map<HTMLElement, number>(),
			wasOpen: new Map<HTMLElement, boolean>(),
			holds: new Map<HTMLElement, ReturnType<typeof setTimeout>>(),
			radius: 0,
			frame: 0,
			last: 0,
		}));

		function readRadius() {
			const host = hostRef.current;
			if (host) st.radius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0;
		}

		function step(now: number) {
			st.frame = 0;
			const dt = st.last ? (now - st.last) / 1000 : 1 / 60;
			st.last = now;
			let moving = false;
			for (const [el, sp] of st.slides) {
				if (stepSpring(sp, dt)) moving = true;
				writeSlide(el, sp);
			}
			if (moving) st.frame = requestAnimationFrame(step);
			else st.last = 0;
		}

		function startSlides() {
			if (st.frame || typeof requestAnimationFrame === "undefined") return;
			st.frame = requestAnimationFrame(step);
		}

		function stopSlides() {
			if (st.frame) cancelAnimationFrame(st.frame);
			st.frame = 0;
			st.last = 0;
		}

		/** Tiles of the glass members, host-local CSS px, with the joints pushed under. */
		function tiles(list: HTMLElement[]): SmokedAccordionBox[] {
			const boxes = list.map(boxOf);
			const overlap = Math.min(st.radius, ...boxes.map((b) => Math.min(b.width, b.height) / 2));
			return smokedAccordionTiles(
				boxes,
				list.map((el) => el.dataset.state === "open"),
				overlap
			);
		}

		/**
		 * Measure the items and move content and glass to the new layout. `animate`
		 * slides from where things were; otherwise (first pass, reduced motion)
		 * everything lands at once.
		 */
		const layout = useEventCallback((animate: boolean) => {
			if (!hostRef.current) return;
			readRadius();
			const list = ordered.map((m) => m.el);
			const moving = animate && !reduced;

			const boxes = list.map(boxOf);
			const before = list.map((el) => {
				const top = st.tops.get(el);
				return top === undefined ? undefined : top + (st.slides.get(el)?.value ?? 0);
			});
			const shift = smokedAccordionShift(
				before,
				boxes.map((b) => b.y)
			);
			list.forEach((el, i) => {
				let sp = st.slides.get(el);
				if (!sp) {
					sp = createSpring(0, SMOKED_ACCORDION_FREQUENCY, SMOKED_ACCORDION_DAMPING);
					st.slides.set(el, sp);
				}
				sp.value = moving ? shift[i]! : 0;
				if (!moving) sp.velocity = 0;
				sp.target = 0;
				st.tops.set(el, boxes[i]!.y);
				writeSlide(el, sp);
			});
			if (moving) startSlides();

			if (!view) return;
			const glass = list.slice(0, SMOKED_ACCORDION_MAX_TILES);
			const rects = tiles(glass);
			glass.forEach((el, i) => {
				const shape = st.shapes.get(el);
				const rect = rects[i]!;
				const isOpen = el.dataset.state === "open";
				const opened = isOpen && st.wasOpen.get(el) === false;
				const fromHeight = st.tileHeights.get(el);
				st.wasOpen.set(el, isOpen);
				st.tileHeights.set(el, rect.height);
				if (!shape) return;
				const reach =
					moving && opened && fromHeight !== undefined
						? smokedAccordionOvershoot(fromHeight, rect.height)
						: 0;
				clearTimeout(st.holds.get(el));
				st.holds.delete(el);
				if (reach > 0) {
					shape.update({ rect: smokedAccordionStretch(rect, reach) });
					st.holds.set(
						el,
						setTimeout(() => {
							st.holds.delete(el);
							shape.update({ rect });
						}, SMOKED_ACCORDION_OVERSHOOT_HOLD)
					);
				} else {
					shape.update({ rect });
				}
			});
		});

		function forget(el: HTMLElement) {
			st.tops.delete(el);
			st.slides.delete(el);
			st.tileHeights.delete(el);
			st.wasOpen.delete(el);
			clearTimeout(st.holds.get(el));
			st.holds.delete(el);
			el.style.transform = "";
		}

		// One view per mount; the members' shapes are kept by the effect below. The
		// engine keeps its context across detach, so Strict Mode's attach, detach,
		// attach ends with exactly one live view.
		useEffect(() => {
			const host = hostRef.current;
			const canvas = canvasRef.current;
			if (!host || !canvas) return;
			const init = initRef.current;
			// Joined tiles overlap past their corners, so a hard union draws the
			// slab with no swell at a joint.
			const v = attachGlass({
				host,
				canvas,
				backdrop: init.backdrop,
				tone: init.tone,
				union: 0,
				reducedMotion: init.reduced,
			});
			if (!v) return;
			setView(v);
			return () => {
				for (const t of st.holds.values()) clearTimeout(t);
				st.holds.clear();
				st.shapes.clear();
				setView(null);
				v.detach();
			};
		}, [initRef, st]);

		// One body shape per glass member, listening on its trigger.
		useEffect(() => {
			const v = view;
			if (!v) return;
			readRadius();
			const keep = new Set(glassMembers.map((m) => m.el));
			for (const [el, s] of st.shapes) {
				if (!keep.has(el)) {
					s.remove();
					st.shapes.delete(el);
				}
			}
			const rects = tiles(glassMembers.map((m) => m.el));
			glassMembers.forEach((m, i) => {
				const spec: GlassShapeSpec = {
					kind: "body",
					radius: st.radius,
					glow,
					press: !m.disabled,
					// No swell: one tile swelling inside a joined slab would step out of it.
					swell: false,
					layoutFrequency: SMOKED_ACCORDION_FREQUENCY,
					layoutDamping: SMOKED_ACCORDION_DAMPING,
				};
				const s = st.shapes.get(m.el);
				if (s) s.update(spec);
				else {
					const trigger = triggerOf(m.el);
					if (trigger) st.shapes.set(m.el, v.addShape(trigger, { ...spec, rect: rects[i] }));
				}
			});
			layout(false);
			// `className` can change the tile radius; the rest are the shape inputs.
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, [view, glassMembers, glow, className]);

		// Opening or closing an item: the DOM has already changed, slide to it.
		useEffect(() => {
			for (const el of [...st.tops.keys()]) if (!ordered.some((m) => m.el === el)) forget(el);
			layout(true);
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, [openKey, ordered]);

		// Content that reflows (a font, a width change, text that changes) moves
		// everything below it: follow, with the same slide.
		useEffect(() => {
			const host = hostRef.current;
			if (!host || typeof ResizeObserver === "undefined") return;
			const ro = new ResizeObserver(() => layout(true));
			ro.observe(host);
			for (const m of ordered) ro.observe(m.el);
			return () => ro.disconnect();
		}, [ordered, layout]);

		useEffect(() => {
			view?.update({ tone, backdrop, reducedMotion: reduced });
		}, [view, tone, backdrop, reduced]);

		useEffect(() => {
			if (reduced) layout(false);
		}, [reduced, layout]);

		useEffect(
			() => () => {
				stopSlides();
				for (const el of [...st.tops.keys()]) forget(el);
			},
			// eslint-disable-next-line react-hooks/exhaustive-deps
			[]
		);

		return (
			<SmokedAccordionCtx.Provider value={context}>
				<div
					ref={setRef}
					{...rest}
					className={cn(
						"fancy-smoked-accordion relative isolate flex w-full flex-col rounded-[18px]",
						className
					)}
					data-smoked-accordion=""
					data-glass-host=""
					data-glass-tone={tone === "auto" ? undefined : tone}
					data-disabled={disabled ? "" : undefined}
				>
					<canvas
						ref={canvasRef}
						className="fancy-smoked-accordion-canvas"
						aria-hidden="true"
						data-glass-canvas=""
					/>
					{children}
				</div>
			</SmokedAccordionCtx.Provider>
		);
	}
);

SmokedAccordion.displayName = "SmokedAccordion";
