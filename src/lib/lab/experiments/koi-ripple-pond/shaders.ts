/**
 * GLSL for the pond. Three programs:
 *   SIM_FRAG   one wave-equation step on the 256² height field (R = now, G = previous)
 *   KOI_*      instanced koi parts (body ellipses, fins, tail) into an offscreen layer
 *   POND_FRAG  the composite: shore, pebble floor seen through the refracting surface,
 *              koi layer, caustics, sky reflection, lily pads, stones, petals, food
 *
 * All positions handed in from JS are CSS pixels with y pointing down.
 */

export const SIM_SIZE = 256;
export const MAX_DROPS = 64;
export const MAX_PADS = 6;
export const MAX_STONES = 18;
export const MAX_PETALS = 28;
export const MAX_FOOD = 12;

/** Shared by the sim and the composite so the walls match what is drawn. Mirrored in scene.ts. */
const POND_SDF = /* glsl */ `
uniform vec2 uRes;
uniform float uMargin;
float pondSdf(vec2 p) {
	vec2 c = 0.5 * uRes;
	vec2 hs = max(c - vec2(uMargin), vec2(8.0));
	vec2 q = (p - c) / hs;
	float a = atan(q.y, q.x);
	float r = 1.0 + 0.035 * sin(3.0 * a + 0.7) + 0.025 * sin(5.0 * a + 2.1) + 0.012 * sin(9.0 * a + 4.0);
	float len = pow(pow(abs(q.x), 2.3) + pow(abs(q.y), 2.3), 1.0 / 2.3);
	return (len - r) * min(hs.x, hs.y);
}
`;

const HASH = /* glsl */ `
uint hashu(uint x) {
	x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16;
	return x;
}
float hash21(vec2 p) {
	ivec2 i = ivec2(floor(p));
	return float(hashu(uint(i.x) * 1973u + hashu(uint(i.y) * 9277u + 26699u)) & 0xffffffu) / 16777216.0;
}
vec2 hash22(vec2 p) {
	ivec2 i = ivec2(floor(p));
	uint h = hashu(uint(i.x) * 3329u + hashu(uint(i.y) * 6151u + 811u));
	return vec2(float(h & 0xffffu), float(h >> 16)) / 65535.0;
}
float vnoise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	float a = hash21(i);
	float b = hash21(i + vec2(1.0, 0.0));
	float c = hash21(i + vec2(0.0, 1.0));
	float d = hash21(i + vec2(1.0, 1.0));
	return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
	float s = 0.0;
	float a = 0.5;
	for (int i = 0; i < 4; i++) {
		s += a * vnoise(p);
		p = p * 2.03 + vec2(17.1, 9.3);
		a *= 0.5;
	}
	return s;
}
`;

export const QUAD_VERT = /* glsl */ `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const SIM_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uState;
uniform vec4 uDrops[${MAX_DROPS}];
uniform int uDropCount;
uniform float uDamp;
uniform float uSimSide;
${POND_SDF}
out vec4 o;
float hAt(ivec2 ip) {
	return texelFetch(uState, clamp(ip, ivec2(0), ivec2(${SIM_SIZE - 1})), 0).r;
}
void main() {
	ivec2 ip = ivec2(gl_FragCoord.xy);
	vec2 uv = gl_FragCoord.xy / ${SIM_SIZE}.0;
	vec2 s = texelFetch(uState, ip, 0).rg;
	float n = hAt(ip + ivec2(1, 0)) + hAt(ip - ivec2(1, 0)) + hAt(ip + ivec2(0, 1)) + hAt(ip - ivec2(0, 1));
	float dg = hAt(ip + ivec2(1, 1)) + hAt(ip - ivec2(1, 1)) + hAt(ip + ivec2(1, -1)) + hAt(ip - ivec2(1, -1));
	float h = s.r;
	// 9-point Laplacian: rings stay round instead of turning into squares near the source
	float lap = (4.0 * n + dg - 20.0 * h) / 6.0;
	float nh = (2.0 * h - s.g + 0.4 * lap) * uDamp;
	// a whisper of diffusion keeps the grid from ringing at the Nyquist frequency
	nh = mix(nh, (n * 0.75 + dg * 0.25) * 0.25 * uDamp, 0.03);
	for (int i = 0; i < ${MAX_DROPS}; i++) {
		if (i >= uDropCount) break;
		vec4 d = uDrops[i];
		vec2 dv = uv - d.xy;
		float k = max(0.0, 1.0 - dot(dv, dv) / (d.z * d.z));
		nh += d.w * k * k;
	}
	vec2 p = 0.5 * uRes + (uv - 0.5) * uSimSide;
	float wall = smoothstep(-3.0, 1.0, pondSdf(p));
	nh *= 1.0 - wall;
	o = vec4(clamp(nh, -4.0, 4.0), h * (1.0 - wall), 0.0, 1.0);
}
`;

export const KOI_VERT = /* glsl */ `#version 300 es
in vec2 aCorner;
in vec4 aA; // centre x, centre y, angle, kind
in vec4 aB; // half length, half width, seed, body u at centre
in vec4 aC; // body-u per local x, width ratio, flap, variety
uniform vec2 uRes;
out vec2 vL;
flat out vec4 vB;
flat out vec4 vC;
flat out float vKind;
void main() {
	vec2 local = aCorner * 1.25;
	vec2 sz = local * aB.xy;
	float c = cos(aA.z);
	float s = sin(aA.z);
	vec2 p = aA.xy + vec2(c * sz.x - s * sz.y, s * sz.x + c * sz.y);
	vL = local;
	vB = aB;
	vC = aC;
	vKind = aA.w;
	vec2 clip = p / uRes * 2.0 - 1.0;
	gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}
`;

export const KOI_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vL;
flat in vec4 vB;
flat in vec4 vC;
flat in float vKind;
uniform float uPx; // one css px in local units of a typical body segment
out vec4 o;
${HASH}
const vec3 WHITE = vec3(1.0, 0.965, 0.925);
const vec3 ORANGE = vec3(1.0, 0.53, 0.33);
const vec3 GOLD = vec3(1.0, 0.76, 0.40);
const vec3 INK = vec3(0.21, 0.23, 0.30);
vec3 skin(float u, float v, float seed, float variety) {
	vec2 q = vec2(u * 4.2, v * 1.25) + seed * 31.7;
	float n1 = fbm(q);
	float n2 = fbm(vec2(u * 7.5, v * 2.4) + seed * 13.1 + 5.0);
	float orange = smoothstep(0.47, 0.53, n1 + 0.12 * (1.0 - smoothstep(0.0, 0.18, u)));
	float ink = smoothstep(0.6, 0.65, n2) * step(0.16, u) * (1.0 - step(0.9, u));
	vec3 col;
	if (variety < 0.5) {
		col = mix(WHITE, ORANGE, orange);
	} else if (variety < 1.5) {
		col = mix(mix(WHITE, ORANGE, orange), INK, ink * 0.92);
	} else if (variety < 2.5) {
		col = mix(GOLD, WHITE, smoothstep(0.62, 0.68, n2) * 0.8);
	} else {
		float base = smoothstep(0.44, 0.5, n2 + 0.08);
		col = mix(WHITE, INK, base * 0.9);
		col = mix(col, ORANGE, orange * (1.0 - base * 0.6));
	}
	return col;
}
void main() {
	float kind = vKind;
	float seed = vB.z;
	float variety = vC.w;
	vec3 col;
	float a;
	if (kind < 0.5) {
		// body segment: an ellipse; pattern lives in continuous body coordinates
		float d = length(vL);
		float aa = uPx / max(vB.y, 1.0) * 1.4;
		a = 1.0 - smoothstep(1.0 - aa, 1.0, d);
		float u = vB.w - vL.x * vC.x;
		float v = vL.y * vC.y;
		col = skin(u, v, seed, variety);
		// rounded back: lit spine, darker flanks
		col *= 0.84 + 0.16 * (1.0 - v * v);
		col += 0.1 * exp(-v * v * 26.0) * vec3(1.0, 0.97, 0.9);
		// eyes on the head segment
		vec2 e = vec2((u - 0.06) / 0.02, (abs(v) - 0.56) / 0.17);
		col = mix(col, vec3(0.13, 0.14, 0.18), (1.0 - smoothstep(0.7, 1.0, length(e))) * step(u, 0.12));
	} else if (kind < 1.5) {
		// pectoral fin: a soft paddle with rays
		float d = length(vL * vec2(1.0, 1.0));
		a = (1.0 - smoothstep(0.85, 1.0, d)) * 0.62;
		float rays = 0.88 + 0.12 * sin(atan(vL.y, vL.x + 1.3) * 34.0);
		col = mix(WHITE, variety > 1.5 && variety < 2.5 ? GOLD : ORANGE, 0.18 + 0.2 * (1.0 - d)) * rays;
	} else {
		// tail: a forked fan opening away from its root at local x = +1
		vec2 w = vL - vec2(1.0, 0.0);
		float ang = atan(w.y, -w.x);
		float r = length(w);
		float spread = 0.5;
		float rmax = 1.55 + 0.7 * smoothstep(0.0, spread, abs(ang));
		a = (1.0 - smoothstep(spread - 0.06, spread, abs(ang))) * (1.0 - smoothstep(rmax - 0.15, rmax, r));
		a *= 0.72;
		float rays = 0.86 + 0.14 * sin(ang * 40.0);
		col = mix(WHITE, variety > 1.5 && variety < 2.5 ? GOLD : ORANGE, 0.25 * smoothstep(0.4, 1.8, r)) * rays;
	}
	if (a <= 0.002) discard;
	o = vec4(col * a, a);
}
`;

export const POND_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uState;
uniform sampler2D uKoi;
uniform float uSimSide;
uniform vec2 uResPx;
uniform float uTime;
uniform float uUnit;
uniform float uRefract;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uSky;
uniform vec3 uGrassA;
uniform vec3 uGrassB;
uniform vec3 uSand;
uniform vec4 uPads[${MAX_PADS}];
uniform int uPadCount;
uniform vec4 uStones[${MAX_STONES}];
uniform int uStoneCount;
uniform vec4 uPetals[${MAX_PETALS}];  // x, y, spin angle, height above water (0 = floating)
uniform vec4 uPetalsB[${MAX_PETALS}]; // alpha, size, tint, -
uniform int uPetalCount;
uniform vec4 uFood[${MAX_FOOD}];      // x, y, alpha, -
uniform int uFoodCount;
uniform vec4 uRing;                   // reduced-motion ring: x, y, radius, alpha
${POND_SDF}
${HASH}
out vec4 o;

vec2 simUv(vec2 p) { return (p - 0.5 * uRes) / uSimSide + 0.5; }
vec2 koiUv(vec2 p) { return vec2(p.x, uRes.y - p.y) / uRes; }
float hAt(vec2 p) { return texture(uState, simUv(p)).r; }

vec3 pebbles(vec2 fp, float cell, float density, out float gap) {
	vec2 g = fp / cell;
	vec2 i = floor(g);
	vec2 f = fract(g);
	float best = 0.0;
	vec2 bestR = vec2(0.0);
	float bestH = 0.0;
	float bestRad = 1.0;
	for (int y = -1; y <= 1; y++) {
		for (int x = -1; x <= 1; x++) {
			vec2 off = vec2(float(x), float(y));
			vec2 h = hash22(i + off);
			float hh = hash21((i + off) * 1.7 + 3.0);
			if (hh > density) continue;
			vec2 pt = off + 0.25 + 0.5 * h - f;
			// slightly oval pebbles, each with its own lean
			float lean = hh * 40.0;
			vec2 e = vec2(cos(lean) * pt.x + sin(lean) * pt.y, -sin(lean) * pt.x + cos(lean) * pt.y);
			e.y *= 1.25 + 0.4 * h.x;
			float rad = 0.3 + 0.22 * h.y;
			float dist = length(e);
			float m = 1.0 - smoothstep(rad - 0.07, rad, dist);
			if (m > best) { best = m; bestR = e / rad; bestH = hh / density; bestRad = rad; }
		}
	}
	gap = 1.0 - best;
	float hb = bestH;
	vec3 c = vec3(0.86, 0.80, 0.69);
	if (hb < 0.2) c = vec3(0.76, 0.80, 0.73);
	else if (hb < 0.38) c = vec3(0.93, 0.89, 0.81);
	else if (hb < 0.52) c = vec3(0.66, 0.74, 0.77);
	else if (hb < 0.68) c = vec3(0.83, 0.71, 0.60);
	else if (hb < 0.8) c = vec3(0.6, 0.64, 0.62);
	// dome lighting from the upper left, a darker contact rim
	float lit = dot(-bestR, normalize(vec2(-0.55, -0.85)));
	c *= 0.92 + 0.22 * lit;
	c *= 1.0 - 0.18 * smoothstep(0.6, 1.0, length(bestR));
	c *= 0.94 + 0.06 * vnoise(fp * 0.5);
	float mott = fbm(fp / (60.0 * cell / 17.0));
	vec3 sand = uSand * (0.88 + 0.1 * vnoise(fp * 0.8) + 0.1 * mott);
	return mix(sand, c, best);
}

float padShape(vec2 p, vec4 pad, float scale) {
	vec2 q = p - pad.xy;
	float c = cos(pad.w);
	float s = sin(pad.w);
	q = vec2(c * q.x + s * q.y, -s * q.x + c * q.y) / (pad.z * scale);
	float r = length(q);
	float ang = atan(q.y, q.x);
	float notch = smoothstep(0.1, 0.16, abs(ang)) + smoothstep(0.3, 0.18, r);
	float disc = 1.0 - smoothstep(0.96, 1.0 + 1.5 / (pad.z * scale), r);
	return disc * clamp(notch, 0.0, 1.0);
}

float ambientCaustic(vec2 q, float t) {
	vec2 w = q + 0.55 * vec2(sin(q.y * 1.3 + t * 0.7), sin(q.x * 1.1 - t * 0.6));
	vec2 w2 = q * 1.41 + 0.5 * vec2(sin(q.y * 1.7 - t * 0.5 + 1.3), sin(q.x * 1.5 + t * 0.8));
	float a = abs(sin(w.x + t * 0.3) * sin(w.y - t * 0.2));
	float b = abs(sin(w2.x - t * 0.25) * sin(w2.y + t * 0.15));
	return pow(1.0 - a, 7.0) * 0.6 + pow(1.0 - b, 7.0) * 0.5;
}

vec2 rot(vec2 v, float a) {
	float c = cos(a);
	float s = sin(a);
	return vec2(c * v.x + s * v.y, -s * v.x + c * v.y);
}

float petalShape(vec2 q) {
	// teardrop along +x with a soft notch at the wide end
	float w = 0.42 + 0.3 * smoothstep(-1.0, 0.7, q.x);
	float e = length(vec2(q.x, q.y / w));
	float body = 1.0 - smoothstep(0.86, 1.0, e);
	float notch = smoothstep(0.0, 0.08, (0.8 - q.x) + abs(q.y) * 1.1 - 0.12);
	return body * notch;
}

void main() {
	vec2 p = vec2(gl_FragCoord.x, uResPx.y - gl_FragCoord.y) * (uRes.x / uResPx.x);
	float u = uUnit;
	float d = pondSdf(p);
	float minHalf = min(uRes.x, uRes.y) * 0.5 - uMargin;
	vec3 col;

	// ---- water ----
	vec3 water = vec3(0.0);
	if (d < 2.0) {
		float cell = uSimSide / ${SIM_SIZE}.0;
		float e1 = cell;
		float h = hAt(p);
		float hl = hAt(p - vec2(e1, 0.0));
		float hr = hAt(p + vec2(e1, 0.0));
		float hu = hAt(p - vec2(0.0, e1));
		float hd = hAt(p + vec2(0.0, e1));
		vec2 g = vec2(hr - hl, hd - hu);
		float lap = hAt(p - vec2(2.0 * e1, 0.0)) + hAt(p + vec2(2.0 * e1, 0.0)) + hAt(p - vec2(0.0, 2.0 * e1)) + hAt(p + vec2(0.0, 2.0 * e1)) - 4.0 * h;

		float depth = smoothstep(0.0, minHalf * 0.55, -d);
		vec2 off = -g * uRefract * 70.0 * u * (0.4 + 0.6 * depth);
		vec2 fp = p + off;
		float gap;
		vec3 fl = pebbles(fp, 21.0 * u, 0.5, gap);

		// caustics: a slow ambient net plus focusing from the live surface curvature
		float amb = ambientCaustic(fp / (34.0 * u) + g * 6.0, uTime * 0.6);
		float focus = clamp(-lap * 9.0, 0.0, 1.2);
		float dim = clamp(lap * 5.0, 0.0, 0.35);
		fl *= 1.0 - dim;
		fl += (amb * 0.2 + focus * 0.75) * vec3(1.0, 0.98, 0.9) * (1.0 - 0.35 * depth);

		// shadows on the floor: koi layer (soft), lily pads, floating petals
		vec2 so = vec2(7.0, 11.0) * u * (0.7 + 0.8 * depth);
		float ksh = 0.0;
		ksh += texture(uKoi, koiUv(p - so)).a * 0.4;
		ksh += texture(uKoi, koiUv(p - so + vec2(2.5, 0.0) * u)).a * 0.15;
		ksh += texture(uKoi, koiUv(p - so - vec2(2.5, 0.0) * u)).a * 0.15;
		ksh += texture(uKoi, koiUv(p - so + vec2(0.0, 2.5) * u)).a * 0.15;
		ksh += texture(uKoi, koiUv(p - so - vec2(0.0, 2.5) * u)).a * 0.15;
		float psh = 0.0;
		for (int i = 0; i < ${MAX_PADS}; i++) {
			if (i >= uPadCount) break;
			psh = max(psh, padShape(p - so * 1.3, uPads[i], 1.0));
		}
		fl *= 1.0 - 0.32 * ksh - 0.28 * psh;

		// water body: pastel tint deepening toward the middle
		vec3 tint = mix(uShallow, uDeep, depth);
		vec3 c = mix(fl * vec3(0.84, 0.92, 0.93), tint, 0.46 + 0.4 * depth);

		// koi, slightly refracted, slightly veiled by the water above them
		vec4 k = texture(uKoi, koiUv(p + off * 0.4));
		c = mix(k.rgb, tint * k.a, 0.14) + c * (1.0 - k.a);

		// surface: sky sheen on slopes, sun glints, a bright lip at the shore
		float slope = length(g);
		c = mix(c, uSky, clamp(0.04 + slope * 2.6, 0.0, 0.5));
		vec3 n = normalize(vec3(-g * 7.0, 1.0));
		vec3 hv = normalize(normalize(vec3(-0.35, -0.5, 1.0)) + vec3(0.0, 0.0, 1.0));
		float spec = pow(max(dot(n, hv), 0.0), 900.0);
		c += spec * 1.2 * vec3(1.0, 0.99, 0.95);
		float lip = smoothstep(-6.0 * u, -1.0, d);
		c = mix(c, uSky, lip * 0.3);

		// lily pads, bobbing with the surface under them
		for (int i = 0; i < ${MAX_PADS}; i++) {
			if (i >= uPadCount) break;
			vec4 pad = uPads[i];
			float bob = 1.0 + clamp(hAt(pad.xy), -0.6, 0.6) * 0.12;
			float m = padShape(p, pad, bob);
			if (m > 0.0) {
				vec2 q = rot(p - pad.xy, pad.w) / (pad.z * bob);
				float r = length(q);
				float veins = 1.0 - smoothstep(0.0, 0.05, abs(sin(atan(q.y, q.x) * 7.0)) * r);
				vec3 pc = mix(vec3(0.6, 0.82, 0.55), vec3(0.74, 0.9, 0.64), smoothstep(0.9, 0.2, r));
				pc *= 0.95 + 0.08 * dot(normalize(q + 0.001), normalize(vec2(-0.6, -0.8))) * r;
				pc = mix(pc, pc * 0.82, smoothstep(0.82, 0.98, r));
				pc = mix(pc, vec3(0.82, 0.94, 0.72), veins * 0.35 * step(0.2, r));
				if (i < 2) {
					vec2 fq = (q - vec2(-0.25, 0.2)) / 0.42;
					float fr = length(fq);
					float fa = atan(fq.y, fq.x);
					float petalR = 0.75 + 0.25 * cos(fa * 8.0);
					float fm = 1.0 - smoothstep(petalR - 0.08, petalR, fr);
					vec3 fc = mix(vec3(1.0, 0.94, 0.96), vec3(0.98, 0.68, 0.79), smoothstep(0.05, 0.9, fr));
					fc = mix(vec3(1.0, 0.86, 0.45), fc, smoothstep(0.12, 0.22, fr));
					pc = mix(pc * (1.0 - 0.25 * (1.0 - smoothstep(petalR, petalR + 0.3, fr))), fc, fm);
				}
				c = mix(c, pc, m);
			}
		}
		water = c;
	}

	// ---- shore: wet sand, a pebble beach, pastel grass ----
	vec3 shore = vec3(0.0);
	if (d > -2.0) {
		float bw = 13.0 * u;
		float gap;
		vec3 beach = pebbles(p, 9.0 * u, 0.85, gap);
		beach = mix(beach, uSand, 0.25) * mix(0.82, 1.0, smoothstep(0.0, bw * 0.6, d));
		float gn = fbm(p / (90.0 * u));
		float tuft = vnoise(vec2(p.x / (2.6 * u), p.y / (9.0 * u)) + gn * 4.0);
		vec3 grass = mix(uGrassB, uGrassA, smoothstep(0.35, 0.7, gn));
		grass *= 0.9 + 0.16 * tuft;
		vec2 fc = floor(p / (16.0 * u));
		float fh = hash21(fc + 41.0);
		if (fh > 0.93) {
			vec2 fo = (hash22(fc + 7.0) - 0.5) * 9.0 * u;
			float fd = length(p - (fc + 0.5) * 16.0 * u - fo);
			vec3 bloom = fh > 0.975 ? vec3(1.0, 0.8, 0.86) : vec3(1.0, 0.98, 0.93);
			grass = mix(grass, bloom, 1.0 - smoothstep(1.3 * u, 2.2 * u, fd));
		}
		float edgeNoise = (vnoise(p / (7.0 * u)) - 0.5) * 6.0 * u;
		float toGrass = smoothstep(bw - 2.0, bw + 2.0, d + edgeNoise);
		shore = mix(beach, grass, toGrass);
		// a soft lip of shadow where grass overhangs the sand
		shore *= 1.0 - 0.12 * (1.0 - smoothstep(0.0, 5.0 * u, abs(d + edgeNoise - bw)));
	}
	col = mix(water, shore, smoothstep(-1.0, 1.0, d));

	// ---- stones: shadow first, then the stone ----
	for (int i = 0; i < ${MAX_STONES}; i++) {
		if (i >= uStoneCount) break;
		vec4 s = uStones[i];
		vec2 q = p - s.xy;
		float ang = atan(q.y, q.x);
		float wob = 1.0 + 0.07 * sin(ang * 3.0 + s.w * 6.0) + 0.04 * sin(ang * 5.0 + s.w * 11.0);
		float r = s.z * wob;
		vec2 sq = q - vec2(5.0, 7.0) * u;
		float sh = 1.0 - smoothstep(r * 0.85, r * 1.25, length(sq));
		col *= 1.0 - 0.22 * sh;
		float dist = length(q);
		float m = 1.0 - smoothstep(r - 1.2, r, dist);
		if (m > 0.0) {
			vec2 nq = q / r;
			float lit = dot(nq, normalize(vec2(-0.55, -0.85)));
			vec3 sc = mix(vec3(0.74, 0.73, 0.62), vec3(0.84, 0.82, 0.71), fract(s.w * 7.3));
			float moss = smoothstep(0.45, 0.65, fbm(q / (9.0 * u) + s.w * 20.0)) * smoothstep(0.2, -0.6, nq.y);
			sc = mix(sc, vec3(0.6, 0.72, 0.44), moss * 0.85);
			sc *= 0.82 + 0.3 * lit * (1.0 - 0.5 * dot(nq, nq));
			sc *= 1.0 - 0.18 * smoothstep(0.7, 1.0, length(nq));
			sc += 0.06 * vnoise(q / (2.0 * u));
			col = mix(col, sc, m);
		}
	}

	// ---- food pellets ----
	for (int i = 0; i < ${MAX_FOOD}; i++) {
		if (i >= uFoodCount) break;
		vec4 f = uFood[i];
		float fd = length(p - f.xy);
		float m = (1.0 - smoothstep(2.4 * u, 3.4 * u, fd)) * f.z;
		vec3 fc = mix(vec3(0.78, 0.52, 0.32), vec3(0.95, 0.76, 0.55), smoothstep(2.5 * u, 0.0, length(p - f.xy + vec2(0.8) * u)));
		col = mix(col, fc, m);
	}

	// ---- petals: shadows, then petals (falling ones are larger and further from their shadow) ----
	for (int i = 0; i < ${MAX_PETALS}; i++) {
		if (i >= uPetalCount) break;
		vec4 pt = uPetals[i];
		vec4 pb = uPetalsB[i];
		float size = pb.y * (1.0 + pt.w * 0.7);
		vec2 so = vec2(6.0, 9.0) * u * (0.4 + pt.w * 5.0);
		vec2 q = rot(p - pt.xy - so, pt.z) / size;
		if (dot(q, q) < 2.0) col *= 1.0 - 0.18 * pb.x * petalShape(q) / (1.0 + pt.w * 2.0);
	}
	for (int i = 0; i < ${MAX_PETALS}; i++) {
		if (i >= uPetalCount) break;
		vec4 pt = uPetals[i];
		vec4 pb = uPetalsB[i];
		float size = pb.y * (1.0 + pt.w * 0.7);
		vec2 q = rot(p - pt.xy, pt.z) / size;
		if (dot(q, q) > 2.0) continue;
		float m = petalShape(q) * pb.x;
		vec3 pc = mix(vec3(0.97, 0.6, 0.72), vec3(1.0, 0.9, 0.93), smoothstep(-1.0, 0.6, q.x));
		pc = mix(pc, vec3(1.0, 0.97, 0.98), pb.z * 0.5);
		pc *= 0.94 + 0.08 * (1.0 - abs(q.y) * 2.0);
		col = mix(col, pc, m);
	}

	// ---- reduced-motion ring: one soft static circle that fades ----
	if (uRing.w > 0.0) {
		float rd = length(p - uRing.xy) - uRing.z;
		col = mix(col, uSky, uRing.w * 0.55 * exp(-rd * rd / (6.0 * u * u)) * step(d, 0.0));
	}

	// gentle vignette to sit the pond in the frame
	vec2 vq = (p - 0.5 * uRes) / uRes;
	col *= 1.0 - 0.18 * smoothstep(0.35, 0.75, length(vq * vec2(1.0, 0.9)));
	o = vec4(col, 1.0);
}
`;
