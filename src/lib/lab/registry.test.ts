import { describe, expect, it } from "vitest";
import {
	buildRegistry,
	controlsFromQuery,
	defaultControls,
	lab,
	parseControl,
	validateMeta,
} from "./registry.js";
import type { ExperimentMeta } from "./types.js";

const meta = (slug: string, over: Partial<ExperimentMeta> = {}): ExperimentMeta => ({
	slug,
	name: slug.replace(/^_/, "").toUpperCase(),
	styleFamily: "family",
	technique: "CSS",
	summary: "s",
	background: "dark",
	...over,
});
const stub = () => Promise.resolve({ default: (() => {}) as never });
const at = (slug: string, file: "meta.ts" | "Experiment.svelte") =>
	`/src/lib/lab/experiments/${slug}/${file}`;

describe("lab registry (real folders)", () => {
	it("discovers both samples with no contract problem", () => {
		expect(lab.problems).toEqual([]);
		const slugs = lab.entries.map((e) => e.meta.slug);
		expect(slugs).toContain("_sample-css");
		expect(slugs).toContain("_sample-canvas");
		expect(lab.get("_sample-css")?.sample).toBe(true);
	});

	it("lazy-loads an experiment component by slug", async () => {
		const component = await lab.load("_sample-css");
		expect(typeof component).toBe("function");
		expect(lab.load("nope")).toBeUndefined();
	});
});

describe("buildRegistry", () => {
	it("lists real experiments by family then name, samples last", () => {
		const reg = buildRegistry(
			{
				[at("_s", "meta.ts")]: meta("_s", { styleFamily: "a" }),
				[at("zed", "meta.ts")]: meta("zed", { styleFamily: "b", name: "Alpha" }),
				[at("yak", "meta.ts")]: meta("yak", { styleFamily: "b", name: "Beta" }),
				[at("xen", "meta.ts")]: meta("xen", { styleFamily: "a" }),
			},
			{
				[at("_s", "Experiment.svelte")]: stub,
				[at("zed", "Experiment.svelte")]: stub,
				[at("yak", "Experiment.svelte")]: stub,
				[at("xen", "Experiment.svelte")]: stub,
			}
		);
		expect(reg.entries.map((e) => e.meta.slug)).toEqual(["xen", "zed", "yak", "_s"]);
		expect(reg.families()).toEqual(["a", "b"]);
		expect(reg.neighbours("xen")).toMatchObject({
			prev: { meta: { slug: "_s" } },
			next: { meta: { slug: "zed" } },
		});
	});

	it("drops and reports a folder missing either file or with a mismatched slug", () => {
		const reg = buildRegistry(
			{
				[at("ok", "meta.ts")]: meta("ok"),
				[at("lonely", "meta.ts")]: meta("lonely"),
				[at("wrong", "meta.ts")]: meta("other"),
			},
			{
				[at("ok", "Experiment.svelte")]: stub,
				[at("wrong", "Experiment.svelte")]: stub,
				[at("orphan", "Experiment.svelte")]: stub,
			}
		);
		expect(reg.entries.map((e) => e.meta.slug)).toEqual(["ok"]);
		expect(reg.problems).toEqual(
			expect.arrayContaining([
				"lonely: Experiment.svelte is missing",
				expect.stringContaining("wrong: meta.slug"),
				"orphan: meta.ts is missing",
			])
		);
	});
});

describe("validateMeta", () => {
	it("rejects bad controls", () => {
		const problems = validateMeta(
			"x",
			meta("x", {
				controls: [
					{ type: "number", key: "n", label: "n", min: 0, max: 1, default: 2 },
					{ type: "select", key: "s", label: "s", options: ["a"], default: "b" },
					{ type: "color", key: "c", label: "c", default: "red" },
					{ type: "boolean", key: "bare", label: "b", default: false },
					{ type: "boolean", key: "n", label: "dup", default: false },
				],
			})
		);
		expect(problems).toHaveLength(5);
	});
});

describe("controls", () => {
	const m = meta("x", {
		controls: [
			{ type: "number", key: "n", label: "n", min: 0, max: 10, default: 5 },
			{ type: "boolean", key: "b", label: "b", default: false },
			{ type: "select", key: "s", label: "s", options: ["a", "b"], default: "a" },
			{ type: "color", key: "c", label: "c", default: "#000000" },
		],
	});

	it("fills defaults and reads typed, clamped values from the query", () => {
		expect(defaultControls(m)).toEqual({ n: 5, b: false, s: "a", c: "#000000" });
		const q = new URLSearchParams("n=99&b=1&s=zzz&c=FFaa00");
		expect(controlsFromQuery(m, q)).toEqual({ n: 10, b: true, s: "a", c: "#ffaa00" });
	});

	it("ignores unusable raw values", () => {
		expect(parseControl(m.controls![0], "")).toBeUndefined();
		expect(parseControl(m.controls![1], "yes")).toBeUndefined();
	});
});

describe("samples outside dev", () => {
	const metas = {
		[at("_s", "meta.ts")]: meta("_s"),
		[at("real", "meta.ts")]: meta("real"),
	};
	const loaders = {
		[at("_s", "Experiment.svelte")]: stub,
		[at("real", "Experiment.svelte")]: stub,
	};

	it("leaves the samples out of a production listing", () => {
		const reg = buildRegistry(metas, loaders, { includeSamples: false });
		expect(reg.entries.map((e) => e.meta.slug)).toEqual(["real"]);
		expect(reg.get("_s")).toBeUndefined();
		expect(reg.load("_s")).toBeUndefined();
		expect(reg.neighbours("real")).toMatchObject({
			prev: { meta: { slug: "real" } },
			next: { meta: { slug: "real" } },
		});
	});

	it("keeps them in dev, listed last", () => {
		const reg = buildRegistry(metas, loaders, { includeSamples: true });
		expect(reg.entries.map((e) => e.meta.slug)).toEqual(["real", "_s"]);
	});
});

describe("credits and tint", () => {
	it("accepts https credits and a #rrggbb tint", () => {
		expect(
			validateMeta(
				"x",
				meta("x", {
					tint: "#22d3ee",
					credits: [{ title: "A piece", author: "Someone", url: "https://example.com/a" }],
				})
			)
		).toEqual([]);
	});

	it("rejects a non-https url, an empty title or author, and a bad tint", () => {
		const problems = validateMeta(
			"x",
			meta("x", {
				tint: "teal",
				credits: [
					{ title: "Plain", url: "http://example.com" },
					{ title: " ", url: "https://example.com" },
					{ title: "Nobody", author: "", url: "https://example.com" },
					{ title: "Relative", url: "/feed/1" },
				],
			})
		);
		expect(problems).toHaveLength(5);
	});
});

describe("every real experiment folder", () => {
	const metas = import.meta.glob<ExperimentMeta>("./experiments/*/meta.ts", {
		eager: true,
		import: "meta",
	});
	const folders = Object.keys(metas).map((path) => /experiments\/([^/]+)\//.exec(path)![1]);

	it("has a meta whose slug equals its folder", () => {
		expect(folders.length).toBeGreaterThanOrEqual(12);
		for (const [path, m] of Object.entries(metas)) {
			expect(m?.slug, path).toBe(/experiments\/([^/]+)\//.exec(path)![1]);
		}
	});

	it("credits, where given, carry a title and an https link; tints are #rrggbb", () => {
		for (const folder of folders) {
			const m = metas[`./experiments/${folder}/meta.ts`]!;
			if (m.tint !== undefined) expect(m.tint, folder).toMatch(/^#[0-9a-f]{6}$/i);
			for (const credit of m.credits ?? []) {
				expect(credit.title.trim(), folder).not.toBe("");
				expect(new URL(credit.url).protocol, folder).toBe("https:");
				if (credit.author !== undefined) expect(credit.author.trim(), folder).not.toBe("");
			}
		}
	});

	it("every non-sample experiment credits its inspiration", () => {
		for (const folder of folders.filter((f) => !f.startsWith("_"))) {
			expect(
				metas[`./experiments/${folder}/meta.ts`]!.credits?.length ?? 0,
				folder
			).toBeGreaterThan(0);
		}
	});
});
