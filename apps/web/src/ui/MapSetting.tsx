import { showMapAsText, useMapAsText } from '../lib/mapAsText.ts';

export function MapSetting() {
  const on = useMapAsText((s) => s.on);
  return (
    <div className="grid gap-1.5">
      <h2 className="font-semibold">Map in words</h2>
      <p className="text-sm text-muted">A table of every clearing, with its paths and what is there.</p>
      <button type="button" className="btn w-fit" aria-pressed={on} onClick={() => showMapAsText(!on)}>
        {on ? 'Show the map' : 'Show the table'}
      </button>
    </div>
  );
}
