// Mirrors src/lib/components/docs/examples/molten-slider/BasicUsage.svelte.
import { useState } from "react";
import { MoltenSlider } from "fancy-ui-react";

export default function Scenario() {
	const [value, setValue] = useState(40);
	return (
		<div className="flex w-full flex-col items-center justify-center gap-3 p-16">
			<MoltenSlider
				value={value}
				onValueChange={setValue}
				aria-label="Volume"
				className="w-full max-w-sm"
			/>
			<p className="text-muted-foreground text-xs">Volume: {value}</p>
		</div>
	);
}
