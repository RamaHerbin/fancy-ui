import { StrictMode, createRef, type Ref } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	SmokedAccordion,
	SmokedAccordionContent,
	SmokedAccordionItem,
	SmokedAccordionTrigger,
	type SmokedAccordionProps,
} from "./index.js";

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

interface RigProps extends Omit<SmokedAccordionProps, "children"> {
	count?: number;
	disabledIndex?: number;
}

function Rig({
	count = 3,
	disabledIndex = -1,
	rootRef,
	...props
}: RigProps & { rootRef?: Ref<HTMLDivElement> }) {
	return (
		<SmokedAccordion ref={rootRef} {...props}>
			{Array.from({ length: count }, (_, i) => (
				<SmokedAccordionItem key={i} value={`item-${i}`} disabled={i === disabledIndex}>
					<SmokedAccordionTrigger>Item {i}</SmokedAccordionTrigger>
					<SmokedAccordionContent>Body {i}</SmokedAccordionContent>
				</SmokedAccordionItem>
			))}
		</SmokedAccordion>
	);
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

	afterEach(cleanup);

	it("renders headings, buttons, regions and one decorative canvas in SSR markup", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<Rig defaultValue="item-0" />);
		expect(html).toContain("data-glass-host");
		expect(html.match(/<canvas/g)).toHaveLength(1);
		expect(html).toContain('aria-hidden="true"');
		expect(html.match(/role="heading"/g)).toHaveLength(3);
		expect(html.match(/role="region"/g)).toHaveLength(1);
		expect(html).toContain('aria-expanded="true"');
		// The `until-found` keyword is set on the client, before paint.
		expect(html).toContain('hidden=""');
		expect(html).not.toContain('data-glass="on"');
	});

	it("renders headings, buttons and labelled regions over one decorative canvas", () => {
		const { container } = render(<Rig defaultValue="item-1" />);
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

	it("honours headingLevel and merges a class and the ref", () => {
		const ref = createRef<HTMLDivElement>();
		const { container } = render(<Rig rootRef={ref} headingLevel={2} className="rounded-3xl" />);
		expect(container.querySelector("[role=heading]")!.getAttribute("aria-level")).toBe("2");
		expect(ref.current).toBe(container.querySelector("[data-smoked-accordion]"));
		expect(ref.current!.classList.contains("rounded-3xl")).toBe(true);
	});

	it("single: opening one closes the other; not collapsible keeps it open and says so", () => {
		const onValueChange = vi.fn();
		const { container } = render(<Rig onValueChange={onValueChange} />);
		const t = triggers(container);
		fireEvent.click(t[0]!);
		expect(onValueChange).toHaveBeenLastCalledWith("item-0");
		fireEvent.click(t[2]!);
		expect(onValueChange).toHaveBeenLastCalledWith("item-2");
		expect(t[0]!.getAttribute("aria-expanded")).toBe("false");
		expect(t[2]!.getAttribute("aria-disabled")).toBe("true");
		fireEvent.click(t[2]!);
		expect(onValueChange).toHaveBeenCalledTimes(2);
		expect(t[2]!.getAttribute("aria-expanded")).toBe("true");
	});

	it("single collapsible closes the open item", () => {
		const onValueChange = vi.fn();
		const { container } = render(
			<Rig defaultValue="item-0" collapsible onValueChange={onValueChange} />
		);
		fireEvent.click(triggers(container)[0]!);
		expect(onValueChange).toHaveBeenLastCalledWith("");
		expect(triggers(container)[0]!.getAttribute("aria-expanded")).toBe("false");
	});

	it("multiple: items open independently and value is a list", () => {
		const onValueChange = vi.fn();
		const { container } = render(
			<Rig type="multiple" defaultValue={["item-0"]} onValueChange={onValueChange} />
		);
		fireEvent.click(triggers(container)[2]!);
		expect(onValueChange).toHaveBeenLastCalledWith(["item-0", "item-2"]);
		fireEvent.click(triggers(container)[0]!);
		expect(onValueChange).toHaveBeenLastCalledWith(["item-2"]);
	});

	it("controlled: the value prop wins, the change is only reported", () => {
		const onValueChange = vi.fn();
		const { container, rerender } = render(<Rig value="item-0" onValueChange={onValueChange} />);
		fireEvent.click(triggers(container)[1]!);
		expect(onValueChange).toHaveBeenLastCalledWith("item-1");
		expect(triggers(container)[0]!.getAttribute("aria-expanded")).toBe("true");
		rerender(<Rig value="item-1" onValueChange={onValueChange} />);
		expect(triggers(container).map((b) => b.getAttribute("aria-expanded"))).toEqual([
			"false",
			"true",
			"false",
		]);
	});

	it("arrows, Home and End move focus between enabled triggers", () => {
		const { container } = render(<Rig count={4} disabledIndex={2} />);
		const t = triggers(container);
		expect(t[2]!.disabled).toBe(true);
		t[1]!.focus();
		fireEvent.keyDown(t[1]!, { key: "ArrowDown" });
		expect(document.activeElement).toBe(t[3]);
		fireEvent.keyDown(t[3]!, { key: "ArrowDown" });
		expect(document.activeElement).toBe(t[0]);
		fireEvent.keyDown(t[0]!, { key: "ArrowUp" });
		expect(document.activeElement).toBe(t[3]);
		fireEvent.keyDown(t[3]!, { key: "Home" });
		expect(document.activeElement).toBe(t[0]);
		fireEvent.keyDown(t[0]!, { key: "End" });
		expect(document.activeElement).toBe(t[3]);
	});

	it("find in page opens a closed item", () => {
		const onValueChange = vi.fn();
		const { container } = render(<Rig onValueChange={onValueChange} />);
		act(() => {
			regions(container)[1]!.dispatchEvent(new Event("beforematch"));
		});
		expect(onValueChange).toHaveBeenLastCalledWith("item-1");
	});

	it("gives each item a body shape on one view with a hard union, listening on its trigger", () => {
		const { container } = render(<Rig />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(attach.mock.calls[0]![0]).toMatchObject({ union: 0 });
		expect(view.addShape).toHaveBeenCalledTimes(3);
		expect(view.addShape.mock.calls.map((c) => c[0])).toEqual(triggers(container));
		expect(view.addShape.mock.calls[0]![1]).toMatchObject({
			kind: "body",
			swell: false,
			layoutFrequency: 3.4,
			layoutDamping: 0.82,
		});
		expect(view.addShape.mock.calls[0]![1]).toHaveProperty("rect");
	});

	it("forwards a glow change to the shapes without rebuilding the view", () => {
		const { rerender } = render(<Rig />);
		shapes.forEach((s) => s.update.mockClear());
		rerender(<Rig glow="amber" backdrop="page" />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(shapes[0]!.update).toHaveBeenCalledWith(expect.objectContaining({ glow: "amber" }));
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ backdrop: "page" }));
	});

	it("draws items past the eighth with a CSS tile of their own", () => {
		const { container } = render(<Rig count={10} />);
		expect(view.addShape).toHaveBeenCalledTimes(8);
		const items = container.querySelectorAll("[data-smoked-accordion-item]");
		expect(items[7]!.hasAttribute("data-glass-overflow")).toBe(false);
		expect(items[8]!.hasAttribute("data-glass-overflow")).toBe(true);
		expect(items[9]!.hasAttribute("data-glass-overflow")).toBe(true);
	});

	it("keeps the CSS fallback when the engine is absent", () => {
		attach.mockImplementation(() => null);
		const { container } = render(<Rig />);
		expect(view.addShape).not.toHaveBeenCalled();
		expect(container.querySelector("[data-smoked-accordion]")!.hasAttribute("data-glass")).toBe(
			false
		);
	});

	it("passes reduced motion to the view and detaches on unmount", () => {
		setReducedMotion(true);
		const { unmount } = render(<Rig />);
		expect(attach.mock.calls[0]![0]).toMatchObject({ reducedMotion: true });
		unmount();
		expect(view.detach).toHaveBeenCalled();
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		const { unmount } = render(
			<StrictMode>
				<Rig />
			</StrictMode>
		);
		expect(attach.mock.calls.length - view.detach.mock.calls.length).toBe(1);
		unmount();
		expect(attach.mock.calls.length).toBe(view.detach.mock.calls.length);
	});

	it("passes the tone to the engine and the fixed tone to the host", () => {
		const { container, rerender } = render(<Rig tone={"auto"} />);
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		rerender(<Rig tone={"day"} />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		rerender(<Rig tone={"night"} />);
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
