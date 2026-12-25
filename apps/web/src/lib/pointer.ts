/** Where the mouse was last, from the moment the page opened. */
let last = '';
const placeOf = (e: PointerEvent) => `${e.clientX},${e.clientY}`;
if (typeof document !== 'undefined')
  document.addEventListener('pointermove', (e) => {
    last = placeOf(e);
  });

/**
 * Calls back once the mouse has moved from where it is now. Browsers also send an event for what appears under a mouse
 * that rests. Returns how to stop.
 */
export function onceMoved(then: () => void): () => void {
  const from = last;
  const onMove = (e: PointerEvent) => {
    if (placeOf(e) === from) return;
    stop();
    then();
  };
  const stop = () => document.removeEventListener('pointermove', onMove);
  document.addEventListener('pointermove', onMove);
  return stop;
}
