import { useEffect, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { cn } from "../../utils.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	blurLayerDeclarations,
	createFrostGlass,
	fallbackBackground,
	FROST_GLASS_DEFAULTS,
	type FrostGlassEngine,
} from "./frost-glass-core.js";

/**
 * FrostGlass - a pane whose edges ice over with feathery frost crystals.
 *
 * The crystals grow in from the edges on mount, the pointer melts a trail
 * through them, and the trail freezes over again. The simulation lives in
 * `frost-glass-core.ts`, shared with the Svelte and Vue packages; this file
 * only owns the elements and forwards the props.
 */
export interface FrostGlassProps extends Omit<HTMLAttributes<HTMLDivElement>, "className"> {
	/** How far the frost reaches toward the centre, 0..1 of the half short side. */
	coverage?: number;
	/** Seconds the frost takes to grow in from the edges on mount. 0 shows it grown. */
	growth?: number;
	/** The pointer melts a trail through the frost. */
	melt?: boolean;
	/** Seconds a fully melted spot takes to freeze over again. */
	refreeze?: number;
	/** Cold tint of the ice, `#rgb` or `#rrggbb`. */
	tint?: string;
	/** Strength of the slow glints on the crystal ridges, 0..1. */
	sparkle?: number;
	/** Blur behind the frost, in pixels. 0 turns it off. */
	blur?: number;
	/** Picks the crystal layout. The same seed always grows the same frost. */
	seed?: number;
	/** Additional CSS classes */
	className?: string;
	/** The pane's content. */
	children?: ReactNode;
}

/** `-webkit-mask-image` → `WebkitMaskImage`, the shape React wants. */
function toReactStyle(declarations: Array<[string, string]>): CSSProperties {
	const style: Record<string, string> = {};
	for (const [property, value] of declarations) {
		const key = property
			.replace(/^-webkit-/, "Webkit-")
			.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
		style[key] = value;
	}
	return style as CSSProperties;
}

export function FrostGlass({
	coverage = FROST_GLASS_DEFAULTS.coverage,
	growth = FROST_GLASS_DEFAULTS.growth,
	melt = FROST_GLASS_DEFAULTS.melt,
	refreeze = FROST_GLASS_DEFAULTS.refreeze,
	tint = FROST_GLASS_DEFAULTS.tint,
	sparkle = FROST_GLASS_DEFAULTS.sparkle,
	blur = FROST_GLASS_DEFAULTS.blur,
	seed = FROST_GLASS_DEFAULTS.seed,
	className = "",
	children,
	...rest
}: FrostGlassProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const blurRef = useRef<HTMLDivElement>(null);
	const engineRef = useRef<FrostGlassEngine | null>(null);
	// State as well as a ref: the fallback leaves the tree once the engine runs.
	const [ready, setReady] = useState(false);
	const reducedMotion = useReducedMotion();

	const live = { coverage, growth, melt, refreeze, tint, sparkle, reducedMotion };
	// Mount-time values are read through a ref, so no prop can rebuild the engine.
	const initRef = useLiveRef({ ...live, seed });

	// One engine per mount. `releaseContext: false`: Strict Mode and Fast Refresh
	// run this effect twice on the same <canvas>, and a lost context stays lost.
	useEffect(() => {
		const canvas = canvasRef.current;
		const root = rootRef.current;
		if (!canvas || !root) return;
		const instance = createFrostGlass(
			{ canvas, root, blurLayer: blurRef.current },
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
			coverage,
			growth,
			melt,
			refreeze,
			tint,
			sparkle,
			reducedMotion,
		});
	}, [coverage, growth, melt, refreeze, tint, sparkle, reducedMotion]);

	return (
		// Stacking, bottom to top: the content, the blur layer, then the frost
		// canvas. The frost is a pane in front of the content, like ice on a
		// window; both layers ignore the pointer, so the content stays usable.
		<div
			ref={rootRef}
			{...rest}
			className={cn("fancy-frost-glass relative isolate overflow-hidden", className)}
			data-ready={ready ? "" : undefined}
		>
			{children}
			<div
				ref={blurRef}
				className="fancy-frost-glass-blur pointer-events-none absolute inset-0 rounded-[inherit]"
				style={toReactStyle(blurLayerDeclarations(blur, coverage))}
				aria-hidden="true"
			/>
			{/* Shown on the server, before the first frame, and when WebGL is unavailable. */}
			{ready ? null : (
				<div
					className="fancy-frost-glass-fallback pointer-events-none absolute inset-0 rounded-[inherit]"
					style={{ background: fallbackBackground(tint, coverage) }}
					aria-hidden="true"
				/>
			)}
			<canvas
				ref={canvasRef}
				className="pointer-events-none absolute inset-0 block h-full w-full rounded-[inherit]"
				aria-hidden="true"
			/>
		</div>
	);
}
