import { navigate } from '../lib/router.ts';

export function Missing({ title, text }: { title: string; text: string }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-3 p-4">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p>{text}</p>
      <button type="button" className="btn btn-main w-fit" onClick={() => navigate('/')}>
        Go to the start page
      </button>
    </main>
  );
}
