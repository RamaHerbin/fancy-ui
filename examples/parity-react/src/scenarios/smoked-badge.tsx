// Mirrors src/lib/components/docs/examples/smoked-badge/BasicUsage.svelte (flow off keeps the capture deterministic: a still band).
import { SmokedBadge } from "fancy-ui-react";

export default function Scenario() {
	return (
		<div className="flex w-full items-center justify-center gap-4 p-10">
			<SmokedBadge flow={false}>New</SmokedBadge>
			<SmokedBadge flow={false} glow="cyan">
				Beta
			</SmokedBadge>
			<SmokedBadge flow={false} glow="green">
				Live
			</SmokedBadge>
		</div>
	);
}
