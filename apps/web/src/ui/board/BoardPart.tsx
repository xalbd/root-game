import type { ComponentProps } from 'react';

/**
 * A named part of a faction board. Not a `section`: those are landmarks, and with two boards on the table there would be
 * two of each.
 */
export const BoardPart = (props: ComponentProps<'div'> & { 'aria-label': string }) => (
  // biome-ignore lint/a11y/useSemanticElements: it is no fieldset, because it isn't a form
  <div role="group" {...props} />
);
