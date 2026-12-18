#!/usr/bin/env node
/**
 * Component clips -- .clips/<slug>.webm (+ .mp4 and an animated .webp when
 * ffmpeg is on PATH), a few seconds of a component in motion.
 *
 * Each clip is a recording of the component's doc preview mounted alone on
 * the dev-only stage /_capture/<slug>?stage=component, which fills the
 * viewport (the query asks for the registry component even when an
 * Inspiration entry shares the slug). That route
 * 404s outside `vite dev`, so point the script at a dev server:
 *
 *   pnpm dev --port 5173
 *   pnpm record:clips [--base http://localhost:5173] [--only slug-a,slug-b]
 *                     [--seconds 6] [--size landscape|square|portrait|WxH]
 *                     [--theme dark|light] [--scale 1|2] [--gl auto|gpu|software]
 *                     [--out .clips]
 *   pnpm record:clips --self-test       # the blank/frozen guard only
 *
 * The clock runs live: nothing here stops `performance.now` (the still
 * captures do, through a press hint's `freezeAt`), and the context keeps
 * the motion preference on. Components that only move under the pointer
 * play the scripted path from scripts/lib/clip-paths.mjs, or a slow
 * figure-eight when the slug has none.
 *
 * Every clip is checked: frames sampled from it must not be near-uniform
 * and consecutive samples must differ, or the slug fails and the script
 * exits non-zero. Clips are build outputs and stay out of git.
 */

import { chromium } from "@playwright/test";
import { spawnSync } from "node:child_process";
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkClipFrames, selfTest } from "./lib/clip-guard.mjs";
import { clipPathFor, figure8Point, validateClipPath } from "./lib/clip-paths.mjs";
import { newCaptureContext } from "./lib/stage-capture.mjs";
import { muxAnimatedWebp } from "./lib/webp-anim.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, "..");

/** The first set, recorded when --only is not given. */
export const DEFAULT_SLUGS = [
	"sun-switch",
	"pixel-scene",
	"tick-nav",
	"datamosh-transition",
	"compare",
	"magnetic-field",
];

/** Viewport presets, in CSS px (recorded at `--scale`). */
export const SIZE_PRESETS = {
	landscape: { width: 1280, height: 720 },
	square: { width: 1080, height: 1080 },
	portrait: { width: 720, height: 1280 },
};

/** Animated WebP for a README: this wide, this many frames a second. */
const WEBP_WIDTH = 640;
const WEBP_FPS = 12;
const WEBP_QUALITY = 0.72;
/** Frames the guard samples per clip, at this width. */
const GUARD_SAMPLES = 12;
const GUARD_WIDTH = 320;

const GPU_ARGS = ["--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-webgpu"];
const LAUNCH_ARGS = {
	// The machine's GPU; main() relaunches with software GL when the
	// headless browser cannot reach one.
	auto: GPU_ARGS,
	gpu: GPU_ARGS,
	// Software GL only, as in the thumbnail and poster scripts.
	software: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist"],
};

/** A WebGL renderer string that means software rendering. */
export const isSoftwareRenderer = (renderer) => /swiftshader|llvmpipe|software/i.test(renderer);

const USAGE = `usage: record-clips [--base URL] [--only a,b] [--seconds N] [--size landscape|square|portrait|WxH]
                    [--theme dark|light] [--scale 1|2] [--gl auto|gpu|software] [--out DIR] [--self-test]`;

/**
 * @param {string} value
 * @returns {{ width: number, height: number }}
 */
export function parseSize(value) {
	if (SIZE_PRESETS[value]) return { ...SIZE_PRESETS[value] };
	const m = /^(\d{2,5})x(\d{2,5})$/.exec(value ?? "");
	if (!m) throw new Error(`--size: expected landscape, square, portrait or WxH, got "${value}"`);
	const size = { width: Number(m[1]), height: Number(m[2]) };
	if (size.width % 2 || size.height % 2)
		throw new Error(`--size: ${value} must be even in both directions`);
	return size;
}

/**
 * @param {string[]} argv
 */
export function parseArgs(argv) {
	const args = {
		base: "http://localhost:5173",
		only: [...DEFAULT_SLUGS],
		seconds: 6,
		size: { ...SIZE_PRESETS.landscape },
		theme: "dark",
		// null: 2 when the GPU renders, 1 on software GL (see main)
		scale: null,
		gl: "auto",
		out: ".clips",
		selfTest: false,
	};
	for (let i = 0; i < argv.length; i++) {
		const flag = argv[i];
		if (flag === "--self-test") {
			args.selfTest = true;
			continue;
		}
		const value = argv[i + 1];
		if (value === undefined || value.startsWith("--"))
			throw new Error(`${flag} needs a value\n${USAGE}`);
		i++;
		if (flag === "--base") args.base = value.replace(/\/$/, "");
		else if (flag === "--only") {
			args.only = value
				.split(",")
				.map((s) => s.trim())
				.filter(Boolean);
			if (args.only.length === 0) throw new Error("--only: no slug given");
		} else if (flag === "--seconds") {
			args.seconds = Number(value);
			if (!(args.seconds > 0 && args.seconds <= 60))
				throw new Error(`--seconds: expected 0-60, got "${value}"`);
		} else if (flag === "--size") args.size = parseSize(value);
		else if (flag === "--theme") {
			if (value !== "dark" && value !== "light")
				throw new Error(`--theme: expected dark or light, got "${value}"`);
			args.theme = value;
		} else if (flag === "--scale") {
			args.scale = Number(value);
			if (!(args.scale >= 1 && args.scale <= 3))
				throw new Error(`--scale: expected 1-3, got "${value}"`);
		} else if (flag === "--gl") {
			if (!LAUNCH_ARGS[value])
				throw new Error(`--gl: expected auto, gpu or software, got "${value}"`);
			args.gl = value;
		} else if (flag === "--out") args.out = value;
		else throw new Error(`unknown flag ${flag}\n${USAGE}`);
	}
	return args;
}

function hasFfmpeg() {
	const r = spawnSync("ffmpeg", ["-hide_banner", "-version"], { stdio: "ignore" });
	return r.status === 0;
}

function ffmpeg(args, { capture = false } = {}) {
	const r = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], {
		maxBuffer: 1 << 30,
		stdio: capture ? ["ignore", "pipe", "pipe"] : ["ignore", "ignore", "pipe"],
	});
	if (r.status !== 0)
		throw new Error(`ffmpeg failed: ${r.stderr?.toString().trim().split("\n").pop()}`);
	return r.stdout;
}

function probeDuration(file) {
	const r = spawnSync(
		"ffprobe",
		["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file],
		{ encoding: "utf8" }
	);
	const d = Number(r.stdout?.trim());
	return Number.isFinite(d) ? d : null;
}

/** What the page can draw with: the WebGL renderer, WebGPU, an HDR display. */
async function probeRenderer(page) {
	return page.evaluate(async () => {
		const gl = document.createElement("canvas").getContext("webgl");
		const info = gl?.getExtension("WEBGL_debug_renderer_info");
		const renderer = gl
			? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
			: "none";
		const gpu = /** @type {any} */ (navigator).gpu;
		let webgpu = false;
		try {
			webgpu = Boolean(gpu && (await gpu.requestAdapter()));
		} catch {
			/* no adapter */
		}
		return { renderer, webgpu, hdr: matchMedia("(dynamic-range: high)").matches };
	});
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Play a slug's pointer path on the stage until `deadline` (Date.now ms).
 */
async function playPath(page, stage, path, deadline) {
	const pointer = { x: 0, y: 0 };
	let held = false;
	const boxOf = async (on) => {
		const target = on ? stage.locator(on).first() : stage;
		const box = await target.boundingBox();
		if (!box) throw new Error(`pointer path: nothing visible matches "${on ?? "the stage"}"`);
		return box;
	};
	const toPx = (box, [fx, fy]) => ({ x: box.x + box.width * fx, y: box.y + box.height * fy });
	const glide = async (pointAt, ms) => {
		const start = Date.now();
		for (;;) {
			const t = ms > 0 ? Math.min(1, (Date.now() - start) / ms) : 1;
			const p = pointAt(t);
			await page.mouse.move(p.x, p.y);
			pointer.x = p.x;
			pointer.y = p.y;
			if (t >= 1 || Date.now() >= deadline) return;
			await sleep(16);
		}
	};
	do {
		for (const step of path.steps) {
			if (Date.now() >= deadline) break;
			if ("move" in step) {
				const box = await boxOf(step.on);
				const from = { ...pointer };
				const to = toPx(box, step.move);
				// Ease in and out, like a hand.
				await glide((t) => {
					const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
					return { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
				}, step.ms);
			} else if ("click" in step) {
				const p = toPx(await boxOf(step.on), step.click);
				await page.mouse.move(p.x, p.y);
				Object.assign(pointer, p);
				await page.mouse.down();
				await sleep(60);
				await page.mouse.up();
			} else if ("down" in step) {
				await page.mouse.down();
				held = true;
			} else if ("up" in step) {
				await page.mouse.up();
				held = false;
			} else if ("wait" in step) {
				await sleep(Math.min(step.wait, Math.max(0, deadline - Date.now())));
			} else if ("figure8" in step) {
				const box = await boxOf(step.on);
				await glide((t) => toPx(box, figure8Point(t, step.figure8)), step.figure8.ms);
			}
		}
	} while (path.loop && Date.now() < deadline);
	if (held) await page.mouse.up();
	const rest = deadline - Date.now();
	if (rest > 0) await sleep(rest);
}

/**
 * Wait for the demo to mount, then zoom it to fill the stage: the docs
 * previews are sized for a column, so a lone control would otherwise be a
 * speck in a 1280x720 clip. CSS zoom re-lays the demo out larger (text and
 * SVG stay sharp; a canvas sized from its CSS box gets a little soft), and
 * pointer boxes are read after it, so paths land where they should.
 */
async function fitStage(page, maxZoom) {
	const wrapper = page.locator("[data-clip-stage] > div").first();
	await page.waitForFunction(
		() => {
			const el = document.querySelector("[data-clip-stage] > div");
			return el && el.getBoundingClientRect().height > 8;
		},
		null,
		{ timeout: 60_000 }
	);
	await page.waitForTimeout(400);
	if (maxZoom <= 1) return 1;
	return wrapper.evaluate((el, cap) => {
		const stage = /** @type {HTMLElement} */ (el.parentElement);
		const pad = 48;
		const frame = stage.getBoundingClientRect();
		// The wrapper is column-wide; what counts is the content inside it.
		const box = el.getBoundingClientRect();
		let w = 0;
		let h = box.height;
		for (const child of el.querySelectorAll("*")) {
			const r = child.getBoundingClientRect();
			if (r.width && r.height)
				w = Math.max(w, Math.abs(r.left + r.width / 2 - (box.left + box.width / 2)) * 2);
		}
		w = Math.max(w, 1);
		const zoom = Math.max(
			1,
			Math.min(cap, (frame.width - pad * 2) / w, (frame.height - pad * 2) / h)
		);
		el.style.zoom = String(Math.round(zoom * 100) / 100);
		return zoom;
	}, maxZoom);
}

/**
 * The capture stage for a registry component. `stage=component` makes the
 * route pick the component even when an Inspiration entry has the same slug
 * (its default shape there is the Inspiration card).
 */
function captureUrl(base, slug) {
	return `${base}/_capture/${slug}?stage=component`;
}

/**
 * Record one slug. Returns the raw recording and the offset, in seconds, at
 * which the stage had painted and the clip starts.
 */
async function record(browser, args, slug, tmp) {
	const url = captureUrl(args.base, slug);
	const contextOptions = {
		theme: args.theme,
		scale: args.scale,
		viewport: args.size,
		localStorage: { "fancy-ui-theme": args.theme, "fancy-ui-motion": "auto" },
	};

	// A first visit compiles the demo's modules on the dev server, so the
	// recorded visit paints quickly and the blank lead-in stays short.
	const warm = await newCaptureContext(browser, contextOptions);
	const warmPage = await warm.newPage();
	const res = await warmPage.goto(url, { waitUntil: "load", timeout: 120_000 });
	if (!res?.ok()) {
		await warm.close();
		throw new Error(
			`${url} answered ${res?.status()} (is it a registry slug, and is this a dev server?)`
		);
	}
	await warmPage.locator("[data-clip-stage]").waitFor({ state: "visible", timeout: 60_000 });
	await warmPage.waitForTimeout(800);
	const renderer = await probeRenderer(warmPage);
	await warm.close();

	const path = clipPathFor(slug);
	const problems = validateClipPath(path);
	if (problems.length) throw new Error(`pointer path: ${problems.join("; ")}`);

	const recording = await newCaptureContext(browser, {
		...contextOptions,
		recordVideo: {
			dir: tmp,
			size: { width: args.size.width * args.scale, height: args.size.height * args.scale },
		},
	});
	const page = await recording.newPage();
	const t0 = Date.now();
	await page.mouse.move(0, 0);
	await page.goto(url, { waitUntil: "load", timeout: 60_000 });
	const stage = page.locator("[data-clip-stage]");
	await stage.waitFor({ state: "visible", timeout: 60_000 });
	await fitStage(page, path.maxZoom);
	// Two frames after the fit, the demo has painted at its final size; then
	// the slug's own settle time (entrances, images, shader compiles).
	await page.evaluate(
		() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
	);
	await page.waitForTimeout(path.delay);
	const startAt = (Date.now() - t0) / 1000;

	await playPath(page, stage, path, Date.now() + args.seconds * 1000);
	// A short tail so the trimmed clip never runs past the last real frame.
	await page.waitForTimeout(400);
	const video = page.video();
	await page.close();
	await recording.close();
	const raw = await video.path();
	return { raw, startAt, renderer, customPath: path.custom };
}

/** Frames sampled evenly across a clip, as small RGBA buffers. */
function sampleFrames(file, seconds) {
	const probe = spawnSync(
		"ffprobe",
		[
			"-v",
			"error",
			"-select_streams",
			"v:0",
			"-show_entries",
			"stream=width,height",
			"-of",
			"csv=p=0",
			file,
		],
		{ encoding: "utf8" }
	);
	const [w, h] = probe.stdout.trim().split(",").map(Number);
	const width = GUARD_WIDTH;
	const outH = Math.round(((h / w) * width) / 2) * 2;
	const buf = ffmpeg(
		[
			"-i",
			file,
			"-vf",
			`fps=${GUARD_SAMPLES}/${seconds},scale=${width}:${outH}`,
			"-frames:v",
			String(GUARD_SAMPLES),
			"-f",
			"rawvideo",
			"-pix_fmt",
			"rgba",
			"-",
		],
		{ capture: true }
	);
	const frameBytes = width * outH * 4;
	const frames = [];
	for (let o = 0; o + frameBytes <= buf.length; o += frameBytes) {
		frames.push({ data: buf.subarray(o, o + frameBytes), width, height: outH });
	}
	return frames;
}

/** Encode PNG frames to still WebP in Chromium, then mux the animation. */
async function buildWebp(encoderPage, pngDir, { width, height, fps }) {
	const files = readdirSync(pngDir)
		.filter((f) => f.endsWith(".png"))
		.sort();
	const stills = [];
	for (const f of files) {
		const b64 = await encoderPage.evaluate(
			async ({ b64, q }) => {
				const img = new Image();
				img.src = `data:image/png;base64,${b64}`;
				await img.decode();
				const canvas = document.createElement("canvas");
				canvas.width = img.naturalWidth;
				canvas.height = img.naturalHeight;
				canvas.getContext("2d").drawImage(img, 0, 0);
				const out = canvas.toDataURL("image/webp", q);
				return out.slice(out.indexOf(",") + 1);
			},
			{ b64: readFileSync(join(pngDir, f)).toString("base64"), q: WEBP_QUALITY }
		);
		stills.push(Buffer.from(b64, "base64"));
	}
	return muxAnimatedWebp(stills, { width, height, durationMs: 1000 / fps, loop: 0 });
}

function formatBytes(n) {
	return n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(2)} MB` : `${(n / 1024).toFixed(0)} KB`;
}

async function main() {
	const args = parseArgs(process.argv.slice(2));
	if (args.selfTest) {
		const failures = selfTest();
		if (failures.length) {
			console.error(`record-clips self-test failed:\n  ${failures.join("\n  ")}`);
			process.exit(1);
		}
		console.log("record-clips self-test: the guard passes motion and fails blank and frozen clips");
		return;
	}

	const outDir = resolve(repoRoot, args.out);
	mkdirSync(outDir, { recursive: true });
	const withFfmpeg = hasFfmpeg();
	if (!withFfmpeg) {
		console.warn(
			"record-clips: ffmpeg is not on PATH. Writing the raw .webm only: untrimmed (it starts\n" +
				"  before the page has painted), no .mp4, no animated .webp, and the frame guard runs on\n" +
				"  live screenshots instead of the clip. Install ffmpeg for the full set."
		);
	}

	try {
		const res = await fetch(captureUrl(args.base, args.only[0]));
		if (res.status === 404) {
			throw new Error(
				`${captureUrl(args.base, args.only[0])} is a 404: the capture stage only exists on a dev server (vite dev), and the slug must be a shipped registry component`
			);
		}
	} catch (err) {
		if (err.message.includes("capture stage")) throw err;
		throw new Error(`dev server not reachable at ${args.base} (${err.message})`);
	}

	// The recorder takes its frames at the screen's scale, not the page's
	// device scale factor, so a 2x clip needs the screen forced to 2x too.
	// Rasterising 2x frames in software drops a clip to a few frames a
	// second, so without --scale the scale follows the renderer: 2 on a GPU,
	// 1 on software GL.
	const launch = (gl, scale) =>
		chromium.launch({ args: [...LAUNCH_ARGS[gl], `--force-device-scale-factor=${scale}`] });
	let browser = await launch(args.gl, args.scale ?? 2);
	const probePage = await browser.newPage();
	const launched = await probeRenderer(probePage);
	await probePage.close();
	const software = launched.renderer === "none" || isSoftwareRenderer(launched.renderer);
	if (software && (args.gl === "auto" || args.scale === null)) {
		// No GPU reachable: fall back to software GL (auto) and to 1x (default scale).
		const gl = args.gl === "auto" ? "software" : args.gl;
		args.scale ??= 1;
		console.warn(
			`record-clips: no GPU reachable, recording with ${gl === "software" ? "software GL" : "this renderer"} at ${args.scale}x` +
				(args.scale === 1 ? " to keep the frame rate (pass --scale 2 to force it)" : "")
		);
		await browser.close();
		browser = await launch(gl, args.scale);
	}
	args.scale ??= 2;
	const tmp = mkdtempSync(join(tmpdir(), "record-clips-"));
	const failures = [];
	const results = [];
	try {
		const encoderContext = await browser.newContext();
		const encoder = await encoderContext.newPage();
		for (const slug of args.only) {
			process.stdout.write(
				`  ${slug}: recording ${args.seconds}s at ${args.size.width}x${args.size.height}@${args.scale}x… `
			);
			try {
				const { raw, startAt, renderer, customPath } = await record(browser, args, slug, tmp);
				const webm = join(outDir, `${slug}.webm`);
				const files = [];
				let frames;
				if (withFfmpeg) {
					// Trim the lead-in (blank page, first paint) and re-encode at a
					// quality that holds fine lines and gradients.
					const trim = ["-ss", startAt.toFixed(3), "-t", String(args.seconds), "-i", raw];
					ffmpeg([
						...trim,
						"-an",
						"-c:v",
						"libvpx-vp9",
						"-b:v",
						"0",
						"-crf",
						"28",
						"-row-mt",
						"1",
						"-deadline",
						"good",
						"-cpu-used",
						"4",
						webm,
					]);
					files.push(webm);
					const mp4 = join(outDir, `${slug}.mp4`);
					ffmpeg([
						...trim,
						"-an",
						"-c:v",
						"libx264",
						"-preset",
						"slow",
						"-crf",
						"18",
						"-pix_fmt",
						"yuv420p",
						"-vf",
						"scale=trunc(iw/2)*2:trunc(ih/2)*2",
						"-movflags",
						"+faststart",
						mp4,
					]);
					files.push(mp4);
					// README-sized animation.
					const pngDir = mkdtempSync(join(tmp, `${slug}-webp-`));
					const webpH = Math.round(((args.size.height / args.size.width) * WEBP_WIDTH) / 2) * 2;
					ffmpeg([
						"-i",
						webm,
						"-vf",
						`fps=${WEBP_FPS},scale=${WEBP_WIDTH}:${webpH}:flags=lanczos`,
						join(pngDir, "f%04d.png"),
					]);
					const anim = await buildWebp(encoder, pngDir, {
						width: WEBP_WIDTH,
						height: webpH,
						fps: WEBP_FPS,
					});
					const webp = join(outDir, `${slug}.webp`);
					writeFileSync(webp, anim);
					files.push(webp);
					frames = sampleFrames(webm, args.seconds);
				} else {
					writeFileSync(webm, readFileSync(raw));
					files.push(webm);
					frames = await sampleLive(browser, args, slug);
				}
				const verdict = checkClipFrames(frames);
				if (!verdict.ok) {
					// Never leave a blank or frozen clip behind looking like a good one.
					for (const f of files) rmSync(f, { force: true });
					failures.push(`${slug}: ${verdict.reasons.join("; ")}`);
					process.stdout.write(`FAILED (${verdict.reasons.join("; ")})\n`);
					continue;
				}
				const duration = withFfmpeg ? probeDuration(webm) : null;
				results.push({
					slug,
					files,
					duration,
					renderer,
					customPath,
					moving: `${verdict.moving}/${verdict.diffs.length}`,
				});
				process.stdout.write("ok\n");
			} catch (err) {
				failures.push(`${slug}: ${err.message.split("\n")[0]}`);
				process.stdout.write(`FAILED (${err.message.split("\n")[0]})\n`);
			}
		}
		await encoderContext.close();
	} finally {
		await browser.close();
		rmSync(tmp, { recursive: true, force: true });
	}

	for (const r of results) {
		const gl = r.renderer.renderer === "none" ? "no WebGL" : `WebGL: ${r.renderer.renderer}`;
		const extra = `${gl}; WebGPU ${r.renderer.webgpu ? "yes" : "no"}; HDR display ${r.renderer.hdr ? "yes" : "no"}`;
		console.log(
			`\n${r.slug}  (${r.customPath ? "scripted path" : "figure-eight"}, moving pairs ${r.moving}${r.duration ? `, ${r.duration.toFixed(2)} s` : ""})`
		);
		console.log(`  ${extra}`);
		for (const f of r.files) console.log(`  ${f}  ${formatBytes(statSync(f).size)}`);
	}
	if (failures.length) {
		console.error(`\n${failures.length} clip(s) failed:\n  ${failures.join("\n  ")}`);
		process.exitCode = 1;
	}
}

/**
 * Without ffmpeg the clip cannot be decoded here, so the guard samples the
 * live stage instead: the same path, screenshots at even intervals, decoded
 * by Chromium's canvas.
 */
async function sampleLive(browser, args, slug) {
	const context = await newCaptureContext(browser, {
		theme: args.theme,
		scale: 1,
		viewport: args.size,
		localStorage: { "fancy-ui-theme": args.theme, "fancy-ui-motion": "auto" },
	});
	const page = await context.newPage();
	await page.goto(captureUrl(args.base, slug), { waitUntil: "load", timeout: 60_000 });
	const stage = page.locator("[data-clip-stage]");
	await stage.waitFor({ state: "visible", timeout: 60_000 });
	const path = clipPathFor(slug);
	await fitStage(page, path.maxZoom);
	await page.waitForTimeout(path.delay);
	const deadline = Date.now() + args.seconds * 1000;
	const shots = [];
	const playing = playPath(page, stage, path, deadline);
	for (let i = 0; i < GUARD_SAMPLES; i++) {
		shots.push(await page.screenshot({ type: "png" }));
		await sleep((args.seconds * 1000) / GUARD_SAMPLES);
	}
	await playing;
	const frames = [];
	for (const png of shots) {
		const { w, h, px } = await page.evaluate(
			async ({ b64, width }) => {
				const img = new Image();
				img.src = `data:image/png;base64,${b64}`;
				await img.decode();
				const h = Math.round((img.naturalHeight / img.naturalWidth) * width);
				const canvas = document.createElement("canvas");
				canvas.width = width;
				canvas.height = h;
				const ctx = canvas.getContext("2d", { willReadFrequently: true });
				ctx.drawImage(img, 0, 0, width, h);
				return { w: width, h, px: Array.from(ctx.getImageData(0, 0, width, h).data) };
			},
			{ b64: png.toString("base64"), width: GUARD_WIDTH }
		);
		frames.push({ data: Uint8Array.from(px), width: w, height: h });
	}
	await context.close();
	return frames;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	main().catch((err) => {
		console.error(`record-clips: ${err.message}`);
		process.exit(1);
	});
}
