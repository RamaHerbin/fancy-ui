/**
 * The pond engine: owns the GL context, the ping-pong height field, the koi
 * layer and every moving thing on the water. The Svelte component only feeds it
 * size, controls and input, and decides when frames run.
 */
import {
	KOI_FRAG,
	KOI_VERT,
	MAX_DROPS,
	MAX_FOOD,
	MAX_PETALS,
	POND_FRAG,
	QUAD_VERT,
	SIM_FRAG,
	SIM_SIZE,
} from "./shaders.js";
import { geometry, layout, PALETTES, pondSdf, type Layout, type PondGeometry } from "./scene.js";
import {
	buildInstances,
	makeSchool,
	PARTS_PER_KOI,
	rescaleSchool,
	resizeSchool,
	stepSchool,
	STRIDE,
	type Disturbance,
	type Food,
	type Koi,
} from "./school.js";

export interface PondParams {
	koi: number;
	ripple: number;
	/** 0..1, maps to the wave damping. */
	calm: number;
	refraction: number;
	petals: number;
	palette: string;
	reducedMotion: boolean;
}

interface Petal {
	x: number;
	y: number;
	angle: number;
	spin: number;
	h: number;
	fall: number;
	sway: number;
	alpha: number;
	size: number;
	tint: number;
	age: number;
	onWater: boolean;
}

export interface Pond {
	resize(w: number, h: number, dpr: number): void;
	frame(dtMs: number): void;
	render(): void;
	pointerDown(x: number, y: number): void;
	pointerMove(x: number, y: number): void;
	pointerUp(): void;
	randomDrop(): void;
	scatterFood(): void;
	dispose(): void;
	/** Average ms of CPU work per frame over the last second (sim + school + submit). */
	readonly cpuMs: number;
}

const MAX_KOI = 16;
const SIM_HZ = 120;

function compile(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
	const p = gl.createProgram()!;
	for (const [type, src] of [
		[gl.VERTEX_SHADER, vs],
		[gl.FRAGMENT_SHADER, fs],
	] as const) {
		const s = gl.createShader(type)!;
		gl.shaderSource(s, src);
		gl.compileShader(s);
		if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
			const log = gl.getShaderInfoLog(s);
			gl.deleteShader(s);
			throw new Error(`koi pond shader: ${log}`);
		}
		gl.attachShader(p, s);
		gl.deleteShader(s);
	}
	gl.bindAttribLocation(p, 0, "aPos");
	gl.bindAttribLocation(p, 0, "aCorner");
	gl.linkProgram(p);
	if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
		throw new Error(`koi pond link: ${gl.getProgramInfoLog(p)}`);
	}
	return p;
}

function uniforms(gl: WebGL2RenderingContext, p: WebGLProgram) {
	const cache = new Map<string, WebGLUniformLocation | null>();
	return (name: string) => {
		if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p, name));
		return cache.get(name) ?? null;
	};
}

export function createPond(canvas: HTMLCanvasElement, getParams: () => PondParams): Pond | null {
	const gl = canvas.getContext("webgl2", {
		antialias: false,
		alpha: false,
		premultipliedAlpha: false,
		powerPreference: "default",
	});
	if (!gl) return null;
	if (!gl.getExtension("EXT_color_buffer_float")) return null;

	let simProg: WebGLProgram;
	let koiProg: WebGLProgram;
	let pondProg: WebGLProgram;
	try {
		simProg = compile(gl, QUAD_VERT, SIM_FRAG);
		koiProg = compile(gl, KOI_VERT, KOI_FRAG);
		pondProg = compile(gl, QUAD_VERT, POND_FRAG);
	} catch (err) {
		console.warn(err);
		return null;
	}
	const uSim = uniforms(gl, simProg);
	const uKoi = uniforms(gl, koiProg);
	const uPond = uniforms(gl, pondProg);

	// full-screen triangle
	const quadVao = gl.createVertexArray()!;
	gl.bindVertexArray(quadVao);
	const quadBuf = gl.createBuffer()!;
	gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

	// koi parts: one quad, instanced
	const koiVao = gl.createVertexArray()!;
	gl.bindVertexArray(koiVao);
	const cornerBuf = gl.createBuffer()!;
	gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuf);
	gl.bufferData(
		gl.ARRAY_BUFFER,
		new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
		gl.STATIC_DRAW
	);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
	const instData = new Float32Array(MAX_KOI * PARTS_PER_KOI * STRIDE);
	const instBuf = gl.createBuffer()!;
	gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
	gl.bufferData(gl.ARRAY_BUFFER, instData.byteLength, gl.DYNAMIC_DRAW);
	for (const [i, name] of ["aA", "aB", "aC"].entries()) {
		const loc = gl.getAttribLocation(koiProg, name);
		if (loc < 0) continue;
		gl.enableVertexAttribArray(loc);
		gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
		gl.vertexAttribDivisor(loc, 1);
	}
	gl.bindVertexArray(null);

	// height field ping-pong
	const simTex: WebGLTexture[] = [];
	const simFbo: WebGLFramebuffer[] = [];
	for (let i = 0; i < 2; i++) {
		const t = gl.createTexture()!;
		gl.bindTexture(gl.TEXTURE_2D, t);
		gl.texImage2D(
			gl.TEXTURE_2D,
			0,
			gl.RGBA16F,
			SIM_SIZE,
			SIM_SIZE,
			0,
			gl.RGBA,
			gl.HALF_FLOAT,
			null
		);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		const f = gl.createFramebuffer()!;
		gl.bindFramebuffer(gl.FRAMEBUFFER, f);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT);
		simTex.push(t);
		simFbo.push(f);
	}
	let cur = 0;

	// koi layer, rebuilt on resize
	const koiTex = gl.createTexture()!;
	const koiFbo = gl.createFramebuffer()!;
	gl.bindFramebuffer(gl.FRAMEBUFFER, null);

	let g: PondGeometry = geometry(1, 1);
	let scene: Layout = { pads: [], stones: [] };
	let pxW = 1;
	let pxH = 1;
	let school: Koi[] = [];
	const disturbances: Disturbance[] = [];
	const food: Food[] = [];
	const petals: Petal[] = [];
	let drops: number[] = [];
	/** Follow-up splashes: x, y, radius, strength, seconds until they fire. */
	const echoes: number[][] = [];
	let simAcc = 0;
	let time = 0;
	let petalClock = 0;
	let ring = [0, 0, 0, 0];
	let dragging = false;
	let lastX = 0;
	let lastY = 0;
	let wakeFleeClock = 0;
	let lastPointer: [number, number] | null = null;
	let cpuAvg = 0;
	let disposed = false;
	let sized = false;

	const rand = Math.random;

	function queueDrop(x: number, y: number, radiusPx: number, strength: number) {
		if (drops.length >= MAX_DROPS * 4) return;
		const S = Math.max(g.w, g.h);
		// never narrower than ~3 cells: thinner sources only excite grid-scale noise
		const r = Math.max(radiusPx, (3.2 * S) / SIM_SIZE);
		drops.push((x - g.w / 2) / S + 0.5, (y - g.h / 2) / S + 0.5, r / S, strength);
	}

	function resize(w: number, h: number, dpr: number) {
		if (w < 2 || h < 2) return;
		const next = geometry(w, h);
		if (school.length) rescaleSchool(school, g, next);
		g = next;
		scene = layout(g);
		pxW = Math.max(1, Math.round(w * dpr));
		pxH = Math.max(1, Math.round(h * dpr));
		canvas.width = pxW;
		canvas.height = pxH;
		gl!.bindTexture(gl!.TEXTURE_2D, koiTex);
		gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA8, pxW, pxH, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null);
		gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
		gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
		gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
		gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
		gl!.bindFramebuffer(gl!.FRAMEBUFFER, koiFbo);
		gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, koiTex, 0);
		gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
		sized = true;
		if (!school.length) {
			school = makeSchool(getParams().koi, g);
			// settle the school for a moment so the first still frame is already a natural pose
			for (let i = 0; i < 240; i++) step(1 / 60, true);
		}
		render();
	}

	function simStep(withDrops: boolean, damp: number) {
		const src = cur;
		const dst = 1 - cur;
		gl!.bindFramebuffer(gl!.FRAMEBUFFER, simFbo[dst]);
		gl!.viewport(0, 0, SIM_SIZE, SIM_SIZE);
		gl!.useProgram(simProg);
		gl!.activeTexture(gl!.TEXTURE0);
		gl!.bindTexture(gl!.TEXTURE_2D, simTex[src]);
		gl!.uniform1i(uSim("uState"), 0);
		gl!.uniform1f(uSim("uDamp"), damp);
		gl!.uniform1f(uSim("uSimSide"), Math.max(g.w, g.h));
		gl!.uniform2f(uSim("uRes"), g.w, g.h);
		gl!.uniform1f(uSim("uMargin"), g.margin);
		const count = withDrops ? Math.min(MAX_DROPS, drops.length / 4) : 0;
		gl!.uniform1i(uSim("uDropCount"), count);
		if (count > 0) gl!.uniform4fv(uSim("uDrops"), new Float32Array(drops.slice(0, count * 4)));
		gl!.bindVertexArray(quadVao);
		gl!.drawArrays(gl!.TRIANGLES, 0, 3);
		cur = dst;
		if (withDrops) drops = drops.slice(count * 4);
	}

	/** Advance everything that is not GL. `silent` = no splashes (used to pre-settle). */
	function step(dt: number, silent = false) {
		const p = getParams();
		const rm = p.reducedMotion;
		if (school.length !== p.koi) resizeSchool(school, p.koi, g);
		for (const d of disturbances) d.age += dt;
		while (disturbances.length && disturbances[0].age > 3) disturbances.shift();

		stepSchool(school, dt, {
			g,
			disturbances,
			food,
			pace: rm ? 0.28 : 1,
			onEat(f) {
				f.eaten = true;
				if (!rm && !silent) queueDrop(f.x, f.y, 5 * g.unit, -0.35 * p.ripple);
			},
		});

		// koi push the surface where they swim: a bump ahead, a dip at mid body
		if (!rm && !silent) {
			for (const k of school) {
				const sp = Math.hypot(k.vx, k.vy) / (60 * g.unit);
				const s = Math.min(0.025, 0.005 * sp) * p.ripple;
				queueDrop(k.spine[0], k.spine[1], 5 * g.unit, s);
				queueDrop(k.spine[6], k.spine[7], 6 * g.unit, -s);
			}
		}

		for (const f of food) {
			if (f.land < 0) {
				f.land += dt;
				if (f.land >= 0 && !rm) queueDrop(f.x, f.y, 4 * g.unit, -0.2 * p.ripple);
			}
			if (f.eaten) f.alpha -= dt * 6;
			else f.alpha = Math.min(1, f.alpha + dt * 4);
		}
		for (let i = food.length - 1; i >= 0; i--)
			if (food[i].eaten && food[i].alpha <= 0) food.splice(i, 1);

		// petals: drift down from an unseen canopy, land, float, fade
		if (!rm && !silent && p.petals > 0) {
			petalClock += dt * p.petals * 0.75;
			while (petalClock > 1) {
				petalClock -= 1;
				if (petals.length < MAX_PETALS) spawnPetal();
			}
		}
		for (const pt of petals) {
			pt.age += dt;
			if (pt.h > 0) {
				pt.h -= pt.fall * dt;
				pt.sway += dt * 1.6;
				pt.x += Math.sin(pt.sway) * 18 * g.unit * dt + 9 * g.unit * dt;
				pt.y += Math.cos(pt.sway * 0.7) * 6 * g.unit * dt;
				pt.angle += pt.spin * dt;
				if (pt.h <= 0) {
					pt.h = 0;
					pt.onWater = pondSdf(g, pt.x, pt.y) < -4 * g.unit;
					if (pt.onWater) queueDrop(pt.x, pt.y, 6 * g.unit, -0.45 * p.ripple);
					pt.age = 0;
				}
			} else {
				if (pt.onWater) {
					pt.x += 4 * g.unit * dt;
					pt.angle += 0.05 * dt;
				}
				if (pt.age > 10) pt.alpha -= dt * 0.4;
			}
		}
		for (let i = petals.length - 1; i >= 0; i--) {
			const pt = petals[i];
			if (pt.h <= 0 && pt.age > 10 && pt.alpha <= 0) petals.splice(i, 1);
		}

		for (let i = echoes.length - 1; i >= 0; i--) {
			const e = echoes[i];
			e[4] -= dt;
			if (e[4] <= 0) {
				if (!rm) queueDrop(e[0], e[1], e[2], e[3]);
				echoes.splice(i, 1);
			}
		}

		if (ring[3] > 0) ring[3] = Math.max(0, ring[3] - dt / 1.6);
		if (!rm) time += dt;
	}

	function spawnPetal() {
		petals.push({
			x: g.w * (0.05 + rand() * 0.85),
			y: g.h * (0.05 + rand() * 0.9),
			angle: rand() * Math.PI * 2,
			spin: (rand() - 0.5) * 2.4,
			h: 1,
			fall: 0.22 + rand() * 0.12,
			sway: rand() * 6,
			alpha: 0,
			size: (7 + rand() * 3) * g.unit,
			tint: rand(),
			age: 0,
			onWater: false,
		});
	}

	function render() {
		if (!sized || disposed) return;
		const p = getParams();
		const pal = PALETTES[p.palette] ?? PALETTES.spring;

		// koi layer
		const parts = buildInstances(school, instData, p.reducedMotion ? 0.35 : 1);
		gl!.bindFramebuffer(gl!.FRAMEBUFFER, koiFbo);
		gl!.viewport(0, 0, pxW, pxH);
		gl!.clearColor(0, 0, 0, 0);
		gl!.clear(gl!.COLOR_BUFFER_BIT);
		gl!.enable(gl!.BLEND);
		gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
		gl!.useProgram(koiProg);
		gl!.uniform2f(uKoi("uRes"), g.w, g.h);
		gl!.uniform1f(uKoi("uPx"), 1);
		gl!.bindVertexArray(koiVao);
		gl!.bindBuffer(gl!.ARRAY_BUFFER, instBuf);
		gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, instData, 0, parts * STRIDE);
		gl!.drawArraysInstanced(gl!.TRIANGLES, 0, 6, parts);
		gl!.disable(gl!.BLEND);

		// composite
		gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
		gl!.viewport(0, 0, pxW, pxH);
		gl!.useProgram(pondProg);
		gl!.activeTexture(gl!.TEXTURE0);
		gl!.bindTexture(gl!.TEXTURE_2D, simTex[cur]);
		gl!.uniform1i(uPond("uState"), 0);
		gl!.activeTexture(gl!.TEXTURE1);
		gl!.bindTexture(gl!.TEXTURE_2D, koiTex);
		gl!.uniform1i(uPond("uKoi"), 1);
		gl!.uniform2f(uPond("uRes"), g.w, g.h);
		gl!.uniform2f(uPond("uResPx"), pxW, pxH);
		gl!.uniform1f(uPond("uMargin"), g.margin);
		gl!.uniform1f(uPond("uSimSide"), Math.max(g.w, g.h));
		gl!.uniform1f(uPond("uTime"), time);
		gl!.uniform1f(uPond("uUnit"), g.unit);
		gl!.uniform1f(uPond("uRefract"), p.refraction);
		gl!.uniform3fv(uPond("uShallow"), pal.shallow);
		gl!.uniform3fv(uPond("uDeep"), pal.deep);
		gl!.uniform3fv(uPond("uSky"), pal.sky);
		gl!.uniform3fv(uPond("uGrassA"), pal.grassA);
		gl!.uniform3fv(uPond("uGrassB"), pal.grassB);
		gl!.uniform3fv(uPond("uSand"), pal.sand);
		gl!.uniform1i(uPond("uPadCount"), scene.pads.length);
		if (scene.pads.length) gl!.uniform4fv(uPond("uPads"), scene.pads.flat());
		gl!.uniform1i(uPond("uStoneCount"), scene.stones.length);
		if (scene.stones.length) gl!.uniform4fv(uPond("uStones"), scene.stones.flat());
		const pa: number[] = [];
		const pb: number[] = [];
		for (const pt of petals) {
			pa.push(pt.x, pt.y, pt.angle, pt.h);
			pb.push(pt.alpha, pt.size, pt.tint, 0);
		}
		gl!.uniform1i(uPond("uPetalCount"), petals.length);
		if (petals.length) {
			gl!.uniform4fv(uPond("uPetals"), pa);
			gl!.uniform4fv(uPond("uPetalsB"), pb);
		}
		const fd: number[] = [];
		let fc = 0;
		for (const f of food) {
			if (fc >= MAX_FOOD) break;
			fd.push(f.x, f.y, f.land < 0 ? 0 : Math.max(0, f.alpha), 0);
			fc++;
		}
		gl!.uniform1i(uPond("uFoodCount"), fc);
		if (fc) gl!.uniform4fv(uPond("uFood"), fd);
		gl!.uniform4fv(uPond("uRing"), ring);
		gl!.bindVertexArray(quadVao);
		gl!.drawArrays(gl!.TRIANGLES, 0, 3);
		gl!.bindVertexArray(null);
	}

	function frame(dtMs: number) {
		if (disposed) return;
		const t0 = performance.now();
		const dt = Math.min(dtMs, 50) / 1000;
		const p = getParams();
		// petals fade in on the way down
		for (const pt of petals) if (pt.h > 0) pt.alpha = Math.min(1, pt.alpha + dt * 2);
		step(dt);
		if (!p.reducedMotion) {
			const damp = 0.975 + 0.0225 * p.calm;
			simAcc += dt;
			let n = 0;
			while (simAcc >= 1 / SIM_HZ && n < 4) {
				simStep(n === 0, damp);
				simAcc -= 1 / SIM_HZ;
				n++;
			}
			if (n === 4) simAcc = 0;
		} else {
			drops = [];
		}
		render();
		const spent = performance.now() - t0;
		cpuAvg = cpuAvg * 0.95 + spent * 0.05;
	}

	function disturb(x: number, y: number, strength: number) {
		disturbances.push({ x, y, age: 0, strength });
		if (disturbances.length > 24) disturbances.shift();
	}

	function dropAt(x: number, y: number) {
		const p = getParams();
		if (pondSdf(g, x, y) > 0) return;
		disturb(x, y, 1);
		if (p.reducedMotion) {
			ring = [x, y, 30 * g.unit, 1];
			render();
			return;
		}
		// a plop, then the water rebounds twice: three nested rings
		queueDrop(x, y, 13 * g.unit, -1.6 * p.ripple);
		echoes.push([x, y, 11 * g.unit, 1.0 * p.ripple, 0.16]);
		echoes.push([x, y, 10 * g.unit, -0.6 * p.ripple, 0.34]);
	}

	function pointerDown(x: number, y: number) {
		dragging = true;
		lastX = x;
		lastY = y;
		lastPointer = [x, y];
		dropAt(x, y);
	}

	function pointerMove(x: number, y: number) {
		lastPointer = [x, y];
		if (!dragging) return;
		const p = getParams();
		const d = Math.hypot(x - lastX, y - lastY);
		if (p.reducedMotion || pondSdf(g, x, y) > 0) {
			lastX = x;
			lastY = y;
			return;
		}
		// a wake: small dips spaced along the drag path
		const spacing = 7 * g.unit;
		if (d >= spacing) {
			const n = Math.min(8, Math.floor(d / spacing));
			for (let i = 1; i <= n; i++) {
				const t = i / n;
				queueDrop(lastX + (x - lastX) * t, lastY + (y - lastY) * t, 7 * g.unit, -0.32 * p.ripple);
			}
			lastX = x;
			lastY = y;
			const now = performance.now();
			if (now - wakeFleeClock > 120) {
				wakeFleeClock = now;
				disturb(x, y, 0.55);
			}
		}
	}

	function pointerUp() {
		dragging = false;
	}

	function randomDrop() {
		for (let t = 0; t < 40; t++) {
			const x = g.margin + rand() * (g.w - 2 * g.margin);
			const y = g.margin + rand() * (g.h - 2 * g.margin);
			if (pondSdf(g, x, y) < -40 * g.unit) {
				dropAt(x, y);
				return;
			}
		}
	}

	function scatterFood() {
		let cx = 0;
		let cy = 0;
		const lp = lastPointer;
		if (lp && pondSdf(g, lp[0], lp[1]) < -40 * g.unit) {
			[cx, cy] = lp;
		} else {
			// somewhere away from the school's centre, so the swim over is visible
			let sx = 0;
			let sy = 0;
			for (const k of school) {
				sx += k.x;
				sy += k.y;
			}
			sx /= school.length || 1;
			sy /= school.length || 1;
			let best = -1;
			for (let t = 0; t < 30; t++) {
				const x = g.margin + rand() * (g.w - 2 * g.margin);
				const y = g.margin + rand() * (g.h - 2 * g.margin);
				if (pondSdf(g, x, y) > -60 * g.unit) continue;
				const d = Math.hypot(x - sx, y - sy);
				if (d > best) {
					best = d;
					cx = x;
					cy = y;
				}
			}
			if (best < 0) {
				cx = g.w / 2;
				cy = g.h / 2;
			}
		}
		const live = food.filter((f) => !f.eaten).length;
		const n = Math.min(7, MAX_FOOD - live);
		for (let i = 0; i < n; i++) {
			const a = rand() * Math.PI * 2;
			const r = Math.sqrt(rand()) * 26 * g.unit;
			food.push({
				x: cx + Math.cos(a) * r,
				y: cy + Math.sin(a) * r,
				land: -(0.05 + rand() * 0.35),
				alpha: 0,
				eaten: false,
			});
		}
		if (getParams().reducedMotion) {
			for (const f of food) {
				f.land = 0;
				f.alpha = 1;
			}
			render();
		}
	}

	function dispose() {
		disposed = true;
		gl!.deleteProgram(simProg);
		gl!.deleteProgram(koiProg);
		gl!.deleteProgram(pondProg);
		for (const t of simTex) gl!.deleteTexture(t);
		for (const f of simFbo) gl!.deleteFramebuffer(f);
		gl!.deleteTexture(koiTex);
		gl!.deleteFramebuffer(koiFbo);
		gl!.deleteBuffer(quadBuf);
		gl!.deleteBuffer(cornerBuf);
		gl!.deleteBuffer(instBuf);
		gl!.deleteVertexArray(quadVao);
		gl!.deleteVertexArray(koiVao);
		gl!.getExtension("WEBGL_lose_context")?.loseContext();
	}

	return {
		resize,
		frame,
		render,
		pointerDown,
		pointerMove,
		pointerUp,
		randomDrop,
		scatterFood,
		dispose,
		get cpuMs() {
			return cpuAvg;
		},
	};
}
