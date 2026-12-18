#!/usr/bin/env node
/**
 * Proves the floor of the `svelte` peer range from a scratch consumer.
 *
 * fancy-ui-svelte ships `.svelte` source: every consumer compiles it with
 * THEIR Svelte, at the version their lockfile picked, together with whatever
 * `esrap` (the compiler's code printer) that install resolved. The workspace
 * never does this: it compiles with the version and printer its own lockfile
 * pins. So a component can be fine here and emit broken code for a consumer
 * on the lowest version the peer range accepts — which is what happened while
 * the range said ^5.20.0: on a fresh install, every Svelte below 5.25.6
 * printed a server render that threw on `bind:` to a child component, and
 * 5.35.0 to 5.56.3 printed TypeScript's optional-parameter `?` into the
 * JavaScript output.
 *
 * What this covers:
 *
 *  - The packed tarball (the `files` allow-list, not the workspace) installed
 *    next to `svelte@FLOOR` exactly, in a directory outside the repo, so
 *    nothing resolves the workspace's newer copy.
 *  - A client build and a server build of an app that imports every barrel
 *    (`.`, `./cameleon`, `./cameleon/retro-kit`): every component the
 *    package ships is compiled by the floor compiler, both ways, or the
 *    build fails.
 *  - A server render, under the floor runtime, of compositions that use the
 *    paths that broke before (component bindings, a closed panel's
 *    `hidden="until-found"`, optional arguments), asserted on the markup.
 *  - A bare server render of every component-shaped export, ratcheted.
 *
 * What it does not cover: the client runtime. That is the other half of the
 * `svelte-floor` CI job, which re-installs the workspace on the floor and runs
 * the package's unit suites against it.
 *
 * Run from the repo root after `pnpm package`. Needs network access for
 * `npm install`, so it is a CI step rather than part of `package`.
 * SVELTE_FLOOR_PROBE=<version> runs the same probe on another Svelte (and
 * skips the package.json check), which is how the floor was bisected.
 * KEEP_CONSUMER=1 keeps the scratch folder.
 */
import { execFileSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

/**
 * The floor the peer range promises. Kept in step with package.json (checked
 * below). 5.39.0 is the first release that server renders
 * `hidden="until-found"` as written; below it a closed SmokedAccordion panel
 * is plain `hidden` until hydration, so find-in-page cannot reveal it.
 */
const SVELTE = process.env.SVELTE_FLOOR_PROBE ?? "5.39.0";
const TYPESCRIPT = "~5.9.3";

/**
 * How many component-shaped exports must survive a bare server render (no
 * props) under the floor. A ratchet, not a target: raise it when components
 * land, so one that quietly stops rendering on the floor cannot slip past.
 *
 * Measured on this package's own build (2026-12-18): 306 of 306 swept
 * exports render under svelte@5.39.0, as they do on fresh installs of
 * 5.46.1 and 5.61.1.
 */
const RENDERED_FLOOR = 306;

const peer = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).peerDependencies.svelte;
if (!process.env.SVELTE_FLOOR_PROBE && peer !== `^${SVELTE}`) {
	throw new Error(
		`package.json declares svelte ${peer}, this probe pins ^${SVELTE}: keep them equal`
	);
}

const APP = `<script lang="ts">
	import {
		Accordion,
		AccordionContent,
		AccordionItem,
		AccordionTrigger,
		Checkbox,
		Dialog,
		Presence,
		Sheet,
		SlideToConfirm,
		SmokedAccordion,
		SmokedAccordionContent,
		SmokedAccordionItem,
		SmokedAccordionTrigger,
		SmokedDialog,
		SmokedDialogContent,
		SmokedDialogTrigger,
		SmokedGroup,
		SmokedGroupItem,
		SmokedSweep,
		Switch,
	} from "fancy-ui-svelte";

	let accordion = $state("a");
	let smoked = $state("item-0");
	let checked = $state(true);
	let on = $state(false);
	let dialog = $state(false);
	let sheet = $state(false);
	let smokedDialog = $state(false);
	let presenceRef = $state<HTMLDivElement | null>(null);
</script>

<Accordion type="single" bind:value={accordion}>
	<AccordionItem value="a">
		<AccordionTrigger>Alpha</AccordionTrigger>
		<AccordionContent>Alpha body</AccordionContent>
	</AccordionItem>
	<AccordionItem value="b">
		<AccordionTrigger>Beta</AccordionTrigger>
		<AccordionContent>Beta body</AccordionContent>
	</AccordionItem>
</Accordion>

<SmokedAccordion type="single" bind:value={smoked}>
	<SmokedAccordionItem value="item-0">
		<SmokedAccordionTrigger>Item 0</SmokedAccordionTrigger>
		<SmokedAccordionContent>Body 0</SmokedAccordionContent>
	</SmokedAccordionItem>
	<SmokedAccordionItem value="item-1">
		<SmokedAccordionTrigger>Item 1</SmokedAccordionTrigger>
		<SmokedAccordionContent>Body 1</SmokedAccordionContent>
	</SmokedAccordionItem>
</SmokedAccordion>

<Checkbox label="Agree" bind:checked />
<Switch label="Wi-Fi" bind:checked={on} />
<Dialog bind:open={dialog} title="Dialog title">Dialog body</Dialog>
<Sheet bind:open={sheet} title="Settings">Sheet body</Sheet>
<SmokedDialog bind:open={smokedDialog}>
	<SmokedDialogTrigger>Open smoked dialog</SmokedDialogTrigger>
	<SmokedDialogContent>Smoked body</SmokedDialogContent>
</SmokedDialog>
<Presence open bind:ref={presenceRef}><p>presence content</p></Presence>
<SlideToConfirm label="Slide to send" name="send" />
<SmokedGroup label="Transport">
	<SmokedGroupItem>Play</SmokedGroupItem>
	<SmokedGroupItem>Stop</SmokedGroupItem>
</SmokedGroup>
<SmokedSweep />
`;

// Every barrel is imported whole and enumerated, so the bundler cannot drop
// a component and the floor compiler sees all of them.
const BARRELS = `import * as root from "fancy-ui-svelte";
import * as cameleon from "fancy-ui-svelte/cameleon";
import * as retroKit from "fancy-ui-svelte/cameleon/retro-kit";
export const barrels = { root, cameleon, retroKit };
`;

// Every barrel's declarations, through the same `import *` the bundle uses.
const TYPES = `import type * as root from "fancy-ui-svelte";
import type * as cameleon from "fancy-ui-svelte/cameleon";
import type * as retroKit from "fancy-ui-svelte/cameleon/retro-kit";
export type Barrels = [typeof root, typeof cameleon, typeof retroKit];
`;

const TSCONFIG = {
	compilerOptions: {
		target: "ES2022",
		lib: ["ES2022", "DOM", "DOM.Iterable"],
		module: "ESNext",
		moduleResolution: "bundler",
		strict: true,
		skipLibCheck: false,
		noEmit: true,
		types: [],
	},
	include: ["types.ts"],
};

const SERVER = `export { render } from "svelte/server";
export { default as App } from "./App.svelte";
export { barrels } from "./barrels.js";
`;

const CLIENT = `import { hydrate } from "svelte";
import App from "./App.svelte";
import { barrels } from "./barrels.js";
globalThis.__fancyExports = Object.values(barrels).map((m) => Object.keys(m).length);
hydrate(App, { target: document.getElementById("app") });
`;

const RUN = `import { App, barrels, render } from "./dist-ssr/server.js";

const failures = [];
const { body } = render(App);
const expect = (label, ok) => { if (!ok) failures.push(label); };
expect("Accordion wires its trigger to its region", /aria-controls="[^"]+"/.test(body) && body.includes("Alpha body"));
expect("SmokedAccordion keeps a closed panel findable", body.includes('hidden="until-found"'));
expect("Checkbox renders checked", /type="checkbox"[^>]*checked/.test(body));
expect("Switch renders a switch", body.includes('role="switch"'));
expect("SmokedDialog renders its trigger", body.includes("Open smoked dialog"));
expect("Presence renders open content", body.includes("presence content"));
expect("SlideToConfirm renders its label", body.includes("Slide to send"));
expect("SmokedGroup renders a labelled group", body.includes('aria-label="Transport"'));
if (failures.length) {
	console.error("server render under the floor is missing:\\n  " + failures.join("\\n  "));
	process.exit(1);
}
console.log("✅ composition server renders under the floor (" + body.length + " bytes)");

const isClass = (fn) => /^class\\b/.test(Function.prototype.toString.call(fn));
let swept = 0;
const threw = [];
for (const [barrel, mod] of Object.entries(barrels)) {
	for (const [name, value] of Object.entries(mod)) {
		if (!/^[A-Z]/.test(name) || typeof value !== "function" || isClass(value)) continue;
		swept++;
		try { render(value); } catch (error) { threw.push(barrel + ":" + name + " (" + String(error?.message ?? error).split("\\n")[0] + ")"); }
	}
}
const rendered = swept - threw.length;
const floor = Number(process.argv[2]);
if (rendered < floor) {
	console.error("only " + rendered + " of " + swept + " swept export(s) server render under the floor (ratchet " + floor + "):\\n  " + threw.join("\\n  "));
	process.exit(1);
}
console.log("✅ " + rendered + " of " + swept + " swept export(s) server render under the floor (ratchet " + floor + ")");
if (threw.length) console.log("   need a parent or props: " + threw.map((t) => t.split(" (")[0]).join(", "));
`;

const scratch = mkdtempSync(join(tmpdir(), "fancy-ui-svelte-floor-"));

// Hermetic or nothing: Node and TypeScript both resolve a bare import by
// walking up every parent directory's node_modules, so one sitting above the
// scratch folder (a symlink into a checkout, a stray install in a temp root)
// silently supplies packages and types a real consumer would not have. That is
// how a missing types package once passed here and failed on CI.
for (let dir = dirname(scratch); dir !== dirname(dir); dir = dirname(dir)) {
	if (existsSync(join(dir, "node_modules"))) {
		rmSync(scratch, { recursive: true, force: true });
		throw new Error(
			`${join(dir, "node_modules")} is above the scratch folder and would leak into the probe: ` +
				"point TMPDIR somewhere without a node_modules on its path"
		);
	}
}
const run = (command, args, cwd = scratch) =>
	execFileSync(command, args, { cwd, stdio: "inherit", encoding: "utf8" });

try {
	console.log(`Svelte ${SVELTE} floor consumer probe in ${scratch}`);

	// The real artifact, not a workspace link: a consumer gets the tarball.
	const packs = join(scratch, "pack");
	mkdirSync(packs);
	execFileSync("pnpm", ["pack", "--pack-destination", packs], {
		cwd: root,
		stdio: ["ignore", "ignore", "inherit"],
	});
	const tarballs = readdirSync(packs).filter((name) => name.endsWith(".tgz"));
	if (tarballs.length !== 1) throw new Error(`expected one tarball, got ${tarballs.length}`);

	const app = join(scratch, "app");
	mkdirSync(join(app, "src"), { recursive: true });
	writeFileSync(
		join(app, "package.json"),
		JSON.stringify(
			{
				name: "svelte-floor-consumer",
				private: true,
				version: "0.0.0",
				type: "module",
				// Held exactly at the floor for every dependent, so nothing in
				// the tree can bring a newer compiler.
				overrides: { svelte: SVELTE },
			},
			null,
			"\t"
		)
	);
	writeFileSync(
		join(app, "vite.config.js"),
		`import { svelte } from "@sveltejs/vite-plugin-svelte";
export default { plugins: [svelte()], logLevel: "warn", build: { chunkSizeWarningLimit: 100000 } };
`
	);
	writeFileSync(
		join(app, "index.html"),
		`<!doctype html><html><body><div id="app"></div><script type="module" src="/src/client.js"></script></body></html>\n`
	);
	writeFileSync(join(app, "src", "App.svelte"), APP);
	writeFileSync(join(app, "src", "barrels.js"), BARRELS);
	writeFileSync(join(app, "src", "server.js"), SERVER);
	writeFileSync(join(app, "src", "client.js"), CLIENT);
	writeFileSync(join(app, "run.mjs"), RUN);
	writeFileSync(join(app, "types.ts"), TYPES);
	writeFileSync(join(app, "tsconfig.json"), JSON.stringify(TSCONFIG, null, "\t"));

	run(
		"npm",
		[
			"install",
			"--no-audit",
			"--no-fund",
			`svelte@${SVELTE}`,
			"@sveltejs/vite-plugin-svelte@^6.2.1",
			"vite@^7.3.1",
			`typescript@${TYPESCRIPT}`,
			join(packs, tarballs[0]),
		],
		app
	);

	// Asserted: npm resolving a newer svelte would make everything below pass
	// for the wrong reason. esrap is printed because it is the half of the
	// compiler a consumer's install picks on its own.
	const version = (name) =>
		JSON.parse(readFileSync(join(app, "node_modules", name, "package.json"), "utf8")).version;
	if (version("svelte") !== SVELTE) {
		throw new Error(`expected svelte@${SVELTE} in the scratch consumer, got ${version("svelte")}`);
	}
	console.log(
		`✅ scratch consumer resolved svelte@${version("svelte")} (esrap@${version("esrap")})`
	);

	// The declarations next to the floor's own types (`Snippet`, `Component`,
	// the element attribute maps), with skipLibCheck off: a type that only
	// exists in a newer Svelte fails here.
	run("npx", ["tsc", "-p", "tsconfig.json"], app);
	console.log(`✅ every emitted declaration compiles against svelte@${SVELTE}`);

	run("npx", ["vite", "build"], app);
	console.log("✅ client build of every barrel under the floor compiler");
	run("npx", ["vite", "build", "--ssr", "src/server.js", "--outDir", "dist-ssr"], app);
	console.log("✅ server build of every barrel under the floor compiler");
	run("node", ["run.mjs", String(RENDERED_FLOOR)], app);
} finally {
	if (process.env.KEEP_CONSUMER === "1") console.log(`scratch kept at ${scratch}`);
	else rmSync(scratch, { recursive: true, force: true });
}
