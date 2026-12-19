/**
 * Letter construction for the editable "404".
 *
 * Units: a 600-unit cap height, y grows downward (SVG). Cap line at y = 100,
 * x-height at y = 340, baseline at y = 700. Stroke weight is 90 everywhere.
 *
 * - "4": a quarter-ellipse ring (centre on the stem/bar crossing) joined to a
 *   straight stem and a bar that overshoots the stem. Its counter is the
 *   matching inner quarter-ellipse sector.
 * - "0": a stadium, two half-circles joined by straight sides, with a
 *   concentric stadium counter.
 *
 * Arcs are cubic quarter-circle approximations (KAPPA). Straight segments
 * long enough to grab get handles at their thirds (so they can be bent);
 * short ones keep their handles collapsed on the anchors, like an editor.
 */

export const KAPPA = 0.5523;
export const STROKE = 90;
export const CAP = 100;
export const XHEIGHT = 340;
export const BASELINE = 700;
/** Straight segments at least this long get draggable handles at their thirds. */
const HANDLE_MIN_LENGTH = 180;

/** viewBox [x, y, width, height] for landscape boxes: generous margins for play. */
export const VIEW_WIDE = [-330, -100, 2060, 990] as const;
/** viewBox for portrait / narrow boxes: tight around the glyphs. */
export const VIEW_TIGHT = [-70, 20, 1540, 760] as const;

type Step = readonly [number, number] | readonly [number, number, number, number, number, number];

interface GlyphSpec {
	char: string;
	x: number;
	contours: { start: readonly [number, number]; steps: Step[] }[];
	/** construction ellipses: cx, cy, rx, ry (glyph-local) */
	construction: (readonly [number, number, number, number])[];
}

const K = KAPPA;

function four(x: number): GlyphSpec {
	const cx = 260;
	const cy = 470;
	const orx = 260;
	const ory = cy - CAP; // 370
	const irx = orx - STROKE; // 170
	const iry = ory - STROKE; // 280
	return {
		char: "4",
		x,
		contours: [
			{
				start: [260, 100],
				steps: [
					[350, 100],
					[350, 470],
					[420, 470],
					[420, 560],
					[350, 560],
					[350, 700],
					[260, 700],
					[260, 560],
					[0, 560],
					[0, 470],
					[0, cy - K * ory, cx - K * orx, CAP, cx, CAP],
				],
			},
			{
				start: [cx - irx, cy],
				steps: [
					[cx - irx, cy - K * iry, cx - K * irx, cy - iry, cx, cy - iry],
					[cx, cy],
					[cx - irx, cy],
				],
			},
		],
		construction: [
			[cx, cy, orx, ory],
			[cx, cy, irx, iry],
		],
	};
}

function stadium(
	cx: number,
	top: number,
	bottom: number,
	r: number
): GlyphSpec["contours"][number] {
	const ty = top + r;
	const by = bottom - r;
	return {
		start: [cx - r, ty],
		steps: [
			[cx - r, ty - K * r, cx - K * r, top, cx, top],
			[cx + K * r, top, cx + r, ty - K * r, cx + r, ty],
			[cx + r, by],
			[cx + r, by + K * r, cx + K * r, bottom, cx, bottom],
			[cx - K * r, bottom, cx - r, by + K * r, cx - r, by],
			[cx - r, ty],
		],
	};
}

function zero(x: number): GlyphSpec {
	const r = 200;
	const ir = r - STROKE;
	return {
		char: "0",
		x,
		contours: [stadium(200, CAP, BASELINE, r), stadium(200, CAP + STROKE, BASELINE - STROKE, ir)],
		construction: [
			[200, CAP + r, r, r],
			[200, BASELINE - r, r, r],
			[200, CAP + r, ir, ir],
			[200, BASELINE - r, ir, ir],
		],
	};
}

export const GLYPHS: GlyphSpec[] = [four(0), zero(500), four(980)];

export interface ModelNode {
	/** anchor point index */
	a: number;
	/** in / out handle point index, -1 when collapsed onto the anchor */
	hi: number;
	ho: number;
	smooth: boolean;
	/** previous / next segment index */
	segIn: number;
	segOut: number;
}

export interface ModelSegment {
	glyph: number;
	from: number; // node index
	to: number; // node index
}

export interface Model {
	count: number;
	/** rest positions, absolute (viewBox units) */
	rx: Float64Array;
	ry: Float64Array;
	/** -1 for anchors, anchor index for handles */
	parent: Int32Array;
	/** node index owning a point */
	nodeOf: Int32Array;
	nodes: ModelNode[];
	segments: ModelSegment[];
	/** per glyph: list of contours, each a list of node indices */
	contours: number[][][];
	anchors: number[];
	handles: number[];
	glyphOf: Int32Array;
	/** human label per anchor, for assistive tech */
	labels: Map<number, string>;
	construction: { cx: number; cy: number; rx: number; ry: number }[];
}

export function buildModel(): Model {
	const rx: number[] = [];
	const ry: number[] = [];
	const parent: number[] = [];
	const nodeOf: number[] = [];
	const glyphOf: number[] = [];
	const nodes: ModelNode[] = [];
	const segments: ModelSegment[] = [];
	const contours: number[][][] = [];
	const anchors: number[] = [];
	const handles: number[] = [];
	const labels = new Map<number, string>();
	const construction: Model["construction"] = [];

	const addPoint = (x: number, y: number, par: number, node: number, g: number) => {
		rx.push(x);
		ry.push(y);
		parent.push(par);
		nodeOf.push(node);
		glyphOf.push(g);
		return rx.length - 1;
	};

	GLYPHS.forEach((glyph, g) => {
		const gc: number[][] = [];
		for (const [cx, cy, erx, ery] of glyph.construction) {
			construction.push({ cx: cx + glyph.x, cy, rx: erx, ry: ery });
		}
		let anchorNo = 0;
		for (const contour of glyph.contours) {
			// anchors in order; segment j goes from anchor j to anchor j+1 (wrapping)
			const pts: [number, number][] = [[contour.start[0], contour.start[1]]];
			const curves: (readonly [number, number, number, number] | null)[] = [];
			contour.steps.forEach((step, j) => {
				const end: [number, number] = step.length === 2 ? [step[0], step[1]] : [step[4], step[5]];
				curves.push(step.length === 2 ? null : [step[0], step[1], step[2], step[3]]);
				if (j < contour.steps.length - 1) pts.push(end);
			});
			const n = pts.length;
			// handle positions per segment, glyph-local, or null when collapsed
			const segHandles = curves.map((c, j) => {
				if (c) return c;
				const [ax, ay] = pts[j]!;
				const [bx, by] = pts[(j + 1) % n]!;
				if (Math.hypot(bx - ax, by - ay) < HANDLE_MIN_LENGTH) return null;
				return [
					ax + (bx - ax) / 3,
					ay + (by - ay) / 3,
					ax + ((bx - ax) * 2) / 3,
					ay + ((by - ay) * 2) / 3,
				] as const;
			});
			const firstNode = nodes.length;
			const firstSeg = segments.length;
			const list: number[] = [];
			for (let j = 0; j < n; j++) {
				const nodeIndex = firstNode + j;
				const [px, py] = pts[j]!;
				const a = addPoint(px + glyph.x, py, -1, nodeIndex, g);
				anchors.push(a);
				anchorNo += 1;
				labels.set(a, `Glyph ${glyph.char} (${g + 1} of ${GLYPHS.length}), anchor ${anchorNo}`);
				const inH = segHandles[(j - 1 + n) % n];
				const outH = segHandles[j];
				const hi = inH ? addPoint(inH[2] + glyph.x, inH[3], a, nodeIndex, g) : -1;
				const ho = outH ? addPoint(outH[0] + glyph.x, outH[1], a, nodeIndex, g) : -1;
				if (hi >= 0) handles.push(hi);
				if (ho >= 0) handles.push(ho);
				// smooth when the incoming and outgoing tangents are collinear
				const prev = pts[(j - 1 + n) % n]!;
				const next = pts[(j + 1) % n]!;
				const tin = inH ? [inH[2], inH[3]] : prev;
				const tout = outH ? [outH[0], outH[1]] : next;
				const ax = tin[0]! - px;
				const ay = tin[1]! - py;
				const bx = tout[0]! - px;
				const by = tout[1]! - py;
				const cos = (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1);
				nodes.push({
					a,
					hi,
					ho,
					smooth: cos < -0.999,
					segIn: firstSeg + ((j - 1 + n) % n),
					segOut: firstSeg + j,
				});
				list.push(nodeIndex);
			}
			for (let j = 0; j < n; j++) {
				segments.push({ glyph: g, from: firstNode + j, to: firstNode + ((j + 1) % n) });
			}
			gc.push(list);
		}
		contours.push(gc);
	});

	return {
		count: rx.length,
		rx: Float64Array.from(rx),
		ry: Float64Array.from(ry),
		parent: Int32Array.from(parent),
		nodeOf: Int32Array.from(nodeOf),
		glyphOf: Int32Array.from(glyphOf),
		nodes,
		segments,
		contours,
		anchors,
		handles,
		labels,
		construction,
	};
}

const f = (v: number) => Math.round(v * 10) / 10;

/** Path data for one segment, given absolute point positions. */
export function segmentD(
	model: Model,
	seg: ModelSegment,
	X: Float64Array,
	Y: Float64Array
): string {
	const a = model.nodes[seg.from]!;
	const b = model.nodes[seg.to]!;
	const c1 = a.ho >= 0 ? a.ho : a.a;
	const c2 = b.hi >= 0 ? b.hi : b.a;
	return `M${f(X[a.a]!)} ${f(Y[a.a]!)}C${f(X[c1]!)} ${f(Y[c1]!)} ${f(X[c2]!)} ${f(Y[c2]!)} ${f(X[b.a]!)} ${f(Y[b.a]!)}`;
}

/** Closed path data for a whole glyph (all contours; render with even-odd). */
export function glyphD(model: Model, g: number, X: Float64Array, Y: Float64Array): string {
	let d = "";
	for (const list of model.contours[g]!) {
		const first = model.nodes[list[0]!]!;
		d += `M${f(X[first.a]!)} ${f(Y[first.a]!)}`;
		for (let j = 0; j < list.length; j++) {
			const a = model.nodes[list[j]!]!;
			const b = model.nodes[list[(j + 1) % list.length]!]!;
			const c1 = a.ho >= 0 ? a.ho : a.a;
			const c2 = b.hi >= 0 ? b.hi : b.a;
			d += `C${f(X[c1]!)} ${f(Y[c1]!)} ${f(X[c2]!)} ${f(Y[c2]!)} ${f(X[b.a]!)} ${f(Y[b.a]!)}`;
		}
		d += "Z";
	}
	return d;
}
