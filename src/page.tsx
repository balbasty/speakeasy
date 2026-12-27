import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';

/** What the two experimental pages have in common. */
export const seconds = (ms: number) => `${(ms / 1000).toFixed(ms < 10000 ? 2 : 0)} s`;

/** public/look.js sets light or dark and the text size before the page shows, by the settings of the app. It runs again when those may have changed. */
const look = () => { const s = Object.assign(document.createElement('script'), { src: './look.js' }); s.onload = () => s.remove(); document.head.append(s); };
matchMedia('(prefers-color-scheme: light)').addEventListener('change', look);
addEventListener('storage', e => { if (e.key === null || e.key === 'speakeasy:state') look(); });
addEventListener('pageshow', e => { if (e.persisted) look(); }); // back from the settings, in a page that the browser had kept

/** The way back looks and works as in the app (src/app/ui/Frame.tsx). It leaves the page as any link does, so models and recordings end with it. The drawing is that of `back` in src/app/ui/bits.tsx, which would add all of that file. */
export function Page({ name, about, children }: { name: string; about: string; children: ComponentChildren }) {
  return (
    <div class="frame">
      <nav class="up" aria-label="Back"><a class="back" href="./#/settings" aria-label="Back to Settings"><svg class="icon" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 5.500 4.500 12l6.500 6.500" /></svg><span>Settings</span></a></nav>
      <main id="main">
        <header class="title">
          <p class="brand"><img src="./icon.svg" alt="" width="32" height="32" /> Speakeasy</p>
          <h1>{name}</h1>
          <p class="level">Experimental</p>
          <p>{about}</p>
        </header>
        {children}
        <footer><a class="onward" href="./third-party.txt">Software, model and font licences</a></footer>
      </main>
    </div>
  );
}

/** Shows exactly what would be shared, to copy or download. Nothing is sent. */
export function Share({ text, file, children }: { text(): string; file: string; children: ComponentChildren }) {
  const [showing, setShowing] = useState(false);
  const [copied, setCopied] = useState({ text: '', note: '' });
  const now = showing ? text() : '';

  async function copy() {
    let note = 'Copied.';
    try { await navigator.clipboard.writeText(now); } catch { note = 'Copying did not work. Select the text above and copy it, or download the file.'; }
    setCopied({ text: now, note });
  }
  function download() {
    const url = URL.createObjectURL(new Blob([now], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: file });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  return (
    <>
      <button type="button" class="btn" aria-expanded={showing} onClick={() => setShowing(!showing)}>{showing ? 'Hide results to share' : 'Share results'}</button>
      {showing && (
        <>
          {children}
          <pre tabIndex={0} aria-label="Results to share">{now}</pre>
          <div class="row"><button type="button" class="btn main" onClick={copy}>Copy results</button><button type="button" class="btn" onClick={download}>Download as JSON</button></div>
          <p role="status">{copied.text === now ? copied.note : ''}</p>
        </>
      )}
    </>
  );
}
