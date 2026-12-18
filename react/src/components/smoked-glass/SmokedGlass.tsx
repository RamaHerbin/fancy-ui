import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import { cn } from "../../utils.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	attachGlass,
	GLASS_DEFAULT_FROST,
	GLASS_DEFAULT_SMOKE,
	type GlassBackdrop,
	type GlassRefresh,
	type GlassShape,
	type GlassTone,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import "./smoked-glass.css";

export type SmokedGlassBackdrop = GlassBackdrop;
export type SmokedGlassRefresh = GlassRefresh;
export type SmokedGlassTone = GlassTone;

/** What `handleRef` receives: the method that repaints the backdrop on demand. */
export interface SmokedGlassHandle {
	/** Re-read the layout and repaint the backdrop, capturing the page again first if it changed. */
	refreshBackdrop(): void;
}

export interface SmokedGlassProps extends Omit<HTMLAttributes<HTMLDivElement>, "className"> {
	/**
	 * Smoke over what is behind the glass, 0..1 (by day, the frost). Text keeps 4.5:1 whatever
	 * you set.
	 */
	smoke?: number;
	/** How much the backdrop is frosted (blurred), 0..1. */
	frost?: number;
	/** Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * What the glass shows through: `"none"` (flat smoke), `"page"` (the live page behind it),
	 * an `<img>` or `<canvas>` element on the page (sampled where it sits), a detached
	 * image/canvas/bitmap (covers the glass), or a provider object `{ paint, subscribe? }` that
	 * paints the backdrop itself.
	 */
	backdrop?: SmokedGlassBackdrop;
	/**
	 * With `backdrop="page"`: repaint once the page settles (`"settle"`), follow it live at most
	 * 8 times a second (`"live"`), or only when you call `refreshBackdrop()` (`"manual"`).
	 */
	refresh?: SmokedGlassRefresh;
	/**
	 * `"night"`: smoked dark glass, ivory text. `"day"`: pale frosted glass, dark text. `"auto"`:
	 * picked from what is behind the glass (the backdrop, or the page colour), again when the
	 * theme changes. The resolved tone is on the root as `data-glass-tone`.
	 */
	tone?: SmokedGlassTone;
	/**
	 * Receives `{ refreshBackdrop() }`, the counterpart of the Svelte component's exposed method.
	 * `ref` stays the root element.
	 */
	handleRef?: Ref<SmokedGlassHandle>;
	/**
	 * Swell on hover and light up on press. Space / Enter light it only while the root itself
	 * has focus: give it a `role` and `tabindex` when it acts as a control.
	 */
	interactive?: boolean;
	/** Additional CSS classes. Set the corner radius here (`rounded-*`). */
	className?: string;
	/** The content of the surface. */
	children?: ReactNode;
}

/**
 * SmokedGlass - a dark glass surface drawn by a shared WebGL2 engine.
 *
 * The engine (`internals/glass`) is shared with the Svelte package; this file
 * only owns the elements and forwards the props. Without WebGL2, on the
 * server and before the first frame, a CSS glass shows instead.
 */
export const SmokedGlass = forwardRef<HTMLDivElement, SmokedGlassProps>(function SmokedGlass(
	{
		smoke = GLASS_DEFAULT_SMOKE,
		frost = GLASS_DEFAULT_FROST,
		glow = "violet",
		backdrop = "none",
		refresh = "settle",
		tone = "auto",
		interactive = false,
		className = "",
		children,
		handleRef,
		...rest
	},
	forwardedRef
) {
	const hostRef = useRef<HTMLDivElement | null>(null);
	const setRef = useComposedRefs<HTMLDivElement>(forwardedRef, hostRef);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const innerRef = useRef<HTMLDivElement>(null);
	const [view, setView] = useState<GlassView | null>(null);
	const [shape, setShape] = useState<GlassShape | null>(null);
	const viewRef = useRef<GlassView | null>(null);
	viewRef.current = view;
	const reducedMotion = useReducedMotion();

	// The method gets its own ref, so `ref` stays a plain root element (a prop already
	// uses the name `refresh`).
	useImperativeHandle(handleRef, () => ({ refreshBackdrop: () => viewRef.current?.refresh() }), []);

	// Mount-time values are read through a ref, so no prop can rebuild the engine.
	const initRef = useLiveRef({
		backdrop,
		refresh,
		smoke,
		frost,
		tone,
		glow,
		interactive,
		reducedMotion,
	});

	// One view per mount. The engine keeps its context across detach, so Strict
	// Mode's attach, detach, attach ends with exactly one live view.
	useEffect(() => {
		const host = hostRef.current;
		const canvas = canvasRef.current;
		const inner = innerRef.current;
		if (!host || !canvas || !inner) return;
		const init = initRef.current;
		const v = attachGlass({
			host,
			canvas,
			inner,
			backdrop: init.backdrop,
			refresh: init.refresh,
			smoke: init.smoke,
			frost: init.frost,
			tone: init.tone,
			reducedMotion: init.reducedMotion,
		});
		if (!v) return;
		// The corner radius comes from the consumer's class, read once.
		const radius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0;
		const s = v.addShape(host, {
			radius,
			glow: init.glow,
			swell: init.interactive,
			press: init.interactive,
		});
		setView(v);
		setShape(s);
		return () => {
			setView(null);
			setShape(null);
			v.detach();
		};
	}, [initRef]);

	useEffect(() => {
		view?.update({ backdrop, refresh, smoke, frost, tone, reducedMotion });
	}, [view, backdrop, refresh, smoke, frost, tone, reducedMotion]);

	useEffect(() => {
		shape?.update({ glow, swell: interactive, press: interactive });
	}, [shape, glow, interactive]);

	return (
		<div
			ref={setRef}
			{...rest}
			className={cn("fancy-smoked-glass relative isolate rounded-[20px]", className)}
			data-glass-host=""
			data-glass-tone={tone === "auto" ? undefined : tone}
		>
			<canvas
				ref={canvasRef}
				className="fancy-smoked-glass-canvas"
				aria-hidden="true"
				data-glass-canvas=""
			/>
			<div ref={innerRef} className="fancy-smoked-glass-inner relative h-full rounded-[inherit]">
				{children}
			</div>
		</div>
	);
});

SmokedGlass.displayName = "SmokedGlass";
