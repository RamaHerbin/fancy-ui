// Mirrors src/lib/components/docs/examples/smoked-toast/BasicUsage.svelte (backdrop "none"; no toast is fired, so the capture is deterministic).
import { SmokedButton, SmokedToaster, smokedToast } from "fancy-ui-react";

export default function Scenario() {
	return (
		<>
			<div className="flex w-full flex-wrap items-center justify-center gap-3 px-4 py-12">
				<SmokedButton
					backdrop="none"
					onClick={() => smokedToast("Draft saved", { description: "Your changes are safe." })}
				>
					Save draft
				</SmokedButton>
				<SmokedButton backdrop="none" onClick={() => smokedToast.success("Published")}>
					Publish
				</SmokedButton>
			</div>
			<SmokedToaster backdrop="none" />
		</>
	);
}
