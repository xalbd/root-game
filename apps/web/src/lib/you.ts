import type { Seat } from '@root/engine';
import type { Names } from './names.ts';

/** Stands for the reader in a sentence until it is `spoken`. No keyboard has it, so no player's name does. */
const YOU = '\uE000';

/** Sentences made with these have to be `spoken` before anyone reads them. */
export const addressing = (names: Names, you: Seat | null): Names =>
  you === null ? names : { ...names, seat: (seat) => (seat === you ? YOU : names.seat(seat)) };

/** "Eve gave you Root Tea.", "You moved your pawn." */
export function spoken(text: string): string {
  if (!text.includes(YOU)) return text;
  // One at a time, because "their" is about whoever the sentence begins with. The name of an ambush card ends with "!".
  const sentences = text.split(/(?<=[.!] )(?!\()/);
  return sentences.map(addressed).join('');
}

/** What the log says in the present tense. */
const VERBS: Record<string, string> = {
  attacks: 'attack',
  defends: 'defend',
  deals: 'deal',
  leads: 'lead',
  owes: 'owe',
  plays: 'play',
};

function addressed(sentence: string): string {
  const isSubject = new RegExp(`^([^:]+: )?${YOU} `).test(sentence);
  const said = sentence
    .replace(
      new RegExp(`${YOU} (${Object.keys(VERBS).join('|')})\\b`, 'g'),
      (_, verb) => `${YOU} ${VERBS[verb]}`,
    )
    .replace(`${YOU} no longer scores points, and wins`, `${YOU} no longer score points, and win`)
    .replace(`${YOU} is defenseless`, `${YOU} are defenseless`)
    .replaceAll(`(${YOU}'s)`, '(yours)')
    .replaceAll(`${YOU}'s`, 'your')
    .replaceAll(YOU, 'you');
  const whole = isSubject ? said.replace(/\btheir\b/g, 'your') : said;
  return sentence.startsWith(YOU) ? `Y${whole.slice(1)}` : whole;
}
