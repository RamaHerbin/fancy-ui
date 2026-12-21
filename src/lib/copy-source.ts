/**
 * The copy-into-your-project command, spelled once.
 *
 * The CLI name is a technical dependency of the registry channel (like a
 * package manager name), and this module is the only place that spells it.
 * It is client-safe so the docs pages can print the command; the server-side
 * registry constants re-export it.
 */

import { SITE_URL } from "$lib/site.js";

export const REGISTRY_BASE = `${SITE_URL}/r`;
export const COPY_CLI = "npx shadcn@latest add";
export const COPY_CLI_SVELTE = "npx shadcn-svelte@latest add";
export const REGISTRY_BASE_SVELTE = `${SITE_URL}/r/svelte`;

export const COPY_CLI_VUE = "npx shadcn-vue@latest add";
export const REGISTRY_BASE_VUE = `${SITE_URL}/r/vue`;

/**
 * The React registry is listed in the React CLI's public directory under this
 * namespace, so `npx shadcn@latest add @fancy-ui/<name>` resolves to
 * `${REGISTRY_BASE}/<name>.json` with no configuration (the CLI records it in
 * the project's `components.json`). The Svelte CLI has no namespaces, and the
 * Vue CLI resolves one only when `components.json` declares it.
 */
export const REGISTRY_NAMESPACE = "@fancy-ui";
export const copyShortCommandFor = (name: string) => `${COPY_CLI} ${REGISTRY_NAMESPACE}/${name}`;

export type CopyFramework = "react" | "svelte" | "vue";

export const copyCommandFor = (name: string, framework: CopyFramework = "react") =>
	framework === "svelte"
		? `${COPY_CLI_SVELTE} ${REGISTRY_BASE_SVELTE}/${name}.json`
		: framework === "vue"
			? `${COPY_CLI_VUE} ${REGISTRY_BASE_VUE}/${name}.json`
			: `${COPY_CLI} ${REGISTRY_BASE}/${name}.json`;

/**
 * The command the install blocks print (component pages, quick start). React
 * gets the short namespace form, since its registry is listed in the CLI's
 * directory; Svelte and Vue keep the item URL, the only form their CLIs
 * resolve without configuration. `copyCommandFor` stays the URL form for the
 * guide and the machine-readable surfaces.
 */
export const copyInstallCommandFor = (name: string, framework: CopyFramework = "react") =>
	framework === "react" ? copyShortCommandFor(name) : copyCommandFor(name, framework);

/**
 * Where the CLI writes a component, relative to the project's `ui` alias
 * (`@/components/ui` by default), and how to import it.
 *
 * Svelte: `init` writes the aliases the project already uses. A SvelteKit 3
 * project (what `npx sv create` makes today) has no `$lib`; its
 * `package.json` `imports` map `#lib/*` to `./src/lib/*`, and TypeScript
 * resolves such a path only when it names the file, so the import ends in
 * `/index.js` (`svelte-check` reports a folder import as a missing module).
 * A SvelteKit 2 project keeps the `$lib` alias, where the folder import works.
 */
export const COPY_IMPORT_ROOT = "@/components/ui/fancy/components";
export const COPY_IMPORT_ROOT_SVELTE = "#lib/components/ui/fancy";
/** Appended to a Svelte import path: the folder's entry file. */
export const COPY_IMPORT_ENTRY_SVELTE = "/index.js";
/** The same folder on a SvelteKit 2 project, through its `$lib` alias. */
export const COPY_IMPORT_ROOT_SVELTE_KIT2 = "$lib/components/ui/fancy";
export const COPY_IMPORT_ROOT_VUE = "@/components/ui/fancy/components";

/** The import path of a copied folder (component or shared module) under an import root. */
export const copyImportPath = (root: string, slug: string, framework: CopyFramework = "react") =>
	`${root}/${slug}${framework === "svelte" ? COPY_IMPORT_ENTRY_SVELTE : ""}`;

export const copyImportFor = (
	slug: string,
	names: readonly string[],
	framework: CopyFramework = "react"
) =>
	`import { ${names.join(", ")} } from "${copyImportPath(
		framework === "svelte"
			? COPY_IMPORT_ROOT_SVELTE
			: framework === "vue"
				? COPY_IMPORT_ROOT_VUE
				: COPY_IMPORT_ROOT,
		slug,
		framework
	)}";`;

/** The Svelte import on a SvelteKit 2 project (`$lib` alias, folder import). */
export const copyImportForSvelteKit2 = (slug: string, names: readonly string[]) =>
	`import { ${names.join(", ")} } from "${COPY_IMPORT_ROOT_SVELTE_KIT2}/${slug}";`;
