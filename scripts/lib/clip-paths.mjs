/**
 * Scripted pointer paths for scripts/record-clips.mjs, next to the per-slug
 * still hints in ./thumb-hints.mjs. A clip of a component that only moves
 * under the pointer or once something fires needs the pointer to act during
 * the recording; these paths say how, as data.
 *
 * A path is a list of steps, played in order, then from the top again until
 * the clip ends (`loop: false` plays it once and lets the page run on).
 * Points are [x, y] fractions of a box: the clip stage by default, or the
 * first element matching `on` (a CSS selector inside the stage) when given.
 *
 *   { move: [x, y], ms, on? }      glide the pointer there over `ms`
 *   { down: true } / { up: true }  press / release the primary button
 *   { click: [x, y], on? }         move there at once and click
 *   { wait: ms }                   hold still
 *   { figure8: { ms, cx?, cy?, rx?, ry? } }
 *                                  one slow figure-eight lap over the box
 *                                  (centre and radii as fractions, defaults
 *                                  0.5, 0.5, 0.32, 0.22)
 *
 * Per slug:
 *   delay   -- ms to let the stage settle before the clip starts (default 1200)
 *   maxZoom -- the demo is zoomed to fill the stage, up to this factor
 *              (default 2; 1 keeps the docs size)
 *   loop   -- replay the steps until the clip ends (default true)
 *   steps  -- the path; omitted, the slug gets DEFAULT_PATH
 *
 * @typedef {[number, number]} Point
 * @typedef {{ move: Point, ms: number, on?: string }
 *   | { down: true } | { up: true }
 *   | { click: Point, on?: string }
 *   | { wait: number }
 *   | { figure8: { ms: number, cx?: number, cy?: number, rx?: number, ry?: number } }} PathStep
 * @typedef {{ delay?: number, maxZoom?: number, loop?: boolean, steps?: PathStep[] }} ClipPath
 */

/** The generic path: a slow figure-eight over the whole stage, on repeat. */
export const DEFAULT_PATH = /** @type {const} */ ({
	delay: 1200,
	maxZoom: 2,
	loop: true,
	steps: [{ figure8: { ms: 4000 } }],
});

/** @type {Readonly<Record<string, ClipPath>>} */
export const CLIP_PATHS = {
	// Look at the sun through the lens, then click it: the new theme spreads
	// from the sun across the stage. Click again to bring the night back.
	"sun-switch": {
		steps: [
			{ move: [0.2, 0.75], ms: 300 },
			{ move: [0.5, 0.5], ms: 600, on: "[role=switch]" },
			{ move: [0.3, 0.35], ms: 500, on: "[role=switch]" },
			{ move: [0.7, 0.65], ms: 500, on: "[role=switch]" },
			{ click: [0.5, 0.5], on: "[role=switch]" },
			{ wait: 1400 },
			{ move: [0.4, 0.4], ms: 400, on: "[role=switch]" },
			{ click: [0.5, 0.5], on: "[role=switch]" },
			{ wait: 1400 },
		],
	},
	// Drag the lens across the picture, click to let the night fall, keep
	// looking, click again for the morning.
	"pixel-scene": {
		steps: [
			{ move: [0.15, 0.7], ms: 200 },
			{ move: [0.55, 0.45], ms: 1000 },
			{ move: [0.85, 0.65], ms: 700 },
			{ click: [0.85, 0.65] },
			{ move: [0.6, 0.3], ms: 1100 },
			{ move: [0.3, 0.6], ms: 900 },
			{ click: [0.3, 0.6] },
			{ wait: 600 },
		],
	},
	// Strum the ruler: slow down the list, fast back up (every line it crosses
	// plucks in order), then rest on a row and pick it.
	"tick-nav": {
		steps: [
			{ move: [0.3, -0.05], ms: 200, on: "nav" },
			{ move: [0.3, 1.05], ms: 1600, on: "nav" },
			{ move: [0.3, -0.05], ms: 450, on: "nav" },
			{ move: [0.3, 0.6], ms: 700, on: "nav" },
			{ click: [0.3, 0.6], on: "nav" },
			{ wait: 500 },
			{ move: [0.3, 0.2], ms: 900, on: "nav" },
			{ click: [0.3, 0.2], on: "nav" },
			{ wait: 500 },
		],
	},
	// Press "Next page": the bands cover, the page swaps, the new one decodes.
	"datamosh-transition": {
		delay: 800,
		steps: [
			{ move: [0.5, 0.5], ms: 300, on: "button" },
			{ click: [0.5, 0.5], on: "button" },
			{ wait: 2600 },
		],
	},
	// The seam follows the pointer: a slow pass, then quick flicks so the
	// beam leaves its velocity trail.
	compare: {
		steps: [
			{ move: [0.5, 0.5], ms: 200, on: "[role=slider]" },
			{ move: [0.15, 0.55], ms: 1100, on: "[role=slider]" },
			{ move: [0.85, 0.45], ms: 1400, on: "[role=slider]" },
			{ move: [0.2, 0.5], ms: 260, on: "[role=slider]" },
			{ move: [0.8, 0.5], ms: 260, on: "[role=slider]" },
			{ move: [0.5, 0.5], ms: 700, on: "[role=slider]" },
		],
	},
	// Pick the magnet up from its tray, carry it over the card so the light
	// blocks jump toward it, let go so everything springs home.
	"magnetic-field": {
		steps: [
			{ move: [0.5, 0.5], ms: 300, on: ".ft-magnet-puck" },
			{ down: true },
			{ move: [0.35, 0.3], ms: 700, on: "article" },
			{ move: [0.75, 0.35], ms: 900, on: "article" },
			{ move: [0.6, 0.75], ms: 900, on: "article" },
			{ move: [0.25, 0.6], ms: 800, on: "article" },
			{ up: true },
			{ wait: 1200 },
		],
	},
};

/** The path for a slug, falling back to the figure-eight. */
export function clipPathFor(slug) {
	const path = CLIP_PATHS[slug];
	return {
		delay: path?.delay ?? DEFAULT_PATH.delay,
		maxZoom: path?.maxZoom ?? DEFAULT_PATH.maxZoom,
		loop: path?.loop ?? true,
		steps: path?.steps ?? DEFAULT_PATH.steps,
		custom: Boolean(path?.steps),
	};
}

const isPoint = (p) =>
	Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === "number" && Number.isFinite(n));
const isMs = (n) => typeof n === "number" && Number.isFinite(n) && n >= 0;

/**
 * Problems with a path, as readable strings (empty when the path is valid).
 * Points may sit a little outside their box (-0.25..1.25) so a sweep can
 * enter from the side.
 *
 * @param {ClipPath} path
 * @returns {string[]}
 */
export function validateClipPath(path) {
	const problems = [];
	if (!path || typeof path !== "object") return ["path is not an object"];
	if (path.delay !== undefined && !isMs(path.delay)) problems.push("delay must be ms >= 0");
	if (
		path.maxZoom !== undefined &&
		!(typeof path.maxZoom === "number" && path.maxZoom >= 1 && path.maxZoom <= 4)
	) {
		problems.push("maxZoom must be 1-4");
	}
	if (path.loop !== undefined && typeof path.loop !== "boolean")
		problems.push("loop must be boolean");
	const steps = path.steps ?? DEFAULT_PATH.steps;
	if (!Array.isArray(steps) || steps.length === 0)
		return [...problems, "steps must be a non-empty list"];
	const inRange = (p) => p.every((n) => n >= -0.25 && n <= 1.25);
	let held = false;
	let duration = 0;
	steps.forEach((step, i) => {
		const at = `step ${i}`;
		const keys = Object.keys(step ?? {}).filter((k) => k !== "on" && k !== "ms");
		if (keys.length !== 1) {
			problems.push(`${at}: expected exactly one action, got ${keys.join(", ") || "none"}`);
			return;
		}
		if (step.on !== undefined && (typeof step.on !== "string" || !step.on.trim())) {
			problems.push(`${at}: on must be a CSS selector`);
		}
		const [kind] = keys;
		if (kind === "move") {
			if (!isPoint(step.move) || !inRange(step.move))
				problems.push(`${at}: move needs a point in range`);
			if (!isMs(step.ms)) problems.push(`${at}: move needs ms >= 0`);
			else duration += step.ms;
		} else if (kind === "click") {
			if (!isPoint(step.click) || !inRange(step.click))
				problems.push(`${at}: click needs a point in range`);
		} else if (kind === "wait") {
			if (!isMs(step.wait)) problems.push(`${at}: wait needs ms >= 0`);
			else duration += step.wait;
		} else if (kind === "down") {
			if (held) problems.push(`${at}: down while already pressed`);
			held = true;
		} else if (kind === "up") {
			if (!held) problems.push(`${at}: up without a down`);
			held = false;
		} else if (kind === "figure8") {
			const f = step.figure8;
			if (!f || !isMs(f.ms) || f.ms === 0) problems.push(`${at}: figure8 needs ms > 0`);
			else duration += f.ms;
			for (const key of ["cx", "cy", "rx", "ry"]) {
				if (f?.[key] !== undefined && !(typeof f[key] === "number" && f[key] >= 0 && f[key] <= 1)) {
					problems.push(`${at}: figure8.${key} must be a fraction`);
				}
			}
		} else {
			problems.push(`${at}: unknown action ${kind}`);
		}
	});
	if (held) problems.push("the button is still pressed when the path ends");
	// A looping path with no time in it would spin without yielding.
	if (duration === 0 && (path.loop ?? true)) problems.push("a looping path needs some duration");
	return problems;
}

/**
 * Point on a figure-eight (a lemniscate of Gerono) at phase t in [0, 1).
 *
 * @param {number} t
 * @param {{ cx?: number, cy?: number, rx?: number, ry?: number }} f
 * @returns {Point}
 */
export function figure8Point(t, { cx = 0.5, cy = 0.5, rx = 0.32, ry = 0.22 } = {}) {
	const a = t * Math.PI * 2;
	return [cx + rx * Math.sin(a), cy + ry * Math.sin(a) * Math.cos(a) * 2];
}
