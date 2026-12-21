/**
 * The lab's contract. An experiment is one folder under `experiments/` holding
 * a `meta.ts` (exports `meta: ExperimentMeta`) and an `Experiment.svelte`
 * (default export, props `ExperimentProps`). See README.md.
 */

/** Which surface the host paints behind the experiment. */
export type LabBackground = "dark" | "light" | "own";

/** The stage surface actually painted, after the viewer's light/dark toggle. */
export type LabStage = "dark" | "light";

interface ControlBase {
	/** Key in `controls`; also the query-string name on the stage page. */
	key: string;
	label: string;
}

export interface NumberControl extends ControlBase {
	type: "number";
	min: number;
	max: number;
	step?: number;
	default: number;
}

export interface BooleanControl extends ControlBase {
	type: "boolean";
	default: boolean;
}

export interface SelectControl extends ControlBase {
	type: "select";
	options: readonly string[];
	default: string;
}

export interface ColorControl extends ControlBase {
	type: "color";
	/** `#rrggbb`, the only form the native colour input accepts. */
	default: string;
}

export type LabControl = NumberControl | BooleanControl | SelectControl | ColorControl;

export type ControlValue = number | boolean | string;

/** Current value of every declared control, keyed by `LabControl.key`. */
export type ControlValues = Record<string, ControlValue>;

/**
 * The published piece an experiment was inspired by. Shown as "Inspired by
 * <title> by <author>", linking to `url` (an `https://` address of the
 * original post or site). This is the only place a third-party name may
 * appear in the lab.
 */
export interface ExperimentCredit {
	title: string;
	author?: string;
	url: string;
}

export interface ExperimentMeta {
	/** Must equal the folder name. Lowercase, digits and dashes; a leading "_" marks a sample. */
	slug: string;
	name: string;
	/** Free-form grouping label for the index filter, e.g. "glass", "brutalist", "generative". */
	styleFamily: string;
	/** How it is drawn, e.g. "CSS", "Canvas 2D", "WebGL2", "SVG filters". */
	technique: string;
	/** One sentence. */
	summary: string;
	controls?: readonly LabControl[];
	/**
	 * "dark" / "light": the host paints that surface behind a transparent
	 * experiment, and the viewer may flip it. "own": the experiment paints its
	 * full stage itself and the host offers no toggle.
	 */
	background: LabBackground;
	/**
	 * `#rrggbb`, the experiment's dominant hue. The index lights a soft halo of
	 * it behind the tile on hover and focus. Defaults to the site ivory.
	 */
	tint?: string;
	/** What it was inspired by. Empty or absent when no source is known. */
	credits?: readonly ExperimentCredit[];
}

/** Everything an experiment receives. Nothing else crosses the boundary. */
export interface ExperimentProps {
	controls: ControlValues;
	/** Viewer's choice, seeded from `prefers-reduced-motion`. When true: no continuous motion. */
	reducedMotion: boolean;
	/** False when offscreen, the tab is hidden, or the tile is parked: stop every rAF / GL loop. */
	active: boolean;
}

export interface ExperimentEntry {
	meta: ExperimentMeta;
	/** Folder name starts with "_". Listed last, badged as a sample. */
	sample: boolean;
}
