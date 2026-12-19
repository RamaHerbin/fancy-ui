/**
 * Molten shaders for the molten engine (GLSL ES 3.00): one liquid-chrome
 * material for a glossy button, a liquid switch and a liquid slider.
 *
 * One fullscreen triangle per view; the viewport is the view's slot in the
 * shared drawing buffer. The scene is a signed distance field raymarched
 * front to back through a thin slab. Scene units are half the control's
 * height: the button body and the switch track have radius 1, the slider bar
 * MOLTEN_LOOK.SL_R. `uL` is the half length of the capsule's straight part.
 *
 * Scenes (uKind)
 *   0 button  a capsule that, while hovered, bends into a smooth bean and
 *             grows MOLTEN_RIBBONS round tubes of the same liquid orbiting it
 *             on rounded-square loops; a press squashes body and orbit.
 *   1 switch  a pill track, a recessed glass lens thumb, and up to
 *             MOLTEN_MAX_DROPS droplets; moving the thumb bulges the track
 *             ahead of it and swells the far end.
 *   2 slider  a thinner bar that necks into a glass lens thumb; dragging
 *             swells the bar near the thumb and sends a ripple along it.
 *
 * Material: a saturated body of hue uHue whose centre sinks to a deeper hue,
 * a wide thin-film band near the outline, a warm fresnel rim, an inset glassy
 * lip, and soft reflections of a procedural studio (overhead strip, broad key,
 * one soft highlight, floor bounce), capped so no area burns to white. The
 * lens is glass: the refracted ray samples the liquid's hue and an opal fill
 * over near-white, ringed by an iridescent chrome bead. Output is
 * premultiplied; a tight in-shader bloom comes from the ray's closest approach.
 *
 * Framework-free and DOM-free.
 */

/** Liquid tubes orbiting a hovered button. */
export const MOLTEN_RIBBONS = 3;

/** Droplet slots the shader reads. */
export const MOLTEN_MAX_DROPS = 3;

/** Raymarch budget per pixel. */
export const MOLTEN_MAX_STEPS = 56;

/** Scene kinds, as the shader's uKind. */
export const MOLTEN_KINDS = Object.freeze({ button: 0, switch: 1, slider: 2 } as const);

/** Look constants, injected into the shader as `const float NAME`. */
export const MOLTEN_LOOK = Object.freeze({
	// march
	STEP_SCALE: 0.72, // conservative step: some pieces of the field are not exact distances
	HIT_EPS: 0.0025,
	Z_SPAN: 2.4, // half depth of the marched slab
	// colour
	CORE_SHIFT: -0.09, // hue turns at normal incidence: the core sinks to a deeper hue
	FLANK_SHIFT: 0.02, // hue turns on the flanks: they lift to a hotter hue
	CORE_LO: 0.82, // N·V where the dark core starts: only the centre of the face darkens
	CORE_DARK: 0.6,
	FLANK_GAIN: 1.22,
	LOWER_DIM: 0.78,
	FILM_RIPPLE: 0.016,
	FRINGE_LO: 0.3, // thin-film band, as a grazing amount (1 − N·V)
	FRINGE_HI: 0.78,
	FRINGE_SPAN: 0.95, // hue turns swept across the band
	FRINGE_GAIN: 0.55,
	PASTEL: 0.14, // white mixed into a hue-wheel bar
	// rim and lip
	RIM_POWER: 2.5,
	RIM_GAIN: 0.95,
	LIP_AT: 0.27,
	LIP_W: 0.06,
	LIP_GAIN: 0.32,
	// light
	ENV_GAIN: 1.0,
	STRIP_AT: 0.7, // overhead strip, reflected r.y centre (soft gaussian)
	STRIP_W: 0.11,
	STRIP_GAIN: 2.4,
	KEY_POW: 5.0,
	KEY_GAIN: 0.9,
	SPEC_POW: 34.0,
	SPEC_GAIN: 4.2,
	FLOOR_GAIN: 0.4,
	REFL_CLAMP: 2.0,
	EXPOSURE: 1.3,
	// glow
	GLOW_FALLOFF: 26.0,
	GLOW_GAIN: 0.2,
	// ribbons
	RIBBON_GAP: 0.55, // orbit reach beyond the body ends
	RIBBON_LIFT: 2.05, // orbit half height before tilt (body half height = 1)
	RIBBON_THICK: 0.2, // tube radius
	RIBBON_SQUARE: 2.7, // superellipse exponent of the orbit
	RIBBON_BLEND: 0.3, // smooth-union radius ribbon ↔ body
	BACK_DIM: 0.62,
	LEAN_TILT: 0.14, // orbit tilt toward the pointer, radians at the edge
	LEAN_ROLL: 0.1,
	// body
	BODY_SWELL: 0.035,
	BODY_BEND: 0.11,
	PRESS_SQUASH: 0.24,
	// lens thumb
	LENS_FLAT: 0.7,
	DISH_DEPTH: 0.3,
	DISH_R: 1.0,
	BEAD_AT: 0.72,
	BEAD_R: 0.17,
	LENS_IOR: 1.45,
	LENS_CLEAR: 0.36,
	OPAL_GAIN: 0.5,
	CHROME_GAIN: 1.1,
	// switch and slider
	SW_THUMB_R: 0.86,
	SW_LEAD: 0.13,
	SW_SWELL: 0.06,
	SL_R: 0.53,
	SL_NECK: 0.68,
	SL_BULGE: 0.06,
	SL_RIPPLE: 0.05,
});

/** Every uniform the fragment shader declares (arrays by their base name). */
export const MOLTEN_UNIFORMS = [
	"uCenter",
	"uUnit",
	"uKind",
	"uL",
	"uTime",
	"uHover",
	"uRib",
	"uPress",
	"uHue",
	"uThumb",
	"uVel",
	"uOn",
	"uDrag",
	"uHueMode",
	"uOffTone",
	"uLean",
	"uDrop",
] as const;

export type MoltenUniform = (typeof MOLTEN_UNIFORMS)[number];

/** Fullscreen triangle, no attributes. */
export const MOLTEN_VERTEX_SOURCE = `#version 300 es
void main() {
	vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
	gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

function constants(): string {
	return Object.entries(MOLTEN_LOOK)
		.map(([k, v]) => `const float ${k} = ${v.toFixed(5)};`)
		.join("\n");
}

/** The fragment shader. */
export function moltenFragmentSource(): string {
	return `#version 300 es
precision highp float;
out vec4 fragColor;

uniform vec2 uCenter;
uniform float uUnit;
uniform int uKind;
uniform float uL, uTime, uHover, uRib, uPress, uHue, uThumb, uVel, uOn, uDrag, uHueMode, uOffTone;
uniform vec2 uLean;
uniform vec4 uDrop[${MOLTEN_MAX_DROPS}];

#define MAX_STEPS ${MOLTEN_MAX_STEPS}
#define RIBBONS ${MOLTEN_RIBBONS}
#define MAX_DROPS ${MOLTEN_MAX_DROPS}
${constants()}

float smin(float a, float b, float k) {
	float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
	return mix(b, a, h) - k * h * (1.0 - h);
}
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

// capsule along x, radius r, depth squashed by zf (< 1 flattens)
float tube(vec3 p, float L, float r, float zf) {
	float qx = clamp(p.x, -L, L);
	return (length(vec3(p.x - qx, p.y, p.z / zf)) - r) * zf;
}

// one liquid tube orbiting the body; hh is the ribbon amount
float ribbon(vec3 p, float i, float hh) {
	float t = uTime;
	// the orbit opens late and closes early; thickness holds a little longer
	float h = smoothstep(0.12, 1.0, hh);
	float ht = smoothstep(0.0, 0.45, hh);
	// orbit plane (tilt about x, roll, y offset): back halves rise above the
	// body, front halves sag below it
	vec3 pose = i < 0.5 ? vec3(0.52, 0.15, 0.1) : (i < 1.5 ? vec3(-0.64, -0.2, -0.1) : vec3(0.86, 0.3, 0.02));
	p.y -= pose.z * h;
	p.yz *= rot(pose.x + 0.2 * sin(t * (0.47 + 0.13 * i) + i * 2.3) + LEAN_TILT * uLean.y);
	p.xy *= rot(pose.y + 0.12 * sin(t * 0.37 + i * 1.7) - LEAN_ROLL * uLean.x);
	p.xz *= rot(0.08 * sin(t * 0.29 + i * 0.8));
	float pr = 1.0 - 0.18 * uPress;
	// a host no wider than tall has uL near 0: keep the ellipse from collapsing
	float rx = max(mix(uL - 0.15, uL + RIBBON_GAP + 0.16 * i, h) * pr, 0.05);
	float ry = mix(0.3, RIBBON_LIFT - 0.1 * i, h) * pr;
	float ang = atan(p.y / ry, p.x / rx);
	vec2 en = abs(p.xy / vec2(rx, ry));
	float e = pow(pow(en.x, RIBBON_SQUARE) + pow(en.y, RIBBON_SQUARE), 1.0 / RIBBON_SQUARE);
	float lp = length(p.xy);
	float dr = lp - lp / max(e, 1e-3);
	dr -= 0.13 * h * sin(2.0 * ang + t * 1.6 + i * 2.7) + 0.06 * h * sin(3.0 * ang - t * 2.1 + i * 1.3);
	// a round tube whose radius breathes along the loop
	float wv = 0.78 + 0.22 * sin(3.0 * ang - t * 1.9 + i * 4.1);
	float th = ht * RIBBON_THICK * mix(1.0, wv, min(hh, 1.0));
	return length(vec2(dr, p.z)) - th;
}

// recessed glass lens: squashed disc, a dish in its face, a raised bead ring
float lens(vec3 tp, float tr) {
	float b = (length(tp * vec3(1.0, 1.0, 1.0 / LENS_FLAT)) - tr) * LENS_FLAT;
	float dish = length(tp - vec3(0.0, 0.0, (LENS_FLAT - DISH_DEPTH + DISH_R) * tr)) - DISH_R * tr;
	b = smax(b, -dish, 0.1 * tr);
	float bz = LENS_FLAT * sqrt(1.0 - BEAD_AT * BEAD_AT) * tr - 0.02 * tr;
	float bead = length(vec2(length(tp.xy) - BEAD_AT * tr, tp.z - bz)) - BEAD_R * tr;
	return smin(b, bead, 0.09 * tr);
}

float thumbR() { return uKind == 1 ? SW_THUMB_R : 1.0; }

// a square host has uL = 0: every hue ramp divides by at least this
float span() { return max(2.0 * uL, 1e-3); }

// pow() is undefined for a negative base; square by hand
float sq(float x) { return x * x; }

float hueOf(vec3 p) {
	return uHueMode > 0.5 ? clamp((p.x + uL) / span(), 0.0, 1.0) : uHue;
}

// x: distance, y: lens weight (0 liquid, 1 thumb), z: inside the dish
vec3 map(vec3 p) {
	float t = uTime;
	if (uKind == 0) {
		vec3 q = p;
		q.y *= 1.0 + PRESS_SQUASH * uPress;
		q.x *= 1.0 - 0.05 * uPress;
		q.z *= 1.0 + 0.3 * uPress;
		// smooth bean: one low-frequency bend, one slow swell
		q.y += uHover * BODY_BEND * cos(q.x * 0.62 + 0.5 * sin(t * 0.9));
		float r = 1.0 + uHover * BODY_SWELL * sin(q.x * 0.7 - t * 0.8);
		float d = tube(q, uL, r, 0.8);
		if (uRib > 0.004) {
			for (int i = 0; i < RIBBONS; i++) d = smin(d, ribbon(q, float(i), uRib), RIBBON_BLEND * uRib + 0.001);
		}
		return vec3(d, 0.0, 0.0);
	}
	bool sw = uKind == 1;
	float dir = sign(uVel + 1e-4);
	float sp = clamp(abs(uVel) * 0.28, 0.0, 1.0);
	float r = sw ? 1.0 : SL_R;
	float tr = thumbR();
	float dx = p.x - uThumb;
	if (sw) {
		// a broad bulge leaning ahead of the thumb, a slight swell at the far end
		r += SW_LEAD * sp * exp(-sq(dx - dir * 1.25) * 1.1);
		r += SW_SWELL * sp * exp(-sq(p.x - dir * (uL + 0.2)) * 1.6);
	} else {
		float ax = abs(dx);
		r *= mix(SL_NECK - 0.06 * uDrag, 1.0, smoothstep(tr * 0.8, tr * 2.1, ax));
		r += (SL_BULGE + 0.14 * uDrag) * exp(-sq(ax - 2.3) * 1.4);
		r += SL_RIPPLE * uDrag * sin(ax * 5.5 - t * 11.0) * exp(-ax * 0.45) * smoothstep(tr, tr * 1.6, ax);
	}
	vec3 q = p;
	q.y += (sw ? 0.035 : 0.04) * sp * sin(p.x * 2.3 - t * 6.0);
	float bar = tube(q, uL, r, sw ? 0.78 : 0.9);
	vec3 tp = p - vec3(uThumb, 0.0, sw ? 0.58 : 0.2);
	if (sw) tp.x *= 1.0 + 0.08 * sp;
	float th = lens(tp, tr);
	float d = smin(bar, th, (sw ? 0.3 : 0.18) * tr);
	for (int i = 0; i < MAX_DROPS; i++) {
		if (uDrop[i].w > 0.0) d = smin(d, length(p - uDrop[i].xyz) - uDrop[i].w, 0.18);
	}
	float w = smoothstep(0.06, -0.04, th - bar);
	float dm = smoothstep(0.64 * tr, 0.5 * tr, length(tp.xy)) * step(0.0, tp.z);
	return vec3(d, w, dm);
}

vec3 calcNormal(vec3 p) {
	const vec2 k = vec2(1.0, -1.0) * 0.0015;
	return normalize(
		k.xyy * map(p + k.xyy).x + k.yyx * map(p + k.yyx).x +
		k.yxy * map(p + k.yxy).x + k.xxx * map(p + k.xxx).x
	);
}

vec3 hue2rgb(float h) {
	return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
}

// procedural studio, all soft: overhead strip, broad key, one soft highlight,
// floor bounce, side rim
vec3 env(vec3 r) {
	float y = r.y;
	vec3 c = mix(vec3(0.05, 0.035, 0.09), vec3(0.3, 0.28, 0.38), smoothstep(-0.6, 0.95, y));
	float sy = (y - STRIP_AT) / STRIP_W;
	c += vec3(1.0, 0.93, 0.95) * STRIP_GAIN * exp(-sy * sy) * smoothstep(1.05, 0.2, abs(r.x + 0.06));
	c += vec3(KEY_GAIN) * pow(max(dot(r, normalize(vec3(-0.55, 0.55, 0.62))), 0.0), KEY_POW);
	c += vec3(SPEC_GAIN) * pow(max(dot(r, normalize(vec3(-0.45, 0.6, 0.66))), 0.0), SPEC_POW);
	float fy = (y + 0.78) / 0.12;
	c += vec3(1.0, 0.85, 0.95) * FLOOR_GAIN * exp(-fy * fy) * smoothstep(1.0, 0.3, abs(r.x));
	c += vec3(1.0, 0.9, 1.1) * 0.8 * smoothstep(0.6, 0.95, r.x) * smoothstep(-0.4, 0.3, y);
	return c;
}

vec3 shade(vec3 p, vec3 n, vec3 m) {
	float pearl = m.y, dish = m.z;
	vec3 v = vec3(0.0, 0.0, 1.0);
	float ndv = clamp(dot(n, v), 0.0, 1.0);
	float g = 1.0 - ndv;
	float f = pow(g, RIM_POWER);
	vec3 e = env(reflect(-v, n)) * ENV_GAIN;
	float h0 = hueOf(p);
	float hb = h0 + CORE_SHIFT * smoothstep(0.45, 1.0, ndv) + FLANK_SHIFT * (1.0 - smoothstep(0.2, 0.6, ndv))
		+ FILM_RIPPLE * sin(p.x * 2.1 + p.y * 3.3 + n.x * 2.0);
	vec3 base = hue2rgb(fract(hb));
	if (uHueMode > 0.5) base = mix(base, vec3(1.0), PASTEL);
	// switch: the off track turns to dark chrome on dark pages, keeps its colour on light ones
	if (uKind == 1) {
		vec3 chrome = vec3(0.11, 0.09, 0.24) + hue2rgb(fract(hb - 0.22)) * 0.3 * g + hue2rgb(fract(hb + 0.25)) * 0.08;
		base = mix(mix(base * 0.9, chrome, uOffTone), base, uOn);
	}
	// saturated body, a small dark core at the centre of the face, softer underside
	float core = mix(FLANK_GAIN, CORE_DARK, smoothstep(CORE_LO, 1.0, ndv));
	float under = mix(LOWER_DIM, 1.0, smoothstep(-0.75, 0.15, n.y));
	vec3 liquid = base * core * under;
	// dim reflections take the liquid's colour, bright ones lift toward white, capped
	float lum = dot(e, vec3(0.3333));
	vec3 refl = e * mix(base * 0.85 + 0.06, vec3(1.0), 0.55 * smoothstep(0.8, 3.0, lum));
	liquid += min(refl * (0.3 + 0.7 * f), vec3(REFL_CLAMP));
	// wide thin-film band along the outline
	float fw = smoothstep(FRINGE_LO, FRINGE_HI, g) * (1.0 - 0.5 * smoothstep(0.9, 1.0, g));
	vec3 film = hue2rgb(fract(h0 + 0.12 + FRINGE_SPAN * (g - FRINGE_LO) + 0.05 * sin(p.x * 2.0 + p.y * 2.0)));
	liquid = mix(liquid, film * 0.95 + liquid * 0.45, fw * FRINGE_GAIN);
	// broad warm fresnel rim
	liquid += mix(base, vec3(1.0, 0.86, 0.9), 0.55) * f * RIM_GAIN;
	// inset glassy lip: a second soft contour just inside the outline
	float lw = (g - LIP_AT) / LIP_W;
	liquid += mix(base, vec3(1.0), 0.5) * exp(-lw * lw) * LIP_GAIN * (1.0 - pearl);
	if (uKind == 0) liquid *= mix(BACK_DIM, 1.0, smoothstep(-0.75, 0.05, p.z));
	// lens thumb: clear glass showing the liquid and an opal fill, thick chrome ring
	vec2 tq = p.xy - vec2(uThumb, 0.0);
	vec3 rd = refract(-v, n, 1.0 / LENS_IOR);
	vec3 seen = hue2rgb(fract(uHueMode > 0.5 ? clamp((p.x + rd.x * 1.6 + uL) / span(), 0.0, 1.0) : hb));
	if (uKind == 1) seen = mix(mix(seen * 0.9, vec3(0.2, 0.18, 0.4), uOffTone), seen, uOn);
	vec3 opal = hue2rgb(fract(h0 + 0.45 + rd.x * 0.8 - rd.y * 0.6 + 0.25 * tq.x - 0.2 * tq.y));
	vec3 glass = mix(vec3(0.95, 0.96, 1.0), mix(seen, opal, OPAL_GAIN),
		LENS_CLEAR * (0.55 + 0.45 * smoothstep(0.0, 0.5, length(tq) / thumbR())));
	glass *= 0.9 + 0.2 * clamp(dot(n, normalize(vec3(-0.5, 0.6, 0.65))), 0.0, 1.0);
	glass += min(e * (0.06 + 0.9 * f) * 0.5, vec3(0.7));
	vec3 ring = hue2rgb(fract(g * 1.1 + atan(tq.y, tq.x) * 0.16 + h0 * 0.5));
	vec3 chromeRing = min(e * 0.75, vec3(1.3)) * mix(vec3(1.0), ring, 0.55) + ring * 0.32 + vec3(0.06, 0.05, 0.1);
	float ringW = smoothstep(0.12, 0.5, g) * (1.0 - dish);
	vec3 pl = mix(glass, chromeRing * CHROME_GAIN, ringW);
	pl += mix(vec3(1.0), ring, 0.4) * f * 0.4;
	vec3 col = mix(liquid, pl, pearl);
	return 1.0 - exp(-col * EXPOSURE);
}

void main() {
	vec2 q = (gl_FragCoord.xy - uCenter) / uUnit;
	float px = 1.0 / uUnit;
	float z = Z_SPAN, dmin = 1e9, zmin = z;
	bool hit = false;
	for (int i = 0; i < MAX_STEPS; i++) {
		float d = map(vec3(q, z)).x;
		if (d < dmin) { dmin = d; zmin = z; }
		if (d < HIT_EPS) { hit = true; break; }
		z -= max(d * STEP_SCALE, 0.004);
		if (z < -Z_SPAN) break;
	}
	float a = hit ? 1.0 : 1.0 - smoothstep(0.0, 1.6 * px, dmin);
	vec3 col = vec3(0.0);
	vec3 gc = uHueMode > 0.5 ? hue2rgb(clamp((q.x + uL) / span(), 0.0, 1.0)) : hue2rgb(fract(uHue + 0.03));
	if (a > 0.0) {
		vec3 p = vec3(q, hit ? z : zmin);
		col = shade(p, calcNormal(p), map(p));
	}
	// in-shader bloom: a tight halo from the ray's closest approach
	float glow = (1.0 - a) * exp(-max(dmin, 0.0) * GLOW_FALLOFF) * GLOW_GAIN * (0.15 + 0.85 * uHover + 0.4 * uDrag);
	fragColor = vec4(col * a + gc * glow, a + glow * 0.9);
}`;
}
