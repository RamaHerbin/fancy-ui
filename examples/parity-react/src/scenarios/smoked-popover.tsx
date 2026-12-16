// Mirrors src/lib/components/docs/examples/smoked-popover/BasicUsage.svelte: the panel reads the page behind it.
import { useState } from "react";
import { SmokedPopover, SmokedPopoverTrigger, SmokedPopoverContent } from "fancy-ui-react";

export default function Scenario() {
	const [open, setOpen] = useState(false);
	const [copied, setCopied] = useState(false);
	return (
		<div className="relative isolate flex min-h-[24rem] w-full justify-center overflow-hidden rounded-3xl bg-[#ecebe6] px-6 pt-14 pb-6 sm:px-10 dark:bg-[#0b0b10]">
			<div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 select-none">
				<div className="absolute top-[8%] left-[12%] size-56 rounded-full bg-[#22d3ee] opacity-60 blur-3xl" />
				<div className="absolute right-[6%] bottom-[4%] size-64 rounded-full bg-[#8b5cf6] opacity-70 blur-3xl" />
				<p className="absolute bottom-4 left-[6%] text-[5rem] leading-none font-semibold tracking-tighter text-[#1b1a17]/80 sm:text-[7rem] dark:text-[#f2f1ec]/70">
					share
				</p>
			</div>

			<SmokedPopover
				open={open}
				onOpenChange={(next) => {
					setOpen(next);
					setCopied(false);
				}}
				backdrop="page"
			>
				<SmokedPopoverTrigger>Share</SmokedPopoverTrigger>
				<SmokedPopoverContent className="w-72">
					<p className="font-medium text-[#f2f1ec]">Share this board</p>
					<p className="mt-1 text-[#f2f1ec]/70">
						Anyone with the link can view it. Editing stays with you.
					</p>
					<div className="mt-4 flex items-center gap-2">
						<input
							readOnly
							value="fancy.ui/b/night-glass"
							aria-label="Board link"
							className="h-9 min-w-0 flex-1 rounded-full border border-[#f2f1ec]/15 bg-black/25 px-3 text-xs text-[#f2f1ec]/85 outline-none focus-visible:border-[#f2f1ec]/60"
						/>
						<button
							type="button"
							className="h-9 rounded-full bg-[#f2f1ec] px-4 text-xs font-medium text-[#101014] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2f1ec]"
							onClick={() => setCopied(true)}
						>
							{copied ? "Copied" : "Copy"}
						</button>
					</div>
				</SmokedPopoverContent>
			</SmokedPopover>
		</div>
	);
}
