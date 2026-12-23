import type { WordmarkHdr } from "./wordmark-hdr.js";

// Coordinates are in the same 3:1 design space at every viewport width.
const width = 1440;
const height = width / 3;
export const wordmarkFont = '700 300px "Geist"';

async function sampleLetters(step: number, signal: AbortSignal) {
	const mask = document.createElement("canvas");
	mask.width = width;
	mask.height = height;
	const ctx = mask.getContext("2d");
	if (!ctx) return [];

	ctx.font = wordmarkFont;
	ctx.letterSpacing = "-15px";
	const text = "FancyUI";
	const metrics = ctx.measureText(text);
	const {
		actualBoundingBoxLeft: left,
		actualBoundingBoxRight: right,
		actualBoundingBoxAscent: ascent,
		actualBoundingBoxDescent: descent,
	} = metrics;
	const scale = Math.min(1250 / (left + right), 350 / (ascent + descent));
	ctx.translate(width / 2, height / 2);
	ctx.scale(scale, scale);
	ctx.fillText(text, (left - right) / 2, (ascent - descent) / 2);
	const ink = ctx.getImageData(0, 0, width, height).data;
	const inside = (x: number, y: number) => ink[((y | 0) * width + (x | 0)) * 4 + 3] > 128;

	// Use a stable seed so scrolling back to the footer restores the exact grain.
	let seed = 121;
	function random() {
		seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
		return seed / 4294967296;
	}

	const dots = [];
	let start = performance.now();
	for (let row = 0; row < height; row += step) {
		// Prepare the mask just before the footer enters. Yield between batches
		// so sampling a wide screen doesn't stall the incoming scroll.
		if (performance.now() - start > 5) {
			await new Promise<void>((resume) => setTimeout(resume, 0));
			if (signal.aborted) return [];
			start = performance.now();
		}
		for (let col = 0; col < width; col += step) {
			let x = col + step * random();
			let y = row + step * random();
			if (!inside(x, y)) continue;

			const edge = !inside(x - 3, y) || !inside(x + 3, y) || !inside(x, y - 3) || !inside(x, y + 3);
			const dust = random() < 0.125;
			if (dust) {
				const radius = random() ** 2 * 112;
				const angle = random() * Math.PI * 2;
				x += radius * Math.cos(angle);
				y += radius * Math.sin(angle);
			}

			const ripple = Math.sin(x * 0.015 + Math.sin(y * 0.024) * 1.6 + y * 0.019);
			const tint = x / width + 0.08 * ripple + (y - height / 2) * 0.00055;
			const wave = y * 0.028 + x * 0.011 + 1.9 * Math.sin(x * 0.012);
			const ridge = (0.5 + 0.5 * Math.cos(wave)) ** 4;
			const shine = random() ** 9 * 240 + (edge ? 110 : 0) + ridge * 78;
			const intensity = (0.95 + random() * 1.6 + ridge * 1.1 + 0.22 * ripple) * (dust ? 0.59 : 1);
			const sourceX = (random() - 0.5) * 260;
			const a = (x + sourceX) * 0.008;
			const stream = Math.sin(random() * 3.8 + a) * 56 * Math.cos(a * 0.75);
			dots.push({
				x,
				y,
				r: (Math.max(44, 304 - 300 * tint) + shine) * intensity,
				g: (74 + Math.max(0, tint - 0.51) * 338 + shine) * intensity,
				b: (Math.min(262, 168 + tint * 288) + shine) * intensity,
				// Start in a loose wave, with a different arc and arrival for each grain.
				sourceX,
				sourceY: 121 + 40 * Math.sin(a) + stream + (random() - 0.5) * (dust ? 135 : 26) - y,
				curl: (random() - 0.5) * 355,
				delay: (0.39 * x) / width + 0.2 * random() - 0.025,
			});
		}
	}
	return dots;
}

type Dot = Awaited<ReturnType<typeof sampleLetters>>[number];

// Splat each point across its four neighbouring pixels. Subpixel movement
// stays smooth and even a dense letter needs only one canvas upload per frame.
function paint(pixels: Uint8ClampedArray, index: number, dot: Dot, weight: number) {
	pixels[index] += dot.r * weight;
	pixels[index + 1] += dot.g * weight;
	pixels[index + 2] += dot.b * weight;
	pixels[index + 3] = 255;
}

export async function createWordmark(
	canvas: HTMLCanvasElement,
	signal: AbortSignal,
	onLit?: (hdr: WordmarkHdr | undefined) => void
) {
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	const scale = Math.max(0.55, Math.min(1.33, (canvas.clientWidth * 1.4) / width));
	const stride = Math.round(width * scale);
	canvas.width = stride;
	canvas.height = Math.round(height * scale);
	const dots = await sampleLetters(2.1 / scale, signal);
	if (!dots.length) return;
	const image = ctx.createImageData(stride, canvas.height);
	const pixels = image.data;
	const offsets = new Float32Array(dots.length * 2);

	let frame = 0;
	let last = 0;
	let progress = 0;
	let target = 0;
	let mouseX = -1000;
	let mouseY = -1000;
	let hdr: WordmarkHdr | undefined;

	function schedule() {
		if (!frame) frame = requestAnimationFrame(draw);
	}

	const draw = (now: number) => {
		frame = 0;
		const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
		last = now;
		progress += (target - progress) * (1 - Math.exp(-dt * 16));
		if (Math.abs(target - progress) < 0.0005) progress = target;
		let moving = target !== progress;
		const push = 1 - Math.exp(-dt * 20);
		const recover = 1 - Math.exp(-dt * 8);
		const light = hdr;
		if (light) light.clear();
		else pixels.fill(0);

		for (let n = 0; n < dots.length; n++) {
			const dot = dots[n];
			const t = Math.min(1, Math.max(0, (progress - dot.delay) / 0.44));
			const scatter = 1 - t * t * (3 - 2 * t);
			const bend = dot.curl * scatter * (1 - scatter);
			const x = dot.x + dot.sourceX * scatter + bend;
			const y = dot.y + dot.sourceY * scatter - bend;
			const dx = x - mouseX;
			const dy = y - mouseY;
			const radius = 108 + dot.curl * 0.045;
			const falloff = Math.max(0, 1 - (dx * dx + dy * dy) / (radius * radius));
			const force = falloff * falloff;
			const k = n * 2;
			if (force || offsets[k] || offsets[k + 1]) {
				// Push outwards with a tangential component, then ease back
				// more slowly so the cursor leaves a short, twisting wake.
				const speed = force ? push : recover;
				const offsetX = (dx * 1.35 - dy * 0.96 + dot.curl * 0.16) * force;
				const offsetY = (dy * 1.35 + dx * 0.96 + dot.sourceX * 0.19) * force;
				const deltaX = offsetX - offsets[k];
				const deltaY = offsetY - offsets[k + 1];
				if (Math.abs(deltaX) + Math.abs(deltaY) > 0.05) {
					offsets[k] += deltaX * speed;
					offsets[k + 1] += deltaY * speed;
					moving = true;
				} else {
					offsets[k] = offsetX;
					offsets[k + 1] = offsetY;
				}
			}

			const px = (x + offsets[k]) * scale;
			const py = (y + offsets[k + 1]) * scale;
			if (px < 0 || px >= stride - 1 || py < 0 || py >= image.height - 1) continue;
			const level = (1 - 0.74 * scatter) * (1 + force * 1.5);
			if (light) {
				light.push(px, py, dot.r, dot.g, dot.b, level);
				continue;
			}
			const i = ((py | 0) * stride + (px | 0)) * 4;
			const u = px - (px | 0);
			const v = py - (py | 0);
			paint(pixels, i, dot, level * (1 - u) * (1 - v));
			paint(pixels, i + 4, dot, level * u * (1 - v));
			paint(pixels, i + stride * 4, dot, level * (1 - u) * v);
			paint(pixels, i + stride * 4 + 4, dot, level * u * v);
		}
		if (light && !light.draw(stride, image.height)) {
			// The light went out mid-frame: paint the same pose in SDR next.
			hdr = undefined;
			moving = true;
		} else {
			if (!light) ctx.putImageData(image, 0, 0);
			onLit?.(light);
			if (light?.rising) moving = true;
		}
		if (moving) schedule();
		else last = 0;
	};

	signal.addEventListener("abort", () => cancelAnimationFrame(frame), { once: true });
	return {
		capacity: dots.length,
		/** Draws with this renderer from the next frame on; without one, in SDR. */
		light(next: WordmarkHdr | undefined) {
			hdr = next;
			schedule();
		},
		/** Draws the current pose again. */
		refresh: schedule,
		seek(value: number) {
			target = value;
			schedule();
		},
		point(event: PointerEvent) {
			const bounds = canvas.getBoundingClientRect();
			mouseX = ((event.clientX - bounds.left) * width) / bounds.width;
			mouseY = ((event.clientY - bounds.top) * height) / bounds.height;
			schedule();
		},
		leave() {
			mouseX = mouseY = -1000;
			schedule();
		},
	};
}
