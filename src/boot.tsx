import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// fonts are bundled (no internet); only Latin subsets — the app is Indonesian/English
import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-ext-400.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-ext-600.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-ext-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/nunito/latin-ext-800.css';
import '@fontsource/quicksand/latin-500.css';
import '@fontsource/quicksand/latin-ext-500.css';
import '@fontsource/quicksand/latin-600.css';
import '@fontsource/quicksand/latin-ext-600.css';
import '@fontsource/quicksand/latin-700.css';
import '@fontsource/quicksand/latin-ext-700.css';
import '@fontsource/patrick-hand/latin-400.css';
import '@fontsource/patrick-hand/latin-ext-400.css';
import './styles/global.css';

import App from './App';
import { dailySnapshot } from './data/safety';
import { startActivityWatch } from './lib/activity';
import { allStored, initStorage } from './lib/storage';
import { migrateStorage } from './state/migrate';
import { applyStoredTheme } from './state/theme';

/** Start the app. The window calls this right away; the wallpaper after connecting to the app. */
export function boot() {
  initStorage(); // load all saved data (SQLite, directly or through the wallpaper bridge) before the first render
  const beforeMigration = allStored();
  try {
    migrateStorage(); // upgrade data saved by earlier versions
  } catch (err) {
    console.error('[migrate]', err);
  }
  void dailySnapshot(beforeMigration); // the untouched pre-upgrade data is kept as a snapshot
  applyStoredTheme();
  startActivityWatch();

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
