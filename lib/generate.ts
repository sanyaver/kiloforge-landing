import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import type { LandingPageSpec, SectionKind } from '@/types';

// ─── Thread B owns this file. ─────────────────────────────────────────────────
// generateSpec(idea) → a complete, well-fitting LandingPageSpec, fully autonomous.
// Implementation per task: @anthropic-ai/sdk FORCED tool-use (tool_choice) whose
// input_schema mirrors LandingPageSpec; model "claude-sonnet-4-6" (confirmed via
// claude-api skill). Output validated with zod, ONE repair retry on failure.
// page_id is generated here (slug + short id), never by the model.

const MODEL = 'claude-sonnet-4-6';
const TOOL_NAME = 'emit_landing_page_spec';

// ─── Validation schema (mirrors LandingPageSpec minus the fields we own) ───────
// page_id and idea are injected by us, so the model never emits them.
const HEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

const sectionKind = z.enum(['hero', 'features', 'testimonials', 'faq', 'cta-band']);

const specBodySchema = z.object({
  brand: z.object({ name: z.string().min(1), tagline: z.string().min(1) }),
  layout: z.enum(['centered', 'split', 'feature-grid']),
  theme: z.object({
    primary: z.string().regex(HEX),
    secondary: z.string().regex(HEX),
    bg: z.string().regex(HEX),
    font: z.string().min(1),
  }),
  hero: z.object({
    headline: z.string().min(1),
    sub: z.string().min(1),
    cta_label: z.string().min(1),
    cta_href: z.string().min(1),
  }),
  sections: z.array(sectionKind).min(1),
  features: z
    .array(z.object({ title: z.string().min(1), description: z.string().min(1), icon: z.string().min(1) }))
    .min(3),
  testimonials: z.array(z.object({ quote: z.string().min(1), author: z.string().min(1), role: z.string().min(1) })),
  faq: z.array(z.object({ q: z.string().min(1), a: z.string().min(1) })),
  footer: z.object({ note: z.string().min(1) }),
});

type SpecBody = z.infer<typeof specBodySchema>;

// ─── Tool definition: input_schema mirrors the spec body 1:1 ───────────────────
const SPEC_TOOL: Anthropic.Tool = {
  name: TOOL_NAME,
  description: 'Emit the complete landing-page specification for the given product idea.',
  input_schema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      brand: {
        type: 'object',
        additionalProperties: false,
        properties: {
          name: { type: 'string', description: 'Product / company name. Invent a fitting one if not stated.' },
          tagline: { type: 'string', description: 'Short positioning line (3-8 words).' },
        },
        required: ['name', 'tagline'],
      },
      layout: {
        type: 'string',
        enum: ['centered', 'split', 'feature-grid'],
        description: 'Overall hero layout that best fits the product.',
      },
      theme: {
        type: 'object',
        additionalProperties: false,
        properties: {
          primary: { type: 'string', description: 'Primary brand color as 6-digit hex, e.g. "#4f46e5".' },
          secondary: { type: 'string', description: 'Accent color as 6-digit hex.' },
          bg: { type: 'string', description: 'Page background as 6-digit hex (usually light).' },
          font: { type: 'string', description: 'Google-font family name or CSS font stack matching the vibe.' },
        },
        required: ['primary', 'secondary', 'bg', 'font'],
      },
      hero: {
        type: 'object',
        additionalProperties: false,
        properties: {
          headline: { type: 'string', description: 'Punchy benefit-led headline (under ~10 words).' },
          sub: { type: 'string', description: 'One supporting sentence expanding the headline.' },
          cta_label: { type: 'string', description: 'Call-to-action button text, e.g. "Start free".' },
          cta_href: { type: 'string', description: 'CTA target, e.g. "#signup" or a URL.' },
        },
        required: ['headline', 'sub', 'cta_label', 'cta_href'],
      },
      sections: {
        type: 'array',
        items: { type: 'string', enum: ['hero', 'features', 'testimonials', 'faq', 'cta-band'] },
        description: 'Ordered render list. Only include a section you actually populate. Always include "hero".',
      },
      features: {
        type: 'array',
        minItems: 3,
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            title: { type: 'string' },
            description: { type: 'string', description: 'One concrete benefit sentence.' },
            icon: { type: 'string', description: 'Short icon keyword, e.g. "bolt", "shield", "sparkles".' },
          },
          required: ['title', 'description', 'icon'],
        },
        description: 'At least 3 concrete, idea-specific features. Never generic filler.',
      },
      testimonials: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            quote: { type: 'string' },
            author: { type: 'string' },
            role: { type: 'string' },
          },
          required: ['quote', 'author', 'role'],
        },
        description: 'Believable testimonials that fit the audience (2-3 when appropriate, else []).',
      },
      faq: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: { q: { type: 'string' }, a: { type: 'string' } },
          required: ['q', 'a'],
        },
        description: 'Helpful FAQ entries (3-4 when appropriate, else []).',
      },
      footer: {
        type: 'object',
        additionalProperties: false,
        properties: { note: { type: 'string', description: 'Short footer line.' } },
        required: ['note'],
      },
    },
    required: ['brand', 'layout', 'theme', 'hero', 'sections', 'features', 'testimonials', 'faq', 'footer'],
  },
};

const SYSTEM_PROMPT = `You are an expert landing-page designer and conversion copywriter. Given a product idea, you design ONE complete, on-topic landing page and return it by calling the ${TOOL_NAME} tool. You always call the tool — never reply with prose.

Design rules:
- If the idea is VAGUE or just a few words, be opinionated: make confident, specific choices. Invent a fitting brand name, decide the target audience, and flesh out concrete, idea-specific features, testimonials, and FAQ. Never emit generic filler like "Feature 1" or "Lorem ipsum".
- If the idea is DETAILED, respect every stated detail precisely — product name, audience, tone, and specifics. Do not contradict or ignore anything the user specified.
- Pick a layout and a cohesive color theme (hex) plus a font that genuinely match this product's vibe (e.g. playful, enterprise, minimal, bold). Keep the background light unless the idea clearly calls for dark.
- Write punchy, benefit-led marketing copy: a sharp headline, a single supporting sub-line, and a strong CTA label.
- Provide at least 3 features. Add testimonials and FAQ when they suit the product.
- "sections" is the render order — list only sections you actually populate, and always include "hero". Keep everything specifically about THIS idea and internally consistent.`;

// ─── page_id: slug + short id, unique per call ─────────────────────────────────
function slugify(idea: string): string {
  return (
    idea
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32) || 'landing'
  );
}

function makePageId(idea: string): string {
  const short = randomUUID().replace(/-/g, '').slice(0, 6);
  return `${slugify(idea)}-${short}`;
}

// ─── Model call: forced tool-use, returns the raw tool input ───────────────────
function client(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY is not set — cannot generate landing page spec.');
  }
  return new Anthropic();
}

async function callModel(messages: Anthropic.MessageParam[]): Promise<unknown> {
  const msg = await client().messages.create({
    model: MODEL,
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    tools: [SPEC_TOOL],
    // Force the model to answer by calling our tool — guarantees a structured payload.
    tool_choice: { type: 'tool', name: TOOL_NAME },
    messages,
  });

  const block = msg.content.find(
    (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use' && b.name === TOOL_NAME,
  );
  if (!block) {
    throw new Error('Model did not return a tool_use block for the landing page spec.');
  }
  return block.input;
}

// Keep `sections` honest: never list a section we can't render. Preserves the
// model's order, guarantees "hero" leads, drops data-backed sections that are empty.
function reconcileSections(body: SpecBody): SectionKind[] {
  const has: Record<SectionKind, boolean> = {
    hero: true,
    'cta-band': true,
    features: body.features.length > 0,
    testimonials: body.testimonials.length > 0,
    faq: body.faq.length > 0,
  };
  const kept = body.sections.filter((s) => has[s]);
  const ordered = kept.includes('hero') ? kept : (['hero', ...kept] as SectionKind[]);
  return Array.from(new Set(ordered));
}

export async function generateSpec(idea: string): Promise<LandingPageSpec> {
  const userMessage = `Product idea:\n"""${idea}"""\n\nDesign the landing page now by calling ${TOOL_NAME}.`;
  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: userMessage }];

  let raw = await callModel(messages);
  let parsed = specBodySchema.safeParse(raw);

  // ONE repair retry: feed the validation errors back and ask for a corrected spec.
  if (!parsed.success) {
    const errors = JSON.stringify(parsed.error.issues, null, 2);
    const repairMessages: Anthropic.MessageParam[] = [
      { role: 'user', content: userMessage },
      {
        role: 'user',
        content: `Your previous ${TOOL_NAME} call failed validation. Fix EVERY issue below and call ${TOOL_NAME} again with a fully valid payload (all colors as hex like "#4f46e5", at least 3 features, every required field present and non-empty).\n\nValidation errors:\n${errors}\n\nInvalid payload:\n${JSON.stringify(raw)}`,
      },
    ];
    raw = await callModel(repairMessages);
    parsed = specBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(`Landing page spec failed validation after repair retry: ${parsed.error.message}`);
    }
  }

  const body = parsed.data;
  return {
    page_id: makePageId(idea),
    idea,
    brand: body.brand,
    layout: body.layout,
    theme: body.theme,
    hero: body.hero,
    sections: reconcileSections(body),
    features: body.features,
    testimonials: body.testimonials,
    faq: body.faq,
    footer: body.footer,
  };
}
