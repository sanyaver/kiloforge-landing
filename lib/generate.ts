import type { LandingPageSpec } from '@/types';

// ─── Thread B owns this file. STUB until the real Claude impl lands. ──────────
// Real impl: @anthropic-ai/sdk, model "claude-opus-4-8", structured output via
// output_config.format (json_schema mirroring LandingPageSpec), NO temperature.
// One repair retry on validation failure. Generate a unique page_id (slug+id).

function slugify(idea: string): string {
  return idea.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32);
}

function shortId(idea: string): string {
  // deterministic-ish short id without Math.random/Date (sandbox-safe)
  let h = 0;
  for (let i = 0; i < idea.length; i++) h = (h * 31 + idea.charCodeAt(i)) >>> 0;
  return h.toString(36).slice(0, 4);
}

export async function generateSpec(idea: string): Promise<LandingPageSpec> {
  // TODO(thread/generate): replace with real Claude generation.
  const page_id = `${slugify(idea) || 'landing'}-${shortId(idea)}`;
  return {
    page_id,
    idea,
    brand: { name: 'Acme', tagline: idea.slice(0, 60) },
    layout: 'centered',
    theme: { primary: '#4f46e5', secondary: '#06b6d4', bg: '#ffffff', font: 'Inter' },
    hero: {
      headline: idea.slice(0, 80),
      sub: `A landing page for: ${idea}`,
      cta_label: 'Get started',
      cta_href: '#signup',
    },
    sections: ['hero', 'features', 'cta-band'],
    features: [
      { title: 'Fast', description: 'Built for speed.', icon: 'bolt' },
      { title: 'Simple', description: 'Easy to use.', icon: 'sparkles' },
      { title: 'Reliable', description: 'Works every time.', icon: 'shield' },
    ],
    testimonials: [],
    faq: [],
    footer: { note: `${idea.slice(0, 40)} — coming soon.` },
  };
}
