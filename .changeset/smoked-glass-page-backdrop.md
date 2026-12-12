---
"fancy-ui-svelte": minor
"fancy-ui-react": minor
"fancy-ui-vue": minor
---

SmokedGlass can now read the page behind it: set `backdrop="page"` and the glass blurs and smokes what is painted underneath, without an image or canvas of your own. The new `refresh` prop picks how it follows the page (`settle`, `live` or `manual`), and `refreshBackdrop()` re-reads it on demand.
