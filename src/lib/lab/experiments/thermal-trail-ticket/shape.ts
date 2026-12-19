/**
 * The die-cut outline as an SVG mask, sized in css px from the measured box:
 * concave corners, two half-round notches where the stub tears off, and a
 * row of punched perforation holes between them (even-odd holes).
 */

/** Where the tear line sits along the long axis (0..1). Shared with CSS. */
export const TEAR = 0.72;

export function ticketMask(w: number, h: number): string {
	if (w < 2 || h < 2) return "none";
	const portrait = h > w;
	const s = Math.min(w, h);
	const cr = Math.max(6, s * 0.05);
	const nr = Math.max(8, s * 0.055);
	const f = (n: number) => n.toFixed(2);
	const arc = (r: number, x: number, y: number) => `A${f(r)} ${f(r)} 0 0 0 ${f(x)} ${f(y)}`;

	let d: string;
	const holes: string[] = [];
	const hole = (x: number, y: number, r: number) =>
		`M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0Z`;
	const gap = Math.max(7, s * 0.026);
	const hr = Math.max(1.2, s * 0.0045);

	if (!portrait) {
		const x = w * TEAR;
		d =
			`M${f(cr)} 0L${f(x - nr)} 0${arc(nr, x + nr, 0)}L${f(w - cr)} 0${arc(cr, w, cr)}` +
			`L${f(w)} ${f(h - cr)}${arc(cr, w - cr, h)}L${f(x + nr)} ${f(h)}${arc(nr, x - nr, h)}` +
			`L${f(cr)} ${f(h)}${arc(cr, 0, h - cr)}L0 ${f(cr)}${arc(cr, cr, 0)}Z`;
		const span = h - 2 * (nr + gap);
		const n = Math.max(0, Math.floor(span / gap));
		const start = (h - n * gap) / 2;
		for (let i = 0; i <= n; i++) holes.push(hole(x, start + i * gap, hr));
	} else {
		const y = h * TEAR;
		d =
			`M${f(cr)} 0L${f(w - cr)} 0${arc(cr, w, cr)}L${f(w)} ${f(y - nr)}${arc(nr, w, y + nr)}` +
			`L${f(w)} ${f(h - cr)}${arc(cr, w - cr, h)}L${f(cr)} ${f(h)}${arc(cr, 0, h - cr)}` +
			`L0 ${f(y + nr)}${arc(nr, 0, y - nr)}L0 ${f(cr)}${arc(cr, cr, 0)}Z`;
		const span = w - 2 * (nr + gap);
		const n = Math.max(0, Math.floor(span / gap));
		const start = (w - n * gap) / 2;
		for (let i = 0; i <= n; i++) holes.push(hole(start + i * gap, y, hr));
	}

	const svg =
		`<svg xmlns='http://www.w3.org/2000/svg' width='${f(w)}' height='${f(h)}' viewBox='0 0 ${f(w)} ${f(h)}'>` +
		`<path fill='#000' fill-rule='evenodd' d='${d}${holes.join("")}'/></svg>`;
	return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
