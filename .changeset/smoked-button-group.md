---
"fancy-ui-svelte": minor
"fancy-ui-react": minor
"fancy-ui-vue": minor
---

Add SmokedButton, SmokedGroup and SmokedGroupItem, a smoked-glass button and a joined group of them. The button swells and leans toward the pointer and lights up where you press, with a loading state and an anchor form through `href`. The group draws one glass pill for all its items, passes the light from one item to the next on press, and can act as a toolbar with arrow-key navigation. Both share the one WebGL2 glass engine, reduced motion shows a still surface, and they fall back to plain CSS when WebGL is unavailable.

Their `backdrop` takes the same values as SmokedGlass, `"page"` included: over the live page they repaint once it settles.
