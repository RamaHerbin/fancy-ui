import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { createRawSnippet, flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedSwitch from "./SmokedSwitch.svelte";
import FieldHarness from "./SmokedSwitchFieldHarness.test.svelte";
import { SMOKED_SWITCH_SIZES, switchKnobRect } from "./smoked-switch-core";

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

const context = {
	controlId: "ctx-id",
	describedBy: "ctx-help",
	invalid: true,
	required: true,
	disabled: true,
};

function reset() {
	shapes = [];
	attach.mockClear();
	attach.mockImplementation(() => view);
	view.addShape.mockClear();
	view.update.mockClear();
	view.detach.mockClear();
	setReducedMotion(true);
}

const text = createRawSnippet(() => ({ render: () => "<span>Night mode</span>" }));

function input(container: HTMLElement): HTMLInputElement {
	return container.querySelector("input")!;
}

describe("SmokedSwitch", () => {
	beforeEach(reset);
	afterEach(() => cleanup());

	it("is a native checkbox with role switch inside a label, over a decorative canvas", () => {
		const { getByRole, container } = render(SmokedSwitch, { props: { children: text } });
		const sw = getByRole("switch", { name: "Night mode" }) as HTMLInputElement;
		expect(sw.type).toBe("checkbox");
		expect(sw.getAttribute("aria-checked")).toBe("false");
		const host = container.querySelector("[data-glass-host]")!;
		expect(host.contains(sw)).toBe(true);
		expect(host.closest("label")).not.toBeNull();
		const canvas = host.querySelector("canvas")!;
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(canvas.hasAttribute("data-glass-canvas")).toBe(true);
		expect(host.getAttribute("data-size")).toBe("md");
		expect(host.getAttribute("data-state")).toBe("unchecked");
	});

	it("attaches one view: a track body and a knob lens, both anchored on the canvas", () => {
		const { container } = render(SmokedSwitch, { props: { glow: "cyan" } });
		const host = container.querySelector<HTMLElement>("[data-glass-host]")!;
		const canvas = host.querySelector("canvas")!;
		expect(attach).toHaveBeenCalledTimes(1);
		expect(attach.mock.calls[0]![0]).toMatchObject({ host, canvas, reducedMotion: true });
		const [trackCall, knobCall] = view.addShape.mock.calls;
		const m = SMOKED_SWITCH_SIZES.md;
		expect(trackCall).toEqual([
			canvas,
			expect.objectContaining({
				kind: "body",
				glow: "cyan",
				radius: m.height / 2,
				rect: { x: 0, y: 0, width: m.width, height: m.height },
			}),
		]);
		expect(knobCall).toEqual([
			canvas,
			expect.objectContaining({ kind: "lens", glow: "cyan", rect: switchKnobRect(0, m) }),
		]);
	});

	it("toggles on click, updates the binding and calls onCheckedChange", async () => {
		const onCheckedChange = vi.fn();
		const { container } = render(SmokedSwitch, { props: { label: "Wi-Fi", onCheckedChange } });
		await fireEvent.click(input(container));
		expect(onCheckedChange).toHaveBeenCalledWith(true);
		expect(input(container).getAttribute("aria-checked")).toBe("true");
		expect(container.querySelector("[data-glass-host]")!.getAttribute("data-state")).toBe(
			"checked"
		);
	});

	it("moves the knob to the end and lights the glass while on; the light fades when off", async () => {
		const { container } = render(SmokedSwitch, { props: { label: "Wi-Fi" } });
		const [track, knob] = shapes;
		await fireEvent.click(input(container));
		flushSync();
		expect(knob!.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ rect: switchKnobRect(1, SMOKED_SWITCH_SIZES.md) })
		);
		expect(track!.press).toHaveBeenCalledTimes(1);
		expect(knob!.press).toHaveBeenCalledTimes(1);
		await fireEvent.click(input(container));
		flushSync();
		expect(track!.release).toHaveBeenCalled();
		expect(knob!.release).toHaveBeenCalled();
		expect(knob!.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ rect: switchKnobRect(0, SMOKED_SWITCH_SIZES.md) })
		);
	});

	it("starts lit when mounted on", () => {
		render(SmokedSwitch, { props: { checked: true, label: "Wi-Fi" } });
		expect(shapes[0]!.press).toHaveBeenCalledTimes(1);
	});

	it("follows a bound value set from outside", async () => {
		const { container, rerender } = render(SmokedSwitch, { props: { label: "Wi-Fi" } });
		await rerender({ checked: true });
		expect(input(container).checked).toBe(true);
		expect(shapes[1]!.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ rect: switchKnobRect(1, SMOKED_SWITCH_SIZES.md) })
		);
	});

	it("swells the knob while Space is held, before it crosses", async () => {
		setReducedMotion(false);
		const { container } = render(SmokedSwitch, { props: { label: "Wi-Fi" } });
		await fireEvent.keyDown(input(container), { key: " " });
		expect(shapes[1]!.hover).toHaveBeenCalledWith(true);
	});

	it("re-sizes the glass with the size prop", async () => {
		const { container, rerender } = render(SmokedSwitch, { props: { label: "Wi-Fi" } });
		await rerender({ size: "lg" });
		const lg = SMOKED_SWITCH_SIZES.lg;
		expect(container.querySelector("[data-glass-host]")!.getAttribute("data-size")).toBe("lg");
		expect(shapes[0]!.update).toHaveBeenCalledWith(
			expect.objectContaining({ rect: { x: 0, y: 0, width: lg.width, height: lg.height } })
		);
	});

	it("follows a form reset back to the authored state", async () => {
		const form = document.body.appendChild(document.createElement("form"));
		const onCheckedChange = vi.fn();
		const { container } = render(SmokedSwitch, {
			target: form,
			props: { label: "Sync", name: "sync", checked: true, onCheckedChange },
		});
		const el = input(container);
		const host = container.querySelector("[data-glass-host]")!;
		expect(el.defaultChecked).toBe(true);
		await fireEvent.click(el);
		expect(host.getAttribute("data-state")).toBe("unchecked");
		form.reset();
		await new Promise((r) => setTimeout(r, 0));
		await Promise.resolve();
		expect(el.checked).toBe(true);
		expect(new FormData(form).get("sync")).toBe("on");
		expect(el.getAttribute("aria-checked")).toBe("true");
		expect(host.getAttribute("data-state")).toBe("checked");
		expect(onCheckedChange).toHaveBeenLastCalledWith(true);
		form.remove();
	});

	it("refuses a synthetic change while disabled", async () => {
		const onCheckedChange = vi.fn();
		const { container } = render(SmokedSwitch, {
			props: { label: "Wi-Fi", disabled: true, onCheckedChange },
		});
		const el = input(container);
		expect(el.disabled).toBe(true);
		el.checked = true;
		await fireEvent.change(el);
		expect(el.checked).toBe(false);
		expect(onCheckedChange).not.toHaveBeenCalled();
	});

	it("submits its value through FormData when on and named", () => {
		const { container } = render(SmokedSwitch, {
			props: { checked: true, name: "alerts", value: "yes", label: "Alerts" },
		});
		const form = document.createElement("form");
		form.appendChild(container.querySelector("label")!);
		expect(new FormData(form).get("alerts")).toBe("yes");
	});

	it("takes id, required, disabled and invalid from a surrounding FormField", () => {
		const { container } = render(FieldHarness, { props: { context } });
		const el = input(container);
		expect(el.id).toBe("ctx-id");
		expect(el.required).toBe(true);
		expect(el.disabled).toBe(true);
		expect(el.getAttribute("aria-invalid")).toBe("true");
		expect(el.getAttribute("aria-describedby")).toBe("ctx-help");
	});

	it("keeps the CSS glass when the engine cannot start, and detaches on unmount", () => {
		attach.mockImplementation(() => null);
		const a = render(SmokedSwitch, { props: { label: "Wi-Fi" } });
		expect(a.container.querySelector("[data-glass-host]")!.hasAttribute("data-glass")).toBe(false);
		expect(view.addShape).not.toHaveBeenCalled();
		cleanup();
		attach.mockImplementation(() => view);
		const b = render(SmokedSwitch, { props: { label: "Wi-Fi" } });
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("merges the class onto the label and forwards native attributes to the input", () => {
		const { container } = render(SmokedSwitch, {
			props: { label: "Wi-Fi", class: "gap-6", "data-testid": "wifi" },
		});
		expect(container.querySelector("label")!.className).toContain("gap-6");
		expect(input(container).getAttribute("data-testid")).toBe("wifi");
	});
});

describe("SmokedSwitch tone", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.update.mockClear();
	});

	afterEach(() => cleanup());

	it("passes the tone to the engine and the fixed tone to the host", async () => {
		const { container, rerender } = render(SmokedSwitch, { props: { label: "A" } });
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ label: "A", tone: "day" });
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		await rerender({ label: "A", tone: "night" });
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
