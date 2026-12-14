// Mirrors src/lib/components/docs/examples/smoked-menu/BasicUsage.svelte: the menu reads the page behind it.
import { useState } from "react";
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
	const [last, setLast] = useState("nothing yet");
	return (
		<div className="relative isolate flex min-h-[26rem] w-full justify-center overflow-hidden rounded-3xl bg-[#ecebe6] px-6 pt-12 pb-6 sm:px-10 dark:bg-[#0b0b10]">
			<div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 select-none">
				<div className="absolute top-[10%] right-[14%] size-56 rounded-full bg-[#e040fb] opacity-50 blur-3xl" />
				<div className="absolute bottom-[6%] left-[6%] size-64 rounded-full bg-[#3b6bff] opacity-60 blur-3xl" />
				<p className="absolute right-[6%] bottom-4 text-[5rem] leading-none font-semibold tracking-tighter text-[#1b1a17]/80 sm:text-[7rem] dark:text-[#f2f1ec]/70">
					file
				</p>
			</div>

			<p className="absolute bottom-5 left-6 text-xs text-[#1b1a17]/70 sm:left-10 dark:text-[#f2f1ec]/60">
				Last chosen: {last}
			</p>
			<div>
				<SmokedMenu backdrop="page">
					<SmokedMenuTrigger>File</SmokedMenuTrigger>
					<SmokedMenuContent>
						<SmokedMenuItem shortcut="⌘N" onSelect={() => setLast("New board")}>
							New board
						</SmokedMenuItem>
						<SmokedMenuItem shortcut="⌘O" onSelect={() => setLast("Open")}>
							Open…
						</SmokedMenuItem>
						<SmokedMenuSub>
							<SmokedMenuSubTrigger>Open recent</SmokedMenuSubTrigger>
							<SmokedMenuSubContent>
								<SmokedMenuItem onSelect={() => setLast("Night glass")}>Night glass</SmokedMenuItem>
								<SmokedMenuItem onSelect={() => setLast("Harbour lights")}>
									Harbour lights
								</SmokedMenuItem>
								<SmokedMenuItem onSelect={() => setLast("Paper moons")}>Paper moons</SmokedMenuItem>
							</SmokedMenuSubContent>
						</SmokedMenuSub>
						<SmokedMenuSeparator />
						<SmokedMenuLabel>Board</SmokedMenuLabel>
						<SmokedMenuItem shortcut="⇧⌘D" onSelect={() => setLast("Duplicate")}>
							Duplicate
						</SmokedMenuItem>
						<SmokedMenuItem disabled>Export (soon)</SmokedMenuItem>
						<SmokedMenuItem variant="destructive" shortcut="⌫" onSelect={() => setLast("Delete")}>
							Delete board
						</SmokedMenuItem>
					</SmokedMenuContent>
				</SmokedMenu>
			</div>
		</div>
	);
}
