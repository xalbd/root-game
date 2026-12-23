import type { ReactNode } from 'react';

interface Props {
  id: string;
  title: string;
  /** More to do with it, before the button that closes it. */
  buttons?: ReactNode;
  /** The list of all choices is open, and needs the room unless the window is high. */
  isCramped: boolean;
  /** When the log makes way for it: until the player does something, or until it is closed. See `styles.css`. */
  replacesLog: 'untilActed' | 'untilClosed';
  closeLabel?: string;
  onClose: () => void;
  children: ReactNode;
}

/** On a desktop they leave the room to the text below. */
export const SHEET_BUTTON =
  'btn lg:min-h-0 lg:border-0 lg:bg-transparent lg:p-0 lg:text-xs lg:font-normal lg:underline lg:underline-offset-2';

/** Something to read beside the map while there is time, until it is closed. */
export function SideSheet({
  id,
  title,
  buttons,
  isCramped,
  replacesLog,
  closeLabel = 'Close',
  onClose,
  children,
}: Props) {
  return (
    <section
      aria-labelledby={id}
      data-recap={replacesLog === 'untilActed' ? '' : undefined}
      data-instead-of-log={replacesLog === 'untilClosed' && !isCramped ? '' : undefined}
      className={`note flex min-h-0 flex-col border-2 border-ink max-lg:shrink-0 lg:min-h-28 lg:[@media(min-height:50rem)]:min-h-32 ${isCramped ? 'lg:[@media(max-height:70rem)]:hidden' : ''}`}
    >
      <header className="flex items-center justify-between gap-2 border-b border-line py-1 pr-1 pl-3 lg:h-7.5 lg:py-0 lg:pr-3">
        <h2 id={id} className="text-sm font-semibold lg:font-heading lg:text-base">
          {title}
        </h2>
        <div className="flex gap-1 lg:gap-3">
          {buttons}
          <button type="button" className={SHEET_BUTTON} onClick={onClose}>
            {closeLabel}
          </button>
        </div>
      </header>
      <div
        // biome-ignore lint/a11y/noNoninteractiveTabindex: to scroll it with the keyboard
        tabIndex={0}
        className="fades relative grid min-h-0 content-start gap-2.5 overflow-y-auto p-3 text-sm lg:gap-1.5 lg:px-2.5 lg:py-1.5"
      >
        {children}
      </div>
    </section>
  );
}
