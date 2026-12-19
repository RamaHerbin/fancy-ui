import { test } from "node:test";
import assert from "node:assert/strict";
import {
	DEFAULT_SLUGS,
	SIZE_PRESETS,
	isSoftwareRenderer,
	parseArgs,
	parseSize,
} from "./record-clips.mjs";
import {
	CLIP_PATHS,
	DEFAULT_PATH,
	clipPathFor,
	figure8Point,
	validateClipPath,
} from "./lib/clip-paths.mjs";
import { checkClipFrames, frameDifference, selfTest, syntheticFrames } from "./lib/clip-guard.mjs";
import { frameChunks, muxAnimatedWebp } from "./lib/webp-anim.mjs";

// --- argument parsing ---------------------------------------------------------

test("parseArgs defaults: the first set, 6 s, 1280x720, dark, scale by renderer", () => {
	const args = parseArgs([]);
	assert.deepEqual(args.only, DEFAULT_SLUGS);
	assert.equal(args.seconds, 6);
	assert.deepEqual(args.size, { width: 1280, height: 720 });
	assert.equal(args.theme, "dark");
	assert.equal(args.scale, null);
	assert.equal(args.gl, "auto");
	assert.equal(args.out, ".clips");
	assert.equal(args.selfTest, false);
});

test("parseArgs reads every flag", () => {
	const args = parseArgs([
		"--base",
		"http://localhost:5751/",
		"--only",
		"compare, tick-nav",
		"--seconds",
		"4.5",
		"--size",
		"portrait",
		"--theme",
		"light",
		"--scale",
		"1",
		"--gl",
		"software",
		"--out",
		"tmp/clips",
		"--self-test",
	]);
	assert.equal(args.base, "http://localhost:5751");
	assert.deepEqual(args.only, ["compare", "tick-nav"]);
	assert.equal(args.seconds, 4.5);
	assert.deepEqual(args.size, SIZE_PRESETS.portrait);
	assert.equal(args.theme, "light");
	assert.equal(args.scale, 1);
	assert.equal(args.gl, "software");
	assert.equal(args.out, "tmp/clips");
	assert.equal(args.selfTest, true);
});

test("parseArgs rejects bad values and unknown flags", () => {
	assert.throws(() => parseArgs(["--seconds", "0"]), /--seconds/);
	assert.throws(() => parseArgs(["--seconds", "abc"]), /--seconds/);
	assert.throws(() => parseArgs(["--theme", "sepia"]), /--theme/);
	assert.throws(() => parseArgs(["--scale", "5"]), /--scale/);
	assert.throws(() => parseArgs(["--gl", "metal"]), /--gl/);
	assert.throws(() => parseArgs(["--only", ","]), /--only/);
	assert.throws(() => parseArgs(["--only"]), /needs a value/);
	assert.throws(() => parseArgs(["--only", "--seconds"]), /needs a value/);
	assert.throws(() => parseArgs(["--fps", "30"]), /unknown flag/);
});

test("parseSize takes presets and even WxH", () => {
	assert.deepEqual(parseSize("square"), { width: 1080, height: 1080 });
	assert.deepEqual(parseSize("landscape"), { width: 1280, height: 720 });
	assert.deepEqual(parseSize("640x360"), { width: 640, height: 360 });
	assert.throws(() => parseSize("641x360"), /even/);
	assert.throws(() => parseSize("big"), /--size/);
});

test("isSoftwareRenderer spots software GL", () => {
	assert.equal(isSoftwareRenderer("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))"), true);
	assert.equal(isSoftwareRenderer("llvmpipe (LLVM 15.0.7, 256 bits)"), true);
	assert.equal(isSoftwareRenderer("ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)"), false);
});

// --- pointer paths ------------------------------------------------------------

test("every declared pointer path is valid", () => {
	for (const [slug, path] of Object.entries(CLIP_PATHS)) {
		assert.deepEqual(validateClipPath(path), [], slug);
	}
	assert.deepEqual(validateClipPath(DEFAULT_PATH), []);
});

test("the first set all have a scripted path", () => {
	for (const slug of DEFAULT_SLUGS) assert.equal(clipPathFor(slug).custom, true, slug);
});

test("a slug without a path falls back to the figure-eight", () => {
	const path = clipPathFor("no-such-slug");
	assert.equal(path.custom, false);
	assert.equal(path.loop, true);
	assert.deepEqual(path.steps, DEFAULT_PATH.steps);
});

test("validateClipPath catches broken paths", () => {
	const problems = (steps, extra = {}) => validateClipPath({ steps, ...extra });
	assert.match(problems([{ move: [0.5], ms: 100 }]).join(), /point/);
	assert.match(problems([{ move: [2, 0.5], ms: 100 }]).join(), /point in range/);
	assert.match(problems([{ move: [0.5, 0.5] }]).join(), /ms/);
	assert.match(problems([{ up: true }, { wait: 10 }]).join(), /up without a down/);
	assert.match(problems([{ down: true }, { wait: 10 }]).join(), /still pressed/);
	assert.match(problems([{ hover: [0.5, 0.5] }]).join(), /unknown action/);
	assert.match(problems([{ wait: 10, click: [0.5, 0.5] }]).join(), /exactly one action/);
	assert.match(problems([{ click: [0.5, 0.5] }]).join(), /needs some duration/);
	assert.deepEqual(problems([{ click: [0.5, 0.5] }], { loop: false }), []);
	assert.match(problems([{ wait: 10 }], { maxZoom: 0.5 }).join(), /maxZoom/);
	assert.match(problems([{ figure8: { ms: 100, rx: 3 } }]).join(), /figure8.rx/);
	assert.match(problems([]).join(), /non-empty/);
});

test("figure8Point stays inside its box and closes the loop", () => {
	for (let t = 0; t < 1; t += 0.05) {
		const [x, y] = figure8Point(t);
		assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1, `t=${t}`);
	}
	const start = figure8Point(0);
	const end = figure8Point(1);
	assert.ok(Math.abs(start[0] - end[0]) < 1e-9 && Math.abs(start[1] - end[1]) < 1e-9);
});

// --- blank / frozen guard -----------------------------------------------------

test("frameDifference is 0 for identical frames and counts changed pixels", () => {
	const [a, b] = syntheticFrames({ count: 2 });
	assert.equal(frameDifference(a, a), 0);
	assert.ok(frameDifference(a, b) > 0.01);
	assert.throws(
		() => frameDifference(a, syntheticFrames({ count: 1, width: 10 })[0]),
		/sizes differ/
	);
});

test("frameDifference ignores compression-level noise", () => {
	const [a] = syntheticFrames({ count: 1 });
	const noisy = { ...a, data: a.data.map((v, i) => (i % 4 === 3 ? v : Math.min(255, v + 8))) };
	assert.equal(frameDifference(a, noisy), 0);
});

test("checkClipFrames passes motion", () => {
	const verdict = checkClipFrames(syntheticFrames({ count: 10 }));
	assert.equal(verdict.ok, true, verdict.reasons.join());
	assert.equal(verdict.moving, 9);
});

test("checkClipFrames fails a frozen clip", () => {
	const verdict = checkClipFrames(syntheticFrames({ count: 10, shift: 0 }));
	assert.equal(verdict.ok, false);
	assert.match(verdict.reasons.join(), /frozen/);
});

test("checkClipFrames fails a blank clip", () => {
	const verdict = checkClipFrames(syntheticFrames({ count: 10, flat: true }));
	assert.equal(verdict.ok, false);
	assert.match(verdict.reasons.join(), /near-uniform/);
});

test("checkClipFrames fails a clip that moves once, then holds", () => {
	const moving = syntheticFrames({ count: 3 });
	const held = Array.from({ length: 9 }, () => moving[2]);
	const verdict = checkClipFrames([...moving, ...held]);
	assert.equal(verdict.ok, false);
	assert.match(verdict.reasons.join(), /mostly frozen/);
});

test("checkClipFrames needs a few samples", () => {
	assert.equal(checkClipFrames(syntheticFrames({ count: 2 })).ok, false);
});

test("the guard's self-test passes", () => {
	assert.deepEqual(selfTest(), []);
});

// --- animated WebP container ---------------------------------------------------

/** A still WebP whose only chunk is a stand-in VP8 payload. */
function fakeStill(payload) {
	const data = Buffer.from(payload);
	const pad = data.length % 2;
	const out = Buffer.alloc(20 + data.length + pad);
	out.write("RIFF", 0, "ascii");
	out.writeUInt32LE(out.length - 8, 4);
	out.write("WEBP", 8, "ascii");
	out.write("VP8 ", 12, "ascii");
	out.writeUInt32LE(data.length, 16);
	data.copy(out, 20);
	return out;
}

test("frameChunks keeps the image chunk and rejects non-WebP", () => {
	const { data, alpha } = frameChunks(fakeStill("abc"));
	assert.equal(data.toString("ascii", 0, 4), "VP8 ");
	assert.equal(data.readUInt32LE(4), 3);
	assert.equal(alpha, false);
	assert.throws(() => frameChunks(Buffer.from("not a webp at all")), /not a WebP/);
});

test("muxAnimatedWebp writes a looping animation with one frame chunk per still", () => {
	const out = muxAnimatedWebp([fakeStill("ab"), fakeStill("cde")], {
		width: 640,
		height: 360,
		durationMs: 1000 / 12,
	});
	assert.equal(out.toString("ascii", 0, 4), "RIFF");
	assert.equal(out.readUInt32LE(4), out.length - 8);
	assert.equal(out.toString("ascii", 8, 12), "WEBP");
	assert.equal(out.toString("ascii", 12, 16), "VP8X");
	assert.equal(out[20] & 0x02, 0x02, "animation flag");
	assert.equal(out.readUIntLE(24, 3) + 1, 640);
	assert.equal(out.readUIntLE(27, 3) + 1, 360);
	assert.equal(out.toString("ascii", 30, 34), "ANIM");
	assert.equal(out.readUInt16LE(42), 0, "loops forever");
	let frames = 0;
	for (let o = 44; o < out.length; ) {
		const size = out.readUInt32LE(o + 4);
		assert.equal(out.toString("ascii", o, o + 4), "ANMF");
		assert.equal(out.readUIntLE(o + 8 + 12, 3), 83, "frame duration");
		frames++;
		o += 8 + size + (size % 2);
	}
	assert.equal(frames, 2);
});
