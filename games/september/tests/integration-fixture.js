/* Test iframe only. Installed before any preference or game script. */
(() => {
  'use strict';
  const fixture = parent.SeptemberFixture;
  const stats = {reads: [], writes: [], engine: {}, random: 0, rounds: new Set(), errors: []};
  Object.defineProperty(window, 'SeptemberStats', {value: stats});
  Object.defineProperty(window, 'localStorage', {value: {
    getItem(key) { stats.reads.push(key); if (fixture.deny) throw Error('Storage denied'); return fixture.values.get(key) ?? null; },
    setItem(key, value) { stats.writes.push(key); if (fixture.deny) throw Error('Storage denied'); fixture.values.set(key, String(value)); },
    removeItem(key) { if (fixture.deny) throw Error('Storage denied'); fixture.values.delete(key); },
    clear() { throw Error('Unexpected storage clear'); }
  }});
  const random = Math.random;
  Math.random = () => { stats.random++; return random(); };
  window.addEventListener('error', event => stats.errors.push(event.message));
  window.addEventListener('unhandledrejection', event => stats.errors.push(String(event.reason)));
})();
