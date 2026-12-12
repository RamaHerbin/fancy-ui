// Mirrors src/lib/components/docs/examples/smoked-switch/BasicUsage.svelte (no page backdrop, so the capture is deterministic).
import { useState } from "react";
import { SmokedSwitch } from "fancy-ui-react";

export default function Scenario() {
	const [checked, setChecked] = useState(true);
	return (
		<div className="flex w-full items-center justify-center p-10">
			<SmokedSwitch checked={checked} onCheckedChange={setChecked}>
				Night mode
			</SmokedSwitch>
		</div>
	);
}
