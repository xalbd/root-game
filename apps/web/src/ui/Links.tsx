import { useEffect, useState } from 'react';
import { loadToken, personalLink, roomLink } from '../lib/token.ts';

function CopyButton({ text, label }: { text: () => string; label: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (state !== 'copied') return;
    const timer = setTimeout(() => setState('idle'), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text());
      setState('copied');
    } catch {
      setState('failed');
    }
  }
  return (
    <>
      <button type="button" className="btn w-fit" onClick={copy}>
        <span aria-live="polite">{state === 'copied' ? 'Copied' : label}</span>
      </button>
      {state === 'failed' && (
        <label className="grid gap-1 text-sm">
          Copying was blocked. Select the link and copy it yourself.
          <input className="field" readOnly value={text()} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </>
  );
}

export function RoomLink({ code }: { code: string }) {
  return (
    <div className="grid gap-1.5">
      <h2 className="font-semibold">Room link, for sharing</h2>
      <p className="text-sm text-muted">Send it to friends. They choose whether to join or watch.</p>
      <CopyButton label="Copy room link" text={() => roomLink(code)} />
    </div>
  );
}

/** The link itself stays off screen, because players often share their screen. */
export function PersonalLink({ code }: { code: string }) {
  if (!loadToken(code)) return null;
  return (
    <div className="grid gap-1.5">
      <h2 className="font-semibold">Your personal link, keep it private</h2>
      <p className="text-sm text-muted">
        It brings you back to your seat on any device. Anyone who has it can see your hand and play as you.
      </p>
      <CopyButton label="Copy personal link" text={() => personalLink(code, loadToken(code) ?? '')} />
    </div>
  );
}
