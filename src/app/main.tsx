import './boot.ts'; // first: takes a reply from Google out of the address before anything reads it
import './lib/install.ts'; // early: the browser offers its install prompt once, soon after the page opens
import '@fontsource-variable/cabin/wght.css';
import '@fontsource/young-serif/latin-400.css';
import './styles.css';
import { render } from 'preact';
import { App } from './app.tsx';
import { DEFAULT, loadExam } from './lib/exams.ts';
import { startOffline } from './lib/offline.ts';
import { startUpdates } from './lib/update.ts';
import { resume } from './sync/index.ts';

startOffline(DEFAULT.id); // first: it waits for the page's `load`, which may come before the exam
// Not `await`: with one here, the build puts the saved state into a file that runs before ./boot.ts. The build checks that: see `firstOf` in vite.config.ts.
void loadExam(DEFAULT.id).then(exam => {
  render(<App exam={exam} />, document.getElementById('app')!);
  resume();
  startUpdates();
});
