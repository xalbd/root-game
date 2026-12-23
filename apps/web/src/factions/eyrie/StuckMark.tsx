export const STUCK = "can't be carried out as things stand";

/** On an order that would bring turmoil, if nothing changes before it is its turn. */
export const StuckMark = ({ className = 'ml-auto size-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true" data-stuck="">
    <circle cx={12} cy={12} r={11} fill="#a3201c" stroke="#fffdf8" strokeWidth={2} />
    <path d="M12 5.5v8" stroke="#fffdf8" strokeWidth={3.5} strokeLinecap="round" />
    <circle cx={12} cy={18} r={2} fill="#fffdf8" />
  </svg>
);
