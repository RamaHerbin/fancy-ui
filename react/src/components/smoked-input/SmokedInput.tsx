import { forwardRef, useCallback, useEffect, useRef, useState } from "react";
import type {
	AnimationEvent,
	ChangeEvent,
	ComponentPropsWithoutRef,
	FocusEvent,
	FormEvent,
	MouseEvent as ReactMouseEvent,
} from "react";
import { cn } from "../../utils.js";
import { useField } from "../../internals/field.js";
import { mergeIds } from "../../internals/merge-ids.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	attachGlass,
	type GlassBackdrop,
	type GlassShape,
	type GlassView,
	type GlassTone,
} from "../../internals/glass/glass-engine.js";
import {
	SMOKED_INPUT_DROP_DAMPING,
	SMOKED_INPUT_DROP_FREQUENCY,
	SMOKED_INPUT_MELT_MS,
	smokedInputDropRect,
} from "./smoked-input-core.js";
import "./smoked-input.css";

export type SmokedInputBackdrop = GlassBackdrop;

export interface SmokedInputOwnProps {
	/** Current value. Pass it (with `onValueChange`) to control the field. */
	value?: string;
	/** Initial value of an uncontrolled field. */
	defaultValue?: string;
	/** Called with the new value on every input event, and with `""` when cleared. */
	onValueChange?: (value: string) => void;
	/** Native input type. */
	type?: "text" | "email" | "url" | "tel" | "password" | "search" | "number";
	/** Shown while the field is empty. */
	placeholder?: string;
	/** Shows the clear droplet while there is something to clear. Defaults to `true`. */
	clearable?: boolean;
	/** Accessible name of the clear button. */
	clearLabel?: string;
	/**
	 * Sets `aria-invalid` and the rose rim; turning it on shakes the field once.
	 * Overridden by a surrounding FormField.
	 */
	invalid?: boolean;
	/** Blocks focus and typing; excluded from form submission. Overridden by a surrounding FormField. */
	disabled?: boolean;
	/** Blocks typing and clearing but stays focusable and is still submitted. */
	readonly?: boolean;
	/** Native `required`. Overridden by a surrounding FormField. */
	required?: boolean;
	/** Element id. Overridden by a surrounding FormField's own `controlId`. */
	id?: string;
	/** Native `name`, read on form submission. */
	name?: string;
	/** Native `autocomplete` hint (also accepted as `autoComplete`). */
	autocomplete?: string;
	/** Accessible name, for a field with no visible label next to it. */
	label?: string;
	/** Light colour of the clear droplet: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * What the glass shows through: `"none"` (flat smoke), `"page"` (the live page behind
	 * it), an `<img>` or `<canvas>` on the page, a detached image/canvas/bitmap, or a provider.
	 */
	backdrop?: SmokedInputBackdrop;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** Additional CSS classes on the glass field (not the bare `<input>`). */
	className?: string;
}

/** Own props plus every native `<input>` attribute and listener; the rest go to the `<input>`. */
export interface SmokedInputProps
	extends Omit<ComponentPropsWithoutRef<"input">, keyof SmokedInputOwnProps>, SmokedInputOwnProps {}

/** How long a keyboard-cleared droplet stays lit, ms. */
const KEY_LIGHT_MS = 160;

function radiusOf(el: Element): number {
	return parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
}

/**
 * SmokedInput - a text field on dark glass, drawn by the shared WebGL2 engine,
 * with a clear droplet that buds from the trailing edge while there is text.
 *
 * The `ref` points at the native `<input>`. Without WebGL2, on the server and
 * before the first frame, a CSS glass shows instead.
 */
export const SmokedInput = forwardRef<HTMLInputElement, SmokedInputProps>(function SmokedInput(
	{
		value: valueProp,
		defaultValue = "",
		onValueChange,
		type = "text",
		placeholder,
		clearable = true,
		clearLabel = "Clear",
		invalid = false,
		disabled = false,
		readonly = false,
		required = false,
		id,
		name,
		autocomplete,
		label,
		glow = "violet",
		backdrop = "none",
		tone = "auto",
		className = "",
		autoComplete: autoCompleteAttr,
		readOnly: readOnlyAttr,
		onChange,
		onFocus,
		onBlur,
		onInvalid,
		"aria-describedby": consumerDescribedBy,
		"aria-label": consumerAriaLabel,
		"aria-invalid": consumerAriaInvalid,
		...rest
	},
	forwardedRef
) {
	// `value = $bindable("")` becomes the usual controlled/uncontrolled split.
	const isControlled = valueProp !== undefined;
	const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
	const value = isControlled ? valueProp : uncontrolledValue;

	const field = useField();
	const effectiveId = field?.controlId ?? id;
	const effectiveDisabled = field?.disabled ?? disabled;
	const effectiveRequired = field?.required ?? required;
	const effectiveInvalid = field?.invalid ?? invalid;
	const describedBy = mergeIds(field?.describedBy, consumerDescribedBy);
	const effectiveReadonly = readonly || (readOnlyAttr ?? false);

	const canClear = clearable && !effectiveDisabled && !effectiveReadonly && value !== "";

	const hostRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const inputRef = useRef<HTMLInputElement | null>(null);
	const setInputRef = useComposedRefs<HTMLInputElement>(forwardedRef, inputRef);
	const clearRef = useRef<HTMLButtonElement>(null);

	const [view, setView] = useState<GlassView | null>(null);
	const bodyRef = useRef<GlassShape | null>(null);
	const dropRef = useRef<GlassShape | null>(null);
	const focusedRef = useRef(false);
	const pointerInsideRef = useRef(false);
	const meltTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const keyLightTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const rafRef = useRef(0);
	const [layoutTick, setLayoutTick] = useState(0);
	const [shaking, setShaking] = useState(false);

	const reducedMotion = useReducedMotion();
	const live = useLiveRef({ tone, backdrop, glow, effectiveDisabled, reducedMotion });

	/** The rim brightens while the field is hovered or focused. */
	const syncRim = useCallback((): void => {
		bodyRef.current?.hover(focusedRef.current || pointerInsideRef.current);
	}, []);

	// One view per mount: the field body. The droplet is added by the effect below.
	// The engine keeps its context across detach, so Strict Mode's attach, detach,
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
		bodyRef.current = v.addShape(null, {
			kind: "body",
			radius: radiusOf(host),
			glow: init.glow,
			swell: !init.effectiveDisabled,
			press: false,
		});
		// Registered after the engine's own hover listeners, so a pointer that
		// leaves a focused field does not dim its rim.
		const enter = () => {
			pointerInsideRef.current = true;
			syncRim();
		};
		const leave = () => {
			pointerInsideRef.current = false;
			syncRim();
		};
		host.addEventListener("pointerenter", enter);
		host.addEventListener("pointerleave", leave);
		const ro =
			typeof ResizeObserver === "undefined"
				? null
				: new ResizeObserver(() => setLayoutTick((t) => t + 1));
		ro?.observe(host);
		// The droplet sits at the trailing edge: a writing direction set or changed
		// on an ancestor flips it without resizing the field, so watch for that too.
		const mo =
			typeof MutationObserver === "undefined"
				? null
				: new MutationObserver((records) => {
						if (records.some((r) => r.target.contains(host))) setLayoutTick((t) => t + 1);
					});
		mo?.observe(host.ownerDocument.documentElement, {
			subtree: true,
			attributes: true,
			attributeFilter: ["dir"],
		});
		setView(v);
		syncRim();
		return () => {
			host.removeEventListener("pointerenter", enter);
			host.removeEventListener("pointerleave", leave);
			ro?.disconnect();
			mo?.disconnect();
			clearTimeout(meltTimerRef.current);
			setView(null);
			bodyRef.current = null;
			dropRef.current = null;
			v.detach();
		};
	}, [live, syncRim]);

	useEffect(() => {
		view?.update({ tone, backdrop, reducedMotion });
	}, [view, tone, backdrop, reducedMotion]);

	useEffect(() => {
		if (!view) return;
		// A disabled field does not answer the pointer.
		bodyRef.current?.update({ glow, swell: !effectiveDisabled });
		dropRef.current?.update({ glow });
		syncRim();
	}, [view, glow, effectiveDisabled, syncRim]);

	// The droplet buds from the trailing edge while there is something to clear
	// and melts back into it when the field empties.
	useEffect(() => {
		const host = hostRef.current;
		const button = clearRef.current;
		if (!view || !host || !button) return;
		clearTimeout(meltTimerRef.current);
		const box = { width: host.offsetWidth, height: host.offsetHeight };
		const rtl = getComputedStyle(host).direction === "rtl";
		const full = smokedInputDropRect(box, true, rtl);
		const spec = {
			kind: "lens" as const,
			rect: smokedInputDropRect(box, canClear, rtl),
			radius: full.width / 2,
			glow,
			swell: false,
			press: true,
			layoutFrequency: SMOKED_INPUT_DROP_FREQUENCY,
			layoutDamping: SMOKED_INPUT_DROP_DAMPING,
		};
		if (dropRef.current) {
			dropRef.current.update(spec);
		} else if (canClear) {
			// Added at the seed, then sent to its full size: the spring grows it.
			dropRef.current = view.addShape(button, {
				...spec,
				rect: smokedInputDropRect(box, false, rtl),
			});
			dropRef.current.update(spec);
		}
		if (!canClear && dropRef.current) {
			const d = dropRef.current;
			meltTimerRef.current = setTimeout(
				() => {
					d.remove();
					if (dropRef.current === d) dropRef.current = null;
				},
				live.current.reducedMotion ? 0 : SMOKED_INPUT_MELT_MS
			);
		}
	}, [view, canClear, glow, layoutTick, live]);

	const complain = useCallback((): void => {
		if (live.current.reducedMotion) return;
		// Restart the animation when it is already running.
		setShaking(false);
		cancelAnimationFrame(rafRef.current);
		rafRef.current = requestAnimationFrame(() => setShaking(true));
	}, [live]);

	// Turning invalid shakes the field once; not on mount.
	const wasInvalidRef = useRef(effectiveInvalid);
	useEffect(() => {
		const before = wasInvalidRef.current;
		wasInvalidRef.current = effectiveInvalid;
		if (effectiveInvalid && !before) complain();
	}, [effectiveInvalid, complain]);

	useEffect(
		() => () => {
			cancelAnimationFrame(rafRef.current);
			clearTimeout(keyLightTimerRef.current);
		},
		[]
	);

	function handleInput(event: ChangeEvent<HTMLInputElement>): void {
		if (effectiveDisabled) {
			event.currentTarget.value = value;
			return;
		}
		const next = event.currentTarget.value;
		if (!isControlled) setUncontrolledValue(next);
		onValueChange?.(next);
		onChange?.(event);
	}

	function handleFocus(event: FocusEvent<HTMLInputElement>): void {
		focusedRef.current = true;
		syncRim();
		onFocus?.(event);
	}

	function handleBlur(event: FocusEvent<HTMLInputElement>): void {
		focusedRef.current = false;
		syncRim();
		onBlur?.(event);
	}

	// A form that refuses to submit names this field: shake it.
	function handleInvalid(event: FormEvent<HTMLInputElement>): void {
		complain();
		onInvalid?.(event);
	}

	function clearValue(): void {
		if (effectiveDisabled || effectiveReadonly) return;
		if (!isControlled) setUncontrolledValue("");
		onValueChange?.("");
		// The button is about to be hidden: focus goes back to the field.
		inputRef.current?.focus();
	}

	function handleClear(event: ReactMouseEvent<HTMLButtonElement>): void {
		// Enter / Space: the keyboard twin of a pointer press lights the droplet.
		if (event.detail === 0 && dropRef.current) {
			const d = dropRef.current;
			d.press();
			clearTimeout(keyLightTimerRef.current);
			keyLightTimerRef.current = setTimeout(() => d.release(), KEY_LIGHT_MS);
		}
		clearValue();
	}

	return (
		<div
			ref={hostRef}
			className={cn(
				"fancy-smoked-input relative isolate block h-11 w-full rounded-full text-sm",
				className
			)}
			data-glass-host=""
			data-glass-tone={tone === "auto" ? undefined : tone}
			data-clearable={clearable ? "" : undefined}
			data-invalid={effectiveInvalid ? "" : undefined}
			data-disabled={effectiveDisabled ? "" : undefined}
			data-shake={shaking ? "" : undefined}
			onAnimationEnd={(e: AnimationEvent<HTMLDivElement>) => {
				if (e.target === hostRef.current) setShaking(false);
			}}
		>
			<canvas
				ref={canvasRef}
				className="fancy-smoked-input-canvas"
				aria-hidden="true"
				data-glass-canvas=""
			/>
			{/* Two invisible marks at the ends of the text area: the engine keeps its
			    contrast floor under text, and a native input has no text node to measure. */}
			<span className="fancy-smoked-input-ink" aria-hidden="true">
				<span>.</span>
				<span>.</span>
			</span>
			<input
				{...rest}
				ref={setInputRef}
				type={type}
				placeholder={placeholder}
				name={name}
				autoComplete={autocomplete ?? autoCompleteAttr}
				id={effectiveId}
				value={value}
				disabled={effectiveDisabled}
				readOnly={effectiveReadonly}
				required={effectiveRequired}
				aria-invalid={effectiveInvalid ? "true" : consumerAriaInvalid}
				aria-describedby={describedBy}
				aria-label={label ?? consumerAriaLabel}
				className="fancy-smoked-input-field"
				onChange={handleInput}
				onFocus={handleFocus}
				onBlur={handleBlur}
				onInvalid={handleInvalid}
			/>
			<span className="fancy-smoked-input-end">
				<button
					ref={clearRef}
					type="button"
					className="fancy-smoked-input-clear"
					aria-label={clearLabel}
					aria-controls={effectiveId}
					hidden={!canClear}
					onClick={handleClear}
				>
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2.25"
						strokeLinecap="round"
						aria-hidden="true"
					>
						<line x1="17" y1="7" x2="7" y2="17" />
						<line x1="7" y1="7" x2="17" y2="17" />
					</svg>
				</button>
			</span>
		</div>
	);
});

SmokedInput.displayName = "SmokedInput";
