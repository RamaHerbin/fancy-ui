// Mirrors src/lib/components/docs/examples/smoked-select/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import { useState } from "react";
import { SmokedSelect } from "fancy-ui-react";

const roasts = [
	{ value: "light", label: "Light roast" },
	{ value: "medium", label: "Medium roast" },
	{ value: "dark", label: "Dark roast" },
	{ value: "espresso", label: "Espresso" },
	{ value: "decaf", label: "Decaf", disabled: true },
];

export default function Scenario() {
	const [value, setValue] = useState("");
	return (
		<div className="flex min-h-[24rem] w-full justify-center px-6 pt-12 pb-6">
			<div className="flex w-full max-w-[16rem] flex-col gap-3">
				<SmokedSelect
					options={roasts}
					value={value}
					onValueChange={setValue}
					label="Roast"
					placeholder="Pick a roast"
					backdrop="none"
				/>
				<p className="text-xs opacity-70">Value: {value || "nothing yet"}</p>
			</div>
		</div>
	);
}
