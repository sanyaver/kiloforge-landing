import type { LandingPageSpec, RenderOpts, VercelFile } from '@/types';

// ─── Thread A owns this dir. STUB in the VERIFIED-WORKING deploy format. ──────
// Real impl: a beautiful, themeable Next app-router project supporting all
// layout variants + section kinds, Tailwind via CDN (no build config), PostHog
// inlined from opts (autocapture $pageview + a CTA firing 'cta_clicked' w/ page_id).
//
// BUILD-RELIABILITY CONTRACT (verified against the Vercel REST API — keep it):
//  • Use plain .js / JSX, NOT .tsx (remote type-check fails without a TS toolchain).
//  • Pin deps to next 16.2.9 / react 19.2.4 / react-dom 19.2.4 (known-good, no CVE).
//  • next.config.js sets eslint.ignoreDuringBuilds = true (no eslint config shipped).
//  • Inline <script> JS MUST go through dangerouslySetInnerHTML — raw `{ ... }` in JSX
//    text is parsed as a JSX expression and breaks the build.
//  • Inject dynamic TEXT as JSX expressions via JSON.stringify(...) — safe for any
//    characters (quotes, braces, backticks). Do NOT string-concat into JSX text.

export function renderSpecToFiles(spec: LandingPageSpec, opts: RenderOpts): VercelFile[] {
  const initJs =
    `try{window.posthog&&posthog.init&&posthog.init(${JSON.stringify(opts.posthogKey)},{api_host:${JSON.stringify(opts.posthogHost)}});` +
    `window.posthog&&posthog.capture&&posthog.capture('$pageview',{page_id:${JSON.stringify(opts.pageId)}});}catch(e){}`;
  const ctaJs = `document.addEventListener('click',function(e){if(e.target.closest('[data-cta]')&&window.posthog){posthog.capture('cta_clicked',{page_id:${JSON.stringify(opts.pageId)}})}});`;

  const layout = `export const metadata = { title: ${JSON.stringify(spec.brand.name)}, description: ${JSON.stringify(spec.brand.tagline)} };
export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <script src="https://cdn.tailwindcss.com"></script>
        <script src="https://us-assets.i.posthog.com/static/array.js"></script>
        <script dangerouslySetInnerHTML={{ __html: ${JSON.stringify(initJs)} }} />
      </head>
      <body>{children}</body>
    </html>
  );
}`;

  const page = `export default function Page() {
  return (
    <main style={{ fontFamily: ${JSON.stringify(spec.theme.font + ', system-ui, sans-serif')}, background: ${JSON.stringify(spec.theme.bg)}, minHeight: '100vh' }}>
      <section style={{ maxWidth: 760, margin: '0 auto', padding: '5rem 1.5rem', textAlign: 'center' }}>
        <h1 style={{ fontSize: '2.75rem', fontWeight: 800, color: '#111827', lineHeight: 1.1 }}>{${JSON.stringify(spec.hero.headline)}}</h1>
        <p style={{ fontSize: '1.2rem', color: '#4b5563', marginTop: '1.25rem' }}>{${JSON.stringify(spec.hero.sub)}}</p>
        <a href={${JSON.stringify(spec.hero.cta_href)}} data-cta
           style={{ display: 'inline-block', marginTop: '2rem', background: ${JSON.stringify(spec.theme.primary)}, color: '#fff', padding: '0.85rem 1.75rem', borderRadius: '0.6rem', textDecoration: 'none', fontWeight: 600, fontSize: '1.05rem' }}>
          {${JSON.stringify(spec.hero.cta_label)}}
        </a>
      </section>
      <script dangerouslySetInnerHTML={{ __html: ${JSON.stringify(ctaJs)} }} />
    </main>
  );
}`;

  return [
    {
      file: 'package.json',
      data: JSON.stringify(
        {
          name: spec.page_id,
          version: '0.1.0',
          private: true,
          scripts: { build: 'next build', start: 'next start', dev: 'next dev' },
          dependencies: { next: '16.2.9', react: '19.2.4', 'react-dom': '19.2.4' },
        },
        null,
        2,
      ),
    },
    { file: 'next.config.js', data: 'module.exports = { eslint: { ignoreDuringBuilds: true } };' },
    { file: 'app/layout.js', data: layout },
    { file: 'app/page.js', data: page },
  ];
}
