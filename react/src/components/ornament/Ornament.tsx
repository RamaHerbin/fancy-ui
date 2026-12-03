import { useEffect, useRef, useState } from "react";
import { cn } from "../../utils.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	createOrnament,
	fallbackSphere,
	ornamentGeometry,
	ORNAMENT_DEFAULTS,
	type OrnamentBand,
	type OrnamentEngine,
	type OrnamentFinish,
} from "./ornament-core.js";

/**
 * Ornament - a glass bauble hanging from a thread, drawn by one WebGL
 * fragment shader and swung by a small damped pendulum.
 *
 * The rendering and the physics live in `ornament-core.ts`, shared with the
 * Svelte and Vue packages; this file only owns the box, the canvas and the
 * props.
 */
export interface OrnamentProps {
	/** Colour of the glass, `#rgb` or `#rrggbb`. */
	color?: string;
	/** Surface: clear glass, soft velvet or fine glitter. */
	finish?: OrnamentFinish;
	/** Metallic band around the equator. */
	band?: OrnamentBand;
	/** Diameter of the sphere in CSS pixels. The box is twice as wide. */
	size?: number;
	/** Length of the thread above the cap, in CSS pixels. */
	threadLength?: number;
	/** Idle sway, 0..1. 0 hangs perfectly still at rest. */
	swing?: number;
	/** Hover nudges, drag and arrow keys move it. Off: decorative and hidden from assistive tech. */
	interactive?: boolean;
	/** Strength of the soft halo behind the sphere, 0..1. */
	glow?: number;
	/** Seed for the glitter, the resting turn and the sway phase. Read once, on mount. */
	seed?: number;
	/** Accessible name while interactive. */
	label?: string;
	/** Additional CSS classes */
	className?: string;
}

export function Ornament({
	color = ORNAMENT_DEFAULTS.color,
	finish = ORNAMENT_DEFAULTS.finish,
	band = ORNAMENT_DEFAULTS.band,
	size = ORNAMENT_DEFAULTS.size,
	threadLength = ORNAMENT_DEFAULTS.threadLength,
	swing = ORNAMENT_DEFAULTS.swing,
	interactive = true,
	glow = ORNAMENT_DEFAULTS.glow,
	seed = ORNAMENT_DEFAULTS.seed,
	label = "Swing the ornament",
	className = "",
}: OrnamentProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const engineRef = useRef<OrnamentEngine | null>(null);
	// State as well as a ref: the fallback leaves the tree once the engine runs.
	const [ready, setReady] = useState(false);
	const reducedMotion = useReducedMotion();
	const box = ornamentGeometry(size, threadLength);
	// Reduced motion leaves nothing to move, so there is nothing to focus either.
	const active = interactive && !reducedMotion;

	const live = {
		color,
		finish,
		band,
		size,
		threadLength,
		swing,
		interactive,
		glow,
		reducedMotion,
	};
	// Mount-time values are read through a ref, so no prop can rebuild the engine.
	const initRef = useLiveRef({ ...live, seed });

	// One engine per mount. `releaseContext: false`: Strict Mode and Fast Refresh
	// run this effect twice on the same <canvas>, and a lost context stays lost.
	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const instance = createOrnament(
			{ canvas, root: rootRef.current },
			{ ...initRef.current, releaseContext: false }
		);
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
			color,
			finish,
			band,
			size,
			threadLength,
			swing,
			interactive,
			glow,
			reducedMotion,
		});
	}, [color, finish, band, size, threadLength, swing, interactive, glow, reducedMotion]);

	return (
		<div
			ref={rootRef}
			className={cn(
				"fancy-ornament focus-visible:ring-ring relative inline-block shrink-0 rounded-lg outline-none focus-visible:ring-2",
				className
			)}
			style={{ width: `${box.width}px`, height: `${box.height}px` }}
			role={active ? "button" : undefined}
			aria-label={active ? label : undefined}
			aria-hidden={active ? undefined : true}
			tabIndex={active ? 0 : undefined}
			data-ready={ready ? "" : undefined}
		>
			{/* Shown on the server, before the first frame, and when WebGL is unavailable. */}
			{ready ? null : (
				<div className="fancy-ornament-fallback pointer-events-none absolute inset-0">
					<div
						className="absolute top-0 left-1/2 w-px -translate-x-1/2 bg-neutral-400/80"
						style={{ height: `${box.capTop}px` }}
					/>
					<div
						className="absolute left-1/2 -translate-x-1/2 rounded-full"
						style={{
							top: `${box.arm - box.radius}px`,
							width: `${box.radius * 2}px`,
							height: `${box.radius * 2}px`,
							background: fallbackSphere(color),
						}}
					/>
					<div
						className="absolute left-1/2 -translate-x-1/2 rounded-[2px] bg-gradient-to-r from-amber-700 via-amber-200 to-amber-700"
						style={{
							top: `${box.capTop}px`,
							width: `${box.capWidth}px`,
							height: `${box.capHeight}px`,
						}}
					/>
				</div>
			)}
			<canvas
				ref={canvasRef}
				aria-hidden="true"
				className="absolute inset-0 block h-full w-full"
				style={active ? { touchAction: "pan-y", cursor: "grab" } : undefined}
			/>
		</div>
	);
}
