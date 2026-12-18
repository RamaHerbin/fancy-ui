// Mirrors src/lib/components/docs/examples/smoked-button/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import { SmokedButton } from "fancy-ui-react";

export default function Scenario() {
	return (
		<div className="flex w-full items-center justify-center p-10">
			<SmokedButton backdrop="none">Continue</SmokedButton>
		</div>
	);
}
