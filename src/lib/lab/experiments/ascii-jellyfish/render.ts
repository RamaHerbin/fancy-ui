/**
 * Glyph renderer: samples the creature into a per-cell density field, maps
 * density to a monospace ramp, blits pre-rendered glyph tiles from an atlas,
 * then adds a cheap blurred copy with 'lighter' compositing for the glow.
 */
import { DOME_FLAT, SEGMENTS, bellScale, rimLevel, type Jelly } from "./sim.js";

export const RAMP = " .:-=+*#%@";
const LEVELS = RAMP.length;
const BANDS = 8;
const FIELD = "#021316";

function smooth(e0: number, e1: number, x: number): number {
	const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
	return t * t * (3 - 2 * t);
}

function hexToRgb(hex: string): [number, number, number] {
	const n = parseInt(hex.slice(1), 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Core-to-fringe palette: pale aqua heart, teal body, then the fringe hue. */
function bandColours(fringe: string): string[] {
	const f = hexToRgb(fringe);
	const stops: Array<[number, [number, number, number]]> = [
		[0, [226, 255, 249]],
		[0.28, [104, 240, 218]],
		[0.52, [34, 178, 190]],
		[0.78, f],
		[1, [Math.round(f[0] * 0.55), Math.round(f[1] * 0.45), Math.round(f[2] * 0.75)]],
	];
	const out: string[] = [];
	for (let b = 0; b < BANDS; b++) {
		const t = b / (BANDS - 1);
		let i = 0;
		while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
		const [t0, c0] = stops[i];
		const [t1, c1] = stops[i + 1];
		const u = (t - t0) / (t1 - t0);
		const c = c0.map((v, k) => Math.round(v + (c1[k] - v) * u));
		out.push(`rgb(${c[0]},${c[1]},${c[2]})`);
	}
	return out;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
	const c = document.createElement("canvas");
	c.width = Math.max(1, w);
	c.height = Math.max(1, h);
	return c;
}

export class GlyphField {
	cols = 0;
	rows = 0;
	/** Cell size in device pixels (integers so tiles sit on the pixel grid). */
	cw = 8;
	ch = 14;
	/** Cell size in CSS pixels. */
	cwC = 8;
	chC = 14;
	dpr = 1;
	density = new Float32Array(0);
	fringe = new Float32Array(0);
	private atlas: HTMLCanvasElement | null = null;
	private blurA: HTMLCanvasElement | null = null;
	private blurB: HTMLCanvasElement | null = null;
	private snow: Float32Array = new Float32Array(0);

	resize(wCss: number, hCss: number, dpr: number, cellCss: number, fringe: string): void {
		this.dpr = dpr;
		this.cw = Math.max(4, Math.round(cellCss * dpr));
		this.ch = Math.round(this.cw * 1.75);
		this.cwC = this.cw / dpr;
		this.chC = this.ch / dpr;
		const W = Math.round(wCss * dpr);
		const H = Math.round(hCss * dpr);
		this.cols = Math.ceil(W / this.cw);
		this.rows = Math.ceil(H / this.ch);
		this.density = new Float32Array(this.cols * this.rows);
		this.fringe = new Float32Array(this.cols * this.rows);
		this.blurA = makeCanvas(Math.ceil(W / 4), Math.ceil(H / 4));
		this.blurB = makeCanvas(Math.ceil(W / 12), Math.ceil(H / 12));
		this.buildAtlas(fringe);
		// drifting specks: x, y (0..1), depth, phase
		const n = Math.round((this.cols * this.rows) / 110);
		this.snow = new Float32Array(n * 4);
		let s = 1234567;
		const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
		for (let i = 0; i < n; i++) {
			this.snow[i * 4] = rnd();
			this.snow[i * 4 + 1] = rnd();
			this.snow[i * 4 + 2] = 0.3 + rnd() * 0.7;
			this.snow[i * 4 + 3] = rnd() * 6.283;
		}
	}

	private buildAtlas(fringe: string): void {
		const { cw, ch } = this;
		const cols = LEVELS + 2; // ramp + two inverse (lit block) tiles
		const atlas = makeCanvas(cw * cols, ch * BANDS);
		const g = atlas.getContext("2d");
		if (!g) return;
		const colours = bandColours(fringe);
		g.font = `600 ${Math.round(ch * 0.74)}px ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace`;
		g.textAlign = "center";
		g.textBaseline = "middle";
		for (let b = 0; b < BANDS; b++) {
			for (let l = 1; l < LEVELS; l++) {
				g.globalAlpha = 0.5 + (0.5 * l) / (LEVELS - 1);
				g.fillStyle = colours[b];
				g.fillText(RAMP[l], l * cw + cw / 2, b * ch + ch * 0.54);
			}
			for (let v = 0; v < 2; v++) {
				const x = (LEVELS + v) * cw;
				const y = b * ch;
				const inset = Math.max(1, Math.round(cw * 0.06));
				g.globalAlpha = v === 0 ? 0.72 : 0.92;
				g.fillStyle = colours[b];
				g.fillRect(x + inset, y + inset, cw - inset * 2, ch - inset * 2);
				g.globalAlpha = 1;
				g.fillStyle = FIELD;
				g.fillText(v === 0 ? "%" : "@", x + cw / 2, y + ch * 0.54);
			}
		}
		g.globalAlpha = 1;
		this.atlas = atlas;
	}

	private put(idx: number, d: number, f: number): void {
		const cur = this.density[idx];
		if (d > cur) {
			this.density[idx] = Math.min(1, d + cur * 0.25);
			this.fringe[idx] = f;
		} else {
			this.density[idx] = Math.min(1, cur + d * 0.25);
		}
	}

	private stampBell(j: Jelly): void {
		const { cols, rows, cwC, chC } = this;
		const R = j.R;
		const { sx, sy } = bellScale(j.k);
		const hx = Math.sin(j.a);
		const hy = -Math.cos(j.a);
		const ex = -hy;
		const ey = hx;
		const reach = R * 1.35;
		const c0 = Math.max(0, Math.floor((j.x - reach) / cwC));
		const c1 = Math.min(cols - 1, Math.ceil((j.x + reach) / cwC));
		const r0 = Math.max(0, Math.floor((j.y - reach) / chC));
		const r1 = Math.min(rows - 1, Math.ceil((j.y + reach) / chC));
		const tick = Math.floor(j.time * 7);
		for (let r = r0; r <= r1; r++) {
			const py = (r + 0.5) * chC - j.y;
			for (let c = c0; c <= c1; c++) {
				const px = (c + 0.5) * cwC - j.x;
				const xs = (px * ex + py * ey) / (R * sx);
				const ys = (px * hx + py * hy) / (R * sy * DOME_FLAT);
				const rad = Math.hypot(xs, ys);
				const th = Math.atan2(xs, ys);
				// the dome's own lobes bunch up and deepen at peak contraction
				const scallop =
					1 +
					0.045 * (1 + 1.2 * j.k) * Math.cos((14 + 4 * j.k) * th) * smooth(0.5, 1.3, Math.abs(th));
				const rim = rimLevel(xs, j.k);
				const d = Math.max(rad - scallop, rim - ys);
				if (d > 0.18) continue;
				const idx = r * cols + c;
				const n = hash(idx, tick);
				if (d > 0) {
					// sparse violet halo just outside the margin
					if (n > 0.55) this.put(idx, 0.2 * (1 - d / 0.18), 0.95);
					continue;
				}
				const edge = (1 - smooth(0, 0.22, -d)) ** 1.4;
				// translucent dome: lambert from the upper left plus a fresnel rim
				const z = Math.sqrt(Math.max(0, 1 - rad * rad));
				const lambert = Math.max(0, -0.4 * xs + 0.55 * ys + 0.73 * z);
				const fresnel = (1 - z) ** 2;
				const crown = smooth(0.35, 0.95, ys) * 0.18;
				const th2 = Math.atan2(xs, ys + 0.05);
				const lobes = Math.exp(-(((rad - 0.5) / 0.1) ** 2)) * (0.5 + 0.5 * Math.cos(4 * th2));
				const canal = Math.abs(Math.cos(4 * th)) ** 24 * 0.3 * smooth(0.15, 0.45, rad);
				const hollow = (1 - smooth(-0.1, 0.3, ys)) * (1 - edge) * 0.22;
				// slow texture in the bell's polar frame: rings that follow the
				// dome's curvature, plus faint meridians, both drifting with it
				const tex =
					Math.sin(rad * 15 - j.time * 1.3) * smooth(0.12, 0.4, rad) +
					0.45 * Math.sin(th * 9 + rad * 5 + j.time * 0.4);
				// subumbrella: the underside near the margin is darker, so the
				// opening reads as a hollow dome rather than a ball at any tilt
				const under = 1 - smooth(rim, rim + 0.42, ys);
				const lip = Math.exp(-(((ys - rim) / 0.06) ** 2)) * smooth(0.2, 0.7, Math.abs(xs));
				let dens =
					0.06 +
					0.42 * lambert +
					0.45 * fresnel +
					0.35 * edge +
					0.55 * lobes +
					canal +
					crown -
					hollow +
					tex * 0.12;
				dens = dens * (1 - 0.4 * under) + 0.3 * lip;
				dens += (n - 0.5) * 0.28;
				const fr = 0.04 + 0.62 * smooth(0.3, 1.05, rad) * (1 - lobes * 0.6) + 0.12 * edge;
				this.put(idx, Math.max(0.06, Math.min(1, dens)), Math.min(1, fr));
			}
		}
	}

	private stampChains(j: Jelly): void {
		const { cols, rows, cwC, chC } = this;
		const R = j.R;
		const tick = Math.floor(j.time * 7);
		for (const ch of j.chains) {
			const base = ch.oral ? Math.max(cwC * 1.4, R * 0.11) : Math.max(cwC * 0.9, R * 0.06);
			for (let i = 1; i < SEGMENTS; i++) {
				const t = i / (SEGMENTS - 1);
				const ax = ch.px[i - 1];
				const ay = ch.py[i - 1];
				const bx = ch.px[i];
				const by = ch.py[i];
				const frill = ch.oral ? 0.75 + 0.4 * Math.sin(i * 1.3 + j.time * 2.2 + ch.phase) : 1;
				const rad = base * (1 - 0.55 * t) * frill;
				const soft = cwC * 0.7;
				const pad = rad + soft;
				const c0 = Math.max(0, Math.floor((Math.min(ax, bx) - pad) / cwC));
				const c1 = Math.min(cols - 1, Math.floor((Math.max(ax, bx) + pad) / cwC));
				const r0 = Math.max(0, Math.floor((Math.min(ay, by) - pad) / chC));
				const r1 = Math.min(rows - 1, Math.floor((Math.max(ay, by) + pad) / chC));
				if (c0 > c1 || r0 > r1) continue;
				const vx = bx - ax;
				const vy = by - ay;
				const vv = vx * vx + vy * vy || 1e-6;
				const glow = (ch.oral ? 0.78 : 0.88) - 0.5 * t;
				const fr = ch.oral ? 0.22 + 0.55 * t : 0.4 + 0.6 * t;
				for (let r = r0; r <= r1; r++) {
					const py = (r + 0.5) * chC;
					for (let c = c0; c <= c1; c++) {
						const px = (c + 0.5) * cwC;
						const h = Math.min(1, Math.max(0, ((px - ax) * vx + (py - ay) * vy) / vv));
						const dx = px - ax - vx * h;
						const dy = py - ay - vy * h;
						const dist = Math.sqrt(dx * dx + dy * dy);
						if (dist > pad) continue;
						const idx = r * cols + c;
						const n = hash(idx, tick);
						const core = 1 - smooth(rad * 0.25, pad, dist);
						// ragged ribbon: the noise opens holes away from the spine
						const dens = core * glow * (0.45 + 0.75 * n * (0.4 + core));
						if (dens > 0.03) this.put(idx, dens, fr);
					}
				}
			}
		}
	}

	private stampRings(j: Jelly): void {
		const { cols, rows, cwC, chC } = this;
		for (const ring of j.rings) {
			const life = ring.age / 1.6;
			const radius = j.R * (0.9 + ring.age * 3.2);
			const width = cwC * 1.6;
			const strength = 0.42 * (1 - life) ** 1.5;
			const pad = radius + width;
			const c0 = Math.max(0, Math.floor((ring.x - pad) / cwC));
			const c1 = Math.min(cols - 1, Math.ceil((ring.x + pad) / cwC));
			const r0 = Math.max(0, Math.floor((ring.y - pad) / chC));
			const r1 = Math.min(rows - 1, Math.ceil((ring.y + pad) / chC));
			for (let r = r0; r <= r1; r++) {
				const dy = (r + 0.5) * chC - ring.y;
				for (let c = c0; c <= c1; c++) {
					const dx = (c + 0.5) * cwC - ring.x;
					const off = Math.abs(Math.hypot(dx, dy) - radius);
					if (off > width) continue;
					this.put(r * cols + c, strength * (1 - off / width), 0.7 + life * 0.3);
				}
			}
		}
	}

	/** A faint glyph ring where the pointer is, so the threat is visible. */
	private stampPointer(j: Jelly, seconds: number): void {
		if (j.ptrGlow < 0.02) return;
		const { cols, rows, cwC, chC } = this;
		const radius = Math.max(cwC * 3.2, j.R * 0.26) * (1 + 0.06 * Math.sin(seconds * 5));
		const width = cwC * 0.9;
		const pad = radius + width;
		const c0 = Math.max(0, Math.floor((j.ptrX - pad) / cwC));
		const c1 = Math.min(cols - 1, Math.ceil((j.ptrX + pad) / cwC));
		const r0 = Math.max(0, Math.floor((j.ptrY - pad) / chC));
		const r1 = Math.min(rows - 1, Math.ceil((j.ptrY + pad) / chC));
		const strength = 0.62 * j.ptrGlow;
		for (let r = r0; r <= r1; r++) {
			const dy = (r + 0.5) * chC - j.ptrY;
			for (let c = c0; c <= c1; c++) {
				const dx = (c + 0.5) * cwC - j.ptrX;
				const off = Math.abs(Math.hypot(dx, dy) - radius);
				if (off > width) continue;
				this.put(r * cols + c, strength * (1 - off / width), 0.9);
			}
		}
		const pc = Math.floor(j.ptrX / cwC);
		const pr = Math.floor(j.ptrY / chC);
		if (pc >= 0 && pc < cols && pr >= 0 && pr < rows) this.put(pr * cols + pc, strength, 0.85);
	}

	private stampSnow(seconds: number): void {
		const { cols, rows, snow } = this;
		for (let i = 0; i < snow.length; i += 4) {
			const z = snow[i + 2];
			const ph = snow[i + 3];
			const x = (snow[i] + Math.sin(seconds * 0.11 * z + ph) * 0.015 + 1) % 1;
			const y = (snow[i + 1] - seconds * 0.008 * z + 10) % 1;
			const c = Math.floor(x * cols);
			const r = Math.floor(y * rows);
			const tw = 0.5 + 0.5 * Math.sin(seconds * 1.3 + ph * 3);
			this.put(r * cols + c, 0.05 + 0.13 * z * tw, 0.75 + 0.25 * (1 - z));
		}
	}

	draw(ctx: CanvasRenderingContext2D, j: Jelly, glow: number, seconds: number): void {
		const { atlas, blurA, blurB, cols, rows, cw, ch, density, fringe } = this;
		if (!atlas || !blurA || !blurB) return;
		density.fill(0);
		this.stampSnow(seconds);
		this.stampRings(j);
		this.stampPointer(j, seconds);
		this.stampChains(j);
		this.stampBell(j);

		// The field and its grid are CSS backgrounds; the canvas only carries light.
		const W = ctx.canvas.width;
		const H = ctx.canvas.height;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.globalCompositeOperation = "source-over";
		ctx.globalAlpha = 1;
		ctx.clearRect(0, 0, W, H);
		for (let r = 0; r < rows; r++) {
			for (let c = 0; c < cols; c++) {
				const idx = r * cols + c;
				const d = density[idx];
				if (d < 0.04) continue;
				const f = Math.min(1, fringe[idx] + (1 - d) * 0.22);
				const band = Math.min(BANDS - 1, Math.floor(f * BANDS));
				let tile: number;
				if (d > 0.9 && band <= 2) tile = d > 0.96 ? LEVELS + 1 : LEVELS;
				else tile = Math.min(LEVELS - 1, 1 + Math.floor(d * (LEVELS - 1)));
				ctx.drawImage(atlas, tile * cw, band * ch, cw, ch, c * cw, r * ch, cw, ch);
			}
		}
		if (glow <= 0) return;

		// Glow: downsample twice, fold the wide blur into the tight one, then add
		// the result back once with 'lighter' so only one full-size pass is paid.
		const a = blurA.getContext("2d");
		const b = blurB.getContext("2d");
		if (!a || !b) return;
		a.globalCompositeOperation = "source-over";
		a.globalAlpha = 1;
		a.clearRect(0, 0, blurA.width, blurA.height);
		a.drawImage(ctx.canvas, 0, 0, blurA.width, blurA.height);
		b.clearRect(0, 0, blurB.width, blurB.height);
		b.drawImage(blurA, 0, 0, blurB.width, blurB.height);
		a.globalAlpha = 0.45;
		a.globalCompositeOperation = "copy";
		a.drawImage(blurA, 0, 0);
		a.globalCompositeOperation = "lighter";
		a.globalAlpha = 1;
		a.drawImage(blurB, 0, 0, blurA.width, blurA.height);
		a.drawImage(blurB, 0, 0, blurA.width, blurA.height);
		ctx.imageSmoothingEnabled = true;
		ctx.imageSmoothingQuality = "high";
		ctx.globalCompositeOperation = "lighter";
		ctx.globalAlpha = Math.min(1, glow * 0.75);
		ctx.drawImage(blurA, 0, 0, W, H);
		ctx.globalCompositeOperation = "source-over";
		ctx.globalAlpha = 1;
	}
}

/** Cheap stable per-cell noise that re-rolls a few times a second. */
function hash(i: number, t: number): number {
	let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(t, 0xc2b2ae35);
	h ^= h >>> 15;
	h = Math.imul(h, 0x2c1b3c6d);
	h ^= h >>> 12;
	return (h >>> 0) / 4294967296;
}
