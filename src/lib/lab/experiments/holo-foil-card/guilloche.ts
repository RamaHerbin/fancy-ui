/**
 * Original guilloche artwork, generated as SVG path data and returned as a
 * `url("data:image/svg+xml,...")` string ready for `mask-image`.
 *
 * The viewBox matches the card's aspect (160 x 101). Strokes are opaque
 * white, so the mask keeps exactly the engraved lines.
 */

const W = 160;
const H = 101;
const TAU = Math.PI * 2;

function f(n: number): string {
	return n.toFixed(1);
}

/** Closed polar curve r(t) sampled into an SVG path. */
function polar(
	cx: number,
	cy: number,
	r: (t: number) => number,
	steps: number,
	squash = 1
): string {
	let d = "";
	for (let i = 0; i <= steps; i++) {
		const t = (i / steps) * TAU;
		const rr = r(t);
		d += `${i === 0 ? "M" : "L"}${f(cx + Math.cos(t) * rr)} ${f(cy + Math.sin(t) * rr * squash)}`;
	}
	return d + "Z";
}

/**
 * A rosette: `strands` phase-shifted sinusoidal rings whose crossings weave
 * the lattice, plus an inner and outer border ring.
 */
function rosette(cx: number, cy: number, radius: number, lobes: number, strands: number): string {
	const steps = Math.max(120, lobes * 14);
	let d = "";
	for (let j = 0; j < strands; j++) {
		const phase = (j / strands) * (TAU / lobes);
		d += polar(
			cx,
			cy,
			(t) =>
				radius *
				(0.62 + 0.24 * Math.sin(lobes * t + phase * lobes) + 0.06 * Math.cos(2 * lobes * t)),
			steps
		);
	}
	// Inner flower, half-phase so it nests between the outer petals.
	for (let j = 0; j < Math.ceil(strands / 2); j++) {
		const phase = ((j + 0.5) / strands) * TAU;
		d += polar(cx, cy, (t) => radius * (0.26 + 0.1 * Math.sin(lobes * t + phase)), steps);
	}
	d += polar(cx, cy, () => radius * 0.94, 96);
	d += polar(cx, cy, () => radius * 0.98, 96);
	return d;
}

/** Interlaced wave band along the lower edge, like a security border. */
function waveBand(y0: number, lines: number): string {
	let d = "";
	const steps = 80;
	for (let j = 0; j < lines; j++) {
		const ph = (j / lines) * TAU;
		for (let i = 0; i <= steps; i++) {
			const x = -2 + (i / steps) * (W + 4);
			const y = y0 + 2.6 * Math.sin(x * 0.21 + ph) + 1.1 * Math.sin(x * 0.07 - ph * 0.5);
			d += `${i === 0 ? "M" : "L"}${f(x)} ${f(y)}`;
		}
	}
	return d;
}

const cache = new Map<string, string>();

export function guillocheMask(lobes: number, side: "front" | "back"): string {
	const key = `${lobes}:${side}`;
	const hit = cache.get(key);
	if (hit) return hit;
	const paths =
		side === "front"
			? rosette(116, 46, 40, lobes, 9) + rosette(116, 46, 15, lobes + 4, 4) + waveBand(90, 5)
			: rosette(40, 50, 30, lobes, 7) +
				rosette(120, 50, 30, lobes, 7) +
				waveBand(8, 4) +
				waveBand(93, 4);
	const svg =
		`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${W} ${H}' preserveAspectRatio='none'>` +
		`<path d='${paths}' fill='none' stroke='white' stroke-width='0.32' stroke-linejoin='round'/></svg>`;
	const url = `url("data:image/svg+xml,${svg.replace(/</g, "%3C").replace(/>/g, "%3E")}")`;
	cache.set(key, url);
	return url;
}
