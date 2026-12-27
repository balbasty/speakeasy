import { describe, expect, it } from 'vitest';
import { SOONEST, Updates, safe, type Moment, type World } from '../src/app/lib/update.ts';

const quiet: Moment = { session: false, plain: true, typing: false, saved: true, back: true };
/** A page built from `old`, and a server that may move on. */
function start({ controller = {} as object | null, assets = ['old.js'], noted = true } = {}) {
  const w = { controller, assets, moment: { ...quiet }, now: 1e9, reloads: 0, asked: 0, found: false, offline: false, looks: 0, note: null as string | null };
  const world: World = {
    controller: () => w.controller, ask: () => { w.asked++; }, assets: () => w.assets, moment: () => w.moment, now: () => w.now, reload: () => { w.reloads++; },
    look: async () => { w.looks++; if (w.offline) throw new TypeError('offline'); return { installing: w.found }; }, tried: { get: () => w.note, set: v => { if (noted) w.note = v; } },
  };
  const u = new Updates(world);
  return { u, w, arrive: (version = 'v2', files = ['new.js']) => { w.controller = {}; u.changed(); u.heard({ version, files }); } };
}

describe('when a reload goes unnoticed', () => {
  it('is just after coming back, and never while somebody may be reading', () => { expect(safe(quiet)).toBe(true); expect(safe({ ...quiet, back: false })).toBe(false); });
  it.each<Partial<Moment>>([{ session: true }, { plain: false }, { typing: true }, { saved: false }])('is never during %o', m => expect(safe({ ...quiet, ...m })).toBe(false));
});

describe('a new version', () => {
  it('does not reload on the first visit', () => {
    const { u, w } = start({ controller: null }); w.controller = {}; u.changed(); expect([w.asked, w.reloads]).toEqual([0, 0]);
    u.changed(); expect(w.asked).toBe(0); w.controller = {}; u.changed(); expect(w.asked).toBe(1);
  });
  it('reloads by itself when nobody would notice, once', () => {
    const { u, w, arrive } = start(); arrive(); expect(w.reloads).toBe(1);
    u.tick(); u.tick(); arrive(); expect(w.reloads).toBe(1); expect(u.offer()).toBe(false); // it did not help, so it is not tried again
    arrive('v3', ['newer.js']); expect(w.reloads).toBe(2);
  });
  it('leaves a page alone that is already new', () => {
    const { u, w, arrive } = start({ assets: ['new.js'] }); arrive(); expect(w.reloads).toBe(0); expect(u.status).toMatchObject({ ready: null, check: 'current' });
  });
  it('leaves the page that has just opened as it is, until the app comes back into view', () => {
    const { u, w, arrive } = start(); w.moment = { ...quiet, back: false }; arrive(); u.tick(); expect(w.reloads).toBe(0); expect(u.offer()).toBe(true); expect(u.current).toBe(false); w.moment = quiet; u.tick(); expect(w.reloads).toBe(1);
  });
  it('waits for a lesson to end, offers itself once, and updates on request', () => {
    const { u, w, arrive } = start(); w.moment = { ...quiet, session: true }; arrive(); u.tick(); expect(w.reloads).toBe(0);
    w.moment = { ...quiet, back: false }; u.tick(); expect(w.reloads).toBe(0); expect(u.offer()).toBe(true);
    u.close(); expect(u.offer()).toBe(false);
    w.moment.session = true; u.now(); expect(w.reloads).toBe(0); w.moment.session = false; u.tick(); expect(w.reloads).toBe(1);
  });
  it('is not offered where progress could not be saved', () => {
    const { u, w, arrive } = start(); w.moment = { ...quiet, saved: false }; arrive(); expect(u.offer()).toBe(false); u.tick(); expect(w.reloads).toBe(0);
  });
  it('only reloads on request where the browser keeps no note of it, so it cannot go round in circles', () => {
    const { u, w, arrive } = start({ noted: false }); arrive(); u.tick(); expect(w.reloads).toBe(0); expect(u.offer()).toBe(true); u.now(); expect(w.reloads).toBe(1);
  });
});

describe('looking for one', () => {
  it('is throttled, unless a person asks or the last try failed', async () => {
    const { u, w } = start(); await u.look(); await u.look(); expect(w.looks).toBe(1); expect(u.status.check).toBe('current');
    await u.look(true); expect(w.looks).toBe(2); w.now += SOONEST; await u.look(); expect(w.looks).toBe(3);
    w.offline = true; await u.look(true); expect(u.status).toMatchObject({ check: 'failed', asked: true }); w.offline = false; await u.look(); expect(u.status.check).toBe('current');
  });
  it('says when one is on its way, and when it could not be stored', async () => {
    const { u, w } = start(); w.found = true; await u.look(); expect(u.status.check).toBe('loading'); u.dropped(); expect(u.status.check).toBe('failed');
  });
});
