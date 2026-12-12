/**
 * Pure maths for SmokedDateReel: the wheel physics and the calendar fields.
 *
 * Physics. A wheel's position `x` is in CSS px along its column: row `i` is
 * centred under the lens when `x = i · row`. A drag moves `x` directly; past
 * either end the shown position is pulled back by a rubber band. On release
 * the velocity (a least-squares slope over the last pointer samples) is
 * projected through exponential friction to pick the row the wheel lands on;
 * the glide's friction is then tuned so it coasts exactly onto that row, and
 * once it is slow a damped spring settles it there (the snap). A release past
 * an end, or a keyboard step, goes straight to the spring.
 *
 * Calendar. A value is a set of local-time parts (year, month 0–11, day,
 * hour 0–23, minute). Changing one field clamps the day to the length of the
 * month, then the whole value is clamped into `[min, max]`, compared at the
 * granularity of the mode (whole days, minutes of the day, or both).
 *
 * No DOM, no framework, no glass engine. Byte-identical in the three trees.
 */

// ---- physics ---------------------------------------------------------------------

/** Height of one row, CSS px. */
export const REEL_ROW = 36;
/** Rows visible in a wheel: the selected one and two either side. */
export const REEL_VISIBLE_ROWS = 5;
/** Exponential velocity decay of a released wheel, per second. */
export const REEL_FRICTION = 3.2;
/** A glide hands over to the snap spring below this speed, px/s. */
export const REEL_SNAP_SPEED = 120;
/** The snap: frequency (Hz) and damping ratio. A touch under critical, so it seats. */
export const REEL_SNAP_SPRING = [3.6, 0.82] as const;
/** Fastest release taken into account, px/s. */
export const REEL_MAX_SPEED = 6000;
/** Pointer samples older than this (ms) before the release are ignored. */
export const REEL_SAMPLE_WINDOW = 100;
/** Rubber-band stiffness: 0.55 gives about a third of the overflow at small pulls. */
export const REEL_RUBBER = 0.55;

export interface ReelSample {
	/** Time, ms. */
	t: number;
	/** Pointer position along the wheel, CSS px. */
	y: number;
}

export type ReelPhase = "rest" | "drag" | "glide" | "snap";

export interface ReelMotion {
	/** Position along the column, CSS px (row i centred at i · row). */
	x: number;
	/** Velocity, px/s. */
	v: number;
	phase: ReelPhase;
	/** Where the wheel lands, px. */
	target: number;
	/** Friction of the current glide, 1/s. */
	k: number;
}

/**
 * Velocity, px/s, from pointer samples: the least-squares slope of the samples
 * within REEL_SAMPLE_WINDOW of `now`. 0 with fewer than two, or when the last
 * one is already older than the window (the pointer stopped before letting go).
 */
export function reelVelocity(samples: readonly ReelSample[], now: number): number {
	const recent = samples.filter((s) => now - s.t <= REEL_SAMPLE_WINDOW);
	if (recent.length < 2) return 0;
	const n = recent.length;
	let mt = 0;
	let my = 0;
	for (const s of recent) {
		mt += s.t;
		my += s.y;
	}
	mt /= n;
	my /= n;
	let num = 0;
	let den = 0;
	for (const s of recent) {
		num += (s.t - mt) * (s.y - my);
		den += (s.t - mt) ** 2;
	}
	if (den <= 0) return 0;
	const v = (num / den) * 1000;
	return Math.max(-REEL_MAX_SPEED, Math.min(REEL_MAX_SPEED, v));
}

/**
 * How far an overflow of `d` px shows, for a wheel `size` px tall: close to
 * `d · c` for small pulls, never more than `size`.
 */
export function rubberBand(d: number, size: number, c = REEL_RUBBER): number {
	if (d <= 0 || size <= 0) return 0;
	return (1 - 1 / ((d * c) / size + 1)) * size;
}

/** Position shown for a raw position: inside `[0, (count − 1) · row]`, or stretched past it. */
export function reelDisplay(x: number, count: number, row = REEL_ROW): number {
	const end = Math.max(0, count - 1) * row;
	const size = row * REEL_VISIBLE_ROWS;
	if (x < 0) return -rubberBand(-x, size);
	if (x > end) return end + rubberBand(x - end, size);
	return x;
}

/** Inverse of reelDisplay: the raw position that shows at `shown`. */
export function reelUndisplay(shown: number, count: number, row = REEL_ROW): number {
	const end = Math.max(0, count - 1) * row;
	const size = row * REEL_VISIBLE_ROWS;
	const unstretch = (s: number) => {
		const k = Math.min(s / size, 0.999);
		return ((1 / (1 - k) - 1) * size) / REEL_RUBBER;
	};
	if (shown < 0) return -unstretch(-shown);
	if (shown > end) return end + unstretch(shown - end);
	return shown;
}

/** The row a wheel at `x` moving at `v` coasts onto under REEL_FRICTION, clamped. */
export function reelLanding(x: number, v: number, count: number, row = REEL_ROW): number {
	const end = Math.max(0, count - 1);
	const projected = x + v / REEL_FRICTION;
	return Math.min(end, Math.max(0, Math.round(projected / row)));
}

/** The row nearest a position, clamped to the wheel. */
export function reelIndex(x: number, count: number, row = REEL_ROW): number {
	return Math.min(Math.max(0, count - 1), Math.max(0, Math.round(x / row)));
}

export function createReelMotion(index: number, row = REEL_ROW): ReelMotion {
	const x = index * row;
	return { x, v: 0, phase: "rest", target: x, k: REEL_FRICTION };
}

/** A pointer takes the wheel: it stops where it is. */
export function reelGrab(m: ReelMotion, count: number, row = REEL_ROW): void {
	m.x = reelUndisplay(reelDisplay(m.x, count, row), count, row);
	m.v = 0;
	m.phase = "drag";
}

/**
 * Let go at velocity `v` (px/s, positive toward later rows). Returns the row
 * the wheel lands on. Past an end it springs back; otherwise it glides with a
 * friction tuned to stop on the landing row, then snaps.
 */
export function reelRelease(m: ReelMotion, v: number, count: number, row = REEL_ROW): number {
	const end = Math.max(0, count - 1) * row;
	// The spring starts from what is shown, not from the raw stretched position.
	m.x = reelDisplay(m.x, count, row);
	const speed = Number.isFinite(v) ? Math.max(-REEL_MAX_SPEED, Math.min(REEL_MAX_SPEED, v)) : 0;
	if (m.x < 0 || m.x > end) {
		const index = m.x < 0 ? 0 : Math.max(0, count - 1);
		m.target = index * row;
		// Moving further out is absorbed by the band; moving back keeps its pace.
		m.v = (m.target - m.x) * speed > 0 ? speed : speed * 0.2;
		m.phase = "snap";
		return index;
	}
	// Too slow to coast: it settles on the row it was let go over.
	const slow = Math.abs(speed) < REEL_SNAP_SPEED;
	const index = slow ? reelIndex(m.x, count, row) : reelLanding(m.x, speed, count, row);
	m.target = index * row;
	const distance = m.target - m.x;
	if (slow || distance * speed <= 0 || Math.abs(distance) < 1) {
		m.v = distance * speed > 0 ? speed : 0;
		m.phase = "snap";
		return index;
	}
	m.v = speed;
	// Coasting from x at v under friction k ends at x + v / k: pick k to end on target.
	m.k = Math.min(REEL_FRICTION * 3, Math.max(REEL_FRICTION / 3, speed / distance));
	m.phase = "glide";
	return index;
}

/** Move to a row by itself (a key, a bound value): straight to the snap spring, or a jump. */
export function reelSeek(m: ReelMotion, index: number, animate: boolean, row = REEL_ROW): void {
	m.target = index * row;
	if (!animate) {
		m.x = m.target;
		m.v = 0;
		m.phase = "rest";
		return;
	}
	if (m.phase === "glide") m.phase = "snap";
	else if (m.phase !== "snap") {
		m.phase = "snap";
		m.v = 0;
	}
}

/** Longest step integrated at once, s: a hidden tab or a long task must not fling. */
const MAX_DT = 1 / 20;
/** The spring is integrated in substeps no longer than this, s. */
const SUBSTEP = 1 / 240;
/** At rest when this close to the target, px … */
const REST_DISTANCE = 0.05;
/** … and slower than this, px/s. */
const REST_SPEED = 4;

/** Advance by `dt` seconds. Returns true while the wheel still moves. */
export function stepReel(m: ReelMotion, dt: number): boolean {
	if (m.phase === "rest" || m.phase === "drag") return false;
	let t = Math.min(Math.max(Number.isFinite(dt) ? dt : 0, 0), MAX_DT);
	if (m.phase === "glide") {
		const decay = Math.exp(-m.k * t);
		m.x += (m.v * (1 - decay)) / m.k;
		m.v *= decay;
		if (Math.abs(m.v) >= REEL_SNAP_SPEED) return true;
		m.phase = "snap";
		t = 0;
	}
	const w = 2 * Math.PI * REEL_SNAP_SPRING[0];
	const z = REEL_SNAP_SPRING[1];
	while (t > 0) {
		const h = Math.min(t, SUBSTEP);
		const a = -w * w * (m.x - m.target) - 2 * z * w * m.v;
		m.v += a * h;
		m.x += m.v * h;
		t -= h;
	}
	if (!Number.isFinite(m.x) || !Number.isFinite(m.v)) {
		m.x = m.target;
		m.v = 0;
	}
	if (Math.abs(m.x - m.target) < REST_DISTANCE && Math.abs(m.v) < REST_SPEED) {
		m.x = m.target;
		m.v = 0;
		m.phase = "rest";
		return false;
	}
	return true;
}

// ---- calendar ---------------------------------------------------------------------

export type ReelMode = "date" | "time" | "datetime";
export type ReelField = "day" | "month" | "year" | "hour" | "minute" | "period";

export interface ReelParts {
	year: number;
	/** 0–11. */
	month: number;
	day: number;
	/** 0–23. */
	hour: number;
	minute: number;
}

/** Years a wheel offers when neither `min` nor `max` says otherwise. */
export const REEL_DEFAULT_YEARS = [1900, 2100] as const;

export function daysInMonth(year: number, month: number): number {
	return new Date(year, month + 1, 0).getDate();
}

export function partsOf(date: Date): ReelParts {
	return {
		year: date.getFullYear(),
		month: date.getMonth(),
		day: date.getDate(),
		hour: date.getHours(),
		minute: date.getMinutes(),
	};
}

export function dateOf(p: ReelParts): Date {
	const d = new Date(p.year, p.month, 1, p.hour, p.minute, 0, 0);
	// Years 0–99 would otherwise be read as 1900–1999.
	if (p.year >= 0 && p.year < 100) d.setFullYear(p.year);
	d.setDate(Math.min(p.day, daysInMonth(p.year, p.month)));
	return d;
}

const pad = (n: number, w = 2) => String(Math.trunc(n)).padStart(w, "0");

/**
 * Reads a value: a Date, or a string in the shapes a form submits —
 * `YYYY-MM-DD`, `HH:mm`, `YYYY-MM-DDTHH:mm` (seconds ignored) — read in local
 * time. A time alone takes its date from `base`. Anything else that `Date`
 * parses is accepted; the rest is null.
 */
export function parseReelValue(input: unknown, base: Date = new Date()): Date | null {
	if (input instanceof Date) return Number.isNaN(input.getTime()) ? null : new Date(input);
	if (typeof input !== "string" || !input.trim()) return null;
	const s = input.trim();
	const dt = /^(\d{4,})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?)?$/.exec(s);
	if (dt) {
		const parts: ReelParts = {
			year: Number(dt[1]),
			month: Number(dt[2]) - 1,
			day: Number(dt[3]),
			hour: dt[4] ? Number(dt[4]) : 0,
			minute: dt[5] ? Number(dt[5]) : 0,
		};
		if (parts.month > 11 || parts.day < 1 || parts.day > daysInMonth(parts.year, parts.month))
			return null;
		if (parts.hour > 23 || parts.minute > 59) return null;
		return dateOf(parts);
	}
	const t = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(s);
	if (t) {
		const hour = Number(t[1]);
		const minute = Number(t[2]);
		if (hour > 23 || minute > 59) return null;
		return dateOf({ ...partsOf(base), hour, minute });
	}
	const d = new Date(s);
	return Number.isNaN(d.getTime()) ? null : d;
}

/** The form value: `YYYY-MM-DD`, `HH:mm` or `YYYY-MM-DDTHH:mm`, as native inputs submit. */
export function formatReelValue(p: ReelParts, mode: ReelMode): string {
	const date = `${pad(p.year, 4)}-${pad(p.month + 1)}-${pad(p.day)}`;
	const time = `${pad(p.hour)}:${pad(p.minute)}`;
	return mode === "date" ? date : mode === "time" ? time : `${date}T${time}`;
}

/** A number that orders values at the mode's granularity. */
export function reelKey(p: ReelParts, mode: ReelMode): number {
	const day = p.year * 416 + p.month * 32 + p.day;
	const minutes = p.hour * 60 + p.minute;
	return mode === "date" ? day : mode === "time" ? minutes : day * 1440 + minutes;
}

/**
 * Clamp into `[min, max]` at the mode's granularity. In `time` mode only the
 * time of day is compared and replaced; the date fields are kept.
 */
export function clampParts(
	p: ReelParts,
	mode: ReelMode,
	min?: ReelParts | null,
	max?: ReelParts | null
): ReelParts {
	const take = (b: ReelParts): ReelParts =>
		mode === "time"
			? { ...p, hour: b.hour, minute: b.minute }
			: mode === "date"
				? { ...p, year: b.year, month: b.month, day: b.day }
				: { ...b };
	if (min && reelKey(p, mode) < reelKey(min, mode)) return take(min);
	if (max && reelKey(p, mode) > reelKey(max, mode)) return take(max);
	return p;
}

export interface ReelFieldOptions {
	hour12?: boolean;
	minuteStep?: number;
	/** First and last year offered. */
	years?: readonly [number, number];
}

/** A minute step that divides the hour sensibly: 1–30, whole. */
export function normaliseMinuteStep(step: number | undefined): number {
	const s = Math.round(Number.isFinite(step) ? (step as number) : 1);
	return Math.min(30, Math.max(1, s));
}

/**
 * Put the minute on the minute wheel's grid (rounded down), so the value that
 * is submitted is the one the wheel shows. A date-only reel has no minute
 * wheel and keeps its time as it is. Returns `p` itself when nothing changes.
 */
export function snapParts(p: ReelParts, mode: ReelMode, minuteStep: number | undefined): ReelParts {
	if (mode === "date") return p;
	const step = normaliseMinuteStep(minuteStep);
	const minute = Math.floor(p.minute / step) * step;
	return minute === p.minute ? p : { ...p, minute };
}

/** The values a field's wheel offers, in wheel order. */
export function fieldValues(field: ReelField, p: ReelParts, o: ReelFieldOptions = {}): number[] {
	switch (field) {
		case "day":
			return Array.from({ length: daysInMonth(p.year, p.month) }, (_, i) => i + 1);
		case "month":
			return Array.from({ length: 12 }, (_, i) => i);
		case "year": {
			const [a, b] = o.years ?? REEL_DEFAULT_YEARS;
			const lo = Math.min(a, b);
			return Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => lo + i);
		}
		case "hour":
			return o.hour12
				? [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
				: Array.from({ length: 24 }, (_, i) => i);
		case "minute": {
			const step = normaliseMinuteStep(o.minuteStep);
			return Array.from({ length: Math.ceil(60 / step) }, (_, i) => i * step);
		}
		case "period":
			return [0, 1];
	}
}

/** The value a field shows for a set of parts (the minute rounded down to the step). */
export function fieldValue(field: ReelField, p: ReelParts, o: ReelFieldOptions = {}): number {
	switch (field) {
		case "day":
			return p.day;
		case "month":
			return p.month;
		case "year":
			return p.year;
		case "hour":
			return o.hour12 ? p.hour % 12 || 12 : p.hour;
		case "minute": {
			const step = normaliseMinuteStep(o.minuteStep);
			return Math.floor(p.minute / step) * step;
		}
		case "period":
			return p.hour >= 12 ? 1 : 0;
	}
}

/** Set one field; the day is clamped to the length of the resulting month. */
export function withField(
	p: ReelParts,
	field: ReelField,
	value: number,
	o: ReelFieldOptions = {}
): ReelParts {
	const next = { ...p };
	switch (field) {
		case "day":
			next.day = value;
			break;
		case "month":
			next.month = value;
			break;
		case "year":
			next.year = value;
			break;
		case "hour":
			next.hour = o.hour12 ? (value % 12) + (p.hour >= 12 ? 12 : 0) : value;
			break;
		case "minute":
			next.minute = value;
			break;
		case "period":
			next.hour = (p.hour % 12) + (value ? 12 : 0);
			break;
	}
	next.day = Math.min(Math.max(1, next.day), daysInMonth(next.year, next.month));
	return next;
}

/**
 * Indices `[lo, hi]` of a field's wheel that `[min, max]` lets it reach with
 * the other fields as they are: a value is reachable when clamping the result
 * does not change that field. `[-1, -1]` when none is.
 */
export function fieldBounds(
	field: ReelField,
	p: ReelParts,
	mode: ReelMode,
	min: ReelParts | null | undefined,
	max: ReelParts | null | undefined,
	o: ReelFieldOptions = {}
): [number, number] {
	const values = fieldValues(field, p, o);
	if (!min && !max) return [0, values.length - 1];
	const ok = (v: number) => {
		const next = withField(p, field, v, o);
		return fieldValue(field, clampParts(next, mode, min, max), o) === v;
	};
	let lo = 0;
	while (lo < values.length && !ok(values[lo]!)) lo++;
	if (lo === values.length) return [-1, -1];
	let hi = values.length - 1;
	while (hi > lo && !ok(values[hi]!)) hi--;
	return [lo, hi];
}

/** Rows a PageUp / PageDown moves a field's wheel. */
export function fieldPage(field: ReelField, o: ReelFieldOptions = {}): number {
	switch (field) {
		case "day":
			return 7;
		case "month":
			return 3;
		case "year":
			return 10;
		case "hour":
			return o.hour12 ? 3 : 6;
		case "minute":
			return Math.max(1, Math.round(15 / normaliseMinuteStep(o.minuteStep)));
		case "period":
			return 1;
	}
}

/**
 * Typing on a wheel: the index of the first value whose label (or number)
 * starts with what was typed, case-insensitive, or -1.
 */
export function matchTyped(
	typed: string,
	values: readonly number[],
	labels: readonly string[],
	field: ReelField
): number {
	const q = typed.trim().toLocaleLowerCase();
	if (!q) return -1;
	const numberOf = (v: number) => (field === "month" ? v + 1 : v);
	const exact = values.findIndex((v) => String(numberOf(v)) === q || pad(numberOf(v)) === q);
	if (exact >= 0) return exact;
	return values.findIndex(
		(v, i) =>
			String(numberOf(v)).startsWith(q) || (labels[i] ?? "").toLocaleLowerCase().startsWith(q)
	);
}

// ---- locale -----------------------------------------------------------------------

/** Field order of the locale's dates and times, e.g. day, month, year for en-GB. */
export function reelFields(mode: ReelMode, locale?: string, hour12?: boolean): ReelField[] {
	const date: ReelField[] = [];
	const time: ReelField[] = [];
	const sample = new Date(2001, 10, 22, 13, 45);
	try {
		if (mode !== "time") {
			for (const part of new Intl.DateTimeFormat(locale, {
				year: "numeric",
				month: "short",
				day: "numeric",
			}).formatToParts(sample)) {
				if (part.type === "day" || part.type === "month" || part.type === "year")
					date.push(part.type);
			}
		}
		if (mode !== "date") {
			for (const part of new Intl.DateTimeFormat(locale, {
				hour: "numeric",
				minute: "2-digit",
				hour12: !!hour12,
			}).formatToParts(sample)) {
				if (part.type === "hour" || part.type === "minute") time.push(part.type);
				if (part.type === "dayPeriod" && hour12) time.push("period");
			}
		}
	} catch {
		/* an unknown locale falls through to the defaults below */
	}
	const dateFields: ReelField[] =
		date.length === 3 && new Set(date).size === 3 ? date : ["day", "month", "year"];
	const base: ReelField[] = hour12 ? ["hour", "minute", "period"] : ["hour", "minute"];
	const timeFields: ReelField[] =
		time.length === base.length && base.every((f) => time.includes(f)) ? time : base;
	return mode === "date"
		? dateFields
		: mode === "time"
			? timeFields
			: [...dateFields, ...timeFields];
}

/** Display labels for a field's values. */
export function fieldLabels(
	field: ReelField,
	values: readonly number[],
	locale?: string
): string[] {
	try {
		if (field === "month") {
			const f = new Intl.DateTimeFormat(locale, { month: "short" });
			return values.map((m) => f.format(new Date(2001, m, 1)).replace(/\.$/, ""));
		}
		if (field === "period") {
			const f = new Intl.DateTimeFormat(locale, { hour: "numeric", hour12: true });
			return values.map(
				(v) =>
					f.formatToParts(new Date(2001, 0, 1, v ? 15 : 3)).find((x) => x.type === "dayPeriod")
						?.value ?? (v ? "PM" : "AM")
			);
		}
	} catch {
		/* fall through */
	}
	if (field === "month") return values.map((m) => String(m + 1));
	if (field === "period") return values.map((v) => (v ? "PM" : "AM"));
	if (field === "minute" || field === "hour") return values.map((v) => pad(v));
	return values.map((v) => String(v));
}

/** Spoken text of a field value (aria-valuetext): long month names, full periods. */
export function fieldValueText(field: ReelField, value: number, locale?: string): string {
	try {
		if (field === "month")
			return new Intl.DateTimeFormat(locale, { month: "long" }).format(new Date(2001, value, 1));
	} catch {
		/* fall through */
	}
	if (field === "period") return fieldLabels("period", [value], locale)[0]!;
	if (field === "minute") return pad(value);
	return String(value);
}

const FIELD_NAMES: Record<ReelField, string> = {
	day: "Day",
	month: "Month",
	year: "Year",
	hour: "Hours",
	minute: "Minutes",
	period: "AM/PM",
};

/** The accessible name of a field's wheel, in the locale when the runtime knows it. */
export function fieldName(field: ReelField, locale?: string): string {
	try {
		const names = new Intl.DisplayNames(locale ? [locale] : undefined, {
			type: "dateTimeField",
		});
		const name = names.of(field === "period" ? "dayPeriod" : field);
		if (name) return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
	} catch {
		/* fall through */
	}
	return FIELD_NAMES[field];
}
