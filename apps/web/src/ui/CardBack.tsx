/** Our own drawing: Leder hasn't published theirs. */
export const CardBack = ({ className }: { className: string }) => (
  <span aria-hidden="true" className={`card-back block border-3 border-white ${className}`} />
);
