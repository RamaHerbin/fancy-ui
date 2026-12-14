import { forwardRef, useEffect, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { cn } from "../../utils.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useMediaQuery, useReducedMotion } from "../../internals/motion/media-query.js";
import {
	attachGlass,
	type GlassShape,
	type GlassTone,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import { BADGE_DRIFT, BADGE_SHADOW, badgeBand, badgeHue } from "./smoked-badge-core.js";
import "./smoked-badge.css";

export type SmokedBadgeSize = "sm" | "md";

export interface SmokedBadgeProps extends Omit<HTMLAttributes<HTMLSpanElement>, "className"> {
	/** Colour of the band of light: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** Compact (`sm`, 20 px) or regular (`md`, 24 px). */
	size?: SmokedBadgeSize;
	/** Let the band drift through the glass. `false` holds it still, off centre. */
	flow?: boolean;
	/** Drift speed multiplier. `1` is one glide across and back in about 9 s. */
	speed?: number;
	/** Additional CSS classes. */
	className?: string;
	/** The label: one or two words. */
	children?: ReactNode;
}

const SIZES: Record<SmokedBadgeSize, string> = {
	sm: "h-5 px-2 text-[11px]",
	md: "h-6 px-2.5 text-xs",
};

/**
 * SmokedBadge - a small dark glass label with a band of light drifting through it,
 * drawn by the shared WebGL2 engine. Without WebGL2, on the server and before the
 * first frame, a CSS glass with a CSS band shows instead.
 */
export const SmokedBadge = forwardRef<HTMLSpanElement, SmokedBadgeProps>(function SmokedBadge(
	{
		glow = "violet",
		tone = "auto",
		size = "md",
		flow = true,
		speed = 1,
		className = "",
		children,
		...rest
	},
	forwardedRef
) {
	const hostRef = useRef<HTMLSpanElement | null>(null);
	const setRef = useComposedRefs<HTMLSpanElement>(forwardedRef, hostRef);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const innerRef = useRef<HTMLSpanElement>(null);
	const [view, setView] = useState<GlassView | null>(null);
	const [shape, setShape] = useState<GlassShape | null>(null);
	const reducedMotion = useReducedMotion();
	// Forced colours hide the canvas: a still band, so the loop can sleep.
	const forcedColors = useMediaQuery("(forced-colors: active)");

	const band = badgeBand(flow && !forcedColors, speed);
	const hue = badgeHue(glow);
	// The CSS fallback band glides at the same pace as the glass one.
	const period = `${(1 / (band.drift || BADGE_DRIFT) / 2).toFixed(2)}s`;

	// Mount-time values are read through a ref, so no prop can rebuild the engine.
	const initRef = useLiveRef({ glow, tone, band, reducedMotion });

	// One view, one still body shape on the badge: no swell, no press, only the band.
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
			backdrop: "none",
			tone: init.tone,
			shadow: BADGE_SHADOW,
			reducedMotion: init.reducedMotion,
		});
		if (!v) return;
		const radius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0;
		const s = v.addShape(host, {
			kind: "body",
			radius,
			glow: init.glow,
			swell: false,
			pull: false,
			press: false,
			...init.band,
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
		view?.update({ tone, reducedMotion });
	}, [view, tone, reducedMotion]);

	const { band: bandLevel, drift } = band;
	useEffect(() => {
		shape?.update({ glow, band: bandLevel, drift });
	}, [shape, glow, bandLevel, drift]);

	const bandStyle = {
		"--fancy-smoked-badge-hue": hue,
		"--fancy-smoked-badge-period": period,
	} as CSSProperties;

	return (
		<span
			ref={setRef}
			{...rest}
			className={cn(
				"fancy-smoked-badge relative isolate inline-flex items-center rounded-full font-medium tracking-tight whitespace-nowrap",
				SIZES[size],
				className
			)}
			data-glass-host=""
			data-glass-tone={tone === "auto" ? undefined : tone}
			data-size={size}
			data-flow={drift > 0 ? "" : undefined}
		>
			<canvas
				ref={canvasRef}
				className="fancy-smoked-badge-canvas"
				aria-hidden="true"
				data-glass-canvas=""
			/>
			<span className="fancy-smoked-badge-band" aria-hidden="true" style={bandStyle} />
			<span ref={innerRef} className="fancy-smoked-badge-inner">
				{children}
			</span>
		</span>
	);
});

SmokedBadge.displayName = "SmokedBadge";
