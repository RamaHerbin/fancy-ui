import { StrictMode, useState } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MoltenSwitch } from "./MoltenSwitch.js";
import { switchTravel, MOLTEN_SWITCH_SIZES } from "./molten-switch-core.js";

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

/**
 * jsdom does not implement `PointerEvent`; without it `fireEvent.pointerDown`
 * falls back to a plain `Event` and drops `button`, `clientX` and `pointerType`.
 * Extending `MouseEvent` keeps them. Test-only, installed only when missing.
 */
class PointerEventPolyfill extends MouseEvent {
	readonly pointerId: number;
	readonly pointerType: string;
	readonly isPrimary: boolean;

	constructor(type: string, init: PointerEventInit = {}) {
		super(type, init);
		this.pointerId = init.pointerId ?? 0;
		this.pointerType = init.pointerType ?? "";
		this.isPrimary = init.isPrimary ?? false;
	}
}

if (typeof window.PointerEvent === "undefined") {
	Object.defineProperty(window, "PointerEvent", {
		writable: true,
		configurable: true,
		value: PointerEventPolyfill,
	});
}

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

function reset() {
	attach.mockReset();
	attach.mockImplementation(() => view);
	view.setScene.mockClear();
	view.detach.mockClear();
	setReducedMotion(false);
}

function sw(container: HTMLElement): HTMLButtonElement {
	return container.querySelector('button[role="switch"]')!;
}

/** Every scene the wrapper sent, merged in order: what the engine would hold. */
function engineScene(): Record<string, unknown> {
	const first = (attach.mock.calls[0]?.[0] as { scene?: object } | undefined)?.scene ?? {};
	return view.setScene.mock.calls.reduce<Record<string, unknown>>(
		(acc, [spec]) => ({ ...acc, ...(spec as object) }),
		{ ...first }
	);
}

const text = <span>Dark mode</span>;
const sun = <i>sun</i>;
const moon = <i>moon</i>;

describe("MoltenSwitch", () => {
	beforeEach(reset);
	afterEach(cleanup);

	it("renders the native switch, the canvas and the thumb in SSR markup, byte-stable", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<MoltenSwitch checked label="Wi-Fi" onCheckedChange={() => {}} />);
		expect(html).toContain('role="switch"');
		expect(html).toContain('aria-checked="true"');
		expect(html).toContain('data-state="checked"');
		expect(html).toMatch(/<canvas[^>]*aria-hidden="true"/);
		expect(html).toContain("fancy-molten-switch-thumb");
		expect(html).toContain("--molten-switch-rest-x");
		expect(html).not.toContain("data-molten=");
		expect(renderToString(<MoltenSwitch />)).toBe(renderToString(<MoltenSwitch />));
	});

	it("is a native button with role switch inside a label, over a decorative canvas", () => {
		const { getByRole } = render(<MoltenSwitch>{text}</MoltenSwitch>);
		const el = getByRole("switch", { name: "Dark mode" });
		expect(el.tagName).toBe("BUTTON");
		expect(el.getAttribute("type")).toBe("button");
		expect(el.getAttribute("aria-checked")).toBe("false");
		expect(el.closest("label")).not.toBeNull();
		const canvas = el.querySelector("canvas")!;
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(el.querySelector(".fancy-molten-switch-inner")!.getAttribute("aria-hidden")).toBe(
			"true"
		);
		expect(el.getAttribute("data-size")).toBe("md");
		expect(el.getAttribute("data-state")).toBe("unchecked");
	});

	it("uses label as the accessible name", () => {
		const { getByRole } = render(<MoltenSwitch label="Wi-Fi" />);
		expect(getByRole("switch", { name: "Wi-Fi" })).toBeTruthy();
	});

	it("attaches once with the host, canvas, inner overlay and the first scene", () => {
		const { container } = render(
			<MoltenSwitch label="Wi-Fi" defaultChecked hue={200} theme="light" reflection />
		);
		const host = sw(container);
		expect(attach).toHaveBeenCalledTimes(1);
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.host).toBe(host);
		expect(opts.canvas).toBe(host.querySelector("canvas"));
		expect(opts.inner).toBe(host.querySelector(".fancy-molten-switch-inner"));
		expect(opts.scene).toMatchObject({
			kind: "switch",
			thumb: 1,
			hue: 200,
			theme: "light",
			reflection: true,
			droplets: true,
			reducedMotion: false,
		});
	});

	it("toggles on click, updates the state, calls onCheckedChange and moves the thumb", () => {
		const onCheckedChange = vi.fn();
		const { container } = render(<MoltenSwitch label="Wi-Fi" onCheckedChange={onCheckedChange} />);
		fireEvent.click(sw(container));
		expect(onCheckedChange).toHaveBeenCalledWith(true);
		expect(sw(container).getAttribute("aria-checked")).toBe("true");
		expect(sw(container).getAttribute("data-state")).toBe("checked");
		expect(view.setScene).toHaveBeenLastCalledWith(
			expect.objectContaining({ kind: "switch", thumb: 1, droplets: true })
		);
	});

	it("stays where the parent leaves it when controlled", () => {
		function Harness() {
			const [on, setOn] = useState(false);
			return <MoltenSwitch label="A" checked={on} onCheckedChange={setOn} />;
		}
		const { container } = render(<Harness />);
		fireEvent.click(sw(container));
		expect(sw(container).getAttribute("aria-checked")).toBe("true");
		const fixed = render(<MoltenSwitch label="B" checked={false} onCheckedChange={() => {}} />);
		fireEvent.click(sw(fixed.container));
		expect(sw(fixed.container).getAttribute("aria-checked")).toBe("false");
	});

	it("toggles on Space and Enter keydown, once, and ignores repeats and other keys", () => {
		const onCheckedChange = vi.fn();
		const { container } = render(<MoltenSwitch label="Wi-Fi" onCheckedChange={onCheckedChange} />);
		const el = sw(container);
		const space = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });
		act(() => {
			el.dispatchEvent(space);
		});
		expect(space.defaultPrevented).toBe(true);
		expect(onCheckedChange).toHaveBeenLastCalledWith(true);
		fireEvent.keyDown(el, { key: "Enter" });
		expect(onCheckedChange).toHaveBeenLastCalledWith(false);
		fireEvent.keyDown(el, { key: "Enter", repeat: true });
		fireEvent.keyDown(el, { key: "ArrowRight" });
		expect(onCheckedChange).toHaveBeenCalledTimes(2);
		expect(el.getAttribute("aria-checked")).toBe("false");
	});

	it("toggles when the visible label text is clicked", () => {
		const { container } = render(<MoltenSwitch>{text}</MoltenSwitch>);
		fireEvent.click(container.querySelector(".fancy-molten-switch-label")!);
		expect(sw(container).getAttribute("aria-checked")).toBe("true");
	});

	it("sends a prop change to the engine without re-attaching", () => {
		const { rerender } = render(<MoltenSwitch label="A" hue={10} checked={false} />);
		rerender(<MoltenSwitch label="A" hue={120} hueChecked={300} checked={false} />);
		expect(view.setScene).toHaveBeenLastCalledWith(expect.objectContaining({ hue: 120 }));
		rerender(<MoltenSwitch label="A" hue={120} hueChecked={300} checked />);
		expect(view.setScene).toHaveBeenLastCalledWith(expect.objectContaining({ hue: 300, thumb: 1 }));
		rerender(
			<MoltenSwitch
				label="A"
				hue={120}
				hueChecked={300}
				droplets={false}
				theme="dark"
				checked={false}
			/>
		);
		expect(view.setScene).toHaveBeenLastCalledWith(
			expect.objectContaining({ droplets: false, theme: "dark", thumb: 0, hue: 120 })
		);
		expect(attach).toHaveBeenCalledTimes(1);
	});

	it("follows a pointer drag and lands on the nearer end with one toggle", () => {
		const onCheckedChange = vi.fn();
		const { container } = render(<MoltenSwitch label="A" onCheckedChange={onCheckedChange} />);
		const el = sw(container);
		const travel = switchTravel(MOLTEN_SWITCH_SIZES.md);
		fireEvent.pointerDown(el, { pointerId: 1, button: 0, isPrimary: true, clientX: 10 });
		fireEvent.pointerMove(el, { pointerId: 1, clientX: 10 + travel * 0.8 });
		expect(view.setScene).toHaveBeenCalledWith({ droplets: false });
		expect(engineScene().thumb).toBeCloseTo(0.8);
		fireEvent.pointerUp(el, { pointerId: 1, clientX: 10 + travel * 0.8 });
		fireEvent.click(el);
		expect(onCheckedChange).toHaveBeenCalledTimes(1);
		expect(onCheckedChange).toHaveBeenCalledWith(true);
		expect(engineScene()).toMatchObject({ thumb: 1, droplets: true });
	});

	it("settles back without toggling when a drag ends near where it started", () => {
		const onCheckedChange = vi.fn();
		const { container } = render(<MoltenSwitch label="A" onCheckedChange={onCheckedChange} />);
		const el = sw(container);
		fireEvent.pointerDown(el, { pointerId: 1, button: 0, isPrimary: true, clientX: 10 });
		fireEvent.pointerMove(el, { pointerId: 1, clientX: 20 });
		fireEvent.pointerUp(el, { pointerId: 1, clientX: 20 });
		fireEvent.click(el);
		expect(onCheckedChange).not.toHaveBeenCalled();
		const calls = view.setScene.mock.calls.map(([s]) => s);
		expect(calls.slice(-2)).toEqual([{ thumb: 0 }, { droplets: true }]);
	});

	it("sends the scene again when a parent refuses a dragged change", () => {
		const { container } = render(
			<MoltenSwitch label="A" checked={false} onCheckedChange={() => {}} />
		);
		const el = sw(container);
		const travel = switchTravel(MOLTEN_SWITCH_SIZES.md);
		fireEvent.pointerDown(el, { pointerId: 1, button: 0, isPrimary: true, clientX: 10 });
		fireEvent.pointerMove(el, { pointerId: 1, clientX: 10 + travel });
		fireEvent.pointerUp(el, { pointerId: 1, clientX: 10 + travel });
		expect(engineScene()).toMatchObject({ thumb: 0, droplets: true });
	});

	it("ignores clicks, keys and drags while disabled", () => {
		const onCheckedChange = vi.fn();
		const { container } = render(
			<MoltenSwitch label="A" disabled onCheckedChange={onCheckedChange} />
		);
		const el = sw(container);
		expect(el.disabled).toBe(true);
		act(() => {
			el.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }));
		});
		fireEvent.pointerDown(el, { pointerId: 1, button: 0, isPrimary: true, clientX: 0 });
		fireEvent.pointerMove(el, { pointerId: 1, clientX: 80 });
		fireEvent.pointerUp(el, { pointerId: 1, clientX: 80 });
		expect(onCheckedChange).not.toHaveBeenCalled();
		expect(el.getAttribute("aria-checked")).toBe("false");
	});

	it("submits its value through a hidden input while on and named", () => {
		const form = document.body.appendChild(document.createElement("form"));
		const { container } = render(<MoltenSwitch label="Alerts" name="alerts" value="yes" />, {
			container: form,
		});
		expect(new FormData(form).get("alerts")).toBeNull();
		fireEvent.click(sw(container));
		expect(new FormData(form).get("alerts")).toBe("yes");
		form.remove();
	});

	it("submits to the form named by the form attribute, not the one around it", () => {
		const form = document.body.appendChild(document.createElement("form"));
		form.id = "molten-settings";
		const { container } = render(
			<MoltenSwitch label="Alerts" name="alerts" defaultChecked form="molten-settings" />
		);
		expect(sw(container).getAttribute("form")).toBe("molten-settings");
		expect(new FormData(form).get("alerts")).toBe("on");
		form.remove();
	});

	it("follows a form reset back to the authored state", async () => {
		const form = document.body.appendChild(document.createElement("form"));
		const onCheckedChange = vi.fn();
		const { container } = render(
			<MoltenSwitch label="Sync" name="sync" defaultChecked onCheckedChange={onCheckedChange} />,
			{ container: form }
		);
		fireEvent.click(sw(container));
		expect(sw(container).getAttribute("aria-checked")).toBe("false");
		form.reset();
		await act(async () => {
			await new Promise((r) => setTimeout(r, 0));
		});
		expect(sw(container).getAttribute("aria-checked")).toBe("true");
		expect(new FormData(form).get("sync")).toBe("on");
		expect(onCheckedChange).toHaveBeenLastCalledWith(true);
		form.remove();
	});

	it("renders the icon for each state on the thumb", () => {
		const { container } = render(<MoltenSwitch label="Theme" iconOff={sun} iconOn={moon} />);
		expect(container.querySelector('[data-icon="off"]')!.textContent).toBe("sun");
		expect(container.querySelector('[data-icon="on"]')!.textContent).toBe("moon");
	});

	it("keeps the CSS fallback when the engine cannot start", () => {
		attach.mockImplementation(() => null);
		const { container } = render(<MoltenSwitch label="A" />);
		const el = sw(container);
		expect(el.hasAttribute("data-molten")).toBe(false);
		const inner = el.querySelector<HTMLElement>(".fancy-molten-switch-inner")!;
		const m = MOLTEN_SWITCH_SIZES.md;
		expect(inner.style.getPropertyValue("--molten-switch-rest-x")).toBe(`${m.height / 2}px`);
		fireEvent.click(el);
		expect(el.getAttribute("aria-checked")).toBe("true");
		expect(view.setScene).not.toHaveBeenCalled();
		expect(inner.style.getPropertyValue("--molten-switch-rest-x")).toBe(
			`${m.width - m.height / 2}px`
		);
	});

	it("detaches on unmount, and again cleanly after a remount", () => {
		const a = render(<MoltenSwitch label="A" />);
		a.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
		const b = render(<MoltenSwitch label="A" />);
		expect(attach).toHaveBeenCalledTimes(2);
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(2);
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		const { unmount } = render(
			<StrictMode>
				<MoltenSwitch label="A" />
			</StrictMode>
		);
		expect(attach.mock.calls.length - view.detach.mock.calls.length).toBe(1);
		unmount();
		expect(view.detach.mock.calls.length).toBe(attach.mock.calls.length);
	});

	it("passes reduced motion to the engine", () => {
		setReducedMotion(true);
		render(<MoltenSwitch label="A" />);
		expect(engineScene()).toMatchObject({ reducedMotion: true });
	});

	it("merges the class onto the label and forwards native attributes to the button", () => {
		const { container } = render(<MoltenSwitch label="A" className="gap-6" data-testid="wifi" />);
		expect(container.querySelector("label")!.className).toContain("gap-6");
		expect(sw(container).getAttribute("data-testid")).toBe("wifi");
	});

	it("forwards its ref to the native button", () => {
		let node: HTMLButtonElement | null = null;
		render(
			<MoltenSwitch
				label="A"
				ref={(el) => {
					node = el;
				}}
			/>
		);
		expect(node).toBeInstanceOf(HTMLButtonElement);
	});
});
