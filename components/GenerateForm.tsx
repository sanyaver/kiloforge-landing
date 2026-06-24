'use client';

import { useState } from 'react';
import type { PageRow } from '@/types';

type Step = 'idle' | 'generating' | 'rendering' | 'deploying' | 'done' | 'error';

const TRACE: Record<Exclude<Step, 'idle' | 'error'>, string> = {
  generating: 'Generating page spec with Claude…',
  rendering: 'Rendering Next.js template…',
  deploying: 'Deploying to Vercel…',
  done: 'Live!',
};

export function GenerateForm({ onCreated }: { onCreated: () => void }) {
  const [idea, setIdea] = useState('');
  const [step, setStep] = useState<Step>('idle');
  const [result, setResult] = useState<PageRow | null>(null);
  const [error, setError] = useState<string | null>(null);

  const busy = step === 'generating' || step === 'rendering' || step === 'deploying';

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!idea.trim() || busy) return;
    setError(null);
    setResult(null);
    setStep('generating');
    // visual trace (the server runs the full pipeline in one request)
    const t1 = setTimeout(() => setStep('rendering'), 700);
    const t2 = setTimeout(() => setStep('deploying'), 1400);
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea }),
      });
      const data = await res.json();
      clearTimeout(t1);
      clearTimeout(t2);
      if (!res.ok || data.error) throw new Error(data.error || 'Generation failed');
      setResult(data.page as PageRow);
      setStep('done');
      onCreated();
    } catch (err) {
      clearTimeout(t1);
      clearTimeout(t2);
      setError((err as Error).message);
      setStep('error');
    }
  }

  return (
    <form onSubmit={onSubmit} className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <label htmlFor="idea" className="block text-sm font-medium text-gray-900">
        Your idea
      </label>
      <textarea
        id="idea"
        value={idea}
        onChange={(e) => setIdea(e.target.value)}
        rows={3}
        placeholder="e.g. An app that helps dog owners find trusted local walkers"
        className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
      />
      <div className="mt-4 flex items-center gap-4">
        <button
          type="submit"
          disabled={busy || !idea.trim()}
          className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Working…' : 'Generate landing page'}
        </button>
        {busy && <span className="text-sm text-gray-600">{TRACE[step as 'generating']}</span>}
      </div>

      {result && step === 'done' && (
        <div className="mt-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          Deployed:{' '}
          <a href={result.url ?? '#'} target="_blank" rel="noreferrer" className="font-medium underline">
            {result.url}
          </a>
        </div>
      )}
      {error && step === 'error' && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
    </form>
  );
}
