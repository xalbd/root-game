/** A dot for each action of a turn, filled while it is left. */
export const ActionDots = ({ left, of }: { left: number; of: number }) => (
  <>
    <span>
      Actions<span className="sr-only"> left: {left}</span>
    </span>
    {Array.from({ length: of }, (_, i) => (
      <span
        // biome-ignore lint/suspicious/noArrayIndexKey: they only differ by their place
        key={i}
        className={`size-3 rounded-full border-2 border-[#23201a] ${i < left ? 'bg-[#23201a]' : ''}`}
      />
    ))}
  </>
);
