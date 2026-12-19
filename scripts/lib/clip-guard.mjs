/**
 * Blank or frozen clip detection for scripts/record-clips.mjs. Frames are
 * sampled evenly across a recording; a clip fails when too many samples are
 * near-uniform (nothing rendered) or when too few consecutive samples differ
 * (the clock or the effect did not run).
 */

import { isNearUniform } from "./thumb-uniformity.mjs";

/**
 * Share of pixels that changed between two frames of the same size: a pixel
 * changed when any channel moved by more than `tolerance` (video compression
 * noise stays under it).
 *
 * @param {{ data: Uint8Array | Uint8ClampedArray, width: number, height: number }} a RGBA
 * @param {{ data: Uint8Array | Uint8ClampedArray, width: number, height: number }} b RGBA
 * @param {number} [tolerance]
 * @returns {number} 0..1
 */
export function frameDifference(a, b, tolerance = 16) {
	if (a.width !== b.width || a.height !== b.height) {
		throw new Error(`frame sizes differ: ${a.width}x${a.height} vs ${b.width}x${b.height}`);
	}
	const total = a.width * a.height;
	if (total === 0) return 0;
	let changed = 0;
	for (let i = 0; i < total; i++) {
		const o = i * 4;
		if (
			Math.abs(a.data[o] - b.data[o]) > tolerance ||
			Math.abs(a.data[o + 1] - b.data[o + 1]) > tolerance ||
			Math.abs(a.data[o + 2] - b.data[o + 2]) > tolerance
		) {
			changed++;
		}
	}
	return changed / total;
}

/**
 * Verdict on a clip from its sampled frames.
 *
 *   maxBlankShare   -- most samples that may be near-uniform (default 0.25)
 *   minChange       -- share of pixels two samples must differ by to count
 *                      as motion (default 0.002: a few hundred pixels at
 *                      the sampling size, well over compression noise)
 *   minMovingShare  -- least share of consecutive pairs that must move
 *                      (default 0.3: a component may rest between gestures,
 *                      but not for most of the clip)
 *
 * @param {{ data: Uint8Array | Uint8ClampedArray, width: number, height: number }[]} frames
 * @param {{ maxBlankShare?: number, minChange?: number, minMovingShare?: number }} [options]
 * @returns {{ ok: boolean, reasons: string[], blank: number[], diffs: number[], moving: number }}
 */
export function checkClipFrames(
	frames,
	{ maxBlankShare = 0.25, minChange = 0.002, minMovingShare = 0.3 } = {}
) {
	const reasons = [];
	if (frames.length < 3) {
		return {
			ok: false,
			reasons: [`only ${frames.length} frame(s) sampled`],
			blank: [],
			diffs: [],
			moving: 0,
		};
	}
	const blank = frames.flatMap((f, i) => (isNearUniform(f.data, f.width, f.height) ? [i] : []));
	if (blank.length / frames.length > maxBlankShare) {
		reasons.push(`${blank.length}/${frames.length} sampled frames are near-uniform (blank)`);
	}
	const diffs = frames.slice(1).map((f, i) => frameDifference(frames[i], f));
	const moving = diffs.filter((d) => d >= minChange).length;
	if (moving === 0) {
		reasons.push("no two consecutive samples differ (frozen)");
	} else if (moving / diffs.length < minMovingShare) {
		reasons.push(`only ${moving}/${diffs.length} consecutive samples differ (mostly frozen)`);
	}
	return { ok: reasons.length === 0, reasons, blank, diffs, moving };
}

/**
 * Synthetic frames for the self-test: a gradient with a square that moves
 * by `shift` pixels per frame (0 = frozen), or one flat colour.
 *
 * @param {{ count: number, width?: number, height?: number, shift?: number, flat?: boolean }} options
 */
export function syntheticFrames({ count, width = 64, height = 36, shift = 6, flat = false }) {
	return Array.from({ length: count }, (_, k) => {
		const data = new Uint8Array(width * height * 4);
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const o = (y * width + x) * 4;
				const inSquare =
					!flat && Math.abs(x - ((10 + k * shift) % width)) < 6 && Math.abs(y - height / 2) < 6;
				const v = flat ? 20 : inSquare ? 240 : 20 + Math.round((x / width) * 40);
				data[o] = data[o + 1] = data[o + 2] = v;
				data[o + 3] = 255;
			}
		}
		return { data, width, height };
	});
}

/**
 * Runs the guard on known-good, frozen and blank synthetic clips.
 * @returns {string[]} failures (empty when the guard behaves)
 */
export function selfTest() {
	const failures = [];
	const expect = (name, frames, ok) => {
		const verdict = checkClipFrames(frames);
		if (verdict.ok !== ok)
			failures.push(`${name}: expected ok=${ok}, got ${verdict.reasons.join("; ") || "ok"}`);
	};
	expect("moving square", syntheticFrames({ count: 8 }), true);
	expect("frozen square", syntheticFrames({ count: 8, shift: 0 }), false);
	expect("blank", syntheticFrames({ count: 8, flat: true }), false);
	return failures;
}
