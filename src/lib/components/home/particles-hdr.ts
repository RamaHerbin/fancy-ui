/// <reference types="@webgpu/types" />
/**
 * The playground's grains for the HDR stage: the vertex shader of
 * `particles.ts` as a compute pass. Both read the same time, weights and
 * pointer from one loop. Each function keeps the constants of its twin, in the
 * same order; `hdr-stage.test.ts` fails when they differ.
 */
import { columns, rows } from "./particles.js";
import { startHdrStage, type HdrStage } from "./hdr-stage.js";

const GROUP = 64;

export const compute = /* wgsl */ `
struct Scene { weights: vec4f, pointer: vec3f, time: f32, size: vec2f };
struct Grain { at: vec2f, size: f32, pad: f32, light: vec4f };
@group(0) @binding(0) var<uniform> scene: Scene;
@group(0) @binding(1) var<storage, read_write> grains: array<Grain>;
const tau = 6.28318530718;

fn rotate(a: f32) -> mat2x2f {
	let c = cos(a);
	let s = sin(a);
	return mat2x2f(c, s, -s, c);
}

fn hash(seed: f32) -> vec3f {
	var p = fract(vec3f(seed) * vec3f(0.1031, 0.1030, 0.0973));
	p += dot(p, p.yzx + 33.33);
	return fract((p.xxy + p.yzz) * p.zyx);
}

fn spark(u: f32, v: f32) -> vec3f {
	let time = scene.time;
	let a = fract(u * 4.);
	let arc = vec2f((1.-a)*(1.-a), a*a) + .34*a*(1.-a);
	let t = (v-.5)*3.05;
	let radius = .66 + .292*cos(t*1.77);
	let twist = -.225 + .28*sin(t)*sin(t) + .055*sin(time*.63 + 3.*t);
	let p = rotate(floor(u*4.)*tau*.25 + twist) * arc * radius;
	return vec3f(p.x*1.21, p.y, .5*sin(t*1.64) + .07*cos(tau*u*4.));
}

fn knot(u: f32, v: f32) -> vec3f {
	let time = scene.time;
	let a = u*tau;
	let b = v*tau + time*.3;
	let r = .59 + .235*cos(3.*a) + .155*cos(b);
	var p = vec3f(r*cos(2.*a), r*sin(2.*a), .36*sin(3.*a) + .16*sin(b));
	p = vec3f(p.x, rotate(.38 + .22*sin(time*.5)) * p.yz);
	p = vec3f(rotate(.4 + time*.12) * p.xy, p.z);
	return p * .96;
}

fn wave(u: f32, v: f32) -> vec3f {
	let time = scene.time;
	let xz = vec2f(u-.5, v-.5);
	let y = .23*sin(8.*u + 5.*v + time) + .12*cos(3.*u - 10.*v + time*.7);
	var p = vec3f(2.25*xz.x, y, 1.6*xz.y);
	p = spin(p, .27);
	p = vec3f(p.x, rotate(-.54)*p.yz);
	return p;
}

fn orb(u: f32, v: f32) -> vec3f {
	let time = scene.time;
	let a = u*tau;
	let b = acos(2.*v-1.);
	let r = .79 + .075*sin(6.*a+time)*sin(5.*b)*sin(b);
	var p = r*vec3f(cos(a)*sin(b), cos(b), sin(a)*sin(b));
	p = spin(p, .25*time + .6*sin(4.*b+time*.6));
	p = vec3f(rotate(.42)*p.xy, p.z);
	return p;
}

// p.xz = rotate(a) * p.xz
fn spin(p: vec3f, a: f32) -> vec3f {
	let q = rotate(a) * p.xz;
	return vec3f(q.x, p.y, q.y);
}

@compute @workgroup_size(${GROUP}) fn main(@builtin(global_invocation_id) index: vec3u) {
	if (index.x >= ${columns * rows}u) { return; }
	let time = scene.time;
	let weights = scene.weights;
	let pointer = scene.pointer;
	let id = f32(index.x);
	let seed = hash(id+1.);
	let noise = hash(id+311.) - .5;
	let u = f32(index.x % ${columns}u) / ${columns}.;
	let v = (f32(index.x / ${columns}u)+.5) / ${rows}.;

	var p = vec3f(0.);
	if (weights.x > 0.) { p += weights.x*spark(u,v); }
	if (weights.y > 0.) { p += weights.y*knot(u,v); }
	if (weights.z > 0.) { p += weights.z*wave(u,v); }
	if (weights.w > 0.) { p += weights.w*orb(u,v); }

	let dust = pow(seed.z, 22.);
	let scatter = 1. - dot(weights, weights);
	p += (.0007 + dust * 2.2 + .8*scatter) * noise;
	p += vec3f(dust*.16*vec2f(sin(time*.4 + seed.x*tau), cos(time*.5 + seed.y*tau)), 0);
	p = spin(p, -.29+.06*sin(.56*time) + pointer.x * pointer.z*.22);
	p = vec3f(p.x, rotate(-.16+.07*cos(.49*time) + pointer.y * pointer.z*.27) * p.yz);

	let delta = p.xy - pointer.xy;
	let force = exp(-12.*dot(delta,delta)) * pointer.z;
	p += vec3f(force*(delta*1.7 + .13*noise.xy), 0);
	let hue = .46 + p.x*.44 - p.y*.18 + .35*p.z + .105*sin(v*11.+u*tau*2.+time*.55);
	var color = mix(vec3f(1.,.29,.50),vec3f(.45,.22,1.),smoothstep(.0,.48,hue));
	color = mix(color,vec3f(.16,.66,1.),smoothstep(.54,.96,hue));
	var intensity = (.53 + seed.y*.62) * (1.14 + p.z*1.12);
	intensity *= .82 + .18*sin(time*1.4 + seed.x*tau);
	intensity *= 1. - .68*smoothstep(.002,.25,dust);
	intensity *= 1. - smoothstep(.91, 1., max(abs(p.x/1.5), abs(p.y)));
	let size = (1.32 + seed.x*1.04 + dust*1.5) * scene.size.y/450.;
	let diameter = max(1.5,size);
	let at = (vec2f(p.x/1.5, -p.y) * .5 + .5) * scene.size;
	grains[index.x] = Grain(at, diameter, 0, vec4f(color, intensity * min(1.,size/diameter)));
}`;

export interface ParticlesHdr extends Pick<HdrStage, "lost" | "destroy"> {
	/** The arguments of the SDR `draw`, plus the computed palette filter. */
	draw(
		t: number,
		mix: Float32Array,
		x: number,
		y: number,
		strength: number,
		filter: string
	): boolean;
}

export async function startParticlesHdr(
	canvas: HTMLCanvasElement,
	width: number,
	height: number
): Promise<ParticlesHdr | null> {
	const count = columns * rows;
	const stage = await startHdrStage(canvas, {
		capacity: count,
		round: true,
		drive: 0.5,
		bloom: 0.35,
	});
	if (!stage) return null;
	try {
		const { device } = stage;
		const pipeline = await device.createComputePipelineAsync({
			layout: "auto",
			compute: { module: device.createShaderModule({ code: compute }), entryPoint: "main" },
		});
		const uniform = device.createBuffer({
			size: 48,
			usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
		});
		const scene = new Float32Array(12);
		const group = device.createBindGroup({
			layout: pipeline.getBindGroupLayout(0),
			entries: [
				{ binding: 0, resource: { buffer: uniform } },
				{ binding: 1, resource: { buffer: stage.grains } },
			],
		});
		const prepare = (encoder: GPUCommandEncoder) => {
			device.queue.writeBuffer(uniform, 0, scene);
			const pass = encoder.beginComputePass();
			pass.setPipeline(pipeline);
			pass.setBindGroup(0, group);
			pass.dispatchWorkgroups(Math.ceil(count / GROUP));
			pass.end();
		};
		return {
			lost: stage.lost,
			destroy: stage.destroy,
			draw(t, mix, x, y, strength, filter) {
				scene.set(mix);
				scene.set([x, y, strength, t, width, height], 4);
				return stage.draw({ width, height, count, filter, prepare });
			},
		};
	} catch {
		stage.destroy();
		return null;
	}
}
