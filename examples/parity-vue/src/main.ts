/**
 * Vue parity stage: ?slug=<slug>&theme=light|dark renders
 * src/scenarios/<slug>.vue alone in the same 800×500 box as the Svelte stage
 * (src/routes/_parity/[slug]/+page.svelte), so scripts/parity/capture.mjs can
 * photograph the three frameworks side by side.
 */

import "./parity.css";
import { createApp, markRaw, type App, type Component } from "vue";
import Stage from "./Stage.vue";

const scenarios = import.meta.glob<{ default: Component }>("./scenarios/*.vue");

const params = new URLSearchParams(location.search);
// ?variant=<name> renders scenarios/<slug>--<name> instead, for an
// interaction state that needs other content (scripts/parity/states.mjs).
const variant = params.get("variant");
const slug = (params.get("slug") ?? "") + (variant ? `--${variant}` : "");
document.documentElement.classList.toggle("dark", params.get("theme") === "dark");

async function mount() {
	const load = scenarios[`./scenarios/${slug}.vue`];
	const scenario = load ? markRaw((await load()).default) : null;
	// Same random stream as the Svelte stage, whatever the imports drew.
	(globalThis as { __parityReseed?: () => void }).__parityReseed?.();
	let app: App | null = null;
	const render = () => {
		app = createApp(Stage, { scenario, slug });
		app.mount("#app");
	};
	render();
	// Lifecycle probes for behaviour scripts: tear the whole tree down and
	// build it again, as a route change would.
	(globalThis as { __parityStage?: object }).__parityStage = {
		unmount: () => {
			app?.unmount();
			app = null;
		},
		mount: () => {
			if (!app) render();
		},
	};
	await document.fonts.ready;
	// No rAF wait: capture.mjs freezes the clock (rAF included) until this flag
	// is up, as the Svelte stage's t = 0 is also taken before any frame.
	document.documentElement.dataset.parityReady = "1";
}

mount();
