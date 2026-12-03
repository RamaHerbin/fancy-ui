// Mirrors src/lib/components/docs/examples/snowfall/BasicUsage.svelte.
import { Snowfall } from "fancy-ui-react";

export default function Scenario() {
	return (
		<div className="relative flex h-80 w-full items-end overflow-hidden rounded-xl bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 p-8">
			<Snowfall />
			<p className="relative text-2xl font-medium tracking-tight text-slate-100">Quiet evening</p>
		</div>
	);
}
