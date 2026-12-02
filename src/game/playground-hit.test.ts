import { afterEach, describe, expect, it, vi } from 'vitest';

const entry = '/naksaeng/bunfirvil/';
const snapshotURL = entry + 'hit-counter.json';
const countURL = 'https://fixture-only.goatcounter.com/count?p=/playground';

async function fixture(options: {
  path?: string; origin?: string; framed?: boolean; prefs?: object; snapshot?: unknown; hidden?: boolean;
} = {}) {
  vi.resetModules();
  const frames: Array<() => void> = [];
  const idle: Array<() => void> = [];
  const listeners: Array<() => void> = [];
  const label = { textContent: '' };
  const card = { querySelector: () => label, hidden: true };
  const slotLabel = { textContent: '' };
  function badge(number: typeof label) {
    const attributes = new Map<string, string>();
    return { querySelector: () => number, hidden: true, attributes,
      setAttribute: (name: string, value: string) => attributes.set(name, value),
      removeAttribute: (name: string) => attributes.delete(name) };
  }
  const slot = badge(slotLabel), footerBadge = badge(label);
  const doc = {
    querySelector: () => card, visibilityState: options.hidden ? 'hidden' : 'visible',
    querySelectorAll: () => [slot, footerBadge],
    addEventListener: (_: string, listener: () => void) => listeners.push(listener),
    get referrer(): never { throw new Error('must never read referrer'); },
  };
  const win = {
    location: {
      origin: options.origin ?? 'https://is2js.github.io', pathname: options.path ?? entry,
      get href(): never { throw new Error('must never read an actual URL'); },
      get search(): never { throw new Error('must never read query'); },
      get hash(): never { throw new Error('must never read hash'); },
    },
    top: null as unknown, requestIdleCallback: (cb: () => void) => idle.push(cb),
  };
  if (!options.framed) win.top = win;
  const network = vi.fn().mockResolvedValueOnce({
    ok: true, json: async () => options.snapshot ?? { site: 'fixture-only', total: 12345 },
  }).mockResolvedValueOnce({});
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', win);
  vi.stubGlobal('requestAnimationFrame', (cb: () => void) => frames.push(cb));
  vi.stubGlobal('navigator', options.prefs ?? {});
  vi.stubGlobal('fetch', network);
  const { schedulePlaygroundHit: ready, setHitDashboardAccess: access } = await import('./playground-hit');
  async function settle() {
    while (frames.length) frames.shift()!();
    while (idle.length) idle.shift()!();
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  return { ready, access, settle, frames, idle, listeners, network, card, label, slot, footerBadge, slotLabel, doc };
}

afterEach(() => vi.unstubAllGlobals());

describe('public HIT card', () => {
  it.each([true, false])('links both badges only in operator mode, including authentication before snapshot: %s', async early => {
    const f = await fixture();
    f.ready();
    if (early) f.access(true);
    await f.settle();
    const badges = [f.slot, f.footerBadge];
    if (!early) {
      expect(badges.every(b => !b.attributes.has('href'))).toBe(true);
      f.access(true);
    }
    for (const { attributes } of badges) {
      expect(attributes.get('href')).toBe('https://fixture-only.goatcounter.com/');
      expect(attributes.get('target')).toBe('_blank');
      expect(attributes.get('rel')).toBe('noopener noreferrer');
      expect(attributes.get('referrerpolicy')).toBe('no-referrer');
      expect(attributes.get('aria-label')).toContain('12,345');
    }
    f.access(false);
    expect(badges.every(b => !b.attributes.size && !b.hidden)).toBe(true);
    expect(f.network).toHaveBeenCalledTimes(2);
  });
  it('is inert on import and waits for the UI, two frames and idle time; multiple ready events count once', async () => {
    const f = await fixture();
    expect(f.network).not.toHaveBeenCalled();
    expect(f.frames).toHaveLength(0);
    f.ready();
    f.ready();
    expect(f.frames).toHaveLength(1);
    f.frames.shift()!();
    expect(f.idle).toHaveLength(0);
    f.frames.shift()!();
    expect(f.idle).toHaveLength(1);
    expect(f.network).not.toHaveBeenCalled();
    await f.settle();
    f.ready();
    await f.settle();
    expect(f.network.mock.calls).toEqual([
      [snapshotURL, { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-cache', mode: 'same-origin' }],
      [countURL, { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-store', mode: 'cors' }],
    ]);
    expect(f.label.textContent).toBe('12,345');
    expect(f.card.hidden).toBe(false);
    expect(f.slotLabel.textContent).toBe('12,345');
    expect(f.slot.hidden).toBe(false);
    f.slot.hidden = true; // Rebuilt header after an SPA transition.
    f.slotLabel.textContent = '';
    f.ready();
    expect(f.slot.hidden).toBe(false);
    expect(f.slotLabel.textContent).toBe('12,345');
    expect(f.network).toHaveBeenCalledTimes(2);
  });

  it.each([
    { origin: 'http://localhost:5173' }, { path: '/naksaeng/' }, { path: entry + 'calculator/' },
    { path: entry + 'manage/' }, { path: '/demo/' }, { framed: true },
  ])('ignores non-playground visits %o', async options => {
    const f = await fixture(options);
    f.ready();
    await f.settle();
    expect(f.network).not.toHaveBeenCalled();
    expect(f.card.hidden).toBe(true);
  });

  it.each([{ doNotTrack: '1' }, { globalPrivacyControl: true }])('shows a real zero to opted-out visitors without a pixel %o', async prefs => {
    const f = await fixture({ path: entry + 'index.html', prefs, snapshot: { site: 'fixture-only', total: 0 } });
    f.ready();
    await f.settle();
    expect(f.network).toHaveBeenCalledTimes(1);
    expect(f.card.hidden).toBe(false);
    expect(f.label.textContent).toBe('0');
  });

  it.each([
    { site: null, total: null }, { site: 'bad.test/evil', total: 5 }, { site: 'fixture-only', total: -1 },
    { site: 'fixture-only', total: '999' }, { site: 'fixture-only', total: 1.5 },
  ])('keeps unconfigured or invalid snapshots hidden and never contacts analytics %o', async snapshot => {
    const f = await fixture({ snapshot });
    f.ready();
    await f.settle();
    expect(f.network).toHaveBeenCalledTimes(1);
    expect(f.card.hidden).toBe(true);
  });

  it('ignores snapshot failures and never counts a background-only load', async () => {
    const f = await fixture({ hidden: true });
    f.network.mockReset().mockRejectedValue(new Error('offline'));
    f.ready();
    await f.settle();
    expect(f.network).not.toHaveBeenCalled();
    f.doc.visibilityState = 'visible';
    f.listeners.shift()!();
    await f.settle();
    expect(f.network).toHaveBeenCalledTimes(1);
    expect(f.card.hidden).toBe(true);
  });
});
