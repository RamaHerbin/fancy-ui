/// <reference types="@webgpu/types" />
/**
 * What the footer's edge light adds above SDR white on an HDR display: the core
 * of the line, the brand mark while the light is near it, and a faint pool
 * under both. It is laid over the CSS light, which stays as it is, so removing
 * this canvas leaves exactly the SDR footer. Pixels at white or above are
 * opaque: what shows is the value written here, whichever space the browser
 * blends in.
 */
import { encodeExt } from "$lib/fancy-ui/sun-switch/sun-switch-hdr.js";
import { holdDevice } from "../home/hdr-device.js";
import {
	HDR_LUMINANCE,
	HDR_PEAK,
	openHdrCanvas,
	paletteMatrix,
	RISE_MS,
} from "../home/hdr-stage.js";

export interface EdgePose {
	/** Size of the strip, in CSS px. */
	width: number;
	height: number;
	/** Where the light is along the edge. */
	x: number;
	/** Centre and half size of the brand mark. */
	mark: { x: number; y: number; r: number };
	/** Computed palette filter of the CSS light. */
	filter: string;
}

export interface EdgeHdr {
	/** False when the device is gone. */
	draw(pose: EdgePose): boolean;
	/** Still coming up: keep drawing. */
	readonly rising: boolean;
	readonly lost: Promise<void>;
	destroy(): void;
}

const WGSL = /* wgsl */ `
struct Edge {
	mark: vec3f,
	x: f32,
	red: vec3f,
	scale: f32,
	green: vec3f,
	rise: f32,
	blue: vec3f,
};
@group(0) @binding(0) var<uniform> edge: Edge;

@vertex fn screen(@builtin(vertex_index) v: u32) -> @builtin(position) vec4f {
	return vec4f(f32(v & 1u) * 4. - 1., f32(v >> 1u) * 4. - 1., 0., 1.);
}
fn linear(c: vec3f) -> vec3f {
	return select(pow((c + .055) / 1.055, vec3f(2.4)), c / 12.92, c <= vec3f(.04045));
}
fn encode(c: vec3f) -> vec3f {
	return select(1.055 * pow(c, vec3f(1. / 2.4)) - .055, 12.92 * c, c <= vec3f(.0031308));
}
fn tint(c: vec3f) -> vec3f {
	return linear(saturate(vec3f(dot(c, edge.red), dot(c, edge.green), dot(c, edge.blue))));
}
fn bell(d: f32, width: f32) -> f32 { return exp(-d * d / (width * width)); }

@fragment fn light(@builtin(position) at: vec4f) -> @location(0) vec4f {
	let p = at.xy / edge.scale;
	let d = p.x - edge.x;
	let hue = tint(mix(vec3f(1., .52, .82), vec3f(.38, .56, 1.), smoothstep(-150., 210., d)));
	let warm = tint(vec3f(.93, .84, 1.));

	// The line: hot where the light is, coloured where it leaves.
	let line = bell(p.y - .5, .75);
	var sum = line * (warm * 4.6 * bell(d, 44.) + hue * 1.5 * exp(-abs(d) / select(150., 85., d < 0.)));
	sum += hue * .035 * bell(d, 120.) * bell(p.y, 26.);

	// The mark catches it, less and less as the light moves away.
	let near = .3 + .7 * bell(edge.x - edge.mark.x, 190.);
	let q = abs(p - edge.mark.xy) / edge.mark.z;
	let star = smoothstep(1., .8, sqrt(q.x) + sqrt(q.y));
	let r = length(q);
	sum += near * (warm * star * (.1 + 2.7 * bell(r, .28)) + hue * .05 * bell(r, 1.35));

	// The same bounds as the figures: the peak, and a luminance.
	let top = max(sum.r, max(sum.g, sum.b));
	if (top < 1e-4) { return vec4f(0.); }
	let luminance = dot(sum, vec3f(.2126, .7152, .0722)) / top;
	let room = min(${HDR_PEAK}, ${HDR_LUMINANCE} / luminance);
	let c = encode(sum / top * room * (1. - exp(-top / room)) * edge.rise);
	let noise = fract(52.9829189 * fract(dot(floor(at.xy), vec2f(.06711056, .00583715)))) - .5;
	let dither = noise / 255. * smoothstep(0., .03, max(c.r, max(c.g, c.b)));
	return vec4f(
		clamp(c + dither, vec3f(0.), vec3f(${encodeExt(HDR_PEAK)})),
		min(1., max(c.r, max(c.g, c.b)))
	);
}
`;

/** Resolves null when any step is refused; never throws or logs. */
export async function startEdgeHdr(canvas: HTMLCanvasElement): Promise<EdgeHdr | null> {
	const hold = await holdDevice("footer");
	if (!hold) return null;
	const { device } = hold;
	let context: GPUCanvasContext | null = null;
	try {
		context = openHdrCanvas(canvas, device);
		if (context) return await build(canvas, context, device, hold.release);
	} catch {
		// Refused along the way.
	}
	context?.unconfigure();
	hold.release();
	return null;
}

async function build(
	canvas: HTMLCanvasElement,
	context: GPUCanvasContext,
	device: GPUDevice,
	release: () => void
): Promise<EdgeHdr> {
	const module = device.createShaderModule({ code: WGSL });
	const pipeline = await device.createRenderPipelineAsync({
		layout: "auto",
		vertex: { module, entryPoint: "screen" },
		fragment: { module, entryPoint: "light", targets: [{ format: "rgba16float" }] },
	});
	const uniform = device.createBuffer({
		size: 64,
		usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
	});
	const data = new Float32Array(16);
	const group = device.createBindGroup({
		layout: pipeline.getBindGroupLayout(0),
		entries: [{ binding: 0, resource: { buffer: uniform } }],
	});

	let over = false;
	let first: number | undefined;
	let rise = 0;
	const lost = device.lost.then(() => {
		over = true;
	});

	return {
		lost,
		get rising() {
			return !over && rise < 1;
		},
		draw({ width, height, x, mark, filter }) {
			if (over || !width || !height) return false;
			try {
				const now = performance.now();
				first ??= now;
				const t = Math.min(1, (now - first) / RISE_MS);
				rise = t * t * (3 - 2 * t);
				const scale = Math.min(2, window.devicePixelRatio || 1);
				const w = Math.round(width * scale);
				const h = Math.round(height * scale);
				if (canvas.width !== w) canvas.width = w;
				if (canvas.height !== h) canvas.height = h;
				const m = paletteMatrix(filter);
				data.set([mark.x, mark.y, mark.r, x]);
				data.set([m[0], m[1], m[2], scale, m[3], m[4], m[5], rise, m[6], m[7], m[8]], 4);
				device.queue.writeBuffer(uniform, 0, data);
				const encoder = device.createCommandEncoder();
				const pass = encoder.beginRenderPass({
					colorAttachments: [
						{
							view: context.getCurrentTexture().createView(),
							loadOp: "clear",
							storeOp: "store",
							clearValue: [0, 0, 0, 0],
						},
					],
				});
				pass.setPipeline(pipeline);
				pass.setBindGroup(0, group);
				pass.draw(3);
				pass.end();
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
			uniform.destroy();
			release();
		},
	};
}
