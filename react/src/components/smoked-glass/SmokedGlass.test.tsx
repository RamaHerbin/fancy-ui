import { StrictMode, createRef, useRef } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmokedGlass, type SmokedGlassHandle } from "./SmokedGlass.js";

const shape = {
	update: vi.fn(),
	remove: vi.fn(),
	press: vi.fn(),
	release: vi.fn(),
	hover: vi.fn(),
};
const view = {
	addShape: vi.fn(() => shape),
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

describe("SmokedGlass", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.update.mockClear();
		view.detach.mockClear();
		shape.update.mockClear();
		setReducedMotion(false);
	});

	afterEach(cleanup);

	it("renders the canvas and content in SSR markup, before any effect", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(
			<SmokedGlass>
				<p>Hello</p>
			</SmokedGlass>
		);
		expect(html).toContain("data-glass-canvas");
		expect(html).toContain('aria-hidden="true"');
		expect(html).toContain("Hello");
		expect(html).not.toContain("data-glass=");
	});

	it("attaches one view on its own elements and adds the host as a shape", () => {
		const { container, getByText } = render(
			<SmokedGlass smoke={0.4} glow="cyan" interactive>
				<p>Content</p>
			</SmokedGlass>
		);
		expect(getByText("Content")).toBeTruthy();
		expect(attach).toHaveBeenCalledTimes(1);
		const host = container.querySelector(".fancy-smoked-glass")!;
		const options = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(options.host).toBe(host);
		expect(options.canvas).toBe(host.querySelector("canvas"));
		expect(options.inner).toBe(host.querySelector(".fancy-smoked-glass-inner"));
		expect(options).toMatchObject({
			smoke: 0.4,
			backdrop: "none",
			refresh: "settle",
			reducedMotion: false,
		});
		expect(view.addShape).toHaveBeenCalledWith(
			host,
			expect.objectContaining({ glow: "cyan", swell: true, press: true })
		);
	});

	it("keeps the canvas hidden from assistive tech and merges a class", () => {
		const { container } = render(<SmokedGlass className="rounded-3xl" aria-label="Panel" />);
		const host = container.querySelector(".fancy-smoked-glass")!;
		expect(host.classList.contains("rounded-3xl")).toBe(true);
		expect(host.getAttribute("aria-label")).toBe("Panel");
		expect(host.hasAttribute("data-glass-host")).toBe(true);
		const canvas = host.querySelector("canvas")!;
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(canvas.hasAttribute("data-glass-canvas")).toBe(true);
	});

	it("never writes data-glass itself when the engine cannot start", () => {
		attach.mockImplementation(() => null);
		const { container } = render(<SmokedGlass />);
		const host = container.querySelector(".fancy-smoked-glass")!;
		expect(host.hasAttribute("data-glass")).toBe(false);
		expect(view.addShape).not.toHaveBeenCalled();
	});

	it("forwards a prop change without rebuilding the view", () => {
		const { rerender } = render(<SmokedGlass smoke={0.4} />);
		view.update.mockClear();
		rerender(<SmokedGlass smoke={0.7} frost={0.2} glow="amber" interactive />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ smoke: 0.7, frost: 0.2 })
		);
		expect(shape.update).toHaveBeenLastCalledWith({ glow: "amber", swell: true, press: true });
	});

	it("reads the page with a refresh mode, and refreshes on demand", () => {
		const ref = createRef<HTMLDivElement>();
		const handle = createRef<SmokedGlassHandle>();
		const { rerender } = render(
			<SmokedGlass ref={ref} handleRef={handle} backdrop="page" refresh="live" />
		);
		expect(attach.mock.calls[0]![0]).toMatchObject({ backdrop: "page", refresh: "live" });
		view.update.mockClear();
		rerender(<SmokedGlass ref={ref} handleRef={handle} backdrop="page" refresh="manual" />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ backdrop: "page", refresh: "manual" })
		);
		view.refresh.mockClear();
		expect(ref.current).toBe(document.querySelector(".fancy-smoked-glass"));
		expect("refreshBackdrop" in ref.current!).toBe(false);
		handle.current!.refreshBackdrop();
		expect(view.refresh).toHaveBeenCalledTimes(1);
	});

	it("takes a plain element ref (type-checked by tsc)", () => {
		let seen: HTMLDivElement | null = null;
		function Probe() {
			const r = useRef<HTMLDivElement>(null);
			seen = null;
			return <SmokedGlass ref={r} onPointerDown={() => (seen = r.current)} />;
		}
		render(<Probe />);
		document
			.querySelector<HTMLDivElement>(".fancy-smoked-glass")!
			.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
		expect(seen).toBe(document.querySelector(".fancy-smoked-glass"));
	});

	it("passes reduced motion to the view", () => {
		setReducedMotion(true);
		render(<SmokedGlass />);
		const initial = attach.mock.calls.at(-1)![0] as Record<string, unknown>;
		const forwarded = view.update.mock.calls.at(-1)?.[0] as Record<string, unknown> | undefined;
		expect(initial.reducedMotion === true || forwarded?.reducedMotion === true).toBe(true);
	});

	it("detaches on unmount", () => {
		const { unmount } = render(<SmokedGlass />);
		unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		const { unmount } = render(
			<StrictMode>
				<SmokedGlass />
			</StrictMode>
		);
		expect(attach.mock.calls.length - view.detach.mock.calls.length).toBe(1);
		unmount();
		expect(attach.mock.calls.length).toBe(view.detach.mock.calls.length);
	});

	it("passes the tone to the engine and the fixed tone to the host", () => {
		const { container, rerender } = render(<SmokedGlass tone={"auto"} />);
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		rerender(<SmokedGlass tone={"day"} />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		rerender(<SmokedGlass tone={"night"} />);
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
