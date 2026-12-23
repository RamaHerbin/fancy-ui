/**
 * Where the pages of the gallery's first address (/inspiration) live now.
 * References keep their slug under /lab. The gallery also used to list
 * FancyUI's own components: those pages are gone, and their old links lead to
 * the component's documentation, which is what they were about.
 */

/** Old gallery slug → component slug. */
const COMPONENT_PAGES: Record<string, string> = {
	"agent-plan": "agent-plan",
	"animated-beam": "animated-beam",
	"border-beam": "border-beam",
	"card-spotlight": "card-spotlight",
	"compare-drag": "compare",
	"datamosh-page": "datamosh-transition",
	"dock-magnify": "dock",
	"flip-card": "flip-card",
	"fluid-cursor": "fluid-cursor",
	"frosted-glass": "frosted-glass",
	"glow-border": "glow-border",
	"gradient-button": "gradient-button",
	"hover-button-roll": "interactive-hover-button",
	"liquid-glass": "liquid-glass",
	"liquid-text": "liquid-text",
	"magnetic-button": "magnetic",
	meteors: "meteors",
	"mosaic-glow": "mosaic-glow",
	"neon-border": "neon-border",
	"password-strength": "password-input",
	"presence-toggle": "presence",
	"pressable-scale": "pressable",
	"pulse-beam": "pulse-beam",
	"reasoning-panel": "reasoning-panel",
	"reveal-stagger": "reveal",
	"ripple-button": "ripple-button",
	"scroll-progress-inline": "scroll-progress",
	"shimmer-button": "shimmer-button",
	"slider-drag": "slider",
	"status-morph": "status-morph",
	"streaming-text": "streaming-text",
	"switch-thumb": "switch",
	"tabs-indicator": "tabs",
	"text-roll": "text-roll",
	"thinking-indicator": "thinking-indicator",
};

/** Pages with nothing to replace them: a prototype that never became a component. */
const RETIRED = new Set(["gooey-action-bar"]);

/** The address for what followed `/inspiration/`, query string included. */
export function legacyTarget(path: string, search = ""): string {
	const rest = path.replace(/^\/+|\/+$/g, "");
	if (rest === "" || RETIRED.has(rest)) return `/lab${search}`;
	if (Object.hasOwn(COMPONENT_PAGES, rest)) return `/docs/components/${COMPONENT_PAGES[rest]}`;
	const still = rest.match(/^external\/([\w-]+\.webp)$/);
	if (still) return `/lab/media/${still[1]}`;
	// Unknown pages follow too, and get the Lab's own 404.
	return `/lab/${rest.split("/").map(encodeURIComponent).join("/")}${search}`;
}
