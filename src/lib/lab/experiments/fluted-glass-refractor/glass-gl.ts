/**
 * Raw WebGL2 renderer for the fluted pane. One full-screen triangle, one
 * fragment shader: the backdrop (two SDF blobs) is evaluated analytically at
 * every refracted, dispersed and frosted sample position, so there is no
 * offscreen texture and no second pass.
 */

const VERT = /* glsl */ `#version 300 es
void main() {
	vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
	gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG = /* glsl */ `#version 300 es
precision highp float;

uniform vec2 uRes;      // backing store, device px
uniform float uDpr;
uniform float uTime;    // drift clock, seconds
uniform float uWidth;   // flute width, css px
uniform float uAngle;   // flute angle, radians, 0 = vertical
uniform float uWave;    // sine bend amplitude, fraction of the short side
uniform float uRefr;
uniform float uFrost;
uniform float uGlare;
uniform vec2 uLight;    // light direction in the pane plane, roughly -1..1

out vec4 outColor;

float smin(float a, float b, float k) {
	float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
	return mix(b, a, h) - k * h * (1.0 - h);
}

float hash(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

// The thing behind the glass: a warm blob and a cool blob, smooth-unioned.
// pc is css px from the centre, y up.
vec3 backdrop(vec2 pc) {
	float m = min(uRes.x, uRes.y) / uDpr;
	vec2 s = pc / m;
	float t = uTime;
	vec2 cA = vec2(-0.17 + 0.12 * sin(t * 0.29), 0.07 + 0.08 * sin(t * 0.21 + 1.1));
	vec2 cB = vec2(0.24 + 0.1 * sin(t * 0.23 + 2.4), -0.13 + 0.09 * cos(t * 0.27 + 0.4));
	float rA = 0.27 + 0.02 * sin(t * 0.37);
	float rB = 0.2 + 0.02 * sin(t * 0.41 + 1.7);
	float dA = length(s - cA) - rA;
	float dB = length(s - cB) - rB;
	float d = smin(dA, dB, 0.1);

	// Ground: pale lilac haze warming to blush toward the bottom right.
	vec3 col = mix(vec3(0.80, 0.80, 0.97), vec3(0.99, 0.86, 0.85),
		clamp(0.5 - s.y * 0.8 + s.x * 0.35, 0.0, 1.0));

	float warm = clamp(0.5 + (dB - dA) * 3.5, 0.0, 1.0);
	vec3 rim = mix(vec3(0.47, 0.30, 0.96), vec3(0.93, 0.26, 0.55), warm);
	vec3 body = mix(vec3(0.70, 0.22, 0.88), vec3(1.0, 0.33, 0.24), warm);
	vec3 core = mix(vec3(0.98, 0.40, 0.62), vec3(1.0, 0.56, 0.20), warm);

	col = mix(col, rim, smoothstep(0.012, -0.012, d));
	col = mix(col, body, smoothstep(-0.02, -0.11, d));
	col = mix(col, core, smoothstep(-0.08, -0.22, d));
	col = mix(col, vec3(1.0, 0.84, 0.52), smoothstep(-0.13, -0.26, dA) * 0.55);
	return col;
}

void main() {
	vec2 pc = (gl_FragCoord.xy - 0.5 * uRes) / uDpr;
	float m = min(uRes.x, uRes.y) / uDpr;

	// Flute frame: u runs across the ribs, v along them.
	vec2 eu = vec2(cos(uAngle), sin(uAngle));
	vec2 ev = vec2(-eu.y, eu.x);
	float qx = dot(pc, eu);
	float qy = dot(pc, ev);
	float amp = uWave * m;
	float k = 6.2831853 / (0.9 * m);
	float u = qx + amp * sin(qy * k);
	// Across-rib direction in screen space (gradient of u), bent by the wave.
	vec2 g = normalize(eu + amp * k * cos(qy * k) * ev);

	float x = fract(u / uWidth) * 2.0 - 1.0;      // -1..1 across one flute
	float h = sqrt(max(1.0 - x * x, 0.0));       // convex profile
	float slope = x / sqrt(max(1.0 - x * x, 0.12)); // -dh/dx, softened at the seam
	float off = slope * uRefr * uWidth * 1.15;
	// Dispersion grows faster than the bend, so fringes bloom at full refraction.
	float disp = 0.03 + 0.12 * uRefr * uRefr;
	vec2 pR = pc + g * off * (1.0 + disp);
	vec2 pG = pc + g * off;
	vec2 pB = pc + g * off * (1.0 - disp);

	// Frost: 9 taps on a golden-angle spiral, rotated per pixel so the
	// undersampling turns into grain instead of ghost copies.
	float rad = uFrost * (uWidth * 0.9 + 14.0);
	int n = uFrost > 0.004 ? 9 : 1;
	float rot = hash(gl_FragCoord.xy) * 6.2831853;
	vec3 acc = vec3(0.0);
	for (int i = 0; i < 9; i++) {
		if (i >= n) break;
		float a = float(i) * 2.3999632 + rot;
		vec2 o = vec2(cos(a), sin(a)) * rad * sqrt((float(i) + 0.5) / 9.0);
		acc.r += backdrop(pR + o).r;
		acc.g += backdrop(pG + o).g;
		acc.b += backdrop(pB + o).b;
	}
	vec3 col = acc / float(n);

	// Glass body: a faint milky veil that thickens with frost.
	col = mix(col, vec3(0.97, 0.96, 1.0), 0.05 + uFrost * 0.16);

	// Rib shading: darker flanks and a thin groove at each seam.
	float ax = abs(x);
	float aa = fwidth(x) * 1.5;
	col *= 1.0 - 0.16 * pow(ax, 5.0);
	col *= 1.0 - 0.14 * smoothstep(1.0 - 0.06 - aa, 1.0 - aa * 0.5, ax);

	// Glare: Blinn specular from the profile normal against the steered light.
	vec3 n3 = normalize(vec3(g * x, h + 0.08));
	vec3 L = normalize(vec3(uLight * 1.7, 0.55));
	vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
	// A rib is a cylinder: only the half-vector part across the rib matters, so
	// every rib keeps its glare line wherever the light sits along the axis.
	vec2 axis = vec2(-g.y, g.x);
	float along = dot(H.xy, axis);
	H = normalize(H - vec3(axis * along, 0.0));
	float nh = max(dot(n3, H), 0.0);
	// Frost scatters the highlight: the line widens and dims as the pane clouds.
	float fz = clamp(uFrost, 0.0, 1.0);
	float spec = pow(nh, mix(140.0, 36.0, fz)) * mix(1.25, 0.7, fz) + pow(nh, 14.0) * 0.1;
	col += spec * uGlare * (1.0 - 0.45 * abs(along)) * vec3(1.0, 0.97, 0.93);

	col += (hash(gl_FragCoord.xy + 17.0) - 0.5) / 255.0;
	outColor = vec4(col, 1.0);
}`;

export interface GlassUniforms {
	time: number;
	width: number;
	angle: number;
	wave: number;
	refraction: number;
	frost: number;
	glare: number;
	lightX: number;
	lightY: number;
}

export interface GlassRenderer {
	resize(cssW: number, cssH: number, dpr: number): void;
	draw(u: GlassUniforms): void;
	dispose(): void;
}

const NAMES = [
	"uRes",
	"uDpr",
	"uTime",
	"uWidth",
	"uAngle",
	"uWave",
	"uRefr",
	"uFrost",
	"uGlare",
	"uLight",
] as const;

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
	const sh = gl.createShader(type);
	if (!sh) throw new Error("shader alloc failed");
	gl.shaderSource(sh, src);
	gl.compileShader(sh);
	if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
		const log = gl.getShaderInfoLog(sh);
		gl.deleteShader(sh);
		throw new Error(log ?? "shader compile failed");
	}
	return sh;
}

/** Returns null when WebGL2 is unavailable; the caller shows a still fallback. */
export function createGlassRenderer(canvas: HTMLCanvasElement): GlassRenderer | null {
	const gl = canvas.getContext("webgl2", {
		antialias: false,
		alpha: false,
		depth: false,
		stencil: false,
		powerPreference: "high-performance",
	});
	if (!gl) return null;

	let program: WebGLProgram | null = null;
	let vao: WebGLVertexArrayObject | null = null;
	let loc: Partial<Record<(typeof NAMES)[number], WebGLUniformLocation | null>> = {};
	let dpr = 1;
	let lost = false;

	function build(): boolean {
		if (!gl) return false;
		const vs = compile(gl, gl.VERTEX_SHADER, VERT);
		const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
		const p = gl.createProgram();
		if (!p) return false;
		gl.attachShader(p, vs);
		gl.attachShader(p, fs);
		gl.linkProgram(p);
		gl.deleteShader(vs);
		gl.deleteShader(fs);
		if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
			gl.deleteProgram(p);
			return false;
		}
		program = p;
		vao = gl.createVertexArray();
		loc = {};
		for (const name of NAMES) loc[name] = gl.getUniformLocation(p, name);
		return true;
	}

	try {
		if (!build()) return null;
	} catch (err) {
		console.warn("[fluted-glass-refractor]", err);
		return null;
	}

	const onLost = (e: Event) => {
		e.preventDefault();
		lost = true;
	};
	const onRestored = () => {
		lost = false;
		try {
			build();
		} catch {
			program = null;
		}
	};
	canvas.addEventListener("webglcontextlost", onLost);
	canvas.addEventListener("webglcontextrestored", onRestored);

	return {
		resize(cssW, cssH, nextDpr) {
			dpr = nextDpr;
			const w = Math.max(1, Math.round(cssW * dpr));
			const h = Math.max(1, Math.round(cssH * dpr));
			if (canvas.width !== w || canvas.height !== h) {
				canvas.width = w;
				canvas.height = h;
			}
		},
		draw(u) {
			if (lost || !program) return;
			gl.viewport(0, 0, canvas.width, canvas.height);
			gl.useProgram(program);
			gl.bindVertexArray(vao);
			gl.uniform2f(loc.uRes ?? null, canvas.width, canvas.height);
			gl.uniform1f(loc.uDpr ?? null, dpr);
			gl.uniform1f(loc.uTime ?? null, u.time);
			gl.uniform1f(loc.uWidth ?? null, u.width);
			gl.uniform1f(loc.uAngle ?? null, u.angle);
			gl.uniform1f(loc.uWave ?? null, u.wave);
			gl.uniform1f(loc.uRefr ?? null, u.refraction);
			gl.uniform1f(loc.uFrost ?? null, u.frost);
			gl.uniform1f(loc.uGlare ?? null, u.glare);
			gl.uniform2f(loc.uLight ?? null, u.lightX, u.lightY);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		},
		dispose() {
			canvas.removeEventListener("webglcontextlost", onLost);
			canvas.removeEventListener("webglcontextrestored", onRestored);
			if (program) gl.deleteProgram(program);
			if (vao) gl.deleteVertexArray(vao);
			program = null;
			gl.getExtension("WEBGL_lose_context")?.loseContext();
		},
	};
}
