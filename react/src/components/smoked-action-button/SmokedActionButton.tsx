import { forwardRef, useCallback, useEffect, useRef, useState } from "react";
import type { ButtonHTMLAttributes, MouseEvent as ReactMouseEvent, ReactNode } from "react";
import { cn } from "../../utils.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useMediaQuery, useReducedMotion } from "../../internals/motion/media-query.js";
import {
	attachGlass,
	GLASS_UNION_RADIUS,
	type GlassShape,
	type GlassTone,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import {
	announcement,
	cancel,
	createActionState,
	DETACH_MS,
	detachFrame,
	dropletLayout,
	dropletRect,
	expire,
	hoverFrame,
	isBusy,
	isThenable,
	melted,
	meltFrame,
	MELT_MS,
	press,
	settle,
	visibleLabel,
	type ActionPhase,
	type ActionSize,
	type ActionState,
	type DropletFrame,
	type DropletLayout,
} from "./smoked-action-button-core.js";
import "./smoked-action-button.css";

export type SmokedActionButtonSize = ActionSize;
export type SmokedActionButtonPhase = ActionPhase;

interface OwnProps {
	/**
	 * The action. Return a promise to keep the button busy until it settles: resolve shows
	 * `successLabel`, reject (or throw) shows `errorLabel`. Anything else counts as done at once.
	 */
	onAction?: () => unknown;
	/** Visible while the action runs. Unset keeps the label. */
	pendingLabel?: string;
	/** Shown and announced after the action resolves. */
	successLabel?: string;
	/** Shown and announced (assertively) after it rejects. */
	errorLabel?: string;
	/** How long the outcome shows before the button returns to idle, ms. */
	resetAfter?: number;
	/** Light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** Height (36 / 44 / 56 px), padding and type size. */
	size?: SmokedActionButtonSize;
	/** Native disabled. */
	disabled?: boolean;
	/** The trailing icon: it leaves the button as a droplet while the action runs. */
	icon?: ReactNode;
	/** Additional CSS classes, on the outer element (layout: margins, width). */
	className?: string;
	/** The label. */
	children?: ReactNode;
	/** Fires on an activation that starts the action, after `onAction`. Never while busy. */
	onClick?: (event: ReactMouseEvent<HTMLButtonElement>) => void;
}

/**
 * `SmokedActionButtonProps` plus every native attribute and listener of the `<button>`.
 * Own props win; `aria-busy` and `data-state` stay the component's.
 */
export type SmokedActionButtonProps = OwnProps &
	Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof OwnProps>;

const SIZES: Record<SmokedActionButtonSize, string> = {
	sm: "h-9 ps-4 pe-3.5 text-[13px] gap-2",
	md: "h-11 ps-6 pe-5 text-sm gap-2.5",
	lg: "h-14 ps-8 pe-7 text-base gap-3",
};

/** The droplet's runtime: everything the animation loop owns, outside React state. */
interface Droplet {
	shape: GlassShape | null;
	layout: DropletLayout | null;
	stage: "detach" | "hover" | "melt" | null;
	stageAt: number;
	meltQueued: boolean;
	meltFrom: DropletFrame | null;
	frame: DropletFrame | null;
	raf: number;
}

/**
 * SmokedActionButton - a dark glass button that runs an action. While it runs, the
 * trailing icon leaves the button as a droplet of glass; when it settles the droplet
 * melts back and the label shows the outcome. Drawn by the shared WebGL2 engine;
 * without WebGL2, on the server and before the first frame, a CSS glass shows instead.
 */
export const SmokedActionButton = forwardRef<HTMLButtonElement, SmokedActionButtonProps>(
	function SmokedActionButton(
		{
			onAction,
			pendingLabel,
			successLabel = "Done",
			errorLabel = "Failed",
			resetAfter = 1800,
			glow = "violet",
			tone = "auto",
			size = "md",
			disabled = false,
			icon,
			className = "",
			children,
			onClick,
			type = "button",
			...rest
		},
		forwardedRef
	) {
		const hostRef = useRef<HTMLSpanElement>(null);
		const buttonRef = useRef<HTMLButtonElement | null>(null);
		const setRef = useComposedRefs<HTMLButtonElement>(forwardedRef, buttonRef);
		const canvasRef = useRef<HTMLCanvasElement>(null);
		const innerRef = useRef<HTMLSpanElement>(null);
		const iconRef = useRef<HTMLSpanElement>(null);
		const [view, setView] = useState<GlassView | null>(null);
		const [body, setBody] = useState<GlassShape | null>(null);
		const viewRef = useRef<GlassView | null>(null);
		const bodyRef = useRef<GlassShape | null>(null);
		const reducedMotion = useReducedMotion();
		// Forced colours hide the canvas: no droplet to draw, so the icon stays put.
		const forcedColors = useMediaQuery("(forced-colors: active)");

		// The machine's snapshot: replaced wholesale, mirrored in a ref so handlers
		// and timers always read the newest one.
		const [core, setCore] = useState<ActionState>(createActionState);
		const coreRef = useRef<ActionState>(core);
		const commit = useCallback((next: ActionState): void => {
			coreRef.current = next;
			setCore(next);
		}, []);

		const busy = isBusy(core);
		const labels = { pending: pendingLabel, success: successLabel, error: errorLabel };
		const shown = visibleLabel(core, labels);
		const live = announcement(core, labels);
		/** Outcome hues: the glass answers in green or amber, then returns to `glow`. */
		const tint = core.phase === "success" ? "green" : core.phase === "error" ? "amber" : glow;

		// Latest props for the long-lived closures (animation loop, promise callbacks).
		const live$ = useLiveRef({
			onAction,
			onClick,
			size,
			glow,
			disabled,
			reducedMotion,
			forcedColors,
		});
		const initRef = useLiveRef({ glow, tone, disabled, reducedMotion });

		// ---- the droplet -----------------------------------------------------------------

		const dropRef = useRef<Droplet>({
			shape: null,
			layout: null,
			stage: null,
			stageAt: 0,
			meltQueued: false,
			meltFrom: null,
			frame: null,
			raf: 0,
		});

		const land = useCallback((): void => {
			commit(melted(coreRef.current, coreRef.current.ticket));
		}, [commit]);

		const stopDroplet = useCallback((): void => {
			const d = dropRef.current;
			if (d.raf) cancelAnimationFrame(d.raf);
			d.raf = 0;
			d.stage = null;
			d.meltQueued = false;
			d.shape?.remove();
			d.shape = null;
			viewRef.current?.update({ union: GLASS_UNION_RADIUS });
			if (iconRef.current) iconRef.current.style.transform = "";
		}, []);

		const apply = useCallback((f: DropletFrame): void => {
			const d = dropRef.current;
			const iconEl = iconRef.current;
			if (!d.shape || !d.layout || !viewRef.current || !iconEl) return;
			const { rect, radius } = dropletRect(f);
			d.shape.update({ rect, radius, band: f.light });
			// The neck between body and droplet comes from the view's union, every frame.
			viewRef.current.update({ union: f.union });
			iconEl.style.transform = `translate3d(${(f.x - d.layout.fromX).toFixed(2)}px, ${(f.y - d.layout.fromY).toFixed(2)}px, 0)`;
		}, []);

		const step = useCallback(
			(now: number): void => {
				const d = dropRef.current;
				d.raf = 0;
				if (!d.stage || !d.layout) return;
				let f: DropletFrame;
				if (d.stage === "detach") {
					const p = (now - d.stageAt) / DETACH_MS;
					f = detachFrame(d.layout, p);
					if (p >= 1) {
						d.stageAt = now;
						if (d.meltQueued) {
							d.stage = "melt";
							d.meltFrom = f;
						} else d.stage = "hover";
					}
				} else if (d.stage === "hover") {
					f = hoverFrame(d.layout, now - d.stageAt);
				} else {
					const p = (now - d.stageAt) / MELT_MS;
					f = meltFrame(d.layout, p, d.meltFrom!);
					if (p >= 1) {
						d.frame = f;
						stopDroplet();
						land();
						return;
					}
				}
				d.frame = f;
				apply(f);
				d.raf = requestAnimationFrame(step);
			},
			[apply, land, stopDroplet]
		);

		/** Detach the droplet, when there is glass to draw it and motion is welcome. */
		const startDroplet = useCallback((): void => {
			const d = dropRef.current;
			const button = buttonRef.current;
			const host = hostRef.current;
			const iconEl = iconRef.current;
			const v = viewRef.current;
			const props = live$.current;
			if (!v || !button || !host || !iconEl || props.reducedMotion || props.forcedColors || d.shape)
				return;
			// Measured with offsets, which ignore transforms; RTL is read at click time.
			const b = {
				x: button.offsetLeft,
				y: button.offsetTop,
				width: button.offsetWidth,
				height: button.offsetHeight,
			};
			const i = {
				x: b.x + iconEl.offsetLeft,
				y: b.y + iconEl.offsetTop,
				width: iconEl.offsetWidth,
				height: iconEl.offsetHeight,
			};
			const rtl = getComputedStyle(host).direction === "rtl";
			d.layout = dropletLayout(b, i, props.size, rtl ? -1 : 1);
			const f = detachFrame(d.layout, 0);
			const { rect, radius } = dropletRect(f);
			d.shape = v.addShape(null, {
				kind: "body",
				rect,
				radius,
				glow: props.glow,
				swell: false,
				pull: false,
				press: false,
				band: 0,
				layoutFrequency: 16,
				layoutDamping: 0.75,
			});
			d.stage = "detach";
			d.stageAt = performance.now();
			d.meltQueued = false;
			apply(f);
			d.raf = requestAnimationFrame(step);
		}, [apply, live$, step]);

		/** The action settled: melt back, or land at once when there is no droplet. */
		const startMelt = useCallback((): void => {
			const d = dropRef.current;
			if (d.stage === "detach") d.meltQueued = true;
			else if (d.stage === "hover" && d.frame) {
				d.stage = "melt";
				d.meltFrom = d.frame;
				d.stageAt = performance.now();
			} else land();
		}, [land]);

		// ---- the view --------------------------------------------------------------------

		// One view on the outer element; the button is the body shape. The outer element
		// reserves room beside the button where the droplet docks. Strict Mode's attach,
		// detach, attach ends with exactly one live view.
		useEffect(() => {
			const host = hostRef.current;
			const button = buttonRef.current;
			const canvas = canvasRef.current;
			const inner = innerRef.current;
			if (!host || !button || !canvas || !inner) return;
			const init = initRef.current;
			const v = attachGlass({
				host,
				canvas,
				inner,
				backdrop: "none",
				tone: init.tone,
				reducedMotion: init.reducedMotion,
			});
			if (!v) return;
			const radius = parseFloat(getComputedStyle(button).borderTopLeftRadius) || 0;
			const s = v.addShape(button, {
				kind: "body",
				radius,
				glow: init.glow,
				swell: !init.disabled,
				pull: false,
				press: !init.disabled,
			});
			viewRef.current = v;
			bodyRef.current = s;
			setView(v);
			setBody(s);
			return () => {
				stopDroplet();
				viewRef.current = null;
				bodyRef.current = null;
				setView(null);
				setBody(null);
				v.detach();
			};
		}, [initRef, stopDroplet]);

		useEffect(() => {
			view?.update({ tone, reducedMotion });
		}, [view, tone, reducedMotion]);

		// Under reduced motion there is no droplet: the glass holds a still light
		// while the action runs instead.
		useEffect(() => {
			body?.update({
				glow: tint,
				swell: !disabled,
				press: !disabled && !busy,
				band: busy && reducedMotion ? 0.3 : 0,
			});
		}, [body, tint, disabled, busy, reducedMotion]);

		// ---- the action ------------------------------------------------------------------

		// Unmounted, or superseded: nothing may be written any more. Strict Mode's
		// simulated unmount flips this off and the next setup flips it back on.
		const aliveRef = useRef(true);
		useEffect(() => {
			aliveRef.current = true;
			return () => {
				aliveRef.current = false;
				cancelAnimationFrame(dropRef.current.raf);
				dropRef.current.raf = 0;
				coreRef.current = cancel(coreRef.current);
			};
		}, []);

		const finish = useCallback(
			(ticket: number, ok: boolean): void => {
				if (!aliveRef.current) return;
				const next = settle(coreRef.current, ticket, ok);
				if (next === coreRef.current) return;
				commit(next);
				startMelt();
			},
			[commit, startMelt]
		);

		const handleClick = (event: ReactMouseEvent<HTMLButtonElement>): void => {
			// A synthetic click reaches a disabled button's listeners: refuse it too.
			if (disabled) return;
			const started = press(coreRef.current);
			if (!started) {
				// Busy: the click is swallowed, never queued. The button keeps focus.
				event.preventDefault();
				return;
			}
			commit(started.state);
			const ticket = started.ticket;
			startDroplet();
			let result: unknown;
			try {
				result = live$.current.onAction?.();
			} catch {
				finish(ticket, false);
				onClick?.(event);
				return;
			}
			if (isThenable(result)) {
				result.then(
					() => finish(ticket, true),
					() => finish(ticket, false)
				);
			} else finish(ticket, true);
			onClick?.(event);
		};

		// The outcome lights the glass once in its hue, then the light fades.
		useEffect(() => {
			if (core.phase !== "success" && core.phase !== "error") return;
			const s = body;
			if (!s) return;
			s.press();
			const timer = setTimeout(() => s.release(), 260);
			return () => {
				clearTimeout(timer);
				s.release();
			};
		}, [core.phase, body]);

		// The outcome window. Keyed on the ticket, so a stale timer never ends a newer attempt.
		useEffect(() => {
			if (core.phase !== "success" && core.phase !== "error") return;
			const armed = core.ticket;
			const timer = setTimeout(
				() => {
					commit(expire(coreRef.current, armed));
				},
				resetAfter > 0 ? resetAfter : 1
			);
			return () => clearTimeout(timer);
		}, [core.phase, core.ticket, resetAfter, commit]);

		return (
			<span
				ref={hostRef}
				className={cn("fancy-smoked-action relative isolate inline-flex align-middle", className)}
				data-glass-host=""
				data-glass-tone={tone === "auto" ? undefined : tone}
				data-size={size}
				data-state={core.phase}
			>
				<canvas
					ref={canvasRef}
					className="fancy-smoked-action-canvas"
					aria-hidden="true"
					data-glass-canvas=""
				/>
				<span ref={innerRef} className="fancy-smoked-action-inner">
					<button
						ref={setRef}
						type={type}
						{...rest}
						className={cn(
							"fancy-smoked-action-button relative inline-flex cursor-pointer items-center justify-center rounded-full font-medium tracking-tight whitespace-nowrap select-none",
							SIZES[size],
							busy && "cursor-default"
						)}
						disabled={disabled}
						aria-busy={busy ? "true" : undefined}
						data-state={core.phase}
						onClick={handleClick}
					>
						{/* Every label sits in one grid cell: the button is as wide as the
						    widest and never changes width when the text swaps. */}
						<span className="fancy-smoked-action-labels">
							<span data-cell="label" aria-hidden={shown === "label" ? undefined : "true"}>
								{children}
							</span>
							{pendingLabel ? (
								<span data-cell="pending" aria-hidden={shown === "pending" ? undefined : "true"}>
									{pendingLabel}
								</span>
							) : null}
							<span data-cell="success" aria-hidden={shown === "success" ? undefined : "true"}>
								{successLabel}
							</span>
							<span data-cell="error" aria-hidden={shown === "error" ? undefined : "true"}>
								{errorLabel}
							</span>
						</span>
						<span ref={iconRef} className="fancy-smoked-action-icon" aria-hidden="true">
							{icon ?? (
								<svg
									className="fancy-smoked-action-arrow"
									viewBox="0 0 16 16"
									fill="none"
									stroke="currentColor"
									strokeWidth="1.6"
									strokeLinecap="round"
									strokeLinejoin="round"
								>
									<path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" />
								</svg>
							)}
						</span>
					</button>
				</span>
				<span
					className="fancy-smoked-action-status"
					role="status"
					aria-live={core.phase === "error" ? "assertive" : "polite"}
				>
					{live}
				</span>
			</span>
		);
	}
);

SmokedActionButton.displayName = "SmokedActionButton";
