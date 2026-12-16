import { forwardRef, useEffect, useRef, useState } from "react";
import type {
	ChangeEvent,
	ComponentPropsWithoutRef,
	CSSProperties,
	FocusEvent,
	KeyboardEvent,
	PointerEvent,
	ReactNode,
} from "react";
import { cn } from "../../utils.js";
import { useField } from "../../internals/field.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useElementRef } from "../../internals/dom/use-element-ref.js";
import { useIsomorphicLayoutEffect } from "../../internals/dom/ssr.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	attachGlass,
	resolveGlassHue,
	type GlassShape,
	type GlassTone,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import "./smoked-checkbox.css";

/** The cap, CSS px. Mirrored by the stylesheet. */
const CAP = 22;
const CAP_RADIUS = 7;

interface SmokedCheckboxOwnProps {
	/**
	 * Whether the box is checked. Controlled when supplied: pair it with
	 * `onCheckedChange`, the React counterpart of the Svelte source's
	 * `bind:checked`. The real state underneath even while `indeterminate` is
	 * true: a click always resolves to a boolean.
	 */
	checked?: boolean;
	/** Initial checked state when uncontrolled (no `checked` prop given). */
	defaultChecked?: boolean;
	/**
	 * Mixed state, drawn as a dash. Seeds local state and resyncs whenever the
	 * prop changes; any interaction that changes `checked` clears it.
	 */
	indeterminate?: boolean;
	/** Called with the new checked value whenever the box is activated. */
	onCheckedChange?: (checked: boolean) => void;
	/** `aria-invalid` and a destructive ring outside the cap. Overridden by a surrounding FormField. */
	invalid?: boolean;
	/** Light colour of the cap while checked: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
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
	/** Form value submitted while checked. */
	value?: string;
	/**
	 * Accessible name, rendered as `aria-label`. For a box with no visible
	 * `children` text; skip it when `children` already supplies the label.
	 */
	label?: string;
	/** Visible label text, rendered beside the box. */
	children?: ReactNode;
	/** Additional CSS classes, merged onto the wrapping `<label>`. */
	className?: string;
}

export interface SmokedCheckboxProps
	extends
		Omit<ComponentPropsWithoutRef<"input">, keyof SmokedCheckboxOwnProps | "type">,
		SmokedCheckboxOwnProps {}

/**
 * SmokedCheckbox - a checkbox whose cap is glass, drawn by the shared WebGL2
 * engine over a native `<input type="checkbox">`.
 *
 * The input takes every pointer and key and carries the form value; the glass
 * under it is decoration. The element reference arrives through the ref
 * channel and points at the native `<input>`.
 */
export const SmokedCheckbox = forwardRef<HTMLInputElement, SmokedCheckboxProps>(
	function SmokedCheckbox(
		{
			checked: checkedProp,
			defaultChecked = false,
			indeterminate: indeterminateProp = false,
			onCheckedChange,
			invalid = false,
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

		// `indeterminate` mirrors the Svelte side's `$bindable`: the prop seeds
		// local state, a later prop CHANGE re-syncs it, and an interaction
		// clears it locally.
		const [indeterminate, setIndeterminate] = useState(indeterminateProp);
		const prevIndeterminateProp = useRef(indeterminateProp);
		if (indeterminateProp !== prevIndeterminateProp.current) {
			prevIndeterminateProp.current = indeterminateProp;
			setIndeterminate(indeterminateProp);
		}

		const field = useField();
		const effectiveId = field?.controlId ?? id;
		const effectiveDisabled = field?.disabled ?? disabled;
		const effectiveRequired = field?.required ?? required;
		const effectiveInvalid = field?.invalid ?? invalid;

		const glowColor = `rgb(${resolveGlassHue(glow)
			.map((c) => Math.round(c * 255))
			.join(" ")})`;
		const visual = indeterminate ? "indeterminate" : checked ? "checked" : "unchecked";

		const hostRef = useRef<HTMLSpanElement>(null);
		const canvasRef = useRef<HTMLCanvasElement>(null);
		const [input, inputRef] = useElementRef<HTMLInputElement>();
		const composedRef = useComposedRefs(forwardedRef, inputRef);
		const [view, setView] = useState<GlassView | null>(null);
		const [cap, setCap] = useState<GlassShape | null>(null);
		const capRef = useRef<GlassShape | null>(null);
		capRef.current = cap;
		const pressedRef = useRef(false);
		const reducedMotion = useReducedMotion();
		const init = useLiveRef({ glow, tone, reducedMotion });

		// No HTML attribute reflects `indeterminate`: assign the property on every change.
		useIsomorphicLayoutEffect(() => {
			if (input) input.indeterminate = indeterminate;
		}, [input, indeterminate]);

		// A form reset puts the native box back on its default state and fires no
		// change event. The default is set to the authored state, and once the
		// reset has run the box returns to it, mixed state included.
		const [initial] = useState(() => ({ checked, indeterminate: indeterminateProp }));
		const resetRef = useLiveRef({ checked, isControlled, onCheckedChange });
		useEffect(() => {
			if (!input) return;
			input.defaultChecked = initial.checked;
			const form = input.form;
			if (!form) return;
			let timer = 0;
			const onReset = () => {
				clearTimeout(timer);
				timer = window.setTimeout(() => {
					const live = resetRef.current;
					setIndeterminate(initial.indeterminate);
					if (live.checked === initial.checked) return;
					if (!live.isControlled) setUncontrolledChecked(initial.checked);
					live.onCheckedChange?.(initial.checked);
				}, 0);
			};
			form.addEventListener("reset", onReset);
			return () => {
				clearTimeout(timer);
				form.removeEventListener("reset", onReset);
			};
		}, [input, initial, resetRef]);

		// One view, one body shape: the cap. It is anchored on the decorative
		// canvas, which takes no pointer events, so the engine's own listeners
		// never fire: the wrapper swells it on press and lights it from the state.
		useEffect(() => {
			const host = hostRef.current;
			const canvas = canvasRef.current;
			if (!host || !canvas) return;
			const v = attachGlass({
				tone: init.current.tone,
				host,
				canvas,
				reducedMotion: init.current.reducedMotion,
			});
			if (!v) return;
			const s = v.addShape(canvas, {
				kind: "body",
				radius: CAP_RADIUS,
				glow: init.current.glow,
				swell: true,
				press: true,
				rect: { x: 0, y: 0, width: CAP, height: CAP },
			});
			setView(v);
			setCap(s);
			return () => {
				setView(null);
				setCap(null);
				pressedRef.current = false;
				v.detach();
			};
		}, [init]);

		useEffect(() => {
			view?.update({ tone, reducedMotion });
		}, [view, tone, reducedMotion]);

		useEffect(() => {
			cap?.update({ glow });
		}, [cap, glow]);

		// Checked or mixed: the cap is lit from inside. Cleared: the light fades.
		useEffect(() => {
			if (!cap) return;
			if (visual === "unchecked") cap.release();
			else cap.press();
		}, [cap, visual]);

		function press(): void {
			if (effectiveDisabled || pressedRef.current) return;
			pressedRef.current = true;
			capRef.current?.hover(true);
		}

		function unpress(): void {
			if (!pressedRef.current) return;
			pressedRef.current = false;
			capRef.current?.hover(false);
		}

		function handleChange(event: ChangeEvent<HTMLInputElement>) {
			// A synthetic event can walk past the native disabled guard: put the
			// box back so the visible state never drifts from the model.
			if (effectiveDisabled) {
				event.currentTarget.checked = checked;
				return;
			}
			const next = event.currentTarget.checked;
			if (!isControlled) setUncontrolledChecked(next);
			setIndeterminate(false);
			onCheckedChange?.(next);
			onChange?.(event);
		}

		function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
			if (event.key === " " && !event.repeat) press();
			onKeyDown?.(event);
		}

		function handleKeyUp(event: KeyboardEvent<HTMLInputElement>) {
			if (event.key === " ") unpress();
			onKeyUp?.(event);
		}

		function handleBlur(event: FocusEvent<HTMLInputElement>) {
			unpress();
			onBlur?.(event);
		}

		const wrapperClasses = cn(
			"fancy-smoked-checkbox-wrap inline-flex items-center gap-2.5 text-sm",
			effectiveDisabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
			className
		);

		return (
			<label
				className={wrapperClasses}
				style={{ "--fancy-smoked-checkbox-glow": glowColor } as CSSProperties}
				data-disabled={effectiveDisabled ? "" : undefined}
				onPointerDown={(e: PointerEvent<HTMLLabelElement>) => e.button === 0 && press()}
				onPointerUp={unpress}
				onPointerCancel={unpress}
				onPointerLeave={unpress}
			>
				<span
					ref={hostRef}
					className="fancy-smoked-checkbox"
					data-glass-host=""
					data-glass-tone={tone === "auto" ? undefined : tone}
					data-state={visual}
					data-invalid={effectiveInvalid ? "" : undefined}
				>
					<canvas
						ref={canvasRef}
						className="fancy-smoked-checkbox-canvas"
						aria-hidden="true"
						data-glass-canvas=""
					/>
					<input
						{...rest}
						ref={composedRef}
						type="checkbox"
						className="fancy-smoked-checkbox-input"
						id={effectiveId}
						name={name}
						value={value}
						checked={checked}
						disabled={effectiveDisabled}
						required={effectiveRequired}
						aria-checked={indeterminate ? "mixed" : checked}
						aria-invalid={effectiveInvalid ? "true" : ariaInvalid}
						aria-describedby={
							[field?.describedBy, ariaDescribedby].filter(Boolean).join(" ") || undefined
						}
						aria-label={label ?? ariaLabel}
						onChange={handleChange}
						onKeyDown={handleKeyDown}
						onKeyUp={handleKeyUp}
						onBlur={handleBlur}
					/>
					<svg
						className="fancy-smoked-checkbox-mark"
						viewBox="0 0 22 22"
						aria-hidden="true"
						focusable="false"
					>
						<path
							className="fancy-smoked-checkbox-check"
							d="M6.2 11.4 9.6 14.6 15.8 7.8"
							pathLength={1}
						/>
						<path className="fancy-smoked-checkbox-dash" d="M7 11h8" pathLength={1} />
					</svg>
				</span>
				{children ? <span className="fancy-smoked-checkbox-label">{children}</span> : null}
			</label>
		);
	}
);

SmokedCheckbox.displayName = "SmokedCheckbox";
