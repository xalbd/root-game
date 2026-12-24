/** A dot for each action of a turn, filled while it is left. */
export const ActionDots = ({ left, of, label = 'Actions' }: { left: number; of: number; label?: string }) => (
  <>
    <span>
      {label}
      <span className="sr-only"> left: {left}</span>
    </span>
    {Array.from({ length: of }, (_, i) => (
      <span
        // biome-ignore lint/suspicious/noArrayIndexKey: they only differ by their place
        key={i}
        className={`size-3 rounded-full border-2 border-current ${i < left ? 'bg-current' : ''}`}
      />
    ))}
  </>
);
