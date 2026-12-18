import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { cn } from "../../utils.js";
import "./text-generate-effect.css";

export interface TextGenerateEffectProps {
	words: string;
	filter?: boolean;
	duration?: number;
	delay?: number;
	stagger?: number;
	className?: string;
}

export function TextGenerateEffect({
	words,
	filter = true,
	duration = 0.7,
	delay = 0,
	stagger = 200,
	className,
}: TextGenerateEffectProps) {
	const wordsArray = words.split(" ");
	const wordCount = wordsArray.length;

	// How many words are revealed, tagged with the text it counts for. A new
	// `words` value reads as zero until its own reveal advances, so replaced
	// text starts hidden and fades in with the same stagger.
	const [reveal, setReveal] = useState({ words: "", count: 0 });
	const revealed = reveal.words === words ? reveal.count : 0;

	// The reveal reads these when it starts, not when it was scheduled, so a
	// prop changed before the run applies to it without restarting it.
	const delayRef = useLiveRef(delay);
	const staggerRef = useLiveRef(stagger);

	// One reveal per `words` value.
	useEffect(() => {
		const timers: ReturnType<typeof setTimeout>[] = [];

		const timeout = setTimeout(() => {
			const step = staggerRef.current;
			for (let index = 0; index < wordCount; index++) {
				timers.push(
					setTimeout(() => {
						setReveal({ words, count: index + 1 });
					}, index * step)
				);
			}
		}, delayRef.current);

		return () => {
			clearTimeout(timeout);
			timers.forEach(clearTimeout);
		};
	}, [words, wordCount, delayRef, staggerRef]);

	return (
		<div className={cn("text-generate-effect leading-snug tracking-wide", className)}>
			<div>
				{wordsArray.map((word, idx) => (
					<span
						key={word + idx}
						className="tge-word inline-block"
						style={
							{
								"--tge-duration": `${duration}s`,
								"--tge-blur": filter ? "blur(10px)" : "none",
								...(idx < revealed ? { opacity: 1, filter: filter ? "blur(0px)" : "none" } : null),
							} as CSSProperties
						}
					>
						{word}
						{"\u00A0"}
					</span>
				))}
			</div>
		</div>
	);
}
