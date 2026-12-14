import { cleanup, fireEvent, render } from "@testing-library/vue";
import { renderToString } from "vue/server-renderer";
import { createSSRApp, defineComponent, h, nextTick, ref } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedSwitch from "./SmokedSwitch.vue";
import { FIELD_KEY, type FieldContext } from "../../internals/field.js";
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

vi.mock("../../internals/glass/glass-engine.js", async (original) => ({
	...(await original<typeof import("../../internals/glass/glass-engine.js")>()),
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

const context: FieldContext = {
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

function input(container: Element): HTMLInputElement {
	return container.querySelector("input")!;
}

describe("SmokedSwitch", () => {
	beforeEach(reset);
	afterEach(() => cleanup());

	it("is a native checkbox with role switch inside a label, over a decorative canvas", () => {
		const { getByRole, container } = render(SmokedSwitch, {
			slots: { default: "<span>Night mode</span>" },
		});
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

	it("puts the decorative canvas and the CSS knob in server markup", async () => {
		const html = await renderToString(
			createSSRApp(SmokedSwitch, { checked: true, label: "Wi-Fi" })
		);
		expect(html).toContain('role="switch"');
		expect(html).toContain('aria-checked="true"');
		expect(html).toContain('data-state="checked"');
		expect(html).toMatch(/<canvas[^>]*aria-hidden="true"/);
		expect(html).toContain("fancy-smoked-switch-knob");
		expect(html).not.toContain('data-glass="on"');
		expect(await renderToString(createSSRApp(SmokedSwitch))).toBe(
			await renderToString(createSSRApp(SmokedSwitch))
		);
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

	it("toggles on click, updates the model and calls onCheckedChange", async () => {
		const onCheckedChange = vi.fn();
		const { container } = render(SmokedSwitch, { props: { label: "Wi-Fi", onCheckedChange } });
		await fireEvent.click(input(container));
		expect(onCheckedChange).toHaveBeenCalledWith(true);
		expect(input(container).getAttribute("aria-checked")).toBe("true");
		expect(container.querySelector("[data-glass-host]")!.getAttribute("data-state")).toBe(
			"checked"
		);
	});

	it("writes the state back through v-model:checked", async () => {
		const Parent = defineComponent({
			setup() {
				const on = ref(false);
				return () => [
					h(SmokedSwitch, {
						checked: on.value,
						"onUpdate:checked": (v: boolean) => (on.value = v),
						label: "Wi-Fi",
					}),
					h("output", String(on.value)),
				];
			},
		});
		const { container } = render(Parent);
		await fireEvent.click(input(container));
		expect(container.querySelector("output")!.textContent).toBe("true");
	});

	it("follows a form reset back to the authored state", async () => {
		const form = document.body.appendChild(document.createElement("form"));
		const onCheckedChange = vi.fn();
		const { container } = render(SmokedSwitch, {
			container: form,
			props: { label: "Sync", name: "sync", checked: true, onCheckedChange },
		});
		const el = input(container);
		const host = container.querySelector("[data-glass-host]")!;
		expect(el.defaultChecked).toBe(true);
		await fireEvent.click(el);
		await nextTick();
		expect(host.getAttribute("data-state")).toBe("unchecked");
		form.reset();
		await new Promise((r) => setTimeout(r, 0));
		await nextTick();
		expect(el.checked).toBe(true);
		expect(new FormData(form).get("sync")).toBe("on");
		expect(el.getAttribute("aria-checked")).toBe("true");
		expect(host.getAttribute("data-state")).toBe("checked");
		expect(onCheckedChange).toHaveBeenLastCalledWith(true);
		form.remove();
	});

	it("moves the knob to the end and lights the glass while on; the light fades when off", async () => {
		const { container } = render(SmokedSwitch, { props: { label: "Wi-Fi" } });
		const [track, knob] = shapes;
		await fireEvent.click(input(container));
		await nextTick();
		expect(knob!.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ rect: switchKnobRect(1, SMOKED_SWITCH_SIZES.md) })
		);
		expect(track!.press).toHaveBeenCalledTimes(1);
		expect(knob!.press).toHaveBeenCalledTimes(1);
		await fireEvent.click(input(container));
		await nextTick();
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

	it("follows a value set from outside", async () => {
		const { container, rerender } = render(SmokedSwitch, { props: { label: "Wi-Fi" } });
		await rerender({ checked: true });
		await nextTick();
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
		await nextTick();
		const lg = SMOKED_SWITCH_SIZES.lg;
		expect(container.querySelector("[data-glass-host]")!.getAttribute("data-size")).toBe("lg");
		expect(shapes[0]!.update).toHaveBeenCalledWith(
			expect.objectContaining({ rect: { x: 0, y: 0, width: lg.width, height: lg.height } })
		);
	});

	it("forwards a glow change to both shapes without re-attaching", async () => {
		const { rerender } = render(SmokedSwitch, { props: { label: "Wi-Fi" } });
		await rerender({ glow: "amber" });
		await nextTick();
		expect(attach).toHaveBeenCalledTimes(1);
		expect(shapes[0]!.update).toHaveBeenLastCalledWith({ glow: "amber" });
		expect(shapes[1]!.update).toHaveBeenLastCalledWith({ glow: "amber" });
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
		const { container } = render(SmokedSwitch, {
			props: { id: "own-id", disabled: false, label: "Field" },
			global: { provide: { [FIELD_KEY as symbol]: context } },
		});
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
			props: { label: "Wi-Fi", class: "gap-6" },
			attrs: { "data-testid": "wifi" },
		});
		expect(container.querySelector("label")!.className).toContain("gap-6");
		expect(input(container).getAttribute("data-testid")).toBe("wifi");
	});

	it("forwards tone to the engine and keeps a fixed tone on the host", async () => {
		const { container, rerender } = render(SmokedSwitch, { props: {} });
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.tone).toBe("auto");
		const host = container.querySelector("[data-glass-host]")!;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ tone: "day" });
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
	});
});
