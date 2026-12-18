// Mirrors src/lib/components/docs/examples/smoked-select/BasicUsage.svelte: the button and its list read the page behind them.
import { useState } from "react";
import { SmokedSelect } from "fancy-ui-react";

const roasts = [
	{ value: "light", label: "Light roast" },
	{ value: "medium", label: "Medium roast" },
	{ value: "dark", label: "Dark roast" },
	{ value: "espresso", label: "Espresso" },
	{ value: "decaf", label: "Decaf", disabled: true },
];

export default function Scenario() {
	const [value, setValue] = useState("");
	return (
		<div className="relative isolate flex min-h-[24rem] w-full justify-center overflow-hidden rounded-3xl bg-[#ecebe6] px-6 pt-12 pb-6 sm:px-10 dark:bg-[#0b0b10]">
			<div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 select-none">
				<div className="absolute top-[8%] right-[12%] size-56 rounded-full bg-[#22d3ee] opacity-60 blur-3xl" />
				<div className="absolute bottom-[4%] left-[6%] size-64 rounded-full bg-[#f5b544] opacity-70 blur-3xl" />
				<p className="absolute right-[6%] bottom-4 text-[5rem] leading-none font-semibold tracking-tighter text-[#1b1a17]/80 sm:text-[7rem] dark:text-[#f2f1ec]/70">
					brew
				</p>
			</div>

			<div className="flex w-full max-w-[16rem] flex-col gap-3">
				<SmokedSelect
					options={roasts}
					value={value}
					onValueChange={setValue}
					label="Roast"
					placeholder="Pick a roast"
					backdrop="page"
				/>
				<p className="text-xs text-[#1b1a17]/70 dark:text-[#f2f1ec]/60">
					Value: {value || "nothing yet"}
				</p>
			</div>
		</div>
	);
}
