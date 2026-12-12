// Mirrors src/lib/components/docs/examples/smoked-tabs/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import { useState } from "react";
import { SmokedTabs } from "fancy-ui-react";

export default function Scenario() {
	const [value, setValue] = useState("week");
	return (
		<div className="flex w-full items-center justify-center p-10">
			<SmokedTabs
				value={value}
				onValueChange={setValue}
				label="Range"
				backdrop="none"
				options={[
					{ value: "day", label: "Day" },
					{ value: "week", label: "Week" },
					{ value: "month", label: "Month" },
					{ value: "year", label: "Year" },
				]}
			/>
		</div>
	);
}
