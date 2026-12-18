import { StrictMode, useState } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmokedSwitch } from "./SmokedSwitch.js";
import { SMOKED_SWITCH_SIZES, switchKnobRect } from "./smoked-switch-core.js";
import { FieldProvider } from "../../internals/field.js";
import type { FieldContext } from "../../internals/field.js";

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
		addListener: () => {},
		removeListener: () => {},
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

function input(container: HTMLElement): HTMLInputElement {
	return container.querySelector("input")!;
}

function Controlled({ onCheckedChange }: { onCheckedChange?: (c: boolean) => void }) {
	const [on, setOn] = useState(false);
	return (
		<SmokedSwitch
			label="Wi-Fi"
			checked={on}
			onCheckedChange={(c) => {
				setOn(c);
				onCheckedChange?.(c);
			}}
		/>
	);
}

describe("SmokedSwitch", () => {
	beforeEach(reset);
	afterEach(cleanup);

	it("renders the canvas and the CSS knob in SSR markup, before any effect", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<SmokedSwitch checked label="Wi-Fi" />);
		expect(html).toContain('role="switch"');
		expect(html).toContain('aria-checked="true"');
		expect(html).toContain("data-glass-host");
		expect(html).toContain('data-state="checked"');
		expect(html).toMatch(/<canvas[^>]*aria-hidden="true"/);
		expect(html).toContain("fancy-smoked-switch-knob");
		expect(html).not.toContain('data-glass="on"');
		expect(renderToString(<SmokedSwitch />)).toBe(renderToString(<SmokedSwitch />));
	});

	it("is a native checkbox with role switch inside a label, over a decorative canvas", () => {
		const { getByRole, container } = render(<SmokedSwitch>Night mode</SmokedSwitch>);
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
		const { container } = render(<SmokedSwitch glow="cyan" label="A" />);
		const host = container.querySelector<HTMLElement>("[data-glass-host]")!;
		const canvas = host.querySelector("canvas")!;
		expect(attach).toHaveBeenCalledTimes(1);
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.host).toBe(host);
		expect(opts.canvas).toBe(canvas);
		expect(opts.reducedMotion).toBe(true);
		// Compared piecewise: a deep equality over a React-owned canvas is very slow.
		const calls = view.addShape.mock.calls as unknown as [Element, Record<string, unknown>][];
		const trackCall = calls[0]!;
		const knobCall = calls[1]!;
		const m = SMOKED_SWITCH_SIZES.md;
		expect(trackCall[0]).toBe(canvas);
		expect(trackCall[1]).toMatchObject({
			kind: "body",
			glow: "cyan",
			radius: m.height / 2,
			rect: { x: 0, y: 0, width: m.width, height: m.height },
		});
		expect(knobCall[0]).toBe(canvas);
		expect(knobCall[1]).toMatchObject({ kind: "lens", glow: "cyan", rect: switchKnobRect(0, m) });
	});

	it("toggles on click, calls onCheckedChange and updates the state", () => {
		const onCheckedChange = vi.fn();
		const { container } = render(<Controlled onCheckedChange={onCheckedChange} />);
		fireEvent.click(input(container));
		expect(onCheckedChange).toHaveBeenCalledWith(true);
		expect(input(container).getAttribute("aria-checked")).toBe("true");
		expect(container.querySelector("[data-glass-host]")!.getAttribute("data-state")).toBe(
			"checked"
		);
	});

	it("works uncontrolled, from defaultChecked", () => {
		const { container } = render(<SmokedSwitch defaultChecked label="A" />);
		expect(input(container).checked).toBe(true);
		fireEvent.click(input(container));
		expect(input(container).checked).toBe(false);
	});

	it("follows a form reset back to the authored state", async () => {
		const onCheckedChange = vi.fn();
		const { container } = render(
			<form>
				<SmokedSwitch label="Sync" name="sync" defaultChecked onCheckedChange={onCheckedChange} />
			</form>
		);
		const form = container.querySelector("form")!;
		const el = input(container);
		const host = container.querySelector("[data-glass-host]")!;
		expect(el.defaultChecked).toBe(true);
		fireEvent.click(el);
		expect(host.getAttribute("data-state")).toBe("unchecked");
		await act(async () => {
			form.reset();
			await new Promise((r) => setTimeout(r, 0));
		});
		expect(el.checked).toBe(true);
		expect(new FormData(form).get("sync")).toBe("on");
		expect(el.getAttribute("aria-checked")).toBe("true");
		expect(host.getAttribute("data-state")).toBe("checked");
		expect(onCheckedChange).toHaveBeenLastCalledWith(true);
	});

	it("moves the knob to the end and lights the glass while on; the light fades when off", () => {
		const { container } = render(<Controlled />);
		const [track, knob] = shapes;
		fireEvent.click(input(container));
		expect(knob!.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ rect: switchKnobRect(1, SMOKED_SWITCH_SIZES.md) })
		);
		expect(track!.press).toHaveBeenCalledTimes(1);
		expect(knob!.press).toHaveBeenCalledTimes(1);
		fireEvent.click(input(container));
		expect(track!.release).toHaveBeenCalled();
		expect(knob!.release).toHaveBeenCalled();
		expect(knob!.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ rect: switchKnobRect(0, SMOKED_SWITCH_SIZES.md) })
		);
	});

	it("starts lit when mounted on", () => {
		render(<SmokedSwitch checked onChange={() => {}} label="Wi-Fi" />);
		expect(shapes[0]!.press).toHaveBeenCalledTimes(1);
	});

	it("follows a checked prop set from outside", () => {
		const { container, rerender } = render(<SmokedSwitch checked={false} label="A" />);
		rerender(<SmokedSwitch checked label="A" />);
		expect(input(container).checked).toBe(true);
		expect(shapes[1]!.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ rect: switchKnobRect(1, SMOKED_SWITCH_SIZES.md) })
		);
	});

	it("swells the knob while Space is held, before it crosses", () => {
		setReducedMotion(false);
		const { container } = render(<SmokedSwitch label="Wi-Fi" />);
		fireEvent.keyDown(input(container), { key: " " });
		expect(shapes[1]!.hover).toHaveBeenCalledWith(true);
	});

	it("re-sizes the glass with the size prop", () => {
		const { container, rerender } = render(<SmokedSwitch label="A" />);
		rerender(<SmokedSwitch label="A" size="lg" />);
		const lg = SMOKED_SWITCH_SIZES.lg;
		expect(container.querySelector("[data-glass-host]")!.getAttribute("data-size")).toBe("lg");
		expect(shapes[0]!.update).toHaveBeenCalledWith(
			expect.objectContaining({ rect: { x: 0, y: 0, width: lg.width, height: lg.height } })
		);
	});

	it("forwards a glow change to both shapes without re-attaching", () => {
		const { rerender } = render(<SmokedSwitch label="A" />);
		rerender(<SmokedSwitch label="A" glow="amber" />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(shapes[0]!.update).toHaveBeenLastCalledWith({ glow: "amber" });
		expect(shapes[1]!.update).toHaveBeenLastCalledWith({ glow: "amber" });
	});

	it("refuses a synthetic change while disabled", () => {
		const onCheckedChange = vi.fn();
		const { container } = render(
			<SmokedSwitch label="A" disabled onCheckedChange={onCheckedChange} />
		);
		const el = input(container);
		expect(el.disabled).toBe(true);
		el.checked = true;
		fireEvent.click(el);
		expect(el.checked).toBe(false);
		expect(onCheckedChange).not.toHaveBeenCalled();
	});

	it("submits its value through FormData when on and named", () => {
		const { container } = render(
			<form>
				<SmokedSwitch defaultChecked name="alerts" value="yes" label="Alerts" />
			</form>
		);
		expect(new FormData(container.querySelector("form")!).get("alerts")).toBe("yes");
	});

	it("takes id, required, disabled and invalid from a surrounding FormField", () => {
		const { container } = render(
			<FieldProvider value={context}>
				<SmokedSwitch id="own-id" required={false} disabled={false} label="A" />
			</FieldProvider>
		);
		const el = input(container);
		expect(el.id).toBe("ctx-id");
		expect(el.required).toBe(true);
		expect(el.disabled).toBe(true);
		expect(el.getAttribute("aria-invalid")).toBe("true");
		expect(el.getAttribute("aria-describedby")).toBe("ctx-help");
	});

	it("keeps the CSS glass when the engine cannot start, and detaches on unmount", () => {
		attach.mockImplementation(() => null);
		const a = render(<SmokedSwitch label="A" />);
		expect(a.container.querySelector("[data-glass-host]")!.hasAttribute("data-glass")).toBe(false);
		expect(view.addShape).not.toHaveBeenCalled();
		cleanup();
		attach.mockImplementation(() => view);
		const b = render(<SmokedSwitch label="A" />);
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("passes reduced motion to the engine", () => {
		render(<SmokedSwitch label="A" />);
		expect(attach.mock.calls[0]![0]).toMatchObject({ reducedMotion: true });
	});

	it("merges the class onto the label, forwards attributes and the ref to the input", () => {
		let node: HTMLInputElement | null = null;
		const { container } = render(
			<SmokedSwitch
				label="A"
				className="gap-6"
				data-testid="wifi"
				ref={(n) => {
					node = n;
				}}
			/>
		);
		expect(container.querySelector("label")!.className).toContain("gap-6");
		expect(input(container).getAttribute("data-testid")).toBe("wifi");
		expect(node).toBe(input(container));
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		const { unmount } = render(
			<StrictMode>
				<SmokedSwitch label="A" />
			</StrictMode>
		);
		expect(attach.mock.calls.length - view.detach.mock.calls.length).toBe(1);
		unmount();
		expect(attach.mock.calls.length).toBe(view.detach.mock.calls.length);
	});

	it("passes the tone to the engine and the fixed tone to the host", () => {
		const { container, rerender } = render(<SmokedSwitch tone={"auto"} label="A" />);
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		rerender(<SmokedSwitch tone={"day"} label="A" />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		rerender(<SmokedSwitch tone={"night"} label="A" />);
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
