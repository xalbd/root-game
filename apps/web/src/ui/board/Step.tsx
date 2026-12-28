export type Order = '1st' | '2nd' | '3rd' | '4th' | '5th';

/** The small number that a faction board prints before what has to be done in order. */
export const Step = ({ order }: { order: Order }) => (
  <span className="mr-0.5 shrink-0 self-center font-heading text-[0.6875rem] leading-none text-ink">
    {order}{' '}
  </span>
);
