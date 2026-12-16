// Mirrors src/lib/components/docs/examples/smoked-checkbox/BasicUsage.svelte (no page backdrop, so the capture is deterministic).
import { useState } from "react";
import { SmokedCheckbox } from "fancy-ui-react";

export default function Scenario() {
	const [checked, setChecked] = useState(true);
	return (
		<div className="flex w-full items-center justify-center p-10">
			<SmokedCheckbox checked={checked} onCheckedChange={setChecked}>
				Remember this device
			</SmokedCheckbox>
		</div>
	);
}
