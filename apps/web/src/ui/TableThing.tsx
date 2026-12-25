import type { ReactNode } from 'react';

/** Something that the game will be played with, and a sheet to choose another. */
export function TableThing({
  sheet,
  name,
  button,
  label,
  picture,
  children,
}: {
  sheet: string;
  name: string;
  button: string;
  /** For the button, where its text says too little by itself. */
  label?: string | undefined;
  picture: ReactNode;
  /** The sheet, with the id `sheet`. */
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid w-18 shrink-0 justify-items-center">{picture}</span>
      <h3 className="min-w-0 flex-1 leading-tight font-semibold">{name}</h3>
      <button type="button" className="btn" aria-label={label} popoverTarget={sheet}>
        {button}
      </button>
      {children}
    </div>
  );
}

export const ChoiceSheet = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <div
    id={id}
    popover="auto"
    role="dialog"
    aria-labelledby={`${id}-title`}
    className="note m-auto max-h-[90dvh] w-[58rem] max-w-[95vw] overflow-y-auto border-2 border-ink p-5 text-ink shadow-2xl backdrop:bg-black/45 max-lg:p-4"
  >
    <header className="sticky -top-5 z-10 -mx-5 -mt-5 flex items-center justify-between gap-4 bg-parchment px-5 pt-5 pb-2 max-lg:-top-4 max-lg:-mx-4 max-lg:-mt-4 max-lg:px-4 max-lg:pt-4">
      <h2 id={`${id}-title`} className="font-heading text-3xl leading-none">
        {title}
      </h2>
      <button type="button" className="btn" popoverTarget={id} popoverTargetAction="hide">
        Close
      </button>
    </header>
    {children}
  </div>
);
