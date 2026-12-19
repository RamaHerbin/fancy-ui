/**
 * WebGL2 renderer for the smudge mesh gradient.
 *
 * Three passes per frame:
 *   1. velocity  (RG16F, ~128 px long side): previous velocity * decay, then
 *      drag segments splatted in with a gaussian capsule falloff.
 *   2. paint     (RGBA16F, ~1/2.5 of the canvas): semi-Lagrangian advection of
 *      the previous paint by the velocity, relaxed toward the analytic base
 *      field. The paint stores OKLab, so smears mix in a perceptual space.
 *   3. display   (canvas): OKLab -> sRGB, plus a triangular grain dither.
 *
 * Without EXT_color_buffer_float (no float render targets) the smudge is off
 * and the display pass evaluates the base field directly.
 */

import { MAX_PINS } from "./color.js";

export const MAX_SEGMENTS = 4;

export interface FieldState {
	/** Pin centres, uv with y down, packed x,y. */
	pos: Float32Array;
	/** Pin colours, OKLab, packed L,a,b. */
	lab: Float32Array;
	count: number;
	/** Inverse-distance falloff exponent. */
	power: number;
	grain: number;
}

export interface Segment {
	ax: number;
	ay: number;
	bx: number;
	by: number;
	/** Velocity in uv per second (y down). */
	vx: number;
	vy: number;
	/** Radius in height-normalised uv. */
	r: number;
}

export interface Field {
	readonly smudgeCapable: boolean;
	resize(width: number, height: number): void;
	/** Fill the paint with the base field (no smear). */
	reset(state: FieldState): void;
	/** Advance velocity and paint by dt seconds, then display the paint. */
	step(
		state: FieldState,
		segments: readonly Segment[],
		dt: number,
		gain: number,
		relaxS: number
	): void;
	/** Display the base field directly (reduced motion, no float targets). */
	drawBase(state: FieldState): void;
	dispose(): void;
}

const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
	vUv = aPos * 0.5 + 0.5;
	gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const HEADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform float uAspect;
`;

// Inverse-distance-weighted OKLab blend. The mixed chroma is rescaled to the
// weighted mean chroma of the pins, so blends keep their saturation instead
// of sagging toward the grey axis between distant hues.
const BASE = `
uniform vec2 uPinPos[${MAX_PINS}];
uniform vec3 uPinLab[${MAX_PINS}];
uniform int uPinCount;
uniform float uPower;
vec3 baseLab(vec2 uv) {
	vec3 acc = vec3(0.0);
	float wsum = 0.0;
	float csum = 0.0;
	for (int i = 0; i < ${MAX_PINS}; i++) {
		if (i >= uPinCount) break;
		vec2 d = (uv - uPinPos[i]) * vec2(uAspect, 1.0);
		float w = pow(dot(d, d) + 1e-6, -0.5 * uPower);
		acc += w * uPinLab[i];
		csum += w * length(uPinLab[i].yz);
		wsum += w;
	}
	vec3 lab = acc / wsum;
	float c = length(lab.yz);
	lab.yz *= c > 1e-4 ? min(csum / wsum / c, 3.0) : 1.0;
	return lab;
}
`;

const VEL_FRAG = `${HEADER}
uniform sampler2D uVel;
uniform float uDecay;
uniform int uSegCount;
uniform vec4 uSeg[${MAX_SEGMENTS}];
uniform vec3 uSegV[${MAX_SEGMENTS}];
float capsule(vec2 p, vec2 a, vec2 b) {
	vec2 pa = p - a, ba = b - a;
	float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0.0, 1.0);
	return length(pa - ba * h);
}
void main() {
	vec2 v = texture(uVel, vUv).xy * uDecay;
	vec2 asp = vec2(uAspect, 1.0);
	for (int i = 0; i < ${MAX_SEGMENTS}; i++) {
		if (i >= uSegCount) break;
		float d = capsule(vUv * asp, uSeg[i].xy * asp, uSeg[i].zw * asp);
		float r = uSegV[i].z;
		float w = exp(-d * d / (r * r));
		v = mix(v, uSegV[i].xy, w * 0.9);
	}
	outColor = vec4(v, 0.0, 1.0);
}`;

const PAINT_FRAG = `${HEADER}${BASE}
uniform sampler2D uPaint;
uniform sampler2D uVel;
uniform float uShift;
uniform float uRelax;
void main() {
	vec2 v = texture(uVel, vUv).xy;
	vec3 prev = texture(uPaint, vUv - v * uShift).xyz;
	outColor = vec4(mix(prev, baseLab(vUv), uRelax), 1.0);
}`;

const DISPLAY_FRAG = `${HEADER}${BASE}
uniform sampler2D uPaint;
uniform int uMode;
uniform float uGrain;
vec3 labToSrgb(vec3 c) {
	float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
	float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
	float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
	l = l * l * l; m = m * m * m; s = s * s * s;
	vec3 lin = vec3(
		4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
		-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
		-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);
	lin = clamp(lin, 0.0, 1.0);
	return mix(lin * 12.92, 1.055 * pow(lin, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, lin));
}
float hash(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * 0.1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}
void main() {
	vec3 lab = uMode == 1 ? texture(uPaint, vUv).xyz : baseLab(vUv);
	vec3 rgb = labToSrgb(lab);
	vec2 px = gl_FragCoord.xy;
	float n = hash(px) + hash(px + 71.7) - 1.0;
	rgb += n * (1.2 / 255.0 + uGrain * 0.014);
	outColor = vec4(rgb, 1.0);
}`;

interface Target {
	tex: WebGLTexture;
	fbo: WebGLFramebuffer;
	w: number;
	h: number;
}

type Uniforms = Record<string, WebGLUniformLocation | null>;

function compile(gl: WebGL2RenderingContext, frag: string): { prog: WebGLProgram; u: Uniforms } {
	const shader = (type: number, src: string) => {
		const s = gl.createShader(type)!;
		gl.shaderSource(s, src);
		gl.compileShader(s);
		if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
			const log = gl.getShaderInfoLog(s);
			gl.deleteShader(s);
			throw new Error(`smudge-mesh-gradient shader: ${log}`);
		}
		return s;
	};
	const vs = shader(gl.VERTEX_SHADER, VERT);
	const fs = shader(gl.FRAGMENT_SHADER, frag);
	const prog = gl.createProgram()!;
	gl.attachShader(prog, vs);
	gl.attachShader(prog, fs);
	gl.bindAttribLocation(prog, 0, "aPos");
	gl.linkProgram(prog);
	gl.deleteShader(vs);
	gl.deleteShader(fs);
	if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
		throw new Error(`smudge-mesh-gradient link: ${gl.getProgramInfoLog(prog)}`);
	}
	const u: Uniforms = {};
	const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) as number;
	for (let i = 0; i < n; i++) {
		const info = gl.getActiveUniform(prog, i);
		if (!info) continue;
		const name = info.name.replace(/\[0\]$/, "");
		u[name] = gl.getUniformLocation(prog, info.name);
	}
	return { prog, u };
}

export function createField(canvas: HTMLCanvasElement): Field | null {
	const gl = canvas.getContext("webgl2", {
		alpha: false,
		antialias: false,
		depth: false,
		stencil: false,
		premultipliedAlpha: false,
		powerPreference: "low-power",
	});
	if (!gl) return null;

	let vel: ReturnType<typeof compile>;
	let paint: ReturnType<typeof compile>;
	let display: ReturnType<typeof compile>;
	try {
		vel = compile(gl, VEL_FRAG);
		paint = compile(gl, PAINT_FRAG);
		display = compile(gl, DISPLAY_FRAG);
	} catch (err) {
		console.warn(err);
		return null;
	}

	const floatTargets = !!gl.getExtension("EXT_color_buffer_float");

	const vao = gl.createVertexArray();
	const buf = gl.createBuffer();
	gl.bindVertexArray(vao);
	gl.bindBuffer(gl.ARRAY_BUFFER, buf);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

	let width = 1;
	let height = 1;
	let paintA: Target | null = null;
	let paintB: Target | null = null;
	let velA: Target | null = null;
	let velB: Target | null = null;
	let capable = floatTargets;

	const glPos = new Float32Array(MAX_PINS * 2);
	const segBuf = new Float32Array(MAX_SEGMENTS * 4);
	const segVBuf = new Float32Array(MAX_SEGMENTS * 3);

	function makeTarget(w: number, h: number, internal: number, format: number): Target | null {
		const tex = gl!.createTexture()!;
		gl!.bindTexture(gl!.TEXTURE_2D, tex);
		gl!.texImage2D(gl!.TEXTURE_2D, 0, internal, w, h, 0, format, gl!.HALF_FLOAT, null);
		gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
		gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
		gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
		gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
		const fbo = gl!.createFramebuffer()!;
		gl!.bindFramebuffer(gl!.FRAMEBUFFER, fbo);
		gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, tex, 0);
		const ok = gl!.checkFramebufferStatus(gl!.FRAMEBUFFER) === gl!.FRAMEBUFFER_COMPLETE;
		gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
		if (!ok) {
			gl!.deleteFramebuffer(fbo);
			gl!.deleteTexture(tex);
			return null;
		}
		return { tex, fbo, w, h };
	}

	function freeTarget(t: Target | null) {
		if (!t) return;
		gl!.deleteFramebuffer(t.fbo);
		gl!.deleteTexture(t.tex);
	}

	function freeTargets() {
		[paintA, paintB, velA, velB].forEach(freeTarget);
		paintA = paintB = velA = velB = null;
	}

	function clearTarget(t: Target) {
		gl!.bindFramebuffer(gl!.FRAMEBUFFER, t.fbo);
		gl!.viewport(0, 0, t.w, t.h);
		gl!.clearColor(0, 0, 0, 1);
		gl!.clear(gl!.COLOR_BUFFER_BIT);
	}

	function setBase(u: Uniforms, s: FieldState) {
		for (let i = 0; i < MAX_PINS; i++) {
			glPos[i * 2] = s.pos[i * 2];
			glPos[i * 2 + 1] = 1 - s.pos[i * 2 + 1];
		}
		gl!.uniform2fv(u.uPinPos, glPos);
		gl!.uniform3fv(u.uPinLab, s.lab);
		gl!.uniform1i(u.uPinCount, s.count);
		gl!.uniform1f(u.uPower, s.power);
		gl!.uniform1f(u.uAspect, width / height);
	}

	function bindTex(unit: number, tex: WebGLTexture, loc: WebGLUniformLocation | null) {
		gl!.activeTexture(gl!.TEXTURE0 + unit);
		gl!.bindTexture(gl!.TEXTURE_2D, tex);
		gl!.uniform1i(loc, unit);
	}

	function present(s: FieldState, mode: 0 | 1) {
		gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
		gl!.viewport(0, 0, width, height);
		gl!.useProgram(display.prog);
		setBase(display.u, s);
		gl!.uniform1i(display.u.uMode, mode);
		gl!.uniform1f(display.u.uGrain, s.grain);
		if (mode === 1 && paintA) bindTex(0, paintA.tex, display.u.uPaint);
		gl!.bindVertexArray(vao);
		gl!.drawArrays(gl!.TRIANGLES, 0, 3);
	}

	function paintPass(s: FieldState, shift: number, relax: number) {
		if (!paintA || !paintB || !velA) return;
		gl!.bindFramebuffer(gl!.FRAMEBUFFER, paintB.fbo);
		gl!.viewport(0, 0, paintB.w, paintB.h);
		gl!.useProgram(paint.prog);
		setBase(paint.u, s);
		bindTex(0, paintA.tex, paint.u.uPaint);
		bindTex(1, velA.tex, paint.u.uVel);
		gl!.uniform1f(paint.u.uShift, shift);
		gl!.uniform1f(paint.u.uRelax, relax);
		gl!.bindVertexArray(vao);
		gl!.drawArrays(gl!.TRIANGLES, 0, 3);
		[paintA, paintB] = [paintB, paintA];
	}

	return {
		get smudgeCapable() {
			return capable;
		},

		resize(w, h) {
			width = Math.max(1, Math.round(w));
			height = Math.max(1, Math.round(h));
			canvas.width = width;
			canvas.height = height;
			if (!floatTargets) return;
			freeTargets();
			const long = Math.max(width, height);
			const ps = Math.min(1, Math.min(560, Math.ceil(long / 2.5)) / long);
			const pw = Math.max(8, Math.round(width * ps));
			const ph = Math.max(8, Math.round(height * ps));
			const vs = 128 / long;
			const vw = Math.max(8, Math.round(width * vs));
			const vh = Math.max(8, Math.round(height * vs));
			paintA = makeTarget(pw, ph, gl.RGBA16F, gl.RGBA);
			paintB = makeTarget(pw, ph, gl.RGBA16F, gl.RGBA);
			velA = makeTarget(vw, vh, gl.RG16F, gl.RG);
			velB = makeTarget(vw, vh, gl.RG16F, gl.RG);
			capable = !!(paintA && paintB && velA && velB);
			if (!capable) freeTargets();
		},

		reset(s) {
			if (!capable || !velA || !velB) return;
			clearTarget(velA);
			clearTarget(velB);
			paintPass(s, 0, 1);
		},

		step(s, segments, dt, gain, relaxS) {
			if (!capable || !velA || !velB) {
				present(s, 0);
				return;
			}
			// 1. velocity
			const n = Math.min(segments.length, MAX_SEGMENTS);
			for (let i = 0; i < n; i++) {
				const g = segments[i];
				segBuf.set([g.ax, 1 - g.ay, g.bx, 1 - g.by], i * 4);
				segVBuf.set([g.vx, -g.vy, g.r], i * 3);
			}
			gl.bindFramebuffer(gl.FRAMEBUFFER, velB.fbo);
			gl.viewport(0, 0, velB.w, velB.h);
			gl.useProgram(vel.prog);
			bindTex(0, velA.tex, vel.u.uVel);
			gl.uniform1f(vel.u.uAspect, width / height);
			gl.uniform1f(vel.u.uDecay, Math.exp(-dt / 0.24));
			gl.uniform1i(vel.u.uSegCount, n);
			gl.uniform4fv(vel.u.uSeg, segBuf);
			gl.uniform3fv(vel.u.uSegV, segVBuf);
			gl.bindVertexArray(vao);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			[velA, velB] = [velB, velA];
			// 2. paint: ~98 % relaxed after relaxS seconds
			paintPass(s, dt * gain, 1 - Math.exp(-dt / (relaxS / 4)));
			// 3. display
			present(s, 1);
		},

		drawBase(s) {
			present(s, 0);
		},

		dispose() {
			freeTargets();
			gl.deleteProgram(vel.prog);
			gl.deleteProgram(paint.prog);
			gl.deleteProgram(display.prog);
			gl.deleteBuffer(buf);
			gl.deleteVertexArray(vao);
		},
	};
}
