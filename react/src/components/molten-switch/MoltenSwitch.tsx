import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import type {
	ComponentPropsWithoutRef,
	CSSProperties,
	KeyboardEvent,
	MouseEvent as ReactMouseEvent,
	PointerEvent,
	ReactNode,
} from "react";
import { cn } from "../../utils.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useElementRef } from "../../internals/dom/use-element-ref.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	attachMolten,
	MOLTEN_HUE_DARK,
	MOLTEN_HUE_LIGHT,
	type MoltenView,
} from "../../internals/molten/molten-engine.js";
import {
	buildSwitchScene,
	normaliseSwitchSize,
	resolveSwitchHue,
	resolveSwitchTheme,
	switchCheckedAt,
	switchDragFraction,
	switchIsDrag,
	switchKeyToggles,
	switchMetrics,
	switchThumbFraction,
	switchThumbX,
	themeFromBackground,
	type MoltenSwitchSize,
	type MoltenSwitchTheme,
} from "./molten-switch-core.js";
import "./molten-switch.css";

export type { MoltenSwitchSize, MoltenSwitchTheme };

interface OwnProps {
	/**
	 * Whether the switch is on. Controlled when supplied: pair it with
	 * `onCheckedChange`, the React counterpart of the Svelte source's
	 * `bind:checked`.
	 */
	checked?: boolean;
	/** Initial on/off state when uncontrolled (no `checked` prop given). */
	defaultChecked?: boolean;
	/** Called with the new value whenever the switch is toggled by the user or a form reset. */
	onCheckedChange?: (checked: boolean) => void;
	/** Track size. */
	size?: MoltenSwitchSize;
	/** Liquid hue in degrees. Unset: a magenta on dark pages, a gold on light ones. */
	hue?: number;
	/** Hue while on, in degrees. Unset: the same as `hue`. */
	hueChecked?: number;
	/**
	 * The page the switch sits on: `"dark"`, `"light"`, or `"auto"`, read from the first
	 * opaque background behind it and again when the page theme changes.
	 */
	theme?: MoltenSwitchTheme;
	/** A toggle sheds small droplets that fall back into the track. */
	droplets?: boolean;
	/** A faint blurred reflection under the switch. It overflows the layout box downward. */
	reflection?: boolean;
	/** Blocks interaction and, like a disabled checkbox, leaves the value out of form submission. */
	disabled?: boolean;
	/** Name of the hidden input submitted with a form while the switch is on. */
	name?: string;
	/** Value submitted while on. Default `"on"`. */
	value?: string;
	/** Accessible name, rendered as `aria-label`. Skip it when `children` supplies a visible label. */
	label?: string;
	/** Visible label text, rendered beside the track; clicking it toggles the switch. */
	children?: ReactNode;
	/** Icon riding on the thumb while off. Decorative. */
	iconOff?: ReactNode;
	/** Icon riding on the thumb while on. Decorative. */
	iconOn?: ReactNode;
	/** Additional CSS classes, merged onto the wrapping `<label>`. */
	className?: string;
}

export interface MoltenSwitchProps
	extends
		Omit<
			ComponentPropsWithoutRef<"button">,
			keyof OwnProps | "type" | "role" | "aria-checked" | "defaultValue"
		>,
		OwnProps {}

/** The first opaque background behind `el`, as a theme; the colour scheme when none is opaque. */
function readTheme(el: Element): "dark" | "light" | null {
	const win = el.ownerDocument.defaultView;
	if (!win) return null;
	for (let n: Element | null = el.parentElement; n; n = n.parentElement) {
		const t = themeFromBackground(win.getComputedStyle(n).backgroundColor);
		if (t) return t;
	}
	const scheme = win.getComputedStyle(el).colorScheme ?? "";
	if (/\bdark\b/.test(scheme) && !/\blight\b/.test(scheme)) return "dark";
	if (/\blight\b/.test(scheme) && !/\bdark\b/.test(scheme)) return "light";
	if (typeof win.matchMedia === "function") {
		return win.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
	}
	return null;
}

interface DragState {
	id: number;
	x: number;
	start: number;
	moved: boolean;
	at: number;
}

/**
 * MoltenSwitch - a liquid-chrome track with a pearly thumb, drawn by the shared
 * Molten WebGL2 engine over a native `<button role="switch">`. Toggling drags
 * the thumb through the liquid. Without WebGL2, on the server and before the
 * first frame, a CSS track and thumb show instead. The element reference
 * arrives through the ref channel and points at the native `<button>`.
 */
export const MoltenSwitch = forwardRef<HTMLButtonElement, MoltenSwitchProps>(function MoltenSwitch(
	{
		checked: checkedProp,
		defaultChecked = false,
		onCheckedChange,
		size = "md",
		hue,
		hueChecked,
		theme = "auto",
		droplets = true,
		reflection = false,
		disabled = false,
		name,
		value,
		label,
		children,
		iconOff,
		iconOn,
		className,
		style,
		"aria-label": ariaLabel,
		onClick,
		onKeyDown,
		onPointerDown,
		onPointerMove,
		onPointerUp,
		onPointerCancel,
		...rest
	},
	forwardedRef
) {
	const isControlled = checkedProp !== undefined;
	const [uncontrolledChecked, setUncontrolledChecked] = useState(defaultChecked);
	const checked = isControlled ? checkedProp : uncontrolledChecked;

	const sizeKey = normaliseSwitchSize(size);
	const metrics = switchMetrics(sizeKey);

	const [host, hostRef] = useElementRef<HTMLButtonElement>();
	const setRef = useComposedRefs<HTMLButtonElement>(forwardedRef, hostRef);
	const [canvas, canvasRef] = useElementRef<HTMLCanvasElement>();
	const [inner, innerRef] = useElementRef<HTMLSpanElement>();
	const [view, setView] = useState<MoltenView | null>(null);
	const reducedMotion = useReducedMotion();

	/** Writing direction and page theme, read from the DOM after mount. */
	const [rtl, setRtl] = useState(false);
	const [detected, setDetected] = useState<"dark" | "light" | null>(null);
	/** Bumped when a drag ends, so the scene is sent again whatever the parent decided. */
	const [settled, setSettled] = useState(0);

	const resolvedTheme = resolveSwitchTheme(theme, detected);
	/** The hue the CSS fallback paints: the engine's own default when none is given. */
	const cssHue =
		resolveSwitchHue(hue, hueChecked, checked) ??
		(resolvedTheme === "light" ? MOLTEN_HUE_LIGHT : MOLTEN_HUE_DARK);
	const restX = switchThumbX(switchThumbFraction(checked, rtl), metrics);

	const scene = useMemo(
		() =>
			buildSwitchScene({
				checked,
				rtl,
				hue,
				hueChecked,
				droplets,
				reflection,
				theme: resolvedTheme,
				reducedMotion,
			}),
		[checked, rtl, hue, hueChecked, droplets, reflection, resolvedTheme, reducedMotion]
	);
	const sceneRef = useLiveRef(scene);

	/** The state a form reset returns to: the one the switch was created with. */
	const [initialChecked] = useState(checked);
	const live = useLiveRef({ checked, isControlled, onCheckedChange });

	const dragRef = useRef<DragState | null>(null);
	/** Set when a drag ended, so the click that follows the pointerup does not toggle again. */
	const swallowClick = useRef(false);
	const swallowTimer = useRef(0);

	// Direction and theme: read at mount, again when an ancestor's class, theme
	// attribute, style or dir changes. Runs whether or not the engine starts, so
	// the CSS fallback also follows the page.
	useEffect(() => {
		if (!host) return;
		const read = () => {
			setRtl(getComputedStyle(host).direction === "rtl");
			setDetected(readTheme(host));
		};
		read();
		if (typeof MutationObserver === "undefined") return;
		const mo = new MutationObserver((records) => {
			// The host rewrites its own `style` and `data-theme`; those are not the page changing.
			const page = records.some(
				(r) =>
					r.target instanceof Element &&
					r.target.contains(host) &&
					!(r.target === host && (r.attributeName === "style" || r.attributeName === "data-theme"))
			);
			if (page) read();
		});
		mo.observe(host.ownerDocument.documentElement, {
			attributes: true,
			attributeFilter: ["class", "style", "dir", "data-theme"],
			subtree: true,
		});
		return () => mo.disconnect();
	}, [host]);

	// One view per mount. Only the element refs are tracked; the first scene is
	// passed in so the thumb is already in place on the first frame. Strict Mode's
	// attach, detach, attach ends with exactly one live view.
	useEffect(() => {
		if (!host || !canvas || !inner) return;
		const v = attachMolten({ host, canvas, inner, scene: sceneRef.current });
		if (!v) return;
		setView(v);
		return () => {
			setView(null);
			dragRef.current = null;
			v.detach();
		};
	}, [host, canvas, inner, sceneRef]);

	// Every prop change reaches the engine as one diffed scene.
	useEffect(() => {
		view?.setScene(scene);
	}, [view, scene, settled]);

	function setChecked(next: boolean): void {
		const current = live.current;
		if (next === current.checked) return;
		if (!current.isControlled) setUncontrolledChecked(next);
		current.onCheckedChange?.(next);
	}

	useEffect(() => {
		const form = host?.form;
		if (!form) return;
		let timer = 0;
		const onReset = () => {
			clearTimeout(timer);
			timer = window.setTimeout(() => setChecked(initialChecked), 0);
		};
		form.addEventListener("reset", onReset);
		return () => {
			clearTimeout(timer);
			form.removeEventListener("reset", onReset);
		};
	}, [host, initialChecked]);

	useEffect(() => () => clearTimeout(swallowTimer.current), []);

	// ---- pointer drag -------------------------------------------------------------
	// A press that travels along the track drags the thumb through the liquid;
	// letting go lands it on the nearer end. A press that stays put is a click.

	function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
		onPointerDown?.(event);
		swallowClick.current = false;
		if (disabled || event.button !== 0 || !event.isPrimary) return;
		const start = switchThumbFraction(checked, rtl);
		dragRef.current = { id: event.pointerId, x: event.clientX, start, moved: false, at: start };
		try {
			event.currentTarget.setPointerCapture?.(event.pointerId);
		} catch {
			// A synthetic event has no active pointer to capture.
		}
	}

	function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
		onPointerMove?.(event);
		const d = dragRef.current;
		if (!d || d.id !== event.pointerId) return;
		const dx = event.clientX - d.x;
		if (!d.moved) {
			if (!switchIsDrag(dx)) return;
			d.moved = true;
			// The thumb follows the finger: no droplets for every step of the way.
			view?.setScene({ droplets: false });
		}
		d.at = switchDragFraction(d.start, dx, metrics);
		view?.setScene({ thumb: d.at });
	}

	function endDrag(commit: boolean): void {
		const d = dragRef.current;
		dragRef.current = null;
		if (!d?.moved) return;
		swallowClick.current = true;
		clearTimeout(swallowTimer.current);
		swallowTimer.current = window.setTimeout(() => {
			swallowClick.current = false;
		}, 0);
		const next = commit ? switchCheckedAt(d.at, rtl, checked) : checked;
		if (next !== checked) {
			// The scene effect sends the end position with droplets back on: one shed.
			setChecked(next);
			// A parent that refuses the change leaves the scene as it was: send it again.
			setSettled((n) => n + 1);
		} else {
			// Back where it started: settle without shedding, then restore droplets.
			view?.setScene({ thumb: switchThumbFraction(checked, rtl) });
			view?.setScene({ droplets });
		}
	}

	function handlePointerUp(event: PointerEvent<HTMLButtonElement>) {
		onPointerUp?.(event);
		if (dragRef.current?.id === event.pointerId) endDrag(true);
	}

	function handlePointerCancel(event: PointerEvent<HTMLButtonElement>) {
		onPointerCancel?.(event);
		if (dragRef.current?.id === event.pointerId) endDrag(false);
	}

	// ---- click and keys -----------------------------------------------------------

	function handleClick(event: ReactMouseEvent<HTMLButtonElement>) {
		onClick?.(event);
		if (swallowClick.current) {
			swallowClick.current = false;
			return;
		}
		if (disabled || event.defaultPrevented) return;
		setChecked(!checked);
	}

	// Space and Enter toggle on keydown; the native click they would also
	// trigger is prevented so a key never toggles twice.
	function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
		onKeyDown?.(event);
		if (event.defaultPrevented) return;
		if (event.key === " " || event.key === "Enter") event.preventDefault();
		if (disabled || !switchKeyToggles(event.key, event.repeat)) return;
		setChecked(!checked);
	}

	const wrapperClasses = cn(
		"fancy-molten-switch-wrap inline-flex items-center gap-3 text-sm",
		disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
		className
	);

	return (
		<label className={wrapperClasses} data-size={sizeKey} data-disabled={disabled ? "" : undefined}>
			<button
				{...rest}
				ref={setRef}
				type="button"
				role="switch"
				className="fancy-molten-switch"
				aria-checked={checked}
				aria-label={label ?? ariaLabel}
				disabled={disabled}
				data-size={sizeKey}
				data-state={checked ? "checked" : "unchecked"}
				data-theme={resolvedTheme}
				style={{ ...style, "--molten-switch-hue": cssHue } as CSSProperties}
				onClick={handleClick}
				onKeyDown={handleKeyDown}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onPointerCancel={handlePointerCancel}
			>
				<canvas ref={canvasRef} className="fancy-molten-switch-canvas" aria-hidden="true" />
				<span
					ref={innerRef}
					className="fancy-molten-switch-inner"
					aria-hidden="true"
					style={{ "--molten-switch-rest-x": `${restX}px` } as CSSProperties}
				>
					<span className="fancy-molten-switch-thumb">
						{iconOff ? (
							<span className="fancy-molten-switch-icon" data-icon="off">
								{iconOff}
							</span>
						) : null}
						{iconOn ? (
							<span className="fancy-molten-switch-icon" data-icon="on">
								{iconOn}
							</span>
						) : null}
					</span>
				</span>
			</button>
			{children ? <span className="fancy-molten-switch-label">{children}</span> : null}
			{name && checked && !disabled ? (
				<input type="hidden" name={name} value={value ?? "on"} form={rest.form} />
			) : null}
		</label>
	);
});

MoltenSwitch.displayName = "MoltenSwitch";
