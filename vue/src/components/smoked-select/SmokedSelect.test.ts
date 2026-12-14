import { cleanup, fireEvent, render } from "@testing-library/vue";
import { renderToString } from "vue/server-renderer";
import { createSSRApp, h, nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedSelect from "./SmokedSelect.vue";
import { SMOKED_SELECT_REST_UNION } from "./smoked-select-core.js";

function makeShape() {
	return { update: vi.fn(), remove: vi.fn(), press: vi.fn(), release: vi.fn(), hover: vi.fn() };
}
const view = {
	addShape: vi.fn((..._args: unknown[]) => makeShape()),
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

const options = [
	{ value: "light", label: "Light" },
	{ value: "medium", label: "Medium", disabled: true },
	{ value: "dark", label: "Dark" },
	{ value: "espresso", label: "Espresso" },
];

function q(container: Element) {
	const button = container.querySelector<HTMLButtonElement>("[role=combobox]")!;
	const list = () => container.querySelector<HTMLElement>("[role=listbox]");
	const opts = () => [...container.querySelectorAll<HTMLElement>("[role=option]")];
	return { button, list, opts };
}

async function key(el: HTMLElement, k: string) {
	await fireEvent.keyDown(el, { key: k });
	await nextTick();
}

async function open(button: HTMLElement) {
	await fireEvent.click(button);
	await nextTick();
}

describe("SmokedSelect", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.update.mockClear();
		view.detach.mockClear();
		setReducedMotion(true);
	});

	afterEach(() => cleanup());

	it("is a closed combobox button with a decorative canvas", () => {
		const { container } = render(SmokedSelect, { props: { options, label: "Roast" } });
		const { button, list } = q(container);
		expect(button.localName).toBe("button");
		expect(button.getAttribute("aria-haspopup")).toBe("listbox");
		expect(button.getAttribute("aria-expanded")).toBe("false");
		expect(button.getAttribute("aria-label")).toBe("Roast");
		expect(button.hasAttribute("aria-controls")).toBe(false);
		expect(button.textContent).toContain("Select");
		expect(list()).toBeNull();
		expect(container.querySelector("canvas")!.getAttribute("aria-hidden")).toBe("true");
	});

	it("puts the decorative canvas and no list in server markup", async () => {
		const html = await renderToString(
			createSSRApp({
				render: () => h(SmokedSelect, { options, label: "Pick", name: "p" }),
			})
		);
		expect(html).toContain('role="combobox"');
		expect(html).toContain('aria-expanded="false"');
		expect(html).toContain("data-glass-canvas");
		expect(html).toContain('name="p"');
		expect(html).not.toContain('role="listbox"');
		expect(html).not.toContain('data-glass="on"');
	});

	it("opens on click, names the list and highlights the selected option", async () => {
		const { container } = render(SmokedSelect, {
			props: { options, value: "dark", label: "Roast" },
		});
		const { button, list, opts } = q(container);
		await open(button);
		expect(button.getAttribute("aria-expanded")).toBe("true");
		expect(button.getAttribute("aria-controls")).toBe(list()!.id);
		expect(list()!.getAttribute("aria-label")).toBe("Roast");
		expect(opts()).toHaveLength(4);
		expect(opts()[2]!.getAttribute("aria-selected")).toBe("true");
		expect(opts()[0]!.getAttribute("aria-selected")).toBe("false");
		expect(opts()[1]!.getAttribute("aria-disabled")).toBe("true");
		expect(button.getAttribute("aria-activedescendant")).toBe(opts()[2]!.id);
	});

	it("moves with the arrows past disabled options, Home and End, and picks with Enter", async () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedSelect, { props: { options, onValueChange } });
		const { button, list, opts } = q(container);
		button.focus();
		await key(button, "ArrowDown");
		expect(button.getAttribute("aria-activedescendant")).toBe(opts()[0]!.id);
		await key(button, "ArrowDown");
		expect(button.getAttribute("aria-activedescendant")).toBe(opts()[2]!.id);
		await key(button, "End");
		expect(button.getAttribute("aria-activedescendant")).toBe(opts()[3]!.id);
		await key(button, "Home");
		expect(button.getAttribute("aria-activedescendant")).toBe(opts()[0]!.id);
		await key(button, "ArrowUp");
		expect(button.getAttribute("aria-activedescendant")).toBe(opts()[3]!.id);
		await key(button, "Enter");
		await nextTick();
		expect(onValueChange).toHaveBeenCalledWith("espresso");
		expect(button.textContent).toContain("Espresso");
		expect(button.getAttribute("aria-expanded")).toBe("false");
		expect(list()).toBeNull();
		expect(document.activeElement).toBe(button);
	});

	it("opens on ArrowUp at the last option and picks with Space", async () => {
		const { container } = render(SmokedSelect, { props: { options } });
		const { button, opts } = q(container);
		await key(button, "ArrowUp");
		expect(button.getAttribute("aria-activedescendant")).toBe(opts()[3]!.id);
		await key(button, "ArrowUp");
		await key(button, " ");
		expect(button.textContent).toContain("Dark");
	});

	it("closes on Escape without changing the value", async () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedSelect, {
			props: { options, value: "light", onValueChange },
		});
		const { button, list } = q(container);
		button.focus();
		await key(button, "Enter");
		await key(button, "ArrowDown");
		await fireEvent.keyDown(document, { key: "Escape" });
		await nextTick();
		await nextTick();
		expect(list()).toBeNull();
		expect(onValueChange).not.toHaveBeenCalled();
		expect(button.textContent).toContain("Light");
	});

	it("picks an option on click and ignores a disabled one", async () => {
		const { container } = render(SmokedSelect, { props: { options } });
		const { button, list, opts } = q(container);
		await open(button);
		await fireEvent.click(opts()[1]!);
		await nextTick();
		expect(list()).not.toBeNull();
		await fireEvent.click(opts()[2]!);
		await nextTick();
		await nextTick();
		expect(button.textContent).toContain("Dark");
		expect(list()).toBeNull();
	});

	it("selects by typeahead while closed, like a native select", async () => {
		const { container } = render(SmokedSelect, { props: { options } });
		const { button, list } = q(container);
		await key(button, "e");
		expect(button.textContent).toContain("Espresso");
		expect(list()).toBeNull();
	});

	it("types the letter of the option left highlighted when the list closed", async () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedSelect, { props: { options, onValueChange } });
		const { button, list } = q(container);
		button.focus();
		await key(button, "ArrowDown");
		await key(button, "ArrowDown");
		await fireEvent.keyDown(document, { key: "Escape" });
		await nextTick();
		await nextTick();
		expect(list()).toBeNull();
		expect(onValueChange).not.toHaveBeenCalled();
		await key(button, "d");
		expect(button.textContent).toContain("Dark");
		expect(onValueChange).toHaveBeenCalledWith("dark");
	});

	it("names the list after the button when only a label element names it", async () => {
		const { container } = render(SmokedSelect, { props: { options } });
		const { button, list } = q(container);
		expect(button.id).not.toBe("");
		await open(button);
		expect(list()!.getAttribute("aria-labelledby")).toBe(button.id);
	});

	it("keeps the native select on the value after a reset that does not change it", async () => {
		const form = document.createElement("form");
		document.body.append(form);
		const { container } = render(SmokedSelect, {
			container: form.appendChild(document.createElement("div")),
			props: { options, name: "roast", value: "light" },
		});
		// The reset listener is attached once the native select is mounted.
		await nextTick();
		vi.useFakeTimers();
		form.reset();
		vi.runAllTimers();
		vi.useRealTimers();
		await nextTick();
		expect(q(container).button.textContent).toContain("Light");
		expect(new FormData(form).get("roast")).toBe("light");
		form.remove();
	});

	it("commits the highlighted option on Tab", async () => {
		const { container } = render(SmokedSelect, { props: { options } });
		const { button } = q(container);
		await key(button, "ArrowDown");
		await key(button, "ArrowDown");
		await key(button, "Tab");
		await nextTick();
		expect(button.textContent).toContain("Dark");
		expect(button.getAttribute("aria-expanded")).toBe("false");
	});

	it("follows a bound value, and reports changes through v-model", async () => {
		const onUpdate = vi.fn();
		const { container, rerender } = render(SmokedSelect, {
			props: { options, value: "light", "onUpdate:value": onUpdate },
		});
		const { button } = q(container);
		expect(button.textContent).toContain("Light");
		await rerender({ value: "dark" });
		expect(button.textContent).toContain("Dark");
		await key(button, "e");
		expect(onUpdate).toHaveBeenCalledWith("espresso");
	});

	it("carries the value in a hidden native select that follows a form reset", async () => {
		const form = document.createElement("form");
		document.body.append(form);
		const { container } = render(SmokedSelect, {
			container: form.appendChild(document.createElement("div")),
			props: { options, name: "roast", value: "light", required: true },
		});
		const native = container.querySelector<HTMLSelectElement>("select")!;
		expect(native.name).toBe("roast");
		expect(native.required).toBe(true);
		expect(native.getAttribute("aria-hidden")).toBe("true");
		expect(native.tabIndex).toBe(-1);
		expect(new FormData(form).get("roast")).toBe("light");
		const { button } = q(container);
		await key(button, "d");
		await nextTick();
		expect(new FormData(form).get("roast")).toBe("dark");
		vi.useFakeTimers();
		form.reset();
		vi.runAllTimers();
		vi.useRealTimers();
		await nextTick();
		expect(button.textContent).toContain("Light");
		form.remove();
	});

	it("leaves the value out of the form while disabled", () => {
		const { container } = render(SmokedSelect, {
			props: { options, name: "roast", value: "light", disabled: true },
		});
		expect(container.querySelector("select")!.disabled).toBe(true);
		expect(q(container).button.disabled).toBe(true);
	});

	it("draws the button and the list as two bodies and rests the union under reduced motion", async () => {
		const { container } = render(SmokedSelect, { props: { options } });
		const { button } = q(container);
		expect(view.addShape).toHaveBeenCalledTimes(1);
		expect((view.addShape.mock.calls[0]![1] as { kind: string }).kind).toBe("body");
		await open(button);
		await nextTick();
		const kinds = view.addShape.mock.calls.map((c) => (c[1] as { kind: string }).kind);
		expect(kinds.filter((k) => k === "body").length).toBeGreaterThanOrEqual(2);
		expect(view.update).toHaveBeenCalledWith({ union: SMOKED_SELECT_REST_UNION });
	});

	it("passes a prop change on to the engine", async () => {
		const { rerender } = render(SmokedSelect, { props: { options, backdrop: "none" } });
		view.update.mockClear();
		await rerender({ backdrop: "page" });
		expect(view.update).toHaveBeenCalledWith(
			expect.objectContaining({ backdrop: "page", reducedMotion: true })
		);
	});

	it("keeps the CSS fallback when the engine is unavailable, and detaches on unmount", () => {
		attach.mockImplementation(() => null);
		const a = render(SmokedSelect, { props: { options } });
		expect(a.container.querySelector("[data-glass-host]")!.hasAttribute("data-glass")).toBe(false);
		a.unmount();
		attach.mockImplementation(() => view);
		const b = render(SmokedSelect, { props: { options } });
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("blocks opening while disabled", async () => {
		const { container } = render(SmokedSelect, { props: { options, disabled: true } });
		const { button, list } = q(container);
		await key(button, "ArrowDown");
		expect(list()).toBeNull();
	});

	it("sends other attributes to the button and the class to the root", () => {
		const { container } = render(SmokedSelect, {
			props: { options, class: "w-64" },
			attrs: { "data-testid": "sel" },
		});
		expect(container.firstElementChild!.classList.contains("w-64")).toBe(true);
		expect(q(container).button.getAttribute("data-testid")).toBe("sel");
	});

	it("forwards tone to the engine and keeps a fixed tone on the host", async () => {
		const { container, rerender } = render(SmokedSelect, { props: { options } });
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.tone).toBe("auto");
		const host = container.querySelector("[data-glass-host]")!;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ tone: "day" });
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
	});
});
