import { useEffect } from 'react';
import type { Headline } from '../lib/waiting.ts';
import { LawRef } from './LawRef.tsx';

export function Banner({ headline }: { headline: Headline }) {
  const { tone, title, detail, lawRef, tab } = headline;

  useEffect(() => {
    document.title = `${tab} · Root`;
  }, [tab]);

  const loud = tone === 'you' || tone === 'over';
  return (
    <section
      aria-label="Whose turn it is"
      aria-live="polite"
      className={`flex min-h-14 flex-wrap items-center gap-x-4 gap-y-0.5 rounded-lg border-2 px-4 py-2 ${
        loud ? 'border-ink bg-ink text-panel' : 'border-line bg-panel'
      }`}
    >
      <h2 className="text-xl font-bold">
        {tone === 'you' && <span aria-hidden="true">▶ </span>}
        {title}
      </h2>
      <p className="text-base">{detail}</p>
      {lawRef && <LawRef rule={lawRef} />}
    </section>
  );
}
