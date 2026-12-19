/** 5-stop ramps: [ticket body, cold, cool, warm, white-hot], linear 0..1 RGB. */
export type Rgb = readonly [number, number, number];
export type Ramp = readonly [Rgb, Rgb, Rgb, Rgb, Rgb];

const hex = (h: string): Rgb => {
	const n = parseInt(h.slice(1), 16);
	return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export const RAMPS: Record<string, Ramp> = {
	thermal: [hex("#15161b"), hex("#0d1fb8"), hex("#1d86ff"), hex("#ffcf2e"), hex("#fffbef")],
	ironbow: [hex("#141217"), hex("#3a0d74"), hex("#c0247e"), hex("#ff8a1c"), hex("#fff4c4")],
	arctic: [hex("#11161b"), hex("#06345a"), hex("#0f9fae"), hex("#9cecff"), hex("#ffffff")],
};

/** CSS gradient of the same ramp, for the stub legend. */
export function rampCss(r: Ramp, dir: string): string {
	const c = (v: Rgb) => `rgb(${v.map((x) => Math.round(x * 255)).join(" ")})`;
	return `linear-gradient(${dir}, ${c(r[0])} 0%, ${c(r[1])} 18%, ${c(r[2])} 45%, ${c(r[3])} 74%, ${c(r[4])} 100%)`;
}
