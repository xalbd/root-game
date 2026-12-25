/** Whether a rule is one of the Law of Rootbotics, "Rootbotics 4.5.1". */
export const isForBots = (rule: string): boolean => rule.startsWith('Rootbotics');

/** "Law 4.5.1", or null for something without a number, such as the text of a card. */
export function lawName(rule: string): string | null {
  if (isForBots(rule)) return `Law of ${rule}`;
  return /^\d/.test(rule) ? `Law ${rule}` : null;
}
