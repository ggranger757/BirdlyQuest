import { createRoot } from 'react-dom/client';
import './ui/styles.css';
import { App, ErrorBoundary } from './ui/App';
import { initStore } from './app/store';
import { keepUpdated } from './app/update';

initStore();
keepUpdated();
createRoot(document.getElementById('root')!).render(
  <ErrorBoundary><App /></ErrorBoundary>,
);
