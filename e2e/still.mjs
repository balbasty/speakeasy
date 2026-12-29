// A device that loses a sound and says nothing. In the middle, its place stands still. At the end, nobody hears that it has ended. `never`: it does not begin. `refuse`: so often the next sound is refused, although it is good. `places`: where something was heard.
export const DEAF = () => { window.places = []; window.deaf = window.never = window.refuse = 0; const { addEventListener, play } = HTMLMediaElement.prototype; HTMLMediaElement.prototype.play = function () { if (!this.noted) { this.noted = true; for (const t of ['playing', 'timeupdate']) this.addEventListener(t, () => { if (!this.paused) window.places.push(this.currentTime); }); } if (window.refuse) { window.refuse--; return Promise.reject(new DOMException('The operation is not supported.', 'NotSupportedError')); } if (!window.never) return play.call(this); window.never--; return new Promise(() => {}); }; HTMLMediaElement.prototype.addEventListener = function (type, f, ...more) { return addEventListener.call(this, type, type === 'ended' ? e => { if (window.deaf > 0) window.deaf--; else f(e); } : f, ...more); }; };
/** Lets the sound stand still, and gives its place. */
export const freeze = async page => { await page.waitForFunction(() => window.element.currentTime > .2 && window.element.duration > 1 && !window.element.paused); return page.evaluate(() => { window.element.playbackRate = 0; return { at: window.element.currentTime, count: window.heard.length }; }); };
export const placeNow = page => page.evaluate(() => ({ at: window.element.currentTime, count: window.heard.length }));
/**
 * Follows a mock exam of the listening by the text of its bar, and moves the clock on in the pauses (`skips`), so that nobody waits for them. The bar can change between two looks, so the page notes everything that it says: see `noted`.
 * A text that has gone by would never come again. So this ends when the bar has been away for five seconds, or after two minutes, and says what went by.
 */
export const follow = (page, skips) => async text => {
  await page.evaluate(() => { if (window.noted) return; const seen = window.noted = [], look = () => { const x = document.querySelector('.soundbar p')?.textContent; if (x && x !== seen.at(-1)) seen.push(x); }; look(); new MutationObserver(look).observe(document, { subtree: true, childList: true, characterData: true }); });
  const from = Date.now(); let there = from;
  for (;;) {
    const x = await page.evaluate(() => document.querySelector('.soundbar p')?.textContent ?? null), t = Date.now(); if (x !== null) { there = t; if (text.test(x)) return x; }
    if (t - there > 5000 || t - from > 120_000) throw new Error(`${text} did not come in ${Math.round((t - from) / 1000)} s${x === null ? ', and the bar is gone' : ''}. The heading is “${await page.locator('h1').first().textContent()}”. The last texts were: ${(await noted(page)).slice(-12).join(' | ')}`);
    if (x !== null && skips.test(x)) await page.clock.fastForward(1000); await page.waitForTimeout(25);
  }
};
/** Everything that the bar has said since the first call of `follow`, in its order. */
export const noted = page => page.evaluate(() => window.noted ?? []);
