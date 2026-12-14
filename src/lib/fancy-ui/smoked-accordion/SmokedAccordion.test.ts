import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedAccordionHarness from "./SmokedAccordionHarness.test.svelte";

function makeShape() {
	return { update: vi.fn(), remove: vi.fn(), press: vi.fn(), release: vi.fn(), hover: vi.fn() };
}
let shapes: ReturnType<typeof makeShape>[] = [];
const view = {
	addShape: vi.fn((..._args: unknown[]) => {
		const s = makeShape();
		shapes.push(s);
		return s;
	}),
	update: vi.fn(),
	refresh: vi.fn(),
	detach: vi.fn(),
};
const attach = vi.fn<(...args: unknown[]) => typeof view | null>(() => view);

vi.mock("../_internals/glass/glass-engine.js", async (original) => ({
	...(await original<typeof import("../_internals/glass/glass-engine")>()),
	attachGlass: (...args: unknown[]) => attach(...args),
}));

function setReducedMotion(matches: boolean): void {
	window.matchMedia = ((query: string) => ({
		matches: matches && query.includes("reduce"),
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
	})) as unknown as typeof window.matchMedia;
}

const triggers = (c: HTMLElement) =>
	Array.from(c.querySelectorAll<HTMLButtonElement>("[data-smoked-accordion-trigger]"));
const regions = (c: HTMLElement) =>
	Array.from(c.querySelectorAll<HTMLElement>(".fancy-smoked-accordion-content"));

describe("SmokedAccordion", () => {
	beforeEach(() => {
		shapes = [];
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.update.mockClear();
		view.detach.mockClear();
		setReducedMotion(false);
	});

	afterEach(() => cleanup());

	it("renders headings, buttons and labelled regions over one decorative canvas", () => {
		const { container } = render(SmokedAccordionHarness, { props: { value: "item-1" } });
		const root = container.querySelector("[data-smoked-accordion]")!;
		expect(root.hasAttribute("data-glass-host")).toBe(true);
		const canvas = root.querySelectorAll("canvas");
		expect(canvas).toHaveLength(1);
		expect(canvas[0]!.getAttribute("aria-hidden")).toBe("true");
		const headings = container.querySelectorAll("[role=heading]");
		expect(headings).toHaveLength(3);
		expect(headings[0]!.getAttribute("aria-level")).toBe("3");
		const t = triggers(container);
		const r = regions(container);
		expect(t.map((b) => b.getAttribute("aria-expanded"))).toEqual(["false", "true", "false"]);
		expect(t[1]!.getAttribute("aria-controls")).toBe(r[1]!.id);
		expect(r[1]!.getAttribute("aria-labelledby")).toBe(t[1]!.id);
		expect(r[1]!.hasAttribute("hidden")).toBe(false);
		expect(r[0]!.getAttribute("hidden")).toBe("until-found");
		// A closed panel is not a landmark: no role, no name.
		expect(r[1]!.getAttribute("role")).toBe("region");
		expect(r[0]!.hasAttribute("role")).toBe(false);
		expect(r[0]!.hasAttribute("aria-labelledby")).toBe(false);
	});

	it("honours headingLevel", () => {
		const { container } = render(SmokedAccordionHarness, { props: { headingLevel: 2 } });
		expect(container.querySelector("[role=heading]")!.getAttribute("aria-level")).toBe("2");
	});

	it("single: opening one closes the other; not collapsible keeps it open and says so", async () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedAccordionHarness, { props: { onValueChange } });
		const t = triggers(container);
		await fireEvent.click(t[0]!);
		expect(onValueChange).toHaveBeenLastCalledWith("item-0");
		await fireEvent.click(t[2]!);
		expect(onValueChange).toHaveBeenLastCalledWith("item-2");
		expect(t[0]!.getAttribute("aria-expanded")).toBe("false");
		expect(t[2]!.getAttribute("aria-disabled")).toBe("true");
		await fireEvent.click(t[2]!);
		expect(onValueChange).toHaveBeenCalledTimes(2);
		expect(t[2]!.getAttribute("aria-expanded")).toBe("true");
	});

	it("single collapsible closes the open item", async () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedAccordionHarness, {
			props: { value: "item-0", collapsible: true, onValueChange },
		});
		await fireEvent.click(triggers(container)[0]!);
		expect(onValueChange).toHaveBeenLastCalledWith("");
	});

	it("multiple: items open independently and value is a list", async () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedAccordionHarness, {
			props: { type: "multiple", value: ["item-0"], onValueChange },
		});
		await fireEvent.click(triggers(container)[2]!);
		expect(onValueChange).toHaveBeenLastCalledWith(["item-0", "item-2"]);
		await fireEvent.click(triggers(container)[0]!);
		expect(onValueChange).toHaveBeenLastCalledWith(["item-2"]);
	});

	it("arrows, Home and End move focus between enabled triggers", async () => {
		const { container } = render(SmokedAccordionHarness, { props: { count: 4, disabledIndex: 2 } });
		const t = triggers(container);
		expect(t[2]!.disabled).toBe(true);
		t[1]!.focus();
		await fireEvent.keyDown(t[1]!, { key: "ArrowDown" });
		expect(document.activeElement).toBe(t[3]);
		await fireEvent.keyDown(t[3]!, { key: "ArrowDown" });
		expect(document.activeElement).toBe(t[0]);
		await fireEvent.keyDown(t[0]!, { key: "ArrowUp" });
		expect(document.activeElement).toBe(t[3]);
		await fireEvent.keyDown(t[3]!, { key: "Home" });
		expect(document.activeElement).toBe(t[0]);
		await fireEvent.keyDown(t[0]!, { key: "End" });
		expect(document.activeElement).toBe(t[3]);
	});

	it("find in page opens a closed item", async () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedAccordionHarness, { props: { onValueChange } });
		await fireEvent(regions(container)[1]!, new Event("beforematch"));
		expect(onValueChange).toHaveBeenLastCalledWith("item-1");
	});

	it("gives each item a body shape on one view with a hard union, listening on its trigger", async () => {
		const { container } = render(SmokedAccordionHarness);
		await tick();
		expect(attach).toHaveBeenCalledTimes(1);
		expect(attach.mock.calls[0]![0]).toMatchObject({ union: 0 });
		expect(view.addShape).toHaveBeenCalledTimes(3);
		const t = triggers(container);
		expect(view.addShape.mock.calls.map((c) => c[0])).toEqual(t);
		expect(view.addShape.mock.calls[0]![1]).toMatchObject({ kind: "body", swell: false });
	});

	it("draws items past the eighth with a CSS tile of their own", async () => {
		const { container } = render(SmokedAccordionHarness, { props: { count: 10 } });
		await tick();
		expect(view.addShape).toHaveBeenCalledTimes(8);
		const items = container.querySelectorAll("[data-smoked-accordion-item]");
		expect(items[7]!.hasAttribute("data-glass-overflow")).toBe(false);
		expect(items[8]!.hasAttribute("data-glass-overflow")).toBe(true);
		expect(items[9]!.hasAttribute("data-glass-overflow")).toBe(true);
	});

	it("keeps the CSS fallback when the engine is absent", async () => {
		attach.mockImplementation(() => null);
		const { container } = render(SmokedAccordionHarness);
		await tick();
		expect(view.addShape).not.toHaveBeenCalled();
		expect(container.querySelector("[data-smoked-accordion]")!.hasAttribute("data-glass")).toBe(
			false
		);
	});

	it("passes reduced motion to the view and detaches on unmount", async () => {
		setReducedMotion(true);
		const { unmount } = render(SmokedAccordionHarness);
		await tick();
		expect(attach.mock.calls[0]![0]).toMatchObject({ reducedMotion: true });
		unmount();
		expect(view.detach).toHaveBeenCalled();
	});
});

describe("SmokedAccordion tone", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.update.mockClear();
		setReducedMotion(true);
	});

	afterEach(() => cleanup());

	it("passes the tone to the engine and the fixed tone to the host", async () => {
		const { container, rerender } = render(SmokedAccordionHarness);
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ tone: "day" });
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		await rerender({ tone: "night" });
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
