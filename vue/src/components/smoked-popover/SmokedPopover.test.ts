import { cleanup, fireEvent, render } from "@testing-library/vue";
import { renderToString } from "vue/server-renderer";
import { createSSRApp, defineComponent, h, nextTick, ref, watch, type PropType } from "vue";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { compileStyle, parse } from "vue/compiler-sfc";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedPopover from "./SmokedPopover.vue";
import SmokedPopoverTrigger from "./SmokedPopoverTrigger.vue";
import SmokedPopoverContent from "./SmokedPopoverContent.vue";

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

/** Test-only rig: a popover wired as a consumer would. */
const Harness = defineComponent({
	props: {
		open: { type: Boolean, default: false },
		onOpenChange: { type: Function, default: undefined },
		dismissible: { type: Boolean, default: true },
		tone: { type: String as PropType<"auto" | "night" | "day">, default: undefined },
		label: { type: String, default: undefined },
	},
	setup(props) {
		const open = ref(props.open);
		watch(
			() => props.open,
			(v) => (open.value = v)
		);
		return () =>
			h("div", [
				h("button", { type: "button", "data-testid": "outside" }, "Outside"),
				h(
					SmokedPopover,
					{
						open: open.value,
						"onUpdate:open": (v: boolean) => (open.value = v),
						onOpenChange: props.onOpenChange as ((o: boolean) => void) | undefined,
						dismissible: props.dismissible,
						tone: props.tone,
					},
					{
						default: () => [
							h(SmokedPopoverTrigger, null, () => "Share"),
							h(SmokedPopoverContent, { label: props.label }, () => [
								h("p", "Panel text"),
								h("button", { type: "button", "data-testid": "inner" }, "Copy"),
							]),
						],
					}
				),
			]);
	},
});

function q(container: Element) {
	const trigger = container.querySelector<HTMLButtonElement>(".fancy-smoked-popover-trigger")!;
	const panel = () => container.querySelector<HTMLElement>("[role=dialog]");
	const host = container.querySelector<HTMLElement>("[data-glass-host]")!;
	return { trigger, panel, host };
}

describe("SmokedPopover", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.detach.mockClear();
		view.update.mockClear();
		setReducedMotion(true);
	});
	afterEach(() => cleanup());

	it("puts a closed trigger and the decorative canvas in server markup", async () => {
		const html = await renderToString(createSSRApp(Harness));
		expect(html).toContain('aria-haspopup="dialog"');
		expect(html).toContain('aria-expanded="false"');
		expect(html).toContain("data-glass-canvas");
		expect(html).toContain('aria-hidden="true"');
		expect(html).not.toContain('role="dialog"');
		expect(html).not.toContain('data-glass="on"');
		expect(await renderToString(createSSRApp(Harness))).toBe(html);
	});

	it("renders a closed disclosure trigger and a decorative canvas", async () => {
		const { container } = render(Harness);
		await nextTick();
		const { trigger, panel, host } = q(container);
		expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
		expect(trigger.getAttribute("aria-expanded")).toBe("false");
		expect(trigger.hasAttribute("aria-controls")).toBe(false);
		expect(panel()).toBeNull();
		const canvas = host.querySelector("canvas")!;
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(canvas.hasAttribute("data-glass-canvas")).toBe(true);
		// The trigger is the view's first body; the engine gets the union for the gap.
		expect((view.addShape.mock.calls[0]![1] as { kind: string }).kind).toBe("body");
		expect((attach.mock.calls[0]![0] as { union: number }).union).toBe(12);
	});

	it("opens a labelled dialog in place, moves focus in", async () => {
		const onOpenChange = vi.fn();
		const { container } = render(Harness, { props: { onOpenChange } });
		const { trigger, panel, host } = q(container);
		await fireEvent.click(trigger);
		await nextTick();
		expect(onOpenChange).toHaveBeenCalledWith(true);
		expect(trigger.getAttribute("aria-expanded")).toBe("true");
		const dialog = panel()!;
		expect(dialog).not.toBeNull();
		expect(host.contains(dialog)).toBe(true); // not portalled
		expect(trigger.getAttribute("aria-controls")).toBe(dialog.id);
		expect(dialog.getAttribute("aria-labelledby")).toBe(trigger.id);
		expect(dialog.contains(document.activeElement)).toBe(true);
	});

	it("names the dialog with label when given", async () => {
		const { container } = render(Harness, { props: { label: "Share settings" } });
		await fireEvent.click(q(container).trigger);
		await nextTick();
		const dialog = q(container).panel()!;
		expect(dialog.getAttribute("aria-label")).toBe("Share settings");
		expect(dialog.hasAttribute("aria-labelledby")).toBe(false);
	});

	it("closes on Escape and gives focus back to the trigger", async () => {
		const { container } = render(Harness);
		const { trigger, panel } = q(container);
		await fireEvent.click(trigger);
		await nextTick();
		await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
		await nextTick();
		await nextTick();
		expect(panel()).toBeNull();
		expect(document.activeElement).toBe(trigger);
	});

	it("closes on a press outside, but not on a press inside", async () => {
		const { container, getByTestId } = render(Harness);
		const { trigger, panel } = q(container);
		await fireEvent.click(trigger);
		await nextTick();
		await fireEvent.pointerDown(getByTestId("inner"));
		await nextTick();
		expect(panel()).not.toBeNull();
		await fireEvent.pointerDown(getByTestId("outside"));
		await nextTick();
		await nextTick();
		expect(panel()).toBeNull();
	});

	it("ignores Escape and outside presses when not dismissible", async () => {
		const { container, getByTestId } = render(Harness, { props: { dismissible: false } });
		const { trigger, panel } = q(container);
		await fireEvent.click(trigger);
		await nextTick();
		await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
		await fireEvent.pointerDown(getByTestId("outside"));
		await nextTick();
		expect(panel()).not.toBeNull();
		await fireEvent.click(trigger);
		await nextTick();
		await nextTick();
		expect(panel()).toBeNull();
	});

	it("follows an open written from outside", async () => {
		const { container, rerender } = render(Harness, { props: { open: true } });
		await nextTick();
		await nextTick();
		expect(q(container).panel()).not.toBeNull();
		await rerender({ open: false });
		await nextTick();
		await nextTick();
		expect(q(container).panel()).toBeNull();
	});

	it("keeps the CSS fallback when the engine is absent, and detaches on unmount", () => {
		attach.mockImplementation(() => null);
		const { container, unmount } = render(Harness);
		expect(q(container).host.hasAttribute("data-glass")).toBe(false);
		unmount();
		attach.mockImplementation(() => view);
		const again = render(Harness);
		again.unmount();
		expect(view.detach).toHaveBeenCalled();
	});
});

// In a scoped block, a selector holding :global(...) compiles to that part alone and
// loses the scope attribute, so a rule meant for a child of the host would style the
// host itself. Rules keyed on the host's state belong in an unscoped block instead.
describe("compiled styles", () => {
	it("keep every scoped selector scoped", () => {
		const dir = __dirname;
		const files = readdirSync(dir).filter((name) => name.endsWith(".vue"));
		expect(files.length).toBeGreaterThan(0);
		for (const file of files) {
			const source = readFileSync(join(dir, file), "utf8");
			const { descriptor } = parse(source, { filename: file });
			for (const style of descriptor.styles.filter((s) => s.scoped)) {
				const { code } = compileStyle({
					source: style.content,
					filename: file,
					id: "data-v-test",
					scoped: true,
				});
				for (const [, selector] of code
					.replace(/\/\*[\s\S]*?\*\//g, "")
					.replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "")
					.matchAll(/(?:^|[{};])\s*([^{};@]+)\{/g)) {
					for (const part of selector!.split(",")) {
						expect(part.trim(), file).toContain("[data-v-test]");
					}
				}
			}
		}
	});

	it("forwards tone to the engine and keeps a fixed tone on the host", async () => {
		const { container, rerender } = render(Harness);
		await nextTick();
		expect((attach.mock.calls[0]![0] as { tone: string }).tone).toBe("auto");
		const { host } = q(container);
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ tone: "day" });
		await nextTick();
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
	});
});
