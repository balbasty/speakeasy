import { useEffect, useState } from 'preact/hooks';
import { EXAMINER_ANSWERS } from '../../config.ts';
import { Icon, Message } from '../ui/bits.tsx';
import { MOST_STOPS, possible, setAnswers, useAnswers } from './answers.ts';
import { canListen, saveWay, setDevice, useWay, type Way } from './choice.ts';

type Model = typeof import('./model.ts');
type Note = { bad?: boolean; text: string } | null;
const inMB = (bytes: number) => `${Math.max(1, Math.round(bytes / 1e6))} MB`;

/** Settings → The examiner. The choice belongs to this device. `computer`: the exam in use has no examiner, so the words are about the app. What answers questions is then there only for whoever has it from another exam. */
export function ExaminerCard({ computer = false }: { computer?: boolean }) {
  const { way, more } = useWay(), can = canListen(), [lost, setLost] = useState(false), [note, setNote] = useState<Note>(null), { got } = useAnswers(), [m, setModel] = useState<Model | null>(null), [missing, setMissing] = useState<number | null>(null), [offered, setOffered] = useState<boolean | null>(null), [want, setWant] = useState(false), [, tick] = useState({});
  useEffect(() => {
    if (!EXAMINER_ANSWERS || !possible()) return;
    let here = true, off = () => {};
    void import('./model.ts').then(x => {
      if (!here) return;
      const look = () => { tick({}); if (!x.progress() || 'error' in x.progress()!) void x.missing().then(n => { if (here) setMissing(n); }); };
      off = x.listen(look); setModel(x); look();
      void x.offered().then(o => { if (here) setOffered(o); });
    }, () => { /* without a connection, after an update: it cannot be chosen now */ });
    return () => { here = false; off(); };
  }, [got]);
  const now: Way = can ? (want && way !== 'match' ? 'match' : way) : 'tap', here = missing === 0, away = missing === null || (!here && !got && offered === false), getting = m?.progress() ?? null, listens = now !== 'tap';
  const choose = (w: Way) => { setNote(null); setWant(w === 'match' && !here); if (w === 'match' && !here) return; if (w === 'match') setAnswers({ got: true, stops: 0, careful: false, told: true }); setLost(!saveWay(w)); };
  return <section class="card examiners"><h2>{computer ? 'The end of your turn' : 'The examiner'}</h2>
    <fieldset class="choice"><legend class="sr">How the {computer ? 'app' : 'examiner'} knows that you have finished</legend>
      <label><input type="radio" name="examiner" checked={now === 'tap'} onChange={() => choose('tap')} /> <span>You tap<small>You tap when you start and stop speaking.</small></span></label>
      <label><input type="radio" name="examiner" disabled={!can} checked={now === 'listen'} onChange={() => choose('listen')} /> <span>The {computer ? 'app' : 'examiner'} hears when you stop <b class="new">New</b><small>{can ? 'You tap once to start a part. Then the microphone opens by itself when it is your turn, and closes when you stop. The screen shows when it is on. The app does not understand your words, so sometimes you still tap to say what you talked about.' : 'This browser cannot record sound here.'}</small></span></label>
      {EXAMINER_ANSWERS && (!computer || now === 'match') && <label><input type="radio" name="examiner" disabled={!possible() || (away && way !== 'match')} checked={now === 'match'} onChange={() => choose('match')} /> <span>The examiner answers what you ask <b class="new">Experimental</b><small>{!possible() ? 'This browser cannot do this. Try a newer one.' : missing !== null && away ? 'The files for this are not available at the moment.' : `The same, and the app also listens to what you say, for now only in the conversations of the Trinity exams, not in LanguageCert or IELTS Life Skills. It then chooses one of the examiner’s prepared answers. The page before a part tells you if it does. It needs ${m ? inMB(m.SIZE) : 'some files'} on this device.`}</small></span></label>}</fieldset>
    {listens && <div class="more">
      <ul class="checks"><li><label><input type="checkbox" checked={more} onChange={e => setDevice({ more: e.currentTarget.checked })} /> <span>Give me more time before the {computer ? 'app goes on' : 'examiner answers'}</span></label></li></ul>
      <p class="soft">It works best in a quiet room. Wireless headphones can sound worse while the microphone is on. If you use a screen reader, choose “You tap”: the microphone would hear it.</p></div>}
    {EXAMINER_ANSWERS && m && missing !== null && (now === 'match' || here || got || getting) && <Files m={m} missing={missing} offered={offered} chosen={now === 'match'} say={setNote} />}
    <p class="soft">This is for this device only.</p>
    <Message m={lost ? { bad: true, text: 'This browser did not let the app save your choice.' } : note} /></section>;
}

/** What the models are, whether they are here, and what happened with them. Nothing is downloaded before a tap, and what the browser has removed is not downloaded again by itself. */
function Files({ m, missing, offered, chosen, say }: { m: Model; missing: number; offered: boolean | null; chosen: boolean; say: (n: Note) => void }) {
  const { got, stops, careful } = useAnswers(), [ask, setAsk] = useState(false), doing = m.progress(), all = inMB(m.SIZE), here = missing === 0, error = doing && 'error' in doing ? doing.error : '';
  const remove = () => { setAsk(false); void m.remove().then(() => say({ text: 'The files have been removed.' }), () => say({ bad: true, text: 'The files could not be removed. Clear this site’s data in your browser settings.' })); };
  return <div class="more"><h3>The examiner answers what you ask</h3>
    {chosen && <><p>Two small models on this device write down what you say, and look for the examiner’s prepared answer that fits. In our tests with computer voices, the examiner answered about 7 of 10 questions, and 2 or 3 of 100 wrongly. With real learners it will be less good, and nobody has tested that yet. If the app is not sure, you tap what you asked. If the examiner answers something else, tap “That is not what I asked”.</p>
      <p>Your recordings and your words stay in the memory of this page. They are not saved and not sent.</p></>}
    {stops >= MOST_STOPS ? <p class="msg bad"><Icon name="info" size={20} /> <span>Your browser closed the app twice while the examiner listened to your words, so we went back to “hears when you stop”. This device may not have enough memory. If you choose it again, close other apps first.</span></p>
      : chosen && careful && <p>Your browser closed the app once while the examiner listened. So the app now uses only the model that writes down your words, which needs less memory. The examiner still says a question again and answers a question that you ask back, but where you ask about a situation, you tap what you asked. To try it in full again, choose “hears when you stop” and then this one.</p>}
    {doing && 'bytes' in doing ? <><p>Downloading: {inMB(doing.bytes)} of {all}. You can go on using the app, but keep it open.</p><progress value={doing.bytes} max={m.SIZE} aria-label="Downloading the models" /><p class="row"><button type="button" class="btn" onClick={m.stopGetting}>Stop</button></p></>
      : here ? (ask ? <><p>Remove the {all} from this device? The examiner then only hears when you stop.</p><p class="row"><button type="button" class="btn main" onClick={remove}>Remove</button><button type="button" class="btn" onClick={() => setAsk(false)}>Keep</button></p></> : <p class="row"><button type="button" class="btn" onClick={() => setAsk(true)}>Remove the files ({all})</button></p>)
      : <>{got ? <p class="msg bad"><Icon name="info" size={20} /> <span>Some files are missing. Your browser has removed them, or the app needs newer ones. Without them, the examiner only hears when you stop. Download them again ({inMB(missing)})?</span></p> : <p>It needs {all} on this device{missing < m.SIZE ? `, and ${inMB(missing)} of that are still missing` : ''}. Use Wi-Fi. An older phone may not have enough memory for it.</p>}
        {offered === false ? <p>The files are not available at the moment. Please come back later.</p> : offered === null && <p class="soft">You need a connection for the download.</p>}
        <p class="row"><button type="button" class="btn" disabled={offered === false} onClick={() => { say(null); void m.get(); }}>{got || missing < m.SIZE ? 'Download the rest' : 'Download'} ({inMB(missing)})</button>{got && <button type="button" class="btn quiet" onClick={remove}>Do without</button>}</p></>}
    <Message m={error ? { bad: true, text: error } : null} /></div>;
}
