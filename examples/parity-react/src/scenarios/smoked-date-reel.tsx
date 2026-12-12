// Mirrors src/lib/components/docs/examples/smoked-date-reel/BasicUsage.svelte (a fixed date keeps the capture deterministic).
import { useState } from "react";
import { SmokedDateReel } from "fancy-ui-react";

export default function Scenario() {
	const [value, setValue] = useState<Date | string | null>("2026-12-24");
	return (
		<div className="flex w-full flex-col items-center justify-center gap-4 p-10">
			<SmokedDateReel value={value} onValueChange={setValue} aria-label="Delivery date" />
			<p className="text-muted-foreground text-xs" aria-live="polite">
				{value instanceof Date ? value.toDateString() : value}
			</p>
		</div>
	);
}
