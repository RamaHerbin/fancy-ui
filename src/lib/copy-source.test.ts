import { describe, expect, it } from "vitest";
import {
	REGISTRY_BASE,
	copyCommandFor,
	copyInstallCommandFor,
	copyImportFor,
	copyImportForSvelteKit2,
	copyImportPath,
	copyShortCommandFor,
} from "./copy-source.js";
import { COPY_SOURCE_SECTIONS } from "./docs/copy-source-guide.js";

// The import lines the docs print after a copy-source install, pinned per
// project shape. Both were checked in a fresh project with the Svelte CLI's
// `init` + `add`, then `svelte-check` and `vite build`:
// - SvelteKit 3 (`npx sv create` today): no `$lib` (the build fails with
//   `module_removed_lib`); `#lib/*` comes from package.json `imports`, and a
//   folder import through it fails `svelte-check` ("Cannot find module"), so
//   the path names the folder's `index.js`.
// - SvelteKit 2: `$lib` alias, the folder import works.
describe("copy-source import lines", () => {
	it("Svelte, SvelteKit 3: #lib and the folder's index.js", () => {
		expect(copyImportFor("rainbow-button", ["RainbowButton"], "svelte")).toBe(
			'import { RainbowButton } from "#lib/components/ui/fancy/rainbow-button/index.js";'
		);
		expect(copyImportPath("#lib/components/ui/fancy", "sound", "svelte")).toBe(
			"#lib/components/ui/fancy/sound/index.js"
		);
	});

	it("Svelte, SvelteKit 2: $lib and the folder", () => {
		expect(copyImportForSvelteKit2("rainbow-button", ["RainbowButton"])).toBe(
			'import { RainbowButton } from "$lib/components/ui/fancy/rainbow-button";'
		);
	});

	it("React and Vue keep the folder import under @/", () => {
		expect(copyImportFor("rainbow-button", ["RainbowButton"], "react")).toBe(
			'import { RainbowButton } from "@/components/ui/fancy/components/rainbow-button";'
		);
		expect(copyImportFor("rainbow-button", ["RainbowButton"], "vue")).toBe(
			'import { RainbowButton } from "@/components/ui/fancy/components/rainbow-button";'
		);
	});

	it("the guide prints both Svelte forms, SvelteKit 3 first", () => {
		const add = COPY_SOURCE_SECTIONS.find((s) => s.id === "add")?.perFramework?.svelte ?? [];
		const code = add.flatMap((b) => (b.kind === "code" ? [b.code] : []));
		expect(code).toEqual([
			copyCommandFor("rainbow-button", "svelte"),
			copyImportFor("rainbow-button", ["RainbowButton"], "svelte"),
			copyImportForSvelteKit2("rainbow-button", ["RainbowButton"]),
		]);
	});
});

describe("React registry short form", () => {
	it("is the directory namespace plus the item name", () => {
		expect(copyShortCommandFor("rainbow-button")).toBe(
			"npx shadcn@latest add @fancy-ui/rainbow-button"
		);
		// The directory entry resolves `@fancy-ui/<name>` to this URL.
		expect(copyCommandFor("rainbow-button", "react")).toBe(
			`npx shadcn@latest add ${REGISTRY_BASE}/rainbow-button.json`
		);
	});

	it("prints the short form in React install blocks and the item URL elsewhere", () => {
		expect(copyInstallCommandFor("rainbow-button", "react")).toBe(
			copyShortCommandFor("rainbow-button")
		);
		for (const framework of ["svelte", "vue"] as const) {
			expect(copyInstallCommandFor("rainbow-button", framework)).toBe(
				copyCommandFor("rainbow-button", framework)
			);
		}
	});
});
