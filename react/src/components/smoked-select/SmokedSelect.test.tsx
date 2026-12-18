import { StrictMode, createRef } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmokedSelect } from "./SmokedSelect.js";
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
		addListener: () => {},
		removeListener: () => {},
	})) as unknown as typeof window.matchMedia;
}

const options = [
	{ value: "light", label: "Light" },
	{ value: "medium", label: "Medium", disabled: true },
	{ value: "dark", label: "Dark" },
	{ value: "espresso", label: "Espresso" },
];

function q(container: HTMLElement) {
	const button = container.querySelector<HTMLButtonElement>("[role=combobox]")!;
	const list = () => container.querySelector<HTMLElement>("[role=listbox]");
	const opts = () => [...container.querySelectorAll<HTMLElement>("[role=option]")];
	return { button, list, opts };
}

function key(el: HTMLElement, k: string) {
	fireEvent.keyDown(el, { key: k });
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

	afterEach(cleanup);

	it("renders a closed combobox and the decorative canvas in SSR markup", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<SmokedSelect options={options} label="Pick" name="p" />);
		expect(html).toContain('role="combobox"');
		expect(html).toContain('aria-expanded="false"');
		expect(html).toContain("data-glass-canvas");
		expect(html).toContain('aria-hidden="true"');
		expect(html).toContain('name="p"');
		expect(html).not.toContain('role="listbox"');
		expect(html).not.toContain('data-glass="on"');
	});

	it("is a closed combobox button with a decorative canvas", () => {
		const { container } = render(<SmokedSelect options={options} label="Roast" />);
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

	it("opens on click, names the list and highlights the selected option", () => {
		const { container } = render(<SmokedSelect options={options} value="dark" label="Roast" />);
		const { button, list, opts } = q(container);
		fireEvent.click(button);
		expect(button.getAttribute("aria-expanded")).toBe("true");
		expect(button.getAttribute("aria-controls")).toBe(list()!.id);
		expect(list()!.getAttribute("aria-label")).toBe("Roast");
		expect(opts()).toHaveLength(4);
		expect(opts()[2]!.getAttribute("aria-selected")).toBe("true");
		expect(opts()[0]!.getAttribute("aria-selected")).toBe("false");
		expect(opts()[1]!.getAttribute("aria-disabled")).toBe("true");
		expect(button.getAttribute("aria-activedescendant")).toBe(opts()[2]!.id);
	});

	it("moves with the arrows past disabled options, Home and End, and picks with Enter", () => {
		const onValueChange = vi.fn();
		const { container } = render(<SmokedSelect options={options} onValueChange={onValueChange} />);
		const { button, list, opts } = q(container);
		button.focus();
		key(button, "ArrowDown");
		expect(button.getAttribute("aria-activedescendant")).toBe(opts()[0]!.id);
		key(button, "ArrowDown");
		expect(button.getAttribute("aria-activedescendant")).toBe(opts()[2]!.id);
		key(button, "End");
		expect(button.getAttribute("aria-activedescendant")).toBe(opts()[3]!.id);
		key(button, "Home");
		expect(button.getAttribute("aria-activedescendant")).toBe(opts()[0]!.id);
		key(button, "ArrowUp");
		expect(button.getAttribute("aria-activedescendant")).toBe(opts()[3]!.id);
		key(button, "Enter");
		expect(onValueChange).toHaveBeenCalledTimes(1);
		expect(onValueChange).toHaveBeenCalledWith("espresso");
		expect(button.textContent).toContain("Espresso");
		expect(button.getAttribute("aria-expanded")).toBe("false");
		expect(list()).toBeNull();
		expect(document.activeElement).toBe(button);
	});

	it("opens on ArrowUp at the last option and picks with Space", () => {
		const { container } = render(<SmokedSelect options={options} />);
		const { button, opts } = q(container);
		key(button, "ArrowUp");
		expect(button.getAttribute("aria-activedescendant")).toBe(opts()[3]!.id);
		key(button, "ArrowUp");
		key(button, " ");
		expect(button.textContent).toContain("Dark");
	});

	it("opening with the keyboard does not commit the option it lands on", () => {
		const onValueChange = vi.fn();
		const { container } = render(<SmokedSelect options={options} onValueChange={onValueChange} />);
		key(q(container).button, "ArrowDown");
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("closes on Escape without changing the value", () => {
		const onValueChange = vi.fn();
		const { container } = render(
			<SmokedSelect options={options} value="light" onValueChange={onValueChange} />
		);
		const { button, list } = q(container);
		button.focus();
		key(button, "Enter");
		key(button, "ArrowDown");
		fireEvent.keyDown(document, { key: "Escape" });
		expect(list()).toBeNull();
		expect(onValueChange).not.toHaveBeenCalled();
		expect(button.textContent).toContain("Light");
	});

	it("picks an option on click and ignores a disabled one", () => {
		const { container } = render(<SmokedSelect options={options} />);
		const { button, list, opts } = q(container);
		fireEvent.click(button);
		fireEvent.click(opts()[1]!);
		expect(list()).not.toBeNull();
		fireEvent.click(opts()[2]!);
		expect(button.textContent).toContain("Dark");
		expect(list()).toBeNull();
	});

	it("selects by typeahead while closed, like a native select", () => {
		const { container } = render(<SmokedSelect options={options} />);
		const { button, list } = q(container);
		key(button, "e");
		expect(button.textContent).toContain("Espresso");
		expect(list()).toBeNull();
	});

	it("types the letter of the option left highlighted when the list closed", () => {
		const onValueChange = vi.fn();
		const { container } = render(<SmokedSelect options={options} onValueChange={onValueChange} />);
		const { button, list } = q(container);
		button.focus();
		key(button, "ArrowDown");
		key(button, "ArrowDown");
		fireEvent.keyDown(document, { key: "Escape" });
		expect(list()).toBeNull();
		expect(onValueChange).not.toHaveBeenCalled();
		key(button, "d");
		expect(button.textContent).toContain("Dark");
		expect(onValueChange).toHaveBeenCalledWith("dark");
	});

	it("names the list after the button when only a label element names it", () => {
		const { container } = render(<SmokedSelect options={options} />);
		const { button, list } = q(container);
		expect(button.id).not.toBe("");
		fireEvent.click(button);
		expect(list()!.getAttribute("aria-labelledby")).toBe(button.id);
	});

	it("keeps the native select on the value after a reset that does not change it", () => {
		vi.useFakeTimers();
		try {
			const { container } = render(
				<form>
					<SmokedSelect options={options} name="roast" defaultValue="light" />
				</form>
			);
			const form = container.querySelector("form")!;
			act(() => {
				form.reset();
				vi.runAllTimers();
			});
			expect(q(container).button.textContent).toContain("Light");
			expect(new FormData(form).get("roast")).toBe("light");
		} finally {
			vi.useRealTimers();
		}
	});

	it("commits the highlighted option on Tab", () => {
		const { container } = render(<SmokedSelect options={options} />);
		const { button } = q(container);
		key(button, "ArrowDown");
		key(button, "ArrowDown");
		key(button, "Tab");
		expect(button.textContent).toContain("Dark");
		expect(button.getAttribute("aria-expanded")).toBe("false");
	});

	it("follows a controlled value and starts from defaultValue otherwise", () => {
		const { container, rerender } = render(<SmokedSelect options={options} defaultValue="dark" />);
		expect(q(container).button.textContent).toContain("Dark");
		cleanup();
		const onValueChange = vi.fn();
		const c = render(
			<SmokedSelect options={options} value="light" onValueChange={onValueChange} />
		);
		const { button, opts } = q(c.container);
		fireEvent.click(button);
		fireEvent.click(opts()[3]!);
		expect(onValueChange).toHaveBeenCalledWith("espresso");
		// Controlled: the parent decides.
		expect(button.textContent).toContain("Light");
		c.rerender(<SmokedSelect options={options} value="espresso" onValueChange={onValueChange} />);
		expect(button.textContent).toContain("Espresso");
		void rerender;
	});

	it("carries the value in a hidden native select that follows a form reset", () => {
		vi.useFakeTimers();
		try {
			const { container } = render(
				<form>
					<SmokedSelect options={options} name="roast" defaultValue="light" required />
				</form>
			);
			const form = container.querySelector("form")!;
			const native = container.querySelector<HTMLSelectElement>("select")!;
			expect(native.name).toBe("roast");
			expect(native.required).toBe(true);
			expect(native.getAttribute("aria-hidden")).toBe("true");
			expect(native.tabIndex).toBe(-1);
			expect(new FormData(form).get("roast")).toBe("light");
			const { button } = q(container);
			key(button, "d");
			expect(new FormData(form).get("roast")).toBe("dark");
			act(() => {
				form.reset();
				vi.runAllTimers();
			});
			expect(button.textContent).toContain("Light");
		} finally {
			vi.useRealTimers();
		}
	});

	it("leaves the value out of the form while disabled and blocks opening", () => {
		const { container } = render(
			<SmokedSelect options={options} name="roast" defaultValue="light" disabled />
		);
		const { button, list } = q(container);
		expect(container.querySelector("select")!.disabled).toBe(true);
		expect(button.disabled).toBe(true);
		key(button, "ArrowDown");
		expect(list()).toBeNull();
	});

	it("passes the button its ref, id and extra attributes", () => {
		const ref = createRef<HTMLButtonElement>();
		const { container } = render(
			<SmokedSelect ref={ref} options={options} id="roast" aria-describedby="hint" data-x="1" />
		);
		const { button } = q(container);
		expect(ref.current).toBe(button);
		expect(button.id).toBe("roast");
		expect(button.getAttribute("aria-describedby")).toBe("hint");
		expect(button.getAttribute("data-x")).toBe("1");
	});

	it("draws the button and the list as two bodies and rests the union under reduced motion", () => {
		const { container } = render(<SmokedSelect options={options} />);
		const { button } = q(container);
		expect(view.addShape).toHaveBeenCalledTimes(1);
		expect((view.addShape.mock.calls[0]![1] as { kind: string }).kind).toBe("body");
		fireEvent.click(button);
		const kinds = view.addShape.mock.calls.map((c) => (c[1] as { kind: string }).kind);
		expect(kinds.filter((k) => k === "body").length).toBeGreaterThanOrEqual(2);
		expect(view.update).toHaveBeenCalledWith({ union: SMOKED_SELECT_REST_UNION });
	});

	it("forwards a backdrop change without rebuilding the view", () => {
		const { rerender } = render(<SmokedSelect options={options} />);
		view.update.mockClear();
		rerender(<SmokedSelect options={options} backdrop="page" />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ backdrop: "page" }));
	});

	it("keeps the CSS fallback when the engine is unavailable, and detaches on unmount", () => {
		attach.mockImplementation(() => null);
		const a = render(<SmokedSelect options={options} />);
		expect(a.container.querySelector("[data-glass-host]")!.hasAttribute("data-glass")).toBe(false);
		a.unmount();
		attach.mockImplementation(() => view);
		const b = render(<SmokedSelect options={options} />);
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		const { unmount } = render(
			<StrictMode>
				<SmokedSelect options={options} />
			</StrictMode>
		);
		expect(attach.mock.calls.length - view.detach.mock.calls.length).toBe(1);
		unmount();
		expect(attach.mock.calls.length).toBe(view.detach.mock.calls.length);
	});

	it("passes the tone to the engine and the fixed tone to the host", () => {
		const { container, rerender } = render(
			<SmokedSelect tone={"auto"} options={options} label="Roast" />
		);
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		rerender(<SmokedSelect tone={"day"} options={options} label="Roast" />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		rerender(<SmokedSelect tone={"night"} options={options} label="Roast" />);
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
