(async () => {
  'use strict';
  const log = document.getElementById('log');
  let checks = 0;
  const check = (value, message) => { checks++; if (!value) throw new Error(message); };
  const memory = () => {
    let value = null;
    return { getItem: () => value, setItem: (key, next) => { value = next; } };
  };
  const sample = Array.from({ length: 12 }, (_, id) => ({ id: `q${id}`, workId: `w${id % 3}` }));
  const create = (quotes, storage, extra = {}) => JanuaryQuoteDeck.create(quotes, { storage, random: () => 0, ...extra });
  try {
    const storage = memory();
    let deck = create(sample, storage);
    let cycle = new Set();
    for (let i = 0; i < 1200; i++) {
      // Recreate the deck to simulate navigation/reload, and restart trips.
      if (i % 5 === 0) deck = create(sample, storage);
      if (i % 12 === 0) cycle = new Set();
      const quote = deck.next({ preferredWork: 'w0', preferredIds: ['q0', 'q1'] });
      check(quote && !cycle.has(quote.id), 'No repeat before the entire cycle, including reloads and fitting preferences');
      cycle.add(quote.id);
    }
    deck = create(sample, memory());
    const trip = new Set();
    for (let i = 0; i < sample.length; i++) {
      const quote = deck.next();
      check(quote && !trip.has(quote.id), 'No repeats in one trip, including wrong-answer draws');
      trip.add(quote.id);
    }
    check(deck.next() === null, 'Exhaustion does not repeat within the trip');
    deck.startRound();
    check(Boolean(deck.next()), 'A new trip can continue after exhaustion');

    const boundaryStorage = memory();
    deck = create(sample, boundaryStorage);
    for (let i = 0; i < 10; i++) deck.next();
    deck = create(sample, boundaryStorage);
    const boundaryTrip = new Set();
    for (let i = 0; i < 12; i++) {
      const quote = deck.next();
      check(quote && !boundaryTrip.has(quote.id), 'No trip duplicates across a persistent cycle boundary');
      boundaryTrip.add(quote.id);
    }
    check(deck.next() === null, 'Exhausted boundary trip stops rather than repeating');

    for (const unavailable of [null, { getItem() { throw new Error('Denied'); }, setItem() { throw new Error('Denied'); } }, {
      getItem: () => JSON.stringify({ version: 1, seen: [] }), setItem() { throw new Error('Quota'); }
    }]) {
      deck = create(sample, unavailable);
      const ids = new Set();
      for (let i = 0; i < 12; i++) {
        deck.startRound();
        const quote = deck.next();
        check(quote && !ids.has(quote.id), 'In-memory cycles survive unavailable storage and failed writes');
        ids.add(quote.id);
      }
    }
    for (const bad of ['{', '{"version":2,"seen":["q0"]}', '{"version":1,"seen":null}', '{"version":1,"seen":["deleted","q0","q0",{},null]}']) {
      deck = create(sample, { getItem: () => bad, setItem() {} });
      check(Boolean(deck.next()), 'Malformed, obsolete and stale histories do not block play');
    }
    deck = create(sample, memory());
    check(deck.next({ preferredWork: 'w1' }).workId === 'w1', 'Prefer the scheduled book when available');
    check(deck.next({ preferredWork: 'w1', avoidWork: 'w1' }).workId !== 'w1', 'Prefer another book after an error');

    const playable = JANUARY_QUOTES.quotes.filter(q => q.pool === 'short' && q.readingSeconds <= 10 && q.text.length <= 190 && q.text.split('\n').length <= 4);
    check(new Set(playable.map(q => (q.displayText || q.text).replace(/\s*\n\s*/g, ' '))).size === playable.length, 'Playable quote texts are distinct, not only IDs');
    deck = create(playable, memory());
    cycle = new Set();
    for (let i = 0; i < playable.length; i++) {
      if (i % 10 === 0) deck.startRound();
      const quote = deck.next();
      check(quote && !cycle.has(quote.id), 'The complete real collection is covered before repeats');
      cycle.add(quote.id);
    }

    // Exercise the real game with a manual animation clock and isolated storage.
    // These hooks exist only in this test document, never in the shipped game.
    const base = new URL('../games/january/', location.href).href;
    const [html, source] = await Promise.all(['index.html', 'game.js'].map(async file => {
      const response = await fetch(base + file);
      if (!response.ok) throw new Error(`Cannot load fixture ${file}`);
      return response.text();
    }));
    const instrumented = source.replaceAll('requestAnimationFrame(frame);', '')
      .replace('window.JanuaryQuoteDeck.create(Object.values(allPools).flat())', 'window.JanuaryQuoteDeck.create(Object.values(allPools).flat(), {storage: null})')
      .replace(/\}\)\(\);\s*$/, 'window.testGame = {advance, current: () => current, state: () => state}; })();');
    const frame = document.createElement('iframe');
    const loaded = new Promise(resolve => { frame.onload = resolve; });
    frame.srcdoc = html.replace('<head>', `<head><base href="${base}"><script>Object.defineProperty(window,'localStorage',{value:{getItem:()=>null,setItem:()=>{}}});<\/script>`)
      .replace(/<script src="game\.js[^>]*><\/script>/, `<script defer src="${URL.createObjectURL(new Blob([instrumented], {type:'text/javascript'}))}"></script>`);
    document.body.append(frame);
    await loaded;
    const win = frame.contentWindow, doc = frame.contentDocument;
    for (let i = 0; doc.getElementById('start').disabled && i < 600; i++) await new Promise(requestAnimationFrame);
    check(!doc.getElementById('start').disabled && win.testGame, 'Real game prepares with the new deck');
    const integrationSeen = new Set();
    const reachQuestion = () => {
      for (let i = 0; i < 6 && doc.querySelector('.book').disabled && win.testGame.state() === 'playing'; i++) win.testGame.advance(100);
      check(!doc.querySelector('.book').disabled, 'A question is reachable');
      const quote = win.testGame.current();
      check(!integrationSeen.has(quote.id), 'No actual game repeats across errors or restarts before full coverage');
      integrationSeen.add(quote.id);
      return quote;
    };
    doc.getElementById('start').click();
    for (let i = 0; i < 15; i++) {
      const quote = reachQuestion();
      doc.querySelector(`.book:not([data-work="${quote.workId}"])`).click();
      win.testGame.advance(100);
    }
    for (let i = 0; i < 10; i++) {
      const quote = reachQuestion();
      doc.querySelector(`.book[data-work="${quote.workId}"]`).click();
    }
    for (let i = 0; i < 4; i++) win.testGame.advance(100);
    check(!doc.getElementById('letter-screen').hidden, 'Ten correct stops still finish normally after errors');
    doc.getElementById('restart').click();
    reachQuestion();
    log.textContent = `PASS: ${checks} assertions. ${playable.length} playable quotes, persistent cycles, reloads, wrong answers, round boundaries, exhaustion, storage failures and real-game finish/restart.`;
  } catch (error) { log.textContent = `FAILED: ${error.stack}`; }
})();
