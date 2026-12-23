import { cleanup, fireEvent, render } from "@testing-library/vue";
import { renderToString } from "vue/server-renderer";
import { createSSRApp, nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MoltenSwitch from "./MoltenSwitch.vue";
import { switchTravel, MOLTEN_SWITCH_SIZES } from "./molten-switch-core";

const view = {
	setScene: vi.fn(),
	pointer: vi.fn(),
	refresh: vi.fn(),
	detach: vi.fn(),
};
const attach = vi.fn<(...args: unknown[]) => typeof view | null>(() => view);

vi.mock("../../internals/molten/molten-engine.js", async (original) => ({
	...(await original<typeof import("../../internals/molten/molten-engine.js")>()),
	attachMolten: (...args: unknown[]) => attach(...args),
}));

function setReducedMotion(matches: boolean): void {
	window.matchMedia = ((query: string) => ({
		matches: matches && query.includes("reduce"),
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
	})) as unknown as typeof window.matchMedia;
}

function reset() {
	attach.mockReset();
	attach.mockImplementation(() => view);
	view.setScene.mockClear();
	view.detach.mockClear();
	setReducedMotion(false);
}

function sw(container: Element): HTMLButtonElement {
	return container.querySelector('button[role="switch"]')!;
}

/** jsdom has no PointerEvent: a plain event carrying the pointer fields the wrapper reads. */
async function pointer(
	el: Element,
	type: "pointerdown" | "pointermove" | "pointerup" | "pointercancel",
	init: { pointerId?: number; button?: number; isPrimary?: boolean; clientX?: number } = {}
): Promise<void> {
	const event = new Event(type, { bubbles: true, cancelable: true });
	Object.assign(event, { pointerId: 1, button: 0, isPrimary: true, clientX: 0 }, init);
	el.dispatchEvent(event);
	await nextTick();
}

/** Every scene the wrapper sent, merged in order: what the engine would hold. */
function engineScene(): Record<string, unknown> {
	const first = (attach.mock.calls[0]?.[0] as { scene?: object } | undefined)?.scene ?? {};
	return view.setScene.mock.calls.reduce<Record<string, unknown>>(
		(acc, [spec]) => ({ ...acc, ...(spec as object) }),
		{ ...first }
	);
}

const text = { default: "<span>Dark mode</span>" };
const icons = { iconOff: "<i>sun</i>", iconOn: "<i>moon</i>" };

describe("MoltenSwitch", () => {
	beforeEach(reset);
	afterEach(cleanup);

	it("is a native button with role switch inside a label, over a decorative canvas", () => {
		const { getByRole, container } = render(MoltenSwitch, { slots: text });
		const el = getByRole("switch", { name: "Dark mode" });
		expect(el.tagName).toBe("BUTTON");
		expect(el.getAttribute("type")).toBe("button");
		expect(el.getAttribute("aria-checked")).toBe("false");
		expect(el.closest("label")).not.toBeNull();
		const canvas = el.querySelector("canvas")!;
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(container.querySelector(".fancy-molten-switch-inner")!.getAttribute("aria-hidden")).toBe(
			"true"
		);
		expect(el.getAttribute("data-size")).toBe("md");
		expect(el.getAttribute("data-state")).toBe("unchecked");
	});

	it("renders the native switch, the canvas and the thumb in server markup, byte-stable", async () => {
		const html = await renderToString(
			createSSRApp(MoltenSwitch, { checked: true, label: "Wi-Fi" })
		);
		expect(html).toContain('role="switch"');
		expect(html).toContain('aria-checked="true"');
		expect(html).toContain('data-state="checked"');
		expect(html).toMatch(/<canvas[^>]*aria-hidden="true"/);
		expect(html).toContain("fancy-molten-switch-thumb");
		expect(html).toContain("--molten-switch-rest-x");
		expect(html).not.toContain("data-molten");
		const bare = await renderToString(createSSRApp(MoltenSwitch));
		expect(await renderToString(createSSRApp(MoltenSwitch))).toBe(bare);
	});

	it("uses label as the accessible name", () => {
		const { getByRole } = render(MoltenSwitch, { props: { label: "Wi-Fi" } });
		expect(getByRole("switch", { name: "Wi-Fi" })).toBeTruthy();
	});

	it("attaches once with the host, canvas, inner overlay and the first scene", () => {
		const { container } = render(MoltenSwitch, {
			props: { label: "Wi-Fi", checked: true, hue: 200, theme: "light", reflection: true },
		});
		const host = sw(container);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(attach.mock.calls[0]![0]).toMatchObject({
			host,
			canvas: host.querySelector("canvas"),
			inner: host.querySelector(".fancy-molten-switch-inner"),
			scene: {
				kind: "switch",
				thumb: 1,
				hue: 200,
				theme: "light",
				reflection: true,
				droplets: true,
				reducedMotion: false,
			},
		});
	});

	it("toggles on click, updates the binding, calls onCheckedChange and moves the thumb", async () => {
		const onCheckedChange = vi.fn();
		const { container } = render(MoltenSwitch, { props: { label: "Wi-Fi", onCheckedChange } });
		await fireEvent.click(sw(container));
		await nextTick();
		expect(onCheckedChange).toHaveBeenCalledWith(true);
		expect(sw(container).getAttribute("aria-checked")).toBe("true");
		expect(sw(container).getAttribute("data-state")).toBe("checked");
		expect(view.setScene).toHaveBeenLastCalledWith(
			expect.objectContaining({ kind: "switch", thumb: 1, droplets: true })
		);
	});

	it("toggles on Space and Enter keydown, once, and ignores repeats and other keys", async () => {
		const onCheckedChange = vi.fn();
		const { container } = render(MoltenSwitch, { props: { label: "Wi-Fi", onCheckedChange } });
		const el = sw(container);
		const space = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });
		el.dispatchEvent(space);
		expect(space.defaultPrevented).toBe(true);
		expect(onCheckedChange).toHaveBeenLastCalledWith(true);
		await fireEvent.keyDown(el, { key: "Enter" });
		expect(onCheckedChange).toHaveBeenLastCalledWith(false);
		await fireEvent.keyDown(el, { key: "Enter", repeat: true });
		await fireEvent.keyDown(el, { key: "ArrowRight" });
		expect(onCheckedChange).toHaveBeenCalledTimes(2);
		expect(el.getAttribute("aria-checked")).toBe("false");
	});

	it("toggles when the visible label text is clicked", async () => {
		const { container } = render(MoltenSwitch, { slots: text });
		await fireEvent.click(container.querySelector(".fancy-molten-switch-label")!);
		expect(sw(container).getAttribute("aria-checked")).toBe("true");
	});

	it("sends a prop change to the engine without re-attaching", async () => {
		const { rerender } = render(MoltenSwitch, { props: { label: "A", hue: 10 } });
		await rerender({ label: "A", hue: 120, hueChecked: 300 });
		expect(view.setScene).toHaveBeenLastCalledWith(expect.objectContaining({ hue: 120 }));
		await rerender({ label: "A", hue: 120, hueChecked: 300, checked: true });
		expect(view.setScene).toHaveBeenLastCalledWith(expect.objectContaining({ hue: 300, thumb: 1 }));
		await rerender({ droplets: false, theme: "dark", checked: false });
		expect(view.setScene).toHaveBeenLastCalledWith(
			expect.objectContaining({ droplets: false, theme: "dark", thumb: 0, hue: 120 })
		);
		expect(attach).toHaveBeenCalledTimes(1);
	});

	it("follows a pointer drag and lands on the nearer end with one toggle", async () => {
		const onCheckedChange = vi.fn();
		const { container } = render(MoltenSwitch, { props: { label: "A", onCheckedChange } });
		const el = sw(container);
		const travel = switchTravel(MOLTEN_SWITCH_SIZES.md);
		await pointer(el, "pointerdown", { clientX: 10 });
		await pointer(el, "pointermove", { clientX: 10 + travel * 0.8 });
		expect(view.setScene).toHaveBeenCalledWith({ droplets: false });
		expect(engineScene().thumb).toBeCloseTo(0.8);
		await pointer(el, "pointerup", { clientX: 10 + travel * 0.8 });
		await fireEvent.click(el);
		await nextTick();
		expect(onCheckedChange).toHaveBeenCalledTimes(1);
		expect(onCheckedChange).toHaveBeenCalledWith(true);
		expect(engineScene()).toMatchObject({ thumb: 1, droplets: true });
	});

	it("settles back without toggling when a drag ends near where it started", async () => {
		const onCheckedChange = vi.fn();
		const { container } = render(MoltenSwitch, { props: { label: "A", onCheckedChange } });
		const el = sw(container);
		await pointer(el, "pointerdown", { clientX: 10 });
		await pointer(el, "pointermove", { clientX: 20 });
		await pointer(el, "pointerup", { clientX: 20 });
		await fireEvent.click(el);
		expect(onCheckedChange).not.toHaveBeenCalled();
		const calls = view.setScene.mock.calls.map(([s]) => s);
		expect(calls.slice(-2)).toEqual([{ thumb: 0 }, { droplets: true }]);
	});

	it("ignores clicks, keys and drags while disabled", async () => {
		const onCheckedChange = vi.fn();
		const { container } = render(MoltenSwitch, {
			props: { label: "A", disabled: true, onCheckedChange },
		});
		const el = sw(container);
		expect(el.disabled).toBe(true);
		el.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }));
		await pointer(el, "pointerdown", { clientX: 0 });
		await pointer(el, "pointermove", { clientX: 80 });
		await pointer(el, "pointerup", { clientX: 80 });
		expect(onCheckedChange).not.toHaveBeenCalled();
		expect(el.getAttribute("aria-checked")).toBe("false");
	});

	it("runs the consumer's listeners first, and a prevented click does not toggle", async () => {
		const onClick = vi.fn((e: MouseEvent) => e.preventDefault());
		const { container } = render(MoltenSwitch, { props: { label: "A" }, attrs: { onClick } });
		await fireEvent.click(sw(container));
		expect(onClick).toHaveBeenCalledTimes(1);
		expect(sw(container).getAttribute("aria-checked")).toBe("false");
	});

	it("submits its value through a hidden input while on and named", async () => {
		const form = document.body.appendChild(document.createElement("form"));
		const { container } = render(MoltenSwitch, {
			container: form,
			props: { label: "Alerts", name: "alerts", value: "yes" },
		});
		expect(new FormData(form).get("alerts")).toBeNull();
		await fireEvent.click(sw(container));
		expect(new FormData(form).get("alerts")).toBe("yes");
		form.remove();
	});

	it("submits to the form named by the form attribute, not the one around it", async () => {
		const form = document.body.appendChild(document.createElement("form"));
		form.id = "molten-settings";
		const { container } = render(MoltenSwitch, {
			props: { label: "Alerts", name: "alerts", checked: true },
			attrs: { form: "molten-settings" },
		});
		expect(sw(container).getAttribute("form")).toBe("molten-settings");
		expect(new FormData(form).get("alerts")).toBe("on");
		form.remove();
	});

	it("follows a form reset back to the authored state", async () => {
		const form = document.body.appendChild(document.createElement("form"));
		const onCheckedChange = vi.fn();
		const { container } = render(MoltenSwitch, {
			container: form,
			props: { label: "Sync", name: "sync", checked: true, onCheckedChange },
		});
		await nextTick();
		await fireEvent.click(sw(container));
		expect(sw(container).getAttribute("aria-checked")).toBe("false");
		form.reset();
		await new Promise((r) => setTimeout(r, 0));
		await nextTick();
		expect(sw(container).getAttribute("aria-checked")).toBe("true");
		expect(new FormData(form).get("sync")).toBe("on");
		expect(onCheckedChange).toHaveBeenLastCalledWith(true);
		form.remove();
	});

	it("renders the icon for each state on the thumb", () => {
		const { container } = render(MoltenSwitch, { props: { label: "Theme" }, slots: icons });
		expect(container.querySelector('[data-icon="off"]')!.textContent).toBe("sun");
		expect(container.querySelector('[data-icon="on"]')!.textContent).toBe("moon");
	});

	it("keeps the CSS fallback when the engine cannot start", async () => {
		attach.mockImplementation(() => null);
		const { container } = render(MoltenSwitch, { props: { label: "A" } });
		const el = sw(container);
		expect(el.hasAttribute("data-molten")).toBe(false);
		await fireEvent.click(el);
		expect(el.getAttribute("aria-checked")).toBe("true");
		expect(view.setScene).not.toHaveBeenCalled();
		const inner = el.querySelector<HTMLElement>(".fancy-molten-switch-inner")!;
		const m = MOLTEN_SWITCH_SIZES.md;
		expect(inner.style.getPropertyValue("--molten-switch-rest-x")).toBe(
			`${m.width - m.height / 2}px`
		);
	});

	it("detaches on unmount, and again cleanly after a remount", () => {
		const a = render(MoltenSwitch, { props: { label: "A" } });
		a.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
		const b = render(MoltenSwitch, { props: { label: "A" } });
		expect(attach).toHaveBeenCalledTimes(2);
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(2);
	});

	it("passes reduced motion to the engine", async () => {
		setReducedMotion(true);
		render(MoltenSwitch, { props: { label: "A" } });
		await nextTick();
		expect(engineScene()).toMatchObject({ reducedMotion: true });
	});

	it("merges the class onto the label and forwards native attributes to the button", () => {
		const { container } = render(MoltenSwitch, {
			props: { label: "A", class: "gap-6" },
			attrs: { "data-testid": "wifi" },
		});
		expect(container.querySelector("label")!.className).toContain("gap-6");
		expect(sw(container).getAttribute("data-testid")).toBe("wifi");
	});
});
