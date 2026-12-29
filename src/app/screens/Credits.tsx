import { useEffect, useState } from 'preact/hooks';
import type { CreditTabs } from '../ui/CreditTabs.tsx';
import { OURS, SOURCE } from '../../credits.ts';
import { Out, Title } from '../ui/bits.tsx';

/** The list and the licence texts are long, so they load only when this page opens. */
export function Credits() {
  const [Tabs, setTabs] = useState<{ view: typeof CreditTabs } | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => { import('../ui/CreditTabs.tsx').then(m => setTabs({ view: m.CreditTabs }), () => setFailed(true)); }, []);
  return (
    <>
      <Title sub="Speakeasy uses software, fonts and models that other people made and share. Thank you to all of them.">Credits</Title>
      {Tabs ? <Tabs.view /> : <p role="status">{failed ? 'The credits could not be loaded. Check your connection, then reload the page.' : 'Loading…'}</p>}
      <section class="card" data-ours><h2>Speakeasy itself</h2><p>{OURS}</p><p><Out href={SOURCE}>The source of Speakeasy</Out></p></section>
      <p><a class="onward" href="./third-party.txt">All of this in one text file</a> <span class="soft">(needs a connection)</span></p>
    </>
  );
}
