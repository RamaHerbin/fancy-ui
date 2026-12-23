/**
 * The footer wordmark's grains for the HDR stage. The simulation stays in
 * `wordmark.ts`: it pushes here the splats it would have added to its pixels.
 */
import { GRAIN_FLOATS, startHdrStage, type HdrStage } from "./hdr-stage.js";

/** Of the same CSS shadow, in CSS px. */
const SHADOW_BLUR = 7;

export interface WordmarkHdr extends Pick<HdrStage, "rising" | "lost" | "destroy"> {
	/** Starts a frame. */
	clear(): void;
	/** One grain at a pixel position; colours on the 0–255 scale, unclamped. */
	push(x: number, y: number, r: number, g: number, b: number, level: number): void;
	/** Draws the grains pushed since `clear`; false when the light is gone. */
	draw(width: number, height: number): boolean;
}

export async function startWordmarkHdr(
	canvas: HTMLCanvasElement,
	capacity: number,
	filter: () => string
): Promise<WordmarkHdr | null> {
	const stage = await startHdrStage(canvas, {
		capacity,
		round: false,
		drive: 0.5,
		bloom: 1.05,
		// The drop shadow of `ParticleWordmark`, which the bloom then covers.
		shadow: [0x93 / 255, 0x63 / 255, 1, 0.4],
		device: "footer",
	});
	if (!stage) return null;
	const data = new Float32Array(capacity * GRAIN_FLOATS);
	let count = 0;
	return {
		get rising() {
			return stage.rising;
		},
		lost: stage.lost,
		destroy: stage.destroy,
		clear() {
			count = 0;
		},
		push(x, y, r, g, b, level) {
			if (count === capacity) return;
			const o = count++ * GRAIN_FLOATS;
			// A splat over the four pixels around x, y: a tent two pixels wide,
			// centred on the pixel grid.
			data[o] = x + 0.5;
			data[o + 1] = y + 0.5;
			data[o + 2] = 2;
			data[o + 4] = r / 255;
			data[o + 5] = g / 255;
			data[o + 6] = b / 255;
			data[o + 7] = level;
		},
		draw(width, height) {
			if (count) stage.device.queue.writeBuffer(stage.grains, 0, data, 0, count * GRAIN_FLOATS);
			return stage.draw({
				width,
				height,
				count,
				filter: filter(),
				shadowBlur: (SHADOW_BLUR * width) / (canvas.clientWidth || width),
			});
		},
	};
}
