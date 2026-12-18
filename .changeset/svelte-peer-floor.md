---
"fancy-ui-svelte": patch
---

The supported Svelte range is now `^5.39.0` (Svelte 5.39.0 or any later 5.x). The previous `^5.20.0` was not true: on a fresh install, Svelte versions below 5.39.0 could not run the package as shipped. Below 5.25.6, server rendering threw on components such as Accordion, Collapsible and the Smoked dialogs and popovers. Below 5.39.0, a closed SmokedAccordion panel was rendered as plain `hidden`, so find-in-page could not open it before hydration. If your project is on an older Svelte 5, upgrade Svelte to 5.39.0 or later.

Presence, SlideToConfirm, ComposerCommandMenu, SmokedGroup and SmokedSweep also build again on Svelte 5.35.0 to 5.56.3. Fresh installs of those versions emitted invalid JavaScript for them, which failed the build of any app that imported the package.

The type declarations of Confetti and ConfettiButton no longer import from `canvas-confetti`, which ships no types: their `options` and `globalOptions` props now use the package's own types with the same fields, so a project that type-checks dependencies no longer fails on them without installing `@types/canvas-confetti`.
