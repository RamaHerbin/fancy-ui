import { afterEach, describe, expect, it, vi } from "vitest";
import {
	GRAIN_FLOATS,
	HDR_LUMINANCE,
	HDR_PEAK,
	IDENTITY,
	paletteMatrix,
	RISE_MS,
	shoulder,
	startHdrStage,
	type Matrix,
} from "./hdr-stage.js";
import { compute, startParticlesHdr } from "./particles-hdr.js";
import { columns, rows, vertex } from "./particles.js";
import { startWordmarkHdr } from "./wordmark-hdr.js";

type Refusal = "gpu" | "adapter" | "device" | "context" | "extended" | "pipeline";

/** A WebGPU double that can refuse any step, and records draws and uploads. */
function fakeGpu(refuse?: Refusal) {
	let lose = () => {};
	let fail: (event: Event) => void = () => {};
	const draws: number[] = [];
	const uploads: Float32Array[] = [];
	const pass = {
		setPipeline: () => {},
		setBindGroup: () => {},
		draw: (_vertices: number, instances = 1) => draws.push(instances),
		dispatchWorkgroups: vi.fn(),
		end: () => {},
	};
	const makePipeline = async () => {
		if (refuse === "pipeline") throw new Error("refused");
		return { getBindGroupLayout: () => ({}) };
	};
	const texture = () => ({ createView: () => ({}), destroy: vi.fn() });
	const device = {
		lost: new Promise<void>((resolve) => (lose = resolve)),
		destroy: vi.fn(() => lose()),
		addEventListener: (_type: string, handler: typeof fail) => (fail = handler),
		createShaderModule: () => ({}),
		createRenderPipelineAsync: vi.fn(makePipeline),
		createComputePipelineAsync: vi.fn(makePipeline),
		createBuffer: vi.fn((descriptor: object) => ({ ...descriptor, destroy: vi.fn() })),
		createSampler: () => ({}),
		createTexture: vi.fn(texture),
		createBindGroup: () => ({}),
		createCommandEncoder: vi.fn(() => ({
			beginRenderPass: () => pass,
			beginComputePass: () => pass,
			finish: () => ({}),
		})),
		queue: {
			writeBuffer: (_b: unknown, _o: number, data: Float32Array, from = 0, size?: number) =>
				uploads.push(data.slice(from, size === undefined ? undefined : from + size)),
			submit: vi.fn(),
		},
	};
	const context = {
		configure: vi.fn(),
		unconfigure: vi.fn(),
		getConfiguration: () => (refuse === "extended" ? {} : { toneMapping: { mode: "extended" } }),
		getCurrentTexture: texture,
	};
	const adapter = {
		requestDevice: vi.fn(async () => {
			if (refuse === "device") throw new Error("refused");
			return device;
		}),
	};
	vi.stubGlobal(
		"navigator",
		refuse === "gpu"
			? {}
			: { gpu: { requestAdapter: async () => (refuse === "adapter" ? null : adapter) } }
	);
	vi.stubGlobal("GPUBufferUsage", { UNIFORM: 64, COPY_DST: 8, STORAGE: 128 });
	vi.stubGlobal("GPUTextureUsage", { RENDER_ATTACHMENT: 16, TEXTURE_BINDING: 4 });
	const canvas = document.createElement("canvas");
	canvas.getContext = vi.fn(() => (refuse === "context" ? null : context)) as never;
	const { requestDevice } = adapter;
	return {
		canvas,
		device,
		requestDevice,
		context,
		draws,
		uploads,
		fail: (event: Event) => fail(event),
	};
}

const options = { capacity: 10, round: true, drive: 1, bloom: 1 };
const frame = { width: 40, height: 20, count: 4, filter: "none" };

afterEach(() => vi.unstubAllGlobals());

const apply = (m: Matrix, [r, g, b]: number[]) =>
	[0, 3, 6].map((i) => m[i] * r + m[i + 1] * g + m[i + 2] * b);

describe("headroom", () => {
	it("leaves everything up to SDR white alone", () => {
		for (const light of [0, 0.2, 0.999, 1]) expect(shoulder(light, 0.5)).toBe(light);
	});

	it("rises above white without a jump and never passes the peak", () => {
		expect(shoulder(1.0001)).toBeCloseTo(1, 3);
		let last = 1;
		for (let light = 1.1; light < 12; light += 0.5) {
			const next = shoulder(light);
			expect(next).toBeGreaterThan(last);
			last = next;
		}
		expect(shoulder(1e6)).toBeCloseTo(HDR_PEAK);
		expect(shoulder(4, 0.2)).toBeLessThan(shoulder(4, 1));
	});

	it("bounds the luminance too, whatever the colour", () => {
		// Blue, a violet, green, white: luminance with the largest channel at 1.
		for (const luminance of [0.0722, 0.35, 0.7152, 1]) {
			const most = shoulder(1e6, 1, luminance);
			expect(most).toBeLessThanOrEqual(HDR_PEAK);
			expect(most * luminance).toBeLessThanOrEqual(HDR_LUMINANCE + 1e-9);
			expect(shoulder(1.0001, 1, luminance)).toBeCloseTo(1, 3);
		}
		expect(shoulder(1e6, 1, 0.0722)).toBeCloseTo(HDR_PEAK);
		expect(shoulder(1e6, 1, 1)).toBeCloseTo(HDR_LUMINANCE);
	});
});

describe("palette", () => {
	it("is the identity without a filter, or for one it does not know", () => {
		expect(paletteMatrix("none")).toEqual(IDENTITY);
		expect(paletteMatrix("blur(3px)")).toEqual(IDENTITY);
	});

	it("turns the hue like CSS does: greys stay, a full turn is nothing", () => {
		for (const deg of [-85, 95]) {
			for (const c of apply(paletteMatrix(`hue-rotate(${deg}deg)`), [0.5, 0.5, 0.5])) {
				expect(c).toBeCloseTo(0.5);
			}
		}
		paletteMatrix("hue-rotate(360deg)").forEach((n, i) => expect(n).toBeCloseTo(IDENTITY[i]));
		// 180° sends red to a cyan: blue and green above red.
		const [r, g, b] = apply(paletteMatrix("hue-rotate(180deg)"), [1, 0, 0]);
		expect(Math.min(g, b)).toBeGreaterThan(r);
	});

	it("applies functions in order", () => {
		const [r, g, b] = apply(paletteMatrix("grayscale(1) brightness(1.3)"), [1, 0, 0]);
		for (const c of [r, g, b]) expect(c).toBeCloseTo(0.2126 * 1.3);
		expect(paletteMatrix("brightness(130%)")).toEqual(paletteMatrix("brightness(1.3)"));
	});
});

describe("HDR stage", () => {
	it.each(["gpu", "adapter", "device", "context", "extended", "pipeline"] as const)(
		"resolves null, silently, when the %s is refused",
		async (step) => {
			const error = vi.spyOn(console, "error");
			const { canvas, device } = fakeGpu(step);
			expect(await startHdrStage(canvas, options)).toBeNull();
			if (["context", "extended", "pipeline"].includes(step)) {
				expect(device.destroy).toHaveBeenCalled();
			}
			expect(error).not.toHaveBeenCalled();
			error.mockRestore();
		}
	);

	it("configures an extended float canvas and draws the grains, then three passes and the output", async () => {
		const { canvas, context, draws } = fakeGpu();
		const stage = await startHdrStage(canvas, options);
		expect(context.configure).toHaveBeenCalledWith(
			expect.objectContaining({
				format: "rgba16float",
				colorSpace: "srgb",
				toneMapping: { mode: "extended" },
			})
		);
		expect(stage!.draw(frame)).toBe(true);
		expect([canvas.width, canvas.height]).toEqual([40, 20]);
		expect(draws).toEqual([4, 1, 1, 1, 1]);
		// More grains than the buffer holds are not drawn.
		stage!.draw({ ...frame, count: 99 });
		expect(draws[5]).toBe(options.capacity);
	});

	it("starts at the SDR picture and brings the light up once", async () => {
		const { canvas, uploads } = fakeGpu();
		const clock = vi.spyOn(performance, "now");
		const stage = await startHdrStage(canvas, options);
		const riseAt = (now: number) => {
			clock.mockReturnValue(now);
			stage!.draw(frame);
			return uploads.at(-1)![16];
		};
		expect(stage!.rising).toBe(true);
		expect(riseAt(5000)).toBe(0);
		expect(riseAt(5000 + RISE_MS / 2)).toBeCloseTo(0.5);
		expect(stage!.rising).toBe(true);
		expect(riseAt(5000 + RISE_MS)).toBe(1);
		expect(stage!.rising).toBe(false);
		expect(riseAt(9000)).toBe(1);
		clock.mockRestore();
	});

	it("keeps its textures until the size changes", async () => {
		const { canvas, device } = fakeGpu();
		const stage = await startHdrStage(canvas, options);
		stage!.draw(frame);
		stage!.draw(frame);
		expect(device.createTexture).toHaveBeenCalledTimes(3);
		const [first] = device.createTexture.mock.results;
		stage!.draw({ ...frame, width: 60 });
		expect(device.createTexture).toHaveBeenCalledTimes(6);
		expect(first.value.destroy).toHaveBeenCalled();
	});

	it("stops drawing and reports the loss of the device", async () => {
		const { canvas, device } = fakeGpu();
		const stage = await startHdrStage(canvas, options);
		device.destroy();
		await stage!.lost;
		expect(stage!.draw(frame)).toBe(false);
		expect(device.queue.submit).not.toHaveBeenCalled();
	});

	it("ends on a late GPU error or a throwing draw, without a console message", async () => {
		const late = fakeGpu();
		const a = await startHdrStage(late.canvas, options);
		const event = new Event("uncapturederror", { cancelable: true });
		late.fail(event);
		expect(event.defaultPrevented).toBe(true);
		await a!.lost;
		expect(a!.draw(frame)).toBe(false);

		const throwing = fakeGpu();
		throwing.context.getCurrentTexture = () => {
			throw new Error("gone");
		};
		const b = await startHdrStage(throwing.canvas, options);
		expect(b!.draw(frame)).toBe(false);
		await b!.lost;
	});

	it("shares a named device, and ends it with the last canvas", async () => {
		const { canvas, device, requestDevice } = fakeGpu();
		const named = { ...options, device: "test" };
		const [a, b] = await Promise.all([
			startHdrStage(canvas, named),
			startHdrStage(document.createElement("canvas"), named),
		]);
		// The second canvas has no WebGPU context: refusing it leaves the first lit.
		expect(b).toBeNull();
		expect(requestDevice).toHaveBeenCalledTimes(1);
		expect(device.destroy).not.toHaveBeenCalled();
		expect(a!.draw(frame)).toBe(true);
		const c = await startHdrStage(canvas, named);
		a!.destroy();
		a!.destroy();
		expect(device.destroy).not.toHaveBeenCalled();
		expect(c!.draw(frame)).toBe(true);
		c!.destroy();
		expect(device.destroy).toHaveBeenCalledTimes(1);
		// Nothing is left behind: the next canvas asks for a new device.
		const d = await startHdrStage(canvas, named);
		expect(requestDevice).toHaveBeenCalledTimes(2);
		d!.destroy();
	});

	it("draws a shadow only for a figure that has one", async () => {
		const plain = fakeGpu();
		(await startHdrStage(plain.canvas, options))!.draw(frame);
		expect([...plain.uploads.at(-1)!.slice(17)]).toEqual([0, 0, 0, 0, 0, 0, 0]);
		const shaded = fakeGpu();
		const stage = await startHdrStage(shaded.canvas, { ...options, shadow: [1, 0.5, 0, 0.25] });
		stage!.draw({ ...frame, shadowBlur: 8 });
		const uploaded = shaded.uploads.at(-1)!;
		expect(uploaded[17]).toBe(2);
		expect([...uploaded.slice(20)]).toEqual([1, 0.5, 0, 0.25]);
	});

	it("releases the context and the device", async () => {
		const { canvas, context, device } = fakeGpu();
		const stage = await startHdrStage(canvas, options);
		stage!.destroy();
		expect(context.unconfigure).toHaveBeenCalled();
		expect(device.destroy).toHaveBeenCalled();
		expect(stage!.draw(frame)).toBe(false);
	});
});

describe("playground grains", () => {
	it("uploads the state of the shared loop and draws the whole lattice", async () => {
		const { canvas, draws, uploads } = fakeGpu();
		const hdr = await startParticlesHdr(canvas, 1200, 800);
		expect(hdr!.draw(2, new Float32Array([0, 0.25, 0.75, 0]), 0.5, -0.5, 1, "none")).toBe(true);
		expect(draws[0]).toBe(columns * rows);
		expect([...uploads.find((data) => data.length === 12)!]).toEqual([
			0, 0.25, 0.75, 0, 0.5, -0.5, 1, 2, 1200, 800, 0, 0,
		]);
		hdr!.destroy();
	});

	// The same surfaces exist in GLSL and in WGSL. Every constant of every
	// function must match, in order, or the figure would change on takeover.
	it.each(["hash", "spark", "knot", "wave", "orb", "main"])(
		"%s has the same constants in both shaders",
		(name) => {
			const constants = (source: string, head: RegExp) => {
				const body = source.slice(source.search(head));
				return (
					body
						.slice(body.indexOf("{"), body.search(/\n\}|(gl_PointSize|let diameter) =/))
						.replace(/\/\/.*/g, "")
						.replace(/\b(vec|mat)\d\w*|\b\d+u\b/g, "")
						.match(/(?<![\w.])(\d+\.?\d*|\.\d+)/g)!
						.map(Number)
						// WGSL widens a few vec2 to vec3 with a zero.
						.filter((n) => n !== 0)
				);
			};
			// The lattice indexing is integer in WGSL: compare from the noise on.
			const from = (list: number[]) => (name === "main" ? list.slice(list.indexOf(311)) : list);
			const drop = (list: number[]) => list.filter((n) => n !== columns && n !== rows);
			const glsl = from(constants(vertex, new RegExp(`(vec3|void) ${name}\\(`)));
			const wgsl = from(constants(compute, new RegExp(`fn ${name}\\(`)));
			expect(glsl.length).toBeGreaterThan(3);
			expect(drop(wgsl)).toEqual(drop(glsl));
		}
	);
});

describe("wordmark grains", () => {
	it("sends unclamped splats centred on the pixel grid, up to its capacity", async () => {
		const { canvas, draws, uploads } = fakeGpu();
		const hdr = await startWordmarkHdr(canvas, 2, () => "none");
		hdr!.clear();
		hdr!.push(3.25, 4, 510, 255, 0, 0.5);
		hdr!.push(1, 1, 0, 0, 255, 1);
		hdr!.push(9, 9, 0, 0, 255, 1);
		expect(hdr!.draw(40, 20)).toBe(true);
		expect(draws[0]).toBe(2);
		expect(uploads[0]).toHaveLength(2 * GRAIN_FLOATS);
		expect([...uploads[0].slice(0, GRAIN_FLOATS)]).toEqual([3.75, 4.5, 2, 0, 2, 1, 0, 0.5]);
		hdr!.clear();
		hdr!.draw(40, 20);
		expect(draws[5]).toBe(0);
	});
});
