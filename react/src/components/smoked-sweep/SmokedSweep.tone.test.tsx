import { createRef } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SmokedSweep, type SmokedSweepHandle } from "./SmokedSweep.js";

const sweep = vi.fn<(options: Record<string, unknown>) => Promise<void>>(() => Promise.resolve());

vi.mock("./smoked-sweep.js", async (original) => ({
	...(await original<typeof import("./smoked-sweep.js")>()),
	smokedSweep: (options: Record<string, unknown>) => sweep(options),
}));

afterEach(() => {
	cleanup();
	sweep.mockClear();
});

describe("SmokedSweep tone", () => {
	it("defaults to auto and forwards the tone to smokedSweep", async () => {
		const ref = createRef<SmokedSweepHandle>();
		const { rerender } = render(<SmokedSweep ref={ref} />);
		await act(async () => {
			await ref.current!.sweep();
		});
		expect(sweep.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		rerender(<SmokedSweep ref={ref} tone="day" />);
		await act(async () => {
			await ref.current!.sweep();
		});
		expect(sweep.mock.calls[1]![0]).toMatchObject({ tone: "day" });
	});
});
