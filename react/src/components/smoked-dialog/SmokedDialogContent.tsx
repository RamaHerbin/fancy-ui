import { forwardRef, useEffect, useRef, useState } from "react";
import type { ComponentPropsWithoutRef } from "react";
import { cn } from "../../utils.js";
import { Portal } from "../../internals/Portal.js";
import { useFocusTrap } from "../../internals/focus-trap.js";
import { useDismissable } from "../../internals/dismissable.js";
import { useScrollLock } from "../../internals/scroll-lock.js";
import { useElementRef } from "../../internals/dom/use-element-ref.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useInertAttribute } from "../../internals/dom/use-inert-attribute.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useEventCallback } from "../../internals/dom/use-event-callback.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import { DURATIONS, EASINGS } from "../../internals/motion/tokens.js";
import {
	attachGlass,
	type GlassBackdrop,
	type GlassShape,
	type GlassView,
	type GlassTone,
} from "../../internals/glass/glass-engine.js";
import { SPRING_MAX_DT } from "../../internals/glass/glass-spring.js";
import { useSmokedDialogContext } from "./context.js";
import {
	SMOKED_DIALOG_FALLBACK_EASING,
	SMOKED_DIALOG_LANDING_HOLD_MS,
	smokedDialogExitTo,
	smokedDialogLandingMs,
	smokedDialogRiseDuration,
	smokedDialogRiseEasing,
	smokedDialogRiseFrom,
} from "./smoked-dialog-core.js";
import "./smoked-dialog.css";

export type SmokedDialogBackdrop = GlassBackdrop;

export interface SmokedDialogContentProps extends Omit<
	ComponentPropsWithoutRef<"div">,
	"className" | "role" | "id"
> {
	/**
	 * Element to focus when the dialog opens. Default: the first focusable element; in an
	 * alert dialog, the first SmokedDialogClose that is not `destructive`. A ref object
	 * is accepted as well.
	 */
	initialFocus?: HTMLElement | { readonly current: HTMLElement | null } | null;
	/** Colour of the light the rim catches as the pane lands: a house hue or a `#hex`. */
	glow?: string;
	/**
	 * What the glass shows through: `"page"` (the dimmed page behind the pane, the default),
	 * `"none"` (flat smoke), an `<img>` or `<canvas>` on the page, a detached image, or a
	 * provider object.
	 */
	backdrop?: SmokedDialogBackdrop;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** Additional CSS classes on the glass pane (width, padding, radius). */
	className?: string;
}

/**
 * The scrim and the pane. Both are portalled to `<body>`; the pane is the
 * dialog element (`role="dialog"` or `"alertdialog"`, the `ref`), holding the
 * glass host. The pane rises on a spring and the rim catches light as it lands.
 */
export const SmokedDialogContent = forwardRef<HTMLDivElement, SmokedDialogContentProps>(
	function SmokedDialogContent(
		{
			initialFocus = null,
			glow = "violet",
			backdrop = "page",
			tone = "auto",
			className = "",
			children,
			...rest
		},
		forwardedRef
	) {
		const ctx = useSmokedDialogContext("SmokedDialogContent");
		const reducedMotion = useReducedMotion();

		// Mounted while open and while the pane leaves; `leaving` covers the exit.
		const [mounted, setMountedState] = useState(ctx.open);
		const [leaving, setLeavingState] = useState(false);
		const mountedRef = useRef(ctx.open);
		const leavingRef = useRef(false);
		function setMounted(next: boolean): void {
			mountedRef.current = next;
			setMountedState(next);
		}
		function setLeaving(next: boolean): void {
			leavingRef.current = next;
			setLeavingState(next);
		}

		const [panel, panelRef] = useElementRef<HTMLDivElement>();
		const setInertRef = useInertAttribute<HTMLDivElement>(leaving);
		const setPanelRef = useComposedRefs<HTMLDivElement>(forwardedRef, panelRef, setInertRef);
		const [host, hostRef] = useElementRef<HTMLDivElement>();
		const [canvas, canvasRef] = useElementRef<HTMLCanvasElement>();
		const [inner, innerRef] = useElementRef<HTMLDivElement>();
		const [view, setView] = useState<GlassView | null>(null);
		const viewRef = useRef<GlassView | null>(null);
		const shapeRef = useRef<GlassShape | null>(null);
		const hostElRef = useRef<HTMLDivElement | null>(null);
		hostElRef.current = host;

		const animationsRef = useRef<Animation[]>([]);
		const exitTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
		const landRafRef = useRef(0);
		const live = useLiveRef({ tone, backdrop, glow, reducedMotion, panel });

		function stopMotion(): void {
			for (const a of animationsRef.current) a.cancel();
			animationsRef.current = [];
			cancelAnimationFrame(landRafRef.current);
			landRafRef.current = 0;
			shapeRef.current?.release();
			shapeRef.current?.update({ press: false });
		}

		/**
		 * A short light on the upper rim, from the side the key light comes from,
		 * when the pane first reaches its place. Timed on animation frames, like
		 * the glass, so a busy frame delays both alike.
		 */
		function landing(): void {
			if (live.current.reducedMotion) return;
			const at = smokedDialogLandingMs();
			const off = at + SMOKED_DIALOG_LANDING_HOLD_MS;
			let t = 0;
			let last = -1;
			let lit = false;
			const loop = (now: number) => {
				if (last >= 0) t += Math.min(Math.max(now - last, 0), SPRING_MAX_DT * 1000);
				last = now;
				const s = shapeRef.current;
				const h = hostElRef.current;
				if (!lit && t >= at && s && h) {
					const r = h.getBoundingClientRect();
					s.update({ press: true });
					s.press(r.left + r.width * 0.3, r.top + 1);
					lit = true;
				}
				if (t >= off) {
					landRafRef.current = 0;
					s?.release();
					s?.update({ press: false });
					return;
				}
				landRafRef.current = requestAnimationFrame(loop);
			};
			landRafRef.current = requestAnimationFrame(loop);
		}

		/** The pane rises on a spring with a slight overshoot; the rim catches light as it lands. */
		function rise(): void {
			stopMotion();
			const el = live.current.panel;
			if (!el || live.current.reducedMotion || typeof el.animate !== "function") return;
			const keyframes = [{ transform: smokedDialogRiseFrom() }, { transform: "none" }];
			let move: Animation;
			try {
				move = el.animate(keyframes, {
					duration: smokedDialogRiseDuration(),
					easing: smokedDialogRiseEasing(),
				});
			} catch {
				// No `linear()` easing in this browser: a fixed overshooting curve.
				move = el.animate(keyframes, {
					duration: DURATIONS.entrance,
					easing: SMOKED_DIALOG_FALLBACK_EASING,
				});
			}
			const fade = el.animate([{ opacity: 0 }, { opacity: 1 }], {
				duration: DURATIONS.base,
				easing: EASINGS.out,
			});
			animationsRef.current = [move, fade];
			landing();
			// The glass read the page while it was still rising: read it again in place.
			move.finished.then(() => viewRef.current?.refresh()).catch(() => {});
		}

		function finish(): void {
			stopMotion();
			setMounted(false);
			setLeaving(false);
		}

		function leave(): void {
			stopMotion();
			const el = live.current.panel;
			if (!el || live.current.reducedMotion || typeof el.animate !== "function") {
				finish();
				return;
			}
			animationsRef.current = [
				el.animate(
					[
						{ transform: "none", opacity: 1 },
						{ transform: smokedDialogExitTo(), opacity: 0 },
					],
					{ duration: DURATIONS.exit, easing: EASINGS.in, fill: "forwards" }
				),
			];
			exitTimerRef.current = setTimeout(finish, DURATIONS.exit);
		}

		// The trap, with the alert default for the first focus resolved on the mounted pane.
		const leastDestructive =
			ctx.alert && panel
				? panel.querySelector<HTMLElement>(
						"[data-smoked-dialog-close]:not([data-destructive]):not([disabled])"
					)
				: null;
		const trap = useFocusTrap(panel, {
			initialFocus: initialFocus ?? leastDestructive,
			fallbackFocus: () => ctx.trigger,
		});
		const trapRef = useLiveRef(trap);

		useScrollLock(mounted);

		useDismissable(panel, {
			onDismiss: () => ctx.setOpen(false),
			escape: ctx.alert || ctx.dismissible,
			outsideClick: !ctx.alert && ctx.dismissible,
			exclude: () => [ctx.trigger],
			active: ctx.open,
			keepFocus: true,
		});

		const riseNow = useEventCallback(rise);
		const leaveNow = useEventCallback(leave);

		useEffect(() => {
			if (ctx.open) {
				clearTimeout(exitTimerRef.current);
				if (!mountedRef.current) {
					setMounted(true); // the rise starts once the pane is in the document
				} else if (leavingRef.current) {
					// Opened again while leaving: same pane, trap re-armed, rise again.
					setLeaving(false);
					trapRef.current.rearm();
					riseNow();
				}
			} else if (mountedRef.current && !leavingRef.current) {
				setLeaving(true);
				// Focus goes back at once, not after the exit.
				trapRef.current.returnFocusNow();
				leaveNow();
			}
		}, [ctx.open, trapRef, riseNow, leaveNow]);

		useEffect(() => {
			if (panel) riseNow();
		}, [panel, riseNow]);

		useEffect(
			() => () => {
				stopMotion();
				clearTimeout(exitTimerRef.current);
			},
			// `stopMotion` reads refs only.
			// eslint-disable-next-line react-hooks/exhaustive-deps
			[]
		);

		// ---- glass ---------------------------------------------------------------

		// One view and one body shape on the pane. Strict Mode's attach, detach,
		// attach ends with exactly one live view.
		useEffect(() => {
			if (!host || !canvas || !inner) return;
			const init = live.current;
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
			shapeRef.current = v.addShape(host, {
				kind: "body",
				radius,
				glow: init.glow,
				swell: false,
				press: false,
			});
			viewRef.current = v;
			setView(v);
			return () => {
				viewRef.current = null;
				shapeRef.current = null;
				setView(null);
				v.detach();
			};
		}, [host, canvas, inner, live]);

		useEffect(() => {
			view?.update({ tone, backdrop, reducedMotion });
		}, [view, tone, backdrop, reducedMotion]);

		useEffect(() => {
			shapeRef.current?.update({ glow });
		}, [view, glow]);

		if (!mounted) return null;

		const state = leaving ? "closing" : "open";
		return (
			<Portal>
				<div className="fancy-smoked-dialog-scrim" data-state={state} aria-hidden="true" />
				<div
					{...rest}
					ref={setPanelRef}
					id={ctx.contentId}
					role={ctx.alert ? "alertdialog" : "dialog"}
					aria-modal="true"
					aria-labelledby={ctx.titled ? ctx.titleId : undefined}
					aria-describedby={ctx.described ? ctx.descriptionId : undefined}
					tabIndex={-1}
					className="fancy-smoked-dialog-panel"
					data-state={state}
				>
					<div
						ref={hostRef}
						className={cn(
							"fancy-smoked-dialog relative isolate w-[calc(100vw-2rem)] max-w-md rounded-[28px]",
							className
						)}
						data-glass-host=""
						data-glass-tone={tone === "auto" ? undefined : tone}
					>
						<canvas
							ref={canvasRef}
							className="fancy-smoked-dialog-canvas"
							aria-hidden="true"
							data-glass-canvas=""
						/>
						<div ref={innerRef} className="fancy-smoked-dialog-inner">
							{children}
						</div>
					</div>
				</div>
			</Portal>
		);
	}
);

SmokedDialogContent.displayName = "SmokedDialogContent";
