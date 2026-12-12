// Mirrors src/lib/components/docs/examples/smoked-menu/BasicUsage.svelte (no page backdrop, so the capture is deterministic).
import {
	SmokedMenu,
	SmokedMenuTrigger,
	SmokedMenuContent,
	SmokedMenuItem,
	SmokedMenuLabel,
	SmokedMenuSeparator,
	SmokedMenuSub,
	SmokedMenuSubTrigger,
	SmokedMenuSubContent,
} from "fancy-ui-react";

export default function Scenario() {
	return (
		<div className="flex min-h-[26rem] w-full justify-center p-10">
			<SmokedMenu backdrop="none">
				<SmokedMenuTrigger>File</SmokedMenuTrigger>
				<SmokedMenuContent>
					<SmokedMenuItem shortcut="⌘N">New board</SmokedMenuItem>
					<SmokedMenuSub>
						<SmokedMenuSubTrigger>Open recent</SmokedMenuSubTrigger>
						<SmokedMenuSubContent>
							<SmokedMenuItem>Night glass</SmokedMenuItem>
						</SmokedMenuSubContent>
					</SmokedMenuSub>
					<SmokedMenuSeparator />
					<SmokedMenuLabel>Board</SmokedMenuLabel>
					<SmokedMenuItem disabled>Export (soon)</SmokedMenuItem>
					<SmokedMenuItem variant="destructive">Delete board</SmokedMenuItem>
				</SmokedMenuContent>
			</SmokedMenu>
		</div>
	);
}
