import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "../../utils.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import { useInertAttribute } from "../../internals/dom/use-inert-attribute.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useFancyId } from "../../internals/use-id.js";
import { GIFT_REVEAL_DEFAULTS as D, giftRevealVars, nextOpenOnPress } from "./gift-reveal-core.js";
import "./gift-reveal.css";

export type GiftRevealTrigger = "click" | "manual";

export interface GiftRevealProps {
	/**
	 * Whether the box is open. Pass it to control the box (pair with
	 * `onOpenChange`); leave it out and use `defaultOpen` to let the box keep
	 * its own state (the React counterpart of the Svelte source's `bind:open`).
	 */
	open?: boolean;
	/** Starting state when `open` is not passed. */
	defaultOpen?: boolean;
	/** Called with the requested state when the box is pressed. */
	onOpenChange?: (open: boolean) => void;
	/**
	 * What opens the box. `click` (default): the box is a button (click, tap,
	 * Enter or Space). `manual`: only the `open` prop does.
	 */
	trigger?: GiftRevealTrigger;
	/** Once opened, a press cannot close it again (the `open` prop still can). */
	once?: boolean;
	/** Wrapping paper colour, `#rgb` or `#rrggbb` */
	color?: string;
	/** Ribbon and bow colour, `#rgb` or `#rrggbb` */
	ribbonColor?: string;
	/** Colour of the light that rises out of the box, `#rgb` or `#rrggbb` */
	glowColor?: string;
	/** Box width in pixels. The component is 1.8 × this wide and 2.1 × tall. */
	size?: number;
	/** Playback speed multiplier: 2 plays twice as fast */
	speed?: number;
	/** Accessible name of the box button */
	label?: string;
	/** Called when the box starts to open, whatever opened it */
	onOpen?: () => void;
	/** Called when the box starts to close, whatever closed it */
	onClose?: () => void;
	/** Additional CSS classes on the root */
	className?: string;
	/** The revealed content */
	children?: ReactNode;
}

const MOTES = [0, 1, 2, 3, 4, 5, 6, 7];
const ARMS = ["n", "s", "w", "e"] as const;

function Wall({ side }: { side: "front" | "right" | "back" | "left" }) {
	return (
		<span className={`gr-wall gr-wall--${side}`}>
			<span className="gr-face gr-face--out">
				<span className="gr-band gr-band--v"></span>
				<span className="gr-shade"></span>
				<span className="gr-sheen"></span>
			</span>
			<span className="gr-face gr-face--in">
				<span className="gr-shade"></span>
				<span className="gr-inlight"></span>
			</span>
		</span>
	);
}

function LidSide({ side }: { side: "front" | "right" | "back" | "left" }) {
	return (
		<span className={`gr-face gr-face--out gr-lid-side gr-lid-side--${side}`}>
			<span className="gr-band gr-band--v"></span>
			<span className="gr-shade"></span>
			<span className="gr-sheen"></span>
		</span>
	);
}

export const GiftReveal = forwardRef<HTMLDivElement, GiftRevealProps>(function GiftReveal(
	{
		open: openProp,
		defaultOpen = false,
		onOpenChange,
		trigger = D.trigger,
		once = D.once,
		color = D.color,
		ribbonColor = D.ribbonColor,
		glowColor = D.glowColor,
		size = D.size,
		speed = D.speed,
		label = D.label,
		onOpen,
		onClose,
		className,
		children,
	},
	ref
) {
	const reduced = useReducedMotion();
	const contentId = `gift-reveal-${useFancyId()}`;

	const controlled = openProp !== undefined;
	const [inner, setInner] = useState(defaultOpen);
	const shown = controlled ? openProp : inner;

	// Set on the first change after mount: a box that mounts open does not
	// replay its opening.
	const [animate, setAnimate] = useState(false);
	const live = useLiveRef({ onOpen, onClose });
	const first = useRef(shown);
	useEffect(() => {
		if (first.current === shown) return;
		first.current = shown;
		setAnimate(true);
		if (shown) live.current.onOpen?.();
		else live.current.onClose?.();
	}, [shown, live]);

	function press() {
		const next = nextOpenOnPress(shown, { trigger, once });
		if (next === null) return;
		if (!controlled) setInner(next);
		onOpenChange?.(next);
	}

	const locked = trigger === "manual" || (once && shown);
	const contentInertRef = useInertAttribute<HTMLDivElement>(!shown);

	const style = useMemo(
		() =>
			giftRevealVars({
				color,
				ribbonColor,
				glowColor,
				size,
				speed,
				reducedMotion: reduced,
			}) as CSSProperties,
		[color, ribbonColor, glowColor, size, speed, reduced]
	);

	// Focus: the box button stays in place and keeps focus after it opens, so
	// a keyboard user is never moved. The revealed content follows it in tab
	// order.
	return (
		<div
			ref={ref}
			className={cn("ft-gift-reveal", className)}
			data-open={shown ? "" : undefined}
			data-animate={animate ? "" : undefined}
			data-motion={reduced ? "reduced" : undefined}
			data-trigger={trigger}
			style={style}
		>
			<span className="gr-spill" aria-hidden="true"></span>
			<button
				type="button"
				className="gr-button"
				aria-expanded={shown}
				aria-controls={contentId}
				aria-label={label}
				aria-disabled={locked ? "true" : undefined}
				onClick={press}
			>
				<span className="gr-groundglow"></span>
				<span className="gr-shadow"></span>
				<span className="gr-box">
					<span className="gr-camera">
						<span className="gr-sinker">
							<span className="gr-wiggle">
								<span className="gr-body">
									<Wall side="back" />
									<Wall side="left" />
									<span className="gr-face gr-floor">
										<span className="gr-inlight"></span>
									</span>
									<Wall side="right" />
									<Wall side="front" />
								</span>
								<span className="gr-lid-hint">
									<span className="gr-lid-lift">
										<span className="gr-lid">
											<span className="gr-face gr-lid-under"></span>
											<LidSide side="back" />
											<LidSide side="left" />
											<LidSide side="right" />
											<LidSide side="front" />
											<span className="gr-face gr-face--out gr-lid-top">
												{ARMS.map((arm) => (
													<span key={arm} className={`gr-band gr-band--${arm}`}></span>
												))}
												<span className="gr-sheen"></span>
											</span>
										</span>
									</span>
								</span>
							</span>
						</span>
					</span>
				</span>
				<span className="gr-bow">
					<span className="gr-bow-wiggle">
						<span className="gr-bow-hint">
							<span className="gr-bow-shadow"></span>
							<span className="gr-tail gr-tail--l"></span>
							<span className="gr-tail gr-tail--r"></span>
							<span className="gr-loop gr-loop--l"></span>
							<span className="gr-loop gr-loop--r"></span>
							<span className="gr-knot"></span>
						</span>
					</span>
				</span>
			</button>
			<span className="gr-burst" aria-hidden="true">
				<span className="gr-column"></span>
				<span className="gr-bloom"></span>
				<span className="gr-flash"></span>
				<span className="gr-motes">
					{MOTES.map((i) => (
						<span key={i} className="gr-mote"></span>
					))}
				</span>
			</span>
			{/* the content rises out of the box: .gr-emerge hides whatever is below its mouth */}
			<div className="gr-emerge">
				<div
					ref={contentInertRef}
					id={contentId}
					className="gr-content"
					aria-hidden={shown ? undefined : "true"}
				>
					{children}
				</div>
			</div>
		</div>
	);
});
