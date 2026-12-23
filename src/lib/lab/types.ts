/**
 * Lab — the content model behind /lab: a curated list of interface work made
 * and published by other people, each with its author and a link to the
 * original. Nothing here is a FancyUI component; `components` only points at
 * the closest ones, when some exist.
 *
 * One file per reference lives in `./entries/<slug>.ts`; `catalog.ts` collects
 * them. See README.md for how to add one.
 *
 * App-side only: nothing under `src/lib/lab/` is published to npm (`files` in
 * package.json whitelists `dist/fancy-ui` and friends).
 */

import type { Framework } from "$lib/frameworks.js";

// ─── Vocabularies ──────────────────────────────────────────────────────────
// Every filterable axis is a closed list: the gallery only shows the values
// that have at least one published entry, and unknown URL values are dropped.

/** What the visitor does to see it. `ambient`: nothing, it moves on its own. */
export const INTERACTIONS = [
	"hover",
	"press",
	"drag",
	"type",
	"select",
	"scroll",
	"ambient",
] as const;
export type Interaction = (typeof INTERACTIONS)[number];

export const INTERACTION_LABELS: Record<Interaction, string> = {
	hover: "Hover",
	press: "Press",
	drag: "Drag",
	type: "Type",
	select: "Select",
	scroll: "Scroll",
	ambient: "Ambient",
};

/** The visual family. */
export const STYLES = [
	"liquid",
	"glass",
	"iridescent",
	"gradient",
	"pixel",
	"line-art",
	"tactile",
	"thermal",
	"nature",
	"minimal",
	"playful",
	"editorial",
] as const;
export type Style = (typeof STYLES)[number];

export const STYLE_LABELS: Record<Style, string> = {
	liquid: "Liquid",
	glass: "Glass",
	iridescent: "Iridescent",
	gradient: "Gradient",
	pixel: "Pixel",
	"line-art": "Line art",
	tactile: "Tactile",
	thermal: "Thermal",
	nature: "Nature",
	minimal: "Minimal",
	playful: "Playful",
	editorial: "Editorial",
};

/**
 * The technique *we* would reach for to build something in this spirit. It is
 * our suggestion, never a statement about how the original was made.
 */
export const APPROACHES = ["css", "svg", "canvas", "webgl", "dom"] as const;
export type Approach = (typeof APPROACHES)[number];

export const APPROACH_LABELS: Record<Approach, string> = {
	css: "CSS",
	svg: "SVG",
	canvas: "Canvas 2D",
	webgl: "WebGL",
	dom: "DOM measuring",
};

/**
 * Whether a visitor can get the code of the *reference itself*. `unknown` is
 * the honest value when nobody checked.
 */
export const CODE_AVAILABILITY = ["open-source", "free", "paid", "none", "unknown"] as const;
export type CodeAvailability = (typeof CODE_AVAILABILITY)[number];

export const CODE_AVAILABILITY_LABELS: Record<CodeAvailability, string> = {
	"open-source": "Open source",
	free: "Free",
	paid: "Paid",
	none: "No code",
	unknown: "Unknown",
};

export const STATUSES = ["draft", "published", "archived"] as const;
export type Status = (typeof STATUSES)[number];

export const SORTS = ["curated", "latest"] as const;
export type Sort = (typeof SORTS)[number];

/** Editorial collections surfaced on the homepage; membership is per entry. */
export const COLLECTIONS = ["controls", "light-and-material", "tools"] as const;
export type Collection = (typeof COLLECTIONS)[number];

export const COLLECTION_META: Record<Collection, { title: string; blurb: string }> = {
	controls: {
		title: "Controls with character",
		blurb: "Buttons, switches and fields that answer the hand.",
	},
	"light-and-material": {
		title: "Light & material",
		blurb: "Foil, glass, paper, water: surfaces you want to touch.",
	},
	tools: {
		title: "Tools & canvases",
		blurb: "Handles, panels and gradients you can pull around.",
	},
};

// ─── Media ─────────────────────────────────────────────────────────────────

/**
 * A still we are allowed to host: our own capture of an openly licensed
 * project. Posts and proprietary work never have one; the detail page loads
 * the publisher's player instead, on click (see embed.ts).
 */
export interface Media {
	/** Served from `static/lab/media/`. */
	src: string;
	width: number;
	height: number;
	alt: string;
	/** Credit line shown under the image. */
	credit: string;
	/** Licence the project is published under, e.g. "MIT". */
	license: string;
	/** Where the licence can be checked. */
	licenseUrl: string;
	/** ISO date of the capture. */
	capturedAt: string;
}

// ─── The entry ─────────────────────────────────────────────────────────────

export interface ComponentLink {
	/** Registry slug; props, imports and ports are derived. */
	slug: string;
	/** One short sentence on how the component differs from the reference. */
	note: string;
}

export interface Analysis {
	/** Two to four sentences about the visible behaviour: what to watch. */
	why: string;
	/** When the pattern earns its place. */
	whenToUse: string;
	/** Touch, accessibility or motion-cost caveats. */
	watch: string;
	/** Two to four short ideas for building something in this spirit. */
	clues: string[];
}

export interface Reference {
	/** Stable id — the bookmark key. Never renamed once shipped. */
	id: string;
	/** URL segment of the detail page; unique; never "saved" or "media". */
	slug: string;
	title: string;
	/** One line under the title, in our own words. */
	summary: string;
	/** Person or team behind the reference, as they sign it. */
	creator: string;
	/** Public handle on the site of `sourceUrl`, without the "@", once checked. */
	handle?: string;
	/** Product or project the reference belongs to, when distinct from the creator. */
	product?: string;
	/** The original: the "View original" link, and the source of the player. */
	sourceUrl: string;
	/** ISO dates. `verifiedAt` is when the source link was last checked. */
	addedAt: string;
	verifiedAt: string;
	status: Status;
	/** The first one picks the tile's pattern (see surface.ts). */
	interactionTags: Interaction[];
	styleTags: Style[];
	approachTags: Approach[];
	/** Hex colour of the tile's light. Ours to choose; pick one its neighbours lack. */
	tint: string;
	/** Framework the *source* is built with, only when verified. */
	sourceFramework?: Framework | "other";
	/** Frameworks the reference ships for, only when verified. */
	implementationFrameworks?: Framework[];
	codeAvailability: CodeAvailability;
	analysis: Analysis;
	/** Position in the editorial selection: lower is earlier; omitted = unranked. */
	curatedRank?: number;
	collections?: Collection[];
	/** The closest library components. Empty when none genuinely is. */
	components: ComponentLink[];
	media?: Media;
}
