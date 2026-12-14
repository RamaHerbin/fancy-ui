// Mirrors src/lib/components/docs/examples/smoked-glass/BasicUsage.svelte: the glass reads the page behind it.
import { SmokedGlass } from "fancy-ui-react";

export default function Scenario() {
	return (
		<div className="relative isolate flex w-full items-center justify-center overflow-hidden rounded-3xl bg-[#ecebe6] px-6 py-16 sm:px-10 dark:bg-[#0b0b10]">
			<div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 select-none">
				<div className="absolute top-[8%] left-[6%] size-56 rounded-full bg-[#8b5cf6] opacity-80 blur-3xl" />
				<div className="absolute right-[4%] bottom-[2%] size-64 rounded-full bg-[#22d3ee] opacity-60 blur-3xl" />
				<div className="absolute top-[18%] left-[50%] h-24 w-72 rounded-full bg-[#f5b544] opacity-70 blur-2xl" />
				<svg
					className="absolute inset-0 size-full text-[#1b1a17]/25 dark:text-[#f2f1ec]/20"
					viewBox="0 0 600 360"
					preserveAspectRatio="xMidYMid slice"
					fill="none"
					stroke="currentColor"
				>
					{[40, 80, 120, 160, 200, 240].map((r) => (
						<circle key={r} cx="300" cy="180" r={r} strokeWidth="1.5" />
					))}
					<path d="M0 300 C 150 220, 300 360, 600 250" strokeWidth="3" />
				</svg>
				<p className="absolute top-5 left-6 font-mono text-[11px] tracking-[0.3em] text-[#1b1a17]/60 uppercase dark:text-[#f2f1ec]/50">
					Behind the glass
				</p>
				<p className="absolute bottom-6 left-[8%] text-[5.5rem] leading-none font-semibold tracking-tighter text-[#1b1a17]/80 sm:left-[22%] sm:text-[8.5rem] dark:text-[#f2f1ec]/70">
					night
				</p>
			</div>

			<SmokedGlass
				backdrop="page"
				interactive
				glow="cyan"
				className="w-full max-w-sm rounded-3xl p-6"
			>
				<p className="font-mono text-xs tracking-[0.2em] uppercase opacity-60">Night shift</p>
				<h3 className="mt-2 text-xl font-semibold tracking-tight">Smoked glass</h3>
				<p className="mt-2 text-sm leading-relaxed opacity-80">
					The glass reads the page behind it, frosts it and bends it at the rim. Press anywhere: the
					light starts where you press.
				</p>
			</SmokedGlass>
		</div>
	);
}
