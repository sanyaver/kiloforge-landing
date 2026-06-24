# DEMO — Landing Page Builder Agent (Kiloforge onsite)

**LIVE URL:** https://kiloforge-landing.vercel.app
**Repo:** https://github.com/sanyaver/kiloforge-landing
_Milestone: **M2 reached** — full happy path works end-to-end with real data._

## STACK (and why)
- **Next 16.2.9 (app router) + React 19 + TS + Tailwind v4** on **Vercel** — fastest path to a polished demoable web app; orchestrator is itself a Vercel deployment.
- **Supabase** (`pages` table) — gallery + analytics join; seeded so it's never empty.
- **@anthropic-ai/sdk** (Claude) — turns any idea into a rich `LandingPageSpec` (forced tool-use, validated).
- **Vercel REST API** (`POST /v13/deployments`, inline source, remote build) — autonomous per-idea deploy returning a real public `*.vercel.app` URL.
- **PostHog** — public key inlined into each generated page, keyed by `page_id`; HogQL powers inline per-page analytics.

## FEATURES BUILT (working end-to-end today)
- **Autonomous generate → deploy** (`/api/generate`): idea → Claude spec → Next files → real Vercel deployment → public URL → Supabase row. **No human in the loop.** Verified live (e.g. "Streakly", "Leaflore").
- **Public generated pages** — deploy flow disables Vercel auth protection so pages are viewable and emit analytics.
- **Control center home** — idea input (vague or detailed) with a live run trace; gallery of past pages with status + live URL + inline analytics (loads / CTA / CTR). Loading/empty/error states present.
- **Persistence + gallery feed** (`/api/pages`), **status polling** (`/api/status`), **analytics reads** (`/api/analytics`, HogQL).
- **Seeded gallery** (3 realistic demo rows) so the demo is never empty.

## DEMO WALKTHROUGH (numbered click-path)
1. Open the live URL → "the control center: one box, any idea, plus every page we've made."
2. Type a vague idea ("a minimalist habit tracker") → Generate → narrate run trace → "the agent wrote the page, deployed it, handed back a live URL — no human touched it."
3. Open the returned URL → "a real, on-topic Next.js page on its own public Vercel deployment."
4. Click its CTA + reload a couple times → back on the gallery, the card's loads/CTA/CTR tick up.
5. Point at the seeded gallery → "every past idea, its live URL, and engagement at a glance."

## INTENTIONALLY CUT (prioritization story)
- **Auth / accounts**, **page editing**, **multiple template kits**, **AI image gen** — scope cost without serving a grading criterion.
- **Raw LLM code-gen + build-retry loops** — chose rich-spec→template for reliable live builds (a flaky build would sink the demo). Verified the failure modes (`.tsx` type-check, SSO protection) and hardened against them.

## KNOWN GAPS / BUGS
- Generated-page **visual design is currently the minimal template** — Thread A is elevating it to premium (biggest remaining quality lever, C2).
- Home UI is functional but plain — Thread D is polishing it.
- Generated-page builds take ~30–60s (remote Vercel build) — the run trace covers the wait.

## OPS NOTES
- Verified gotchas (in AGENTS.md): generated pages must be **`.js` not `.tsx`**; pin **next 16.2.9 / react 19.2.4**; **disable `ssoProtection`** after deploy; HogQL queries hit the **app** host not the ingest host.
- Default git branch is `master`; threads branch from `master`.
