import { setNotify, useNotify } from '../lib/notify.ts';

export function NotifySetting() {
  const state = useNotify();
  if (state === 'unsupported') return null;
  return (
    <div className="grid gap-1.5">
      <h2 className="font-semibold">Tell me when it's my turn</h2>
      <p className="text-sm text-muted">
        {state === 'blocked'
          ? 'Your browser blocks notifications from this site. You can allow them in its settings.'
          : 'Shows a notification when you have to decide and this tab is in the background. Keep the tab open.'}
      </p>
      {state !== 'blocked' && (
        <button
          type="button"
          className="btn w-fit"
          aria-pressed={state === 'on'}
          onClick={() => setNotify(state !== 'on')}
        >
          {state === 'on' ? 'Turn off' : 'Turn on'}
        </button>
      )}
    </div>
  );
}
