/**
 * A point samples the same (u,v) on every surface, so morphs have a continuous
 * path, even if the visitor picks a third shape halfway through a transition.
 * The vertex ID supplies the lattice. No geometry buffers or per-frame uploads.
 */
export const columns = 1320;
export const rows = 64;

export const vertex = `#version 300 es
precision highp float;
uniform float time;
uniform float height;
uniform vec4 weights;
uniform vec3 pointer;
out vec4 light;
const float tau = 6.28318530718;

mat2 rotate(float a) {
	float c = cos(a), s = sin(a);
	return mat2(c, s, -s, c);
}

vec3 hash(float seed) {
	vec3 p = fract(vec3(seed) * vec3(0.1031, 0.1030, 0.0973));
	p += dot(p, p.yzx + 33.33);
	return fract((p.xxy + p.yzz) * p.zyx);
}

vec3 spark(float u, float v) {
	// Four quadratic arcs, swept around a curved, twisting section.
	float a = fract(u * 4.);
	vec2 arc = vec2((1.-a)*(1.-a), a*a) + .34*a*(1.-a);
	float t = (v-.5)*3.05;
	float radius = .66 + .292*cos(t*1.77);
	float twist = -.225 + .28*sin(t)*sin(t) + .055*sin(time*.63 + 3.*t);
	vec2 p = rotate(floor(u*4.)*tau*.25 + twist) * arc * radius;
	return vec3(p.x*1.21, p.y, .5*sin(t*1.64) + .07*cos(tau*u*4.));
}

vec3 knot(float u, float v) {
	float a = u*tau;
	float b = v*tau + time*.3;
	float r = .59 + .235*cos(3.*a) + .155*cos(b);
	vec3 p = vec3(r*cos(2.*a), r*sin(2.*a), .36*sin(3.*a) + .16*sin(b));
	p.yz = rotate(.38 + .22*sin(time*.5)) * p.yz;
	p.xy = rotate(.4 + time*.12) * p.xy;
	return p * .96;
}

vec3 wave(float u, float v) {
	vec2 xz = vec2(u-.5, v-.5);
	float y = .23*sin(8.*u + 5.*v + time) + .12*cos(3.*u - 10.*v + time*.7);
	vec3 p = vec3(2.25*xz.x, y, 1.6*xz.y);
	p.xz = rotate(.27)*p.xz;
	p.yz = rotate(-.54)*p.yz;
	return p;
}

vec3 orb(float u, float v) {
	float a = u*tau;
	float b = acos(2.*v-1.);
	float r = .79 + .075*sin(6.*a+time)*sin(5.*b)*sin(b);
	vec3 p = r*vec3(cos(a)*sin(b), cos(b), sin(a)*sin(b));
	p.xz = rotate(.25*time + .6*sin(4.*b+time*.6)) * p.xz;
	p.xy = rotate(.42)*p.xy;
	return p;
}

void main() {
	float id = float(gl_VertexID);
	vec3 seed = hash(id+1.);
	vec3 noise = hash(id+311.) - .5;
	float u = mod(id,${columns}.) / ${columns}.;
	float v = (floor(id / ${columns}.)+.5) / ${rows}.;

	vec3 p = vec3(0.);
	if (weights.x > 0.) p += weights.x*spark(u,v);
	if (weights.y > 0.) p += weights.y*knot(u,v);
	if (weights.z > 0.) p += weights.z*wave(u,v);
	if (weights.w > 0.) p += weights.w*orb(u,v);

	// Sparse free particles around the surface and a burst in between forms.
	float dust = pow(seed.z, 22.);
	float scatter = 1. - dot(weights, weights);
	p += (.0007 + dust * 2.2 + .8*scatter) * noise;
	p.xy += dust*.16*vec2(sin(time*.4 + seed.x*tau), cos(time*.5 + seed.y*tau));
	p.xz = rotate(-.29+.06*sin(.56*time) + pointer.x * pointer.z*.22) * p.xz;
	p.yz = rotate(-.16+.07*cos(.49*time) + pointer.y * pointer.z*.27) * p.yz;

	vec2 delta = p.xy - pointer.xy;
	float force = exp(-12.*dot(delta,delta)) * pointer.z;
	p.xy += force*(delta*1.7 + .13*noise.xy);
	float hue = .46 + p.x*.44 - p.y*.18 + .35*p.z + .105*sin(v*11.+u*tau*2.+time*.55);
	vec3 color = mix(vec3(1.,.29,.50),vec3(.45,.22,1.),smoothstep(.0,.48,hue));
	color = mix(color,vec3(.16,.66,1.),smoothstep(.54,.96,hue));
	float intensity = (.53 + seed.y*.62) * (1.14 + p.z*1.12);
	intensity *= .82 + .18*sin(time*1.4 + seed.x*tau);
	intensity *= 1. - .68*smoothstep(.002,.25,dust);
	intensity *= 1. - smoothstep(.91, 1., max(abs(p.x/1.5), abs(p.y)));
	float size = (1.32 + seed.x*1.04 + dust*1.5) * height/450.;
	gl_PointSize = max(1.5,size);
	light = vec4(color, intensity * min(1.,size/gl_PointSize));
	gl_Position = vec4(p.x/1.5,p.y,0.,1.);
}`;

const fragment = `#version 300 es
precision mediump float;
in vec4 light;
out vec4 result;

void main() {
	vec2 d = gl_PointCoord-.5;
	float falloff = max(0.,1.-4.*dot(d,d));
	result = light * vec4(vec3(1.),falloff);
}`;

export function createParticles(canvas: HTMLCanvasElement) {
	const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
	if (!gl) return null;
	const program = gl.createProgram();
	if (!program) return null;
	for (const [type, source] of [
		[gl.VERTEX_SHADER, vertex],
		[gl.FRAGMENT_SHADER, fragment],
	] as const) {
		const shader = gl.createShader(type);
		if (!shader) {
			gl.deleteProgram(program);
			return null;
		}
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
		gl.deleteShader(shader);
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		gl.deleteProgram(program);
		return null;
	}
	gl.useProgram(program);
	gl.enable(gl.BLEND);
	gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
	const time = gl.getUniformLocation(program, "time");
	const height = gl.getUniformLocation(program, "height");
	const weights = gl.getUniformLocation(program, "weights");
	const pointer = gl.getUniformLocation(program, "pointer");
	return {
		draw(t: number, mix: Float32Array, x: number, y: number, strength: number) {
			gl.viewport(0, 0, canvas.width, canvas.height);
			gl.uniform1f(time, t);
			gl.uniform1f(height, canvas.height);
			gl.uniform4fv(weights, mix);
			gl.uniform3f(pointer, x, y, strength);
			gl.clear(gl.COLOR_BUFFER_BIT);
			gl.drawArrays(gl.POINTS, 0, columns * rows);
		},
		destroy: () => gl.deleteProgram(program),
	};
}
