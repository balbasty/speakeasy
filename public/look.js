// Sets light or dark, and the text size, before anything is drawn, so that a page never starts in the wrong colours for a moment.
// The app takes over once it has loaded: src/app/lib/look.ts. test/look.test.ts keeps the two, and styles.css, in step.
(() => {
  const GROUND = { dark: '#20142c', light: '#f8eff0' }, d = document.documentElement.dataset;
  let s = {};
  try { s = JSON.parse(localStorage.getItem('speakeasy:state')).settings; } catch { /* nothing saved, or not allowed to look */ }
  d.palette = 'a'; // for a stored page of the version that had a second set of colours: to be removed after one release
  d.theme = s?.theme === 'light' || s?.theme === 'dark' ? s.theme : matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  d.text = s?.text === 'large' || s?.text === 'larger' ? s.text : 'normal';
  document.querySelector('meta[name=theme-color]').content = GROUND[d.theme];

  if (s?.opening === 'off') return;
  // On the way to the home page: which entrance to show. Never the last one again. Its drawing is asked for now, so that it is there in time.
  try {
    const ways = document.querySelector('meta[name=entrances]').content.split(' ').filter(Boolean).map(w => w.split(':')), others = ways.filter(([name]) => name !== localStorage.getItem('speakeasy:entrance'));
    if (!others.length || !/^#?\/?(home\/?)?$/.test(location.hash) || sessionStorage.getItem('speakeasy:in') !== null) return;
    const [name, file] = others[Math.floor(Math.random() * others.length)];
    d.entrance = name;
    if (file) document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href: `./${file}` }));
  } catch { /* the app shows the first one */ }
})();
