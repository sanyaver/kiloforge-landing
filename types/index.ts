// ─────────────────────────────────────────────────────────────────────────────
// FROZEN CONTRACTS — owned by orchestrator. Agents IMPORT from here, never edit.
// Every cross-thread boundary (spec shape, deploy result, DB row, analytics) lives here.
// ─────────────────────────────────────────────────────────────────────────────

export type LayoutVariant = 'centered' | 'split' | 'feature-grid';

export type SectionKind = 'hero' | 'features' | 'testimonials' | 'faq' | 'cta-band';

export interface LandingPageSpec {
  /** unique slug + short id, e.g. "ai-dog-walker-app-x7f2" — used as PostHog page_id */
  page_id: string;
  /** the original idea text the user typed */
  idea: string;
  brand: { name: string; tagline: string };
  layout: LayoutVariant;
  theme: {
    /** hex colors, e.g. "#4f46e5" */
    primary: string;
    secondary: string;
    bg: string;
    /** css font stack or google-font family name */
    font: string;
  };
  hero: {
    headline: string;
    sub: string;
    cta_label: string;
    cta_href: string;
  };
  /** ordered list of which sections to render */
  sections: SectionKind[];
  features: Array<{ title: string; description: string; icon: string }>;
  testimonials: Array<{ quote: string; author: string; role: string }>;
  faq: Array<{ q: string; a: string }>;
  footer: { note: string };
}

/** One file in a Vercel REST deployment payload (inline source). */
export interface VercelFile {
  /** path relative to project root, e.g. "app/page.tsx" */
  file: string;
  /** UTF-8 file contents */
  data: string;
}

/** Options passed to the template renderer — PostHog + page id are inlined into output. */
export interface RenderOpts {
  pageId: string;
  posthogKey: string;
  posthogHost: string;
}

/** Result of a Vercel REST deploy / status poll. */
export interface DeployResult {
  deploymentId: string;
  /** full https URL, e.g. "https://my-page-x7f2.vercel.app" */
  url: string;
  /** Vercel readyState: QUEUED | BUILDING | READY | ERROR | CANCELED */
  readyState: string;
}

/** A row in the Supabase `pages` table. */
export interface PageRow {
  id: string;
  idea: string;
  page_id: string;
  spec: LandingPageSpec | null;
  url: string | null;
  deployment_id: string | null;
  status: 'generating' | 'ready' | 'error';
  created_at: string;
}

/** Aggregated analytics for one generated page (from PostHog). */
export interface PageAnalytics {
  page_id: string;
  loads: number;
  cta: number;
  /** click-through rate 0..1 (cta / loads), 0 when no loads */
  ctr: number;
}

// ─── Function contracts (signatures implemented per thread) ───────────────────
// Thread B  lib/generate.ts   : generateSpec(idea: string): Promise<LandingPageSpec>
// Thread A  lib/template/...   : renderSpecToFiles(spec: LandingPageSpec, opts: RenderOpts): VercelFile[]
// Thread C  lib/vercel.ts      : deployToVercel(files: VercelFile[], meta: Record<string,string>): Promise<DeployResult>
//                                getDeploymentStatus(deploymentId: string): Promise<DeployResult>
//                                listPages(): Promise<...>            (optional; gallery uses Supabase)
// Thread C  lib/posthog.ts     : getPageAnalytics(page_id: string): Promise<PageAnalytics>
