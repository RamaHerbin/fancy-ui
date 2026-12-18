import { defineConfig, devices } from "@playwright/test";

// Specs that also run under WebKit and Firefox. WebKit on macOS follows the
// platform default where buttons and links are not Tab stops, which is where
// focus traps have broken before.
const CROSS_ENGINE_SPECS = [
	"overlays-focus-trap.spec.ts",
	"overlays-keyboard.spec.ts",
	"docs-initial-focus.spec.ts",
	"docs-narrow-viewport.spec.ts",
	"error-pages.spec.ts",
];

export default defineConfig({
	testDir: "./tests/e2e",
	// The preview-health sweep builds the site and has its own config
	// (playwright.preview-health.config.ts), the i18n screens sweep likewise
	// (playwright.i18n-screens.config.ts).
	testIgnore: /(preview-health|i18n-screens)\.spec\.ts$/,
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	workers: process.env.CI ? 1 : undefined,
	reporter: "html",
	use: {
		baseURL: "http://localhost:5174",
		trace: "on-first-retry",
	},
	projects: [
		{ name: "chromium", use: { ...devices["Desktop Chrome"] } },
		// The other engines run a small set of keyboard and focus specs that are
		// stable in all three, not the whole suite.
		{ name: "webkit", testMatch: CROSS_ENGINE_SPECS, use: { ...devices["Desktop Safari"] } },
		{ name: "firefox", testMatch: CROSS_ENGINE_SPECS, use: { ...devices["Desktop Firefox"] } },
	],
	webServer: {
		command: "pnpm dev --port 5174 --mode test",
		port: 5174,
		reuseExistingServer: !process.env.CI,
	},
});
