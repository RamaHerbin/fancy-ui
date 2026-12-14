import { forwardRef, useCallback, useEffect, useId, useRef, useState } from "react";
import type {
	ComponentPropsWithoutRef,
	KeyboardEvent as ReactKeyboardEvent,
	MouseEvent as ReactMouseEvent,
} from "react";
import { cn } from "../../utils.js";
import { useField } from "../../internals/field.js";
import { mergeIds } from "../../internals/merge-ids.js";
import { useListbox } from "../../internals/listbox.js";
import { useDismissable } from "../../internals/dismissable.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useEventCallback } from "../../internals/dom/use-event-callback.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useInertAttribute } from "../../internals/dom/use-inert-attribute.js";
import { useIsomorphicLayoutEffect } from "../../internals/dom/ssr.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	attachGlass,
	type GlassBackdrop,
	type GlassShape,
	type GlassView,
	type GlassTone,
} from "../../internals/glass/glass-engine.js";
import { SPRING_MAX_DT } from "../../internals/glass/glass-spring.js";
import {
	SMOKED_SELECT_LENS_DAMPING,
	SMOKED_SELECT_LENS_FREQUENCY,
	SMOKED_SELECT_REST_UNION,
	smokedSelectLensRect,
	smokedSelectListHeight,
	smokedSelectPour,
	smokedSelectRetract,
	smokedSelectRide,
	smokedSelectClip,
	smokedSelectSide,
	type SmokedSelectAlign,
	type SmokedSelectBox,
	type SmokedSelectFrame,
	type SmokedSelectGeometry,
	type SmokedSelectOption,
	type SmokedSelectSide,
} from "./smoked-select-core.js";
import "./smoked-select.css";

export type { SmokedSelectAlign, SmokedSelectOption, SmokedSelectSide };
export type SmokedSelectBackdrop = GlassBackdrop;

export interface SmokedSelectOwnProps {
	/** The options to choose from, in order. */
	options: SmokedSelectOption[];
	/** The selected value. Pass it (with `onValueChange`) to control it; `""` means nothing is selected. */
	value?: string;
	/** Initial value of an uncontrolled select. */
	defaultValue?: string;
	/** Called with the new value whenever the selection changes. */
	onValueChange?: (value: string) => void;
	/** Shown in the button while nothing is selected. */
	placeholder?: string;
	/** Side of the button the list opens on; it flips when there is no room. */
	side?: SmokedSelectSide;
	/** Alignment of a list wider than the button, along the writing direction. */
	align?: SmokedSelectAlign;
	/** Blocks opening and leaves the value out of form submission. Overridden by a surrounding FormField. */
	disabled?: boolean;
	/** Native `name`: a hidden native select carries the value in form submission. */
	name?: string;
	/** A value must be picked before the form submits. Overridden by a surrounding FormField. */
	required?: boolean;
	/** Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * What the glass shows through: `"none"` (flat smoke), `"page"` (the live page behind
	 * it), an `<img>` or `<canvas>` on the page, a detached image/canvas/bitmap, or a provider.
	 */
	backdrop?: SmokedSelectBackdrop;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** Accessible name of the button and the list, for a control with no visible label. */
	label?: string;
	/** Element id of the button. Overridden by a surrounding FormField's own `controlId`. */
	id?: string;
	/** Additional CSS classes on the root, which reserves the button's place (set the width here). */
	className?: string;
}

/** Own props plus native `<button>` attributes; the rest go to the button. */
export interface SmokedSelectProps
	extends
		Omit<
			ComponentPropsWithoutRef<"button">,
			keyof SmokedSelectOwnProps | "type" | "role" | "children" | "value" | "defaultValue"
		>,
		SmokedSelectOwnProps {}

/** Corner radius of the list's glass and of its clip, CSS px. */
const LIST_RADIUS = 18;
/**
 * Layout spring of the list shape: stiff enough to follow the timeline within
 * a frame, so the glass and the clipped rows never drift apart.
 */
const FOLLOW_FREQUENCY = 240;

function boxOf(el: HTMLElement): SmokedSelectBox {
	return { x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight };
}

function isTypeaheadKey(event: ReactKeyboardEvent): boolean {
	return (
		event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey
	);
}

/**
 * SmokedSelect - a select whose list pours out of its button on a neck of glass.
 *
 * The button and the list are two bodies of one WebGL2 glass view joined by a
 * smooth union; the active option is a raised lens that slides between rows.
 * The `ref` points at the button (`role="combobox"`). Without WebGL2, on the
 * server and before the first frame, a CSS glass shows instead.
 */
export const SmokedSelect = forwardRef<HTMLButtonElement, SmokedSelectProps>(
	function SmokedSelect(props, forwardedRef) {
		const {
			options,
			value: valueProp,
			defaultValue = "",
			onValueChange,
			placeholder = "Select",
			side = "bottom",
			align = "start",
			disabled = false,
			name,
			required = false,
			glow = "violet",
			backdrop = "none",
			tone = "auto",
			label,
			id,
			className = "",
			onClick,
			onKeyDown,
			"aria-describedby": consumerDescribedBy,
			"aria-label": consumerAriaLabel,
			...rest
		} = props;

		// `value` is `$bindable` in Svelte: a controlled/uncontrolled pair here.
		const valueControlled = valueProp !== undefined;
		const [valueState, setValueState] = useState(defaultValue);
		const value = valueControlled ? valueProp : valueState;
		// The value as of this tick, for handlers that run several steps in one event.
		const valueRef = useRef(value);
		useIsomorphicLayoutEffect(() => {
			valueRef.current = value;
		}, [value]);
		// What a form reset returns to: the value the select was created with.
		const initialValueRef = useRef(valueControlled ? valueProp : defaultValue);

		const field = useField();
		const uid = useId();
		const listId = `${uid}-list`;
		const effectiveId = field?.controlId ?? id;
		const effectiveDisabled = field?.disabled ?? disabled;
		const effectiveRequired = field?.required ?? required;
		const effectiveInvalid = field?.invalid ?? false;
		const describedBy = mergeIds(field?.describedBy, consumerDescribedBy);
		const ariaLabel = label ?? consumerAriaLabel;
		// The button's id: the consumer's, or an internal one the list can point at.
		const triggerId = effectiveId ?? `${uid}-trigger`;
		// Without its own label the list borrows the button's name, which a plain
		// `<label for>` gives it.
		const listLabelledBy = ariaLabel ? undefined : (field?.labelId ?? triggerId);

		const hostRef = useRef<HTMLDivElement>(null);
		const canvasRef = useRef<HTMLCanvasElement>(null);
		const nativeRef = useRef<HTMLSelectElement>(null);
		const buttonRef = useRef<HTMLButtonElement | null>(null);
		const setButtonRef = useComposedRefs<HTMLButtonElement>(forwardedRef, buttonRef);
		const listRef = useRef<HTMLDivElement | null>(null);
		const [listNode, setListNode] = useState<HTMLDivElement | null>(null);

		const viewRef = useRef<GlassView | null>(null);
		const [view, setView] = useState<GlassView | null>(null);
		const triggerShapeRef = useRef<GlassShape | null>(null);
		const triggerYRef = useRef(NaN);
		const listShapeRef = useRef<GlassShape | null>(null);
		const lensShapeRef = useRef<GlassShape | null>(null);

		const [open, setOpenState] = useState(false);
		// The list stays mounted while its glass retracts into the button.
		const [mounted, setMountedState] = useState(false);
		// The pour has finished: the active option may show its lens.
		const [settled, setSettled] = useState(false);
		const [placedSide, setPlacedSide] = useState<SmokedSelectSide>(side);
		const [layoutTick, setLayoutTick] = useState(0);
		const [scrollTick, setScrollTick] = useState(0);
		// Synchronous mirrors of `open` and `mounted`: a keyboard handler opens the
		// list and then moves the active option in the same event.
		const openRef = useRef(false);
		const mountedRef = useRef(false);
		function setOpen(next: boolean): void {
			openRef.current = next;
			setOpenState(next);
		}
		function setMounted(next: boolean): void {
			mountedRef.current = next;
			setMountedState(next);
		}

		const geometryRef = useRef<SmokedSelectGeometry | null>(null);
		/** Writing direction of the list, read once per opening. */
		const rtlRef = useRef(false);
		const frameRef = useRef<SmokedSelectFrame | null>(null);
		const rafRef = useRef(0);

		const reducedMotion = useReducedMotion();
		const selectedIndex = options.findIndex((o) => o.value === value);
		const selectedOption = selectedIndex === -1 ? undefined : options[selectedIndex];
		const listHeight = smokedSelectListHeight(options.length);

		const live = useLiveRef({
			tone,
			backdrop,
			reducedMotion,
			glow,
			side,
			placedSide,
			effectiveDisabled,
			open,
			settled,
			listHeight,
			selectedIndex,
			options,
		});

		function isEnabled(index: number): boolean {
			const o = options[index];
			return !!o && !o.disabled;
		}

		function optionId(index: number): string {
			return `${uid}-option-${index}`;
		}

		// ---- value ---------------------------------------------------------------

		/** The one place `value` changes. Returns true when it did. */
		const setValue = useEventCallback((next: string): boolean => {
			if (valueRef.current === next) return false;
			if (!valueControlled) {
				valueRef.current = next;
				setValueState(next);
			}
			onValueChange?.(next);
			return true;
		}) as (next: string) => boolean;

		function commitIndex(index: number): boolean {
			if (!isEnabled(index)) return false;
			return setValue(options[index]!.value);
		}

		function rowAt(i: number): HTMLElement | null {
			const list = listRef.current;
			const el = list?.ownerDocument.getElementById(optionId(i));
			return el && list?.contains(el) ? el : null;
		}

		function scrollIntoView(i: number): void {
			const list = listRef.current;
			const row = i >= 0 ? rowAt(i) : null;
			if (!list || !row) return;
			const top = row.offsetTop;
			const bottom = top + row.offsetHeight;
			const pad = 6;
			if (top - pad < list.scrollTop) list.scrollTop = top - pad;
			else if (bottom + pad > list.scrollTop + list.clientHeight)
				list.scrollTop = bottom + pad - list.clientHeight;
		}

		// While closed, the only way the active option moves is typeahead, which
		// commits at once (as a native select does). While open it only highlights.
		function handleActiveChange(index: number): void {
			if (!openRef.current) commitIndex(index);
			else scrollIntoView(index);
		}

		const listbox = useListbox({
			count: options.length,
			enabled: isEnabled,
			onActiveChange: handleActiveChange,
		});

		/**
		 * While closed, the active option is the selected one: typeahead then
		 * starts from the value, not from a row left highlighted when the list
		 * last closed. Moving it here commits nothing, since it already is the value.
		 */
		function syncActiveToValue(): void {
			const i = options.findIndex((o) => o.value === valueRef.current);
			listbox.setActive(i !== -1 && isEnabled(i) ? i : -1);
		}

		// Options that shrink under an open list must not leave the active index
		// pointing past the end.
		const setActive = listbox.setActive;
		useEffect(() => {
			if (listbox.activeIndex !== -1 && listbox.activeIndex >= options.length) setActive(-1);
		}, [listbox.activeIndex, options.length, setActive]);

		const hasNative = Boolean(name || effectiveRequired);
		useEffect(() => {
			const form = nativeRef.current?.form;
			if (!form) return;
			let timer: ReturnType<typeof setTimeout> | undefined;
			const onReset = () => {
				clearTimeout(timer);
				timer = setTimeout(() => {
					// The browser reset the native select to its empty first option; when
					// the value does not change, nothing re-renders to write it back.
					const initial = initialValueRef.current;
					const native = nativeRef.current;
					if (!setValue(initial) && native) native.value = initial;
				}, 0);
			};
			form.addEventListener("reset", onReset);
			return () => {
				clearTimeout(timer);
				form.removeEventListener("reset", onReset);
			};
		}, [hasNative, setValue]);

		// ---- glass ---------------------------------------------------------------

		function measure(): SmokedSelectGeometry | null {
			const button = buttonRef.current;
			const list = listRef.current;
			if (!button || !list) return null;
			return { trigger: boxOf(button), list: boxOf(list), side: live.current.placedSide };
		}

		/** The button's shape, re-added rather than animated when it moves inside the host. */
		function syncTrigger(): void {
			const v = viewRef.current;
			const button = buttonRef.current;
			if (!v || !button) return;
			const l = live.current;
			const rect = boxOf(button);
			const spec = {
				kind: "body" as const,
				rect,
				radius: rect.height / 2,
				glow: l.glow,
				swell: !l.effectiveDisabled,
				press: !l.effectiveDisabled,
			};
			if (triggerShapeRef.current && triggerYRef.current !== rect.y) {
				triggerShapeRef.current.remove();
				triggerShapeRef.current = null;
			}
			if (triggerShapeRef.current) triggerShapeRef.current.update(spec);
			else triggerShapeRef.current = v.addShape(button, spec);
			triggerYRef.current = rect.y;
		}

		function setListRect(rect: SmokedSelectBox): void {
			const v = viewRef.current;
			const list = listRef.current;
			if (!v || !list) return;
			const spec = {
				kind: "body" as const,
				rect,
				radius: LIST_RADIUS,
				glow: live.current.glow,
				swell: false,
				press: true,
				layoutFrequency: FOLLOW_FREQUENCY,
				layoutDamping: 1,
			};
			if (listShapeRef.current) listShapeRef.current.update(spec);
			else listShapeRef.current = v.addShape(list, spec);
		}

		/** Rows ride on the glass and are clipped to it while it moves; null puts them at rest. */
		function ride(rect: SmokedSelectBox | null, reveal = 1): void {
			const list = listRef.current;
			const geometry = geometryRef.current;
			if (!list) return;
			if (!rect || !geometry) {
				list.style.removeProperty("transform");
				list.style.removeProperty("clip-path");
				list.style.removeProperty("--fancy-smoked-select-reveal");
				return;
			}
			list.style.setProperty("--fancy-smoked-select-reveal", reveal.toFixed(3));
			const r = smokedSelectRide(rect, geometry.list, geometry.side, rtlRef.current);
			list.style.transform = `translate(${r.x.toFixed(2)}px, ${r.y.toFixed(2)}px)`;
			list.style.clipPath = `inset(${r.top.toFixed(2)}px ${r.right.toFixed(2)}px ${r.bottom.toFixed(2)}px ${r.left.toFixed(2)}px round ${LIST_RADIUS}px)`;
		}

		function show(f: SmokedSelectFrame): void {
			// The engine draws a new rect on its next tick, one frame after this
			// one: the rows follow the rect it is drawing now, the previous frame's.
			const drawn = frameRef.current;
			frameRef.current = f;
			setListRect(f.rect);
			viewRef.current?.update({ union: f.union });
			if (f.done) ride(null);
			else ride(drawn?.rect ?? f.rect, drawn?.reveal ?? f.reveal);
		}

		function run(step: (t: number) => SmokedSelectFrame, onDone: () => void): void {
			cancelAnimationFrame(rafRef.current);
			// Time advances by the same clamped frame step as the engine's springs,
			// so a slow frame delays the timeline instead of skipping past the glass.
			let t = 0;
			let last = -1;
			const loop = (now: number) => {
				if (last >= 0) t += Math.min(Math.max((now - last) / 1000, 0), SPRING_MAX_DT);
				last = now;
				const f = step(t);
				show(f);
				if (f.done) {
					rafRef.current = 0;
					onDone();
				} else rafRef.current = requestAnimationFrame(loop);
			};
			loop(performance.now());
		}

		function pour(): void {
			cancelAnimationFrame(rafRef.current);
			rafRef.current = 0;
			setSettled(false);
			scrollIntoView(listbox.activeIndex);
			syncTrigger();
			const g = measure();
			geometryRef.current = g;
			frameRef.current = null;
			const list = listRef.current;
			rtlRef.current = !!list && getComputedStyle(list).direction === "rtl";
			if (!viewRef.current || !g || live.current.reducedMotion) {
				if (g && viewRef.current)
					show({
						rect: g.list,
						union: SMOKED_SELECT_REST_UNION,
						reveal: 1,
						snapped: true,
						done: true,
					});
				ride(null);
				setSettled(true);
				return;
			}
			run(
				(t) => smokedSelectPour(t, g),
				() => setSettled(true)
			);
		}

		function removeLens(): void {
			lensShapeRef.current?.remove();
			lensShapeRef.current = null;
		}

		function finishClose(): void {
			listShapeRef.current?.remove();
			listShapeRef.current = null;
			frameRef.current = null;
			geometryRef.current = null;
			setMounted(false);
			// The button's shape is re-read once the list has left the host (see below).
		}

		function retract(): void {
			cancelAnimationFrame(rafRef.current);
			rafRef.current = 0;
			removeLens();
			const g = geometryRef.current;
			if (!viewRef.current || !g || !listShapeRef.current || live.current.reducedMotion) {
				finishClose();
				return;
			}
			const from = frameRef.current?.rect ?? g.list;
			const fromUnion = frameRef.current?.union ?? SMOKED_SELECT_REST_UNION;
			run((t) => smokedSelectRetract(t, g, from, fromUnion), finishClose);
		}

		function openList(edge: "first" | "last"): void {
			const l = live.current;
			if (l.effectiveDisabled || openRef.current) return;
			if (!mountedRef.current) {
				const r = buttonRef.current?.getBoundingClientRect();
				setPlacedSide(
					r
						? smokedSelectSide(
								{ top: r.top, bottom: r.bottom },
								window.innerHeight,
								l.listHeight,
								l.side,
								undefined,
								undefined,
								smokedSelectClip(hostRef.current)
							)
						: l.side
				);
			}
			setOpen(true);
			setMounted(true);
			if (l.selectedIndex !== -1 && isEnabled(l.selectedIndex)) listbox.setActive(l.selectedIndex);
			else listbox.moveToEdge(edge);
		}

		function closeList(): void {
			if (!openRef.current) return;
			setOpen(false);
			setSettled(false);
			retract();
		}

		function commitActiveAndClose(): void {
			if (listbox.activeIndex !== -1) commitIndex(listbox.activeIndex);
			closeList();
		}

		// Stable wrappers over the latest closures, for effects, timers and listeners.
		const pourNow = useEventCallback(pour);
		const closeNow = useEventCallback(closeList);
		const syncTriggerNow = useEventCallback(syncTrigger);
		const removeLensNow = useEventCallback(removeLens);

		// Once the list is in the document (or open again while it retracts), pour it.
		useEffect(() => {
			if (listNode && open) pourNow();
		}, [listNode, open, pourNow]);

		useEffect(
			() => () => {
				cancelAnimationFrame(rafRef.current);
				rafRef.current = 0;
			},
			[]
		);

		// The button's shape moves when the list leaves the host (side top).
		useIsomorphicLayoutEffect(() => {
			if (!mounted) syncTriggerNow();
		}, [mounted, syncTriggerNow]);

		// One view for the button and the list. Strict Mode's attach, detach,
		// attach ends with exactly one live view.
		useEffect(() => {
			const host = hostRef.current;
			const canvas = canvasRef.current;
			if (!host || !canvas) return;
			const init = live.current;
			const v = attachGlass({
				host,
				canvas,
				backdrop: init.backdrop,
				tone: init.tone,
				reducedMotion: init.reducedMotion,
			});
			if (!v) return;
			const ro =
				typeof ResizeObserver === "undefined"
					? null
					: new ResizeObserver(() => setLayoutTick((t) => t + 1));
			ro?.observe(host);
			viewRef.current = v;
			setView(v);
			syncTriggerNow();
			return () => {
				ro?.disconnect();
				cancelAnimationFrame(rafRef.current);
				rafRef.current = 0;
				viewRef.current = null;
				setView(null);
				triggerShapeRef.current = listShapeRef.current = lensShapeRef.current = null;
				triggerYRef.current = NaN;
				v.detach();
			};
		}, [live, syncTriggerNow]);

		useEffect(() => {
			view?.update({ tone, backdrop, reducedMotion });
		}, [view, tone, backdrop, reducedMotion]);

		useEffect(() => {
			syncTriggerNow();
			listShapeRef.current?.update({ glow });
		}, [view, glow, effectiveDisabled, syncTriggerNow]);

		// A resize (the button's width, a font that loaded) re-reads the layout at rest.
		useEffect(() => {
			if (rafRef.current) return;
			syncTriggerNow();
			const l = live.current;
			if (l.open && l.settled && listRef.current) {
				geometryRef.current = measure();
				if (geometryRef.current) setListRect(geometryRef.current.list);
			}
			// `measure` and `setListRect` read refs and the live values; only a resize re-runs this.
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, [layoutTick]);

		// The active option is a raised lens that slides between rows, once the list has settled.
		const activeIndex = listbox.activeIndex;
		const lensIndex = open && settled ? activeIndex : -1;
		useEffect(() => {
			const v = view;
			const list = listRef.current;
			const geometry = geometryRef.current;
			const row = v && lensIndex >= 0 ? rowAt(lensIndex) : null;
			const rect =
				row && list && geometry
					? smokedSelectLensRect(
							{
								x: row.offsetLeft,
								y: row.offsetTop,
								width: row.offsetWidth,
								height: row.offsetHeight,
							},
							geometry.list,
							list.scrollTop
						)
					: null;
			if (!v || !rect) {
				removeLensNow();
				return;
			}
			const spec = {
				kind: "lens" as const,
				rect,
				radius: 12,
				glow,
				swell: false,
				press: false,
				layoutFrequency: SMOKED_SELECT_LENS_FREQUENCY,
				layoutDamping: SMOKED_SELECT_LENS_DAMPING,
			};
			if (lensShapeRef.current) lensShapeRef.current.update(spec);
			else lensShapeRef.current = v.addShape(null, spec);
			// `rowAt` reads the DOM by id; `scrollTick` and `layoutTick` are triggers.
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, [view, lensIndex, scrollTick, layoutTick, glow, removeLensNow]);

		// ---- keyboard and pointer --------------------------------------------------

		function labelAt(index: number): string {
			return options[index]?.label ?? "";
		}

		// Escape is the list's dismiss layer's (and closing never writes `value`).
		function handleOwnKey(event: ReactKeyboardEvent<HTMLButtonElement>): void {
			if (!openRef.current) {
				switch (event.key) {
					case "Enter":
					case " ":
					case "ArrowDown":
						event.preventDefault();
						openList("first");
						return;
					case "ArrowUp":
						event.preventDefault();
						openList("last");
						return;
					default:
						if (isTypeaheadKey(event)) {
							syncActiveToValue();
							listbox.typeahead(event.key, labelAt);
						}
						return;
				}
			}
			switch (event.key) {
				case "ArrowDown":
					event.preventDefault();
					listbox.move(1);
					return;
				case "ArrowUp":
					event.preventDefault();
					listbox.move(-1);
					return;
				case "Home":
					event.preventDefault();
					listbox.moveToEdge("first");
					return;
				case "End":
					event.preventDefault();
					listbox.moveToEdge("last");
					return;
				case "Enter":
				case " ":
					event.preventDefault();
					commitActiveAndClose();
					return;
				case "Tab":
					// Commits the highlighted option like Enter; focus still moves on.
					commitActiveAndClose();
					return;
				default:
					if (isTypeaheadKey(event)) listbox.typeahead(event.key, labelAt);
			}
		}

		function handleKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>): void {
			if (effectiveDisabled) return;
			handleOwnKey(event);
			onKeyDown?.(event);
		}

		function handleClick(event: ReactMouseEvent<HTMLButtonElement>): void {
			if (effectiveDisabled) return;
			if (openRef.current) closeList();
			else openList("first");
			onClick?.(event);
		}

		function pick(index: number): void {
			if (!isEnabled(index)) return;
			commitIndex(index);
			closeList();
		}

		// `inert` is written straight to the node (see the hook): React 18 has no spelling for it.
		const setInertRef = useInertAttribute<HTMLDivElement>(!open);
		const setListRef = useCallback(
			(node: HTMLDivElement | null) => {
				listRef.current = node;
				setListNode(node);
				setInertRef(node);
			},
			[setInertRef]
		);

		// Escape and a press outside close the list; the button is not "outside".
		useDismissable(listNode, {
			onDismiss: closeNow,
			exclude: () => [buttonRef.current],
			active: open,
		});

		return (
			<div
				className={cn("fancy-smoked-select relative block h-11 w-full text-sm", className)}
				data-state={open ? "open" : "closed"}
			>
				<div
					ref={hostRef}
					className="fancy-smoked-select-host"
					data-glass-host=""
					data-glass-tone={tone === "auto" ? undefined : tone}
					data-side={placedSide}
					data-align={align}
					data-mounted={mounted ? "" : undefined}
					data-disabled={effectiveDisabled ? "" : undefined}
				>
					<canvas
						ref={canvasRef}
						className="fancy-smoked-select-canvas"
						aria-hidden="true"
						data-glass-canvas=""
					/>
					<button
						{...rest}
						ref={setButtonRef}
						type="button"
						id={triggerId}
						role="combobox"
						aria-haspopup="listbox"
						aria-expanded={open}
						aria-controls={open ? listId : undefined}
						aria-activedescendant={open && activeIndex !== -1 ? optionId(activeIndex) : undefined}
						aria-invalid={effectiveInvalid ? "true" : rest["aria-invalid"]}
						aria-required={effectiveRequired ? "true" : rest["aria-required"]}
						aria-describedby={describedBy}
						aria-label={ariaLabel}
						disabled={effectiveDisabled}
						className="fancy-smoked-select-trigger"
						data-placeholder={selectedOption ? undefined : ""}
						onClick={handleClick}
						onKeyDown={handleKeyDown}
					>
						<span className="fancy-smoked-select-value">
							{selectedOption?.label ?? placeholder}
						</span>
						<svg
							className="fancy-smoked-select-chevron"
							viewBox="0 0 16 16"
							fill="none"
							stroke="currentColor"
							strokeWidth="1.6"
							strokeLinecap="round"
							strokeLinejoin="round"
							aria-hidden="true"
						>
							<path d="M4 6.5 8 10l4-3.5" />
						</svg>
					</button>
					{mounted ? (
						<div
							ref={setListRef}
							id={listId}
							role="listbox"
							aria-label={ariaLabel}
							aria-labelledby={listLabelledBy}
							tabIndex={-1}
							className="fancy-smoked-select-list"
							style={{ height: `${listHeight}px` }}
							data-state={open ? "open" : "closing"}
							onMouseDown={(e) => e.preventDefault()}
							onScroll={() => setScrollTick((t) => t + 1)}
						>
							{options.map((option, i) => (
								// The button drives the rows from the keyboard.
								// eslint-disable-next-line jsx-a11y/click-events-have-key-events
								<div
									key={option.value}
									id={optionId(i)}
									role="option"
									tabIndex={-1}
									aria-selected={i === selectedIndex}
									aria-disabled={option.disabled ? "true" : undefined}
									className="fancy-smoked-select-option"
									data-active={i === activeIndex ? "" : undefined}
									onPointerMove={() => {
										if (!option.disabled && i !== listbox.activeIndex) listbox.setActive(i);
									}}
									onClick={() => pick(i)}
								>
									<span className="fancy-smoked-select-label">{option.label}</span>
									{i === selectedIndex ? (
										<svg
											className="fancy-smoked-select-check"
											viewBox="0 0 16 16"
											fill="none"
											stroke="currentColor"
											strokeWidth="1.8"
											strokeLinecap="round"
											strokeLinejoin="round"
											aria-hidden="true"
										>
											<path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
										</svg>
									) : null}
								</div>
							))}
						</div>
					) : null}
				</div>
				{hasNative ? (
					// Carries the value in form submission, validation and reset; never shown or focused.
					<select
						ref={nativeRef}
						className="fancy-smoked-select-native"
						name={name}
						value={value ?? ""}
						required={effectiveRequired}
						disabled={effectiveDisabled}
						form={rest.form}
						tabIndex={-1}
						aria-hidden="true"
						onFocus={() => buttonRef.current?.focus()}
						onChange={(e) => setValue(e.currentTarget.value)}
					>
						<option value=""></option>
						{options.map((option) => (
							<option key={option.value} value={option.value}>
								{option.label}
							</option>
						))}
					</select>
				) : null}
			</div>
		);
	}
);

SmokedSelect.displayName = "SmokedSelect";
