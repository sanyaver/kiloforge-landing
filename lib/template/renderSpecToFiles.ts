import type { LandingPageSpec, RenderOpts, VercelFile } from '@/types';

// ─── Thread A owns this dir. STUB until the polished template lands. ──────────
// Real impl: a beautiful, themeable Next app-router project supporting all
// layout variants + section kinds, Tailwind via CDN (no build config), PostHog
// inlined from opts (autocapture $pageview + a <CTAButton> firing 'cta_clicked'
// with { page_id }). Deps pinned to known-good next/react versions, NOT latest.

export function renderSpecToFiles(spec: LandingPageSpec, opts: RenderOpts): VercelFile[] {
  const posthogSnippet = `
    <script>
      !function(){var e=window.posthog=window.posthog||[];}();
    </script>
    <script src="https://us-assets.i.posthog.com/static/array.js"></script>
    <script>
      window.posthog && posthog.init && posthog.init(${JSON.stringify(opts.posthogKey)},{api_host:${JSON.stringify(opts.posthogHost)}});
      window.posthog && posthog.capture && posthog.capture('$pageview',{page_id:${JSON.stringify(opts.pageId)}});
    </script>`;

  const page = `export default function Home() {
  return (
    <main style={{fontFamily:'system-ui',maxWidth:720,margin:'0 auto',padding:'4rem 1.5rem',textAlign:'center'}}>
      <h1 style={{fontSize:'2.5rem',fontWeight:800,color:'#111827'}}>${escapeJsx(spec.hero.headline)}</h1>
      <p style={{fontSize:'1.15rem',color:'#4b5563',marginTop:'1rem'}}>${escapeJsx(spec.hero.sub)}</p>
      <a href="${spec.hero.cta_href}" data-cta
         style={{display:'inline-block',marginTop:'2rem',background:'${spec.theme.primary}',color:'#fff',padding:'0.75rem 1.5rem',borderRadius:'0.5rem',textDecoration:'none',fontWeight:600}}>
        ${escapeJsx(spec.hero.cta_label)}
      </a>
      <script dangerouslySetInnerHTML={{__html:"document.addEventListener('click',function(e){if(e.target.closest('[data-cta]')&&window.posthog)posthog.capture('cta_clicked',{page_id:${JSON.stringify(opts.pageId)}})});"}} />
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
          dependencies: { next: '15.1.6', react: '19.0.0', 'react-dom': '19.0.0' },
        },
        null,
        2,
      ),
    },
    { file: 'next.config.js', data: 'module.exports = { reactStrictMode: true };' },
    {
      file: 'app/layout.tsx',
      data: `export const metadata = { title: ${JSON.stringify(spec.brand.name)} };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><head><script src="https://cdn.tailwindcss.com"></script>${posthogSnippet}</head><body>{children}</body></html>);
}`,
    },
    { file: 'app/page.tsx', data: page },
  ];
}

function escapeJsx(s: string): string {
  return s.replace(/[{}<>]/g, (c) => ({ '{': '&#123;', '}': '&#125;', '<': '&lt;', '>': '&gt;' }[c]!));
}
