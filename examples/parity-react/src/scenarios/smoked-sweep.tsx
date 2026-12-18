// Mirrors src/lib/components/docs/examples/smoked-sweep/BasicUsage.svelte (the sweep draws only while it runs, so the capture is the page at rest).
import { useState } from "react";
import { smokedSweep } from "fancy-ui-react";

const pages = [
	{ title: "Chapter one", body: "Turn the page: the glass covers the screen while it changes." },
	{ title: "Chapter two", body: "The page changed under the glass, then the glass moved on." },
];

export default function Scenario() {
	const [current, setCurrent] = useState(0);
	const [busy, setBusy] = useState(false);

	async function next() {
		setBusy(true);
		try {
			await smokedSweep({ onCovered: () => setCurrent((c) => (c + 1) % pages.length) });
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="flex h-80 w-full flex-col items-center justify-center gap-4 rounded-2xl border border-white/10 bg-[#121018] p-6 text-center text-[#f2f1ec]">
			<h3 className="text-3xl font-semibold tracking-tight">{pages[current]!.title}</h3>
			<p className="max-w-sm text-sm text-[#f2f1ec]/60">{pages[current]!.body}</p>
			<button
				type="button"
				className="rounded-full bg-[#f2f1ec] px-4 py-2 text-sm font-medium text-[#121018] disabled:opacity-60"
				onClick={next}
				disabled={busy}
			>
				Next page
			</button>
		</div>
	);
}
