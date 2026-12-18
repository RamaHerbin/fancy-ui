// Mirrors src/lib/components/docs/examples/smoked-search/BasicUsage.svelte: the field and its panel read the page behind them.
import { useState } from "react";
import { SmokedSearch } from "fancy-ui-react";

const cities = [
	{ value: "lisbon", label: "Lisbon", description: "Portugal" },
	{ value: "marseille", label: "Marseille", description: "France" },
	{ value: "montreal", label: "Montréal", description: "Canada" },
	{ value: "melbourne", label: "Melbourne", description: "Australia" },
	{ value: "mexico", label: "Mexico City", description: "Mexico" },
	{ value: "milan", label: "Milan", description: "Italy" },
	{ value: "oslo", label: "Oslo", description: "Norway" },
	{ value: "osaka", label: "Osaka", description: "Japan" },
	{ value: "seoul", label: "Seoul", description: "South Korea" },
	{ value: "santiago", label: "Santiago", description: "Chile" },
];

export default function Scenario() {
	const [query, setQuery] = useState("");
	const [value, setValue] = useState<string | undefined>();
	return (
		<div className="relative isolate flex min-h-[26rem] w-full justify-center overflow-hidden rounded-3xl bg-[#ecebe6] px-6 pt-12 pb-6 sm:px-10 dark:bg-[#0b0b10]">
			<div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 select-none">
				<div className="absolute top-[6%] right-[10%] size-56 rounded-full bg-[#f5b544] opacity-70 blur-3xl" />
				<div className="absolute bottom-[6%] left-[4%] size-64 rounded-full bg-[#8b5cf6] opacity-70 blur-3xl" />
				<p className="absolute right-[6%] bottom-4 text-[5rem] leading-none font-semibold tracking-tighter text-[#1b1a17]/80 sm:text-[7rem] dark:text-[#f2f1ec]/70">
					go
				</p>
			</div>

			<div className="flex w-full max-w-sm flex-col gap-3">
				<SmokedSearch
					items={cities}
					query={query}
					onQueryChange={setQuery}
					value={value}
					onValueChange={setValue}
					label="Find a city"
					placeholder="Find a city: try “m” or “os”"
					backdrop="page"
				/>
				<p className="text-xs text-[#1b1a17]/70 dark:text-[#f2f1ec]/60">
					Picked: {value ?? "nothing yet"}
				</p>
			</div>
		</div>
	);
}
