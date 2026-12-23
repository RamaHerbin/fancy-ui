---
name: verify
description: Prove that a fancy-ui change works, end to end, before opening or updating a pull request. Use after editing a component, a port, the docs site, the build or the dependencies, and whenever someone asks "does it work?".
---

# Verify a fancy-ui change

A type-check is not proof. Run what the change can break, look at it in a browser, and
report the commands with their real results. Never skip, loosen or delete a test to get
to green.

## Setup

- Node: `^22.22.3`, `^24.15.0` or `>=26`. Nuxt needs it. On an older one,
  `pnpm install` ends with "Cannot find native binding" in `examples/nuxt-app`: update
  Node, do not touch the lockfile.
- `pnpm install --frozen-lockfile`, with pnpm 11.
- Browser tests need the Chromium of the project's Playwright version:
  `pnpm exec playwright install chromium`.
- Work on a branch cut from `develop`; pull requests target `develop`.

## 1. Always (under a minute)

```bash
pnpm check:registry && pnpm check:cores && pnpm check:props && pnpm check:i18n \
  && pnpm check:motion-tokens && pnpm check:readme-count
```

## 2. What the change touches

| Change                                 | Run                                                                                                                                                                                                                                           |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A component                            | `pnpm check`, then `pnpm exec vitest run src/lib/fancy-ui/<slug>` and the same folder in both ports: `pnpm --filter fancy-ui-react exec vitest run src/components/<slug>`, `pnpm --filter fancy-ui-vue exec vitest run src/components/<slug>` |
| `react/` or `vue/`                     | `pnpm --filter fancy-ui-<react or vue> run check`, `run test`, `run build`                                                                                                                                                                    |
| Docs site, routes, layout              | `pnpm check`, `pnpm build`, then the matching specs of `tests/e2e/`                                                                                                                                                                           |
| Exports, `package.json`, build scripts | `pnpm package`, `pnpm check:tailwind`, `pnpm build && pnpm check:registry-items`                                                                                                                                                              |
| Dependencies                           | all three packages in full: `pnpm test`, plus `check`, `test` and `build` of both ports, `pnpm package`, `pnpm audit` before and after                                                                                                        |

The full suites are independent of each other, so run them side by side.

## 3. In a browser

```bash
pnpm test:preview-health -g <slug>                                    # a component: every preview of its page, built site
pnpm exec playwright test tests/e2e/<name>.spec.ts --project=chromium # a page or a behaviour
```

`test:preview-health` builds the site first. Keep the file before `--project`: the option
takes every word after it.

Then open `/docs/components/<slug>` with `pnpm dev` and use the component: pointer,
keyboard, dark and light, reduced motion, a 390 px wide window. [docs/DESIGN.md](../../../docs/DESIGN.md)
says what it should feel like.

## 4. Report

List each command with its result, what you looked at in the browser, and what you did
not run. CI runs everything on the pull request: watch it to the end.
