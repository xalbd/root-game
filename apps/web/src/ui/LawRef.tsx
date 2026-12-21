const LAW = 'https://rules.ledergames.com/?product=root';

export function LawRef({ rule }: { rule: string }) {
  if (rule === 'practice') return <span className="text-xs whitespace-nowrap opacity-80">practice rule</span>;
  return (
    <a
      href={LAW}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-6 items-center text-xs whitespace-nowrap underline underline-offset-2 opacity-90"
    >
      Law {rule}
    </a>
  );
}
