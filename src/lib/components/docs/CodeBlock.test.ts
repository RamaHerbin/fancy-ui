import { render, cleanup } from "@testing-library/svelte";
import { afterEach, describe, it, expect } from "vitest";
import CodeBlock from "./CodeBlock.svelte";

describe("CodeBlock", () => {
	afterEach(cleanup);

	it("keeps the copy button reachable without a mouse (touch and keyboard)", () => {
		const { container } = render(CodeBlock, { code: "const a = 1;", lang: "ts" });
		const button = container.querySelector("button.docs-copy");
		expect(button).not.toBeNull();
		const classes = (button as HTMLElement).className;
		expect(classes).toContain("[@media(hover:none)]:opacity-100");
		expect(classes).toContain("focus-visible:opacity-100");
		expect(classes).toContain("focus-visible:ring-2");
	});
});
