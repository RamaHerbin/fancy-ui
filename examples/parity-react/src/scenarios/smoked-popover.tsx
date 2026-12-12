// Mirrors src/lib/components/docs/examples/smoked-popover/BasicUsage.svelte (no page backdrop, so the capture is deterministic).
import { SmokedPopover, SmokedPopoverTrigger, SmokedPopoverContent } from "fancy-ui-react";

export default function Scenario() {
	return (
		<div className="flex min-h-[24rem] w-full justify-center p-10">
			<SmokedPopover backdrop="none">
				<SmokedPopoverTrigger>Share</SmokedPopoverTrigger>
				<SmokedPopoverContent className="w-72">
					<p className="font-medium">Share this board</p>
					<p className="mt-1">Anyone with the link can view it. Editing stays with you.</p>
				</SmokedPopoverContent>
			</SmokedPopover>
		</div>
	);
}
