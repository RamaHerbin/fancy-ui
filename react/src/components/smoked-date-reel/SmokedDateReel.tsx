import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes, KeyboardEvent, PointerEvent, ReactNode } from "react";
import { cn } from "../../utils.js";
import { formatISODate } from "../../internals/calendar-core.js";
import { useEventCallback } from "../../internals/dom/use-event-callback.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	attachGlass,
	resolveGlassHue,
	type GlassBackdropProvider,
	type GlassShape,
	type GlassTone,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import {
	REEL_DEFAULT_YEARS,
	REEL_ROW,
	clampParts,
	createReelMotion,
	dateOf,
	fieldBounds,
	fieldLabels,
	fieldName,
	fieldPage,
	fieldValue,
	fieldValueText,
	fieldValues,
	formatReelValue,
	matchTyped,
	parseReelValue,
	partsOf,
	reelDisplay,
	reelFields,
	reelGrab,
	reelIndex,
	reelRelease,
	reelSeek,
	reelVelocity,
	snapParts,
	stepReel,
	withField,
	type ReelField,
	type ReelMode,
	type ReelMotion,
	type ReelParts,
	type ReelSample,
} from "./smoked-date-reel-core.js";
import "./smoked-date-reel.css";

export type SmokedDateReelMode = ReelMode;

export interface SmokedDateReelProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"className" | "role" | "children" | "defaultValue" | "onChange"
> {
	/**
	 * Controlled value. A `Date`, or a string in the shape a form submits (`YYYY-MM-DD`,
	 * `HH:mm`, `YYYY-MM-DDTHH:mm`), read in local time. `null` shows the current date and
	 * submits nothing.
	 */
	value?: Date | string | null;
	/** Initial value when uncontrolled. */
	defaultValue?: Date | string | null;
	/** Called with the new value whenever a wheel lands on a new one, or a key moves it. */
	onValueChange?: (value: Date) => void;
	/** Which wheels: day, month and year; hours and minutes; or both. */
	mode?: SmokedDateReelMode;
	/** Earliest value, same shapes as `value`. In `time` mode only its time of day counts. */
	min?: Date | string | null;
	/** Latest value, same shapes as `value`. */
	max?: Date | string | null;
	/** Minutes between rows of the minute wheel, 1-30. */
	minuteStep?: number;
	/** BCP 47 locale for the order of the wheels, month names and wheel labels. */
	locale?: string;
	/** A 12-hour wheel and an AM/PM wheel instead of a 24-hour wheel. */
	hour12?: boolean;
	/** Blocks every wheel; a disabled reel submits nothing. */
	disabled?: boolean;
	/** Native `name`: a hidden field carries the value as a form submits it. */
	name?: string;
	/** A form submit is blocked until a value is picked. */
	required?: boolean;
	/** Light of the lens: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** Additional CSS classes on the outer group. */
	className?: string;
}

/** Rows a wheel renders either side of the one under the lens. */
const WINDOW = 4;
/** A press that moves less than this (px) is a tap on a row, not a drag. */
const TAP_SLOP = 5;
/** Typed characters gather into one search for this long, ms. */
const TYPE_RESET = 900;
/** A trackpad scroll that pauses this long (ms) lets the wheel settle. */
const WHEEL_IDLE = 110;
/** How long the lens holds its light after a wheel lands, ms. */
const LAND_GLOW = 160;
/** Padding between the glass frame and the wheels, CSS px. */
const FRAME_PAD = 8;

interface Column {
	field: ReelField;
	values: number[];
	labels: string[];
	index: number;
	bounds: [number, number];
	name: string;
	/** The longest label, rendered invisibly to size the wheel. */
	sizer: string;
}

interface Drag {
	field: ReelField;
	pointer: number;
	startY: number;
	startX: number;
	moved: boolean;
	samples: ReelSample[];
}

/** The value as a native date / time / datetime-local input submits it. */
function formString(d: Date | null, mode: ReelMode): string {
	if (!d) return "";
	const time = formatReelValue(partsOf(d), "time");
	return mode === "date"
		? formatISODate(d)
		: mode === "time"
			? time
			: `${formatISODate(d)}T${time}`;
}

const rangeKey = (v: Date | string | null | undefined): string =>
	v instanceof Date ? `d${v.getTime()}` : v == null ? "" : `s${v}`;

/**
 * aria-valuenow / min / max: months from 1. A 12-hour wheel runs 12, 1 … 11,
 * so it reports 12 as 0 and the number rises with ArrowUp; aria-valuetext
 * carries the hour as it is said.
 */
function spoken(col: Column, index: number, hour12: boolean): number {
	const v = col.values[index] ?? 0;
	if (col.field === "hour" && hour12) return v % 12;
	return col.field === "month" ? v + 1 : v;
}

/**
 * SmokedDateReel - date and time wheels behind a smoked-glass lens.
 *
 * Wheels follow a flick with friction and land exactly on a row; the lens is
 * drawn by the shared glass engine. Without WebGL2, on the server and before
 * the first frame, a CSS frame and lens show instead.
 */
export const SmokedDateReel = forwardRef<HTMLDivElement, SmokedDateReelProps>(
	function SmokedDateReel(
		{
			value,
			defaultValue = null,
			onValueChange,
			mode = "date",
			min,
			max,
			minuteStep = 1,
			locale,
			hour12 = false,
			disabled = false,
			name,
			required = false,
			glow = "violet",
			tone = "auto",
			className,
			style,
			...rest
		},
		forwardedRef
	) {
		const reduced = useReducedMotion();
		const reducedRef = useLiveRef(reduced);
		const isControlled = value !== undefined;
		const [internal, setInternal] = useState<Date | string | null>(defaultValue);
		const current = isControlled ? value : internal;
		const currentRef = useLiveRef(current);

		const minKey = rangeKey(min);
		const maxKey = rangeKey(max);
		const minParts = useMemo(() => {
			const d = parseReelValue(min);
			return d ? partsOf(d) : null;
			// eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the value, not the identity
		}, [minKey]);
		const maxParts = useMemo(() => {
			const d = parseReelValue(max);
			return d ? partsOf(d) : null;
			// eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the value, not the identity
		}, [maxKey]);
		const fields = useMemo(() => reelFields(mode, locale, hour12), [mode, locale, hour12]);

		/** The value the wheels show: the bound one, or the current date while there is none. */
		const seedParts = (from: Date | string | null | undefined = currentRef.current): ReelParts => {
			const d = parseReelValue(from) ?? new Date();
			return clampParts(snapParts(partsOf(d), mode, minuteStep), mode, minParts, maxParts);
		};
		const seedRef = useLiveRef(seedParts);
		const [parts, setParts] = useState<ReelParts>(() => seedParts(current));
		const partsRef = useRef(parts);

		const options = useMemo(
			() => ({
				hour12,
				minuteStep,
				years: [
					Math.min(minParts?.year ?? REEL_DEFAULT_YEARS[0], parts.year),
					Math.max(maxParts?.year ?? REEL_DEFAULT_YEARS[1], parts.year),
				] as [number, number],
			}),
			[hour12, minuteStep, minParts, maxParts, parts.year]
		);
		const optionsRef = useLiveRef(options);

		const columns: Column[] = useMemo(
			() =>
				fields.map((field) => {
					const values = fieldValues(field, parts, options);
					const labels = fieldLabels(field, values, locale);
					const index = Math.max(0, values.indexOf(fieldValue(field, parts, options)));
					return {
						field,
						values,
						labels,
						index,
						bounds: fieldBounds(field, parts, mode, minParts, maxParts, options),
						name: fieldName(field, locale),
						sizer: labels.reduce((a, b) => (b.length > a.length ? b : a), ""),
					};
				}),
			[fields, parts, options, locale, mode, minParts, maxParts]
		);
		const columnsRef = useLiveRef(columns);

		const formValue = formString(parseReelValue(current), mode);

		const glowRgb = useMemo(
			() =>
				resolveGlassHue(glow)
					.map((c) => Math.round(c * 255))
					.join(" "),
			[glow]
		);
		const glowRgbRef = useLiveRef(glowRgb);

		// ---- value sync --------------------------------------------------------------

		const lastKeyRef = useRef("");
		const syncKey = (() => {
			const d = parseReelValue(current);
			return d ? String(d.getTime()) : "";
		})();
		const firstSync = useRef(true);
		// A bound value changed from outside: the wheels move to it.
		useEffect(() => {
			if (firstSync.current) {
				firstSync.current = false;
				lastKeyRef.current = syncKey;
			} else {
				if (syncKey === lastKeyRef.current) return;
				lastKeyRef.current = syncKey;
				const next = seedParts();
				partsRef.current = next;
				setParts(next);
			}
			// A value off the minute step is written back as the wheel shows it.
			const d = parseReelValue(currentRef.current);
			if (d) {
				const raw = partsOf(d);
				if (snapParts(raw, mode, minuteStep) !== raw) commit(partsRef.current);
			}
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, [syncKey]);

		/** Show `next` (on the minute step, clamped) and, when `emit`, write it to the value. */
		const commit = useEventCallback((next: ReelParts, emit = true): void => {
			const clamped = clampParts(snapParts(next, mode, minuteStep), mode, minParts, maxParts);
			partsRef.current = clamped;
			setParts(clamped);
			if (!emit) return;
			const date = dateOf(clamped);
			const prev = parseReelValue(currentRef.current);
			lastKeyRef.current = String(date.getTime());
			if (prev && prev.getTime() === date.getTime()) return;
			if (!isControlled) setInternal(date);
			onValueChange?.(date);
		});

		// min, max, mode or the minute step changed: what is shown is kept inside the
		// range and on the step.
		useEffect(() => {
			const next = clampParts(
				snapParts(partsRef.current, mode, minuteStep),
				mode,
				minParts,
				maxParts
			);
			if (next !== partsRef.current) commit(next, !!parseReelValue(currentRef.current));
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, [minParts, maxParts, mode, minuteStep]);

		/** Pick the row at `index` on a field's wheel (clamped into its bounds). */
		const choose = useEventCallback((field: ReelField, index: number): void => {
			const col = columnsRef.current.find((c) => c.field === field);
			if (!col || col.bounds[0] < 0) return;
			const i = Math.min(col.bounds[1], Math.max(col.bounds[0], index));
			commit(withField(partsRef.current, field, col.values[i]!, optionsRef.current));
		});

		// ---- wheels ------------------------------------------------------------------

		const motions = useRef(new Map<ReelField, ReelMotion>());
		/** Shown position of every wheel, in rows. */
		const [pos, setPos] = useState<Record<string, number>>({});
		const raf = useRef(0);
		const lastFrame = useRef(0);
		/** Wheels that land after a gesture light the lens once they rest. */
		const landing = useRef(new Set<ReelField>());
		const wheels = useRef<Record<string, HTMLElement | null>>({});

		const motionOf = (field: ReelField, index: number): ReelMotion => {
			let m = motions.current.get(field);
			if (!m) {
				m = createReelMotion(index, REEL_ROW);
				motions.current.set(field, m);
			}
			return m;
		};

		const show = (field: ReelField): void => {
			const m = motions.current.get(field);
			if (!m) return;
			const count = columnsRef.current.find((c) => c.field === field)?.values.length ?? 1;
			const p = reelDisplay(m.x, count, REEL_ROW) / REEL_ROW;
			setPos((prev) => (prev[field] === p ? prev : { ...prev, [field]: p }));
		};

		// ---- glass -------------------------------------------------------------------

		const hostRef = useRef<HTMLDivElement | null>(null);
		const canvasRef = useRef<HTMLCanvasElement>(null);
		const innerRef = useRef<HTMLDivElement>(null);
		const viewRef = useRef<GlassView | null>(null);
		const lensRef = useRef<GlassShape | null>(null);
		const bodyRef = useRef<GlassShape | null>(null);
		const invalidateRef = useRef<(() => void) | null>(null);
		const lensTimer = useRef(0);
		const [held, setHeld] = useState(false);

		const lightLens = (field: ReelField): void => {
			const lens = lensRef.current;
			if (!lens || reducedRef.current) return;
			const r = wheels.current[field]?.getBoundingClientRect();
			if (r) lens.press(r.left + r.width / 2, r.top + r.height / 2);
			else lens.press();
			clearTimeout(lensTimer.current);
			lensTimer.current = window.setTimeout(() => lensRef.current?.release(), LAND_GLOW);
		};

		const frame = useEventCallback((now: number): void => {
			raf.current = 0;
			const dt = lastFrame.current ? (now - lastFrame.current) / 1000 : 1 / 60;
			lastFrame.current = now;
			let moving = false;
			for (const [field, m] of motions.current) {
				const wasMoving = m.phase === "glide" || m.phase === "snap";
				if (stepReel(m, dt)) moving = true;
				else if (wasMoving && landing.current.has(field)) {
					landing.current.delete(field);
					lightLens(field);
				}
				show(field);
			}
			if (moving) raf.current = requestAnimationFrame((t) => frame(t));
			else lastFrame.current = 0;
		});

		const kick = (): void => {
			if (!raf.current && typeof requestAnimationFrame !== "undefined")
				raf.current = requestAnimationFrame((t) => frame(t));
		};

		useEffect(
			() => () => {
				if (raf.current) cancelAnimationFrame(raf.current);
				raf.current = 0;
				lastFrame.current = 0;
			},
			[]
		);

		// Every wheel follows the value shown, whoever changed it.
		const seekSig = columns.map((c) => `${c.field}:${c.index}`).join("|");
		useEffect(() => {
			const animate = !reducedRef.current;
			for (const c of columnsRef.current) {
				const m = motionOf(c.field, c.index);
				if (m.phase === "drag") continue;
				if (Math.abs(m.target - c.index * REEL_ROW) > 0.01 || m.phase === "rest") {
					reelSeek(m, c.index, animate && m.x !== c.index * REEL_ROW, REEL_ROW);
				}
				show(c.field);
			}
			const gone: string[] = [];
			for (const field of [...motions.current.keys()]) {
				if (!fields.includes(field)) {
					motions.current.delete(field);
					gone.push(field);
				}
			}
			if (gone.length)
				setPos((prev) => {
					const next = { ...prev };
					for (const f of gone) delete next[f];
					return next;
				});
			kick();
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, [seekSig, fields]);

		const boxes = () => {
			const w = hostRef.current?.offsetWidth ?? 0;
			const h = hostRef.current?.offsetHeight ?? 0;
			return {
				body: { x: 0, y: 0, width: w, height: h },
				lens: {
					x: FRAME_PAD - 2,
					y: h / 2 - REEL_ROW / 2 - 4,
					width: Math.max(0, w - 2 * (FRAME_PAD - 2)),
					height: REEL_ROW + 8,
				},
			};
		};

		// One view per mount: a body and a lens. The engine keeps its context across
		// detach, so Strict Mode's attach, detach, attach ends with one live view.
		const initRef = useLiveRef({ glow, tone, reduced });
		useEffect(() => {
			const host = hostRef.current;
			const canvas = canvasRef.current;
			const inner = innerRef.current;
			if (!host || !canvas || !inner) return;
			// A soft band of the glow hue painted under the lens row: the lens bends it,
			// the frame's bevel carries a breath of it.
			const backdrop: GlassBackdropProvider = {
				paint(target, rect, scale) {
					const x = target.getContext("2d");
					if (!x) return false;
					const hr = host.getBoundingClientRect();
					const ox = hr.left + window.scrollX - rect.x;
					const oy = hr.top + window.scrollY - rect.y;
					x.setTransform(scale, 0, 0, scale, ox * scale, oy * scale);
					const { lens: l } = boxes();
					const cy = l.y + l.height / 2;
					const rgb = glowRgbRef.current;
					const g = x.createLinearGradient(0, cy - l.height, 0, cy + l.height);
					g.addColorStop(0, `rgb(${rgb} / 0)`);
					g.addColorStop(0.5, `rgb(${rgb} / 0.5)`);
					g.addColorStop(1, `rgb(${rgb} / 0)`);
					x.fillStyle = g;
					x.fillRect(l.x - 12, cy - l.height, l.width + 24, l.height * 2);
					return true;
				},
				subscribe(fn) {
					invalidateRef.current = fn;
					return () => {
						if (invalidateRef.current === fn) invalidateRef.current = null;
					};
				},
			};
			const v = attachGlass({
				tone: initRef.current.tone,
				toneFrom: "page",
				host,
				canvas,
				inner,
				backdrop,
				frost: 0.6,
				reducedMotion: initRef.current.reduced,
			});
			if (!v) return;
			const b = boxes();
			bodyRef.current = v.addShape(canvas, {
				kind: "body",
				radius: 22,
				swell: false,
				press: false,
				rect: b.body,
			});
			lensRef.current = v.addShape(canvas, {
				kind: "lens",
				radius: 12,
				glow: initRef.current.glow,
				swell: true,
				press: true,
				rect: b.lens,
			});
			viewRef.current = v;
			const relayout = () => {
				const nb = boxes();
				bodyRef.current?.update({ rect: nb.body });
				lensRef.current?.update({ rect: nb.lens });
				invalidateRef.current?.();
			};
			const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(relayout);
			resize?.observe(host);
			return () => {
				resize?.disconnect();
				clearTimeout(lensTimer.current);
				viewRef.current = null;
				bodyRef.current = null;
				lensRef.current = null;
				v.detach();
			};
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, []);

		useEffect(() => {
			viewRef.current?.update({ tone, reducedMotion: reduced });
		}, [tone, reduced]);

		useEffect(() => {
			lensRef.current?.update({ glow });
			invalidateRef.current?.();
		}, [glow, glowRgb]);

		// The lens swells while a wheel is held.
		useEffect(() => {
			if (viewRef.current) lensRef.current?.hover(held);
		}, [held]);

		// ---- input -------------------------------------------------------------------

		const dragRef = useRef<Drag | null>(null);
		const disabledRef = useLiveRef(disabled);

		const onPointerDown = (event: PointerEvent<HTMLDivElement>, col: Column): void => {
			if (disabled || (event.pointerType === "mouse" && event.button !== 0)) return;
			const el = event.currentTarget;
			el.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
			el.setPointerCapture?.(event.pointerId);
			const m = motionOf(col.field, col.index);
			reelGrab(m, col.values.length, REEL_ROW);
			landing.current.delete(col.field);
			dragRef.current = {
				field: col.field,
				pointer: event.pointerId,
				startY: event.clientY,
				startX: m.x,
				moved: false,
				samples: [{ t: event.timeStamp, y: event.clientY }],
			};
			setHeld(true);
			event.preventDefault();
		};

		const onPointerMove = (event: PointerEvent<HTMLDivElement>, col: Column): void => {
			const drag = dragRef.current;
			if (!drag || drag.pointer !== event.pointerId || drag.field !== col.field) return;
			const dy = event.clientY - drag.startY;
			if (Math.abs(dy) > TAP_SLOP) drag.moved = true;
			const m = motionOf(col.field, col.index);
			m.x = drag.startX - dy;
			drag.samples.push({ t: event.timeStamp, y: event.clientY });
			if (drag.samples.length > 12) drag.samples.shift();
			show(col.field);
		};

		const onPointerUp = (event: PointerEvent<HTMLDivElement>, col: Column, cancelled = false) => {
			const d = dragRef.current;
			if (!d || d.pointer !== event.pointerId || d.field !== col.field) return;
			dragRef.current = null;
			setHeld(false);
			const m = motionOf(col.field, col.index);
			const count = col.values.length;
			let index: number;
			if (!d.moved && !cancelled) {
				// A tap on a row above or below the lens picks that row.
				const r = event.currentTarget.getBoundingClientRect();
				const offset = Math.round((event.clientY - (r.top + r.height / 2)) / REEL_ROW);
				index = reelIndex(m.x + offset * REEL_ROW, count, REEL_ROW);
				reelSeek(m, index, !reducedRef.current, REEL_ROW);
			} else {
				const v = cancelled ? 0 : -reelVelocity(d.samples, event.timeStamp);
				index = reelRelease(m, v, count, REEL_ROW);
				const [lo, hi] = col.bounds;
				if (lo >= 0 && (index < lo || index > hi)) {
					index = Math.min(hi, Math.max(lo, index));
					reelSeek(m, index, true, REEL_ROW);
				}
				if (reducedRef.current) reelSeek(m, index, false, REEL_ROW);
			}
			landing.current.add(col.field);
			choose(col.field, index);
			show(col.field);
			kick();
		};

		// Wheel and trackpad scrolling. Attached by hand: it must be able to cancel
		// the page scroll, and React's wheel listener is passive.
		useEffect(() => {
			const h = hostRef.current;
			if (!h) return;
			let timer = 0;
			const onWheel = (event: WheelEvent) => {
				const el = (event.target as Element | null)?.closest?.("[data-reel-field]");
				if (!el || disabledRef.current) return;
				const field = el.getAttribute("data-reel-field") as ReelField;
				const col = columnsRef.current.find((c) => c.field === field);
				if (!col || dragRef.current) return;
				event.preventDefault();
				const m = motionOf(field, col.index);
				const lines = event.deltaMode === 1 ? REEL_ROW : event.deltaMode === 2 ? REEL_ROW * 5 : 1;
				const dy = event.deltaY * lines;
				if (!dy) return;
				// A mouse wheel clicks by whole notches: one row each.
				const notch =
					event.deltaMode !== 0 || (Math.abs(event.deltaY) >= 50 && Number.isInteger(event.deltaY));
				if (notch) {
					const from = m.phase === "rest" ? col.index : reelIndex(m.target, col.values.length);
					landing.current.add(field);
					choose(field, from + Math.sign(dy));
					return;
				}
				if (m.phase !== "drag") reelGrab(m, col.values.length, REEL_ROW);
				m.x += dy;
				show(field);
				setHeld(true);
				clearTimeout(timer);
				timer = window.setTimeout(() => {
					setHeld(false);
					const c = columnsRef.current.find((x) => x.field === field);
					if (!c) return;
					let index = reelRelease(m, 0, c.values.length, REEL_ROW);
					const [lo, hi] = c.bounds;
					if (lo >= 0) index = Math.min(hi, Math.max(lo, index));
					reelSeek(m, index, !reducedRef.current, REEL_ROW);
					landing.current.add(field);
					choose(field, index);
					kick();
				}, WHEEL_IDLE);
			};
			h.addEventListener("wheel", onWheel, { passive: false });
			return () => {
				clearTimeout(timer);
				h.removeEventListener("wheel", onWheel);
			};
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, []);

		/** What was typed, on which wheel: typing on another wheel starts afresh. */
		const typed = useRef<{ text: string; at: number; field: ReelField | null }>({
			text: "",
			at: 0,
			field: null,
		});

		const onKeyDown = (event: KeyboardEvent<HTMLDivElement>, col: Column): void => {
			if (disabled || event.altKey || event.ctrlKey || event.metaKey) return;
			const [lo, hi] = col.bounds;
			if (lo < 0) return;
			const page = fieldPage(col.field, options);
			let index: number | null = null;
			switch (event.key) {
				case "ArrowUp":
					index = col.index + 1;
					break;
				case "ArrowDown":
					index = col.index - 1;
					break;
				case "PageUp":
					index = col.index + page;
					break;
				case "PageDown":
					index = col.index - page;
					break;
				case "Home":
					index = lo;
					break;
				case "End":
					index = hi;
					break;
				default:
					if (event.key.length === 1 && /[\p{L}\p{N}]/u.test(event.key)) {
						const now = event.timeStamp;
						const t = typed.current;
						const fresh = now - t.at > TYPE_RESET || t.field !== col.field;
						t.text = fresh ? event.key : t.text + event.key;
						t.at = now;
						t.field = col.field;
						let i = matchTyped(t.text, col.values, col.labels, col.field);
						if (i < 0) {
							t.text = event.key;
							i = matchTyped(t.text, col.values, col.labels, col.field);
						}
						if (i >= 0) index = i;
						else return;
					} else return;
			}
			event.preventDefault();
			landing.current.add(col.field);
			choose(col.field, Math.min(hi, Math.max(lo, index)));
		};

		// ---- form --------------------------------------------------------------------

		const fieldRef = useRef<HTMLInputElement | null>(null);
		// Read once, on the first render: a null start is kept as null.
		const initialValue = useRef<Date | null | undefined>(undefined);
		if (initialValue.current === undefined) {
			const d = parseReelValue(current);
			initialValue.current = d ? new Date(d) : null;
		}
		const hasField = !!(name || required);
		const onValueChangeRef = useLiveRef(onValueChange);

		// A form reset puts the reel back on the value it was created with. The
		// browser clears the field after the reset event, so the value is put back
		// once the reset has run.
		useEffect(() => {
			const input = fieldRef.current;
			const form = input?.form;
			if (!input || !form) return;
			let timer = 0;
			const onReset = () => {
				clearTimeout(timer);
				timer = window.setTimeout(() => {
					const back = initialValue.current ? new Date(initialValue.current) : null;
					lastKeyRef.current = "";
					if (!isControlledRef.current) setInternal(back);
					if (back) onValueChangeRef.current?.(back);
					else if (!isControlledRef.current) {
						// Back to no value: the key does not change, so the wheels are put back here.
						const seed = seedRef.current(null);
						partsRef.current = seed;
						setParts(seed);
					}
					input.value = formString(back, modeRef.current);
				}, 0);
			};
			form.addEventListener("reset", onReset);
			return () => {
				clearTimeout(timer);
				form.removeEventListener("reset", onReset);
			};
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, [hasField]);
		const isControlledRef = useLiveRef(isControlled);
		const modeRef = useLiveRef(mode);

		const rowsOf = (col: Column): number[] => {
			const centre = Math.round(pos[col.field] ?? col.index);
			const from = Math.max(0, centre - WINDOW);
			const to = Math.min(col.values.length - 1, centre + WINDOW);
			const out: number[] = [];
			for (let i = from; i <= to; i++) out.push(i);
			return out;
		};

		return (
			<div
				ref={forwardedRef}
				{...rest}
				className={cn("fancy-smoked-date-reel", disabled && "opacity-50", className)}
				role="group"
				data-mode={mode}
				data-held={held ? "" : undefined}
				data-disabled={disabled ? "" : undefined}
				style={{ ...style, "--fancy-smoked-date-reel-glow": `rgb(${glowRgb})` } as CSSProperties}
			>
				<div
					ref={hostRef}
					className="fancy-smoked-date-reel-glass"
					data-glass-host=""
					data-glass-tone={tone === "auto" ? undefined : tone}
				>
					<canvas
						ref={canvasRef}
						className="fancy-smoked-date-reel-canvas"
						aria-hidden="true"
						data-glass-canvas=""
					/>
					<span className="fancy-smoked-date-reel-lens" aria-hidden="true" />
					<div ref={innerRef} className="fancy-smoked-date-reel-inner">
						{columns.map((col, c) => (
							<WheelFragment
								key={col.field}
								gap={c > 0 && col.field === "hour" && mode === "datetime"}
							>
								<div
									ref={(el) => {
										wheels.current[col.field] = el;
									}}
									className="fancy-smoked-date-reel-wheel"
									role="spinbutton"
									tabIndex={disabled ? -1 : 0}
									aria-label={col.name}
									aria-valuenow={spoken(col, col.index, hour12)}
									aria-valuetext={fieldValueText(col.field, col.values[col.index] ?? 0, locale)}
									aria-valuemin={spoken(col, Math.max(0, col.bounds[0]), hour12)}
									aria-valuemax={spoken(col, Math.max(0, col.bounds[1]), hour12)}
									aria-disabled={disabled ? "true" : undefined}
									aria-required={required ? "true" : undefined}
									data-reel-field={col.field}
									style={{ "--fancy-reel-pos": pos[col.field] ?? col.index } as CSSProperties}
									onPointerDown={(e) => onPointerDown(e, col)}
									onPointerMove={(e) => onPointerMove(e, col)}
									onPointerUp={(e) => onPointerUp(e, col)}
									onPointerCancel={(e) => onPointerUp(e, col, true)}
									onLostPointerCapture={(e) => onPointerUp(e, col, true)}
									onKeyDown={(e) => onKeyDown(e, col)}
								>
									<span className="fancy-smoked-date-reel-sizer" aria-hidden="true">
										{col.sizer}
									</span>
									<span className="fancy-smoked-date-reel-rows" aria-hidden="true">
										{rowsOf(col).map((i) => (
											<span
												key={i}
												className="fancy-smoked-date-reel-row"
												style={{ "--fancy-reel-i": i } as CSSProperties}
												data-out={i < col.bounds[0] || i > col.bounds[1] ? "" : undefined}
												data-selected={i === col.index ? "" : undefined}
											>
												{col.labels[i]}
											</span>
										))}
									</span>
								</div>
							</WheelFragment>
						))}
					</div>
				</div>
				{hasField && (
					// The form value, as a native date / time / datetime-local input submits it. A
					// text input rather than a hidden one, so `required` blocks a submit; out of
					// the tab order and hidden from assistive tech, the wheels carry the value.
					<input
						ref={fieldRef}
						className="fancy-smoked-date-reel-field"
						type="text"
						tabIndex={-1}
						aria-hidden="true"
						name={name}
						required={required}
						disabled={disabled}
						value={formValue}
						onChange={noop}
						onInvalid={() => wheels.current[columns[0]?.field ?? "day"]?.focus()}
					/>
				)}
			</div>
		);
	}
);

SmokedDateReel.displayName = "SmokedDateReel";

function noop(): void {}

/** A wheel, preceded by the gap between the date wheels and the time wheels. */
function WheelFragment({ gap, children }: { gap: boolean; children: ReactNode }) {
	return (
		<>
			{gap && <span className="fancy-smoked-date-reel-gap" aria-hidden="true" />}
			{children}
		</>
	);
}
