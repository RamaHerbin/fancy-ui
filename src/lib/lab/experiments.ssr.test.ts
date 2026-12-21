// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import type { Component } from "svelte";
import { defaultControls } from "./registry.js";
import type { ExperimentMeta, ExperimentProps } from "./types.js";

const metas = import.meta.glob<ExperimentMeta>("./experiments/*/meta.ts", {
	eager: true,
	import: "meta",
});
const components = import.meta.glob<{ default: Component<ExperimentProps> }>(
	"./experiments/*/Experiment.svelte"
);

describe("every experiment server-renders without throwing", () => {
	for (const [path, meta] of Object.entries(metas)) {
		const folder = /experiments\/([^/]+)\//.exec(path)![1];
		for (const reducedMotion of [false, true]) {
			it(`${folder} (reducedMotion: ${reducedMotion})`, async () => {
				const load = components[`./experiments/${folder}/Experiment.svelte`];
				expect(load, folder).toBeDefined();
				const { default: Experiment } = await load!();
				const { body } = render(Experiment, {
					props: { controls: defaultControls(meta!), reducedMotion, active: false },
				});
				expect(typeof body).toBe("string");
			});
		}
	}
});
