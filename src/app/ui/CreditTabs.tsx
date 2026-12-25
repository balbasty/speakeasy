import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import texts from 'virtual:licences';
import { CREDITS, PLACES, TOOLS } from '../../credits.ts';
import { reflow } from '../lib/reflow.ts';
import { replace, useRoute } from '../lib/router.ts';
import { Out } from './bits.tsx';

const TABS = [...CREDITS.map(c => ({ id: c.id, name: c.name })), { id: 'tools', name: 'Tools' }];
/** From this width the tabs stand beside the text: see styles.css. */
const wide = matchMedia('(min-width: 48rem)');

export function CreditTabs() {
  const [, asked] = useRoute(), at = Math.max(0, TABS.findIndex(t => t.id === asked)), { id } = TABS[at]!, credit = CREDITS.find(c => c.id === id), list = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState(wide.matches), text = useMemo(() => reflow(texts[id] ?? ''), [id]);
  useLayoutEffect(() => { const on = () => setSide(wide.matches); wide.addEventListener('change', on); return () => wide.removeEventListener('change', on); }, []);
  // The chosen tab is brought into view in its row, without moving the page.
  useLayoutEffect(() => {
    const row = list.current!, tab = row.children[at] as HTMLElement;
    row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
  }, [at, side]);
  const choose = (i: number) => { replace(`credits/${TABS[i]!.id}`); (list.current!.children[i] as HTMLElement).focus({ preventScroll: !side }); };
  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
    const last = TABS.length - 1, to = { [side ? 'ArrowDown' : 'ArrowRight']: at === last ? 0 : at + 1, [side ? 'ArrowUp' : 'ArrowLeft']: at === 0 ? last : at - 1, Home: 0, End: last }[e.key];
    if (to !== undefined) { e.preventDefault(); choose(to); }
  };
  return (
    <div class="credits">
      <div class="tabs" role="tablist" aria-label="What we use" aria-orientation={side ? 'vertical' : 'horizontal'} ref={list} onKeyDown={onKey}>
        {TABS.map((t, i) => <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={i === at} aria-controls="credit" tabIndex={i === at ? 0 : -1} onClick={() => choose(i)}>{t.name}</button>)}
      </div>
      <div role="tabpanel" id="credit" aria-labelledby={`tab-${id}`} key={id}>
        {credit ? <>
          <section class="card"><h2>{credit.name}</h2><p>{credit.what}</p><p>{credit.use}</p>
            <dl><div><dt>Where you meet it</dt><dd>{PLACES[credit.where]}</dd></div><div><dt>Licence</dt><dd>{credit.licence}</dd></div></dl>
            <p><Out href={credit.home}>{`The home of ${credit.name}`}</Out></p></section>
          <section class="card"><h2 id="licence">Licence text</h2><div class="licence" role="region" aria-labelledby="licence" tabIndex={0} lang="en">{text}</div></section>
        </> : <section class="card"><h2>Tools</h2><p>We also use these to make and test the app. They are not part of the site. Thank you to the people who make them.</p>
          <dl>{TOOLS.map(t => <div key={t.name}><dt>{t.name}</dt><dd>It {t.use}.<br /><span class="soft">Licence: {t.licence}</span></dd></div>)}</dl></section>}
      </div>
    </div>
  );
}
