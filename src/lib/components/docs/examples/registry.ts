export interface ExampleMeta {
	name: string;
	title: string;
	description?: string;
}

export const examplesRegistry: Record<string, ExampleMeta[]> = {
	"shimmer-button": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "ShimmerColors",
			title: "Shimmer Colors",
			description: "Change the shimmer highlight color.",
		},
		{ name: "AnimationSpeed", title: "Animation Speed", description: "Control the shimmer speed." },
		{
			name: "ShimmerSize",
			title: "Shimmer Size",
			description: "Set how far the face is inset from the rim.",
		},
		{
			name: "CustomBackground",
			title: "Custom Background",
			description: "Set a custom background color.",
		},
		{ name: "BorderRadius", title: "Border Radius", description: "Change the button shape." },
	],
	"rainbow-button": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "AnimationSpeed",
			title: "Animation Speed",
			description: "Control the animation speed.",
		},
		{ name: "WithIcons", title: "With Icons", description: "Add icons inside the button." },
		{ name: "DisabledState", title: "Disabled State" },
		{ name: "AsLink", title: "As Link", description: "Render as an anchor element." },
		{
			name: "CustomStyling",
			title: "Custom Styling",
			description: "Override styles with the class prop.",
		},
	],
	"ripple-button": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "CustomColors",
			title: "Custom Ripple Colors",
			description: "Customize the ripple color.",
		},
		{
			name: "AnimationDuration",
			title: "Animation Duration",
			description: "Control the ripple speed.",
		},
		{
			name: "CustomStyling",
			title: "Custom Styling",
			description: "Override styles with the class prop.",
		},
		{
			name: "MultipleRipples",
			title: "Multiple Ripples",
			description: "Click rapidly to see multiple ripples.",
		},
	],
	"gradient-button": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomColors", title: "Custom Colors", description: "Change the gradient colors." },
		{
			name: "BorderWidthBlur",
			title: "Border Width & Blur",
			description: "Adjust thickness and softness.",
		},
		{
			name: "AnimationSpeed",
			title: "Animation Speed",
			description: "Time for the beam to travel once around the button.",
		},
		{ name: "BorderRadius", title: "Border Radius", description: "Change the button shape." },
		{
			name: "BackgroundColor",
			title: "Background Color",
			description: "Set the content area background.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"interactive-hover-button": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomText", title: "Custom Text" },
		{ name: "CustomStyling", title: "Custom Styling" },
	],
	"colourful-text": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomColors", title: "Custom Colors", description: "Define a custom color palette." },
		{
			name: "TransitionSpeed",
			title: "Transition Speed",
			description: "Control color change speed.",
		},
		{ name: "LongerText", title: "Longer Text" },
	],
	"flip-words": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "FastCycling", title: "Fast Cycling", description: "Shorter interval between words." },
		{ name: "MultiWordPhrases", title: "Multi-Word Phrases" },
	],
	"hyper-text": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "AnimateOnLoad", title: "Animate on Load", description: "Trigger animation on mount." },
		{ name: "SlowAnimation", title: "Slow Animation", description: "Longer animation duration." },
	],
	"letter-pullup": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "SlowerStagger",
			title: "Slower Stagger",
			description: "Increase delay between letters.",
		},
		{ name: "CustomStyling", title: "Custom Styling" },
	],
	"number-ticker": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "DecimalPlaces", title: "Decimal Places", description: "Control decimal precision." },
		{ name: "CountDown", title: "Count Down", description: "Animate from high to low." },
		{ name: "WithDelay", title: "With Delay", description: "Add a start delay." },
		{ name: "Playground", title: "Interactive Playground" },
	],
	"sparkles-text": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomColors", title: "Custom Colors", description: "Change sparkle colors." },
		{ name: "LotsOfSparkles", title: "Lots of Sparkles", description: "Increase sparkle count." },
	],
	"line-shadow-text": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomShadowColor", title: "Custom Shadow Color" },
		{ name: "DarkBackground", title: "Dark Background" },
	],
	"text-generate-effect": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "WithoutBlur", title: "Without Blur", description: "Disable the blur effect." },
		{ name: "FastReveal", title: "Fast Reveal", description: "Quick word appearance." },
		{ name: "SlowDramatic", title: "Slow Dramatic", description: "Slow, dramatic reveal." },
		{ name: "DelayedStart", title: "Delayed Start", description: "Add initial delay." },
	],
	"box-reveal": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomColors", title: "Custom Colors", description: "Change the reveal box color." },
		{ name: "SlowAnimation", title: "Slow Animation", description: "Longer reveal duration." },
	],
	"blur-reveal": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomDuration", title: "Custom Duration", description: "Control reveal speed." },
		{ name: "HeavyBlur", title: "Heavy Blur", description: "Stronger initial blur." },
		{
			name: "StaggeredCards",
			title: "Staggered Cards",
			description: "Multiple items with stagger.",
		},
		{
			name: "HardSnap",
			title: "Hard Snap",
			description: 'mode="hard": no blur or easing, opacity snaps in stepped.',
		},
	],
	focus: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomBorderColor", title: "Custom Border Color" },
		{ name: "ManualMode", title: "Manual Mode", description: "Hover to focus each word." },
		{ name: "HighBlur", title: "High Blur", description: "Strong blur effect." },
	],
	"container-text-flip": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomWords", title: "Custom Words" },
		{ name: "FastInterval", title: "Fast Interval", description: "Shorter flip interval." },
	],
	"border-beam": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A comet riding a nested-frame card.",
		},
		{
			name: "CustomColors",
			title: "Custom Colors",
			description: "Two calm colours per comet: head and tail.",
		},
		{
			name: "AnimationSpeed",
			title: "Animation Speed",
			description: "Time for one lap of the border.",
		},
		{
			name: "SizeAndWidth",
			title: "Size & Width",
			description: "The pool of light around the head, and the hairline's thickness.",
		},
		{
			name: "TailAndGlow",
			title: "Tail & Glow",
			description: "A short or long tail, with or without the bloom.",
		},
		{
			name: "MultipleBeams",
			title: "Multiple Beams",
			description: "Two comets half a lap apart, one reversed, passing each other.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"glow-border": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "Presets",
			title: "Presets",
			description: "Iridescent chrome, cool steel or warm gold.",
		},
		{
			name: "Strength",
			title: "Strength",
			description: "How bright the glint and its glow are.",
		},
		{
			name: "CustomColors",
			title: "Custom Colors",
			description: "One colour tints the metal's reflections.",
		},
		{ name: "MultiColorGradient", title: "Multi-Color Gradient" },
		{ name: "BorderWidth", title: "Border Width", description: "Adjust the ring's thickness." },
		{ name: "CardExample", title: "Card Example" },
	],
	"neon-border": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "AnimationTypes",
			title: "Animation Types",
			description: "Different animation styles.",
		},
		{ name: "CustomColors", title: "Custom Colors" },
		{ name: "SpeedVariations", title: "Speed Variations" },
		{ name: "Playground", title: "Interactive Playground" },
	],
	"pulse-beam": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "WorkingState",
			title: "Working State",
			description: "Toggle `active` to fade the glow in and out around a task list.",
		},
		{
			name: "OutsideVariant",
			title: "Outside Variant",
			description: "Ring plus a blurred halo behind the card.",
		},
		{ name: "Palettes", title: "Palettes", description: "Colorful, mono, ocean and sunset." },
		{ name: "PillButton", title: "Pill Button", description: "Outside halo on a small control." },
		{ name: "Playground", title: "Interactive Playground" },
	],
	"glowing-effect": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "WhiteVariant", title: "White Variant" },
		{ name: "WithBlur", title: "With Blur", description: "Add blur to the glow." },
	],
	meteors: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomCount", title: "Custom Count", description: "Control number of meteors." },
		{ name: "CardExample", title: "Card Example" },
		{
			name: "Options",
			title: "Options",
			description: "Colour, direction, speed and seed.",
		},
	],
	ripple: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "StyledCircles", title: "Styled Circles" },
		{ name: "Playground", title: "Interactive Playground" },
	],
	confetti: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomOptions", title: "Custom Options", description: "Customize confetti behavior." },
	],
	"flickering-grid": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomColors", title: "Custom Colors" },
		{ name: "GridSizeVariations", title: "Grid Size Variations" },
		{ name: "Playground", title: "Interactive Playground" },
	],
	sparkles: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomColors", title: "Custom Colors" },
		{ name: "DenseAndFast", title: "Dense & Fast", description: "More particles, faster speed." },
	],
	"bg-falling-stars": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomColor", title: "Custom Color" },
		{ name: "StarCount", title: "Star Count", description: "Control number of stars." },
	],
	"bg-sea": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "Presets",
			title: "Presets",
			description: "The dusk, moon and noon palettes side by side.",
		},
		{
			name: "Hero",
			title: "Hero",
			description: "The sea behind a headline, with a slow, glassy swell.",
		},
	],
	"bg-stars": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomColor", title: "Custom Color" },
		{ name: "AnimationSpeed", title: "Animation Speed" },
	],
	"datamosh-transition": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "Variants",
			title: "Variants",
			description: "Every cover shape, column sweep and palette preset.",
		},
		{
			name: "Sunset",
			title: "Sunset",
			description:
				"A vector trace of a sunset photo that sets into dusk. With the picture source on, the tiles decode the scene being left.",
		},
	],
	"pixel-scene": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "Scenes",
			title: "Scenes",
			description: "Alpine, meadow, sea and mountains, by day and by night.",
		},
		{
			name: "HoursOfLowLight",
			title: "Hours of low light",
			description:
				"The scene owns its surface and ink, so a click carries the whole card on the wave. Opens on the sea at night; switch the HDR look to compare.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"mosaic-glow": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "Colors",
			title: "Colors",
			description: "Any hex or rgb() colour for the halo and the surface.",
		},
		{ name: "DenseGrid", title: "Dense Grid", description: "Smaller tiles for a finer mosaic." },
		{
			name: "TrailAndIdle",
			title: "Trail and Idle",
			description: "A short, cursor-only trail versus a long comet that keeps drifting.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"matrix-rain": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "ComposedHero",
			title: "Composed Hero",
			description: "Hero section with matrix rain background.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"terminal-text": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "NoCursor", title: "No Cursor" },
		{ name: "WithGlitch", title: "With Glitch", description: "Enable glitch effect." },
	],
	"card-spotlight": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomColors", title: "Custom Colors" },
	],
	"glare-card": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "MultipleCards", title: "Multiple Cards" },
	],
	"card-3d": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "HighDepth", title: "High Depth", description: "Increase 3D depth effect." },
	],
	"flip-card": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "XAxisRotation", title: "X-Axis Rotation", description: "Flip vertically." },
		{
			name: "ClickToFlip",
			title: "Click to Flip",
			description:
				"A toggle: click, tap, Enter or Space. The link on the back stays clickable, and bind:flipped drives it from outside.",
		},
		{ name: "MultipleCards", title: "Multiple Cards" },
	],
	book: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "ColorVariants", title: "Color Variants" },
		{ name: "Sizes", title: "Sizes", description: "Different book sizes." },
	],
	"text-reveal-card": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "FewerStars", title: "Fewer Stars" },
	],
	"direction-aware-hover": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "MultipleCards", title: "Multiple Cards" },
	],
	marquee: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"Two rows of review cards moving in opposite directions inside a nested frame; hover a row to brake it.",
		},
		{
			name: "Vertical",
			title: "Vertical",
			description: "Two vertical columns with wider edge fades.",
		},
		{
			name: "PauseOnHover",
			title: "Eased Stop",
			description:
				"Hover a strip: the conveyor decelerates to a stop and re-accelerates on leave. Also shows the speed prop.",
		},
	],
	dock: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A lit glass shelf of app tiles resting on a quiet floor.",
		},
		{
			name: "Direction",
			title: "Direction",
			description: "Align icons to the top, middle or bottom of a taller shelf.",
		},
		{
			name: "Vertical",
			title: "Vertical",
			description:
				"A side rail: the dock stands on its edge and the indicator dot moves beside the icons.",
		},
	],
	timeline: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"A four-release changelog in nested-frame cards; the head rests on the first entry until you scroll.",
		},
		{
			name: "CustomAccent",
			title: "Custom Accent",
			description: "A roadmap with a teal accent passed through the accent prop.",
		},
	],
	"logo-cloud": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "IconGrid", title: "Icon Grid" },
		{ name: "StaticGrid", title: "Static Grid" },
		{
			name: "Wordmarks",
			title: "Wordmarks",
			description: "Static typographic row instead of image logos — no logo assets needed.",
		},
	],
	"container-scroll": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A mock dashboard revealed through the aperture as you scroll.",
		},
	],
	"bento-grid": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"Five framed tiles holding mock dashboard content: a latency chart, a deploy queue, uptime bars, a command palette and region pings.",
		},
		{
			name: "CardVariant",
			title: "Card Variant",
			description: "Props-based BentoGridCard with icons, soft colour washes and a custom accent.",
		},
	],
	"animated-beam": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "Three fibres converge on a hub that feeds a fourth; packets arrive and bloom.",
		},
		{
			name: "Dispersion",
			title: "Dispersion",
			description:
				"Three packets in flight with a long cool tail and strong glow, and a short warm tail run in reverse.",
		},
	],
	"animated-testimonials": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "WithAutoplay", title: "With Autoplay", description: "Auto-advances every 3 seconds." },
	],
	"animated-tooltip": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "Presence stack on a nested-frame surface with the default iridescent ring.",
		},
		{
			name: "TeamMembers",
			title: "Team Members",
			description:
				"Custom accent and size: large avatars with a warm ring, small ones with a green ring.",
		},
	],
	"apple-card-carousel": [{ name: "BasicUsage", title: "Basic Usage" }],
	compare: [
		{ name: "BasicUsage", title: "Basic Usage", description: "Hover mode comparison." },
		{ name: "DragMode", title: "Drag Mode", description: "Click and drag to control." },
		{ name: "Autoplay", title: "Autoplay", description: "Automatic animation." },
		{
			name: "CustomContent",
			title: "Custom Content",
			description: "Use snippets instead of images.",
		},
		{
			name: "BeamColors",
			title: "Beam Colors",
			description: "Tint the seam with your own colours.",
		},
	],
	"fluid-cursor": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomColors", title: "Custom Colors", description: "Fixed teal fluid color." },
		{
			name: "HdrDemo",
			title: "HDR Mode",
			description:
				"WebGPU engine with extended tone mapping — glows brighter than white on HDR displays. Requires a WebGPU browser (Chrome/Edge 129+, Safari 26+) plus an HDR screen for the full glow; otherwise falls back to wide-gamut WebGL (Chrome 104+, Safari 16.4+, Firefox 132+), then to standard rendering.",
		},
		{
			name: "BitmapDither",
			title: "Bitmap Dithering",
			description:
				"Retro ordered-dither rendering — the fluid is snapped to a chunky pixel grid and each color channel is quantized with a 4x4 Bayer threshold, so dot density encodes brightness. Forces the WebGL renderer (hdr is ignored).",
		},
	],
	"fireworks-hdr": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"Ambient shells run on their own; tap the sky or use the handle to launch one. Brightest on an HDR display in a WebGPU browser, and safe (soft-knee SDR) everywhere else.",
		},
		{
			name: "CustomShapes",
			title: "Pattern shells",
			description:
				"Shells that break into a figure: the built-in heart and star, or any closed outline you pass as points. The burst is cut from the figure, so it draws itself in the sky and then droops.",
		},
	],
	"smooth-cursor": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				'A "You" cursor limited to a nested-frame canvas. Rest a moment and the name pill dims.',
		},
		{
			name: "Multiplayer",
			title: "Multiplayer Canvas",
			description:
				"Your live blue cursor joins two static teammates on a shared canvas, each with a name pill in their own colour.",
		},
	],
	"liquid-glass": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "Navbar",
			title: "Landing Page Navbar",
			description: "Landing page with a liquid glass pill navigation.",
		},
	],
	"frosted-glass": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "Navbar",
			title: "Landing Page Navbar",
			description: "Landing page with a glass pill navigation.",
		},
	],
	"tracing-beam": [{ name: "BasicUsage", title: "Basic Usage" }],
	"image-trail-cursor": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "Variants",
			title: "Animation Variants",
			description:
				"18 trail animation styles: fades and drifts, a pixelated snap, scale/fall/gravity/flame, and five fragment reveals.",
		},
	],
	"interactive-grid-pattern": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "Colored", title: "Colored Variant", description: "Custom hover color." },
		{
			name: "StaticGraphPaper",
			title: "Static Graph Paper",
			description: "Non-interactive grid with no per-rect listeners, for hard-edge art directions.",
		},
	],
	"line-hover-link": [
		{ name: "AllVariants", title: "All Variants", description: "12 animated underline effects." },
		{ name: "Navigation", title: "Navigation Example" },
	],
	"displacement-text": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "CustomColor", title: "Custom Color" },
		{
			name: "ThemeAware",
			title: "Theme Aware",
			description: "Auto-switches between light and dark.",
		},
	],
	"noise-reveal": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "Toggle the reveal manually with the revealed prop.",
		},
	],
	snowfall: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "Snow falling over a dark evening gradient, with text above it.",
		},
		{
			name: "LightBackground",
			title: "Light Background",
			description: "A dark flake colour paints the snow over a white page so it stays visible.",
		},
		{
			name: "Weather",
			title: "Weather",
			description: "A calm night and a blizzard, set with density, speed, wind and size.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"string-lights": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "Warm white bulbs on a sagging wire, a slow wave of light.",
		},
		{
			name: "Festive",
			title: "Festive",
			description: "Five colours in turn across two drapes, each bulb flickering on its own.",
		},
		{
			name: "Patterns",
			title: "Patterns",
			description:
				"The five light patterns side by side: wave, alternate, breathe, twinkle and steady.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-glass": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"A smoked-glass card over a rich page: it reads the glows, rings and type behind it live. Hover it and press anywhere to light the glass.",
		},
		{
			name: "OverPage",
			title: "Over the Page",
			description:
				"A sticky glass bar over a scrolling feed, following the page live as it moves underneath.",
		},
		{
			name: "OverImage",
			title: "Over an Image",
			description: "The glass reads the photo that sits behind it and bends it at the rim.",
		},
		{
			name: "Glow",
			title: "Glow Hues",
			description: "The six house hues as press light.",
		},
		{
			name: "Tone",
			title: "Tone",
			description:
				"Night and day glass on one page: on the default tone, auto, each card reads what is behind it and takes the tone that fits.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-accordion": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"Closed items sit joined as one glass slab; the open one parts from it with a gap, reaches a little past its height and settles.",
		},
		{
			name: "Multiple",
			title: "Several Open",
			description:
				'type="multiple": any number of tiles stand apart; the closed runs between them stay joined.',
		},
		{
			name: "OverImage",
			title: "Over an Image",
			description: "The tiles read the photo behind them and bend it at the rim.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-toast": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"A toast springs in from the edge and one pass of light runs back through the stack. Hover to open the stack; swipe one away.",
		},
		{
			name: "Promise",
			title: "Promise",
			description:
				"A loading toast that turns into a success or an error when the promise settles.",
		},
		{
			name: "WithAction",
			title: "With an Action",
			description: "An undo button in the toast; Escape or the close button dismisses it.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-tabs": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"A glass lens slides to the option you pick and settles with a slight overshoot.",
		},
		{
			name: "WithPanels",
			title: "With Panels",
			description:
				"SmokedTabs only selects: pass id and controls in the options to tie each tab to its panel.",
		},
		{
			name: "OverImage",
			title: "Over an Image",
			description: "The track reads the photo behind it; the lens magnifies what it sits on.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"slide-to-confirm": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"Drag the glass thumb to the end, or press it twice: once to arm, again to confirm.",
		},
		{
			name: "InForm",
			title: "In a Form",
			description: "Submits its form once confirmed; the hidden input exists only after that.",
		},
		{
			name: "RightToLeft",
			title: "Right to Left",
			description: "In a right-to-left page the thumb starts on the right and slides left.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-switch": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"A native switch under smoked glass: the knob swells into a lens as it crosses, then settles, and the track lights from inside while on.",
		},
		{ name: "Sizes", title: "Sizes", description: "Small, medium and large." },
		{
			name: "Settings",
			title: "Settings List",
			description:
				"One hue per setting on a dark panel; the locked row is disabled and still submits nothing.",
		},
		{
			name: "RightToLeft",
			title: "Right to Left",
			description: "In a right-to-left page the knob starts on the right.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-checkbox": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"A native checkbox under a glass cap: the cap swells while pressed, lights once checked, and the tick draws under it.",
		},
		{
			name: "Indeterminate",
			title: "Indeterminate",
			description: "A parent box shows a dash while only some of its children are checked.",
		},
		{
			name: "InForm",
			title: "In a Form",
			description: "A native form field; invalid draws a destructive ring outside the cap.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"molten-button": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"A calm glossy capsule; hover or focus it and ribbons of the same liquid erupt and orbit, then melt back.",
		},
		{ name: "Hues", title: "Hues", description: "The thin-film colour follows the hue prop." },
		{ name: "Sizes", title: "Sizes", description: "Three heights: 36, 44 and 56 px." },
		{
			name: "States",
			title: "States",
			description: "Loading, disabled, a link, calm ribbons and a reflection.",
		},
	],
	"molten-switch": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "Toggling drags the thumb through the liquid, which sheds a droplet.",
		},
		{
			name: "ThemeSwitch",
			title: "Theme Switch",
			description: "A light and dark switch with icons on the thumb, driving the page it sits on.",
		},
		{
			name: "Sizes",
			title: "Sizes",
			description: "Three track sizes, each with its own hue once on.",
		},
	],
	"molten-slider": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "Drag the thumb and the bar bulges around it and ripples.",
		},
		{
			name: "HuePicker",
			title: "Hue Picker",
			description: "Hue mode paints the bar with the hue wheel and reports the angle.",
		},
		{
			name: "Tinted",
			title: "Tinted",
			description: "A hue per slider, a step grid and a faint reflection.",
		},
	],
	"smoked-slider": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"A native range under smoked glass: hold the thumb and it opens into a lens that bends the lit fill under it.",
		},
		{
			name: "WithValue",
			title: "With Value",
			description: "The value follows the thumb; fractional steps work as on the native control.",
		},
		{
			name: "InForm",
			title: "In a Form",
			description: "The range input is the form field, labelled by a visible label.",
		},
		{
			name: "RightToLeft",
			title: "Right to Left",
			description: "In a right-to-left page the range runs from the right.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-input": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"A frosted glass field over the page. Focus brightens its rim; once it holds text, a clear droplet buds from its end.",
		},
		{
			name: "InForm",
			title: "In a Form",
			description:
				"A refused value shakes the field once and draws a rose line inside the rim; aria-invalid carries the state.",
		},
		{
			name: "States",
			title: "States",
			description: "Empty, filled, invalid, read only and disabled.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-select": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"The list swells out of the button on a neck that stretches, snaps, and leaves the list as its own piece of glass.",
		},
		{
			name: "InForm",
			title: "In a Form",
			description:
				"A hidden native select carries the value: name, required validation and form reset work as with a native control.",
		},
		{
			name: "Placement",
			title: "Side and Alignment",
			description:
				'A list wider than its button follows align; side="top" opens upward, and either side flips when there is no room.',
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-dialog": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"A frosted pane rises over the dimmed page with a slight overshoot; its rim catches a soft light as it lands.",
		},
		{
			name: "AlertMode",
			title: "Alert",
			description:
				'alert gives role="alertdialog": an outside press never closes it, Escape does, and focus starts on the action that does no harm.',
		},
		{
			name: "WithForm",
			title: "With a Form",
			description:
				"initialFocus puts the caret in the field; dismissible={false} keeps a half-typed form open on Escape and outside presses.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-search": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"Type and the results pour out of the field as one piece of glass; the active row is a lens.",
		},
		{
			name: "RemoteResults",
			title: "Remote Results",
			description:
				"Results fetched as you type: debounced, a quiet pulse while loading, and filter={() => true}.",
		},
		{
			name: "InForm",
			title: "In a Form",
			description: "Enter on a row picks it; Enter otherwise submits the query with the form.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-popover": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"The panel grows out of its trigger through a glass neck that thickens, and draws back into it on close.",
		},
		{
			name: "Sides",
			title: "Sides",
			description: "Top, right, bottom or left: the neck always joins the panel to the trigger.",
		},
		{
			name: "WithForm",
			title: "With a Form",
			description:
				"An interactive panel: focus moves into it on open, Escape or Save closes it and focus returns to the trigger.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-menu": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"The menu grows out of its trigger; a submenu pours from its row; the active item is a lens holding a soft light.",
		},
		{
			name: "Options",
			title: "Checkbox and Radio Items",
			description:
				"Toggles and a single choice in labelled groups; the menu stays open while you set them.",
		},
		{
			name: "Sides",
			title: "Sides",
			description: "A menu grows from its trigger on any side.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-button": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"A smoked-glass button: it swells and leans toward the pointer, and a press lights it from where you pressed.",
		},
		{ name: "Sizes", title: "Sizes", description: "Small, medium and large." },
		{
			name: "States",
			title: "Loading, Link and Disabled",
			description: "A busy button that refuses clicks, an anchor with href, and a disabled button.",
		},
		{
			name: "OverImage",
			title: "Over a Photo",
			description:
				"The button reads the photo behind it and bends it at the rim; the smoke keeps the label readable.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-badge": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"A smoked-glass pill; a band of light drifts slowly through the glass behind the label.",
		},
		{ name: "Hues", title: "Hues", description: "The six house hues." },
		{
			name: "InContext",
			title: "In a List",
			description: "Small badges beside the rows they qualify.",
		},
		{
			name: "Still",
			title: "Still and Speed",
			description: "A still band (flow off), a slower drift and a brisker one.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-action-button": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"The arrow leaves the glass as a droplet while the action runs, then melts back when it is done.",
		},
		{
			name: "Outcomes",
			title: "Success and Failure",
			description: "A resolved action shows its success label; a rejected one shows the error.",
		},
		{
			name: "CustomIcon",
			title: "Custom Icon and Sizes",
			description: "Any icon can be the droplet; large and small sizes.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-date-reel": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"Flick a wheel: it glides, slows and seats on a value under the glass lens. Drag past an end and it stretches back.",
		},
		{
			name: "DateAndTime",
			title: "Date and Time",
			description:
				"Both sets of wheels, a 12-hour clock with an AM/PM wheel, and minutes in steps of five.",
		},
		{
			name: "BookingWindow",
			title: "Booking Window",
			description:
				"min and max keep the wheels inside a range; rows outside it fade, and a wheel let go there springs back.",
		},
		{
			name: "InForm",
			title: "In a Form",
			description:
				"A named, required reel submits YYYY-MM-DD like a native date input; reset brings back the first value.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-sweep": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"Turn the page: the band covers the screen, the page changes underneath, the band leaves.",
		},
		{
			name: "Directions",
			title: "Directions and Colours",
			description: "Left, right, up or down, with up to four sheets of light ahead of the glass.",
		},
		{
			name: "SlowSwap",
			title: "Waiting for the Page",
			description:
				"onCovered returns a promise (a slow fetch here); the glass holds until it settles.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"smoked-group": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"Three buttons on one piece of glass; a press lights the pressed button and the light runs across the others.",
		},
		{
			name: "Toolbar",
			title: "Toolbar",
			description:
				"One tab stop, arrow keys between the enabled items; the disabled one is skipped.",
		},
		{ name: "Vertical", title: "Vertical", description: "The same glass body, stacked." },
		{ name: "Playground", title: "Interactive Playground" },
	],
	"frost-glass": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"A photo card iced over at the edges; move the pointer across it to melt a trail.",
		},
		{
			name: "PricingCard",
			title: "Pricing Card",
			description: "A seasonal preset on a pricing card: less reach, brighter glints, a bluer ice.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	ornament: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A glass bauble on its thread; hover to nudge it, drag to swing it.",
		},
		{
			name: "Finishes",
			title: "Finishes",
			description:
				"Gloss, matte and glitter finishes with stripe and dot bands, on threads of different lengths.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"gift-reveal": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "Click the box: the ribbon unties, the lid lifts and a card rises out.",
		},
		{
			name: "Controlled",
			title: "Controlled",
			description: 'Open and close the box from a button with trigger="manual" and bind:open.',
		},
		{
			name: "Surprise",
			title: "Surprise",
			description: "A festive palette that opens once, leaving the coupon out.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"line-reveal": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "Resize the container — lines re-wrap without replaying the animation.",
		},
		{
			name: "CustomTiming",
			title: "Custom Stagger & Duration",
			description: "Slow down the per-line stagger and transition.",
		},
	],
	"editorial-engine": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "Drag the orbs, click to pause them, resize the window.",
		},
	],
	"liquid-text": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "Move the cursor across the text — it smears, then relaxes back.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"pixel-loader": [{ name: "BasicUsage", title: "Basic Usage" }],
	"typing-indicator": [{ name: "BasicUsage", title: "Basic Usage" }],
	"thinking-indicator": [{ name: "BasicUsage", title: "Basic Usage" }],
	"streaming-text": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "Markdown", title: "Markdown Streaming" },
	],
	"reasoning-panel": [{ name: "BasicUsage", title: "Basic Usage" }],
	"chat-message": [{ name: "BasicUsage", title: "Basic Usage" }],
	"prompt-suggestions": [{ name: "BasicUsage", title: "Basic Usage" }],
	"chat-error": [{ name: "BasicUsage", title: "Basic Usage" }],
	"tool-call": [{ name: "BasicUsage", title: "Basic Usage" }],
	"tool-timeline": [{ name: "BasicUsage", title: "Basic Usage" }],
	"terminal-block": [{ name: "BasicUsage", title: "Basic Usage" }],
	"code-diff": [{ name: "BasicUsage", title: "Basic Usage" }],
	sources: [{ name: "BasicUsage", title: "Basic Usage" }],
	"inline-citation": [{ name: "BasicUsage", title: "Basic Usage" }],
	"web-search": [{ name: "BasicUsage", title: "Basic Usage" }],
	"image-generation": [{ name: "BasicUsage", title: "Basic Usage" }],
	"agent-plan": [{ name: "BasicUsage", title: "Basic Usage" }],
	"subagent-list": [{ name: "BasicUsage", title: "Basic Usage" }],
	"sun-switch": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "Contained",
			title: "Contained",
			description:
				'The wave stays inside one card with `mode="contained"`; the page theme is untouched.',
		},
		{
			name: "CustomTrigger",
			title: "Custom Trigger",
			description:
				"Any button can start the wave with `pixelWave()`, from the pointer, with its own palette.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"approval-card": [{ name: "BasicUsage", title: "Basic Usage" }],
	"recommendation-card": [{ name: "BasicUsage", title: "Basic Usage" }],
	"artifact-card": [{ name: "BasicUsage", title: "Basic Usage" }],
	"ai-data-table": [{ name: "BasicUsage", title: "Basic Usage" }],
	composer: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "FullComposer", title: "Full Composer" },
	],
	"voice-input": [{ name: "BasicUsage", title: "Basic Usage" }],
	"context-ring": [{ name: "BasicUsage", title: "Basic Usage" }],
	"scroll-anchor": [{ name: "BasicUsage", title: "Basic Usage" }],
	"thread-list": [{ name: "BasicUsage", title: "Basic Usage" }],
	"chat-panel": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "FullConversation", title: "Full Conversation" },
	],

	button: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "Variants", title: "Variants", description: "All six visual treatments." },
		{ name: "Sizes", title: "Sizes", description: "Small, medium, and large." },
		{
			name: "LoadingState",
			title: "Loading State",
			description: "Spinner in place of the icon, activation blocked, no dimming.",
		},
		{ name: "WithIcons", title: "With Icons", description: "iconStart and iconEnd snippets." },
		{
			name: "AsLink",
			title: "As Link",
			description: "href renders an anchor instead of a button.",
		},
		{
			name: "DisabledState",
			title: "Disabled State",
			description: "Disabled on the button vs. the anchor — two different mechanisms.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"icon-button": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "Variants", title: "Variants" },
		{ name: "Sizes", title: "Sizes" },
		{ name: "Shapes", title: "Shapes" },
	],
	"button-group": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "SegmentedControl",
			title: "Segmented Control",
			description:
				"A Day / Week / Month picker; the active item is the demo's own state, not ButtonGroup's.",
		},
		{
			name: "SplitButton",
			title: "Split Button",
			description: "A wide primary action and a narrow trailing trigger, joined by the same seam.",
		},
		{
			name: "Vertical",
			title: "Vertical",
			description:
				'orientation="vertical" stacks the items and rotates the divider onto the same axis.',
		},
	],
	link: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "Variants", title: "Variants", description: "Default vs. muted color treatment." },
		{
			name: "ExternalLink",
			title: "External Link",
			description: "Off-site link with the arrow glyph, new tab, and safe rel.",
		},
		{
			name: "UnderlineModes",
			title: "Underline Modes",
			description: "hover, always, and none underline behavior.",
		},
	],
	toggle: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A single icon-only toggle with a bound pressed state.",
		},
		{ name: "Sizes", title: "Sizes", description: "The three available sizes, sm/md/lg." },
		{ name: "Variants", title: "Variants", description: "Ghost vs. outline, resting and pressed." },
		{
			name: "TextFormatting",
			title: "Text Formatting",
			description: "A bold/italic/underline row with a live preview.",
		},
	],
	"toggle-group": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "SingleSelection",
			title: "Single Selection",
			description: "Activating the active item again clears it.",
		},
		{
			name: "MultipleSelection",
			title: "Multiple Selection",
			description: 'Independent on/off marks with type="multiple".',
		},
		{
			name: "Vertical",
			title: "Vertical",
			description: "A vertical rail — both arrow-key pairs still work.",
		},
		{
			name: "DisabledItems",
			title: "Disabled Items",
			description: "One item unavailable; the keyboard model skips it.",
		},
	],
	"follow-button": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A bindable toggle that commits at once when nothing needs to be awaited.",
		},
		{
			name: "AsyncServer",
			title: "Async Server",
			description:
				"A fake 800 ms server and a switch that makes the next request fail: watch the optimistic flip, the rollback, and the retry.",
		},
	],
	"copy-button": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "An outline button that copies a value on click.",
		},
		{
			name: "IconOnly",
			title: "Icon Only",
			description: "Drops the visible label into aria-label for a toolbar.",
		},
		{
			name: "CustomLabels",
			title: "Custom Labels",
			description: "Overrides the idle and copied label text.",
		},
		{
			name: "Variants",
			title: "Variants",
			description: "Four Button variants used as the idle skin.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],

	label: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "Required",
			title: "Required",
			description: "The asterisk is decoration — the accessible cue is the control's own required.",
		},
		{
			name: "WithFormField",
			title: "With FormField",
			description: "for and required resolve from context — nothing to wire by hand.",
		},
	],
	"form-field": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A labelled field with help text underneath.",
		},
		{
			name: "WithError",
			title: "With Error",
			description: "error replaces the help text and marks the field invalid.",
		},
		{
			name: "Validated",
			title: "Validated",
			description: "valid's decorative checkmark, plus a control drawing its own success look.",
		},
		{
			name: "Disabled",
			title: "Disabled",
			description: "disabled reaches the control through context.",
		},
	],
	input: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A single email field with a bound value.",
		},
		{
			name: "States",
			title: "States",
			description: "Resting, focus, error and disabled, side by side.",
		},
		{
			name: "Types",
			title: "Types",
			description: "Every native input type the component accepts.",
		},
		{
			name: "WithFormField",
			title: "With FormField",
			description: "Wrapped in FormField and Label — no id or invalid prop needed on Input itself.",
		},
	],
	textarea: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A single multi-line message field with a bound value.",
		},
		{
			name: "WithCounter",
			title: "With Counter",
			description: 'maxlength plus the live "n / max" counter.',
		},
		{
			name: "AutoResize",
			title: "Auto Resize",
			description: "Grows with content instead of scrolling.",
		},
	],
	checkbox: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A single checkbox with a bound checked state.",
		},
		{
			name: "States",
			title: "States",
			description: "Unchecked, checked, indeterminate and disabled, side by side.",
		},
		{
			name: "Indeterminate",
			title: "Indeterminate",
			description: "A parent checkbox reflecting a mixed selection of children.",
		},
		{
			name: "WithFormField",
			title: "With FormField",
			description: "Wrapped in FormField — no id or invalid prop needed on Checkbox itself.",
		},
	],
	"radio-group": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "Three options, one selected by default.",
		},
		{
			name: "Horizontal",
			title: "Horizontal",
			description: "The list laid out along a row instead of a column.",
		},
		{
			name: "DisabledItems",
			title: "Disabled Items",
			description: "One option unavailable — skipped by the keyboard and never selectable.",
		},
		{
			name: "WithFormField",
			title: "With FormField",
			description: "Wrapped in FormField — required and the error message driven by context.",
		},
	],
	switch: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A single switch with a bound checked state and no visible label text.",
		},
		{
			name: "Sizes",
			title: "Sizes",
			description: "The three available sizes, sm/md/lg.",
		},
		{
			name: "WithLabel",
			title: "With Label",
			description: "Visible label text rendered beside the track via children.",
		},
	],
	slider: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "WithBounds", title: "With Bounds", description: "Shows the min/max end labels." },
		{ name: "Steps", title: "Steps", description: "A stepped 0–5 rating scale." },
	],
	"number-input": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "WithLimits",
			title: "With Limits",
			description: "Bounded 1–8 with the buttons disabling at the edges.",
		},
		{
			name: "FractionalSteps",
			title: "Fractional Steps",
			description: "0.1 steps over a 0–1 range, without float drift.",
		},
	],

	dialog: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A trigger, title, description, body and footer.",
		},
		{
			name: "ControlledOpen",
			title: "Controlled Open",
			description: "Non-bound open plus onOpenChange, no trigger snippet.",
		},
		{
			name: "NotDismissible",
			title: "Not Dismissible",
			description: "dismissible={false} — Escape and outside click both disabled.",
		},
		{
			name: "CustomInitialFocus",
			title: "Custom Initial Focus",
			description: "Sends focus to a specific field instead of the default close button.",
		},
		{
			name: "WithPopover",
			title: "With Popover",
			description: "A popover opened inside the dialog — Escape closes one layer at a time.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	"alert-dialog": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A destructive delete confirmation with a trigger.",
		},
		{
			name: "ControlledOpen",
			title: "Controlled Open",
			description: "Non-bound open plus onOpenChange, triggered from a list row.",
		},
		{
			name: "CustomLabels",
			title: "Custom Labels",
			description: "A non-delete use case — signing out of every device.",
		},
	],
	sheet: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{ name: "Sides", title: "Sides", description: "Slide in from any edge of the viewport." },
		{ name: "WithFooter", title: "With Footer", description: "Pin actions below the body." },
	],
	drawer: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "WithForm",
			title: "With Form",
			description: "House form fields with a pinned footer.",
		},
		{ name: "NoSwipe", title: "No Swipe", description: "Disable the drag-to-close gesture." },
	],
	popover: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A Dimensions panel with two labelled fields, matching the mockup.",
		},
		{
			name: "Sides",
			title: "Sides",
			description: "The panel placed on each of the four sides.",
		},
		{
			name: "WithForm",
			title: "With Form",
			description:
				"An interactive form inside the panel, closing itself on submit — bind:open plus focus-trapped input and button.",
		},
	],
	tooltip: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A heart IconButton with a tooltip, matching the mockup.",
		},
		{
			name: "Sides",
			title: "Sides",
			description: "The tooltip placed on each of the four sides.",
		},
		{
			name: "Delays",
			title: "Delays",
			description: "openDelay and closeDelay tuned away from their defaults.",
		},
	],
	"hover-card": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A profile preview that opens on hover or focus.",
		},
		{
			name: "WithStats",
			title: "With Stats",
			description: "A richer card with a stats row, anchored above the trigger.",
		},
	],
	toast: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "Call toast() from a click handler; <Toaster /> renders the result.",
		},
		{
			name: "Variants",
			title: "Variants",
			description: "Success, error, info and loading, side by side.",
		},
		{
			name: "WithAction",
			title: "With Action",
			description: "An error toast carrying a Retry action.",
		},
		{
			name: "Persistent",
			title: "Persistent",
			description: "duration: Infinity — dismissed only by the user, never automatically.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],

	select: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "Three frameworks, one selected by default.",
		},
		{
			name: "WithFormField",
			title: "With FormField",
			description: "Wrapped in FormField — required and the error message driven by context.",
		},
		{
			name: "DisabledOptions",
			title: "Disabled Options",
			description: "One option unavailable — skipped by keyboard, typeahead and pointer selection.",
		},
		{
			name: "Placement",
			title: "Placement",
			description: "The panel anchored on all four sides of the trigger.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	combobox: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "Four frameworks, filtered by typing.",
		},
		{
			name: "CustomFilter",
			title: "Custom Filter",
			description:
				"Matches by value prefix instead of the label — shows the highlight degrading gracefully when the match isn't a literal label substring.",
		},
		{
			name: "WithFormField",
			title: "With FormField",
			description: "Wrapped in FormField — required and the error message driven by context.",
		},
	],
	autocomplete: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A city field with six candidate suggestions.",
		},
		{
			name: "MinLength",
			title: "Min Length",
			description: "Suggestions stay hidden until the third character.",
		},
		{
			name: "WithFormField",
			title: "With FormField",
			description: "Wrapped in FormField — required and the error message driven by context.",
		},
	],
	"search-input": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "Debounced",
			title: "Debounced",
			description: "onSearch fires 300ms after typing settles instead of on every keystroke.",
		},
		{ name: "WithFormField", title: "With FormField" },
	],
	"password-input": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "WithStrength",
			title: "With Strength Meter",
			description: "showStrength turns on the meter and label once there's a value.",
		},
		{
			name: "NewPassword",
			title: "New Password",
			description: 'autocomplete="new-password" plus showStrength, inside a FormField.',
		},
	],
	"file-upload": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "MultipleWithProgress",
			title: "Multiple, With Progress",
			description:
				"Driving status/progress from an onFilesChange callback with a simulated upload.",
		},
		{
			name: "Constraints",
			title: "Constraints",
			description: "accept, maxSize and maxFiles all enforced in JS on both the picker and a drop.",
		},
		{ name: "WithFormField", title: "With FormField" },
	],
	"date-picker": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "WithBounds",
			title: "With Bounds",
			description: "Restricted to a 30-day window starting today.",
		},
		{
			name: "DisabledDates",
			title: "Disabled Dates",
			description: "Weekends rejected via isDateDisabled.",
		},
		{
			name: "WithFormField",
			title: "With FormField",
			description: "Wrapped in FormField — required and the error message driven by context.",
		},
	],
	"time-picker": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "CustomStep",
			title: "Custom Step",
			description: "15-minute slots instead of the default 30.",
		},
		{
			name: "WithBounds",
			title: "With Bounds",
			description: "Restricted to business hours, 09:00 to 17:00.",
		},
	],

	navbar: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "WithActions",
			title: "With Actions",
			description: "Search and a sign-in button on the right.",
		},
		{
			name: "StickyBar",
			title: "Sticky Bar",
			description: "Pinned to the top of a scrolling container with a blurred background.",
		},
	],
	"story-thread": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"Scroll inside the box: the sections pan sideways and the thread draws itself from node to node.",
		},
		{
			name: "Branches",
			title: "Branches",
			description: "Segments that leave the same node fork, advance together and meet again.",
		},
		{
			name: "Vertical",
			title: "Vertical",
			description: "The same thread running down a plain stack, dashed.",
		},
	],
	"tick-nav": [
		{
			name: "BasicUsage",
			title: "Neon",
			description:
				"Glowing lines and a beam of light riding every pluck. On an HDR display the light runs brighter than white.",
		},
		{
			name: "WithPreview",
			title: "With Preview",
			description: "A card that follows the pointer while a row is hovered.",
		},
		{
			name: "Classic",
			title: "Classic",
			description: "The plain ruler: no glow, accent lines only.",
		},
	],
	sidebar: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "WithBadges",
			title: "With Badges",
			description: "A count folded into an item's accessible name, and a second grouped section.",
		},
		{
			name: "Collapsed",
			title: "Collapsed",
			description: "Icon-only rail — labels and badge meaning move to sr-only text, never removed.",
		},
		{
			name: "WithFooter",
			title: "With Footer",
			description: "An avatar and name row, above a separator, pinned to the bottom.",
		},
	],
	tabs: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "Three tabs, automatic activation, the underline variant.",
		},
		{
			name: "SegmentedVariant",
			title: "Segmented Variant",
			description: "The pill-rail visual style instead of the accent underline.",
		},
		{
			name: "ManualActivation",
			title: "Manual Activation",
			description: "Arrow keys only move focus; Enter/Space or a click selects.",
		},
		{
			name: "VerticalTabs",
			title: "Vertical Tabs",
			description: "Stacked in a column, with Up/Down driving the roving tabindex.",
		},
		{
			name: "DisabledTab",
			title: "Disabled Tab",
			description: "One trigger unavailable — skipped by the arrows and Home/End.",
		},
	],
	accordion: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "One item open at a time, and the open item can be closed again.",
		},
		{
			name: "Multiple",
			title: "Multiple",
			description: "Any number of items open at once, with one item disabled.",
		},
		{
			name: "Controlled",
			title: "Controlled",
			description: "The open item driven from outside through a bound value.",
		},
	],
	collapsible: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A trigger that reveals extra rows beneath a short list.",
		},
		{
			name: "Multiple",
			title: "Multiple",
			description: "Several independent panels, each with its own open state.",
		},
		{
			name: "Controlled",
			title: "Controlled",
			description: "Open state shared with a button outside the component.",
		},
	],
	breadcrumb: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A three-level trail; the last item is the current page.",
		},
		{
			name: "Truncated",
			title: "Truncated",
			description: "A five-level trail collapsed to first, ellipsis, and last two.",
		},
		{
			name: "CustomSeparator",
			title: "Custom Separator",
			description: "A '>' glyph in place of the default slash.",
		},
	],
	pagination: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "ManyPages",
			title: "Many Pages",
			description: "A 200-page run — the sequence stays a handful of numbers plus two ellipses.",
		},
		{
			name: "WithEdges",
			title: "With First/Last",
			description: "First/Last jump buttons alongside Previous/Next.",
		},
		{ name: "DisabledState", title: "Disabled State" },
	],
	stepper: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"A four-step wizard in a nested frame; Continue and Back run the light along the rails.",
		},
		{
			name: "VerticalStepper",
			title: "Vertical Stepper",
			description: "Stacked in a column; the rails fill top to bottom.",
		},
		{
			name: "ClickableSteps",
			title: "Clickable Steps",
			description:
				"Jump to any step; a jump across several steps lights the rails one after another.",
		},
		{
			name: "WithDescriptions",
			title: "With Descriptions",
			description: "Vertical, clickable, with a secondary line under each label.",
		},
	],
	"dropdown-menu": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "WithShortcuts",
			title: "With Shortcuts",
			description: "Display-only keyboard shortcuts rendered as trailing kbd tags.",
		},
		{
			name: "DestructiveItem",
			title: "Destructive Item",
			description: "A destructive action set apart with the destructive variant.",
		},
		{
			name: "WithSubmenu",
			title: "With Submenu",
			description: "A nested submenu that opens on hover, click or ArrowRight.",
		},
		{
			name: "DisabledItems",
			title: "Disabled Items",
			description: "Disabled rows are skipped by keyboard navigation and inert to click.",
		},
	],
	"context-menu": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "WithSubmenu",
			title: "With Submenu",
			description:
				"A nested submenu inside a context menu, using the same Sub primitives as DropdownMenu.",
		},
		{
			name: "DisabledItems",
			title: "Disabled Items",
			description: "Disabled rows are skipped by keyboard navigation and inert to click.",
		},
	],
	"command-menu": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "GroupedItems",
			title: "Grouped Items",
			description: "Items with no group render first, then each group under its own heading.",
		},
		{
			name: "EmptyState",
			title: "Empty State",
			description: "The message shown when nothing matches the query.",
		},
		{
			name: "CustomFilter",
			title: "Custom Filter",
			description: "Replacing the default filter entirely, e.g. with a prefix match.",
		},
		{
			name: "WithKeywords",
			title: "With Keywords",
			description: "Matching on keywords that never appear in the visible label.",
		},
	],
	"navigation-menu": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"Two triggers, each opening a two-column panel with a feature tile and link rows.",
		},
		{
			name: "SimpleLinks",
			title: "Simple Links",
			description: "A single trigger opening a plain, single-column stack of links.",
		},
		{
			name: "WithCurrentPage",
			title: "With Current Page",
			description: "A panel where one link is marked as the current page.",
		},
	],
	sound: [
		{
			name: "BasicUsage",
			title: "Sound Lab",
			description:
				"Every cue, its volume, and when to reach for it. Nothing plays until you switch sound on.",
		},
		{
			name: "ProgrammaticPlay",
			title: "Programmatic Play",
			description:
				"sound.play() from an async handler — a no-op while sound is off, so call sites never branch on it.",
		},
		{
			name: "SoundFeedbackAction",
			title: "The soundFeedback Action",
			description:
				"use:soundFeedback on any element, with cues swapped at runtime through the action's update path.",
		},
		{
			name: "WithButtons",
			title: "With Buttons",
			description:
				"Button and CopyButton playing their own press and copy cues through the opt-in prop.",
		},
		{
			name: "WithFormControls",
			title: "With Form Controls",
			description: "Checkbox, Switch and RadioGroup — toggle-on, toggle-off and select.",
		},
		{
			name: "WithMenus",
			title: "With Menus",
			description: "Select and DropdownMenu — open, close and select, one cue per interaction.",
		},
		{
			name: "WithSlider",
			title: "With Slider",
			description:
				"Slider and NumberInput — one tick per committed step, never one per pixel of a drag.",
		},
		{
			name: "WithOverlays",
			title: "With Overlays",
			description:
				"Dialog open/close and Toaster outcomes — success and error chime, info and loading stay silent.",
		},
		{
			name: "WithComposer",
			title: "With Composer",
			description:
				"One sound prop on the root: sending plays press, the model picker and command menu play their own cues.",
		},
		{
			name: "WithAgentCards",
			title: "With Agent Cards",
			description:
				"ApprovalCard and RecommendationCard — approve and deny share one select cue; dismiss closes.",
		},
	],

	// Micro-interactions
	reveal: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "Stagger",
			title: "Stagger",
			description: "Cascading reveal timed from the center outward.",
		},
		{
			name: "ManualTrigger",
			title: "Manual Trigger",
			description: "Drive the reveal from any external boolean, not the viewport.",
		},
	],
	presence: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "Presets",
			title: "Presets",
			description: "Switch between the entrance/exit looks.",
		},
	],
	"magnetic-field": [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"A product card whose pieces lean and drift toward a magnet. Drag the puck close, or bring a mouse near the card.",
		},
		{
			name: "PointerField",
			title: "Pointer Field",
			description:
				"A cloud of tags that follows the pointer, and a status line that shows when the field is awake.",
		},
		{
			name: "Repel",
			title: "Repel",
			description:
				"`polarity={-1}` with a sticky puck: drag it through the grid and the tiles part around it. Works on touch.",
		},
		{ name: "Playground", title: "Interactive Playground" },
	],
	magnetic: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "A single outlined button that leans toward the cursor.",
		},
		{
			name: "Strength",
			title: "Strength",
			description: "The same button at three pull strengths, side by side.",
		},
	],
	pressable: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "WithHaptics",
			title: "With Haptics",
			description: "Touch-only vibration patterns alongside the press scale.",
		},
	],
	"scroll-progress": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "Labelled",
			title: "Labelled",
			description: 'Accessible role="progressbar" with a live percentage readout.',
		},
	],
	skeleton: [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "Variants",
			title: "Variants",
			description: "Rect, text, and circle bones across all three animations.",
		},
		{
			name: "WithChildren",
			title: "With Children",
			description: "Wrapping mode: real content swaps in once loading is false.",
		},
	],
	badge: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description: "The five variants, each with a visible word.",
		},
		{
			name: "Sizes",
			title: "Sizes",
			description: "Compact and regular, beside the rows they describe.",
		},
	],
	avatar: [
		{
			name: "BasicUsage",
			title: "Basic Usage",
			description:
				"An image, then initials on a colour fixed by the name, in a few shapes and sizes.",
		},
		{
			name: "Fallbacks",
			title: "Fallbacks",
			description:
				"Initials per name, a broken image, no name at all, and a decorative avatar beside a visible name.",
		},
	],
	"status-morph": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "Standalone",
			title: "Standalone",
			description: "The full ring → check/cross morph, outside the Button composition.",
		},
		{
			name: "ToneSemantic",
			title: "Semantic Tone",
			description: 'tone="semantic" reads the shared status colors.',
		},
	],
	"text-roll": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "AutoTicker",
			title: "Auto Ticker",
			description: "An auto-incrementing counter, only the changed digits roll.",
		},
	],
	"sticky-scroll": [{ name: "BasicUsage", title: "Basic Usage" }],
	"dim-siblings": [
		{ name: "BasicUsage", title: "Basic Usage" },
		{
			name: "WithBlur",
			title: "With Blur",
			description: "Blur non-active siblings in addition to dimming them.",
		},
	],
};
