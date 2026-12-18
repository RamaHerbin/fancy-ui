// Mirrors src/lib/components/docs/examples/string-lights/BasicUsage.svelte.
import { StringLights } from "fancy-ui-react";

export default function Scenario() {
	return (
		<div className="w-full rounded-xl bg-neutral-950 px-6 pt-4 pb-10 text-neutral-200">
			<StringLights />
			<p className="mt-8 text-center text-sm text-neutral-400">
				Warm white bulbs, a slow wave of light.
			</p>
		</div>
	);
}
