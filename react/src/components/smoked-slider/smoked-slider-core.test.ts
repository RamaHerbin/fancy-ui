import { describe, expect, it } from "vitest";
import {
	SLIDER_HEIGHT,
	SLIDER_LENS_INSET,
	SLIDER_THUMB,
	SLIDER_THUMB_OPEN,
	SLIDER_TRACK_HEIGHT,
	sliderClamp,
	sliderFillRect,
	sliderFraction,
	sliderPhysicalX,
	sliderSnap,
	sliderThumbOffset,
	sliderThumbRect,
	sliderTrackRect,
} from "./smoked-slider-core";

const track = { width: 300, height: SLIDER_HEIGHT };

describe("value maths", () => {
	it("clamps to the range", () => {
		expect(sliderClamp(150, 0, 100)).toBe(100);
		expect(sliderClamp(-5, 0, 100)).toBe(0);
		expect(sliderClamp(42, 0, 100)).toBe(42);
		expect(sliderClamp(Number.NaN, 10, 20)).toBe(10);
		expect(sliderClamp(5, 10, 0)).toBe(10);
	});

	it("snaps to the step grid as a native range input does", () => {
		expect(sliderSnap(51, 0, 100, 25)).toBe(50);
		expect(sliderSnap(62.5, 0, 100, 25)).toBe(75);
		expect(sliderSnap(99, 0, 100, 25)).toBe(100);
		expect(sliderSnap(7, 2, 12, 3)).toBe(8);
		expect(sliderSnap(12, 2, 12, 3)).toBe(11);
		expect(sliderSnap(0.30000000000000004, 0, 1, 0.1)).toBe(0.3);
		expect(sliderSnap(0.29, 0, 0.3, 0.1)).toBe(0.3);
		expect(sliderSnap(1.26, 0.05, 2, 0.1)).toBe(1.25);
		expect(sliderSnap(150, 0, 100, 1)).toBe(100);
		expect(sliderSnap(-5, 0, 100, 1)).toBe(0);
		expect(sliderSnap(42.4, 0, 100, 0)).toBe(42);
		expect(sliderSnap(42.4, 0, 100, Number.NaN)).toBe(42);
		expect(sliderSnap(Number.NaN, 10, 20, 1)).toBe(10);
	});

	it("maps a value to its fraction of the range", () => {
		expect(sliderFraction(25, 0, 100)).toBe(0.25);
		expect(sliderFraction(-1, 0, 1)).toBe(0);
		expect(sliderFraction(-1, -2, 0)).toBe(0.5);
		expect(sliderFraction(500, 0, 100)).toBe(1);
		expect(sliderFraction(3, 5, 5)).toBe(0);
		expect(sliderFraction(3, 9, 1)).toBe(0);
	});
});

describe("thumb placement", () => {
	it("sits where a native thumb of the same width sits", () => {
		expect(sliderThumbOffset(0, 300, 30)).toBe(15);
		expect(sliderThumbOffset(1, 300, 30)).toBe(285);
		expect(sliderThumbOffset(0.5, 300, 30)).toBe(150);
		expect(sliderThumbOffset(2, 300, 30)).toBe(285);
		expect(sliderThumbOffset(Number.NaN, 300, 30)).toBe(15);
	});

	it("flips to the right edge in right-to-left", () => {
		expect(sliderPhysicalX(15, 300)).toBe(15);
		expect(sliderPhysicalX(15, 300, true)).toBe(285);
	});

	it("is a pill at rest and a lens when open, centred on the thumb", () => {
		const rest = sliderThumbRect(150, 0, track);
		expect(rest.width).toBe(SLIDER_THUMB.width);
		expect(rest.height).toBe(SLIDER_THUMB.height);
		expect(rest.x + rest.width / 2).toBe(150);
		expect(rest.y + rest.height / 2).toBe(track.height / 2);
		const open = sliderThumbRect(150, 1, track);
		expect(open.width).toBe(SLIDER_THUMB_OPEN.width);
		expect(open.height).toBe(SLIDER_THUMB_OPEN.height);
		expect(open.x + open.width / 2).toBe(150);
	});

	it("keeps an opened lens inside the track ends instead of letting it squash", () => {
		const start = sliderThumbRect(sliderThumbOffset(0, 300, SLIDER_THUMB.width), 1, track);
		expect(start.x).toBe(SLIDER_LENS_INSET);
		const end = sliderThumbRect(sliderThumbOffset(1, 300, SLIDER_THUMB.width), 1, track);
		expect(end.x + end.width).toBe(300 - SLIDER_LENS_INSET);
	});

	it("follows a spring past open without collapsing", () => {
		expect(sliderThumbRect(150, 1.2, track).width).toBeGreaterThan(SLIDER_THUMB_OPEN.width);
		expect(sliderThumbRect(150, -5, track).width).toBe(2);
	});

	it("centres on a track too short for the thumb", () => {
		const tiny = { width: 20, height: SLIDER_HEIGHT };
		const r = sliderThumbRect(3, 1, tiny);
		expect(r.x + r.width / 2).toBe(10);
	});
});

describe("track and fill", () => {
	it("centres the glass track vertically", () => {
		expect(sliderTrackRect(track)).toEqual({
			x: 0,
			y: (SLIDER_HEIGHT - SLIDER_TRACK_HEIGHT) / 2,
			width: 300,
			height: SLIDER_TRACK_HEIGHT,
		});
	});

	it("fills from the start edge to the thumb centre", () => {
		expect(sliderFillRect(120, track)).toMatchObject({ x: 0, width: 120 });
		expect(sliderFillRect(120, track, true)).toMatchObject({ x: 120, width: 180 });
		expect(sliderFillRect(-10, track)).toMatchObject({ x: 0, width: 0 });
		expect(sliderFillRect(999, track)).toMatchObject({ width: 300 });
	});
});
