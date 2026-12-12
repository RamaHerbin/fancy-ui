// Mirrors src/lib/components/docs/examples/smoked-search/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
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
		<div className="flex min-h-[26rem] w-full justify-center px-6 pt-12 pb-6">
			<div className="flex w-full max-w-sm flex-col gap-3">
				<SmokedSearch
					items={cities}
					query={query}
					onQueryChange={setQuery}
					value={value}
					onValueChange={setValue}
					label="Find a city"
					placeholder="Find a city: try “m” or “os”"
					backdrop="none"
				/>
				<p className="text-xs opacity-70">Picked: {value ?? "nothing yet"}</p>
			</div>
		</div>
	);
}
