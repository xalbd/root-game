import { isForBots, lawName } from '../lib/law.ts';

const LAW = 'https://rules.ledergames.com/?product=root';

/** The Law of Rootbotics is a PDF there. */
const ROOTBOTICS = 'https://ledergames.com/pages/resources';

export function LawRef({ rule }: { rule: string }) {
  const name = lawName(rule);
  if (!name) return null;
  return (
    <a
      href={isForBots(rule) ? ROOTBOTICS : LAW}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-6 items-center text-xs whitespace-nowrap underline underline-offset-2 opacity-90"
    >
      {name}
    </a>
  );
}
