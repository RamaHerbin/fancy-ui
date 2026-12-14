// Mirrors src/lib/components/docs/examples/smoked-toast/BasicUsage.svelte (no toast is fired at rest, so the capture is deterministic; the toaster keeps its default page backdrop).
import { useRef } from "react";
import { SmokedButton, SmokedToaster, smokedToast } from "fancy-ui-react";

export default function Scenario() {
	const count = useRef(0);

	function notify() {
		count.current += 1;
		smokedToast(`Draft ${count.current} saved`, {
			description: "Your changes are safe; you can close this tab.",
		});
	}

	return (
		<>
			<div className="flex w-full flex-wrap items-center justify-center gap-3 px-4 py-12">
				<SmokedButton onClick={notify}>Save draft</SmokedButton>
				<SmokedButton
					onClick={() =>
						smokedToast.success("Published", { description: "Live at /blog/night-glass" })
					}
				>
					Publish
				</SmokedButton>
				<SmokedButton
					onClick={() =>
						smokedToast.error("Could not sync", {
							description: "Check your connection and try again.",
						})
					}
				>
					Fail
				</SmokedButton>
			</div>
			<SmokedToaster />
		</>
	);
}
