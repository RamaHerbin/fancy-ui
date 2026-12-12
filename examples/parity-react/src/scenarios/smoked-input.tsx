// Mirrors src/lib/components/docs/examples/smoked-input/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import { useState } from "react";
import { SmokedInput } from "fancy-ui-react";

export default function Scenario() {
	const [email, setEmail] = useState("night@shift.dev");
	return (
		<div className="flex w-full items-center justify-center p-10">
			<div className="flex w-full max-w-sm flex-col gap-2">
				<label htmlFor="smoked-input-email" className="text-sm font-medium">
					Email
				</label>
				<SmokedInput
					id="smoked-input-email"
					type="email"
					autoComplete="email"
					placeholder="you@example.com"
					backdrop="none"
					value={email}
					onValueChange={setEmail}
				/>
			</div>
		</div>
	);
}
