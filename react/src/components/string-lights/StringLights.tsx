import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cn } from "../../utils.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	bulbStyle,
	createStringLights,
	effectivePattern,
	FALLBACK_WIDTH,
	haloStyle,
	STRING_LIGHTS_DEFAULTS,
	stringLightsLayout,
	type StringLightsPattern,
} from "./string-lights-core.js";
import "./string-lights.css";

export type { StringLightsPattern };

/**
 * StringLights - a string of glowing bulbs hanging on a sagging wire.
 *
 * The geometry and timing live in `string-lights-core.ts`, shared with the
 * Svelte and Vue packages; this file measures the width, renders the bulbs and
 * lets CSS keyframes run the patterns.
 */
export interface StringLightsProps {
	/** Number of bulbs on the whole string. */
	count?: number;
	/** Number of drapes across the width. 2 adds one anchor in the middle. */
	swags?: number;
	/** Depth of each drape below its two anchors, in px. */
	sag?: number;
	/** Bulb colours, given out in turn along the string. */
	colors?: string[];
	/** How the bulbs light up over time. */
	pattern?: StringLightsPattern;
	/** Speed multiplier for the pattern. 0 holds every bulb lit. */
	speed?: number;
	/** Diameter of the glass, in px. */
	size?: number;
	/** Strength and reach of the light around each bulb, 0 to 1. */
	glow?: number;
	/** Seed for the twinkle pattern. Same seed, same flicker. */
	seed?: number;
	/** Additional CSS classes */
	className?: string;
}

const DEFAULT_COLORS = [...STRING_LIGHTS_DEFAULTS.colors];

export function StringLights({
	count = STRING_LIGHTS_DEFAULTS.count,
	swags = STRING_LIGHTS_DEFAULTS.swags,
	sag = STRING_LIGHTS_DEFAULTS.sag,
	colors = DEFAULT_COLORS,
	pattern = STRING_LIGHTS_DEFAULTS.pattern,
	speed = STRING_LIGHTS_DEFAULTS.speed,
	size = STRING_LIGHTS_DEFAULTS.size,
	glow = STRING_LIGHTS_DEFAULTS.glow,
	seed = STRING_LIGHTS_DEFAULTS.seed,
	className = "",
}: StringLightsProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	// Measured width; the server and the first paint use FALLBACK_WIDTH. Only
	// the tilt and the spacing change when it arrives: the height does not.
	const [width, setWidth] = useState(FALLBACK_WIDTH);
	const reducedMotion = useReducedMotion();

	const active = effectivePattern(pattern, speed, reducedMotion);
	const layout = stringLightsLayout(width, {
		count,
		swags,
		sag,
		colors,
		pattern: active,
		speed,
		size,
		glow,
		seed,
	});
	const glowC = Math.max(0, Math.min(1, Number.isFinite(glow) ? glow : 0));
	const sizeC = Math.max(2, Number.isFinite(size) ? size : STRING_LIGHTS_DEFAULTS.size);

	// One observer per mount; it only reports the width.
	useEffect(() => {
		const root = rootRef.current;
		if (!root) return;
		const instance = createStringLights({ root }, { onResize: setWidth });
		if (!instance) return;
		return () => instance.destroy();
	}, []);

	return (
		<div
			ref={rootRef}
			className={cn("fancy-string-lights", className)}
			style={
				{
					height: `${layout.height}px`,
					"--sl-size": `${sizeC}px`,
					"--sl-glow": glowC,
				} as CSSProperties
			}
			data-pattern={active}
			aria-hidden="true"
		>
			<svg
				className="fancy-string-lights-wire"
				viewBox={`0 0 ${layout.width} ${layout.height}`}
				preserveAspectRatio="none"
			>
				<path d={layout.wire} />
			</svg>
			{layout.bulbs.map((bulb, i) => (
				<span
					key={`h${i}`}
					className="fancy-string-lights-halo"
					style={haloStyle(bulb) as CSSProperties}
				/>
			))}
			{layout.bulbs.map((bulb, i) => (
				<span
					key={`b${i}`}
					className="fancy-string-lights-bulb"
					style={bulbStyle(bulb) as CSSProperties}
				>
					<span className="fancy-string-lights-glass">
						<span className="fancy-string-lights-lit" />
					</span>
					<span className="fancy-string-lights-socket" />
				</span>
			))}
		</div>
	);
}
