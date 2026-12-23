// Mirrors src/lib/components/docs/examples/molten-switch/BasicUsage.svelte.
import { useState } from "react";
import { MoltenSwitch } from "fancy-ui-react";

export default function Scenario() {
	const [checked, setChecked] = useState(false);
	return (
		<div className="flex w-full items-center justify-center p-16">
			<MoltenSwitch checked={checked} onCheckedChange={setChecked} label="Notifications" />
		</div>
	);
}
