import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import type {
	ChangeEvent,
	ComponentPropsWithoutRef,
	CSSProperties,
	KeyboardEvent,
	PointerEvent,
} from "react";
import { cn } from "../../utils.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useElementRef } from "../../internals/dom/use-element-ref.js";
import { useMediaQuery, useReducedMotion } from "../../internals/motion/media-query.js";
import { attachMolten, type MoltenView } from "../../internals/molten/molten-engine.js";
import {
	MOLTEN_SLIDER_HEIGHT,
	moltenSliderFraction,
	moltenSliderFractionAt,
	moltenSliderGrabOffset,
	moltenSliderKey,
	moltenSliderRange,
	moltenSliderRootDark,
	moltenSliderRtl,
	moltenSliderScene,
	moltenSliderSnap,
	moltenSliderTheme,
	moltenSliderThumbCentre,
	moltenSliderTint,
	moltenSliderValueText,
	type MoltenSliderMode,
	type MoltenSliderThemePreference,
} from "./molten-slider-core.js";
import "./molten-slider.css";

export type { MoltenSliderMode, MoltenSliderThemePreference };

interface OwnProps {
	/**
	 * Current value; in hue mode, the hue angle in degrees. Controlled when supplied:
	 * pair it with `onValueChange`, the React counterpart of the Svelte source's
	 * `bind:value`.
	 */
	value?: number;
	/** Initial value when uncontrolled (no `value` prop given). */
	defaultValue?: number;
	/** Lower bound. Ignored in hue mode (0). */
	min?: number;
	/** Upper bound. Ignored in hue mode (360). */
	max?: number;
	/** Increment size, fractional steps included. */
	step?: number;
	/** Called with the new value on every change: drag, key, assistive tech. */
	onValueChange?: (value: number) => void;
	/** Called with the final value when a drag ends or a key or assistive tech sets it. */
	onValueCommit?: (value: number) => void;
	/**
	 * `"value"`: a plain range in one liquid hue. `"hue"`: a 0..360 hue picker,
	 * the bar painted with the hue wheel and the liquid tinted with the angle.
	 */
	mode?: MoltenSliderMode;
	/** Liquid hue in degrees (value mode). Unset: magenta on dark pages, yellow on light ones. */
	hue?: number;
	/** The page under the slider. `"auto"` follows the root's `dark`/`light` class, then the system. */
	theme?: MoltenSliderThemePreference;
	/** A faint blurred reflection under the slider. It overflows the box downward. */
	reflection?: boolean;
	/** Blocks dragging and keyboard interaction. */
	disabled?: boolean;
	/** Element id of the native range input. */
	id?: string;
	/** Native `name`, read on form submission. */
	name?: string;
	/** Accessible name, when no visible label points at the slider. */
	"aria-label"?: string;
	/** Id of the element that labels the slider. */
	"aria-labelledby"?: string;
	/** Text read out for a value (`aria-valuetext`). Hue mode defaults to "N degrees". */
	formatValue?: (value: number) => string;
	/** Additional CSS classes on the outer wrapper. Set the width here. */
	className?: string;
}

export interface MoltenSliderProps
	extends
		Omit<
			ComponentPropsWithoutRef<"input">,
			keyof OwnProps | "type" | "role" | "defaultValue" | "children"
		>,
		OwnProps {
	// An `<input>` is a void element: a stray `children` must not reach it.
	children?: never;
}

/**
 * MoltenSlider - a thin liquid-chrome bar with a round thumb, drawn by the shared
 * Molten WebGL2 engine over a native `<input type="range">`. Dragging makes the
 * bar bulge around the thumb. The input takes every key and carries the form
 * value; the liquid under it is decoration. The element reference arrives through
 * the ref channel and points at the native `<input>`.
 */
export const MoltenSlider = forwardRef<HTMLInputElement, MoltenSliderProps>(function MoltenSlider(
	{
		value: valueProp,
		defaultValue = 0,
		min = 0,
		max = 100,
		step = 1,
		onValueChange,
		onValueCommit,
		mode = "value",
		hue,
		theme = "auto",
		reflection = false,
		disabled = false,
		id,
		name,
		"aria-label": ariaLabel,
		"aria-labelledby": ariaLabelledby,
		formatValue,
		className,
		onChange,
		onKeyDown,
		children: _children,
		...rest
	},
	forwardedRef
) {
	const isControlled = valueProp !== undefined;
	const [uncontrolled, setUncontrolled] = useState(defaultValue);
	const raw = isControlled ? valueProp : uncontrolled;

	const range = useMemo(() => moltenSliderRange(mode, min, max, step), [mode, min, max, step]);
	// On the step grid, as a native input rounds it: the thumb, aria-valuenow
	// and the form value agree.
	const snapped = moltenSliderSnap(raw, range);
	const fraction = moltenSliderFraction(snapped, range);
	const valueText = moltenSliderValueText(snapped, mode, formatValue);

	const reducedMotion = useReducedMotion();
	const prefersDark = useMediaQuery("(prefers-color-scheme: dark)", false);

	/** The root element's theme claim, followed while `theme` is `"auto"`. */
	const [rootDark, setRootDark] = useState<boolean | null>(null);
	useEffect(() => {
		if (theme !== "auto" || typeof document === "undefined") return;
		const root = document.documentElement;
		const read = () => {
			setRootDark(moltenSliderRootDark(root.className, root.getAttribute("data-theme")));
		};
		read();
		if (typeof MutationObserver === "undefined") return;
		const watch = new MutationObserver(read);
		watch.observe(root, { attributes: true, attributeFilter: ["class", "data-theme"] });
		return () => watch.disconnect();
	}, [theme]);
	const resolvedTheme = moltenSliderTheme(theme, rootDark, prefersDark);
	const tint = moltenSliderTint(mode, snapped, hue, resolvedTheme);

	const [direction, setDirection] = useState("ltr");
	const rtl = moltenSliderRtl(mode, direction);

	/** Is the thumb held by a pointer? The ref answers inside handlers, the state renders. */
	const [held, setHeld] = useState(false);
	const heldRef = useRef(false);
	const grab = useRef(0);

	const sceneInput = {
		fraction,
		held: held && !disabled,
		mode,
		value: snapped,
		hue,
		theme: resolvedTheme,
		reflection,
		reducedMotion,
	};
	const scene = useMemo(
		() => moltenSliderScene({ ...sceneInput, rtl }),
		// eslint-disable-next-line react-hooks/exhaustive-deps -- sceneInput is rebuilt from these
		[fraction, held, disabled, mode, snapped, hue, resolvedTheme, reflection, reducedMotion, rtl]
	);
	const sceneInputRef = useLiveRef(sceneInput);

	const [host, hostRef] = useElementRef<HTMLDivElement>();
	const [canvas, canvasRef] = useElementRef<HTMLCanvasElement>();
	const [inner, innerRef] = useElementRef<HTMLSpanElement>();
	const [input, inputRef] = useElementRef<HTMLInputElement>();
	const setInputRef = useComposedRefs<HTMLInputElement>(forwardedRef, inputRef);
	const [view, setView] = useState<MoltenView | null>(null);

	/** What long-lived listeners and timers read: always the latest render. */
	const live = useLiveRef({ raw, range, disabled, onValueChange, onValueCommit });
	/** The value as the last `setValue` left it, for events that land before a re-render. */
	const latest = useRef(snapped);
	latest.current = snapped;

	function readDirection(): string {
		const dir =
			host && typeof getComputedStyle === "function"
				? getComputedStyle(host).direction === "rtl"
					? "rtl"
					: "ltr"
				: direction;
		setDirection(dir);
		return dir;
	}

	function setValue(rawNext: number): number {
		const { range: r, onValueChange: notify } = live.current;
		const next = moltenSliderSnap(rawNext, r);
		if (next !== latest.current) {
			latest.current = next;
			if (!isControlled) setUncontrolled(next);
			notify?.(next);
		}
		return next;
	}
	const setValueRef = useLiveRef(setValue);

	// A value out of range or off the grid (or a range that moved under it) is
	// corrected once, and the correction reported.
	useEffect(() => {
		const { raw: current, onValueChange: notify } = live.current;
		const next = moltenSliderSnap(current, range);
		if (next === current) return;
		latest.current = next;
		if (!isControlled) setUncontrolled(next);
		notify?.(next);
		// Only a new range triggers it, as the Svelte source's effect does.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [range]);

	// One view per mount, attached with the first scene so the first frame is
	// already right. The canvas takes no pointer events: the host takes them.
	// Strict Mode's attach, detach, attach ends with exactly one live view.
	useEffect(() => {
		if (!host || !canvas) return;
		const dir = getComputedStyle(host).direction === "rtl" ? "rtl" : "ltr";
		setDirection(dir);
		const first = moltenSliderScene({
			...sceneInputRef.current,
			rtl: moltenSliderRtl(sceneInputRef.current.mode, dir),
		});
		const v = attachMolten({ host, canvas, inner, scene: first });
		if (!v) return;
		setView(v);
		return () => {
			setView(null);
			v.detach();
		};
	}, [host, canvas, inner, sceneInputRef]);

	// Every prop or state change reaches the engine, which diffs it.
	useEffect(() => {
		view?.setScene(scene);
	}, [view, scene]);

	// A form reset puts the native input back on its default value and fires no
	// change the component sees: the default is the authored value, restored after.
	const [initialValue] = useState(snapped);
	useEffect(() => {
		if (!input) return;
		input.defaultValue = String(initialValue);
		const form = input.form;
		if (!form) return;
		let timer = 0;
		const onReset = () => {
			clearTimeout(timer);
			timer = window.setTimeout(() => {
				const next = setValueRef.current(initialValue);
				// A controlled input is not re-synced by React when the state did not move.
				input.value = String(next);
			}, 0);
		};
		form.addEventListener("reset", onReset);
		return () => {
			clearTimeout(timer);
			form.removeEventListener("reset", onReset);
		};
	}, [input, initialValue, setValueRef]);

	// Assistive tech that commits a value through the native input: React folds
	// the native `change` into `onChange`, so the commit listens to it directly.
	useEffect(() => {
		if (!input) return;
		const onNativeChange = () => {
			const current = live.current;
			if (current.disabled) return;
			current.onValueCommit?.(latest.current);
		};
		input.addEventListener("change", onNativeChange);
		return () => input.removeEventListener("change", onNativeChange);
	}, [input, live]);

	function thumbSize(rect: DOMRect): number {
		return rect.height > 0 ? rect.height : MOLTEN_SLIDER_HEIGHT;
	}

	function moveTo(clientX: number, isRtl: boolean): void {
		if (!host) return;
		const rect = host.getBoundingClientRect();
		const f = moltenSliderFractionAt(
			clientX - grab.current,
			rect.left,
			rect.width,
			thumbSize(rect),
			isRtl
		);
		setValue(range.min + f * (range.max - range.min));
	}

	function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
		if (disabled || event.button !== 0 || !host) return;
		const dir = readDirection();
		const isRtl = moltenSliderRtl(mode, dir);
		const rect = host.getBoundingClientRect();
		const t = thumbSize(rect);
		const centre = moltenSliderThumbCentre(scene.thumb, rect.left, rect.width, t);
		grab.current = moltenSliderGrabOffset(event.clientX, centre, t);
		heldRef.current = true;
		setHeld(true);
		host.setPointerCapture?.(event.pointerId);
		event.preventDefault();
		input?.focus({ preventScroll: true });
		moveTo(event.clientX, isRtl);
	}

	function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
		if (heldRef.current) moveTo(event.clientX, rtl);
	}

	function end(event: PointerEvent<HTMLDivElement>) {
		if (!heldRef.current || !host) return;
		heldRef.current = false;
		setHeld(false);
		grab.current = 0;
		if (host.hasPointerCapture?.(event.pointerId)) host.releasePointerCapture(event.pointerId);
		onValueCommit?.(latest.current);
	}

	function handleLostPointerCapture() {
		heldRef.current = false;
		setHeld(false);
		grab.current = 0;
	}

	function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
		onKeyDown?.(event);
		if (disabled || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey)
			return;
		const dir = readDirection();
		const next = moltenSliderKey(event.key, latest.current, range, moltenSliderRtl(mode, dir));
		if (next === null) return;
		// The keys are handled here, so every browser moves the same way.
		event.preventDefault();
		const before = latest.current;
		setValue(next);
		if (next !== before) onValueCommit?.(next);
	}

	// Assistive tech that sets the value through the native input.
	function handleChange(event: ChangeEvent<HTMLInputElement>) {
		if (disabled) return;
		setValue(Number(event.currentTarget.value));
		onChange?.(event);
	}

	return (
		<div
			className={cn(
				"fancy-molten-slider-wrap relative w-full",
				disabled && "opacity-50",
				className
			)}
			style={
				{
					"--fancy-molten-slider-hue": String(tint),
					"--fancy-molten-slider-at": String(scene.thumb),
				} as CSSProperties
			}
			data-molten-theme={resolvedTheme}
			data-mode={mode}
			data-disabled={disabled ? "" : undefined}
			data-held={held ? "" : undefined}
		>
			{/* The pointer drag is a shortcut onto the native range input inside, which
			    carries the role, the focus and the keys. */}
			<div
				ref={hostRef}
				className="fancy-molten-slider"
				dir={mode === "hue" ? "ltr" : undefined}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={end}
				onPointerCancel={end}
				onLostPointerCapture={handleLostPointerCapture}
			>
				<canvas ref={canvasRef} className="fancy-molten-slider-canvas" aria-hidden="true" />
				<span className="fancy-molten-slider-rail" aria-hidden="true" />
				<span ref={innerRef} className="fancy-molten-slider-inner" aria-hidden="true">
					<span className="fancy-molten-slider-thumb">
						<svg viewBox="0 0 20 12" width="18" height="11" fill="none" focusable="false">
							<path
								d="M6 1.5 1.5 6 6 10.5M14 1.5 18.5 6 14 10.5"
								stroke="currentColor"
								strokeWidth="2"
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						</svg>
					</span>
				</span>
				<input
					{...rest}
					ref={setInputRef}
					type="range"
					className="fancy-molten-slider-input"
					id={id}
					name={name}
					min={range.min}
					max={range.max}
					step={range.step}
					value={snapped}
					disabled={disabled}
					aria-label={ariaLabel}
					aria-labelledby={ariaLabelledby}
					aria-valuemin={range.min}
					aria-valuemax={range.max}
					aria-valuenow={snapped}
					aria-valuetext={valueText}
					onChange={handleChange}
					onKeyDown={handleKeyDown}
				/>
			</div>
		</div>
	);
});

MoltenSlider.displayName = "MoltenSlider";
