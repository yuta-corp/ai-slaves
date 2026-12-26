<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AI Slaves

Internal AI platform for Yuta Corporation: one workspace that centralizes all company AI usage and orchestrates a hierarchy of agents (human → manager → project manager / full-stack / backend devs…) acting through internal connectors (mail, calendar, GitHub, social posts, Jira). Jira tickets are the source of truth for project work.

## Stack

- Next.js 16 App Router + React 19, strict TypeScript, Tailwind CSS v4 (theme in `app/globals.css`)
- Prisma 7 ORM with the `@prisma/adapter-pg` driver adapter; schema in `prisma/schema.prisma`, generated client in `lib/generated/prisma`
- NVIDIA NIM is the only AI model provider — never wire up another
- pnpm only, never npm/yarn
- shadcn/ui, style `base-nova` on @base-ui/react, lucide icons (see `components.json`); alias `@/*` → repo root

## Commands

```bash
pnpm dev         # dev server
pnpm format      # prettier, ts/tsx only
pnpm lint        # eslint (flat config)
pnpm typecheck   # tsc --noEmit
pnpm build       # next build, also type-checks
```

Run before every commit/PR: `pnpm format && pnpm lint && pnpm typecheck && pnpm build`.

## Database

- Copy `.env.example` to `.env` first; `DATABASE_URL` points at the local `slaves` Postgres database.
- `pnpm db:migrate` (prisma migrate dev), `pnpm db:generate`, `pnpm db:deploy` (prisma migrate deploy), `pnpm db:studio`. Client is generated on install into `lib/generated/prisma` (gitignored).
- Hosted database (Neon) runs the same migrations: the Vercel build runs `prisma migrate deploy` before `next build` (`vercel-build` script).

## Authentication

- Better Auth owns the sessions: the users live in our own `User` table (`prisma/schema.prisma`), there is no external service to synchronize with.
- `lib/auth.ts` configures it (Prisma adapter, email and password without verification, dynamic base URL for the previews); the routes are mounted on `/api/auth/[...all]`; the browser client is `lib/auth-client.ts`.
- `proxy.ts` (Next.js 16) protects every page but the landing page and the authentication pages: it checks the session cookie and redirects to `/sign-in`. The API validates the session itself and answers 401.
- The sign-up is open to everybody, but the access is reserved: `User.role` is `PENDING`, `EMPLOYEE` or `ADMIN` (`lib/roles.ts`). The chat API answers 403 to a `PENDING` user; `/admin/users` (an `ADMIN` only page) grants the roles.
- `ADMIN_EMAILS` (comma separated) makes those emails administrators when they sign up. Without it, the first account opens the platform as administrator.
- `BETTER_AUTH_SECRET` signs the session cookies: it must exist in the environment of every deployment (`.env` locally, Vercel in production and preview).

## Chat API

- `POST /api/chat` stores the exchange in Postgres and calls NVIDIA NIM with the conversation history.
- `stream: true` makes the route answer as newline-delimited JSON (`delta`, `reset` when a round turns into a tool call, `done` with the persisted payload, `error`): the browser draws the answer while the model writes it. Without the flag the route answers the whole exchange at once.
- The signed-in user scopes every read and write (`Conversation.userId`): a user only sees their own conversations.
- `X-Chat-Share` carries the share tokens of the conversations shared with the browser: it grants access to those conversations only. A share link is `/chat?share=<token>`. The token stays with the owner: the API never hands it to a recipient, and the owner revokes it with `PATCH {share: false}`.
- `action`: `send` (new question), `regenerate` (replace the answer that follows `targetMessageId`, the question is not duplicated), `replace` (drop `targetMessageId` and everything after it, then append the new question).
- `PATCH /api/chat` updates a conversation (title, pinned, archived) and creates its share token; `DELETE /api/chat?id=` deletes it; `GET /api/chat` lists the conversations of the user with their last messages. `GET /api/chat?share=<token>` also answers with the id of the conversation the link points to (`opened`). Only the owner updates or deletes a conversation: a share token grants reading and chatting.
- The user message and its answer are written in one transaction after the model call succeeds: a failed call leaves no orphan row.

## AI provider

- NVIDIA NIM is the only provider: `lib/nim.ts` wraps `POST {NVIDIA_NIM_BASE_URL}/chat/completions` (default base `https://integrate.api.nvidia.com/v1`).
- `NVIDIA_NIM_API_KEY` (nvapi-…) lives in `.env`; model ids are `publisher/model` and each agent stores its own in `Agent.model`.
- Chat models offered in the UI are listed in `lib/nim-models.ts` (verified against the catalogue); the picker sends the chosen id to `POST /api/chat`, which persists the exchange in Postgres.

## Generative UI (OpenUI)

- The answers are OpenUI programs: the model writes a program, the browser draws it with the chat component library (`openuiChatLibrary` in `lib/openui.tsx`: one `Card` per answer, with the follow-ups, the sections and the lists of a conversation).
- `lib/openui-prompt.ts` builds the system prompt from `lib/openui.spec.json` (the description of the library given to the model) and `openuiChatPromptOptions`; a preamble carries the identity of the platform and the honesty rule. The spec is committed: the server must not import the React components. Regenerate it with `pnpm dlx @openuidev/cli@0.6.3 generate lib/openui.tsx --spec --out lib/openui.spec.json` (the version is pinned: the spec must stay reproducible).
- `components/chat-03/openui-message.tsx` renders the answer with `Renderer` and `isStreaming`; an answer that is not a program stays plain text, a program the library cannot draw falls back to the readable strings it carries (never its code).
- `lib/openui-action.ts` turns a click in a generated answer into a question (the values of a filled form travel with it); the links it opens go through `safeOpenUrl` of the library.
- The OpenUI Gateway is not used: NVIDIA NIM stays the only model provider.
- The OpenUI styles are imported in `app/globals.css` and follow the theme of the application (`data-openui-theme`). The answers use their own monochrome `--openui-*` palette (white cards, black actions, one blue for the links), independent of the olive/sky chrome of the application.
- `@openuidev/lang-core` sends pseudonymous installation telemetry: `OPENUI_TELEMETRY_DISABLED=1` (or `DO_NOT_TRACK=1`) turns it off.

## Web search (Tavily)

- The search is opt-in: the "Search" toggle of the composer sends `search: true` to `POST /api/chat`, and nothing happens when it is off.
- `lib/tavily.ts` calls `POST https://api.tavily.com/search` with `TAVILY_API_KEY` (the key stays on the server) and gives the sources to the model, which cites them.
- A failed search never breaks the answer: the model answers without the sources.

## Testing

- `pnpm test` — Vitest: unit (`tests/unit`) + integration (`tests/integration`, hits the local `slaves` database; skipped without `DATABASE_URL`)
- No end-to-end suite: the UI is covered by unit and integration tests only.
- Run one file: `pnpm exec vitest run <file>`

## Deployment

- Vercel project `ai-slaves` (scope `tiavina-andriamamivonys-projects`). The GitHub connection is not set up: deployments are triggered from the CLI.
- Branch mapping: `prod` → Production (`ai-slaves.vercel.app`), `preprod` → Preview (beta), `dev` → Preview (dev).
- `vercel deploy --prod` deploys the current branch as production, `vercel deploy` as preview. Environment variables: `vercel env add <NAME> production|preview`.
- The environment holds `DATABASE_URL`, `NVIDIA_NIM_API_KEY`, `NVIDIA_NIM_BASE_URL`, `BETTER_AUTH_SECRET`, `TAVILY_API_KEY`, `FISH_AUDIO_API_KEY`, `FISH_AUDIO_VOICE_ID`, `GROQ_API_KEY` and, when the first administrator is not the first account, `ADMIN_EMAILS`.
- The build applies the pending migrations first (`vercel-build`), so a schema change only needs its migration file to reach the database.

## UI components

- Never hand-write UI components. The user supplies them (shadcn/ui, shadcn space).
- Add shadcn primitives with `npx shadcn@latest add <name>` — installs into `components/ui`.

## Design

- The palette follows the 60/30/10 rule, in `app/globals.css`: the canvas (60 %) carries the background, the cards and the sidebar, the sky (30 %) the muted and secondary surfaces, the olive (10 %) the primary button, the active states and the focus ring.
- The colours come from the landing page: `components/landing/floo-landing.tsx` (the Floo.design landing). Its palette is the source of the theme: `#fdfdfd` (canvas), `#a7cbe0` (sky), `#8fa17f` and `#627e4a` (olive), `#d97757` (clay), `#91ace9` and `#e7f0fc` (blue), `#141414` (ink).
- The landing page keeps the style it was given: the colours, the typefaces and the layout of `components/landing/floo-landing.tsx` do not change with the theme of the application.
- The light theme is the default (`components/theme-provider.tsx`); the dark one stays available with the `d` hotkey.
- The dashboard (`app/dashboard/page.tsx`) uses the shadcn-space shell: `components/shadcn-space/blocks/dashboard-shell-01/`. The shell is installed with `pnpm dlx shadcn@latest add @shadcn-space/dashboard-shell-01`; the blocks of the registry are adapted to the platform (the navigation of the app, the mark of AI Slaves, the real data).

## Git workflow (English only)

- All issues, branches, commits, and PRs in English. Conventional commits (`feat:`, `fix:`, …).
- One issue per task → branch from `dev` with prefixes: `feat/`, `fix/`, `chore/`, `doc/`, `hotfix/`.
- PRs target `dev` (user testing). Promotion order: `dev` → `preprod` (beta testers) → `prod`. Never skip a stage or push directly to `preprod`/`prod`.

## Code review

Delegate to the `code-reviewer` subagent (`.opencode/agent/code-reviewer.md`) on every change before merging a PR. It verifies the code matches the plan, is clean/readable/maintainable, and strips AI slop.
