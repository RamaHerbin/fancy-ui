// Mirrors src/lib/components/docs/examples/frost-glass/BasicUsage.svelte.
import { FrostGlass } from "fancy-ui-react";

export default function Scenario() {
	return (
		<div className="flex w-full items-center justify-center p-6">
			<FrostGlass className="w-full max-w-md rounded-2xl shadow-xl">
				<div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 bg-[linear-gradient(160deg,#1a2440,#6b4a7a_55%,#e8925a)] px-16 text-center text-white">
					<p className="text-xs tracking-[0.2em] text-white/70 uppercase">Cabin · 3 nights</p>
					<h3 className="text-2xl font-semibold tracking-tight">Northern lodge</h3>
					<p className="text-sm text-white/80">Breakfast by the fire, the lake right outside.</p>
				</div>
			</FrostGlass>
		</div>
	);
}
