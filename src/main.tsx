import '@fontsource-variable/inter';
import './style.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { openStore } from './store';
import { Empty } from './ui/bits';

const root = createRoot(document.getElementById('root')!);
openStore().then(
  (store) => root.render(<StrictMode><App store={store} /></StrictMode>),
  (err) => {
    console.error(err);
    root.render(
      <main><Empty title="The site could not start"><p>Check your connection and reload. You can also look around with sample data.</p><a className="btn" href="/?demo">Open the demo</a></Empty></main>,
    );
  },
);
