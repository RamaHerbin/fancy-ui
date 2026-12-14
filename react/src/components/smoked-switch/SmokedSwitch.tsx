import { forwardRef, useEffect, useRef, useState } from "react";
import type {
	ChangeEvent,
	ComponentPropsWithoutRef,
	CSSProperties,
	KeyboardEvent,
	PointerEvent,
	FocusEvent,
	ReactNode,
} from "react";
import { cn } from "../../utils.js";
import { useField } from "../../internals/field.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	attachGlass,
	resolveGlassHue,
	type GlassShape,
	type GlassTone,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import { createSpring, snapSpring, stepSpring } from "../../internals/glass/glass-spring.js";
import {
	SWITCH_SPRING,
	SWITCH_SWELL_UNTIL,
	switchGlowPoint,
	switchKnobRect,
	switchMetrics,
	switchTravel,
	type SmokedSwitchSize,
} from "./smoked-switch-core.js";
import "./smoked-switch.css";

export type { SmokedSwitchSize };

/** While the knob crosses, the glass lens tracks it this tightly (Hz, critically damped). */
const TRACK_FREQUENCY = 60;

interface SmokedSwitchOwnProps {
	/**
	 * Whether the switch is on. Controlled when supplied: pair it with
	 * `onCheckedChange`, the React counterpart of the Svelte source's
	 * `bind:checked`.
	 */
	checked?: boolean;
	/** Initial on/off state when uncontrolled (no `checked` prop given). */
	defaultChecked?: boolean;
	/** Called with the new value whenever the switch is activated. */
	onCheckedChange?: (checked: boolean) => void;
	/** Track and knob size. */
	size?: SmokedSwitchSize;
	/** Light colour of the track while on: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** Blocks interaction; excluded from form submission. Overridden by a surrounding FormField. */
	disabled?: boolean;
	/** Native `required`. Overridden by a surrounding FormField. */
	required?: boolean;
	/** Element id. Overridden by a surrounding FormField's own `controlId`. */
	id?: string;
	/** Native `name`, read on form submission. */
	name?: string;
	/** Form value submitted while on. */
	value?: string;
	/**
	 * Accessible name, rendered as `aria-label`. For a switch with no visible
	 * `children` text; skip it when `children` already supplies the label.
	 */
	label?: string;
	/** Visible label text, rendered beside the track. */
	children?: ReactNode;
	/** Additional CSS classes, merged onto the wrapping `<label>`. */
	className?: string;
}

export interface SmokedSwitchProps
	extends
		Omit<ComponentPropsWithoutRef<"input">, keyof SmokedSwitchOwnProps | "type" | "role">,
		SmokedSwitchOwnProps {}

/** What the mount effect hands back to the handlers and the prop effects. */
interface SwitchApi {
	moveTo(on: boolean): void;
	relayout(): void;
	setGlow(glow: string): void;
	anticipate(): void;
	cancelAnticipation(): void;
	hoverTrack(on: boolean): void;
}

/**
 * SmokedSwitch - a switch whose track and knob are glass, drawn by the shared
 * WebGL2 engine over a native `<input type="checkbox" role="switch">`.
 *
 * The input takes every pointer and key and carries the form value; the glass
 * under it is decoration. The element reference arrives through the ref
 * channel and points at the native `<input>`.
 */
export const SmokedSwitch = forwardRef<HTMLInputElement, SmokedSwitchProps>(function SmokedSwitch(
	{
		checked: checkedProp,
		defaultChecked = false,
		onCheckedChange,
		size = "md",
		glow = "violet",
		tone = "auto",
		disabled = false,
		required = false,
		id,
		name,
		value,
		label,
		children,
		className,
		onChange,
		onKeyDown,
		onKeyUp,
		onBlur,
		onPointerDown,
		onPointerCancel,
		"aria-label": ariaLabel,
		"aria-describedby": ariaDescribedby,
		"aria-invalid": ariaInvalid,
		...rest
	},
	forwardedRef
) {
	const isControlled = checkedProp !== undefined;
	const [uncontrolledChecked, setUncontrolledChecked] = useState(defaultChecked);
	const checked = isControlled ? checkedProp : uncontrolledChecked;

	// Undefined outside a FormField: every fallback below then uses this
	// component's own props.
	const field = useField();
	const effectiveId = field?.controlId ?? id;
	const effectiveDisabled = field?.disabled ?? disabled;
	const effectiveRequired = field?.required ?? required;
	const effectiveInvalid = field?.invalid ?? false;

	const metrics = switchMetrics(size);
	const glowColor = `rgb(${resolveGlassHue(glow)
		.map((c) => Math.round(c * 255))
		.join(" ")})`;

	const hostRef = useRef<HTMLSpanElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [view, setView] = useState<GlassView | null>(null);
	const apiRef = useRef<SwitchApi | null>(null);
	const reducedMotion = useReducedMotion();

	// The knob's position, 0 off to 1 on, as a spring that outlives a re-attach.
	const posRef = useRef<ReturnType<typeof createSpring> | null>(null);
	if (posRef.current === null) {
		posRef.current = createSpring(checked ? 1 : 0, ...SWITCH_SPRING);
	}

	// Mount-time and per-frame values are read through a ref, so no prop can
	// rebuild the view.
	const live = useLiveRef({
		checked,
		metrics,
		glow,
		tone,
		reducedMotion,
		disabled: effectiveDisabled,
	});

	// One view per mount: the track as a body, the knob as a lens. Both are
	// anchored on the decorative canvas, which takes no pointer events, so the
	// engine's own listeners never fire: the wrapper drives the swell and the
	// light from the switch state. Strict Mode's attach, detach, attach ends
	// with exactly one live view.
	useEffect(() => {
		const host = hostRef.current;
		const canvas = canvasRef.current;
		if (!host || !canvas) return;
		const v = attachGlass({
			tone: live.current.tone,
			host,
			canvas,
			reducedMotion: live.current.reducedMotion,
		});
		if (!v) return;
		const pos = posRef.current!;
		let rtl = getComputedStyle(host).direction === "rtl";
		let raf = 0;
		let last = 0;
		/** Where the current crossing started, to know when it is half-way. */
		let from = 0;
		let swelling = false;
		let lit = false;
		/** The geometry the light was placed for. */
		let litAt = "";

		pos.target = live.current.checked ? 1 : 0;
		snapSpring(pos);
		const m0 = live.current.metrics;
		const trackRect = () => {
			const m = live.current.metrics;
			return { x: 0, y: 0, width: m.width, height: m.height };
		};
		const knobRect = () => {
			const m = live.current.metrics;
			const speed = pos.velocity * switchTravel(m);
			return switchKnobRect(pos.value, m, rtl, live.current.reducedMotion ? 0 : speed);
		};
		const track: GlassShape = v.addShape(canvas, {
			kind: "body",
			radius: m0.height / 2,
			glow: live.current.glow,
			swell: true,
			press: true,
			rect: trackRect(),
		});
		const knob: GlassShape = v.addShape(canvas, {
			kind: "lens",
			radius: m0.knob / 2,
			glow: live.current.glow,
			swell: true,
			press: true,
			rect: knobRect(),
			layoutFrequency: TRACK_FREQUENCY,
			layoutDamping: 1,
		});

		const glowKey = () => {
			const m = live.current.metrics;
			return `${m.width}:${m.height}:${rtl}`;
		};
		const pushKnob = () =>
			knob.update({ rect: knobRect(), layoutFrequency: TRACK_FREQUENCY, layoutDamping: 1 });

		/**
		 * Light the track and the knob from the knob's on position, or let the
		 * light fade. The light is held for as long as the switch is on.
		 */
		const setLight = (on: boolean) => {
			if (on === lit) return;
			lit = on;
			if (!on) {
				track.release();
				knob.release();
				return;
			}
			litAt = glowKey();
			const r = host.getBoundingClientRect();
			const p = switchGlowPoint(live.current.metrics, rtl);
			track.press(r.left + p.x, r.top + p.y);
			knob.press(r.left + p.x, r.top + p.y);
		};
		const settleSwell = () => {
			if (!swelling) return;
			swelling = false;
			knob.hover(false);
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
			const moving = stepSpring(pos, dt);
			// Half-way across, the knob stops swelling and the track takes the light.
			if (Math.abs(pos.value - from) >= SWITCH_SWELL_UNTIL) {
				settleSwell();
				setLight(pos.target === 1);
			}
			pushKnob();
			if (moving) raf = requestAnimationFrame(frame);
			else {
				last = 0;
				settleSwell();
				setLight(pos.target === 1);
			}
		};
		const api: SwitchApi = {
			/** Send the knob to `on`: a spring with a swell on the way, or a jump. */
			moveTo(on) {
				const target = on ? 1 : 0;
				if (pos.target === target && !raf) return;
				pos.target = target;
				from = pos.value;
				if (!on) setLight(false);
				if (live.current.reducedMotion) {
					stopLoop();
					snapSpring(pos);
					settleSwell();
					pushKnob();
					setLight(on);
					return;
				}
				if (!swelling) {
					swelling = true;
					knob.hover(true);
				}
				if (!raf) raf = requestAnimationFrame(frame);
			},
			relayout() {
				rtl = getComputedStyle(host).direction === "rtl";
				const m = live.current.metrics;
				track.update({ rect: trackRect(), radius: m.height / 2 });
				knob.update({ radius: m.knob / 2 });
				pushKnob();
				if (lit && litAt !== glowKey()) {
					// The light was placed for another geometry: place it again.
					lit = false;
					setLight(true);
				}
			},
			setGlow(g) {
				track.update({ glow: g });
				knob.update({ glow: g });
			},
			// The knob swells a little as it is pressed, before it crosses.
			anticipate() {
				if (live.current.disabled || live.current.reducedMotion || swelling) return;
				swelling = true;
				knob.hover(true);
			},
			cancelAnticipation() {
				if (!raf) settleSwell();
			},
			hoverTrack(on) {
				track.hover(on);
			},
		};
		apiRef.current = api;
		setLight(pos.target === 1);

		const relayout = () => api.relayout();
		const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(relayout);
		resize?.observe(host);
		// A `dir` change on the host or an ancestor flips the knob.
		const dir =
			typeof MutationObserver === "undefined"
				? null
				: new MutationObserver((records) => {
						if (records.some((r) => r.target.contains(host))) relayout();
					});
		dir?.observe(host.ownerDocument.documentElement, {
			attributes: true,
			attributeFilter: ["dir"],
			subtree: true,
		});
		setView(v);
		return () => {
			resize?.disconnect();
			dir?.disconnect();
			stopLoop();
			swelling = false;
			lit = false;
			apiRef.current = null;
			setView(null);
			v.detach();
		};
	}, [live]);

	useEffect(() => {
		view?.update({ tone, reducedMotion });
	}, [view, tone, reducedMotion]);

	useEffect(() => {
		if (view) apiRef.current?.setGlow(glow);
	}, [view, glow]);

	// A new size: new rects for the track and the knob.
	useEffect(() => {
		if (view) apiRef.current?.relayout();
	}, [view, size]);

	// The state drives the glass, whoever changed it (a click, a key, a prop).
	useEffect(() => {
		if (view) apiRef.current?.moveTo(checked);
	}, [view, checked]);

	// A form reset puts the native box back on its default state and fires no
	// change event. The default is set to the authored state, and once the
	// reset has run the switch returns to it.
	const [initialChecked] = useState(checked);
	const resetRef = useLiveRef({ checked, isControlled, onCheckedChange });
	useEffect(() => {
		const input = hostRef.current?.querySelector("input");
		if (!input) return;
		input.defaultChecked = initialChecked;
		const form = input.form;
		if (!form) return;
		let timer = 0;
		const onReset = () => {
			clearTimeout(timer);
			timer = window.setTimeout(() => {
				const current = resetRef.current;
				if (current.checked === initialChecked) return;
				if (!current.isControlled) setUncontrolledChecked(initialChecked);
				current.onCheckedChange?.(initialChecked);
			}, 0);
		};
		form.addEventListener("reset", onReset);
		return () => {
			clearTimeout(timer);
			form.removeEventListener("reset", onReset);
		};
	}, [initialChecked, resetRef]);

	function handleChange(event: ChangeEvent<HTMLInputElement>) {
		// A synthetic event can walk past the native disabled guard: put the
		// box back so the visible state never drifts from the model.
		if (effectiveDisabled) {
			event.currentTarget.checked = checked;
			return;
		}
		const next = event.currentTarget.checked;
		if (!isControlled) setUncontrolledChecked(next);
		onCheckedChange?.(next);
		onChange?.(event);
	}

	function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
		if (event.key === " " && !event.repeat) apiRef.current?.anticipate();
		onKeyDown?.(event);
	}

	function handleKeyUp(event: KeyboardEvent<HTMLInputElement>) {
		if (event.key === " ") queueMicrotask(() => apiRef.current?.cancelAnticipation());
		onKeyUp?.(event);
	}

	function handlePointerDown(event: PointerEvent<HTMLInputElement>) {
		if (event.button === 0) apiRef.current?.anticipate();
		onPointerDown?.(event);
	}

	function handlePointerCancel(event: PointerEvent<HTMLInputElement>) {
		apiRef.current?.cancelAnticipation();
		onPointerCancel?.(event);
	}

	function handleBlur(event: FocusEvent<HTMLInputElement>) {
		apiRef.current?.cancelAnticipation();
		onBlur?.(event);
	}

	const wrapperClasses = cn(
		"fancy-smoked-switch-wrap inline-flex items-center gap-2.5 text-sm",
		effectiveDisabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
		className
	);

	return (
		<label
			className={wrapperClasses}
			style={{ "--fancy-smoked-switch-glow": glowColor } as CSSProperties}
			data-disabled={effectiveDisabled ? "" : undefined}
			onPointerEnter={() => {
				if (!effectiveDisabled) apiRef.current?.hoverTrack(true);
			}}
			onPointerLeave={() => {
				apiRef.current?.hoverTrack(false);
				apiRef.current?.cancelAnticipation();
			}}
		>
			<span
				ref={hostRef}
				className="fancy-smoked-switch"
				data-glass-host=""
				data-glass-tone={tone === "auto" ? undefined : tone}
				data-size={size}
				data-state={checked ? "checked" : "unchecked"}
			>
				<canvas
					ref={canvasRef}
					className="fancy-smoked-switch-canvas"
					aria-hidden="true"
					data-glass-canvas=""
				/>
				<span className="fancy-smoked-switch-knob" aria-hidden="true" />
				<input
					{...rest}
					ref={forwardedRef}
					type="checkbox"
					role="switch"
					className="fancy-smoked-switch-input"
					id={effectiveId}
					name={name}
					value={value}
					checked={checked}
					disabled={effectiveDisabled}
					required={effectiveRequired}
					aria-checked={checked}
					aria-invalid={effectiveInvalid ? "true" : ariaInvalid}
					aria-describedby={
						[field?.describedBy, ariaDescribedby].filter(Boolean).join(" ") || undefined
					}
					aria-label={label ?? ariaLabel}
					onChange={handleChange}
					onPointerDown={handlePointerDown}
					onPointerCancel={handlePointerCancel}
					onKeyDown={handleKeyDown}
					onKeyUp={handleKeyUp}
					onBlur={handleBlur}
				/>
			</span>
			{children ? <span className="fancy-smoked-switch-label">{children}</span> : null}
		</label>
	);
});

SmokedSwitch.displayName = "SmokedSwitch";
