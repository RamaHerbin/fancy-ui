// Mirrors src/lib/components/docs/examples/smoked-group/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import { SmokedGroup, SmokedGroupItem } from "fancy-ui-react";

export default function Scenario() {
	return (
		<div className="flex w-full items-center justify-center p-10">
			<SmokedGroup label="Playback" backdrop="none">
				<SmokedGroupItem>Previous</SmokedGroupItem>
				<SmokedGroupItem>Play</SmokedGroupItem>
				<SmokedGroupItem>Next</SmokedGroupItem>
			</SmokedGroup>
		</div>
	);
}
