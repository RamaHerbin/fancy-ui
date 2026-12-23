/**
 * Component Registry
 *
 * Central registry of all FancyUI components and their implementation status.
 * Used for generating demo pages, tracking progress, and documentation.
 */

import type { ComponentCategory, ComponentMeta, ComponentStatus } from "$lib/types.js";

// =============================================================================
// Category Definitions
// =============================================================================

/**
 * Human-readable labels for component categories
 */
export const categoryLabels: Record<ComponentCategory, string> = {
	buttons: "Buttons",
	cards: "Cards",
	backgrounds: "Backgrounds",
	text: "Text & Typography",
	layout: "Layout",
	feedback: "Feedback",
	"data-display": "Data Display",
	navigation: "Navigation",
	media: "Media",
	effects: "Effects",
	"ai-chat": "AI Chat",
	"ai-agents": "AI Agents",
	actions: "Actions",
	forms: "Forms",
	overlays: "Overlays",
	display: "Display",
};

/**
 * Category descriptions for documentation
 */
export const categoryDescriptions: Record<ComponentCategory, string> = {
	buttons: "Interactive button components with various styles and animations",
	cards: "Card layouts and containers for content presentation",
	backgrounds: "Animated and decorative background effects",
	text: "Text animations, typography effects, and content display",
	layout: "Layout primitives and structural components",
	feedback: "User feedback components like tooltips, toasts, and loaders",
	"data-display": "Components for displaying data, lists, and collections",
	navigation: "Navigation menus, tabs, and wayfinding components",
	media: "Image, video, and media display components",
	effects: "Visual effects, animations, and decorative elements",
	"ai-chat": "Conversation surfaces: messages, composers, threads, and streaming text",
	"ai-agents": "Agent activity: reasoning, tool use, plans, and human-in-the-loop cards",
	actions: "Interactive action primitives like buttons, toggles, and triggers",
	forms: "Form primitives for capturing and validating user input",
	overlays: "Overlay primitives like dialogs, popovers, and menus",
	display: "Primitives for displaying data, status, and content",
};

/**
 * "Fancy" categories in display order (animated showcase components)
 */
export const fancyCategories: ComponentCategory[] = [
	"buttons",
	"cards",
	"text",
	"backgrounds",
	"effects",
	"layout",
	"navigation",
	"data-display",
	"feedback",
	"media",
	"ai-chat",
	"ai-agents",
];

/**
 * "Core" categories in display order (foundational primitives)
 */
export const coreCategories: ComponentCategory[] = [
	"actions",
	"forms",
	"navigation",
	"overlays",
	"display",
	"feedback",
	"media",
	"layout",
];

/**
 * All available categories in display order (fancy categories first, then any
 * core-only categories not already covered). Kept for backwards compatibility.
 */
export const categories: ComponentCategory[] = [
	...fancyCategories,
	...coreCategories.filter((category) => !fancyCategories.includes(category)),
];

// =============================================================================
// Component Registry
// =============================================================================

/**
 * Registry of all components with their metadata
 *
 * Add new components here as they are implemented.
 * Keep alphabetically sorted within each status group.
 */
export const registry: Record<string, ComponentMeta> = {
	// =========================================================================
	// Done - Fully implemented and tested
	// =========================================================================

	"apple-card-carousel": {
		name: "AppleCardCarousel",
		slug: "apple-card-carousel",
		description:
			"Horizontal card carousel where the focused card expands into a spring-animated full-screen view",
		category: "cards",
		group: "fancy",
		status: "done",
		credits: [
			{
				source: "Aceternity UI",
				url: "https://ui.aceternity.com/components/apple-cards-carousel",
			},
		],
		tags: ["carousel", "cards", "animation", "spring", "scroll"],
		props: [
			{
				name: "cards",
				type: "AppleCardData[]",
				description: "Cards to display in the carousel",
				required: true,
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays open when a card expands and close when it is dismissed, once the user has enabled sound",
			},
		],
	},

	"animated-beam": {
		name: "AnimatedBeam",
		slug: "animated-beam",
		description:
			"Fibre-optic connector between two elements: a light packet with a dispersing chromatic tail runs along a glass fibre and blooms behind the destination on arrival; theme-aware, seeded and still under reduced motion.",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [{ source: "Magic UI", url: "https://magicui.design/docs/components/animated-beam" }],
		tags: ["animation", "svg", "beam", "gradient", "connection"],
		props: [
			{
				name: "containerRef",
				type: "HTMLElement",
				description: "Reference to the container element that holds both endpoints",
				required: true,
			},
			{
				name: "fromRef",
				type: "HTMLElement",
				description: "Reference to the source element",
				required: true,
			},
			{
				name: "toRef",
				type: "HTMLElement",
				description: "Reference to the destination element",
				required: true,
			},
			{
				name: "curvature",
				type: "number",
				default: "0",
				description: "Vertical curvature of the beam path",
			},
			{
				name: "reverse",
				type: "boolean",
				default: "false",
				description: "Reverse the animation direction",
			},
			{
				name: "pathColor",
				type: "string",
				default: "theme-aware glass",
				description:
					'CHANGED DEFAULT (was "gray"): unset draws the theme-aware glass fibre; a colour draws a plain line in that colour, as before.',
			},
			{ name: "pathWidth", type: "number", default: "2", description: "Stroke width of the path" },
			{
				name: "pathOpacity",
				type: "number",
				default: "1 (glass) / 0.2 (with pathColor)",
				description:
					"CHANGED DEFAULT (was 0.2): fibre opacity; stays 0.2 whenever pathColor is set.",
			},
			{
				name: "gradientStartColor",
				type: "string",
				default: '"#FFAA40"',
				description: "Start color of the animated gradient",
			},
			{
				name: "gradientStopColor",
				type: "string",
				default: '"#9C40FF"',
				description: "End color of the animated gradient",
			},
			{ name: "delay", type: "number", default: "0", description: "Animation delay in seconds" },
			{
				name: "duration",
				type: "number",
				default: "from seed",
				description:
					"CHANGED DEFAULT (was random): seconds per packet cycle; unset = mulberry32(seed)*3+4.",
			},
			{
				name: "pulses",
				type: "number",
				default: "1",
				description: "Packets in flight at once (1–12), spaced evenly over one cycle.",
			},
			{
				name: "tail",
				type: "number",
				default: "0.35",
				description:
					"Length of the packet's dispersing tail as a fraction of the fibre (0.05–0.9).",
			},
			{
				name: "glow",
				type: "number",
				default: "0.6",
				description:
					"Strength of the blurred glow under the packet and of the arrival bloom (0–1).",
			},
			{
				name: "seed",
				type: "number",
				default: "1",
				description:
					"Seed for the default duration (between 4 and 7 s), so server and browser agree.",
			},
			{
				name: "startXOffset",
				type: "number",
				default: "0",
				description: "Horizontal offset for the start point",
			},
			{
				name: "startYOffset",
				type: "number",
				default: "0",
				description: "Vertical offset for the start point",
			},
			{
				name: "endXOffset",
				type: "number",
				default: "0",
				description: "Horizontal offset for the end point",
			},
			{
				name: "endYOffset",
				type: "number",
				default: "0",
				description: "Vertical offset for the end point",
			},
		],
	},

	"animated-testimonials": {
		name: "AnimatedTestimonials",
		slug: "animated-testimonials",
		description: "Testimonial carousel with smooth slide animations and optional autoplay",
		category: "data-display",
		group: "fancy",
		status: "done",
		tags: ["testimonials", "carousel", "animation", "social-proof"],
		props: [
			{
				name: "testimonials",
				type: "Testimonial[]",
				description: "Array of testimonials to display",
				required: true,
			},
			{
				name: "autoplay",
				type: "boolean",
				default: "false",
				description: "Auto-advance testimonials",
			},
			{
				name: "interval",
				type: "number",
				default: "5000",
				description: "Interval between auto-advances in ms",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays select when the previous or next control moves to another testimonial, once the user has enabled sound",
			},
		],
	},

	"bg-falling-stars": {
		name: "FallingStarsBg",
		slug: "bg-falling-stars",
		description: "Canvas-based 3D starfield with perspective projection, motion trails, and glow",
		category: "backgrounds",
		group: "fancy",
		status: "done",
		tags: ["background", "stars", "canvas", "animation", "3d", "space"],
		props: [
			{
				name: "color",
				type: "string",
				default: '"currentColor"',
				description: "Star color: a hex string, or currentColor to follow the text colour",
			},
			{ name: "count", type: "number", default: "200", description: "Number of stars" },
		],
	},

	"animated-tooltip": {
		name: "AnimatedTooltip",
		slug: "animated-tooltip",
		description:
			"Presence stack of overlapping avatars with a thin, dimmed ring each that lights up on hover or focus while the avatar lifts, its neighbours part to make room, and a glass name card rises, leaning toward the pointer, as one line of light sweeps under the name",
		category: "feedback",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "Aceternity UI", url: "https://ui.aceternity.com/components/animated-tooltip" },
		],
		tags: ["tooltip", "avatar", "animation", "hover", "team"],
		props: [
			{
				name: "items",
				type: "TooltipItem[]",
				description: "Array of items with id, name, designation, and image URL",
				required: true,
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes for the container",
			},
			{
				name: "accent",
				type: "string",
				default: "undefined (theme-tuned lilac/ice iridescent pair)",
				description:
					"Tint of the presence ring and the light sweep under the name; any CSS colour. Writes --at-accent and a lighter --at-accent-2.",
			},
			{
				name: "size",
				type: "number",
				default: "56",
				description: "Avatar diameter in pixels; overlap, ring and pointer lean scale with it.",
			},
		],
	},

	"blur-reveal": {
		name: "BlurReveal",
		slug: "blur-reveal",
		description:
			"Scroll-triggered reveal that unblurs and slides each direct child into place as the container enters the viewport, staggering up to 10 children via CSS nth-child delays and respecting reduced motion",
		category: "text",
		group: "fancy",
		status: "done",
		credits: [{ source: "Magic UI", url: "https://magicui.design/docs/components/blur-fade" }],
		tags: ["animation", "reveal", "blur", "scroll", "stagger"],
		props: [
			{
				name: "duration",
				type: "number",
				default: "1",
				description: "Animation duration in seconds",
			},
			{
				name: "delay",
				type: "number",
				default: "0.2",
				description: "Stagger delay between children in seconds",
			},
			{
				name: "blur",
				type: "string",
				default: '"20px"',
				description: "Initial blur amount (CSS value)",
			},
			{
				name: "yOffset",
				type: "number",
				default: "20",
				description: "Initial vertical offset in pixels",
			},
			{
				name: "mode",
				type: '"blur" | "hard"',
				default: '"blur"',
				description:
					"Reveal style: blur softens in with blur/translate, hard snaps opacity with no easing",
			},
		],
		slots: [
			{ name: "children", description: "Content elements to reveal with staggered animation" },
		],
	},

	"border-beam": {
		name: "BorderBeam",
		slug: "border-beam",
		description:
			"A single comet of light riding a container's border: a white-hot head, a long feathered tail fading between two colours, a dim hairline that lights up only within the comet's reach, and a soft bloom that sits on the edge.",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [{ source: "Magic UI", url: "https://magicui.design/docs/components/border-beam" }],
		tags: ["animation", "border", "gradient", "beam", "comet", "glow"],
		props: [
			{
				name: "size",
				type: "number",
				default: "200",
				description: "Diameter of the pool of light around the comet's head, in pixels",
			},
			{
				name: "duration",
				type: "number",
				default: "9",
				description: "Time for one full lap of the border, in seconds",
			},
			{
				name: "borderWidth",
				type: "number",
				default: "1.5",
				description: "Border width in pixels",
			},
			{
				name: "anchor",
				type: "number",
				default: "90",
				description:
					"Where the comet starts (and rests with reduced motion), as a percentage of the perimeter clockwise from the top-left (0-100)",
			},
			{
				name: "colorFrom",
				type: "string",
				default: '"#8ec5ff"',
				description: "Colour of the head and the start of the tail",
			},
			{
				name: "colorTo",
				type: "string",
				default: '"#c084fc"',
				description: "Colour the tail fades into",
			},
			{
				name: "delay",
				type: "number",
				default: "0",
				description: "Seconds behind the start position; the comet runs from the first frame",
			},
			{
				name: "tail",
				type: "number",
				default: "0.25",
				description: "Length of the tail as a share of the perimeter (0-1)",
			},
			{
				name: "glow",
				type: "number",
				default: "0.6",
				description: "Strength of the bloom, halo and inner spill of light (0-1)",
			},
			{
				name: "reverse",
				type: "boolean",
				default: "false",
				description: "Travel counter-clockwise instead of clockwise",
			},
		],
	},

	compare: {
		name: "Compare",
		slug: "compare",
		description:
			"Before/after image comparison slider split by a blade of light: a white-hot seam with a chromatic fringe, pulses running along it and a trail that stretches with the speed of the gesture",
		category: "media",
		group: "fancy",
		status: "done",
		credits: [{ source: "Aceternity UI", url: "https://ui.aceternity.com/components/compare" }],
		tags: ["media", "image", "slider", "comparison", "before-after", "interactive"],
		props: [
			{
				name: "firstImage",
				type: "string",
				default: '""',
				description: "URL of the first (left) image",
			},
			{
				name: "secondImage",
				type: "string",
				default: '""',
				description: "URL of the second (right) image",
			},
			{
				name: "firstImageAlt",
				type: "string",
				default: '"First image"',
				description: "Alt text for the first image",
			},
			{
				name: "secondImageAlt",
				type: "string",
				default: '"Second image"',
				description: "Alt text for the second image",
			},
			{
				name: "firstContentClass",
				type: "string",
				default: '""',
				description: "CSS classes for the first content container",
			},
			{
				name: "secondContentClass",
				type: "string",
				default: '""',
				description: "CSS classes for the second content container",
			},
			{
				name: "initialSliderPercentage",
				type: "number",
				default: "50",
				description: "Initial slider position (0-100)",
			},
			{
				name: "slideMode",
				type: '"hover" | "drag"',
				default: '"hover"',
				description: "How the slider is controlled",
			},
			{
				name: "showHandlebar",
				type: "boolean",
				default: "true",
				description: "Show the drag handle bar",
			},
			{
				name: "autoplay",
				type: "boolean",
				default: "false",
				description: "Automatically animate the slider back and forth",
			},
			{
				name: "autoplayDuration",
				type: "number",
				default: "5000",
				description: "Duration of one autoplay cycle in ms",
			},
			{
				name: "beamColors",
				type: "string[]",
				default: '["#22d3ee", "#818cf8", "#f472b6"]',
				description: "Beam colours: left fringe, centre, right fringe (one or more colours)",
			},
			{
				name: "label",
				type: "string",
				default: '"Comparison slider"',
				description: "Accessible name of the slider",
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description: "Additional CSS classes for the root element",
			},
			{
				name: "onpercentagechange",
				type: "(percentage: number) => void",
				description: "Called with the slider position (0-100) whenever it changes",
			},
			{
				name: "ondragstart",
				type: "() => void",
				description: "Called when a drag on the slider begins",
			},
			{
				name: "ondragend",
				type: "() => void",
				description: "Called when the drag ends",
			},
			{
				name: "onhoverenter",
				type: "() => void",
				description: "Called when the pointer enters the comparison area",
			},
			{
				name: "onhoverleave",
				type: "() => void",
				description: "Called when the pointer leaves the comparison area",
			},
		],
		slots: [
			{
				name: "firstContent",
				description: "Custom content to render in the first (left) panel instead of an image",
			},
			{
				name: "secondContent",
				description: "Custom content to render in the second (right) panel instead of an image",
			},
			{ name: "handle", description: "Custom drag handle element" },
		],
	},

	"image-trail-cursor": {
		name: "ImageTrailCursor",
		slug: "image-trail-cursor",
		description:
			"Trail of images that spawn and animate along the cursor's path, powered by GSAP timelines, with 18 selectable variants: fades, momentum drift, rotation flings, 3D perspective tilt, a hard-edge pixelated snap, a bouncy scale pop, images that fall or bounce under gravity, a flame flicker, and five fragment reveals (venetian, curtain, hexagon, liquid, zoom split)",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "Pixel Perfect", url: "https://www.pixel-perfect.space/blocks/mouse-followers" },
		],
		tags: ["cursor", "animation", "images", "trail", "interactive"],
		props: [
			{
				name: "images",
				type: "string[]",
				default: "[]",
				description: "Array of image URLs to show in the trail",
			},
			{
				name: "variant",
				type: '"type1" | ... | "type8" | "pixelated" | "scale" | "fall" | "gravity" | "flame" | "venetian" | "curtain" | "hexagon" | "liquid" | "zoom-split"',
				default: '"type1"',
				description:
					"Animation variant controlling how images appear and move (see the README for what each one does)",
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description: "Additional CSS classes for the container",
			},
		],
	},

	"interactive-grid-pattern": {
		name: "InteractiveGridPattern",
		slug: "interactive-grid-pattern",
		description: "SVG grid of squares that highlight on hover with smooth fade transitions",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [
			{
				source: "Magic UI",
				url: "https://magicui.design/docs/components/interactive-grid-pattern",
			},
		],
		tags: ["grid", "pattern", "interactive", "hover", "svg", "background"],
		props: [
			{
				name: "squaresClassName",
				type: "string",
				description: "Additional CSS classes for individual squares",
			},
			{
				name: "strokeClassName",
				type: "string",
				default: '"stroke-gray-400/30"',
				description: "Additional CSS classes controlling the square outline color",
			},
			{
				name: "width",
				type: "number",
				default: "40",
				description: "Width of each square in pixels",
			},
			{
				name: "height",
				type: "number",
				default: "40",
				description: "Height of each square in pixels",
			},
			{
				name: "squares",
				type: "[number, number]",
				default: "[24, 24]",
				description: "Grid dimensions as [columns, rows]",
			},
			{
				name: "interactive",
				type: "boolean",
				default: "true",
				description:
					"Whether squares respond to hover; when false, renders a static graph-paper grid with no per-rect listeners",
			},
		],
	},

	"line-hover-link": {
		name: "LineHoverLink",
		slug: "line-hover-link",
		description:
			"Link component with 12 animated underline hover effects — pure CSS, no JS on hover",
		category: "navigation",
		group: "fancy",
		status: "done",
		credits: [{ source: "VengenceUI", url: "https://www.vengence-ui.com/docs/line-hover-link" }],
		tags: ["link", "navigation", "hover", "animation", "underline", "css"],
		props: [
			{
				name: "variant",
				type: '"slide" | "double" | "grow" | "strike" | "fade" | "pulse" | "swap" | "sweep" | "bounce" | "arc" | "scribble" | "ink"',
				default: '"slide"',
				description: "The animation variant",
			},
			{ name: "href", type: "string", default: '"#"', description: "Link href" },
			{ name: "target", type: "string", description: "Link target attribute" },
			{ name: "rel", type: "string", description: "Link rel attribute" },
			{ name: "aria-label", type: "string", description: "Accessible label" },
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays the press cue on activation, once the user has enabled sound",
			},
		],
		slots: [{ name: "children", description: "Link text content" }],
	},

	"line-reveal": {
		name: "LineReveal",
		slug: "line-reveal",
		description:
			"Staggered line-by-line text reveal with lines computed by pretext instead of DOM splitting",
		category: "text",
		group: "fancy",
		status: "done",
		credits: [{ source: "pretext", url: "https://github.com/chenglou/pretext" }],
		tags: ["text", "animation", "reveal", "stagger", "pretext", "typography"],
		props: [
			{ name: "text", type: "string", description: "Text to reveal", required: true },
			{
				name: "font",
				type: "string",
				default: "'600 32px \"Helvetica Neue\", Helvetica, Arial, sans-serif'",
				description: "CSS font shorthand used for both measurement and rendering",
			},
			{
				name: "lineHeight",
				type: "number",
				default: "1.2 × font size",
				description: "Line height in pixels",
			},
			{
				name: "stagger",
				type: "number",
				default: "0.08",
				description: "Delay between lines in seconds",
			},
			{
				name: "duration",
				type: "number",
				default: "0.7",
				description: "Animation duration per line in seconds",
			},
			{ name: "delay", type: "number", default: "0", description: "Initial delay in seconds" },
			{
				name: "once",
				type: "boolean",
				default: "true",
				description: "Animate only on first viewport entry",
			},
			{ name: "class", type: "string", description: "Additional CSS classes" },
		],
	},

	"editorial-engine": {
		name: "EditorialEngine",
		slug: "editorial-engine",
		description:
			"Live magazine layout: multi-column text flowing around draggable orbs with zero DOM reads, powered by pretext",
		category: "text",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "pretext editorial engine", url: "https://chenglou.me/pretext/editorial-engine/" },
		],
		tags: ["text", "layout", "magazine", "columns", "pretext", "interactive", "typography"],
		props: [
			{
				name: "headline",
				type: "string",
				default: "built-in copy",
				description: "Auto-sized headline (largest font size that breaks no word)",
			},
			{
				name: "body",
				type: "string",
				default: "built-in copy",
				description: "Body text, paragraphs separated by blank lines",
			},
			{
				name: "pullquotes",
				type: "string[]",
				default: "built-in quotes",
				description: "Up to two pullquotes embedded in the columns",
			},
			{
				name: "fontFamily",
				type: "string",
				default: "Palatino serif stack",
				description: "Font family stack used for all text",
			},
			{ name: "class", type: "string", description: "Additional CSS classes for the stage" },
		],
	},

	"logo-cloud": {
		name: "LogoCloud",
		slug: "logo-cloud",
		description: "Logo display with animated marquee, static grid, and icon variants",
		category: "data-display",
		group: "fancy",
		status: "done",
		credits: [{ source: "Magic UI", url: "https://magicui.design/docs/components/marquee" }],
		tags: ["logos", "marquee", "brands", "animation", "scrolling"],
		props: [
			{ name: "title", type: "string", description: "Optional title displayed above the logos" },
			{
				name: "logos",
				type: "Logo[]",
				default: "[]",
				description: "Array of logos with name and image path",
			},
			{
				name: "wordmarks",
				type: "Wordmark[]",
				description:
					"StaticLogoCloud only: when provided, renders a static typographic row of wordmarks instead of image logos",
			},
		],
	},

	"direction-aware-hover": {
		name: "DirectionAwareHover",
		slug: "direction-aware-hover",
		description: "Image card with overlay that slides in from the mouse entry direction",
		category: "cards",
		group: "fancy",
		status: "done",
		credits: [
			{
				source: "Aceternity UI",
				url: "https://ui.aceternity.com/components/direction-aware-hover",
			},
		],
		tags: ["card", "hover", "image", "animation", "direction", "interactive"],
		props: [
			{
				name: "imageUrl",
				type: "string",
				description: "URL of the background image",
				required: true,
			},
			{
				name: "imageAlt",
				type: "string",
				default: '"image"',
				description: "Alt text for the image",
			},
			{
				name: "childrenClass",
				type: "string",
				default: '""',
				description: "CSS classes for the overlay content wrapper",
			},
			{
				name: "imageClass",
				type: "string",
				default: '""',
				description: "CSS classes for the image element",
			},
		],
		slots: [{ name: "children", description: "Content shown in the overlay when hovered" }],
	},

	"rainbow-button": {
		name: "RainbowButton",
		slug: "rainbow-button",
		description:
			"Animated button with a rainbow gradient border; on hover or focus a rainbow beam rides around the border with a soft halo. Other native attributes are forwarded to the rendered element",
		category: "buttons",
		group: "fancy",
		status: "done",
		credits: [{ source: "Magic UI", url: "https://magicui.design/docs/components/rainbow-button" }],
		tags: ["button", "animation", "rainbow", "gradient", "cta", "beam", "hover", "glow"],
		props: [
			{ name: "speed", type: "number", default: "2", description: "Animation speed in seconds" },
			{ name: "href", type: "string", description: "Render as anchor element when provided" },
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays the press cue on activation, once the user has enabled sound",
			},
			{
				name: "type",
				type: '"button" | "submit" | "reset"',
				default: '"button"',
				description: "Native button type, ignored when rendered as an anchor",
			},
			{
				name: "disabled",
				type: "boolean",
				description: "Disables the button and suppresses the press cue",
			},
			{
				name: "onclick",
				type: "(event: MouseEvent) => void",
				description:
					"Called once per activation, after the optional sound cue; never while disabled.",
			},
		],
		slots: [{ name: "children", description: "Button label content" }],
	},

	"ripple-button": {
		name: "RippleButton",
		slug: "ripple-button",
		description:
			"Button that answers each click with a ripple of light from the click point, a soft glow and two fine rings spreading out like a wave; on hover a glow follows the pointer with a faint ring pulsing from it",
		category: "buttons",
		group: "fancy",
		status: "done",
		credits: [{ source: "Magic UI", url: "https://magicui.design/docs/components/ripple-button" }],
		tags: ["button", "ripple", "click", "animation", "material"],
		props: [
			{
				name: "rippleColor",
				type: "string",
				default: '"#60a5fa"',
				description: "Colour of the ripple: its glow, its rings and the border tint",
			},
			{
				name: "duration",
				type: "number",
				default: "900",
				description: "Animation duration in milliseconds",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays the press cue on activation, once the user has enabled sound",
			},
			{
				name: "onclick",
				type: "(event: MouseEvent) => void",
				description: "Click handler, called after the press cue when sound is on",
			},
			{
				name: "onpointermove",
				type: "(event: PointerEvent) => void",
				description: "Pointer-move handler, called after the hover highlight is updated",
			},
		],
		slots: [{ name: "children", description: "Button content" }],
	},

	"shimmer-button": {
		name: "ShimmerButton",
		slug: "shimmer-button",
		description:
			"Pill button with a satin sheen: a soft band of light sweeps across the face and lifts the label, then rests; on hover the highlight follows the pointer",
		category: "buttons",
		group: "fancy",
		status: "done",
		credits: [{ source: "Magic UI", url: "https://magicui.design/docs/components/shimmer-button" }],
		tags: ["button", "shimmer", "gradient", "animation", "cta"],
		props: [
			{
				name: "shimmerColor",
				type: "string",
				default: '"#ffffff"',
				description: "Colour of the sheen, rim and hover highlight",
			},
			{
				name: "shimmerSize",
				type: "string",
				default: '"0.05em"',
				description: "Thickness of the rim that catches the sheen",
			},
			{
				name: "borderRadius",
				type: "string",
				default: '"100px"',
				description: "Button border radius",
			},
			{
				name: "shimmerDuration",
				type: "string",
				default: '"3s"',
				description: "Duration of one sheen cycle: the sweep, then a pause",
			},
			{
				name: "background",
				type: "string",
				default: '"rgba(0, 0, 0, 1)"',
				description: "Button background color",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays the press cue on activation, once the user has enabled sound",
			},
			{
				name: "onclick",
				type: "(event: MouseEvent) => void",
				description: "Click handler, called after the press cue when sound is on",
			},
			{
				name: "onpointermove",
				type: "(event: PointerEvent) => void",
				description: "Pointer-move handler, called after the hover highlight is updated",
			},
		],
		slots: [{ name: "children", description: "Button content" }],
	},

	timeline: {
		name: "Timeline",
		slug: "timeline",
		description:
			"Vertical timeline drawn as a light rail: a glowing head travels a hairline track as you scroll, leaving a soft trail and igniting each entry's dot as it arrives.",
		category: "navigation",
		group: "fancy",
		status: "done",
		credits: [{ source: "Aceternity UI", url: "https://ui.aceternity.com/components/timeline" }],
		tags: ["timeline", "scroll", "navigation", "progress", "vertical"],
		props: [
			{
				name: "items",
				type: "TimelineItem[]",
				default: "[]",
				description: "Timeline entries with id and label",
			},
			{ name: "title", type: "string", description: "Heading text" },
			{ name: "description", type: "string", description: "Subheading text" },
			{
				name: "accent",
				type: "string",
				default: "undefined (follows --primary, falls back to oklch(0.7 0.13 285))",
				description:
					"Colour of the travelling head, its trail and the lit dots. Any CSS colour; also settable via the --timeline-accent CSS variable.",
			},
		],
		slots: [
			{
				name: "content",
				description: "Content snippet called for each timeline item, receives the item as argument",
			},
		],
	},

	"bg-stars": {
		name: "StarsBackground",
		slug: "bg-stars",
		description:
			"Three-layer starfield background that scrolls continuously while parallax-shifting in response to cursor movement via spring physics, with stars rendered as box-shadow dots across near, mid, and far depth layers",
		category: "backgrounds",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "Aceternity UI", url: "https://ui.aceternity.com/components/stars-background" },
		],
		tags: ["background", "stars", "parallax", "animation", "space", "mouse"],
		props: [
			{
				name: "factor",
				type: "number",
				default: "0.05",
				description: "Parallax factor for mouse movement",
			},
			{
				name: "speed",
				type: "number",
				default: "50",
				description: "Base animation speed in seconds",
			},
			{
				name: "stiffness",
				type: "number",
				default: "50",
				description: "Spring stiffness for parallax",
			},
			{
				name: "damping",
				type: "number",
				default: "20",
				description: "Spring damping for parallax",
			},
			{ name: "starColor", type: "string", default: '"#fff"', description: "Color of the stars" },
		],
		slots: [{ name: "children", description: "Child content to render over the stars" }],
	},

	"bg-sea": {
		name: "BgSea",
		slug: "bg-sea",
		description:
			"A procedural WebGL sea at dusk: crossing wave trains lit by a crimson sky, black troughs and short glints along the crests, with a gradient fallback without WebGL2.",
		category: "backgrounds",
		group: "fancy",
		status: "done",
		tags: ["background", "sea", "water", "waves", "webgl", "shader", "ocean", "dusk"],
		props: [
			{
				name: "preset",
				type: '"dusk" | "moon" | "noon"',
				default: '"dusk"',
				description: "Named palette: crimson and orange, silver blue, or bright cyan",
			},
			{
				name: "colors",
				type: "Partial<{ trough: string; face: string; accent: string; glint: string }>",
				description:
					"Override palette colours, as #rgb or #rrggbb: trough (deep water), face (lit wave faces), accent (warm sky light), glint (crest highlights)",
			},
			{
				name: "speed",
				type: "number",
				default: "1",
				description: "Time multiplier; 0 holds the sea still",
			},
			{
				name: "choppiness",
				type: "number",
				default: "1",
				description: "Wave steepness, 0 (glassy) to 2 (rough)",
			},
			{ name: "glint", type: "number", default: "1", description: "Crest glints, 0 to 3" },
			{
				name: "tilt",
				type: "number",
				default: "0",
				description: "Horizon tilt in degrees, -8 to 8",
			},
			{
				name: "quality",
				type: '"high" | "medium" | "low"',
				default: '"high"',
				description: "Internal resolution of the sea: full, 0.75 or 0.5 of the canvas",
			},
			{
				name: "paused",
				type: "boolean",
				default: "false",
				description: "Hold the sea still without tearing it down",
			},
			{ name: "seed", type: "number", default: "1", description: "Same seed, same sea" },
			{ name: "time", type: "number", description: "Freeze the sea at this many seconds" },
			{ name: "class", type: "string", description: "Additional CSS classes" },
		],
		slots: [{ name: "children", description: "Content rendered above the sea" }],
	},

	dock: {
		name: "Dock",
		slug: "dock",
		description:
			"Icon dock on a lit glass shelf: icons swell on a smooth cosine curve toward the pointer, a soft pool of light and a brightening edge follow it across the shelf, and a small dot and floor reflection mark the icon underneath.",
		category: "navigation",
		group: "fancy",
		status: "done",
		credits: [{ source: "Magic UI", url: "https://magicui.design/docs/components/dock" }],
		tags: ["dock", "navigation", "launcher", "magnification", "hover", "spotlight"],
		props: [
			{
				name: "magnification",
				type: "number",
				default: "60",
				description: "Maximum icon size in pixels when magnified",
			},
			{
				name: "distance",
				type: "number",
				default: "140",
				description: "Pointer distance over which the magnification falls off (cosine curve)",
			},
			{
				name: "direction",
				type: '"top" | "middle" | "bottom"',
				default: '"middle"',
				description: "Cross-axis alignment of the icons",
			},
			{
				name: "orientation",
				type: '"horizontal" | "vertical"',
				default: '"horizontal"',
				description: "Dock orientation",
			},
			{
				name: "spotlight",
				type: "boolean",
				default: "true",
				description:
					"Soft pool of accent light that follows the pointer inside the shelf, plus a lit shelf edge near the pointer",
			},
			{
				name: "reflection",
				type: "boolean",
				default: "true",
				description:
					"Soft contact shadow (light) / accent glow (dark) ellipse under each icon that grows with it",
			},
			{
				name: "ariaLabel",
				type: "string",
				default: "undefined",
				description: "Accessible name for the toolbar, rendered as aria-label",
			},
		],
		slots: [{ name: "children", description: "DockIcon and DockSeparator elements" }],
	},

	"fireworks-hdr": {
		name: "FireworksHdr",
		slug: "fireworks-hdr",
		description:
			"GPU fireworks background with a deterministic, DOM-free physics core (rockets, peony/willow/ring/glyph shells, sparks, embers, smoke) rendered by a WebGPU engine into a wide-gamut, extended-tone-mapping canvas so bursts and comet trails burn brighter than SDR white on HDR displays, degrading silently through a WebGL2 fallback and a soft-knee SDR path everywhere else",
		category: "effects",
		group: "fancy",
		status: "done",
		tags: ["hdr", "webgpu", "particles", "fireworks", "background"],
		props: [
			{
				name: "palette",
				type: "string[]",
				default: '["#ff2fd6","#a142ff","#3d5bff","#42cfff"]',
				description: "Brand hues (hex); order-independent, sorted cool→warm for the shell sweep",
			},
			{
				name: "hdr",
				type: "boolean",
				default: "true",
				description:
					"Opt into the GPU engine (WebGPU HDR first, then a WebGL2 fallback); when false, no engine boots",
			},
			{
				name: "exposure",
				type: "number",
				default: "2.2",
				description: "Display exposure multiplier, clamped to [1, 4]",
			},
			{
				name: "ambient",
				type: "boolean",
				default: "true",
				description: "Run the ambient auto-scheduler (Poisson-timed background shells)",
			},
			{
				name: "ambientIntensity",
				type: "number",
				default: "0.35",
				description: "Ambient energy [0,1] — scales shell size",
			},
			{
				name: "interactive",
				type: "boolean",
				default: "true",
				description: "Launch a shell toward the pointer on pointerdown",
			},
			{
				name: "quality",
				type: '"auto" | "high" | "mid" | "low"',
				default: '"auto"',
				description: "Particle budget; auto picks from the render level and device pixel ratio",
			},
			{
				name: "respectReducedMotion",
				type: "boolean",
				default: "true",
				description:
					"Force ambient off under prefers-reduced-motion (explicit launches still work)",
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description: "Extra classes on the canvas wrapper",
			},
			{
				name: "ambientShells",
				type: "ShellKind[]",
				description:
					"Restrict the ambient scheduler to these shells, picked uniformly — including the pattern shells 'heart' and 'star'; defaults to a weighted peony/willow/ring mix ('glyph' and 'shape' are ignored, they need caller-supplied points)",
			},
			{
				name: "onReady",
				type: "(handle: FireworksHandle) => void",
				description:
					"Fired when the engine is live with an imperative handle, and again with a fresh handle after a recovered GPU context loss; never fired when no GPU renderer comes up",
			},
			{
				name: "onLost",
				type: "() => void",
				description:
					"Fired once when a GPU context loss could not be recovered; the component has torn itself down and any handle it gave out is inert",
			},
		],
	},

	"fluid-cursor": {
		name: "FluidCursor",
		slug: "fluid-cursor",
		description:
			"Full Navier-Stokes fluid simulation that swirls color in response to cursor and touch movement, running on WebGL2 with a WebGL1 fallback and an optional WebGPU HDR path for wide-gamut, brighter-than-white glow",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "Inspira UI", url: "https://inspira-ui.com/components/cursor/fluid-cursor" },
		],
		tags: ["cursor", "webgl", "fluid", "simulation", "interactive"],
		props: [
			{
				name: "simResolution",
				type: "number",
				default: "128",
				description: "Simulation grid resolution",
			},
			{
				name: "dyeResolution",
				type: "number",
				default: "1440",
				description: "Dye/color buffer resolution",
			},
			{
				name: "captureResolution",
				type: "number",
				default: "512",
				description: "Capture buffer resolution",
			},
			{
				name: "densityDissipation",
				type: "number",
				default: "3.5",
				description: "Rate at which density fades",
			},
			{
				name: "velocityDissipation",
				type: "number",
				default: "2",
				description: "Rate at which velocity fades",
			},
			{ name: "pressure", type: "number", default: "0.1", description: "Pressure solver strength" },
			{
				name: "pressureIterations",
				type: "number",
				default: "20",
				description: "Number of pressure solver iterations",
			},
			{ name: "curl", type: "number", default: "3", description: "Amount of curl/vorticity" },
			{
				name: "splatRadius",
				type: "number",
				default: "0.2",
				description: "Radius of fluid splats",
			},
			{ name: "splatForce", type: "number", default: "6000", description: "Force of fluid splats" },
			{ name: "shading", type: "boolean", default: "true", description: "Enable fluid shading" },
			{
				name: "colorUpdateSpeed",
				type: "number",
				default: "10",
				description: "Speed of color changes",
			},
			{
				name: "backColor",
				type: "ColorRGB | string",
				default: "{ r: 0.5, g: 0, b: 0 }",
				description: "Background color",
			},
			{
				name: "transparent",
				type: "boolean",
				default: "true",
				description: "Transparent background",
			},
			{ name: "fluidColor", type: "string", description: "Override all fluid with a single color" },
			{
				name: "fluidColors",
				type: "string[]",
				description: "Array of colors to cycle through for fluid splats",
			},
			{
				name: "colorIntensity",
				type: "number",
				default: "0.15",
				description: "Intensity of color mixing",
			},
			{
				name: "autoSplat",
				type: "boolean",
				default: "false",
				description: "Automatically create random splats",
			},
			{
				name: "autoSplatInterval",
				type: "number",
				default: "1500",
				description: "Interval between auto-splats in ms",
			},
			{
				name: "interactive",
				type: "boolean",
				default: "true",
				description: "React to mouse/touch input",
			},
			{
				name: "pauseWhenHidden",
				type: "boolean",
				default: "true",
				description: "Pause simulation when tab is hidden",
			},
			{
				name: "splatOnMount",
				type: "boolean",
				default: "false",
				description: "Create a splat on mount",
			},
			{
				name: "allowMultiple",
				type: "boolean",
				default: "false",
				description: "Allow multiple instances simultaneously",
			},
			{
				name: "contained",
				type: "boolean",
				default: "true",
				description: "Confine simulation to parent container",
			},
			{
				name: "hdr",
				type: "boolean",
				default: "false",
				description:
					"Render via the WebGPU HDR engine — wide gamut + brighter-than-white glow on HDR displays. Needs Chrome/Edge 129+ or Safari 26+; falls back to wide-gamut WebGL (Chrome 104+, Safari 16.4+, Firefox 132+), then to standard rendering",
			},
			{
				name: "hdrBoost",
				type: "number",
				default: "1.5",
				description: "Display exposure multiplier in HDR mode, clamped to [1, 4]",
			},
			{
				name: "dither",
				type: "boolean",
				default: "false",
				description:
					"Experimental retro bitmap dithering — pixelates the fluid to a chunky grid and quantizes color with an ordered 4x4 Bayer threshold. Forces the WebGL renderer; hdr is ignored while set",
			},
			{
				name: "ditherPixelSize",
				type: "number",
				default: "3",
				description: "Size of one dithered pixel in CSS pixels, minimum 1",
			},
			{
				name: "ditherLevels",
				type: "number",
				default: "4",
				description: "Color levels per channel in dither mode, clamped to [2, 16]",
			},
		],
	},

	"glow-border": {
		name: "GlowBorder",
		slug: "glow-border",
		description:
			"Liquid-metal ring for a container's edge: two metallic conic fields turning against each other make iridescent reflections flow along a dark chrome border, while a glint rides around it and spills a soft glow; chromatic, silver and gold presets or custom tints",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "Aceternity UI", url: "https://ui.aceternity.com/components/background-gradient" },
			{ source: "metal-fx", url: "https://github.com/Jakubantalik/metal-fx" },
		],
		tags: ["border", "glow", "animation", "gradient", "decoration", "metal", "chrome", "beam"],
		props: [
			{
				name: "preset",
				type: '"chromatic" | "silver" | "gold"',
				default: '"chromatic"',
				description: "Metal palette: iridescent chrome, cool steel or warm gold",
			},
			{
				name: "color",
				type: "string | string[]",
				description:
					"Custom tints for the metal's reflections, woven with neutral metal tones; overrides preset",
			},
			{
				name: "strength",
				type: "number",
				default: "0.8",
				description: "Intensity of the glint and its glow, 0 to 1",
			},
			{
				name: "borderRadius",
				type: "number",
				default: "10",
				description: "Border radius in pixels; the ring also inherits its parent's radius",
			},
			{
				name: "borderWidth",
				type: "number",
				default: "1.5",
				description: "Width of the metal ring in pixels",
			},
			{
				name: "duration",
				type: "number",
				default: "10",
				description:
					"Length of one flow cycle of the metal in seconds; the glint laps in 0.4x that",
			},
			{ name: "class", type: "string", description: "Additional classes on the overlay" },
		],
	},

	"gradient-button": {
		name: "GradientButton",
		slug: "gradient-button",
		description:
			"Dark button with a beam of light that travels around its border and casts a soft coloured glow inside the face; the glow brightens on hover",
		category: "buttons",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "Inspira UI", url: "https://inspira-ui.com/components/buttons/gradient-button" },
		],
		tags: ["button", "gradient", "animation", "rainbow", "border", "beam", "glow", "cta"],
		props: [
			{
				name: "colors",
				type: "string[]",
				default: '["#34d399","#22d3ee","#6366f1","#d946ef","#f43f5e","#f59e0b"]',
				description: "Colours of the beam, spread along its arc",
			},
			{
				name: "duration",
				type: "number",
				default: "3000",
				description: "Time for the beam to travel once around the button, in milliseconds",
			},
			{
				name: "borderWidth",
				type: "number",
				default: "1.5",
				description: "Width of the lit border in pixels",
			},
			{
				name: "borderRadius",
				type: "number",
				default: "12",
				description: "Border radius in pixels",
			},
			{
				name: "blur",
				type: "number",
				default: "4",
				description: "Softness of the glow the beam casts inside the button, in pixels",
			},
			{
				name: "bgColor",
				type: "string",
				default: '"#161616"',
				description: "Background color of the button face",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays the press cue on activation, once the user has enabled sound",
			},
			{
				name: "onclick",
				type: "(event: MouseEvent) => void",
				description: "Click handler, called after the press cue when sound is on",
			},
		],
		slots: [{ name: "children", description: "Button content" }],
	},

	"interactive-hover-button": {
		name: "InteractiveHoverButton",
		slug: "interactive-hover-button",
		description:
			"Button whose dot opens into a circle that fills it on hover, while the label rolls up and out and returns with an arrow",
		category: "buttons",
		group: "fancy",
		status: "done",
		credits: [
			{
				source: "Magic UI",
				url: "https://magicui.design/docs/components/interactive-hover-button",
			},
		],
		tags: ["button", "hover", "animation", "interactive", "reveal"],
		props: [
			{
				name: "text",
				type: "string",
				default: '"Button"',
				description: "Button label text (used when children slot is not provided)",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays the press cue on activation, once the user has enabled sound",
			},
			{
				name: "onclick",
				type: "(event: MouseEvent) => void",
				description: "Click handler, called after the press cue when sound is on",
			},
		],
		slots: [{ name: "children", description: "Button content (overrides text prop)" }],
	},

	"sun-switch": {
		name: "SunSwitch",
		slug: "sun-switch",
		description:
			"A theme switch drawn as a pixel sun. Hover it for a lens on its true colours; click it and the new theme spreads from the sun in a dithered, grid-aligned wave.",
		category: "buttons",
		group: "fancy",
		status: "done",
		tags: ["switch", "theme", "dark mode", "pixel", "dither", "view transition", "canvas"],
		props: [
			{
				name: "checked",
				type: "boolean",
				default: "true",
				description: "Day (true) or night (false). Bindable.",
			},
			{
				name: "onCheckedChange",
				type: "(checked: boolean) => void",
				description:
					"Called with the new value from inside the view transition's update callback. Flip your theme here; the component never changes classes on the document. Flip the theme synchronously: the new snapshot is taken as soon as it returns.",
			},
			{
				name: "radius",
				type: "number",
				default: "10",
				description: "Sun radius in cells. The canvas is 2 × radius + 1 cells square.",
			},
			{
				name: "cell",
				type: "number",
				default: "5",
				description: "Grid pitch in CSS pixels, shared by the sun, the wave front and its halo.",
			},
			{
				name: "dot",
				type: "number",
				default: "4",
				description: "Size of each square dot in CSS pixels (at most `cell`).",
			},
			{
				name: "palette",
				type: "[string, string, string, string]",
				default: "SUN_PALETTE",
				description:
					"Four colours from the top of the sun to the bottom. The halo reuses them: densest rim in the last colour, sparse fringe in the first.",
			},
			{
				name: "ink",
				type: "string",
				default: '"currentColor"',
				description:
					"Monochrome colour of the night sun and the horizon outside the lens. Resolved from the computed colour of the button, so it follows the theme.",
			},
			{
				name: "nightAlpha",
				type: "number",
				default: "0.42",
				description: "Opacity of the ink sun at night.",
			},
			{
				name: "horizon",
				type: "boolean",
				default: "true",
				description: "Draws a few sparse rows of dots under the sun for the lens to reveal.",
			},
			{
				name: "lens",
				type: "boolean",
				default: "true",
				description:
					"On hover, a soft circular lens follows the pointer and shows the true colours under it.",
			},
			{
				name: "lensRadius",
				type: "number",
				default: "7",
				description: "Lens radius in cells; about two thirds of the sun reads best.",
			},
			{
				name: "mode",
				type: '"document" | "contained"',
				default: '"document"',
				description:
					"`document` runs the wave as a view transition over the whole page. `contained` paints it over `scope` only, with a sheet of the old colour that the wave cuts away.",
			},
			{
				name: "scope",
				type: "HTMLElement | null",
				description:
					"The element the wave covers in contained mode. It needs `position: relative` and `overflow: hidden`.",
			},
			{
				name: "fill",
				type: "string",
				description:
					"Colour of the old-state sheet in contained mode and browsers without view transitions. Defaults to the first opaque background found from `scope` (or the body) upwards.",
			},
			{
				name: "duration",
				type: "number",
				default: "1300",
				description: "Duration of the wave in milliseconds (ease in-out cubic).",
			},
			{
				name: "haloCells",
				type: "number",
				default: "9",
				description: "Thickness of the dithered halo that leads the wave front, in cells.",
			},
			{
				name: "hdr",
				type: "boolean",
				default: "true",
				description:
					"On HDR displays with WebGPU, redraws the sun and the wave halo as hard squares brighter than SDR white. Elsewhere nothing is created.",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays the toggle cue (on for day, off for night) through the sound controller, once the user has enabled sound.",
			},
			{
				name: "label",
				type: "string",
				default: '"Day mode"',
				description: "Accessible name of the switch. Its checked state is announced as on or off.",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Blocks interaction.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes on the button.",
			},
		],
	},

	marquee: {
		name: "Marquee",
		slug: "marquee",
		description:
			"An eased conveyor of repeated content that dissolves into soft edge fades and, on hover or focus, brakes smoothly to a stop and pulls away again instead of freezing.",
		category: "layout",
		group: "fancy",
		status: "done",
		credits: [{ source: "Magic UI", url: "https://magicui.design/docs/components/marquee" }],
		tags: [
			"marquee",
			"scrolling",
			"animation",
			"layout",
			"infinite",
			"edge fade",
			"web animations",
		],
		props: [
			{
				name: "reverse",
				type: "boolean",
				default: "false",
				description: "Reverse the scroll direction",
			},
			{
				name: "pauseOnHover",
				type: "boolean",
				default: "false",
				description: "Ease the conveyor to a stop while hovered or focused, and back up on leave",
			},
			{
				name: "vertical",
				type: "boolean",
				default: "false",
				description: "Scroll vertically instead of horizontally",
			},
			{
				name: "repeat",
				type: "number",
				default: "4",
				description: "Number of times to repeat children for seamless loop",
			},
			{
				name: "fade",
				type: "boolean",
				default: "true",
				description:
					"Dissolve items at both edges with an eased gradient mask (width via --marquee-fade, default 12%)",
			},
			{
				name: "speed",
				type: "number",
				default: "1",
				description: "Speed multiplier on top of --duration (2 = twice as fast)",
			},
			{
				name: "ReviewCard.img",
				type: "string",
				description: "Avatar image URL",
			},
			{
				name: "ReviewCard.name",
				type: "string",
				description: "Reviewer's name",
			},
			{
				name: "ReviewCard.username",
				type: "string",
				description: "Reviewer's handle, shown under the name",
			},
			{
				name: "ReviewCard.body",
				type: "string",
				description: "Text of the review",
			},
		],
		slots: [{ name: "children", description: "Content to repeat and scroll" }],
	},

	meteors: {
		name: "Meteors",
		slug: "meteors",
		description:
			"Meteor shower in depth: seeded meteors with glowing heads and tapering tails fall diagonally in parallax (near ones larger, brighter and faster), fading in and burning out, a few flaring before they go",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [{ source: "Magic UI", url: "https://magicui.design/docs/components/meteors" }],
		tags: ["animation", "meteors", "particles", "decoration", "space", "shooting stars"],
		props: [
			{ name: "count", type: "number", default: "20", description: "Number of meteors to render" },
			{
				name: "angle",
				type: "number",
				default: "215",
				description: "Direction of travel in degrees (215 = down and to the right)",
			},
			{ name: "speed", type: "number", default: "1", description: "Speed multiplier" },
			{
				name: "color",
				type: "string",
				description:
					"Head and tail colour; defaults to pale blue-white on dark pages and slate on light ones",
			},
			{
				name: "seed",
				type: "number",
				default: "1",
				description: "Seed for the field; same seed, same shower on server and client",
			},
			{ name: "class", type: "string", description: "Additional CSS classes on each meteor" },
		],
	},

	"flickering-grid": {
		name: "FlickeringGrid",
		slug: "flickering-grid",
		description:
			"Canvas grid of squares that flicker in and out of opacity at random each frame, pausing automatically via IntersectionObserver when scrolled off-screen and resizing to fit its container via ResizeObserver",
		category: "backgrounds",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "Magic UI", url: "https://magicui.design/docs/components/flickering-grid" },
		],
		tags: ["background", "grid", "canvas", "animation", "pattern"],
		props: [
			{
				name: "squareSize",
				type: "number",
				default: "4",
				description: "Size of each grid square in pixels",
			},
			{
				name: "gridGap",
				type: "number",
				default: "6",
				description: "Gap between squares in pixels",
			},
			{
				name: "flickerChance",
				type: "number",
				default: "0.3",
				description: "Probability of a square changing opacity each second (0-1)",
			},
			{
				name: "color",
				type: "string",
				default: '"currentColor"',
				description:
					"Color of the squares: a hex string, or currentColor to follow the text colour",
			},
			{
				name: "maxOpacity",
				type: "number",
				default: "0.3",
				description: "Maximum opacity of squares (0-1)",
			},
			{
				name: "width",
				type: "number",
				description: "Fixed width in pixels (defaults to container width)",
			},
			{
				name: "height",
				type: "number",
				description: "Fixed height in pixels (defaults to container height)",
			},
		],
	},
	"datamosh-transition": {
		name: "DatamoshTransition",
		slug: "datamosh-transition",
		description:
			"Page-transition overlay that looks like a corrupted video decode: a fixed grid of columns, narrow on the left and wide on the right, fills with flat blocks of saturated colour that fall, snap open through the middle of the frame and squeeze shut again; cover() drops the columns over the page right to left and reveal() lets them fall away, both as promises for any router's navigation hook",
		category: "effects",
		group: "fancy",
		status: "done",
		tags: [
			"page transition",
			"route",
			"navigation",
			"overlay",
			"canvas",
			"datamosh",
			"glitch",
			"columns",
		],
		props: [
			{
				name: "colors",
				type: '"broadcast" | "sunset" | "thermal" | "mono" | "acid" | string[]',
				default: '"broadcast"',
				description:
					"Palette preset or colour list, hex or rgb(); the lightest and darkest colours recur most often",
			},
			{
				name: "variant",
				type: '"curtain" | "rise" | "split" | "interlace"',
				default: '"curtain"',
				description:
					"Shape of the cover: drop from the top, climb from the bottom, open from the centre line, or alternate curtain and rise per column",
			},
			{
				name: "sweep",
				type: '"right" | "left" | "center" | "edges" | "random"',
				default: '"right"',
				description:
					"Order the columns move in: from the right, from the left, out from the middle, in from both sides, or a seeded shuffle",
			},
			{
				name: "source",
				type: "string | HTMLImageElement | HTMLCanvasElement",
				description:
					"Picture to decode: tiles take their colours from it, auto-levelled and saturated, instead of the palette; URLs must be same-origin or CORS-enabled",
			},
			{
				name: "seed",
				type: "number",
				default: "1",
				description: "Seed for the colour order; same seed, same strip",
			},
			{
				name: "columns",
				type: "number",
				default: "11",
				description: "Number of columns",
			},
			{
				name: "power",
				type: "number",
				default: "1.65",
				description:
					"Column edge exponent: 1 is a uniform grid, higher widens the columns to the right",
			},
			{
				name: "tiles",
				type: "number",
				default: "15",
				description: "Tiles per column stack, forced odd so one tile takes the centre",
			},
			{
				name: "coverDuration",
				type: "number",
				default: "380",
				description: "Time for one column to cover, in ms",
			},
			{
				name: "revealDuration",
				type: "number",
				default: "480",
				description: "Time for one column to clear, in ms",
			},
			{
				name: "stagger",
				type: "number",
				default: "28",
				description: "Delay between neighbouring columns in ms, rightmost first",
			},
			{
				name: "speed",
				type: "number",
				default: "1",
				description: "Speed of the falling tiles",
			},
			{
				name: "contained",
				type: "boolean",
				default: "false",
				description: "Fill the positioned parent instead of the viewport",
			},
			{
				name: "zIndex",
				type: "number",
				default: "9999",
				description: "Stacking order of the overlay",
			},
			{
				name: "phase",
				type: '"idle" | "covering" | "covered" | "revealing"',
				default: '"idle"',
				description: "Current phase; bindable, read-only",
			},
			{
				name: "oncovered",
				type: "() => void",
				description: "Called once the page is fully covered",
			},
			{
				name: "onrevealed",
				type: "() => void",
				description: "Called once the page is fully revealed",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable overlay element",
			},
			{ name: "class", type: "string", description: "Additional classes on the overlay" },
		],
	},

	"pixel-scene": {
		name: "PixelScene",
		slug: "pixel-scene",
		description:
			"An animated pixel-art landscape on a dot grid: sparse ink dots at rest, full colour under a round lens that follows the pointer, separate day and night palettes, and on HDR displays lit windows, stars and the sun drawn as squares brighter than SDR white. Four scenes: alpine, meadow, sea and mountains.",
		category: "effects",
		group: "fancy",
		status: "done",
		tags: ["pixel", "dither", "canvas", "scene", "lens", "hdr", "landscape"],
		props: [
			{
				name: "scene",
				type: '"alpine" | "meadow" | "sea" | "mountains"',
				default: '"alpine"',
				description: "Which landscape to paint.",
			},
			{
				name: "night",
				type: "boolean",
				default: "false",
				description:
					"Night palette: stars, moonlit snow, lit windows. The component never changes it; toggle it from your own click or theme.",
			},
			{
				name: "cell",
				type: "number",
				default: "5",
				description:
					"Grid pitch in CSS pixels. Very large boxes use a coarser pitch so a frame stays under about 72 000 cells.",
			},
			{
				name: "dot",
				type: "number",
				default: "4",
				description: "Edge of each square dot in CSS pixels (at most `cell`).",
			},
			{
				name: "lens",
				type: "boolean",
				default: "true",
				description:
					"Shows the picture in full colour under a round lens that follows the pointer.",
			},
			{
				name: "lensRadius",
				type: "number",
				default: "21",
				description: "Lens radius in cells. Its rim is dithered on the grid.",
			},
			{
				name: "hdr",
				type: "boolean",
				default: "true",
				description:
					"On a display that reports HDR, redraws the sun, windows, stars and the lens in a WebGPU layer brighter than SDR white. Elsewhere nothing is created.",
			},
			{
				name: "hdrLook",
				type: '"calibrated" | "vivid"',
				default: '"calibrated"',
				description:
					"HDR rendering: calibrated levels (glow 1 is the SDR dot, sRGB), or vivid, a hotter, wider-gamut look (display-p3) with lamps at the panel peak.",
			},
			{
				name: "ink",
				type: "string",
				default: '"currentColor"',
				description:
					"Colour of the resting dots outside the lens. Resolved on the host, so it follows the theme.",
			},
			{
				name: "paused",
				type: "boolean",
				default: "false",
				description: "Freezes clouds, birds and lights; the lens still follows the pointer.",
			},
			{
				name: "wave",
				type: "boolean",
				default: "true",
				description:
					"Plays a change of `night` as a dithered wave spreading from the sun (or moon), led by a halo that glows on HDR displays. Off under reduced motion.",
			},
			{
				name: "surfaces",
				type: "readonly [day: string, night: string]",
				default: "—",
				description:
					"Background painted by the scene for each theme; the wave carries it from one to the other. Without it the canvas is transparent.",
			},
			{
				name: "inks",
				type: "readonly [day: string, night: string]",
				default: "—",
				description: "Dot colour for each theme, swapped by the wave. Overrides `ink`.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional classes on the host. Give it a height.",
			},
		],
		slots: [
			{
				name: "children",
				description:
					"Copy rendered above the picture. Keep it in the top-left corner, which every scene leaves open.",
			},
		],
	},

	"mosaic-glow": {
		name: "MosaicGlow",
		slug: "mosaic-glow",
		description:
			"Canvas mosaic of small tiles on a dark surface where a soft halo follows the cursor with a lag, lighting tiles to random gold intensities that decay into a comet trail, with an additive bloom over the gaps, a glassy per-tile highlight, ambient flicker and an autonomous drift when idle",
		category: "backgrounds",
		group: "fancy",
		status: "done",
		tags: [
			"canvas",
			"grid",
			"mosaic",
			"glow",
			"cursor",
			"halo",
			"trail",
			"background",
			"interactive",
		],
		slots: [
			{
				name: "children",
				description: "Content rendered above the canvas; give the host a height",
			},
		],
		props: [
			{
				name: "hdr",
				type: "boolean",
				default: "true",
				description:
					"On a display that reports HDR, adds the light above SDR white in a WebGPU layer with extended tone mapping: the hottest tiles peak around 1000 nits and the halo gets a hot core. Elsewhere nothing starts and the mosaic is unchanged",
			},
			{ name: "tileSize", type: "number", default: "18", description: "Tile edge in CSS px" },
			{ name: "gap", type: "number", default: "2", description: "Gap between tiles in CSS px" },
			{
				name: "color",
				type: "string",
				default: '"#f2c318"',
				description: "Halo and tile colour, hex or rgb()",
			},
			{
				name: "background",
				type: "string",
				default: '"#0a0a0a"',
				description: "Surface colour behind the tiles, hex or rgb()",
			},
			{ name: "radius", type: "number", default: "170", description: "Halo radius in CSS px" },
			{
				name: "intensity",
				type: "number",
				default: "1",
				description: "Overall brightness of lit tiles, 0 to 1",
			},
			{
				name: "trail",
				type: "number",
				default: "0.6",
				description: "How long lit tiles linger after the halo moves on, 0 to 1",
			},
			{
				name: "smoothing",
				type: "number",
				default: "0.15",
				description: "Pointer lag, 0 (instant) to 1 (very laggy)",
			},
			{
				name: "noise",
				type: "number",
				default: "0.7",
				description: "Spread of per-tile random brightness inside the halo, 0 to 1",
			},
			{
				name: "ambient",
				type: "number",
				default: "0.35",
				description: "Visibility of the random faint tiles outside the halo, 0 to 1",
			},
			{
				name: "flicker",
				type: "boolean",
				default: "true",
				description: "Slowly re-roll the faint tiles over time",
			},
			{
				name: "idle",
				type: '"drift" | "none"',
				default: '"drift"',
				description:
					"With no pointer for 1.5s: drift wanders the halo on a slow path, none switches it off",
			},
			{
				name: "interactive",
				type: "boolean",
				default: "true",
				description: "Follow the pointer. Off leaves only the idle behaviour",
			},
			{
				name: "seed",
				type: "number",
				default: "1",
				description: "Seed for the per-tile randomness; same seed, same mosaic",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable host element",
			},
			{ name: "class", type: "string", description: "Additional classes on the host" },
		],
	},

	"neon-border": {
		name: "NeonBorder",
		slug: "neon-border",
		description:
			"Two-colour neon tube around its content: two beams with white-hot cores chase each other along a faint tube, their glow spilling inside and outside the edge, humming slowly after a flicker on ignition",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "Magic UI", url: "https://magicui.design/docs/components/neon-gradient-card" },
		],
		tags: ["border", "neon", "glow", "animation", "gradient", "decoration"],
		props: [
			{ name: "color1", type: "string", default: '"#0496ff"', description: "First neon color" },
			{ name: "color2", type: "string", default: '"#ff0a54"', description: "Second neon color" },
			{
				name: "animationType",
				type: '"none" | "half" | "full"',
				default: '"half"',
				description:
					"How much of the tube is lit: none (two lit corners, static), half (two short beams chasing), full (two long beams that nearly close the ring)",
			},
			{
				name: "duration",
				type: "number",
				default: "6",
				description: "Time for the beams to travel once around, in seconds",
			},
		],
		slots: [
			{ name: "children", description: "Content to display inside the neon border container" },
		],
	},

	"colourful-text": {
		name: "ColourfulText",
		slug: "colourful-text",
		description:
			"Per-character text animation where each glyph transitions to a new color from a shuffled palette, staggered across characters and reshuffling automatically every 5 seconds using pure CSS transitions",
		category: "text",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "Aceternity UI", url: "https://ui.aceternity.com/components/colourful-text" },
		],
		tags: ["text", "animation", "color", "gradient", "typography"],
		props: [
			{ name: "text", type: "string", description: "Text to animate", required: true },
			{
				name: "colors",
				type: "string[]",
				default: "[10 preset colors]",
				description: "Array of colors to cycle through",
			},
			{
				name: "startColor",
				type: "string",
				default: '"rgb(255, 255, 255)"',
				description: "Initial color before animation",
			},
			{
				name: "duration",
				type: "number",
				default: "0.5",
				description: "Transition duration in seconds for each character",
			},
		],
	},

	"flip-words": {
		name: "FlipWords",
		slug: "flip-words",
		description: "Cycling word animation with per-letter fade-in and blur effects",
		category: "text",
		group: "fancy",
		status: "done",
		credits: [{ source: "Aceternity UI", url: "https://ui.aceternity.com/components/flip-words" }],
		tags: ["text", "animation", "words", "cycling", "typography", "blur"],
		props: [
			{
				name: "words",
				type: "string[]",
				description: "Array of words to cycle through",
				required: true,
			},
			{
				name: "duration",
				type: "number",
				default: "3000",
				description: "Time each word stays visible in ms",
			},
		],
	},

	"hyper-text": {
		name: "HyperText",
		slug: "hyper-text",
		description:
			"Text that scrambles into random uppercase letters and resolves character-by-character back to the original on hover, with a staggered per-letter reveal and an optional animate-on-load mode",
		category: "text",
		group: "fancy",
		status: "done",
		credits: [{ source: "Magic UI", url: "https://magicui.design/docs/components/hyper-text" }],
		tags: ["text", "animation", "scramble", "hover", "glitch", "typography"],
		props: [
			{ name: "text", type: "string", description: "Text to display and scramble", required: true },
			{
				name: "duration",
				type: "number",
				default: "800",
				description: "Total animation duration in ms",
			},
			{
				name: "animateOnLoad",
				type: "boolean",
				default: "false",
				description: "Whether to animate on initial load",
			},
		],
	},

	"letter-pullup": {
		name: "LetterPullup",
		slug: "letter-pullup",
		description: "Staggered letter pull-up animation with wave entrance effect",
		category: "text",
		group: "fancy",
		status: "done",
		credits: [{ source: "Magic UI", url: "https://magicui.design/docs/components/letter-pullup" }],
		tags: ["text", "animation", "letters", "stagger", "entrance", "typography"],
		props: [
			{
				name: "words",
				type: "string",
				description: "Text to animate (each character gets its own animation)",
				required: true,
			},
			{
				name: "delay",
				type: "number",
				default: "0.05",
				description: "Delay between each letter animation in seconds",
			},
		],
	},

	"number-ticker": {
		name: "NumberTicker",
		slug: "number-ticker",
		description: "Animated number counter with easing, triggered on viewport entry",
		category: "text",
		group: "fancy",
		status: "done",
		credits: [{ source: "Magic UI", url: "https://magicui.design/docs/components/number-ticker" }],
		tags: ["text", "counter", "animation", "number", "scroll", "statistics"],
		props: [
			{ name: "value", type: "number", default: "0", description: "Target number to animate to" },
			{
				name: "direction",
				type: '"up" | "down"',
				default: '"up"',
				description: 'Animation direction: "up" counts 0→value, "down" counts value→0',
			},
			{
				name: "duration",
				type: "number",
				default: "1000",
				description: "Animation duration in ms",
			},
			{
				name: "delay",
				type: "number",
				default: "0",
				description: "Delay before animation starts in ms",
			},
			{
				name: "decimalPlaces",
				type: "number",
				default: "0",
				description: "Number of decimal places to display",
			},
		],
	},

	"sparkles-text": {
		name: "SparklesText",
		slug: "sparkles-text",
		description:
			"Text overlaid with small SVG star sparkles that scale, rotate, and fade in a continuous loop, each one regenerating at a random position once its lifespan expires, cycling between two configurable colors",
		category: "text",
		group: "fancy",
		status: "done",
		credits: [{ source: "Aceternity UI", url: "https://ui.aceternity.com/components/sparkles" }],
		tags: ["text", "sparkles", "animation", "stars", "decoration", "typography"],
		props: [
			{ name: "text", type: "string", description: "Text to display", required: true },
			{
				name: "sparklesCount",
				type: "number",
				default: "10",
				description: "Number of sparkle stars",
			},
			{
				name: "colors",
				type: "{ first: string; second: string }",
				default: '{ first: "#9E7AFF", second: "#FE8BBB" }',
				description: "Two colors for sparkle stars",
			},
		],
	},

	"box-reveal": {
		name: "BoxReveal",
		slug: "box-reveal",
		description:
			"Reveal animation where a solid color box slides left to right across content on viewport entry, unveiling it as it fades up into place underneath, triggered once via IntersectionObserver",
		category: "text",
		group: "fancy",
		status: "done",
		credits: [{ source: "Magic UI", url: "https://magicui.design/docs/components/box-reveal" }],
		tags: ["text", "animation", "reveal", "scroll", "entrance"],
		props: [
			{
				name: "color",
				type: "string",
				default: '"#5046e6"',
				description: "Color of the reveal box",
			},
			{
				name: "duration",
				type: "number",
				default: "0.5",
				description: "Animation duration in seconds",
			},
			{
				name: "delay",
				type: "number",
				default: "0.25",
				description: "Delay before animation starts in seconds",
			},
		],
		slots: [{ name: "children", description: "Content to reveal" }],
	},

	"card-3d": {
		name: "Card3D",
		slug: "card-3d",
		description: "Interactive 3D perspective card with depth effects on child elements",
		category: "cards",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "Aceternity UI", url: "https://ui.aceternity.com/components/3d-card-effect" },
		],
		tags: ["card", "3d", "perspective", "hover", "animation", "interactive"],
		props: [
			{
				name: "containerClass",
				type: "string",
				default: '""',
				description: "CSS classes for the outer perspective wrapper",
			},
		],
		slots: [{ name: "children", description: "CardBody and CardItem elements" }],
	},

	"card-spotlight": {
		name: "CardSpotlight",
		slug: "card-spotlight",
		description:
			"Card whose radial-gradient spotlight tracks the cursor as it moves inside, fading in on hover and parking itself off-canvas when the pointer leaves, with configurable gradient size, color, and opacity",
		category: "cards",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "Aceternity UI", url: "https://ui.aceternity.com/components/card-spotlight" },
		],
		tags: ["card", "spotlight", "mouse", "gradient", "interactive", "hover"],
		props: [
			{
				name: "slotClass",
				type: "string",
				default: '""',
				description: "CSS classes for the inner content wrapper",
			},
			{
				name: "gradientSize",
				type: "number",
				default: "200",
				description: "Size of the spotlight gradient in pixels",
			},
			{
				name: "gradientColor",
				type: "string",
				default: '"#262626"',
				description: "Color of the spotlight gradient",
			},
			{
				name: "gradientOpacity",
				type: "number",
				default: "0.8",
				description: "Opacity of the spotlight gradient",
			},
		],
		slots: [{ name: "children", description: "Card content" }],
	},

	"bento-grid": {
		name: "BentoGrid",
		slug: "bento-grid",
		description:
			"Grid of framed tiles, each a hairline frame around a softly top-lit panel, where an accent glow rises from below on hover while the content lifts and the call to action slides in, and the tiles fade up in a stagger the first time the grid scrolls into view.",
		category: "cards",
		group: "fancy",
		status: "done",
		credits: [{ source: "Aceternity UI", url: "https://ui.aceternity.com/components/bento-grid" }],
		tags: ["grid", "layout", "bento", "cards", "dashboard"],
		props: [
			{
				name: "class",
				type: "string",
				default: "''",
				description: "Additional grid classes",
			},
			{
				name: "reveal",
				type: "boolean",
				default: "true",
				description: "Tiles fade up in a short stagger the first time the grid scrolls into view",
			},
			{
				name: "accent",
				type: "string",
				default: "undefined",
				description:
					"Colour of the hover glow, the lit bottom edge, the icon ring and the CTA arrow; writes --bento-accent (falls back to #8e9cff)",
			},
			{
				name: "BentoGridItem.class",
				type: "string",
				default: '""',
				description: "Additional classes for the tile",
			},
			{
				name: "BentoGridItem.header",
				type: "Snippet",
				description: "Snippet rendered at the top of the tile, typically an image or visual",
			},
			{
				name: "BentoGridItem.icon",
				type: "Snippet",
				description: "Snippet for the tile's icon",
			},
			{
				name: "BentoGridItem.title",
				type: "Snippet",
				description: "Snippet for the tile's title",
			},
			{
				name: "BentoGridItem.description",
				type: "Snippet",
				description: "Snippet for the tile's description",
			},
			{
				name: "BentoGridCard.name",
				type: "string",
				description: "Title of the card",
			},
			{
				name: "BentoGridCard.description",
				type: "string",
				description: "Short text under the title",
			},
			{
				name: "BentoGridCard.href",
				type: "string",
				description: "Link target of the call to action",
			},
			{
				name: "BentoGridCard.cta",
				type: "string",
				description: "Label of the call to action",
			},
			{
				name: "BentoGridCard.class",
				type: "string",
				default: '""',
				description: "Additional classes for the card",
			},
			{
				name: "BentoGridCard.icon",
				type: "Snippet",
				description: "Snippet for the card's icon",
			},
			{
				name: "BentoGridCard.background",
				type: "Snippet",
				description: "Snippet rendered behind the card's content",
			},
		],
		slots: [{ name: "children", description: "BentoGridItem components to arrange in the grid" }],
	},

	"flip-card": {
		name: "FlipCard",
		slug: "flip-card",
		description:
			"Card that flips in 3D to reveal its back, on hover (plus focus and tap) or as a click toggle; it lifts and lands with a slight overshoot, keeps turning the way the pointer travels, and its faces catch a sweeping sheen and shade edge-on",
		category: "cards",
		group: "fancy",
		status: "done",
		tags: ["card", "flip", "3d", "hover", "click", "toggle", "animation", "interactive"],
		props: [
			{
				name: "rotate",
				type: '"x" | "y"',
				default: '"y"',
				description: "Axis of rotation for the flip effect",
			},
			{
				name: "trigger",
				type: '"hover" | "click"',
				default: '"hover"',
				description:
					"Hover flips on pointer hover, keyboard focus and tap; click makes the card a toggle button (click, tap, Enter, Space)",
			},
			{
				name: "flipped",
				type: "boolean",
				default: "false",
				description: "Whether the back is showing. Bindable",
			},
			{
				name: "onflip",
				type: "(flipped: boolean) => void",
				description: "Called with the new state after every flip",
			},
			{
				name: "duration",
				type: "number",
				default: "700",
				description: "Length of one flip in milliseconds",
			},
			{
				name: "glare",
				type: "boolean",
				default: "true",
				description: "Light the faces as they turn: a sweeping sheen and an edge-on shade",
			},
			{ name: "label", type: "string", description: "Accessible name for the card" },
			{
				name: "class",
				type: "string",
				description: "Additional classes; size the card here (default h-72 w-56)",
			},
		],
		slots: [
			{ name: "children", description: "Front face content" },
			{ name: "back", description: "Back face content" },
		],
	},

	book: {
		name: "Book",
		slug: "book",
		description: "3D book component with cover, spine, and back face that opens on hover",
		category: "cards",
		group: "fancy",
		status: "done",
		credits: [{ source: "Inspira UI", url: "https://inspira-ui.com/components/cards/book" }],
		tags: ["card", "book", "3d", "hover", "animation"],
		props: [
			{
				name: "duration",
				type: "number",
				default: "1000",
				description: "Hover animation duration in ms",
			},
			{
				name: "color",
				type: "BookColor",
				default: '"zinc"',
				description: "Color theme for the book cover gradient",
			},
			{
				name: "isStatic",
				type: "boolean",
				default: "false",
				description: "Show book in open position without hover animation",
			},
			{ name: "size", type: "BookSize", default: '"md"', description: "Size variant of the book" },
			{ name: "radius", type: "BookRadius", default: '"md"', description: "Border radius variant" },
			{
				name: "shadowSize",
				type: "BookShadowSize",
				default: '"lg"',
				description: "Drop shadow size variant",
			},
		],
		slots: [{ name: "children", description: "Content rendered on the book cover (front face)" }],
	},

	"glare-card": {
		name: "GlareCard",
		slug: "glare-card",
		description: "Holographic trading card effect with mouse-tracking glare and rainbow foil",
		category: "cards",
		group: "fancy",
		status: "done",
		credits: [{ source: "Aceternity UI", url: "https://ui.aceternity.com/components/glare-card" }],
		tags: ["card", "glare", "holographic", "mouse", "3d", "foil", "interactive"],
		slots: [
			{ name: "children", description: "Card content rendered inside the holographic surface" },
		],
	},

	"text-reveal-card": {
		name: "TextRevealCard",
		slug: "text-reveal-card",
		description: "Card that reveals text on horizontal mouse drag with animated star particles",
		category: "cards",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "Aceternity UI", url: "https://ui.aceternity.com/components/text-reveal-card" },
		],
		tags: ["card", "text", "reveal", "drag", "interactive", "particles"],
		props: [
			{
				name: "starsCount",
				type: "number",
				default: "130",
				description: "Number of star particles in the background",
			},
			{
				name: "starsClass",
				type: "string",
				default: '""',
				description: "CSS classes for the stars container",
			},
		],
		slots: [
			{ name: "children", description: "Content rendered above the reveal area (e.g., title)" },
			{ name: "text", description: "Text shown in the revealed layer (dragged to reveal)" },
			{ name: "revealText", description: "Text visible in the background star layer" },
		],
	},

	"container-scroll": {
		name: "ContainerScroll",
		slug: "container-scroll",
		description:
			"Scroll-driven aperture: the card opens from a bright seam as it enters the viewport while its content settles into focus and the title blurs away, with no 3D tilt",
		category: "layout",
		group: "fancy",
		status: "done",
		credits: [
			{
				source: "Aceternity UI",
				url: "https://ui.aceternity.com/components/container-scroll-animation",
			},
		],
		tags: ["layout", "scroll", "animation", "aperture", "reveal"],
		props: [
			{
				name: "accent",
				type: "string",
				default: "undefined (soft blue #8fb2ff via --cs-accent)",
				description: "Seam colour; its white-hot core is mixed from it",
			},
			{
				name: "accentSecondary",
				type: "string",
				default: "undefined (soft lilac #c3b1ff via --cs-accent-2)",
				description: "Second seam tint, blended towards the ends of the seam and lips",
			},
		],
		slots: [
			{
				name: "titleContent",
				description: "Header/title content that blurs and fades as the card opens",
			},
			{
				name: "cardContent",
				description: "Content revealed through the aperture; settles from a slight zoom into focus",
			},
		],
	},

	"container-text-flip": {
		name: "ContainerTextFlip",
		slug: "container-text-flip",
		description: "Text container that cycles through words with per-character blur animation",
		category: "text",
		group: "fancy",
		status: "done",
		credits: [{ source: "Inspira UI", url: "https://inspira-ui.com/components/text/text-flip" }],
		tags: ["text", "animation", "words", "cycling", "blur", "typography"],
		props: [
			{
				name: "words",
				type: "string[]",
				default: '["better","modern","beautiful","awesome"]',
				description: "Array of words to cycle through",
			},
			{
				name: "interval",
				type: "number",
				default: "3000",
				description: "Time between word changes in ms",
			},
			{
				name: "animationDuration",
				type: "number",
				default: "700",
				description: "Per-character animation duration in ms",
			},
			{
				name: "textClass",
				type: "string",
				default: '""',
				description: "CSS classes for the text content span",
			},
		],
	},

	focus: {
		name: "Focus",
		slug: "focus",
		description: "Text component that cycles focus through words with blur and corner frame",
		category: "text",
		group: "fancy",
		status: "done",
		credits: [{ source: "Aceternity UI", url: "https://ui.aceternity.com/components/focus-cards" }],
		tags: ["text", "animation", "focus", "blur", "words", "typography"],
		props: [
			{
				name: "sentence",
				type: "string",
				default: '"Fancy Focus"',
				description: "Space-separated words to cycle focus through",
			},
			{
				name: "manualMode",
				type: "boolean",
				default: "false",
				description: "Enable manual control via mouse hover instead of auto-cycling",
			},
			{
				name: "blurAmount",
				type: "number",
				default: "5",
				description: "Blur amount in pixels for unfocused words",
			},
			{
				name: "borderColor",
				type: "string",
				default: '"green"',
				description: "Color of the corner frame border",
			},
			{
				name: "animationDuration",
				type: "number",
				default: "0.5",
				description: "Transition duration in seconds",
			},
			{
				name: "pauseBetweenAnimations",
				type: "number",
				default: "1",
				description: "Pause between word cycles in seconds",
			},
		],
	},

	"frosted-glass": {
		name: "FrostedGlass",
		slug: "frosted-glass",
		description:
			"Frosted glass surface with organic turbulence-noise refraction, an alternative to LiquidGlass",
		category: "effects",
		group: "fancy",
		status: "done",
		tags: ["glass", "effect", "svg", "filter", "turbulence", "displacement", "blur", "navbar"],
		props: [
			{ name: "radius", type: "number", default: "24", description: "Border radius in pixels" },
			{
				name: "baseFrequency",
				type: "number",
				default: "0.008",
				description: "Turbulence noise frequency (lower = wider waves)",
			},
			{
				name: "numOctaves",
				type: "number",
				default: "2",
				description: "Turbulence octaves controlling noise detail",
			},
			{ name: "seed", type: "number", default: "92", description: "Turbulence random seed" },
			{
				name: "noiseBlur",
				type: "number",
				default: "2",
				description: "Gaussian blur softening the noise before displacement",
			},
			{ name: "scale", type: "number", default: "70", description: "Displacement intensity" },
			{
				name: "tint",
				type: "string",
				default: '"hsla(0, 0%, 100%, 0.25)"',
				description: "Overlay tint color",
			},
			{
				name: "highlight",
				type: "string",
				default: '"hsla(0, 0%, 100%, 0.75)"',
				description: "Specular rim highlight color",
			},
			{
				name: "border",
				type: "boolean",
				default: "true",
				description: "Show the conic-gradient glass border",
			},
			{
				name: "fallbackBlur",
				type: "number",
				default: "20",
				description: "Backdrop blur in pixels for the Safari fallback",
			},
			{
				name: "fallbackSaturation",
				type: "number",
				default: "180",
				description: "Backdrop saturation percentage for the Safari fallback",
			},
			{
				name: "containerClass",
				type: "string",
				default: '""',
				description: "CSS classes for the outer container",
			},
		],
		slots: [{ name: "children", description: "Content rendered on top of the glass" }],
	},

	"liquid-glass": {
		name: "LiquidGlass",
		slug: "liquid-glass",
		description: "Glass-like visual effect using SVG filters for chromatic displacement",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [
			{
				source: "Inspira UI",
				url: "https://inspira-ui.com/components/special-effects/liquid-glass",
			},
		],
		tags: ["glass", "effect", "svg", "filter", "chromatic", "displacement", "blur"],
		props: [
			{ name: "radius", type: "number", default: "16", description: "Border radius in pixels" },
			{
				name: "border",
				type: "number",
				default: "0.07",
				description: "Border thickness as fraction of min dimension",
			},
			{
				name: "lightness",
				type: "number",
				default: "50",
				description: "Background lightness percentage",
			},
			{
				name: "displace",
				type: "number",
				description: "Optional Gaussian blur on the displacement output",
			},
			{
				name: "blend",
				type: "string",
				default: '"difference"',
				description: "SVG blend mode for the displacement channels",
			},
			{
				name: "xChannel",
				type: '"R" | "G" | "B"',
				default: '"R"',
				description: "X displacement channel selector",
			},
			{
				name: "yChannel",
				type: '"R" | "G" | "B"',
				default: '"B"',
				description: "Y displacement channel selector",
			},
			{ name: "alpha", type: "number", default: "0.93", description: "Background fill alpha" },
			{
				name: "blur",
				type: "number",
				default: "11",
				description: "Blur applied to the background fill layer",
			},
			{
				name: "rOffset",
				type: "number",
				default: "0",
				description: "Red channel displacement offset",
			},
			{
				name: "gOffset",
				type: "number",
				default: "10",
				description: "Green channel displacement offset",
			},
			{
				name: "bOffset",
				type: "number",
				default: "20",
				description: "Blue channel displacement offset",
			},
			{ name: "scale", type: "number", default: "-180", description: "Displacement scale" },
			{ name: "frost", type: "number", default: "0.05", description: "Frosted glass opacity" },
			{
				name: "fallbackBlur",
				type: "number",
				default: "20",
				description: "Backdrop blur in pixels for the Safari fallback",
			},
			{
				name: "fallbackSaturation",
				type: "number",
				default: "180",
				description: "Backdrop saturation percentage for the Safari fallback",
			},
			{
				name: "containerClass",
				type: "string",
				default: '""',
				description: "CSS classes for the outer container",
			},
		],
		slots: [{ name: "children", description: "Content rendered inside the glass effect" }],
	},

	"smooth-cursor": {
		name: "SmoothCursor",
		slug: "smooth-cursor",
		description:
			"Multiplayer-style cursor: an upright coloured arrow with a white rim follows the pointer on a spring, and a name pill trails it on a softer spring and dims when idle.",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "Inspira UI", url: "https://inspira-ui.com/components/cursor/smooth-cursor" },
		],
		tags: [
			"cursor",
			"animation",
			"spring",
			"physics",
			"interactive",
			"multiplayer",
			"collaboration",
			"presence",
		],
		props: [
			{
				name: "springConfig",
				type: "SpringConfig",
				default: "{}",
				description: "Spring physics configuration with damping, stiffness, and mass",
			},
			{
				name: "label",
				type: "string",
				default: "undefined",
				description:
					"Name shown in a pill that trails the arrow on its own softer spring. No pill when omitted.",
			},
			{
				name: "color",
				type: "string",
				default: '"#0e9f6e"',
				description:
					"Fill colour of the arrow and the name pill (any CSS colour). Can also be overridden from a class with --smooth-cursor-color.",
			},
			{
				name: "rotate",
				type: "boolean",
				default: "false",
				description:
					"Rotate the cursor toward its direction of travel (pivoting on its centre). When false, the arrow stays upright with its tip as the hotspot.",
			},
			{
				name: "idleFade",
				type: "number",
				default: "1500",
				description:
					"Milliseconds without pointer movement before the name pill dims to 35% opacity; 0 disables it.",
			},
			{
				name: "labelSpring",
				type: "SpringConfig",
				default: "derived",
				description:
					"Spring for the name pill. Missing fields derive from springConfig (stiffness × 0.55, damping × 1.1, same mass).",
			},
		],
		slots: [
			{
				name: "cursor",
				description:
					"Custom cursor element (replaces the default arrow; the name pill still renders when label is set)",
			},
		],
	},

	"glowing-effect": {
		name: "GlowingEffect",
		slug: "glowing-effect",
		description: "Mouse-proximity based glowing border effect with animated conic gradient",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [{ source: "Magic UI", url: "https://magicui.design/docs/components/glowing-effect" }],
		tags: ["border", "glow", "mouse", "gradient", "conic", "animation"],
		props: [
			{
				name: "blur",
				type: "number",
				default: "0",
				description: "Blur amount applied to the glow layer",
			},
			{
				name: "inactiveZone",
				type: "number",
				default: "0.7",
				description: "Fraction of element radius where glow is inactive",
			},
			{
				name: "proximity",
				type: "number",
				default: "0",
				description: "Extra pixel range outside element bounds where glow activates",
			},
			{
				name: "spread",
				type: "number",
				default: "20",
				description: "Angular spread of the conic gradient in degrees",
			},
			{
				name: "variant",
				type: '"default" | "white"',
				default: '"default"',
				description: "Color variant of the glow",
			},
			{
				name: "glow",
				type: "boolean",
				default: "false",
				description: "Always show glow regardless of mouse position",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "true",
				description: "Disable the glowing effect",
			},
			{
				name: "movementDuration",
				type: "number",
				default: "2",
				description: "Duration of the angle lerp animation",
			},
			{ name: "borderWidth", type: "number", default: "1", description: "Border width in pixels" },
		],
	},

	"pulse-beam": {
		name: "PulseBeam",
		slug: "pulse-beam",
		description:
			"Breathing border glow that wraps any card: colour blobs drift along the edges as a crisp 1px ring, a feathered inner glow and a blurred bloom, with slow hue rotation, fade in/out on an active flag, four palettes and an outside halo variant",
		category: "effects",
		group: "fancy",
		status: "done",
		tags: ["border", "glow", "pulse", "gradient", "mask", "animation", "ai", "loading"],
		slots: [
			{
				name: "children",
				description: "Content the glow wraps; give it an opaque background and the same radius",
			},
		],
		props: [
			{
				name: "active",
				type: "boolean",
				default: "true",
				description:
					"Show the glow. Turning it off fades out over 500ms and stops the animation loop; turning it on fades in over 600ms",
			},
			{
				name: "variant",
				type: '"inner" | "outside"',
				default: '"inner"',
				description:
					"inner paints a 1px ring, a 28px feather and a bloom inside the box; outside keeps the ring and adds a blurred halo behind the content",
			},
			{
				name: "palette",
				type: '"colorful" | "mono" | "ocean" | "sunset"',
				default: '"colorful"',
				description:
					"Built-in nine-slot colour set. mono halves the opacities and disables hue drift",
			},
			{
				name: "colors",
				type: "string[]",
				description: "Up to nine CSS colours overriding the palette slots in order",
			},
			{ name: "strength", type: "number", default: "1", description: "Overall intensity, 0 to 1" },
			{
				name: "radius",
				type: "number",
				default: "16",
				description: "Corner radius in px applied to the wrapper and every layer",
			},
			{
				name: "speed",
				type: "number",
				default: "1",
				description: "Multiplier for the breathing and drift periods",
			},
			{
				name: "tone",
				type: '"dark" | "light"',
				default: '"dark"',
				description: "Opacity, brightness and saturation preset for the surface the card sits on",
			},
			{
				name: "hueShift",
				type: "boolean",
				default: "true",
				description: "Slowly rotate all hues over a 14 to 16 second cycle",
			},
			{
				name: "brightness",
				type: "number",
				description: "Override the preset brightness filter",
			},
			{
				name: "saturation",
				type: "number",
				description: "Override the preset saturation filter",
			},
			{
				name: "onfadein",
				type: "() => void",
				description: "Called once the fade-in has completed",
			},
			{
				name: "onfadeout",
				type: "() => void",
				description: "Called once the fade-out has completed and the loop has stopped",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable wrapper element",
			},
			{ name: "class", type: "string", description: "Additional classes on the wrapper" },
		],
	},

	sparkles: {
		name: "Sparkles",
		slug: "sparkles",
		description:
			"Canvas-based floating particle sparkle effect with configurable density and colors",
		category: "backgrounds",
		group: "fancy",
		status: "done",
		credits: [{ source: "Aceternity UI", url: "https://ui.aceternity.com/components/sparkles" }],
		tags: ["background", "particles", "canvas", "animation", "sparkles"],
		props: [
			{
				name: "background",
				type: "string",
				default: '"#0d47a1"',
				description: "Background color of the canvas container",
			},
			{
				name: "particleColor",
				type: "string",
				default: '"#ffffff"',
				description:
					"Color of the particles: a hex string, or currentColor to follow the text colour",
			},
			{
				name: "minSize",
				type: "number",
				default: "1",
				description: "Minimum particle radius in pixels",
			},
			{
				name: "maxSize",
				type: "number",
				default: "3",
				description: "Maximum particle radius in pixels",
			},
			{ name: "speed", type: "number", default: "4", description: "Particle speed multiplier" },
			{
				name: "particleDensity",
				type: "number",
				default: "120",
				description: "Number of particles",
			},
		],
	},

	confetti: {
		name: "Confetti",
		slug: "confetti",
		description:
			"Confetti celebration effect powered by canvas-confetti with button trigger support",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [{ source: "Magic UI", url: "https://magicui.design/docs/components/confetti" }],
		tags: ["confetti", "celebration", "animation", "canvas", "particles"],
		props: [
			{
				name: "options",
				type: "ConfettiOptions",
				default: "{}",
				description: "canvas-confetti options passed to each fire() call",
			},
			{
				name: "globalOptions",
				type: "ConfettiGlobalOptions",
				default: "{}",
				description: "Global canvas-confetti initialization options",
			},
			{
				name: "manualStart",
				type: "boolean",
				default: "false",
				description: "Prevent auto-firing on mount; call fire() manually",
			},
			{
				name: "ConfettiButton.sound",
				type: "boolean",
				default: "false",
				description:
					"Plays the press cue when the confetti button fires a burst, once the user has enabled sound",
			},
		],
		slots: [{ name: "children", description: "ConfettiButton or other trigger elements" }],
	},

	ripple: {
		name: "Ripple",
		slug: "ripple",
		description:
			"Set of concentric circles that pulse in a staggered wave, each ring larger, more transparent, and more delayed than the last, with the outermost ring rendered dashed to suggest a fading signal",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [{ source: "Magic UI", url: "https://magicui.design/docs/components/ripple" }],
		tags: ["animation", "ripple", "circles", "decoration", "pulse"],
		props: [
			{
				name: "baseCircleSize",
				type: "number",
				default: "210",
				description: "Diameter of the smallest (innermost) circle in pixels",
			},
			{
				name: "baseCircleOpacity",
				type: "number",
				default: "0.24",
				description: "Opacity of the innermost circle",
			},
			{
				name: "spaceBetweenCircle",
				type: "number",
				default: "70",
				description: "Extra pixels added to each successive circle",
			},
			{
				name: "circleOpacityDowngradeRatio",
				type: "number",
				default: "0.03",
				description: "Opacity reduction per circle outward",
			},
			{
				name: "circleClass",
				type: "string",
				default: '""',
				description: "Additional CSS classes applied to each circle",
			},
			{
				name: "waveSpeed",
				type: "number",
				default: "80",
				description: "Animation delay between circles in ms",
			},
			{
				name: "numberOfCircles",
				type: "number",
				default: "7",
				description: "Total number of concentric circles",
			},
		],
	},

	"text-generate-effect": {
		name: "TextGenerateEffect",
		slug: "text-generate-effect",
		description: "Typewriter-style text reveal that fades in words one by one with optional blur",
		category: "text",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "Aceternity UI", url: "https://ui.aceternity.com/components/text-generate-effect" },
		],
		tags: ["text", "animation", "typewriter", "reveal", "blur", "typography"],
		props: [
			{ name: "words", type: "string", description: "Text to reveal word by word", required: true },
			{
				name: "filter",
				type: "boolean",
				default: "true",
				description: "Apply blur filter during reveal animation",
			},
			{
				name: "duration",
				type: "number",
				default: "0.7",
				description: "Fade-in duration per word in seconds",
			},
			{
				name: "delay",
				type: "number",
				default: "0",
				description: "Initial delay before animation starts in ms",
			},
			{
				name: "stagger",
				type: "number",
				default: "200",
				description: "Delay between each word in ms",
			},
		],
	},

	"line-shadow-text": {
		name: "LineShadowText",
		slug: "line-shadow-text",
		description: "Text with animated diagonal line shadow pattern that scrolls continuously",
		category: "text",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "Magic UI", url: "https://magicui.design/docs/components/line-shadow-text" },
		],
		tags: ["text", "animation", "shadow", "pattern", "typography", "decoration"],
		props: [
			{ name: "text", type: "string", description: "Text content to display", required: true },
			{
				name: "shadowColor",
				type: "string",
				default: '"black"',
				description: "Color of the diagonal line shadow",
			},
			{
				name: "as",
				type: '"span" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "p" | "div"',
				default: '"span"',
				description: "HTML element to render as",
			},
		],
	},

	"tracing-beam": {
		name: "TracingBeam",
		slug: "tracing-beam",
		description:
			"A reading lamp on a rail beside long-form content: it trails the reader's eye on a spring, leaves what has been read softly lit, and ticks off each heading as it passes",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "Aceternity UI", url: "https://ui.aceternity.com/components/tracing-beam" },
		],
		tags: ["scroll", "animation", "beam", "progress", "reading", "sidebar", "headings"],
		props: [
			{
				name: "accent",
				type: "string",
				default: "undefined (follows --primary, falls back to oklch(0.7 0.13 285))",
				description:
					"Colour of the lamp, its trail and the lit markers. Any CSS colour; also settable via the --tracing-beam-accent CSS variable.",
			},
			{
				name: "readingLine",
				type: "number",
				default: "0.38",
				description:
					"Where the reader's eye is assumed to be, as a fraction of the viewport height from the top. The lamp sits on that line, clamped to the content.",
			},
			{
				name: "markers",
				type: "boolean",
				default: "true",
				description:
					"Draw a marker on the rail for every heading (h1–h4) inside the content, or for every direct child when there is none. Markers light up as the lamp passes them.",
			},
		],
		slots: [{ name: "children", description: "Long-form content the beam reads alongside" }],
	},
	"displacement-text": {
		name: "DisplacementText",
		slug: "displacement-text",
		description: "3D text with WebGL displacement that follows the cursor using Three.js shaders",
		category: "text",
		group: "fancy",
		status: "done",
		credits: [{ source: "VengenceUI", url: "https://vengenceui.com/docs/liquid-text" }],
		tags: ["text", "webgl", "3d", "displacement", "cursor", "shader", "threejs"],
		props: [
			{ name: "text", type: "string", default: '"Hover Me"', description: "Text to display" },
			{ name: "fontSize", type: "number", default: "200", description: "Font size in pixels" },
			{ name: "font", type: "string", default: '"Inter, sans-serif"', description: "Font family" },
			{ name: "color", type: "string", description: "Fixed text color (overrides theme colors)" },
			{
				name: "lightColor",
				type: "string",
				default: '"#000000"',
				description: "Text color in light mode",
			},
			{
				name: "darkColor",
				type: "string",
				default: '"#ffffff"',
				description: "Text color in dark mode",
			},
			{
				name: "maxDpr",
				type: "number",
				default: "2",
				description: "Upper bound for the renderer's device pixel ratio",
			},
		],
	},

	"matrix-rain": {
		name: "MatrixRain",
		slug: "matrix-rain",
		description: "Canvas-based falling glyph rain with configurable color, speed, and density",
		category: "backgrounds",
		group: "fancy",
		status: "done",
		tags: ["background", "matrix", "canvas", "animation", "glyphs", "cyberpunk"],
		props: [
			{
				name: "color",
				type: "string",
				default: '"#00ff41"',
				description: "Glyph color (classic terminal green)",
			},
			{
				name: "speed",
				type: "number",
				default: "1.0",
				description: "Fall speed multiplier (< 1 slower, > 1 faster)",
			},
			{ name: "density", type: "number", default: "1.0", description: "Column density multiplier" },
			{
				name: "glyphSize",
				type: "number",
				default: "16",
				description: "Font size of each glyph in pixels",
			},
			{
				name: "fadeOpacity",
				type: "number",
				default: "0.05",
				description: "Opacity of the black overlay used to create trailing fade effect",
			},
		],
	},

	"terminal-text": {
		name: "TerminalText",
		slug: "terminal-text",
		description:
			"Terminal-style text streamer with per-character animation, blinking cursor, and glitch effect",
		category: "text",
		group: "fancy",
		status: "done",
		tags: ["text", "terminal", "animation", "typewriter", "glitch", "code"],
		props: [
			{
				name: "lines",
				type: "string[]",
				description: "Array of lines to stream character by character",
				required: true,
			},
			{
				name: "speed",
				type: "number",
				default: "40",
				description: "Delay between each character in ms",
			},
			{
				name: "delay",
				type: "number",
				default: "0",
				description: "Initial delay before streaming starts in ms",
			},
			{ name: "cursor", type: "boolean", default: "true", description: "Show blinking cursor" },
			{
				name: "cursorChar",
				type: "string",
				default: '"█"',
				description: "Character used as the cursor",
			},
			{
				name: "glitch",
				type: "boolean",
				default: "false",
				description: "Enable random character glitch effect after streaming",
			},
			{
				name: "onComplete",
				type: "() => void",
				description: "Callback fired when all lines finish streaming",
			},
		],
	},

	"noise-reveal": {
		name: "NoiseReveal",
		slug: "noise-reveal",
		description:
			"WebGL image reveal with a Perlin-noise dissolve mask, contracting radial gradient, and wave displacement",
		category: "media",
		group: "fancy",
		status: "done",
		credits: [
			{
				source: "Codrops",
				url: "https://tympanus.net/codrops/2024/12/02/how-to-code-a-shader-based-reveal-effect-with-react-three-fiber-glsl/",
			},
			{
				source: "colindmg/r3f-image-reveal-effect",
				url: "https://github.com/colindmg/r3f-image-reveal-effect",
			},
		],
		tags: ["media", "image", "reveal", "webgl", "shader", "threejs", "noise"],
		props: [
			{ name: "src", type: "string", description: "Image URL", required: true },
			{ name: "alt", type: "string", description: "Accessible label for the image" },
			{
				name: "trigger",
				type: '"view" | "manual"',
				default: '"view"',
				description: 'Reveal trigger: "view" = on viewport entry, "manual" = via revealed prop',
			},
			{
				name: "revealed",
				type: "boolean",
				default: "false",
				description: 'Manual reveal state (used with trigger="manual"; also allows re-hiding)',
			},
			{
				name: "duration",
				type: "number",
				default: "1.5",
				description: "Reveal animation duration in seconds",
			},
			{
				name: "delay",
				type: "number",
				default: "0",
				description: 'Delay before reveal in seconds (trigger="view")',
			},
		],
	},

	snowfall: {
		name: "Snowfall",
		slug: "snowfall",
		description:
			"Falling snow with real depth: far flakes small and sharp, near flakes soft out-of-focus discs, with sway, gusting wind and twinkle. One WebGL draw call",
		category: "backgrounds",
		group: "fancy",
		status: "done",
		tags: [
			"snow",
			"particles",
			"webgl",
			"bokeh",
			"depth-of-field",
			"background",
			"winter",
			"ambient",
		],
		props: [
			{
				name: "density",
				type: "number",
				default: "45",
				description: "Flakes per 100 000 CSS px² of the area. The total is capped at 1600",
			},
			{
				name: "speed",
				type: "number",
				default: "1",
				description: "Time multiplier for every motion. 0 holds the flakes in place",
			},
			{
				name: "wind",
				type: "number",
				default: "0.15",
				description: "Horizontal drift, -1 (to the left) to 1 (to the right)",
			},
			{
				name: "depth",
				type: "number",
				default: "0.8",
				description:
					"0 puts every flake at the same distance; 1 spreads them from far and sharp to near and soft",
			},
			{
				name: "size",
				type: "number",
				default: "1",
				description: "Multiplier on every flake's size",
			},
			{
				name: "color",
				type: "string",
				default: '"#f4f7ff"',
				description: "Flake colour, #rgb or #rrggbb",
			},
			{
				name: "glow",
				type: "number",
				default: "0.5",
				description: "Soft halo around the sharp flakes, 0 to 1",
			},
			{
				name: "blend",
				type: '"auto" | "glow" | "normal"',
				default: '"auto"',
				description:
					"glow lightens the page, normal paints over it, auto picks from the brightness of color",
			},
			{
				name: "seed",
				type: "number",
				default: "1",
				description: "Same seed, same flakes",
			},
			{
				name: "paused",
				type: "boolean",
				default: "false",
				description: "Hold the snow still without tearing it down",
			},
		],
	},

	"string-lights": {
		name: "StringLights",
		slug: "string-lights",
		description:
			"A string of glowing bulbs hanging on a sagging wire, with five CSS-only light patterns that read as light on both dark and light backgrounds",
		category: "effects",
		group: "fancy",
		status: "done",
		tags: ["lights", "bulbs", "glow", "string", "decorative", "seasonal", "svg", "css-animation"],
		props: [
			{
				name: "count",
				type: "number",
				default: "14",
				description: "Number of bulbs on the whole string",
			},
			{
				name: "swags",
				type: "number",
				default: "1",
				description: "Number of drapes across the width. 2 adds one anchor in the middle",
			},
			{
				name: "sag",
				type: "number",
				default: "40",
				description: "Depth of each drape below its two anchors, in px",
			},
			{
				name: "colors",
				type: "string[]",
				default: '["#ffd59a"]',
				description: "Bulb colours, given out in turn along the string",
			},
			{
				name: "pattern",
				type: '"wave" | "alternate" | "breathe" | "twinkle" | "steady"',
				default: '"wave"',
				description: "How the bulbs light up over time",
			},
			{
				name: "speed",
				type: "number",
				default: "1",
				description: "Speed multiplier for the pattern. 0 holds every bulb lit",
			},
			{
				name: "size",
				type: "number",
				default: "12",
				description: "Diameter of the glass, in px",
			},
			{
				name: "glow",
				type: "number",
				default: "0.7",
				description: "Strength and reach of the light around each bulb, 0 to 1",
			},
			{
				name: "seed",
				type: "number",
				default: "1",
				description: "Seed for the twinkle pattern. Same seed, same flicker",
			},
		],
	},

	"frost-glass": {
		name: "FrostGlass",
		slug: "frost-glass",
		description:
			"A pane whose edges ice over with frost crystals that grow in, melt under the pointer and freeze back",
		category: "cards",
		group: "fancy",
		status: "done",
		tags: [
			"webgl",
			"shader",
			"frost",
			"ice",
			"glass",
			"card",
			"interactive",
			"pointer",
			"seasonal",
		],
		props: [
			{
				name: "coverage",
				type: "number",
				default: "0.45",
				description: "How far the frost reaches toward the centre, 0..1 of the half short side",
			},
			{
				name: "growth",
				type: "number",
				default: "2.4",
				description: "Seconds the frost takes to grow in from the edges on mount. 0 shows it grown",
			},
			{
				name: "melt",
				type: "boolean",
				default: "true",
				description: "The pointer melts a trail through the frost",
			},
			{
				name: "refreeze",
				type: "number",
				default: "4",
				description: "Seconds a fully melted spot takes to freeze over again",
			},
			{
				name: "tint",
				type: "string",
				default: '"#cfe6ff"',
				description: "Cold tint of the ice, #rgb or #rrggbb",
			},
			{
				name: "sparkle",
				type: "number",
				default: "0.5",
				description: "Strength of the slow glints on the crystal ridges, 0..1",
			},
			{
				name: "blur",
				type: "number",
				default: "3",
				description: "Blur behind the frost, in pixels. 0 turns it off",
			},
			{
				name: "seed",
				type: "number",
				default: "7",
				description: "Picks the crystal layout. The same seed always grows the same frost",
			},
		],
		slots: [{ name: "children", description: "The pane's content" }],
	},

	"smoked-glass": {
		name: "SmokedGlass",
		slug: "smoked-glass",
		description:
			"A slab of smoked night glass with a thin ivory rim that bends what is behind it and lights up from the press point",
		category: "cards",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: ["glass", "smoked", "webgl", "shader", "card", "surface", "dark", "interactive"],
		props: [
			{
				name: "smoke",
				type: "number",
				default: "0.62",
				description:
					"Smoke over what is behind the glass, 0..1. Never below 0.44; under text the 4.5:1 contrast floor wins",
			},
			{
				name: "frost",
				type: "number",
				default: "0.5",
				description: "How much the backdrop is frosted (blurred), 0..1",
			},
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"Press-light colour: cyan, blue, violet, magenta, green, amber, or #rgb / #rrggbb",
			},
			{
				name: "backdrop",
				type: '"none" | "page" | Element | HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas | GlassBackdropProvider',
				default: '"none"',
				description:
					'What the glass shows through: flat smoke, "page" (the live page behind the glass, captured and frosted), an <img> or <canvas> on the page (sampled where it sits), a detached image that covers the glass, or a provider object { paint(target, rect, scale, view), subscribe?(invalidate) } that paints the backdrop itself',
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night (smoked dark glass, ivory text), day (pale frosted glass, dark text), or "auto": picked from what is behind the glass (its backdrop, else the page colour) and again when the theme changes. The resolved tone is on the glass host as data-glass-tone',
			},
			{
				name: "refresh",
				type: '"settle" | "live" | "manual"',
				default: '"settle"',
				description:
					'With backdrop="page": repaint once the page has been quiet for 150 ms, follow it live at most 8 times a second, or only when refreshBackdrop() is called',
			},
			{
				name: "interactive",
				type: "boolean",
				default: "false",
				description:
					"Swell on hover and light up from the press point. Space / Enter light it from the centre only when the root itself has focus: give it a role and tabindex if it acts as a control",
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description:
					"Additional CSS classes on the root; set the corner radius here (rounded-*), read once on mount",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable root element",
			},
		],
		slots: [{ name: "children", description: "The surface's content" }],
	},

	"smoked-button": {
		name: "SmokedButton",
		slug: "smoked-button",
		description:
			"A smoked-glass button with an ivory rim that swells on hover, leans a little toward the pointer and lights up from the press point. Other native attributes are forwarded to the rendered element",
		category: "buttons",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: ["glass", "smoked", "button", "webgl", "shader", "dark", "press", "interactive"],
		props: [
			{
				name: "size",
				type: '"sm" | "md" | "lg"',
				default: '"md"',
				description: "Height, padding and type size",
			},
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"Press-light colour: cyan, blue, violet, magenta, green, amber, or #rgb / #rrggbb",
			},
			{
				name: "pull",
				type: "boolean",
				default: "true",
				description: "Lean a few pixels toward the pointer while hovered",
			},
			{
				name: "href",
				type: "string",
				description: "Render an <a> instead of a <button>",
			},
			{
				name: "loading",
				type: "boolean",
				default: "false",
				description:
					"Busy: aria-busy, a spinner over the label, and clicks refused until it clears. The button keeps focus",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description:
					"No activation and no glass motion; on a link, href is dropped and it leaves the tab order",
			},
			{
				name: "backdrop",
				type: '"none" | "page" | Element | HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas | GlassBackdropProvider',
				default: '"none"',
				description:
					'What the glass shows through: flat smoke, "page" (the live page behind the glass, repainted once it settles), an <img> or <canvas> on the page (sampled where it sits), a detached image that covers the glass, or a provider object (see SmokedGlass)',
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description:
					"Additional CSS classes; set the corner radius here (rounded-*, a pill by default), read once on mount",
			},
			{
				name: "ref",
				type: "HTMLButtonElement | HTMLAnchorElement | null",
				default: "null",
				description: "Bindable rendered element",
			},
		],
		slots: [{ name: "children", description: "The label" }],
	},

	"smoked-group": {
		name: "SmokedGroup",
		slug: "smoked-group",
		description:
			"Buttons joined on one piece of smoked glass: the body swells as a whole and a press light runs from the pressed button across the others. Use with SmokedGroupItem",
		category: "buttons",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: ["glass", "smoked", "button", "group", "toolbar", "segmented", "webgl", "shader"],
		props: [
			{
				name: "orientation",
				type: '"horizontal" | "vertical"',
				default: '"horizontal"',
				description: "Stacking axis of the items",
			},
			{
				name: "label",
				type: "string",
				description: "Accessible name for the group, exposed as aria-label",
			},
			{
				name: "toolbar",
				type: "boolean",
				default: "false",
				description:
					'role="toolbar" with one tab stop: arrow keys along the orientation move between enabled items (wrapping), Home / End jump to the ends. Off: role="group" and every item is a tab stop',
			},
			{
				name: "size",
				type: '"sm" | "md" | "lg"',
				default: '"md"',
				description: "Height, padding and type size of every item",
			},
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"Press-light colour: cyan, blue, violet, magenta, green, amber, or #rgb / #rrggbb",
			},
			{
				name: "backdrop",
				type: '"none" | "page" | Element | HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas | GlassBackdropProvider',
				default: '"none"',
				description:
					'What the glass shows through: flat smoke, "page" (the live page behind the glass, repainted once it settles), an <img> or <canvas> on the page (sampled where it sits), a detached image that covers the glass, or a provider object (see SmokedGlass)',
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description: "Additional CSS classes on the root; set the corner radius here (rounded-*)",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable root element",
			},
		],
		slots: [
			{
				name: "children",
				description:
					"SmokedGroupItem buttons (each takes disabled, class, ref and native button attributes). Up to 8 share the glass; more draw a CSS glass of their own",
			},
		],
	},

	"smoked-tabs": {
		name: "SmokedTabs",
		slug: "smoked-tabs",
		description:
			"A smoked-glass segmented control whose selection is a raised glass lens that slides between options with a slight overshoot",
		category: "navigation",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: ["glass", "smoked", "webgl", "tabs", "segmented", "lens", "navigation", "dark"],
		props: [
			{
				name: "value",
				type: "string",
				default: "undefined",
				description: "The selected option's value. Bindable",
			},
			{
				name: "options",
				type: "{ value: string; label: string; disabled?: boolean; id?: string; controls?: string }[]",
				default: "[]",
				description:
					"The options, in order. id is given to the tab and controls is written to aria-controls, to tie a tab to its panel",
			},
			{
				name: "onValueChange",
				type: "(value: string) => void",
				description: "Called with the new value whenever the selection changes",
			},
			{
				name: "activation",
				type: '"automatic" | "manual"',
				default: '"automatic"',
				description:
					"automatic: the arrow keys select as they move focus. manual: they only move focus, Enter or Space selects",
			},
			{
				name: "label",
				type: "string",
				default: "undefined",
				description: "Accessible name of the tablist",
			},
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"Press-light colour: cyan, blue, violet, magenta, green, amber, or #rgb / #rrggbb",
			},
			{
				name: "backdrop",
				type: '"none" | "page" | Element | HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas | GlassBackdropProvider',
				default: '"none"',
				description:
					'What the glass shows through: flat smoke, "page" (the live page behind the glass, repainted once it settles), an <img> or <canvas> on the page (sampled where it sits), a detached image, or a provider object',
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description:
					"Additional CSS classes on the tablist; set the corner radius here (rounded-*), read once on mount",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable tablist element",
			},
		],
	},

	"slide-to-confirm": {
		name: "SlideToConfirm",
		slug: "slide-to-confirm",
		description:
			"Drag a smoked-glass thumb to the end of its track to confirm, or press it twice; it springs back when released early",
		category: "buttons",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: ["glass", "smoked", "webgl", "slider", "confirm", "drag", "button", "form", "dark"],
		props: [
			{
				name: "label",
				type: "string",
				default: '"Slide to confirm"',
				description: "Shown on the track and used as the thumb's accessible name",
			},
			{
				name: "armedLabel",
				type: "string",
				default: '"Press again to confirm"',
				description:
					"Shown and announced after a first press of the thumb; the thumb stays armed while it has focus and disarms about 4 s after focus leaves it, or on Escape",
			},
			{
				name: "confirmLabel",
				type: "string",
				default: '"Confirmed"',
				description: "Shown and announced once confirmed",
			},
			{
				name: "onConfirm",
				type: "() => void",
				description: "Called once, when the control confirms",
			},
			{
				name: "threshold",
				type: "number",
				default: "0.9",
				description:
					"Fraction of the travel past which a released drag confirms, 0.5..1; anything else falls back to 0.9",
			},
			{
				name: "name",
				type: "string",
				default: "undefined",
				description: "Form field name; a hidden input is rendered only once confirmed",
			},
			{
				name: "value",
				type: "string",
				default: '"on"',
				description: "Value of the hidden input",
			},
			{
				name: "submitOnConfirm",
				type: "boolean",
				default: "false",
				description:
					"Submit the enclosing form once confirmed (requestSubmit); while the form is invalid the control does not confirm and the browser shows why",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Disables the thumb; an armed or dragged thumb returns to the start",
			},
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"Press-light colour: cyan, blue, violet, magenta, green, amber, or #rgb / #rrggbb",
			},
			{
				name: "backdrop",
				type: '"none" | "page" | Element | HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas | GlassBackdropProvider',
				default: '"none"',
				description:
					'What the glass shows through: flat smoke, "page" (the live page behind the glass, repainted once it settles), an <img> or <canvas> on the page (sampled where it sits), a detached image, or a provider object',
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description:
					"Additional CSS classes on the track; set the width and the corner radius here (rounded-*)",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description:
					"Bindable track element (the labelled group). The component itself exposes reset() through bind:this: it returns the thumb to the start and clears the confirmation",
			},
		],
	},

	"smoked-switch": {
		name: "SmokedSwitch",
		slug: "smoked-switch",
		description:
			"A smoked-glass switch built on a native checkbox: the glass knob swells into a lens as it crosses the track, then settles, and the track lights from inside while on",
		category: "forms",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: ["glass", "smoked", "webgl", "switch", "toggle", "form", "settings", "dark"],
		props: [
			{
				name: "checked",
				type: "boolean",
				default: "false",
				description: "Whether the switch is on; bindable",
			},
			{
				name: "onCheckedChange",
				type: "(checked: boolean) => void",
				description: "Called with the new value whenever the switch is activated",
			},
			{
				name: "size",
				type: '"sm" | "md" | "lg"',
				default: '"md"',
				description: "Track and knob size: 40 × 22, 52 × 28 or 64 × 34 px",
			},
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"Colour the track lights with while on: cyan, blue, violet, magenta, green, amber, or #rgb / #rrggbb",
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description:
					"Blocks interaction; excluded from form submission. Overridden by a surrounding FormField",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description: "Native required. Overridden by a surrounding FormField",
			},
			{
				name: "id",
				type: "string",
				description: "Element id. Overridden by a surrounding FormField's own controlId",
			},
			{
				name: "name",
				type: "string",
				description: "Native name, read on form submission",
			},
			{
				name: "value",
				type: "string",
				description: "Form value submitted while on",
			},
			{
				name: "label",
				type: "string",
				description:
					"Accessible name, rendered as aria-label; skip it when children already supplies the visible label text",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the wrapping label",
			},
			{
				name: "ref",
				type: "HTMLInputElement | null",
				default: "null",
				description: "Bindable element reference to the native input",
			},
		],
		slots: [
			{
				name: "children",
				description: "Visible label text, rendered beside the track",
			},
		],
	},

	"smoked-checkbox": {
		name: "SmokedCheckbox",
		slug: "smoked-checkbox",
		description:
			"A native checkbox under a smoked-glass cap: the cap swells while pressed, lights from inside once checked, and the check mark draws itself under it",
		category: "forms",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: ["glass", "smoked", "webgl", "checkbox", "form", "indeterminate", "dark"],
		props: [
			{
				name: "checked",
				type: "boolean",
				default: "false",
				description:
					"Whether the box is checked; bindable. The real state underneath even while indeterminate",
			},
			{
				name: "indeterminate",
				type: "boolean",
				default: "false",
				description:
					"Mixed state, drawn as a dash; bindable. Any interaction that changes checked clears it",
			},
			{
				name: "onCheckedChange",
				type: "(checked: boolean) => void",
				description: "Called with the new checked value whenever the box is activated",
			},
			{
				name: "invalid",
				type: "boolean",
				default: "false",
				description:
					"aria-invalid and a destructive ring outside the cap. Overridden by a surrounding FormField",
			},
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"Colour the cap lights with while checked: cyan, blue, violet, magenta, green, amber, or #rgb / #rrggbb",
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description:
					"Blocks interaction; excluded from form submission. Overridden by a surrounding FormField",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description: "Native required. Overridden by a surrounding FormField",
			},
			{
				name: "id",
				type: "string",
				description: "Element id. Overridden by a surrounding FormField's own controlId",
			},
			{
				name: "name",
				type: "string",
				description: "Native name, read on form submission",
			},
			{
				name: "value",
				type: "string",
				description: "Form value submitted while checked",
			},
			{
				name: "label",
				type: "string",
				description:
					"Accessible name, rendered as aria-label; skip it when children already supplies the visible label text",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the wrapping label",
			},
			{
				name: "ref",
				type: "HTMLInputElement | null",
				default: "null",
				description: "Bindable element reference to the native input",
			},
		],
		slots: [
			{
				name: "children",
				description: "Visible label text, rendered beside the box",
			},
		],
	},

	"smoked-slider": {
		name: "SmokedSlider",
		slug: "smoked-slider",
		description:
			"A native range input under smoked glass: a glass pill thumb opens into a lens while held and bends the track and the lit fill beneath it",
		category: "forms",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: ["glass", "smoked", "webgl", "slider", "range", "lens", "form", "dark"],
		props: [
			{ name: "value", type: "number", default: "0", description: "Current value; bindable" },
			{
				name: "onValueChange",
				type: "(value: number) => void",
				description: "Called with the new value on every input event",
			},
			{ name: "min", type: "number", default: "0", description: "Lower bound" },
			{ name: "max", type: "number", default: "100", description: "Upper bound" },
			{
				name: "step",
				type: "number",
				default: "1",
				description: "Increment size, including fractional steps",
			},
			{
				name: "showValue",
				type: "boolean",
				default: "false",
				description: "Shows the current value above the thumb, following it",
			},
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"Colour of the fill under the glass: cyan, blue, violet, magenta, green, amber, or #rgb / #rrggbb",
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description:
					"Blocks dragging and keyboard interaction. Overridden by a surrounding FormField",
			},
			{
				name: "id",
				type: "string",
				description: "Element id. Overridden by a surrounding FormField's own controlId",
			},
			{ name: "name", type: "string", description: "Native name, read on form submission" },
			{
				name: "label",
				type: "string",
				description: "Accessible name, for a slider with no visible label next to it",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes on the outer wrapper; set the width here",
			},
			{
				name: "ref",
				type: "HTMLInputElement | null",
				default: "null",
				description: "Bindable reference to the native range input",
			},
		],
	},

	"smoked-input": {
		name: "SmokedInput",
		slug: "smoked-input",
		description:
			"A frosted smoked-glass text field around a native input: focus brightens its rim, a clear droplet buds from its end, and an invalid value shakes it once",
		category: "forms",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: ["glass", "smoked", "webgl", "input", "text field", "form", "clear", "dark"],
		props: [
			{
				name: "value",
				type: "string",
				default: '""',
				description: "Current value. Bindable",
			},
			{
				name: "onValueChange",
				type: "(value: string) => void",
				description:
					"Called with the new value on every input event, and with an empty string when cleared",
			},
			{
				name: "type",
				type: '"text" | "email" | "url" | "tel" | "password" | "search" | "number"',
				default: '"text"',
				description: "Native input type",
			},
			{
				name: "placeholder",
				type: "string",
				default: "undefined",
				description: "Shown while the field is empty",
			},
			{
				name: "clearable",
				type: "boolean",
				default: "true",
				description: "Shows the clear droplet, a real button, while there is something to clear",
			},
			{
				name: "clearLabel",
				type: "string",
				default: '"Clear"',
				description: "Accessible name of the clear button",
			},
			{
				name: "invalid",
				type: "boolean",
				default: "false",
				description:
					"Sets aria-invalid and a rose line inside the rim; turning it on shakes the field once (no shake under reduced motion). Overridden by a surrounding FormField",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description:
					"Blocks focus and typing; excluded from form submission. Overridden by a surrounding FormField",
			},
			{
				name: "readonly",
				type: "boolean",
				default: "false",
				description: "Blocks typing and clearing but stays focusable and is still submitted",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description: "Native required. Overridden by a surrounding FormField",
			},
			{
				name: "id",
				type: "string",
				default: "undefined",
				description: "Id of the input. Overridden by a surrounding FormField",
			},
			{
				name: "name",
				type: "string",
				default: "undefined",
				description: "Native name, read on form submission",
			},
			{
				name: "autocomplete",
				type: "string",
				default: "undefined",
				description: "Native autocomplete hint",
			},
			{
				name: "label",
				type: "string",
				default: "undefined",
				description: "Accessible name, for a field with no visible label next to it",
			},
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"Light of the clear droplet: cyan, blue, violet, magenta, green, amber, or #rgb / #rrggbb",
			},
			{
				name: "backdrop",
				type: '"none" | "page" | Element | HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas | GlassBackdropProvider',
				default: '"none"',
				description:
					'What the glass shows through: flat smoke, "page" (the live page behind the glass, repainted once it settles), an <img> or <canvas> on the page (sampled where it sits), a detached image, or a provider object',
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description:
					"Additional CSS classes on the glass field (not the bare input); the default is h-11 w-full rounded-full",
			},
			{
				name: "ref",
				type: "HTMLInputElement | null",
				default: "null",
				description:
					"Bindable native input. Other native input attributes and listeners go to it too",
			},
		],
	},

	"smoked-search": {
		name: "SmokedSearch",
		slug: "smoked-search",
		description:
			"A smoked-glass search field that grows into its results: the panel pours out of the field as one piece of glass, and the active result is a sliding lens",
		category: "forms",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: [
			"glass",
			"smoked",
			"webgl",
			"search",
			"combobox",
			"autocomplete",
			"listbox",
			"form",
			"dark",
		],
		props: [
			{
				name: "items",
				type: "{ value: string; label: string; description?: string; disabled?: boolean }[]",
				default: "[]",
				description: "Everything that can be found",
			},
			{
				name: "query",
				type: "string",
				default: '""',
				description: "The text in the field. Bindable",
			},
			{
				name: "value",
				type: "string",
				default: "undefined",
				description: "Value of the last item picked. Bindable",
			},
			{
				name: "onSelect",
				type: "(item: SmokedSearchItem) => void",
				description: "Called with the item picked, by Enter on the active row or a click",
			},
			{
				name: "filter",
				type: "(item: SmokedSearchItem, query: string) => boolean",
				default: "label contains query, ignoring case",
				description:
					"Which items match a non-blank query. Pass () => true when items already holds the results of a remote search",
			},
			{
				name: "placeholder",
				type: "string",
				default: '"Search"',
				description: "Shown while the field is empty",
			},
			{
				name: "emptyText",
				type: "string",
				default: '"No results"',
				description:
					"Shown in the field and announced when a query matches nothing; the panel retracts",
			},
			{
				name: "loading",
				type: "boolean",
				default: "false",
				description:
					"Results are on their way: a quiet pulse in the field, aria-busy on the field and the list",
			},
			{
				name: "debounceMs",
				type: "number",
				default: "0",
				description: "Delay before typing filters the results, ms; 0 filters on every keystroke",
			},
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"Press-light colour: cyan, blue, violet, magenta, green, amber, or #rgb / #rrggbb",
			},
			{
				name: "backdrop",
				type: '"none" | "page" | Element | HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas | GlassBackdropProvider',
				default: '"none"',
				description:
					'What the glass shows through: flat smoke, "page" (the live page behind the glass, repainted once it settles), an <img> or <canvas> on the page (sampled where it sits), a detached image, or a provider object',
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "label",
				type: "string",
				default: "undefined",
				description: "Accessible name of the field and the list, for a field with no visible label",
			},
			{
				name: "name",
				type: "string",
				default: "undefined",
				description: "Native name of the text field: the query is submitted with the form",
			},
			{
				name: "id",
				type: "string",
				default: "undefined",
				description: "Id of the text field. Overridden by a surrounding FormField",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Blocks focus and typing. Overridden by a surrounding FormField",
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description:
					"Additional CSS classes on the root, which reserves the field's height (set the width here). The panel overlays what follows",
			},
			{
				name: "ref",
				type: "HTMLInputElement | null",
				default: "null",
				description:
					"Bindable native input (role combobox). Other native input attributes and listeners go to it too",
			},
		],
	},

	"smoked-popover": {
		name: "SmokedPopover",
		slug: "smoked-popover",
		description:
			"A smoked-glass popover that unfolds from its trigger in place: trigger and panel are one piece of glass, the panel pours out through a neck that thickens and draws back into the trigger on close",
		category: "overlays",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: ["glass", "smoked", "webgl", "popover", "overlay", "dialog", "compound", "dark"],
		props: [
			{
				name: "open",
				type: "boolean",
				default: "false",
				description: "Whether the panel is open. Bindable",
			},
			{
				name: "onOpenChange",
				type: "(open: boolean) => void",
				description: "Called whenever the panel opens or closes, however it happened",
			},
			{
				name: "side",
				type: '"top" | "bottom" | "left" | "right"',
				default: '"bottom"',
				description:
					"Side of the trigger the panel opens on. Flips when only the opposite side has room",
			},
			{
				name: "align",
				type: '"start" | "center" | "end"',
				default: '"center"',
				description:
					"Alignment along the trigger's cross axis. Changes when the panel would leave the viewport",
			},
			{
				name: "offset",
				type: "number",
				default: "8",
				description: "Gap between the trigger and the panel in pixels; the glass neck crosses it",
			},
			{
				name: "dismissible",
				type: "boolean",
				default: "true",
				description: "Whether Escape and a press outside close the panel",
			},
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"Press-light colour: cyan, blue, violet, magenta, green, amber, or #rgb / #rrggbb",
			},
			{
				name: "backdrop",
				type: '"none" | "page" | Element | HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas | GlassBackdropProvider',
				default: '"none"',
				description:
					'What the glass shows through: flat smoke, "page" (the live page behind the glass, repainted once it settles), an <img> or <canvas> on the page (sampled where it sits), a detached image, or a provider object',
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description:
					"Additional CSS classes on the root, which holds the trigger's place. The panel is not portalled: raise the root's z-index if a later sibling paints over it",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable root element. Other native div attributes go to it too",
			},
		],
		slots: [
			{
				name: "children",
				description:
					"A SmokedPopoverTrigger (the button; class, ref and native button attributes) and a SmokedPopoverContent (the role=dialog panel; label, class, ref)",
			},
		],
	},

	"smoked-menu": {
		name: "SmokedMenu",
		slug: "smoked-menu",
		description:
			"A smoked-glass menu that grows from its trigger on any side, with submenus that pour from their rows, checkbox and radio items, groups and shortcut text; the active item is a lens holding a soft light",
		category: "navigation",
		group: "fancy",
		status: "done",
		dependencies: ["smoked-popover"],
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: [
			"glass",
			"smoked",
			"webgl",
			"menu",
			"dropdown",
			"submenu",
			"compound",
			"accessibility",
			"dark",
		],
		props: [
			{
				name: "open",
				type: "boolean",
				default: "false",
				description: "Whether the menu is open. Bindable",
			},
			{
				name: "onOpenChange",
				type: "(open: boolean) => void",
				description: "Called whenever the menu opens or closes, however it happened",
			},
			{
				name: "side",
				type: '"top" | "bottom" | "left" | "right"',
				default: '"bottom"',
				description:
					"Side of the trigger the menu grows on. Flips when only the opposite side has room",
			},
			{
				name: "align",
				type: '"start" | "center" | "end"',
				default: '"start"',
				description:
					"Alignment along the trigger's cross axis. Changes when the menu would leave the viewport",
			},
			{
				name: "offset",
				type: "number",
				default: "8",
				description: "Gap between the trigger and the menu in pixels; the glass neck crosses it",
			},
			{
				name: "loop",
				type: "boolean",
				default: "true",
				description: "Whether arrow-key navigation wraps at the ends",
			},
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"Colour of the light under the active item and of a press: cyan, blue, violet, magenta, green, amber, or #rgb / #rrggbb. Destructive items light rose",
			},
			{
				name: "backdrop",
				type: '"none" | "page" | Element | HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas | GlassBackdropProvider',
				default: '"none"',
				description:
					'What the glass shows through: flat smoke, "page" (the live page behind the glass), an <img> or <canvas> on the page, a detached image, or a provider object',
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description:
					"Additional CSS classes on the root, which holds the trigger's place. The menu is not portalled: raise the root's z-index if a later sibling paints over it",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable root element. Other native div attributes go to it too",
			},
		],
		slots: [
			{
				name: "children",
				description:
					"A SmokedMenuTrigger and a SmokedMenuContent holding SmokedMenuItem (onSelect, disabled, variant, shortcut, closeOnSelect, icon), SmokedMenuCheckboxItem (checked bindable), SmokedMenuRadioGroup (value bindable) with SmokedMenuRadioItem, SmokedMenuGroup, SmokedMenuLabel, SmokedMenuSeparator and SmokedMenuSub (SmokedMenuSubTrigger + SmokedMenuSubContent)",
			},
		],
	},

	"smoked-select": {
		name: "SmokedSelect",
		slug: "smoked-select",
		description:
			"A smoked-glass select: the list swells out of the button on a liquid neck that stretches and snaps, then rests as its own piece of glass with the active option as a sliding lens",
		category: "forms",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: ["glass", "smoked", "webgl", "select", "listbox", "combobox", "dropdown", "form", "dark"],
		props: [
			{
				name: "options",
				type: "{ value: string; label: string; disabled?: boolean }[]",
				required: true,
				description: "The options to choose from, in order",
			},
			{
				name: "value",
				type: "string",
				default: '""',
				description: 'The selected value. Bindable; "" means nothing is selected',
			},
			{
				name: "onValueChange",
				type: "(value: string) => void",
				description: "Called with the new value whenever the selection changes",
			},
			{
				name: "placeholder",
				type: "string",
				default: '"Select"',
				description: "Shown in the button while nothing is selected",
			},
			{
				name: "side",
				type: '"bottom" | "top"',
				default: '"bottom"',
				description: "Side of the button the list opens on; it flips when there is no room",
			},
			{
				name: "align",
				type: '"start" | "center" | "end"',
				default: '"start"',
				description: "Alignment of a list wider than the button, along the writing direction",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description:
					"Blocks opening and leaves the value out of form submission. Overridden by a surrounding FormField",
			},
			{
				name: "name",
				type: "string",
				default: "undefined",
				description:
					"Native name: a hidden native select carries the value in form submission and follows a form reset",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description:
					"A value must be picked before the form submits. Overridden by a surrounding FormField",
			},
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"Press-light colour: cyan, blue, violet, magenta, green, amber, or #rgb / #rrggbb",
			},
			{
				name: "backdrop",
				type: '"none" | "page" | Element | HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas | GlassBackdropProvider',
				default: '"none"',
				description:
					'What the glass shows through: flat smoke, "page" (the live page behind the glass), an <img> or <canvas> on the page, a detached image, or a provider object',
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "label",
				type: "string",
				default: "undefined",
				description:
					"Accessible name of the button and the list, for a control with no visible label",
			},
			{
				name: "id",
				type: "string",
				default: "undefined",
				description: "Id of the button. Overridden by a surrounding FormField",
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description:
					"Additional CSS classes on the root, which reserves the button's place (set the width here). The list overlays what follows",
			},
			{
				name: "ref",
				type: "HTMLButtonElement | null",
				default: "null",
				description:
					"Bindable button (role combobox). Other native button attributes and listeners go to it too",
			},
		],
	},

	"smoked-dialog": {
		name: "SmokedDialog",
		slug: "smoked-dialog",
		description:
			"A modal pane of frosted smoked glass that rises over the dimmed page on a spring with a slight overshoot, its rim catching a soft light as it lands; an alert mode for decisions that interrupt",
		category: "overlays",
		group: "fancy",
		status: "done",
		dependencies: ["smoked-button"],
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: ["glass", "smoked", "webgl", "dialog", "modal", "alertdialog", "overlay", "dark"],
		props: [
			{
				name: "open",
				type: "boolean",
				default: "false",
				description: "SmokedDialog: whether the dialog is open. Bindable",
			},
			{
				name: "onOpenChange",
				type: "(open: boolean) => void",
				description:
					"SmokedDialog: called whenever open changes (the trigger, a Close, Escape or an outside press)",
			},
			{
				name: "alert",
				type: "boolean",
				default: "false",
				description:
					'SmokedDialog: role="alertdialog". An outside press never closes it, Escape does, and focus starts on the first SmokedDialogClose that is not destructive',
			},
			{
				name: "dismissible",
				type: "boolean",
				default: "true",
				description:
					"SmokedDialog: Escape and an outside press close the dialog. Ignored with alert",
			},
			{
				name: "initialFocus",
				type: "HTMLElement | null",
				default: "null",
				description:
					"SmokedDialogContent: element focused on open. Default: the first focusable element (alert: the least destructive Close)",
			},
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"SmokedDialogContent: colour of the light the rim catches as the pane lands (a house hue or #rgb / #rrggbb). On a Trigger or Close: its press light",
			},
			{
				name: "backdrop",
				type: '"none" | "page" | Element | HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas | GlassBackdropProvider',
				default: '"page"',
				description:
					'SmokedDialogContent: what the glass shows through. "page" reads the dimmed page behind the pane; "none" is flat smoke',
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "destructive",
				type: "boolean",
				default: "false",
				description:
					"SmokedDialogClose: the action that does harm. It glows rose, and an alert dialog never starts focus on it",
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description:
					"SmokedDialogContent: classes on the glass pane (width, padding, radius). Title, Description, Trigger and Close take their own",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description:
					'SmokedDialogContent: the dialog element (role "dialog" or "alertdialog"). Trigger and Close bind their button',
			},
		],
		slots: [
			{
				name: "children",
				description:
					"SmokedDialog holds a SmokedDialogTrigger (SmokedButton props) and a SmokedDialogContent, which holds SmokedDialogTitle, SmokedDialogDescription, the body and SmokedDialogClose buttons (SmokedButton props; a click handler that calls preventDefault() keeps the dialog open)",
			},
		],
	},

	"smoked-badge": {
		name: "SmokedBadge",
		slug: "smoked-badge",
		description:
			"A short smoked-glass pill for one or two words; a soft band of light in a house hue drifts slowly through the thickness of the glass behind the label. Other native attributes are forwarded to the span",
		category: "data-display",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: ["glass", "smoked", "badge", "label", "status", "webgl", "shader", "dark"],
		props: [
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"Colour of the band of light: cyan, blue, violet, magenta, green, amber, or #rgb / #rrggbb",
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "size",
				type: '"sm" | "md"',
				default: '"md"',
				description: "Height (20 / 24 px), padding and type size",
			},
			{
				name: "flow",
				type: "boolean",
				default: "true",
				description:
					"Let the band drift through the glass; false holds it still, left of centre (as reduced motion does)",
			},
			{
				name: "speed",
				type: "number",
				default: "1",
				description: "Drift speed multiplier; 1 is one glide across and back in about 9 s",
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description: "Additional CSS classes",
			},
			{
				name: "ref",
				type: "HTMLSpanElement | null",
				default: "null",
				description: "Bindable rendered span",
			},
		],
		slots: [{ name: "children", description: "The label: one or two words" }],
	},

	"smoked-action-button": {
		name: "SmokedActionButton",
		slug: "smoked-action-button",
		description:
			"A smoked-glass button for an async action: its icon leaves the body as a droplet while the action runs, melts back when it settles, then the outcome shows and is announced. Other native attributes are forwarded to the button",
		category: "buttons",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: ["glass", "smoked", "button", "async", "loading", "status", "webgl", "shader"],
		props: [
			{
				name: "onAction",
				type: "() => unknown",
				description:
					"The action. Return a promise to keep the button busy until it settles: resolve shows successLabel, reject (or a throw) shows errorLabel. Anything else counts as done at once",
			},
			{
				name: "pendingLabel",
				type: "string",
				description: "Shown and announced while the action runs; unset keeps the label",
			},
			{
				name: "successLabel",
				type: "string",
				default: '"Done"',
				description: "Shown and announced after the action resolves",
			},
			{
				name: "errorLabel",
				type: "string",
				default: '"Failed"',
				description: "Shown and announced (assertively) after the action rejects",
			},
			{
				name: "resetAfter",
				type: "number",
				default: "1800",
				description: "How long the outcome shows before the button returns to idle, in ms",
			},
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"Light colour: cyan, blue, violet, magenta, green, amber, or #rgb / #rrggbb. The outcome answers in green or amber",
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "size",
				type: '"sm" | "md" | "lg"',
				default: '"md"',
				description: "Height (36 / 44 / 56 px), padding and type size",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Native disabled",
			},
			{
				name: "icon",
				type: "Snippet",
				description:
					"The trailing icon that leaves as the droplet; an arrow by default. Decorative (aria-hidden)",
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description:
					"Additional CSS classes on the outer element (margins, width); the droplet docks in the room it reserves beside the button",
			},
			{
				name: "ref",
				type: "HTMLButtonElement | null",
				default: "null",
				description: "Bindable rendered button",
			},
		],
		slots: [
			{ name: "children", description: "The label" },
			{ name: "icon", description: "The trailing icon (Svelte snippet)" },
		],
	},

	"smoked-accordion": {
		name: "SmokedAccordion",
		slug: "smoked-accordion",
		description:
			"Smoked-glass tiles that part to open one: closed items sit joined as one slab, and the open tile stands apart with a gap, reaches a little past its height and settles while its neighbours slide",
		category: "navigation",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: ["glass", "smoked", "webgl", "accordion", "disclosure", "faq", "collapse", "compound"],
		props: [
			{
				name: "type",
				type: '"single" | "multiple"',
				default: '"single"',
				description: "single keeps one item open at a time, multiple lets any number be",
			},
			{
				name: "value",
				type: "string | string[]",
				default: "undefined",
				description:
					'The open item, bindable: a string for type="single" ("" when none is open), a string array for type="multiple"',
			},
			{
				name: "onValueChange",
				type: "(value: string | string[]) => void",
				description: "Called with the new value each time an item opens or closes",
			},
			{
				name: "collapsible",
				type: "boolean",
				default: "false",
				description: 'With type="single", lets the open item close again',
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Disables every item",
			},
			{
				name: "headingLevel",
				type: "1 | 2 | 3 | 4 | 5 | 6",
				default: "3",
				description: "Level of the heading that wraps each trigger",
			},
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"Press-light colour: cyan, blue, violet, magenta, green, amber, or #rgb / #rrggbb",
			},
			{
				name: "backdrop",
				type: '"none" | "page" | Element | HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas | GlassBackdropProvider',
				default: '"none"',
				description:
					'What the glass shows through: flat smoke, "page" (the live page behind the glass), an <img> or <canvas> on the page, a detached image, or a provider object',
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description:
					"Additional CSS classes on the root; set the tile corner radius here (rounded-*)",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable root element",
			},
			{
				name: "SmokedAccordionItem.value",
				type: "string",
				required: true,
				description: "The item's value: what the accordion's value holds while it is open",
			},
			{
				name: "SmokedAccordionItem.disabled",
				type: "boolean",
				default: "false",
				description: "Disables this item; its trigger is skipped by the arrow keys",
			},
		],
		slots: [
			{
				name: "children",
				description:
					"SmokedAccordionItem elements, each holding a SmokedAccordionTrigger and a SmokedAccordionContent. Up to 8 share the glass; more draw a CSS tile of their own",
			},
		],
	},

	"smoked-toast": {
		name: "SmokedToast",
		slug: "smoked-toast",
		description:
			"Smoked-glass toasts: call smokedToast() from anywhere and mount <SmokedToaster /> once. A new toast springs in from the edge while one pass of light runs back through the stack; older toasts step back, the stack opens on hover or focus, and a swipe dismisses",
		category: "overlays",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: [
			"glass",
			"smoked",
			"webgl",
			"toast",
			"notification",
			"snackbar",
			"live-region",
			"overlay",
		],
		props: [
			{
				name: "position",
				type: '"top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right"',
				default: '"bottom-right"',
				description: "Corner (or edge centre) the stack anchors to",
			},
			{
				name: "duration",
				type: "number",
				default: "5000",
				description:
					"Default time on screen, ms, for toasts that do not set their own; loading toasts stay until updated",
			},
			{
				name: "max",
				type: "number",
				default: "3",
				description: "Toasts kept at once (1 to 5); a new one past it pushes out the oldest",
			},
			{
				name: "label",
				type: "string",
				default: '"Notifications"',
				description: "Accessible name of the list of toasts",
			},
			{
				name: "closeLabel",
				type: "string",
				default: '"Dismiss"',
				description: "Accessible name of each close button",
			},
			{
				name: "backdrop",
				type: '"none" | "page" | Element | HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas | GlassBackdropProvider',
				default: '"page"',
				description:
					'What the glass shows through; same values as SmokedGlass. The default `"page"` frosts the page behind the toasts',
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "glows",
				type: "Partial<Record<SmokedToastVariant, string>>",
				default: "undefined",
				description:
					"Glow hue per variant, over the defaults (default violet, info blue, success green, error red, loading violet)",
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description: "Additional CSS classes on the toaster box",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable toaster box",
			},
			{
				name: "smokedToast(message, options)",
				type: "(message: string | SmokedToastOptions, options?: SmokedToastOptions) => string",
				description:
					"Shows a toast and returns its id; options.id updates an existing toast in place. Also smokedToast.success / error / info / loading / promise / dismiss",
			},
			{
				name: "SmokedToastOptions",
				type: '{ id?: string; title?: string; description?: string; variant?: "default" | "success" | "error" | "info" | "loading"; duration?: number; action?: { label: string; onClick: () => void }; onClose?: (reason) => void }',
				description:
					"Error toasts are announced in the assertive live region, everything else in the polite one",
			},
		],
	},

	"smoked-date-reel": {
		name: "SmokedDateReel",
		slug: "smoked-date-reel",
		description:
			"Date and time wheels behind a smoked-glass lens: flick a wheel and it glides on, slows under friction and seats on a value; drag past an end and it stretches and springs back. Each wheel is a spinbutton with arrow, page, Home/End and typed-digit keys, and a hidden field submits the value as a native date, time or datetime-local input does",
		category: "forms",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: ["glass", "smoked", "webgl", "date", "time", "picker", "wheel", "spinbutton", "form"],
		props: [
			{
				name: "value",
				type: "Date | string | null",
				default: "null",
				description:
					"Current value; bindable. A Date or a YYYY-MM-DD / HH:mm / YYYY-MM-DDTHH:mm string, read in local time, written back as a Date. null shows today and submits nothing",
			},
			{
				name: "onValueChange",
				type: "(value: Date) => void",
				description: "Called with the new value when a wheel lands on a new one or a key moves it",
			},
			{
				name: "mode",
				type: '"date" | "time" | "datetime"',
				default: '"date"',
				description: "Day, month and year wheels; hour and minute wheels; or both",
			},
			{
				name: "min",
				type: "Date | string | null",
				description:
					"Earliest value, same shapes as value; in time mode only its time of day counts",
			},
			{
				name: "max",
				type: "Date | string | null",
				description: "Latest value, same shapes as value",
			},
			{
				name: "minuteStep",
				type: "number",
				default: "1",
				description: "Minutes between rows of the minute wheel, 1 to 30",
			},
			{
				name: "locale",
				type: "string",
				description:
					"BCP 47 locale for the order of the wheels, the month names and the wheel labels; the runtime's own by default",
			},
			{
				name: "hour12",
				type: "boolean",
				default: "false",
				description: "A 12-hour wheel plus an AM/PM wheel instead of a 24-hour wheel",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Blocks every wheel; a disabled reel submits nothing",
			},
			{
				name: "name",
				type: "string",
				description:
					"Form field name: a hidden field submits YYYY-MM-DD, HH:mm or YYYY-MM-DDTHH:mm",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description: "Blocks a form submit until a value is picked",
			},
			{
				name: "glow",
				type: "string",
				default: '"violet"',
				description:
					"Light of the lens: cyan, blue, violet, magenta, green, amber, or #rgb / #rrggbb",
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night or day glass, or "auto": picked from what is behind it, as for SmokedGlass',
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes on the outer group element",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable outer element (the role=group that holds the wheels)",
			},
		],
	},

	"smoked-sweep": {
		name: "SmokedSweep",
		slug: "smoked-sweep",
		description:
			"A page-turn transition as a function: smokedSweep() sweeps a band of smoked glass with a lit ivory edge across the viewport, runs your page swap while the screen is covered, then carries the band off to reveal the new page. Promise-based for any router; the optional SmokedSweep component holds the options and exposes sweep(onCovered?), which returns the sweep's promise, and cancel(), which aborts every sweep it started",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [{ source: "Liquid Glass UI", url: "https://liquidglass.onemorethink.dev/" }],
		tags: [
			"glass",
			"smoked",
			"webgl",
			"page transition",
			"route",
			"navigation",
			"overlay",
			"sweep",
		],
		props: [
			{
				name: "direction",
				type: '"left" | "right" | "up" | "down"',
				default: '"right"',
				description: "Which way the band travels",
			},
			{
				name: "colors",
				type: "string[]",
				default: '["violet", "blue"]',
				description:
					"Up to four house hue names (cyan, blue, violet, magenta, green, amber) or CSS colours for the sheets of light that run ahead of the glass; the first also lights its leading edge",
			},
			{
				name: "tone",
				type: '"auto" | "night" | "day"',
				default: '"auto"',
				description:
					'Night (smoked dark glass), day (pale frosted glass), or "auto": picked from the page background when the sweep starts',
			},
			{
				name: "duration",
				type: "number",
				default: "1200",
				description: "Cover plus reveal, in ms (240 to 8000); the swap's own time comes on top",
			},
			{
				name: "zIndex",
				type: "number",
				default: "2147483000",
				description: "Stacking order of the band",
			},
			{
				name: "phase",
				type: '"idle" | "covering" | "covered" | "revealing"',
				default: '"idle"',
				description: "Current phase (read-only, bindable)",
			},
			{
				name: "smokedSweep().onCovered",
				type: "() => void | Promise<void>",
				description:
					"Called once the screen is covered: swap the page here. A returned promise is awaited before the reveal. An abort does not stop it, so check the signal after an await",
			},
			{
				name: "smokedSweep().onPhase",
				type: '(phase: "covering" | "covered" | "revealing" | "idle") => void',
				description: "Called on every phase change",
			},
			{
				name: "smokedSweep().signal",
				type: "AbortSignal",
				description:
					"Cancels the sweep: the band is removed at once, a queued sweep does not wait its turn, and the promise rejects with the reason (an AbortError)",
			},
		],
	},

	ornament: {
		name: "Ornament",
		slug: "ornament",
		description:
			"A glass bauble hanging from a thread, drawn in WebGL, that sways, can be nudged or dragged, swings back and settles",
		category: "effects",
		group: "fancy",
		status: "done",
		tags: ["webgl", "shader", "physics", "pendulum", "seasonal", "interactive", "glass"],
		props: [
			{
				name: "color",
				type: "string",
				default: '"#b9c0cc"',
				description: "Colour of the glass, #rgb or #rrggbb",
			},
			{
				name: "finish",
				type: '"gloss" | "matte" | "glitter"',
				default: '"gloss"',
				description: "Surface: clear glass, soft velvet or fine glitter",
			},
			{
				name: "band",
				type: '"none" | "stripe" | "dots"',
				default: '"none"',
				description: "Metallic band around the equator",
			},
			{
				name: "size",
				type: "number",
				default: "120",
				description: "Diameter of the sphere in CSS pixels. The box is twice as wide",
			},
			{
				name: "threadLength",
				type: "number",
				default: "96",
				description: "Length of the thread above the cap, in CSS pixels",
			},
			{
				name: "swing",
				type: "number",
				default: "0.2",
				description: "Idle sway, 0..1. 0 hangs perfectly still at rest",
			},
			{
				name: "interactive",
				type: "boolean",
				default: "true",
				description:
					"Hover nudges, drag and arrow keys move it. Off: decorative and hidden from assistive tech",
			},
			{
				name: "glow",
				type: "number",
				default: "0.5",
				description: "Strength of the soft halo behind the sphere, 0..1",
			},
			{
				name: "seed",
				type: "number",
				default: "1",
				description:
					"Seed for the glitter, the resting turn and the sway phase. Read once, on mount",
			},
			{
				name: "label",
				type: "string",
				default: '"Swing the ornament"',
				description: "Accessible name while interactive",
			},
		],
	},

	"gift-reveal": {
		name: "GiftReveal",
		slug: "gift-reveal",
		description:
			"A wrapped 3D gift box, drawn with CSS only, that unties, lifts its lid and releases a warm light as your content rises out",
		category: "effects",
		group: "fancy",
		status: "done",
		tags: ["gift", "reveal", "3d", "css", "surprise", "unbox", "celebration", "interactive"],
		props: [
			{
				name: "open",
				type: "boolean",
				default: "false",
				description: "Whether the box is open; bindable",
			},
			{
				name: "trigger",
				type: '"click" | "manual"',
				default: '"click"',
				description:
					"What opens the box. click: the box is a button (click, tap, Enter or Space). manual: only the open prop does",
			},
			{
				name: "once",
				type: "boolean",
				default: "false",
				description: "Once opened, a press cannot close it again (the open prop still can)",
			},
			{
				name: "color",
				type: "string",
				default: '"#26324d"',
				description: "Wrapping paper colour, #rgb or #rrggbb",
			},
			{
				name: "ribbonColor",
				type: "string",
				default: '"#e9d6ad"',
				description: "Ribbon and bow colour, #rgb or #rrggbb",
			},
			{
				name: "glowColor",
				type: "string",
				default: '"#ffd28a"',
				description: "Colour of the light that rises out of the box, #rgb or #rrggbb",
			},
			{
				name: "size",
				type: "number",
				default: "160",
				description: "Box width in pixels. The component is 1.8 × this wide and 2.1 × tall",
			},
			{
				name: "speed",
				type: "number",
				default: "1",
				description: "Playback speed multiplier: 2 plays twice as fast",
			},
			{
				name: "label",
				type: "string",
				default: '"Open"',
				description: "Accessible name of the box button",
			},
			{
				name: "onopen",
				type: "() => void",
				description: "Called when the box starts to open, whatever opened it",
			},
			{
				name: "onclose",
				type: "() => void",
				description: "Called when the box starts to close, whatever closed it",
			},
		],
		slots: [{ name: "children", description: "The revealed content" }],
	},

	"liquid-text": {
		name: "LiquidText",
		slug: "liquid-text",
		description:
			"Big text that liquefies along the cursor's path via a raw-WebGL fluid solver, with chromatic-aberration fringing that relaxes back over time",
		category: "text",
		group: "fancy",
		status: "done",
		credits: [
			{ source: "Inspired by ryanritzenthaler.com (behavioral study)" },
			{ source: "Fluid solver after Pavel Dobryakov's WebGL fluid simulation" },
		],
		tags: ["text", "webgl", "fluid", "displacement", "cursor", "shader", "chromatic-aberration"],
		props: [
			{ name: "text", type: "string", default: '"Liquid"', description: "Text to display" },
			{
				name: "font",
				type: "string",
				default: '""',
				description: "Font family; empty string resolves via getComputedStyle(host).fontFamily",
			},
			{
				name: "fontSize",
				type: "number",
				default: "0",
				description: "Font size in pixels; 0 auto-fits to the container width",
			},
			{
				name: "fontWeight",
				type: "number | string",
				default: "700",
				description: "Font weight",
			},
			{
				name: "lightColor",
				type: "string",
				default: '"#000000"',
				description: "Text color in light mode",
			},
			{
				name: "darkColor",
				type: "string",
				default: '"#ffffff"',
				description: "Text color in dark mode",
			},
			{ name: "class", type: "string", description: "Additional CSS classes" },
			{
				name: "strength",
				type: "number",
				default: "0.5",
				description: "Geometric UV warp gain",
			},
			{
				name: "radius",
				type: "number",
				default: "160",
				description: "Splat radius in screen pixels",
			},
			{
				name: "forceGain",
				type: "number",
				default: "17",
				description: "Mouse-delta to force multiplier",
			},
			{
				name: "dissipation",
				type: "number",
				default: "0.98",
				description: "Per-frame velocity decay factor",
			},
			{
				name: "viscosity",
				type: "number",
				default: "4",
				description: "Jacobi viscous diffusion strength (8 iterations)",
			},
			{
				name: "chromaticRatio",
				type: "number",
				default: "0.2",
				description: "Chromatic offset as a ratio of the warp",
			},
			{
				name: "staticBelow",
				type: "number",
				default: "1024",
				description:
					"innerWidth at/below which the component renders as static DOM text (also used at mount)",
			},
			{
				name: "interactive",
				type: "boolean",
				default: "true",
				description: "Whether pointer movement drives the fluid simulation",
			},
			{
				name: "pauseWhenHidden",
				type: "boolean",
				default: "true",
				description: "Pause the render loop while the document is hidden",
			},
		],
	},

	// =========================================================================
	// AI — chat & agent surfaces
	// =========================================================================
	"pixel-loader": {
		name: "PixelLoader",
		slug: "pixel-loader",
		description:
			"Grid of pixels pulsing in a diagonal wave as a pre-token loading indicator for AI responses",
		category: "ai-chat",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "reasoning", "loading", "indicator"],
		props: [
			{ name: "cols", type: "number", default: "5", description: "Number of pixel columns" },
			{ name: "rows", type: "number", default: "5", description: "Number of pixel rows" },
			{
				name: "cellSize",
				type: "number",
				default: "6",
				description: "Size of a single pixel in px",
			},
			{ name: "gap", type: "number", default: "2", description: "Space between pixels in px" },
			{
				name: "color",
				type: "string",
				default: '"var(--ft-pixel-color, currentColor)"',
				description: "Pixel colour, any CSS colour value",
			},
			{
				name: "speed",
				type: "number",
				default: "1.6",
				description: "Duration of one full pulse cycle in seconds",
			},
			{
				name: "label",
				type: "string",
				default: '"Loading"',
				description: "Accessible label announced by assistive tech",
			},
		],
	},
	"typing-indicator": {
		name: "TypingIndicator",
		slug: "typing-indicator",
		description:
			"Animated three-dot presence indicator with a staggered CSS wave, tuned to signal activity without pulling focus",
		category: "ai-chat",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "chat", "indicator", "presence"],
		props: [
			{ name: "size", type: "number", default: "6", description: "Dot diameter in pixels" },
			{
				name: "color",
				type: "string",
				default: '"var(--ft-typing-color, currentColor)"',
				description: "Dot color; any CSS color or custom property expression",
			},
			{
				name: "speed",
				type: "number",
				default: "1.2",
				description: "Duration of one full animation cycle in seconds",
			},
			{
				name: "label",
				type: "string",
				default: '"Typing"',
				description: "Visually hidden text announced to assistive technology",
			},
		],
	},
	"thinking-indicator": {
		name: "ThinkingIndicator",
		slug: "thinking-indicator",
		description:
			"Live agent status line with a shimmering activity label and an elapsed timer, as a bare inline row or a bordered status pill",
		category: "ai-agents",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "agents", "reasoning", "status", "indicator"],
		props: [
			{
				name: "status",
				type: "string",
				description: 'What the agent is doing right now, e.g. "Reading files"',
				required: true,
			},
			{
				name: "running",
				type: "boolean",
				default: "true",
				description: "Whether the activity is in flight: drives the shimmer and the live timer",
			},
			{
				name: "variant",
				type: '"inline" | "pill"',
				default: '"inline"',
				description: "Bare text row, or a bordered chip with a leading pulse dot",
			},
			{
				name: "since",
				type: "number",
				description: "Epoch ms the activity started; the internal stopwatch ticks from it",
			},
			{
				name: "elapsedMs",
				type: "number",
				description: "Externally-driven elapsed time in ms; overrides the internal stopwatch",
			},
			{
				name: "showElapsed",
				type: "boolean",
				default: "true",
				description: "Show the elapsed duration alongside the status",
			},
		],
		slots: [
			{
				name: "done",
				description: "Rendered instead of the status label once running is false",
			},
		],
	},
	"streaming-text": {
		name: "StreamingText",
		slug: "streaming-text",
		description:
			"Renders a growing string as a live token stream: the appended delta lands tinted and settles, with an optional block cursor while the response is in flight",
		category: "ai-chat",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "chat", "streaming", "text", "reasoning"],
		props: [
			{
				name: "text",
				type: "string",
				description: "The accumulated text so far, not the latest delta; reassign as chunks arrive",
				required: true,
			},
			{
				name: "streaming",
				type: "boolean",
				default: "false",
				description: "Show a soft block cursor after the last character",
			},
			{
				name: "markdown",
				type: "boolean",
				default: "false",
				description:
					"Render as markdown instead of the tinted plain-text stream; disables the delta tint",
			},
			{
				name: "settleMs",
				type: "number",
				default: "350",
				description: "How long a newly arrived chunk stays tinted in ms, plain mode only",
			},
			{
				name: "tintColor",
				type: "string",
				description: "Colour a chunk fades from, and the cursor's fill; sets --ft-tint-color",
			},
			{
				name: "onComplete",
				type: "() => void",
				description: "Called once when streaming goes from true to false",
			},
		],
	},
	"reasoning-panel": {
		name: "ReasoningPanel",
		slug: "reasoning-panel",
		description:
			"Collapsible reasoning trace that streams while the model thinks, then folds itself into a one-line summary",
		category: "ai-agents",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "agents", "reasoning", "disclosure", "streaming"],
		props: [
			{
				name: "text",
				type: "string",
				description: "The reasoning trace so far; hand over a longer string to stream more in",
				required: true,
			},
			{
				name: "streaming",
				type: "boolean",
				default: "false",
				description:
					"Whether the trace is still growing; drives the timer, shimmer, and autoscroll",
			},
			{
				name: "open",
				type: "boolean",
				description:
					"Expanded state (bindable). Left undefined, the panel opens while streaming and collapses 600ms after it ends, until the reader toggles it by hand",
			},
			{
				name: "label",
				type: "string",
				default: '"Reasoning"',
				description: "Header text",
			},
			{
				name: "since",
				type: "number",
				description: "Epoch ms the current burst started at; pins the live timer's origin",
			},
			{
				name: "durationMs",
				type: "number",
				description:
					"Final duration for the summary line; falls back to the duration the panel measured itself",
			},
			{
				name: "maxHeight",
				type: "string",
				default: '"12rem"',
				description: "Scroll height of the trace once expanded",
			},
			{
				name: "onToggle",
				type: "(open: boolean) => void",
				description: "Called on every open/close, by click or on the panel's own initiative",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays open or close when the reader toggles the reasoning trace, once the user has enabled sound",
			},
		],
	},
	"chat-message": {
		name: "ChatMessage",
		slug: "chat-message",
		description:
			"One conversation turn, aligned and dressed by its role, streaming its body while the answer arrives, with an action rail that fades in on hover and a version navigator underneath",
		category: "ai-chat",
		group: "fancy",
		status: "done",
		dependencies: ["streaming-text"],
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "chat", "message", "compound", "streaming"],
		props: [
			{
				name: "role",
				type: '"user" | "assistant" | "system"',
				default: '"assistant"',
				description: "Who produced the turn; drives alignment, chrome, and the accessible name",
			},
			{
				name: "content",
				type: "string",
				default: '""',
				description:
					"The body so far, not the latest delta; reassign with a longer string as chunks arrive",
			},
			{
				name: "streaming",
				type: "boolean",
				default: "false",
				description: "Whether content is still growing; shows the trailing cursor",
			},
			{
				name: "markdown",
				type: "boolean",
				default: "false",
				description: "Render the body as markdown instead of a tinted plain-text stream",
			},
			{
				name: "timestamp",
				type: "Date | number",
				description:
					"When the turn was produced; rendered relative, with the exact time as its tooltip",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays press on a message action and select on a branch step, once the user has enabled sound",
			},
		],
		slots: [
			{ name: "avatar", description: "Rendered beside the body: an image, initials, an icon" },
			{
				name: "children",
				description: "Replaces the default body rendering entirely; content is then ignored",
			},
			{
				name: "actions",
				description: "The action rail — put ChatMessageActions here; fades in on hover or focus",
			},
			{
				name: "footer",
				description: "Rendered under the body — where ChatMessageBranches belongs",
			},
		],
	},
	"prompt-suggestions": {
		name: "PromptSuggestions",
		slug: "prompt-suggestions",
		description:
			"Row of prompt pills that cascade in after a reply lands, offering the user a next turn without composing one",
		category: "ai-chat",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "chat", "suggestions", "pills"],
		props: [
			{
				name: "suggestions",
				type: "string[]",
				description: "Prompt texts offered to the user, in display order",
				required: true,
			},
			{
				name: "onSelect",
				type: "(suggestion: string, index: number) => void",
				description: "Called with the chosen prompt and its index when a pill is activated",
			},
			{
				name: "visible",
				type: "boolean",
				default: "true",
				description: "Whether the pills are shown; flipping this to true replays the entrance",
			},
			{
				name: "staggerMs",
				type: "number",
				default: "60",
				description: "Delay between two consecutive pills entering, in milliseconds",
			},
			{
				name: "label",
				type: "string",
				default: '"Suggestions"',
				description: "Accessible name of the group wrapping the pills",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays select when a suggestion is picked, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "item",
				description: "Custom pill content, receiving the suggestion and its index",
			},
		],
	},
	"chat-error": {
		name: "ChatError",
		slug: "chat-error",
		description:
			"Quiet inline failure banner for a chat turn: the error, an optional detail line, and a retry button that disables itself while the retry is in flight",
		category: "ai-chat",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "chat", "error", "feedback", "retry"],
		props: [
			{
				name: "message",
				type: "string",
				default: '"Something went wrong"',
				description: "The failure line",
			},
			{
				name: "detail",
				type: "string",
				description: "Secondary muted line under the message, e.g. the error code",
			},
			{
				name: "onRetry",
				type: "() => void",
				description: "Pressing retry calls this; the retry button only exists when it is set",
			},
			{
				name: "retryLabel",
				type: "string",
				default: '"Retry"',
				description: "Label for the retry button",
			},
			{
				name: "retrying",
				type: "boolean",
				default: "false",
				description: "Whether a retry is in flight: disables the button and marks the row busy",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays the press cue on retry, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "icon",
				description: "Leading icon, replacing the default warning triangle",
			},
			{
				name: "children",
				description: "Rendered instead of the message and detail block",
			},
		],
	},
	"tool-call": {
		name: "ToolCall",
		slug: "tool-call",
		description:
			"One tool invocation in a disclosure card: status dot, tool name, duration, and the request and result payloads pretty-printed on expand",
		category: "ai-agents",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "agents", "tool", "disclosure"],
		props: [
			{
				name: "call",
				type: "ToolCallData",
				description:
					"The invocation to render: id, name, status, and whatever payloads exist so far",
				required: true,
			},
			{
				name: "open",
				type: "boolean",
				description:
					'Expanded state (bindable). Left undefined the card stays collapsed, except that a call with status "error" opens itself — until the reader toggles it by hand',
			},
			{
				name: "onToggle",
				type: "(open: boolean) => void",
				description: "Called on every open/close, by click or on the card's own initiative",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays open or close when the reader toggles the payloads, once the user has enabled sound",
			},
		],
		slots: [
			{ name: "input", description: "Replaces the default request rendering; receives call.input" },
			{
				name: "output",
				description: "Replaces the default result rendering; receives call.output",
			},
			{ name: "icon", description: "Leading icon, replacing the default wrench" },
		],
	},
	"tool-timeline": {
		name: "ToolTimeline",
		slug: "tool-timeline",
		description:
			"Compact session summary of an agent's tool calls: one row per action on a vertical rail, with the target it touched, its diff stats, and when it ran",
		category: "ai-agents",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "agents", "tool", "timeline", "activity"],
		props: [
			{
				name: "items",
				type: "ToolTimelineItemData[]",
				description: "The agent's activity log, oldest first",
				required: true,
			},
			{
				name: "onSelect",
				type: "(item: ToolTimelineItemData, index: number) => void",
				description: "Called when a row is activated; supplying it turns every row into a button",
			},
			{
				name: "compact",
				type: "boolean",
				default: "false",
				description: "Tighter rows with the detail line dropped",
			},
			{
				name: "label",
				type: "string",
				default: '"Activity"',
				description: "Accessible name for the list",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays select when a timeline entry is activated, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "item",
				description: "Replaces the built-in row body, keeping the rail and its dot",
			},
		],
	},
	"terminal-block": {
		name: "TerminalBlock",
		slug: "terminal-block",
		description:
			"Live command transcript: the prompt line, output as it streams in with its ANSI colours read, a block cursor while it runs, and an exit-status footer when it stops",
		category: "ai-agents",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "agents", "terminal", "streaming", "output"],
		props: [
			{
				name: "output",
				type: "string",
				description:
					"Everything the command has printed so far, not the latest chunk; reassign as lines arrive",
				required: true,
			},
			{
				name: "command",
				type: "string",
				description: "The command that produced the output, shown after the prompt glyph",
			},
			{
				name: "prompt",
				type: "string",
				default: '"$"',
				description: "Prompt glyph in front of the command",
			},
			{
				name: "running",
				type: "boolean",
				default: "false",
				description: "Whether the command is still running: shows the cursor, pins the scroll",
			},
			{
				name: "exitCode",
				type: "number | null",
				default: "null",
				description: "Anything other than null ends the run and shows the status footer",
			},
			{
				name: "durationMs",
				type: "number",
				description: "How long the run took, shown next to the exit status",
			},
			{
				name: "ansi",
				type: "boolean",
				default: "true",
				description:
					"Read the SGR subset and colour the output; false still strips the escapes, it just paints nothing",
			},
			{
				name: "maxHeight",
				type: "string",
				default: '"20rem"',
				description: "Height at which the output starts scrolling",
			},
		],
		slots: [
			{
				name: "header",
				description: "Title bar above the output — window dots, a file name, a copy button",
			},
		],
	},
	"code-diff": {
		name: "CodeDiff",
		slug: "code-diff",
		description:
			"Unified diff tuned for chat width: one foldable card per file, tinted add/delete rows, and a copy-safe gutter",
		category: "ai-agents",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "agents", "diff", "code", "review"],
		props: [
			{
				name: "diff",
				type: "string",
				description:
					"Raw unified diff text, headers and all; parsed on every change, so a patch still arriving can be handed over as it grows",
				required: true,
			},
			{
				name: "filename",
				type: "string",
				description: "Header label when the patch names no file, or names exactly one",
			},
			{
				name: "lineNumbers",
				type: "boolean",
				default: "true",
				description: "Whether to show the old/new line-number gutters",
			},
			{
				name: "collapsed",
				type: "boolean",
				default: "false",
				description:
					"Whether the bodies are folded away (bindable). Set it and the whole patch folds; a click folds one file and writes back whether anything is left open",
			},
			{
				name: "maxLines",
				type: "number",
				default: "0",
				description:
					'Lines shown per file before the rest hide behind a "Show N more lines" button; 0 shows everything',
			},
			{
				name: "wrap",
				type: "boolean",
				default: "false",
				description: "Whether long lines wrap instead of scrolling sideways",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays open or close as a file folds, and open when clamped lines are revealed, once the user has enabled sound",
			},
		],
	},
	sources: {
		name: "Sources",
		slug: "sources",
		description:
			"The citations under an answer: a pill carrying a stack of domain monograms and a count, expanding into scannable source cards with title, host, and the line worth reading",
		category: "ai-chat",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "chat", "citations", "sources", "compound"],
		props: [
			{
				name: "sources",
				type: "SourceData[]",
				description: "The documents backing the answer, in reading order",
				required: true,
			},
			{
				name: "open",
				type: "boolean",
				default: "false",
				description: "Whether the list is expanded; bindable",
			},
			{
				name: "onToggle",
				type: "(open: boolean) => void",
				description:
					"Called when the pill is clicked, with the state it moved to; driving open yourself does not fire it",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays open/close when the source list is expanded or collapsed, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "children",
				description:
					"Replaces the default trigger-and-list composition entirely; omit it and the root renders both",
			},
			{
				name: "item",
				description:
					"On SourcesList — replaces the default card; receives the source and its index",
			},
			{
				name: "icon",
				description: "On SourceCard — replaces the monogram: a favicon you host, a logo",
			},
		],
	},
	"inline-citation": {
		name: "InlineCitation",
		slug: "inline-citation",
		description:
			"A numbered reference that sits inside a sentence and reveals the document behind it — title, domain and snippet — in a floating card on hover or focus",
		category: "ai-chat",
		group: "fancy",
		status: "done",
		dependencies: ["sources"],
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "chat", "citations", "tooltip"],
		props: [
			{
				name: "source",
				type: "SourceData",
				description: "The document being cited; its title, domain and snippet fill the card",
				required: true,
			},
			{
				name: "index",
				type: "number",
				description: "The reference number shown in the marker, e.g. 3 renders [3]",
				required: true,
			},
			{
				name: "href",
				type: "string",
				default: "source.url",
				description:
					"Link target; an explicit empty string renders an unlinked marker that only reveals the card",
			},
			{
				name: "onOpen",
				type: "() => void",
				description: "Called each time the card appears, once per appearance rather than per hover",
			},
		],
		slots: [
			{
				name: "preview",
				description: "Replaces the default card body; receives the source",
			},
		],
	},
	"web-search": {
		name: "WebSearch",
		slug: "web-search",
		description:
			"A search the agent ran: the query in a search-bar header, an indeterminate scanning bar while it runs, and results that land one row at a time",
		category: "ai-chat",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "chat", "search", "results", "knowledge"],
		props: [
			{
				name: "query",
				type: "string",
				description: "What the agent looked up, shown in the search-bar header",
				required: true,
			},
			{
				name: "results",
				type: "SearchResultData[]",
				description: "Hits found so far, oldest first; appending to it lands a new row",
				required: true,
			},
			{
				name: "searching",
				type: "boolean",
				default: "false",
				description:
					"Whether the lookup is still running: drives the scanning bar and the waiting state",
			},
			{
				name: "onSelect",
				type: "(result: SearchResultData, index: number) => void",
				description: "Called when a row is activated; supplying it turns every row into a button",
			},
			{
				name: "maxVisible",
				type: "number",
				default: "0",
				description: "Rows shown before the expander takes over; 0 shows every result",
			},
			{
				name: "label",
				type: "string",
				default: '"Web search"',
				description: "Accessible name for the whole block",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays select on a picked result and open/close on the expander, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "item",
				description: "Replaces the built-in row body, keeping the row element and its behaviour",
			},
		],
	},
	"image-generation": {
		name: "ImageGeneration",
		slug: "image-generation",
		description:
			"Fixed frame that holds its place while a model draws: an empty outline, then a pixel grid working over a drifting dot field, then the finished image easing out of a blur",
		category: "ai-chat",
		group: "fancy",
		status: "done",
		dependencies: ["pixel-loader"],
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "chat", "image", "generation", "media"],
		props: [
			{
				name: "status",
				type: '"idle" | "generating" | "done" | "error"',
				description: "Which stage of the generation to render",
				required: true,
			},
			{
				name: "src",
				type: "string | null",
				description: 'The generated image, shown once status is "done"',
			},
			{
				name: "alt",
				type: "string",
				description: "Describes the image to assistive tech — typically the prompt",
				required: true,
			},
			{
				name: "aspectRatio",
				type: "string",
				default: '"1 / 1"',
				description: "CSS aspect-ratio of the frame, holding the layout across every state",
			},
			{
				name: "prompt",
				type: "string",
				description: "Muted caption line under the frame",
			},
			{
				name: "errorText",
				type: "string",
				default: '"Generation failed"',
				description: "The failure line shown in the error state",
			},
			{
				name: "onRetry",
				type: "() => void",
				description: "Pressing retry calls this; the retry button only exists when it is set",
			},
			{
				name: "onLoad",
				type: "() => void",
				description: "Called once the generated image has finished loading",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays the press cue on retry, once the user has enabled sound",
			},
		],
	},
	"agent-plan": {
		name: "AgentPlan",
		slug: "agent-plan",
		description:
			"Glanceable checklist of an agent's plan: a done/total count and completion bar over one row per step, with a status glyph, an optional detail line, and substeps indented under a rail",
		category: "ai-agents",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "agents", "plan", "checklist", "progress"],
		props: [
			{
				name: "steps",
				type: "PlanStepData[]",
				description:
					"The plan, in the order the agent means to work through it; nests one level via substeps",
				required: true,
			},
			{
				name: "label",
				type: "string",
				default: '"Plan"',
				description: "Header text, sitting beside the done/total count",
			},
			{
				name: "showProgress",
				type: "boolean",
				default: "true",
				description:
					"Whether the thin completion bar shows under the header; its fraction counts substeps as steps",
			},
			{
				name: "onSelect",
				type: "(step: PlanStepData) => void",
				description: "Called when a row is activated; supplying it turns every row into a button",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays select when a plan row is activated, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "item",
				description:
					"Replaces the built-in row body, keeping the glyph and the indent; receives the step and its position in visual order",
			},
		],
	},
	"subagent-list": {
		name: "SubagentList",
		slug: "subagent-list",
		description:
			"Fan-out panel for parallel workers: one row per delegated agent with its status dot, model badge, task, and its own progress bar",
		category: "ai-agents",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "agents", "parallel", "progress", "workers"],
		props: [
			{
				name: "agents",
				type: "SubagentData[]",
				description:
					"The delegated workers, in the order they were spawned: id, name, task, status, and optionally progress and model",
				required: true,
			},
			{
				name: "label",
				type: "string",
				description:
					'Accessible name for the list. Left unset it is derived from the statuses — "2 agents running" while anything runs, "3 agents finished" once the last one lands',
			},
			{
				name: "onSelect",
				type: "(agent: SubagentData, index: number) => void",
				description: "Called when a row is activated; supplying it turns every row into a button",
			},
			{
				name: "compact",
				type: "boolean",
				default: "false",
				description: "Tighter rows with the task line dropped",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays select when a subagent row is activated, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "item",
				description: "Replaces the built-in row body, keeping the status dot",
			},
		],
	},
	"approval-card": {
		name: "ApprovalCard",
		slug: "approval-card",
		description:
			"A human-in-the-loop gate before a side effect: the agent states what it is about to do, and the footer swaps its approve and deny buttons for a one-line verdict once someone decides",
		category: "ai-agents",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "agents", "approval", "human-in-the-loop", "gate"],
		props: [
			{
				name: "title",
				type: "string",
				description: 'What permission is being asked for, e.g. "Run database migration"',
				required: true,
			},
			{
				name: "description",
				type: "string",
				description: "Muted second line under the title — the consequence, the blast radius",
			},
			{
				name: "state",
				type: '"pending" | "approved" | "denied"',
				default: '"pending"',
				description:
					"Which side of the gate we are on (bindable). Buttons exist only while pending; writing a resolved value from outside settles the card without firing a callback",
			},
			{
				name: "destructive",
				type: "boolean",
				default: "false",
				description:
					"Marks the action as irreversible: red approve button, a warning tint on the card, and an alert mark on the shield so the warning is not carried by colour alone",
			},
			{
				name: "approveLabel",
				type: "string",
				default: '"Approve"',
				description: "Label for the approve button",
			},
			{
				name: "denyLabel",
				type: "string",
				default: '"Deny"',
				description: "Label for the deny button",
			},
			{
				name: "onApprove",
				type: "() => void",
				description: "Called when approve is pressed, after state has been written",
			},
			{
				name: "onDeny",
				type: "() => void",
				description: "Called when deny is pressed, after state has been written",
			},
			{
				name: "busy",
				type: "boolean",
				default: "false",
				description:
					"The consumer is executing the decision: both buttons go disabled and the card is marked aria-busy",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays select on both approve and deny, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "children",
				description:
					"Detail region between the header and the footer — a diff, a command preview, the payload about to be posted",
			},
		],
	},
	"recommendation-card": {
		name: "RecommendationCard",
		slug: "recommendation-card",
		description:
			"An agent's proposal awaiting an answer: a kicker, the recommendation, a confidence figure counted up beside a ring that fills to match, and two buttons that collapse into one quiet resolved line",
		category: "ai-agents",
		group: "fancy",
		status: "done",
		dependencies: ["number-ticker"],
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "agents", "recommendation", "confidence"],
		props: [
			{
				name: "title",
				type: "string",
				description: 'What the agent is proposing, e.g. "Add an index on orders.customer_id"',
				required: true,
			},
			{
				name: "description",
				type: "string",
				description: "Secondary muted line under the title — the reasoning, the expected effect",
			},
			{
				name: "confidence",
				type: "number",
				description:
					"How sure the agent is, from 0 to 1. Omitted, the whole confidence block disappears rather than reading as zero; out-of-range numbers are clamped and the band shifts colour at 0.75 and 0.5",
			},
			{
				name: "acceptLabel",
				type: "string",
				default: '"Apply"',
				description: "Label for the confirm button",
			},
			{
				name: "dismissLabel",
				type: "string",
				default: '"Dismiss"',
				description: "Label for the decline button",
			},
			{
				name: "onAccept",
				type: "() => void",
				description: "Called when the recommendation is accepted, after `state` has been written",
			},
			{
				name: "onDismiss",
				type: "() => void",
				description: "Called when the recommendation is dismissed, after `state` has been written",
			},
			{
				name: "state",
				type: '"open" | "accepted" | "dismissed"',
				default: '"open"',
				description:
					"Where the recommendation stands (bindable). Resolving swaps the buttons for a quiet line inside a polite live region; a resolved card refuses to resolve again",
			},
			{
				name: "badge",
				type: "string",
				description: 'Small kicker above the title, e.g. "Suggestion"',
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays select on accept and close on dismiss, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "children",
				description:
					"The detail region between the header and the footer — a snippet of the change being proposed",
			},
		],
	},
	"artifact-card": {
		name: "ArtifactCard",
		slug: "artifact-card",
		description:
			"A generated document as a tangible object: title, kind, a version navigator, and the first six lines of the text itself streaming in behind a fade",
		category: "ai-agents",
		group: "fancy",
		status: "done",
		dependencies: ["streaming-text"],
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "agents", "artifact", "document", "versioned", "streaming"],
		props: [
			{
				name: "title",
				type: "string",
				description: "What the document is called",
				required: true,
			},
			{
				name: "kind",
				type: "string",
				default: '"Document"',
				description: "The kind of thing it is, on the muted line under the title",
			},
			{
				name: "version",
				type: "number",
				description: "Which revision is on screen, 1-based; rendered as v3",
			},
			{
				name: "versionCount",
				type: "number",
				description: "How many revisions exist; with version the badge reads v3/5",
			},
			{
				name: "onVersionChange",
				type: "(version: number) => void",
				description:
					"Asked for another revision by 1-based number, never one outside its bounds; supplying it turns the badge into a navigator",
			},
			{
				name: "status",
				type: '"idle" | "streaming" | "done" | "error"',
				default: '"done"',
				description:
					"Where the document is in its life; streaming sweeps the top edge and trails a cursor, error grows a tinted footer",
			},
			{
				name: "preview",
				type: "string",
				description:
					"The text so far, not the latest delta; clamped to roughly six lines behind a bottom fade",
			},
			{
				name: "onOpen",
				type: "() => void",
				description:
					"Asked to open the document; supplying it makes the whole card activatable by click, Enter, or Space",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays press when the document is opened and select on a version step, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "actions",
				description:
					"Buttons for the top-right rail; each keeps its own click, without opening the card",
			},
		],
	},
	"ai-data-table": {
		name: "AiDataTable",
		slug: "ai-data-table",
		description:
			"Compact comparison table for a model's structured answer: real table semantics, tabular numeric columns, check-or-dash booleans, and one tintable column — rendered in the order it arrived, with no sorting",
		category: "ai-agents",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "agents", "table", "comparison", "structured-output"],
		props: [
			{
				name: "columns",
				type: "AiDataTableColumn[]",
				description:
					"Columns in render order: key, label, and optional align / numeric. A numeric column gets tabular figures and right alignment",
				required: true,
			},
			{
				name: "rows",
				type: "AiDataTableRow[]",
				description:
					"Rows keyed by column key, in the order the model produced them; a missing key renders as empty",
				required: true,
			},
			{
				name: "caption",
				type: "string",
				description:
					"Names the table for assistive tech; rendered in a visually-hidden <caption> unless captionVisible",
			},
			{
				name: "captionVisible",
				type: "boolean",
				default: "false",
				description: "Also shows the caption, as a muted line above the table",
			},
			{
				name: "dense",
				type: "boolean",
				default: "false",
				description: "Tighter rows, for a table read at a glance rather than studied",
			},
			{
				name: "highlightColumn",
				type: "string",
				description:
					"Key of the column to tint — the recommendation, or whichever criterion decided it",
			},
		],
		slots: [
			{
				name: "cell",
				description:
					"Replaces the default rendering of every cell; receives the raw value and { row, key }",
			},
		],
	},
	composer: {
		name: "Composer",
		slug: "composer",
		description:
			"The input at the bottom of a chat, taken apart: a root that owns the draft and eight parts that read it — a growing textarea, a send button that becomes a stop button, a toolbar, a model picker, an attachment row with its chips, and a completion menu you can mount twice on the same draft for / commands and @ mentions",
		category: "ai-chat",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "chat", "composer", "input", "compound"],
		props: [
			{
				name: "value",
				type: "string",
				default: '""',
				description:
					"The draft text, bindable. Cleared by a successful submit; the attachments are not, since only the consumer knows whether an upload is still in flight",
			},
			{
				name: "attachments",
				type: "AttachmentData[]",
				default: "[]",
				description:
					"Files riding along with the draft, bindable. The consumer owns uploading them and pushing the results here",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description:
					"Blocks typing, sending, and attaching. Every part reads it off the context, so one flag takes the whole composition inert",
			},
			{
				name: "streaming",
				type: "boolean",
				default: "false",
				description:
					"A response is arriving: the send button becomes a stop button, the textarea goes readonly rather than disabled, and a submit is refused whatever triggered it",
			},
			{
				name: "placeholder",
				type: "string",
				description:
					"Placeholder for the default input. Ignored once children replaces the composition — the ComposerInput inside it carries its own",
			},
			{
				name: "onSubmit",
				type: "(payload: { text: string; attachments: AttachmentData[] }) => void",
				description:
					"Called with the trimmed draft and a snapshot of the attachments. Never fires on an empty draft that carries no files",
			},
			{
				name: "onStop",
				type: "() => void",
				description: "Called when the stop button is pressed while streaming",
			},
			{
				name: "onAttach",
				type: "(files: File[]) => void",
				description:
					"Called with the files handed to the picker. Upload them, then push the results onto attachments — the composer never uploads anything itself",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays press on send and stop, select on a model or command pick and open/close on the model menu, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "children",
				description:
					"Replaces the default input-and-send-row composition entirely: mount the parts in whatever order the layout needs",
			},
			{
				name: "accessory",
				description:
					"An overlay covering the composer — a voice panel, a drop target, a confirmation. It sits above the composition rather than replacing it, so the draft is still there when it lifts",
			},
		],
	},
	"voice-input": {
		name: "VoiceInput",
		slug: "voice-input",
		description:
			"A mic button that opens into a recording panel: a live waveform painted from amplitude levels you supply, a stopwatch, the transcript as it arrives, and a cross and a check to throw it away or keep it",
		category: "ai-chat",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "chat", "voice", "waveform", "input"],
		props: [
			{
				name: "active",
				type: "boolean",
				default: "false",
				description:
					"Whether a recording is in progress (bindable). Every button writes through it; setting it from outside opens or closes the panel without firing a callback",
			},
			{
				name: "transcript",
				type: "string",
				default: '""',
				description:
					"Live text pushed by the consumer as their recogniser produces it, rendered muted under the waveform; a growing string grows in place",
			},
			{
				name: "samples",
				type: "ArrayLike<number>",
				description:
					"Amplitude levels in 0..1 bridged from your own audio pipeline, one entry per bar. The component never opens a microphone itself",
			},
			{
				name: "demo",
				type: "boolean",
				default: "false",
				description:
					"Draw a deterministic synthetic wave when no samples arrive, so the panel is legible on a page with no audio behind it. Real samples always win",
			},
			{
				name: "onStart",
				type: "() => void",
				description: "Called when the mic button starts a recording",
			},
			{
				name: "onStop",
				type: "() => void",
				description: "Called when the check ends the recording and keeps the transcript",
			},
			{
				name: "onCancel",
				type: "() => void",
				description: "Called when the cross abandons the recording",
			},
			{
				name: "height",
				type: "number",
				default: "48",
				description: "Waveform height in CSS pixels, clamped to 16..240",
			},
			{
				name: "color",
				type: "string",
				default: "var(--ft-voice-color, currentColor)",
				description:
					"Any CSS colour for the bars, including a var() or currentColor — written onto the canvas as its CSS color and read back resolved, because a 2D context understands neither",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays open on start, close on cancel and select on a confirmed recording, once the user has enabled sound",
			},
		],
	},
	"context-ring": {
		name: "ContextRing",
		slug: "context-ring",
		description:
			"How much of the context window is gone, in the space of a favicon: a donut that fills as the conversation grows, the compact count beside it, and an optional popover breaking the total down by what is holding it",
		category: "ai-chat",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "chat", "tokens", "context", "indicator"],
		props: [
			{
				name: "usage",
				type: "TokenUsageData",
				description:
					"Context-window consumption: tokens used, out of how many, and optionally the breakdown rows the popover lists",
				required: true,
			},
			{
				name: "size",
				type: "number",
				default: "28",
				description: "Outer diameter of the ring, in pixels; drives the viewBox and the radius",
			},
			{
				name: "strokeWidth",
				type: "number",
				default: "3",
				description:
					"Thickness of the track and the arc, in pixels; clamped to the radius so a thick ring cannot eat its own centre",
			},
			{
				name: "showLabel",
				type: "boolean",
				default: "true",
				description:
					'Whether the compact "12.4k / 200k" figure is shown beside the ring — exact under a thousand, one decimal under 100k, rounded above',
			},
			{
				name: "warnAt",
				type: "number",
				default: "0.75",
				description:
					"Fraction at which the ring leaves the quiet band and takes the running colour",
			},
			{
				name: "criticalAt",
				type: "number",
				default: "0.9",
				description:
					"Fraction at which the ring takes the error colour. Floored at warnAt, so a threshold set below the warning cannot create a band that never wins",
			},
			{
				name: "label",
				type: "string",
				default: '"Context usage"',
				description:
					"Accessible name for the meter, and — when expandable — for the button that contains it",
			},
			{
				name: "expandable",
				type: "boolean",
				default: "false",
				description:
					"Turns the ring into a button that toggles a popover listing usage.breakdown; closes on Escape, on a click outside, or on a second press",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays open/close on the breakdown popover, once the user has enabled sound",
			},
		],
	},
	"scroll-anchor": {
		name: "ScrollAnchor",
		slug: "scroll-anchor",
		description:
			"A scroll region that stays pinned to its last line while content streams in, lets go when the reader scrolls up, and floats a pill offering the way back down",
		category: "ai-chat",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "chat", "scroll", "streaming", "utility"],
		props: [
			{
				name: "active",
				type: "boolean",
				default: "true",
				description:
					"Whether the region pins itself to the bottom as content arrives — bind it to your streaming flag. False leaves an ordinary scroll box, and hides the return button with it",
			},
			{
				name: "bottomThreshold",
				type: "number",
				default: "40",
				description: "How close to the bottom (px) still counts as pinned",
			},
			{
				name: "returnLabel",
				type: "string",
				default: '"Jump to latest"',
				description: "Label on the floating return button, and its accessible name",
			},
			{
				name: "showReturn",
				type: "boolean",
				default: "true",
				description:
					"Whether the floating return button appears once the reader scrolls away from the bottom",
			},
			{
				name: "maxHeight",
				type: "string",
				default: '"100%"',
				description: "Height cap on the scrolling region — any CSS length",
			},
			{
				name: "onStickChange",
				type: "(stuck: boolean) => void",
				description: "Called when the region pins itself or lets go, never on every scroll",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays press on the return-to-latest pill, once the user has enabled sound",
			},
		],
		slots: [{ name: "children", description: "The scrolling content" }],
	},
	"thread-list": {
		name: "ThreadList",
		slug: "thread-list",
		description:
			"Conversation history for a chat sidebar: one row per thread with an unread dot, its last message, and a relative timestamp, plus selection and per-row delete",
		category: "ai-chat",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "chat", "threads", "history", "navigation"],
		props: [
			{
				name: "threads",
				type: "ThreadData[]",
				description: "The conversations to list, in the order they should appear",
				required: true,
			},
			{
				name: "activeId",
				type: "string",
				description:
					"Id of the selected conversation (bindable). A click writes the new id back whether or not onSelect is supplied",
			},
			{
				name: "onSelect",
				type: "(thread: ThreadData) => void",
				description: "Called with the conversation the reader picked",
			},
			{
				name: "onDelete",
				type: "(thread: ThreadData) => void",
				description: "Supplying it puts a delete button on every row, revealed on hover or focus",
			},
			{
				name: "label",
				type: "string",
				default: '"Conversations"',
				description: "Accessible name for the list",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays select when a different conversation is picked and press when one is deleted, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "item",
				description:
					"Replaces the built-in row body; receives the thread and whether it is the active one",
			},
			{
				name: "empty",
				description: 'Replaces the built-in "No conversations yet" line',
			},
		],
	},
	"chat-panel": {
		name: "ChatPanel",
		slug: "chat-panel",
		description:
			"The shell a conversation lives in: a sticky header, a transcript that pins itself to the bottom while an answer arrives and offers the way back once you scroll up, and a sticky composer row",
		category: "ai-chat",
		group: "fancy",
		status: "done",
		credits: [{ source: "assistant-ui", url: "https://www.assistant-ui.com/elements" }],
		tags: ["ai", "chat", "panel", "shell", "compound"],
		props: [
			{
				name: "streaming",
				type: "boolean",
				default: "false",
				description:
					"Whether a reply is still arriving; pins the transcript to its bottom until the reader scrolls up",
			},
			{
				name: "empty",
				type: "boolean",
				default: "false",
				description: "Renders the emptyState snippet in place of the message stream",
			},
			{
				name: "returnLabel",
				type: "string",
				default: '"Jump to latest"',
				description: "Label on the pill offered once the reader scrolls away from the bottom",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays press on the jump-to-latest pill, once the user has enabled sound",
			},
		],
		slots: [
			{ name: "header", description: "Sticky top region: a title, a model name, a close button" },
			{ name: "children", description: "The message stream, filling the scroll region" },
			{ name: "composer", description: "Sticky bottom region — where Composer belongs" },
			{
				name: "emptyState",
				description: "Rendered instead of children while empty — where ChatEmptyState belongs",
			},
		],
	},

	// =========================================================================
	// Core — actions
	// =========================================================================

	button: {
		name: "Button",
		slug: "button",
		description:
			"The foundational push-button: six variants, three sizes, a loading state, and a polymorphic href/anchor mode",
		category: "actions",
		group: "core",
		status: "done",
		tags: ["button", "cta", "actions", "form", "link", "loading", "icon"],
		props: [
			{
				name: "variant",
				type: '"primary" | "secondary" | "outline" | "ghost" | "accent" | "destructive"',
				default: '"primary"',
				description: "Visual treatment",
			},
			{
				name: "size",
				type: '"sm" | "md" | "lg"',
				default: '"md"',
				description: "Padding / font-size / radius scale",
			},
			{
				name: "type",
				type: '"button" | "submit" | "reset"',
				default: '"button"',
				description: "Native type; ignored once href renders an anchor instead",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Greys the button out and blocks activation",
			},
			{
				name: "loading",
				type: "boolean",
				default: "false",
				description:
					"Spinner in place of iconStart, aria-busy, inert to activation on both the button and anchor branch — does not dim the button",
			},
			{
				name: "href",
				type: "string",
				description: "Renders an <a> instead of a <button> when set",
			},
			{
				name: "target",
				type: "string",
				description: 'Anchor target. "_blank" forces a safe rel',
			},
			{
				name: "rel",
				type: "string",
				description: 'Anchor rel, widened rather than replaced when target="_blank"',
			},
			{
				name: "fullWidth",
				type: "boolean",
				default: "false",
				description: "Stretches the button to its container's width",
			},
			{
				name: "label",
				type: "string",
				description: "Accessible name for a button whose content is icon-only",
			},
			{
				name: "onclick",
				type: "(event: MouseEvent) => void",
				description: "Fires on activation; never called while disabled or loading",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes",
			},
			{
				name: "ref",
				type: "HTMLButtonElement | HTMLAnchorElement | null",
				default: "null",
				description: "Bindable element reference",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays the press cue on activation, once the user has enabled sound",
			},
		],
		slots: [
			{ name: "children", description: "The button's label / content" },
			{
				name: "iconStart",
				description: "Rendered before the label; replaced by the spinner while loading",
			},
			{ name: "iconEnd", description: "Rendered after the label" },
		],
	},

	"icon-button": {
		name: "IconButton",
		slug: "icon-button",
		description:
			"Square or circular icon-only button built on Button, with a required accessible label",
		category: "actions",
		group: "core",
		status: "done",
		dependencies: ["button"],
		tags: ["button", "icon", "action", "accessibility"],
		props: [
			{
				name: "label",
				type: "string",
				description: "Accessible name. Required — there is no visible text to fall back on",
				required: true,
			},
			{
				name: "variant",
				type: '"primary" | "secondary" | "outline" | "ghost" | "accent" | "destructive"',
				default: '"outline"',
				description: "Visual treatment, forwarded to the underlying Button",
			},
			{
				name: "size",
				type: '"sm" | "md" | "lg"',
				default: '"md"',
				description: "Square footprint (30 / 36 / 42px) and resting radius",
			},
			{
				name: "shape",
				type: '"square" | "circle"',
				default: '"square"',
				description: "Square keeps the size's own radius; circle rounds it fully",
			},
			{
				name: "type",
				type: '"button" | "submit" | "reset"',
				default: '"button"',
				description: "Native type; ignored once href renders an anchor instead",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Greys the control out and blocks activation",
			},
			{
				name: "loading",
				type: "boolean",
				default: "false",
				description: "Spinner in place of the icon, aria-busy, blocks activation",
			},
			{
				name: "href",
				type: "string",
				description: "Renders an <a> instead of a <button> when set",
			},
			{ name: "target", type: "string", description: 'Anchor target. "_blank" forces a safe rel' },
			{
				name: "rel",
				type: "string",
				description: 'Anchor rel, widened rather than replaced when target="_blank"',
			},
			{
				name: "onclick",
				type: "(event: MouseEvent) => void",
				description: "Fires on activation; never called while disabled or loading",
			},
			{ name: "class", type: "string", description: "Additional CSS classes" },
			{
				name: "ref",
				type: "HTMLButtonElement | HTMLAnchorElement | null",
				default: "null",
				description: "Bindable element reference",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays the press cue on activation, once the user has enabled sound",
			},
		],
		slots: [{ name: "children", description: "The icon, rendered centred" }],
	},

	"button-group": {
		name: "ButtonGroup",
		slug: "button-group",
		description:
			"Joins a row of adjacent actions into one seamless control — one border, one divider, no doubled edges",
		category: "actions",
		group: "core",
		status: "done",
		tags: ["button", "group", "segmented", "split button", "toolbar", "actions"],
		props: [
			{
				name: "orientation",
				type: '"horizontal" | "vertical"',
				default: '"horizontal"',
				description: "Stacking axis for the joined items",
			},
			{
				name: "label",
				type: "string",
				description: "Accessible name for the group, exposed as aria-label",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the root <div>",
			},
		],
		slots: [{ name: "children", description: "The adjacent actions to join" }],
	},

	link: {
		name: "Link",
		slug: "link",
		description:
			"Inline text link with a muted variant, configurable underline, and a safe external-link mode with a new-tab arrow",
		category: "actions",
		group: "core",
		status: "done",
		tags: ["link", "anchor", "external", "underline", "typography"],
		props: [
			{
				name: "href",
				type: "string",
				description: "Destination URL",
				required: true,
			},
			{
				name: "variant",
				type: '"default" | "muted"',
				default: '"default"',
				description:
					"default reads as inline copy; muted recedes into supporting text at a smaller size",
			},
			{
				name: "external",
				type: "boolean",
				default: "false",
				description: "Appends an arrow glyph, defaults target to _blank, and guarantees a safe rel",
			},
			{
				name: "underline",
				type: '"hover" | "always" | "none"',
				default: '"hover"',
				description:
					"When the underline shows: `hover` (the default) draws a thin resting underline on the default variant and the full one on hover/focus, and underlines the muted variant on hover/focus only; `always` underlines every variant; `none` never",
			},
			{
				name: "target",
				type: "string",
				description: "Anchor target; external fills this in as _blank when left unset",
			},
			{
				name: "rel",
				type: "string",
				description:
					"Anchor rel; merged with noopener noreferrer whenever the link opens a new tab",
			},
			{
				name: "onclick",
				type: "(event: MouseEvent) => void",
				description: "Native click handler",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes",
			},
			{
				name: "ref",
				type: "HTMLAnchorElement | null",
				default: "null",
				description: "Bindable element reference",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays the press cue on activation, once the user has enabled sound",
			},
		],
		slots: [{ name: "children", description: "The link's text or content" }],
	},

	toggle: {
		name: "Toggle",
		slug: "toggle",
		description:
			"Two-state button carrying aria-pressed, for a single on/off option like a formatting mark or a filter",
		category: "actions",
		group: "core",
		status: "done",
		tags: ["toggle", "button", "pressed", "formatting", "switch"],
		props: [
			{
				name: "pressed",
				type: "boolean",
				default: "false",
				description: "Whether the toggle is currently pressed (active); bindable",
			},
			{
				name: "onPressedChange",
				type: "(pressed: boolean) => void",
				description: "Called with the new pressed state whenever the toggle is activated",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Disables the toggle; blocks both the state change and the callback",
			},
			{
				name: "size",
				type: '"sm" | "md" | "lg"',
				default: '"md"',
				description: "Visual size of the control",
			},
			{
				name: "variant",
				type: '"ghost" | "outline"',
				default: '"ghost"',
				description: '"ghost" has no resting border, "outline" keeps one at rest',
			},
			{
				name: "label",
				type: "string",
				description: "Accessible name — required when children is icon-only",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes",
			},
			{
				name: "ref",
				type: "HTMLButtonElement | null",
				default: "null",
				description: "Bindable element reference",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays toggle-on or toggle-off on activation, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "children",
				description: "Toggle content, typically a single glyph or a short label",
			},
		],
	},

	"toggle-group": {
		name: "ToggleGroup",
		slug: "toggle-group",
		description:
			"A segmented row of toggle buttons with roving-tabindex keyboard navigation and single or multiple selection.",
		category: "actions",
		group: "core",
		status: "done",
		tags: ["toggle", "segmented-control", "roving-tabindex", "compound", "selection", "toolbar"],
		props: [
			{
				name: "type",
				type: '"single" | "multiple"',
				default: '"single"',
				description: "Whether one item can be active at a time, or several.",
			},
			{
				name: "value",
				type: "string | string[]",
				default: '""',
				description:
					'The active value(s), bindable — a string when type="single", an array of strings when type="multiple".',
			},
			{
				name: "onValueChange",
				type: "(value: string | string[]) => void",
				description:
					"Called with the new value, shaped to match `type`, whenever the selection changes.",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Disables every item in the group.",
			},
			{
				name: "size",
				type: '"sm" | "md" | "lg"',
				default: '"md"',
				description: "Sizes every item.",
			},
			{
				name: "orientation",
				type: '"horizontal" | "vertical"',
				default: '"horizontal"',
				description: "The rail's stacking axis; both arrow-key pairs work either way.",
			},
			{
				name: "label",
				type: "string",
				description: "Accessible name for the group.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the root.",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the root element.",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays toggle-on/toggle-off on a multi-select item or select on a single-select change, once the user has enabled sound",
			},
			{
				name: "ToggleGroupItem.value",
				type: "string",
				required: true,
				description: "The item's value — what gets added to or removed from the group's selection.",
			},
			{
				name: "ToggleGroupItem.disabled",
				type: "boolean",
				default: "false",
				description: "Disables just this item, independent of the group's own `disabled`.",
			},
			{
				name: "ToggleGroupItem.label",
				type: "string",
				description: "Accessible name for icon-only content on this item. Also the text fallback.",
			},
			{
				name: "ToggleGroupItem.class",
				type: "string",
				description: "Additional CSS classes, merged onto the item's button.",
			},
			{
				name: "ToggleGroupItem.ref",
				type: "HTMLButtonElement | null",
				default: "null",
				description: "Bindable reference to the item's button element.",
			},
		],
		slots: [
			{ name: "children", description: "The ToggleGroup's content — the ToggleGroupItems." },
			{
				name: "ToggleGroupItem.children",
				description: "The item's content, typically a glyph or a short label.",
			},
		],
	},

	"copy-button": {
		name: "CopyButton",
		slug: "copy-button",
		description:
			"Button preset wired to the clipboard, morphing its icon and label to a success or failure state for a moment after each copy attempt",
		category: "actions",
		group: "core",
		status: "done",
		dependencies: ["button", "status-morph"],
		tags: ["copy", "clipboard", "button", "success"],
		props: [
			{
				name: "value",
				type: "string",
				description: "The text written to the clipboard on activation",
				required: true,
			},
			{
				name: "label",
				type: "string",
				default: '"Copy"',
				description: "Idle label",
			},
			{
				name: "copiedLabel",
				type: "string",
				default: '"Copied"',
				description: "Label shown for resetMs after a successful copy",
			},
			{
				name: "errorLabel",
				type: "string",
				default: '"Copy failed"',
				description: "Label and announcement shown after a failed copy",
			},
			{
				name: "resetMs",
				type: "number",
				default: "2000",
				description: "How long the copied state holds before reverting, in milliseconds",
			},
			{
				name: "variant",
				type: "ButtonVariant",
				default: '"outline"',
				description: "Passed straight through to the underlying Button",
			},
			{
				name: "size",
				type: "ButtonSize",
				default: '"md"',
				description: "Passed straight through to the underlying Button",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Disables the button and blocks the copy",
			},
			{
				name: "iconOnly",
				type: "boolean",
				default: "false",
				description: "Drops the visible label, moving it to aria-label instead",
			},
			{
				name: "onCopy",
				type: "(value: string, ok: boolean) => void",
				description: "Called with the value and whether the write actually succeeded",
			},
			{
				name: "onclick",
				type: "(event: MouseEvent) => void",
				description:
					"Click handler, called right after the copy starts; never called while disabled",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes",
			},
			{
				name: "ref",
				type: "HTMLButtonElement | HTMLAnchorElement | null",
				default: "null",
				description: "Bindable element reference, matching Button's own ref type",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays the copy cue on a successful copy and error on a failed one, once the user has enabled sound",
			},
		],
		slots: [{ name: "children", description: "Overrides the default icon + label content" }],
	},

	"follow-button": {
		name: "FollowButton",
		slug: "follow-button",
		description:
			"A follow toggle that shows the result at once, then commits when the server agrees or rolls back and says so, with the width held steady across every label",
		category: "actions",
		group: "core",
		status: "done",
		dependencies: ["button", "status-morph"],
		tags: ["follow", "subscribe", "toggle", "async", "optimistic", "button"],
		props: [
			{
				name: "following",
				type: "boolean",
				default: "false",
				description:
					"Whether the viewer follows (bindable). The committed value is written back when onToggle resolves, never before; a write from the parent while an attempt is pending wins and drops that attempt",
			},
			{
				name: "onToggle",
				type: "(next: boolean) => void | Promise<unknown>",
				description:
					"Called with the value the click asks for. Return nothing to commit at once, or a promise: resolve commits, reject (or throw) rolls back, shows the error and announces it. Clicking again retries",
			},
			{
				name: "onFollowingChange",
				type: "(following: boolean) => void",
				description:
					"Called with the committed value, once per successful attempt; not called for a rolled-back or superseded one",
			},
			{
				name: "label",
				type: "string",
				description:
					'Stable accessible name, e.g. "Follow Rama"; it never changes with the visible text. Defaults to the idle label',
			},
			{
				name: "labels",
				type: "{ follow?: string; following?: string; unfollow?: string }",
				default: '{ follow: "Follow", following: "Following", unfollow: "Unfollow" }',
				description:
					"Visible text per state. The unfollow text is previewed on hover or keyboard focus of a fine pointer, never on touch",
			},
			{
				name: "errorLabel",
				type: "string",
				default: '"Try again"',
				description: "Visible text and assertive announcement after a failed attempt",
			},
			{
				name: "resetMs",
				type: "number",
				default: "2000",
				description: "How long the error state holds before reverting, in milliseconds",
			},
			{
				name: "variant",
				type: "ButtonVariant",
				description:
					'Button variant. Left unset, the idle state is "primary" and the following state "outline"',
			},
			{
				name: "size",
				type: "ButtonSize",
				default: '"md"',
				description: "Passed straight through to the underlying Button",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Disables the button and blocks the toggle",
			},
			{
				name: "iconOnly",
				type: "boolean",
				default: "false",
				description: "Drops the visible text, keeping the accessible name",
			},
			{
				name: "onclick",
				type: "(event: MouseEvent) => void",
				description:
					"Click handler, called right after the toggle starts; never called while disabled or pending",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes",
			},
			{
				name: "ref",
				type: "HTMLButtonElement | HTMLAnchorElement | null",
				default: "null",
				description: "Bindable element reference, matching Button's own ref type",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays toggle-on or toggle-off on a committed change and error on a failed one, with the error vibration, once the user has enabled sound",
			},
		],
	},

	// =========================================================================
	// Core — forms
	// =========================================================================

	label: {
		name: "Label",
		slug: "label",
		description:
			"A form label with a decorative required asterisk, wired to a FormField's context when it has one",
		category: "forms",
		group: "core",
		status: "done",
		tags: ["label", "form", "accessibility"],
		props: [
			{
				name: "for",
				type: "string",
				description: "Explicit target id. Inside a FormField, the field's own control id wins",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description:
					"Renders the required asterisk. Inside a FormField, the field's own `required` wins",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes",
			},
			{
				name: "ref",
				type: "HTMLLabelElement | null",
				default: "null",
				description: "Bindable element reference",
			},
		],
		slots: [{ name: "children", description: "The label text/content" }],
	},

	"form-field": {
		name: "FormField",
		slug: "form-field",
		description:
			"Wraps a control with a label, help/error text and id wiring, so a screen reader gets the full picture without manual aria plumbing",
		category: "forms",
		group: "core",
		status: "done",
		dependencies: ["label"],
		tags: ["form", "field", "label", "validation", "accessibility", "compound"],
		props: [
			{
				name: "label",
				type: "string",
				description:
					"Label text — the common case. For custom label markup, render a Label in children instead",
			},
			{
				name: "description",
				type: "string",
				description: "Help text under the control, replaced by error while the field is invalid",
			},
			{
				name: "error",
				type: "string",
				description: "Error text. Setting it marks the field invalid and replaces the help text",
			},
			{
				name: "valid",
				type: "boolean",
				default: "false",
				description:
					"Decorative checkmark next to the help text; error always wins if both are set",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description:
					"Marks the field required: the label gets an asterisk, the control gets aria-required",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Disables the field: reaches the wrapped control through context",
			},
			{
				name: "id",
				type: "string",
				description:
					"Opts out of the generated id. description/error ids are suffixes of this same value",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the root",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the root element",
			},
		],
		slots: [{ name: "children", description: "The control" }],
	},

	input: {
		name: "Input",
		slug: "input",
		description:
			"A single-line text field with resting, focus, error and disabled looks, built on a native input",
		category: "forms",
		group: "core",
		status: "done",
		tags: ["input", "text-field", "form", "validation"],
		props: [
			{
				name: "value",
				type: "string",
				default: '""',
				description: "Current value; bindable",
			},
			{
				name: "onValueChange",
				type: "(value: string) => void",
				description: "Called with the new value on every input event",
			},
			{
				name: "type",
				type: '"text" | "email" | "url" | "tel" | "password" | "search" | "number"',
				default: '"text"',
				description: "Native input type",
			},
			{
				name: "placeholder",
				type: "string",
				description: "Shown while the field is empty",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Blocks focus and typing; excluded from form submission",
			},
			{
				name: "readonly",
				type: "boolean",
				default: "false",
				description: "Blocks typing but stays focusable and is still submitted, unlike disabled",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description: "Native required",
			},
			{
				name: "invalid",
				type: "boolean",
				default: "false",
				description: "Drives the error border and aria-invalid",
			},
			{
				name: "id",
				type: "string",
				description: "Element id",
			},
			{
				name: "name",
				type: "string",
				description: "Native name, read on form submission",
			},
			{
				name: "autocomplete",
				type: "FullAutoFill",
				description:
					"Native autocomplete hint; the union from svelte/elements, not an arbitrary string",
			},
			{
				name: "label",
				type: "string",
				description: "Accessible name — for a control with no visible Label next to it",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes",
			},
			{
				name: "ref",
				type: "HTMLInputElement | null",
				default: "null",
				description: "Bindable element reference",
			},
		],
	},

	textarea: {
		name: "Textarea",
		slug: "textarea",
		description:
			"A multi-line text field with an optional live character counter and auto-growing height, built on a native textarea",
		category: "forms",
		group: "core",
		status: "done",
		tags: ["textarea", "text-field", "form", "validation", "counter", "auto-resize"],
		props: [
			{
				name: "value",
				type: "string",
				default: '""',
				description: "Current value; bindable",
			},
			{
				name: "onValueChange",
				type: "(value: string) => void",
				description: "Called with the new value on every input event",
			},
			{
				name: "placeholder",
				type: "string",
				description: "Shown while the field is empty",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Blocks focus and typing; excluded from form submission",
			},
			{
				name: "readonly",
				type: "boolean",
				default: "false",
				description: "Blocks typing but stays focusable and is still submitted, unlike disabled",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description: "Native required",
			},
			{
				name: "invalid",
				type: "boolean",
				default: "false",
				description: "Drives the error border and aria-invalid",
			},
			{
				name: "id",
				type: "string",
				description: "Element id",
			},
			{
				name: "name",
				type: "string",
				description: "Native name, read on form submission",
			},
			{
				name: "autocomplete",
				type: "FullAutoFill",
				description:
					"Native autocomplete hint; the union from svelte/elements, not an arbitrary string",
			},
			{
				name: "label",
				type: "string",
				description: "Accessible name — for a control with no visible Label next to it",
			},
			{
				name: "rows",
				type: "number",
				default: "3",
				description: "Visible height in text rows before anything grows it; also the no-JS height",
			},
			{
				name: "maxlength",
				type: "number",
				description: "Native character ceiling; also the counter's denominator",
			},
			{
				name: "showCount",
				type: "boolean",
				default: "false",
				description: 'Renders the live "n / max" counter under the field',
			},
			{
				name: "autoResize",
				type: "boolean",
				default: "false",
				description: "Grows to fit content instead of scrolling; disables manual resize",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes — applied to the textarea itself, not the wrapper",
			},
			{
				name: "ref",
				type: "HTMLTextAreaElement | null",
				default: "null",
				description: "Bindable element reference",
			},
		],
	},

	checkbox: {
		name: "Checkbox",
		slug: "checkbox",
		description:
			"A tri-look checkbox — unchecked, checked, indeterminate and disabled — built on a native checkbox input",
		category: "forms",
		group: "core",
		status: "done",
		tags: ["checkbox", "form", "indeterminate", "validation"],
		props: [
			{
				name: "checked",
				type: "boolean",
				default: "false",
				description: "Whether the box is checked; bindable",
			},
			{
				name: "indeterminate",
				type: "boolean",
				default: "false",
				description: "Mixed/dash visual state; bindable",
			},
			{
				name: "onCheckedChange",
				type: "(checked: boolean) => void",
				description: "Called with the new checked value whenever the box is activated",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Blocks interaction; excluded from form submission",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description: "Native required",
			},
			{
				name: "invalid",
				type: "boolean",
				default: "false",
				description: "Drives the error border and aria-invalid",
			},
			{
				name: "id",
				type: "string",
				description: "Element id",
			},
			{
				name: "name",
				type: "string",
				description: "Native name, read on form submission",
			},
			{
				name: "value",
				type: "string",
				description: "Form value submitted while checked",
			},
			{
				name: "label",
				type: "string",
				description:
					"Accessible name, rendered as aria-label; skip it when children already supplies the visible label text",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the wrapping label",
			},
			{
				name: "ref",
				type: "HTMLInputElement | null",
				default: "null",
				description: "Bindable element reference to the native input",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays toggle-on or toggle-off on each change, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "children",
				description: "Visible label text, rendered beside the box",
			},
		],
	},

	"radio-group": {
		name: "RadioGroup",
		slug: "radio-group",
		description:
			"A set of mutually exclusive options, built on real input type=radio elements sharing one name so the browser gives the roving tab stop and keyboard navigation for free.",
		category: "forms",
		group: "core",
		status: "done",
		tags: ["radio", "form", "selection", "compound", "validation"],
		props: [
			{
				name: "value",
				type: "string",
				default: '""',
				description: 'The selected value, bindable — "" means nothing is selected.',
			},
			{
				name: "onValueChange",
				type: "(value: string) => void",
				description: "Called with the new value whenever the selection changes.",
			},
			{
				name: "name",
				type: "string",
				description:
					"Shared name for the native radios. Generated per instance when omitted, so two groups on the same page never fight over each other's selection.",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Disables every item in the group.",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description: "Marks the group required for native form validation.",
			},
			{
				name: "invalid",
				type: "boolean",
				default: "false",
				description: "Marks the group invalid — sets aria-invalid.",
			},
			{
				name: "orientation",
				type: '"horizontal" | "vertical"',
				default: '"vertical"',
				description: "The list's stacking axis.",
			},
			{
				name: "label",
				type: "string",
				description:
					"Accessible name, standalone. Inside a FormField that rendered its own label, its labelId wins instead; a FormField with no label of its own falls back to this.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the root.",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the root element.",
			},
			{
				name: "RadioGroupItem.value",
				type: "string",
				required: true,
				description: "This item's value — what the group's value becomes when it is picked.",
			},
			{
				name: "RadioGroupItem.disabled",
				type: "boolean",
				default: "false",
				description: "Disables just this item, independent of the group's own disabled.",
			},
			{
				name: "RadioGroupItem.label",
				type: "string",
				description: "Visible label text. Also the fallback content, and the fallback name.",
			},
			{
				name: "RadioGroupItem.class",
				type: "string",
				description: "Additional CSS classes, merged onto the wrapping label.",
			},
			{
				name: "RadioGroupItem.ref",
				type: "HTMLInputElement | null",
				default: "null",
				description: "Bindable reference to the item's native input.",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays a select cue when the selection actually changes, once the user has enabled sound",
			},
		],
		slots: [
			{ name: "children", description: "The RadioGroup's content — the RadioGroupItems." },
			{
				name: "RadioGroupItem.children",
				description: "Custom content rendered in place of the item's label.",
			},
		],
	},

	switch: {
		name: "Switch",
		slug: "switch",
		description:
			"A sliding on/off control that takes effect immediately, built on a native checkbox input",
		category: "forms",
		group: "core",
		status: "done",
		tags: ["switch", "toggle", "form", "settings"],
		props: [
			{
				name: "checked",
				type: "boolean",
				default: "false",
				description: "Whether the switch is on; bindable",
			},
			{
				name: "onCheckedChange",
				type: "(checked: boolean) => void",
				description: "Called with the new value whenever the switch is activated",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Blocks interaction; excluded from form submission",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description: "Native required",
			},
			{
				name: "id",
				type: "string",
				description: "Element id",
			},
			{
				name: "name",
				type: "string",
				description: "Native name, read on form submission",
			},
			{
				name: "value",
				type: "string",
				description: "Form value submitted while on",
			},
			{
				name: "label",
				type: "string",
				description:
					"Accessible name, rendered as aria-label; skip it when children already supplies the visible label text",
			},
			{
				name: "size",
				type: '"sm" | "md" | "lg"',
				default: '"md"',
				description: "Track/knob size",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the wrapping label",
			},
			{
				name: "ref",
				type: "HTMLInputElement | null",
				default: "null",
				description: "Bindable element reference to the native input",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays toggle-on or toggle-off on each change, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "children",
				description: "Visible label text, rendered beside the track",
			},
		],
	},

	slider: {
		name: "Slider",
		slug: "slider",
		description:
			"Restyled native range input with a purple-to-cyan gradient fill that tracks the current value and a glowing thumb",
		category: "forms",
		group: "core",
		status: "done",
		tags: ["slider", "range", "form", "input"],
		props: [
			{ name: "value", type: "number", default: "0", description: "Current value; bindable" },
			{
				name: "onValueChange",
				type: "(value: number) => void",
				description: "Called with the new value on every input event",
			},
			{ name: "min", type: "number", default: "0", description: "Lower bound" },
			{ name: "max", type: "number", default: "100", description: "Upper bound" },
			{
				name: "step",
				type: "number",
				default: "1",
				description: "Increment size, including fractional steps",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description:
					"Blocks dragging and keyboard interaction. Overridden by a surrounding FormField",
			},
			{
				name: "id",
				type: "string",
				description: "Element id. Overridden by a surrounding FormField's own controlId",
			},
			{ name: "name", type: "string", description: "Native name, read on form submission" },
			{
				name: "label",
				type: "string",
				description: "Accessible name — for a control with no visible Label next to it",
			},
			{
				name: "showValue",
				type: "boolean",
				default: "false",
				description: "Shows the current value in a bubble that tracks the thumb",
			},
			{
				name: "showBounds",
				type: "boolean",
				default: "false",
				description: "Shows min and max as end labels below the track",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, applied to the outer wrapper",
			},
			{
				name: "ref",
				type: "HTMLInputElement | null",
				default: "null",
				description: "Reference to the underlying input type=range",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays the tick cue on a committed value change, once the user has enabled sound",
			},
		],
	},

	"number-input": {
		name: "NumberInput",
		slug: "number-input",
		description:
			"Numeric field with decrement/increment buttons that clamp to min/max, disable themselves at the bounds, and step fractional values without float drift",
		category: "forms",
		group: "core",
		status: "done",
		tags: ["number", "stepper", "form", "input", "quantity"],
		props: [
			{
				name: "value",
				type: "number | null",
				default: "null",
				description: "Current value; bindable. null when the field is empty",
			},
			{
				name: "onValueChange",
				type: "(value: number | null) => void",
				description: "Called with the new value on every change, including a clear to null",
			},
			{ name: "min", type: "number", description: "Lower bound. Leave unset for no lower bound" },
			{ name: "max", type: "number", description: "Upper bound. Leave unset for no upper bound" },
			{
				name: "step",
				type: "number",
				default: "1",
				description: "Increment size, including fractional steps",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description:
					"Blocks focus, typing and the step buttons; excluded from form submission. Overridden by a surrounding FormField",
			},
			{
				name: "readonly",
				type: "boolean",
				default: "false",
				description:
					"Blocks typing and the step buttons but stays focusable and is still submitted, unlike disabled",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description: "Native required. Overridden by a surrounding FormField",
			},
			{
				name: "invalid",
				type: "boolean",
				default: "false",
				description:
					"Drives the error border and aria-invalid. Overridden by a surrounding FormField",
			},
			{
				name: "id",
				type: "string",
				description: "Element id. Overridden by a surrounding FormField's own controlId",
			},
			{ name: "name", type: "string", description: "Native name, read on form submission" },
			{
				name: "label",
				type: "string",
				description: "Accessible name — for a control with no visible Label next to it",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, applied to the outer bordered wrapper",
			},
			{
				name: "ref",
				type: "HTMLInputElement | null",
				default: "null",
				description: "Reference to the underlying input type=number",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays the tick cue on each step, once the user has enabled sound",
			},
		],
	},

	// =========================================================================
	// Core — overlays
	// =========================================================================

	dialog: {
		name: "Dialog",
		slug: "dialog",
		description:
			"A modal panel with a title, description, body and free-form footer — portals out, traps focus, and locks the page's scroll while open",
		category: "overlays",
		group: "core",
		status: "done",
		tags: ["modal", "dialog", "overlay", "portal", "focus-trap"],
		props: [
			{
				name: "open",
				type: "boolean",
				default: "false",
				description: "Whether the dialog is open; bindable",
			},
			{
				name: "onOpenChange",
				type: "(open: boolean) => void",
				description: "Fires whenever open changes, from any trigger",
			},
			{
				name: "title",
				type: "string",
				description: "The heading. Omitted entirely (not just visually) when not given",
			},
			{
				name: "description",
				type: "string",
				description: "The copy under the title. Same omission rule as title",
			},
			{
				name: "dismissible",
				type: "boolean",
				default: "true",
				description:
					"Whether Escape and an outside click close the dialog; the close button always works",
			},
			{
				name: "initialFocus",
				type: "HTMLElement | null",
				description:
					"Element to focus once the dialog opens; defaults to the first focusable descendant",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes for the panel",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the panel element",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays open when the trigger opens the dialog and close on every dismissal, once the user has enabled sound",
			},
		],
		slots: [
			{ name: "children", description: "The dialog's body" },
			{
				name: "footer",
				description: "The action row under the body — free-form, callers build their own buttons",
			},
			{
				name: "trigger",
				description: "Optional trigger; renders in place and opens the dialog on activation",
			},
		],
	},

	"alert-dialog": {
		name: "AlertDialog",
		slug: "alert-dialog",
		description:
			"A confirmation dialog for consequential, hard-to-undo actions — fixed confirm/cancel actions, never dismissed by an outside click",
		category: "overlays",
		group: "core",
		status: "done",
		dependencies: ["dialog", "button"],
		tags: ["alert", "dialog", "confirm", "destructive", "overlay", "modal"],
		props: [
			{
				name: "open",
				type: "boolean",
				default: "false",
				description: "Whether the alert dialog is open; bindable",
			},
			{
				name: "onOpenChange",
				type: "(open: boolean) => void",
				description: "Fires whenever open changes — Confirm, Cancel, or Escape",
			},
			{
				name: "title",
				type: "string",
				description: "The heading. Omitted entirely (not just visually) when not given",
			},
			{
				name: "description",
				type: "string",
				description: "The warning copy under the title. Same omission rule as title",
			},
			{
				name: "confirmLabel",
				type: "string",
				default: '"Confirm"',
				description: "Label of the destructive action",
			},
			{
				name: "cancelLabel",
				type: "string",
				default: '"Cancel"',
				description: "Label of the safe action",
			},
			{
				name: "onConfirm",
				type: "() => void",
				description: "Called when the destructive action is activated, before the surface closes",
			},
			{
				name: "onCancel",
				type: "() => void",
				description: "Called when the safe action is activated, and also when Escape closes it",
			},
			{
				name: "initialFocus",
				type: "HTMLElement | null",
				description: "Element to focus once the surface opens; defaults to the Cancel button",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes for the panel",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the panel element",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays open on the trigger, select on a confirmed action and close on Cancel or Escape, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "trigger",
				description: "Optional trigger; renders in place and opens the surface on activation",
			},
		],
	},

	sheet: {
		name: "Sheet",
		slug: "sheet",
		description:
			"A modal panel that slides in from an edge of the viewport, for settings, filters, or any focused task that doesn't need a full page",
		category: "overlays",
		group: "core",
		status: "done",
		tags: ["overlay", "sheet", "panel", "modal", "side panel", "settings"],
		props: [
			{
				name: "open",
				type: "boolean",
				default: "false",
				description: "Whether the sheet is open. Bindable",
			},
			{
				name: "onOpenChange",
				type: "(open: boolean) => void",
				description: "Called with the new value whenever the sheet opens or closes",
			},
			{
				name: "side",
				type: '"left" | "right" | "top" | "bottom"',
				default: '"right"',
				description: "Edge of the viewport the panel slides in from",
			},
			{
				name: "title",
				type: "string",
				description: "Heading rendered in the header and wired to aria-labelledby",
			},
			{
				name: "description",
				type: "string",
				description: "Supporting text under the title, wired to aria-describedby",
			},
			{
				name: "dismissible",
				type: "boolean",
				default: "true",
				description: "Whether Escape, the scrim and the close button can close the sheet",
			},
			{
				name: "size",
				type: '"sm" | "md" | "lg"',
				default: '"md"',
				description: "Panel width (left/right sides) or height (top/bottom sides)",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes merged onto the panel",
			},
			{
				name: "id",
				type: "string",
				description:
					"The panel's id, for the aria-controls of a trigger rendered outside the component",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable element reference to the panel",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays close when the sheet is dismissed, once the user has enabled sound",
			},
		],
		slots: [
			{ name: "children", description: "Panel body content" },
			{ name: "footer", description: "Content pinned below the body, e.g. actions" },
		],
	},

	drawer: {
		name: "Drawer",
		slug: "drawer",
		description:
			"A modal bottom sheet with a grab handle, draggable shut with a downward swipe — for filters, quick actions, or any touch-first task",
		category: "overlays",
		group: "core",
		status: "done",
		tags: ["overlay", "drawer", "bottom sheet", "modal", "swipe", "mobile"],
		props: [
			{
				name: "open",
				type: "boolean",
				default: "false",
				description: "Whether the drawer is open. Bindable",
			},
			{
				name: "onOpenChange",
				type: "(open: boolean) => void",
				description: "Called with the new value whenever the drawer opens or closes",
			},
			{
				name: "title",
				type: "string",
				description: "Heading rendered in the header and wired to aria-labelledby",
			},
			{
				name: "description",
				type: "string",
				description: "Supporting text under the title, wired to aria-describedby",
			},
			{
				name: "dismissible",
				type: "boolean",
				default: "true",
				description:
					"Whether Escape, the scrim, the close button and the swipe gesture can close the drawer",
			},
			{
				name: "swipeToClose",
				type: "boolean",
				default: "true",
				description: "Whether dragging the handle down past the threshold closes the drawer",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes merged onto the panel",
			},
			{
				name: "id",
				type: "string",
				description:
					"The panel's id, for the aria-controls of a trigger rendered outside the component",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable element reference to the panel",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays close when the drawer is dismissed, including a committed swipe, once the user has enabled sound",
			},
		],
		slots: [
			{ name: "children", description: "Panel body content" },
			{ name: "footer", description: "Content pinned below the body, e.g. actions" },
		],
	},

	popover: {
		name: "Popover",
		slug: "popover",
		description:
			"An anchored panel that opens next to a trigger and holds interactive content — quick settings, a small form, more than a tooltip can carry",
		category: "overlays",
		group: "core",
		status: "done",
		tags: ["overlay", "popover", "anchored", "disclosure", "accessibility"],
		props: [
			{
				name: "open",
				type: "boolean",
				default: "false",
				description: "Whether the panel is open. Bindable",
			},
			{
				name: "onOpenChange",
				type: "(open: boolean) => void",
				description:
					"Called with the new value whenever the panel opens or closes, however the change happened",
			},
			{
				name: "side",
				type: '"top" | "bottom" | "left" | "right"',
				default: '"bottom"',
				description: "Side of the trigger to place the panel on. Flips when it would overflow",
			},
			{
				name: "align",
				type: '"start" | "center" | "end"',
				default: '"center"',
				description: "Alignment along the trigger's cross axis",
			},
			{
				name: "offset",
				type: "number",
				default: "8",
				description: "Gap in pixels between the trigger and the panel",
			},
			{
				name: "dismissible",
				type: "boolean",
				default: "true",
				description: "Whether Escape and an outside click close the panel",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the panel",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the panel element",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays open when the trigger opens the panel and close on a dismissal, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "trigger",
				description:
					"The trigger's content, rendered inside the real <button> this component owns and wires up",
			},
			{ name: "children", description: "The panel's content" },
		],
	},

	tooltip: {
		name: "Tooltip",
		slug: "tooltip",
		description:
			"A small anchored label that explains a control on hover or focus — plain text only, never interactive content",
		category: "overlays",
		group: "core",
		status: "done",
		tags: ["overlay", "tooltip", "anchored", "accessibility"],
		props: [
			{
				name: "content",
				type: "string",
				required: true,
				description: "The tooltip's text",
			},
			{
				name: "side",
				type: '"top" | "bottom" | "left" | "right"',
				default: '"top"',
				description: "Side of the trigger to place the tooltip on",
			},
			{
				name: "align",
				type: '"start" | "center" | "end"',
				default: '"center"',
				description: "Alignment along the trigger's cross axis",
			},
			{
				name: "offset",
				type: "number",
				default: "6",
				description: "Gap in pixels between the trigger and the tooltip",
			},
			{
				name: "openDelay",
				type: "number",
				default: "500",
				description: "Delay in ms before a hover opens it. Never applied to a focus open",
			},
			{
				name: "closeDelay",
				type: "number",
				default: "0",
				description: "Delay in ms before it closes once neither hovered nor focused",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Suppresses it entirely — no open on hover or focus",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the trigger wrapper",
			},
			{
				name: "ref",
				type: "HTMLElement | null",
				default: "null",
				description: "Bindable reference to the trigger wrapper element",
			},
		],
		slots: [
			{
				name: "children",
				description:
					"The trigger. Must render exactly one focusable element — a button, link, or similar",
			},
		],
	},

	"hover-card": {
		name: "HoverCard",
		slug: "hover-card",
		description:
			"An anchored panel that opens on hover or focus with a short delay, for richer previews than a tooltip — a profile card, a link preview",
		category: "overlays",
		group: "core",
		status: "done",
		tags: ["overlay", "hover", "card", "preview", "anchored", "accessibility"],
		props: [
			{
				name: "open",
				type: "boolean",
				default: "false",
				description: "Whether the card is open. Bindable",
			},
			{
				name: "onOpenChange",
				type: "(open: boolean) => void",
				description: "Fires whenever the open state changes, from any trigger",
			},
			{
				name: "side",
				type: '"top" | "bottom" | "left" | "right"',
				default: '"bottom"',
				description: "Side of the trigger the card opens on. Flips when it would overflow",
			},
			{
				name: "align",
				type: '"start" | "center" | "end"',
				default: '"center"',
				description: "Alignment along the trigger's cross axis",
			},
			{
				name: "offset",
				type: "number",
				default: "8",
				description: "Gap in pixels between the trigger and the card",
			},
			{
				name: "openDelay",
				type: "number",
				default: "300",
				description:
					"Ms before the card opens after the pointer enters the trigger. Ignored for focus, which opens immediately",
			},
			{
				name: "closeDelay",
				type: "number",
				default: "150",
				description:
					"Ms before the card closes after the pointer leaves. Lets it travel from the trigger to the card without the card vanishing mid-trip",
			},
			{
				name: "class",
				type: "string",
				description: "Additional classes for the card panel",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the trigger wrapper",
			},
		],
		slots: [
			{
				name: "trigger",
				description:
					"The element that opens the card on hover or focus. Receives the card's id (or undefined while closed) — put it on your own trigger element's aria-describedby",
			},
			{
				name: "children",
				description:
					"The card's content. Supplementary only — see the README before adding links or buttons",
			},
		],
	},

	toast: {
		name: "Toast",
		slug: "toast",
		description:
			"A notification system: call toast() from anywhere to queue one, mount <Toaster /> once to render the stack — success, error, info and loading variants, an optional action, and accessible live-region announcements",
		category: "overlays",
		group: "core",
		status: "done",
		tags: ["overlay", "toast", "notification", "snackbar", "live-region", "accessibility"],
		props: [
			{
				name: "position",
				type: '"top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right"',
				default: '"bottom-right"',
				description: "Corner (or edge-center) the <Toaster /> stack anchors to",
			},
			{
				name: "class",
				type: "string",
				description: "Additional classes for the viewport that stacks the toasts",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the <Toaster /> root node",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays success or error when a toast of that variant appears, once the user has enabled sound",
			},
			{
				name: "toast().title",
				type: "string",
				required: true,
				description: "Primary line of the toast raised by the toast() function",
			},
			{
				name: "toast().description",
				type: "string",
				description: "Secondary line, shown under the title",
			},
			{
				name: "toast().variant",
				type: '"success" | "error" | "info" | "loading"',
				default: '"info"',
				description:
					"Icon, accent colour, and the live region it announces through — error is assertive, everything else polite",
			},
			{
				name: "toast().duration",
				type: "number",
				default: "5000",
				description:
					"Milliseconds before auto-dismiss; Infinity is sticky. Defaults to Infinity for the loading variant, which has no natural finish time",
			},
			{
				name: "toast().action",
				type: "{ label: string; onClick: () => void }",
				description:
					"A single action button. Auto-dismiss pauses on hover or focus for every toast, with or without one",
			},
		],
	},

	// =========================================================================
	// Core — forms, floating surfaces
	// =========================================================================

	select: {
		name: "Select",
		slug: "select",
		description:
			"A single-choice dropdown built on a real button and a portalled listbox panel, with full keyboard navigation, typeahead and focus that never leaves the trigger.",
		category: "forms",
		group: "core",
		status: "done",
		tags: ["select", "dropdown", "listbox", "combobox", "form", "compound", "accessibility"],
		props: [
			{
				name: "options",
				type: "SelectOption[]",
				required: true,
				description: "The choices, in order — { value, label, disabled? }.",
			},
			{
				name: "value",
				type: "string",
				default: '""',
				description: 'The selected value, bindable — "" means nothing is selected.',
			},
			{
				name: "onValueChange",
				type: "(value: string) => void",
				description: "Called with the new value whenever the selection changes.",
			},
			{
				name: "placeholder",
				type: "string",
				description: "Shown in the trigger while nothing is selected.",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Blocks opening; excludes the control from form submission.",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description:
					"Marks the control required (aria-required). No native form-validation enforcement — see the README.",
			},
			{
				name: "invalid",
				type: "boolean",
				default: "false",
				description: "Drives the error border and aria-invalid.",
			},
			{
				name: "id",
				type: "string",
				description: "Element id.",
			},
			{
				name: "name",
				type: "string",
				description: "Native name. When set, a hidden input carries the value into the form.",
			},
			{
				name: "label",
				type: "string",
				description: "Accessible name — for a control with no visible Label next to it.",
			},
			{
				name: "side",
				type: '"top" | "bottom" | "left" | "right"',
				default: '"bottom"',
				description: "Side of the trigger to place the panel on. Flips when it would overflow.",
			},
			{
				name: "align",
				type: '"start" | "center" | "end"',
				default: '"start"',
				description: "Alignment along the trigger's cross axis.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the trigger.",
			},
			{
				name: "ref",
				type: "HTMLButtonElement | null",
				default: "null",
				description: "Bindable reference to the trigger button.",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays open on opening, select on a committed choice and close on a dismissal, once the user has enabled sound",
			},
		],
	},

	combobox: {
		name: "Combobox",
		slug: "combobox",
		description:
			"A single-choice text field over a closed set of options — typing filters a portalled listbox, and a value outside the list can never be selected.",
		category: "forms",
		group: "core",
		status: "done",
		tags: ["combobox", "dropdown", "listbox", "filter", "form", "compound", "accessibility"],
		props: [
			{
				name: "options",
				type: "ComboboxOption[]",
				required: true,
				description: "The closed set of selectable options.",
			},
			{
				name: "value",
				type: "string",
				default: '""',
				description: 'The selected option\'s value, bindable — "" means nothing is selected.',
			},
			{
				name: "onValueChange",
				type: "(value: string) => void",
				description: "Called whenever the selection commits.",
			},
			{
				name: "placeholder",
				type: "string",
				description: "Shown while the field is empty and nothing is selected.",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Blocks focus and typing; excluded from form submission.",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description: "Native required, on the visible field.",
			},
			{
				name: "invalid",
				type: "boolean",
				default: "false",
				description: "Drives the error border and aria-invalid.",
			},
			{
				name: "id",
				type: "string",
				description: "Element id.",
			},
			{
				name: "name",
				type: "string",
				description:
					"Native name — submitted via a hidden input carrying value, not the visible label.",
			},
			{
				name: "label",
				type: "string",
				description: "Accessible name — for a control with no visible Label next to it.",
			},
			{
				name: "filter",
				type: "(option: ComboboxOption, query: string) => boolean",
				description:
					"Matches an option against the current query. Default: case-insensitive substring on label.",
			},
			{
				name: "emptyMessage",
				type: "string",
				default: '"No results"',
				description: "Shown in the panel when no option matches the current query.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes.",
			},
			{
				name: "ref",
				type: "HTMLInputElement | null",
				default: "null",
				description: "Bindable reference to the input element.",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays the select cue when an option is committed, once the user has enabled sound",
			},
		],
	},

	autocomplete: {
		name: "Autocomplete",
		slug: "autocomplete",
		description:
			"A free-text field with a portalled panel of matching suggestions — any typed value is valid; the panel only ever helps finish it faster.",
		category: "forms",
		group: "core",
		status: "done",
		tags: [
			"autocomplete",
			"suggestions",
			"typeahead",
			"listbox",
			"form",
			"compound",
			"accessibility",
		],
		props: [
			{
				name: "suggestions",
				type: "string[]",
				required: true,
				description: "Candidate strings offered as the user types.",
			},
			{
				name: "value",
				type: "string",
				default: '""',
				description: "The free-text value, bindable.",
			},
			{
				name: "onValueChange",
				type: "(value: string) => void",
				description: "Called with the new value on every keystroke.",
			},
			{
				name: "onSelect",
				type: "(suggestion: string) => void",
				description:
					"Called only when a suggestion is committed via click or Enter — never from plain typing.",
			},
			{
				name: "placeholder",
				type: "string",
				description: "Shown while the field is empty.",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Blocks focus and typing; excluded from form submission.",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description: "Native required.",
			},
			{
				name: "invalid",
				type: "boolean",
				default: "false",
				description: "Drives the error border and aria-invalid.",
			},
			{
				name: "id",
				type: "string",
				description: "Element id.",
			},
			{
				name: "name",
				type: "string",
				description: "Native name, read on form submission.",
			},
			{
				name: "label",
				type: "string",
				description: "Accessible name — for a control with no visible Label next to it.",
			},
			{
				name: "minLength",
				type: "number",
				default: "1",
				description: "Characters required before suggestions appear.",
			},
			{
				name: "maxSuggestions",
				type: "number",
				default: "8",
				description: "Maximum number of suggestions shown at once.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes.",
			},
			{
				name: "ref",
				type: "HTMLInputElement | null",
				default: "null",
				description: "Bindable reference to the input element.",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays the select cue when a suggestion is committed, once the user has enabled sound",
			},
		],
	},

	"search-input": {
		name: "SearchInput",
		slug: "search-input",
		description:
			"A pill-shaped search field with a leading icon, a clear button once there's something to clear, and optional debounced search",
		category: "forms",
		group: "core",
		status: "done",
		tags: ["search", "input", "form", "debounce", "filter"],
		props: [
			{
				name: "value",
				type: "string",
				default: '""',
				description: "Current value; bindable",
			},
			{
				name: "onValueChange",
				type: "(value: string) => void",
				description: "Called with the new value on every input event",
			},
			{
				name: "onSearch",
				type: "(value: string) => void",
				description: "Fired on Enter, and on debounced settle when debounceMs is set",
			},
			{
				name: "placeholder",
				type: "string",
				default: '"Search"',
				description: "Shown while the field is empty",
			},
			{
				name: "debounceMs",
				type: "number",
				default: "0",
				description:
					"Delay before a settled value fires onSearch on its own; 0 disables debouncing",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Blocks focus and typing; excluded from form submission",
			},
			{
				name: "readonly",
				type: "boolean",
				default: "false",
				description: "Blocks typing and clearing but stays focusable and is still submitted",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description: "Native required",
			},
			{
				name: "invalid",
				type: "boolean",
				default: "false",
				description: "Drives the error border and aria-invalid",
			},
			{
				name: "id",
				type: "string",
				description: "Element id",
			},
			{
				name: "name",
				type: "string",
				description: "Native name, read on form submission",
			},
			{
				name: "label",
				type: "string",
				description: "Accessible name — for a control with no visible Label next to it",
			},
			{
				name: "clearable",
				type: "boolean",
				default: "true",
				description: "Renders a clear button once there is something to clear",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the field surface",
			},
			{
				name: "ref",
				type: "HTMLInputElement | null",
				default: "null",
				description: "Bindable element reference",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays the press cue when the field is cleared, once the user has enabled sound",
			},
		],
	},

	"password-input": {
		name: "PasswordInput",
		slug: "password-input",
		description:
			"A password field with a show/hide reveal toggle and an optional strength meter that never relies on colour alone",
		category: "forms",
		group: "core",
		status: "done",
		tags: ["password", "input", "form", "strength", "reveal"],
		props: [
			{
				name: "value",
				type: "string",
				default: '""',
				description: "Current value; bindable",
			},
			{
				name: "onValueChange",
				type: "(value: string) => void",
				description: "Called with the new value on every input event",
			},
			{
				name: "placeholder",
				type: "string",
				description: "Shown while the field is empty",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Blocks focus and typing; excluded from form submission",
			},
			{
				name: "readonly",
				type: "boolean",
				default: "false",
				description: "Blocks typing but stays focusable and is still submitted",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description: "Native required",
			},
			{
				name: "invalid",
				type: "boolean",
				default: "false",
				description: "Drives the error border and aria-invalid",
			},
			{
				name: "id",
				type: "string",
				description: "Element id",
			},
			{
				name: "name",
				type: "string",
				description: "Native name, read on form submission",
			},
			{
				name: "label",
				type: "string",
				description: "Accessible name — for a control with no visible Label next to it",
			},
			{
				name: "autocomplete",
				type: '"current-password" | "new-password" | "off"',
				default: '"current-password"',
				description: "new-password opts a password manager into offering to generate one",
			},
			{
				name: "showToggle",
				type: "boolean",
				default: "true",
				description: "Renders the show/hide reveal button",
			},
			{
				name: "showStrength",
				type: "boolean",
				default: "false",
				description: "Renders the strength meter and label once there's a value",
			},
			{
				name: "strength",
				type: "(value: string) => { score: 0 | 1 | 2 | 3 | 4; label: string }",
				description:
					"Overrides the built-in heuristic scorer — see README before trusting the default",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the field surface",
			},
			{
				name: "ref",
				type: "HTMLInputElement | null",
				default: "null",
				description: "Bindable element reference",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays toggle-on/toggle-off when the password is revealed or hidden, once the user has enabled sound",
			},
		],
	},

	"file-upload": {
		name: "FileUpload",
		slug: "file-upload",
		description:
			"A drop zone backed by a native file input, with per-file progress, JS-side validation and a removable file list",
		category: "forms",
		group: "core",
		status: "done",
		tags: ["file-upload", "upload", "drag-and-drop", "form", "validation", "progress"],
		props: [
			{
				name: "files",
				type: "UploadFile[]",
				default: "[]",
				description: "Selected files; bindable",
			},
			{
				name: "onFilesChange",
				type: "(files: UploadFile[]) => void",
				description: "Called with the new list on every change — a selection, a drop, or a removal",
			},
			{
				name: "accept",
				type: "string",
				description:
					"The input's native accept attribute; also enforced in JS since a dropped file bypasses it",
			},
			{
				name: "multiple",
				type: "boolean",
				default: "false",
				description: "Allows more than one file per selection or drop",
			},
			{
				name: "maxSize",
				type: "number",
				description: 'Maximum size per file, in bytes. A larger file is added with status "error"',
			},
			{
				name: "maxFiles",
				type: "number",
				description:
					"Maximum number of files the list may hold. Extra files are rejected, not added",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Blocks selecting, dropping and removing files",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description: "Native required on the underlying input",
			},
			{
				name: "invalid",
				type: "boolean",
				default: "false",
				description: "Drives the error border and aria-invalid",
			},
			{
				name: "id",
				type: "string",
				description: "Element id, applied to the underlying file input",
			},
			{
				name: "name",
				type: "string",
				description: "Native name on the underlying input",
			},
			{
				name: "label",
				type: "string",
				description: "Accessible name — for a control with no visible Label next to it",
			},
			{
				name: "hint",
				type: "string",
				description: 'Constraint text under the drop zone, e.g. "PNG, SVG — 4 MB max"',
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes",
			},
			{
				name: "ref",
				type: "HTMLInputElement | null",
				default: "null",
				description: "Bindable reference to the underlying file input",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays select on an accepted selection or drop and error on a rejection, once the user has enabled sound",
			},
		],
	},

	"date-picker": {
		name: "DatePicker",
		slug: "date-picker",
		description:
			"A field that opens a floating month grid, with full keyboard navigation (arrow keys across days, Page Up/Down across months, Shift for years), min/max and per-day disabling, and a fully localized accessible name on every day cell.",
		category: "forms",
		group: "core",
		status: "done",
		tags: ["date-picker", "calendar", "grid", "form", "date", "accessibility"],
		props: [
			{
				name: "value",
				type: "Date | null",
				default: "null",
				description:
					"The selected date; bindable. Always a local-midnight Date — see the README's time-zone note.",
			},
			{
				name: "onValueChange",
				type: "(value: Date | null) => void",
				description: "Called with the new value whenever a day is picked.",
			},
			{
				name: "min",
				type: "Date",
				description: "Earliest selectable day (inclusive), compared at day granularity.",
			},
			{
				name: "max",
				type: "Date",
				description: "Latest selectable day (inclusive), compared at day granularity.",
			},
			{
				name: "weekStartsOn",
				type: "0 | 1",
				default: "1",
				description: "0 for Sunday, 1 for Monday.",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Blocks opening the panel; excludes the control from form submission.",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description: "Marks the field required for the surrounding form.",
			},
			{
				name: "invalid",
				type: "boolean",
				default: "false",
				description: "Drives the error border and aria-invalid.",
			},
			{
				name: "id",
				type: "string",
				description: "Element id.",
			},
			{
				name: "name",
				type: "string",
				description: "Native name. When set, a hidden input carries the value as YYYY-MM-DD.",
			},
			{
				name: "label",
				type: "string",
				description: "Accessible name — for a control with no visible Label next to it.",
			},
			{
				name: "placeholder",
				type: "string",
				default: '"Pick a date"',
				description: "Shown in the trigger while no day is selected.",
			},
			{
				name: "locale",
				type: "string",
				description: "BCP 47 locale for month, weekday, day and trigger-label formatting.",
			},
			{
				name: "isDateDisabled",
				type: "(date: Date) => boolean",
				description: "Rejects individual days beyond min/max — e.g. weekends, holidays.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the trigger button.",
			},
			{
				name: "ref",
				type: "HTMLButtonElement | null",
				default: "null",
				description: "Bindable reference to the trigger button.",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays open on opening, select on a picked day and close on a dismissal, once the user has enabled sound",
			},
		],
	},

	"time-picker": {
		name: "TimePicker",
		slug: "time-picker",
		description:
			"A field that opens a floating listbox of time slots generated at a configurable step, fully keyboard-navigable, with the highlighted slot always scrolled into view.",
		category: "forms",
		group: "core",
		status: "done",
		tags: ["time-picker", "listbox", "combobox", "form", "time", "accessibility"],
		props: [
			{
				name: "value",
				type: "string | null",
				default: "null",
				description: 'The selected time, "HH:mm" 24-hour; bindable. hour12 changes display only.',
			},
			{
				name: "onValueChange",
				type: "(value: string | null) => void",
				description: "Called with the new value whenever a slot is picked.",
			},
			{
				name: "step",
				type: "number",
				default: "30",
				description: "Minutes between generated slots.",
			},
			{
				name: "min",
				type: "string",
				description: 'Earliest selectable slot ("HH:mm", inclusive).',
			},
			{
				name: "max",
				type: "string",
				description: 'Latest selectable slot ("HH:mm", inclusive).',
			},
			{
				name: "hour12",
				type: "boolean",
				default: "false",
				description: "Display only — 12-hour clock with AM/PM. The value stays HH:mm either way.",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Blocks opening the panel; excludes the control from form submission.",
			},
			{
				name: "required",
				type: "boolean",
				default: "false",
				description: "Marks the field required for the surrounding form.",
			},
			{
				name: "invalid",
				type: "boolean",
				default: "false",
				description: "Drives the error border and aria-invalid.",
			},
			{
				name: "id",
				type: "string",
				description: "Element id.",
			},
			{
				name: "name",
				type: "string",
				description: "Native name. When set, a hidden input carries the HH:mm value.",
			},
			{
				name: "label",
				type: "string",
				description: "Accessible name — for a control with no visible Label next to it.",
			},
			{
				name: "placeholder",
				type: "string",
				default: '"Select a time"',
				description: "Shown in the trigger while no time is selected.",
			},
			{
				name: "locale",
				type: "string",
				description: "BCP 47 locale for slot and trigger-label formatting.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the trigger button.",
			},
			{
				name: "ref",
				type: "HTMLButtonElement | null",
				default: "null",
				description: "Bindable reference to the trigger button.",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays open on opening, select on a picked slot and close on a dismissal, once the user has enabled sound",
			},
		],
	},

	// =========================================================================
	// Core — navigation
	// =========================================================================

	navbar: {
		name: "Navbar",
		slug: "navbar",
		description:
			"A horizontal top-of-page bar with a brand mark, navigation links, and actions on the right.",
		category: "navigation",
		group: "core",
		status: "done",
		tags: ["nav", "header", "top-bar", "links", "sticky"],
		props: [
			{
				name: "label",
				type: "string",
				default: '"Main"',
				description: "Accessible name for the nav landmark.",
			},
			{
				name: "sticky",
				type: "boolean",
				default: "false",
				description:
					"Pins the bar to the top with `position: sticky` and a translucent, blurred background.",
			},
			{
				name: "bordered",
				type: "boolean",
				default: "true",
				description: "Draws a 1px hairline along the bottom edge.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the root.",
			},
			{
				name: "ref",
				type: "HTMLElement | null",
				default: "null",
				description: "Bindable reference to the root nav element.",
			},
			{
				name: "NavbarLink.href",
				type: "string",
				required: true,
				description: "Destination URL.",
			},
			{
				name: "NavbarLink.current",
				type: "boolean",
				default: "false",
				description:
					'Marks this as the current page — aria-current="page" plus a visible weight/colour change.',
			},
			{
				name: "NavbarLink.external",
				type: "boolean",
				default: "false",
				description: "Opens in a new tab with a safe rel, and notes it for assistive tech.",
			},
			{
				name: "NavbarLink.disabled",
				type: "boolean",
				default: "false",
				description: "Strips the link out of the click and keyboard-activation paths.",
			},
			{
				name: "NavbarLink.onclick",
				type: "(event: MouseEvent) => void",
				description: "Native click handler. Never called while disabled.",
			},
			{
				name: "NavbarLink.class",
				type: "string",
				description: "Additional CSS classes, merged onto the anchor.",
			},
			{
				name: "NavbarLink.ref",
				type: "HTMLAnchorElement | null",
				default: "null",
				description: "Bindable reference to the anchor element.",
			},
			{
				name: "NavbarLink.sound",
				type: "boolean",
				default: "false",
				description:
					"Plays select when a navbar link that is not already current is activated, once the user has enabled sound",
			},
		],
		slots: [
			{ name: "brand", description: "The brand mark / wordmark, on the left." },
			{ name: "children", description: "The navigation links, between the brand and the actions." },
			{ name: "actions", description: "Actions on the right — search, sign-in, a theme switch." },
			{ name: "NavbarLink.children", description: "The link's label." },
		],
	},

	"tick-nav": {
		name: "TickNav",
		slug: "tick-nav",
		description:
			"A navigation list on a ruler of tick marks: every line the pointer crosses plucks like a string, neighbouring lines and ticks stretch and light up on springs, and an optional preview card follows the pointer.",
		category: "navigation",
		group: "fancy",
		status: "done",
		tags: ["nav", "sidebar", "ruler", "ticks", "proximity", "spring", "preview", "hover"],
		props: [
			{
				name: "items",
				type: "TickNavItem[]",
				required: true,
				description:
					"The rows, top to bottom: `{ id, label, href?, badge?, disabled? }`. A row with `href` renders as a link, otherwise as a button.",
			},
			{
				name: "value",
				type: "string",
				description: "Id of the current item. Bindable.",
			},
			{
				name: "onValueChange",
				type: "(id: string) => void",
				description: "Called with the id of an item that is activated and not already current.",
			},
			{
				name: "preview",
				type: "Snippet<[TickNavItem]>",
				description:
					"Content of the card that follows the pointer while a row is hovered (or sits beside a keyboard-focused row). Leave it out and no card is rendered.",
			},
			{
				name: "reach",
				type: "number",
				default: "4",
				description: "Rows over which the neighbours of the hovered row still react.",
			},
			{
				name: "minorTicks",
				type: "number",
				default: "2",
				description: "Ruler ticks drawn between two rows.",
			},
			{
				name: "variant",
				type: '"default" | "neon"',
				default: '"default"',
				description:
					"Neon turns the lines into glowing tubes: proximity raises the glow, a beam of light rides every pluck, labels glow on hover, and the current line breathes. Made for dark surfaces.",
			},
			{
				name: "hdr",
				type: "boolean",
				default: "true",
				description:
					"Neon only: on a display that reports HDR, draws the light in a WebGPU canvas with extended tone mapping, so the tubes reach SDR white and the beam peaks around 1000 nits. Elsewhere the CSS glow carries the effect alone.",
			},
			{
				name: "ariaLabel",
				type: "string",
				default: '"Navigation"',
				description: "Accessible name of the nav landmark.",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays a cue for every line a mouse or pen plucks (hover for an item, a softer tick for a ruler tick), once the user has enabled sound",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes on the nav.",
			},
		],
	},
	"story-thread": {
		name: "StoryThread",
		slug: "story-thread",
		description:
			"A narrative thread for scroll stories: the page pans sideways through your sections while a dotted line draws itself from node to node, a glowing head rides its tip, nodes light up as it reaches them, and segments can fork and meet again.",
		category: "navigation",
		group: "fancy",
		status: "done",
		tags: [
			"story",
			"storytelling",
			"scrollytelling",
			"path",
			"thread",
			"timeline",
			"horizontal scroll",
			"svg",
			"narrative",
		],
		props: [
			{
				name: "layout",
				type: '"auto" | "horizontal" | "vertical"',
				default: '"auto"',
				description:
					"`horizontal` pins a full-height viewport and pans the content sideways as the page scrolls; `vertical` keeps a plain stack with the thread running down it. `auto` is horizontal from 900 × 520 px up.",
			},
			{
				name: "segments",
				type: "StoryThreadSegment[]",
				default: "[]",
				description:
					"Segments as `{ nodes: string[], color? }`, each through a list of StoryNode ids. Empty draws one segment through every node in document order. Segments that leave the same node draw a fork whose branches advance together.",
			},
			{
				name: "lead",
				type: "number",
				default: "0.7",
				description:
					"Where the tip of the thread sits in the viewport, 0..1 along the reading axis.",
			},
			{
				name: "tension",
				type: "number",
				default: "0.55",
				description: "Curve tension between nodes: 0 draws straight lines, 1 long flat tangents.",
			},
			{
				name: "dash",
				type: '"dotted" | "dashed" | "solid"',
				default: '"dotted"',
				description: "Stroke pattern of the thread.",
			},
			{
				name: "head",
				type: "boolean",
				default: "true",
				description: "Draws a glowing dot at the tip of every segment while it is drawing.",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays a soft `tick` each time the thread reaches a node going forward. Only audible once the user has enabled sound.",
			},
			{
				name: "onReach",
				type: "(id: string) => void",
				description: "Called with a node's id each time the thread reaches it going forward.",
			},
			{
				name: "ariaLabel",
				type: "string",
				default: '"Story"',
				description: "Accessible name of the region.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes on the root.",
			},
		],
		slots: [
			{
				name: "children",
				description:
					"The story: sections holding `<StoryNode id>` anchors (`variant` `dot` or `ring`). Size the sections yourself; in the horizontal layout they sit side by side at full height.",
			},
		],
	},
	sidebar: {
		name: "Sidebar",
		slug: "sidebar",
		description:
			"A collapsible, grouped navigation rail with labelled sections, a current-item accent, and badges folded into each item's accessible name.",
		category: "navigation",
		group: "core",
		status: "done",
		tags: ["sidebar", "nav", "rail", "collapsible", "compound", "badge"],
		props: [
			{
				name: "label",
				type: "string",
				default: '"Sidebar"',
				description: "Accessible name for the nav landmark.",
			},
			{
				name: "collapsed",
				type: "boolean",
				default: "false",
				description:
					"Whether the sidebar is collapsed to an icon-only rail. Plain, not bindable — nothing inside the compound ever changes it itself.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the root.",
			},
			{
				name: "ref",
				type: "HTMLElement | null",
				default: "null",
				description: "Bindable reference to the root nav element.",
			},
			{
				name: "SidebarGroup.label",
				type: "string",
				required: true,
				description: 'The section heading, e.g. "General".',
			},
			{
				name: "SidebarGroup.class",
				type: "string",
				description: "Additional CSS classes, merged onto the group.",
			},
			{
				name: "SidebarItem.href",
				type: "string",
				description: 'Renders an <a> when set; a <button type="button"> otherwise.',
			},
			{
				name: "SidebarItem.current",
				type: "boolean",
				default: "false",
				description:
					'Marks this as the current item — aria-current="page" plus the accent left bar.',
			},
			{
				name: "SidebarItem.badge",
				type: "string | number",
				description: "A count or short flag, e.g. 4, rendered as a pill.",
			},
			{
				name: "SidebarItem.badgeLabel",
				type: "string",
				description:
					"What the badge means, folded into the accessible name. Defaults to just the badge value.",
			},
			{
				name: "SidebarItem.disabled",
				type: "boolean",
				default: "false",
				description: "Disables both the click and keyboard-activation paths.",
			},
			{
				name: "SidebarItem.onclick",
				type: "(event: MouseEvent) => void",
				description: "Native click handler, for the button branch. Never called while disabled.",
			},
			{
				name: "SidebarItem.class",
				type: "string",
				description: "Additional CSS classes, merged onto the item.",
			},
			{
				name: "SidebarItem.ref",
				type: "HTMLAnchorElement | HTMLButtonElement | null",
				default: "null",
				description: "Bindable reference to the item's interactive element.",
			},
			{
				name: "SidebarItem.sound",
				type: "boolean",
				default: "false",
				description:
					"Plays select when a sidebar item that is not already current is activated, once the user has enabled sound",
			},
			{
				name: "SidebarSeparator.class",
				type: "string",
				description: "Additional CSS classes, merged onto the hairline.",
			},
			{
				name: "SidebarSeparator.ref",
				type: "HTMLHRElement | null",
				default: "null",
				description: "Bindable reference to the <hr> element.",
			},
			{
				name: "SidebarFooter.class",
				type: "string",
				description: "Additional CSS classes, merged onto the footer row.",
			},
			{
				name: "SidebarFooter.ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the footer's root element.",
			},
		],
		slots: [
			{ name: "children", description: "SidebarGroup, SidebarSeparator and SidebarFooter." },
			{ name: "SidebarGroup.children", description: "The SidebarItems in this section." },
			{
				name: "SidebarItem.icon",
				description: "A decorative glyph or icon, shown even while the sidebar is collapsed.",
			},
			{
				name: "SidebarItem.children",
				description: "The item's label. Moves to sr-only text while collapsed — never removed.",
			},
			{
				name: "SidebarFooter.avatar",
				description: "A decorative avatar, shown even while the sidebar is collapsed.",
			},
			{
				name: "SidebarFooter.children",
				description: "The name / text next to the avatar. sr-only while collapsed.",
			},
		],
	},

	tabs: {
		name: "Tabs",
		slug: "tabs",
		description:
			"A tablist compound with roving-tabindex keyboard navigation, automatic or manual activation, and an accent-underline or segmented visual style.",
		category: "navigation",
		group: "core",
		status: "done",
		tags: ["tabs", "tablist", "roving-tabindex", "compound", "navigation"],
		props: [
			{
				name: "value",
				type: "string",
				default: '""',
				description: "The active tab's value, bindable.",
			},
			{
				name: "onValueChange",
				type: "(value: string) => void",
				description: "Called with the new value whenever the active tab changes.",
			},
			{
				name: "orientation",
				type: '"horizontal" | "vertical"',
				default: '"horizontal"',
				description: "The tablist's stacking axis and which arrow-key pair moves it.",
			},
			{
				name: "activation",
				type: '"automatic" | "manual"',
				default: '"automatic"',
				description: "Whether arrowing to a trigger selects it immediately, or only moves focus.",
			},
			{
				name: "variant",
				type: '"underline" | "segmented"',
				default: '"underline"',
				description: "Accent underline, or a segmented pill rail.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the root.",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the root element.",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays select when the active tab actually changes, once the user has enabled sound",
			},
			{
				name: "TabsList.class",
				type: "string",
				description: "Additional CSS classes, merged onto the tablist.",
			},
			{
				name: "TabsList.ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the tablist element.",
			},
			{
				name: "TabsTrigger.value",
				type: "string",
				required: true,
				description: "This trigger's value — which TabsContent it activates.",
			},
			{
				name: "TabsTrigger.disabled",
				type: "boolean",
				default: "false",
				description: "Disables just this trigger; it is skipped by the arrows and Home/End.",
			},
			{
				name: "TabsTrigger.class",
				type: "string",
				description: "Additional CSS classes, merged onto the trigger button.",
			},
			{
				name: "TabsTrigger.ref",
				type: "HTMLButtonElement | null",
				default: "null",
				description: "Bindable reference to the trigger's button element.",
			},
			{
				name: "TabsContent.value",
				type: "string",
				required: true,
				description: "Which TabsTrigger shows this panel.",
			},
			{
				name: "TabsContent.forceMount",
				type: "boolean",
				default: "false",
				description:
					"Keeps this panel mounted (with hidden) even while inactive, instead of unmounting it entirely.",
			},
			{
				name: "TabsContent.class",
				type: "string",
				description: "Additional CSS classes, merged onto the panel.",
			},
			{
				name: "TabsContent.ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the panel element.",
			},
		],
		slots: [
			{ name: "children", description: "A TabsList and one or more TabsContents." },
			{ name: "TabsList.children", description: "The TabsTriggers." },
			{
				name: "TabsTrigger.children",
				description: "The trigger's content, typically the tab's label.",
			},
			{ name: "TabsContent.children", description: "The panel's content." },
		],
	},

	accordion: {
		name: "Accordion",
		slug: "accordion",
		description:
			"A stack of headed sections where one or several open at a time, with a collapse that animates without measuring, arrow-key navigation between headers and labelled regions for assistive tech.",
		category: "navigation",
		group: "core",
		status: "done",
		dependencies: ["collapsible"],
		tags: ["accordion", "disclosure", "faq", "collapse", "compound", "navigation"],
		props: [
			{
				name: "type",
				type: '"single" | "multiple"',
				default: '"single"',
				description: '"single" keeps one item open at a time, "multiple" lets any number be open.',
			},
			{
				name: "value",
				type: "string | string[]",
				description:
					'The open item, bindable. A string for type="single" ("" when none is open), a string array for type="multiple".',
			},
			{
				name: "onValueChange",
				type: "(value: string | string[]) => void",
				description: "Called with the new value each time an item toggles.",
			},
			{
				name: "collapsible",
				type: "boolean",
				default: "false",
				description:
					'With type="single", lets the open item be closed again. Without it one item stays open once opened.',
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Disables every item.",
			},
			{
				name: "orientation",
				type: '"horizontal" | "vertical"',
				default: '"vertical"',
				description: "The axis the items stack on, and which arrow-key pair moves focus.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the root.",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the root element.",
			},
			{
				name: "AccordionItem.value",
				type: "string",
				required: true,
				description: "This item's value: what the accordion's value holds while it is open.",
			},
			{
				name: "AccordionItem.disabled",
				type: "boolean",
				default: "false",
				description: "Disables just this item; its trigger is skipped by the arrow keys.",
			},
			{
				name: "AccordionItem.class",
				type: "string",
				description: "Additional CSS classes, merged onto the item.",
			},
			{
				name: "AccordionItem.ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the item element.",
			},
			{
				name: "AccordionTrigger.headingLevel",
				type: "1 | 2 | 3 | 4 | 5 | 6",
				default: "3",
				description: "The level of the heading that wraps the trigger button.",
			},
			{
				name: "AccordionTrigger.disabled",
				type: "boolean",
				default: "false",
				description: "Disables just this trigger, on top of its item and the accordion.",
			},
			{
				name: "AccordionTrigger.class",
				type: "string",
				description: "Additional CSS classes, merged onto the trigger button.",
			},
			{
				name: "AccordionTrigger.ref",
				type: "HTMLButtonElement | null",
				default: "null",
				description: "Bindable reference to the trigger's button element.",
			},
			{
				name: "AccordionContent.forceMount",
				type: "boolean",
				default: "true",
				description:
					"Keeps the children mounted while the item is closed. Pass false to unmount them once the collapse has finished.",
			},
			{
				name: "AccordionContent.class",
				type: "string",
				description:
					"Additional CSS classes, merged onto the inner body so padding collapses with the panel.",
			},
			{
				name: "AccordionContent.ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the region element that animates.",
			},
		],
		slots: [
			{ name: "children", description: "The AccordionItems." },
			{
				name: "AccordionItem.children",
				description: "An AccordionTrigger and an AccordionContent.",
			},
			{ name: "AccordionTrigger.children", description: "The trigger's label." },
			{ name: "AccordionContent.children", description: "The item's content." },
		],
	},

	collapsible: {
		name: "Collapsible",
		slug: "collapsible",
		description:
			"A single disclosure: a trigger that expands and collapses a region, animated without measuring so an interrupted toggle simply reverses, with the closed content kept in the page.",
		category: "navigation",
		group: "core",
		status: "done",
		tags: ["collapsible", "disclosure", "expand", "collapse", "compound", "navigation"],
		props: [
			{
				name: "open",
				type: "boolean",
				default: "false",
				description: "Whether the content is expanded, bindable.",
			},
			{
				name: "onOpenChange",
				type: "(open: boolean) => void",
				description: "Called with the new state each time the trigger toggles it.",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Makes the trigger inert. A bound open can still be changed from outside.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the root.",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the root element.",
			},
			{
				name: "CollapsibleTrigger.disabled",
				type: "boolean",
				default: "false",
				description: "Disables this trigger on top of the root's own disabled.",
			},
			{
				name: "CollapsibleTrigger.class",
				type: "string",
				description: "Additional CSS classes, merged onto the trigger button.",
			},
			{
				name: "CollapsibleTrigger.ref",
				type: "HTMLButtonElement | null",
				default: "null",
				description: "Bindable reference to the trigger's button element.",
			},
			{
				name: "CollapsibleContent.forceMount",
				type: "boolean",
				default: "true",
				description:
					"Keeps the children mounted while closed (inert and hidden). Pass false to unmount them once the collapse has finished and mount them again on open.",
			},
			{
				name: "CollapsibleContent.class",
				type: "string",
				description:
					"Additional CSS classes, merged onto the inner body so padding collapses with the panel.",
			},
			{
				name: "CollapsibleContent.ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the region element that animates.",
			},
		],
		slots: [
			{ name: "children", description: "A CollapsibleTrigger and a CollapsibleContent." },
			{ name: "CollapsibleTrigger.children", description: "The trigger's content." },
			{ name: "CollapsibleContent.children", description: "The content." },
		],
	},

	breadcrumb: {
		name: "Breadcrumb",
		slug: "breadcrumb",
		description:
			"A data-driven trail of links with automatic truncation, a decorative separator, and the current page marked for assistive tech.",
		category: "navigation",
		group: "core",
		status: "done",
		tags: ["breadcrumb", "trail", "navigation", "truncation"],
		props: [
			{
				name: "items",
				type: "BreadcrumbItem[]",
				required: true,
				description: "The full trail, first to last. The last entry is always the current page.",
			},
			{
				name: "maxItems",
				type: "number",
				default: "0",
				description:
					"Collapse the trail once it holds more than this many items. 0 never collapses.",
			},
			{
				name: "itemsBeforeCollapse",
				type: "number",
				default: "1",
				description: "How many leading items stay visible once collapsed.",
			},
			{
				name: "itemsAfterCollapse",
				type: "number",
				default: "1",
				description:
					"How many trailing items stay visible once collapsed. Floored at 1 — the current page is never hidden.",
			},
			{
				name: "separator",
				type: "string",
				default: '"/"',
				description:
					"Separator glyph rendered between crumbs. Decorative — never read by a screen reader.",
			},
			{
				name: "label",
				type: "string",
				default: '"Breadcrumb"',
				description: "Accessible name for the nav.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the nav.",
			},
			{
				name: "ref",
				type: "HTMLElement | null",
				default: "null",
				description: "Bindable reference to the nav element.",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays select when a default-rendered crumb link is activated, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "item",
				description:
					"Custom rendering for one crumb, given the item and its index in items (Snippet<[BreadcrumbItem, number]>). Optional — fully replaces the default link/current-page rendering, including aria-current, once supplied.",
			},
		],
	},

	pagination: {
		name: "Pagination",
		slug: "pagination",
		description:
			"A page-number control with Previous/Next, ellipsis collapsing for long runs, and optional First/Last jump buttons; the current-page pill slides between numbers and the numbers glide when the visible run shifts.",
		category: "navigation",
		group: "core",
		status: "done",
		tags: ["pagination", "pager", "page-numbers", "navigation"],
		props: [
			{
				name: "page",
				type: "number",
				default: "1",
				description: "Current page, 1-based. Bindable.",
			},
			{
				name: "count",
				type: "number",
				required: true,
				description: "Total number of pages.",
			},
			{
				name: "onPageChange",
				type: "(page: number) => void",
				description: "Called with the new page whenever it changes, however the change happened.",
			},
			{
				name: "siblingCount",
				type: "number",
				default: "1",
				description: "Pages shown on each side of the current page.",
			},
			{
				name: "boundaryCount",
				type: "number",
				default: "1",
				description: "Pages always shown at each end of the run.",
			},
			{
				name: "showEdges",
				type: "boolean",
				default: "false",
				description: "Shows First/Last jump buttons alongside Previous/Next.",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Disables every control in the nav.",
			},
			{
				name: "label",
				type: "string",
				default: '"Pagination"',
				description: "Accessible name for the nav landmark.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the nav element.",
			},
			{
				name: "ref",
				type: "HTMLElement | null",
				default: "null",
				description: "Bindable reference to the nav element.",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description: "Plays select when the page actually changes, once the user has enabled sound",
			},
		],
		slots: [
			{ name: "previousLabel", description: "Overrides the Previous button's content." },
			{ name: "nextLabel", description: "Overrides the Next button's content." },
		],
	},

	stepper: {
		name: "Stepper",
		slug: "stepper",
		description:
			"A multi-step progress indicator on light rails: each completed step sends a single sweep of light down the rail to the next, the current bullet breathes a soft halo, and each check draws itself.",
		category: "navigation",
		group: "core",
		status: "done",
		tags: ["stepper", "steps", "wizard", "progress", "compound", "navigation"],
		props: [
			{
				name: "current",
				type: "number",
				default: "0",
				description: "The active step's 0-based index. Bindable.",
			},
			{
				name: "onCurrentChange",
				type: "(current: number) => void",
				description: "Called with the new index whenever it changes, however the change happened.",
			},
			{
				name: "orientation",
				type: '"horizontal" | "vertical"',
				default: '"horizontal"',
				description: "The rail's stacking axis.",
			},
			{
				name: "clickable",
				type: "boolean",
				default: "false",
				description: "Whether steps render as buttons a reader can click to jump between them.",
			},
			{
				name: "onStepClick",
				type: "(index: number) => void",
				description:
					"Called with a step's index when it's activated by a click. Only fires when clickable.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the root.",
			},
			{
				name: "ref",
				type: "HTMLOListElement | null",
				default: "null",
				description: "Bindable reference to the root element.",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays select when a clickable step changes the current step, once the user has enabled sound",
			},
			{
				name: "Step.label",
				type: "string",
				required: true,
				description: "The step's primary label.",
			},
			{
				name: "Step.description",
				type: "string",
				description: "Optional secondary line shown under the label.",
			},
			{
				name: "Step.class",
				type: "string",
				description: "Additional CSS classes, merged onto the step's li.",
			},
			{
				name: "Step.ref",
				type: "HTMLLIElement | null",
				default: "null",
				description: "Bindable reference to the step's li element.",
			},
		],
		slots: [
			{ name: "children", description: "The Steps." },
			{
				name: "Step.children",
				description: "Overrides the bullet's default content (checkmark / number / outline).",
			},
		],
	},

	"dropdown-menu": {
		name: "DropdownMenu",
		slug: "dropdown-menu",
		description:
			"A menu of actions or options that opens from a trigger button, with full keyboard navigation, submenus and real DOM focus on every item.",
		category: "navigation",
		group: "core",
		status: "done",
		tags: ["menu", "dropdown", "actions", "compound", "submenu", "accessibility"],
		props: [
			{
				name: "open",
				type: "boolean",
				default: "false",
				description: "Whether the menu is open. Bindable",
			},
			{
				name: "onOpenChange",
				type: "(open: boolean) => void",
				description: "Called whenever the menu opens or closes, however it happened",
			},
			{
				name: "side",
				type: '"top" | "bottom" | "left" | "right"',
				default: '"bottom"',
				description: "Side of the trigger to place the menu on. Flips when it would overflow",
			},
			{
				name: "align",
				type: '"start" | "center" | "end"',
				default: '"start"',
				description: "Alignment along the trigger's cross axis",
			},
			{
				name: "offset",
				type: "number",
				default: "4",
				description: "Gap in pixels between the trigger and the menu",
			},
			{
				name: "loop",
				type: "boolean",
				default: "true",
				description: "Whether arrow-key navigation wraps at the ends",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays open and close on the trigger and submenus, and select on an item — one cue per interaction — once the user has enabled sound",
			},
		],
		slots: [{ name: "children", description: "The DropdownMenuTrigger and DropdownMenuContent" }],
	},

	"context-menu": {
		name: "ContextMenu",
		slug: "context-menu",
		description:
			"A menu that opens at the pointer on right-click, sharing DropdownMenu's item, submenu and keyboard behaviour but anchored to a virtual point instead of a trigger element.",
		category: "navigation",
		group: "core",
		status: "done",
		dependencies: ["dropdown-menu"],
		tags: ["menu", "context-menu", "right-click", "compound", "submenu", "accessibility"],
		props: [
			{
				name: "open",
				type: "boolean",
				default: "false",
				description: "Whether the menu is open. Bindable",
			},
			{
				name: "onOpenChange",
				type: "(open: boolean) => void",
				description: "Called whenever the menu opens or closes, however it happened",
			},
			{
				name: "side",
				type: '"top" | "bottom" | "left" | "right"',
				default: '"bottom"',
				description: "Side of the pointer to place the menu on. Flips when it would overflow",
			},
			{
				name: "align",
				type: '"start" | "center" | "end"',
				default: '"start"',
				description: "Alignment along the pointer's cross axis",
			},
			{
				name: "offset",
				type: "number",
				default: "2",
				description: "Gap in pixels between the pointer and the menu",
			},
			{
				name: "loop",
				type: "boolean",
				default: "true",
				description: "Whether arrow-key navigation wraps at the ends",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays open/close on the menu and its submenus and select on an item, once the user has enabled sound",
			},
		],
		slots: [{ name: "children", description: "The ContextMenuTrigger and ContextMenuContent" }],
	},

	"command-menu": {
		name: "CommandMenu",
		slug: "command-menu",
		description:
			"A modal search palette over a flat vocabulary of items — grouped results, diacritic-insensitive filtering, match highlighting, and full keyboard navigation with focus that never leaves the search field.",
		category: "navigation",
		group: "core",
		status: "done",
		tags: ["command", "palette", "search", "modal", "listbox", "accessibility"],
		props: [
			{
				name: "open",
				type: "boolean",
				default: "false",
				description: "Whether the menu is open; bindable",
			},
			{
				name: "onOpenChange",
				type: "(open: boolean) => void",
				description:
					"Fires whenever open changes — Escape, an outside click, or committing an item",
			},
			{
				name: "items",
				type: "CommandItem[]",
				required: true,
				description: "The full, unfiltered vocabulary",
			},
			{
				name: "query",
				type: "string",
				default: '""',
				description: "The current search text; bindable. Reset every time the menu reopens",
			},
			{
				name: "onQueryChange",
				type: "(query: string) => void",
				description: "Fires whenever query changes",
			},
			{
				name: "onSelect",
				type: "(item: CommandItem) => void",
				description: "Called with the committed item, after that item's own onSelect",
			},
			{
				name: "placeholder",
				type: "string",
				default: '"Search..."',
				description: "Placeholder for the search field",
			},
			{
				name: "emptyMessage",
				type: "string",
				default: '"No results"',
				description: "Shown in place of the list when nothing matches",
			},
			{
				name: "label",
				type: "string",
				default: '"Command menu"',
				description: "Accessible name for the dialog and the search field",
			},
			{
				name: "filter",
				type: "(item: CommandItem, query: string) => boolean",
				description:
					"Overrides the default case- and diacritic-insensitive substring filter entirely",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes for the panel",
			},
			{
				name: "id",
				type: "string",
				description:
					"The panel's id, for the aria-controls of a trigger rendered outside the component",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the panel element.",
			},
			{
				name: "sound",
				type: "boolean",
				default: "false",
				description:
					"Plays select on a committed row and close on a dismissal, once the user has enabled sound",
			},
		],
		slots: [
			{
				name: "icon",
				description:
					"Rendered before each row's label, given that row's item. Treated as decorative",
			},
			{
				name: "empty",
				description: "Rendered in place of the list when nothing matches, instead of emptyMessage",
			},
		],
	},

	"navigation-menu": {
		name: "NavigationMenu",
		slug: "navigation-menu",
		description:
			"A horizontal row of triggers that each open a rich, multi-column panel below the row — disclosure-pattern site navigation, not an application menu.",
		category: "navigation",
		group: "core",
		status: "done",
		tags: ["navigation", "menu", "disclosure", "mega menu", "dropdown", "header"],
		props: [
			{
				name: "value",
				type: "string",
				default: '""',
				description: "The open item's value, bindable. Empty string when every panel is closed.",
			},
			{
				name: "onValueChange",
				type: "(value: string) => void",
				description: "Called whenever the open item changes, from any trigger.",
			},
			{
				name: "label",
				type: "string",
				default: '"Main"',
				description: "Accessible name for the nav landmark.",
			},
			{
				name: "openDelay",
				type: "number",
				default: "150",
				description: "Delay in ms before a hovered trigger opens its panel.",
			},
			{
				name: "closeDelay",
				type: "number",
				default: "200",
				description:
					"Delay in ms before a panel closes after the pointer leaves it and its trigger.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes for the nav.",
			},
			{
				name: "ref",
				type: "HTMLElement | null",
				default: "null",
				description: "Bindable reference to the nav element.",
			},
		],
		slots: [
			{
				name: "children",
				description:
					"Typically a single NavigationMenuList. Snippet<[]> — the compound's own sub-components (NavigationMenuList, NavigationMenuItem, NavigationMenuTrigger, NavigationMenuContent, NavigationMenuLink) are exported from the same module and used inside it.",
			},
		],
	},

	// =========================================================================
	// Core — actions (sound)
	// =========================================================================

	// `name` is "SoundToggle", not "Sound", on purpose: llms.ts only emits a
	// single-name import when the barrel actually exports `component.name`.
	// With "Sound" the fallback fires and /llms-full.txt would list every export.
	sound: {
		name: "SoundToggle",
		slug: "sound",
		description:
			"Opt-in interface sound: a `sound` controller that synthesises eleven short cues (hover, press, toggle-on, toggle-off, open, close, select, success, error, tick, copy) with the Web Audio API, a SoundToggle switch that keeps the preference and volume, and a soundFeedback action that wires cues to any element — silent until the user switches it on, nothing on import, mount, navigation or scroll",
		category: "actions",
		group: "core",
		status: "done",
		tags: ["sound", "audio", "feedback", "web-audio", "cues", "toggle", "accessibility", "opt-in"],
		props: [
			{
				name: "size",
				type: '"sm" | "md" | "lg"',
				default: '"md"',
				description: "Height of the control — md matches the other header-style triggers",
			},
			{
				name: "variant",
				type: '"outline" | "ghost"',
				default: '"outline"',
				description: "Outline keeps a resting border; ghost shows one only on hover",
			},
			{
				name: "showLabel",
				type: "boolean",
				default: "false",
				description:
					"Renders the label and the On/Off word beside the icon; icon-only otherwise, with the label as the accessible name",
			},
			{
				name: "label",
				type: "string",
				default: '"Sound"',
				description:
					"Accessible name of the switch. Stays constant — the on/off state is announced through aria-checked",
			},
			{
				name: "labelOn",
				type: "string",
				default: '"On"',
				description: "Visible state word when showLabel is set",
			},
			{
				name: "labelOff",
				type: "string",
				default: '"Off"',
				description: "Visible state word when showLabel is set",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description:
					"Disables the control. A browser with no Web Audio also disables it, but only while sound is off, so a stored on preference can always be undone",
			},
			{
				name: "onEnabledChange",
				type: "(enabled: boolean) => void",
				description: "Called after the preference flips, with the new value",
			},
			{ name: "class", type: "string", description: "Additional CSS classes for the button" },
			{
				name: "ref",
				type: "HTMLButtonElement | null",
				default: "null",
				description: "Bindable reference to the button",
			},
			{
				name: "sound.play(cue, options?)",
				type: "(cue: SoundCue, options?: SoundPlayOptions) => void",
				description:
					"Plays one cue. A no-op while sound is off or unsupported, so call sites never branch; options carry volume, pitch and playbackRate",
			},
			{
				name: "sound.enable() / disable() / toggle()",
				type: "() => void | boolean",
				description:
					"Flip the preference. Enabling creates and resumes the audio context inside the calling user gesture",
			},
			{
				name: "sound.setVolume(v)",
				type: "(v: number) => void",
				description: "Master volume, 0 to 1, persisted with the preference",
			},
			{
				name: "sound.enabled / volume / status",
				type: "boolean / number / SoundStatus",
				description:
					"Reactive preference and engine state (supported, engine, storage, lastCue, lastError) for your own UI",
			},
			{
				name: "sound.subscribe(run)",
				type: "(run: (prefs: SoundPreferences) => void) => () => void",
				description: "Store contract for non-rune consumers; sound.enabled is the idiomatic path",
			},
			{
				name: "use:soundFeedback",
				type: "SoundFeedbackOptions",
				description:
					"Action mapping element events to cues — defaults to click → press; add pointerenter → hover to opt in. Rebinds on update and unwires on destroy",
			},
			{
				name: "sound (on Button, CopyButton, Checkbox, Switch, RadioGroup, Select, DropdownMenu)",
				type: "boolean",
				default: "false",
				description:
					"Per-instance opt-in: the component plays its own matching cue (press, copy/error, toggle-on/off, select, open/close) once the user has enabled sound",
			},
		],
	},

	// ===========================================================================
	// Micro-interactions — small composable motion primitives sharing the
	// `_internals/motion` foundation (one timing scale, four easing tokens,
	// reduced-motion gating by CSS, touch-aware pointer handling).
	// ===========================================================================

	reveal: {
		name: "Reveal",
		slug: "reveal",
		description:
			"Content-agnostic entrance animation triggered by scroll, mount, or a manual switch, with six directional/scale presets and an arbitrary-length JS-computed stagger for direct children",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [{ source: "Amicro", url: "https://amicro.vercel.app" }],
		tags: ["animation", "reveal", "scroll", "stagger", "entrance", "micro-interaction"],
		props: [
			{
				name: "preset",
				type: '"fade" | "fade-up" | "fade-down" | "fade-left" | "fade-right" | "scale"',
				default: '"fade-up"',
				description: "Which directional/scale look to animate with",
			},
			{
				name: "trigger",
				type: '"view" | "mount" | "manual"',
				default: '"view"',
				description:
					"What starts the reveal — viewport, next frame after mount, or the active prop",
			},
			{
				name: "active",
				type: "boolean",
				default: "false",
				description: 'Read only when trigger="manual" — true reveals, false re-arms',
			},
			{
				name: "once",
				type: "boolean",
				default: "true",
				description:
					'Disconnects the observer after the first reveal; false re-arms on leaving the viewport (trigger="view" only)',
			},
			{
				name: "threshold",
				type: "number",
				default: "0.1",
				description: 'IntersectionObserver threshold (trigger="view" only)',
			},
			{
				name: "rootMargin",
				type: "string",
				default: '"0px 0px -10% 0px"',
				description: 'IntersectionObserver rootMargin (trigger="view" only)',
			},
			{ name: "duration", type: "number", default: "600", description: "Entrance duration in ms" },
			{
				name: "delay",
				type: "number",
				default: "0",
				description: "Delay before the entrance starts, in ms",
			},
			{
				name: "easing",
				type: "string",
				default: '"cubic-bezier(0.16, 1, 0.3, 1)"',
				description: "CSS easing for the entrance",
			},
			{
				name: "distance",
				type: "number",
				default: "16",
				description: "Travel distance in px for the four directional presets — ignored by scale",
			},
			{
				name: "stagger",
				type: "number",
				default: "0",
				description:
					"Milliseconds per stagger step; 0 animates the root, any positive value animates direct element children instead",
			},
			{
				name: "from",
				type: '"first" | "last" | "center" | number',
				default: '"first"',
				description:
					"Where the stagger counts distance from — only meaningful when stagger is greater than 0",
			},
			{
				name: "initial",
				type: '"hidden" | "visible"',
				default: '"hidden"',
				description:
					'Server-rendered starting state: "hidden" paints the content hidden until it reveals (no flash); "visible" paints it visible and hides it on mount, accepting a flash in exchange for no-JS and non-hydrated safety',
			},
			{
				name: "as",
				type: "keyof HTMLElementTagNameMap",
				default: '"div"',
				description: "The element tag Reveal renders as, via <svelte:element>",
			},
			{
				name: "onReveal",
				type: "() => void",
				description:
					"Fires once per reveal, the moment the state reaches visible — every re-reveal when once is false",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the root",
			},
			{
				name: "ref",
				type: "HTMLElement | null",
				default: "null",
				description: "Bindable reference to the root element",
			},
		],
		slots: [{ name: "children", description: "Content to reveal" }],
	},

	presence: {
		name: "Presence",
		slug: "presence",
		description:
			"Mounts and unmounts content with a real entrance and exit through one direction-aware transition, tracking opening/open/closing state, marking the panel inert while it closes, and firing lifecycle callbacks",
		category: "effects",
		group: "fancy",
		status: "done",
		tags: ["animation", "presence", "transition", "mount", "exit", "micro-interaction"],
		props: [
			{
				name: "open",
				type: "boolean",
				required: true,
				description: "Whether the content is mounted and, once the entrance settles, visible",
			},
			{
				name: "preset",
				type: '"fade" | "fade-up" | "fade-down" | "fade-left" | "fade-right" | "scale" | "blur" | "zoom"',
				default: '"fade"',
				description: "The entrance/exit look",
			},
			{ name: "duration", type: "number", default: "300", description: "Entrance duration in ms" },
			{
				name: "exitDuration",
				type: "number",
				default: "200",
				description:
					"Exit duration in ms — shorter than the entrance by default; leaving reads faster than arriving",
			},
			{
				name: "delay",
				type: "number",
				default: "0",
				description: "Delay in ms before the entrance starts; applied to the exit too",
			},
			{
				name: "distance",
				type: "number",
				default: "16",
				description:
					"Entrance travel distance in px for the four directional presets — the exit travels half as far",
			},
			{
				name: "inert",
				type: "boolean",
				default: "true",
				description:
					"Whether the panel is inert while closing (Svelte already does this natively for any transitioning element — false is an explicit opt-out)",
			},
			{
				name: "onEnterEnd",
				type: "() => void",
				description: "Fires once the entrance transition settles (onintroend)",
			},
			{
				name: "onExitEnd",
				type: "() => void",
				description:
					"Fires once the exit transition settles (onoutroend) — not guaranteed if the component is destroyed mid-exit",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the root",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the root element — null while closed",
			},
		],
		slots: [{ name: "children", description: "Panel content" }],
	},

	magnetic: {
		name: "Magnetic",
		slug: "magnetic",
		description:
			"A generic wrapper that pulls its child toward the pointer once it enters an activation field larger than the child's own box, and springs back to rest the instant the pointer leaves — a fine-pointer affordance with no touch or keyboard equivalent",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [{ source: "Amicro", url: "https://amicro.vercel.app" }],
		tags: ["pointer", "hover", "cursor", "magnetic", "micro-interaction"],
		props: [
			{
				name: "strength",
				type: "number",
				default: "0.35",
				description: "Pull multiplier applied to the pointer's offset from the child's centre.",
			},
			{
				name: "radius",
				type: "number",
				default: "40",
				description:
					"Pixels the activation field extends beyond the outer element's own box, on every side. Also sizes the (transparent by default) `::before` halo.",
			},
			{
				name: "max",
				type: "number",
				default: "24",
				description:
					"Per-axis clamp (px) on the translated offset — a hard travel cap independent of element geometry, radius, or strength.",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description:
					"Disables the pull: no listeners are attached at all, and both translation vars are pinned at `0px`. Never touches the wrapped child's own `disabled` state.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the static outer wrapper.",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the outer (static, untransformed) wrapper element.",
			},
		],
		slots: [
			{
				name: "children",
				description: "The single wrapped element — a button, icon link, or card.",
			},
		],
	},

	"magnetic-field": {
		name: "MagneticField",
		slug: "magnetic-field",
		description:
			"Items are pulled toward a magnet and lean toward it, light ones more than heavy ones, then spring home. The magnet is the pointer or a draggable puck.",
		category: "effects",
		group: "fancy",
		status: "done",
		tags: ["magnet", "pointer", "spring", "physics", "attract", "repel", "drag", "compound"],
		props: [
			{
				name: "source",
				type: '"pointer" | "manual"',
				default: '"pointer"',
				description:
					'Where the magnet comes from. `"pointer"` follows a mouse or pen anywhere within `radius` of an item (touch is ignored); `"manual"` reads `position` instead. A `MagnetPuck` placed inside the field drives it in either mode while it is held.',
			},
			{
				name: "position",
				type: "MagneticPoint | null",
				default: "null",
				description:
					"The magnet's position in px, relative to the field's padding box, used when `source` is `\"manual\"`. `null` means no magnet, and the items spring back to rest.",
			},
			{
				name: "radius",
				type: "number",
				default: "220",
				description:
					"Falloff distance from the item's nearest edge, in px: an item pulls hardest when the magnet touches or overlaps it and stops moving once the magnet is `radius` px away. It can still lean up to twice as far.",
			},
			{
				name: "strength",
				type: "number",
				default: "1",
				description:
					"Global pull multiplier, applied on top of each item's own `strength`. `0` turns the effect off without detaching anything.",
			},
			{
				name: "maxTranslate",
				type: "number",
				default: "24",
				description: "Largest distance, in px, that any item travels toward the magnet.",
			},
			{
				name: "maxRotate",
				type: "number",
				default: "6",
				description:
					"Largest lean, in degrees. Items lean toward the magnet's side like a crowd turning its head: clockwise when it is to their left, counter-clockwise when it is to their right.",
			},
			{
				name: "spring",
				type: "MagneticSpringPreset | Partial<MagneticSpring>",
				default: '"default"',
				description:
					'How items move and settle: `"soft"`, `"default"` or `"snappy"`, or your own `{ stiffness, damping, mass }` (missing keys come from `"default"`).',
			},
			{
				name: "polarity",
				type: "1 | -1",
				default: "1",
				description:
					"`1` attracts and `-1` repels. Only translation flips; the lean stays the same.",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Detaches every listener and springs each item back to rest.",
			},
			{
				name: "onActiveChange",
				type: "(active: boolean) => void",
				description:
					"Called when the field wakes up (a magnet is engaged or an item is still settling) and when it goes back to sleep.",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes.",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Element reference (bindable).",
			},
			{
				name: "MagneticItem.mass",
				type: "number",
				default: "1",
				description:
					"How heavy the item is. Above 1 it moves and leans less and settles more slowly; below 1 it is livelier.",
			},
			{
				name: "MagneticItem.strength",
				type: "number",
				default: "1",
				description: "Per-item pull multiplier, applied on top of the field's `strength`.",
			},
			{
				name: "MagneticItem.pull",
				type: "boolean",
				default: "true",
				description: "Whether the item moves toward the magnet.",
			},
			{
				name: "MagneticItem.rotate",
				type: "boolean",
				default: "true",
				description: "Whether the item leans toward the magnet.",
			},
			{
				name: "MagneticItem.inline",
				type: "boolean",
				default: "false",
				description:
					"Renders `<span>` wrappers with `display: inline-block` instead of block `<div>`s, for items that sit inside a line of text or an inline row.",
			},
			{
				name: "MagneticItem.class",
				type: "string",
				description: "Additional CSS classes, on the static outer wrapper.",
			},
			{
				name: "MagneticItem.ref",
				type: "HTMLElement | null",
				default: "null",
				description: "Reference to the static outer wrapper (bindable).",
			},
			{
				name: "MagnetPuck.position",
				type: "MagneticPoint",
				default: "{ x: 48, y: 48 }",
				description:
					"The puck's centre in px, relative to its positioned parent (the field's padding box when it sits inside a `MagneticField`, where the field must be that parent: no positioned element in between). Bindable; dragging and the arrow keys update it.",
			},
			{
				name: "MagnetPuck.onPositionChange",
				type: "(position: MagneticPoint) => void",
				description:
					"Called with each new position while the puck is dragged or moved with the keyboard.",
			},
			{
				name: "MagnetPuck.size",
				type: "number",
				default: "40",
				description: "Diameter in px.",
			},
			{
				name: "MagnetPuck.sticky",
				type: "boolean",
				default: "false",
				description:
					"Whether the puck keeps attracting once released. By default it attracts only while held, and the items spring back when it is let go.",
			},
			{
				name: "MagnetPuck.label",
				type: "string",
				default: '"Magnet"',
				description:
					"Accessible name. A built-in hint naming the keys describes the puck; pass your own `aria-describedby` to replace it.",
			},
			{
				name: "MagnetPuck.onHeldChange",
				type: "(held: boolean) => void",
				description:
					"Called when the puck is picked up (pointer down, or Space/Enter) and put down.",
			},
			{
				name: "MagnetPuck.class",
				type: "string",
				description: "Additional CSS classes.",
			},
			{
				name: "MagnetPuck.ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Element reference (bindable).",
			},
		],
		slots: [
			{
				name: "children",
				description: "The content. Wrap each element that should react in a `MagneticItem`.",
			},
			{ name: "MagneticItem.children", description: "The element that reacts." },
			{
				name: "MagnetPuck.children",
				description: "A custom face. Leave it out for the default black disc.",
			},
		],
	},

	pressable: {
		name: "Pressable",
		slug: "pressable",
		description:
			"A wrapper that gives any interactive child a consistent, cross-browser press animation — scale down on pointerdown/keydown, back to rest on release, with a static opacity fallback under reduced motion",
		category: "buttons",
		group: "fancy",
		status: "done",
		credits: [{ source: "Amicro", url: "https://amicro.vercel.app" }],
		tags: ["press", "tap", "scale", "haptic", "animation", "micro-interaction"],
		props: [
			{
				name: "scale",
				type: "number",
				default: "0.97",
				description: "Target scale() factor while pressed",
			},
			{
				name: "haptic",
				type: 'false | "light" | "medium" | "heavy" | "success" | "error"',
				default: "false",
				description: "Touch-only vibration pattern fired on pointerdown; false never vibrates",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Suppresses every listener; data-pressed never appears",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes, merged onto the wrapper",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the wrapper element",
			},
		],
		slots: [
			{
				name: "children",
				description: "Exactly one interactive child (documented, not enforced at runtime)",
			},
		],
	},

	"dim-siblings": {
		name: "DimSiblings",
		slug: "dim-siblings",
		description:
			"Wraps a group of cards, links, or list items so hovering or keyboard-focusing one dims (or blurs) every other one — a pure CSS :has() affordance with zero pointer-tracking JavaScript",
		category: "effects",
		group: "fancy",
		status: "done",
		credits: [{ source: "Amicro", url: "https://amicro.vercel.app" }],
		tags: ["hover", "focus", "dim", "blur", "has-selector", "css-only", "micro-interaction"],
		props: [
			{
				name: "effect",
				type: '"dim" | "blur" | "both"',
				default: '"dim"',
				description: "Which visual property the non-active siblings lose",
			},
			{
				name: "opacity",
				type: "number",
				default: "0.4",
				description: "Opacity the non-active siblings settle to — a floor, not zero",
			},
			{
				name: "blur",
				type: "number",
				default: "2",
				description: "Blur radius in px, applied only when effect includes blur",
			},
			{
				name: "duration",
				type: "number",
				default: "150",
				description: "Transition duration in ms for the opacity/blur change",
			},
			{
				name: "as",
				type: "keyof HTMLElementTagNameMap",
				default: '"div"',
				description:
					'The rendered root element — "ul"/"ol" for a list whose CSS list semantics need to survive the wrapper',
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes",
			},
			{
				name: "ref",
				type: "HTMLElement | null",
				default: "null",
				description: "Bindable reference to the root element",
			},
		],
		slots: [
			{ name: "children", description: "The sibling group — every direct child participates" },
		],
	},

	"scroll-progress": {
		name: "ScrollProgress",
		slug: "scroll-progress",
		description:
			"Thin reading-progress bar that fills as the page — or a target element — scrolls, driven by a zero-JS CSS scroll-timeline where supported and a throttled scroll listener everywhere else, with an optional accessible progressbar label",
		category: "navigation",
		group: "fancy",
		status: "done",
		credits: [{ source: "Amicro", url: "https://amicro.vercel.app" }],
		tags: [
			"scroll",
			"progress",
			"reading-progress",
			"navigation",
			"scroll-timeline",
			"micro-interaction",
		],
		props: [
			{
				name: "target",
				type: "HTMLElement | null",
				default: "null",
				description:
					"An element to track instead of the document. Forces JS mode — reactively, so a target that only becomes available after mount is still picked up correctly.",
			},
			{
				name: "position",
				type: '"top" | "bottom" | "inline"',
				default: '"top"',
				description:
					'"top"/"bottom" pin the bar to that viewport edge (position: fixed); "inline" renders it in normal flow.',
			},
			{
				name: "label",
				type: "string",
				description:
					'Announces the bar as role="progressbar" with this accessible name. Forces JS mode; omitted, the bar is aria-hidden.',
			},
			{ name: "class", type: "string", description: "Additional CSS classes" },
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the root element",
			},
		],
	},

	"sticky-scroll": {
		name: "StickyScroll",
		slug: "sticky-scroll",
		description:
			"Two-column scroll narrative with a scrolling item list and a sticky panel that swaps its content to the item centred in view, stacking to a single top-sticky panel over the items on narrow containers",
		category: "layout",
		group: "fancy",
		status: "done",
		credits: [{ source: "Amicro", url: "https://amicro.vercel.app" }],
		tags: ["scroll", "layout", "sticky", "narrative", "scrollytelling", "micro-interaction"],
		props: [
			{
				name: "items",
				type: "T[]",
				description: "Required. The items rendered down the scrolling column.",
				required: true,
			},
			{
				name: "activeIndex",
				type: "number",
				default: "0",
				description:
					"Bindable. The active item's index. Holds its last value when nothing intersects the centre line.",
			},
			{
				name: "panelSide",
				type: '"start" | "end"',
				default: '"end"',
				description: 'Which logical side the panel sits on. Flips physically under dir="rtl".',
			},
			{
				name: "crossfade",
				type: "boolean",
				default: "true",
				description:
					"Whether the panel crossfades between items. Effective value is always false under reduced motion.",
			},
			{
				name: "panelClass",
				type: "string",
				description: "Additional CSS classes for the sticky panel wrapper.",
			},
			{
				name: "panelHidden",
				type: "boolean",
				default: "true",
				description:
					"Whether the panel is aria-hidden. Set false when the panel holds content found nowhere else.",
			},
			{
				name: "onChange",
				type: "(index: number, item: T) => void",
				description: "Called only when the active index actually changes.",
			},
			{ name: "class", type: "string", description: "Additional CSS classes for the root" },
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the root element",
			},
		],
		slots: [
			{
				name: "item",
				description:
					"Renders one row, given the item, its index, and whether it's the active one: (item, index, active). (Snippet<[T, number, boolean]>)",
			},
			{
				name: "panel",
				description:
					"Renders the sticky panel's content for the active item: (item, index). (Snippet<[T, number]>)",
			},
		],
	},

	skeleton: {
		name: "Skeleton",
		slug: "skeleton",
		description:
			"Placeholder bones — a block, one or more text lines, or a circular avatar — with a phase-synced shimmer sweep or opacity pulse, that swaps to real content once loading finishes while keeping aria-busy semantics correct throughout",
		category: "feedback",
		group: "core",
		status: "done",
		tags: ["skeleton", "loading", "placeholder", "shimmer", "pulse", "micro-interaction"],
		props: [
			{
				name: "variant",
				type: '"rect" | "text" | "circle"',
				default: '"rect"',
				description: "Bone shape: a block, one or more text lines, or a circular avatar",
			},
			{
				name: "lines",
				type: "number",
				default: "1",
				description:
					'Number of text lines to render; only read when variant is "text". The last line renders at 60% width so a paragraph placeholder doesn\'t read as a perfect rectangle',
			},
			{
				name: "animation",
				type: '"shimmer" | "pulse" | "none"',
				default: '"shimmer"',
				description:
					"Shimmer sweep, opacity pulse, or a static muted bone (still a valid loading cue on its own)",
			},
			{
				name: "loading",
				type: "boolean",
				default: "true",
				description:
					"Whether the placeholder is currently showing. In wrapping mode (children supplied) drives the swap to real content; in standalone mode drives whether anything renders at all",
			},
			{
				name: "label",
				type: "string",
				default: '"Loading"',
				description: 'The one screen-reader announcement. Pass "" to silence it entirely',
			},
			{
				name: "class",
				type: "string",
				description:
					"Additional CSS classes; also the sizing hook, since rect/text bones have no intrinsic size",
			},
			{
				name: "ref",
				type: "HTMLDivElement | null",
				default: "null",
				description: "Bindable reference to the root element; null whenever nothing is rendered",
			},
		],
		slots: [
			{
				name: "children",
				description:
					"Real content to reveal once loading is false. Its mere presence (not its value) switches Skeleton from standalone to wrapping mode",
			},
		],
	},

	badge: {
		name: "Badge",
		slug: "badge",
		description:
			"A short pill of status text in five treatments and two sizes, with native span attributes passed through",
		category: "data-display",
		group: "core",
		status: "done",
		tags: ["badge", "label", "status", "pill", "tag", "chip"],
		props: [
			{
				name: "variant",
				type: '"default" | "secondary" | "outline" | "destructive" | "success"',
				default: '"default"',
				description:
					"Visual treatment. Always pair it with a visible word: colour is never the message",
			},
			{
				name: "size",
				type: '"sm" | "md"',
				default: '"md"',
				description: "Compact or regular",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes",
			},
		],
		slots: [{ name: "children", description: "The label" }],
	},

	avatar: {
		name: "Avatar",
		slug: "avatar",
		description:
			"A person or account as an image that shows a skeleton while it loads and falls back to one or two initials on a colour fixed by the name, as a circle or a rounded square",
		category: "data-display",
		group: "core",
		status: "done",
		tags: ["avatar", "profile", "user", "initials", "image", "fallback"],
		props: [
			{
				name: "src",
				type: "string",
				description: "Image URL. While it loads a skeleton shows; if it fails the initials show",
			},
			{
				name: "alt",
				type: "string",
				description:
					'The accessible name, and the one required decision whenever src is set: describe the image, or pass "" to mark the avatar decorative beside a visible name. Falls back to name',
			},
			{
				name: "name",
				type: "string",
				description:
					"Who this is. Gives one or two initials for the fallback and a colour that is always the same for the same name",
			},
			{
				name: "size",
				type: '"sm" | "md" | "lg"',
				default: '"md"',
				description: "Diameter: 28, 36 or 64px",
			},
			{
				name: "shape",
				type: '"circle" | "square"',
				default: '"circle"',
				description: "Fully round, or a rounded square",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes",
			},
		],
	},

	"status-morph": {
		name: "StatusMorph",
		slug: "status-morph",
		description:
			"A 1em SVG status icon that morphs between idle, loading, success, and error, closing its spinning ring into a drawn check or cross with a portalled live region announcing each state",
		category: "feedback",
		group: "fancy",
		status: "done",
		tags: ["status", "icon", "loading", "success", "error", "morph", "micro-interaction"],
		props: [
			{
				name: "state",
				type: '"idle" | "loading" | "success" | "error"',
				default: '"idle"',
				description:
					'Current state, two-way bound. The component only ever writes it back to "idle" itself, when resetAfter fires — every other write is the caller\'s, and is always honoured',
			},
			{
				name: "resetAfter",
				type: "number",
				default: "1800",
				description:
					'Milliseconds until an automatic reset to "idle" after "success" or "error". 0 disables the timer entirely (manual reset only)',
			},
			{
				name: "labels",
				type: "{ loading?: string; success?: string; error?: string }",
				default: '{ loading: "Loading", success: "Done", error: "Failed" }',
				description: "Live-region text per state; unset keys fall back to the defaults",
			},
			{
				name: "tone",
				type: '"current" | "semantic"',
				default: '"current"',
				description:
					'"current" paints every glyph in currentColor; "semantic" reads the shared --ft-status-running/-done/-error vocabulary instead',
			},
			{
				name: "haptic",
				type: "boolean",
				default: "false",
				description:
					"Best-effort tactile feedback (the success/error haptic patterns) on entering those states; silently a no-op wherever the Vibration API is unsupported or refused",
			},
			{
				name: "class",
				type: "string",
				description: "Additional CSS classes",
			},
			{
				name: "ref",
				type: "HTMLSpanElement | null",
				default: "null",
				description: "Bindable reference to the root element",
			},
		],
		slots: [
			{
				name: "idle",
				description:
					"Custom idle content, rendered in the same calc(1em + 1px) footprint instead of the default transparent scaffold, so swapping to it never shifts layout",
			},
		],
	},

	"text-roll": {
		name: "TextRoll",
		slug: "text-roll",
		description:
			"Single-line text that rolls to its new value per grapheme, odometer-style, whenever the value prop changes — while the real, unsplit text stays selectable and readable",
		category: "text",
		group: "fancy",
		status: "done",
		tags: ["text", "animation", "roll", "counter", "micro-interaction"],
		props: [
			{
				name: "value",
				type: "string",
				description:
					"The text to display; a change after mount triggers a per-grapheme roll to the new value",
				required: true,
			},
			{
				name: "direction",
				type: '"auto" | "up" | "down"',
				default: '"auto"',
				description:
					'Which way the cells travel; "auto" compares the trimmed old and new values as numbers and falls back to "up" for a tie, a non-numeric change, or an empty side',
			},
			{
				name: "duration",
				type: "number",
				default: "300",
				description: "Roll duration in ms, collapsed to 0 under reduced motion",
			},
			{
				name: "stagger",
				type: "number",
				default: "15",
				description: "Per-cell stagger step in ms, compressed to a 200ms total spread",
			},
			{
				name: "from",
				type: '"first" | "last" | "center" | number',
				default: '"first"',
				description: "Stagger origin",
			},
			{
				name: "tabular",
				type: "boolean",
				default: "false",
				description:
					"font-variant-numeric: tabular-nums on both layers, to keep digit width locked",
			},
			{
				name: "live",
				type: '"off" | "polite" | "assertive"',
				default: '"off"',
				description: "Live-region role/aria-live pair on the real text layer; off by default",
			},
			{ name: "class", type: "string", description: "Additional CSS classes" },
			{
				name: "ref",
				type: "HTMLSpanElement | null",
				default: "null",
				description: "Bindable reference to the root element",
			},
		],
	},

	"molten-button": {
		name: "MoltenButton",
		slug: "molten-button",
		description:
			"A glossy liquid-chrome pill. At rest a calm capsule; on hover or focus ribbons of the same liquid erupt and orbit it, and on leave they melt back. A press squashes it. Other native attributes are forwarded to the rendered element",
		category: "buttons",
		group: "fancy",
		status: "done",
		tags: [
			"molten",
			"liquid",
			"chrome",
			"button",
			"webgl",
			"shader",
			"iridescent",
			"hover",
			"press",
		],
		props: [
			{
				name: "size",
				type: '"sm" | "md" | "lg"',
				default: '"md"',
				description: "Height (36 / 44 / 56 px), padding and type size",
			},
			{
				name: "hue",
				type: "number | null",
				default: "318",
				description:
					"Liquid hue in degrees; the thin-film colour shifts around it. null lets the theme pick (324 dark, 56 light)",
			},
			{
				name: "ribbons",
				type: "boolean",
				default: "true",
				description: "Ribbons erupt and orbit the body on hover and keyboard focus",
			},
			{
				name: "reflection",
				type: "boolean",
				default: "false",
				description: "A faint blurred reflection under the button",
			},
			{
				name: "theme",
				type: '"auto" | "dark" | "light"',
				default: '"auto"',
				description:
					"The page the control sits on; auto reads it from the page and follows changes",
			},
			{
				name: "href",
				type: "string",
				description: "Render an <a> instead of a <button>",
			},
			{
				name: "loading",
				type: "boolean",
				default: "false",
				description: "aria-busy, a spinner over the label, clicks refused; keeps focus",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description:
					"Native disabled on a button; on a link, href is dropped and it leaves the tab order",
			},
			{
				name: "class",
				type: "string",
				default: '""',
				description: "Additional CSS classes",
			},
			{
				name: "ref",
				type: "HTMLButtonElement | HTMLAnchorElement | null",
				default: "null",
				description: "Bindable rendered element",
			},
		],
		slots: [{ name: "children", description: "The label" }],
	},

	"molten-switch": {
		name: "MoltenSwitch",
		slug: "molten-switch",
		description:
			"A liquid-chrome switch: a round pearly thumb with an icon slot is dragged through the liquid, which bulges ahead of it, stretches behind and sheds small droplets that fall back in",
		category: "buttons",
		group: "fancy",
		status: "done",
		tags: ["molten", "liquid", "chrome", "switch", "toggle", "webgl", "shader", "droplets", "form"],
		props: [
			{
				name: "checked",
				type: "boolean",
				default: "false",
				description: "Whether the switch is on. Bindable",
			},
			{
				name: "onCheckedChange",
				type: "(checked: boolean) => void",
				description: "Called with the new value after a click, key, drag or form reset",
			},
			{
				name: "size",
				type: '"sm" | "md" | "lg"',
				default: '"md"',
				description: "Track size: 50x24, 66x30 or 88x40 px",
			},
			{
				name: "hue",
				type: "number",
				description: "Liquid hue in degrees. Unset: 324 on a dark page, 56 on a light one",
			},
			{
				name: "hueChecked",
				type: "number",
				description: "Hue while on, in degrees. Unset: hue",
			},
			{
				name: "theme",
				type: '"auto" | "dark" | "light"',
				default: '"auto"',
				description:
					"The page the control sits on; auto reads it from the page and follows changes",
			},
			{
				name: "droplets",
				type: "boolean",
				default: "true",
				description: "A toggle sheds droplets that fall back into the track",
			},
			{
				name: "reflection",
				type: "boolean",
				default: "false",
				description: "A faint blurred reflection under the switch",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Native disabled; the value is not submitted",
			},
			{
				name: "name",
				type: "string",
				description: "Name of the hidden input submitted while on",
			},
			{
				name: "value",
				type: "string",
				default: '"on"',
				description: "Value submitted while on",
			},
			{
				name: "label",
				type: "string",
				description: "aria-label, for a switch with no visible children text",
			},
			{
				name: "class",
				type: "string",
				description: "Classes on the wrapping <label>",
			},
			{
				name: "ref",
				type: "HTMLButtonElement | null",
				default: "null",
				description: "Bindable native button",
			},
		],
		slots: [
			{ name: "children", description: "Visible label after the track; clicking it toggles" },
			{ name: "iconOff", description: "Decorative icon on the thumb while off" },
			{ name: "iconOn", description: "Decorative icon on the thumb while on" },
		],
	},

	"molten-slider": {
		name: "MoltenSlider",
		slug: "molten-slider",
		description:
			"A thin liquid-chrome bar over a native range input: dragging bulges the bar around the round thumb and ripples it. A hue mode paints the bar with the hue wheel and reports the angle",
		category: "buttons",
		group: "fancy",
		status: "done",
		tags: [
			"molten",
			"liquid",
			"chrome",
			"slider",
			"range",
			"hue",
			"color picker",
			"webgl",
			"shader",
			"form",
		],
		props: [
			{
				name: "value",
				type: "number",
				default: "0",
				description:
					"Current value; bindable. Snapped to the step grid and clamped. In hue mode, the angle in degrees",
			},
			{
				name: "min",
				type: "number",
				default: "0",
				description: "Lower bound. Ignored in hue mode (0)",
			},
			{
				name: "max",
				type: "number",
				default: "100",
				description: "Upper bound. Ignored in hue mode (360)",
			},
			{
				name: "step",
				type: "number",
				default: "1",
				description: "Increment, fractional steps included",
			},
			{
				name: "onValueChange",
				type: "(value: number) => void",
				description: "Called on every change: drag, key, assistive tech",
			},
			{
				name: "onValueCommit",
				type: "(value: number) => void",
				description: "Called with the final value when a drag ends or a key sets a value",
			},
			{
				name: "mode",
				type: '"value" | "hue"',
				default: '"value"',
				description: "hue: a 0 to 360 picker, the bar painted with the hue wheel",
			},
			{
				name: "hue",
				type: "number",
				description: "Liquid hue in degrees, value mode. Unset: 324 on dark pages, 56 on light",
			},
			{
				name: "theme",
				type: '"auto" | "dark" | "light"',
				default: '"auto"',
				description:
					"The page the control sits on; auto reads it from the page and follows changes",
			},
			{
				name: "reflection",
				type: "boolean",
				default: "false",
				description: "A faint blurred reflection under the slider",
			},
			{
				name: "disabled",
				type: "boolean",
				default: "false",
				description: "Blocks dragging and keys",
			},
			{
				name: "id",
				type: "string",
				description: "Id of the native input, for <label for>",
			},
			{
				name: "name",
				type: "string",
				description: "Native name, read on form submission",
			},
			{
				name: "aria-label",
				type: "string",
				description: "Accessible name when no visible label points at the slider",
			},
			{
				name: "aria-labelledby",
				type: "string",
				description: "Id of the element that labels the slider",
			},
			{
				name: "formatValue",
				type: "(value: number) => string",
				description: "aria-valuetext. Hue mode defaults to N degrees",
			},
			{
				name: "class",
				type: "string",
				description: "Classes on the outer wrapper; set the width here",
			},
			{
				name: "ref",
				type: "HTMLInputElement | null",
				default: "null",
				description: "Bindable reference to the native range input",
			},
		],
	},
};

// =============================================================================
// Registry Helpers
// =============================================================================

/**
 * Get all components as an array
 */
export function getAllComponents(): ComponentMeta[] {
	return Object.values(registry);
}

/**
 * Get a component by slug
 */
export function getComponent(slug: string): ComponentMeta | undefined {
	return registry[slug];
}

/**
 * Get components filtered by status
 */
export function getComponentsByStatus(status: ComponentStatus): ComponentMeta[] {
	return Object.values(registry).filter((c) => c.status === status);
}

/**
 * Get components filtered by category
 */
export function getComponentsByCategory(category: ComponentCategory): ComponentMeta[] {
	return Object.values(registry).filter((c) => c.category === category);
}

/**
 * Get components grouped by category
 */
export function getComponentsGroupedByCategory(): Record<ComponentCategory, ComponentMeta[]> {
	const grouped = {} as Record<ComponentCategory, ComponentMeta[]>;

	for (const category of categories) {
		grouped[category] = [];
	}

	for (const component of Object.values(registry)) {
		grouped[component.category].push(component);
	}

	return grouped;
}

/**
 * Get components grouped by category, filtered to a single group ("core" or "fancy")
 */
export function getComponentsGroupedByCategoryForGroup(
	group: "core" | "fancy"
): Record<ComponentCategory, ComponentMeta[]> {
	const grouped = {} as Record<ComponentCategory, ComponentMeta[]>;

	for (const category of categories) {
		grouped[category] = [];
	}

	for (const component of Object.values(registry)) {
		if (component.group === group) {
			grouped[component.category].push(component);
		}
	}

	return grouped;
}

/**
 * Get components grouped by status
 */
export function getComponentsGroupedByStatus(): Record<ComponentStatus, ComponentMeta[]> {
	return {
		done: getComponentsByStatus("done"),
		"in-progress": getComponentsByStatus("in-progress"),
		planned: getComponentsByStatus("planned"),
	};
}

/**
 * Search components by name, slug, description or tag
 */
export function searchComponents(query: string): ComponentMeta[] {
	return Object.values(registry).filter((c) => matchesQuery(c, query));
}

/**
 * Whether a component matches a free-text query: name, slug, description or
 * any tag, case-insensitive. An empty query matches everything.
 */
export function matchesQuery(component: ComponentMeta, query: string): boolean {
	const words = query
		.toLowerCase()
		.split(/[\s_-]+/)
		.filter(Boolean);
	if (words.length === 0) return true;
	// Names are PascalCase, slugs are kebab-case: index the name both as written and
	// split into words so "hover card", "hover-card" and "HoverCard" all agree.
	const name = component.name.toLowerCase();
	const spaced = component.name
		.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
		.replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
		.toLowerCase();
	const haystack = [
		name,
		spaced,
		component.slug,
		component.slug.replace(/-/g, " "),
		component.description.toLowerCase(),
		...(component.tags ?? []).map((tag) => tag.toLowerCase()),
	].join("\n");
	const squashed = words.join("");
	return (
		words.every((w) => haystack.includes(w)) ||
		name.includes(squashed) ||
		component.slug.replace(/-/g, "").includes(squashed)
	);
}

/**
 * Get implementation statistics
 */
export function getStats(): {
	total: number;
	done: number;
	inProgress: number;
	planned: number;
	percentComplete: number;
} {
	const all = Object.values(registry);
	const done = all.filter((c) => c.status === "done").length;
	const inProgress = all.filter((c) => c.status === "in-progress").length;
	const planned = all.filter((c) => c.status === "planned").length;

	return {
		total: all.length,
		done,
		inProgress,
		planned,
		percentComplete: all.length > 0 ? Math.round((done / all.length) * 100) : 0,
	};
}

/**
 * Check if a component exists in the registry
 */
export function hasComponent(slug: string): boolean {
	return slug in registry;
}

/**
 * Get category for a component
 */
export function getComponentCategory(slug: string): ComponentCategory | undefined {
	return registry[slug]?.category;
}

/**
 * Whether a component takes an opt-in `sound` prop. Read from the props table rather than a
 * hand-kept list so a newly wired component turns its docs sound switch on by documenting the
 * prop. Sub-component props are namespaced (`NavbarLink.sound`), which still counts — the family
 * makes a sound, which is what the docs need to know.
 */
export function hasSoundProp(slug: string): boolean {
	return registry[slug]?.props?.some((prop) => /^(?:[A-Za-z]+\.)?sound$/.test(prop.name)) ?? false;
}

/**
 * Components that are still part of the public surface: everything except the
 * entries kept as deprecated aliases. Galleries, related lists and prev/next
 * navigation read this instead of the raw registry.
 */
export function getListedComponents(): ComponentMeta[] {
	return Object.values(registry).filter((c) => !c.deprecated);
}

/**
 * How many entries of `list` are components. The `sound` entry is a family
 * shipped from src/sound/, not a component folder, so it is left out, as in
 * scripts/check-readme-count.mjs and the READMEs. Every "N components" in the
 * copy goes through this so the numbers agree.
 */
export function countComponents(list: readonly ComponentMeta[]): number {
	return list.filter((c) => c.slug !== "sound").length;
}

/** The component count quoted in the site copy, the gallery and llms.txt. */
export function getComponentCount(): number {
	return countComponents(getListedComponents());
}
