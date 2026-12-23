# Threat model

What we protect, from whom, and where the lines are. To report a vulnerability, use the
private channel in [SECURITY.md](../SECURITY.md): never a public issue or pull request.

## What matters most

1. **The published packages.** `fancy-ui-svelte`, `fancy-ui-react` and `fancy-ui-vue` run in
   other people's apps. A malicious release is the worst case.
2. **The source registries** (`/r/…`), whose code people copy into their projects.
3. **The builder's GitHub access** on the docs site.

The rest of the site is public content with no accounts and no user data.

## Boundaries

| Boundary               | Rule                                                                                                                                                      |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pull request to CI     | Jobs run contributed code with a read-only token. Actions are pinned to a commit.                                                                         |
| `main` to npm          | Only `release.yml` publishes, through npm trusted publishing: no npm token is stored. The packed files are checked against an allow-list.                 |
| Consumer to component  | Props are the consumer's data. A component never turns a plain string prop into HTML, makes a network request nobody asked for, or reads the environment. |
| Visitor to `/builder`  | GitHub sign-in and a list of allowed users. Without that configuration, production refuses access. Cookies are signed, `httpOnly` and `secure`.           |
| Visitor to `/api/chat` | Off unless enabled. Same-origin only, with a rate limit.                                                                                                  |

## When you change something

- A new dependency is new code in other people's apps: say why it is needed.
- Development dependencies matter too, since they run in the release job. Fix them, but do
  not call them a risk for consumers.
- A new route that writes or calls a paid service needs sign-in or a limit, and a test that
  shows the refusal.
- Never commit a secret. `.env.example` holds names only.

## Not a concern

- Reading the source, the registries or the docs: all of it is public.
- What an app does with its own data before passing it to a component.
