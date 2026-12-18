// Mirrors src/lib/components/docs/examples/smoked-slider/BasicUsage.svelte (no page backdrop, so the capture is deterministic).
import { useState } from "react";
import { SmokedSlider } from "fancy-ui-react";

export default function Scenario() {
	const [value, setValue] = useState(40);
	return (
		<div className="flex w-full items-center justify-center p-10">
			<SmokedSlider value={value} onValueChange={setValue} label="Volume" className="max-w-sm" />
		</div>
	);
}
