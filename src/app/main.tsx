import './lib/install.ts'; // early: the browser offers its install prompt once, soon after the page opens
import '@fontsource-variable/cabin/wght.css';
import '@fontsource/young-serif/latin-400.css';
import './styles.css';
import { render } from 'preact';
import { App } from './app.tsx';
import { startOffline } from './lib/offline.ts';
import { startUpdates } from './lib/update.ts';

render(<App />, document.getElementById('app')!);
startOffline();
startUpdates();
