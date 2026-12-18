---
"fancy-ui-svelte": patch
---

Transitions with a zero duration (reduced motion) no longer hand the Svelte runtime a `css` function, so newer Svelte releases do not create a zero-length `Element.animate` call to hold the outro state, and the submenu of a closing DropdownMenu or ContextMenu leaves on the exit curve again.
