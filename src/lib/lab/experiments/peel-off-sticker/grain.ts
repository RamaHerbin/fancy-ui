/**
 * Paper grain: a tiling SVG feTurbulence, warm-tinted, alpha pulled from the
 * noise so only the fibres and pits darken the paper under multiply.
 */
const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='g' x='0' y='0' width='1' height='1'><feTurbulence type='fractalNoise' baseFrequency='0.82 0.68' numOctaves='3' seed='4' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.42 0 0 0 0 0.33 0 0 0 0 0.22 1.6 0 0 0 -0.62'/></filter><rect width='180' height='180' filter='url(%23g)'/></svg>`;

export const PAPER_GRAIN = `url("data:image/svg+xml,${svg.replace(/"/g, "'").replace(/</g, "%3C").replace(/>/g, "%3E")}")`;
