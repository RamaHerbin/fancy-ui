/**
 * Heat field on WebGL2: two ping-pong textures hold one scalar (heat) per
 * texel. Each `step` diffuses (5-tap), cools (linear + quadratic loss, so hot
 * spots drop fast and the blue tail lingers) and adds up to three gaussian
 * splats: a capsule along the pointer segment, the idle blob and the centre
 * pulse. `render` maps heat through a 5-stop ramp onto the ticket face.
 *
 * Space convention: sim texel (x, y) is DOM-oriented (y grows downward);
 * splat positions are in "short-side units" (uv * aspect, aspect = size /
 * min(w, h)) so a radius is round on any ticket shape.
 */

const VERT = `#version 300 es
out vec2 vUv;
void main() {
	vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
	vUv = p;
	gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const SIM = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outHeat;
uniform sampler2D uHeat;
uniform vec2 uTexel;
uniform vec2 uAspect;
uniform float uDt;
uniform float uMix;
uniform float uCoolA;
uniform float uCoolB;
uniform float uFloor;
uniform float uMax;
uniform vec4 uSeg;
uniform vec2 uSplat;
uniform vec4 uIdle;
uniform vec4 uPulse;

float capsule(vec2 p, vec2 a, vec2 b, float r) {
	vec2 ab = b - a;
	float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-7), 0.0, 1.0);
	vec2 d = p - a - ab * t;
	return exp(-dot(d, d) / (r * r));
}

void main() {
	float c = texture(uHeat, vUv).r;
	float n = texture(uHeat, vUv + vec2(uTexel.x, 0.0)).r
		+ texture(uHeat, vUv - vec2(uTexel.x, 0.0)).r
		+ texture(uHeat, vUv + vec2(0.0, uTexel.y)).r
		+ texture(uHeat, vUv - vec2(0.0, uTexel.y)).r;
	float h = mix(c, n * 0.25, uMix);
	h -= uDt * (uCoolA * h + uCoolB * h * h) + uFloor;
	h = max(h, 0.0);

	vec2 p = vUv * uAspect;
	if (uSplat.x > 0.0) h += uSplat.x * capsule(p, uSeg.xy, uSeg.zw, uSplat.y);
	if (uIdle.z > 0.0) h += uIdle.z * capsule(p, uIdle.xy, uIdle.xy, uIdle.w);
	if (uPulse.z > 0.0) h += uPulse.z * capsule(p, uPulse.xy, uPulse.xy, uPulse.w);

	outHeat = vec4(min(h, uMax), 0.0, 0.0, 1.0);
}`;

const SHOW = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uHeat;
uniform vec3 uRamp[4];
uniform vec3 uBaseTop;
uniform vec3 uBaseBottom;
uniform vec4 uSpot;
uniform vec2 uAspect;
uniform float uDpr;
uniform float uGain;

float hash(vec2 p) {
	p = fract(p * vec2(443.897, 441.423));
	p += dot(p, p.yx + 19.19);
	return fract((p.x + p.y) * p.x);
}

vec3 ramp(float h, vec3 base) {
	// Stops: base 0.0, deep 0.13, mid 0.4, warm 0.72, white-hot 1.0.
	vec3 c = mix(base, uRamp[0], smoothstep(0.0, 0.13, h));
	c = mix(c, uRamp[1], smoothstep(0.13, 0.4, h));
	c = mix(c, uRamp[2], smoothstep(0.4, 0.72, h));
	c = mix(c, uRamp[3], smoothstep(0.72, 1.0, h));
	return c;
}

void main() {
	vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
	float h = texture(uHeat, uv).r;
	if (uSpot.z > 0.0) {
		vec2 d = uv * uAspect - uSpot.xy;
		h += uSpot.z * exp(-dot(d, d) / (uSpot.w * uSpot.w));
	}
	h *= uGain;

	vec3 base = mix(uBaseTop, uBaseBottom, uv.y);
	vec2 q = uv - 0.5;
	base *= 1.0 - 0.35 * dot(q, q);
	vec3 col = ramp(h, base);

	// Sensor scanlines, one dark row every 3 css px, only where it is warm.
	float row = mod(gl_FragCoord.y / uDpr, 3.0);
	float scan = 1.0 - 0.09 * step(2.0, row);
	col *= mix(1.0, scan, smoothstep(0.03, 0.25, h));

	// Dither against banding in the long blue falloff.
	col += (hash(gl_FragCoord.xy) - 0.5) / 160.0;
	outColor = vec4(col, 1.0);
}`;

export interface StepInput {
	dt: number;
	/** segment start/end, short-side units */
	seg: [number, number, number, number];
	/** [amount, radius] of the pointer capsule */
	splat: [number, number];
	/** [x, y, amount, radius] */
	idle: [number, number, number, number];
	/** [x, y, amount, radius] */
	pulse: [number, number, number, number];
	/** 0..1, how far heat spreads */
	spread: number;
	/** cooling multiplier */
	cooling: number;
}

export interface RenderInput {
	ramp: readonly (readonly [number, number, number])[];
	/** reduced-motion click spot: [x, y, amount, radius] */
	spot: [number, number, number, number];
}

type Prog = { prog: WebGLProgram; loc: Record<string, WebGLUniformLocation | null> };

function compile(gl: WebGL2RenderingContext, fs: string, names: string[]): Prog | null {
	const make = (type: number, src: string) => {
		const s = gl.createShader(type);
		if (!s) return null;
		gl.shaderSource(s, src);
		gl.compileShader(s);
		if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
			console.warn("[thermal-trail-ticket]", gl.getShaderInfoLog(s));
			gl.deleteShader(s);
			return null;
		}
		return s;
	};
	const v = make(gl.VERTEX_SHADER, VERT);
	const f = make(gl.FRAGMENT_SHADER, fs);
	const prog = gl.createProgram();
	if (!v || !f || !prog) return null;
	gl.attachShader(prog, v);
	gl.attachShader(prog, f);
	gl.linkProgram(prog);
	gl.deleteShader(v);
	gl.deleteShader(f);
	if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
	const loc: Prog["loc"] = {};
	for (const n of names) loc[n] = gl.getUniformLocation(prog, n);
	return { prog, loc };
}

export class HeatEngine {
	readonly gl: WebGL2RenderingContext;
	private sim: Prog;
	private show: Prog;
	private vao: WebGLVertexArrayObject;
	private tex: WebGLTexture[] = [];
	private fbo: WebGLFramebuffer[] = [];
	private cur = 0;
	private simW = 1;
	private simH = 1;
	private cssW = 1;
	private cssH = 1;
	private dpr = 1;
	/** float storage available; false = RGBA8 fallback */
	floatHeat = false;
	aspect: [number, number] = [1, 1];

	private constructor(
		gl: WebGL2RenderingContext,
		sim: Prog,
		show: Prog,
		vao: WebGLVertexArrayObject
	) {
		this.gl = gl;
		this.sim = sim;
		this.show = show;
		this.vao = vao;
		this.floatHeat = !!gl.getExtension("EXT_color_buffer_float");
	}

	static create(canvas: HTMLCanvasElement): HeatEngine | null {
		const gl = canvas.getContext("webgl2", {
			alpha: false,
			antialias: false,
			depth: false,
			stencil: false,
			premultipliedAlpha: false,
			preserveDrawingBuffer: false,
			powerPreference: "low-power",
		});
		if (!gl) return null;
		const sim = compile(gl, SIM, [
			"uHeat",
			"uTexel",
			"uAspect",
			"uDt",
			"uMix",
			"uCoolA",
			"uCoolB",
			"uFloor",
			"uMax",
			"uSeg",
			"uSplat",
			"uIdle",
			"uPulse",
		]);
		const show = compile(gl, SHOW, [
			"uHeat",
			"uRamp",
			"uBaseTop",
			"uBaseBottom",
			"uSpot",
			"uAspect",
			"uDpr",
			"uGain",
		]);
		const vao = gl.createVertexArray();
		if (!sim || !show || !vao) return null;
		return new HeatEngine(gl, sim, show, vao);
	}

	/** Allocates the field for a ticket of cssW x cssH; clears the heat. */
	resize(cssW: number, cssH: number, dpr: number) {
		const gl = this.gl;
		this.cssW = cssW;
		this.cssH = cssH;
		this.dpr = dpr;
		const canvas = gl.canvas as HTMLCanvasElement;
		canvas.width = Math.max(1, Math.round(cssW * dpr));
		canvas.height = Math.max(1, Math.round(cssH * dpr));
		// The field is soft by nature: ~2.4 css px per texel, longest side <= 420.
		const scale = Math.min(1 / 2.4, 420 / Math.max(cssW, cssH));
		this.simW = Math.max(8, Math.round(cssW * scale));
		this.simH = Math.max(8, Math.round(cssH * scale));
		const s = Math.min(cssW, cssH);
		this.aspect = [cssW / s, cssH / s];
		this.allocate();
	}

	private allocate() {
		const gl = this.gl;
		this.freeTargets();
		const tryFormat = (internal: number, type: number) => {
			const tex: WebGLTexture[] = [];
			const fbo: WebGLFramebuffer[] = [];
			for (let i = 0; i < 2; i++) {
				const t = gl.createTexture()!;
				gl.bindTexture(gl.TEXTURE_2D, t);
				gl.texImage2D(gl.TEXTURE_2D, 0, internal, this.simW, this.simH, 0, gl.RGBA, type, null);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
				const f = gl.createFramebuffer()!;
				gl.bindFramebuffer(gl.FRAMEBUFFER, f);
				gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
				tex.push(t);
				fbo.push(f);
			}
			const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
			if (!ok) {
				tex.forEach((t) => gl.deleteTexture(t));
				fbo.forEach((f) => gl.deleteFramebuffer(f));
				return false;
			}
			this.tex = tex;
			this.fbo = fbo;
			return true;
		};
		if (!(this.floatHeat && tryFormat(gl.RGBA16F, gl.HALF_FLOAT))) {
			this.floatHeat = false;
			tryFormat(gl.RGBA8, gl.UNSIGNED_BYTE);
		}
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		this.clear();
	}

	clear() {
		const gl = this.gl;
		for (const f of this.fbo) {
			gl.bindFramebuffer(gl.FRAMEBUFFER, f);
			gl.clearColor(0, 0, 0, 1);
			gl.clear(gl.COLOR_BUFFER_BIT);
		}
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
	}

	step(input: StepInput) {
		const gl = this.gl;
		if (this.fbo.length < 2) return;
		const { loc } = this.sim;
		const src = this.cur;
		const dst = 1 - src;
		gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo[dst]);
		gl.viewport(0, 0, this.simW, this.simH);
		gl.useProgram(this.sim.prog);
		gl.bindVertexArray(this.vao);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, this.tex[src]);
		gl.uniform1i(loc.uHeat, 0);
		gl.uniform2f(loc.uTexel, 1 / this.simW, 1 / this.simH);
		gl.uniform2f(loc.uAspect, this.aspect[0], this.aspect[1]);
		const dt = input.dt;
		// Diffusion per second, made frame-rate independent.
		gl.uniform1f(loc.uMix, 1 - Math.exp(-dt * (2 + 28 * input.spread)));
		gl.uniform1f(loc.uDt, dt);
		gl.uniform1f(loc.uCoolA, 0.32 * input.cooling);
		gl.uniform1f(loc.uCoolB, 1.5 * input.cooling);
		// RGBA8 cannot hold sub-1/255 residue: subtract a floor so it reaches 0.
		gl.uniform1f(loc.uFloor, this.floatHeat ? dt * 0.0035 : dt * 0.2 + 0.0021);
		gl.uniform1f(loc.uMax, this.floatHeat ? 1.6 : 1);
		gl.uniform4f(loc.uSeg, ...input.seg);
		gl.uniform2f(loc.uSplat, ...input.splat);
		gl.uniform4f(loc.uIdle, ...input.idle);
		gl.uniform4f(loc.uPulse, ...input.pulse);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		this.cur = dst;
	}

	render(input: RenderInput) {
		const gl = this.gl;
		if (this.tex.length < 2) return;
		const { loc } = this.show;
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
		gl.useProgram(this.show.prog);
		gl.bindVertexArray(this.vao);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, this.tex[this.cur]);
		gl.uniform1i(loc.uHeat, 0);
		const r = input.ramp;
		gl.uniform3fv(loc.uRamp, new Float32Array([...r[1], ...r[2], ...r[3], ...r[4]]));
		gl.uniform3f(loc.uBaseTop, ...r[0]);
		gl.uniform3f(loc.uBaseBottom, r[0][0] * 0.72, r[0][1] * 0.72, r[0][2] * 0.78);
		gl.uniform4f(loc.uSpot, ...input.spot);
		gl.uniform2f(loc.uAspect, this.aspect[0], this.aspect[1]);
		gl.uniform1f(loc.uDpr, this.dpr);
		gl.uniform1f(loc.uGain, 1);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}

	get size() {
		return { w: this.cssW, h: this.cssH };
	}

	private freeTargets() {
		const gl = this.gl;
		this.tex.forEach((t) => gl.deleteTexture(t));
		this.fbo.forEach((f) => gl.deleteFramebuffer(f));
		this.tex = [];
		this.fbo = [];
		this.cur = 0;
	}

	dispose() {
		const gl = this.gl;
		this.freeTargets();
		gl.deleteProgram(this.sim.prog);
		gl.deleteProgram(this.show.prog);
		gl.deleteVertexArray(this.vao);
	}
}
