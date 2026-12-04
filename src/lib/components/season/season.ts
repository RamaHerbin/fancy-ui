/**
 * Which seasonal dressing the docs site wears on a given day. Pure: no DOM,
 * no storage, so the calendar rule is tested on its own.
 */

export type Season = "winter";

/** Winter runs from 1 December to 6 January, both included, in local time. */
export function activeSeason(date: Date): Season | null {
	const month = date.getMonth(); // 0 = January, 11 = December
	const day = date.getDate();
	if (month === 11) return "winter";
	if (month === 0 && day <= 6) return "winter";
	return null;
}

/**
 * The `?season=` test hook. `winter` forces the season on whatever the date,
 * `off` forces it off; anything else (or no parameter) leaves the date in
 * charge. Returns `undefined` when the URL says nothing.
 */
export function seasonFromSearch(search: string): Season | null | undefined {
	const value = new URLSearchParams(search).get("season");
	if (value === "winter") return "winter";
	if (value === "off") return null;
	return undefined;
}

/**
 * Where the snow falls. Only the introduction page of the docs: on component
 * pages it would sit behind the live previews and compete with them. The light
 * strand under the header is not concerned and stays site-wide.
 */
export function snowOnPath(pathname: string): boolean {
	return pathname.replace(/\/+$/, "") === "/docs/getting-started/introduction";
}
