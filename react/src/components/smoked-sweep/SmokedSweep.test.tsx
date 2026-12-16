import { createRef } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SmokedSweep, type SmokedSweepHandle } from "./SmokedSweep.js";

afterEach(cleanup);

describe("SmokedSweep", () => {
	it("renders no markup", async () => {
		const { renderToString } = await import("react-dom/server");
		expect(renderToString(<SmokedSweep />)).toBe("");
		const { container } = render(<SmokedSweep />);
		expect(container.innerHTML).toBe("");
	});

	it("sweeps with its options, reports phases and swaps while covered", async () => {
		const ref = createRef<SmokedSweepHandle>();
		const onPhaseChange = vi.fn();
		render(<SmokedSweep ref={ref} duration={240} direction="up" onPhaseChange={onPhaseChange} />);
		const swap = vi.fn();
		await act(async () => {
			await ref.current!.sweep(swap);
		});
		expect(swap).toHaveBeenCalledTimes(1);
		expect(onPhaseChange).toHaveBeenCalled();
		expect(document.querySelector("[data-smoked-sweep]")).toBeNull();
	});

	it("cancels a running sweep", async () => {
		const ref = createRef<SmokedSweepHandle>();
		render(<SmokedSweep ref={ref} duration={4000} />);
		const run = ref.current!.sweep();
		setTimeout(() => ref.current!.cancel(), 20);
		await expect(run).rejects.toMatchObject({ name: "AbortError" });
	});

	it("cancels its sweep when unmounted", async () => {
		const ref = createRef<SmokedSweepHandle>();
		const { unmount } = render(<SmokedSweep ref={ref} duration={4000} />);
		const run = ref.current!.sweep();
		setTimeout(unmount, 20);
		await expect(run).rejects.toMatchObject({ name: "AbortError" });
		expect(document.querySelector("[data-smoked-sweep]")).toBeNull();
	});
});
