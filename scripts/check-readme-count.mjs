#!/usr/bin/env node
/**
 * README count gate.
 *
 * The component count quoted in README.md, react/README.md, vue/README.md and
 * the three package.json descriptions must equal the number of registry entries in
 * src/lib/fancy-ui/registry.ts that are component folders (the `sound` family
 * is excluded, as in the parity matrices). Counts that describe a sub-kit (for example
 * "18 components" of one subpath) do not match the patterns below and are
 * left alone.
 *
 * It also gates what the social-card generators render, since the PNG/JPEG
 * output cannot be read back: scripts/build-brand-assets.mjs must take its
 * count from `registrySize()` and its tagline from HOME_CARD_TAGLINE (no
 * literal count, no single-framework tagline), scripts/build-og-images.mjs
 * must take its footer from COMPONENT_CARD_FRAMEWORKS, and every package
 * description must name the three frameworks.
 *
 *   node scripts/check-readme-count.mjs            check the repository
 *   node scripts/check-readme-count.mjs --self-test  run the built-in checks
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const FILES = [
	"README.md",
	"react/README.md",
	"vue/README.md",
	"package.json",
	"react/package.json",
	"vue/package.json",
];

const PACKAGE_FILES = FILES.filter((f) => f.endsWith("package.json"));

/** The frameworks the library ships for, in the order public copy lists them. */
export const FRAMEWORKS = ["Svelte 5", "React", "Vue"];

/** Tagline of the home social card (static/og.png). */
export const HOME_CARD_TAGLINE = "Animated components for Svelte 5, React and Vue";

/** Footer frameworks of the per-component social cards (static/og/). */
export const COMPONENT_CARD_FRAMEWORKS = FRAMEWORKS;

/**
 * What each card generator must and must not contain. `require` strings prove
 * the value comes from this module; `forbid` patterns catch a literal creeping
 * back in.
 */
const GENERATORS = {
	"scripts/build-brand-assets.mjs": {
		require: ["registrySize()", "${HOME_CARD_TAGLINE}", "${componentCount} components"],
		forbid: [/\b\d+\+? components\b/, /Animated components for Svelte 5</],
	},
	"scripts/build-og-images.mjs": {
		require: ["COMPONENT_CARD_FRAMEWORKS.map("],
		forbid: [/>Svelte 5<\/span>/, /<span>fancy-ui-svelte<\/span>/],
	},
};

// One regex per way the repository quotes the total.
const PATTERNS = [
	/badge\/Components-(\d+)-/g,
	/\*\*(\d+) components\*\*/g,
	/\bAll (\d+) components\b/g,
	/\b(\d+) components and counting/g,
	/"description":\s*"(\d+) UI components/g,
];

/**
 * Registry slugs that are not component folders. Mirrors `isComponentDir` in
 * react/scripts/check-matrix.mjs: `sound` is a family shipped from src/sound/.
 */
const NON_COMPONENT = new Set(["sound"]);

/** Slugs of the top-level entries of the `registry` object in `src`. */
export function registrySlugs(src) {
	const start = src.search(/export\s+const\s+registry\s*:/);
	if (start === -1) throw new Error("Could not locate `export const registry` in registry.ts");
	const body = src.slice(start);
	const end = body.search(/^\};/m);
	const entries = body.slice(0, end === -1 ? undefined : end).match(/^\t"?[A-Za-z0-9_-]+"?: \{$/gm);
	return (entries ?? []).map((e) => e.trim().replace(/^"|"?: \{$/g, ""));
}

/** Components counted the way the parity matrices count them. */
export function countComponents(slugs) {
	return slugs.filter((s) => !NON_COMPONENT.has(s)).length;
}

export function registrySize() {
	const src = readFileSync(join(repoRoot, "src/lib/fancy-ui/registry.ts"), "utf8");
	return countComponents(registrySlugs(src));
}

/** Every quoted total in `text`, with its 1-based line. */
export function findCounts(text) {
	const found = [];
	for (const re of PATTERNS) {
		for (const m of text.matchAll(re)) {
			const line = text.slice(0, m.index).split("\n").length;
			found.push({ value: Number(m[1]), line });
		}
	}
	return found.sort((a, b) => a.line - b.line);
}

/** Mismatch messages for one file's text. */
export function checkText(file, text, expected) {
	return findCounts(text)
		.filter((c) => c.value !== expected)
		.map((c) => `${file}:${c.line} says ${c.value}, registry has ${expected}`);
}

/** Problems with one generator's source text. */
export function checkGenerator(file, text, rules = GENERATORS[file]) {
	const problems = [];
	for (const needle of rules.require) {
		if (!text.includes(needle)) problems.push(`${file}: expected \`${needle}\``);
	}
	for (const re of rules.forbid) {
		const m = text.match(re);
		if (m) problems.push(`${file}: literal \`${m[0]}\` must come from check-readme-count.mjs`);
	}
	return problems;
}

/** Problems with one package.json's description: it must name every framework. */
export function checkDescription(file, text) {
	const description = JSON.parse(text).description ?? "";
	return FRAMEWORKS.filter((f) => !description.includes(f.split(" ")[0])).map(
		(f) => `${file}: description does not mention ${f}`
	);
}

function selfTest() {
	const ok = checkText("a", "**3 components**\nComponents-3-x", 3).length === 0;
	const bad = checkText("a", "**4 components**", 3).length === 1;
	const sub = findCounts("a subpath (18 components, kit)").length === 0;
	const fake =
		'export const registry: R = {\n\t"a-b": {\n\t},\n\tsound: {\n\t},\n\tc: {\n\t},\n};\n';
	const slugs = registrySlugs(fake);
	const excl = slugs.join() === "a-b,sound,c" && countComponents(slugs) === 2;
	const genOk =
		checkGenerator("g", "registrySize() ${componentCount} components", {
			require: ["registrySize()"],
			forbid: [/\b\d+ components\b/],
		}).length === 0;
	const genBad =
		checkGenerator("g", "132 components", {
			require: ["registrySize()"],
			forbid: [/\b\d+ components\b/],
		}).length === 2;
	const desc =
		checkDescription("p", '{"description":"for Svelte 5, React and Vue"}').length === 0 &&
		checkDescription("p", '{"description":"for Svelte 5"}').length === 2;
	if (!(ok && bad && sub && excl && genOk && genBad && desc)) {
		console.error("check-readme-count: self-test failed");
		process.exit(1);
	}
	console.log("check-readme-count: self-test ok");
}

function main() {
	if (process.argv.includes("--self-test")) selfTest();
	const expected = registrySize();
	const problems = [];
	for (const file of FILES) {
		const text = readFileSync(join(repoRoot, file), "utf8");
		if (findCounts(text).length === 0) problems.push(`${file}: no component count found`);
		problems.push(...checkText(file, text, expected));
		if (PACKAGE_FILES.includes(file)) problems.push(...checkDescription(file, text));
	}
	for (const file of Object.keys(GENERATORS)) {
		problems.push(...checkGenerator(file, readFileSync(join(repoRoot, file), "utf8")));
	}
	if (problems.length) {
		console.error(
			`check-readme-count: registry has ${expected} components\n` + problems.join("\n")
		);
		process.exit(1);
	}
	console.log(
		`check-readme-count: ${FILES.length} files and ${Object.keys(GENERATORS).length} card generators agree with the registry (${expected})`
	);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
