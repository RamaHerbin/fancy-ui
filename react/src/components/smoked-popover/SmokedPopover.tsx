import { forwardRef } from "react";
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { cn } from "../../utils.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useEventCallback } from "../../internals/dom/use-event-callback.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import { useFancyId } from "../../internals/use-id.js";
import type { GlassBackdrop, GlassTone } from "../../internals/glass/glass-engine.js";
import type { SmokedPopoverAlign, SmokedPopoverSide } from "./smoked-popover-core.js";
import { smokedPopoverContext, type SmokedPopoverContext } from "./types.js";
import { useControllable } from "./use-controllable.js";
import { useSmokedLayer } from "./use-smoked-layer.js";
import "./smoked-popover.css";

export type { SmokedPopoverAlign, SmokedPopoverSide };
export type SmokedPopoverBackdrop = GlassBackdrop;

/** Corner radius of the panel glass, CSS px (the panel element uses the same). */
const PANEL_RADIUS = 18;

export interface SmokedPopoverProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"className" | "children"
> {
	/** Whether the panel is open (controlled). */
	open?: boolean;
	/** Whether the panel starts open (uncontrolled). */
	defaultOpen?: boolean;
	/** Called with the new value whenever the panel opens or closes, however it happened. */
	onOpenChange?: (open: boolean) => void;
	/** Side of the trigger the panel opens on. Flips when only the opposite side has room. */
	side?: SmokedPopoverSide;
	/** Alignment along the trigger's cross axis. Changes when the panel would leave the viewport. */
	align?: SmokedPopoverAlign;
	/** Gap between the trigger and the panel, CSS px. The glass neck crosses it. */
	offset?: number;
	/** Whether Escape and a press outside close the panel. */
	dismissible?: boolean;
	/** Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * What the glass shows through: `"none"` (flat smoke), `"page"` (the live page behind
	 * it), an `<img>` or `<canvas>` on the page, a detached image/canvas/bitmap, or a provider.
	 */
	backdrop?: SmokedPopoverBackdrop;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** A `SmokedPopoverTrigger` and a `SmokedPopoverContent`. */
	children?: ReactNode;
	/** Additional CSS classes on the root (raise its `z-index` here if a later sibling paints over the panel). */
	className?: string;
}

/**
 * SmokedPopover - a panel of smoked glass that unfolds from its trigger.
 *
 * One glass view holds three bodies, the trigger, a neck and the panel, which the
 * engine merges into one piece of glass. The panel is not portalled: it paints in the
 * root's stacking context. Without WebGL2, on the server and before the first frame, a
 * CSS glass shows instead.
 */
export const SmokedPopover = forwardRef<HTMLDivElement, SmokedPopoverProps>(function SmokedPopover(
	{
		open: openProp,
		defaultOpen = false,
		onOpenChange,
		side = "bottom",
		align = "center",
		offset = 8,
		dismissible = true,
		glow = "violet",
		backdrop = "none",
		tone = "auto",
		children,
		className = "",
		style,
		...rest
	},
	forwardedRef
) {
	const uid = useFancyId();
	const contentId = `${uid}-content`;
	const triggerId = `${uid}-trigger`;
	const reducedMotion = useReducedMotion();

	const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange);

	const layer = useSmokedLayer({
		open,
		side,
		align,
		offset,
		glow,
		backdrop,
		tone,
		reducedMotion,
		cssPrefix: "fancy-smoked-popover",
		panelRadius: PANEL_RADIUS,
		panelShapeOnElement: true,
		offsetSizes: false,
	});

	const toggle = useEventCallback(() => setOpen(!open));
	const close = useEventCallback(() => setOpen(false));
	const setRef = useComposedRefs<HTMLDivElement>(forwardedRef);

	const context: SmokedPopoverContext = {
		open,
		mounted: layer.mounted,
		contentId,
		triggerId,
		side: layer.placement?.side ?? side,
		dismissible,
		triggerBox: layer.layout?.trigger ?? null,
		panelBox: layer.layout?.panel ?? null,
		triggerEl: layer.triggerEl,
		setTrigger: layer.setTriggerEl,
		setPanel: layer.setPanelEl,
		toggle: toggle as () => void,
		close: close as () => void,
	};

	return (
		<div
			{...rest}
			ref={setRef}
			className={cn("fancy-smoked-popover", className)}
			style={layer.rootStyle(style as CSSProperties | undefined)}
			data-state={open ? "open" : "closed"}
		>
			<div
				ref={layer.hostRef}
				className="fancy-smoked-popover-host"
				data-glass-host=""
				data-glass-tone={tone === "auto" ? undefined : tone}
				data-side={layer.placement?.side ?? side}
				data-mounted={layer.mounted ? "" : undefined}
				data-placed={layer.layout ? "" : undefined}
			>
				<canvas
					ref={layer.canvasRef}
					className="fancy-smoked-popover-canvas"
					aria-hidden="true"
					data-glass-canvas=""
				/>
				<smokedPopoverContext.Provider value={context}>{children}</smokedPopoverContext.Provider>
			</div>
		</div>
	);
});

SmokedPopover.displayName = "SmokedPopover";
