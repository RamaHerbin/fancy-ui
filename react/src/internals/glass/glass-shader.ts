/**
 * Night-glass shaders for the smoked-glass engine (GLSL ES 3.00).
 *
 * One fullscreen triangle per view; the viewport is the view's slot in the
 * shared drawing buffer. All maths runs in the view's CSS-pixel space (origin
 * top-left), so every named constant below reads as CSS pixels.
 *
 * Shapes come in two kinds:
 *   kind 0 "body" — rounded boxes merged by a smooth union into one slab
 *   kind 1 "lens" — a raised, thicker piece sitting on the slab (a tabs lens,
 *                   a slider thumb): own bevel, own rim, magnifies what is under it
 * Thickness is a quarter-circle height profile over a bevel inward from the
 * edge; its slope times the SDF gradient is the surface normal. The normal
 * bends the backdrop lookup (refraction), lights the bevel from the upper left,
 * draws a thin ivory rim and a lower catch-light. Smoke pulls the blurred
 * backdrop toward near-black: under the text block it never lets the backdrop
 * luminance above TEXT_LUM_CAP (ivory text keeps at least 4.5:1 over white);
 * away from text and on the bevel it relaxes so a light page reads through.
 * A press injects a hue at the press point that spreads with time, lingers in
 * the bevel (light trapped in the thickness) and fades; under the text it is
 * held below the same TEXT_LUM_CAP. A held band (a badge's drifting light) is
 * the same light as a slanted vertical stripe, under the same cap. Output is
 * premultiplied and hash-dithered (±0.5/255) so gradients never band.
 *
 * Framework-free and DOM-free.
 */

/** Most shapes one view can hold. */
export const GLASS_MAX_SHAPES = 8;

/** Canvas bleed around the host, CSS px: room for the drop shadow and the swell. */
export const GLASS_PAD = 24;

/** Every uniform the fragment shader declares (arrays by their base name). */
export const GLASS_UNIFORMS = [
	"uViewport",
	"uDpr",
	"uCount",
	"uRect",
	"uParam",
	"uPress",
	"uBand",
	"uHue",
	"uKind",
	"uUnionK",
	"uBack",
	"uBackRect",
	"uBackTexel",
	"uHasBack",
	"uSmoke",
	"uShadow",
	"uTime",
	"uTextRect",
] as const;

export type GlassUniform = (typeof GLASS_UNIFORMS)[number];

export const GLASS_VERTEX_SOURCE = /* glsl */ `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() { gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }`;

/**
 * Fragment source for a view holding at most `maxShapes` shapes. The engine
 * compiles two variants once per context: 1 (a lone button or card) and
 * GLASS_MAX_SHAPES (groups, tabs, sliders).
 */
export function glassFragmentSource(maxShapes: number): string {
	return /* glsl */ `#version 300 es
precision highp float;
#define N ${maxShapes}

uniform vec4 uViewport;      // device px: x, y, w, h of this view's slot
uniform float uDpr;
uniform int uCount;
uniform vec4 uRect[N];       // cx, cy, hw, hh  (css px, view-local)
uniform vec4 uParam[N];      // radius, swell 0..1, press energy 0..1, press spread 0..1
uniform vec2 uPress[N];      // press point (css px, view-local)
uniform vec2 uBand[N];       // held band: centre x (css px, view-local), level 0..1
uniform vec3 uHue[N];        // press hue
uniform float uKind[N];      // 0 body, 1 lens
uniform float uUnionK;       // smooth-union radius, css px
uniform sampler2D uBack;     // blurred backdrop
uniform vec4 uBackRect;      // backdrop texture placement, view css px
uniform vec2 uBackTexel;
uniform float uHasBack;
uniform float uSmoke;
uniform float uShadow;       // drop-shadow strength, 0..1
uniform float uTime;
uniform vec4 uTextRect;      // text-safe box (css px, view-local); w = 0 → no text
out vec4 frag;

const float BEVEL = 16.0;
const float LENS_BEVEL = 10.0;
const float REFRACT = 26.0;
const float LENS_REFRACT = 12.0;
const float LENS_MAGNIFY = 0.86;          // < 1 enlarges what is under the lens
const vec3  SMOKE = vec3(0.063, 0.063, 0.078);   // #101014
const float SMOKE_FLOOR = 0.44;
const float TEXT_LUM_CAP = 0.15;          // post-smoke luminance ceiling (ivory ≥ 4.5:1)
const vec3  IVORY = vec3(0.949, 0.945, 0.925);   // #f2f1ec
const float RIM_W = 1.0;
const vec2  LIGHT = vec2(-0.42, -0.91);   // upper-left key light (y down)
const float BAND_W = 5.0;                 // band half-width, plus a share of the shape height
const float BAND_TILT = 0.35;             // slant: the band leans right toward its top
const float SHADOW_R = ${(GLASS_PAD - 7).toFixed(1)};  // reaches 0 before the canvas bleed ends

float sdBox(vec2 p, vec2 b, float r) {
	r = min(r, min(b.x, b.y));
	vec2 q = abs(p) - b + r;
	return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float smin(float a, float b, float k) {
	float h = max(k - abs(a - b), 0.0) / k;
	return min(a, b) - h * h * k * 0.25;
}
float shapeD(int i, vec2 p) {
	float grow = 2.0 * uParam[i].y;
	return sdBox(p - uRect[i].xy, uRect[i].zw + grow, uParam[i].x + grow);
}
float bodyD(vec2 p) {
	float d = 1e5;
	bool first = true;
	for (int i = 0; i < N; i++) {
		if (i >= uCount) break;
		if (uKind[i] > 0.5) continue;
		float di = shapeD(i, p);
		d = first ? di : smin(d, di, uUnionK);
		first = false;
	}
	return d;
}
float lensD(vec2 p) {
	float d = 1e5;
	for (int i = 0; i < N; i++) {
		if (i >= uCount) break;
		if (uKind[i] < 0.5) continue;
		d = min(d, shapeD(i, p));
	}
	return d;
}
vec2 lensCenter(vec2 p) {
	float best = 1e5; vec2 c = p;
	for (int i = 0; i < N; i++) {
		if (i >= uCount) break;
		if (uKind[i] < 0.5) continue;
		float di = shapeD(i, p);
		if (di < best) { best = di; c = uRect[i].xy; }
	}
	return c;
}
float hash(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * 0.1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}
vec3 backdrop(vec2 p) {
	vec2 uv = (p - uBackRect.xy) / uBackRect.zw;
	vec2 t = uBackTexel;
	vec3 c = texture(uBack, uv).rgb * 4.0;
	c += (texture(uBack, uv + vec2(t.x, 0)).rgb + texture(uBack, uv - vec2(t.x, 0)).rgb
	   +  texture(uBack, uv + vec2(0, t.y)).rgb + texture(uBack, uv - vec2(0, t.y)).rgb) * 2.0;
	c += texture(uBack, uv + t).rgb + texture(uBack, uv - t).rgb
	   + texture(uBack, uv + vec2(t.x, -t.y)).rgb + texture(uBack, uv + vec2(-t.x, t.y)).rgb;
	return c / 16.0;
}
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

// Distance to the text box (+4 px margin); far away when there is no text.
float textD(vec2 p) {
	if (uTextRect.z <= 0.0) return 1e5;
	vec2 h = uTextRect.zw * 0.5;
	return sdBox(p - uTextRect.xy - h, h + 4.0, min(h.x, h.y) + 4.0);
}
// 1 under the text block (+ margin), 0 away from it.
float textMask(vec2 p) {
	// Full floor inside the text box, then a long soft falloff so the
	// darker smoke reads as depth in the glass, never as a patch.
	float t = 1.0 - smoothstep(0.0, 84.0, textD(p));
	return t * t * (3.0 - 2.0 * t);
}

// Glass shading for one slab. d: signed distance (<0 inside), g: unit outward
// gradient, src: where the backdrop is read from before refraction.
vec3 glass(vec2 p, vec2 src, float d, vec2 g, float bevel, float refr, float smokeMul, float rimGain, float hov, out float bevelMask, out float rimOut) {
	float depth = max(-d, 0.0);
	float t = clamp(depth / bevel, 0.0, 1.0);
	float h = sqrt(1.0 - (1.0 - t) * (1.0 - t));
	bevelMask = 1.0 - h;
	vec2 n2 = g * bevelMask;                      // outward, fades to 0 in the flat
	vec3 base = SMOKE;
	if (uHasBack > 0.5) {
		vec2 q = src - n2 * refr;
		base = backdrop(q);
		base.r = backdrop(q - n2 * 2.5).r;          // faint fringe on the bevel
		base.b = backdrop(q + n2 * 1.5).b;
	}
	float L = lum(base);
	float need = L > TEXT_LUM_CAP ? (L - TEXT_LUM_CAP) / max(L - lum(SMOKE), 1e-3) : 0.0;
	float baseSmoke = max(uSmoke, SMOKE_FLOOR) * smokeMul;
	// Under text the contrast floor is absolute; elsewhere it is relaxed so a
	// light page reads through the glass instead of a dark slab.
	float tm = textMask(p);
	float smoke = clamp(max(baseSmoke, need * mix(0.68, 1.0, tm)), 0.0, 0.97);
	// The contrast floor matters where text sits (the flat face). The bevel
	// carries no text, so it keeps more of the refracted page: on light pages
	// this is what makes the edge read as thick glass rather than a slab.
	smoke = mix(smoke, smoke * 0.5, pow(bevelMask, 1.6));
	vec3 col = mix(base, SMOKE, smoke);
	col = mix(vec3(lum(col)), col, 1.3);          // the colour that survives stays alive
	col *= mix(0.9, 1.0, bevelMask);             // body slightly deeper than its bevel

	float facing = dot(-g, LIGHT);
	col += IVORY * 0.13 * bevelMask * bevelMask * max(facing, 0.0) * rimGain;
	col *= 1.0 - 0.10 * bevelMask * max(-facing, 0.0);
	// catch-light: light entering at the top leaves through the lower bevel
	col += IVORY * 0.07 * pow(bevelMask, 3.0) * smoothstep(0.2, 1.0, -facing) * rimGain;

	float px = 1.0 / uDpr;
	float rim = (1.0 - smoothstep(RIM_W - px, RIM_W + px, depth));
	float lit = 0.34 + 0.5 * max(facing, 0.0) + 0.16 * (1.0 - abs(facing));
	// over bright backdrops the rim must out-shine the page it sits on
	float bright = smoothstep(0.25, 0.85, L);
	rimOut = rim * lit * rimGain * (0.62 + 0.3 * hov) * mix(1.0, 1.55, bright);
	col = mix(col, IVORY, clamp(rimOut, 0.0, 1.0));
	// a second, fainter inner line one bevel step in: reads as thickness
	float inner = exp(-pow((depth - 3.0) / 1.2, 2.0)) * 0.05 * rimGain * max(facing, 0.2);
	col += IVORY * inner;
	return col;
}

vec2 gradOf(vec2 p, bool lens) {
	float e = 0.75;
	vec2 g = lens
		? vec2(lensD(p + vec2(e, 0)) - lensD(p - vec2(e, 0)), lensD(p + vec2(0, e)) - lensD(p - vec2(0, e)))
		: vec2(bodyD(p + vec2(e, 0)) - bodyD(p - vec2(e, 0)), bodyD(p + vec2(0, e)) - bodyD(p - vec2(0, e)));
	return length(g) > 1e-5 ? normalize(g) : vec2(0.0);
}

void main() {
	vec2 fc = gl_FragCoord.xy - uViewport.xy;
	vec2 p = vec2(fc.x, uViewport.w - fc.y) / uDpr;
	float db = bodyD(p);
	float dl = lensD(p);
	float cb = clamp(0.5 - db * uDpr, 0.0, 1.0);
	float cl = clamp(0.5 - dl * uDpr, 0.0, 1.0);
	float cover = max(cb, cl);

	float ds = min(bodyD(p - vec2(0.0, 6.0)), lensD(p - vec2(0.0, 6.0)));
	// falls to exactly 0 before the canvas pad ends (no visible canvas edge)
	float sf = 1.0 - smoothstep(0.0, SHADOW_R, max(ds, 0.0));
	float shadow = 0.32 * sf * sf * uShadow;
	shadow *= (1.0 - cover);

	if (cover <= 0.0) {
		float a = shadow + (hash(gl_FragCoord.xy + uTime) - 0.5) / 255.0 * step(0.004, shadow);
		frag = vec4(0.0, 0.0, 0.0, max(a, 0.0));
		return;
	}

	float hov = 0.0;
	for (int i = 0; i < N; i++) { if (i >= uCount) break; hov = max(hov, uParam[i].y); }

	float bevelB = 0.0, rimB = 0.0, bevelL = 0.0, rimL = 0.0;
	vec3 col = vec3(0.0);
	if (cb > 0.0) {
		col = glass(p, p, db, gradOf(p, false), BEVEL, REFRACT, 1.0, 1.0, hov, bevelB, rimB);
		// top sheen across the slab (house glass: a breath of white at the top)
		float top = 1e5;
		for (int i = 0; i < N; i++) { if (i >= uCount) break; if (uKind[i] < 0.5) top = min(top, uRect[i].y - uRect[i].w); }
		col += 0.045 * (1.0 - smoothstep(0.0, 22.0, p.y - top));
		// lens casts a soft contact shadow onto the slab
		if (dl > 0.0) col *= 1.0 - 0.32 * exp(-dl / 4.0);
	}
	if (cl > 0.0) {
		vec2 c = lensCenter(p);
		vec2 src = c + (p - c) * LENS_MAGNIFY;
		vec3 lc = glass(p, src, dl, gradOf(p, true), LENS_BEVEL, LENS_REFRACT, 0.86, 1.35, hov, bevelL, rimL);
		lc += 0.07 * (1.0 - smoothstep(0.0, 14.0, -dl)) * max(dot(-gradOf(p, true), LIGHT), 0.0);
		col = mix(col, lc, cl);
	}
	float bevel = max(bevelB * cb * (1.0 - cl), bevelL * cl);

	// press light
	vec3 glow = vec3(0.0);
	for (int i = 0; i < N; i++) {
		if (i >= uCount) break;
		float e = uParam[i].z;
		if (e <= 0.001) continue;
		float spread = uParam[i].w;
		// the light front grows with spread but stays local; the thickness
		// (bevel) carries it further than the flat face
		float R = mix(6.0, 16.0 + 0.42 * min(uRect[i].z, uRect[i].w) + 0.18 * max(uRect[i].z, uRect[i].w), spread);
		float dist = length(p - uPress[i]);
		float core = exp(-(dist * dist) / (R * R));
		float halo = exp(-dist / (R * 2.2));
		float fade = 1.0 - 0.45 * spread;            // energy thins as it spreads
		glow += uHue[i] * e * fade * (core * 0.32 + halo * (0.03 + 0.55 * bevel));
	}
	// held bands: light passing through the thickness, brighter in the bevel
	for (int i = 0; i < N; i++) {
		if (i >= uCount) break;
		float b = uBand[i].y;
		if (b <= 0.001) continue;
		float w = BAND_W + 0.3 * uRect[i].w;
		float dx = p.x - uBand[i].x + (p.y - uRect[i].y) * BAND_TILT;
		glow += uHue[i] * b * exp(-(dx * dx) / (w * w)) * (0.3 + 0.35 * bevel);
	}
	// Under the text the light may only fill the room left below the contrast
	// cap, so a held press never takes ivory text under 4.5:1.
	float gLum = lum(glow);
	if (gLum > 1e-4) {
		float inText = 1.0 - smoothstep(0.0, 2.0, textD(p));
		float room = max(TEXT_LUM_CAP - lum(col), 0.0);
		glow *= mix(1.0, min(1.0, room / gLum), inText);
	}
	col += glow;

	col += (hash(gl_FragCoord.xy + uTime) - 0.5) / 255.0;
	col = clamp(col, 0.0, 1.0);
	frag = vec4(col * cover, cover + shadow);
}`;
}
