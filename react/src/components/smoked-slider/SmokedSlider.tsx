import { forwardRef, useEffect, useRef, useState } from "react";
import type {
	ChangeEvent,
	ComponentPropsWithoutRef,
	CSSProperties,
	FocusEvent,
	KeyboardEvent,
	PointerEvent,
} from "react";
import { cn } from "../../utils.js";
import { useField } from "../../internals/field.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	attachGlass,
	resolveGlassHue,
	type GlassBackdropProvider,
	type GlassShape,
	type GlassTone,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import { createSpring, snapSpring, stepSpring } from "../../internals/glass/glass-spring.js";
import {
	SLIDER_HEIGHT,
	SLIDER_MOVE_SPRING,
	SLIDER_OPEN_SPRING,
	SLIDER_THUMB,
	sliderFillRect,
	sliderFraction,
	sliderPhysicalX,
	sliderSnap,
	sliderThumbOffset,
	sliderThumbRect,
	sliderTrackRect,
} from "./smoked-slider-core.js";
import "./smoked-slider.css";

/** The glass lens follows the thumb this tightly (Hz, critically damped). */
const TRACK_FREQUENCY = 60;
/** While held, the thumb follows the pointer this tightly: fast, never past it. */
const HELD_SPRING = [16, 1] as const;
/** Where the track is empty the fill is a touch lighter than flat smoke (by day, darker than frost). */
const GROOVE = { night: "rgb(242 241 236 / 0.09)", day: "rgb(23 23 28 / 0.08)" } as const;
/** How far above and below the track the fill is painted, CSS px. */
const FILL_BLEED = 18;
/** Keys that move the value: the lens swells while one is held. */
const MOVE_KEYS = new Set([
	"ArrowLeft",
	"ArrowRight",
	"ArrowUp",
	"ArrowDown",
	"Home",
	"End",
	"PageUp",
	"PageDown",
]);

interface SmokedSliderOwnProps {
	/** Current value; seeds internal state and resyncs whenever the prop changes. */
	value?: number;
	/** Called with the new value on every input event. */
	onValueChange?: (value: number) => void;
	/** Lower bound. */
	min?: number;
	/** Upper bound. */
	max?: number;
	/** Increment size, including fractional steps. */
	step?: number;
	/** Shows the current value above the thumb, following it. */
	showValue?: boolean;
	/** Colour of the fill under the glass: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** Blocks dragging and keyboard interaction. Overridden by a surrounding FormField. */
	disabled?: boolean;
	/** Element id. Overridden by a surrounding FormField's own `controlId`. */
	id?: string;
	/** Native `name`, read on form submission. */
	name?: string;
	/** Accessible name, for a slider with no visible label next to it. */
	label?: string;
	/** Additional CSS classes on the outer wrapper. Set the width here. */
	className?: string;
}

export interface SmokedSliderProps
	extends
		Omit<
			ComponentPropsWithoutRef<"input">,
			keyof SmokedSliderOwnProps | "type" | "role" | "defaultValue"
		>,
		SmokedSliderOwnProps {}

/** What the mount effect hands back to the handlers and the prop effects. */
interface SliderApi {
	follow(fraction: number): void;
	setOpen(on: boolean): void;
	hoverLens(on: boolean): void;
	glowChanged(glow: string): void;
}

/**
 * SmokedSlider - a range slider whose track and thumb are glass, drawn by the
 * shared WebGL2 engine over a native `<input type="range">`.
 *
 * The input takes every pointer and key and carries the form value; the glass
 * under it is decoration. The element reference arrives through the ref
 * channel and points at the native `<input>`.
 */
export const SmokedSlider = forwardRef<HTMLInputElement, SmokedSliderProps>(function SmokedSlider(
	{
		value: valueProp = 0,
		onValueChange,
		min = 0,
		max = 100,
		step = 1,
		showValue = false,
		glow = "violet",
		tone = "auto",
		disabled = false,
		id,
		name,
		label,
		className,
		onChange,
		onKeyDown,
		onKeyUp,
		onBlur,
		onPointerDown,
		"aria-label": ariaLabel,
		"aria-describedby": ariaDescribedby,
		"aria-invalid": ariaInvalid,
		// An `<input>` is a void element: a stray `children` must not reach it.
		children: _children,
		...rest
	},
	forwardedRef
) {
	// `value` mirrors the Svelte side's `$bindable(0)`: the prop seeds
	// internal state and a NEW prop value resyncs it.
	const [value, setValue] = useState(valueProp);
	const [seededFrom, setSeededFrom] = useState(valueProp);
	if (valueProp !== seededFrom) {
		setSeededFrom(valueProp);
		setValue(valueProp);
	}

	const field = useField();
	const effectiveId = field?.controlId ?? id;
	const effectiveDisabled = field?.disabled ?? disabled;
	const effectiveInvalid = field?.invalid ?? false;

	// On the step grid, as the native input rounds it: the thumb, aria-valuenow
	// and the label then agree with the value a form submits.
	const snappedValue = sliderSnap(value, min, max, step);
	const fraction = sliderFraction(snappedValue, min, max);
	const glowRgb = resolveGlassHue(glow)
		.map((c) => Math.round(c * 255))
		.join(" ");
	const glowColor = `rgb(${glowRgb})`;

	// Corrects a value left out of range (or by a shrinking max), as Slider does,
	// or off the step grid (or by a changed step). Read through a mirror so only
	// `min`, `max` and `step` re-run it; the snap is computed in the effect body,
	// never inside a state updater.
	const valueRef = useRef(value);
	valueRef.current = value;
	useEffect(() => {
		const current = valueRef.current;
		const snapped = sliderSnap(current, min, max, step);
		if (snapped !== current) {
			valueRef.current = snapped;
			setValue(snapped);
			onValueChange?.(snapped);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [min, max, step]);

	const wrapRef = useRef<HTMLDivElement>(null);
	const hostRef = useRef<HTMLDivElement>(null);

	// A form reset puts the native input back on its default value and fires no
	// input event; the value attribute follows the rendered value, so the reset
	// alone would leave the slider where it is. Once the reset has run, the
	// slider returns to the value it was created with, as a native input would.
	const [initialValue] = useState(() => sliderSnap(valueProp, min, max, step));
	const resetRef = useLiveRef({ initialValue, onValueChange });
	useEffect(() => {
		const form = hostRef.current?.querySelector("input")?.form;
		if (!form) return;
		let timer = 0;
		const onReset = () => {
			clearTimeout(timer);
			timer = window.setTimeout(() => {
				const { initialValue: next, onValueChange: notify } = resetRef.current;
				if (next === valueRef.current) return;
				valueRef.current = next;
				setValue(next);
				notify?.(next);
			}, 0);
		};
		form.addEventListener("reset", onReset);
		return () => {
			clearTimeout(timer);
			form.removeEventListener("reset", onReset);
		};
	}, [resetRef]);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [view, setView] = useState<GlassView | null>(null);
	const apiRef = useRef<SliderApi | null>(null);
	const [held, setHeld] = useState(false);
	const reducedMotion = useReducedMotion();

	// The thumb's centre and the lens opening, as springs that outlive a re-attach.
	const cxRef = useRef<ReturnType<typeof createSpring> | null>(null);
	const openRef = useRef<ReturnType<typeof createSpring> | null>(null);
	if (cxRef.current === null) cxRef.current = createSpring(0, ...SLIDER_MOVE_SPRING);
	if (openRef.current === null) openRef.current = createSpring(0, ...SLIDER_OPEN_SPRING);

	// Where the thumb is drawn is written to `--fancy-smoked-slider-at` on the
	// wrapper straight from the frame loop, so the CSS fill and the value label
	// follow the springs without re-rendering. The prop below only ever carries
	// the first value (it never changes), so React never writes over it.
	const [firstAt] = useState(fraction);

	const live = useLiveRef({
		fraction,
		glow,
		glowRgb,
		glowColor,
		held,
		tone,
		reducedMotion,
		disabled: effectiveDisabled,
	});

	const setAt = (f: number) =>
		wrapRef.current?.style.setProperty("--fancy-smoked-slider-at", String(f));

	// One view per mount: the track as a body, the thumb as a lens, and the
	// fill painted as the glass backdrop. Both shapes are anchored on the
	// decorative canvas, which takes no pointer events: the native range
	// input over them takes every pointer and key, the wrapper moves the glass.
	useEffect(() => {
		const host = hostRef.current;
		const canvas = canvasRef.current;
		if (!host || !canvas) return;
		const cx = cxRef.current!;
		const open = openRef.current!;
		let width = 0;
		let rtl = false;
		let raf = 0;
		let last = 0;
		let invalidate: (() => void) | null = null;
		let track: GlassShape | null = null;
		let lens: GlassShape | null = null;
		let attached = false;

		const size = () => ({ width, height: SLIDER_HEIGHT });
		const measure = () => {
			width = host.offsetWidth;
			rtl = getComputedStyle(host).direction === "rtl";
		};
		/** The physical x of the thumb centre for a fraction of the range. */
		const centreOf = (f: number) =>
			sliderPhysicalX(sliderThumbOffset(f, width, SLIDER_THUMB.width), width, rtl);
		/** Back from a physical x to a fraction, for the fill and the value label. */
		const fractionOf = (x: number) => {
			const room = width - SLIDER_THUMB.width;
			if (room <= 0) return 0;
			const offset = rtl ? width - x : x;
			return Math.min(1, Math.max(0, (offset - SLIDER_THUMB.width / 2) / room));
		};

		// The fill, painted where it sits under the glass so the lens bends it.
		const fill: GlassBackdropProvider = {
			paint(target, rect, scale, view) {
				const x = target.getContext("2d");
				if (!x || width <= 0) return false;
				const groove = GROOVE[view?.tone ?? "night"];
				const { glowRgb: rgb, glowColor: color } = live.current;
				const hr = host.getBoundingClientRect();
				const ox = hr.left + window.scrollX - rect.x;
				const oy = hr.top + window.scrollY - rect.y;
				x.setTransform(scale, 0, 0, scale, ox * scale, oy * scale);
				// Away from the thumb the track and its fill are painted taller than
				// the track: the bevel refracts from up to a bevel's width away and
				// must still land on them. Under the lens they are painted at their
				// true height, so the lens shows the track itself, magnified and bent.
				const t = sliderTrackRect(size());
				const under = sliderThumbRect(cx.value, open.value, size());
				const f = sliderFillRect(cx.value, size(), rtl);
				const g = x.createLinearGradient(
					rtl ? f.x + f.width : f.x,
					0,
					rtl ? f.x : f.x + f.width,
					0
				);
				g.addColorStop(0, `rgb(${rgb} / 0.6)`);
				g.addColorStop(1, color);
				const band = (top: number, height: number) => {
					x.fillStyle = groove;
					x.fillRect(t.x - FILL_BLEED, top, t.width + 2 * FILL_BLEED, height);
					if (f.width <= 0.5) return;
					x.fillStyle = g;
					// From beyond the start edge (the rounded end refracts too) to the thumb centre.
					x.fillRect(rtl ? f.x : f.x - FILL_BLEED, top, f.width + FILL_BLEED, height);
				};
				x.save();
				x.beginPath();
				x.rect(
					t.x - FILL_BLEED,
					-FILL_BLEED,
					t.width + 2 * FILL_BLEED,
					SLIDER_HEIGHT + 2 * FILL_BLEED
				);
				x.rect(under.x, -FILL_BLEED, under.width, SLIDER_HEIGHT + 2 * FILL_BLEED);
				x.clip("evenodd");
				band(t.y - FILL_BLEED, t.height + 2 * FILL_BLEED);
				x.restore();
				x.save();
				x.beginPath();
				x.rect(under.x, -FILL_BLEED, under.width, SLIDER_HEIGHT + 2 * FILL_BLEED);
				x.clip();
				band(t.y, t.height);
				x.restore();
				return true;
			},
			subscribe(fn) {
				invalidate = fn;
				return () => {
					if (invalidate === fn) invalidate = null;
				};
			},
		};

		const push = () => {
			lens?.update({
				rect: sliderThumbRect(cx.value, open.value, size()),
				layoutFrequency: TRACK_FREQUENCY,
				layoutDamping: 1,
			});
			setAt(fractionOf(cx.value));
			invalidate?.();
		};
		const stopLoop = () => {
			if (raf) cancelAnimationFrame(raf);
			raf = 0;
			last = 0;
		};
		const frame = (now: number) => {
			raf = 0;
			const dt = last ? (now - last) / 1000 : 1 / 60;
			last = now;
			const a = stepSpring(cx, dt);
			const b = stepSpring(open, dt);
			push();
			if (a || b) raf = requestAnimationFrame(frame);
			else last = 0;
		};
		const kick = () => {
			if (live.current.reducedMotion || !attached) {
				stopLoop();
				snapSpring(cx);
				snapSpring(open);
				push();
				return;
			}
			if (!raf) raf = requestAnimationFrame(frame);
		};
		const relayout = () => {
			measure();
			track?.update({ rect: sliderTrackRect(size()) });
			cx.target = centreOf(live.current.fraction);
			snapSpring(cx);
			push();
		};

		measure();
		cx.target = centreOf(live.current.fraction);
		snapSpring(cx);
		const v = attachGlass({
			tone: live.current.tone,
			toneFrom: "page",
			host,
			canvas,
			backdrop: fill,
			frost: 0,
			reducedMotion: live.current.reducedMotion,
		});
		if (!v) return;
		attached = true;
		const t = sliderTrackRect(size());
		track = v.addShape(canvas, {
			kind: "body",
			radius: t.height / 2,
			glow: live.current.glow,
			swell: false,
			press: false,
			rect: t,
		});
		lens = v.addShape(canvas, {
			kind: "lens",
			radius: SLIDER_HEIGHT,
			glow: live.current.glow,
			swell: true,
			press: true,
			rect: sliderThumbRect(cx.value, open.value, size()),
			layoutFrequency: TRACK_FREQUENCY,
			layoutDamping: 1,
		});
		open.target = live.current.held ? 1 : 0;
		snapSpring(open);

		apiRef.current = {
			// The value drives the thumb, whoever changed it: a drag, a key, a prop.
			follow(f) {
				measure();
				const [hz, z] = live.current.held ? HELD_SPRING : SLIDER_MOVE_SPRING;
				cx.frequency = hz;
				cx.damping = z;
				cx.target = centreOf(f);
				kick();
			},
			// Held by a pointer: the pill opens into a lens until it is let go.
			setOpen(on) {
				open.target = on ? 1 : 0;
				lens?.hover(on);
				kick();
			},
			hoverLens(on) {
				lens?.hover(on);
			},
			glowChanged(g) {
				lens?.update({ glow: g });
				invalidate?.();
			},
		};
		const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(relayout);
		resize?.observe(host);
		setView(v);
		return () => {
			resize?.disconnect();
			stopLoop();
			apiRef.current = null;
			attached = false;
			track = null;
			lens = null;
			setView(null);
			v.detach();
		};
	}, [live]);

	useEffect(() => {
		view?.update({ tone, reducedMotion });
	}, [view, tone, reducedMotion]);

	useEffect(() => {
		if (view) apiRef.current?.glowChanged(glow);
	}, [view, glow]);

	// Without the engine the CSS fill follows the value directly.
	useEffect(() => {
		if (!view) setAt(fraction);
		else apiRef.current?.follow(fraction);
	}, [view, fraction]);

	useEffect(() => {
		if (view) apiRef.current?.setOpen(held);
	}, [view, held]);

	// Open state is released by the window, wherever the pointer ends up.
	useEffect(() => {
		if (!held) return;
		const release = () => setHeld(false);
		window.addEventListener("pointerup", release);
		window.addEventListener("pointercancel", release);
		return () => {
			window.removeEventListener("pointerup", release);
			window.removeEventListener("pointercancel", release);
		};
	}, [held]);

	function handlePointerDown(event: PointerEvent<HTMLInputElement>) {
		if (!effectiveDisabled && event.button === 0) setHeld(true);
		onPointerDown?.(event);
	}

	// A synthetic event can walk past the native disabled guard: repeat it.
	function handleInput(event: ChangeEvent<HTMLInputElement>) {
		if (effectiveDisabled) return;
		const next = Number(event.currentTarget.value);
		setValue(next);
		onValueChange?.(next);
		onChange?.(event);
	}

	function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
		if (!effectiveDisabled && MOVE_KEYS.has(event.key) && !event.repeat) {
			apiRef.current?.hoverLens(true);
		}
		onKeyDown?.(event);
	}

	function handleKeyUp(event: KeyboardEvent<HTMLInputElement>) {
		if (MOVE_KEYS.has(event.key) && !live.current.held) apiRef.current?.hoverLens(false);
		onKeyUp?.(event);
	}

	function handleBlur(event: FocusEvent<HTMLInputElement>) {
		if (!live.current.held) apiRef.current?.hoverLens(false);
		onBlur?.(event);
	}

	return (
		<div
			ref={wrapRef}
			className={cn(
				"fancy-smoked-slider-wrap relative w-full",
				showValue && "pt-7",
				effectiveDisabled && "opacity-50",
				className
			)}
			style={
				{
					"--fancy-smoked-slider-glow": glowColor,
					"--fancy-smoked-slider-at": firstAt,
				} as CSSProperties
			}
			data-disabled={effectiveDisabled ? "" : undefined}
			data-held={held ? "" : undefined}
		>
			{showValue && (
				// Decorative: the input's own aria-valuenow carries the number.
				<span className="fancy-smoked-slider-value" aria-hidden="true">
					{snappedValue}
				</span>
			)}
			<div
				ref={hostRef}
				className="fancy-smoked-slider"
				data-glass-host=""
				data-glass-tone={tone === "auto" ? undefined : tone}
				onPointerEnter={() => {
					if (!effectiveDisabled) apiRef.current?.hoverLens(true);
				}}
				onPointerLeave={() => {
					if (!live.current.held) apiRef.current?.hoverLens(false);
				}}
			>
				<canvas
					ref={canvasRef}
					className="fancy-smoked-slider-canvas"
					aria-hidden="true"
					data-glass-canvas=""
				/>
				<span className="fancy-smoked-slider-rail" aria-hidden="true">
					<span className="fancy-smoked-slider-fill" />
				</span>
				<input
					{...rest}
					ref={forwardedRef}
					type="range"
					className="fancy-smoked-slider-input"
					id={effectiveId}
					name={name}
					min={min}
					max={max}
					step={step}
					value={snappedValue}
					disabled={effectiveDisabled}
					aria-describedby={
						[field?.describedBy, ariaDescribedby].filter(Boolean).join(" ") || undefined
					}
					aria-invalid={effectiveInvalid ? "true" : ariaInvalid}
					aria-valuemin={min}
					aria-valuemax={max}
					aria-valuenow={snappedValue}
					aria-label={label ?? ariaLabel}
					onChange={handleInput}
					onPointerDown={handlePointerDown}
					onKeyDown={handleKeyDown}
					onKeyUp={handleKeyUp}
					onBlur={handleBlur}
				/>
			</div>
		</div>
	);
});

SmokedSlider.displayName = "SmokedSlider";
