import { type ComponentProps, useLayoutEffect, useRef, useState } from 'react';

/** A list that may be too long for its place on a board. Then the keyboard can reach it, to scroll it. */
export function ScrollList({ className = '', ...props }: ComponentProps<'ul'>) {
  const list = useRef<HTMLUListElement>(null);
  const [isLong, setIsLong] = useState(false);
  // After every change, because what lies in it is not known here.
  useLayoutEffect(() => {
    const el = list.current;
    if (el) setIsLong(el.scrollHeight > el.clientHeight);
  });
  return (
    <ul
      ref={list}
      tabIndex={isLong ? 0 : undefined}
      className={`fades min-h-0 overflow-y-auto ${className}`}
      {...props}
    />
  );
}
