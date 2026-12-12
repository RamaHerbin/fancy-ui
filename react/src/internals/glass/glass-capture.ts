/**
 * Page capture for the smoked-glass engine: paints the live page under a glass
 * into a small Canvas2D surface, so the glass can show (frosted, smoked) what
 * is really behind it.
 *
 * The glass always frosts what it shows, so the capture is built for a blurred
 * read, which is what makes it affordable:
 *
 * - **Display list.** A resumable TreeWalker turns the document into a flat
 *   list of paint entries in document coordinates (viewport coordinates for
 *   fixed elements), time-sliced at most CAPTURE_SLICE_MS per task. Order is
 *   tree order with three z buckets per stacking context (negative, in flow,
 *   positioned). Pruned: `display: none`, `hidden`, zero opacity, subtrees
 *   clipped out entirely. Skipped: `[data-glass-ignore]`, and every glass host
 *   (`[data-glass-host]`), which leaves a marker so a glass only paints what
 *   comes before it in paint order: what is really behind it.
 * - **Replay.** `paint` replays only the entries that intersect the rect it is
 *   asked for, at the scale it is given (the engine asks for a quarter), then
 *   the engine blurs and uploads once. Sticky elements and nested scrollers
 *   are re-measured at replay, so scrolling never needs a rebuild.
 * - **Painted:** background colours, linear and radial gradients, background
 *   images, `<img>`, rounded borders, text as ink bars (one bar per line box
 *   in the text colour: no glyphs, no font cost), `background-clip: text`,
 *   `filter: blur()`, and inline `<svg>` (serialised with its computed colours
 *   inlined, rasterised once per element and cached).
 * - **Not painted:** shadows, rotations (painted as their bounding box),
 *   pseudo-elements, iframes, shadow DOM, video, canvas, conic and repeating
 *   gradients, `backdrop-filter`, masks.
 * - **Cross-origin:** an image is judged from its URL first (cross-origin
 *   without CORS is never drawn, never even fetched for a CSS background); any
 *   other image is verified once on a 1×1 scratch canvas. A failure paints the
 *   element's background colour. The canvas handed to `paint` is never tainted.
 * - **Change detection** (one shared capture per document, refcounted): one
 *   MutationObserver on the body (glass hosts ignored), a ResizeObserver on the
 *   root, a capture-phase passive scroll listener, `load`, `document.fonts
 *   .ready`, and transition / animation events. Each view chooses a refresh
 *   mode: `"settle"` repaints once the page is quiet, `"live"` follows it at
 *   most LIVE_HZ times a second, `"manual"` only on `refresh()`.
 * - **Budget:** above `cap` entries under one rect the replay drops to
 *   backgrounds only, then to the flat page colour.
 *
 * Framework-free; safe to import during SSR (nothing runs at import time).
 */

import type { GlassBackdropProvider, GlassBackdropView, GlassRect } from "./glass-engine.js";

// ---- public types and constants ------------------------------------------------

/** When a page backdrop follows the page: once it settles, live (rate-capped), or only on `refresh()`. */
export type GlassRefresh = "settle" | "live" | "manual";

/** Entries under one rect above which the replay degrades. */
export const CAPTURE_ENTRY_CAP = 1500;
/** Longest build slice, ms. */
export const CAPTURE_SLICE_MS = 4;
/** Live refresh ceiling, rebuilds per second. */
export const LIVE_HZ = 8;
/** Quiet time before a settling view repaints, ms. */
export const SETTLE_QUIET_MS = 150;
/** Longest a settling view waits while the page keeps changing, ms. */
export const SETTLE_MAX_WAIT_MS = 1000;
/** Quiet time after the last scroll event before a settling view repaints, ms. */
const SCROLL_QUIET_MS = 120;
/** Largest side of a rasterised inline SVG, px. */
const SVG_MAX_SIDE = 512;
/** Inline SVGs are rasterised at this many px per CSS px (the replay is a quarter). */
const SVG_SCALE = 0.5;

export type CaptureKind = "box" | "image" | "text" | "svg" | "host";

interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

interface Anchor {
	/** Sticky elements are re-measured; scrollers apply their scroll delta. */
	sticky: boolean;
	el: Element;
	parent: Anchor | null;
	rx: number;
	ry: number;
	dx: number;
	dy: number;
	stamp: number;
}

interface BgLayer {
	kind: "linear" | "radial" | "url";
	raw: string;
	url?: string;
}

/** One paint operation of the display list. Exported for tests and measurement. */
export interface CaptureEntry {
	kind: CaptureKind;
	/** The node it was read from. */
	node: Node;
	x: number;
	y: number;
	w: number;
	h: number;
	clip: Rect | null;
	clipAnchor: Anchor | null;
	/** Coordinates are viewport-relative (a fixed element or its descendant). */
	fixed: boolean;
	anchor: Anchor | null;
	alpha: number;
	/** Accumulated `filter: blur()` radius, CSS px. */
	blur: number;
	radius?: number[];
	bg?: string | null;
	layers?: BgLayer[];
	bgSize?: string;
	bgPos?: string;
	border?: { w: number; c: string } | null;
	img?: HTMLImageElement;
	fit?: string;
	color?: string;
	/** Ink bars: x, y, w, h quadruples. */
	bars?: number[];
	fontPx?: number;
	weight?: number;
	gradText?: { raw: string; box: Rect } | null;
}

export interface CaptureStats {
	/** Wall time of the last complete build, ms (slices plus the gaps between them). */
	ms: number;
	/** Main-thread time of the longest slice, ms. */
	longestSliceMs: number;
	slices: number;
	elements: number;
	entries: number;
}

export interface CapturePaintResult {
	/** `"full"`, `"backgrounds"` (entry cap reached), `"flat"` (backgrounds over the cap too). */
	mode: "full" | "backgrounds" | "flat";
	/** Entries replayed. */
	drawn: number;
	/** The replay used fixed, sticky or scrolled entries: a scroll can change it. */
	scrolls: boolean;
}

export interface PageCaptureOptions {
	/** Entry cap under one rect. Default CAPTURE_ENTRY_CAP. */
	cap?: number;
	/** Longest build slice, ms. Default CAPTURE_SLICE_MS. */
	sliceMs?: number;
	/** Called when something already painted needs a repaint (an image or SVG finished loading). */
	onAsset?: () => void;
}

/** A display list of one document, and its replay. No observers: see {@link pageBackdrop}. */
export interface PageCapture {
	readonly entries: readonly CaptureEntry[];
	readonly stats: CaptureStats;
	/** A list has been built at least once. */
	readonly ready: boolean;
	/** A build is running (in slices). */
	readonly building: boolean;
	/** Start a time-sliced build (restarts one in progress); `done` runs when it completes. */
	build(done?: () => void): void;
	/** Build synchronously, in one go (tests and measurement). */
	buildNow(): void;
	/** Paint what lies under `rect` (document CSS px) into `target`, sized `rect × scale` by the caller. */
	paint(
		target: HTMLCanvasElement,
		rect: GlassRect,
		scale: number,
		view?: GlassBackdropView | null
	): CapturePaintResult;
	/** Forget the cached raster of an inline SVG (its content changed). */
	forgetSvg(svg: Element): void;
	/** Stop any build in progress. */
	cancel(): void;
}

/** A page backdrop for one view. */
export interface GlassPageProvider extends GlassBackdropProvider {
	readonly mode: GlassRefresh;
	setRefresh(mode: GlassRefresh): void;
	/** Rebuild the display list if the page changed, then repaint this view. */
	refresh(): void;
	/** Give the shared capture back; the last release tears it down. */
	release(): void;
}

// ---- helpers ---------------------------------------------------------------------

const SKIP_TAGS = new Set([
	"script",
	"style",
	"link",
	"meta",
	"head",
	"title",
	"noscript",
	"template",
	"audio",
	"slot",
]);
/** Painted as their own box (background colour) without their content. */
const OPAQUE_TAGS = new Set(["iframe", "video", "canvas", "object", "embed", "textarea", "select"]);
const SVG_NS = "http://www.w3.org/2000/svg";
/** Computed properties inlined into a serialised SVG, so classes and currentColor survive. */
const SVG_PROPS = [
	"fill",
	"fill-opacity",
	"fill-rule",
	"stroke",
	"stroke-width",
	"stroke-opacity",
	"stroke-linecap",
	"stroke-linejoin",
	"stroke-dasharray",
	"stroke-dashoffset",
	"opacity",
	"stop-color",
	"stop-opacity",
	"color",
	"display",
	"visibility",
	"font-family",
	"font-size",
	"font-weight",
	"transform",
	"transform-origin",
	"transform-box",
];

function transparent(c: string | null | undefined): boolean {
	if (!c) return true;
	const s = c.trim();
	if (s === "transparent" || s === "rgba(0, 0, 0, 0)" || s === "none") return true;
	// rgb(r g b / 0), color(srgb r g b / 0), rgba(r, g, b, 0); never rgb(r, g, 0)
	return /\/\s*0(\.0+)?%?\s*\)$/.test(s) || /^rgba\((?:[^,]+,){3}\s*0(\.0+)?\s*\)$/.test(s);
}

/** Split `s` on `sep` outside parentheses. */
function splitTop(s: string, sep: string): string[] {
	const out: string[] = [];
	let depth = 0;
	let cur = "";
	for (const ch of s) {
		if (ch === "(") depth++;
		else if (ch === ")") depth--;
		if (ch === sep && depth === 0) {
			if (cur.trim()) out.push(cur.trim());
			cur = "";
		} else cur += ch;
	}
	if (cur.trim()) out.push(cur.trim());
	return out;
}

function parseLayers(bgImage: string | undefined): BgLayer[] {
	if (!bgImage || bgImage === "none") return [];
	const out: BgLayer[] = [];
	for (const part of splitTop(bgImage, ",")) {
		if (part.startsWith("linear-gradient(")) out.push({ kind: "linear", raw: part });
		else if (part.startsWith("radial-gradient(")) out.push({ kind: "radial", raw: part });
		else if (part.startsWith("url(")) {
			const m = /^url\(\s*(["']?)(.*)\1\s*\)$/.exec(part);
			if (m?.[2]) out.push({ kind: "url", raw: part, url: m[2] });
		}
		// conic, repeating, image-set, cross-fade: not painted
	}
	return out;
}

function radiusOf(style: CSSStyleDeclaration, w: number, h: number): number[] | undefined {
	const vals = [
		style.borderTopLeftRadius,
		style.borderTopRightRadius,
		style.borderBottomRightRadius,
		style.borderBottomLeftRadius,
	].map((v) => {
		const first = (v || "").split(" ")[0] ?? "";
		const n = parseFloat(first);
		if (!n) return 0;
		return first.endsWith("%") ? (n / 100) * Math.min(w, h) : n;
	});
	if (!vals.some(Boolean)) return undefined;
	const cap = Math.min(w, h) / 2;
	return vals.map((v) => Math.min(v, cap));
}

function intersect(a: Rect | null, b: Rect): Rect {
	if (!a) return b;
	const x = Math.max(a.x, b.x);
	const y = Math.max(a.y, b.y);
	const r = Math.min(a.x + a.w, b.x + b.w);
	const bt = Math.min(a.y + a.h, b.y + b.h);
	return { x, y, w: Math.max(0, r - x), h: Math.max(0, bt - y) };
}

function view(doc: Document): Window & typeof globalThis {
	return doc.defaultView as Window & typeof globalThis;
}

function now(doc: Document): number {
	return view(doc).performance.now();
}

// ---- cross-origin verdicts -----------------------------------------------------

/** Verdict per image URL: true = drawable without tainting. */
const verdicts = new Map<string, boolean>();
let probes = 0;

/** How many 1×1 probes ran (tests and measurement). */
export function captureProbeCount(): number {
	return probes;
}

/** Forget every cached verdict (tests). */
export function resetCaptureVerdicts(): void {
	verdicts.clear();
	probes = 0;
}

/**
 * What the URL alone proves: `false` for a cross-origin URL fetched without
 * CORS (it always taints), `null` when only a probe can tell.
 */
export function originVerdict(
	url: string,
	doc: Document,
	crossOrigin: string | null
): false | null {
	try {
		const u = new URL(url, doc.baseURI);
		if (u.protocol === "data:" || u.protocol === "blob:") return null;
		if (u.origin !== view(doc).location.origin && crossOrigin === null) return false;
	} catch {
		/* unparseable: let the probe decide */
	}
	return null;
}

function probe(doc: Document, source: CanvasImageSource): boolean {
	probes++;
	try {
		const c = doc.createElement("canvas");
		c.width = c.height = 1;
		const x = c.getContext("2d", { willReadFrequently: true });
		if (!x) return false;
		x.drawImage(source, 0, 0, 1, 1);
		x.getImageData(0, 0, 1, 1);
		return true;
	} catch {
		return false;
	}
}

/**
 * Can this image be drawn into the capture without tainting it? Decided from
 * the URL when it proves the answer, else probed once on a 1×1 canvas; the
 * verdict is cached per URL. `null` while the image has not loaded.
 */
export function imageVerdict(
	img: HTMLImageElement,
	doc: Document = img.ownerDocument
): boolean | null {
	const url = img.currentSrc || img.src;
	if (!url) return false;
	const known = verdicts.get(url);
	if (known !== undefined) return known;
	if (originVerdict(url, doc, img.crossOrigin) === false) {
		verdicts.set(url, false);
		return false;
	}
	if (!img.complete || !img.naturalWidth) return null;
	const ok = probe(doc, img);
	verdicts.set(url, ok);
	return ok;
}

// ---- gradients -------------------------------------------------------------------

interface Ellipse {
	cx: number;
	cy: number;
	rx: number;
	ry: number;
}

const LINEAR_SIDES: Record<string, number> = {
	top: 0,
	right: 90,
	bottom: 180,
	left: 270,
	"top right": 45,
	"right top": 45,
	"bottom right": 135,
	"right bottom": 135,
	"bottom left": 225,
	"left bottom": 225,
	"top left": 315,
	"left top": 315,
};

function angleOf(token: string): number | null {
	if (!/^-?[\d.]+(deg|turn|rad|grad)$/.test(token)) return null;
	const n = parseFloat(token);
	if (token.endsWith("turn")) return n * 360;
	if (token.endsWith("grad")) return n * 0.9;
	if (token.endsWith("rad")) return (n * 180) / Math.PI;
	return n;
}

function positionOf(v: string | undefined, dim: number, def: number): number {
	if (!v) return def;
	if (v === "center") return 0.5;
	if (v === "left" || v === "top") return 0;
	if (v === "right" || v === "bottom") return 1;
	return v.endsWith("%") ? parseFloat(v) / 100 : parseFloat(v) / dim;
}

/**
 * A canvas gradient for a CSS linear or radial gradient over the box. A radial
 * one is returned with the ellipse it must be drawn in (unit circle, scaled).
 */
function gradient(
	ctx: CanvasRenderingContext2D,
	raw: string,
	x: number,
	y: number,
	w: number,
	h: number
): { g: CanvasGradient; ellipse: Ellipse | null } | null {
	const inner = raw.slice(raw.indexOf("(") + 1, -1);
	const args = splitTop(inner, ",");
	if (!args.length) return null;
	const radial = raw.startsWith("radial");
	// Colour-space interpolation hints are dropped (sRGB is close enough blurred).
	const first = args[0]!
		.replace(/\s*in\s+[a-z-]+(\s+(shorter|longer|increasing|decreasing)\s+hue)?/i, "")
		.trim();
	let stopsStart = 0;
	let g: CanvasGradient;
	let ellipse: Ellipse | null = null;
	if (!radial) {
		let ang = 180;
		const a = angleOf(first);
		if (a !== null) {
			ang = a;
			stopsStart = 1;
		} else if (first.startsWith("to ")) {
			ang = LINEAR_SIDES[first.slice(3).trim()] ?? 180;
			stopsStart = 1;
		} else if (first === "") stopsStart = 1;
		const r = (ang * Math.PI) / 180;
		const dx = Math.sin(r);
		const dy = -Math.cos(r);
		const len = Math.abs(w * dx) + Math.abs(h * dy);
		const cx = x + w / 2;
		const cy = y + h / 2;
		g = ctx.createLinearGradient(
			cx - (dx * len) / 2,
			cy - (dy * len) / 2,
			cx + (dx * len) / 2,
			cy + (dy * len) / 2
		);
	} else {
		let rx = Math.hypot(w, h) / 2;
		let ry = rx;
		let px = 0.5;
		let py = 0.5;
		const isStop =
			/^(#|rgb|hsl|oklch|oklab|lab|lch|color|transparent|currentcolor|[a-z]+$)/i.test(first) &&
			!/(circle|ellipse|\bat\b|closest|farthest)/.test(first);
		if (!isStop) {
			stopsStart = 1;
			const [sizePart = "", atPart] = first.split(/\s*\bat\s+/);
			if (atPart) {
				const [ax, ay] = atPart.trim().split(/\s+/);
				px = positionOf(ax, w, 0.5);
				py = positionOf(ay, h, 0.5);
			}
			const circle = /circle/.test(sizePart);
			const sz = sizePart
				.replace(/circle|ellipse/g, "")
				.trim()
				.split(/\s+/)
				.filter(Boolean);
			const fx = px * w;
			const fy = py * h;
			const sx = Math.max(fx, w - fx);
			const sy = Math.max(fy, h - fy);
			if (sz[0] && /\d/.test(sz[0])) {
				const conv = (v: string, dim: number) =>
					v.endsWith("%") ? (parseFloat(v) / 100) * dim : parseFloat(v);
				rx = conv(sz[0], w);
				ry = sz[1] ? conv(sz[1], h) : rx;
			} else if (sz[0] === "closest-side") {
				rx = Math.min(fx, w - fx);
				ry = Math.min(fy, h - fy);
				if (circle) rx = ry = Math.min(rx, ry);
			} else if (sz[0] === "farthest-side") {
				rx = sx;
				ry = sy;
				if (circle) rx = ry = Math.max(rx, ry);
			} else if (circle) {
				rx = ry = Math.hypot(sx, sy);
			} else {
				rx = sx * Math.SQRT2;
				ry = sy * Math.SQRT2;
			}
		}
		g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
		ellipse = { cx: x + px * w, cy: y + py * h, rx: Math.max(rx, 0.01), ry: Math.max(ry, 0.01) };
	}
	const length = radial ? Math.max(ellipse!.rx, 0.01) : Math.hypot(w, h);
	const parsed: { c: string; p: number | null }[] = [];
	for (const s of args.slice(stopsStart)) {
		const toks = splitTop(s, " ");
		if (toks.length === 1 && /^-?[\d.]+(%|px)$/.test(toks[0]!)) continue; // a colour hint
		const positions: number[] = [];
		while (toks.length > 1 && /^-?[\d.]+(%|px)?$/.test(toks[toks.length - 1]!)) {
			const t = toks.pop()!;
			positions.unshift(t.endsWith("%") ? parseFloat(t) / 100 : parseFloat(t) / length);
		}
		const c = toks.join(" ");
		if (!positions.length) parsed.push({ c, p: null });
		else for (const p of positions) parsed.push({ c, p });
	}
	if (!parsed.length) return null;
	if (parsed[0]!.p === null) parsed[0]!.p = 0;
	if (parsed[parsed.length - 1]!.p === null) parsed[parsed.length - 1]!.p = 1;
	for (let i = 1; i < parsed.length; i++) {
		if (parsed[i]!.p === null) {
			let j = i;
			while (parsed[j]!.p === null) j++;
			const a = parsed[i - 1]!.p!;
			const b = parsed[j]!.p!;
			for (let k = i; k < j; k++) parsed[k]!.p = a + ((b - a) * (k - i + 1)) / (j - i + 1);
		}
		if (parsed[i]!.p! < parsed[i - 1]!.p!) parsed[i]!.p = parsed[i - 1]!.p;
	}
	try {
		for (const s of parsed) g.addColorStop(Math.min(1, Math.max(0, s.p!)), s.c);
	} catch {
		return null; // a colour the canvas cannot parse
	}
	return { g, ellipse };
}

// ---- the capture -------------------------------------------------------------------

interface Layer {
	z: number;
	seq: number;
	own: CaptureEntry[];
	neg: Layer[];
	flow: (CaptureEntry | Layer)[];
	pos: Layer[];
}

interface WalkState {
	clip: Rect | null;
	clipAnchor: Anchor | null;
	alpha: number;
	fixed: boolean;
	anchor: Anchor | null;
	layer: Layer;
	style: CSSStyleDeclaration;
	blur: number;
	gradText: { raw: string; box: Rect } | null;
}

interface SvgRaster {
	key: string;
	state: "pending" | "ready" | "failed";
	canvas: HTMLCanvasElement | null;
}

function isLayer(x: CaptureEntry | Layer): x is Layer {
	return (x as Layer).flow !== undefined;
}

/** A display list of `doc` and its replay. See {@link PageCapture}. */
export function createPageCapture(doc: Document, options: PageCaptureOptions = {}): PageCapture {
	const cap = options.cap ?? CAPTURE_ENTRY_CAP;
	const sliceMs = options.sliceMs ?? CAPTURE_SLICE_MS;
	const w = view(doc);

	let list: CaptureEntry[] = [];
	let markers = new Map<Element, number>();
	let root: { bg: string; layers: BgLayer[] } = { bg: "#ffffff", layers: [] };
	let ready = false;
	let stats: CaptureStats = { ms: 0, longestSliceMs: 0, slices: 0, elements: 0, entries: 0 };
	let stamp = 0;
	let timer: number = 0;
	let run: { step(deadline: number): boolean; finish(): void } | null = null;

	const bgImages = new Map<string, HTMLImageElement>();
	const svgs = new WeakMap<Element, SvgRaster>();
	const tileColours = new Map<string, string | null>();

	function newLayer(z: number, seq: number): Layer {
		return { z, seq, own: [], neg: [], flow: [], pos: [] };
	}

	function makeWalker() {
		const states = new Map<Node, WalkState>();
		const top = newLayer(0, 0);
		const body = doc.body;
		const html = doc.documentElement;
		const hs = w.getComputedStyle(html);
		const bs = w.getComputedStyle(body);
		// The canvas background comes from the root, or from the body when the
		// root has none (CSS background propagation).
		const htmlPaints = !transparent(hs.backgroundColor) || parseLayers(hs.backgroundImage).length;
		const src = htmlPaints ? hs : bs;
		const nextRoot = {
			bg: transparent(src.backgroundColor) ? "#ffffff" : src.backgroundColor,
			layers: parseLayers(src.backgroundImage),
		};
		const sx = w.scrollX;
		const sy = w.scrollY;
		const anchors: Anchor[] = [];
		const nextMarkers = new Map<Element, number>();
		let seq = 0;
		let elements = 0;
		let entries = 0;

		if (
			htmlPaints &&
			(!transparent(bs.backgroundColor) || parseLayers(bs.backgroundImage).length)
		) {
			const r = body.getBoundingClientRect();
			top.own.push({
				kind: "box",
				node: body,
				x: r.left + sx,
				y: r.top + sy,
				w: r.width,
				h: r.height,
				clip: null,
				clipAnchor: null,
				fixed: false,
				anchor: null,
				alpha: 1,
				blur: 0,
				bg: transparent(bs.backgroundColor) ? null : bs.backgroundColor,
				layers: parseLayers(bs.backgroundImage),
				bgSize: bs.backgroundSize,
				bgPos: bs.backgroundPosition,
			});
			entries++;
		}
		states.set(body, {
			clip: null,
			clipAnchor: null,
			alpha: 1,
			fixed: false,
			anchor: null,
			layer: top,
			style: bs,
			blur: 0,
			gradText: null,
		});

		const walker = doc.createTreeWalker(body, 1 | 4 /* SHOW_ELEMENT | SHOW_TEXT */, {
			acceptNode(n) {
				// The visit runs inside the filter so a rejected element prunes its subtree.
				return visit(n) ? 1 /* FILTER_ACCEPT */ : 2 /* FILTER_REJECT */;
			},
		});

		function push(layer: Layer, e: CaptureEntry, own: boolean) {
			if (own) layer.own.push(e);
			else layer.flow.push(e);
			entries++;
		}

		function base(n: Node, ps: WalkState, box: Rect, kind: CaptureKind): CaptureEntry {
			return {
				kind,
				node: n,
				x: box.x,
				y: box.y,
				w: box.w,
				h: box.h,
				clip: ps.clip,
				clipAnchor: ps.clipAnchor,
				fixed: ps.fixed,
				anchor: ps.anchor,
				alpha: ps.alpha,
				blur: ps.blur,
			};
		}

		function visitText(n: Node, ps: WalkState): boolean {
			if (!n.nodeValue?.trim()) return true;
			const st = ps.style;
			if (st.visibility === "hidden") return true;
			const fill = (st as CSSStyleDeclaration & { webkitTextFillColor?: string })
				.webkitTextFillColor;
			const clear = !!fill && transparent(fill);
			const gradText = clear ? ps.gradText : null;
			const color = fill && !clear ? fill : st.color;
			if (!gradText && (clear || transparent(color))) return true;
			const range = doc.createRange();
			range.selectNodeContents(n);
			const rects = range.getClientRects?.() ?? [];
			const ox = ps.fixed ? 0 : sx;
			const oy = ps.fixed ? 0 : sy;
			const bars: number[] = [];
			let minX = Infinity;
			let minY = Infinity;
			let maxX = -Infinity;
			let maxY = -Infinity;
			for (let i = 0; i < rects.length; i++) {
				const r = rects[i]!;
				if (r.width < 0.5 || r.height < 0.5) continue;
				const x = r.left + ox;
				const y = r.top + oy;
				bars.push(x, y, r.width, r.height);
				minX = Math.min(minX, x);
				minY = Math.min(minY, y);
				maxX = Math.max(maxX, x + r.width);
				maxY = Math.max(maxY, y + r.height);
			}
			if (!bars.length) return true;
			const e = base(n, ps, { x: minX, y: minY, w: maxX - minX, h: maxY - minY }, "text");
			e.color = color;
			e.bars = bars;
			e.fontPx = parseFloat(st.fontSize) || 16;
			e.weight = parseInt(st.fontWeight, 10) || 400;
			e.gradText = gradText;
			push(ps.layer, e, false);
			return true;
		}

		function visit(n: Node): boolean {
			const parent = n.parentNode;
			const ps = parent ? states.get(parent) : undefined;
			if (!ps) return false;
			if (n.nodeType === 3) return visitText(n, ps);
			if (n.nodeType !== 1) return false;
			const el = n as HTMLElement;
			const tag = el.localName;
			if (SKIP_TAGS.has(tag)) return false;
			if (el.hasAttribute("data-glass-ignore")) return false;
			if (el.hasAttribute("hidden") && el.getAttribute("hidden") !== "until-found") return false;
			elements++;
			const st = w.getComputedStyle(el);
			if (st.display === "none") return false;
			const opacity = st.opacity === "" ? 1 : parseFloat(st.opacity);
			if (opacity === 0) return false;
			if (st.display === "contents") {
				states.set(el, { ...ps, style: st });
				return true;
			}
			const position = st.position;
			const zi = !st.zIndex || st.zIndex === "auto" ? null : parseInt(st.zIndex, 10);
			const positioned = !!position && position !== "static";
			const transformed = !!st.transform && st.transform !== "none";
			const filtered = !!st.filter && st.filter !== "none";

			// A glass host: leave a marker where it paints, never its content.
			if (el.hasAttribute("data-glass-host")) {
				const marker = base(el, ps, { x: 0, y: 0, w: 0, h: 0 }, "host");
				if (positioned || zi !== null) {
					const L = newLayer(zi ?? 0, ++seq);
					L.own.push(marker);
					(zi !== null && zi < 0 ? ps.layer.neg : ps.layer.pos).push(L);
				} else ps.layer.flow.push(marker);
				return false;
			}

			const r = el.getBoundingClientRect();
			const fixed = ps.fixed || position === "fixed";
			const ox = fixed ? 0 : sx;
			const oy = fixed ? 0 : sy;
			const box: Rect = { x: r.left + ox, y: r.top + oy, w: r.width, h: r.height };

			// Sticky elements and nested scrollers move later without any mutation.
			let anchor = position === "fixed" ? null : ps.anchor;
			if (position === "sticky") {
				anchor = {
					sticky: true,
					el,
					parent: anchor,
					rx: box.x,
					ry: box.y,
					dx: 0,
					dy: 0,
					stamp: -1,
				};
				anchors.push(anchor);
			}

			// Stacking: a new layer for each stacking context (and, approximately,
			// for each positioned element, which paints after the flow).
			const createsLayer =
				positioned ||
				zi !== null ||
				opacity < 1 ||
				transformed ||
				filtered ||
				st.isolation === "isolate";
			let layer = ps.layer;
			if (createsLayer) {
				const z = zi ?? 0;
				const L = newLayer(z, ++seq);
				if (z < 0) ps.layer.neg.push(L);
				else if (positioned || zi !== null) ps.layer.pos.push(L);
				else ps.layer.flow.push(L);
				layer = L;
			}
			const own = layer !== ps.layer;

			const alpha = ps.alpha * opacity;
			let blur = ps.blur;
			if (filtered) {
				const m = /blur\(([\d.]+)px\)/.exec(st.filter);
				if (m) blur += parseFloat(m[1]!);
			}
			const clipText =
				(st.backgroundClip || "").includes("text") ||
				(
					(st as CSSStyleDeclaration & { webkitBackgroundClip?: string }).webkitBackgroundClip ?? ""
				).includes("text");
			let gradText = ps.gradText;
			if (clipText) {
				const g = parseLayers(st.backgroundImage).find((l) => l.kind !== "url");
				gradText = g ? { raw: g.raw, box } : null;
			}
			const state: WalkState = {
				clip: ps.clip,
				clipAnchor: ps.clipAnchor,
				alpha,
				fixed,
				anchor,
				layer,
				style: st,
				blur,
				gradText,
			};

			if (st.visibility !== "hidden" && r.width > 0 && r.height > 0) {
				const layers = parseLayers(st.backgroundImage);
				const bg = transparent(st.backgroundColor) ? null : st.backgroundColor;
				const bw = parseFloat(st.borderTopWidth) || 0;
				const border =
					bw > 0 && st.borderTopStyle !== "none" && !transparent(st.borderTopColor)
						? { w: bw, c: st.borderTopColor }
						: null;
				const radius = radiusOf(st, r.width, r.height);
				if ((bg || layers.length || border) && !clipText) {
					const e = base(el, state, box, "box");
					e.radius = radius;
					e.bg = bg;
					e.layers = layers;
					e.border = border;
					e.bgSize = st.backgroundSize;
					e.bgPos = st.backgroundPosition;
					push(layer, e, own);
				}
				if (tag === "img") {
					const e = base(el, state, box, "image");
					e.radius = radius;
					e.img = el as HTMLImageElement;
					e.fit = st.objectFit;
					push(layer, e, own);
				} else if (tag === "svg" && r.width >= 1 && r.height >= 1) {
					const e = base(el, state, box, "svg");
					push(layer, e, own);
				}
			}
			// An SVG is painted whole (rasterised); opaque replaced elements show
			// only their box.
			if (tag === "svg" || OPAQUE_TAGS.has(tag)) return false;

			// Clip for descendants.
			let clip = ps.clip;
			let clipAnchor = ps.clipAnchor;
			const ovx = st.overflowX || st.overflow || "visible";
			const ovy = st.overflowY || st.overflow || "visible";
			if (ovx !== "visible" || ovy !== "visible") {
				clip = intersect(ps.clip, box);
				clipAnchor = anchor;
				const scrollable =
					(ovx === "auto" || ovx === "scroll" || ovy === "auto" || ovy === "scroll") &&
					(el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
				if (scrollable) {
					anchor = {
						sticky: false,
						el,
						parent: anchor,
						rx: el.scrollLeft,
						ry: el.scrollTop,
						dx: 0,
						dy: 0,
						stamp: -1,
					};
					anchors.push(anchor);
				}
			}
			if (position === "fixed") {
				clip = null;
				clipAnchor = null;
			}
			// Clipped out entirely: nothing inside can show.
			if (clip && (clip.w <= 0 || clip.h <= 0)) return false;
			state.clip = clip;
			state.clipAnchor = clipAnchor;
			state.anchor = anchor;
			states.set(el, state);
			return true;
		}

		let done = false;
		return {
			step(deadline: number): boolean {
				while (!done) {
					if (!walker.nextNode()) {
						done = true;
						break;
					}
					if (now(doc) >= deadline) break;
				}
				return done;
			},
			finish() {
				const out: CaptureEntry[] = [];
				const order = (a: Layer, b: Layer) => a.z - b.z || a.seq - b.seq;
				const flat = (L: Layer) => {
					for (const e of L.own) out.push(e);
					L.neg.sort(order).forEach(flat);
					for (const it of L.flow) {
						if (isLayer(it)) flat(it);
						else out.push(it);
					}
					L.pos.sort(order).forEach(flat);
				};
				flat(top);
				for (let i = 0; i < out.length; i++) {
					const e = out[i]!;
					if (e.kind === "host") nextMarkers.set(e.node as Element, i);
				}
				list = out;
				markers = nextMarkers;
				root = nextRoot;
				ready = true;
				stats = { ...stats, elements, entries: out.length };
			},
		};
	}

	function cancel(): void {
		if (timer) w.clearTimeout(timer);
		timer = 0;
		run = null;
	}

	function build(done?: () => void): void {
		cancel();
		const t0 = now(doc);
		let longest = 0;
		let slices = 0;
		const current = makeWalker();
		run = current;
		const slice = () => {
			timer = 0;
			if (run !== current) return;
			const s = now(doc);
			const finished = current.step(s + sliceMs);
			longest = Math.max(longest, now(doc) - s);
			slices++;
			if (!finished) {
				timer = w.setTimeout(slice, 0);
				return;
			}
			run = null;
			current.finish();
			stats = { ...stats, ms: now(doc) - t0, longestSliceMs: longest, slices };
			done?.();
		};
		// The first slice runs now: a small page is ready before the first frame.
		slice();
	}

	function buildNow(): void {
		cancel();
		const t0 = now(doc);
		const current = makeWalker();
		current.step(Infinity);
		current.finish();
		const ms = now(doc) - t0;
		stats = { ...stats, ms, longestSliceMs: ms, slices: 1 };
	}

	// ---- replay ----------------------------------------------------------------------

	function resolveAnchor(a: Anchor | null): [number, number] {
		if (!a) return [0, 0];
		if (a.stamp === stamp) return [a.dx, a.dy];
		let [dx, dy] = resolveAnchor(a.parent);
		if (a.sticky) {
			// Measured fresh, it already includes every scroll above it.
			const r = a.el.getBoundingClientRect();
			dx = r.left + w.scrollX - a.rx;
			dy = r.top + w.scrollY - a.ry;
		} else {
			dx += a.rx - a.el.scrollLeft;
			dy += a.ry - a.el.scrollTop;
		}
		a.dx = dx;
		a.dy = dy;
		a.stamp = stamp;
		return [dx, dy];
	}

	function path(
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		width: number,
		height: number,
		r?: number[]
	) {
		ctx.beginPath();
		if (r && typeof ctx.roundRect === "function") ctx.roundRect(x, y, width, height, r);
		else ctx.rect(x, y, width, height);
	}

	function cover(
		ctx: CanvasRenderingContext2D,
		img: HTMLImageElement,
		x: number,
		y: number,
		width: number,
		height: number,
		fit: string | undefined,
		pos?: string
	) {
		const iw = img.naturalWidth;
		const ih = img.naturalHeight;
		if (!iw || !ih) return;
		if (fit === "cover" || fit === "contain") {
			const k =
				fit === "cover" ? Math.max(width / iw, height / ih) : Math.min(width / iw, height / ih);
			const dw = iw * k;
			const dh = ih * k;
			const [px, py] = (pos || "50% 50%").split(/\s+/);
			const fx = positionOf(px, 1, 0.5);
			const fy = positionOf(py, 1, 0.5);
			ctx.drawImage(img, x + (width - dw) * fx, y + (height - dh) * fy, dw, dh);
		} else ctx.drawImage(img, x, y, width, height);
	}

	function bgImage(url: string): HTMLImageElement | null {
		let img = bgImages.get(url);
		if (img) return img;
		// Never fetch what could never be drawn.
		if (originVerdict(url, doc, null) === false) {
			verdicts.set(new URL(url, doc.baseURI).href, false);
			return null;
		}
		img = new w.Image();
		img.decoding = "async";
		img.addEventListener("load", () => options.onAsset?.(), { once: true });
		img.src = url;
		bgImages.set(url, img);
		return img;
	}

	/** Average colour of a small tiled gradient (a dot grid, a stripe): what a blur shows. */
	function tileColour(raw: string, tw: number, th: number): string | null {
		const key = `${raw}|${tw}|${th}`;
		if (tileColours.has(key)) return tileColours.get(key)!;
		let out: string | null = null;
		try {
			const c = doc.createElement("canvas");
			const k = Math.min(1, 64 / Math.max(tw, th));
			c.width = Math.max(1, Math.round(tw * k));
			c.height = Math.max(1, Math.round(th * k));
			const x = c.getContext("2d", { willReadFrequently: true });
			if (x) {
				x.scale(k, k);
				fillGradient(x, raw, 0, 0, tw, th, undefined);
				const d = x.getImageData(0, 0, c.width, c.height).data;
				let r = 0;
				let g = 0;
				let b = 0;
				let a = 0;
				for (let i = 0; i < d.length; i += 4) {
					const al = d[i + 3]!;
					r += d[i]! * al;
					g += d[i + 1]! * al;
					b += d[i + 2]! * al;
					a += al;
				}
				const n = d.length / 4;
				if (a > 0)
					out = `rgba(${Math.round(r / a)}, ${Math.round(g / a)}, ${Math.round(b / a)}, ${(a / n / 255).toFixed(3)})`;
			}
		} catch {
			out = null;
		}
		tileColours.set(key, out);
		return out;
	}

	function fillGradient(
		ctx: CanvasRenderingContext2D,
		raw: string,
		x: number,
		y: number,
		width: number,
		height: number,
		radius: number[] | undefined
	): void {
		const made = gradient(ctx, raw, x, y, width, height);
		if (!made) return;
		const { g, ellipse } = made;
		if (ellipse) {
			ctx.save();
			path(ctx, x, y, width, height, radius);
			ctx.clip();
			ctx.translate(ellipse.cx, ellipse.cy);
			ctx.scale(ellipse.rx, ellipse.ry);
			ctx.fillStyle = g;
			ctx.fillRect(
				(x - ellipse.cx) / ellipse.rx,
				(y - ellipse.cy) / ellipse.ry,
				width / ellipse.rx,
				height / ellipse.ry
			);
			ctx.restore();
		} else {
			ctx.fillStyle = g;
			path(ctx, x, y, width, height, radius);
			ctx.fill();
		}
	}

	/** Explicit tile size smaller than the box, or null to stretch over it. */
	function tileSize(
		size: string | undefined,
		width: number,
		height: number
	): [number, number] | null {
		if (!size) return null;
		const first = splitTop(size, ",")[0] ?? "";
		const parts = first.split(/\s+/);
		const val = (v: string | undefined, dim: number) =>
			!v || v === "auto" ? NaN : v.endsWith("%") ? (parseFloat(v) / 100) * dim : parseFloat(v);
		const tw = val(parts[0], width);
		const th = parts[1] ? val(parts[1], height) : tw;
		if (!Number.isFinite(tw) || !Number.isFinite(th) || tw <= 0 || th <= 0) return null;
		if (tw >= width && th >= height) return null;
		return [tw, th];
	}

	function paintBox(
		ctx: CanvasRenderingContext2D,
		e: CaptureEntry,
		x: number,
		y: number,
		bgOnly: boolean
	): void {
		if (e.bg) {
			ctx.fillStyle = e.bg;
			path(ctx, x, y, e.w, e.h, e.radius);
			ctx.fill();
		}
		const layers = e.layers ?? [];
		for (let i = layers.length - 1; i >= 0; i--) {
			const L = layers[i]!;
			if (L.kind === "url") {
				if (bgOnly) continue;
				const img = bgImage(L.url!);
				if (!img || !img.complete || !img.naturalWidth || imageVerdict(img, doc) !== true) continue;
				ctx.save();
				path(ctx, x, y, e.w, e.h, e.radius);
				ctx.clip();
				const size = (e.bgSize || "auto").split(",")[0]!.trim();
				if (size === "cover" || size === "contain") cover(ctx, img, x, y, e.w, e.h, size, e.bgPos);
				else if (size === "auto" || size === "auto auto") {
					const pat = ctx.createPattern(img, "repeat");
					if (pat) {
						ctx.fillStyle = pat;
						ctx.translate(x, y);
						ctx.fillRect(0, 0, e.w, e.h);
					}
				} else cover(ctx, img, x, y, e.w, e.h, "fill");
				ctx.restore();
				continue;
			}
			const tile = tileSize(e.bgSize, e.w, e.h);
			if (tile) {
				const c = tileColour(L.raw, tile[0], tile[1]);
				if (!c) continue;
				ctx.fillStyle = c;
				path(ctx, x, y, e.w, e.h, e.radius);
				ctx.fill();
			} else fillGradient(ctx, L.raw, x, y, e.w, e.h, e.radius);
		}
		if (e.border) {
			const hw = e.border.w / 2;
			ctx.strokeStyle = e.border.c;
			ctx.lineWidth = e.border.w;
			path(
				ctx,
				x + hw,
				y + hw,
				e.w - e.border.w,
				e.h - e.border.w,
				e.radius?.map((r) => Math.max(0, r - hw))
			);
			ctx.stroke();
		}
	}

	function paintText(ctx: CanvasRenderingContext2D, e: CaptureEntry, x: number, y: number): void {
		// Ink bar: glyph ink covers roughly a weight-dependent share of the
		// x-height band. One bar per line box, centred on the x-height.
		const dx = x - e.x;
		const dy = y - e.y;
		const fp = e.fontPx!;
		const band = fp * 0.62;
		const coverage = 0.42 + Math.min(Math.max((e.weight! - 400) / 300, -0.3), 1) * 0.22;
		let fill: string | CanvasGradient = e.color!;
		if (e.gradText) {
			const b = e.gradText.box;
			const made = gradient(ctx, e.gradText.raw, b.x + dx, b.y + dy, b.w, b.h);
			if (made && !made.ellipse) fill = made.g;
		}
		ctx.fillStyle = fill;
		ctx.globalAlpha = e.alpha * coverage;
		const b = e.bars!;
		for (let i = 0; i < b.length; i += 4) {
			const ly = b[i + 1]! + dy;
			const lh = b[i + 3]!;
			ctx.fillRect(b[i]! + dx, ly + (lh - band) / 2 + fp * 0.04, b[i + 2]!, band);
		}
	}

	function svgKey(el: Element, width: number, height: number): string {
		const st = w.getComputedStyle(el);
		return `${Math.round(width)}x${Math.round(height)}|${st.color}|${st.fill}|${st.stroke}`;
	}

	/** Inline `<use>` targets that live outside the SVG (icon sprites). */
	function inlineUses(src: Element, clone: Element): void {
		const uses = clone.querySelectorAll("use");
		if (!uses.length) return;
		let defs: Element | null = null;
		const added = new Set<string>();
		for (const u of uses) {
			const href = u.getAttribute("href") ?? u.getAttribute("xlink:href") ?? "";
			if (!href.startsWith("#") || added.has(href)) continue;
			const id = href.slice(1);
			const target = doc.getElementById(id);
			if (!target || src.contains(target)) continue;
			defs ??= clone.insertBefore(doc.createElementNS(SVG_NS, "defs"), clone.firstChild);
			defs.appendChild(target.cloneNode(true));
			added.add(href);
		}
	}

	function serialiseSvg(el: Element, width: number, height: number): string {
		const clone = el.cloneNode(true) as Element;
		const from = [el, ...el.querySelectorAll("*")];
		const to = [clone, ...clone.querySelectorAll("*")];
		for (let i = 0; i < from.length && i < to.length; i++) {
			const cs = w.getComputedStyle(from[i]!);
			const style = (to[i] as SVGElement | HTMLElement).style;
			if (!style) continue;
			for (const p of SVG_PROPS) {
				const v = cs.getPropertyValue(p);
				if (v) style.setProperty(p, v);
			}
		}
		clone.setAttribute("xmlns", SVG_NS);
		clone.setAttribute("width", String(width));
		clone.setAttribute("height", String(height));
		(clone as SVGElement).style.setProperty("overflow", "hidden");
		inlineUses(el, clone);
		return new w.XMLSerializer().serializeToString(clone);
	}

	/** The cached raster of an inline SVG; starts rasterising it on first use. */
	function svgRaster(el: Element, width: number, height: number): HTMLCanvasElement | null {
		const key = svgKey(el, width, height);
		const known = svgs.get(el);
		if (known && known.key === key) return known.state === "ready" ? known.canvas : null;
		const entry: SvgRaster = { key, state: "pending", canvas: null };
		svgs.set(el, entry);
		let url: string;
		try {
			url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialiseSvg(el, width, height))}`;
		} catch {
			entry.state = "failed";
			return null;
		}
		const img = new w.Image();
		img.decoding = "async";
		const settle = (ok: boolean) => {
			if (svgs.get(el) !== entry) return;
			if (ok) {
				const k = Math.min(SVG_SCALE, SVG_MAX_SIDE / Math.max(width, height));
				const c = doc.createElement("canvas");
				c.width = Math.max(1, Math.round(width * k));
				c.height = Math.max(1, Math.round(height * k));
				const x = c.getContext("2d", { willReadFrequently: true });
				try {
					if (!x) throw new Error("no 2d");
					x.drawImage(img, 0, 0, c.width, c.height);
					// A raster that tainted its own canvas is never drawn into the capture.
					x.getImageData(0, 0, 1, 1);
					entry.canvas = c;
					entry.state = "ready";
				} catch {
					entry.state = "failed";
				}
			} else entry.state = "failed";
			options.onAsset?.();
		};
		img.addEventListener("load", () => settle(true), { once: true });
		img.addEventListener("error", () => settle(false), { once: true });
		img.src = url;
		return null;
	}

	function paintEntry(
		ctx: CanvasRenderingContext2D,
		e: CaptureEntry,
		x: number,
		y: number,
		bgOnly: boolean,
		scale: number
	): void {
		ctx.globalAlpha = e.alpha;
		if (e.blur) ctx.filter = `blur(${(e.blur * scale).toFixed(2)}px)`;
		if (e.kind === "box") paintBox(ctx, e, x, y, bgOnly);
		else if (bgOnly) {
			/* backgrounds only */
		} else if (e.kind === "text") paintText(ctx, e, x, y);
		else if (e.kind === "image") {
			const img = e.img!;
			if (imageVerdict(img, doc) === true) {
				ctx.save();
				path(ctx, x, y, e.w, e.h, e.radius);
				ctx.clip();
				cover(ctx, img, x, y, e.w, e.h, e.fit || "fill");
				ctx.restore();
			}
			// An image that cannot be read leaves its box entry: the background colour.
		} else if (e.kind === "svg") {
			const raster = svgRaster(e.node as Element, e.w, e.h);
			if (raster) ctx.drawImage(raster, x, y, e.w, e.h);
		}
		if (e.blur) ctx.filter = "none";
	}

	function paint(
		target: HTMLCanvasElement,
		rect: GlassRect,
		scale: number,
		glass?: GlassBackdropView | null
	): CapturePaintResult {
		stamp++;
		const ctx = target.getContext("2d");
		const result: CapturePaintResult = { mode: "full", drawn: 0, scrolls: false };
		if (!ctx) return result;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.globalAlpha = 1;
		ctx.filter = "none";
		ctx.fillStyle = root.bg;
		ctx.fillRect(0, 0, target.width, target.height);
		ctx.setTransform(scale, 0, 0, scale, -rect.x * scale, -rect.y * scale);
		if (root.layers.length) {
			const de = doc.documentElement;
			const e = {
				kind: "box",
				node: de,
				x: 0,
				y: 0,
				w: Math.max(de.scrollWidth, w.innerWidth),
				h: Math.max(de.scrollHeight, w.innerHeight),
				clip: null,
				clipAnchor: null,
				fixed: false,
				anchor: null,
				alpha: 1,
				blur: 0,
				layers: root.layers,
			} satisfies CaptureEntry;
			paintBox(ctx, e, 0, 0, false);
		}

		// Only what is behind the glass: entries before its marker in paint order.
		const host = glass?.host ?? null;
		const limit = (host && markers.get(host)) ?? list.length;
		const unmarked = host && !markers.has(host) ? host : null;
		const sx = w.scrollX;
		const sy = w.scrollY;
		const hits: [CaptureEntry, number, number][] = [];
		for (let i = 0; i < limit; i++) {
			const e = list[i]!;
			if (e.kind === "host") continue;
			let ex = e.x;
			let ey = e.y;
			if (e.fixed) {
				ex += sx;
				ey += sy;
			}
			if (e.anchor) {
				const [dx, dy] = resolveAnchor(e.anchor);
				ex += dx;
				ey += dy;
			}
			const m = e.blur * 2;
			if (
				ex - m > rect.x + rect.width ||
				ey - m > rect.y + rect.height ||
				ex + e.w + m < rect.x ||
				ey + e.h + m < rect.y
			)
				continue;
			if (unmarked && unmarked.contains(e.node)) continue;
			if (e.fixed || e.anchor || e.clipAnchor) result.scrolls = true;
			hits.push([e, ex, ey]);
		}
		let draw = hits;
		if (hits.length > cap) {
			draw = hits.filter((h) => h[0].kind === "box");
			result.mode = "backgrounds";
			if (draw.length > cap) {
				result.mode = "flat";
				draw = [];
			}
		}
		const bgOnly = result.mode !== "full";
		let current: Rect | null | undefined = undefined;
		let saved = false;
		for (const [e, x, y] of draw) {
			if (e.clip !== current) {
				if (saved) ctx.restore();
				saved = false;
				current = e.clip;
				if (e.clip) {
					let cx = e.clip.x;
					let cy = e.clip.y;
					if (e.fixed) {
						cx += sx;
						cy += sy;
					}
					if (e.clipAnchor) {
						const [dx, dy] = resolveAnchor(e.clipAnchor);
						cx += dx;
						cy += dy;
					}
					ctx.save();
					saved = true;
					ctx.beginPath();
					ctx.rect(cx, cy, e.clip.w, e.clip.h);
					ctx.clip();
				}
			}
			paintEntry(ctx, e, x, y, bgOnly, scale);
		}
		if (saved) ctx.restore();
		ctx.globalAlpha = 1;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		result.drawn = draw.length;
		return result;
	}

	return {
		get entries() {
			return list;
		},
		get stats() {
			return stats;
		},
		get ready() {
			return ready;
		},
		get building() {
			return run !== null;
		},
		build,
		buildNow,
		paint,
		forgetSvg(svg) {
			svgs.delete(svg);
		},
		cancel,
	};
}

// ---- the shared, observed capture ------------------------------------------------

interface Subscriber {
	mode: GlassRefresh;
	invalidate: (() => void) | null;
	/** The view's canvas, and where it sat (document px) when last painted. */
	canvas: HTMLCanvasElement | null;
	at: [number, number] | null;
	scrolls: boolean;
	queued: boolean;
	/** A manual refresh waits for the rebuild in progress. */
	wantsBuild: boolean;
}

interface Shared {
	doc: Document;
	capture: PageCapture;
	refs: number;
	subs: Set<Subscriber>;
	/** The page changed since the list was built. */
	stale: boolean;
	/** Why the build in progress (or the next one) runs. */
	reasons: Set<GlassRefresh>;
	/** Changes arrived while building: build again once it finishes. */
	again: boolean;
	firstPoke: number;
	lastLive: number;
	settleTimer: number;
	liveTimer: number;
	scrollTimer: number;
	raf: number;
	running: Map<EventTarget, Set<string>>;
	teardown: () => void;
}

const shared = new WeakMap<Document, Shared>();

function ignored(node: Node | null): boolean {
	const el = node && (node.nodeType === 1 ? (node as Element) : node.parentElement);
	return !!el?.closest("[data-glass-host], [data-glass-ignore]");
}

function has(sh: Shared, mode: GlassRefresh): boolean {
	for (const s of sh.subs) if (s.mode === mode) return true;
	return false;
}

/** Repaint a subscriber on the next frame (at most once per frame). */
function queue(sh: Shared, sub: Subscriber): void {
	sub.queued = true;
	if (sh.raf) return;
	const w = view(sh.doc);
	sh.raf = w.requestAnimationFrame(() => {
		sh.raf = 0;
		for (const s of sh.subs) {
			if (!s.queued) continue;
			s.queued = false;
			s.invalidate?.();
		}
	});
}

function startBuild(sh: Shared, reason: GlassRefresh): void {
	sh.reasons.add(reason);
	if (sh.capture.building) {
		sh.again = true;
		return;
	}
	sh.stale = false;
	sh.again = false;
	const reasons = new Set(sh.reasons);
	sh.reasons.clear();
	if (reasons.has("live")) sh.lastLive = now(sh.doc);
	sh.capture.build(() => built(sh, reasons));
}

function built(sh: Shared, reasons: Set<GlassRefresh>): void {
	if (!shared.has(sh.doc) || shared.get(sh.doc) !== sh) return;
	for (const s of sh.subs) {
		const due =
			s.wantsBuild ||
			s.mode === "live" ||
			(s.mode === "settle" && (reasons.has("settle") || reasons.has("live")));
		if (s.mode === "manual" && !s.wantsBuild) continue;
		if (due) {
			s.wantsBuild = false;
			queue(sh, s);
		}
	}
	// Elements that left the page never send their end event.
	for (const el of sh.running.keys()) if (!(el as Node).isConnected) sh.running.delete(el);
	if (sh.again) {
		sh.again = false;
		poke(sh);
	} else if (sh.running.size && has(sh, "live")) poke(sh);
}

/** Something on the page changed: schedule rebuilds for the modes that follow it. */
function poke(sh: Shared): void {
	sh.stale = true;
	if (sh.capture.building) {
		sh.again = true;
		return;
	}
	const w = view(sh.doc);
	const t = now(sh.doc);
	if (has(sh, "settle")) {
		if (!sh.settleTimer) sh.firstPoke = t;
		else w.clearTimeout(sh.settleTimer);
		const wait = Math.min(SETTLE_QUIET_MS, Math.max(0, sh.firstPoke + SETTLE_MAX_WAIT_MS - t));
		sh.settleTimer = w.setTimeout(() => {
			sh.settleTimer = 0;
			startBuild(sh, "settle");
		}, wait);
	}
	if (has(sh, "live") && !sh.liveTimer) {
		const wait = Math.max(0, sh.lastLive + 1000 / LIVE_HZ - t);
		sh.liveTimer = w.setTimeout(() => {
			sh.liveTimer = 0;
			startBuild(sh, "live");
		}, wait);
	}
}

/** The page scrolled: repaint the views whose backdrop a scroll can change. */
function scrolled(sh: Shared): void {
	const w = view(sh.doc);
	const moved = (s: Subscriber) => {
		if (s.scrolls) return true;
		if (!s.canvas || !s.at) return false;
		const r = s.canvas.getBoundingClientRect();
		return (
			Math.abs(r.left + w.scrollX - s.at[0]) > 0.5 || Math.abs(r.top + w.scrollY - s.at[1]) > 0.5
		);
	};
	let settling = false;
	for (const s of sh.subs) {
		if (s.mode === "live") {
			if (moved(s)) queue(sh, s);
		} else if (s.mode === "settle") settling = true;
	}
	if (!settling) return;
	if (sh.scrollTimer) w.clearTimeout(sh.scrollTimer);
	sh.scrollTimer = w.setTimeout(() => {
		sh.scrollTimer = 0;
		for (const s of sh.subs) if (s.mode === "settle" && moved(s)) queue(sh, s);
	}, SCROLL_QUIET_MS);
}

function acquire(doc: Document): Shared {
	const existing = shared.get(doc);
	if (existing) {
		existing.refs++;
		return existing;
	}
	const w = view(doc);
	const sh = {} as Shared;
	const capture = createPageCapture(doc, {
		// A late image or SVG raster: repaint (no rebuild) the views showing the page.
		onAsset: () => {
			for (const s of sh.subs) if (s.mode !== "manual") queue(sh, s);
		},
	});
	const onChange = () => poke(sh);
	const onScroll = () => scrolled(sh);
	const onRun = (e: Event) => {
		if (ignored(e.target as Node)) return;
		const key = (e as TransitionEvent).propertyName ?? (e as AnimationEvent).animationName ?? "";
		const set = sh.running.get(e.target!) ?? new Set<string>();
		set.add(key);
		sh.running.set(e.target!, set);
		poke(sh);
	};
	const onEnd = (e: Event) => {
		if (ignored(e.target as Node)) return;
		const key = (e as TransitionEvent).propertyName ?? (e as AnimationEvent).animationName ?? "";
		const set = sh.running.get(e.target!);
		set?.delete(key);
		if (set && !set.size) sh.running.delete(e.target!);
		poke(sh);
	};
	const mo =
		typeof w.MutationObserver !== "undefined"
			? new w.MutationObserver((records) => {
					let changed = false;
					for (const r of records) {
						const target = r.target;
						const el = target.nodeType === 1 ? (target as Element) : target.parentElement;
						// An inline SVG that changed is rasterised again.
						let svg = el?.closest("svg") ?? null;
						while (svg?.parentElement?.closest("svg")) svg = svg.parentElement.closest("svg");
						if (svg) capture.forgetSvg(svg);
						if (r.type === "attributes" && target === doc.documentElement) changed = true;
						else if (!ignored(target)) changed = true;
					}
					if (changed) poke(sh);
				})
			: null;
	mo?.observe(doc.body, {
		attributes: true,
		childList: true,
		characterData: true,
		subtree: true,
	});
	// The theme class lives on the root, outside the body.
	mo?.observe(doc.documentElement, { attributes: true });
	const ro = typeof w.ResizeObserver !== "undefined" ? new w.ResizeObserver(onChange) : null;
	ro?.observe(doc.documentElement);
	const scrollOpts = { capture: true, passive: true } as const;
	doc.addEventListener("scroll", onScroll, scrollOpts);
	doc.addEventListener("load", onChange, true);
	const events: [string, (e: Event) => void][] = [
		["transitionrun", onRun],
		["animationstart", onRun],
		["transitionend", onEnd],
		["transitioncancel", onEnd],
		["animationend", onEnd],
		["animationcancel", onEnd],
	];
	for (const [type, fn] of events) doc.addEventListener(type, fn, true);
	let alive = true;
	doc.fonts?.ready?.then(() => {
		if (alive) poke(sh);
	});

	Object.assign(sh, {
		doc,
		capture,
		refs: 1,
		subs: new Set<Subscriber>(),
		stale: true,
		reasons: new Set<GlassRefresh>(),
		again: false,
		firstPoke: 0,
		lastLive: -Infinity,
		settleTimer: 0,
		liveTimer: 0,
		scrollTimer: 0,
		raf: 0,
		running: new Map(),
		teardown: () => {
			alive = false;
			mo?.disconnect();
			ro?.disconnect();
			doc.removeEventListener("scroll", onScroll, scrollOpts);
			doc.removeEventListener("load", onChange, true);
			for (const [type, fn] of events) doc.removeEventListener(type, fn, true);
			for (const t of [sh.settleTimer, sh.liveTimer, sh.scrollTimer]) if (t) w.clearTimeout(t);
			if (sh.raf) w.cancelAnimationFrame(sh.raf);
			capture.cancel();
			sh.subs.clear();
			sh.running.clear();
		},
	} satisfies Shared);
	shared.set(doc, sh);
	// The first build starts now; its first slice runs synchronously.
	startBuild(sh, "settle");
	return sh;
}

/** Live page captures (tests). */
export function pageCaptureRefs(doc: Document): number {
	return shared.get(doc)?.refs ?? 0;
}

/**
 * A page backdrop for one glass view: the engine resolves `backdrop: "page"`
 * to one of these. All views of a document share one capture; the last
 * `release()` disconnects its observers and drops the display list.
 */
export function pageBackdrop(doc: Document, refresh: GlassRefresh = "settle"): GlassPageProvider {
	const sh = acquire(doc);
	const sub: Subscriber = {
		mode: refresh,
		invalidate: null,
		canvas: null,
		at: null,
		scrolls: false,
		queued: false,
		wantsBuild: false,
	};
	sh.subs.add(sub);
	let released = false;
	return {
		get mode() {
			return sub.mode;
		},
		paint(target, rect, scale, glass) {
			if (released || !sh.capture.ready) return false;
			const r = sh.capture.paint(target, rect, scale, glass);
			sub.canvas = glass?.canvas ?? null;
			if (sub.canvas) {
				const w = view(doc);
				const at = sub.canvas.getBoundingClientRect();
				sub.at = [at.left + w.scrollX, at.top + w.scrollY];
			}
			sub.scrolls = r.scrolls;
			return true;
		},
		subscribe(invalidate) {
			sub.invalidate = invalidate;
			// The list may have been built before this view subscribed.
			if (sh.capture.ready && !released) queue(sh, sub);
			return () => {
				if (sub.invalidate === invalidate) sub.invalidate = null;
			};
		},
		setRefresh(mode) {
			if (released || mode === sub.mode) return;
			sub.mode = mode;
			if (mode !== "manual" && sh.stale) poke(sh);
		},
		refresh() {
			if (released) return;
			if (sh.stale || sh.capture.building || !sh.capture.ready) {
				sub.wantsBuild = true;
				startBuild(sh, "manual");
			} else queue(sh, sub);
		},
		release() {
			if (released) return;
			released = true;
			sub.invalidate = null;
			sh.subs.delete(sub);
			if (--sh.refs <= 0) {
				sh.teardown();
				shared.delete(doc);
			}
		},
	};
}
