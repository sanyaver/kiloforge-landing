<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

This repo uses **Next 16.2.9** (app router). Route handlers are standard Web `Request`/`Response`: `export async function GET/POST`.

---

# Kiloforge Landing-Page Builder Agent — Build Guide (read before any code)

Autonomous agent: idea → high-quality Next.js landing page → **real `*.vercel.app` URL**, fully autonomous (no human in the loop), with **analytics** (page loads + CTA clicks). Home page = control center: idea input + gallery of past pages with inline analytics.

## Stack (versions are real — do not change)
- **Next 16.2.9** (app router), **React 19.2.4**, **TypeScript 5**, **Tailwind v4** (`@tailwindcss/postcss`, `app/globals.css`).
- **Supabase** (`@supabase/supabase-js`) — `pages` table; gallery + analytics join.
- **@anthropic-ai/sdk** — generation in `lib/generate.ts`. Validate output, ONE repair retry, `page_id` generated in code (not by the model).
- **Vercel REST API** `POST /v13/deployments` (inline source, remote build) — autonomous deploy. Poll `readyState`.
- **PostHog** — one project, public key INLINED into each generated page, pages keyed by `page_id`.

## Hard rules
- **Shared types live in `types/index.ts`. Import from there. NEVER edit it.** (orchestrator owns it)
- **Branch per thread** (table below), off `master`. Commit at every checkpoint; push to your branch.
- Blocked on another agent? **Stub with a TODO behind the real signature, move on.**
- **ENV**: keys are in `.env.local`. If a key you need is MISSING/empty, **STOP and tell the orchestrator** — do NOT stub around a missing credential.
- **DB writes** go through `lib/supabase/server.ts` (service role). **Never** localStorage/in-memory as a DB. Prove a write landed.
- **NEVER touch `CLAUDE.md`, `AGENTS.md`, `DEMO.md`, or `types/index.ts`** — orchestrator owns these. Report what you built in your commit summary.

## File / branch ownership
| Thread | Branch | OWNS | DO NOT TOUCH |
|---|---|---|---|
| Orchestrator | `master` | `types/index.ts`, `lib/supabase/**`, `supabase/**`, `*.md`, M1 slice, integration, deploy | — |
| A — Template | `thread/template` | `lib/template/**` | everything else |
| B — Generation | `thread/generate` | `lib/generate.ts` | everything else |
| C — Deploy+Analytics | `thread/deploy` | `lib/vercel.ts`, `lib/posthog.ts` | everything else |
| D — Home UI | `thread/ui` | `app/page.tsx`, `components/**`, `app/api/{generate,status,pages,analytics}/route.ts` | `lib/**`, `types/index.ts` (import only) |

A, B, C are independent (pure lib fns vs the frozen types). D builds against stubs and integrates last.

## The integration seam — `/api/generate`
idea → `generateSpec(idea)` [B] → `renderSpecToFiles(spec, opts)` [A] → `deployToVercel(files, meta)` [C] → insert/update `pages` row. Client polls `/api/status` for `readyState`. Each thread swaps a stub for a real impl behind the fixed signature in `types/index.ts`.

## Generated-page build reliability (Thread A) — VERIFIED against the live Vercel REST API
- **Use plain `.js` / JSX, NOT `.tsx`.** `.tsx` triggers "checking validity of types" in the remote `next build`, which FAILS without a `typescript`/`@types`/`tsconfig` toolchain. (Confirmed: a `.tsx` deploy errored at the type-check step; the identical project as `.js` went READY.)
- **Pin deps to `next@16.2.9` / `react@19.2.4` / `react-dom@19.2.4`** (known-good, no CVE). `next@15.1.6` throws a CVE warning.
- `next.config.js` sets `eslint: { ignoreDuringBuilds: true }` (no eslint config shipped).
- **Tailwind via CDN** in `app/layout.js` — no postcss/tailwind config, so builds can't fail on config.
- PostHog key + `page_id` are **inlined into the generated files** (from `RenderOpts`), not env vars. Autocapture `$pageview`; CTA element has `data-cta` and fires `posthog.capture('cta_clicked', { page_id })`.
- The current `lib/template/renderSpecToFiles.ts` stub already emits this exact working format — keep the contract, make it beautiful.

## Deploy reliability (Thread C) — VERIFIED LIVE
- Flow is **create → disable protection → poll**: `POST /v13/deployments` (inline files, `projectSettings.framework:"nextjs"`, `target:"production"`) → **`PATCH /v9/projects/{projectId}` with `{"ssoProtection": null}`** → poll `/v13/deployments/{id}` until `READY`/`ERROR`.
- **Why the PATCH matters:** new projects inherit Vercel Authentication and return **302 → vercel.com/sso** — pages would be private and emit no analytics. `lib/vercel.ts` already does this PATCH; keep it.
- ~30s end-to-end for a minimal page (BUILDING → READY). Proven: a generated page is live and public at HTTP 200.

## UI RULES (orchestrator app — apply everywhere)
- Light base: `bg-white` / `bg-gray-50`. Never dark unless asked.
- `text-gray-900` primary, `text-gray-600` secondary, `text-gray-400` placeholder. **No text the same color as its background — check before commit.** Tailwind defaults only.
- Cards: `bg-white border border-gray-200 rounded-xl shadow-sm p-6`
- Primary btn: `bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700`
- Secondary btn: `border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50`
- Inputs: `border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500`
- Every page: **loading, empty, AND error** states. Never a blank screen.

## Grading criteria (what each thread serves)
- **C1** idea → deployed URL · **C2** landing-page quality · **C3** meta-framework (Next) · **C4** analytics · **C5** fully autonomous.
- Thread A → C2,C3 · Thread B → C2,C1 · Thread C → C1,C5,C4 · Thread D → C1,C4.

## Env vars (in `.env.local`, mirror to Vercel)
`ANTHROPIC_API_KEY` · `VERCEL_TOKEN` (+`VERCEL_TEAM_ID` if team) · `NEXT_PUBLIC_SUPABASE_URL` · `NEXT_PUBLIC_SUPABASE_ANON_KEY` · `SUPABASE_SERVICE_ROLE_KEY` · `NEXT_PUBLIC_POSTHOG_KEY` · `NEXT_PUBLIC_POSTHOG_HOST` · `POSTHOG_PROJECT_ID` · `POSTHOG_PERSONAL_API_KEY`
