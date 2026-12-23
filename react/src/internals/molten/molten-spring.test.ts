import { describe, expect, it } from "vitest";
import {
	createSpring,
	snapSpring,
	springAtRest,
	stepSpring,
	SPRING_MAX_DT,
	SPRING_REST_DISTANCE,
} from "./molten-spring.js";

function run(damping: number, frequency = 3, seconds = 4) {
	const s = createSpring(0, frequency, damping);
	s.target = 1;
	let peak = 0;
	let steps = 0;
	for (let t = 0; t < seconds; t += 1 / 60) {
		stepSpring(s, 1 / 60);
		peak = Math.max(peak, s.value);
		steps++;
	}
	return { s, peak, steps };
}

describe("molten spring", () => {
	it("converges to its target for under-, critically and over-damped ratios", () => {
		for (const z of [0.4, 0.72, 1, 1.6]) {
			const { s } = run(z);
			expect(s.value).toBe(1);
			expect(s.velocity).toBe(0);
			expect(springAtRest(s)).toBe(true);
		}
	});

	it("overshoots only when under-damped", () => {
		expect(run(0.4).peak).toBeGreaterThan(1.05);
		expect(run(1).peak).toBeLessThanOrEqual(1);
		expect(run(1.6).peak).toBeLessThanOrEqual(1);
	});

	it("does not depend on the frame rate", () => {
		const a = createSpring(0, 3, 0.7);
		const b = createSpring(0, 3, 0.7);
		a.target = b.target = 1;
		for (let i = 0; i < 30; i++) stepSpring(a, 1 / 60);
		for (let i = 0; i < 60; i++) stepSpring(b, 1 / 120);
		expect(a.value).toBeCloseTo(b.value, 9);
		expect(a.velocity).toBeCloseTo(b.velocity, 7);
	});

	it("clamps a long step to SPRING_MAX_DT", () => {
		const a = createSpring(0, 3, 0.7);
		const b = createSpring(0, 3, 0.7);
		a.target = b.target = 1;
		stepSpring(a, 5);
		stepSpring(b, SPRING_MAX_DT);
		expect(a.value).toBe(b.value);
		expect(a.velocity).toBe(b.velocity);
	});

	it("ignores a negative step", () => {
		const s = createSpring(0, 3, 0.7);
		s.target = 1;
		stepSpring(s, -1);
		expect(s.value).toBe(0);
	});

	it("snaps once inside the rest threshold and reports rest", () => {
		const s = createSpring(0, 3, 0.7);
		s.target = SPRING_REST_DISTANCE / 2;
		expect(springAtRest(s)).toBe(true);
		expect(stepSpring(s, 1 / 60)).toBe(false);
		expect(s.value).toBe(s.target);
		expect(s.velocity).toBe(0);
	});

	it("keeps moving while velocity is above the threshold even at the target", () => {
		const s = createSpring(1, 3, 0.7);
		s.target = 1;
		s.velocity = 2;
		expect(springAtRest(s)).toBe(false);
		expect(stepSpring(s, 1 / 60)).toBe(true);
	});

	it("comes to rest with zero or negative damping", () => {
		for (const z of [0, -1]) {
			const { s } = run(z, 3, 30);
			expect(springAtRest(s)).toBe(true);
			expect(s.value).toBe(1);
		}
	});

	it("never keeps moving on non-finite parameters or state", () => {
		for (const patch of [
			{ damping: Number.NaN },
			{ frequency: Number.NaN },
			{ value: Number.NaN },
			{ velocity: Number.POSITIVE_INFINITY },
		]) {
			const s = { ...createSpring(0, 3, 0.7), target: 1, ...patch };
			expect(stepSpring(s, 1 / 60)).toBe(false);
			expect(s.value).toBe(1);
			expect(s.velocity).toBe(0);
		}
		const s = createSpring(0, 3, 0.7);
		s.target = Number.NaN;
		expect(stepSpring(s, 1 / 60)).toBe(false);
		expect(s.value).toBe(0);
	});

	it("snapSpring jumps to the target", () => {
		const s = createSpring(0, 3, 0.7);
		s.target = 5;
		s.velocity = 3;
		snapSpring(s);
		expect(s.value).toBe(5);
		expect(s.velocity).toBe(0);
	});
});
