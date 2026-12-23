/**
 * The drawing on a Lab tile: a small abstract line pattern, ours, generated
 * from the reference's slug. It never depicts the referenced work. The way
 * you touch the piece picks the family (press → arcs, drag → strands…); the
 * slug seeds every measure inside it, so no two tiles match and the server
 * and the browser draw the same one.
 */

import type { Interaction } from "./types.js";

export const SURFACE_WIDTH = 480;
export const SURFACE_HEIGHT = 340;

export interface Surface {
	pattern: Interaction;
	/** One path per stroke width. */
	strokes: { d: string; width: number }[];
	/** Where the tint is brightest, in viewBox units. */
	light: { x: number; y: number };
}

function seedOf(text: string): number {
	let hash = 2166136261;
	for (let i = 0; i < text.length; i++) {
		hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
	}
	return hash >>> 0;
}

/** Small deterministic generator (0 ≤ x < 1). */
function generator(seed: number): () => number {
	let state = seed;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const W = SURFACE_WIDTH;
const H = SURFACE_HEIGHT;
const n = (value: number) => String(Math.round(value * 10) / 10);

type Draw = (random: () => number, light: { x: number; y: number }) => Surface["strokes"];

const PATTERNS: Record<Interaction, Draw> = {
	// A halftone whose dots swell toward the light.
	hover(random, light) {
		const step = 17 + random() * 5;
		const reach = 230 + random() * 90;
		const sizes = [1.2, 2.6, 4.6, 7];
		const paths = sizes.map(() => "");
		let row = 0;
		for (let y = step / 2; y < H; y += step, row++) {
			for (let x = (row % 2 ? step : step / 2) - step / 2; x < W + step; x += step) {
				const near = 1 - Math.hypot(x - light.x, y - light.y) / reach;
				if (near < 0) continue;
				paths[Math.min(3, Math.floor(near * 4.4))] += `M${n(x)} ${n(y)}h0`;
			}
		}
		return paths.map((d, i) => ({ d, width: sizes[i] }));
	},
	// Rings spreading from the light, wider apart as they travel.
	press(random, light) {
		const growth = 1.09 + random() * 0.09;
		let gap = 7 + random() * 5;
		let radius = 10 + random() * 10;
		const paths = ["", ""];
		for (let i = 0; radius < 420; i++) {
			const start = random() * Math.PI * 2;
			const sweep = Math.PI * (1.25 + random() * 0.7);
			const at = (angle: number) =>
				`${n(light.x + Math.cos(angle) * radius)} ${n(light.y + Math.sin(angle) * radius)}`;
			paths[i % 3 === 0 ? 1 : 0] +=
				`M${at(start)}A${n(radius)} ${n(radius)} 0 1 1 ${at(start + sweep)}`;
			radius += gap;
			gap *= growth;
		}
		return [
			{ d: paths[0], width: 1 },
			{ d: paths[1], width: 2.4 },
		];
	},
	// A bundle of strands pinched where they cross the light.
	drag(random, light) {
		const count = 20 + Math.floor(random() * 10);
		const left = 60 + random() * 200;
		const right = 30 + random() * 200;
		const spread = 9 + random() * 9;
		const bend = 60 + random() * 90;
		const tilt = random() > 0.5 ? 1 : -1;
		let d = "";
		for (let i = 0; i < count; i++) {
			const t = i - count / 2;
			d +=
				`M-10 ${n(left + t * spread * 1.7)}` +
				`C${n(light.x - bend)} ${n(light.y + t * 2.2 - bend * tilt)} ` +
				`${n(light.x + bend * 0.4)} ${n(light.y + t * 2.2 + bend * tilt * 0.6)} ` +
				`${W + 10} ${n(right + t * spread * 1.4)}`;
		}
		return [{ d, width: 1 }];
	},
	// Rows of key-like ticks, some struck deeper than others.
	type(random, light) {
		const step = 11 + random() * 4;
		const rows = 6 + Math.floor(random() * 3);
		const gap = H / rows;
		const paths = ["", ""];
		for (let row = 0; row < rows; row++) {
			for (let x = step; x < W; x += step) {
				const near = Math.max(0, 1 - Math.hypot(x - light.x, row * gap - light.y) / 280);
				const long = random() < 0.2 + near * 0.35;
				const height = gap * (long ? 0.62 : 0.16 + near * 0.18);
				paths[long ? 1 : 0] += `M${n(x)} ${n(row * gap + 6)}v${n(height)}`;
			}
		}
		return [
			{ d: paths[0], width: 1.2 },
			{ d: paths[1], width: 2.6 },
		];
	},
	// Spokes around the light, a few of them picked out.
	select(random, light) {
		const count = 84;
		const inner = 46 + random() * 16;
		const paths = ["", ""];
		for (let i = 0; i < count; i++) {
			const angle = (i / count) * Math.PI * 2;
			const picked = i % 7 === 0;
			const outer = inner + (picked ? 120 : 34 + random() * 46);
			const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
			paths[picked ? 1 : 0] +=
				`M${n(light.x + cos * inner)} ${n(light.y + sin * inner)}` +
				`L${n(light.x + cos * outer)} ${n(light.y + sin * outer)}`;
		}
		return [
			{ d: paths[0], width: 1 },
			{ d: paths[1], width: 2.4 },
		];
	},
	// Horizontal strata, tighter toward the light.
	scroll(random, light) {
		const strength = 0.55 + random() * 0.3;
		let d = "";
		for (let y = 6; y < H; ) {
			const inset = random() * 90;
			d += `M${n(inset)} ${n(y)}H${n(W - random() * 90)}`;
			y += 5 + Math.abs(y - light.y) * 0.1 * strength + random() * 3;
		}
		return [{ d, width: 1.4 }];
	},
	// Contour lines drifting across, lifted by the light.
	ambient(random, light) {
		const wave = 90 + random() * 50;
		const phase = random() * 6;
		let d = "";
		for (let y = -20; y < H + 60; y += 11) {
			for (let x = -10; x <= W + 30; x += 30) {
				const near = Math.exp(-(((x - light.x) / 130) ** 2) - ((y - light.y) / 110) ** 2);
				const top = y + Math.sin(x / wave + phase + y / 90) * 13 - near * 46;
				d += `${x === -10 ? "M" : "L"}${n(x)} ${n(top)}`;
			}
		}
		return [{ d, width: 1.1 }];
	},
};

export function surfaceFor(entry: {
	slug: string;
	interactionTags: readonly Interaction[];
}): Surface {
	const random = generator(seedOf(entry.slug));
	const pattern = entry.interactionTags[0] ?? "ambient";
	// Always in the upper right, clear of the title.
	const light = { x: W * (0.56 + random() * 0.3), y: H * (0.2 + random() * 0.24) };
	const strokes = PATTERNS[pattern](random, light).filter((stroke) => stroke.d);
	return { pattern, strokes, light };
}
