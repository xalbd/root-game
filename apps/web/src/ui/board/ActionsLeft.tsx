/** How many actions are left in this turn, in words. */
export const ActionsLeft = ({ n }: { n: number }) => (
  <span className="text-xs leading-4 font-bold">
    {n === 0 ? 'No' : n} {n === 1 ? 'action' : 'actions'} left
  </span>
);
