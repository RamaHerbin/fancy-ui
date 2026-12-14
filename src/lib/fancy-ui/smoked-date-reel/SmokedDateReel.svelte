<script lang="ts" module>
	import type { GlassTone } from "../_internals/glass/glass-engine.js";
	import type { HTMLAttributes } from "svelte/elements";
	import type { ReelMode } from "./smoked-date-reel-core.js";

	interface BaseProps {
		/**
		 * Current value; bindable. A `Date`, or a string in the shape a form
		 * submits (`YYYY-MM-DD`, `HH:mm`, `YYYY-MM-DDTHH:mm`), read in local time.
		 * Written back as a `Date`. `null` shows the current date and submits nothing.
		 */
		value?: Date | string | null;
		/** Called with the new value whenever a wheel lands on a new one, or a key moves it. */
		onValueChange?: (value: Date) => void;
		/** Which wheels: day, month and year; hours and minutes; or both. */
		mode?: ReelMode;
		/** Earliest value, same shapes as `value`. In `time` mode only its time of day counts. */
		min?: Date | string | null;
		/** Latest value, same shapes as `value`. */
		max?: Date | string | null;
		/** Minutes between rows of the minute wheel, 1–30. */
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
		/** Additional CSS classes on the glass frame. */
		class?: string;
		/** Reference to the glass frame (the `role="group"` element). */
		ref?: HTMLDivElement | null;
	}

	export type SmokedDateReelProps = BaseProps &
		Omit<HTMLAttributes<HTMLDivElement>, keyof BaseProps | "role" | "children">;
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { formatISODate } from "../_internals/calendar-core.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		attachGlass,
		resolveGlassHue,
		type GlassBackdropProvider,
		type GlassShape,
		type GlassView,
	} from "../_internals/glass/glass-engine.js";
	import {
		REEL_DEFAULT_YEARS,
		REEL_ROW,
		REEL_VISIBLE_ROWS,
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
		type ReelMotion,
		type ReelParts,
		type ReelSample,
	} from "./smoked-date-reel-core.js";

	let {
		value = $bindable(null),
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
		class: className,
		ref = $bindable(null),
		...rest
	}: SmokedDateReelProps = $props();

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

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	const minParts = $derived.by(() => {
		const d = parseReelValue(min);
		return d ? partsOf(d) : null;
	});
	const maxParts = $derived.by(() => {
		const d = parseReelValue(max);
		return d ? partsOf(d) : null;
	});
	const fields = $derived(reelFields(mode, locale, hour12));

	/** The value the wheels show: the bound one, or the current date while there is none. */
	function seedParts(): ReelParts {
		const d = parseReelValue(value) ?? new Date();
		return clampParts(snapParts(partsOf(d), mode, minuteStep), mode, minParts, maxParts);
	}
	let parts: ReelParts = $state(untrack(seedParts));

	const years = $derived.by((): [number, number] => {
		const lo = Math.min(minParts?.year ?? REEL_DEFAULT_YEARS[0], parts.year);
		const hi = Math.max(maxParts?.year ?? REEL_DEFAULT_YEARS[1], parts.year);
		return [lo, hi];
	});
	const options = $derived({ hour12, minuteStep, years });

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

	const columns: Column[] = $derived(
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
		})
	);

	const formValue = $derived.by(() => {
		const d = parseReelValue(value);
		if (!d) return "";
		const p = partsOf(d);
		// Dates go through the shared calendar formatter, as DatePicker's do.
		return mode === "date"
			? formatISODate(d)
			: mode === "time"
				? formatReelValue(p, "time")
				: `${formatISODate(d)}T${formatReelValue(p, "time")}`;
	});

	const glowRgb = $derived(
		resolveGlassHue(glow)
			.map((c) => Math.round(c * 255))
			.join(" ")
	);

	// ---- wheels ----------------------------------------------------------------------

	const motions = new Map<ReelField, ReelMotion>();
	/** Shown position of every wheel, in rows. */
	let pos: Record<string, number> = $state({});
	let raf = 0;
	let last = 0;

	function motionOf(field: ReelField, index: number): ReelMotion {
		let m = motions.get(field);
		if (!m) {
			m = createReelMotion(index, REEL_ROW);
			motions.set(field, m);
		}
		return m;
	}

	function countOf(field: ReelField): number {
		return columns.find((c) => c.field === field)?.values.length ?? 1;
	}

	function show(field: ReelField): void {
		const m = motions.get(field);
		if (m) pos[field] = reelDisplay(m.x, countOf(field), REEL_ROW) / REEL_ROW;
	}

	function frame(now: number): void {
		raf = 0;
		const dt = last ? (now - last) / 1000 : 1 / 60;
		last = now;
		let moving = false;
		for (const [field, m] of motions) {
			const wasMoving = m.phase === "glide" || m.phase === "snap";
			if (stepReel(m, dt)) moving = true;
			else if (wasMoving && landing.has(field)) {
				landing.delete(field);
				lightLens(field);
			}
			show(field);
		}
		if (moving) raf = requestAnimationFrame(frame);
		else last = 0;
	}

	function kick(): void {
		if (!raf && typeof requestAnimationFrame !== "undefined") raf = requestAnimationFrame(frame);
	}

	$effect(() => () => {
		if (raf) cancelAnimationFrame(raf);
		raf = 0;
	});

	/** Wheels that land after a gesture light the lens once they rest. */
	const landing = new Set<ReelField>();

	// Every wheel follows the value shown, whoever changed it.
	$effect(() => {
		const targets = columns.map((c) => [c.field, c.index] as const);
		untrack(() => {
			const animate = !reduced.current;
			for (const [field, index] of targets) {
				const m = motionOf(field, index);
				if (m.phase === "drag") continue;
				if (Math.abs(m.target - index * REEL_ROW) > 0.01 || m.phase === "rest") {
					reelSeek(m, index, animate && m.x !== index * REEL_ROW, REEL_ROW);
				}
				show(field);
			}
			for (const field of [...motions.keys()]) {
				if (!fields.includes(field)) {
					motions.delete(field);
					delete pos[field];
				}
			}
			kick();
		});
	});

	// A bound value changed from outside: the wheels move to it.
	let lastKey = "";
	$effect(() => {
		const d = parseReelValue(value);
		const key = d ? String(d.getTime()) : "";
		if (key === untrack(() => lastKey)) return;
		lastKey = key;
		untrack(() => {
			parts = seedParts();
			// A value off the minute step is written back as the wheel shows it.
			if (d) {
				const raw = partsOf(d);
				if (snapParts(raw, mode, minuteStep) !== raw) commit(parts);
			}
		});
	});

	// min, max, mode or the minute step changed: what is shown is kept inside the
	// range and on the step.
	$effect(() => {
		const lo = minParts;
		const hi = maxParts;
		const m = mode;
		const step = minuteStep;
		untrack(() => {
			const next = clampParts(snapParts(parts, m, step), m, lo, hi);
			if (next !== parts) commit(next, !!parseReelValue(value));
		});
	});

	/** Show `next` (on the minute step, clamped) and, when `emit`, write it to the value. */
	function commit(next: ReelParts, emit = true): void {
		const clamped = clampParts(snapParts(next, mode, minuteStep), mode, minParts, maxParts);
		parts = clamped;
		if (!emit) return;
		const date = dateOf(clamped);
		const prev = parseReelValue(value);
		lastKey = String(date.getTime());
		if (prev && prev.getTime() === date.getTime()) return;
		value = date;
		onValueChange?.(date);
	}

	/** Pick the row at `index` on a field's wheel (clamped into its bounds). */
	function choose(field: ReelField, index: number): void {
		const col = columns.find((c) => c.field === field);
		if (!col || col.bounds[0] < 0) return;
		const i = Math.min(col.bounds[1], Math.max(col.bounds[0], index));
		commit(withField(parts, field, col.values[i]!, options));
	}

	// ---- glass -------------------------------------------------------------------------

	let host: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let inner: HTMLDivElement;
	let view: GlassView | null = $state.raw(null);
	let body: GlassShape | null = null;
	let lens: GlassShape | null = null;
	let invalidate: (() => void) | null = null;
	let lensTimer = 0;
	let held = $state(false);

	function boxes() {
		const w = host?.offsetWidth ?? 0;
		const h = host?.offsetHeight ?? 0;
		return {
			body: { x: 0, y: 0, width: w, height: h },
			lens: {
				x: FRAME_PAD - 2,
				y: h / 2 - REEL_ROW / 2 - 4,
				width: Math.max(0, w - 2 * (FRAME_PAD - 2)),
				height: REEL_ROW + 8,
			},
		};
	}

	// A soft band of the glow hue painted under the lens row: the lens bends it,
	// the frame's bevel carries a breath of it.
	const backdrop: GlassBackdropProvider = {
		paint(target, rect, scale) {
			const x = target.getContext("2d");
			if (!x || !host) return false;
			const hr = host.getBoundingClientRect();
			const ox = hr.left + window.scrollX - rect.x;
			const oy = hr.top + window.scrollY - rect.y;
			x.setTransform(scale, 0, 0, scale, ox * scale, oy * scale);
			const { lens: l } = boxes();
			const cy = l.y + l.height / 2;
			const g = x.createLinearGradient(0, cy - l.height, 0, cy + l.height);
			g.addColorStop(0, `rgb(${glowRgb} / 0)`);
			g.addColorStop(0.5, `rgb(${glowRgb} / 0.5)`);
			g.addColorStop(1, `rgb(${glowRgb} / 0)`);
			x.fillStyle = g;
			x.fillRect(l.x - 12, cy - l.height, l.width + 24, l.height * 2);
			return true;
		},
		subscribe(fn) {
			invalidate = fn;
			return () => {
				if (invalidate === fn) invalidate = null;
			};
		},
	};

	function relayout(): void {
		const b = boxes();
		body?.update({ rect: b.body });
		lens?.update({ rect: b.lens });
		invalidate?.();
	}

	$effect(() => {
		const h = host;
		if (!h || !canvas) return;
		const v = untrack(() =>
			attachGlass({
				tone,
				toneFrom: "page",
				host: h,
				canvas,
				inner,
				backdrop,
				frost: 0.6,
				reducedMotion: reduced.current,
			})
		);
		if (!v) return;
		untrack(() => {
			const b = boxes();
			body = v.addShape(canvas, {
				kind: "body",
				radius: 22,
				swell: false,
				press: false,
				rect: b.body,
			});
			lens = v.addShape(canvas, {
				kind: "lens",
				radius: 12,
				glow,
				swell: true,
				press: true,
				rect: b.lens,
			});
		});
		const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(relayout);
		resize?.observe(h);
		view = v;
		return () => {
			resize?.disconnect();
			clearTimeout(lensTimer);
			view = null;
			body = null;
			lens = null;
			v.detach();
		};
	});

	$effect(() => {
		view?.update({ tone, reducedMotion: reduced.current });
	});

	$effect(() => {
		const g = glow;
		void glowRgb;
		untrack(() => {
			lens?.update({ glow: g });
			invalidate?.();
		});
	});

	// The lens swells while a wheel is held.
	$effect(() => {
		const on = held;
		if (view) untrack(() => lens?.hover(on));
	});

	/** A breath of light in the lens over the wheel that just landed. */
	function lightLens(field: ReelField): void {
		if (!lens || reduced.current) return;
		const el = wheels[field];
		const r = el?.getBoundingClientRect();
		if (r) lens.press(r.left + r.width / 2, r.top + r.height / 2);
		else lens.press();
		clearTimeout(lensTimer);
		lensTimer = window.setTimeout(() => lens?.release(), LAND_GLOW);
	}

	// ---- input -------------------------------------------------------------------------

	const wheels: Record<string, HTMLElement | undefined> = $state({});

	interface Drag {
		field: ReelField;
		pointer: number;
		startY: number;
		startX: number;
		moved: boolean;
		samples: ReelSample[];
	}
	let drag: Drag | null = null;

	function onPointerDown(event: PointerEvent, col: Column): void {
		if (disabled || (event.pointerType === "mouse" && event.button !== 0)) return;
		const el = event.currentTarget as HTMLElement;
		el.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
		el.setPointerCapture?.(event.pointerId);
		const m = motionOf(col.field, col.index);
		reelGrab(m, col.values.length, REEL_ROW);
		landing.delete(col.field);
		drag = {
			field: col.field,
			pointer: event.pointerId,
			startY: event.clientY,
			startX: m.x,
			moved: false,
			samples: [{ t: event.timeStamp, y: event.clientY }],
		};
		held = true;
		event.preventDefault();
	}

	function onPointerMove(event: PointerEvent, col: Column): void {
		if (!drag || drag.pointer !== event.pointerId || drag.field !== col.field) return;
		const dy = event.clientY - drag.startY;
		if (Math.abs(dy) > TAP_SLOP) drag.moved = true;
		const m = motionOf(col.field, col.index);
		m.x = drag.startX - dy;
		drag.samples.push({ t: event.timeStamp, y: event.clientY });
		if (drag.samples.length > 12) drag.samples.shift();
		show(col.field);
	}

	function onPointerUp(event: PointerEvent, col: Column, cancelled = false): void {
		if (!drag || drag.pointer !== event.pointerId || drag.field !== col.field) return;
		const d = drag;
		drag = null;
		held = false;
		const m = motionOf(col.field, col.index);
		const count = col.values.length;
		let index: number;
		if (!d.moved && !cancelled) {
			// A tap on a row above or below the lens picks that row.
			const r = (event.currentTarget as HTMLElement).getBoundingClientRect();
			const offset = Math.round((event.clientY - (r.top + r.height / 2)) / REEL_ROW);
			index = reelIndex(m.x + offset * REEL_ROW, count, REEL_ROW);
			reelSeek(m, index, !reduced.current, REEL_ROW);
		} else {
			const v = cancelled ? 0 : -reelVelocity(d.samples, event.timeStamp);
			index = reelRelease(m, v, count, REEL_ROW);
			const [lo, hi] = col.bounds;
			if (lo >= 0 && (index < lo || index > hi)) {
				index = Math.min(hi, Math.max(lo, index));
				reelSeek(m, index, true, REEL_ROW);
			}
			if (reduced.current) reelSeek(m, index, false, REEL_ROW);
		}
		landing.add(col.field);
		choose(col.field, index);
		show(col.field);
		kick();
	}

	// Wheel and trackpad scrolling. Attached by hand: it must be able to cancel
	// the page scroll, and a passive listener cannot.
	let wheelTimer = 0;
	$effect(() => {
		const h = host;
		if (!h) return;
		const onWheel = (event: WheelEvent) => {
			const el = (event.target as Element | null)?.closest?.("[data-reel-field]");
			if (!el || disabled) return;
			const field = el.getAttribute("data-reel-field") as ReelField;
			const col = columns.find((c) => c.field === field);
			if (!col || drag) return;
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
				landing.add(field);
				choose(field, from + Math.sign(dy));
				return;
			}
			if (m.phase !== "drag") reelGrab(m, col.values.length, REEL_ROW);
			m.x += dy;
			show(field);
			held = true;
			clearTimeout(wheelTimer);
			wheelTimer = window.setTimeout(() => {
				held = false;
				const c = columns.find((x) => x.field === field);
				if (!c) return;
				let index = reelRelease(m, 0, c.values.length, REEL_ROW);
				const [lo, hi] = c.bounds;
				if (lo >= 0) index = Math.min(hi, Math.max(lo, index));
				reelSeek(m, index, !reduced.current, REEL_ROW);
				landing.add(field);
				choose(field, index);
				kick();
			}, WHEEL_IDLE);
		};
		h.addEventListener("wheel", onWheel, { passive: false });
		return () => {
			clearTimeout(wheelTimer);
			h.removeEventListener("wheel", onWheel);
		};
	});

	/** What was typed, on which wheel: typing on another wheel starts afresh. */
	let typed = "";
	let typedAt = 0;
	let typedOn: ReelField | null = null;

	function onKeydown(event: KeyboardEvent, col: Column): void {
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
					const fresh = now - typedAt > TYPE_RESET || typedOn !== col.field;
					typed = fresh ? event.key : typed + event.key;
					typedAt = now;
					typedOn = col.field;
					let i = matchTyped(typed, col.values, col.labels, col.field);
					if (i < 0) {
						typed = event.key;
						i = matchTyped(typed, col.values, col.labels, col.field);
					}
					if (i >= 0) index = i;
					else return;
				} else return;
		}
		event.preventDefault();
		landing.add(col.field);
		choose(col.field, Math.min(hi, Math.max(lo, index)));
	}

	// ---- form ---------------------------------------------------------------------------

	let field: HTMLInputElement | null = $state(null);
	const initialValue = untrack(() => parseReelValue(value));

	// A form reset puts the reel back on the value it was created with. The
	// browser clears the field after the reset event, so the value is put back
	// once the reset has run.
	$effect(() => {
		const input = field;
		const form = input?.form;
		if (!input || !form) return;
		let timer = 0;
		const onReset = () => {
			clearTimeout(timer);
			timer = window.setTimeout(() => {
				const back = initialValue ? new Date(initialValue) : null;
				lastKey = "";
				value = back;
				if (back) onValueChange?.(back);
				// Back to no value: the key does not change, so the wheels are put back here.
				else parts = untrack(seedParts);
				// The same value as before the reset is not written again: restore it.
				input.value = untrack(() => formValue);
			}, 0);
		};
		form.addEventListener("reset", onReset);
		return () => {
			clearTimeout(timer);
			form.removeEventListener("reset", onReset);
		};
	});

	function rowsOf(col: Column): number[] {
		const centre = Math.round(pos[col.field] ?? col.index);
		const from = Math.max(0, centre - WINDOW);
		const to = Math.min(col.values.length - 1, centre + WINDOW);
		const out: number[] = [];
		for (let i = from; i <= to; i++) out.push(i);
		return out;
	}

	/**
	 * aria-valuenow / min / max: months from 1. A 12-hour wheel runs 12, 1 … 11,
	 * so it reports 12 as 0 and the number rises with ArrowUp; aria-valuetext
	 * carries the hour as it is said.
	 */
	function spoken(col: Column, index: number): number {
		const v = col.values[index] ?? 0;
		if (col.field === "hour" && hour12) return v % 12;
		return col.field === "month" ? v + 1 : v;
	}
</script>

<div
	{...rest}
	bind:this={ref}
	class={cn("fancy-smoked-date-reel", disabled && "opacity-50", className)}
	role="group"
	data-mode={mode}
	data-held={held ? "" : undefined}
	data-disabled={disabled ? "" : undefined}
	style:--fancy-smoked-date-reel-glow={`rgb(${glowRgb})`}
>
	<div
		bind:this={host}
		class="fancy-smoked-date-reel-glass"
		data-glass-host=""
		data-glass-tone={tone === "auto" ? undefined : tone}
	>
		<canvas
			bind:this={canvas}
			class="fancy-smoked-date-reel-canvas"
			aria-hidden="true"
			data-glass-canvas=""
		></canvas>
		<span class="fancy-smoked-date-reel-lens" aria-hidden="true"></span>
		<div bind:this={inner} class="fancy-smoked-date-reel-inner">
			{#each columns as col, c (col.field)}
				{#if c > 0 && col.field === "hour" && mode === "datetime"}
					<span class="fancy-smoked-date-reel-gap" aria-hidden="true"></span>
				{/if}
				<div
					bind:this={wheels[col.field]}
					class="fancy-smoked-date-reel-wheel"
					role="spinbutton"
					tabindex={disabled ? -1 : 0}
					aria-label={col.name}
					aria-valuenow={spoken(col, col.index)}
					aria-valuetext={fieldValueText(col.field, col.values[col.index] ?? 0, locale)}
					aria-valuemin={spoken(col, Math.max(0, col.bounds[0]))}
					aria-valuemax={spoken(col, Math.max(0, col.bounds[1]))}
					aria-disabled={disabled ? "true" : undefined}
					aria-required={required ? "true" : undefined}
					data-reel-field={col.field}
					style:--fancy-reel-pos={pos[col.field] ?? col.index}
					onpointerdown={(e) => onPointerDown(e, col)}
					onpointermove={(e) => onPointerMove(e, col)}
					onpointerup={(e) => onPointerUp(e, col)}
					onpointercancel={(e) => onPointerUp(e, col, true)}
					onlostpointercapture={(e) => onPointerUp(e, col, true)}
					onkeydown={(e) => onKeydown(e, col)}
				>
					<span class="fancy-smoked-date-reel-sizer" aria-hidden="true">{col.sizer}</span>
					<span class="fancy-smoked-date-reel-rows" aria-hidden="true">
						{#each rowsOf(col) as i (i)}
							<span
								class="fancy-smoked-date-reel-row"
								style:--fancy-reel-i={i}
								data-out={i < col.bounds[0] || i > col.bounds[1] ? "" : undefined}
								data-selected={i === col.index ? "" : undefined}>{col.labels[i]}</span
							>
						{/each}
					</span>
				</div>
			{/each}
		</div>
	</div>
	{#if name || required}
		<!-- The form value, as a native date / time / datetime-local input submits it. A text
		     input rather than a hidden one, so `required` blocks a submit; out of the tab
		     order and hidden from assistive tech, the wheels carry the value. -->
		<input
			bind:this={field}
			class="fancy-smoked-date-reel-field"
			type="text"
			tabindex="-1"
			aria-hidden="true"
			{name}
			{required}
			{disabled}
			value={formValue}
			oninvalid={() => wheels[columns[0]?.field ?? "day"]?.focus()}
		/>
	{/if}
</div>

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-date-reel {
		--sg-edge-18: light-dark(rgb(23 23 28 / 0.15), rgb(242 241 236 / 0.18));
		--sg-edge-30: light-dark(rgb(23 23 28 / 0.26), rgb(242 241 236 / 0.3));
		--sg-edge-top-22: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.22));
		--sg-edge-top-35: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.35));
		--sg-halo-60: light-dark(rgb(255 255 255 / 0.72), rgb(16 16 20 / 0.6));
		--sg-ink: light-dark(#17171c, #f2f1ec);
		--sg-ink-78: light-dark(rgb(23 23 28 / 0.89), rgb(242 241 236 / 0.78));
		--sg-ring: light-dark(#17171c, #f2f1ec);
		--sg-shadow-35: light-dark(rgb(22 24 36 / 0.11), rgb(0 0 0 / 0.35));
		--sg-shadow-60: light-dark(rgb(22 24 36 / 0.19), rgb(0 0 0 / 0.6));
		--sg-sheen-06: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.06));
		--sg-sheen-10: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.1));
		--sg-surface-86: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.86));
	}

	[data-glass-host][data-glass-tone="night"] {
		color-scheme: dark;
	}

	[data-glass-host][data-glass-tone="day"] {
		color-scheme: light;
	}

	/* The glass frame. The engine draws into a canvas larger than the frame by
	   the shadow bleed (24 px each side, GLASS_PAD), behind the wheels. */
	.fancy-smoked-date-reel {
		--fancy-reel-row: 36px;
		--fancy-reel-step: 20deg;
		/* Drum radius: neighbouring rows sit one row apart at the front. */
		--fancy-reel-radius: calc(var(--fancy-reel-row) / (2 * sin(var(--fancy-reel-step) / 2)));
		display: inline-block;
		color: var(--sg-ink);
		font-variant-numeric: tabular-nums;
		-webkit-user-select: none;
		user-select: none;
	}

	.fancy-smoked-date-reel-canvas {
		position: absolute;
		inset: -24px;
		width: calc(100% + 48px);
		height: calc(100% + 48px);
		z-index: -1;
		pointer-events: none;
	}

	.fancy-smoked-date-reel-glass {
		position: relative;
		isolation: isolate;
		border-radius: 22px;
	}

	.fancy-smoked-date-reel-inner {
		position: relative;
		display: flex;
		padding: 8px;
		align-items: stretch;
		gap: 2px;
		height: calc(var(--fancy-reel-row) * 5);
	}

	.fancy-smoked-date-reel-gap {
		width: 10px;
	}

	.fancy-smoked-date-reel-wheel {
		position: relative;
		display: grid;
		place-items: center;
		padding-inline: 12px;
		border-radius: 12px;
		overflow: hidden;
		perspective: 520px;
		cursor: grab;
		touch-action: pan-x;
		outline: none;
		/* Rows fade toward the top and bottom of the drum. */
		-webkit-mask-image: linear-gradient(180deg, transparent, #000 32%, #000 68%, transparent);
		mask-image: linear-gradient(180deg, transparent, #000 32%, #000 68%, transparent);
	}

	.fancy-smoked-date-reel[data-held] .fancy-smoked-date-reel-wheel {
		cursor: grabbing;
	}

	.fancy-smoked-date-reel[data-disabled] .fancy-smoked-date-reel-wheel {
		cursor: not-allowed;
	}

	/* The focus ring is drawn on the wheel itself, never in the canvas. The mask
	   would clip an outline, so the ring is the lens row's outline. */
	.fancy-smoked-date-reel-wheel::after {
		content: "";
		position: absolute;
		inset-inline: 3px;
		top: 50%;
		height: calc(var(--fancy-reel-row) + 2px);
		translate: 0 -50%;
		border-radius: 10px;
		pointer-events: none;
	}

	.fancy-smoked-date-reel-wheel:focus-visible::after {
		box-shadow:
			0 0 0 1.5px var(--sg-ring),
			0 0 0 4px var(--sg-halo-60);
	}

	.fancy-smoked-date-reel-sizer {
		visibility: hidden;
		font-size: 19px;
		font-weight: 560;
		white-space: nowrap;
	}

	.fancy-smoked-date-reel-rows {
		position: absolute;
		inset: 0;
		transform-style: preserve-3d;
	}

	/* A drum: each row turns on the wheel's axis by its distance from the lens,
	   then the drum is pushed back so the front row sits at its own size. */
	.fancy-smoked-date-reel-row {
		--d: calc(var(--fancy-reel-i) - var(--fancy-reel-pos));
		--near: max(0, 1 - var(--d) * var(--d));
		position: absolute;
		inset-inline: 0;
		top: 50%;
		height: var(--fancy-reel-row);
		margin-top: calc(var(--fancy-reel-row) / -2);
		display: grid;
		place-items: center;
		font-size: 17px;
		font-weight: 480;
		letter-spacing: 0.01em;
		white-space: nowrap;
		backface-visibility: hidden;
		transform: translateZ(calc(var(--fancy-reel-radius) * -1))
			rotateX(calc(var(--d) * var(--fancy-reel-step) * -1)) translateZ(var(--fancy-reel-radius))
			scale(calc(1 + 0.12 * var(--near)));
		opacity: calc(0.34 + 0.66 * var(--near));
		color: var(--sg-ink-78);
		text-shadow: 0 1px 1px var(--sg-shadow-35);
	}

	.fancy-smoked-date-reel-row[data-selected] {
		color: var(--sg-ink);
		font-weight: 560;
	}

	.fancy-smoked-date-reel-row[data-out] {
		opacity: calc(0.14 + 0.2 * var(--near));
	}

	/* CSS frame and lens: before the first frame and without WebGL2. */
	.fancy-smoked-date-reel-glass:not([data-glass="on"]) {
		background: linear-gradient(180deg, var(--sg-sheen-06), transparent 40%), var(--sg-surface-86);
		box-shadow:
			inset 0 0 0 1px var(--sg-edge-18),
			inset 0 1px 0 var(--sg-edge-top-22),
			0 10px 30px -12px var(--sg-shadow-60);
		-webkit-backdrop-filter: blur(14px) saturate(140%);
		backdrop-filter: blur(14px) saturate(140%);
	}

	.fancy-smoked-date-reel-lens {
		position: absolute;
		inset-inline: 6px;
		top: 50%;
		height: calc(var(--fancy-reel-row) + 8px);
		translate: 0 -50%;
		border-radius: 12px;
		pointer-events: none;
		background:
			linear-gradient(180deg, var(--sg-sheen-10), transparent 55%),
			color-mix(
				in oklab,
				var(--fancy-smoked-date-reel-glow, #8b5cf6) 16%,
				light-dark(rgb(250 250 248 / 0.9), rgb(30 30 36 / 0.9))
			);
		box-shadow:
			inset 0 0 0 1px var(--sg-edge-30),
			inset 0 1px 0 var(--sg-edge-top-35);
	}

	.fancy-smoked-date-reel-glass:global([data-glass="on"]) .fancy-smoked-date-reel-lens,
	.fancy-smoked-date-reel-glass:not([data-glass="on"]) .fancy-smoked-date-reel-canvas {
		visibility: hidden;
	}

	.fancy-smoked-date-reel-field {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: 1px;
		height: 1px;
		padding: 0;
		border: 0;
		opacity: 0;
		pointer-events: none;
	}

	@media (forced-colors: active) {
		.fancy-smoked-date-reel-canvas {
			display: none;
		}

		.fancy-smoked-date-reel .fancy-smoked-date-reel-glass {
			background: Canvas;
			border: 1px solid CanvasText;
		}

		.fancy-smoked-date-reel .fancy-smoked-date-reel-lens {
			visibility: visible !important; /* beats the glass-on rule above */
			background: transparent;
			border: 1px solid Highlight;
		}

		.fancy-smoked-date-reel-row {
			color: CanvasText;
		}

		.fancy-smoked-date-reel-wheel:focus-visible::after {
			outline: 2px solid Highlight;
		}
	}
</style>
