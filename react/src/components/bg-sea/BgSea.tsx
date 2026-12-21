import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "../../utils.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	BG_SEA_DEFAULTS,
	createBgSea,
	fallbackBackground,
	resolvePalette,
	type BgSeaEngine,
	type BgSeaLiveOptions,
	type BgSeaPalette,
	type BgSeaPreset,
	type BgSeaQuality,
} from "./bg-sea-core.js";

export interface BgSeaProps {
	/** Named palette: `dusk` (crimson and orange), `moon` (silver blue) or `noon` (bright cyan). */
	preset?: BgSeaPreset;
	/** Override any of the preset's colours (`trough`, `face`, `accent`, `glint`), `#rgb` or `#rrggbb`. */
	colors?: Partial<BgSeaPalette>;
	/** Time multiplier. `0` holds the sea still. */
	speed?: number;
	/** `0` is calm and glassy, `1` the default, `2` rough. */
	choppiness?: number;
	/** Glint amount, `0` (none) to `3`. */
	glint?: number;
	/** Tilt of the horizon in degrees, `-8` to `8`. */
	tilt?: number;
	/** Internal resolution of the sea: `high` (full), `medium` (0.75) or `low` (0.5). */
	quality?: BgSeaQuality;
	/** Hold the sea still without tearing it down. */
	paused?: boolean;
	/** Same seed, same sea. */
	seed?: number;
	/** Freeze the sea at this many seconds, for stills and captures. */
	time?: number;
	/** Additional CSS classes for the root. */
	className?: string;
	/** Content rendered above the sea. */
	children?: ReactNode;
}

export function BgSea({
	preset = BG_SEA_DEFAULTS.preset,
	colors,
	speed = BG_SEA_DEFAULTS.speed,
	choppiness = BG_SEA_DEFAULTS.choppiness,
	glint = BG_SEA_DEFAULTS.glint,
	tilt = BG_SEA_DEFAULTS.tilt,
	quality = BG_SEA_DEFAULTS.quality,
	paused = false,
	seed = BG_SEA_DEFAULTS.seed,
	time,
	className,
	children,
}: BgSeaProps) {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const [ready, setReady] = useState(false);
	const engineRef = useRef<BgSeaEngine | null>(null);

	const reduced = useReducedMotion();

	// Every prop is live: the engine is created once per mount from the latest
	// values (read through this ref) and later changes go through `setOptions`.
	const latest = useRef<BgSeaLiveOptions>({});
	latest.current = {
		preset,
		colors,
		speed,
		choppiness,
		glint,
		tilt,
		quality,
		paused,
		seed,
		time,
		reducedMotion: reduced,
	};

	const colorKey = JSON.stringify(colors ?? null);
	const fallback = useMemo(
		() => fallbackBackground(resolvePalette(preset, colors)),
		// eslint-disable-next-line react-hooks/exhaustive-deps -- `colors` is compared by value through `colorKey`.
		[preset, colorKey]
	);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		// The context is not released on teardown: Strict Mode runs this effect
		// twice on the same canvas, and a context already lost cannot be reacquired.
		// The canvas is discarded on unmount, which frees the context.
		const instance = createBgSea({ canvas }, { ...latest.current, releaseContext: false });
		if (!instance) return;
		engineRef.current = instance;
		setReady(true);
		return () => {
			engineRef.current = null;
			setReady(false);
			instance.destroy();
		};
	}, []);

	useEffect(() => {
		engineRef.current?.setOptions(latest.current);
		// eslint-disable-next-line react-hooks/exhaustive-deps -- `colors` is compared by value through `colorKey`.
	}, [preset, colorKey, speed, choppiness, glint, tilt, quality, paused, seed, time, reduced]);

	return (
		<div
			className={cn("fancy-bg-sea absolute inset-0 overflow-hidden bg-black", className)}
			data-ready={ready ? "" : undefined}
		>
			{/* Shown on the server, before the first frame, and when WebGL2 is unavailable. */}
			{!ready && (
				<div
					className="fancy-bg-sea-fallback pointer-events-none absolute inset-0"
					style={{ background: fallback }}
					aria-hidden="true"
				/>
			)}
			<canvas
				ref={canvasRef}
				className="pointer-events-none absolute inset-0 block h-full w-full"
				aria-hidden="true"
			/>
			{children != null && <div className="relative h-full w-full">{children}</div>}
		</div>
	);
}
