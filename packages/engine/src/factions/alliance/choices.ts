import type { Option, Unavailable } from '../../core/decisions.ts';

/** One part of a menu. */
export type Choices = { options: Option[]; unavailable: Unavailable[] };

export const unavailable = (action: string, reason: string, lawRef: string): Choices => ({
  options: [],
  unavailable: [{ action, reason, lawRef }],
});
/** Options, or why there are none. */
export const orElse = (options: Option[], why: () => Choices): Choices =>
  options.length > 0 ? { options, unavailable: [] } : why();

export const together = (parts: Choices[]): Choices => ({
  options: parts.flatMap((p) => p.options),
  unavailable: parts.flatMap((p) => p.unavailable),
});
