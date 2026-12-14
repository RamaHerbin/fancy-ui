import { forwardRef, useCallback, useEffect, useRef, useState } from "react";
import type { FocusEvent, HTMLAttributes, KeyboardEvent, MouseEvent } from "react";
import { cn } from "../../utils.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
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
	SMOKED_TABS_LENS_DAMPING,
	SMOKED_TABS_LENS_FREQUENCY,
	SMOKED_TABS_LENS_INSET,
	smokedTabsIndexOf,
	smokedTabsLensRect,
	smokedTabsMove,
	smokedTabsTabStop,
	type SmokedTabsOption,
} from "./smoked-tabs-core.js";
import "./smoked-tabs.css";

export type { SmokedTabsOption };
export type SmokedTabsBackdrop = GlassBackdrop;

export interface SmokedTabsProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"className" | "role" | "children" | "defaultValue"
> {
	/** The selected option's value (controlled). */
	value?: string;
	/** The initially selected option's value (uncontrolled). */
	defaultValue?: string;
	/** The options, in order. `id` and `controls` wire a tab to the panel it shows. */
	options?: SmokedTabsOption[];
	/** Called with the new value whenever the selection changes. */
	onValueChange?: (value: string) => void;
	/**
	 * `"automatic"`: the arrow keys select as they move focus. `"manual"`: they only move
	 * focus; Enter or Space selects.
	 */
	activation?: "automatic" | "manual";
	/** Accessible name of the tablist. */
	label?: string;
	/** Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * What the glass shows through: `"none"` (flat smoke), an `<img>` or `<canvas>` on the
	 * page (sampled where it sits), a detached image/canvas/bitmap, or a provider object.
	 */
	backdrop?: SmokedTabsBackdrop;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** Additional CSS classes on the tablist. Set the corner radius here (`rounded-*`). */
	className?: string;
}

/** How long a keyboard selection keeps the lens lit, ms. */
const KEY_LIGHT_MS = 160;

/** A touch more smoke than a card: the labels sit on it edge to edge. */
const GLASS_SMOKE = 0.66;
const GLASS_FROST = 0.5;

function radiusOf(el: Element): number {
	return parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
}

/** Calls `onChange` when a `dir` attribute changes on `el` or an ancestor. */
function observeDir(el: Element, onChange: () => void): MutationObserver | null {
	if (typeof MutationObserver === "undefined") return null;
	const mo = new MutationObserver((records) => {
		if (records.some((r) => r.target.contains(el))) onChange();
	});
	mo.observe(el.ownerDocument.documentElement, {
		attributes: true,
		attributeFilter: ["dir"],
		subtree: true,
	});
	return mo;
}

/**
 * SmokedTabs - a dark glass tablist whose selected option is a lens that
 * slides between tabs, drawn by the shared WebGL2 glass engine.
 *
 * Without WebGL2, on the server and before the first frame, a CSS glass shows.
 */
export const SmokedTabs = forwardRef<HTMLDivElement, SmokedTabsProps>(function SmokedTabs(
	{
		value: valueProp,
		defaultValue,
		options = [],
		onValueChange,
		activation = "automatic",
		label,
		glow = "violet",
		backdrop = "none",
		tone = "auto",
		className = "",
		onKeyDown,
		onBlur,
		...rest
	},
	forwardedRef
) {
	const hostRef = useRef<HTMLDivElement | null>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const setRef = useComposedRefs<HTMLDivElement>(forwardedRef, hostRef);
	const [view, setView] = useState<GlassView | null>(null);
	const trackRef = useRef<GlassShape | null>(null);
	const lensRef = useRef<GlassShape | null>(null);
	const resizeRef = useRef<ResizeObserver | null>(null);
	const lightTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const [layoutTick, setLayoutTick] = useState(0);
	const [focusIndex, setFocusIndex] = useState(-1);
	const reducedMotion = useReducedMotion();

	const isControlled = valueProp !== undefined;
	const [uncontrolled, setUncontrolled] = useState(defaultValue);
	const value = isControlled ? valueProp : uncontrolled;
	const emit = useEventCallback(onValueChange);

	const selectedIndex = smokedTabsIndexOf(options, value);
	// The roving tab stop: while focus is in the tablist, the option it last
	// landed on (if still enabled); otherwise the selected one, otherwise the
	// first enabled one. Focus that leaves the tablist forgets its option, so
	// coming back lands on the selection.
	const tabStop =
		focusIndex >= 0 && focusIndex < options.length && !options[focusIndex]!.disabled
			? focusIndex
			: smokedTabsTabStop(options, value);

	const initRef = useLiveRef({ tone, backdrop, glow, reducedMotion });

	const tabs = useCallback((): HTMLButtonElement[] => {
		const host = hostRef.current;
		return host ? [...host.querySelectorAll<HTMLButtonElement>(":scope > [role='tab']")] : [];
	}, []);

	// One view per mount: the track body. The lens is added by the effect below.
	// Strict Mode's attach, detach, attach ends with exactly one live view.
	useEffect(() => {
		const host = hostRef.current;
		const canvas = canvasRef.current;
		if (!host || !canvas) return;
		const init = initRef.current;
		const v = attachGlass({
			host,
			canvas,
			backdrop: init.backdrop,
			tone: init.tone,
			reducedMotion: init.reducedMotion,
			smoke: GLASS_SMOKE,
			frost: GLASS_FROST,
		});
		if (!v) return;
		trackRef.current = v.addShape(null, {
			kind: "body",
			radius: radiusOf(host),
			swell: true,
			press: false,
			glow: init.glow,
		});
		// Option boxes move without the tablist resizing (a label that changes,
		// a web font that loads): watch the tabs too.
		const ro =
			typeof ResizeObserver === "undefined"
				? null
				: new ResizeObserver(() => setLayoutTick((n) => n + 1));
		ro?.observe(host);
		resizeRef.current = ro;
		// A change of writing direction moves the tabs without resizing them.
		const dir = observeDir(host, () => setLayoutTick((n) => n + 1));
		setView(v);
		return () => {
			ro?.disconnect();
			dir?.disconnect();
			resizeRef.current = null;
			clearTimeout(lightTimer.current);
			setView(null);
			trackRef.current = null;
			lensRef.current = null;
			v.detach();
		};
	}, [initRef]);

	useEffect(() => {
		view?.update({ tone, backdrop, reducedMotion });
	}, [view, tone, backdrop, reducedMotion]);

	useEffect(() => {
		trackRef.current?.update({ glow });
	}, [view, glow]);

	// The lens: the selected option's box, clamped inside the track. A change of
	// selection slides it with the layout spring (a slight overshoot); the engine
	// squashes it against an end rather than letting it leave the track.
	const optionCount = options.length;
	useEffect(() => {
		const host = hostRef.current;
		if (!view || !host) return;
		const tab = selectedIndex >= 0 ? tabs()[selectedIndex] : undefined;
		if (!tab) {
			lensRef.current?.remove();
			lensRef.current = null;
			return;
		}
		const rect = smokedTabsLensRect(
			{ x: tab.offsetLeft, y: tab.offsetTop, width: tab.offsetWidth, height: tab.offsetHeight },
			{ width: host.offsetWidth, height: host.offsetHeight }
		);
		const spec = {
			kind: "lens" as const,
			rect,
			radius: Math.max(radiusOf(host) - SMOKED_TABS_LENS_INSET, 0),
			glow,
			swell: false,
			press: true,
			layoutFrequency: SMOKED_TABS_LENS_FREQUENCY,
			layoutDamping: SMOKED_TABS_LENS_DAMPING,
		};
		if (lensRef.current) lensRef.current.update(spec);
		else lensRef.current = view.addShape(null, spec);
	}, [view, selectedIndex, layoutTick, optionCount, glow, tabs]);

	// Observe every tab, including ones that arrive after mount (observing an
	// element twice is a no-op).
	useEffect(() => {
		if (!view) return;
		for (const tab of tabs()) resizeRef.current?.observe(tab);
		setLayoutTick((n) => n + 1);
	}, [view, optionCount, tabs]);

	/** Light the lens from a tab's centre: the keyboard twin of a pointer press. */
	function lightFrom(tab: HTMLElement | undefined): void {
		const lens = lensRef.current;
		if (!lens || !tab) return;
		const r = tab.getBoundingClientRect();
		lens.press(r.left + r.width / 2, r.top + r.height / 2);
		clearTimeout(lightTimer.current);
		lightTimer.current = setTimeout(() => lensRef.current?.release(), KEY_LIGHT_MS);
	}

	function select(i: number): void {
		const option = options[i];
		if (!option || option.disabled) return;
		setFocusIndex(i);
		if (value === option.value) return;
		if (!isControlled) setUncontrolled(option.value);
		emit(option.value);
	}

	function handleClick(i: number, event: MouseEvent<HTMLButtonElement>): void {
		select(i);
		// A click with no pointer behind it (Enter / Space) lights from the centre.
		if (event.detail === 0) lightFrom(event.currentTarget);
	}

	// React's onBlur bubbles (it is focusout).
	function handleBlur(event: FocusEvent<HTMLDivElement>): void {
		onBlur?.(event);
		const next = event.relatedTarget;
		if (!(next instanceof Node) || !hostRef.current?.contains(next)) setFocusIndex(-1);
	}

	function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
		onKeyDown?.(event);
		const all = tabs();
		const from = all.indexOf(event.target as HTMLButtonElement);
		if (from < 0) return;
		const host = hostRef.current;
		const rtl = !!host && getComputedStyle(host).direction === "rtl";
		const to = smokedTabsMove(options, from, event.key, rtl);
		if (to < 0) return;
		event.preventDefault();
		setFocusIndex(to);
		all[to]?.focus();
		if (activation === "automatic" && to !== selectedIndex) {
			select(to);
			lightFrom(all[to]);
		}
	}

	return (
		<div
			ref={setRef}
			{...rest}
			role="tablist"
			aria-label={label}
			aria-orientation="horizontal"
			className={cn(
				"fancy-smoked-tabs relative isolate inline-flex items-center gap-1 rounded-full p-1",
				className
			)}
			data-glass-host=""
			data-glass-tone={tone === "auto" ? undefined : tone}
			data-activation={activation}
			onKeyDown={handleKeyDown}
			onBlur={handleBlur}
		>
			<canvas
				ref={canvasRef}
				className="fancy-smoked-tabs-canvas"
				aria-hidden="true"
				data-glass-canvas=""
			/>
			{options.map((option, i) => {
				const selected = i === selectedIndex;
				return (
					<button
						key={option.value}
						type="button"
						role="tab"
						id={option.id}
						aria-controls={option.controls}
						aria-selected={selected}
						tabIndex={i === tabStop ? 0 : -1}
						disabled={option.disabled}
						data-state={selected ? "active" : "inactive"}
						data-value={option.value}
						className="fancy-smoked-tabs-tab relative inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-full px-4 text-sm font-medium whitespace-nowrap select-none"
						onClick={(event) => handleClick(i, event)}
						onFocus={() => setFocusIndex(i)}
					>
						{option.label}
					</button>
				);
			})}
		</div>
	);
});

SmokedTabs.displayName = "SmokedTabs";
