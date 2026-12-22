import '@fontsource/rye/latin-400.css';
import '@fontsource/special-elite/latin-400.css';
import '@fontsource/caveat/latin-500.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-400-italic.css';
import '@fontsource/alegreya-sans/latin-700.css';
import './ui/style.css';
import './ui/comfort.ts';
import { App } from './app.ts';

const stage = document.getElementById('stage')!;
const ui = document.getElementById('ui')!;
const params = new URLSearchParams(location.search);

if (import.meta.env.DEV && params.has('view')) {
  // Development only: draws a room without a server, for screenshots. See the README.
  void import('./preview.ts').then(({ preview }) => preview(stage, ui, params));
} else if (import.meta.env.DEV && params.has('gallery')) {
  // Development only: one screen or panel filled with made-up data.
  void import('./ui/gallery.ts').then(({ gallery }) => gallery(ui, params.get('gallery')!));
} else {
  const app = new App(stage, ui);
  app.start();
  // Development only: lets a browser test reach the game without playing it by hand.
  if (import.meta.env.DEV) Object.assign(globalThis, { app });
  // scripts/shot.ts waits for this. The 3D view sets it too, once it draws.
  requestAnimationFrame(() => (document.documentElement.dataset.ready = ''));
}
