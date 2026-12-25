// Sets the chosen colours before anything is drawn, so that a page never starts in the wrong ones for a moment.
// The app takes over once it has loaded: src/app/lib/look.ts. test/look.test.ts keeps the two, and styles.css, in step.
(() => {
  const GROUND = { a: { dark: '#20142c', light: '#f8eff0' }, b: { dark: '#0f2831', light: '#edf3ef' } }, d = document.documentElement.dataset;
  let s = {};
  try { s = JSON.parse(localStorage.getItem('speakeasy:state')).settings; } catch { /* nothing saved, or not allowed to look */ }
  d.palette = s?.palette === 'b' ? 'b' : 'a';
  d.theme = s?.theme === 'light' || s?.theme === 'dark' ? s.theme : matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  d.text = s?.text === 'large' || s?.text === 'larger' ? s.text : 'normal';
  document.querySelector('meta[name=theme-color]').content = GROUND[d.palette][d.theme];
})();
