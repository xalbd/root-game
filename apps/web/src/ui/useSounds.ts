import type { PublicLogEntry } from '@root/protocol';
import { useEffect, useRef } from 'react';
import { wasDropped } from '../lib/drag.ts';
import { eventsSince } from '../lib/motion.ts';
import { type Moment, SIGNALS, signalFor, soundsOf } from '../lib/sounds.ts';
import { play } from '../lib/speaker.ts';

/** Makes heard what happens on the table, and calls the player when it is up to them. */
export function useSounds(log: PublicLogEntry[], { yourTurn, asked, isOver }: Moment) {
  const seen = useRef(log.length);
  useEffect(() => {
    const before = seen.current;
    seen.current = log.length;
    // Out of sight, only what calls the player back is worth a sound.
    if (log.length <= before || document.hidden) return;
    const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    play(soundsOf(eventsSince(log, before), { dropped: wasDropped(before), still }));
  }, [log]);

  const last = useRef<Moment>({ yourTurn, asked, isOver });
  useEffect(() => {
    const now = { yourTurn, asked, isOver };
    const signal = signalFor(last.current, now, document.hidden);
    last.current = now;
    if (signal) play(SIGNALS[signal]);
  }, [yourTurn, asked, isOver]);
}
