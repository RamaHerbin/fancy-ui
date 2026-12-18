---
"fancy-ui-svelte": patch
"fancy-ui-react": patch
"fancy-ui-vue": patch
---

Overlays that trap focus (dialogs, popovers, sheets, drawers, menus) now keep a Tab inside the panel when the browser's own Tab order skips the panel's controls. With Safari's default keyboard setting, buttons are not Tab stops, so Tab from a field could leave an open dialog for the page behind it; focus now moves to the next control in the panel instead.
