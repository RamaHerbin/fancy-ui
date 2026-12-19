import { forwardRef, useEffect, useMemo, useState } from "react";
import type {
	AnchorHTMLAttributes,
	ButtonHTMLAttributes,
	CSSProperties,
	FocusEvent,
	KeyboardEvent,
	MouseEvent as ReactMouseEvent,
	PointerEvent,
	ReactNode,
} from "react";
import { cn } from "../../utils.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useElementRef } from "../../internals/dom/use-element-ref.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import { attachMolten, type MoltenView } from "../../internals/molten/molten-engine.js";
import {
	MOLTEN_BUTTON_HUE,
	buttonScene,
	isPressKey,
	labelInk,
	normaliseButtonHue,
	normaliseSize,
	paintedHue,
	resolveTheme,
	type MoltenButtonSize as CoreSize,
	type MoltenButtonTheme,
	type MoltenButtonThemeInput,
} from "./molten-button-core.js";
import "./molten-button.css";

export type MoltenButtonSize = CoreSize;

interface OwnProps {
	/** Height, padding and type size. */
	size?: MoltenButtonSize;
	/**
	 * Liquid hue in degrees (the thin-film colour shifts around it). `null` lets the
	 * theme pick: magenta on dark pages, yellow on light ones.
	 */
	hue?: number | null;
	/** Ribbons of liquid erupt and orbit the body on hover and keyboard focus. */
	ribbons?: boolean;
	/** A faint blurred reflection under the button. */
	reflection?: boolean;
	/** The page the button sits on: `"auto"` reads it from the page and follows changes. */
	theme?: MoltenButtonThemeInput;
	/** Render an `<a>` instead of a `<button>`. */
	href?: string;
	/** Busy: `aria-busy`, a spinner over the label, and no activation until it clears. */
	loading?: boolean;
	/** Disabled: no activation, no liquid motion. */
	disabled?: boolean;
	/** Additional CSS classes. */
	className?: string;
	/** The label. */
	children?: ReactNode;
}

export type MoltenButtonProps = OwnProps &
	Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof OwnProps> &
	Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof OwnProps | "type"> & {
		type?: ButtonHTMLAttributes<HTMLButtonElement>["type"];
	};

const SIZES: Record<MoltenButtonSize, string> = {
	sm: "h-9 px-5 text-[13px]",
	md: "h-11 px-7 text-sm",
	lg: "h-14 px-9 text-base",
};

type El = HTMLButtonElement & HTMLAnchorElement;

/**
 * MoltenButton - a glossy liquid-chrome pill drawn by the shared Molten WebGL2
 * engine. Renders a `<button>`, or an `<a>` when `href` is set. Without WebGL2,
 * on the server and before the first frame, a CSS capsule shows instead.
 */
export const MoltenButton = forwardRef<HTMLButtonElement | HTMLAnchorElement, MoltenButtonProps>(
	function MoltenButton(
		{
			size = "md",
			hue = MOLTEN_BUTTON_HUE,
			ribbons = true,
			reflection = false,
			theme = "auto",
			href,
			loading = false,
			disabled = false,
			className = "",
			children,
			type = "button",
			target,
			style,
			onClick,
			onPointerEnter,
			onPointerLeave,
			onPointerMove,
			onPointerDown,
			onPointerUp,
			onPointerCancel,
			onKeyDown,
			onKeyUp,
			onFocus,
			onBlur,
			...rest
		},
		forwardedRef
	) {
		const [host, hostRef] = useElementRef<HTMLButtonElement | HTMLAnchorElement>();
		const setRef = useComposedRefs<HTMLButtonElement | HTMLAnchorElement>(forwardedRef, hostRef);
		const [canvas, canvasRef] = useElementRef<HTMLCanvasElement>();
		const [view, setView] = useState<MoltenView | null>(null);

		const [hovered, setHovered] = useState(false);
		const [focusVisible, setFocusVisible] = useState(false);
		const [pressed, setPressed] = useState(false);
		const [pageTheme, setPageTheme] = useState<MoltenButtonTheme>("dark");
		const [pageKnown, setPageKnown] = useState(false);

		const reducedMotion = useReducedMotion();
		const inert = disabled || loading;
		const sizeKey = normaliseSize(size);
		const hueDeg = normaliseButtonHue(hue);
		const fixedTheme = theme === "dark" || theme === "light" ? theme : null;
		const resolvedTheme: MoltenButtonTheme = fixedTheme ?? pageTheme;
		const painted = paintedHue(hueDeg, resolvedTheme);
		const ink = labelInk(painted);

		const scene = useMemo(
			() =>
				buttonScene({
					hovered,
					focusVisible,
					pressed,
					inert,
					ribbons,
					hue: hueDeg,
					theme: resolvedTheme,
					reflection,
					reducedMotion,
				}),
			[
				hovered,
				focusVisible,
				pressed,
				inert,
				ribbons,
				hueDeg,
				resolvedTheme,
				reflection,
				reducedMotion,
			]
		);
		// The attach reads the latest scene, so no prop can rebuild the view.
		const sceneRef = useLiveRef(scene);

		// Follow the page theme while `theme` is "auto": the computed colour scheme,
		// a `dark` class on the root, then the system preference.
		useEffect(() => {
			if (!host || theme !== "auto") return;
			const doc = host.ownerDocument;
			const w = doc.defaultView;
			if (!w) return;
			const mq =
				typeof w.matchMedia === "function" ? w.matchMedia("(prefers-color-scheme: dark)") : null;
			const read = () => {
				// Read the parent: the host sets its own color-scheme from the result.
				const page = host.parentElement ?? doc.documentElement;
				setPageTheme(
					resolveTheme("auto", {
						colorScheme: w.getComputedStyle(page).getPropertyValue("color-scheme"),
						rootDark: doc.documentElement.classList.contains("dark"),
						prefersDark: mq?.matches === true,
					})
				);
				setPageKnown(true);
			};
			read();
			let mo: MutationObserver | null = null;
			if (typeof w.MutationObserver !== "undefined") {
				mo = new w.MutationObserver(read);
				mo.observe(doc.documentElement, {
					attributes: true,
					attributeFilter: ["class", "style", "data-theme"],
				});
			}
			mq?.addEventListener?.("change", read);
			return () => {
				mo?.disconnect();
				mq?.removeEventListener?.("change", read);
			};
		}, [host, theme]);

		// Attach once per element; the first scene goes in with the attach so the
		// first frame is already right. Strict Mode's attach, detach, attach ends
		// with exactly one live view.
		useEffect(() => {
			if (!host || !canvas) return;
			const v = attachMolten({ host, canvas, scene: sceneRef.current });
			if (!v) return;
			setView(v);
			return () => {
				setView(null);
				v.detach();
			};
		}, [host, canvas, sceneRef]);

		// Props and interaction state go through the diffed setScene.
		useEffect(() => {
			view?.setScene(scene);
		}, [view, scene]);

		// Going inert mid-hover or mid-press settles everything.
		useEffect(() => {
			if (inert) setPressed(false);
		}, [inert]);

		const handlePointerEnter = (event: PointerEvent<El>) => {
			// A tap leaves hover stuck on touch screens: touch only presses.
			if (event.pointerType !== "touch") setHovered(true);
			(onPointerEnter as ((e: typeof event) => void) | undefined)?.(event);
		};

		const handlePointerLeave = (event: PointerEvent<El>) => {
			setHovered(false);
			setPressed(false);
			view?.pointer(0, 0, false);
			(onPointerLeave as ((e: typeof event) => void) | undefined)?.(event);
		};

		const handlePointerMove = (event: PointerEvent<El>) => {
			if (!inert) view?.pointer(event.clientX, event.clientY, true);
			(onPointerMove as ((e: typeof event) => void) | undefined)?.(event);
		};

		const handlePointerDown = (event: PointerEvent<El>) => {
			if (!inert && event.button === 0) setPressed(true);
			(onPointerDown as ((e: typeof event) => void) | undefined)?.(event);
		};

		const handlePointerUp = (event: PointerEvent<El>) => {
			setPressed(false);
			(onPointerUp as ((e: typeof event) => void) | undefined)?.(event);
		};

		const handlePointerCancel = (event: PointerEvent<El>) => {
			setPressed(false);
			(onPointerCancel as ((e: typeof event) => void) | undefined)?.(event);
		};

		const handleKeyDown = (event: KeyboardEvent<El>) => {
			// A key on the focused element means keyboard focus: raise the ribbons.
			setFocusVisible(true);
			if (!inert && isPressKey(event.key, !!href, event.repeat)) setPressed(true);
			(onKeyDown as ((e: typeof event) => void) | undefined)?.(event);
		};

		const handleKeyUp = (event: KeyboardEvent<El>) => {
			if (isPressKey(event.key, !!href)) setPressed(false);
			(onKeyUp as ((e: typeof event) => void) | undefined)?.(event);
		};

		const handleFocus = (event: FocusEvent<El>) => {
			try {
				setFocusVisible(event.currentTarget.matches(":focus-visible"));
			} catch {
				setFocusVisible(false);
			}
			(onFocus as ((e: typeof event) => void) | undefined)?.(event);
		};

		const handleBlur = (event: FocusEvent<El>) => {
			setFocusVisible(false);
			setPressed(false);
			(onBlur as ((e: typeof event) => void) | undefined)?.(event);
		};

		// Loading keeps the button focusable (focus is not thrown away mid-task)
		// but refuses activation; an anchor has no native disabled state at all.
		const handleClick = (event: ReactMouseEvent<El>) => {
			if (inert) {
				event.preventDefault();
				event.stopPropagation();
				return;
			}
			(onClick as ((e: typeof event) => void) | undefined)?.(event);
		};

		const classes = cn(
			"fancy-molten-button relative isolate inline-flex cursor-pointer items-center justify-center rounded-full font-semibold tracking-tight whitespace-nowrap select-none",
			SIZES[sizeKey],
			inert && "cursor-default",
			className
		);

		const hostStyle = {
			"--molten-hue": String(Math.round(painted * 10) / 10),
			...style,
		} as CSSProperties;

		const handlers = {
			onClick: handleClick,
			onPointerEnter: handlePointerEnter,
			onPointerLeave: handlePointerLeave,
			onPointerMove: handlePointerMove,
			onPointerDown: handlePointerDown,
			onPointerUp: handlePointerUp,
			onPointerCancel: handlePointerCancel,
			onKeyDown: handleKeyDown,
			onKeyUp: handleKeyUp,
			onFocus: handleFocus,
			onBlur: handleBlur,
		};

		const hostAttrs = {
			"data-molten-host": "",
			"data-molten-theme": fixedTheme ?? (pageKnown ? pageTheme : undefined),
			"data-ink": ink,
			"data-size": sizeKey,
			"data-pressed": pressed && !inert ? "" : undefined,
			"data-loading": loading ? "" : undefined,
			"data-disabled": disabled ? "" : undefined,
		};

		const body = (
			<>
				<canvas
					ref={canvasRef}
					className="fancy-molten-button-canvas"
					aria-hidden="true"
					data-molten-canvas=""
					width={0}
					height={0}
				/>
				<span className="fancy-molten-button-inner">
					<span className="fancy-molten-button-label">{children}</span>
					{loading ? <span className="fancy-molten-button-spinner" aria-hidden="true" /> : null}
				</span>
			</>
		);

		if (href) {
			const anchorRest = rest as AnchorHTMLAttributes<HTMLAnchorElement>;
			return (
				<a
					ref={setRef as (node: HTMLAnchorElement | null) => void}
					{...anchorRest}
					{...(handlers as unknown as AnchorHTMLAttributes<HTMLAnchorElement>)}
					className={classes}
					style={hostStyle}
					href={disabled ? undefined : href}
					target={disabled ? undefined : target}
					role={disabled ? "link" : anchorRest.role}
					tabIndex={disabled ? -1 : anchorRest.tabIndex}
					aria-disabled={inert ? "true" : anchorRest["aria-disabled"]}
					aria-busy={loading ? "true" : undefined}
					{...hostAttrs}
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
				{...(handlers as unknown as ButtonHTMLAttributes<HTMLButtonElement>)}
				className={classes}
				style={hostStyle}
				disabled={disabled}
				aria-disabled={loading ? "true" : buttonRest["aria-disabled"]}
				aria-busy={loading ? "true" : undefined}
				{...hostAttrs}
			>
				{body}
			</button>
		);
	}
);

MoltenButton.displayName = "MoltenButton";
