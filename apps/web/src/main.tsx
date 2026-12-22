import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/almendra/latin-700.css';
import '@fontsource-variable/inter/wght.css';
import { App } from './App.tsx';
import './styles.css';

// The script in index.html counts how often it had to try again.
addEventListener('load', () => {
  if (!('stale' in document.documentElement.dataset)) sessionStorage.removeItem('root:reloads');
});
const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
