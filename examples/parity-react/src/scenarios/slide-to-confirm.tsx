// Mirrors src/lib/components/docs/examples/slide-to-confirm/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import { SlideToConfirm } from "fancy-ui-react";

export default function Scenario() {
	return (
		<div className="flex w-full flex-col items-center justify-center gap-4 p-10">
			<SlideToConfirm
				label="Slide to pay €24"
				armedLabel="Press again to pay"
				confirmLabel="Paid"
				glow="green"
				backdrop="none"
			/>
		</div>
	);
}
