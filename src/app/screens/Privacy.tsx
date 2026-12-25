import { Title } from '../ui/bits.tsx';

export function Privacy() {
  return (
    <>
      <Title sub="Short version: what you say and do here stays on your device.">Privacy</Title>
      <section class="card"><h2>Your voice</h2><ul class="bullets"><li>The microphone is on only after you tap a button that starts recording, and only while you speak. It goes off after each turn, and when you leave the page.</li><li>Recordings stay in the memory of the page. They are never sent and never saved. They are deleted when you leave the practice.</li><li>You can practise without the microphone.</li></ul></section>
      <section class="card"><h2>What is saved</h2><p>These are saved in this browser, on this device:</p><ul class="bullets"><li>your practices: date, part, subject, speaking time and checklist</li><li>your topic and notes</li><li>your exam date and settings</li><li>that you have opened the app before, so that the opening is shorter</li><li>the app’s own files, so that it works offline</li></ul><p>We cannot see any of it. You can save a copy or delete it all in <a href="#/settings">Settings</a>.</p></section>
      <section class="card"><h2>What others can see</h2><ul class="bullets"><li>The app loads its files from one place only: this site. It contacts no other site.</li><li>The company that hosts this site, Cloudflare, sees your IP address, your browser type and which files are loaded, as with any website. Some browsers may also send Cloudflare a short report when a connection fails.</li><li>There are no accounts, no cookies from this app, no adverts and no tracking.</li><li>Links to other sites, such as GOV.UK and Trinity, open only when you tap them. Those sites have their own privacy rules.</li></ul></section>
      <section class="card"><h2>The trial pages</h2><p>The <a href="./trial">trial page</a> is separate. If you load a speech model there, it comes from Hugging Face. Like any website, Hugging Face then sees your IP address and browser type. The trial page saves its results and the models in this browser. A second trial page lets you <a href="./trial-examiner">talk to the examiner</a>. Its models come from this site. It saves its results, the words it wrote down and the models in this browser, never your recordings. A third one, for computers, lets you talk with a large model. That model comes from Hugging Face, but runs in your browser: Hugging Face never gets what you say. The page saves its results, your words, the replies and the models in this browser. “Delete everything” in Settings deletes all this too.</p></section>
    </>
  );
}
