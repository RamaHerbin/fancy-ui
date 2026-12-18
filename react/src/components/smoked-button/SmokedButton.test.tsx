import { StrictMode } from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmokedButton } from "./SmokedButton.js";

const shape = {
	update: vi.fn(),
	remove: vi.fn(),
	press: vi.fn(),
	release: vi.fn(),
	hover: vi.fn(),
};
const view = { addShape: vi.fn(() => shape), update: vi.fn(), refresh: vi.fn(), detach: vi.fn() };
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

describe("SmokedButton", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.update.mockClear();
		view.detach.mockClear();
		for (const fn of Object.values(shape)) fn.mockClear();
		setReducedMotion(false);
	});

	afterEach(cleanup);

	it("renders the button and the decorative canvas in SSR markup, before any effect", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<SmokedButton>Continue</SmokedButton>);
		expect(html).toContain("<button");
		expect(html).toContain("fancy-smoked-button");
		expect(html).toContain("data-glass-host");
		expect(html).toContain("<canvas");
		expect(html).toContain('aria-hidden="true"');
		expect(html).toContain("fancy-smoked-button-inner");
		expect(html).toContain("Continue");
		expect(html).not.toContain("data-glass=");
		expect(renderToString(<SmokedButton href="/a">Go</SmokedButton>)).toMatch(/<a [^>]*href="\/a"/);
	});

	it("renders a native button with its label over a decorative canvas", () => {
		const { getByRole, container } = render(<SmokedButton>Continue</SmokedButton>);
		const button = getByRole("button", { name: "Continue" });
		expect(button.getAttribute("type")).toBe("button");
		expect(button.hasAttribute("data-glass-host")).toBe(true);
		const canvas = container.querySelector("canvas")!;
		expect(canvas.parentElement).toBe(button);
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(canvas.hasAttribute("data-glass-canvas")).toBe(true);
	});

	it("attaches one view on the button and one body shape that swells, pulls and presses", () => {
		const { getByRole } = render(<SmokedButton glow="cyan">Continue</SmokedButton>);
		const button = getByRole("button");
		expect(attach).toHaveBeenCalledTimes(1);
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.host).toBe(button);
		expect(opts.canvas).toBe(button.querySelector("canvas"));
		expect(opts.inner).toBe(button.querySelector(".fancy-smoked-button-inner"));
		expect(opts).toMatchObject({ backdrop: "none", reducedMotion: false });
		expect(view.addShape).toHaveBeenCalledWith(
			button,
			expect.objectContaining({ kind: "body", glow: "cyan", swell: true, pull: true, press: true })
		);
	});

	it("forwards prop changes without re-attaching", () => {
		const { rerender } = render(<SmokedButton>Continue</SmokedButton>);
		rerender(
			<SmokedButton glow="amber" pull={false}>
				Continue
			</SmokedButton>
		);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(shape.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ glow: "amber", pull: false, press: true })
		);
	});

	it("renders an anchor when href is set", () => {
		const { getByRole } = render(<SmokedButton href="/plans">Continue</SmokedButton>);
		const link = getByRole("link", { name: "Continue" });
		expect(link.getAttribute("href")).toBe("/plans");
		expect(link.hasAttribute("type")).toBe(false);
	});

	it("is busy while loading: aria-busy, focusable, refuses clicks, glass inert", () => {
		const onClick = vi.fn();
		const { getByRole } = render(
			<SmokedButton loading onClick={onClick}>
				Continue
			</SmokedButton>
		);
		const button = getByRole("button");
		expect(button.getAttribute("aria-busy")).toBe("true");
		expect(button.getAttribute("aria-disabled")).toBe("true");
		expect(button.hasAttribute("disabled")).toBe(false);
		expect(button.querySelector(".fancy-smoked-button-spinner")).not.toBeNull();
		fireEvent.click(button);
		expect(onClick).not.toHaveBeenCalled();
		expect(shape.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ swell: false, pull: false, press: false })
		);
		expect(shape.release).toHaveBeenCalled();
	});

	it("calls onClick when idle", () => {
		const onClick = vi.fn();
		const { getByRole } = render(<SmokedButton onClick={onClick}>Continue</SmokedButton>);
		fireEvent.click(getByRole("button"));
		expect(onClick).toHaveBeenCalledTimes(1);
	});

	it("disables a button natively and takes a link out of the tab order", () => {
		const onClick = vi.fn();
		const a = render(
			<SmokedButton disabled onClick={onClick}>
				Continue
			</SmokedButton>
		);
		expect((a.getByRole("button") as HTMLButtonElement).disabled).toBe(true);
		cleanup();
		const b = render(
			<SmokedButton disabled href="/x" onClick={onClick}>
				Continue
			</SmokedButton>
		);
		const link = b.container.querySelector("a")!;
		expect(link.hasAttribute("href")).toBe(false);
		expect(link.getAttribute("aria-disabled")).toBe("true");
		expect(link.getAttribute("tabindex")).toBe("-1");
		expect(link.getAttribute("role")).toBe("link");
		fireEvent.click(link);
		expect(onClick).not.toHaveBeenCalled();
	});

	it("passes reduced motion and the backdrop to the engine", () => {
		setReducedMotion(true);
		const img = document.createElement("img");
		const { rerender } = render(<SmokedButton>Continue</SmokedButton>);
		expect((attach.mock.calls[0]![0] as Record<string, unknown>).reducedMotion).toBe(true);
		rerender(<SmokedButton backdrop={img}>Continue</SmokedButton>);
		expect(view.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ backdrop: img, reducedMotion: true })
		);
	});

	it("keeps the CSS glass when the engine cannot start, and detaches on unmount", () => {
		attach.mockImplementation(() => null);
		const a = render(<SmokedButton>Continue</SmokedButton>);
		expect(a.getByRole("button").hasAttribute("data-glass")).toBe(false);
		expect(view.addShape).not.toHaveBeenCalled();
		cleanup();
		attach.mockImplementation(() => view);
		const b = render(<SmokedButton>Continue</SmokedButton>);
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("merges the class prop, sizes, and forwards native attributes and the ref", () => {
		const ref = { current: null as HTMLButtonElement | HTMLAnchorElement | null };
		const { getByRole } = render(
			<SmokedButton ref={ref} className="rounded-xl" size="lg" id="go" aria-label="Go on">
				Continue
			</SmokedButton>
		);
		const button = getByRole("button", { name: "Go on" });
		expect(button.className).toContain("rounded-xl");
		expect(button.className).not.toContain("rounded-full");
		expect(button.className).toContain("h-14");
		expect(button.id).toBe("go");
		expect(button.dataset.size).toBe("lg");
		expect(ref.current).toBe(button);
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		const { unmount } = render(
			<StrictMode>
				<SmokedButton>Continue</SmokedButton>
			</StrictMode>
		);
		expect(attach.mock.calls.length - view.detach.mock.calls.length).toBe(1);
		unmount();
		expect(attach.mock.calls.length).toBe(view.detach.mock.calls.length);
	});

	it("passes the tone to the engine and the fixed tone to the host", () => {
		const { container, rerender } = render(<SmokedButton tone={"auto"}>Continue</SmokedButton>);
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		rerender(<SmokedButton tone={"day"}>Continue</SmokedButton>);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		rerender(<SmokedButton tone={"night"}>Continue</SmokedButton>);
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
