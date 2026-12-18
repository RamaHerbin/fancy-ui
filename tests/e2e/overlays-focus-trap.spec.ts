import { expect, test, type Locator, type Page } from "@playwright/test";

// Modal focus traps, run in every engine of the Playwright config. WebKit on
// macOS follows the platform default where buttons and links are not Tab
// stops, so a plain Tab from a field can skip every remaining control of a
// panel: the trap has to keep focus inside anyway. Each overlay is opened from
// its docs demo, Tab wraps twice, Shift+Tab walks back as far, and focus is
// checked after every single press.

const OVERLAYS = [
	{ slug: "dialog", trigger: "Invite member", role: "dialog", name: "Invite a member" },
	{
		slug: "alert-dialog",
		trigger: "Delete project",
		role: "alertdialog",
		name: "Delete this project?",
	},
	{ slug: "sheet", trigger: "Open settings", role: "dialog", name: "Settings" },
	{ slug: "drawer", trigger: "Open filters", role: "dialog", name: "Filters" },
] as const;

/** The live Preview pane at the top of a component page (its BasicUsage demo). */
function stage(page: Page): Locator {
	return page.locator("section:has(h2#preview) [data-thumb-stage]");
}

/** A short description of the focused element, for failure messages. */
async function describeActive(page: Page): Promise<string> {
	return page.evaluate(() => {
		const el = document.activeElement;
		if (!el || el === document.body) return "<body>";
		const label = el.getAttribute("aria-label") ?? el.textContent?.trim().slice(0, 30) ?? "";
		return `<${el.tagName.toLowerCase()}> ${label}`;
	});
}

/**
 * Focus must be inside the panel once the press has settled. The trap may
 * correct a move the browser made on its own, one task after the keydown, so
 * the check polls briefly instead of reading the very same tick.
 */
async function expectFocusInside(page: Page, panel: Locator, step: string) {
	await expect
		.poll(() => panel.evaluate((node) => node.contains(document.activeElement)), {
			message: `focus left the panel after ${step} (now on ${await describeActive(page)})`,
			timeout: 1000,
		})
		.toBe(true);
}

/** Number of controls the panel exposes to the keyboard. */
async function countControls(panel: Locator): Promise<number> {
	return panel.evaluate(
		(node) =>
			node.querySelectorAll(
				'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
			).length
	);
}

test.describe("Modal focus traps keep Tab inside the open panel", () => {
	for (const overlay of OVERLAYS) {
		test(`${overlay.slug}: Tab wraps twice, Shift+Tab walks back, Escape returns focus`, async ({
			page,
		}) => {
			await page.goto(`/docs/components/${overlay.slug}`);
			// Demos are client components: wait for hydration before driving them.
			await page.waitForLoadState("networkidle");

			const trigger = stage(page).getByRole("button", { name: overlay.trigger });
			await trigger.focus();
			await page.keyboard.press("Enter");
			const panel = page.getByRole(overlay.role, { name: overlay.name });
			await expect(panel).toBeVisible();
			await expectFocusInside(page, panel, "opening");

			const controls = await countControls(panel);
			expect(controls, "the panel has controls to cycle through").toBeGreaterThan(0);
			// Enough presses to go round the panel twice, plus one.
			const presses = controls * 2 + 1;
			const visited = new Set<string>();

			for (let i = 1; i <= presses; i += 1) {
				await page.keyboard.press("Tab");
				await expectFocusInside(page, panel, `Tab #${i}`);
				visited.add(await describeActive(page));
			}
			for (let i = 1; i <= presses; i += 1) {
				await page.keyboard.press("Shift+Tab");
				await expectFocusInside(page, panel, `Shift+Tab #${i}`);
				visited.add(await describeActive(page));
			}
			// The trap moves focus around, it does not pin it to one control.
			if (controls > 1) expect(visited.size).toBeGreaterThan(1);

			await page.keyboard.press("Escape");
			await expect(panel).toBeHidden();
			await expect(trigger).toBeFocused();
		});
	}
});
