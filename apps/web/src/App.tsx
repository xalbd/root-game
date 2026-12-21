import { useRoute } from './lib/router.ts';
import { Home } from './ui/Home.tsx';
import { Missing } from './ui/Missing.tsx';
import { Room } from './ui/Room.tsx';

export function App() {
  const route = useRoute();
  switch (route.page) {
    case 'home':
      return <Home />;
    case 'room':
      return <Room key={route.code} code={route.code} />;
    case 'missing':
      return <Missing title="Page not found" text="That address doesn't lead to a room." />;
  }
}
