import { forwardRef, useEffect, useState } from "react";
import type {
	AnchorHTMLAttributes,
	ButtonHTMLAttributes,
	MouseEvent as ReactMouseEvent,
	ReactNode,
} from "react";
import { cn } from "../../utils.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useElementRef } from "../../internals/dom/use-element-ref.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	attachGlass,
	type GlassBackdrop,
	type GlassShape,
	type GlassTone,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import "./smoked-button.css";

export type SmokedButtonSize = "sm" | "md" | "lg";

interface OwnProps {
	/** Height, padding and type size. */
	size?: SmokedButtonSize;
	/** Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/**
	 * What the glass shows through: `"none"` (flat smoke), an `<img>` or `<canvas>` on the
	 * page (sampled where it sits), a detached image/canvas/bitmap, or a provider object.
	 */
	backdrop?: GlassBackdrop;
	/** Lean a little toward the pointer while hovered. */
	pull?: boolean;
	/** Render an `<a>` instead of a `<button>`. */
	href?: string;
	/** Busy: `aria-busy`, a spinner over the label, and no activation until it clears. */
	loading?: boolean;
	/** Disabled: no activation, no glass motion. */
	disabled?: boolean;
	/** Additional CSS classes. Set the corner radius here (`rounded-*`), read once on mount. */
	className?: string;
	/** The label. */
	children?: ReactNode;
}

export type SmokedButtonProps = OwnProps &
	Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof OwnProps> &
	Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof OwnProps | "type"> & {
		type?: ButtonHTMLAttributes<HTMLButtonElement>["type"];
	};

const SIZES: Record<SmokedButtonSize, string> = {
	sm: "h-9 px-4 text-[13px]",
	md: "h-11 px-6 text-sm",
	lg: "h-14 px-8 text-base",
};

/**
 * SmokedButton - a dark glass button drawn by the shared WebGL2 glass engine.
 * Renders a `<button>`, or an `<a>` when `href` is set. Without WebGL2, on the
 * server and before the first frame, a CSS glass shows instead.
 */
export const SmokedButton = forwardRef<HTMLButtonElement | HTMLAnchorElement, SmokedButtonProps>(
	function SmokedButton(
		{
			size = "md",
			glow = "violet",
			tone = "auto",
			backdrop = "none",
			pull = true,
			href,
			loading = false,
			disabled = false,
			className = "",
			children,
			type = "button",
			target,
			onClick,
			...rest
		},
		forwardedRef
	) {
		const [host, hostRef] = useElementRef<HTMLButtonElement | HTMLAnchorElement>();
		const setRef = useComposedRefs<HTMLButtonElement | HTMLAnchorElement>(forwardedRef, hostRef);
		const [canvas, canvasRef] = useElementRef<HTMLCanvasElement>();
		const [inner, innerRef] = useElementRef<HTMLSpanElement>();
		const [view, setView] = useState<GlassView | null>(null);
		const [shape, setShape] = useState<GlassShape | null>(null);
		const reducedMotion = useReducedMotion();
		const inert = disabled || loading;

		// Mount-time values are read through a ref, so no prop can rebuild the engine.
		const initRef = useLiveRef({ backdrop, glow, tone, pull, inert, reducedMotion });

		// One view, one body shape on the button itself. Re-runs only when the
		// element changes (a button becoming a link). Strict Mode's attach,
		// detach, attach ends with exactly one live view.
		useEffect(() => {
			if (!host || !canvas || !inner) return;
			const init = initRef.current;
			const v = attachGlass({
				host,
				canvas,
				inner,
				backdrop: init.backdrop,
				tone: init.tone,
				reducedMotion: init.reducedMotion,
			});
			if (!v) return;
			const radius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0;
			const s = v.addShape(host, {
				kind: "body",
				radius,
				glow: init.glow,
				swell: !init.inert,
				pull: init.pull && !init.inert,
				press: !init.inert,
			});
			setView(v);
			setShape(s);
			return () => {
				setView(null);
				setShape(null);
				v.detach();
			};
		}, [host, canvas, inner, initRef]);

		useEffect(() => {
			view?.update({ tone, backdrop, reducedMotion });
		}, [view, tone, backdrop, reducedMotion]);

		useEffect(() => {
			if (!shape) return;
			shape.update({ glow, swell: !inert, pull: pull && !inert, press: !inert });
			// Going inert mid-hover or mid-press settles the glass.
			if (inert) {
				shape.hover(false);
				shape.release();
			}
		}, [shape, glow, pull, inert]);

		// Loading keeps the button focusable (focus is not thrown away mid-task)
		// but refuses activation; an anchor has no native disabled state at all.
		const handleClick = (event: ReactMouseEvent<HTMLButtonElement & HTMLAnchorElement>) => {
			if (inert) {
				event.preventDefault();
				event.stopPropagation();
				return;
			}
			(onClick as ((e: typeof event) => void) | undefined)?.(event);
		};

		const classes = cn(
			"fancy-smoked-button relative isolate inline-flex cursor-pointer items-center justify-center rounded-full font-medium tracking-tight whitespace-nowrap select-none",
			SIZES[size],
			inert && "cursor-default",
			className
		);

		const body = (
			<>
				<canvas
					ref={canvasRef}
					className="fancy-smoked-button-canvas"
					aria-hidden="true"
					data-glass-canvas=""
				/>
				<span ref={innerRef} className="fancy-smoked-button-inner">
					<span className="fancy-smoked-button-label">{children}</span>
					{loading ? <span className="fancy-smoked-button-spinner" aria-hidden="true" /> : null}
				</span>
			</>
		);

		if (href) {
			const anchorRest = rest as AnchorHTMLAttributes<HTMLAnchorElement>;
			return (
				<a
					ref={setRef as (node: HTMLAnchorElement | null) => void}
					{...anchorRest}
					className={classes}
					href={disabled ? undefined : href}
					target={disabled ? undefined : target}
					role={disabled ? "link" : anchorRest.role}
					tabIndex={disabled ? -1 : anchorRest.tabIndex}
					aria-disabled={inert ? "true" : anchorRest["aria-disabled"]}
					aria-busy={loading ? "true" : undefined}
					data-glass-host=""
					data-glass-tone={tone === "auto" ? undefined : tone}
					data-size={size}
					data-loading={loading ? "" : undefined}
					data-disabled={disabled ? "" : undefined}
					onClick={handleClick}
				>
					{body}
				</a>
			);
		}

		const buttonRest = rest as ButtonHTMLAttributes<HTMLButtonElement>;
		return (
			<button
				ref={setRef as (node: HTMLButtonElement | null) => void}
				type={type}
				{...buttonRest}
				className={classes}
				disabled={disabled}
				aria-disabled={loading ? "true" : buttonRest["aria-disabled"]}
				aria-busy={loading ? "true" : undefined}
				data-glass-host=""
				data-glass-tone={tone === "auto" ? undefined : tone}
				data-size={size}
				data-loading={loading ? "" : undefined}
				data-disabled={disabled ? "" : undefined}
				onClick={handleClick}
			>
				{body}
			</button>
		);
	}
);

SmokedButton.displayName = "SmokedButton";
