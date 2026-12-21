/**
 * Folder discovery. Every `experiments/<slug>/meta.ts` is read eagerly (tiny,
 * data only); every `experiments/<slug>/Experiment.svelte` is a lazy chunk.
 * Adding a folder is the only step: there is no list to edit.
 */

import type { Component } from "svelte";
import { dev } from "$app/environment";
import type {
	ControlValue,
	ControlValues,
	ExperimentEntry,
	ExperimentMeta,
	ExperimentProps,
	LabControl,
} from "./types.js";

export type ExperimentComponent = Component<ExperimentProps>;
type Loader = () => Promise<{ default: ExperimentComponent }>;

const SLUG = /^_?[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX = /^#[0-9a-f]{6}$/i;

function folderOf(path: string): string | null {
	const match = /\/experiments\/([^/]+)\/(?:meta\.ts|Experiment\.svelte)$/.exec(path);
	return match ? match[1] : null;
}

function isHttpsUrl(raw: unknown): boolean {
	if (typeof raw !== "string") return false;
	try {
		return new URL(raw).protocol === "https:";
	} catch {
		return false;
	}
}

/** Problems with one experiment's metadata; empty when it honours the contract. */
export function validateMeta(folder: string, meta: ExperimentMeta | undefined): string[] {
	if (!meta) return [`${folder}: meta.ts must export \`meta\``];
	const problems: string[] = [];
	const at = (msg: string) => problems.push(`${folder}: ${msg}`);
	if (!SLUG.test(folder)) at("folder name must be lowercase-dashed (optional leading _)");
	if (meta.slug !== folder) at(`meta.slug "${meta.slug}" must equal the folder name`);
	for (const field of ["name", "styleFamily", "technique", "summary"] as const) {
		if (typeof meta[field] !== "string" || meta[field].trim() === "") at(`${field} is required`);
	}
	if (!["dark", "light", "own"].includes(meta.background)) at("background must be dark|light|own");
	const keys = new Set<string>();
	for (const c of meta.controls ?? []) {
		if (keys.has(c.key)) at(`control key "${c.key}" is declared twice`);
		keys.add(c.key);
		if (["bare", "rm", "stage"].includes(c.key)) at(`control key "${c.key}" is reserved`);
		if (c.type === "number" && !(c.min <= c.default && c.default <= c.max))
			at(`control "${c.key}" default is outside min..max`);
		if (c.type === "select" && !c.options.includes(c.default))
			at(`control "${c.key}" default is not one of its options`);
		if (c.type === "color" && !HEX.test(c.default))
			at(`control "${c.key}" default must be #rrggbb`);
	}
	if (meta.tint !== undefined && !HEX.test(meta.tint)) at("tint must be #rrggbb");
	for (const credit of meta.credits ?? []) {
		if (typeof credit.title !== "string" || credit.title.trim() === "")
			at("every credit needs a title");
		if (credit.author !== undefined && credit.author.trim() === "")
			at("a credit author, when given, must not be empty");
		if (!isHttpsUrl(credit.url)) at(`credit url "${credit.url}" must be an https:// address`);
	}
	return problems;
}

export interface LabRegistry {
	/** Real experiments by family then name, then samples. */
	entries: ExperimentEntry[];
	/** Contract violations found while building; the index shows them in dev. */
	problems: string[];
	get(slug: string): ExperimentEntry | undefined;
	load(slug: string): Promise<ExperimentComponent> | undefined;
	families(): string[];
	/** Previous / next in listing order, wrapping around. */
	neighbours(slug: string): { prev: ExperimentEntry; next: ExperimentEntry } | undefined;
}

export interface RegistryOptions {
	/**
	 * Keep the `_sample-*` folders in the listing. They document the contract
	 * for authors and only show under `vite dev`; a production build drops
	 * them, so they get no page and no link.
	 */
	includeSamples?: boolean;
}

export function buildRegistry(
	metaModules: Record<string, ExperimentMeta | undefined>,
	componentModules: Record<string, Loader>,
	{ includeSamples = true }: RegistryOptions = {}
): LabRegistry {
	const problems: string[] = [];
	const loaders = new Map<string, Loader>();
	for (const [path, loader] of Object.entries(componentModules)) {
		const folder = folderOf(path);
		if (folder) loaders.set(folder, loader);
	}

	const entries: ExperimentEntry[] = [];
	for (const [path, meta] of Object.entries(metaModules)) {
		const folder = folderOf(path);
		if (!folder) continue;
		const found = validateMeta(folder, meta);
		if (!loaders.has(folder)) found.push(`${folder}: Experiment.svelte is missing`);
		problems.push(...found);
		const sample = folder.startsWith("_");
		if (sample && !includeSamples) continue;
		if (found.length === 0 && meta) entries.push({ meta, sample });
	}
	const withMeta = new Set(Object.keys(metaModules).map(folderOf));
	for (const folder of loaders.keys()) {
		if (!withMeta.has(folder)) problems.push(`${folder}: meta.ts is missing`);
	}

	entries.sort(
		(a, b) =>
			Number(a.sample) - Number(b.sample) ||
			a.meta.styleFamily.localeCompare(b.meta.styleFamily) ||
			a.meta.name.localeCompare(b.meta.name)
	);
	const bySlug = new Map(entries.map((e) => [e.meta.slug, e]));

	return {
		entries,
		problems,
		get: (slug) => bySlug.get(slug),
		load(slug) {
			if (!bySlug.has(slug)) return undefined;
			return loaders
				.get(slug)?.()
				.then((m) => m.default);
		},
		families: () => [...new Set(entries.map((e) => e.meta.styleFamily))],
		neighbours(slug) {
			const i = entries.findIndex((e) => e.meta.slug === slug);
			if (i < 0) return undefined;
			const n = entries.length;
			return { prev: entries[(i - 1 + n) % n], next: entries[(i + 1) % n] };
		},
	};
}

export const lab: LabRegistry = buildRegistry(
	import.meta.glob<ExperimentMeta>("./experiments/*/meta.ts", { eager: true, import: "meta" }),
	import.meta.glob<{ default: ExperimentComponent }>("./experiments/*/Experiment.svelte"),
	// Vite's own flag too: a dev server started with `--mode test` drops the
	// `development` export condition that `dev` follows.
	{ includeSamples: dev || import.meta.env.DEV }
);

/** Every control at its declared default. */
export function defaultControls(meta: ExperimentMeta): ControlValues {
	return Object.fromEntries((meta.controls ?? []).map((c) => [c.key, c.default]));
}

/** Coerce one raw string (query string) into a control's value; `undefined` when unusable. */
export function parseControl(control: LabControl, raw: string): ControlValue | undefined {
	switch (control.type) {
		case "number": {
			const n = Number(raw);
			if (raw.trim() === "" || !Number.isFinite(n)) return undefined;
			return Math.min(control.max, Math.max(control.min, n));
		}
		case "boolean":
			return raw === "1" || raw === "true"
				? true
				: raw === "0" || raw === "false"
					? false
					: undefined;
		case "select":
			return control.options.includes(raw) ? raw : undefined;
		case "color": {
			const hex = raw.startsWith("#") ? raw : `#${raw}`;
			return HEX.test(hex) ? hex.toLowerCase() : undefined;
		}
	}
}

/** Defaults overridden by any `?<key>=<value>` the URL carries. */
export function controlsFromQuery(meta: ExperimentMeta, params: URLSearchParams): ControlValues {
	const values = defaultControls(meta);
	for (const c of meta.controls ?? []) {
		const raw = params.get(c.key);
		if (raw === null) continue;
		const v = parseControl(c, raw);
		if (v !== undefined) values[c.key] = v;
	}
	return values;
}
