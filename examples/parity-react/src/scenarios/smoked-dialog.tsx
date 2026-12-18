// Mirrors src/lib/components/docs/examples/smoked-dialog/BasicUsage.svelte.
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
		<div className="relative isolate flex min-h-[20rem] w-full items-center justify-center overflow-hidden rounded-3xl bg-[#ecebe6] p-8 dark:bg-[#0b0b10]">
			<div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 select-none">
				<div className="absolute top-[10%] left-[14%] size-56 rounded-full bg-[#8b5cf6] opacity-70 blur-3xl" />
				<div className="absolute right-[10%] bottom-[8%] size-64 rounded-full bg-[#22d3ee] opacity-60 blur-3xl" />
			</div>

			<SmokedDialog open={open} onOpenChange={setOpen}>
				<SmokedDialogTrigger>Share the board</SmokedDialogTrigger>
				<SmokedDialogContent>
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
