// Mirrors src/lib/components/docs/examples/slide-to-confirm/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import { useRef, useState } from "react";
import { SlideToConfirm, type SlideToConfirmHandle } from "fancy-ui-react";

export default function Scenario() {
	const slider = useRef<SlideToConfirmHandle>(null);
	const [done, setDone] = useState(false);
	return (
		<div className="flex w-full flex-col items-center justify-center gap-4 p-10">
			<SlideToConfirm
				ref={slider}
				label="Slide to pay €24"
				armedLabel="Press again to pay"
				confirmLabel="Paid"
				glow="green"
				backdrop="none"
				onConfirm={() => setDone(true)}
			/>
			<button
				type="button"
				className="text-muted-foreground hover:text-foreground text-xs underline underline-offset-4 disabled:opacity-40"
				disabled={!done}
				onClick={() => {
					slider.current?.reset();
					setDone(false);
				}}
			>
				Reset
			</button>
		</div>
	);
}
