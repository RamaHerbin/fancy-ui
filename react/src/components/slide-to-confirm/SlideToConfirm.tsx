import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { HTMLAttributes, KeyboardEvent, MouseEvent, PointerEvent } from "react";
import { cn } from "../../utils.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	attachGlass,
	type GlassBackdrop,
	type GlassShape,
	type GlassView,
	type GlassTone,
} from "../../internals/glass/glass-engine.js";
import {
	createSpring,
	snapSpring,
	stepSpring,
	type GlassSpring,
} from "../../internals/glass/glass-spring.js";
import {
	SLIDE_ARM_NUDGE,
	SLIDE_ARM_TIMEOUT,
	SLIDE_DRAG_SLOP,
	SLIDE_INSET,
	SLIDE_RETURN_SPRING,
	SLIDE_SEND_SPRING,
	slideDragOffset,
	slideLabelEdge,
	slideProgress,
	slideReduce,
	slideRelease,
	slideThreshold,
	slideThumbRect,
	slideTravel,
	type SlideToConfirmEvent,
	type SlideToConfirmState,
} from "./slide-to-confirm-core.js";
import "./slide-to-confirm.css";

export type { SlideToConfirmState };
export type SlideToConfirmBackdrop = GlassBackdrop;

/** What the `ref` of a SlideToConfirm gives: the track element and `reset()`. */
export interface SlideToConfirmHandle {
	/** Return to the start: clears the confirmation (and its hidden input). */
	reset: () => void;
	/** The track element (the labelled group). */
	readonly element: HTMLDivElement | null;
}

export interface SlideToConfirmProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"className" | "role" | "children"
> {
	/** What the control does, shown on the track and used as its accessible name. */
	label?: string;
	/** Shown and announced once confirmed. */
	confirmLabel?: string;
	/** Shown and announced after a first press of the thumb, until the second one. */
	armedLabel?: string;
	/** Called once, when the control confirms. */
	onConfirm?: () => void;
	/** Fraction of the travel past which a released drag confirms, 0.5..1. */
	threshold?: number;
	/** Form field name. A hidden input is rendered only once confirmed. */
	name?: string;
	/** Value of the hidden input. */
	value?: string;
	/**
	 * Submit the enclosing form once confirmed (with `requestSubmit`). While the form is
	 * invalid the control does not confirm: it returns to the start and the browser shows why.
	 */
	submitOnConfirm?: boolean;
	disabled?: boolean;
	/** Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * What the glass shows through: `"none"` (flat smoke), an `<img>` or `<canvas>` on the
	 * page (sampled where it sits), a detached image/canvas/bitmap, or a provider object.
	 */
	backdrop?: SlideToConfirmBackdrop;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** Additional CSS classes on the track. Set the width and corner radius here. */
	className?: string;
}

/** While dragging, the glass thumb tracks the DOM thumb this tightly (Hz, critically damped). */
const TRACK_FREQUENCY = 60;
/** How long the confirm flash stays lit before it fades, ms. */
const CONFIRM_LIGHT_MS = 260;

/** A touch more smoke than a card: the labels sit on it edge to edge. */
const GLASS_SMOKE = 0.66;
const GLASS_FROST = 0.5;

/** Calls `onChange` when a `dir` attribute changes on `el` or an ancestor. */
function observeDir(el: Element, onChange: () => void): MutationObserver | null {
	if (typeof MutationObserver === "undefined") return null;
	const mo = new MutationObserver((records) => {
		if (records.some((r) => r.target.contains(el))) onChange();
	});
	mo.observe(el.ownerDocument.documentElement, {
		attributes: true,
		attributeFilter: ["dir"],
		subtree: true,
	});
	return mo;
}

/**
 * SlideToConfirm - a glass track with a thumb you drag to confirm, or press
 * twice from the keyboard, drawn by the shared WebGL2 glass engine.
 *
 * Without WebGL2, on the server and before the first frame, a CSS glass shows.
 */
export const SlideToConfirm = forwardRef<SlideToConfirmHandle, SlideToConfirmProps>(
	function SlideToConfirm(
		{
			label = "Slide to confirm",
			confirmLabel = "Confirmed",
			armedLabel = "Press again to confirm",
			onConfirm,
			threshold = 0.9,
			name,
			value = "on",
			submitOnConfirm = false,
			disabled = false,
			glow = "violet",
			backdrop = "none",
			tone = "auto",
			className = "",
			...rest
		},
		forwardedRef
	) {
		const hostRef = useRef<HTMLDivElement | null>(null);
		const canvasRef = useRef<HTMLCanvasElement>(null);
		const thumbRef = useRef<HTMLButtonElement>(null);
		const labelRef = useRef<HTMLSpanElement>(null);
		const [view, setView] = useState<GlassView | null>(null);
		const lensRef = useRef<GlassShape | null>(null);
		const [phase, setPhase] = useState<SlideToConfirmState>("idle");
		// The state machine reads and writes the phase synchronously; the state
		// only drives the render.
		const phaseRef = useRef<SlideToConfirmState>("idle");
		const reducedMotion = useReducedMotion();

		const posRef = useRef<GlassSpring | null>(null);
		if (!posRef.current) posRef.current = createSpring(0, ...SLIDE_RETURN_SPRING);
		const pos = posRef.current;
		const travelRef = useRef(0);
		const rtlRef = useRef(false);
		const rafRef = useRef(0);
		const lastRef = useRef(0);
		const armTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
		const lightTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
		const submitPending = useRef(false);

		// Pointer bookkeeping. A press becomes a drag after SLIDE_DRAG_SLOP px.
		const pointerId = useRef<number | null>(null);
		const startX = useRef(0);
		const startOffset = useRef(0);
		const lastMove = useRef({ t: 0, x: 0 });
		const swallowClick = useRef(false);

		// Mount-time values and the latest render's closures, for code that
		// outlives a render (timers, the frame loop, the resize observer).
		const initRef = useLiveRef({ tone, backdrop, glow, reducedMotion });
		const live = useLiveRef({ reducedMotion, onConfirm, submitOnConfirm, disabled });
		const loopRef = useRef<(now: number) => void>(() => {});
		const disarmRef = useRef<() => void>(() => {});

		const confirmed = phase === "confirmed";
		const shown = phase === "confirmed" ? confirmLabel : phase === "armed" ? armedLabel : label;
		const status = phase === "confirmed" ? confirmLabel : phase === "armed" ? armedLabel : "";

		function measure(): void {
			const host = hostRef.current;
			const thumb = thumbRef.current;
			if (!host || !thumb) return;
			travelRef.current = slideTravel(host.offsetWidth, thumb.offsetWidth);
			rtlRef.current = getComputedStyle(host).direction === "rtl";
		}

		/**
		 * Re-read the track after its layout moved (a resize, a change of writing
		 * direction) and put the thumb and the lens back on it at once.
		 */
		function relayout(): void {
			measure();
			if (phaseRef.current === "confirmed") pos.target = travelRef.current;
			pos.value = Math.min(pos.value, travelRef.current);
			snapSpring(pos);
			paint();
			lensRef.current?.update({ rect: thumbRect(pos.value) });
		}

		function thumbRect(offset: number) {
			const host = hostRef.current;
			const thumb = thumbRef.current;
			return slideThumbRect(
				offset,
				{ width: host?.offsetWidth ?? 0, height: host?.offsetHeight ?? 0 },
				{ width: thumb?.offsetWidth ?? 0, height: thumb?.offsetHeight ?? 0 },
				rtlRef.current
			);
		}

		/** Write the DOM thumb and the label mask for the current offset. */
		function paint(): void {
			const thumb = thumbRef.current;
			const labelEl = labelRef.current;
			if (!thumb || !labelEl) return;
			const x = pos.value;
			const rtl = rtlRef.current;
			thumb.style.transform = Math.abs(x) > 0.01 ? `translate3d(${rtl ? -x : x}px, 0, 0)` : "";
			const dir = rtl ? "left" : "right";
			if (phaseRef.current === "confirmed") {
				// The confirmation sits behind the thumb at the end: it is revealed
				// as the thumb passes, never drawn over the glass.
				const lead = SLIDE_INSET + x;
				labelEl.style.maskImage = `linear-gradient(to ${dir}, #000 ${lead - 20}px, transparent ${lead + 4}px)`;
				labelEl.style.opacity = "";
			} else if (x > 0.5) {
				// The label is hidden under and behind the thumb, so it never shows
				// through the glass, and fades as the thumb nears the end.
				const edge = slideLabelEdge(x, thumb.offsetWidth);
				labelEl.style.maskImage = `linear-gradient(to ${dir}, transparent ${edge - 4}px, #000 ${edge + 20}px)`;
				labelEl.style.opacity = String(1 - 0.55 * slideProgress(x, travelRef.current));
			} else {
				labelEl.style.maskImage = "";
				labelEl.style.opacity = "";
			}
		}

		function stopLoop(): void {
			if (rafRef.current) cancelAnimationFrame(rafRef.current);
			rafRef.current = 0;
			lastRef.current = 0;
		}

		function loop(now: number): void {
			rafRef.current = 0;
			const dt = lastRef.current ? (now - lastRef.current) / 1000 : 1 / 60;
			lastRef.current = now;
			const moving = stepSpring(pos, dt);
			paint();
			if (moving) rafRef.current = requestAnimationFrame((t) => loopRef.current(t));
			else lastRef.current = 0;
		}
		loopRef.current = loop;

		/**
		 * Send the thumb to `offset` with a spring. The glass lens gets the same
		 * target and spring, so it moves with the DOM thumb; with reduced motion
		 * both jump.
		 */
		function moveTo(offset: number, spring: readonly [number, number], velocity?: number): void {
			measure();
			const target = Math.min(Math.max(offset, 0), travelRef.current);
			pos.target = target;
			pos.frequency = spring[0];
			pos.damping = spring[1];
			if (velocity !== undefined) pos.velocity = velocity;
			lensRef.current?.update({
				rect: thumbRect(target),
				layoutFrequency: spring[0],
				layoutDamping: spring[1],
			});
			if (live.current.reducedMotion) {
				stopLoop();
				snapSpring(pos);
				paint();
				return;
			}
			if (!rafRef.current) rafRef.current = requestAnimationFrame((t) => loopRef.current(t));
		}

		/** Light the thumb lens from its centre at `offset` (where it is headed). */
		function lightAt(offset: number, hold: boolean): void {
			const lens = lensRef.current;
			const host = hostRef.current;
			if (!lens || !host) return;
			const box = host.getBoundingClientRect();
			const r = thumbRect(offset);
			lens.press(box.left + r.x + r.width / 2, box.top + r.y + r.height / 2);
			clearTimeout(lightTimer.current);
			if (!hold)
				lightTimer.current = setTimeout(() => lensRef.current?.release(), CONFIRM_LIGHT_MS);
		}

		function send(event: SlideToConfirmEvent): SlideToConfirmState {
			const before = phaseRef.current;
			const next = slideReduce(before, event);
			phaseRef.current = next;
			setPhase(next);
			if (next !== "armed") clearTimeout(armTimer.current);
			if (before === "armed" && next !== "armed") {
				clearTimeout(lightTimer.current);
				lensRef.current?.release();
			}
			return next;
		}

		function confirm(velocity?: number): void {
			measure();
			moveTo(travelRef.current, SLIDE_SEND_SPRING, velocity);
			lightAt(travelRef.current, false);
			live.current.onConfirm?.();
			// The form is submitted by the effect below, once the hidden input
			// has rendered.
			if (live.current.submitOnConfirm) submitPending.current = true;
		}

		function disarm(): void {
			moveTo(0, SLIDE_RETURN_SPRING);
		}
		disarmRef.current = disarm;

		/**
		 * An armed thumb waits as long as it has focus, so a keyboard or screen
		 * reader user is never timed out; the timer runs only once focus is elsewhere.
		 */
		function startArmTimer(): void {
			clearTimeout(armTimer.current);
			const thumb = thumbRef.current;
			if (phaseRef.current !== "armed" || (thumb && document.activeElement === thumb)) return;
			armTimer.current = setTimeout(() => {
				if (send({ type: "timeout" }) === "idle") disarmRef.current();
			}, SLIDE_ARM_TIMEOUT);
		}

		/**
		 * With `submitOnConfirm`, an invalid form blocks the confirmation: nothing
		 * would be submitted, so nothing may say it was. The browser shows why.
		 */
		function blockedByForm(): boolean {
			if (!live.current.submitOnConfirm) return false;
			const form = hostRef.current?.closest("form");
			if (!form || form.checkValidity()) return false;
			form.reportValidity();
			return true;
		}

		function activate(): void {
			if (disabled || phaseRef.current === "confirmed" || phaseRef.current === "dragging") return;
			if (phaseRef.current === "armed" && blockedByForm()) {
				send({ type: "escape" });
				disarm();
				return;
			}
			const next = send({ type: "activate" });
			if (next === "armed") {
				measure();
				moveTo(travelRef.current * SLIDE_ARM_NUDGE, SLIDE_SEND_SPRING);
				lightAt(travelRef.current * SLIDE_ARM_NUDGE, true);
				startArmTimer();
			} else if (next === "confirmed") {
				confirm();
			}
		}

		function endPointer(): void {
			const thumb = thumbRef.current;
			const id = pointerId.current;
			if (id !== null && thumb?.hasPointerCapture?.(id)) thumb.releasePointerCapture(id);
			pointerId.current = null;
		}

		function reset(): void {
			endPointer();
			send({ type: "reset" });
			clearTimeout(lightTimer.current);
			lensRef.current?.release();
			moveTo(0, SLIDE_RETURN_SPRING);
		}

		const resetRef = useRef(reset);
		resetRef.current = reset;
		const relayoutRef = useRef(relayout);
		relayoutRef.current = relayout;
		useImperativeHandle(
			forwardedRef,
			() => ({
				reset: () => resetRef.current(),
				get element() {
					return hostRef.current;
				},
			}),
			[]
		);

		function handlePointerDown(event: PointerEvent<HTMLButtonElement>): void {
			swallowClick.current = false;
			if (disabled || phaseRef.current === "confirmed" || event.button !== 0) return;
			if (pointerId.current !== null) return;
			measure();
			pointerId.current = event.pointerId;
			startX.current = event.clientX;
			startOffset.current = pos.value;
			lastMove.current = { t: event.timeStamp, x: pos.value };
			thumbRef.current?.setPointerCapture?.(event.pointerId);
			lensRef.current?.press(event.clientX, event.clientY);
		}

		function handlePointerMove(event: PointerEvent<HTMLButtonElement>): void {
			if (event.pointerId !== pointerId.current) return;
			const dx = event.clientX - startX.current;
			if (phaseRef.current !== "dragging") {
				if (Math.abs(dx) < SLIDE_DRAG_SLOP) return;
				send({ type: "drag-start" });
				stopLoop();
				// The press light stays where it was lit; let it fade rather than
				// leave it behind the moving thumb.
				clearTimeout(lightTimer.current);
				lensRef.current?.release();
				lensRef.current?.hover(true);
			}
			const offset = slideDragOffset(startOffset.current, dx, travelRef.current, rtlRef.current);
			const dt = (event.timeStamp - lastMove.current.t) / 1000;
			pos.velocity = dt > 0 ? (offset - lastMove.current.x) / dt : pos.velocity;
			lastMove.current = { t: event.timeStamp, x: offset };
			pos.value = pos.target = offset;
			paint();
			lensRef.current?.update({
				rect: thumbRect(offset),
				layoutFrequency: TRACK_FREQUENCY,
				layoutDamping: 1,
			});
		}

		function handlePointerUp(event: PointerEvent<HTMLButtonElement>): void {
			if (event.pointerId !== pointerId.current) return;
			endPointer();
			if (phaseRef.current !== "dragging") {
				// A press without a drag: the click that follows arms or confirms.
				if (phaseRef.current !== "armed") lensRef.current?.release();
				return;
			}
			swallowClick.current = true;
			lensRef.current?.release();
			const cancelled = event.type === "pointercancel";
			const v = cancelled ? 0 : pos.velocity;
			let decision = cancelled
				? "return"
				: slideRelease(slideProgress(pos.value, travelRef.current), slideThreshold(threshold));
			if (decision === "confirm" && blockedByForm()) decision = "return";
			const next = send({ type: "drag-end", confirm: decision === "confirm" });
			if (next === "confirmed") confirm(v);
			else moveTo(0, SLIDE_RETURN_SPRING, v);
		}

		function handleClick(event: MouseEvent<HTMLButtonElement>): void {
			// A double click is one gesture: its second click must not confirm what
			// the first one armed.
			if (event.detail > 1) return;
			// The click a drag ends with is not an activation; one from the
			// keyboard (detail 0) always is.
			if (swallowClick.current && event.detail !== 0) {
				swallowClick.current = false;
				return;
			}
			swallowClick.current = false;
			activate();
		}

		function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
			// A held Enter repeats its click: only a fresh press may confirm.
			if (event.key === "Enter" && event.repeat) {
				event.preventDefault();
				return;
			}
			if (event.key !== "Escape") return;
			if (phaseRef.current === "dragging") {
				event.preventDefault();
				endPointer();
				swallowClick.current = true;
				lensRef.current?.release();
				send({ type: "escape" });
				moveTo(0, SLIDE_RETURN_SPRING);
			} else if (phaseRef.current === "armed") {
				event.preventDefault();
				send({ type: "escape" });
				disarm();
			}
		}

		// One view per mount: the track body and the thumb lens. The lens is
		// anchored on the decorative canvas, which takes no pointer events, so the
		// engine's own listeners never fire for it: the wrapper lights it itself
		// and an armed thumb stays lit until it disarms.
		useEffect(() => {
			const host = hostRef.current;
			const canvas = canvasRef.current;
			const thumb = thumbRef.current;
			if (!host || !canvas || !thumb) return;
			const init = initRef.current;
			const v = attachGlass({
				host,
				canvas,
				backdrop: init.backdrop,
				tone: init.tone,
				reducedMotion: init.reducedMotion,
				smoke: GLASS_SMOKE,
				frost: GLASS_FROST,
			});
			if (!v) return;
			measure();
			const radius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0;
			const thumbRadius = parseFloat(getComputedStyle(thumb).borderTopLeftRadius) || 0;
			v.addShape(null, { kind: "body", radius, swell: true, press: false, glow: init.glow });
			lensRef.current = v.addShape(canvas, {
				kind: "lens",
				radius: thumbRadius,
				glow: init.glow,
				swell: true,
				press: true,
				rect: thumbRect(pos.value),
				layoutFrequency: SLIDE_RETURN_SPRING[0],
				layoutDamping: SLIDE_RETURN_SPRING[1],
			});
			// A resize moves the end of the track: keep a confirmed thumb there.
			const resize =
				typeof ResizeObserver === "undefined"
					? null
					: new ResizeObserver(() => relayoutRef.current());
			resize?.observe(host);
			// A change of writing direction flips the track without resizing it.
			const dir = observeDir(host, () => relayoutRef.current());
			setView(v);
			return () => {
				resize?.disconnect();
				dir?.disconnect();
				setView(null);
				lensRef.current = null;
				v.detach();
			};
			// eslint-disable-next-line react-hooks/exhaustive-deps -- mount-time wiring; the helpers read refs only
		}, [initRef]);

		useEffect(() => {
			view?.update({ tone, backdrop, reducedMotion });
		}, [view, tone, backdrop, reducedMotion]);

		useEffect(() => {
			lensRef.current?.update({ glow });
		}, [view, glow]);

		// A native form reset clears the confirmation and its hidden input with
		// the rest of the form.
		useEffect(() => {
			const form = hostRef.current?.closest("form");
			if (!form) return;
			const onReset = () => resetRef.current();
			form.addEventListener("reset", onReset);
			return () => form.removeEventListener("reset", onReset);
		}, []);

		// Disabling mid-arm or mid-drag returns the thumb.
		useEffect(() => {
			if (!disabled) return;
			if (phaseRef.current === "armed" || phaseRef.current === "dragging") {
				endPointer();
				send({ type: "escape" });
				lensRef.current?.release();
				moveTo(0, SLIDE_RETURN_SPRING);
			}
			// eslint-disable-next-line react-hooks/exhaustive-deps -- runs on `disabled` only
		}, [disabled]);

		// Once confirmed, with the hidden input rendered, submit the enclosing form.
		useEffect(() => {
			if (phase !== "confirmed" || !submitPending.current) return;
			submitPending.current = false;
			hostRef.current?.closest("form")?.requestSubmit();
		}, [phase]);

		useEffect(
			() => () => {
				stopLoop();
				clearTimeout(armTimer.current);
				clearTimeout(lightTimer.current);
			},
			// eslint-disable-next-line react-hooks/exhaustive-deps -- unmount only; refs
			[]
		);

		return (
			<div
				ref={hostRef}
				{...rest}
				role="group"
				aria-label={label}
				aria-disabled={confirmed || disabled ? "true" : undefined}
				className={cn(
					"fancy-slide-to-confirm relative isolate flex h-14 w-full max-w-80 items-center rounded-full",
					className
				)}
				data-glass-host=""
				data-glass-tone={tone === "auto" ? undefined : tone}
				data-state={phase}
				data-disabled={disabled ? "" : undefined}
			>
				<canvas
					ref={canvasRef}
					className="fancy-slide-to-confirm-canvas"
					aria-hidden="true"
					data-glass-canvas=""
				/>
				<span
					ref={labelRef}
					className={cn(
						"fancy-slide-to-confirm-label pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-medium tracking-wide whitespace-nowrap select-none",
						confirmed ? "ps-6 pe-16" : "ps-16 pe-6"
					)}
					aria-hidden="true"
				>
					{shown}
				</span>
				<button
					ref={thumbRef}
					type="button"
					className="fancy-slide-to-confirm-thumb absolute start-1 top-1 inline-flex size-12 items-center justify-center rounded-full"
					aria-label={shown}
					aria-disabled={confirmed ? "true" : undefined}
					disabled={disabled}
					data-state={phase}
					onClick={handleClick}
					onKeyDown={handleKeyDown}
					onFocus={() => clearTimeout(armTimer.current)}
					onBlur={startArmTimer}
					onPointerDown={handlePointerDown}
					onPointerMove={handlePointerMove}
					onPointerUp={handlePointerUp}
					onPointerCancel={handlePointerUp}
					onPointerEnter={() => lensRef.current?.hover(true)}
					onPointerLeave={() => {
						if (phaseRef.current !== "dragging") lensRef.current?.hover(false);
					}}
					onLostPointerCapture={() => lensRef.current?.hover(false)}
				>
					{confirmed ? (
						<svg
							className="fancy-slide-to-confirm-icon"
							viewBox="0 0 24 24"
							width="20"
							height="20"
							aria-hidden="true"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							strokeLinecap="round"
							strokeLinejoin="round"
						>
							<path d="M5 12.5l4.5 4.5L19 7.5" />
						</svg>
					) : (
						<svg
							className="fancy-slide-to-confirm-icon fancy-slide-to-confirm-arrow"
							viewBox="0 0 24 24"
							width="20"
							height="20"
							aria-hidden="true"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							strokeLinecap="round"
							strokeLinejoin="round"
						>
							<path d="M5 12h13M13 6l6 6-6 6" />
						</svg>
					)}
				</button>
				<span className="sr-only" role="status">
					{status}
				</span>
				{confirmed && name ? <input type="hidden" name={name} value={value} /> : null}
			</div>
		);
	}
);

SlideToConfirm.displayName = "SlideToConfirm";
