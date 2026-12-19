/**
 * Cell field for the pixel ripple button.
 *
 * The surface is a grid of square cells. Each frame computes one brightness per
 * cell (base gradient + per-cell grain + idle breathing + pointer spotlight +
 * up to four expanding rings), quantises it to four tones with a 2x2 ordered
 * threshold, writes one pixel per cell into a tiny buffer, and blits that
 * buffer up with nearest-neighbour scaling at an integer factor, so every cell
 * stays a hard-edged square. A cached grout overlay draws the 1 px seams.
 */

export interface Ripple {
	x: number;
	y: number;
	born: number;
	/** 1 for a hover ripple, larger for a press. */
	strength: number;
	/** Initial front speed in css px per second. */
	speed: number;
	/** Press rings also flip cells to ivory and seed sparkles. */
	strong: boolean;
}

interface Sparkle {
	index: number;
	/** Distance from the ring origin, in css px. */
	dist: number;
	ripple: Ripple;
	lit: number;
}

export interface FieldTuning {
	spread: number;
	decay: number;
	shimmer: number;
}

export interface FieldFrame {
	time: number;
	/** 0..1 hover lift, eased by the caller. */
	hover: number;
	pointerX: number;
	pointerY: number;
	/** Extra even lift, used by the reduced-motion lit pose. */
	lift: number;
	/** Whether rings, sparkles and breathing are drawn. */
	dynamic: boolean;
}

/** Tones, darkest to lightest, then the ivory flip. ABGR for a little-endian Uint32 view. */
const TONES_HEX = ["#1b1772", "#2a33bd", "#3a5cf0", "#a3b8ff", "#f7f0de"];
const BAYER = [0.125, 0.625, 0.875, 0.375];
const GROUT = "rgba(12, 10, 64, 0.55)";
const MAX_RIPPLES = 4;
/** Front speed eases out: r = speed * TAU * (1 - e^(-age / TAU)). */
const TAU = 0.62;

function packHex(hex: string): number {
	const n = parseInt(hex.slice(1), 16);
	const r = (n >> 16) & 255;
	const g = (n >> 8) & 255;
	const b = n & 255;
	return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

const TONES = TONES_HEX.map(packHex);

function hash(i: number, j: number): number {
	let h = (i * 374761393 + j * 668265263) | 0;
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export class CellField {
	cols = 0;
	rows = 0;
	/** Cell size in device pixels. */
	cellDev = 1;
	dpr = 1;
	offX = 0;
	offY = 0;
	ripples: Ripple[] = [];
	sparkles: Sparkle[] = [];

	private grain = new Float32Array(0);
	private phase = new Float32Array(0);
	private rate = new Float32Array(0);
	private buffer: HTMLCanvasElement | null = null;
	private bctx: CanvasRenderingContext2D | null = null;
	private image: ImageData | null = null;
	private pixels: Uint32Array = new Uint32Array(0);
	private grout: HTMLCanvasElement | null = null;

	resize(widthDev: number, heightDev: number, cellCss: number, dpr: number) {
		this.dpr = dpr;
		this.cellDev = Math.max(2, Math.round(cellCss * dpr));
		this.cols = Math.ceil(widthDev / this.cellDev) + 1;
		this.rows = Math.ceil(heightDev / this.cellDev) + 1;
		this.offX = Math.floor((widthDev - this.cols * this.cellDev) / 2);
		this.offY = Math.floor((heightDev - this.rows * this.cellDev) / 2);
		const n = this.cols * this.rows;
		this.grain = new Float32Array(n);
		this.phase = new Float32Array(n);
		this.rate = new Float32Array(n);
		for (let j = 0; j < this.rows; j++) {
			for (let i = 0; i < this.cols; i++) {
				const k = j * this.cols + i;
				this.grain[k] = hash(i, j);
				this.phase[k] = hash(i + 911, j + 37) * Math.PI * 2;
				this.rate[k] = 0.45 + hash(i + 53, j + 601) * 0.9;
			}
		}
		this.buffer = document.createElement("canvas");
		this.buffer.width = this.cols;
		this.buffer.height = this.rows;
		this.bctx = this.buffer.getContext("2d");
		this.image = this.bctx ? this.bctx.createImageData(this.cols, this.rows) : null;
		this.pixels = this.image ? new Uint32Array(this.image.data.buffer) : new Uint32Array(0);
		this.buildGrout();
	}

	private buildGrout() {
		const g = document.createElement("canvas");
		g.width = this.cols * this.cellDev;
		g.height = this.rows * this.cellDev;
		const ctx = g.getContext("2d");
		if (ctx) {
			const seam = Math.max(1, Math.round(this.dpr * 0.75));
			ctx.fillStyle = GROUT;
			for (let i = 0; i <= this.cols; i++) ctx.fillRect(i * this.cellDev, 0, seam, g.height);
			for (let j = 0; j <= this.rows; j++) ctx.fillRect(0, j * this.cellDev, g.width, seam);
		}
		this.grout = g;
	}

	/** Cell centre in css px. */
	private cx(i: number) {
		return (this.offX + (i + 0.5) * this.cellDev) / this.dpr;
	}
	private cy(j: number) {
		return (this.offY + (j + 0.5) * this.cellDev) / this.dpr;
	}

	radius(r: Ripple, now: number, tune: FieldTuning) {
		const age = (now - r.born) / 1000;
		return r.speed * tune.spread * TAU * (1 - Math.exp(-age / TAU));
	}

	amplitude(r: Ripple, now: number, tune: FieldTuning) {
		const age = (now - r.born) / 1000;
		const life = (r.strong ? 0.95 : 0.85) * tune.decay;
		return r.strength * Math.exp(-age / life);
	}

	spawn(x: number, y: number, now: number, strong: boolean) {
		const ripple: Ripple = {
			x,
			y,
			born: now,
			strength: strong ? 1.35 : 0.95,
			speed: strong ? 560 : 300,
			strong,
		};
		if (this.ripples.length >= MAX_RIPPLES) this.ripples.shift();
		this.ripples.push(ripple);
		if (strong && this.cols > 0) {
			const count = 10 + Math.floor(Math.random() * 6);
			for (let s = 0; s < count; s++) {
				const i = Math.floor(Math.random() * this.cols);
				const j = Math.floor(Math.random() * this.rows);
				const dist = Math.hypot(this.cx(i) - x, this.cy(j) - y);
				this.sparkles.push({ index: j * this.cols + i, dist, ripple, lit: -1 });
			}
			if (this.sparkles.length > 48) this.sparkles.splice(0, this.sparkles.length - 48);
		}
	}

	/** Sum of live ring amplitudes, for the outer glow. Also drops dead rings. */
	energy(now: number, tune: FieldTuning) {
		let e = 0;
		this.ripples = this.ripples.filter((r) => {
			const a = this.amplitude(r, now, tune);
			e += a;
			return a > 0.015;
		});
		return e;
	}

	render(ctx: CanvasRenderingContext2D, tune: FieldTuning, f: FieldFrame) {
		const { cols, rows, pixels, image, bctx, buffer, grout } = this;
		if (!image || !bctx || !buffer || !grout || cols === 0) return;
		const now = f.time;
		const t = now / 1000;
		const ripples = f.dynamic ? this.ripples : [];
		const nR = ripples.length;
		const rx = new Float32Array(nR);
		const ry = new Float32Array(nR);
		const rr = new Float32Array(nR);
		const ra = new Float32Array(nR);
		const rw = new Float32Array(nR);
		const rs = new Uint8Array(nR);
		for (let k = 0; k < nR; k++) {
			const r = ripples[k];
			const age = (now - r.born) / 1000;
			rx[k] = r.x;
			ry[k] = r.y;
			rr[k] = this.radius(r, now, tune);
			ra[k] = this.amplitude(r, now, tune);
			rw[k] = (r.strong ? 6 : 4.5) + age * (r.strong ? 16 : 9);
			rs[k] = r.strong ? 1 : 0;
		}
		const shimmer = f.dynamic ? tune.shimmer : 0;
		const rowsInv = 1 / Math.max(1, rows - 1);
		const spot = f.hover * 0.12;
		for (let j = 0; j < rows; j++) {
			const y = this.cy(j);
			// Top of the surface sits a little lighter, like a lit bevel.
			const rowBase = 0.27 - j * rowsInv * 0.2;
			for (let i = 0; i < cols; i++) {
				const k = j * cols + i;
				const x = this.cx(i);
				let v = rowBase + (this.grain[k] - 0.5) * 0.24 + f.lift + f.hover * 0.05;
				if (shimmer > 0) {
					const s = Math.sin(t * this.rate[k] + this.phase[k]);
					if (s > 0.9) v += shimmer * 0.55 * ((s - 0.9) * 10) ** 2;
				}
				if (spot > 0) {
					const dx = x - f.pointerX;
					const dy = y - f.pointerY;
					v += spot * Math.exp(-(dx * dx + dy * dy) / 2600);
				}
				let ivory = 0;
				for (let q = 0; q < nR; q++) {
					const dx = x - rx[q];
					const dy = y - ry[q];
					const d = Math.sqrt(dx * dx + dy * dy);
					const off = d - rr[q];
					const w = rw[q];
					const ring = Math.exp(-(off * off) / (2 * w * w));
					v += ra[q] * (ring * 0.85 + (off < 0 ? 0.06 : 0));
					if (rs[q]) {
						const tight = Math.exp(-(off * off) / (2 * (w * 0.6) ** 2));
						ivory = Math.max(ivory, ra[q] * tight);
					}
				}
				const b = BAYER[(j & 1) * 2 + (i & 1)];
				let tone: number;
				if (ivory + b * 0.3 > 0.78) tone = 4;
				else {
					tone = Math.floor(v * 3 + b);
					tone = tone < 0 ? 0 : tone > 3 ? 3 : tone;
				}
				pixels[k] = TONES[tone];
			}
		}
		if (f.dynamic) this.drawSparkles(now, tune);
		bctx.putImageData(image, 0, 0);
		ctx.imageSmoothingEnabled = false;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		const w = cols * this.cellDev;
		const h = rows * this.cellDev;
		ctx.drawImage(buffer, 0, 0, cols, rows, this.offX, this.offY, w, h);
		ctx.drawImage(grout, this.offX, this.offY);
	}

	private drawSparkles(now: number, tune: FieldTuning) {
		const keep: Sparkle[] = [];
		for (const s of this.sparkles) {
			if (s.lit < 0) {
				if (this.radius(s.ripple, now, tune) >= s.dist) s.lit = now;
				else if (now - s.ripple.born > 4000) continue;
				keep.push(s);
				continue;
			}
			const age = (now - s.lit) / (1000 * tune.decay);
			if (age > 1.6) continue;
			keep.push(s);
			// Two fading blinks: ivory, then the light tone.
			const blink = Math.cos(age * 11) > -0.2;
			if (!blink) continue;
			this.pixels[s.index] = age < 0.7 ? TONES[4] : TONES[3];
		}
		this.sparkles = keep;
	}
}
