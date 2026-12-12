---
"fancy-ui-svelte": minor
"fancy-ui-react": minor
"fancy-ui-vue": minor
---

Add SmokedTabs and SlideToConfirm, two controls on the shared glass engine. SmokedTabs is a tab selector whose smoked-glass lens slides to the active tab with a small overshoot, and the arrow keys move focus and selection. SlideToConfirm is a drag-to-confirm control with a glass thumb that reveals the confirmed text, springs back when released early, and can also be confirmed from the keyboard by pressing Enter twice. Both fall back to plain CSS without WebGL and show a still surface under reduced motion.

Their `backdrop` takes the same values as SmokedGlass, `"page"` included: over the live page they repaint once it settles.
