/// <reference types="@webgpu/types" />
/**
 * HDR light for the landing's particle figures.
 *
 * The figures are additive: every grain adds its encoded colour to the pixels
 * under it. In 8 bits that sum stops at SDR white. Here it runs in a float
 * buffer, so what the SDR canvas clips is still there and becomes the light
 * above white. Up to white, both canvases show the same value.
 *
 *   splat      grains → accumulation (rgba16float, additive, encoded sRGB)
 *   bright     what exceeds white, linear light, quarter size
 *   blur       two Gaussian passes over it: the bloom
 *   composite  figure + bloom, shoulder to the peak, dither → canvas
 *
 * A figure with a CSS `drop-shadow` gets it here too: its coverage rides in the
 * alpha channel of the bright and blur passes.
 *
 * The canvas is configured like the library's HDR layers (`rgba16float`,
 * extended sRGB, `toneMapping: { mode: "extended" }`), whose peak, encoding
 * and display probe are reused.
 *
 * CSS filter functions clamp their result to [0, 1], so this canvas must stay
 * outside every element carrying `--palette-filter`: the palette is applied in
 * the shader instead, from the computed filter (see `paletteMatrix`).
 */
import { encodeExt, SUN_HDR_PEAK } from "$lib/fancy-ui/sun-switch/sun-switch-hdr.js";
import { holdDevice, type DeviceHold } from "./hdr-device.js";

/** Same ceiling as every HDR layer of the library: 4.9 × SDR white, ≈1000 nits. */
export const HDR_PEAK = SUN_HDR_PEAK;

/**
 * Luminance the shoulder keeps a colour under, × SDR white. The peak bounds the
 * largest channel, which says little about brightness: a pure blue at the peak
 * is dimmer than white paper, a grey there is five times brighter. With this
 * bound the four palettes stay about as bright as one another. The mix towards
 * white (`HOT`) comes after it and adds up to a tenth: 2.4 at most, measured.
 */
export const HDR_LUMINANCE = 2.2;
/**
 * Luminance, with the largest channel at 1, above which a colour gets a gentler
 * slope and less bloom in proportion. The violets and roses of the default
 * palette sit below it; greens and greys do not.
 */
const PALE = 0.35;
/** The light above white comes up over this long after the takeover. */
export const RISE_MS = 400;

/** Floats per grain: x, y (device px), diameter, unused, r, g, b, light. */
export const GRAIN_FLOATS = 8;

const FORMAT: GPUTextureFormat = "rgba16float";
/** Most a core mixes towards white, reached near the peak. */
const HOT = 0.1;
/** The bloom is this many times smaller than the canvas. */
const BLOOM_SCALE = 4;

// --- colour ------------------------------------------------------------------

/** Row-major 3×3, applied to encoded sRGB like the CSS filter it replaces. */
export type Matrix = readonly number[];
export const IDENTITY: Matrix = [1, 0, 0, 0, 1, 0, 0, 0, 1];

function multiply(a: Matrix, b: Matrix): Matrix {
	return IDENTITY.map((_, i) => {
		const row = i - (i % 3);
		const col = i % 3;
		return a[row] * b[col] + a[row + 1] * b[col + 3] + a[row + 2] * b[col + 6];
	});
}

/**
 * The matrix of a computed CSS `filter` made of the functions the palettes use
 * (coefficients from Filter Effects 1). Anything else leaves the colours alone.
 */
export function paletteMatrix(filter: string): Matrix {
	let result = IDENTITY;
	for (const [, name, value, unit] of filter.matchAll(/([a-z-]+)\((-?[\d.e-]+)(deg|%)?\)/g)) {
		const amount = Number(value) / (unit === "%" ? 100 : 1);
		if (!Number.isFinite(amount)) continue;
		if (name === "hue-rotate") {
			const c = Math.cos((amount * Math.PI) / 180);
			const s = Math.sin((amount * Math.PI) / 180);
			// prettier-ignore
			result = multiply([
				0.213 + 0.787 * c - 0.213 * s, 0.715 - 0.715 * c - 0.715 * s, 0.072 - 0.072 * c + 0.928 * s,
				0.213 - 0.213 * c + 0.143 * s, 0.715 + 0.285 * c + 0.14 * s, 0.072 - 0.072 * c - 0.283 * s,
				0.213 - 0.213 * c - 0.787 * s, 0.715 - 0.715 * c + 0.715 * s, 0.072 + 0.928 * c + 0.072 * s,
			], result);
		} else if (name === "grayscale") {
			const k = 1 - Math.min(1, amount);
			// prettier-ignore
			result = multiply([
				0.2126 + 0.7874 * k, 0.7152 - 0.7152 * k, 0.0722 - 0.0722 * k,
				0.2126 - 0.2126 * k, 0.7152 + 0.2848 * k, 0.0722 - 0.0722 * k,
				0.2126 - 0.2126 * k, 0.7152 - 0.7152 * k, 0.0722 + 0.9278 * k,
			], result);
		} else if (name === "brightness") {
			result = result.map((n) => n * amount);
		}
	}
	return result;
}

/**
 * Linear light → what the display is asked for. Untouched up to SDR white,
 * then an asymptotic approach to the peak; `drive` is the slope just above
 * white. The shader scales the three channels by the same factor, so a colour
 * gets brighter without turning into another hue, then its core mixes
 * slightly towards white (`HOT`), as the clipped edges of the SDR figure do.
 * `luminance` is that of the colour with its largest channel at 1.
 */
export function shoulder(light: number, drive = 1, luminance = 0): number {
	if (light <= 1) return light;
	const room = Math.min(HDR_PEAK, HDR_LUMINANCE / luminance) - 1;
	const slope = drive * Math.min(1, PALE / luminance);
	return 1 + room * (1 - Math.exp((-(light - 1) * slope) / room));
}

const WGSL = /* wgsl */ `
struct Frame {
	size: vec2f,
	drive: f32,
	bloom: f32,
	red: vec4f,
	green: vec4f,
	blue: vec4f,
	rise: f32,
	// Of the drop shadow: deviation in texels of the blur, then encoded colour.
	blur: f32,
	shadow: vec4f,
};
struct Grain { at: vec2f, size: f32, pad: f32, light: vec4f };
@group(0) @binding(0) var<uniform> frame: Frame;
@group(0) @binding(1) var<storage, read> grains: array<Grain>;
@group(0) @binding(2) var figure: texture_2d<f32>;
@group(0) @binding(3) var glow: texture_2d<f32>;
@group(0) @binding(4) var smooth_: sampler;

// 1: the round grain of the playground. 0: a bilinear splat over four pixels.
override round_: f32 = 1.;

struct Quad {
	@builtin(position) position: vec4f,
	@location(0) d: vec2f,
	@location(1) @interpolate(flat) light: vec3f,
};

@vertex fn splat(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Quad {
	let grain = grains[i];
	let corner = vec2f(f32(v & 1u), f32(v >> 1u)) - .5;
	// A grain without light collapses to nothing.
	let at = grain.at + corner * grain.size * step(1e-5, grain.light.a);
	var out: Quad;
	out.position = vec4f(at / frame.size * vec2f(2., -2.) + vec2f(-1., 1.), 0., 1.);
	out.d = corner;
	out.light = grain.light.rgb * max(0., grain.light.a);
	return out;
}
@fragment fn grain(in: Quad) -> @location(0) vec4f {
	let disc = max(0., 1. - 4. * dot(in.d, in.d));
	let tent = max(vec2f(0.), 1. - 2. * abs(in.d));
	return vec4f(in.light * mix(tent.x * tent.y, disc, round_), 0.);
}

@vertex fn screen(@builtin(vertex_index) v: u32) -> @builtin(position) vec4f {
	return vec4f(f32(v & 1u) * 4. - 1., f32(v >> 1u) * 4. - 1., 0., 1.);
}

fn linear(c: vec3f) -> vec3f {
	return select(pow((c + .055) / 1.055, vec3f(2.4)), c / 12.92, c <= vec3f(.04045));
}
fn encode(c: vec3f) -> vec3f {
	return select(1.055 * pow(c, vec3f(1. / 2.4)) - .055, 12.92 * c, c <= vec3f(.0031308));
}
// The palette works on encoded colour, as the CSS filter does.
fn palette(sum: vec3f) -> vec3f {
	return vec3f(dot(sum, frame.red.xyz), dot(sum, frame.green.xyz), dot(sum, frame.blue.xyz));
}
fn lightOf(sum: vec3f) -> vec3f {
	return linear(max(vec3f(0.), palette(sum)));
}
// What the 8-bit canvas shows for the same sum: clipped, filtered, clipped.
fn sdrOf(sum: vec3f) -> vec3f {
	return linear(saturate(palette(saturate(sum))));
}
// Of the colour with its largest channel at 1.
fn luminanceOf(light: vec3f, top: f32) -> f32 {
	return dot(light, vec3f(.2126, .7152, .0722)) / top;
}
// Twin of shoulder() in this file.
fn expose(light: vec3f) -> vec3f {
	let top = max(light.r, max(light.g, light.b));
	if (top <= 1.) { return light; }
	let luminance = luminanceOf(light, top);
	let room = min(${HDR_PEAK}, ${HDR_LUMINANCE} / luminance) - 1.;
	let slope = frame.drive * min(1., ${PALE} / luminance);
	let out = 1. + room * (1. - exp((1. - top) * slope / room));
	return mix(light * out / top, vec3f(out), ${HOT} * (1. - 1. / out));
}

@fragment fn bright(@builtin(position) at: vec4f) -> @location(0) vec4f {
	var sum = vec3f(0.);
	var covered = 0.;
	let base = vec2i(at.xy) * ${BLOOM_SCALE};
	let limit = vec2i(textureDimensions(figure)) - 1;
	for (var y = 0; y < ${BLOOM_SCALE}; y++) {
		for (var x = 0; x < ${BLOOM_SCALE}; x++) {
			let raw = textureLoad(figure, min(base + vec2i(x, y), limit), 0).rgb;
			covered += f32(any(raw > vec3f(0.)));
			let light = expose(lightOf(raw));
			let top = max(light.r, max(light.g, light.b));
			if (top > 1.) {
				sum += light * (1. - 1. / top) * min(1., ${PALE} / luminanceOf(light, top));
			}
		}
	}
	return vec4f(sum, covered) / ${BLOOM_SCALE * BLOOM_SCALE}.;
}

fn blur(at: vec2f, step_: vec2f) -> vec4f {
	let size = vec2f(textureDimensions(figure));
	var sum = vec4f(0.);
	var total = vec4f(0.);
	for (var i = -12; i <= 12; i++) {
		// The light spreads by √20 texels, the shadow by its own deviation.
		let d = f32(i * i);
		let weight = vec4f(vec3f(exp(-d / 40.)), exp(-d / max(1e-3, 2. * frame.blur * frame.blur)));
		sum += weight * textureSampleLevel(figure, smooth_, (at + f32(i) * step_) / size, 0.);
		total += weight;
	}
	return sum / total;
}
@fragment fn blurX(@builtin(position) at: vec4f) -> @location(0) vec4f { return blur(at.xy, vec2f(1., 0.)); }
@fragment fn blurY(@builtin(position) at: vec4f) -> @location(0) vec4f { return blur(at.xy, vec2f(0., 1.)); }

@fragment fn composite(@builtin(position) at: vec4f) -> @location(0) vec4f {
	let uv = at.xy / frame.size;
	// The halo ends before the canvas does.
	let edge = smoothstep(vec2f(0.), vec2f(.07), uv) * smoothstep(vec2f(0.), vec2f(.07), 1. - uv);
	let blurred = textureSampleLevel(glow, smooth_, uv, 0.);
	let halo = blurred.rgb * frame.bloom * edge.x * edge.y;
	let sum = textureLoad(figure, vec2i(at.xy), 0).rgb;
	// Takes over from the SDR picture, then the light above white comes up.
	let light = mix(sdrOf(sum), expose(lightOf(sum) + halo), frame.rise);
	// Half an 8-bit step of ordered noise, so the slow falloff of the halo
	// does not band. Fades out with the light: empty pixels stay empty.
	let noise = fract(52.9829189 * fract(dot(floor(at.xy), vec2f(.06711056, .00583715)))) - .5;
	var c = encode(light);
	let top = max(c.r, max(c.g, c.b));
	c = clamp(c + noise / 255. * smoothstep(0., .02, top), vec3f(0.), vec3f(${encodeExt(HDR_PEAK)}));
	// The shadow is behind the figure and does not wait for the light.
	let shade = frame.shadow.a * blurred.a * f32(all(sum <= vec3f(0.)));
	return vec4f(c + shade * saturate(palette(frame.shadow.rgb)), max(min(1., top), shade));
}
`;

// --- stage -------------------------------------------------------------------

export interface HdrFrame {
	/** Drawing size in device px. */
	width: number;
	height: number;
	/** Grains to draw from the storage buffer. */
	count: number;
	/** Computed CSS filter of the SDR figure. */
	filter: string;
	/** Standard deviation of the shadow, in device px. */
	shadowBlur?: number;
	/** Fills the grain buffer on the GPU before it is drawn. */
	prepare?: (encoder: GPUCommandEncoder) => void;
}

export interface HdrStage {
	readonly device: GPUDevice;
	/** Grains, `GRAIN_FLOATS` floats each. */
	readonly grains: GPUBuffer;
	/** False when nothing could be drawn: the caller paints its SDR canvas. */
	draw(frame: HdrFrame): boolean;
	/** The light is still coming up: a figure drawn on demand must keep drawing. */
	readonly rising: boolean;
	/** Resolves when the device is gone, whatever the reason. */
	readonly lost: Promise<void>;
	destroy(): void;
}

export interface HdrStageOptions {
	/** Most grains one frame can hold. */
	capacity: number;
	/** Round, soft grains (playground) or bilinear splats (wordmark). */
	round: boolean;
	/** Slope of the shoulder just above white. */
	drive: number;
	/** Strength of the bloom. */
	bloom: number;
	/** Drop shadow of the SDR figure: encoded r, g, b and opacity, from 0 to 1. */
	shadow?: readonly [number, number, number, number];
	/** Name of a device to share (see `holdDevice`); its own by default. */
	device?: string;
}

/**
 * Starts the light on `canvas`. Resolves null when any step is refused; never
 * throws or logs. Call it only on a display the library's probe accepts.
 */
export async function startHdrStage(
	canvas: HTMLCanvasElement,
	options: HdrStageOptions
): Promise<HdrStage | null> {
	const hold = await holdDevice(options.device);
	if (!hold) return null;
	let context: GPUCanvasContext | null = null;
	try {
		context = openHdrCanvas(canvas, hold.device);
		if (context) return await build(canvas, context, hold, options);
	} catch {
		// Refused along the way.
	}
	context?.unconfigure();
	hold.release();
	return null;
}

/** An extended-range float canvas, or null when the browser cannot keep one. */
export function openHdrCanvas(canvas: HTMLCanvasElement, device: GPUDevice) {
	const context = canvas.getContext("webgpu");
	if (!context) return null;
	context.configure({
		device,
		format: FORMAT,
		alphaMode: "premultiplied",
		colorSpace: "srgb",
		toneMapping: { mode: "extended" },
	});
	// A browser that ignores tone mapping omits it from the applied configuration.
	if (context.getConfiguration?.()?.toneMapping?.mode === "extended") return context;
	context.unconfigure();
	return null;
}

async function build(
	canvas: HTMLCanvasElement,
	context: GPUCanvasContext,
	{ device, release }: DeviceHold,
	{ capacity, round, drive, bloom, shadow = [0, 0, 0, 0] }: HdrStageOptions
): Promise<HdrStage> {
	const module = device.createShaderModule({ code: WGSL });
	const add: GPUBlendComponent = { srcFactor: "one", dstFactor: "one", operation: "add" };
	const pipeline = (fragment: string, vertex = "screen") =>
		device.createRenderPipelineAsync({
			layout: "auto",
			vertex: { module, entryPoint: vertex },
			fragment: {
				module,
				entryPoint: fragment,
				constants: vertex === "splat" ? { round_: round ? 1 : 0 } : undefined,
				targets: [
					{ format: FORMAT, blend: vertex === "splat" ? { color: add, alpha: add } : undefined },
				],
			},
			primitive: { topology: vertex === "splat" ? "triangle-strip" : "triangle-list" },
		});
	const [splat, bright, blurX, blurY, composite] = await Promise.all([
		pipeline("grain", "splat"),
		pipeline("bright"),
		pipeline("blurX"),
		pipeline("blurY"),
		pipeline("composite"),
	]);

	const uniform = device.createBuffer({
		size: 96,
		usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
	});
	const uniforms = new Float32Array(24);
	uniforms.set(shadow, 20);
	const grains = device.createBuffer({
		size: capacity * GRAIN_FLOATS * 4,
		usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
	});
	const sampler = device.createSampler({ magFilter: "linear", minFilter: "linear" });

	const bind = (target: GPURenderPipeline, entries: [number, GPUBindingResource][]) =>
		device.createBindGroup({
			layout: target.getBindGroupLayout(0),
			entries: entries.map(([binding, resource]) => ({ binding, resource })),
		});
	const frameBuffer = { buffer: uniform };
	const splatGroup = bind(splat, [
		[0, frameBuffer],
		[1, { buffer: grains }],
	]);

	type Pass = { pipeline: GPURenderPipeline; group: GPUBindGroup; view: GPUTextureView };
	let textures: GPUTexture[] = [];
	let passes: Pass[] = [];
	let compositeGroup: GPUBindGroup;

	function resize(width: number, height: number) {
		if (textures.length && canvas.width === width && canvas.height === height) return;
		canvas.width = width;
		canvas.height = height;
		for (const texture of textures) texture.destroy();
		const small = [Math.ceil(width / BLOOM_SCALE), Math.ceil(height / BLOOM_SCALE)];
		textures = [[width, height], small, small].map((size) =>
			device.createTexture({
				size,
				format: FORMAT,
				usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
			})
		);
		const [figure, a, b] = textures.map((texture) => texture.createView());
		const blurGroup = (target: GPURenderPipeline, source: GPUTextureView) =>
			bind(target, [
				[0, frameBuffer],
				[2, source],
				[4, sampler],
			]);
		passes = [
			{ pipeline: splat, group: splatGroup, view: figure },
			{
				pipeline: bright,
				group: bind(bright, [
					[0, frameBuffer],
					[2, figure],
				]),
				view: a,
			},
			{ pipeline: blurX, group: blurGroup(blurX, a), view: b },
			{ pipeline: blurY, group: blurGroup(blurY, b), view: a },
		];
		compositeGroup = bind(composite, [
			[0, frameBuffer],
			[2, figure],
			[3, a],
			[4, sampler],
		]);
	}

	let over = false;
	let filter: string | undefined;
	let first: number | undefined;
	let rise = 0;
	const lost = device.lost.then(() => {
		over = true;
	});

	return {
		device,
		grains,
		lost,
		get rising() {
			return !over && rise < 1;
		},
		draw(frame) {
			if (over) return false;
			try {
				const now = performance.now();
				first ??= now;
				const t = Math.min(1, (now - first) / RISE_MS);
				rise = t * t * (3 - 2 * t);
				resize(frame.width, frame.height);
				uniforms[0] = frame.width;
				uniforms[1] = frame.height;
				uniforms[2] = drive;
				uniforms[3] = bloom;
				uniforms[16] = rise;
				uniforms[17] = (frame.shadowBlur ?? 0) / BLOOM_SCALE;
				if (filter !== frame.filter) {
					filter = frame.filter;
					paletteMatrix(filter).forEach((n, i) => {
						uniforms[4 + i + Math.floor(i / 3)] = n;
					});
				}
				device.queue.writeBuffer(uniform, 0, uniforms);

				const encoder = device.createCommandEncoder();
				frame.prepare?.(encoder);
				const output = {
					pipeline: composite,
					group: compositeGroup,
					view: context.getCurrentTexture().createView(),
				};
				for (const { pipeline, group, view } of [...passes, output]) {
					const pass = encoder.beginRenderPass({
						colorAttachments: [
							{ view, loadOp: "clear", storeOp: "store", clearValue: [0, 0, 0, 0] },
						],
					});
					pass.setPipeline(pipeline);
					pass.setBindGroup(0, group);
					if (pipeline === splat) pass.draw(4, Math.min(frame.count, capacity));
					else pass.draw(3);
					pass.end();
				}
				device.queue.submit([encoder.finish()]);
				return true;
			} catch {
				over = true;
				device.destroy();
				return false;
			}
		},
		destroy() {
			over = true;
			try {
				context.unconfigure();
			} catch {
				// Already gone.
			}
			// The device may live on in another canvas.
			for (const resource of [uniform, grains, ...textures]) resource.destroy();
			release();
		},
	};
}
