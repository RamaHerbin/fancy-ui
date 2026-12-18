// Mirrors src/lib/components/docs/examples/gift-reveal/BasicUsage.svelte.
import { GiftReveal } from "fancy-ui-react";

export default function Scenario() {
	return (
		<div className="flex justify-center py-6">
			<GiftReveal label="Open the gift">
				<div className="bg-card text-card-foreground w-52 rounded-xl border p-4 text-center shadow-lg">
					<p className="text-sm font-semibold">Thank you</p>
					<p className="text-muted-foreground mt-1 text-xs">For being part of this year.</p>
				</div>
			</GiftReveal>
		</div>
	);
}
