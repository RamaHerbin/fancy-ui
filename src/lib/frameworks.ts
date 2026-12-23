/** The three frameworks FancyUI ships for, shared by the docs, the switch and the Lab. */
export const FRAMEWORKS = ["svelte", "react", "vue"] as const;
export type Framework = (typeof FRAMEWORKS)[number];

export const FRAMEWORK_LABELS: Record<Framework, string> = {
	svelte: "Svelte",
	react: "React",
	vue: "Vue",
};
