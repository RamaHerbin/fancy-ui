import { useEffect, useRef, useState } from "react";
import { cn } from "../../utils.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	createSnowfall,
	fallbackBackground,
	SNOWFALL_DEFAULTS,
	type SnowfallBlend,
	type SnowfallEngine,
} from "./snowfall-core.js";

/**
 * Snowfall - falling flakes spread in depth, drawn by WebGL in one draw call.
 *
 * Far flakes are small and sharp; near ones are large, soft discs. The engine
 * lives in `snowfall-core.ts`, shared with the Svelte and Vue packages; this
 * file only owns the canvas and forwards the props. It fills its parent, which
 * needs `position: relative`.
 */
export interface SnowfallProps {
	/** Flakes per 100 000 CSS px² of the area. The total is capped at 1600. */
	density?: number;
	/** Time multiplier for every motion. 0 holds the flakes in place. */
	speed?: number;
	/** Horizontal drift, -1 (to the left) to 1 (to the right). */
	wind?: number;
	/** 0 puts every flake at the same distance; 1 spreads them from far and sharp to near and soft. */
	depth?: number;
	/** Multiplier on every flake's size. */
	size?: number;
	/** Flake colour, `#rgb` or `#rrggbb`. */
	color?: string;
	/** Soft halo around the sharp flakes, 0 to 1. */
	glow?: number;
	/** `glow` lightens the page, `normal` paints over it, `auto` picks from the brightness of `color`. */
	blend?: SnowfallBlend;
	/** Same seed, same flakes. */
	seed?: number;
	/** Hold the snow still without tearing it down. */
	paused?: boolean;
	/** Additional CSS classes */
	className?: string;
}

export function Snowfall({
	density = SNOWFALL_DEFAULTS.density,
	speed = SNOWFALL_DEFAULTS.speed,
	wind = SNOWFALL_DEFAULTS.wind,
	depth = SNOWFALL_DEFAULTS.depth,
	size = SNOWFALL_DEFAULTS.size,
	color = SNOWFALL_DEFAULTS.color,
	glow = SNOWFALL_DEFAULTS.glow,
	blend = SNOWFALL_DEFAULTS.blend,
	seed = SNOWFALL_DEFAULTS.seed,
	paused = false,
	className = "",
}: SnowfallProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const engineRef = useRef<SnowfallEngine | null>(null);
	// State as well as a ref: the fallback leaves the tree once the engine runs.
	const [ready, setReady] = useState(false);
	const reducedMotion = useReducedMotion();

	const live = {
		density,
		speed,
		wind,
		depth,
		size,
		color,
		glow,
		blend,
		seed,
		paused,
		reducedMotion,
	};
	// Mount-time values are read through a ref, so no prop can rebuild the engine.
	const initRef = useLiveRef(live);

	// One engine per mount. `releaseContext: false`: Strict Mode and Fast Refresh
	// run this effect twice on the same <canvas>, and a lost context stays lost.
	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const instance = createSnowfall({ canvas }, { ...initRef.current, releaseContext: false });
		if (!instance) return;
		engineRef.current = instance;
		setReady(true);
		return () => {
			engineRef.current = null;
			setReady(false);
			instance.destroy();
		};
	}, [initRef]);

	useEffect(() => {
		engineRef.current?.setOptions({
			density,
			speed,
			wind,
			depth,
			size,
			color,
			glow,
			blend,
			seed,
			paused,
			reducedMotion,
		});
	}, [density, speed, wind, depth, size, color, glow, blend, seed, paused, reducedMotion]);

	return (
		<div
			className={cn(
				"fancy-snowfall pointer-events-none absolute inset-0 overflow-hidden",
				className
			)}
			aria-hidden="true"
			data-ready={ready ? "" : undefined}
		>
			{/* Shown on the server, before the first frame, and when WebGL is unavailable. */}
			{ready ? null : (
				<div
					className="fancy-snowfall-fallback absolute inset-0 opacity-60"
					style={{ backgroundImage: fallbackBackground(color) }}
				/>
			)}
			<canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
		</div>
	);
}
