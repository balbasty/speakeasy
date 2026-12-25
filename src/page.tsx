import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';

/** What the two trial pages have in common. */
export const seconds = (ms: number) => `${(ms / 1000).toFixed(ms < 10000 ? 2 : 0)} s`;
export function Header({ sub }: { sub: string }) {
  return (
    <header>
      <svg class="fan" viewBox="0 0 120 62" aria-hidden="true"><path d="M60 60V4M60 60 32 11M60 60 88 11M60 60 12 32M60 60l48-28M4 60a56 56 0 0 1 112 0M24 60a36 36 0 0 1 72 0M44 60a16 16 0 0 1 32 0" /></svg>
      <h1>Speakeasy</h1>
      <p>{sub}</p>
    </header>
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
      <button type="button" aria-expanded={showing} onClick={() => setShowing(!showing)}>{showing ? 'Hide results to share' : 'Share results'}</button>
      {showing && (
        <>
          {children}
          <pre tabIndex={0} aria-label="Results to share">{now}</pre>
          <div class="row"><button type="button" class="main" onClick={copy}>Copy results</button><button type="button" onClick={download}>Download as JSON</button></div>
          <p role="status">{copied.text === now ? copied.note : ''}</p>
        </>
      )}
    </>
  );
}
