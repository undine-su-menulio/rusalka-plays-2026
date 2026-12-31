/* A browser-local cycle of the playable short quotations. No quotation text is stored. */
(() => {
  'use strict';
  const KEY = 'january-quote-history-v1';

  function create(quotes, options = {}) {
    const byId = new Map(quotes.map(quote => [quote.id, quote]));
    const used = new Set();
    const random = options.random || Math.random;
    let storage = options.storage;
    if (!Object.prototype.hasOwnProperty.call(options, 'storage')) {
      try { storage = window.localStorage; } catch { storage = null; }
    }
    let seen = new Set();
    function read() {
      try {
        const saved = JSON.parse(storage?.getItem(KEY) || 'null');
        if (saved?.version === 1 && Array.isArray(saved.seen)) {
          seen = new Set(saved.seen.filter(id => byId.has(id)));
        }
      } catch { storage = null; /* Keep the in-memory history if storage is unavailable. */ }
    }
    read();

    return {
      startRound() { used.clear(); },
      next({ preferredWork, preferredIds = [], avoidWork } = {}) {
        read();
        // Start a new cycle only once every playable quote has been displayed.
        if (seen.size === byId.size) seen.clear();
        let candidates = [...byId.values()].filter(quote => !seen.has(quote.id) && !used.has(quote.id));
        // A finite collection cannot supply unlimited wrong answers without repeats.
        // Let the UI offer a new trip rather than silently recycle this trip's quotes.
        if (!candidates.length) return null;
        const prefer = predicate => {
          const subset = candidates.filter(predicate);
          if (subset.length) candidates = subset;
        };
        if (avoidWork) prefer(quote => quote.workId !== avoidWork);
        const fitting = new Set(preferredIds);
        prefer(quote => fitting.has(quote.id));
        prefer(quote => quote.workId === preferredWork);
        const quote = candidates[Math.floor(random() * candidates.length)];
        seen.add(quote.id);
        used.add(quote.id);
        try { storage?.setItem(KEY, JSON.stringify({ version: 1, seen: [...seen] })); }
        catch { storage = null; /* Drawing without repeats still works in memory. */ }
        return quote;
      }
    };
  }

  window.JanuaryQuoteDeck = { create, storageKey: KEY };
})();
