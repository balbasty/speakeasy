import '@fontsource-variable/cabin/wght.css';
import '@fontsource/young-serif/latin-400.css';
import '../styles.css';
import { render } from 'preact';
import { App } from './app.tsx';

render(<App />, document.getElementById('app')!);
