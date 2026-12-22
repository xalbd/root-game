import { navigate } from '../lib/router.ts';

export function Missing({ title, text }: { title: string; text: string }) {
  return (
    <main className="before-game mx-auto grid min-h-dvh max-w-md content-center p-4">
      <div className="panel grid gap-3 p-5 shadow-lg">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p>{text}</p>
        <button type="button" className="btn btn-main w-fit" onClick={() => navigate('/')}>
          Go to the start page
        </button>
      </div>{' '}
    </main>
  );
}
