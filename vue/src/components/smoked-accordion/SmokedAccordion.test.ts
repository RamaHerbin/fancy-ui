import { cleanup, fireEvent, render } from "@testing-library/vue";
import { renderToString } from "vue/server-renderer";
import { createSSRApp, defineComponent, h, nextTick, ref, type PropType } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedAccordion from "./SmokedAccordion.vue";
import SmokedAccordionItem from "./SmokedAccordionItem.vue";
import SmokedAccordionTrigger from "./SmokedAccordionTrigger.vue";
import SmokedAccordionContent from "./SmokedAccordionContent.vue";
import type { SmokedAccordionType, SmokedAccordionValue } from "./smoked-accordion-core.js";
import type { SmokedAccordionHeadingLevel } from "./types.js";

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

/** Test-only rig: an accordion with `count` items, one of which can be disabled. */
const Harness = defineComponent({
	props: {
		count: { type: Number, default: 3 },
		type: { type: String as PropType<SmokedAccordionType>, default: "single" },
		value: { type: [String, Array] as PropType<SmokedAccordionValue>, default: undefined },
		collapsible: { type: Boolean, default: false },
		disabledIndex: { type: Number, default: -1 },
		headingLevel: { type: Number as PropType<SmokedAccordionHeadingLevel>, default: undefined },
		tone: { type: String as PropType<"auto" | "night" | "day">, default: undefined },
		onValueChange: {
			type: Function as PropType<(v: SmokedAccordionValue) => void>,
			default: undefined,
		},
	},
	setup(props) {
		const model = ref<SmokedAccordionValue | undefined>(props.value);
		return () =>
			h(
				SmokedAccordion,
				{
					type: props.type,
					value: model.value,
					"onUpdate:value": (v: SmokedAccordionValue | undefined) => (model.value = v),
					collapsible: props.collapsible,
					headingLevel: props.headingLevel,
					tone: props.tone,
					onValueChange: props.onValueChange,
				},
				{
					default: () =>
						Array.from({ length: props.count }, (_, i) =>
							h(
								SmokedAccordionItem,
								{ key: i, value: `item-${i}`, disabled: i === props.disabledIndex },
								{
									default: () => [
										h(SmokedAccordionTrigger, null, () => `Item ${i}`),
										h(SmokedAccordionContent, null, () => `Body ${i}`),
									],
								}
							)
						),
				}
			);
	},
});

const triggers = (c: Element) =>
	Array.from(c.querySelectorAll<HTMLButtonElement>("[data-smoked-accordion-trigger]"));
const regions = (c: Element) =>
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

	afterEach(() => cleanup());

	it("renders headings, buttons and labelled regions over one decorative canvas", () => {
		const { container } = render(Harness, { props: { value: "item-1" } });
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

	it("honours headingLevel", () => {
		const { container } = render(Harness, { props: { headingLevel: 2 } });
		expect(container.querySelector("[role=heading]")!.getAttribute("aria-level")).toBe("2");
	});

	it("single: opening one closes the other; not collapsible keeps it open and says so", async () => {
		const onValueChange = vi.fn();
		const { container } = render(Harness, { props: { onValueChange } });
		const t = triggers(container);
		await fireEvent.click(t[0]!);
		expect(onValueChange).toHaveBeenLastCalledWith("item-0");
		await fireEvent.click(t[2]!);
		expect(onValueChange).toHaveBeenLastCalledWith("item-2");
		expect(t[0]!.getAttribute("aria-expanded")).toBe("false");
		expect(t[2]!.getAttribute("aria-disabled")).toBe("true");
		await fireEvent.click(t[2]!);
		expect(onValueChange).toHaveBeenCalledTimes(2);
		expect(t[2]!.getAttribute("aria-expanded")).toBe("true");
	});

	it("single collapsible closes the open item", async () => {
		const onValueChange = vi.fn();
		const { container } = render(Harness, {
			props: { value: "item-0", collapsible: true, onValueChange },
		});
		await fireEvent.click(triggers(container)[0]!);
		expect(onValueChange).toHaveBeenLastCalledWith("");
	});

	it("multiple: items open independently and value is a list", async () => {
		const onValueChange = vi.fn();
		const { container } = render(Harness, {
			props: { type: "multiple", value: ["item-0"], onValueChange },
		});
		await fireEvent.click(triggers(container)[2]!);
		expect(onValueChange).toHaveBeenLastCalledWith(["item-0", "item-2"]);
		await fireEvent.click(triggers(container)[0]!);
		expect(onValueChange).toHaveBeenLastCalledWith(["item-2"]);
	});

	it("emits update:value so v-model follows the open item", async () => {
		const { container } = render(Harness, { props: { value: "item-0" } });
		await fireEvent.click(triggers(container)[1]!);
		expect(triggers(container).map((b) => b.getAttribute("aria-expanded"))).toEqual([
			"false",
			"true",
			"false",
		]);
	});

	it("a consumer click handler can keep the item as it is with preventDefault", async () => {
		const onClick = vi.fn((e: MouseEvent) => e.preventDefault());
		const { container } = render(
			defineComponent({
				setup: () => () =>
					h(SmokedAccordion, null, {
						default: () =>
							h(
								SmokedAccordionItem,
								{ value: "a" },
								{
									default: () => [
										h(SmokedAccordionTrigger, { onClick }, () => "A"),
										h(SmokedAccordionContent, null, () => "Body"),
									],
								}
							),
					}),
			})
		);
		await fireEvent.click(triggers(container)[0]!);
		expect(onClick).toHaveBeenCalled();
		expect(triggers(container)[0]!.getAttribute("aria-expanded")).toBe("false");
	});

	it("arrows, Home and End move focus between enabled triggers", async () => {
		const { container } = render(Harness, { props: { count: 4, disabledIndex: 2 } });
		const t = triggers(container);
		expect(t[2]!.disabled).toBe(true);
		t[1]!.focus();
		await fireEvent.keyDown(t[1]!, { key: "ArrowDown" });
		expect(document.activeElement).toBe(t[3]);
		await fireEvent.keyDown(t[3]!, { key: "ArrowDown" });
		expect(document.activeElement).toBe(t[0]);
		await fireEvent.keyDown(t[0]!, { key: "ArrowUp" });
		expect(document.activeElement).toBe(t[3]);
		await fireEvent.keyDown(t[3]!, { key: "Home" });
		expect(document.activeElement).toBe(t[0]);
		await fireEvent.keyDown(t[0]!, { key: "End" });
		expect(document.activeElement).toBe(t[3]);
	});

	it("find in page opens a closed item", async () => {
		const onValueChange = vi.fn();
		const { container } = render(Harness, { props: { onValueChange } });
		await fireEvent(regions(container)[1]!, new Event("beforematch"));
		expect(onValueChange).toHaveBeenLastCalledWith("item-1");
	});

	it("gives each item a body shape on one view with a hard union, listening on its trigger", async () => {
		const { container } = render(Harness);
		await nextTick();
		expect(attach).toHaveBeenCalledTimes(1);
		expect(attach.mock.calls[0]![0]).toMatchObject({ union: 0 });
		expect(view.addShape).toHaveBeenCalledTimes(3);
		const t = triggers(container);
		expect(view.addShape.mock.calls.map((c) => c[0])).toEqual(t);
		expect(view.addShape.mock.calls[0]![1]).toMatchObject({ kind: "body", swell: false });
	});

	it("draws items past the eighth with a CSS tile of their own", async () => {
		const { container } = render(Harness, { props: { count: 10 } });
		await nextTick();
		expect(view.addShape).toHaveBeenCalledTimes(8);
		const items = container.querySelectorAll("[data-smoked-accordion-item]");
		expect(items[7]!.hasAttribute("data-glass-overflow")).toBe(false);
		expect(items[8]!.hasAttribute("data-glass-overflow")).toBe(true);
		expect(items[9]!.hasAttribute("data-glass-overflow")).toBe(true);
	});

	it("keeps the CSS fallback when the engine is absent", async () => {
		attach.mockImplementation(() => null);
		const { container } = render(Harness);
		await nextTick();
		expect(view.addShape).not.toHaveBeenCalled();
		expect(container.querySelector("[data-smoked-accordion]")!.hasAttribute("data-glass")).toBe(
			false
		);
	});

	it("passes reduced motion to the view and detaches on unmount", async () => {
		setReducedMotion(true);
		const { unmount } = render(Harness);
		await nextTick();
		expect(attach.mock.calls[0]![0]).toMatchObject({ reducedMotion: true });
		unmount();
		expect(view.detach).toHaveBeenCalled();
	});

	it("updates the glow of every shape when the prop changes", async () => {
		const Glow = defineComponent({
			props: { glow: { type: String, default: "violet" } },
			setup: (p) => () =>
				h(
					SmokedAccordion,
					{ glow: p.glow },
					{
						default: () =>
							h(
								SmokedAccordionItem,
								{ value: "a" },
								{
									default: () => [
										h(SmokedAccordionTrigger, null, () => "A"),
										h(SmokedAccordionContent, null, () => "Body"),
									],
								}
							),
					}
				),
		});
		const { rerender } = render(Glow);
		await nextTick();
		await rerender({ glow: "cyan" });
		await nextTick();
		expect(shapes[0]!.update).toHaveBeenCalledWith(expect.objectContaining({ glow: "cyan" }));
	});
});

describe("SmokedAccordion (SSR)", () => {
	it("renders headings, buttons, regions and one decorative canvas without the engine", async () => {
		const html = await renderToString(createSSRApp(Harness, { value: "item-0" }));
		expect(html).toContain("data-glass-host");
		expect(html.match(/<canvas/g)).toHaveLength(1);
		expect(html).toContain('aria-hidden="true"');
		expect(html.match(/role="heading"/g)).toHaveLength(3);
		expect(html.match(/role="region"/g)).toHaveLength(1);
		expect(html).toContain('aria-expanded="true"');
		expect(html).toMatch(
			/class="fancy-smoked-accordion-content[^"]*"[^>]*hidden|hidden[^>]*class="fancy-smoked-accordion-content/
		);
		expect(html).not.toContain('data-glass="on"');
	});

	it("is byte-identical across renders", async () => {
		expect(await renderToString(createSSRApp(Harness))).toBe(
			await renderToString(createSSRApp(Harness))
		);
	});

	it("forwards tone to the engine and keeps a fixed tone on the root", async () => {
		const { container, rerender } = render(Harness);
		await nextTick();
		expect((attach.mock.calls[0]![0] as { tone: string }).tone).toBe("auto");
		const root = container.querySelector("[data-glass-host]")!;
		expect(root.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ tone: "day" });
		await nextTick();
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(root.getAttribute("data-glass-tone")).toBe("day");
	});
});
