// Mirrors src/lib/components/docs/examples/smoked-dialog/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import { useState } from "react";
import {
	SmokedDialog,
	SmokedDialogClose,
	SmokedDialogContent,
	SmokedDialogDescription,
	SmokedDialogTitle,
	SmokedDialogTrigger,
} from "fancy-ui-react";

export default function Scenario() {
	const [open, setOpen] = useState(false);
	return (
		<div className="flex min-h-[20rem] w-full items-center justify-center p-8">
			<SmokedDialog open={open} onOpenChange={setOpen}>
				<SmokedDialogTrigger>Share the board</SmokedDialogTrigger>
				<SmokedDialogContent backdrop="none">
					<SmokedDialogTitle>Share “Night shift”</SmokedDialogTitle>
					<SmokedDialogDescription>
						Anyone with the link can view the board. Editors can move cards and leave notes.
					</SmokedDialogDescription>
					<div className="mt-3 flex justify-end gap-2">
						<SmokedDialogClose size="sm">Not now</SmokedDialogClose>
						<SmokedDialogClose size="sm" glow="cyan">
							Copy link
						</SmokedDialogClose>
					</div>
				</SmokedDialogContent>
			</SmokedDialog>
		</div>
	);
}
