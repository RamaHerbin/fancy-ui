import { expect, test } from "@playwright/test";
import {
	collectErrors,
	expectBorderBeamRunning,
	expectGpuCanvas,
	expectKeyboardDialog,
	expectPrimaryBackground,
	waitForHydration,
} from "../../smoke-helpers";
import {
	expectButtonOnclick,
	expectDarkAncestorTheme,
	expectDialogOnOpenChange,
	expectInstallSnippets,
} from "../../svelte-helpers";

// fancy-ui-svelte installed from the packed tarball, in a SvelteKit 3 app shaped like the current
// `npx sv create` output (`#lib`, src/routes/layout.css), server-rendered then hydrated, built outside the repo.
test("loads clean, hydrates, styles resolve, effects run, dialog is keyboard-operable", async ({
	page,
}) => {
	const errors = collectErrors(page);

	await page.goto("/");
	// Server-rendered: wait until the framework has hydrated before clicking.
	await waitForHydration(page);

	// Interactive: the consumer's own handler runs through the library button.
	await expect(page.getByTestId("clicks")).toHaveText("clicks: 0");
	await page.getByTestId("rainbow").click();
	await expect(page.getByTestId("clicks")).toHaveText("clicks: 1");

	// bg-primary is generated in the consumer's CSS from the packed output.
	await expectPrimaryBackground(page, '[data-testid="button"]');

	// The light effect's markup and stylesheet both arrived, and it animates.
	await expectBorderBeamRunning(page);

	// The GPU effect bound a WebGL/WebGPU context.
	await expectGpuCanvas(page, "fluid");

	await expectKeyboardDialog(page, "Open dialog");

	expect(errors).toEqual([]);
});

test("a .dark class on <html> flips the Button background", async ({ page }) => {
	const errors = collectErrors(page);
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/");
	await waitForHydration(page);
	await expectDarkAncestorTheme(page, {
		toggle: '[data-testid="html-theme-toggle"]',
		root: "html",
		button: '[data-testid="button"]',
	});
	expect(errors).toEqual([]);
});

// Known failure, kept visible: Vite 8 minifies CSS with lightningcss, which
// rewrites the tokens' `light-dark()` into variables resolved where the token
// is declared (`:root`), so a `.dark` class below <html> no longer flips them
// in a production build (the `sveltekit` app, on Vite 7, passes the same test).
// Playwright reports this test as failing once the tokens follow again.
test.fail("a .dark ancestor below <html> flips the Button background", async ({ page }) => {
	const errors = collectErrors(page);
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/");
	await waitForHydration(page);
	await expectDarkAncestorTheme(page, {
		toggle: '[data-testid="theme-toggle"]',
		root: '[data-testid="theme-root"]',
		button: '[data-testid="button"]',
	});
	expect(errors).toEqual([]);
});

test("Button onclick and Dialog onOpenChange reach the consumer's handlers", async ({ page }) => {
	const errors = collectErrors(page);
	await page.goto("/");
	await waitForHydration(page);
	await expectButtonOnclick(page, '[data-testid="button"]', '[data-testid="button-clicks"]');
	await expectDialogOnOpenChange(
		page,
		'[data-testid="open-dialog"]',
		'[data-testid="dialog-events"]'
	);
	expect(errors).toEqual([]);
});

test("the install page's snippets compile, render and animate", async ({ page }) => {
	const errors = collectErrors(page);
	await page.goto("/");
	await waitForHydration(page);
	await expectInstallSnippets(page);
	expect(errors).toEqual([]);
});
