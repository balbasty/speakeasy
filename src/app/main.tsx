import './boot.ts'; // first: takes a reply from Google out of the address before anything reads it
import './lib/install.ts'; // early: the browser offers its install prompt once, soon after the page opens
import '@fontsource-variable/cabin/wght.css';
import '@fontsource/young-serif/latin-400.css';
import './styles.css';
import { render } from 'preact';
import { App, isHome, rest } from './app.tsx';
import { couldNotStart, opened } from './lib/early.ts';
import { inUse, loadExam } from './lib/exams.ts';
import { startOffline } from './lib/offline.ts';
import { parseHash } from './lib/router.ts';
import { store } from './lib/store.ts';
import { startUpdates } from './lib/update.ts';
import { review, waiting } from './screens/Home.tsx';
import { startSync, sync, wanted } from './sync/start.ts';

const id = inUse(store.state), home = isHome(parseHash(location.hash));
// Everything that the first page shows, side by side, so that nothing moves once it is there. early.js has asked for these files already.
// Not `await`: with one here, the build puts the saved state into a file that runs before ./boot.ts. The build checks that: see `firstOf` in vite.config.ts.
void Promise.all([id ? loadExam(id) : null, !home && rest.load(), home && waiting(store.state) && review.load(), wanted() && sync.load()]).then(([exam]) => {
  render(<App first={{ id, exam }} />, document.getElementById('app')!);
  startSync();
  startUpdates();
  // The rest waits until the app is open: the other pages, so that a tap finds them there, and the service worker.
  void opened.then(() => { startOffline(id); void rest.load(); void sync.load(); });
}).catch(couldNotStart);
